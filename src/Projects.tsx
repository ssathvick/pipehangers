import {Help} from './Guide'
import {checkSession,type Account} from './Account'
import {demoId,workspaceFetch} from './demo'
import {CadLink} from './CadLink'
import {autoPlan,queueSave,type AutoIssue} from './autosave'
import {useEffect,useRef,useState} from 'react'
import {Archive,Cloud,CloudUpload,FolderOpen,History,RefreshCw,X,Copy,FileSpreadsheet,LockKeyhole,HardDrive} from 'lucide-react'
import {refreshSelection,type Design} from './drawing'
import {projectWorkbook,consolidate,schedule} from './materials'
import {designSchema} from './schema'
function CombinedBill({designs,back,exportFile,busy}:{designs:Design[],back:()=>void,exportFile:()=>void,busy:boolean}){
 const [column,sort]=useState(0),[desc,reverse]=useState(false)
 const table=consolidate(designs.flatMap((d,i)=>schedule(d).slice(i?1:0)))
 const rows=table.slice(1,-1).sort((a,b)=>(desc?-1:1)*String(a[column]).localeCompare(String(b[column]),'en',{numeric:true}))
 return <section><div className="sectionhead"><h3>Combined BOM · {rows.length} items</h3>
 <button className="outline" onClick={back}>Back to projects</button></div>
 <p>{designs.map(d=>d.tag).join(' · ')}. Based on saved revisions. Edit each drawing to change quantities or grades.</p>
 <div className="combinedTable"><table><thead><tr>{table[0].map((v,j)=><th key={j} aria-sort={column===j?desc?'descending':'ascending':'none'}><button className="reset" onClick={()=>{sort(j);reverse(column===j&&!desc)}}>{v} {column===j?(desc?'↓':'↑'):''}</button></th>)}</tr></thead>
 <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
 <div className="sectionhead"><p>Priced items only · INR {table.at(-1)![7]}</p><button disabled={busy} className="primary" onClick={exportFile}>Download combined Excel</button></div></section>
}
export type RecordInfo={id:string,revision:number,saved_at:string,title:string,tag:string,client:string,system:string,archived:number}
type Version=RecordInfo&{design:Design}
type Current={record?:RecordInfo,baseline:string,historical?:boolean}
const base='/api/projects'
class AccountChanged extends Error {}
class CloudError extends Error {
 status:number
 constructor(status:number,message:string){super(message);this.status=status}
}
async function request(scope:string,path='',method='GET',payload?:unknown){
 const res=await workspaceFetch(base+path,{method,headers:{'Content-Type':'application/json','X-PHS-Project':'1',...(scope?{'X-PHS-Editor':scope}:{})},body:payload?JSON.stringify(payload):undefined,cache:'no-store',signal:AbortSignal.timeout(20000)})
 if(res.status===412||(scope&&res.status===401))throw new AccountChanged('This editor belongs to a different session.')
 if(res.status===401)throw Error('Sign in to save and open cloud projects.')
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Cloud service unavailable. Export a project file to keep a copy.')
 const data=await res.json()
 if(!res.ok)throw new CloudError(res.status,data.error||'Could not reach your cloud projects.')
 return data
}
export async function lessonRequest(scope:string,path='',method='GET',payload?:unknown){
 if(!demoId||!scope)throw Error('Sign in to your demo workspace before continuing.')
 try{return await request(scope,path,method,payload)}
 catch(e){if(e instanceof AccountChanged)checkSession();throw e}
}
function imported():Design[]{
 try{return JSON.parse(localStorage.getItem('phs.design.v1')||'[]').filter((v:any)=>designSchema.safeParse(v).success)}
 catch{return []}
}
export function validDesign(value:unknown){const d=designSchema.parse(value) as Design
 if(!demoId&&d.custom.some(p=>p.training||p.id==='demo-insulation'))throw Error('Open training models in demo mode.')
 return refreshSelection(d)}
