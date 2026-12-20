import {arrangement,type Design,type Part} from './drawing.ts'
import {drawingType,identityIssue,geoReady} from './coordination.ts'
import {product,pdf,names} from './catalog.ts'
import {lookup} from './accessories.ts'
import {evidence,type Evidence} from './provenance.ts'
import publishedWeights from './weightData.json' with {type:'json'}
import {checkCases} from './engineering.ts'
import {cadFindings} from './cadReview.ts'
import {springRow} from './selection.ts'
import type {Row} from 'write-excel-file/browser'
export const steel:Record<string,string>={beam:'I-beam',column:'Steel column',channel:'Channel',angle:'Angle section',brace:'Diagonal brace',plate:'Plate',pipe:'Pipe',rod:'Hanger rod'}
export function components(d:Design){return d.custom.length?d.custom:arrangement(d).parts}
function dimensionsOf(p:Part,duty=false){
 if(p.training?.spec){
  const {od,insulation,load}=p.training.demand.fit
  return 'Demo · '+p.training.spec+(duty||p.training.drawing||p.training.reference?' · OD '+od+' mm · '+insulation+' mm insulation · '+load+' kN':'')
 }
 return (p.training?'Demo view · ':'')+[p.width,p.height,p.depth].map(n=>+n.toFixed(2)).join(' × ')
}
function itemKey(p:Part,dimensions=dimensionsOf(p)){return JSON.stringify([p.id,p.label,dimensions,p.material||''])}
function partEvidence(p:Part,temperature:string):Evidence|undefined{
 const grade=evidence(p.id,p.label,temperature)
 if(grade)return grade
 const row=lookup(p.label)
 if(row?.id===p.id){
  const book=p.id==='RWC'?'R':row.p>=120?'B':'A'
  return {grade:'',scope:row.fit?'Dimensional fit only':'Size reference',source:names[book]+' p. '+row.p,href:pdf(book,row.p),
   note:(row.fit?'Capacity on hold. ':'Preliminary single-load check only. ')+'Schematic envelope. Confirm material, service and connections with PHS.'}
 }
 if(/^CGS-[A-D]$/.test(p.id)&&p.label.startsWith(p.id+' · DN'))
  return {grade:'',scope:'Vertical bearing only',source:names.K+' p. 2',href:pdf('K',2),note:'Confirm creep, steel, uplift and lateral capacity with PHS.'}
}
// kgf in the published weight column gives the corresponding kg value at standard gravity.
export function unitWeight(p:Part){
 const label=p.id==='RWC'?p.label.split(' · ')[0]:p.label
 const code=p.id==='RS'?label+'@'+p.width:label
 if(!(label.startsWith(p.id+'-')||label.startsWith(p.id+'M'))||!Object.hasOwn(publishedWeights,code))return
 const [v,pg,b]=publishedWeights[code as keyof typeof publishedWeights]
 const book=b as 'D'|'A',page=Number(pg)
 return {kg:Number(v),source:names[book]+' p. '+page+' ('+v+' kgf)',href:pdf(book,page)}
}
export function bill(d:Design,parts=components(d)){
 const map=new Map<string,{idx:number,key:string,refs:number[],label:string,name:string,dimensions:string,qty:number,weight?:ReturnType<typeof unitWeight>,mass?:number,price?:number,material:string,reference?:Evidence,extra?:number}>()
 parts.forEach((p,i)=>{
  const dimensions=dimensionsOf(p,d.s.demoDuty==='1')
  const key=itemKey(p,dimensions)
  const group=map.get(key)
  if(group){group.refs.push(i);group.qty++;return}
  map.set(key,{idx:map.size+1,refs:[i],key,label:p.label,name:p.id==='demo-insulation'?'Pipe insulation (demo)':steel[p.id]||product(p.id)?.name||p.id,dimensions,qty:1,weight:unitWeight(p),reference:partEvidence(p,p.training?String(p.training.demand.c.temp):d.s.temp),material:p.training?.geometry?.grade||p.material||'',price:d.prices[p.label]})
 })
 const list=[...map.values()].map(b=>({...b,...d.adjustments?.[b.key],mass:d.adjustments?.[b.key]?.mass??b.weight?.kg,...(/^On hold ·/.test(b.label)?{qty:0}:{})}))
 d.extras?.forEach((v,i)=>list.push({idx:list.length+1,refs:[],key:'extra'+i,label:v.code,dimensions:'',name:v.name,qty:v.qty,mass:v.mass,weight:undefined,price:v.price,material:v.material,extra:i}))
 return list
}
export type Bill=ReturnType<typeof bill>
// An occurrence is identified by its reference, never by the visible row order or label.
export function partRow(rows:Bill,i:number){return rows.find(row=>row.refs.includes(i))!}

