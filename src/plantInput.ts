import {DOMParser} from '@xmldom/xmldom'
import {select} from './selection.ts'
import {type Design} from './drawing.ts'
import {designSchema} from './schema.ts'
import {headers} from './register.ts'
export type InputMode='PCF'|'CAESAR II'|'AutoPIPE'|'PipelineStudio'
export type Entry=Record<string,string>
export type FeedRow={index:number,data:Entry,issue:string}
export type FeedOptions={axis:string,force:string,move:string}
export const modes:InputMode[]=['PCF','CAESAR II','AutoPIPE','PipelineStudio']
export const axisOptions=['Select global up','+Y','+Z','+X','-Y','-Z','-X']
export const forceOptions=['Select force convention','Pipe on support','Support on pipe']
const normalized=(s:string)=>s.trim().toUpperCase().replace(/[^A-Z0-9]/g,'')
const num=(s:string,key:string)=>{
 if(!s?.trim()||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s.trim())||!Number.isFinite(+s)||Math.abs(+s)>1e12)throw Error('Check '+key+' and its units.')
 return +s
}
const fixed=(n:number)=>String(+n.toFixed(8))
function unit(value:string,choices:Record<string,number>,name:string){
 const key=value.trim().toLowerCase().replaceAll('³','3').replaceAll(' ','').replaceAll('°','')
 if(!Object.hasOwn(choices,key))throw Error('Check '+name+' unit. Use '+Object.keys(choices).join(', ')+'.')
 return choices[key]
}
export function validateFields(fields:Entry){
 for(const [k,v] of Object.entries(fields))if(v.length>96||/[\x00-\x1f]/.test(v))throw Error(k+' is too long or contains a control character.')
 return fields
}
// Check straight pipe axes only. A point on a bend or a junction is left for the plant designer.
function verifyPipeAxes(lines:string[],rows:FeedRow[],scale:number){
 const groups=new Map<string,number[][][]>()
 let ref='',pipe:number[][]|undefined
 for(const raw of lines){
  if(!raw.trim()||/^\s*[!#]/.test(raw))continue
  const [key,...fields]=raw.trim().split(/\s+/)
  if(!/^\s/.test(raw)){
   pipe=undefined
   if(key.toUpperCase()==='PIPELINE-REFERENCE')ref=raw.trim().slice(key.length).trim()
   if(key.toUpperCase()==='PIPE'){
    if(!groups.has(ref))groups.set(ref,[])
    pipe=[];groups.get(ref)!.push(pipe)
   }
  }else if(pipe&&key.toUpperCase()==='END-POINT'&&fields.length>=4){
   const point=fields.slice(0,4).map(Number)
   if(point.every(Number.isFinite))pipe.push(point)
  }
 }
 let budget=2500000
 for(const {data:r,issue} of rows){
  r.pcfAxis='Unverified'
  const group=groups.get(r.plantLine)
  if(issue||!group)continue
  if((budget-=group.length)<0){r.pcfAxis='Manual review';continue}
  const point=[+r.pcfE/scale,+r.pcfN/scale,+r.pcfU/scale],angles:number[]=[]
  let offPlane=false,boreMismatch=false
  for(const points of group){
   if(points.length!==2)continue
   const [a,b]=points
   const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
   const len2=x*x+y*y+z*z
   if(len2===0)continue
   const t=Math.min(1,Math.max(0,((point[0]-a[0])*x+(point[1]-a[1])*y+(point[2]-a[2])*z)/len2))
   if(Math.hypot(point[0]-a[0]-x*t,point[1]-a[1]-y*t,point[2]-a[2]-z*t)*scale>.1)continue
   if(a[3]!==+r.pcfBore||b[3]!==+r.pcfBore){boreMismatch=true;continue}
   if(Math.abs(z*scale)>.001){offPlane=true;continue}
   angles.push((Math.atan2(y,x)*180/Math.PI+90)%180)
  }
  if(offPlane)r.pcfAxis='Inclined or vertical'
  else if(boreMismatch)r.pcfAxis='Bore mismatch'
  else if(!angles.length)r.pcfAxis='No straight centreline match'
  else if(angles.some(n=>Math.abs(Math.sin((n-angles[0])*Math.PI/180))>1e-6))r.pcfAxis='Ambiguous junction'
  else{r.pcfAxis='Horizontal';r.pcfBearing=fixed(angles[0])}
 }
}
export function parsePCF(text:string):FeedRow[]{
 if(text.length>4e6||text.includes('\0'))throw Error('Use a UTF-8 PCF up to 4 MB.')
 const records:FeedRow[]=[]
 let bore='',coords='',line='',spec='',i=0,part:Entry|undefined,active=false,bad=''
 function end(){
  if(!part)return
  const p=part
  part=undefined
  const data:Entry={plantLine:line,plantSpec:p['PIPING-SPEC']||spec,plantUci:p.UCI||'',plantTag:p.TAG||p['SUPPORT-TAG']||'',plantSkey:p.SKEY||'',pcfDirection:p['SUPPORT-DIRECTION']||p.DIRECTION||''}
  let issue=bad
  try{
   if(!line)throw Error('Missing PIPELINE-REFERENCE.')
   const c=unit(coords,{mm:1,inch:25.4},'coordinate')
   unit(bore,{mm:1,inch:1},'bore')
   const row=(p['CO-ORDS']||'').trim().split(/\s+/)
   if(row.length!==4)throw Error('Expected one CO-ORDS point with a nominal bore.')
   const [e,n,u,size]=row.map(v=>num(v,'CO-ORDS'))
   if(size<=0)throw Error('Bore must be positive.')
   Object.assign(data,{pcfE:fixed(e*c),pcfN:fixed(n*c),pcfU:fixed(u*c),pcfBore:String(size),pcfUnit:bore})
   validateFields(data)
  }catch(e){issue=(e as Error).message}
  records.push({index:i,data,issue})
 }
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)
 for(let j=0;j<lines.length;j++){
  const raw=lines[j],trim=raw.trim()
  if(!trim||trim.startsWith('!')||trim.startsWith('#'))continue
  const key=trim.split(/\s/)[0].toUpperCase(),v=trim.slice(key.length).trim()
  if(!/^\s/.test(raw)){
   end();active=false
   if(key==='UNITS-CO-ORDS'||key==='UNITS-BORE'){
    if(key==='UNITS-BORE'){if(bore&&bore!==v.toUpperCase())throw Error('Mixed PCF bore units.');bore=v.toUpperCase()}
    else {if(coords&&coords!==v.toUpperCase())throw Error('Mixed PCF coordinate units.');coords=v.toUpperCase()}
   }
   if(key==='PIPELINE-REFERENCE'){line=v;spec='';active=true}
   if(key==='SUPPORT'){part=Object.create(null);i=j+1;bad=''}
  }else if(part){
   if(Object.hasOwn(part,key)&&['CO-ORDS','TAG','UCI','SKEY'].includes(key))bad='Ambiguous '+key+'.'
   part[key]=v
  }else if(active&&key==='PIPING-SPEC')spec=v
 }
 end()
 if(!records.length||records.length>5000)throw Error('Expected 1–5,000 PCF SUPPORT records. Use standard indented component attributes.')
 verifyPipeAxes(lines,records,coords==='INCH'?25.4:1)
 const ids=new Set<string>(),dupes=new Set<string>()
 for(const {data:r} of records)if(r.plantUci){if(ids.has(r.plantUci))dupes.add(r.plantUci);ids.add(r.plantUci)}
 for(const row of records)if(dupes.has(row.data.plantUci))row.issue='Duplicate support UCI.'
 return records
}
export const examples={
 PCF:'ISOGEN-FILES ISOGEN.FLS\nUNITS-BORE MM\nUNITS-CO-ORDS MM\nPIPELINE-REFERENCE QA-STEAM-100\n    PIPING-SPEC DEMO\nPIPE\n    END-POINT 5000 2000 3000 100\n    END-POINT 5000 8000 3000 100\nSUPPORT\n    CO-ORDS 5000 4000 3000 100\n    SKEY 01HG\n    UCI d034493c-8cac-4a70-9af2-02c0a72f4477\n',
 'CAESAR II':'NODE,TAG,LOADCASE,FX,FY,FZ,FUNITS,MX,MY,MZ,MUNITS,DX,DY,DZ,DUNITS\n100,PH-001,OPE-1,0,-5,0,kN,0,0,0,Nm,0,15,0,mm\n100,PH-001,TEST,0,2,0,kN,0,0,0,Nm,0,0,0,mm\n',
 AutoPIPE:'Point name,Support identifier,Load combination,Global FX,Global FY,Global FZ,Force unit,Global DX,Global DY,Global DZ,Displacement unit\nA01,PH-001,Operating,0,-5000,0,N,0,15,0,mm\n',
 PipelineStudio:'Line,Station,Case,Pressure,Pressure unit,Temperature,Temperature unit,Flow,Flow unit\nQA-STEAM-100,S01,Operating,1.5,MPa,120,C,15,m3/h\n'
}
export function caesarXml(xml:string){
 if(xml.length>4e6||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Use a plain CAESAR II results XML file up to 4 MB without external declarations.')
 const doc=new DOMParser({onError:()=>{throw Error('Malformed XML.')}}).parseFromString(xml,'application/xml')
 const names=['NODE','TAG','LOADCASE','LCASE_NUM','FX','FY','FZ','FUNITS','MX','MY','MZ','MUNITS','DX','DY','DZ','DUNITS','GUID']
 const rows:string[][]=[names]
 const nodes=doc.getElementsByTagNameNS('*','NODE')
 if(nodes.length>20000)throw Error('Use a smaller restraint report.')
 for(let i=0;i<nodes.length;i++){
  const parent=nodes.item(i)?.parentNode
  if(!parent||parent.nodeType!==1)continue
  let e:typeof parent|null=parent,ok=false
  for(let j=0;j<5&&e;j++,e=e.parentNode)if(e.nodeType===1&&e.nodeName.split(':').at(-1)==='RESTRAINT_SUMMARY_REPORT'){ok=true;break}
  if(!ok)continue
  const item:Entry=Object.create(null)
  for(let c=parent.firstChild;c;c=c.nextSibling){
   if(c.nodeType!==1)continue
   const k=c.nodeName.split(':').at(-1)!
   if(names.includes(k)){
    if(Object.hasOwn(item,k))throw Error('Repeated CAESAR field '+k+'.')
    item[k]=(c.textContent||'').trim()
   }
  }
  rows.push(names.map(k=>item[k]||''))
 }
 if(rows.length===1)throw Error('No NODE rows in RESTRAINT_SUMMARY_REPORT. Use the CSV template for other XML layouts.')
 return rows
}
export function tableFeed(data:string[][],mode:InputMode):FeedRow[]{
 if(data.length<2||data.length>5001||data[0].length>200)throw Error('Use a single header and 1–5,000 result rows.')
 const keys=data[0].map(normalized)
 if(new Set(keys.filter(Boolean)).size!==keys.filter(Boolean).length)throw Error('Duplicate column names. Keep global results only.')
 return data.slice(1).map((row,i)=>{
  const get=(...names:string[])=>names.map(n=>(row[keys.indexOf(n)]||'').trim()).find(Boolean)||''
  const r:Entry={}
  let issue=''
  try{
   if(row.length>keys.length)throw Error('Extra columns. Check the separator.')
   if(mode==='PipelineStudio'){
    r.flowLine=get('LINE','LINEID','PIPELINE','PIPELINEREFERENCE');r.flowNode=get('STATION','NODE','POINT');r.flowCase=get('CASE','SCENARIO','TIME')
    if(!r.flowLine||!r.flowNode||!r.flowCase)throw Error('Supply Line, Station and Case.')
    const p=num(get('PRESSURE'),'pressure'),t=num(get('TEMPERATURE','TEMP'),'temperature')
    r.flowKPa=fixed(p*unit(get('PRESSUREUNIT','PUNIT'),{kpa:1,pa:.001,mpa:1000,bar:100,psi:6.894757293168},'pressure'))
    const tu=get('TEMPERATUREUNIT','TEMPUNIT','TUNIT').replace('°','').toUpperCase()
    if(!['C','F','K'].includes(tu))throw Error('Use C, F or K for temperature.')
    r.flowC=fixed(tu==='F'?(t-32)*5/9:tu==='K'?t-273.15:t)
    if(+r.flowC< -273.15)throw Error('Temperature below absolute zero.')
    r.flowRate=String(num(get('FLOW','FLOWRATE'),'flow'));r.flowUnit=get('FLOWUNIT')
    r.flowBasis=get('PRESSUREBASIS','BASIS')||'Unspecified'
    if(!r.flowUnit)throw Error('Supply a flow unit.')
   }else{
    r.stressNode=get('NODE','POINTNAME','POINT','NODEID');r.stressTag=get('TAG','RESTAG','SUPPORTIDENTIFIER','SUPPORTID')
    r.stressCase=get('LOADCASE','CASE','LCASENAME','LOADCOMBINATION','LOADCOMBINATIONNAME','LCASENUM')
    r.stressSource=mode;r.stressGuid=get('GUID','RESGUID');r.stressNumber=get('LCASENUM')
    if(mode==='AutoPIPE'&&keys.some(key=>/^[FMD][XYZ]$/.test(key)))throw Error('Use only explicitly global AutoPIPE vector columns. Check local forces and moments.')
    if(!r.stressNode||!r.stressCase)throw Error('Provide the point and load case.')
    if(r.stressTag.includes(';'))throw Error('Split multi-tag restraints by support before use.')
    r.forceUnit=get('FUNITS','FORCEUNIT','FORCEUNITS');r.moveUnit=get('DUNITS','DISPLACEMENTUNIT','LENGTHUNIT')
    r.momentUnit=get('MUNITS','MOMENTUNIT')
    for(const axis of 'XYZ'){
     const field=(prefix:string)=>get('GLOBAL'+prefix+axis,...(mode==='CAESAR II'?[prefix+axis]:[]))
     r['f'+axis]=String(num(field('F'),'global F'+axis))
     for(const [key,prefix] of [['m','M'],['d','D']]){
      const val=field(prefix)
      r[key+axis]=val?String(num(val,'global '+prefix+axis)):''
     }
    }
    unit(r.forceUnit,{n:1,kn:1000,kgf:9.80665,lbf:4.4482216152605},'force')
    for(const prefix of ['m','d']){
     const count=[...'XYZ'].filter(a=>r[prefix+a]).length
     if(count!==0&&count!==3)throw Error('Provide the full '+(prefix==='m'?'moment':'displacement')+' vector or leave it blank.')
     if(count&&!r[prefix==='m'?'momentUnit':'moveUnit'])throw Error('Missing '+(prefix==='m'?'moment':'displacement')+' unit.')
    }
   }
   validateFields(r)
  }catch(e){issue=(e as Error).message}
  return {index:i+2,data:r,issue}
 })
}
export function assessment(r:Entry,o:FeedOptions){
 if(!axisOptions.slice(1).includes(o.axis)||!forceOptions.slice(1).includes(o.force))throw Error('Confirm global up and which body receives the force.')
 const axis=o.axis[1],up=o.axis[0]==='+'?1:-1
 const factor=unit(r.forceUnit,{n:1,kn:1000,kgf:9.80665,lbf:4.4482216152605},'force')
 const load=num(r['f'+axis],'force')*factor*up*(o.force===forceOptions[1]?-1:1)
 if(!(load>0))throw Error('Zero load or uplift. Check signs and load path.')
 if([...'XYZ'].some(a=>a!==axis&&num(r['f'+a],'force')!==0)||[...'XYZ'].some(a=>r['m'+a]&&+r['m'+a]!==0))throw Error('Lateral force or moment present. Combined-load review required.')
 const movement=r['d'+axis]?num(r['d'+axis],'displacement')*up*unit(r.moveUnit,{mm:1,m:1000,in:25.4,inch:25.4,cm:10},'displacement'):num(o.move,'signed upward movement (mm)')
 if([...'XYZ'].some(a=>a!==axis&&r['d'+a]&&+r['d'+a]!==0))throw Error('Horizontal movement requires separate review.')
 if(load>1e7||Math.abs(movement)>1e7)throw Error('Review magnitude and units.')
 return {load:fixed(load),move:fixed(Math.abs(movement)),direction:movement<0?'Down':'Up'}
}
export function inputsFromFeed(row:FeedRow,mode:InputMode,d:Design,options:FeedOptions,apply:boolean){
 if(row.issue)throw Error(row.issue)
 const r=row.data,s={...d.s,...r}
 if(mode==='PCF'){
  s.pcfRotation='';s.pcfBearing=r.pcfBearing||'';s.pcfAxis=r.pcfAxis||'Unverified'
  if(r.pcfUnit==='MM'&&d.s.nb&&+d.s.nb!==+r.pcfBore)throw Error('Nominal bore differs. Check the drawing before linking.')
  if(d.s.plantLine&&d.s.plantLine!==r.plantLine)throw Error('PCF line differs from the current line.')
 }else if(mode==='PipelineStudio'){
  if(s.plantLine&&s.plantLine!==r.flowLine)throw Error('Hydraulic line differs from the current line.')
  s.plantLine=r.flowLine
 }else{
  if(s.plantNode&&s.plantNode!==r.stressNode)throw Error('Stress node differs from the current plant node.')
  s.plantNode=r.stressNode
  s.stressAxis=options.axis;s.stressConvention=options.force
  s.stressLoad='';s.stressMove='';s.stressDirection=''
  if(apply){
   if(r.stressTag&&r.stressTag.trim().toLowerCase()!==d.tag.trim().toLowerCase()&&r.stressTag!==s.plantTag)throw Error('The source support identifier differs from the drawing tag. Review the mapping or link for reference only.')
   if(d.custom.length||d.mode>1||d.template==='Rigid rod')throw Error('Use a generated spring or constant drawing for automatic reselection.')
   const result=assessment(r,options)
   Object.assign(s,result,{unit:'N',stressLoad:result.load,stressMove:result.move,stressDirection:result.direction,tareKg:'',netKN:''})
  }
 }
 const design={...d,s,...(apply?{source:undefined}:{})}
 if(apply){
  const m=select(d.mode,s)[0]
  if(!m||m.held||d.mode===0&&!['VS','VSF','VSH'].includes(m.id))throw Error('No verified spring match for this case and mounting.')
  design.source=m
 }
 designSchema.parse(design)
 return design
}
export function pcfTable(rows:FeedRow[]){
 return [headers,...rows.filter(r=>!r.issue).map(({data:r})=>{
  const fields:Entry={System:r.plantLine,Line:r.plantLine,Tag:r.plantTag,DN:r.pcfUnit==='MM'?r.pcfBore:'',PCF_E_mm:r.pcfE,PCF_N_mm:r.pcfN,PCF_U_mm:r.pcfU,UCI:r.plantUci,Pipe_spec:r.plantSpec,PCF_bore:r.pcfBore,PCF_unit:r.pcfUnit,SKEY:r.plantSkey,PCF_axis:r.pcfAxis,PCF_bearing:r.pcfBearing||'',Notes:'Confirm PCF point and nominal bore. Enter verified design inputs before sizing.'}
  return headers.map(k=>fields[k]||'')
 })]
}