export const identify=(d:Design,copy=false):Design=>({...d,uid:copy||!d.uid?crypto.randomUUID():d.uid,custom:d.custom.map(p=>({...p,uid:copy||!p.uid?crypto.randomUUID():p.uid}))})
export function useProjects(d:Design,replace:(d:Design,linked?:boolean)=>void,report:(t:string)=>void,cad:boolean,dragging:boolean,account:Account,reopen?:string,modified=false){
 const [session,setSession]=useState<Current>({baseline:modified?'':JSON.stringify(d)})
 const [list,setList]=useState<RecordInfo[]>([]),[history,setHistory]=useState<RecordInfo[]>([])
 const [state,connect]=useState<'checking'|'offline'|'local'|'cloud'>('checking')
 const [busy,lock]=useState(false),[error,problem]=useState(''),[q,search]=useState(''),[archived,folder]=useState(false)
 const [combined,setCombined]=useState<Design[]>()
 const modal=useRef<HTMLDialogElement>(null),live=session.record
 const snapshot=JSON.stringify(d),dirty=session.baseline!==snapshot
 const [pair,setPair]=useState<{id:string,expires:number}>()
 const [failure,setFailure]=useState<AutoIssue>()
 const [sending,setSending]=useState(false)
 const writing=useRef(false)
 const [browsing,browse]=useState(false)
 const expires=pair&&pair.id===live?.id?pair.expires:0
 const revision=live?.revision??0
 const onLink=(id:string,until:number)=>setPair(old=>old?.id===id&&old.expires===until?old:until?{id,expires:until}:undefined)
 const [loadingProject,loading]=useState(!!reopen),[openError,openFailed]=useState('')
 const scope=useRef(account.user!.scope),generation=useRef(0)
 const [locked,protect]=useState(false)
 async function api(path='',method='GET',payload?:unknown){
  try{return await request(scope.current,path,method,payload)}
  catch(e){
   if(e instanceof AccountChanged){setCombined(undefined);setList([]);setHistory([]);protect(true);checkSession()}
   throw e
  }
 }
 const ready=state==='cloud'||state==='local'

 async function refresh(){
  const epoch=++generation.current
  try{
   const r=await api()
   if(generation.current!==epoch)return
   if(!r.scope||r.scope!==scope.current)throw Error('Cloud identity unavailable.')
   scope.current=r.scope
   setList(r.projects);connect(r.local?'local':'cloud');problem('');protect(false)
  }catch(e){
   if(generation.current!==epoch)return
   setList([]);setHistory([]);connect('offline')
  }
 }
 useEffect(()=>{
  function recheck(){if(scope.current&&!document.hidden)void refresh()}
  function restore(event:PageTransitionEvent){if(event.persisted)recheck()}
  window.addEventListener('focus',recheck)
  window.addEventListener('online',recheck)
  window.addEventListener('pageshow',restore)
  return ()=>{window.removeEventListener('focus',recheck);window.removeEventListener('online',recheck);window.removeEventListener('pageshow',restore)}
 },[])
 useEffect(()=>{void refresh()},[])
 useEffect(()=>{
  if(!reopen){loading(false);openFailed('');return}
  let cancelled=false
  loading(true);openFailed('')
  void api('/'+reopen).then((item:Version)=>{
   if(cancelled)return
   if(item.archived)throw Error('This project is archived. Restore it in Projects first.')
   reset(validDesign(item.design),item)
   report('Opened version '+item.revision+' · '+item.tag)
   loading(false)
  }).catch(e=>{if(!cancelled){loading(false);openFailed((e as Error).message)}})
  return()=>{cancelled=true}
 },[reopen])
 useEffect(()=>{if(!dirty&&!sending)return
  function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
  function confirmLeave(e:Event){if(!canReplace())e.preventDefault()}
  window.addEventListener('beforeunload',warn);window.addEventListener('phs-leave',confirmLeave)
  return()=>{window.removeEventListener('beforeunload',warn);window.removeEventListener('phs-leave',confirmLeave)}
 },[dirty,sending])
 const {enabled,issue,delay}=autoPlan({cad,draw:!cad,ready,dirty,locked,historical:!!session.historical,dragging,
  busy:busy||browsing,revision,expires,snapshot,issue:failure})
 useEffect(()=>{
  if(!live||delay===null)return
  const {id}=live
  return queueSave(delay,async()=>{
   if(writing.current||Date.now()>=expires)return
   const fail=(message:string,attempt=0,conflict=false)=>setFailure({snapshot,revision,expires,message,attempt,conflict})
   if(!d.title.trim()||!d.tag.trim()||d.custom.some(p=>!p.label.trim())||!designSchema.safeParse(d).success){
    fail('Check the project name, tag, part numbers and dimensions.');return
   }
   writing.current=true;lock(true);setSending(true)
   try{
    const r:RecordInfo=await api('/'+id+'/link','PUT',{design:d,revision,expires})
    if(r.id!==id||r.revision!==revision+1)throw Error('Unexpected revision')
    // Record the data actually submitted. Keystrokes during the request
    // remain in the editor and start a new timer using the new revision.
    setSession(old=>old.record?.id===id&&old.record.revision===revision?{record:r,baseline:snapshot}:old)
    setList(items=>[r,...items.filter(item=>item.id!==id)])
    setFailure(undefined)
   }catch(e){
    if(e instanceof AccountChanged)return
    if(e instanceof CloudError&&e.status<500&&e.status!==429){
     fail(e.message,0,e.status===409||e.status===410||e.status===404)
     if(e.status===410)onLink(id,0)
    }else fail('Cloud unavailable. Retrying automatically.',(issue?.attempt??0)+1)
   }finally{writing.current=false;lock(false);setSending(false)}
  })
 },[live?.id,revision,snapshot,expires,delay,issue])
 async function run(fn:()=>Promise<void>){
  if(busy||writing.current)return
  writing.current=true;lock(true);problem('')
  try{await fn()}catch(e){const t=(e as Error).message;problem(t);report(t)}
  finally{writing.current=false;lock(false)}
 }
 function reset(doc:Design,record?:RecordInfo,modified=false){
  const val=identify(doc)
  replace(val);setFailure(undefined);setSession({record,baseline:modified?'':JSON.stringify(val),historical:modified&&!!record})
  modal.current?.close();window.scrollTo(0,0)
 }
 function open(){
  browse(true);setHistory([]);folder(false);search('');problem('');modal.current?.showModal();void refresh()
 }
 function save(copy=false){
  if(!ready){open();return}
  void run(async()=>{
   const doc=copy?identify(d,true):d
   if(!doc.title.trim()||!doc.tag.trim())throw Error('Enter a project name and tag before saving.')
   if(!designSchema.safeParse(doc).success)throw Error('Check project inputs and dimensions before saving.')
   const existing=copy?undefined:live
   const r=await api(existing?'/'+existing.id:'',existing?'PUT':'POST',{design:doc,revision:existing?.revision||0})
   if(copy)replace(doc)
   setFailure(undefined)
   setSession({record:r,baseline:JSON.stringify(doc)})
   report((state==='local'?'Saved on this computer':'Saved privately in the cloud')+' · Version '+r.revision)
   await refresh()
  })
 }
 function canReplace(){
  if(sending){report('Wait for the current save to finish.');return false}
  return !dirty||window.confirm('Replace the current unsaved layout? Export a copy first if you need to keep it.')
 }
 const restore=(row:RecordInfo,version?:number)=>run(async()=>{
  if(!canReplace())return
  const item:Version=await api('/'+row.id+(version?'/'+version:''))
  const older=!!version&&version!==row.revision
  reset(validDesign(item.design),older?row:item,older)
  report(older?'Opened an earlier version. Save to create a new version.':'Opened version '+item.revision+' · '+item.tag)
 })
 const archive=(row:RecordInfo)=>run(async()=>{
  const item:Version=await api('/'+row.id)
  if(item.revision!==row.revision)throw Error('A new version was saved. Refresh before archiving.')
  const r=await api('/'+row.id,'PUT',{design:item.design,revision:item.revision,archived:!item.archived})
  if(live?.id===row.id)setSession({...session,record:undefined})
  report(r.archived?'Archived. Find it under Archived.':'Restored to your project list.');await refresh()
 })

 const shown=list.filter(r=>!!r.archived===archived&&[r.title,r.tag,r.client,r.system].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 const groups:Record<string,RecordInfo[]>=Object.create(null)
 for(const r of shown)(groups[JSON.stringify([r.client,r.title,r.system])]??=[]).push(r)
 // Legacy device drafts were never bound to a cloud identity.
 const old=!demoId&&state==='local'?imported():[]
 const badge=demoId&&ready?'Demo projects':state==='local'?'Local preview':state==='cloud'?'Private cloud':state==='checking'?'Connecting…':'Offline'
 const controls=<><button className="outline" onClick={open}><FolderOpen size={16}/>Projects</button>
 <button data-walk="save" className={enabled&&!dirty&&!busy?'primary autoReady':'primary'} disabled={busy||state==='checking'||(enabled&&!dirty)} onClick={()=>save()}><CloudUpload size={16}/>{sending?'Saving…':busy?'Working…':enabled?(dirty?'Save now':'Auto-save on'):state==='local'?'Save locally':'Save to cloud'}</button></>
 const progress=sending?'Saving to cloud…':issue?'Auto-save paused':enabled&&dirty&&!browsing?'Auto-save pending':dirty?'Unsaved changes':live?'Saved':''
 const bar=<div className="syncbar"><span role="status">{state==='local'?<HardDrive size={15}/>:<Cloud size={15}/>}{badge}{live?' · v'+live.revision:''}{progress?' · '+progress:''}</span>{live&&<button onClick={()=>save(true)} disabled={busy}><Copy size={14}/>Save a copy</button>}
 {issue&&!sending&&<strong role="alert">{issue.message}</strong>}</div>
 const dialog=<dialog className="projectDialog" ref={modal} onClose={()=>{browse(false);setCombined(undefined)}} onCancel={()=>problem('')}>
 <div className="sectionhead"><div className="guideHeading"><h2><LockKeyhole/>My projects</h2>
 <Help topic={combined?'bom':archived||history.length?'versions':'projects'} section={combined?2:archived?1:history.length?0:undefined}/></div><button className="icon" aria-label="Close projects" onClick={()=>modal.current?.close()}><X/></button></div>
 <p>{account.local?'Local preview on this computer':account.user?.email} · Private projects</p>
 <div className="buttons"><a href="#projects" className="reset">My project workspace</a><button type="button" disabled={busy} className="reset" onClick={account.leave}>Sign out</button></div>
 {combined&&ready?<><CombinedBill designs={combined} back={()=>setCombined(undefined)} busy={busy} exportFile={()=>run(()=>projectWorkbook(combined))}/>{error&&<div className="warn" role="alert">{error}</div>}</>:<>
 {ready&&<div className="projectFilters"><label className="field"><input value={q} aria-label="Search projects" onChange={e=>search(e.target.value)} placeholder="Search client, project, system or tag"/></label><button className="outline" onClick={()=>{folder(!archived);setHistory([])}}><Archive size={15}/>{archived?'Active projects':'Archived'}</button><button className="icon" aria-label="Refresh projects" onClick={()=>{setHistory([]);void refresh()}}><RefreshCw size={16}/></button></div>}
 {state==='offline'&&<button className="outline" onClick={refresh}>Reconnect to cloud storage</button>}
 {error&&<div className="warn" role="alert">{error}</div>}
 {ready&&!shown.length&&<p className="emptyProject">{q||archived?'No matching projects.':'No saved drawings yet. Close this window and save your first layout.'}</p>}
 {Object.entries(groups).map(([label,rows])=><section key={label}><div className="sectionhead"><h3>{[rows[0].client||'No client',rows[0].title,rows[0].system||'No system'].join(' / ')}</h3>{rows!.length>1&&!archived&&<button disabled={busy} className="reset" onClick={()=>run(async()=>{
   const designs:Design[]=[]
   for(const r of rows!)designs.push(validDesign((await api('/'+r.id+'/'+r.revision)).design))
   if(modal.current?.open)setCombined(designs)
  })}><FileSpreadsheet size={15}/>Combined BOM</button>}</div>
 {rows!.map(r=><div className="projectItem" key={r.id}><div className="version"><strong>{r.tag}</strong><small>v{r.revision} · {new Date(r.saved_at).toLocaleString()}</small></div>
 {!archived&&<><button disabled={busy} className="outline" onClick={()=>restore(r)}>Open</button>
 <button className="icon" title="Version history" aria-label={'History for '+r.tag} disabled={busy} onClick={()=>run(async()=>setHistory(history[0]?.id===r.id?[]:(await api('/'+r.id+'/history')).history))}><History size={17}/></button></>}
 <button className="reset" disabled={busy} onClick={()=>archive(r)}>{archived?'Restore':'Archive'}</button>
 {history[0]?.id===r.id&&<div className="historyList">{history.map(v=><button key={v.revision} disabled={busy} onClick={()=>restore(history[0],v.revision)}>Open v{v.revision} · {v.tag} · {new Date(v.saved_at).toLocaleString()}</button>)}</div>}</div>)}</section>)}
 {!!old.length&&<details><summary>Earlier browser saves · {old.length}</summary>{old.map((x,i)=><button className="outline" key={i} onClick={()=>{if(canReplace())reset(validDesign(x),undefined,true)}}>{x.title} · {x.tag}</button>)}</details>}
 </>}
 </dialog>
 const privacy=(loadingProject||openError)?<main className="wrap inside"><h2>{openError||'Opening cloud project…'}</h2><Help topic="projects"/>{openError&&<a className="outline" href="#projects">Return to projects</a>}</main>:locked?<main className="wrap inside tools studio"><section className="paper pad">
  <h1>Editor locked</h1><Help topic="account"/><p>The signed-in account changed or signed out. Sign in to your PHS account again to continue.</p>
  <div className="buttons"><button className="primary" onClick={refresh}>Check account</button><a className="outline" href="#projects">My projects</a></div>
 </section></main>:null
 const cadLink=demoId?null:<CadLink live={ready?live:undefined} blocked={dirty||busy||locked} api={api} onLink={onLink} update={(item:Version)=>{
  const val=identify(validDesign(item.design))
  setFailure(undefined)
  replace(val,true);setSession({record:item,baseline:JSON.stringify(val)})
  report('Cloud revision '+item.revision+' received · BOM refreshed')
  void refresh()
 }}/>
 const demoReady=!!demoId&&ready&&!!live&&!locked&&!session.historical&&!browsing&&!loadingProject&&!sending
 function receiveDemo(item:Version){
  if(!demoReady||dirty||busy||item.id!==live?.id||item.revision<revision||item.archived)throw Error('Check the current project before updating.')
  const val=identify(validDesign(item.design))
  replace(val,true);setSession({record:item,baseline:JSON.stringify(val)})
  report('Demo cloud version '+item.revision+' · BOM refreshed')
 }
 return {demoReady,receiveDemo,cadLink,privacy,bar,controls,dialog,reset,canReplace,dirty,live,busy,api,refresh,list,ready}
}