// Both the Parts editor and PHSSET edit one occurrence at a time. The BOM editor
// instead sets a shared project grade. An explicit blank is a real grade edit.
export function editGrades(d:Design,parts:Part[],edits:Map<number,string>){
 const gradeKey=(p:Part)=>itemKey(p,dimensionsOf(p,d.s.demoDuty==='1'))
 const rows=bill(d,parts),custom=parts.slice(),adjustments={...d.adjustments}
 const changed=new Map([...edits].filter(([i,grade])=>partRow(rows,i).material!==grade))
 if(!changed.size)return {custom,adjustments}
 // If the destination key has an override, keep its existing members on
 // their displayed grade. Otherwise that override would mask the new value.
 for(const [i,material] of changed){
  custom[i]={...parts[i],material}
  const key=gradeKey(custom[i]),override=adjustments[key]?.material
  if(override===undefined||override===material)continue
  for(const j of rows.find(r=>r.key===key)?.refs??[])if(!changed.has(j))changed.set(j,override)
 }
 const after=bill(d,custom)
 // Rebuild only the affected rows. In a split, keep the name and rate
 // with the original grade, even if clearing the edited part reused its key.
 for(const i of changed.keys()){
  delete adjustments[gradeKey(parts[i])]
  delete adjustments[gradeKey(custom[i])]
 }
 for(const row of rows){
  const adj=d.adjustments?.[row.key]
  if(!adj||!row.refs.length)continue
  const retained=row.refs.find(i=>!changed.has(i)||changed.get(i)===row.material)
  const dest=partRow(after,retained??row.refs[0])
  const sameMembers=dest.refs.length===row.refs.length&&row.refs.every(i=>dest.refs.includes(i))
  if(retained===undefined&&!sameMembers)continue
  const keep={...adj}
  if(retained===undefined||dest.key!==row.key)delete keep.material
  if(!sameMembers)delete keep.qty
  if(retained===undefined)delete keep.mass
  if(Object.keys(keep).length)adjustments[dest.key]=keep
  else delete adjustments[dest.key]
 }
 return {custom,adjustments}
}
export function review(d:Design){
 const title:string[]=[],bom:string[]=[],model:string[]=[],project:string[]=[]
 const a=arrangement(d),parts=d.custom.length?d.custom:a.parts,items=bill(d,parts)
 const warnings=d.custom.length?['Manual geometry requires independent load, fit and connection checks.',...a.warnings]:[...a.warnings]
 warnings.push(...cadFindings(d,parts))
 if(a.match?.note&&(!d.custom.length||parts.some(p=>p.label===a.match?.code)))warnings.push(a.match.note)
 for(const p of parts){
  if(!['VS','VSF','VSH'].includes(p.id))continue
  const row=springRow(p.label)
  if(!row||row.id!==p.id)warnings.push('Check the spring type and code for '+p.label+'.')
  else if(row.hold)warnings.push(row.hold)
  else if(row.thread&&row.thread!==p.thread)warnings.push('Verify the M'+row.thread+' thread required for '+p.label+'.')
 }
 if(d.custom.some(p=>['rod','RA2'].includes(p.id)&&Math.abs(p.angle%180)>4&&Math.abs(p.angle%180)<176))warnings.push('Manual rod angle exceeds 4°. Verify horizontal travel.')
 if(d.custom.some(p=>/check size|unsized|verify/i.test(p.label)))warnings.push('Resolve all unsized components.')
 const missing=(fields:Record<string,string|undefined>)=>Object.keys(fields).filter(k=>!fields[k]?.trim())
 const required=missing({'document owner':d.company,'drawing number':d.drawing,'project title':d.title,'prepared by':d.drawn,'approval person':d.approver,'issue date':d.issue})
 if(required.length)title.push('Missing drawing fields include '+required.join(', ')+'.')
 if(d.issue&&(!/^\d{4}-\d\d-\d\d$/.test(d.issue)||!Number.isFinite(Date.parse(d.issue))||new Date(d.issue).toISOString().slice(0,10)!==d.issue))title.push('Enter a valid calendar issue date.')
 const controls=missing({client:d.client,system:d.system,tag:d.tag,revision:d.revision,checker:d.checked,discipline:d.discipline})
 if(controls.length)project.push('Missing project details include '+controls.join(', ')+'.')
 if(!d.requirements?.trim()||!d.executionPlan?.trim())project.push('Confirm the client exchange requirements and BIM execution plan references.')
 if(!d.grid.trim()||!geoReady(d))project.push('Check the grid, UTM zone, surveyed origin, angle and datum. Incomplete survey data gives a local model.')
 if(d.drawn?.trim()&&d.drawn.trim().toLowerCase()===d.checked?.trim().toLowerCase())project.push('Verify independent checking. The preparer and checker entries match.')
 const issue=identityIssue(d,parts)
 if(issue)model.push(issue)
 if(parts.some(p=>![p.x,p.y,p.z,p.angle].every(Number.isFinite)||![p.width,p.height,p.depth].every(n=>Number.isFinite(n)&&n>0)))model.push('Check component coordinates and dimensions before model exchange.')
 const refs=items.flatMap(b=>b.refs)
 if(!d.tag.trim()||refs.length!==parts.length||new Set(refs).size!==parts.length||parts.some((_,i)=>!refs.includes(i)))model.push('Every occurrence needs a tag and exactly one parts-list reference.')
 const lines=(pred:(b:Bill[number])=>boolean)=>items.filter(pred).map(b=>b.idx).join(', ')
 const unnamed=lines(b=>!b.label.trim()||!b.name.trim()),qty=lines(b=>!Number.isSafeInteger(b.qty)||b.qty<1),grades=lines(b=>!b.material.trim()&&!b.reference?.grade),catalogued=lines(b=>!b.material.trim()&&!!b.reference?.grade)
 if(unnamed)bom.push('Supply part numbers and descriptions for items '+unnamed+'.')
 if(qty)bom.push('Check positive whole-piece quantities for items '+qty+'.')
 if(catalogued)project.push('Confirm the PHS catalogue grade and scope for items '+catalogued+'.')
 if(grades)project.push('Specify material or grade for items '+grades+'. See the parts list for sources.')
 for(const b of items){
  const r=b.reference
  if(!b.material.trim()&&r&&!r.grade)project.push('Item '+b.idx+' · '+r.note)
 }
 if(d.approver?.trim()&&d.drawn?.trim().toLowerCase()===d.approver.trim().toLowerCase())project.push('The preparer and approval person match. Check the authorisation rules.')
 if(items.some(b=>b.refs.length&&b.qty!==b.refs.length))model.push('Edited BOM quantities differ from modeled quantities. Check items '+lines(b=>!!b.refs.length&&b.qty!==b.refs.length)+'.')
 if(Object.keys(d.adjustments||{}).some(k=>!items.some(b=>b.key===k)))bom.push('A size or code changed. Review the revised BOM and prices.')
 if(items.some(b=>b.extra!=null))project.push('Reconcile additional purchase lines separately. They have no model geometry.')
 if(items.some(b=>b.material&&b.refs.some(i=>parts[i].material?.trim()&&parts[i].material?.trim()!==b.material.trim())))model.push('A parts-list grade overrides the component material. Reconcile before issue.')
 if(new Set(items.map(b=>JSON.stringify([b.label.trim(),b.dimensions,b.material.trim(),b.name.trim()]))).size<items.length)bom.push('Review duplicate entries for the same part specification.')
 if(parts.length>20||items.some(b=>b.label.length>24||b.name.length>35||b.material.length>19)||[d.title,d.company,d.drawing,d.approver,d.checked,d.drawn,d.client,d.system,...items.flatMap(b=>[b.label,b.name,b.material])].some(x=>x&&/[^\x20-\xff]/.test(x)))project.push('Check printed labels and callouts for truncation, glyphs or crowding. Use the workbook for complete text.')
 return [
  {section:'Drawing control',basis:'IS 11665 / ISO 7200',findings:title},
  {section:'Parts list',basis:'IS 11666 / ISO 7573',findings:bom},
  {section:'Model and quantities',basis:'IFC coordination',findings:model},
  {section:'Project information',basis:'PHS review',findings:project},
  {section:'Engineering review',basis:'PHS catalogue',findings:[...new Set(warnings)]}
 ]
}
export function checks(d:Design){return review(d).flatMap(g=>g.findings)}
export function reviewReport(d:Design){
 const rows=bill(d)
 return {scope:'Document and coordination checks only. Obtain independent engineering review before issue.',generated:new Date().toISOString(),
  project:d.title,tag:d.tag,drawing:d.drawing||'',revision:d.revision||'',documentType:drawingType,stage:d.stage||'Work in progress',
  cases:checkCases(d,components(d)),checks:review(d),survey:geoReady(d)?'UTM reference supplied':'Local model',
  items:rows.map(r=>({item:r.idx,number:r.label,description:r.name,material:r.material,reference:r.reference,unitMassKg:r.mass,massSource:massSource(r,d),totalMassKg:r.mass==null?undefined:r.mass*r.qty,unit:'No.',quantity:r.qty,modelCount:r.refs.length,references:r.refs.map(i=>d.tag+'-'+(i+1)),source:r.extra==null?'Model':'Additional'})),
  outstanding:['Verify the document register and approval authority.','Check survey, model detail and exchange against the client brief.','Confirm material, load, travel, fit, test conditions and connections.']}
}
const money=(n:number)=>Math.round(n*100)/100
export function massSource(r:Bill[number],d:Design){
 return r.mass==null?'':r.weight&&d.adjustments?.[r.key]?.mass==null?r.weight.source:'Project entry'
}
export function schedule(d:Design,rows=bill(d)):(string|number)[][]{
 return [['Client','Project','Pipe system','Tag','Drawing','Revision','Item','Part number','Part name','Material / grade',d.custom.some(p=>p.training)?'Demo size / W x H x D (mm)':'Technical data W x H x D (mm)','References','Model count','Qty','Unit','Rate INR','Amount INR','Status','Prepared by','Checked by','Issue date','Owner','Approval person','Document type','Discipline','Source','Exchange requirements','Execution plan','PHS grade option','Material scope','Material source','Material review','Spring rate N/mm','Spring rate source','Unit mass kg','Known mass kg','Mass source'],
 ...rows.map(b=>[d.client,d.title,d.system,d.tag,d.drawing||'',d.revision||'',b.idx,b.label,b.name,b.material,b.dimensions,b.refs.map(i=>d.tag+'-'+(i+1)).join(', '),b.refs.length,b.qty,'No.',b.price??'',b.price==null?'':money(b.qty*b.price),d.stage||'Work in progress',d.drawn||'',d.checked||'',d.issue||'',d.company||'',d.approver||'',drawingType,d.discipline||'',b.extra==null?'Model':'Additional',d.requirements||'',d.executionPlan||'',b.reference?.grade||'',b.reference?.scope||'',b.reference?.source||'',b.reference?.note||'',b.reference?.rate??'',b.reference?.ratePage?'PHS 2020 p. '+b.reference.ratePage:'',b.mass??'',b.mass==null?'':b.mass*b.qty,massSource(b,d)])]
}
export function delimited(d:Design,rows:Bill,sep=','){
 return '\ufeff'+schedule(d,rows).map(r=>r.map(v=>{
  const s=String(v).replace(/[\r\n\t]/g,' ').replace(/^(\s*[=+\-@])/,"'$1")
  return sep===','?'"'+s.replaceAll('"','""')+'"':s
 }).join(sep)).join('\r\n')
}
export function consolidate(data:(string|number)[][]){
 const totals=new Map<string,(string|number)[]>()
 for(const row of data.slice(1)){
  const key=JSON.stringify([row.slice(7,11),row[14],row[15],row.slice(28,35),row[36]])
  const r=totals.get(key)||[...row.slice(7,11),0,row[14],row[15],row[15]===''?'':0,...row.slice(28,35),row[35]===''?'':0,row[36]??'']
  r[4]=+r[4]+Number(row[13])
  if(r[7]!=='')r[7]=money(+r[7]+Number(row[16]))
  if(r[15]!==''&&row[35]!=null)r[15]=+r[15]+Number(row[35])
  totals.set(key,r)
 }
 const total=money([...totals.values()].reduce((n,r)=>n+Number(r[7]),0))
 return [['Part number','Part name','Material / grade','W x H x D (mm)','Qty','Unit','Rate INR','Amount INR',...data[0].slice(28)],...totals.values(),['Priced items only','','','','','','INR',total]]
}

