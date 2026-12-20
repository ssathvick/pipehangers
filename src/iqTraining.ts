import {cases,planFor,type CaseID,type Mode} from './iqTourPlan.ts'
import type {IQRole} from './iqProcess.ts'
import type {SavedPosition} from './useTourSync.ts'
export type TrainingSnapshot={
 versions:Record<string,number>,asOf:number,version:number,roles:IQRole[],routes:Partial<Record<CaseID,'Director'|'Sales Manager'>>,
 marks:(SavedPosition&{role:IQRole,legacy:boolean})[]
}
export type TrainingReset={target:string,versions:Record<string,number>}
export const caseIDs=Object.keys(cases) as CaseID[]
export const modes:Mode[]=['mine','team']
export const modeName=(mode:Mode)=>mode==='mine'?'Role tasks':'Whole workflow'
export const stampIST=(date:number)=>date?new Date(date+19800000).toISOString().slice(0,19).replace('T',' '):'—'
export function trainingRows(data:TrainingSnapshot){
 return modes.flatMap(mode=>data.roles.flatMap(role=>caseIDs.map(job=>{
  const route=data.routes[job]
  const mark=data.marks.find(m=>m.job===job&&m.role===role&&m.mode===mode)
  const steps=route?planFor(job,role,mode,route).map(({id,title,by},i)=>({
   id,title,by,number:i+1,done:!!mark?.completed?.includes(id)
  })):[]
  const done=steps.filter(t=>t.done).length,total=steps.length,pending=total-done
  const next=steps.find(t=>!t.done)
  const saved=steps.find(t=>t.id===mark?.id)
  const status=!route?'Not loaded':!mark?'Not started':!pending?'Complete':mark.legacy?'Earlier bookmark':mark.status==='paused'?'Paused':mark.status==='finished'?'Steps pending':'In progress'
  return {mode,role,job,done,total,pending,steps,status,saved,next,updated:mark?.updated||0,legacy:!!mark?.legacy}
 })))
}
export type TrainingRow=ReturnType<typeof trainingRows>[number]
export function totals(rows:TrainingRow[]){
 const sum=(key:'done'|'pending'|'total')=>rows.reduce((n,r)=>n+r[key],0)
 const done=sum('done'),pending=sum('pending'),total=done+pending
 const complete=rows.filter(r=>r.total>0&&!r.pending).length
 const count=rows.filter(r=>r.total>0).length
 return {done,pending,total,complete,count,ratio:total?done/total:0,updated:Math.max(0,...rows.map(r=>r.updated))}
}
