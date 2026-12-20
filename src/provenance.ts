import {pdf} from './catalog.ts'
import {springRow} from './selection.ts'
import tables from './tables.json' with {type:'json'}

export type Evidence={grade:string,scope:string,source:string,href:string,note:string,rate?:number,ratePage?:number}
const br='IS 2062 E250 Gr BR'
const newsletter='/catalogues/newsletter-37-moc-of-components.pdf#page='
const carbon=(scope:string,note:string):Evidence=>({grade:br,scope,source:'PHS 2020 p. 121',href:pdf('B',121),note})
import {additionalClamps} from './accessories.ts'
const clamps=new Map([...tables.clamps,...additionalClamps].map(row=>[String(row[0]),row]))
const rods=new Set(tables.rods.flatMap(([size])=>['RA2','RA3'].map(code=>code+'M'+String(size).padStart(2,'0'))))

// Exact diameter limits for the attachment plates on pp. 122-123.
export function listedAttachment(id:string,label:string){
 if(!/^UA[1-5]$/.test(id)||!label.startsWith(id+'M')||!rods.has('RA2'+label.slice(3)))return false
 const mm=Number(label.slice(4))
 return id==='UA2'?mm<=80:id==='UA3'?mm>=12&&mm<=64:id==='UA5'?mm<=64:true
}
// Catalogue options are independent of the project's material field and IFC associations.
// A connection size, load group or operating temperature alone cannot identify a grade.
export function evidence(id:string,label:string,temperature:string):Evidence|undefined{
 if(['rod','RA2','RA3'].includes(id)&&rods.has(label)&&!(id==='RA3'&&!label.startsWith('RA3')))
  return carbon('Hanger rod','Standard carbon steel option. Check service and finish.')
 if(['PA2','PA3','PA4','PA6','PA7'].includes(id)&&label.startsWith(id+'-')){
  const clamp=clamps.get(label)
  if(!clamp)return
  const limit=Number(clamp[4])
  if(limit<=400&&temperature.trim()&&+temperature>=0&&+temperature<=limit)
   return carbon('Clamp plate','Plate only. Verify design temperature up to '+limit+' °C and specify fasteners separately.')
  return {grade:'',scope:'Clamp plate',source:'PHS 2020 p. 121',href:pdf('B',121),
   note:'Confirm the design temperature, clamp rating, plate specification and fasteners with PHS.'}
 }
 if(listedAttachment(id,label))
  return carbon('Attachment plate','Carbon steel plate only. Verify the attachment and hardware.')
 if(['beam','channel','TB6','TB7','TB8'].includes(id))
  return {grade:'',scope:'Steel section',source:'PHS No. 37 p. 1',href:newsletter+'1',
   note:'IS 2062 E250 Gr A for beams and channels. PHS 2020 p. 121 lists BR for general sections. Confirm the project grade.'}
 if(id==='pipe')return {grade:'',scope:'Service pipe',source:'PHS No. 37 p. 2',href:newsletter+'2',
  note:'Obtain the line class and material from the client piping specification.'}
 if(['VS','VSF','VSH','V1','H1','HFMT','SWB'].includes(id)){
  const row=springRow(label)
  const rate=row?.id===id?row.rate:undefined
  return {grade:'',scope:'Spring coil',source:'PHS 2020 p. 121',href:pdf('B',121),rate,ratePage:rate?row?.page:undefined,
   note:row?.hold||'PHS or the spring vendor must confirm the coil grade for this design.'}
 }
 if(['RY3','RY4','RP5'].includes(id))
  return {grade:'',scope:'Strut clamp',source:'PHS 2020 p. 63',href:pdf('B',63),note:'Confirm grade and temperature with PHS. The dynamic restraints booklet p. 5 and combined catalogue differ.'}
}

