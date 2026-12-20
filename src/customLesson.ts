import {assetsById,example,modelId,occurrence,resolveFit,type Demand} from './training.ts'
import {makeDesign,type Design,type Part} from './drawing.ts'
import type {Approval} from './approvedPipe.ts'
import {boreFor,type Fit} from './demoFit.ts'
import {designSchema} from './schema.ts'
import {validateProducts} from './catalogueRun.ts'
import {practiceProducts} from './tourLibrary.ts'
import samples from './tourExamples.json' with {type:'json'}
import {seatLayer} from './demoSeats.ts'
import {checkWrap} from './clampWrap.ts'
import {mountMesh} from './mountMesh.ts'

export const courseIds=new Set(practiceProducts.keys())
export const isCustomTour=(d:Design)=>d.s.tour99==='1'&&d.stage==='Simulation only'&&d.tag==='BUILD-'+d.uid?.slice(0,8).toUpperCase()
// Workbook examples are local to this exercise. Never add them to a workspace,
// approval store, or the catalogue. Prefer a workspace's own family cases.
export function courseApprovals(active:Approval[]){
 const provided=new Set(active.filter(a=>a.kind==='family').map(a=>a.family))
 return [...active,...samples.filter(a=>!provided.has(a.family))]
}
export function chooseProduct(code:string,all:Approval[],like?:Fit){
 if(!courseIds.has(code))throw Error('Choose a catalogue product.')
 const q=example(code,all)
 if(like)q.fit={...q.fit,od:like.od,insulation:like.insulation}
 return q
}
export function fitProduct(q:Demand,all:Approval[],available:Set<string>){
 const result=resolveFit(q,all,available)
 const piece=result.pick?occurrence(q,result.pick):undefined
 return {...result,piece}
}
export function courseKey(p:Part){
 const {od,insulation}=p.training!.demand.fit
 return [assetsById[modelId(p)].vertical?'V':'H',od,insulation].join('/')
}
export const runCount=(parts:Part[])=>new Set(parts.map(courseKey)).size
export function fitLabel(p:Part){
 const t=p.training!
 return t.reference?t.geometry?.revision?'Reviewed demo':'Simulated fit':t.rev?'Demo workbook':'Catalogue size'
}
// Each simulator owns a pipe reference per occurrence. For the drawing, align
// matching segments along their actual Blender pipe axes, in insertion order.
// Vertical pipe uses the Y axis of the viewer and horizontal uses Z.
export function productDatum(p:Part){
  const id=modelId(p),a=assetsById[id],t=p.training!
  const row=t.drawing&&checkWrap(t.drawing,t.demand.fit.od,t.demand.fit.insulation)
  const mount=t.geometry?.mount&&mountMesh(t.geometry.mount)
  const min=mount?mount.lo:row?row.lo:a.min,max=mount?mount.hi:row?row.hi:a.max
  const layer=mount||row?undefined:seatLayer(id,t.geometry?.id)
  const mid=(k:number,size:number)=>((max[k]+min[k])/2+(k===2?layer?.shiftZ??0:0))*size/(max[k]-min[k])
  const x=mid(0,p.width),y=-mid(2,p.height),z=-mid(1,p.depth)
  const {od,insulation}=t.demand.fit
  const length=Math.ceil(Math.max(a.vertical?p.height+2*Math.abs(y):p.depth+2*Math.abs(z),1.8*(od+2*insulation),p.width*.7)+Math.max(100,od))
  return {...p,x,y,z,segment:length}
}
export function courseLayout(parts:Part[]){
 const groups=new Map<string,number[]>()
 const output=parts.map((p,i)=>{
  const key=courseKey(p)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key)!.push(i)
  return productDatum(p)
 })
 let bottom=0
 for(const list of groups.values()){
  const vertical=assetsById[modelId(parts[list[0]])].vertical
  const length=list.reduce((n,i)=>n+output[i].segment,0)
  let pos=-length/2
  const axis=bottom+(vertical?length/2:Math.max(...list.map(i=>output[i].height/2-output[i].y),parts[list[0]].training!.demand.fit.od/2+parts[list[0]].training!.demand.fit.insulation))
  for(const i of list){
   const p=output[i]
   p.y+=axis
   p[vertical?'y':'z']+=pos+p.segment/2
   pos+=p.segment
  }
  bottom=axis+(vertical?length/2:Math.max(...list.map(i=>output[i].y-axis+output[i].height/2),parts[list[0]].training!.demand.fit.od/2+parts[list[0]].training!.demand.fit.insulation))+180
 }
 return output
}
export function customDesign(parts:Part[],title='My hanger assembly',uid=crypto.randomUUID()){
 if(!parts.length||parts.length>150)throw Error('Choose between one and 150 stations.')
 const d=makeDesign()
 const {fit,c}=parts[0].training!.demand
 d.uid=uid;d.title=title.trim()||'My hanger assembly';d.client='Training'
 d.tag='BUILD-'+uid.slice(0,8).toUpperCase();d.stage='Simulation only'
 d.system='Custom hanger assembly'
 d.notes='Training only. Matching pipe references are aligned for display. Check support interfaces, clearances and loads with PHS before engineering use.'
 d.od=fit.od;d.insulation=fit.insulation
 Object.assign(d.s,{tour99:'1',demoDuty:'1',unit:'kN',load:String(fit.load),nb:String(boreFor(fit.od)),temp:String(c.temp),insulation:String(fit.insulation),lagging:String(fit.insulation)})
 d.custom=courseLayout(parts)
 return designSchema.parse(d) as Design
}
export function checkCourse(d:Design,all:Approval[],available:Set<string>){
 if(!isCustomTour(d)||!d.custom.length||d.custom.some(p=>!p.training||!courseIds.has(p.training.demand.code))||d.extras?.length)
  throw Error('Open a custom tour drawing with its original product references.')
 validateProducts(d,all,available)
}
