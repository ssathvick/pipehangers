import {useEffect,useRef,useState} from 'react'
import {Bell,CheckCircle2,CornerUpLeft,Send,RefreshCw} from 'lucide-react'
import {DeliveryLog,MessagePreview,type Delivery} from './IQDelivery'
import {demoId} from './demo'
import type {Team} from './IQWorkspace'
import './iqInbox.css'

type Notice={reviewer?:string,delivery?:Delivery,kind:'requested'|'approved'|'returned',source:string,jobs:string[],detail:string,room:string,version:number,updated:string,permission:string,seen_at:string|null}
type Inbox={items:Notice[],unread:number}
const title={requested:'Director approval requested',approved:'Approved by Director',returned:'Returned for correction'}
const icons={requested:Send,approved:CheckCircle2,returned:CornerUpLeft}
const timestamp=(t:string)=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const label=(n:Notice)=>title[n.kind].replace('Director',n.reviewer||'Director')+' · '+n.jobs.join(', ')
export function IQInbox({team,dirty}:{team:Team,dirty:boolean}){
 const [box,set]=useState<Inbox>(),[expanded,expand]=useState(false),[working,wait]=useState(false),[error,say]=useState('')
 const [log,toggleLog]=useState(false)
 const turn=useRef(0),pending=useRef(false)
 async function sync(){
  if(pending.current)return
  const id=++turn.current
  pending.current=true
  try{
   const r=await team.inbox()
   if(id===turn.current){set(r);say('')}
  }catch{if(id===turn.current)say('Notifications unavailable. Retrying automatically.')}
  finally{if(id===turn.current)pending.current=false}
 }
 useEffect(()=>{
  function update(){if(document.visibilityState!=='hidden')void sync()}
  update()
  const timer=window.setInterval(update,10000)
  document.addEventListener('visibilitychange',update)
  window.addEventListener('focus',update)
  return()=>{turn.current++;pending.current=false;clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)}
 },[team.email])
 async function act(n:Notice,open:boolean){
  if(working)return
  if(open&&dirty&&!window.confirm('Discard unsaved changes and open the latest cloud copy?'))return
  wait(true);say('');turn.current++;pending.current=true
  try{
   if(!n.seen_at)set(await team.inbox({action:'seen',room:n.room,version:n.version}))
   if(open){
    if(n.room===demoId)await team.open(0,n.jobs[0])
    else location.assign('/?demo='+encodeURIComponent(n.room)+'&review='+n.version+'#supportiq/cloud')
   }
  }catch(e){say((e as Error).message)}
  finally{pending.current=false;wait(false)}
 }
 const latest=box?.items.find(n=>!n.seen_at)
 const newer=box?.items.find(n=>n.room===demoId&&n.version>team.snap.version)
 const items=expanded?box?.items:latest?[latest]:[]
 return <div className="iqInbox">
  <div className="iqBar">
   <button type="button" className="iqBtn iqBell" aria-expanded={expanded} onClick={()=>{expand(!expanded);void sync()}}>
    <Bell/>Notifications <b className={box?.unread?'iqCount':''}>{box?box.unread:'…'}</b>
   </button>
   <button className="iqBtn" aria-expanded={log} onClick={()=>toggleLog(!log)}>Email &amp; WhatsApp</button>
   <span role="status" aria-live="polite">{error||(box?box.unread?box.unread+' unread · '+label(latest!):'All caught up':'Checking for updates…')}</span>
   {expanded&&<button className="iqBtn" disabled={working} onClick={()=>void sync()}><RefreshCw/>Refresh alerts</button>}
  </div>
  {log&&<DeliveryLog history={team.snap.history}/>}
  {newer&&!team.readonly&&<p className="iqStale">Viewing v{team.snap.version}. A newer review is available. Open the latest version before continuing.</p>}
  {expanded&&<p>Updates from both review workflows across your demo workspaces. Open an alert to see the latest version. Checks every 10 seconds while this page is visible.</p>}
  <div className="iqFeed">
   {items?.map(n=>{
    const Icon=icons[n.kind]
    return <div key={n.room+n.version} className={'iqMsg '+n.kind+(n.seen_at?' seen':'')}>
     <Icon size={18}/>
     <div><b>{label(n)}</b>
      <p>{n.detail}</p>
      <small>{n.permission} · {n.source} · {n.room.slice(0,8)} / v{n.version} · {timestamp(n.updated)}{n.seen_at?' · Read':''}</small>
      <MessagePreview item={n}/>
     </div>
     <div className="iqTools"><button className="iqBtn" disabled={working} onClick={()=>void act(n,true)}>Open latest</button>
     {!n.seen_at&&<button className="iqBtn" disabled={working} onClick={()=>void act(n,false)}>Mark read</button>}</div>
    </div>
   })}
   {expanded&&box&&!box.items.length&&<p>New review requests and decisions will appear here.</p>}
  </div>
 </div>
}
export function ReturnEnquiry({team,job}:{team:Team,job:string}){
 const [reason,write]=useState(''),[error,say]=useState('')
 return <details className="iqReturnPrice"><summary>Return for correction</summary>
  <label>Correction required for {job}<textarea value={reason} rows={3} maxLength={320} onChange={e=>write(e.target.value)}/></label>
  <button className="iqBtn" disabled={reason.trim().length<2} onClick={()=>void team.run({action:'returnPrice',reason,job},job).catch(e=>say(e.message))}>Return enquiry</button>
  {error&&<p role="alert">{error}</p>}
 </details>
}
