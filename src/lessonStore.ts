import type {Design} from './drawing.ts'
import type {RecordInfo} from './Projects'
import {billSignature,origins,readLesson,type Origin} from './assemblyLesson.ts'

export type Saved=RecordInfo&{design:Design}
export type Progress={uid?:string,revision:number,signature:string,done:Origin[]}
export const snapshot=(v:Saved,done:Origin[]):Progress=>({uid:v.design.uid,revision:v.revision,signature:billSignature(v.design),done})
export function matches(v:Saved,progress?:Progress){
 return !!progress&&progress.uid===v.design.uid&&progress.revision===v.revision&&progress.signature===billSignature(v.design)
  &&Array.isArray(progress.done)&&progress.done.every(s=>origins.includes(s))&&new Set(progress.done).size===progress.done.length
}
export function lessonStore(demo:string,scope:string,storage:Storage,remote:(scope:string,path:string,method:string,payload?:unknown)=>Promise<any>){
 if(!demo)throw Error('Open this exercise in demo mode.')
 const prefix='phs.assembly.v1/'+demo+'/'+(scope||'guest')+'/'
 const key=(cloud:boolean,id:string)=>prefix+(cloud?'cloud/':'tab/')+id
 function read(k:string){
  try{return JSON.parse(storage.getItem(k)??'null')}catch{return null}
 }
 function remember(v:Saved,cloud:boolean,done:Origin[]){
  const stamp=snapshot(v,done)
  try{
   storage.setItem(key(cloud,v.id)+'/progress',JSON.stringify(stamp))
   storage.setItem(prefix+'last',JSON.stringify({id:v.id,cloud}))
  }catch{throw Error('The project was saved, but this browser could not keep your tour progress. Allow session storage and reopen.')}
 }
 async function request(id:string,cloud:boolean,method:'POST'|'PUT'|'GET',d?:Design,revision=0,expected?:string):Promise<Saved>{
  if((method==='POST'?id!=='':!/^[a-f0-9-]{36}$/.test(id))||cloud&&!scope)throw Error('Open a valid demo project.')
  const design=method==='GET'?undefined:readLesson(d,expected)
  let v:Saved
  if(cloud){
   const record=await remote(scope,id?'/'+id:'',method,design?{design,revision}:undefined)
   v=design?{...record,design}:record
  }else{
   const prior:Saved=read(key(false,id))
   if(method!=='POST'&&!prior)throw Error('This practice drawing belongs to another tab or has expired. Start a new exercise here.')
   if(method==='PUT'&&(prior.revision!==revision||prior.design.uid!==expected))throw Error('The drawing changed. Reopen this exercise.')
   v=design?{id:id||crypto.randomUUID(),revision:revision+1,archived:0,saved_at:new Date().toISOString(),
    title:design.title,client:design.client,tag:design.tag,system:design.system,design}:prior
  }
  if(!v||id&&v.id!==id||!/^[a-f0-9-]{36}$/.test(v.id)||v.archived||!(v.revision>=1)||design&&v.revision!==revision+1)
   throw Error('Check the saved project and revision before continuing.')
  const saved={...v,design:readLesson(v.design,expected)}
  if(!cloud&&design)storage.setItem(key(false,v.id),JSON.stringify(saved))
  return saved
 }
 return {request,remember,
  progress:(cloud:boolean,id:string):Progress|undefined=>read(key(cloud,id)+'/progress')??undefined,
  last:():{id:string,cloud:boolean}|undefined=>{
   const last=read(prefix+'last')
   if(last&&/^[a-f0-9-]{36}$/.test(last.id)&&typeof last.cloud==='boolean'&&(!last.cloud||scope))return last
  }}
}
