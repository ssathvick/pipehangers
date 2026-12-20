import {useEffect,useRef,useState} from 'react'
import {ChartNoAxesCombined,Check,ChevronRight,Circle,FileSpreadsheet,RefreshCw,RotateCcw,X} from 'lucide-react'
import {caseIDs,modeName,modes,stampIST,totals,trainingRows,type TrainingSnapshot} from './iqTraining'
import {type Mode} from './iqTourPlan'
import type {Team} from './IQWorkspace'
import {saveIQ} from './iqFiles'
import './iqTraining.css'

export function IQTraining({team}:{team:Team}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [open,toggle]=useState(false)
 if(team.snap.role!=='Director')return null
 return <>
 <button className="iqBtn iqTrainingLaunch" onClick={()=>{toggle(true);dialog.current?.showModal()}}><ChartNoAxesCombined/>Training progress</button>
 <dialog className="iqTraining" ref={dialog} aria-labelledby="trainingHeading" onClose={e=>{if(e.target===e.currentTarget)toggle(false)}}>
  {open&&<Dashboard team={team} close={()=>dialog.current?.close()}/>}
 </dialog></>
}
function Dashboard({team,close}:{team:Team,close:()=>void}){
 const [data,load]=useState<TrainingSnapshot>(),[busy,wait]=useState(false),[error,fail]=useState('')
 const [writing,write]=useState(false),[mode,setMode]=useState<Mode>('mine')
 const [selected,pick]=useState(''),[filter,choose]=useState('All')
 const detail=useRef<HTMLDivElement>(null),loading=useRef(false)
 const reset=useRef<HTMLDialogElement>(null)
 const [confirming,confirm]=useState(false),[saving,save]=useState(false),[notice,notify]=useState('')
 async function refresh(){
  if(loading.current||reset.current?.open)return
  loading.current=true;wait(true);fail('')
  try{load(await team.training())}
  catch{fail('Unable to refresh training records. Check your Director sign-in and retry.')}
  finally{loading.current=false;wait(false)}
 }
 useEffect(()=>{
  void refresh()
  function update(){if(document.visibilityState==='visible')void refresh()}
  const timer=setInterval(update,30000)
  document.addEventListener('visibilitychange',update)
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
 },[])
 async function clearProgress(target:string){
  if(!data||saving||!target)return
  save(true);fail('');notify('')
  try{
   const versions=target==='all'?data.versions:{[target]:data.versions[target]}
   const snapshot=await team.resetTraining({target,versions})
   load(snapshot)
   pick((target==='all'?snapshot.roles[0]:target)+caseIDs[0]);choose('All')
   if(detail.current)detail.current.scrollTop=0
   reset.current?.parentElement?.closest('dialog')?.scrollTo(0,0)
   notify('Training reset for '+(target==='all'?'all '+snapshot.roles.length+' users':target)+'. Reopen latest to start the guided tours again.')
  }catch(e){
   const code=(e as {status?:number}).status
   fail(code===409?'Training changed. Refresh and review the latest progress before trying again.':
    'Unable to confirm the reset. Check your sign-in and refresh before trying again.')
  }finally{
   save(false);reset.current?.close()
  }
 }
 async function download(){
  if(!data)return
  write(true)
  try{
   const {trainingWorkbook}=await import('./iqTrainingExcel')
   const blob=await trainingWorkbook(data)
   saveIQ('SupportIQ-training-'+stampIST(data.asOf).replace(/[: ]/g,'-')+'-IST.xlsx',blob)
  }catch{fail('The workbook could not be generated. Refresh and try again.')}
  finally{write(false)}
 }
 const rows=data?trainingRows(data).filter(r=>r.mode===mode):[],stats=totals(rows)
 const current=rows.find(r=>r.role+r.job===selected)||rows.find(r=>r.updated&&r.total)||rows.find(r=>r.total)||rows[0]
 function focus(key:string){
  pick(key);choose('All')
  if(detail.current){
   detail.current.scrollTop=0
   if(window.innerWidth<930)detail.current.scrollIntoView({block:'start'})
  }
 }
 const pct=stats.total?Math.floor(stats.ratio*100):0
 return <>
 <div className="iqTH">
  <div><span>SUPPORTIQ &nbsp; / &nbsp; DIRECTOR</span><h2 id="trainingHeading">Training progress</h2></div>
  <div><button className="iqBtn" onClick={refresh} disabled={busy}><RefreshCw/>{busy?'Refreshing…':'Refresh'}</button>
   <button className="iqBtn iqGo" onClick={download} disabled={!data||writing||!!error}>{writing?'Preparing…':<><FileSpreadsheet/>Export Excel</>}</button>
   <button className="iqTClose" aria-label="Close training progress" onClick={close}><X size={21}/></button>
  </div>
 </div>
 {notice&&<div role="status" className="iqTSuccess"><Check size={18}/>{notice}<button aria-label="Dismiss reset message" onClick={()=>notify('')}><X size={17}/></button></div>}
 {error&&<p className="iqAlert" role="alert">{error}</p>}
 {!data&&!error&&<p role="status">Loading the team’s cloud records…</p>}
 {data&&<div className="iqTBody">
  <div className="iqTSub">
   <div className="iqTSwitch">{modes.map(m=><button key={m} aria-pressed={mode===m} onClick={()=>{setMode(m);choose('All')}}>{modeName(m)}</button>)}</div>
   <div className="iqTResetTools"><span>Demo v{data.version} · {stampIST(data.asOf)} IST</span>
    {!team.readonly&&<button className="iqBtn iqTResetOpen" disabled={!data.versions||!data.marks.length||busy||writing||!!error}
     onClick={()=>{confirm(true);reset.current?.showModal()}}><RotateCcw/>Reset progress</button>}
   </div>
  </div>
  <div className="iqTStats">
   <div><span className="iqTRing" style={{background:'conic-gradient(#027565 '+pct+'%, #d9e6ec 0)'}}><b>{stats.total?pct+'%':'—'}</b></span><div><strong>{data.roles.length} users</strong><small>Step completion</small></div></div>
   <div><strong>{stats.done}</strong><small>Completed steps</small></div>
   <div><strong>{stats.pending}</strong><small>Pending steps</small></div>
   <div><strong>{stats.complete} / {stats.count}</strong><small>Completed tours</small></div>
  </div>
  <div className="iqTGrid">
   <div>
    <h3>Progress by enquiry</h3>
    <p>Select a count to review completed and pending steps.</p>
    <div className="iqTMatrix" role="group" aria-label="Completed steps by user and enquiry">
     <div className="iqTRow iqTLabels"><span>User role</span>{caseIDs.map(id=><span key={id}>{id}</span>)}</div>
     {data.roles.map(role=><div key={role} className="iqTRow"><b>{role}</b>{rows.filter(r=>r.role===role).map(r=>
      <button key={r.job} disabled={!r.total} aria-label={r.role+' '+r.job+' · '+(r.total?r.done+' completed, '+r.pending+' pending':'not loaded')} aria-pressed={r===current} onClick={()=>focus(r.role+r.job)}>
       {r.total?<><span>{r.done} / {r.total}</span><i><em style={{width:r.done/r.total*100+'%'}}/></i></>:'—'}
      </button>)}</div>)}
    </div>
    <p className="iqTNote">Each role has one login. Totals cover loaded enquiries in this workspace. The workbook includes both tour modes and every step.</p>
   </div>
   {current&&<div ref={detail} className="iqTDetail" aria-label="Training step details">
    <div className="iqTDetailTop">
     <h3>{current.role} · {current.job}</h3>
     <p>{current.status}{current.updated?' · '+stampIST(current.updated)+' IST':''}</p>
     {current.saved&&<p>Saved at step {current.saved.number} · {current.saved.title}</p>}
     {current.next&&<p className="iqTNext"><ChevronRight size={16}/>First pending · {current.next.title}</p>}
     <div className="iqTSwitch">{['All','Completed','Pending'].map((name,i)=><button key={name} aria-pressed={filter===name} onClick={()=>{choose(name);if(detail.current)detail.current.scrollTop=0}}>{name} {[current.total,current.done,current.pending][i]}</button>)}</div>
    </div>
    <ol>{current.steps.filter(step=>filter==='All'||step.done===(filter==='Completed')).map(step=>
     <li key={step.id} className={step.done?'iqTDone':''}><span>{step.number}</span><div>{step.title}{step.by&&<small>{step.by}</small>}</div>
      <b>{step.done?<Check size={16}/>:<Circle size={11}/>}{step.done?'Completed':'Pending'}</b>
     </li>)}</ol>
    {(!current.total||filter==='Completed'&&!current.done||filter==='Pending'&&!current.pending)&&<p>{!current.total?'Load this enquiry in the practice workspace.':filter==='Completed'?'No steps recorded yet.':'All steps completed.'}</p>}
   </div>}
  </div>
  <dialog className="iqTReset" aria-labelledby="iqResetHeading" ref={reset}
   onCancel={e=>{if(saving)e.preventDefault()}} onClose={e=>{e.stopPropagation();confirm(false)}}>
   {confirming&&<ResetForm team={team} data={data} saving={saving} submit={clearProgress} cancel={()=>reset.current?.close()}/>}
  </dialog>
  <div className="iqTFoot">Next counts the current step. A correct quiz answer and Finish count the quiz. Skipped steps and earlier bookmarks without completion records stay pending. Training progress is separate from enquiry approvals. This view refreshes every 30 seconds.</div>
 </div>}
 </>
}

