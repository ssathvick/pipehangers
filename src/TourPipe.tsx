import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {connectionDisplay,createViewport,type HostScene,type View} from './demoScene'
import {matchTrial,settings} from './tourFit'
import {seedTrial,type TrialProps} from './tourLibrary'
import type {Row} from './PluginDemo'
import {useCatalog} from './publicCatalog'
import {familyModel} from './familyModels'
import {boreFor} from './demoFit'
import type {Lesson} from './tourLessons'

type Host=NonNullable<Lesson['host']>
const hosts:Record<Host,string>={Plant:'AutoCAD Plant 3D',E3D:'AVEVA E3D',Smart:'Hexagon Smart 3D'}
type Results=Partial<Record<Host,HostScene>>
function position(f:Float32Array,host:Host){
 const metric=host==='Smart'
 return Array.from(f.slice(0,3),v=>Number((v/(metric?1000:1)).toFixed(metric?4:2))).join(' / ')+(metric?' m':' mm')
}

function Model({scene,host,row}:{scene?:HostScene,host:Host,row:Row}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const engine=useRef<ReturnType<typeof createViewport>|null>(null)
 const [phase,seek]=useState(100),[xray,see]=useState(false),[face,view]=useState<View>('ISO'),[error,fail]=useState(false)
 useLayoutEffect(()=>{
  const el=canvas.current!
  const lost=()=>fail(true)
  el.addEventListener('webglcontextlost',lost)
  try{engine.current=createViewport(el)}catch{fail(true)}
  return ()=>{el.removeEventListener('webglcontextlost',lost);engine.current?.destroy();engine.current=null}
 },[])
 useLayoutEffect(()=>{
  if(!scene)return
  try{
   engine.current?.display(scene,connectionDisplay(row,'assembly',!!familyModel(row)?.under),null)
   seek(100);see(false);view('ISO')
  }catch{fail(true)}
 },[scene,host,row])
 useEffect(()=>{if(scene)engine.current?.progress(phase/100,xray)},[scene,phase,xray,host])
 return <>
  <div className="walkOrbit">
   <canvas ref={canvas} aria-label={row.code+' in '+hosts[host]+' · practice connection'}/>
   {error?<span role="status">Enable WebGL 2 to rotate this model. The positions below are still available.</span>:
   <div className="walkViews">{(['ISO','Joint','End','Side'] as const).map(v=><button key={v} aria-pressed={face===v}
     onClick={()=>{engine.current?.face(v);view(v)}}>{v}</button>)}
    <button aria-pressed={xray} onClick={()=>see(!xray)}>X-ray</button></div>}
  </div>
  <div className="walkPosition">
   {!error&&<label>Alignment <input type="range" min={0} max={100} value={phase} onChange={e=>seek(+e.target.value)}/><output>{phase}%</output></label>}
   <span>E / N / U · {scene&&position(scene.frame,host)}</span>
  </div>
 </>
}

// A single worker per open lesson. Edits cancel any older job, including while
// the runtime loads. Only show a readback after all three hosts acknowledge it.
export default function TourPipe({host,trial,changeTrial}:TrialProps&{host:Host}){
 const [selected,select]=useState(host),[retry,refresh]=useState(0)
 const {byId}=useCatalog()
 const sample=useMemo(()=>matchTrial(trial,new Set(byId.keys())),[trial,byId,retry])
 const {row,reason,label,simulated}=sample
 const {fit,c}=settings(trial)
 const [readback,set]=useState<{row:Row,scenes?:Results}>()
 const engine=useRef<Worker|null>(null),sequence=useRef(0)
 useLayoutEffect(()=>select(host),[host])
 useEffect(()=>()=>{engine.current?.terminate();engine.current=null},[])
 useEffect(()=>{
  if(!row)return
  const token=++sequence.current
  let active=true
  function failed(){
   if(!active)return
   active=false
   clearTimeout(timer);engine.current?.terminate();engine.current=null;set({row:row!})
  }
  const timer=setTimeout(failed,90000)
  const start=setTimeout(()=>{
   try{
    const checked:Results={}
    const worker=engine.current??=new Worker('/plant-demo-v1/check.js?scene=8',{type:'module'})
    worker.onerror=failed
    worker.onmessage=({data:r})=>{
     if(!active||r.token!==token)return
     if(r.error)return failed()
     if(r.done){
      if(Object.keys(checked).length!==3)return failed()
      active=false;clearTimeout(timer);set({row,scenes:checked});return
     }
     const scene=r.sameAs==='Plant'?checked.Plant:r.scene
     if(!Object.hasOwn(hosts,r.host)||checked[r.host as Host]||r.tag!==row.tag||!(r.checks>0)||!scene?.bodies.length||scene.frame?.length!==11)return failed()
     checked[r.host as Host]=scene
    }
    worker.postMessage({token,rows:[row]})
   }catch{failed()}
  },180)
  return ()=>{
   active=false;clearTimeout(start);clearTimeout(timer)
   if(engine.current){engine.current.onmessage=null;engine.current.onerror=null;engine.current.postMessage({stop:true})}
  }
 },[row])
 const ready=row&&readback?.row===row
 const scene=ready?readback?.scenes?.[selected]:undefined
 const dn=boreFor(fit.od)
 return <section aria-label="Interactive practice connection" className="walkPipe" data-product={trial.code} data-result={scene?'connected':!row?'hold':ready?'error':'pending'}>
  <div className="walkPipeTitle" role="status"><b>{row?label:trial.code+' · On hold'}</b>
   {row&&<span>{simulated?'Unrated · ':row.inputs?'Component · ':''}{dn?'DN '+dn:'OD '+fit.od} · {fit.insulation?fit.insulation+' mm insulation':'Bare'} · {fit.load} kN · {c.temp} °C</span>}
  </div>
  {!row?<div className="walkWaiting" role="status">{reason}
   <button onClick={()=>changeTrial(seedTrial(trial.code))}>Reset {trial.code} example</button></div>:<>
  <div className="walkHosts" role="group" aria-label="Practice simulator">
   {(Object.keys(hosts) as Host[]).map(id=><button key={id} aria-pressed={selected===id} onClick={()=>select(id)}>{hosts[id]}</button>)}
  </div>
  <div className="walkRenderer" hidden={!scene}><Model scene={scene} row={row} host={selected}/></div>
  {!scene&&<div className="walkWaiting" role="status">{ready?<>Connection unavailable. Check your network and WebAssembly settings.
   <button onClick={()=>refresh(x=>x+1)}>Retry checks</button></>:'Checking '+trial.code+' in three simulators…'}</div>}
  </>}
 </section>
}
