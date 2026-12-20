import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {BookOpen,CheckCircle2,CircleHelp,Compass,LocateFixed,Minimize2,Play,RotateCcw,X} from 'lucide-react'
import {demoId} from './demo'
import {manual} from './Guide'
import type {Team} from './IQWorkspace'
import type {Job} from './supportIQ'
import {phases} from './supportIQ'
import {cases,isCase,planFor,rolePage,type Mode,type Stop} from './iqTourPlan'
import {panels} from './iqWorkbenchPlan'
import './iqTour.css'

type Props={
 focusDesk:(hint:{job:string,panel:number})=>void
 team?:Team,jobs:Job[],job:Job,dirty:boolean,modal:boolean,route:'Director'|'Sales Manager',
 tab:number,show:(tab:number)=>void,choose:(id:string)=>void
}
type Bookmark={mode:Mode,id:string,finished?:boolean}
type TourState={active?:string,records:Record<string,Bookmark>}
const url=(key:string)=>manual+'#'+key
const storageKey=(team?:Team)=>'phs.iq.walk.1.'+demoId+'.'+(team?.snap.role||'local')
function read(team?:Team):TourState{
 try{
  const data=JSON.parse(sessionStorage.getItem(storageKey(team))||'null')
  if(data?.records&&typeof data.records==='object')return data
 }catch{}
 return {records:{}}
}
// Restoring the last enquiry never imports a customer's draft or replays an action.
export function tourJob(team:Team){
 const pick=team.tours.rows[0]?.job||(!team.tours.cleared&&read(team).active)
 return pick&&isCase(pick)&&team.snap.store?.jobs.some(x=>x.number===pick)?pick:''
}
function withCloud(local:TourState,team?:Team):TourState{
 if(team?.tours.cleared){
  // A pre-cloud bookmark in this tab cannot restore credit after a Director reset.
  local={records:local.records.setup?{setup:local.records.setup}:{},active:local.active==='setup'?'setup':undefined}
 }
 if(!team?.tours.rows.length)return local
 const records={...local.records}
 for(const row of [...team.tours.rows].reverse()){
  records[row.job]={mode:row.mode,id:row.id,finished:row.status==='finished'}
 }
 const latest=team.tours.rows[0]
 return {records,active:latest.status==='active'?latest.job:undefined}
}
function SyncLabel({team}:{team:Team}){
 const {state,message,retry}=team.tours
 if(state==='idle')return null
 return <span className="iqTourSync" data-tour-sync={state} role="status">
  {message?<>{message} <button type="button" onClick={()=>void retry()}>{state==='conflict'?'Use cloud position':'Retry sync'}</button></>:state==='saving'?'Saving tour…':'Tour saved to cloud'}
 </span>
}
const targets:Record<string,string>={
 room:'.iqCloud > .iqBar',tools:'.iqTop > .iqTools',cloud:'.iqCloud > .iqBar',
 hero:'.iqHero',inbox:'.iqInbox',action:'.iqAction',pending:'.iqPending',return:'.iqReturnPrice'
}
function locate(target:string){
 const main=document.querySelector('main.iq')
 const selector=targets[target]||'[data-iq="'+target+'"]'
 const backup:Record<string,string>={
  'wb-source':'[data-iq="wb-mail"]','wb-proposal':'[data-iq="wb-master"]','wb-apply':'[data-iq="wb-master"]',
  'wb-decision':'[data-iq="wb-master"]','wb-file':'[data-iq="wb-po"]',
  room:'.iqTop',pending:'[data-iq="receipts"], .iqCloud, .iqTop',return:'.iqAction',
  receipts:'.iqPending, .iqTop',import:'.iqPending, .iqTop',inbox:'.iqAction'
 }
 return main?.querySelector<HTMLElement>(selector)??main?.querySelector<HTMLElement>(backup[target]||'.iqHero')
}
function stateHint(s:Stop,{job:j,team,dirty,route}:Props){
 const p=team?.snap.pending,role=team?.snap.role
 if(team?.readonly)return 'History is read only. Reopen latest to practise.'
 if(!team)return 'Local practice only. Cloud tasks need your team sign-in.'
 if(dirty)return 'Save your edits before any cloud decision or handoff.'
 if(s.id==='quiz')return 'Practice question only'
 if(s.id==='room')return role+' · '+(team.snap.version?'Saved v'+team.snap.version:'New workspace')
 if(!team.snap.version)return 'Engineering must save this workspace first.'
 if(p)return 'Workbook pending · '+p.stage+' reviews next'
 if(s.panel!=null){
  const panel=panels[s.panel],desk=team.snap.store?.desk
  if(s.panel===5)return panel+' · '+(j.phase===8?'Saved handover · review only':j.phase<6?'Record the PO first':j.phase===6?'Record WO before milestones':'WO assigned')
  if(s.panel===2)return panel+' · '+(desk?.masters.some(m=>!m.decision)?'Director review pending':desk?.masters.some(m=>m.decision?.approved)?'Approved revision on file':'Purchase proposes first')
  return panel+' · '+(s.panel===4&&j.phase>1?'Review only after sign-off':role)
 }
 if(s.id==='upload'||s.target==='pending'||s.target==='receipts'){
  if(j.lines.some(l=>l.reply))return 'Trial responses on file · review Approved returns'
  return 'No workbook pending · Engineering submits first'
 }
 if(s.id==='return')return j.rev?'Revision '+j.rev+' · check the return history':j.phase===3?route+' reviews revision 0':'Wait for the first price submission'
 if(s.id==='resubmit')return !j.rev?'Wait for the return':j.phase>=3?'Resubmitted · check the saved decision':'Revision '+j.rev+' · '+phases[j.phase]
 if(s.phase!=null){
  if(j.phase>s.phase)return 'Stage passed · '+phases[j.phase]+' · R'+j.rev
  if(j.phase<s.phase)return phases[j.phase]+' · available at '+phases[s.phase]
  if(s.phase===3&&j.number==='23495'&&!j.rev)return 'First review · practise the return before approval'
 }
 if(s.activity){
  if(j.events.some(e=>e.rev===j.rev&&e.kind===s.activity))return s.activity+' recorded · R'+j.rev
  if(s.activity.startsWith('Rate ')&&j.phase>1)return 'Rate changes require Received or Assigned'
  if(['Engineering','Planning','Contracts'].includes(s.activity)&&j.phase<7)return 'Record the work order first'
 }
 return s.by&&s.by!==role?'Follow '+s.by+' · your login stays '+role:phases[j.phase]+' · R'+j.rev+' · '+role
}
export default function IQTour(props:Props){
 const {team,job,jobs,route,choose,tab,show,modal,dirty}=props
 const role=team?.snap.role,n=job.number,id=isCase(n)?n:undefined
 const key=id||'setup'
 const [local,save]=useState(()=>read(team))
 const progress=withCloud(local,team)
 const previous=useRef(key)
 const [selection,select]=useState(key)
 const [mode,change]=useState<Mode>(role?'mine':'team')
 const [min,fold]=useState(false),[focus,refocus]=useState(0)
 const [answer,respond]=useState(''),[finished,finish]=useState(false)
 useLayoutEffect(()=>{
  if(team?.tours.cleared&&!team.tours.rows.length){finish(false);fold(false);respond('')}
 },[team?.tours.cleared,team?.tours.rows.length])
 const picker=useRef<HTMLDialogElement>(null),dock=useRef<HTMLElement>(null),launch=useRef<HTMLButtonElement>(null)
 const bookmark=progress.records[key]
 const recorded=team?.tours.rows.find(r=>r.job===key&&r.mode===bookmark?.mode)
 const active=progress.active===key&&!bookmark?.finished&&!!bookmark
 const plan=planFor(id,role,bookmark?.mode??'mine',route)
 const missed=recorded?plan.filter(t=>!recorded.completed?.includes(t.id)):[]
 const index=Math.max(0,plan.findIndex(item=>item.id===bookmark?.id)),s=plan[index]
 const list=jobs.filter(j=>isCase(j.number))
 const chosen=isCase(selection)?selection:undefined
 const cloudRow=team?.tours.rows.find(r=>r.job===selection&&r.mode===mode)
 const old=progress.records[selection]
 const resume=cloudRow?{id:cloudRow.id,finished:cloudRow.status==='finished'}:old?.mode===mode?old:undefined
 const canResume=!!resume&&!resume.finished
 const savedStop=resume&&chosen&&planFor(chosen,role,mode,route).find(s=>s.id===resume.id)
 const lessons=chosen?planFor(chosen,role,mode,route).filter(t=>t.panel!=null):[]
 const outstanding=lessons.filter(t=>!cloudRow?.completed?.includes(t.id))
 const right=s.check?s.check.choices[s.check.correct]:id&&cases[id].quiz[cases[id].correct]
 const quiz=!!id&&(s.id==='quiz'||!!s.check)
 const topic=s.topic||rolePage(s.by||role)
 const useCase=!!chosen&&list.some(j=>j.number===selection)
 function persist(state:TourState,credit?:string){
  const changed=state.active||progress.active
  if(!changed)return
  const mark=state.records[changed]
  if(team&&isCase(changed)&&mark&&team.snap.store?.jobs.some(j=>j.number===changed)){
   const earned=team.tours.rows.find(r=>r.job===changed&&r.mode===mark.mode)?.completed||[]
   const completed=credit&&!earned.includes(credit)?[...earned,credit]:earned
   team.tours.put({job:changed,mode:mark.mode,id:mark.id,completed,
    status:mark.finished?'finished':state.active?'active':'paused'})
   return
  }
  save(state)
  try{sessionStorage.setItem(storageKey(team),JSON.stringify(state))}catch{}
 }
 function menu(){
  const next=id||list[0]?.number||'setup'
  select(next);change(progress.records[next]?.mode||(role?'mine':'team'))
  picker.current?.showModal()
 }
 function start(cont:boolean,lesson?:string){
  if(chosen&&!useCase)return
  picker.current?.close()
  if(chosen&&chosen!==n)choose(chosen)
  finish(false);fold(false);respond('')
  persist({active:selection,records:{...progress.records,[selection]:{mode,id:lesson||(cont&&canResume?resume.id:'room')}}})
  refocus(x=>x+1)
 }
 function leave(){
  persist({...progress,active:undefined});finish(false);fold(false)
  launch.current?.focus({preventScroll:true})
 }
 function go(i:number,advance=false){
  if(advance&&quiz&&answer!==right)return
  if(i===plan.length){
   if(quiz&&answer!==right)return
   persist({records:{...progress.records,[key]:{...bookmark,finished:true}}},s.id)
   finish(true);return
  }
  if(!plan[i])return
  persist({active:key,records:{...progress.records,[key]:{...bookmark,finished:false,id:plan[i].id}}},advance?s.id:undefined)
  respond('');refocus(x=>x+1)
 }
 function find(){
  if(s.tab!=null&&s.tab!==tab)show(s.tab)
  fold(false);refocus(x=>x+1)
 }
 // Manual enquiry selection pauses the prior case, without losing its per-case bookmark.
 useLayoutEffect(()=>{
  if(previous.current!==key&&progress.active===previous.current)persist({...progress,active:undefined})
  previous.current=key
  finish(false);respond('')
 },[key])
 useEffect(()=>{
  if(!active&&!finished)return
  function escape(e:KeyboardEvent){
   if(e.key==='Escape'&&!document.querySelector('dialog[open], .iqShade')&&!e.defaultPrevented)leave()
  }
  document.addEventListener('keydown',escape)
  return()=>document.removeEventListener('keydown',escape)
 })
 // A tour changes only the visible tab, disclosure and scroll position. It never clicks a business action.
 useLayoutEffect(()=>{
  if(!active||min||modal)return
  if(s.panel!=null)props.focusDesk({job:n,panel:s.panel})
  if(s.tab!=null)show(s.tab)
  const token=requestAnimationFrame(()=>{
   const target=locate(s.target)
   if(!target||!dock.current)return
   if(target instanceof HTMLDetailsElement)target.open=true
   target.setAttribute('data-iq-focus','true')
   const banner=document.querySelector('.demoTop')
   const top=20+(banner&&getComputedStyle(banner).position==='sticky'?Math.max(0,banner.getBoundingClientRect().bottom):0)
   const free=dock.current.getBoundingClientRect().top-top-16
   const box=target.getBoundingClientRect()
   window.scrollBy({top:box.top-top-Math.max(0,(free-box.height)*.32),behavior:'instant'})
  })
  return()=>{
   cancelAnimationFrame(token)
   document.querySelector('[data-iq-focus]')?.removeAttribute('data-iq-focus')
  }
 },[active,min,s.id,key,focus,modal,s.panel])
 const title=role?role+' guide':'SupportIQ field guide'
 const help=(label:string,page:string)=><a href={url(page)} target="_blank" rel="noopener noreferrer"><BookOpen size={15}/>{label}</a>
 return <>
  <a className="iqBtn iqHelp" target="_blank" rel="noopener noreferrer" title={title} href={url(rolePage(role))}><CircleHelp/>Help</a>
  <button className="iqBtn iqTourStart" type="button" ref={launch} onClick={menu}><Compass/>Guided tour</button>
  {team&&!active&&!finished&&<SyncLabel team={team}/>}
  <dialog className="iqTourPicker" aria-labelledby="iqTourTitle" ref={picker}>
   <div className="iqTourHead"><span><Compass size={18}/>SupportIQ · Demo mode</span><button aria-label="Close tour menu" onClick={()=>picker.current?.close()}><X size={20}/></button></div>
   <div className="iqTourBody">
    <h2 id="iqTourTitle">Choose your guided tour</h2>
    <p>{role?'Signed in as '+role+'. Follow your tasks or see how the team works together.':'Open the practice pack in this tab or sign in to your private workspace for all seven roles.'}</p>
    <div className="iqTourCases">{Object.entries(cases).map(([code,c])=>{
     const loaded=list.some(j=>j.number===code),record=progress.records[code]
     return <button key={code} disabled={!loaded||(dirty&&code!==n)} aria-pressed={selection===code}
      onClick={()=>{select(code);change(record?.mode||(role?'mine':'team'))}}>
      <strong>{code}</strong><span>{c.name}</span><small>{!loaded?'Load pack first':record?.finished?'Quiz passed':record?'In progress':code===n?'Current enquiry':'Available'}</small></button>
    })}</div>
    {dirty&&<p>Save your draft to switch enquiries.</p>}
    {!useCase&&<p>Start with setup. Engineering can load the three-enquiry file into a new workspace. Other roles can open a saved team workspace.</p>}
    {role&&useCase&&<div className="iqTourModes">{(['mine','team'] as const).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>change(m)}>{m==='mine'?role+' tasks':'Whole workflow'}</button>)}</div>}
    {team&&<SyncLabel team={team}/>}
    {savedStop&&<p className="iqResumePoint">{resume?.finished?'Quiz passed':cloudRow?'Cloud bookmark':'This tab'} · {savedStop.title}</p>}
    {useCase&&lessons.length>0&&<div className="iqLesson">
     <div><b>Enquiry workbench</b><p>{cloudRow?outstanding.length+' of '+lessons.length+' workbench steps pending. ':''}Jump to the first outstanding lesson in this tour. Previous credit is kept.</p></div>
     <button className="iqBtn" disabled={dirty&&selection!==n} onClick={()=>start(false,(outstanding[0]||lessons[0]).id)}>Workbench lessons</button>
    </div>}
    <p className="iqTourNote">Next marks a training step complete. Jumping over a step leaves it pending. Business decisions use the highlighted controls. {team&&team.snap.store?.jobs.some(j=>j.number===chosen)?
     'Each tour saves separately. On another device, sign in with the same account and workspace. For a paused tour, select the enquiry and Resume tour.':
     team?'Save the enquiry to the demo cloud before starting its tour.':'Browser practice stays in this tab.'}</p>
    <div className="iqTourFoot">
     <button className="iqBtn iqGo" disabled={dirty&&!!chosen&&chosen!==n} onClick={()=>start(true)}><Play/>{canResume?'Resume tour':!useCase?'Start setup':resume?.finished?'Replay tour':'Start tour'}</button>
     {canResume&&<button className="iqBtn" onClick={()=>start(false)}><RotateCcw/>Restart</button>}
    </div>
    <div className="iqTourLinks">{help(title,rolePage(role))}{help('Five phases','iq-workbench')}{chosen&&help('Enquiry '+chosen,'iq-'+chosen)}{help('Excel return','iq-workbook')}{help('Troubleshooting','iq-help')}</div>
   </div>
  </dialog>
  {!modal&&(active||finished)&&<aside ref={dock} aria-label="SupportIQ guided tour" className={'iqCoach'+(min?' iqMini':'')}>
   {finished?<div className="iqFinish"><CheckCircle2/><div><strong>{id?(missed.length?'Quiz passed · '+missed.length+' steps pending':'Tour complete · '+id):'Setup guide complete'}</strong><p>Check the saved stage in the register. Finishing the guide records no decisions.</p>{team&&<SyncLabel team={team}/>} </div>
     {missed.length>0&&<button className="iqBtn" onClick={()=>{finish(false);go(plan.indexOf(missed[0]))}}>Review pending</button>}
     <button className="iqBtn" onClick={menu}>Choose tour</button><button className="iqBtn iqGo" onClick={leave}>Close</button></div>:
   <>
    <div className="iqTourHead">
     <span><Compass size={17}/>{id||'Setup'} · {index+1} of {plan.length}</span>
     {!min&&<select aria-label="Jump to tour step" value={s.id} onChange={e=>go(plan.findIndex(x=>x.id===e.target.value))}>{plan.map((t,i)=><option key={t.id} value={t.id}>{recorded?.completed?.includes(t.id)?'✓ ':''}{i+1}. {t.by?t.by+' · ':''}{t.title}</option>)}</select>}
     <div>{!min?<button title="Minimise tour" aria-label="Minimise tour" onClick={()=>fold(true)}><Minimize2 size={17}/></button>:<button onClick={find}>Resume tour</button>}
      <button title="Pause and close" aria-label="Close guided tour" onClick={leave}><X size={19}/></button></div>
    </div>
    {!min&&<><div className="iqTourMeter"><i style={{width:100*(index+1)/plan.length+'%'}}/></div>
     <div className="iqCoachContent">
      <div aria-live="polite" aria-atomic="true"><strong>{s.by&&s.by!==role?s.by+' · ':''}{s.title}</strong><span className="iqCoachHint">{stateHint(s,props)}</span>
       <p>{s.text}</p>
       {s.check&&<b>{s.check.prompt}</b>}
       {quiz&&<div className="iqQuiz">{(s.check?.choices||cases[id].quiz.slice(1)).map(a=><button aria-pressed={a===answer} key={a} onClick={()=>respond(a)}>{a}</button>)}{answer&&<b>{answer===right?'Correct.':s.check?.why||'Try again or check the guide.'}</b>}</div>}
      </div>
      <div className="iqCoachActions">
       {team&&<SyncLabel team={team}/>}
       <div>{help('Guide',topic)}<button onClick={find}><LocateFixed size={15}/>Show me</button></div>
       <div><button className="iqBtn" disabled={!index} onClick={()=>go(index-1)}>Back</button><button className="iqBtn iqGo" disabled={quiz&&answer!==right} onClick={()=>go(index+1,true)}>{index===plan.length-1?'Finish':'Next'}</button></div>
      </div>
     </div></>}
   </>}
  </aside>}
 </>
}
