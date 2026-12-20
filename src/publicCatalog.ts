import {workspaceFetch} from './demo'
import {setH3} from './selection'
import type {Spring21,Rod21} from './consolidated'
import {useEffect,useSyncExternalStore} from 'react'
import type {Entry} from './listing'
import type {Approval} from './approvedPipe'
type Catalog={connections:Map<string,Approval>,items:Entry[],byId:Map<string,Entry>,status:'loading'|'ok'|'error'}
let catalog:Catalog={connections:new Map(),items:[],byId:new Map(),status:'loading'}
const listeners=new Set<()=>void>()
const listen=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}
export const getApproval=(code:string)=>catalog.connections.get(code)
export const useCatalog=()=>useSyncExternalStore(listen,()=>catalog)
let revision='',sequence=0
export async function fetchCatalog(){
 const run=++sequence
 try{
  const r=await workspaceFetch('/api/catalog',{cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error()
  const {items,connections=[],springs=[],rods=[],engineeringRevision}:{items:Entry[],connections:Approval[],springs?:Spring21[],rods?:Rod21[],engineeringRevision?:number}=await r.json()
  if(run!==sequence)return
  const key=JSON.stringify([items.map(p=>[p.id,p.revision]),connections,springs,rods,engineeringRevision])
  if(key===revision&&catalog.status==='ok')return
  revision=key
  setH3(springs,rods)
  catalog={items,connections:new Map(connections.map(p=>[p.code,p])),byId:new Map(items.map(p=>[p.id,p])),status:'ok'}
 }catch{
  if(run!==sequence)return
  setH3([])
  revision='';catalog={...catalog,connections:new Map(),status:catalog.status==='ok'?'ok':'error'}
 }
 for(const fn of listeners)fn()
}
export function usePublicCatalog(enabled=true){
 useEffect(()=>{
  if(!enabled){
   sequence++;setH3([]);revision='';catalog={connections:new Map(),items:[],byId:new Map(),status:'loading'}
   for(const fn of listeners)fn()
   return
  }
  const check=()=>{if(!document.hidden)void fetchCatalog()}
  const timer=setInterval(check,30000)
  window.addEventListener('focus',check);window.addEventListener('hashchange',check)
  document.addEventListener('visibilitychange',check)
  void fetchCatalog()
  return()=>{clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener('hashchange',check);document.removeEventListener('visibilitychange',check)}
 },[enabled])
 return useCatalog()
}