export function workbookData(designs:Design[],sorted?:Bill){
 const data=designs.flatMap((d,i)=>schedule(d,sorted).slice(i?1:0))
 const summary=consolidate(data)
 const sheet=(name:string,m:(string|number)[][])=>{
  const rows:Row[]=m.map((r,i)=>i?r:r.map(value=>({value:String(value),fontWeight:'bold',backgroundColor:'#163659',textColor:'#ffffff'})))
  return {sheet:name,data:rows,columns:m[0].map((v,i)=>({width:Math.min(52,Math.max(13,String(v).length+3,...m.slice(0,500).map(r=>String(r[i]).length+3)))}))}
 }
 const reviewRows=[['Drawing','Revision','Tag','Area','Basis','Review findings'],...designs.flatMap(d=>review(d).flatMap(g=>(g.findings.length?g.findings:['No automated findings']).map(f=>[d.drawing||'',d.revision||'',d.tag,g.section,g.basis,f]))),['','','','Review only','','Independent engineering and document approval required before issue.']]
 return [sheet('Parts list',data),sheet('Consolidated',summary),sheet('Review',reviewRows)]
}
export async function projectWorkbook(designs:Design[],sorted?:Bill){
 const write=(await import('write-excel-file/browser')).default
 await write(workbookData(designs,sorted)).toFile((designs[0].title||'PHS').replace(/[^\w-]/g,'-')+'-BOM.xlsx')
}
