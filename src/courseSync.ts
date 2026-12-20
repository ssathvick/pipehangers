import {resizeProducts} from './catalogueRun.ts'
import type {Design} from './drawing.ts'
import type {Approval} from './approvedPipe.ts'
import type {Fit} from './demoFit.ts'
import type {Origin} from './assemblyLesson.ts'

export function courseEdit(d:Design,target:string,source:Origin,all:Approval[],available:Set<string>){
 const parts=target==='*'?d.custom:d.custom.filter(p=>p.uid===target)
 if(!parts.length)return
 const first=parts[0].training!.demand.fit
 const od=source==='Smart'?88.9:168.3
 const choices:[keyof Fit,number[]][]=[
  ['od',[od,114.3,219.1,60.3]],
  ['insulation',[25,50,0,10]],
  ['load',[+(first.load+.1).toFixed(2),2,1,5]]
 ]
 if(source==='Plant')choices.unshift(choices.pop()!)
 if(source==='E3D')choices.unshift(...choices.splice(1,1))
 let fallback
 for(const [k,values] of choices){
  // Prefer a catalogue answer for this field before moving to another duty.
  if(fallback)return fallback
  for(const value of values){
  if(parts.every(p=>p.training!.demand.fit[k]===value))continue
  try{
   const resized=resizeProducts(d,target,{...first,[k]:value},all,available,[k])
   const changed=resized.custom.filter((p,i)=>p.training!.demand.fit[k]!==d.custom[i].training!.demand.fit[k])
   if(!changed.length)continue
   const simulated=changed.some(p=>p.training!.reference)
   const label=k==='load'?'load to '+value+' kN':(k==='od'?'pipe OD':'insulation')+' to '+value+' mm'
   const hint='Set '+label+' for '+(target==='*'?'all stations':'this station')+'. '+(simulated?'This includes unrated demo geometry.':'Compare the sizes and duty in the bill.')
   const suggestion={source,fields:{[k]:String(value)},hint}
   if(!simulated)return suggestion
   fallback??=suggestion
   if(target==='*'&&parts.length>10)return fallback
  }catch{ /* Skip a proposal that would put any selected part on hold. */ }
  }
 }
 return fallback
}
type Report={Target:string,Family:string,Name:string,Session:string,Pipe:string,Ids:string[],Uids:string[],Sizes:string[],Joints:number,Reconnected:number,Saves:number,OD:number,Insulation:number,Load:number,Gap:number,Allowance:number,Triangles:number}
export function checkStations(d:Design,hosts:Report[],previous?:Report[]){
 const fail=()=>{throw Error('A simulated station did not match the assembly. Reconnect and check the selected products.')}
 if(hosts.length!==3*d.custom.length)fail()
 const byKey=new Map(hosts.map(h=>[h.Name+'/'+h.Target,h]))
 const before=new Map(previous?.map(h=>[h.Name+'/'+h.Target,h]))
 for(const p of d.custom)for(const name of ['Plant','E3D','Smart']){
  const key=name+'/'+p.uid,h=byKey.get(key),prior=before.get(key)
  const {code,fit}=p.training!.demand
  if(!h||h.Family!==code||h.Sizes.length!==1||h.Sizes[0]!==p.label||h.Joints!==1||!h.Pipe||!h.Session
    ||h.OD!==fit.od||h.Load!==fit.load||h.Insulation!==fit.insulation||!(h.Gap<=h.Allowance)||!(h.Triangles>0))return fail()
  if(previous&&(!prior||prior.Session!==h.Session||prior.Pipe!==h.Pipe||JSON.stringify(prior.Ids)!==JSON.stringify(h.Ids)
    ||JSON.stringify(prior.Uids)!==JSON.stringify(h.Uids)||h.Saves<prior.Saves))fail()
  if(prior&&(prior.OD!==h.OD||prior.Load!==h.Load||prior.Insulation!==h.Insulation||prior.Sizes[0]!==h.Sizes[0])
    &&(h.Saves<=prior.Saves||h.Reconnected<=prior.Reconnected))fail()
 }
}
