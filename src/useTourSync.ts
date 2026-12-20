import {useEffect,useRef,useState} from 'react'
import type {CaseID,Mode} from './iqTourPlan'

export type Position={job:CaseID,mode:Mode,id:string,completed?:string[],status:'active'|'paused'|'finished'}
export type SavedPosition=Position&{revision:number,updated:number}
type Cleared=Pick<SavedPosition,'job'|'mode'|'revision'>
type Personal={tours:SavedPosition[],tourBases?:Cleared[]}
type View={cleared:boolean,rows:Position[],state:'idle'|'saving'|'saved'|'conflict'|'error',message?:string}
type Slot=Pick<Position,'job'|'mode'>
const same=(a:Slot,b:Slot)=>a.job===b.job&&a.mode===b.mode

// This queue belongs to the signed-in workspace, so replacing a draft after a
// business action cannot cancel an in-flight bookmark or roll back the guide.
export function useTourSync(request:(payload?:Position&{base:number})=>Promise<any>){
 const [view,display]=useState<View>({cleared:false,rows:[],state:'idle'})
 const data=useRef({server:[] as SavedPosition[],bases:[] as Cleared[],pending:[] as Position[],running:false,conflict:false}).current
 function publish(state:View['state'],message?:string){
  const rows:Position[]=[...data.server]
  for(const change of data.pending){
   const i=rows.findIndex(row=>same(row,change))
   if(i!==-1)rows.splice(i,1)
   rows.unshift(change)
  }
  display({rows,state,message,cleared:!!data.bases.length})
 }
 function load({tours=[],tourBases=[]}:Personal){
  if(data.running||data.pending.length)return
  data.server=tours
  data.bases=tourBases
  publish(tours.length?'saved':'idle')
 }
 function revision(row:Position){
  return data.server.find(r=>same(r,row))?.revision??data.bases.find(r=>same(r,row))?.revision??0
 }
 async function drain(){
  if(data.running||data.conflict)return
  data.running=true
  publish('saving')
  try{
   while(data.pending.length){
    const next=data.pending[0]
    const {mark}=await request({...next,base:revision(next)})
    data.bases=data.bases.filter(x=>!same(x,next))
    data.server=[mark,...data.server.filter(x=>!same(x,next))]
    data.pending.shift()
   }
   publish('saved')
  }catch(err){
   data.conflict=(err as {status?:number}).status===409
   publish(data.conflict?'conflict':'error',data.conflict?'Progress changed or was reset. Load the latest tour before continuing.':'Tour progress has not synced. Check your connection or sign-in.')
  }finally{data.running=false}
 }
 function put(change:Position){
  // Coalesce navigation without dropping credit earned during a slow save.
  const credit=new Set(change.completed)
  for(const r of data.pending)if(same(r,change))for(const id of r.completed??[])credit.add(id)
  data.pending=data.pending.filter((r,i)=>i===0||r.status==='finished'||!same(r,change))
  data.pending.push({...change,completed:[...credit]})
  // Next and Pause must see the new position even while the first POST is in flight.
  if(data.running){publish('saving');return}
  void drain()
 }
 async function retry(){
  if(!data.conflict)return drain()
  if(data.running)return
  data.running=true
  const stale=data.pending[0]
  try{
   const {tours,tourBases=[]}:Personal=await request()
   // Never rebase queued steps onto a freshly reset tour, even in another mode.
   const current=[...tours,...tourBases]
   data.pending=data.pending.filter(row=>!same(row,stale)&&revision(row)===(current.find(r=>same(r,row))?.revision??0))
   data.server=tours
   data.bases=tourBases
   data.conflict=false
  }catch{
   publish('conflict','Could not load the cloud position. Please reconnect.')
  }finally{data.running=false}
  if(!data.conflict){
   if(data.pending.length)void drain()
   else publish(data.server.length?'saved':'idle')
  }
 }
 useEffect(()=>{
  const warn=(e:BeforeUnloadEvent)=>{if(data.pending.length){e.preventDefault();e.returnValue=''}}
  const leave=(e:Event)=>{
   if(data.pending.length&&!window.confirm('Your tour has unsaved steps. Leave before they sync?'))e.preventDefault()
  }
  const online=()=>{if(data.pending.length&&!data.conflict)void drain()}
  window.addEventListener('beforeunload',warn)
  window.addEventListener('phs-leave',leave)
  window.addEventListener('online',online)
  return()=>{
   window.removeEventListener('beforeunload',warn)
   window.removeEventListener('phs-leave',leave)
   window.removeEventListener('online',online)
  }
 },[])
 return {...view,put,load,retry}
}
