import {useEffect,useState} from 'react'
import {Cloud,FileSpreadsheet,History,RefreshCw,ShieldCheck} from 'lucide-react'
import {SignIn,type Account} from './Account'
import {demoId,workspaceFetch} from './demo'
import {fieldsFor,type previewReturn} from './iqReturn'
import {saveIQ} from './iqFiles'
import type {Workspace} from './supportIQ'
import type {Design} from './drawing'
import {IQInbox} from './IQInbox'
import type {TrainingReset,TrainingSnapshot} from './iqTraining'
import {useTourSync} from './useTourSync'
import SupportIQ from './SupportIQView'
import './iqCloud.css'

type Role=import('./iqProcess').IQRole
type Entry={delivery?:import('./IQDelivery').Delivery,version:number,updated:string,event:string,permission:Role,actor:string,file_name?:string,digest?:string}
type Snapshot={managerLimit:number,enabled:Role[],version:number,role:Role,updated?:string,store?:Workspace,rooms:{title:string,room:string,version:number}[],history:Entry[],
 pending?:{fileName:string,digest:string,submitted:string,engineer?:string,signed?:string,version:number,stage:Role,results:Awaited<ReturnType<typeof previewReturn>>['results']}}
type Cmd={action:string,[key:string]:unknown}
export type Team={training:()=>Promise<TrainingSnapshot>,resetTraining:(input:TrainingReset)=>Promise<TrainingSnapshot>,tours:ReturnType<typeof useTourSync>,email:string,snap:Snapshot,readonly:boolean,locked:boolean,run:(cmd:Cmd,job?:string)=>Promise<void>,download:(v:number)=>Promise<void>,open:(v?:number,job?:string)=>Promise<void>,inbox:(cmd?:Cmd)=>ReturnType<typeof api>,job:string}
const link=(room:string)=>'/?demo='+room+'#supportiq/cloud'
const stamp=(s:string)=>new Date(s).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
async function api(scope:string,path='',payload?:object){
 const r=await workspaceFetch('/api/supportiq'+path,{method:payload?'POST':'GET',headers:{'X-PHS-Editor':scope,'X-PHS-Project':'1','Content-Type':'application/json'},
  body:payload?JSON.stringify(payload):undefined,keepalive:path==='?tour=1',signal:AbortSignal.timeout(path==='?tour=1'?15000:60000)})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Service unavailable. Refresh the cloud workspace.')
 const data=await r.json()
 if(!r.ok)throw Object.assign(Error(data.error||'Unable to load the private demo. Please reopen it.'),{status:r.status})
 return data
}
export default function IQWorkspace({account,cloudLogin,open}:{account:Account,cloudLogin:boolean,open?:(d:Design,cad:boolean)=>void}){
 const user=account.user
 if(user?.iqRole)return <Connected scope={user.scope} email={user.email}/>
 if(cloudLogin){
  if(!user)return <SignIn account={account} tool="supportiq"/>
  return <main className="iq"><section><h2>SupportIQ account required</h2><p>Sign out of {user.email} and use your assigned SupportIQ account.</p>
   <a href="#supportiq">Return to browser practice</a></section></main>
 }
 if(user===undefined&&!account.unavailable)return <main className="iq">Checking your session…</main>
 return <SupportIQ open={open}/>
}
function Connected({scope,email}:{scope:string,email:string}){
 const tours=useTourSync(payload=>api(scope,'?tour=1',payload))
 const [serial,bump]=useState(0),[snap,set]=useState<Snapshot>(),[busy,wait]=useState(false),[error,say]=useState(''),[job,choose]=useState('')
 async function load(version=0,selected='',target=''){
  wait(true);say('')
  try{const result=await api(scope,version?'?version='+version:target?'?review='+encodeURIComponent(target):'');tours.load(result);set(result);choose(selected||result.focus||'');bump(n=>n+1)}
  catch(e){say((e as Error).message)}finally{wait(false)}
 }
 useEffect(()=>{void load(0,'',new URLSearchParams(location.search).get('review')||'')},[scope])
 async function resetTraining(input:TrainingReset){
  const {personal,...report}=await api(scope,'?resetTraining=1',input)
  if(input.target==='all'||input.target===snap?.role)tours.load(personal)
  return report
 }
 async function run(cmd:Cmd,selected=''){
  if(!snap||busy)throw Error('Please wait for the current cloud request.')
  wait(true);say('')
  try{const result=await api(scope,'',{...cmd,version:snap.version});set(result);choose(selected)}
  finally{wait(false)}
 }
 async function download(v:number){
  try{
   const {fileName,base64}=await api(scope,'?file='+v)
   const bytes=Uint8Array.from(atob(String(base64)),c=>c.charCodeAt(0))
   saveIQ(fileName,new Blob([bytes],{type:'application/octet-stream'}))
  }catch(e){say((e as Error).message)}
 }
 const historic=!!snap&&snap.version<(snap.history[0]?.version??0)
 return <>{error&&<div className="iq"><div className="iqAlert" role="alert">{error}<button className="iqBtn" onClick={()=>void load()}>Retry cloud</button></div></div>}
 {busy&&<div role="status" className="iqProgress">Syncing private demo…</div>}
 {snap&&<div inert={busy}><SupportIQ key={serial+':'+snap.version+':'+snap.updated+':'+String(historic)} team={{snap,email,tours,training:()=>api(scope,'?training=1'),resetTraining,run,download,inbox:cmd=>api(scope,cmd?'':'?notifications=1',cmd),open:load,readonly:historic,locked:historic||snap.role!=='Engineering'||!!snap.pending,job}}/></div>}</>
}
export function CloudPanel({team,store,dirty,job}:{team:Team,store:Workspace,dirty:boolean,job:string}){
 const {snap:s,email,readonly,locked}=team,p=s.pending
 const [error,say]=useState(''),[ack,check]=useState(false),[reason,write]=useState(''),[detail,expand]=useState(false)
 const stage=p?.stage===s.role&&!readonly
 const approved=p?.results.filter(r=>r.reply)||[]
 const count=approved.filter(r=>r.reply?.shape).length
 async function send(cmd:Cmd){say('');try{await team.run(cmd,job)}catch(e){say((e as Error).message)}}
 const verify=()=>!dirty||window.confirm('Discard unsaved changes and open the cloud copy?')
 return <section className="iqCloud">
  <div className="iqBar"><div><span className="iqPill">{s.role}</span> <b>{email}</b>
   <p>{readonly?'History · read only':dirty?'Unsaved changes':s.version?'Saved in the demo cloud':'New workspace'}{s.updated?' · v'+s.version+' · '+stamp(s.updated):''}</p></div>
   <div className="iqTools">
    {!locked&&<button className="iqBtn iqGo" disabled={!!s.version&&!dirty} onClick={()=>void send({action:'save',store})}><Cloud/>Save to cloud</button>}
    <button className="iqBtn" onClick={()=>{if(verify())void team.open(0,job)}}><RefreshCw/>Reopen latest</button>
    <button className="iqBtn" onClick={()=>expand(!detail)} aria-expanded={detail}><History/>Files and history</button>
   </div>
  </div>
  <div className="iqTools"><label>Cloud workspace<select aria-label="Cloud workspace" value={demoId} onChange={e=>{if(verify())location.assign(link(e.target.value))}}>
   {!s.rooms.some(x=>x.room===demoId)&&<option value={demoId}>New · {demoId.slice(0,8)}</option>}
   {s.rooms.map(x=><option key={x.room} value={x.room}>{x.title} · {x.room.slice(0,8)} · v{x.version}</option>)}
  </select></label>
   {s.role==='Engineering'&&<button className="iqBtn" onClick={()=>{if(verify())location.assign(link(crypto.randomUUID()))}}>New cloud workspace</button>}
   <button className="iqBtn" onClick={()=>navigator.clipboard.writeText(location.origin+link(demoId)).then(()=>say('Workspace link copied. Sign-in required.'),()=>say(location.origin+link(demoId)))}>Copy private link</button>
  </div>
  <IQInbox team={team} dirty={dirty}/>
  {error&&<p className="iqAlert" role="alert">{error}</p>}
  {!s.version&&<p>{s.role==='Engineering'?'Load the enquiry JSON with Open demo file, or enter an enquiry. Save to cloud before submitting Excel.':'Waiting for Engineering to save this workspace. Select a saved workspace above or reopen the latest version.'}</p>}
  {detail&&<div className="iqHistory"><h3>Version history</h3>{!s.history.length&&<p>No saved versions yet.</p>}
   {s.history.map(e=><div key={e.version} className="iqBar">
    <div><b>v{e.version} · {e.event}</b><br/>{e.permission} · {e.actor} · {stamp(e.updated)}</div>
    <div className="iqTools">{e.file_name&&<button className="iqBtn" onClick={()=>void team.download(e.version)}><FileSpreadsheet/>Download {e.file_name} · v{e.version}</button>}
     <button className="iqBtn" disabled={s.version===e.version&&!dirty} onClick={()=>{if(verify())void team.open(e.version)}}>Open v{e.version}</button></div>
   </div>)}</div>}
  {!p&&s.history.find(e=>e.version===s.version)?.event.includes('applied')&&<p className="iqPill">Approved Excel return applied · Open Approved returns for individual cases.</p>}
  {!p&&s.history.find(e=>e.version===s.version)?.event.startsWith('Returned')&&<p>{s.history.find(e=>e.version===s.version)?.event}</p>}
  {p&&<div className="iqPending">
   <div className="iqBar"><h3>Awaiting {p.stage} approval</h3><button className="iqBtn" onClick={()=>void team.download(p.version)}>Download submitted Excel</button></div>
   <p>{p.fileName} · Submitted by {p.submitted} · {count} drawings and {approved.length-count} prices ready. {p.results.length-approved.length} excluded.</p>
   {p.engineer&&<p>Engineering approved by {p.engineer} · {stamp(p.signed!)}</p>}
   <details><summary>Review workbook responses</summary>{p.results.map(({item:c,reply:r,message})=>
    <details className="iqResponse" key={c.id}><summary><b>{c.id} · {c.job} / {c.tag}</b><span>{r?'Ready':'Excluded'}</span><span>{message}</span></summary>
     {r&&<><p>{r.decision} · {r.reference} · {r.preparer} / {r.reviewer} · {r.reviewed} · {r.reason}</p>
      <dl>{fieldsFor(c).map(([n,k,u])=><div key={n}><dt>{c.col+n} · {k} ({u})</dt><dd>{r.answers[n]}</dd></div>)}</dl></>}
    </details>)}</details>
   {stage?<><label className="iqCheck"><input type="checkbox" checked={ack} onChange={e=>check(e.target.checked)}/>I reviewed the {s.role==='Engineering'?'drawings':'prices'} for demo use.</label>
    <button className="iqBtn iqGo" disabled={!ack} onClick={()=>void send({action:'approve',digest:p.digest,confirm:true})}><ShieldCheck/>{s.role==='Engineering'?'Approve drawings':'Approve prices'}</button>
    <details><summary>Return for correction</summary><label>Reason<input value={reason} maxLength={320} onChange={e=>write(e.target.value)}/></label>
     <button className="iqBtn" disabled={reason.trim().length<2} onClick={()=>void send({action:'reject',digest:p.digest,reason})}>Return workbook</button></details></>:
    <p>{readonly?'This is a previous version.':'The other account must review this submission. Reopen latest after they finish.'}</p>}
   <p>The register remains locked during review. Eligible cases update together after the final approval.</p>
  </div>}
 </section>
}
