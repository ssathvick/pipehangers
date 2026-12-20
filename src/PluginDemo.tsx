import {Help} from './Guide'
import Tour from './Tour'
import {approvedModel} from './familyModels'
import FamilyPicker from './FamilyPicker'
import {chooseSizes,type Decision,normal,sizePacket,type Conditions,sourceFor} from './demoSizing'
import {ConditionsBar,SelectionPanel} from './SizingDemo'
import FitControls from './FitControls'
import {resizeExample,axialWidth,type Fit} from './demoFit'
import PluginViewer from './PluginViewer'
import type {HostScene} from './demoScene'
import {useEffect,useMemo,useRef,useState} from 'react'
import {CheckCircle2,Play,Download,RefreshCw,FileDown,FlaskConical,Search} from 'lucide-react'
import {demoId,approvedDemo,workspaceFetch} from './demo'
import './pluginDemo.css'

export type Row={gap?:number,bearing?:string,layer?:string,part?:string,book?:string,axis?:string,inputs?:number[],limit?:number,size?:string,page?:number,note?:string,listed?:boolean,step?:number,project?:string,seat?:number,tag:string,category?:string,source?:string,title?:string,contact?:string,code:string,revision?:number,mount?:number[],parts?:object[],nb?:number,od?:number,insulation?:number,vertical?:boolean,reference?:boolean,issue?:string,load?:number,temp?:number}
export type Result={width?:number,scene?:HostScene,tag:string,host:string,checks:number,issue:string}
const hosts=[['Plant','AutoCAD Plant 3D'],['E3D','AVEVA E3D'],['Smart','Hexagon Smart 3D']]
const stamp=(rows:Row[])=>JSON.stringify(rows,(k,v)=>k==='uid'?undefined:v)
function download(name:string,text:string,type:string){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a')
 a.href=url;a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),10000)
}
const initial:Fit={od:114.3,insulation:0,load:5}
type Range='select'|'all'|'workbook'|'family'|'mounts'
type FamilyRun={current:Worker|null,sequence:number,host:string}
export default function PluginDemo({scope}:{scope:string}){
 const shared=useRef<FamilyRun>({current:null,sequence:0,host:'Plant'}).current
 const query=new URLSearchParams(location.search)
 const [mode,openGallery]=useState<Range>(()=>query.get('range')==='mounts'?'mounts':query.get('range')==='family'?'family':query.get('range')==='select'?'select':query.get('range')==='all'||(!query.has('range')&&demoId===approvedDemo&&!/^[ST]\d/.test(query.get('mount')||''))?'all':'workbook')
 const [seed,carry]=useState<Fit|null>(null)
 useEffect(()=>()=>{shared.current?.terminate();shared.current=null},[mode,shared])
 function switchTo(next:Range,input:Fit|null){
  if(next===mode)return
  carry(input)
  const u=new URL(location.href)
  u.searchParams.set('range',next)
  u.searchParams.delete('mount')
  history.replaceState(history.state,'',u)
  openGallery(next)
 }
 if(mode==='family')return <main className="wrap pluginDemo">
 <div className="pdModes"><div className="accountKicker">Plant Link simulation</div><div className="pdSwitch">
 <button onClick={()=>switchTo('select',null)}>Auto select</button><button onClick={()=>switchTo('all',null)}>Catalogue · 99</button><button onClick={()=>switchTo('workbook',null)}>Workbook · 21</button><button aria-pressed="true">Approved · 22</button><button onClick={()=>switchTo('mounts',null)}>Mountings · 17</button></div></div>
 <div className="guideHeading"><h1>Approved family selection</h1><Help topic="families" section={2}/><Tour role="plugins" scope={scope}/></div>
 <FamilyPicker preview>{(a,d)=>{
  const query=new URLSearchParams({...d,code:a.code,rev:String(a.rev)}).toString()
  return <Exercise key={query} familyQuery={query} shared={shared} scope={scope} seed={null} gallery={false} sizing={false} switchTo={switchTo}/>
 }}</FamilyPicker></main>
 return <Exercise key={mode} scope={scope} seed={seed} mounts={mode==='mounts'} gallery={mode!=='workbook'&&mode!=='mounts'} sizing={mode==='select'} switchTo={switchTo}/>
}
function Exercise({scope,gallery,sizing,switchTo,seed,familyQuery,shared,mounts}:{mounts?:boolean,shared?:FamilyRun,familyQuery?:string,scope:string,gallery:boolean,sizing:boolean,seed:Fit|null,switchTo:(next:Range,input:Fit|null)=>void}){
 const [term,search]=useState(''),[group,filter]=useState('')
 const [samples,set]=useState<Row[]>([]),[out,record]=useState<Result[]>([]),[error,fail]=useState('')
 const [fit,configure]=useState<Fit|null>(sizing?seed??initial:seed),[pending,schedule]=useState(false)
 const [conditions,conditionsFor]=useState(normal),[invalid,markInvalid]=useState(false)
 const decision=useMemo<Decision>(()=>sizing&&fit&&!invalid?chooseSizes(fit,conditions):{matches:[],reason:''},[sizing,fit,conditions,invalid])
 function prepare(batch:Row[]):Row[]{
  if(!fit)return batch
  if(!sizing)return batch.map(r=>resizeExample(r,fit))
  return decision.matches.flatMap(m=>{
   const r=batch.find(x=>x.code===m.id)
   return r?[sizePacket(r,fit,conditions,m)]:[]
  })
 }
 const rows=useMemo(()=>prepare(samples),[samples,fit,decision])
 const [running,busy]=useState(false),[done,finish]=useState(''),[note,tell]=useState('')
 const [tag,pick]=useState(()=>new URLSearchParams(location.search).get('mount')||(gallery?'C-VS':'S05')),[host,choose]=useState(shared?.host??'Plant')
 const viewport=useRef<HTMLDivElement>(null),started=useRef(false)
 function select(id:string,application:string){pick(id);choose(application);if(shared)shared.host=application}
 const working=running||pending
 const local=useRef<Worker|null>(null),timeout=useRef(0)
 const engine=shared??local
 const task=useRef<Worker|null>(null),epoch=useRef(0),signature=useRef('')
 const ready=rows.filter(r=>r.parts),total=ready.length*hosts.length
 const visible=rows.filter(r=>(!group||r.category===group)&&(!term.trim()||[r.code,r.title,r.category,r.contact].join(' ').toLowerCase().includes(term.trim().toLowerCase())))
 const options=visible.filter(r=>r.parts)
 const selected=options.find(r=>r.tag===tag)??options[0]
 const passed=out.filter(x=>x.checks>0).length,negative=out.reduce((s,x)=>s+x.checks,0)
 const failed=out.filter(x=>x.issue)
 async function load(){
  const res=await workspaceFetch('/api/plugin-checks'+(mounts?'?range=mounts':familyQuery?'?'+familyQuery:''),{headers:{'X-PHS-Editor':scope,...(gallery?{'X-PHS-Tour':'catalogue-v1'}:{})},signal:AbortSignal.timeout(25000)})
  if(!res.ok&&familyQuery)throw Error('This family case is unavailable. Check its approval and refresh.')
  if(!res.ok)throw Error('Could not verify the demo approvals. Check your sign-in and refresh.')
  const body=await res.json()
  if(body.room!==demoId||!Array.isArray(body.rows)||body.rows.length!==(mounts?17:familyQuery?1:gallery?99:21)||gallery&&body.rows.some((r:Row)=>r.project!=='PHS-TOUR-V1'||!r.od||r.parts?.length!==2))throw Error('Unexpected exercise data. Refresh the page.')
  return familyQuery?(body.rows as Row[]).map(approvedModel):body.rows as Row[]
 }
 function replace(batch:Row[]){
  if(signature.current!==stamp(batch)){
   if(signature.current)tell('The approval list changed. Run checks again to see current results.')
   signature.current=stamp(batch);set(batch);record([]);finish('')
  }
 }
 function stop(destroy=false){
  ++epoch.current;clearTimeout(timeout.current)
  if(destroy||!gallery&&!shared){engine.current?.terminate();engine.current=null}
  else engine.current?.postMessage({stop:true})
  task.current=null;busy(false)
 }
 function resize(next:Fit|null,change?:Conditions,bad=false){
  if(sizing){
   pick('');markInvalid(bad)
   if(change)conditionsFor(change)
   else if(!next)conditionsFor(normal)
   next=next??initial
  }
  stop();configure(next);record([]);finish('');fail('');tell('');schedule(true)
 }
 async function refresh(){
  if(task.current)return
  const token=++epoch.current
  try{
   const batch=await load()
   if(epoch.current===token){replace(batch);fail('')}
  }catch(e){if(epoch.current===token){set([]);signature.current='';record([]);finish('');fail((e as Error).message)}}
 }
 useEffect(()=>{
  void refresh()
  const check=()=>{if(!document.hidden&&!task.current)void refresh()}
  const timer=setInterval(check,30000)
  window.addEventListener('focus',check)
  return()=>{++epoch.current;clearTimeout(timeout.current)
   if(shared){if(engine.current){engine.current.onmessage=null;engine.current.onerror=null;engine.current.postMessage({stop:true})}}
   else{engine.current?.terminate();engine.current=null}
   task.current=null;clearInterval(timer);window.removeEventListener('focus',check)}
 },[scope])
 useEffect(()=>{
  if(ready.length&&!started.current){
   started.current=true
   void run()
  }
 },[ready.length])
 useEffect(()=>{
  if(!pending)return
  const timer=setTimeout(()=>{schedule(false);void run(true)},260)
  return()=>clearTimeout(timer)
 },[pending,fit,conditions,invalid])
 useEffect(()=>{
  if(gallery&&running&&selected)task.current?.postMessage({priority:selected.tag,token:epoch.current})
 },[running,selected?.tag])
 async function run(auto=false){
  if(running||!ready.length)return
  const token=++epoch.current
  record([]);finish('');fail('');tell('');busy(true)
  const abort=(message:string)=>{
   if(epoch.current!==token)return
   stop(true);record([]);finish('');fail(message)
  }
  try{
   // Family changes reuse the isolated WASM runtime. Ignore late results from a previous selection.
   const job=shared?++shared.sequence:token
   const w=task.current=engine.current??=new Worker('/plant-demo-v1/check.js?scene=8',{type:'module'})
   const track=new Set<string>(),plantScenes=new Map<string,HostScene>()
   let batch:Row[]=[],cases:Row[]=[]
   const reset=()=>{clearTimeout(timeout.current);timeout.current=window.setTimeout(()=>abort('The simulator timed out. Check your connection and try again.'),90000)}
   reset()
   w.onerror=()=>abort('The simulation could not start. Allow WebAssembly in this browser and try again.')
   w.onmessage=async({data:r})=>{
    if(epoch.current!==token||r.token!==job)return
    reset()
    if(r.error)return abort('Simulator unavailable. '+r.error)
    if(r.done){
     clearTimeout(timeout.current)
     if(track.size!==cases.length*hosts.length)return abort('The simulation ended before every record was checked.')
     try{
      const current=await load()
      if(epoch.current!==token)return
      if(stamp(current)!==stamp(batch)){replace(current);stop();return}
      finish(new Date().toISOString());stop()
     }catch{abort('Approval status could not be rechecked. Run the checks again.')}
     return
    }
    const key=r.host+'-'+r.tag
    if(r.sameAs==='Plant')r.scene=plantScenes.get(r.tag)
    if(r.host==='Plant'&&r.scene)plantScenes.set(r.tag,r.scene)
    if(track.has(key)||!hosts.some(([id])=>id===r.host)||!cases.some(x=>x.parts&&x.tag===r.tag)||!Number.isInteger(r.checks)||r.checks<0||(r.checks>0&&(!r.scene?.bodies.length||r.scene.frame?.length!==11)))return abort('Unexpected simulator result. Please retry.')
    if(familyQuery&&r.scene&&(r.scene.bodies.length<3||r.scene.bodies.some((b:HostScene['bodies'][number])=>b.faces.length<3)))return abort('Detailed model unavailable. Reload the demo to update the simulator.')
    if(r.scene&&(fit||familyQuery))r.width=axialWidth(r.scene.bodies,!!batch.find(x=>x.tag===r.tag)?.vertical)
    track.add(key);record(list=>[...list,r])
   }
   batch=auto?samples:await load()
   if(epoch.current!==token)return
   replace(batch);tell('')
   cases=prepare(batch).filter(r=>r.parts)
   if(!cases.length){stop();return}
   w.postMessage({token:job,rows:gallery?cases.sort((a,b)=>Number(b.tag===selected?.tag)-Number(a.tag===selected?.tag)):cases})
  }catch(e){abort((e as Error).message)}
 }
 async function save(inputs:boolean){
  try{
   const current=await load()
   if(stamp(current)!==signature.current){replace(current);return}
   if(inputs){download(sizing?'PHS-selection-inputs.json':gallery?'PHS-99-demo-inputs.json':'PHS-demo-inputs.json',JSON.stringify(ready),'application/json');return}
   const matrix=[['Simulation only','Checked UTC','Record','Part',...(sizing?['PHS size','Limit kN','Table reference','Basis','Notes']:[]),'Revision','Host','DN','OD mm','Insulation mm','Pipe','Scope','Load kN','Temperature C',...(fit?['Seat OD mm','Width along pipe mm']:[]),'Association','Invalid cases blocked','Issue']]
   for(const row of rows)for(const [id,name]of hosts){
    const r=out.find(x=>x.host===id&&x.tag===row.tag)
    matrix.push([demoId,done,row.tag,row.code,...(sizing?[row.size,row.limit,sourceFor(row.code,row.page!,row.book),row.inputs?row.axis+' component only':row.code.startsWith('PCS-')?row.listed?'Listed':'Nominal':'Exact OD',row.note]:[]),row.revision,name,row.nb===0?'Custom':row.nb,row.od,row.insulation,row.revision?(row.vertical?'Vertical':'Horizontal'):'',mounts?'Mount / '+(row.bearing??'On hold'):gallery?'Simulation / '+row.contact:row.revision?(row.reference?'Simulated mount':'Support'):'',row.load,row.temp,...(fit?[row.seat,r?.width]:[]),r?.checks?'Connected':r?.issue||row.issue?'Failed':'On hold',r?.checks,r?.issue||row.issue].map(x=>String(x??'')))
   }
   download(sizing?'PHS-selection-results.csv':gallery?'PHS-99-demo-results.csv':'PHS-plugin-demo.csv','\ufeff'+matrix.map(row=>row.map(x=>'"'+x.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')
  }catch{fail('Refresh approvals before downloading.')}
 }
 return <div data-tour-root="" className={familyQuery?'f22Run':'wrap pluginDemo'}>
 {!familyQuery&&<div className="pdModes"><div className="accountKicker"><FlaskConical size={17}/>PHS Plant Link · Simulation</div>
 <div className="pdSwitch" role="group" aria-label="Demo data">
 <button aria-pressed={sizing} onClick={()=>switchTo('select',fit)}>Auto select</button>
 <button aria-pressed={gallery&&!sizing} onClick={()=>switchTo('all',fit)}>Catalogue · 99</button>
 <button aria-pressed={!gallery&&!mounts} onClick={()=>switchTo('workbook',null)}>Workbook · 21</button>
 <button onClick={()=>switchTo('family',null)}>Approved · 22</button>
 <button aria-pressed={!!mounts} onClick={()=>switchTo('mounts',null)}>Mountings · 17</button></div></div>}
 <div className="pdHeading"><div>{familyQuery?<h2>3D pipe connection</h2>:<h1>{mounts?'Approved mounting checks':sizing?'Automatic support selection':gallery?'3D pipe connections':'Pipe connection checks'}</h1>}
 <p>{mounts?'Inspect the approved decisions from this demo workbook. Select a case and switch between the three simulated hosts.':familyQuery?'Choose an environment to inspect its connected model. Use Joint for a close-up.':sizing?'Select a support arrangement or component. Each matching size runs in all three simulators.':gallery?'Use Auto select for PHS sizes and limits. This gallery scales all 99 models for illustration.':'Choose an environment and replay one connection in 3D, or select Play all for a tour.'}</p></div>
 <div className="teamButtons"><Help topic={mounts?'mounts':gallery||familyQuery?'plugins':'excel'} section={sizing?1:undefined}/>{!familyQuery&&<Tour role="plugins" product={selected?.code} scope={scope}/>} <button className="primary" disabled={!ready.length||working} onClick={()=>void run()}><Play size={17}/>{working?'Running…':'Run checks'}</button>
 {working?<button className="outline" onClick={()=>{schedule(false);stop();record([]);tell('Checks cancelled.')}}>Cancel</button>:<button className="outline" onClick={refresh}><RefreshCw size={16}/>Refresh</button>}</div></div>
 {error&&<p className="teamError" role="alert">{error}</p>}
 {note&&<p role="status">{note}</p>}
 {samples.length>0?<>{gallery&&!sizing&&<div className="pdFilter">
 <label><Search size={18}/><input type="search" aria-label="Find product" placeholder="Find a product or code" value={term} onChange={e=>search(e.target.value)}/></label>
 <select aria-label="Product category" value={group} onChange={e=>filter(e.target.value)}>
 <option value="">All categories</option>{Array.from(new Set(rows.map(r=>r.category))).map(c=><option key={c} value={c}>{c}</option>)}</select>
 <span>{visible.length} / {rows.length} products</span>
 {(group||term)&&<button onClick={()=>{search('');filter('')}}>Clear filters</button>}</div>}
 {sizing&&<ConditionsBar c={conditions} change={c=>resize(fit,c,invalid)}/>}
 {gallery&&<FitControls sizing={sizing} onInvalid={()=>resize(fit,undefined,true)} value={fit??{od:selected?.od??114.3,insulation:selected?.insulation??0,load:5}} active={!!fit} onChange={v=>resize(v)} count={passed} total={total} running={working}/>}
 {sizing&&<SelectionPanel reference={decision.reference} row={selected} rows={options} reason={decision.reason} choose={pick}/>}
 {gallery&&!sizing&&!visible.length&&<p role="status">No matching products. Clear the filters or try another code.</p>}
 {selected&&<div className="cvAnchor" ref={viewport}><PluginViewer row={selected} rows={options} hosts={hosts} host={host} select={select} running={working} done={!!done} result={out.find(x=>x.tag===selected.tag&&x.host===host)}/></div>}
 {(!sizing||!!selected)&&<><section className="pdSummary" aria-live="polite">
 <div><b>{sizing?ready.length:ready.length+' of '+rows.length}</b>{sizing?'Matched families':gallery?fit?'Configured products':'Sample products':'Approved inputs'}</div>
 <div><b>{passed} of {total}</b>Connections passed</div>
 <div><b>{negative}</b>Invalid cases blocked</div>
 <div><b>{failed.length+rows.filter(r=>r.issue).length}</b>Issues</div>
 </section>
 {running&&<div className="pdProgress" role="status"><progress value={out.length} max={total||1}/>{out.length?out.length===total?'Rechecking approvals…':out.length+' of '+total+' checks complete':'Loading the C# simulators…'}</div>}
 {done&&<p className={failed.length?'teamError':'engGood'} role="status">Simulation finished · {passed} of {total} connections passed · {new Date(done).toLocaleString()}</p>}
 {!ready.length&&<div className="pdEmpty"><h2>No active demo approvals</h2><p>Upload the workbook as designer and approve records as manager in <a href="#manage/engineering">Engineering</a>. This page only uses approvals from the current exercise.</p>
 {!mounts&&demoId!==approvedDemo&&<a className="primary" href={'/?demo='+approvedDemo+'&range=workbook#plugins'}>Open approved sample</a>}</div>}
 <div className="pdActions"><h2>Connection results</h2>
 <div className="teamButtons">
 {done&&<button className="outline" onClick={()=>save(false)}><FileDown size={16}/>Download results</button>}
 {!!ready.length&&<button disabled={working} className="outline" onClick={()=>save(true)}><Download size={16}/>Download inputs</button>}
 </div></div>
 <div className="pdTable">
 <div className="pdRow pdHead"><span>{gallery?'Product':'Workbook record'}</span><span>Pipe</span>{hosts.map(([id,name])=><span key={id}>{name}</span>)}</div>
 {visible.map(r=><div className="pdRow" key={r.tag}>
 <div><b>{r.size||r.code}</b><small>{gallery?r.title:r.tag}{!gallery&&r.revision?' · R'+r.revision:''}{!gallery&&r.reference?' · Simulated mount':''}</small></div>
 <div>{r.revision?<><b>{r.nb?'DN '+r.nb:'Custom'} · {r.od} mm OD</b><small>{r.vertical?'Vertical':'Horizontal'} · {r.insulation?r.insulation+' mm insulation':'Bare'}</small></>:'On hold'}</div>
 {hosts.map(([id,name])=>{
  const m=out.find(x=>x.tag===r.tag&&x.host===id)
  return <div key={id}><span className="pdHost">{name}</span>{m?.checks?<button className="pdPass" title="Show 3D connection" aria-label={'View '+r.code+' in '+name} onClick={()=>{
   select(r.tag,id);viewport.current?.scrollIntoView({block:'start'})
  }}><CheckCircle2 size={16}/>Connected <span>3D</span></button>:m?.issue||r.issue?<span className="pdFail">{m?.issue||r.issue}</span>:r.parts?working?'Waiting…':'Ready':'On hold'}</div>
 })}
 </div>)}</div></>}
 <details className="pdNotes"><summary>What the simulation verifies</summary>
 {mounts?<p>Each host checks pipe fit, saves the connection in memory and reads back its geometry. Gaps use the approved bearing diameter. The model shows coordination surfaces. Follow the checked drawing for installation and hardware details.</p>:familyQuery?<p>Each simulator attaches the selected assembly, saves it in memory and checks the 3D geometry read back from the pipe.</p>:sizing?<p>Auto assumes horizontal suspension on bare pipe, or a protection saddle with insulation. Select a different arrangement for risers, rollers, restraints or cryogenic service. Use the load at one support. The screen uses exact OD and insulation, the next published temperature column and the lower of paired kgf and kN limits. It shows one size per family, preferring the first applicable family, then the lowest suitable temperature grade and adequate capacity. Unrated or conflicting entries stay on hold. For components, the catalogue checks one selected part. Pipe OD and insulation affect the illustration only when the table does not specify a pipe size. Carriers, unlisted dimensions and installation details are illustrative. Spring sizing requires movement and mounting data. Components that require a separate design cannot be selected from these inputs. Roller, saddle and PCL checks use a 20 °C demonstration where no temperature curve is supplied. Connection checks simulate geometry and association. Verify support duty, material, clearances and project loads with PHS before engineering use.</p>:gallery?<p>Each simulator builds a training assembly from the original sample. Editing a value fits all products to one pipe. Insulation adds twice its thickness to the seat diameter, except at trunnions, tubular bases and pipe lugs where a cutaway exposes the pipe. Load changes the width along the pipe relative to a 5 kN example. Changes stay in this tab and can be downloaded. These examples carry no load rating or engineering approval and never write to the catalogue.</p>:<p>Each adapter builds the geometry, connects one pipe, checks a simulated save and reads the result back. The eight special configurations combine original model parts with simulated mounts. The viewer checks their surface contact against the bare pipe. Test conditions use 0.5 kN and 20 °C within the approved range, or the nearest allowed values.</p>}
 <p>Each case checks rejection of a wrong datum, OD, bore, drawing insulation, native insulation, missing pipe, overlapping pipes, misalignment, insufficient span, altered dimensions, duplicate references and a replaced pipe.</p>
 <p>For offline checks, download inputs and open the JSON file with <b>Plugin demo</b> in the <a href="/PHS-Plant-Link.zip" download>Plant Link 0.10.1 pilot</a>. Download fresh inputs after changing approvals. Demo data is for training only. Site commissioning and engineering review are still required.</p>
 </details></>:!error&&<p role="status">Checking approvals…</p>}
 </div>
}
