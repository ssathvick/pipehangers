import {Help} from './Guide'
import {isFrame,frameEdit,frameGroups,productsOf,resizeFrame,validateFrame,checkFrameReports} from './sharedFrame'
import {courseEdit,checkStations} from './courseSync'
import {useEffect,useRef,useState,useMemo} from 'react'
import {Cable,Check,Cloud,Download,Unplug} from 'lucide-react'
import type {Design} from './drawing'
import type {useProjects} from './Projects'
import {demoId} from './demo'
import {diameters} from './demoFit'
import {resizeRun} from './connectedRun'
import {designSchema} from './schema'
import {runLayout} from './runLayout'
import {checkWrap,wrapFamily} from './clampWrap'
import {resizeProducts,validateProducts} from './catalogueRun'
import type {Approval} from './approvedPipe'
import {sameSize} from './training'
import './runLink.css'

type Host='Plant'|'E3D'|'Smart'
const engines:Record<Host,string>={Plant:'AutoCAD Plant 3D',E3D:'AVEVA E3D',Smart:'Hexagon Smart 3D'}
type Source=Host|'web'
type Status={Pitch?:number,Reference?:string,FrameIds?:string[],Loads?:number[],Target:string,Family:string,Vertical:boolean,Allowance:number,Name:Host,Session:string,Pipe:string,Ids:string[],Uids:string[],Sizes:string[],Rods:number[],Joints:number,Reconnected:number,Saves:number,OD:number,DN:number,Insulation:number,Load:number,Gap:number,Triangles:number}
type Reply={Error?:string,Hosts:Status[],Revision:number,Edit:{Pitch:number,Name:Host,OD:number,Insulation:number,Load:number,Rod:number,Prior:number}}
type Fields={pitch?:string,wrap?:boolean,od:string,insulation:string,load:string,rod:string}
type Lesson={
 tab:boolean
 nextSource?:Source
 edit?:{source:Source,fields:Partial<Fields>,hint:string}
 committed:(source:Source,design:Design,revision:number)=>void
}
type Props={lesson?:Lesson,approvals:Approval[],cloud:Pick<ReturnType<typeof useProjects>,'live'|'dirty'|'busy'|'demoReady'|'api'|'receiveDemo'>,d:Design,cad:boolean,available:Set<string>,connected:(on:boolean)=>void}
const msg=(e:unknown)=>e instanceof Error?e.message:'Check the demo workspace.'
const values=(d:Design):Fields=>({od:String(d.od),insulation:String(d.insulation),load:d.s.load,rod:''})
function solve(d:Design,f:Fields,available:Set<string>){
 if(!f.insulation.trim())throw Error('Enter insulation, including zero for bare pipe.')
 const layout=runLayout(d)
 if(!layout)throw Error('Open a supported straight demo run.')
 const fit={od:+f.od,insulation:+f.insulation,load:+f.load}
 let input=d
 if(f.rod!==''){
  const centre=layout.stations.find(t=>t.rod.z===layout.pipe.z)
  if(!centre||!(+f.rod>=1&&+f.rod<=10000)||Math.abs(+f.rod*100000-Math.round(+f.rod*100000))>1e-6)throw Error('Check the centre rod length.')
  if(+f.od!==d.od||+f.load!==+d.s.load||+f.insulation!==d.insulation)throw Error('Change the centre rod and pipe inputs separately.')
  const delta=+f.rod-centre.rod.height
  input={...d,custom:d.custom.map(p=>p===centre.beam?{...p,y:+(p.y-delta).toFixed(5)}:p)}
 }
 const {design,reason}=resizeRun(input,fit,available)
 if(!design)throw Error(reason)
 return designSchema.parse({...design,custom:design.custom.map(p=>({...p,uid:p.uid||crypto.randomUUID()}))}) as Design
}
function validate(d:Design,available:Set<string>){
 const canonical=solve(d,values(d),available)
 const expected=new Map(canonical.custom.map(p=>[p.uid,p]))
 if(canonical.custom.length!==d.custom.length||d.custom.some(p=>{
  const q=expected.get(p.uid)
  return !p.uid||!q||q.label!==p.label||!sameSize(p,[],available)||(['x','y','z','width','depth','height'] as const).some(k=>Math.abs(p[k]-q[k])>.0001)
 }))throw Error('The saved parts no longer match the sizing inputs. Review the assembly before connecting.')
}
function openEngine(key:string){
 const worker=new Worker('/plant-demo-v1/run.js?run=6',{type:'module'})
 let closed=false
 const request=(command:object)=>new Promise<Reply>((resolve,reject)=>{
  if(closed){reject(Error('Disconnected.'));return}
  const timer=setTimeout(()=>{closed=true;worker.terminate();reject(Error('Simulation timed out. Reconnect the project.'))},60000)
  worker.onmessage=e=>{clearTimeout(timer);const v:Reply=e.data;v.Error?reject(Error(v.Error)):resolve(v)}
  worker.onerror=()=>{clearTimeout(timer);closed=true;reject(Error('Could not load the simulation. Reconnect and try again.'))}
  worker.postMessage({...command,key})
 })
 return {request,close:()=>{closed=true;worker.terminate()}}
}
export default function RunLink(props:Props){
 const {d,cad,cloud,available,connected,approvals,lesson}=props
 const storage=lesson?.tab?'This tab':'Private cloud'
 const framed=isFrame(d)
 const catalogue=d.custom.length>0&&d.custom.every(p=>!!p.training)
 const [focus,select]=useState(lesson&&catalogue&&d.custom.length>1?'*':'')
 const target=framed?'*':catalogue?(focus||d.custom[0].uid||''):''
 const suggestion=useMemo(()=>framed&&lesson?.nextSource?frameEdit(d,lesson.nextSource,approvals,available):catalogue&&lesson?.nextSource?
  courseEdit(d,target,lesson.nextSource,approvals,available):lesson?.edit,[catalogue,framed,d,target,lesson?.nextSource,lesson?.edit,approvals,available])
 const batch=target==='*'
 const item=catalogue?(d.custom.find(p=>p.uid===target)??d.custom[0]):undefined
 const fit=item?.training?.demand.fit
 const many=catalogue&&d.custom.length>1
 const dimensions=['od','insulation','load'] as const
 const common=(k:typeof dimensions[number])=>batch&&d.custom.some(p=>p.training!.demand.fit[k]!==fit?.[k])?'':String(fit?.[k])
 const applicable=catalogue?d.custom.filter(p=>(batch||p===item)&&wrapFamily(p.training!.demand.code)):[]
 const wrapped=applicable.filter(p=>p.training!.demand.wrap).length
 const loads=framed?new Set(productsOf(d).map(p=>p.training!.demand.fit.load)):undefined
 const initial:Fields=framed?{...values(d),load:loads!.size===1?String([...loads!][0]):'',pitch:d.s.framePitch}:fit?{wrap:applicable.length>0&&wrapped===applicable.length,od:common('od'),insulation:common('insulation'),load:common('load'),rod:''}:values(d)
 const modified=(f:Fields)=>dimensions.filter(k=>initial[k]===''||f[k]===''?initial[k]!==f[k]:+initial[k]!==+f[k])
 const resize=(f:Fields)=>{
  if(framed){
   if(!f.od.trim()||!f.insulation.trim()||!f.pitch?.trim()||initial.load&&!f.load.trim())throw Error('Complete the shared pipe inputs.')
   return resizeFrame(d,{od:+f.od,insulation:+f.insulation,pitch:+f.pitch,load:f.load.trim()?+f.load:undefined},approvals,available)
  }
  if(!catalogue)return solve(d,f,available)
  const fields=modified(f)
  if(fields.some(k=>!f[k].trim()))throw Error('Complete each changed field. Enter zero for bare pipe.')
  return resizeProducts(d,target,{od:+f.od,load:+f.load,insulation:+f.insulation},approvals,available,fields,f.wrap===initial.wrap?undefined:f.wrap)
 }
 const check=(v:Design)=>framed?validateFrame(v,approvals,available):catalogue?validateProducts(v,approvals,available):validate(v,available)
 const id=cloud.live!.id
 const [hosts,show]=useState<Status[]>([]),[source,from]=useState<Source>('web')
 const [revision,rev]=useState(0),[activity,busy]=useState(''),[error,fail]=useState('')
 const [draft,change]=useState<Fields|null>(null),[notice,tell]=useState('')
 const engine=useRef<ReturnType<typeof openEngine>|null>(null)
 const inFlight=useRef(false),latest=useRef(props),version=useRef(0)
 const changes=useRef<{source:string,revision:number,hosts:Status[]}[]>([])
 const currentDraft=useRef(false)
 latest.current=props
 const disabled=cloud.dirty||cloud.busy||!cloud.demoReady
 const input=draft??initial
 const cards=hosts.filter((h,i)=>framed?i===hosts.findIndex(t=>t.Name===h.Name):!catalogue||h.Target===item?.uid).map(h=>{
  if(!many&&!framed)return h
  const models=hosts.filter(t=>t.Name===h.Name)
  const total=(k:'Joints'|'Reconnected'|'Saves')=>models.reduce((n,m)=>n+m[k],0)
  return {...h,Joints:total('Joints'),Reconnected:total('Reconnected'),Saves:total('Saves')}
 })
 const active=!!hosts.length
 const label=cad?'PHS CAD':'PHS Draw'
 const run=runLayout(d)
 const center=run?.stations.find(t=>t.rod.z===run.pipe.z)?.rod
 const runCount=run?.stations.length
 const local=!!draft&&(modified(draft).length>0||draft.wrap!==initial.wrap||draft.pitch!==initial.pitch||draft.rod!=='')
 currentDraft.current=local
 let hold=''
 let preview=d
 if(local)try{preview=resize(input)}catch(e){hold=msg(e)}
 const pinned=preview.custom.filter(p=>(batch||target===p.uid)&&p.training?.drawing)
 const detail=pinned.length===1?pinned[0].training:undefined
 const clearance=detail?.drawing&&checkWrap(detail.drawing,detail.demand.fit.od,detail.demand.fit.insulation)
 const simulated=preview.custom.filter(p=>(batch||target===p.uid)&&p.training?.reference&&!p.training?.geometry?.revision).length
 const workbook=preview.custom.filter(p=>(batch||target===p.uid)&&(p.training?.geometry?.revision||p.training?.rev&&!p.training.reference)).length
 function record(result:Reply,origin:string){
  version.current=result.Revision;rev(result.Revision);show(result.Hosts)
  changes.current.push({source:origin,revision:result.Revision,hosts:result.Hosts})
  if(changes.current.length>100)changes.current.shift()
 }
 function close(){
  from('web');engine.current?.close();engine.current=null;show([]);rev(0);change(null);tell('');fail('');connected(false)
 }
 useEffect(()=>()=>{engine.current?.close();engine.current=null;connected(false)},[])
 async function connect(){
  if(inFlight.current||disabled||!demoId)return
  inFlight.current=true;busy('Opening the three models…');fail('')
  const link=engine.current=openEngine(demoId+'/'+id)
  try{
   check(d)
   const revision=cloud.live!.revision
   const r=await link.request({op:'open',revision,design:d})
   if(engine.current!==link)return
   if(framed)checkFrameReports(d,r.Hosts)
   if(lesson&&catalogue)checkStations(d,r.Hosts)
   changes.current=[];record(r,'Open');connected(true);tell(lesson?.tab?'Connected to this tab’s practice drawing.':'Connected to this private demo project.')
  }catch(e){close();fail(msg(e))}
  finally{busy('');inFlight.current=false}
 }
 async function sync(write:boolean){
  const runner=engine.current
  if(!runner||inFlight.current||!active||disabled||!demoId||(!write&&local)||write&&(!local||hold))return
  inFlight.current=true
  let prepared=false,saved=false
  const prior=version.current
  const run=(op:string,extra:object={})=>runner.request({op,revision:prior,...extra})
  const stillCurrent=()=>engine.current===runner&&latest.current.d===d&&!latest.current.cloud.dirty&&!latest.current.cloud.busy&&latest.current.cloud.live?.id===id
  try{
   if(write){busy('Checking all three models…');fail('')}
   const current=await cloud.api('/'+id)
   if(!stillCurrent()||!write&&currentDraft.current)return
   if(current.id!==id||current.archived||current.design.uid!==d.uid||current.revision<prior)throw Error('Project changed. Reopen the demo project.')
   if(!write&&current.revision===prior){fail('');return}
   if(write&&current.revision!==prior)throw Error('Another editor saved a new version. Reset the inputs to receive it.')
   let design:Design
   if(write){
    let f=input
    if(source!=='web'){
     const {Edit:v}=await run('edit',{host:source,target,fields:[...modified(f),...(framed&&f.pitch!==initial.pitch?['pitch']:[])],pitch:Number(f.pitch||0),od:+f.od,load:+f.load,insulation:+f.insulation,rod:+f.rod})
     if(v.Name!==source)throw Error('Unexpected host response.')
     const applied=modified(f)
     f={pitch:framed?String(v.Pitch):undefined,wrap:f.wrap,od:applied.includes('od')?String(v.OD):f.od,load:applied.includes('load')?String(v.Load):f.load,
        insulation:applied.includes('insulation')?String(v.Insulation):f.insulation,rod:v.Rod?String(v.Rod):''}
    }
    design=resize(f)
   }else{
    busy('Updating connected models…')
    design=designSchema.parse(current.design) as Design
   }
   check(design)
   const next=write?prior+1:current.revision
   const staged=await run('prepare',{next,design,host:write?source:'web'})
   prepared=true
   if(framed)checkFrameReports(design,staged.Hosts,hosts)
   if(lesson&&catalogue)checkStations(design,staged.Hosts,hosts)
   if(!stillCurrent()||!write&&currentDraft.current)throw Error('Local edits are pending. Resolve them before updating.')
   const item=write?await cloud.api('/'+id,'PUT',{revision:prior,design}):current
   if(item.id!==id||item.revision!==next)throw Error('Unexpected project revision.')
   saved=true
   const reply=await run('commit')
   prepared=false
   if(engine.current!==runner)return
   if(framed){
    if(reply.Revision!==next)throw Error('Reopen the shared frame to check the saved revision.')
    checkFrameReports(design,reply.Hosts,hosts)
   }
   if(lesson&&catalogue){
    if(reply.Revision!==next)throw Error('Reload to check the saved revision.')
    checkStations(design,reply.Hosts,hosts)
   }
   if(lesson&&!catalogue&&!framed&&(reply.Revision!==next||reply.Hosts.length!==3||Object.keys(engines).some(key=>{
    const h=reply.Hosts.find(t=>t.Name===key),previous=hosts.find(t=>t.Name===key)
    return !h||!previous||!runCount||h.Session!==previous.Session||h.Pipe!==previous.Pipe||h.Joints!==runCount||!(h.Gap<.01)
      ||JSON.stringify(h.Ids)!==JSON.stringify(previous.Ids)||JSON.stringify(h.Uids)!==JSON.stringify(previous.Uids)
      ||h.Saves<=previous.Saves||h.Reconnected<previous.Reconnected+(previous.OD===design.od?0:runCount)
      ||h.OD!==design.od||h.Insulation!==design.insulation||h.Load!==+design.s.load
   })))throw Error('Saved, but the three simulator checks did not agree. Reload the drawing and reconnect.')
   const name=write?(source==='web'?label:engines[source]):storage
   record(reply,name)
   if(!stillCurrent())throw Error('The cloud has a newer version. Reopen to review your local changes.')
   latest.current.cloud.receiveDemo({...item,design})
   if(write)lesson?.committed(source,design,reply.Revision)
   tell(name+' · version '+reply.Revision+' synchronized.');change(null);fail('')
  }catch(e){
   if(prepared&&!saved&&engine.current===runner)try{await run('rollback')}catch{close()}
   if(saved)close()
   fail(msg(e))
  }finally{busy('');inFlight.current=false}
 }
 const onPoll=useRef(sync);onPoll.current=sync
 useEffect(()=>{
  if(!active)return
  const timer=window.setInterval(()=>{void onPoll.current(false)},3500)
  return ()=>clearInterval(timer)
 },[active])
 const [automatic,auto]=useState(!lesson)
 useEffect(()=>{
  if(active&&suggestion&&!local)from(suggestion.source)
 },[active,suggestion?.source,revision])
 useEffect(()=>{
  if(!automatic||!active||!local||hold||disabled||activity||error)return
  const t=setInterval(()=>{if(!inFlight.current){clearInterval(t);void onPoll.current(true)}},1300)
  return ()=>clearInterval(t)
 },[draft,active,local,hold,disabled,activity,error,automatic])
 function update(f:Partial<Fields>){fail('');change({...input,...f})}
 function exportLog(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({tag:d.tag,simulation:true,history:changes.current},null,2)],{type:'application/json'}))
  a.download='PHS-simulation-v'+revision+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 return <section className="runLink noprint" data-version={revision} aria-label="Plant Link demo">
 <div className="rlHead"><div><Help topic="sync" section={active?1:0} compact/><b><Cable size={19}/> Plant Link · {framed?'shared frame demo':catalogue?'product demo':'assembly demo'}</b>
 <p>{active?storage+' · v'+revision+' · Changes here update the three open models and the saved demo project.':'Test in AutoCAD Plant 3D, AVEVA E3D and Hexagon Smart 3D.'}</p></div>
 {active?<div className="buttons"><button className="outline" onClick={exportLog}><Download size={16}/>Sync log</button><button className="outline" disabled={!!activity} onClick={close}><Unplug size={16}/>Disconnect</button></div>:
 <button className="primary" onClick={connect} disabled={disabled||!!activity}>Connect simulators</button>}</div>
 {active&&<>
 <div className="rlCards">{cards.map(h=><div key={h.Name} data-host={h.Name} data-session={h.Session} data-links={h.Reconnected}>
 <b><Check size={16}/>{engines[h.Name]}</b><span>{batch?(initial.od?'OD '+initial.od:'Mixed OD')+' · '+(initial.insulation?initial.insulation+' mm insulation':'mixed insulation')+' · '+(initial.load?initial.load+' kN each':'mixed loads'):(h.DN?'DN'+h.DN:'OD '+h.OD)+' · '+h.Insulation+' mm insulation · '+h.Load+' kN'}</span>
 {framed&&<span>{frameGroups(d).length} shared {frameGroups(d).length===1?'pipe':'pipes'} · {h.Pitch} mm spacing</span>}
 <span>{h.Joints} attached · {h.Reconnected} reconnections · {h.Saves} {many?'product saves':h.Saves===1?'save':'saves'}</span>
 </div>)}</div>
 <fieldset disabled={!!activity||disabled}>
 {suggestion&&<div className="lessonEdit">
 <div><b>{source==='web'?label+' → all three plugins':engines[source]+' → '+label+' and the other plugins'}</b>
 <p>{source===suggestion.source?suggestion.hint:'Free practice. Change a value to test this direction.'} {local?(automatic?'Auto-sync is on.':'Select Sync now to apply the change.'):'Use the suggestion or enter your own values below.'}</p></div>
 {!local&&<button className="outline" onClick={()=>{from(suggestion.source);change({...initial,...suggestion.fields});fail('')}}>Load suggested change</button>}
 </div>}
 <div className="rlFields"><label className="field">Edit from<select value={source} disabled={local} onChange={e=>{from(e.target.value as Source);change(null);fail('')}}><option value="web">{label}</option>{cards.map(h=><option key={h.Name} value={h.Name}>{engines[h.Name]}</option>)}</select></label>
 {many&&<label className="field">Product<select aria-label="Product" value={target} disabled={local} onChange={e=>{select(e.target.value);change(null);fail('')}}>
 <option value="*">All products</option>
 {d.custom.map((p,i)=><option key={p.uid} value={p.uid}>{i+1} · {p.training!.demand.code} · {p.label}</option>)}</select></label>}
 {catalogue?<label className="field">Pipe OD (mm)<input type="number" step="0.01" min="20" max="1220" placeholder={batch?'Mixed OD':''} list="rlOD" value={input.od} onChange={e=>update({od:e.target.value})}/><datalist id="rlOD">{diameters.map(([dn,od])=><option key={dn} value={od}>DN{dn}</option>)}</datalist></label>:<label className="field">Pipe OD (mm)<select value={input.od} onChange={e=>update({od:e.target.value})}>{diameters.map(([dn,od])=><option key={dn} value={od}>DN{dn} · {od}</option>)}</select></label>}
 <label className="field">Insulation (mm)<input type="number" step="0.01" min="0" max="200" placeholder={batch?'Mixed insulation':''} value={input.insulation} onChange={e=>update({insulation:e.target.value})}/></label>
 <label className="field">Load per support (kN)<input type="number" step="0.01" placeholder={batch?'Mixed loads':''} value={input.load} onChange={e=>update({load:e.target.value})}/></label>
 {framed&&<label className="field">Minimum spacing (mm)<input type="number" min={200} max={10000} step={1} value={input.pitch??''} onChange={e=>update({pitch:e.target.value})}/></label>}
 {center&&source!=='web'&&<label className="field">Centre rod (mm)<input type="number" step="any" placeholder={String(center.height)} value={input.rod} onChange={e=>update({rod:e.target.value})}/></label>}
 </div>
 {applicable.length>0&&<div className="rlHead hotClamp"><label><input type="checkbox" disabled={source!=='web'} checked={input.wrap??false} ref={node=>{if(node)node.indeterminate=!!(!local&&wrapped&&wrapped!==applicable.length)}} onChange={e=>update({wrap:e.target.checked})}/> Hot service · insulation outside clamp{batch?' ('+applicable.length+' eligible)':''}</label>
 <a href="/catalogues/significance-of-pipe-size-part-ii.pdf#page=2" target="_blank" rel="noreferrer">PHS Newsletter 27</a>
 {source!=='web'&&<small>Change the arrangement in {label}.</small>}</div>}
 <div className="rlHead"><label><input type="checkbox" checked={automatic} onChange={e=>auto(e.target.checked)}/> Auto-sync valid changes</label>
 <div className="buttons">{draft&&<button className="outline" onClick={()=>{change(null);fail('')}}>Reset inputs</button>}
 <button className="primary" disabled={!local||!!hold} onClick={()=>void sync(true)}><Cloud size={16}/>Sync now</button></div></div>
 </fieldset>
 {item&&<p>{batch?'Only edited fields apply to all products. Other dimensions and loads stay unchanged.':item.label+' · '+(item.training!.geometry?item.training!.geometry.id+' · '+(item.training!.geometry.revision?'Demo review R'+item.training!.geometry.revision:'Simulated fit'):item.training!.reference?'Simulated fit':item.training!.rev?'Approved demo workbook':'Catalogue selection')+' · '+item.training!.demand.c.temp+' °C'}</p>}
 {catalogue&&!hold&&<div className={'fitSource'+(simulated?' unrated':'')} role="note">
 {local?'Proposed':'Current'} · {batch?d.custom.length-simulated-workbook+' catalogue · '+workbook+' workbook · '+simulated+' simulated fits':simulated?'Simulated fit':workbook?'Demo workbook':'Catalogue selection'}
 {pinned.length>0&&<div>{pinned.length} at steel OD · catalogue component geometry{clearance?' · '+clearance.margin+' mm after hardware allowance':''}. Confirm movements, mating parts and riser stops.</div>}
 {simulated>0&&' · Simulated fits have no order code or load rating.'}
 </div>}
 <p>Simulated hosts · {framed?'Shared by direction. Simulated frames are unrated. Applied spacing '+preview.spacing+' mm. A load edit applies to every station.':catalogue?'Each product has its own reference pipe. Mounting geometry is illustrative.':'Bare seats with insulation cutbacks.'} {source!=='web'&&center?'A centre rod edit moves the upper beam in this demo. ':''}{!lesson&&'Connect the same project in another editor to follow changes.'}</p>
 </>}
 {disabled&&<p>Save or resolve local changes to enable sync.</p>}
 {hold||error?<p role="alert">On hold · {hold||error}</p>:<p role="status">{activity||(local?'Pending change':notice)}</p>}
 </section>
}
