import {Help} from './Guide'
import {workspaceFetch,demoId} from './demo'
import type {Role} from './listing'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,BookOpen,Box,Check,Cloud,Copy,DraftingCompass,Eye,EyeOff,FolderOpen,LockKeyhole,LogOut,PenTool,Search,ShieldCheck,UserRound} from 'lucide-react'
import type {RecordInfo} from './Projects'
import './account.css'

type User={iqRole?:import('./iqProcess').IQRole,role?:Role|null,email:string,scope:string,expires:number}
type Result={account:User|null,recoveryCode?:string,error?:string,local?:boolean}
const api='/api/account'
const switched='phs-account-changed'
export function checkSession(){window.dispatchEvent(new Event(switched))}
async function auth(action='',data?:object):Promise<Result>{
 const response=await fetch(api+action,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(24000),
  headers:{'Content-Type':'application/json','X-PHS-Project':'1'},body:data?JSON.stringify(data):undefined})
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('The account service is temporarily unavailable.')
 const result:Result=await response.json()
 if(!response.ok)throw Error(result.error||'Could not connect to your PHS account.')
 return result
}
function broadcast(){
 try{const channel=new BroadcastChannel('phs-login');channel.postMessage('refresh');channel.close()}catch{}
}
export function useAccount(){
 const [user,setUser]=useState<User|null>(),[unavailable,offline]=useState(false)
 const [notice,say]=useState(''),epoch=useRef(0)
 const [local,setLocal]=useState(false),pending=useRef(false)
 async function refresh(){
  const turn=++epoch.current
  try{
   const r=await auth()
   if(epoch.current!==turn||pending.current)return
   setUser(r.account);setLocal(!!r.local);offline(false)
   if(r.account&&r.account.expires-Date.now()>300000)say('')
  }catch{if(epoch.current===turn)offline(true)}
 }
 useEffect(()=>{
  function update(){if(!document.hidden)void refresh()}
  let channel:BroadcastChannel|undefined
  try{channel=new BroadcastChannel('phs-login');channel.onmessage=refresh}catch{}
  window.addEventListener(switched,refresh);window.addEventListener('focus',update)
  window.addEventListener('pageshow',update);document.addEventListener('visibilitychange',update)
  void refresh()
  return()=>{epoch.current++;channel?.close();window.removeEventListener(switched,refresh);window.removeEventListener('focus',update);window.removeEventListener('pageshow',update);document.removeEventListener('visibilitychange',update)}
 },[])
 useEffect(()=>{
  if(!user)return
  const wait=user.expires-Date.now()
  const warn=setTimeout(()=>say('Your session ends soon. Save changes before signing in again.'),Math.max(0,wait-300000))
  const timer=setTimeout(()=>{setUser(null);say('Your session ended. Sign in again to continue.');void refresh()},Math.max(1000,wait+1000))
  return()=>{clearTimeout(timer);clearTimeout(warn)}
 },[user?.scope,user?.expires])
 async function enter(){
  const r=await auth()
  if(!r.account)throw Error('Allow cookies for this site and sign in again.')
  pending.current=false;epoch.current++;setUser(r.account);setLocal(!!r.local);offline(false);say('');broadcast()
 }
 async function leave(){
  if(!window.dispatchEvent(new Event('phs-leave',{cancelable:true})))return
  try{
   await auth('/logout',{})
   epoch.current++;setUser(null);offline(false);say('You have signed out.');broadcast()
   try{sessionStorage.removeItem('phs.pick')}catch{}
   if(/^#(draw|cad)\/open\//.test(location.hash))location.hash='projects'
  }catch{say('Could not confirm sign-out. Check your connection and try again.')}
 }
 return {pending,user,unavailable,refresh,enter,leave,notice,local}
}
export type Account=ReturnType<typeof useAccount>

type Mode='login'|'register'|'recover'
export function SignIn({account,tool}:{account:Account,tool:string}){
 const [mode,setMode]=useState<Mode>('login'),[error,fail]=useState(''),[busy,block]=useState(false)
 const [see,show]=useState(false),[email,edit]=useState(''),[code,keep]=useState(''),[copied,mark]=useState(false)
 useEffect(()=>()=>{account.pending.current=false},[account.pending])
 const login=mode==='login',register=mode==='register'
 function switchTo(next:Mode){fail('');show(false);setMode(next)}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return
  const form=new FormData(e.currentTarget)
  const password=String(form.get('password')||'')
  if(!login&&form.get('confirm')!==password){fail('The passwords do not match.');return}
  block(true);fail('')
  try{
   account.pending.current=true
   const r=await auth('/'+mode,{email,password,code:form.get('code')||undefined})
   if(r.recoveryCode)keep(r.recoveryCode)
   else await account.enter()
  }catch(e){account.pending.current=false;fail((e as Error).message||'Unable to connect. Try again.')}
  finally{block(false)}
 }
 async function finish(){
  block(true)
  try{await account.enter()}catch(e){fail((e as Error).message)}finally{block(false)}
 }
 const iq=tool==='supportiq'
 const next=iq?'SupportIQ':tool==='manage'?'the catalog workspace':tool==='cad'?'PHS CAD':tool==='draw'?'PHS Draw':'your projects'
 const heading=login?'Sign in with email':register?'Create your account':'Reset your password'
 return <main className="accessPage"><div className="accessBody">
  <aside><img src="/phs.svg" alt="PHS"/><h2>{iq?'SupportIQ cloud demo':demoId?'Workbook demo':'Engineering workspace'}</h2>
  {iq?<><p>Open the private enquiry register with the same link from any device. Only the SupportIQ demo team can access these records.</p>
  <div><PenTool/>Engineering, Purchase and Director review technical inputs and pricing</div><div><ShieldCheck/>Sales Manager and Sales Assistant handle quotations and follow-up</div>
  <div><Cloud/>Planning and Contracts check the order handover</div></>:demoId?<><p>Use your product designer account first. Sign out after submitting the sample, then sign in as product manager on this same link.</p>
  <div><PenTool/>Upload the filled Excel file</div><div><ShieldCheck/>Review and approve</div><div><DraftingCompass/>Try the part in Draw or CAD</div></>:<>
  <p>Design support assemblies, review bills of materials and reopen private projects on any device.</p>
  <div><PenTool/>PHS Draw</div><div><DraftingCompass/>PHS CAD</div><div><Cloud/>Cloud projects</div>
  <a href="#catalog"><BookOpen size={18}/>Browse the public catalog</a></>}</aside>
  <div className="accessForm">
  {account.user===undefined?<><h1>{account.unavailable?'Unable to connect':'Checking your session…'}</h1>{account.unavailable&&<button className="primary" onClick={account.refresh}>Try again</button>}</>:
  code?<><ShieldCheck size={32}/><h1>Save your recovery code</h1>
    <p>This code can reset your password. Store it privately. It appears only once and replaces any previous code.</p>
    <code>{code}</code>
    <button className="outline" onClick={async()=>{try{await navigator.clipboard.writeText(code);mark(true)}catch{fail('Select the code above to copy it manually.')}}}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy recovery code'}</button>
    <button className="primary" disabled={busy} onClick={finish}>Continue to {next}</button>
   </>:<>
    <div className="accountKicker"><LockKeyhole size={15}/>Private workspace</div>
    <h1>{heading}</h1>
    <p>{iq?'Use your assigned SupportIQ demo email and password. All seven roles sign in here. Choose Guided tour after signing in.':demoId?'Use the product designer or product manager account. This exercise uses simulated data.':login?'Use your PHS account to open '+next+'.':register?'Use one email and password for PHS Draw and PHS CAD.':'Use the private code you saved when you created your account. Resetting signs out all sessions and disconnects linked drawings.'}</p>
    {iq&&<p className="iqLoginGuides"><a href="https://docs.pipehangers.co.in/#supportiq" target="_blank" rel="noopener noreferrer">Sign-in help</a> · <a href="#supportiq">Browser-only practice</a></p>}
    {account.notice&&<p role="status">{account.notice}</p>}
    <form key={mode} onSubmit={submit}>
     <label>Email address<input type="email" name="email" required autoComplete="username" autoCapitalize="none" maxLength={254} value={email} onChange={e=>edit(e.target.value)} placeholder="name@company.com"/></label>
     {mode==='recover'&&<label>Recovery code<input name="code" required autoComplete="off" maxLength={96} spellCheck={false}/></label>}
     <label>{login?'Password':'New password'}<span className="passField"><input name="password" aria-label={login?'Password':'New password'} type={see?'text':'password'} autoComplete={login?'current-password':'new-password'} required minLength={login?1:15} maxLength={256}/>
      <button aria-label={see?'Hide password':'Show password'} type="button" onClick={()=>show(!see)}>{see?<EyeOff/>:<Eye/>}</button></span></label>
     {!login&&<><small>Use at least 15 characters. A phrase of several words works well.</small><label>Confirm password<input name="confirm" type={see?'text':'password'} autoComplete="new-password" required minLength={15} maxLength={256}/></label></>}
     {login&&!demoId&&<button type="button" className="authText forgot" onClick={()=>switchTo('recover')}>Forgot password?</button>}
     <button className="primary" disabled={busy}>{busy?'Please wait…':login?'Sign in':register?'Create account':'Reset password'}</button>
    </form>
    {!demoId&&<div className="accountSwitch">{login?<>New to PHS? <button className="authText" onClick={()=>switchTo('register')}>Create account</button></>:<button className="authText" onClick={()=>switchTo('login')}><ArrowLeft size={16}/>Back to sign in</button>}</div>}
   </>}
   {error&&<p role="alert">{error}</p>}
   <div className="accessGuide">
    <Help topic="account" section={mode==='recover'?2:1} label={mode==='recover'?'Recovery help':'Sign-in help'} compact/>
    {login&&!code&&<Help topic={demoId?'demo':tool==='manage'?'workspace':tool==='draw'||tool==='cad'?tool:'projects'}/>}
   </div>
   {account.local&&<small>Local preview · Accounts and drawings stay on this computer.</small>}
  </div>
 </div></main>
}

