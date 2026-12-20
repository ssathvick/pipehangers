import {useEffect,useMemo,useState} from 'react'
import {ArrowRight,Box,Check,ChevronLeft,Cloud,FolderOpen,Layers3,RotateCcw} from 'lucide-react'
import {product} from './catalog'
import {demoId} from './demo'
import type {Design} from './drawing'
import {bill} from './materials'
import {lessonRequest} from './Projects'
import {lessonStore,matches,type Saved} from './lessonStore'
import {sharedLine,buildLesson,buildStep,changes,lessonIds,nextEdit,origins,sourceNames,type Origin} from './assemblyLesson'
import Viewer from './Viewer'
import {useCatalog} from './publicCatalog'
import {courseIds,courseApprovals,isCustomTour} from './customLesson'
import FrameScene from './FrameScene'
import {isFrame} from './sharedFrame'
import CustomBuilder,{CourseScene} from './CustomBuilder'
import RunLink from './RunLink'
import './assemblyTour.css'

type Props={builder?:boolean,scope:string,cad:boolean,cloud:boolean,id?:string,available?:Set<string>}
const message=(e:unknown)=>e instanceof Error?e.message:'Could not load the exercise.'
const jump=(part:string)=>document.querySelector('.atLesson '+part)?.scrollIntoView({block:'start'})
const link=(cad:boolean,cloud:boolean,id:string)=>'#'+(cad?'cad':'draw')+'/assembly/'+(cloud?'cloud':'tab')+'/'+id
const steps=[
 ['Start with the spring','The pipe is 1,620 mm long. Fit a VS variable spring hanger at the centre with a plate, an RA2 threaded rod and an overhead beam.','Add centre spring'],
 ['Support the first end','Fit a PA10 clevis hanger 560 mm from the centre. Its rod runs from the clevis up to its own beam.','Add first clevis'],
 ['Complete the run','Fit a matching PA10 on the opposite side. Check that the bill groups the two clevis hangers together.','Add second clevis']
]
function Parts({design,previous,slot,select}:{design:Design,previous?:Design,slot:number,select:(i:number)=>void}){
 const rows=bill(design),delta=changes(previous?bill(previous):[],rows)
 const current=rows.find(r=>r.refs.includes(slot))
 return <section className="atBill atPanel">
  <div className="atBetween"><h2>Bill of materials</h2><b data-qty={design.custom.length}>{rows.length} rows · {design.custom.length} parts</b></div>
  <p className="atSelection">{current?<><b>{current.name}</b> · {current.label} · {current.dimensions}</>:'Select a part in 3D or a row below to inspect its size.'}</p>
  <table><thead><tr><th>Item</th><th>Size / dimensions (mm)</th><th>Qty</th></tr></thead><tbody>
   {rows.map(r=>{
    const added=previous&&delta.added.find(t=>t.key===r.key)
    return <tr key={r.key} data-added={!!added} className={current===r?'atSelected':''}>
     <td><button aria-pressed={current===r} onClick={()=>select(current===r?-1:r.refs[0])}>{r.label==='beam'||r.label==='plate'?r.name:r.label}</button></td>
     <td>{r.dimensions.replace(/^Demo · /,'')}</td><td>{r.qty}{added&&<span>+{added.count}</span>}</td>
    </tr>
   })}</tbody></table>
  {previous&&<div className="atDelta" role="status"><b>Since the previous step</b>
   <p>{delta.added.length||delta.removed.length?<>Green quantities show additions. {delta.removed.length>0&&<>Removed or replaced {delta.removed.map(r=>r.qty+' × '+r.label+' ('+r.dimensions.replace(/^Demo · /,'')+')').join(', ')}.</>}</>:'No BOM change. Try a different size or loading.'}</p></div>}
  <button className="atJump" onClick={()=>jump('.atCoach')}>Back to instructions</button>
 </section>
}

