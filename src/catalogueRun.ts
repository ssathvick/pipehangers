import {wrapFamily} from './clampWrap.ts'
import {occurrence,resolveFit,sameSize} from './training.ts'
import type {Approval} from './approvedPipe.ts'
import type {Design} from './drawing.ts'
import type {Fit} from './demoFit.ts'
import {designSchema} from './schema.ts'

export function validateProducts(d:Design,all:Approval[],available:Set<string>){
 if(!d.uid||!d.custom.length||new Set(d.custom.map(p=>p.uid)).size!==d.custom.length)throw Error('Save unique product references before connecting.')
 if(Object.keys(d.adjustments??{}).length)throw Error('Review and clear manual BOM overrides before automatic resizing.')
 for(const p of d.custom){
  if(!p.uid||!p.training||p.angle!==0||!sameSize(p,all,available))throw Error('Review the current size, approval and rotation of '+p.label+' before connecting.')
 }
}

// Batch edits affect only the requested fields and preserve local service inputs.
// A single edit is addressed by occurrence, never by product name or row index.
export function resizeProducts(d:Design,target:string,fit:Fit,all:Approval[],available:Set<string>,fields:(keyof Fit)[]=['load'],wrap?:boolean){
 validateProducts(d,all,available)
 const batch=target==='*'
 if(!batch&&!d.custom.some(p=>p.uid===target))throw Error('Select an existing product.')
 let s:Design['s']={...d.s,demoDuty:'1'},od=d.od,insulation=d.insulation
 const custom=d.custom.map((p,index)=>{
  if(!batch&&target!==p.uid)return p
  const prior=p.training!.demand
  const next={...prior.fit}
  if(batch)for(const key of fields)next[key]=fit[key]
  const demand={...prior,fit:batch?next:fit}
  if(wrap!==undefined&&wrapFamily(prior.code))demand.wrap=wrap
  const reference=p.training!.reference??(p.training!.drawing?{od:prior.fit.od,insulation:0}:prior.fit)
  const {pick,reason}=resolveFit(demand,all,available,reference)
  if(!pick)throw Error(prior.code+' · '+reason)
  const sized=occurrence(demand,pick)
  if(index===0){
   od=demand.fit.od;insulation=demand.fit.insulation
   s={...s,nb:String(pick.dn),load:String(demand.fit.load),unit:'kN',temp:String(demand.c.temp),lagging:String(insulation),insulation:String(insulation)}
  }
  return {...p,id:sized.id,label:sized.label,width:sized.width,height:sized.height,depth:sized.depth,thread:sized.thread,training:sized.training}
 })
 return designSchema.parse({...d,s,od,insulation,custom,source:undefined}) as Design
}


// Refresh only exact schedule matches after a review. Never mutate an excluded
// occurrence or demote an approved response to a generic mock on suspension.
export function profileUpdates(d:Design,all:Approval[],available:Set<string>){
 let count=0
 const custom=d.custom.map(p=>{
  const t=p.training
  if(!t?.reference||Object.keys(d.adjustments??{}).length||sameSize(p,all,available))return p
  const {pick}=resolveFit(t.demand,all,available,t.reference)
  if(!pick?.geometry||pick.rev!==t.rev||pick.id!==p.id||t.geometry?.revision&&!pick.geometry.revision)return p
  if(t.geometry&&t.geometry.id!==pick.geometry.id||t.geometry?.mount&&!pick.geometry.mount)return p
  const updated=occurrence(t.demand,pick)
  count++
  return {...p,training:updated.training,label:updated.label,width:updated.width,height:updated.height,depth:updated.depth}
 })
 return {custom,count}
}