export function ProjectHome({account}:{account:Account}){
 const {user}=account
 const [projects,set]=useState<RecordInfo[]>(),[q,search]=useState(''),[error,fail]=useState(false)
 const [revision,retry]=useState(0)
 useEffect(()=>{
  if(!user)return
  const controller=new AbortController()
  fail(false)
  workspaceFetch('/api/projects',{headers:{'X-PHS-Editor':user.scope},signal:controller.signal,cache:'no-store'}).then(async res=>{
   if(res.status===401||res.status===412){checkSession();return}
   if(!res.ok)throw Error()
   const r=await res.json()
   if(r.scope===user.scope&&!controller.signal.aborted)set(r.projects.filter((p:RecordInfo)=>!p.archived))
  }).catch(()=>{if(!controller.signal.aborted)fail(true)})
  return()=>controller.abort()
 },[user?.scope,revision])
 const shown=projects?.filter(p=>[p.client,p.title,p.system,p.tag].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return <main className="wrap projectHome">
  <div className="sectionhead"><div><div className="accountKicker"><UserRound size={16}/>{user?.email}</div><div className="guideHeading"><h1>My projects</h1><Help topic={demoId?'sync':'projects'}/></div></div>
   <button className="outline" onClick={account.leave}><LogOut size={17}/>Sign out</button></div>
  {user?.role&&<a className="teamLaunch" href="#manage"><BookOpen/><span><b>{user.role==='designer'?'Product designer':'Product manager'}</b>{demoId?'Return to the workbook demo':user.role==='designer'?'Manage products and submit changes':'Review and approve catalog changes'}</span></a>}
  <div className="startTools"><a href="#draw"><PenTool/><span><b>PHS Draw</b>Start an assembly drawing</span></a><a href="#cad"><DraftingCompass/><span><b>PHS CAD</b>Build a 3D support model</span></a></div>
  <section><div className="sectionhead"><h2><FolderOpen/>Saved projects</h2><label><Search size={17}/><input type="search" value={q} onChange={e=>search(e.target.value)} placeholder="Search projects" aria-label="Search projects"/></label></div>
  {error?<p role="alert">Could not open projects. <button className="authText" onClick={()=>retry(n=>n+1)}>Try again</button></p>:!shown?<p>Loading projects…</p>:!shown.length?<p>{q?'No matching projects.':'Open PHS Draw or PHS CAD to create your first drawing.'}</p>:
  shown.map(p=><article key={p.id}><Box/><div><h3>{p.title}</h3><small>{[p.tag,p.client,p.system,'Version '+p.revision,new Date(p.saved_at).toLocaleDateString()].filter(Boolean).join(' · ')}</small></div>
   <div className="buttons"><a className="outline" href={'#draw/open/'+p.id} aria-label={'Open '+p.tag+' in PHS Draw'}>Open in Draw</a>
   <a className="outline" href={'#cad/open/'+p.id} aria-label={'Open '+p.tag+' in PHS CAD'}>Open in CAD</a></div></article>)}
  <p>Open Projects inside either editor for archived drawings, revision history and combined bills of materials.</p>
  </section>
 </main>
}