function ResetForm({team,data,saving,submit,cancel}:{
 team:Team,data:TrainingSnapshot,saving:boolean,submit:(target:string)=>void,cancel:()=>void
}){
 const [target,pick]=useState(''),[checked,confirm]=useState(false)
 const all=target==='all',count=all?data.roles.length:1
 const label=all?'all '+count+' users':target
 const stats=totals(trainingRows(data).filter(r=>all||r.role===target))
 const pending=(all||target===team.snap.role)&&!['idle','saved'].includes(team.tours.state)
 const hasMarks=data.marks.some(m=>all||m.role===target)
 function change(value:string){pick(value);confirm(false)}
 return <>
  <div className="iqTResetHeading"><span><RotateCcw size={22}/></span><div><small>SUPPORTIQ · DEMO</small><h3 id="iqResetHeading">Reset training progress</h3></div></div>
  <p>This clears saved steps, quiz results and bookmarks for both <b>Role tasks</b> and <b>Whole workflow</b> in this workspace.</p>
  <div className="iqTSwitch" role="group" aria-label="Reset scope">
   <button disabled={saving} aria-pressed={!all} onClick={()=>change('')}>One user</button>
   <button disabled={saving} aria-pressed={all} onClick={()=>change('all')}>All {data.roles.length} users</button>
  </div>
  {all?<p className="iqTTeam">{data.roles.join(' · ')}</p>:
   <label className="iqTWho">User role
    <select autoFocus disabled={saving} value={target} onChange={e=>change(e.target.value)}>
     <option value="">Choose a user</option>
     {data.roles.map(role=><option key={role} value={role}>{role}</option>)}
    </select>
   </label>}
  <div className="iqTImpact" aria-live="polite">
   <b>Enquiries {caseIDs.join(' · ')}</b>
   <span>{!target?'3 enquiries × 2 modes per user':!hasMarks?'This user has no saved training progress.':
    count*caseIDs.length*modes.length+' tours · '+stats.done+' completed steps to clear'}</span>
  </div>
  <p>Enquiries, files, approvals and the live catalog stay unchanged. Export Excel first to keep a copy of the report.</p>
  {pending?<p role="alert">Sync your own pending tour steps before resetting this selection.</p>:
   target&&hasMarks&&<label className="iqTConfirm"><input type="checkbox" checked={checked} disabled={saving} onChange={e=>confirm(e.target.checked)}/>
    <span>Clear progress for <b>{label}</b>. This cannot be undone.</span></label>}
  <div className="iqTResetActions">
   <button className="iqBtn" disabled={saving} onClick={cancel}>Cancel</button>
   <button className="iqBtn iqTDanger" disabled={!checked||!target||!hasMarks||saving||pending} onClick={()=>submit(target)}>
    {saving?'Resetting…':all?'Reset all '+count+' users':'Reset user'}
   </button>
  </div>
 </>
}