export default function AssemblyTour({builder=false,scope,cad,cloud,id,available=courseIds}:Props){
 const {connections}=useCatalog()
 const all=useMemo(()=>courseApprovals(scope?Array.from(connections.values()):[]),[scope,connections])
 const [copy,editCopy]=useState(false)
 const [state]=useState(()=>{
  try{
   const store=lessonStore(demoId,scope,sessionStorage,lessonRequest)
   return {store,base:id||builder?undefined:buildLesson(scope?available:lessonIds)}
  }catch(e){return {failure:message(e)}}
 })
 const {store,base}=state
 const [saved,setSaved]=useState<Saved>(),[step,setStep]=useState(0)
 const [error,fail]=useState(''),[busy,lock]=useState(false),[active,connect]=useState(false)
 const [done,mark]=useState<Origin[]>([]),[checked,confirm]=useState(false)
 const [prev,compare]=useState<Design>(),[slot,select]=useState(-1)
 const design=useMemo(()=>saved?.design??(base?buildStep(base,step):undefined),[saved,base,step])
 useEffect(()=>{
  if(!id||!store)return
  let cancelled=false
  store.request(id,cloud,'GET').then(v=>{
   if(cancelled)return
   const p=store.progress(cloud,id)
   const verified=matches(v,p)
   confirm(verified);mark(verified?p!.done:[]);setSaved(v)
  }).catch(e=>{if(!cancelled)fail(message(e))})
  return ()=>{cancelled=true}
 },[store,id,cloud])
 async function save(remote:boolean){
  if(!store||!design||step!==3||id||busy)return
  lock(true);fail('')
  const here=location.href
  try{
   const v=await store.request('',remote,'POST',design)
   store.remember(v,remote,[])
   if(location.href===here)location.hash=link(false,remote,v.id)
  }catch(e){fail(message(e))}
  finally{lock(false)}
 }
 if(store&&(builder||copy&&saved))return <CustomBuilder seed={copy?saved?.design:undefined} scope={scope} available={available} store={store} all={all} Bill={Parts}/>
 if(!store||!design)return <main className="wrap inside atLesson">{state.failure||error?<><p role="alert">{state.failure||error}</p>
  <a className="outline" href="#draw/assembly">Start a new exercise</a></>:'Reading the saved assembly and checking its bill…'}</main>
 const d=design
 const last=!id&&store.last(),complete=done.length===origins.length
 const final=complete&&!cad&&checked
 const framed=isFrame(d),custom=isCustomTour(d)||framed,line=sharedLine(d)
 const pending=custom?undefined:nextEdit(done,d)
 const phase=final?4:cad?complete?3:2:saved||step===3?1:0
 const advance=(n:number)=>{select(-1);compare(d);setStep(n)}
 const storage=cloud?'Demo cloud':'This tab'
 const sync=saved&&cad&&<RunLink cad approvals={custom?all:[]} d={d} connected={connect} available={available}
  lesson={{tab:!cloud,nextSource:custom?origins.find(s=>!done.includes(s)):undefined,edit:pending,committed:(source,design,revision)=>{
   const diff=changes(bill(d),bill(design))
   const next=done.includes(source)||!(diff.added.length||diff.removed.length)?done:[...done,source]
   mark(next);store.remember({...saved,design,revision},cloud,next)
  }}}
  cloud={{live:saved,dirty:false,busy:false,demoReady:true,
   api:async(path='',method='GET',payload?:unknown)=>{
    if(path!=='/'+saved.id||!['GET','PUT'].includes(method))throw Error('Only the current demo drawing can sync.')
    const body=payload as {design:Design,revision:number}|undefined
    if(method==='PUT'&&body?.revision!==saved.revision)throw Error('Check the saved revision.')
    return store.request(saved.id,cloud,method as 'GET'|'PUT',body?.design,body?.revision,d.uid)
   },
   receiveDemo:v=>{
    compare(d);select(-1);setSaved(v);confirm(true)
    // An external save refreshes the drawing, but never earns a practice step.
    store.remember(v,cloud,done)
   }
  }}/>
 const station=d.custom.filter(p=>p.training).length
 const reopen=saved&&<a className="primary" href={link(!cad,cloud,saved.id)}><FolderOpen size={17}/>{cad?'Return to PHS Draw':'Reopen in PHS CAD'}</a>
 return <main className="wrap atLesson">
  <header className="atBetween"><div><div className="atKicker"><Box size={17}/> Guided assembly · {cad?'PHS CAD':'PHS Draw'}</div>
   <h1>{final?'Assembly tour complete':custom||line?d.title:'Build a hanger assembly'}</h1></div>
   {!active&&<div className="atActions"><a className="primary" href="#draw/assembly/custom">Build your own · {Array.from(available).filter(k=>courseIds.has(k)).length} products <ArrowRight size={16}/></a>
   {last?<a className="outline" href={link(true,last.cloud,last.id)}>Resume saved tour <ArrowRight size={16}/></a>:
    id&&!active&&<a className="outline" href="#draw/assembly"><RotateCcw size={15}/>New exercise</a>}</div>}</header>
  <ol className="atTrack">{['Build in Draw','Save & reopen','Sync in CAD','Check the BOM','Back in Draw'].map((t,i)=><li key={t} className={phase>i||final?'finished':''} aria-current={phase===i?'step':undefined}><span>{phase>i||final?<Check size={14}/>:i+1}</span>{t}</li>)}</ol>
  <div className="atGrid">
   {framed?<FrameScene d={d} slot={slot} select={select}/>:custom?<CourseScene parts={d.custom} slot={slot} select={select}/>:<div className="atPanel atStage">
    <div className="atBetween"><b><Layers3 size={16}/> {d.system}</b><span>{station} / {line?station:3} supports</span></div>
    <Viewer p={product('VS')} parts={d.custom} onSelect={select}/>
    {slot>=0&&d.custom[slot]&&<div className="atPick"><b>{d.custom[slot].label}</b> <button onClick={()=>jump('.atBill')}>See BOM row</button></div>}
    <div className="atMetrics">{[['Pipe OD',d.od+' mm'],['Insulation',d.insulation+' mm'],['Each support',d.s.load+' kN']].map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
   </div>}
   <div className="atGuide">
    <section className="atPanel atCoach">
     <div aria-live="polite">
      <div className="atKicker">{saved?storage+' · '+saved.tag+' · v'+saved.revision:'PHS Draw · Step '+(step+1)+' of 4'}</div>
      {!saved?step<3?<><h2>{steps[step][0]}</h2><p>{steps[step][1]}</p></>:<>
       <h2>Save your assembly</h2><p>Check the 11 parts below. The three RA2 rods appear on two rows because their lengths differ. Save a new drawing to reopen in PHS CAD.</p></>:
       <><h2>{final?'Your changes made the round trip':!cad?'Open the saved drawing in CAD':complete?'All four sync directions checked':active?'Send and receive a change':'Connect your assembly'}</h2>
       <p>{checked?'Saved revision and BOM match. ':'Loaded a separate revision. Sync practice starts here. '}
        {final&&(custom||line)?'Your selected products and their duties match the last saved bill. Inspect each station in 3D.':final?'The three hangers, rods, pipe and insulation match the last CAD revision. Inspect the final bill below.':
         !cad?'PHS CAD will read this same drawing and compare the saved bill.':
         complete?active?'Review the green quantities and replaced sizes below. Download the sync log if needed, then disconnect.':'Reopen in PHS Draw to check the last saved bill.':
         framed?'Send a change from CAD and each plugin. Check the common pipe, spacing and bill after each edit. Load edits apply to all stations.':custom?'Sync once from CAD and once from each plugin. Edit one station or all products. Every station must stay attached in every model and the bill must change.':'Send one change from CAD and one from each simulated plugin. Each tick requires a saved BOM change and '+station+' attached supports in every model.'}</p></>}
     </div>
     {!saved?<div className="atActions">{step<3?<button className="primary" onClick={()=>advance(step+1)}>{steps[step][2]}<ArrowRight size={17}/></button>:<>
      {scope&&<button className="primary" disabled={busy} onClick={()=>save(true)}><Cloud size={17}/>Save to demo cloud</button>}
      <button className={scope?'outline':'primary'} disabled={busy} onClick={()=>save(false)}>Save in this tab</button></>}
      {step>0&&<button className="outline" disabled={busy} onClick={()=>advance(step-1)}><ChevronLeft size={15}/>Undo last support</button>}</div>:
      <>{(cad||final)&&<div className="atChecks">{origins.map(s=><span key={s} data-done={done.includes(s)}>{done.includes(s)?<Check size={16}/>:<span/>}{sourceNames[s]}</span>)}</div>}
       {!active&&<div className="atActions">{final?<a className="primary" href="#draw/assembly">Build another assembly</a>:(!cad||complete)&&reopen}
        {custom&&<button className="outline" onClick={()=>{editCopy(true);window.scrollTo(0,0)}}>Edit as a new assembly</button>}
        {cloud&&<a className="outline" href={'#'+(cad?'cad':'draw')+'/open/'+id}>Open in full PHS {cad?'CAD':'Draw'}</a>}</div>}</>}
     {error&&<p role="alert">{error}</p>}
    </section>
    {sync}
    <div className="atJump"><button onClick={()=>jump('.atStage')}>Inspect 3D model</button><button onClick={()=>jump('.atBill')}>Check BOM · {d.custom.length} parts</button>
     {active&&<button onClick={()=>jump('.runLink')}>Sync controls</button>}</div>
    <aside>{cloud?'Only your private demo project is updated.':scope&&!saved?'Choose private demo cloud storage or keep the drawing in this tab.':'Tab practice stays in this tab until you close it.'} The three plugins are simulations. {custom?'Workbook sizes and simulated fits are unrated.':'This static exercise uses '+d.s.temp+' °C, zero travel and illustrative insulation cutbacks.'} For training only.</aside>
   </div>
   <Parts design={d} previous={prev} slot={slot} select={select}/>
  </div>
 </main>
}
