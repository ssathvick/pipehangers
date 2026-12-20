import {makeDesign,arrangement,nominal,refreshSelection,type Design} from './drawing.ts'
import {select,loadN,springRow,type Criteria} from './selection.ts'
import {linkedFigure,profile,resetFigure,canSize,holdReason,lookup} from './accessories.ts'
import {product,type Product} from './catalog.ts'
import {designSchema} from './schema.ts'
import {bill,review,components} from './materials.ts'
import {checkCases,withTare} from './engineering.ts'
import Papa from 'papaparse'

export const headers=['Tag','Figure','Load','Unit','Travel','Direction','DN','Temperature','Length','OD','Span','Offset','Insulation','Hydro_kN','Project','Client','System','Drawing','Revision','Variant','Thread','Flange','Height','Rod_centres','Bend_radius','Strut','Eye_length','Force_axis','Density','Cradle','Cross_travel','Type','Range','Variation','Load_reserve','Travel_reserve','Length_unit','Temp_unit','Grid','North','Notes','Coating','Services','Watermark','Travel_limit','Case','Extra_kN','Move_X','Move_Z','Weld','Angle_limit','Size','Fitting_reserve','Friction','Install_reserve','Tare_kg','Arrangement','Spacing','Easting_m','Northing_m','Elevation_m','EPSG','Datum','Line','Node','Pipe_spec','UCI','SKEY','PCF_E_mm','PCF_N_mm','PCF_U_mm','PCF_bore','PCF_unit','Chainage_m','Code_basis','Edition','Design_reference','PCF_axis','PCF_bearing']
export const template=[headers,['QA-001','VS','5','kN','15','Up','100','100','','114.3','1200','0','0','0','Sample set','Example','Steam'],['QA-002','H1','5','kN','15','Up','100','100','','114.3','1300','10','0','0','Sample set','Example','Steam'],['QA-003','RS','5','kN','','','','','1800','','','','','','Sample set','Example','Steam']]
export const toCSV=(rows:(string|number)[][])=>'\uFEFF'+Papa.unparse(rows,{escapeFormulae:/^[=+@\t\r]|^-(?!\d)/,newline:'\r\n'})
export function parseTable(text:string){
 const {data,errors}=Papa.parse<string[]>(text.trimStart(),{skipEmptyLines:'greedy',delimitersToGuess:[',','\t',';']})
 if(errors.length)throw Error('Invalid table. Check the quotes, column count and separators.')
 return data
}
type Cells=Record<string,string>
export type ImportRow={row:number,tag:string,figure:string,issue:string,design?:Design}
type Catalog=Map<string,Product>
const norm=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'')
const aliases:Cells={mark:'Tag',supporttag:'Tag',hanger:'Tag',model:'Figure',supporttype:'Figure',operatingload:'Load',loadunit:'Unit',movement:'Travel',verticalmovement:'Travel',movey:'Travel',bore:'DN',nb:'DN',pipesize:'DN',temp:'Temperature',pipeod:'OD',pinspacing:'Length',systemname:'System',projectname:'Project',drawingnumber:'Drawing',rev:'Revision'}
export function fieldName(v:string){return headers.find(h=>norm(h)===norm(v))||Object.entries(aliases).find(([key])=>key===norm(v))?.[1]||''}
export function tagKey(d:Pick<Design,'title'|'client'|'system'|'tag'>){
 return JSON.stringify([d.client,d.title,d.system,d.tag].map(v=>v.trim().toUpperCase()))
}
const validateNumber=(k:string,v:string,min=-1e7)=>{
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)||!Number.isFinite(+v)||+v<min||+v>1e7)throw Error('Check '+k+'.')
 return +v
}
function allowed(value:string,values:string[],label:string){
 const v=values.find(x=>x.toLowerCase()===value.toLowerCase())
 if(!v)throw Error(label+' must be '+values.join(' / ')+'.')
 return v
}
export function fromCells(row:Cells,cat:Catalog):Design{
 const fig=row.Figure.toUpperCase(),p=cat.get(fig)
 if(!row.Tag)throw Error('Tag required.')
 if(!p)throw Error('Figure is not published.')
 if(!canSize(fig))throw Error(holdReason(fig))
 const mode=linkedFigure(fig)?10:p.mode
 const d={...makeDesign(),uid:crypto.randomUUID()}
 const scale=allowed(row.Length_unit||'mm',['mm','in'],'Length unit')==='in'?25.4:1
 const len=(k:string,def?:number,min=0)=>row[k]?Number((scale*validateNumber(k,row[k],min)).toFixed(6)):def
 const unit=allowed(row.Unit,['N','kN','kgf','lbf'],'Force unit')
 const load=validateNumber('load',row.Load,1e-10)
 const num=(k:string,def:string,min=0)=>row[k]?String(validateNumber(k,row[k],min)):def
 const info=profile(fig,row.Variant||undefined)
 if(mode===10&&!info.records.length)throw Error('Unknown variant for this figure.')
 if(mode===10&&info.axes.length>1&&!row.Force_axis)throw Error('Specify the single force axis.')
 const tempUnit=allowed(row.Temp_unit||'C',['C','F'],'Temperature unit')
 let temp=row.Temperature?validateNumber('temperature',row.Temperature):undefined
 if(temp!==undefined&&tempUnit==='F')temp=+((temp-32)*5/9).toFixed(6)
 if(mode<=1&&(!row.DN||temp===undefined||!row.Span||!row.OD))throw Error('Suspensions require DN, OD, span and temperature.')
 const nb=num('DN','',1)
 const distance=len('Travel')
 if([0,1,5,8].includes(mode)&&distance===undefined)throw Error('Travel required.')
 const type=allowed(row.Type||(fig==='VSF'?'F':'A'),['A','B','C','D','E','F'],'Spring type')
 const pressure=mode===10?info.first?.ins:undefined
 const insulation=len('Insulation',pressure??0)!
 if(pressure&&pressure!==insulation)throw Error('Insulation conflicts with this saddle.')
 if(mode===6&&(!row.Insulation||!row.Density))throw Error('Density and insulation required.')
 let s:Criteria={...d.s,...(mode===10?resetFigure(fig,row.Variant||undefined):{}),
  unit,load:String(load),nb,temp:temp==null?'':String(temp),move:String(distance??''),type,
  direction:allowed(row.Direction||(mode===0?'':'Up'),['Up','Down'],'Direction'),
  range:allowed(row.Range||'Automatic',['Automatic','VS1','VS2','VS3','VS4','VS5'],'Range'),
  variation:num('Variation','25'),reserveLoad:num('Load_reserve',''),reserveTravel:num('Travel_reserve',''),
  maxTravel:String(len('Travel_limit')??''),series:fig==='VSH'?'High load':mode===0?'Standard':'Automatic',
  layout:fig==='V1'?'Vertical':'Horizontal',clamp:mode===3?fig:'PA2',strutClamp:mode===4?fig:'RY3',rod:fig==='RA2'&&row.Variant==='RA3'?'RA3':'RA2',
  length:String(len('Length')??''),other:String(len('Cross_travel',0)),dust:fig==='SL07DS'?'Yes':'No',insulation:String(insulation),
  density:num('Density','240'),cradle:String(len('Cradle')??''),guide:['CGS-C','CGS-D'].includes(fig)?'Yes':'No',lift:['CGS-B','CGS-D'].includes(fig)?'Yes':'No',
  lagging:String(insulation),flange:String(len('Flange')??''),height:String(len('Height')??''),thread:row.Thread?String(validateNumber('metric thread',row.Thread.replace(/^M/i,''),1)):'',
  forceAxis:row.Force_axis?allowed(row.Force_axis,info.axes,'Axis'):info.axes[0]||'',spanS:String(len('Rod_centres')??''),radius:num('Bend_radius','1.5'),eyeLength:String(len('Eye_length')??''),strutSize:row.Strut,
  friction:num('Friction',''),installReserve:String(len('Install_reserve')??''),coating:row.Coating,services:row.Services,watermark:row.Watermark,weld:row.Weld,testCase:row.Case,extraLoad:num('Extra_kN',''),
  motionX:String(len('Move_X',undefined,-1e7)??''),motionZ:String(len('Move_Z',undefined,-1e7)??''),angularLimit:num('Angle_limit',''),fittingReserve:num('Fitting_reserve','')}
 if(+s.fittingReserve>100||+s.angularLimit>90||s.angularLimit==='0'||+s.reserveLoad>100||+s.reserveTravel>100)throw Error('Check angle or reserves.')
 if(row.Tare_kg){
  if(mode>1)throw Error('Tare applies to hanger loads only.')
  s=withTare(s,String(loadN(s)/1000),num('Tare_kg',''))
 }
 for(const [key,v] of Object.entries({plantLine:row.Line,plantNode:row.Node,plantSpec:row.Pipe_spec,plantUci:row.UCI,plantSkey:row.SKEY,plantChain:num('Chainage_m','',-1e7),plantStandard:row.Code_basis,plantEdition:row.Edition,plantBasis:row.Design_reference}))if(v)s[key]=v
 if(row.PCF_E_mm||row.PCF_N_mm||row.PCF_U_mm||row.PCF_bore||row.PCF_unit){
  if(!row.Line||!row.PCF_E_mm||!row.PCF_N_mm||!row.PCF_U_mm||!row.PCF_bore)throw Error('Supply a complete PCF line, coordinate and bore.')
  s.pcfE=num('PCF_E_mm','',-1e7);s.pcfN=num('PCF_N_mm','',-1e7);s.pcfU=num('PCF_U_mm','',-1e7)
  s.pcfAxis=row.PCF_axis||'Unverified';s.pcfBearing=num('PCF_bearing','')
  s.pcfBore=num('PCF_bore','',0.000001);s.pcfUnit=allowed(row.PCF_unit,['MM','INCH'],'PCF unit')
  if(s.pcfUnit==='MM'&&s.nb&&+s.nb!==+s.pcfBore)throw Error('Nominal bore differs from PCF.')
 }
 const typeOfSupport=allowed(row.Arrangement||'Single',['Single','Trapeze'],'Arrangement')
 if(typeOfSupport==='Trapeze'){
  if(!row.Spacing||mode>1||type==='F')throw Error('A trapeze requires a suspended product and hanger spacing.')
  d.template=typeOfSupport;d.spacing=len('Spacing',undefined,.01)
 }
 if(row.Easting_m||row.Northing_m||row.Elevation_m||row.EPSG||row.Datum){
  if(!row.Datum||!row.North)throw Error('Include datum and north angle with survey coordinates.')
  d.wkid=validateNumber('EPSG',row.EPSG);d.datum=row.Datum
  d.east=validateNumber('Easting_m',row.Easting_m);d.north=validateNumber('Northing_m',row.Northing_m)
  d.elevation=validateNumber('Elevation_m',row.Elevation_m)
 }
 const m=select(mode,s).find(m=>(m.id===fig||fig==='PCS')&&(!row.Size||m.code===row.Size)&&cat.has(m.id))
 if(!m||m.held)throw Error('No verified table match. Check required inputs, units and size code.')
 const od=lookup(m.code)?.od??([3,4].includes(mode)&&m.id!=='PA10'?parseFloat(m.details[0]):undefined)
 const entered=len('OD',undefined,0.00001)
 if(od&&entered&&Math.abs(entered-od)>.0999)throw Error('OD differs from the catalog row.')
 Object.assign(d,{s,source:m,mode,tag:row.Tag,title:row.Project||'Imported supports',client:row.Client,system:row.System,revision:row.Revision,drawing:row.Drawing,notes:row.Notes,
  od:entered??od??nominal[nb]??(+nb||d.od),insulation,span:len('Span',1200,.00001),offset:len('Offset',0,-1e7),grid:row.Grid,orientation:num('North','0',-360),hydro:+num('Hydro_kN','0')})
 const parsed=designSchema.safeParse(d)
 if(!parsed.success)throw Error('Check field lengths and dimensions.')
 const generated=arrangement(d)
 if(!generated.match||generated.match.code!==m.code||generated.parts.some(p=>product(p.id)&&!cat.has(p.id)))throw Error('An assembly component is unavailable.')
 return d
}
export function importRows(data:string[][],mapping:string[],cat:Catalog){
 if(!data.length||data.length>100)throw Error('Use 1–100 data rows per import.')
 const mapped=mapping.filter(Boolean)
 if(!['Tag','Figure','Load','Unit'].every(k=>mapped.includes(k))||new Set(mapped).size!==mapped.length||mapped.some(k=>!headers.includes(k)))throw Error('Map Tag, Figure, Load and Unit once each. Remove duplicate assignments.')
 const out:ImportRow[]=data.map((line,i)=>{
  const cells=Object.fromEntries(headers.map(k=>[k,(line[mapping.indexOf(k)]||'').trim()]))
  const base={row:i+2,tag:cells.Tag,figure:cells.Figure}
  try{
   const design=fromCells(cells,cat)
   return {...base,design,issue:design.source?.fit?'Fit only · capacity held':arrangement(design).warnings.join(' ')||'Preliminary match'}
  }catch(e){return {...base,issue:(e as Error).message}}
 })
 return rejectDuplicates(out)
}
export function rejectDuplicates(rows:ImportRow[]){
 const counts=new Map<string,number>()
 for(const r of rows)if(r.design){const key=tagKey(r.design);counts.set(key,1+(counts.get(key)||0))}
 return rows.map(r=>r.design&&counts.get(tagKey(r.design))!>1?{...r,issue:'Duplicate tag within this project and system.',design:undefined}:r)
}
export function restoreSet(text:string,cat:Catalog){
 const data=JSON.parse(text)
 const set=data?.format==='phs-drawing-set-1'?data.drawings:[data]
 if(!Array.isArray(set)||!set.length||set.length>100)throw Error('Invalid drawing set.')
 return rejectDuplicates(set.map((v,i)=>{
  const x=designSchema.safeParse(v)
  if(!x.success)return {row:i+1,tag:'—',figure:'—',issue:'Invalid PHS file.'}
  const design=refreshSelection(x.data as Design)
  design.uid??=crypto.randomUUID()
  if(!design.tag.trim()||!design.title.trim()||design.custom.some(p=>product(p.id)&&!cat.has(p.id))||design.source&&!cat.has(design.source.id))return {row:i+1,tag:design.tag,figure:'—',issue:'Check identifiers or unpublished parts.'}
  return {row:i+1,tag:design.tag,figure:design.source?.id||'Assembly',design,issue:'Restored for review. Recheck inputs and manual changes.'}
 }))
}
export function transferIssue(d:Design,cat:Catalog,parts=components(d)){
 const a=arrangement(d)
 if(!d.custom.length&&(!a.match||a.match.held||d.source&&d.template!=='Rigid rod'&&(a.match.code!==d.source.code||d.source.id!==a.match.id)))return 'Missing or changed selection.'
 if(!d.custom.length&&a.match?.code.startsWith('VS')&&!select(d.mode,d.s).some(r=>r.id===a.match?.id&&r.code===a.match.code))return 'Spring selection is no longer valid.'
 for(const p of parts){
  if(product(p.id)&&(!cat.has(p.id)||!canSize(p.id))||/^On hold ·|unsized/i.test(p.label))return 'Held or unpublished component.'
  if(['VS','VSF','VSH'].includes(p.id)){
   const r=springRow(p.label)
   if(!r||r.id!==p.id||r.hold)return r?.hold||'Unknown spring code.'
  }
 }
 return ''
}
export function adjustments(designs:Design[]){
 const rows:(string|number)[][]=[['Project','System','Tag','Revision','Reference','Support','Operating N per hanger','Travel mm','Direction','Cold N','Rate N/mm','Variation %','Hydro kN','Known assembly kg','Unweighed lines','Priced assembly INR','Unpriced lines','Basis','Review']]
 for(const d of designs){
  const parts=components(d),items=bill(d,parts),hot=loadN(d.s),travel=+d.s.move
  const match=arrangement(d).match
  const known=items.reduce((n,b)=>n+(b.mass??0)*b.qty,0)
  const cost=items.reduce((n,b)=>n+Math.round((b.price??0)*b.qty*100),0)/100
  parts.forEach((p,i)=>{
   if(!['VS','VSH','VSF','V1','H1'].includes(p.id))return
   const variable=springRow(p.label)
   const current=match&&p.id===match.id&&p.label===match.code&&select(d.mode,d.s).some(m=>m.id===p.id&&m.code===p.label)&&Number.isFinite(hot)&&hot>0
   const valid=current&&!d.custom.length
   const rate=valid&&variable?.id===p.id?variable.rate:undefined
   const cold=rate?hot+(d.s.direction==='Down'?-1:1)*rate*travel:undefined
   rows.push([d.title,d.system,d.tag,d.revision||'',d.tag+'-'+(i+1),p.label,valid?hot:'',valid?travel:'',valid?d.s.direction:'',cold==null?'':+cold.toFixed(5),rate??'',cold==null?'':+(Math.abs(cold-hot)*100/hot).toFixed(4),d.hydro,items.some(b=>b.mass!=null)?+known.toFixed(5):'',items.filter(b=>b.qty&&b.mass==null).length,items.some(b=>b.price!=null)?cost:'',items.filter(b=>b.qty&&b.price==null).length,
    !valid?'Manual or unresolved. Check each occurrence.':rate?'PHS 2020 p. '+variable!.page:'Confirm constant setting with PHS',
    [...(valid?match.details:[]),...checkCases(d,parts),'Assembly amounts repeat per occurrence. Review only.'].join(' | ')])
  })
 }
 return rows
}
export function register(designs:Design[]){
 return [['Client','Project','System','Tag','Drawing','Revision','Stage','Figure','Size','Load N','Movement mm','Direction','DN','OD mm','Temp C','Span mm','Offset mm','Insulation mm','Hydro kN','Grid','North','Easting','Northing','Elevation','Finish requested','Services requested','Weld reference','Parts qty','Review findings','Model','Spring load reserve %','Spring travel reserve %','Fittings reserve %','Travel limit mm','Case checks','Watermark','Line','Node','Pipe spec','PCF UCI','Code basis','Edition','Design reference'],
 ...designs.map(d=>{
  const match=arrangement(d).match,n=loadN(d.s)
  return [d.client,d.title,d.system,d.tag,d.drawing||'',d.revision||'',d.stage||'Work in progress',match?.id||'',match?.code||'',Number.isFinite(n)?n:'',d.s.move,d.s.direction,d.s.nb,d.od,d.s.temp,d.span,d.offset,d.insulation,d.hydro,d.grid,d.orientation,d.east??'',d.north??'',d.elevation??'',d.s.coating||'',d.s.services||'',d.s.weld||'',bill(d).reduce((t,b)=>t+b.qty,0),review(d).flatMap(g=>g.findings).join(' | '),d.custom.length?'Manual · size is a suggestion':'Generated',d.s.reserveLoad||'',d.s.reserveTravel||'',d.s.fittingReserve||'',d.s.maxTravel||'',checkCases(d,components(d)).join(' | '),d.s.watermark||'',d.s.plantLine||'',d.s.plantNode||'',d.s.plantSpec||'',d.s.plantUci||'',d.s.plantStandard||'',d.s.plantEdition||'',d.s.plantBasis||'']
 })]
}
