import {useState,useRef,useEffect,useLayoutEffect} from 'react'
import {CheckCircle2,ChevronLeft,ChevronRight,ChevronDown,Box,Maximize2,Minimize2,Pause,Play,RotateCcw,ZoomIn,ZoomOut,Layers,MousePointer2,RefreshCw,ScanLine} from 'lucide-react'
import {familyModel} from './familyModels'
import catalogueArt from './catalogueArt.json'
import {bareSeat} from './demoFit'
import {connectionDisplay,createViewport,type HostScene,type Mode,type View} from './demoScene'
import type {Row,Result} from './PluginDemo'
import './pluginViewer.css'

const productNames:Record<string,string>={
 'PCS':'Pipe covering saddle','PR2':'Adjustable roller stand','PR4':'Pipe roller',
 'HS':'Hydraulic snubber','COUNTERWEIGHT':'Counterweight support','PTB':'Tubular and sectional bases',
 'TR':'Cryogenic trunnion support','STRUT-DOUBLE':'Double clamp for rigid struts',
 'STRUT-INCLINED':'Inclined-load strut clamp','STRUT-RISER':'Riser clamp for rigid struts','STRUT-SS':'Stainless steel strut clamp'
}
const name=(code:string)=>productNames[code.split(/[ -]/)[0]]??productNames[code]??code
function mountDetail(row:Row){
 const d=row.mount??[]
 switch(row.tag){
  case 'T01':return 'Snubber between clevis pins · '+d[0]+' mm cold length.'
  case 'T02':return 'Lever and suspended weights · '+d[0]+' to '+d[1]+' arm ratio, enlarged for visibility.'
  case 'T03':return 'Sliding base · '+d[0]+' mm drop, '+d[3]+' × '+d[4]+' mm tube.'
  case 'T04':return 'Insulation cutaway · '+d[0]+' × '+d[1]+' mm trunnion, '+d[2]+' mm projection from the pipe underside.'
  case 'T05':return 'Two clamps · '+d[0]+' mm centre spacing with a shared yoke.'
  case 'T06':return 'Inclined strut · '+((d[0]+d[1])/2)+'° from vertical, '+d[2]+' mm eccentricity.'
  case 'T07':return 'Vertical collar with twin stops · '+d[0]+' mm pin.'
  case 'T08':return 'Stainless clamp · '+d[0]+' mm pin in a '+d[1]+' mm bore.'
 }
}
const controls:View[]=['ISO','Joint','End','Side','Fit']
const units=(host:string,frame:Float32Array)=>{
 const a=Array.from(frame.slice(0,3))
 return host==='Smart'?a.map(v=>Number((v/1000).toFixed(4))).join(' / ')+' m':a.map(v=>Number(v.toFixed(2))).join(' / ')+' mm'
}
type Props={rows:Row[],result?:Result,hosts:string[][],row:Row,host:string,select:(tag:string,host:string)=>void,running:boolean,done:boolean}
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
function Stage({row,scene,host,done,tour,start,advance}:{row:Row,scene?:HostScene,host:string,done:boolean,tour:boolean,start:number,advance:()=>void}){
 const engine=useRef<ReturnType<typeof createViewport>|null>(null)
 const canvas=useRef<HTMLCanvasElement>(null),thumb=useRef<HTMLCanvasElement>(null)
 const advanceRef=useRef(advance)
 advanceRef.current=advance
 const [mode,show]=useState<Mode>('assembly'),[xray,see]=useState(false),[view,orient]=useState<View>('ISO')
 const [error,fail]=useState(false),[big,enlarge]=useState(false)
 const [play,playing]=useState(false),[phase,seek]=useState(1)
 const progress=useRef(1)
 function position(t:number){progress.current=t;seek(t)}
 const detail=familyModel(row)
 const catalogue=mode==='catalogue'
 useLayoutEffect(()=>{
  const el=canvas.current!
  const lost=(ev:Event)=>{ev.preventDefault();fail(true);playing(false)}
  el.addEventListener('webglcontextlost',lost)
  try{engine.current=createViewport(el)}catch{fail(true)}
  return()=>{el.removeEventListener('webglcontextlost',lost);engine.current?.destroy();engine.current=null}
 },[])
 useLayoutEffect(()=>{show('assembly');see(false)},[scene,start])
 useLayoutEffect(()=>{
  if(!scene){playing(false);return}
  if(!engine.current)return
  try{
   engine.current.display(detail?{...scene,illustration:scene.bodies}:scene,connectionDisplay(row,mode,!!detail?.under),thumb.current)
   orient('ISO')
   const autoplay=!catalogue&&(tour||!reduced())
   position(autoplay?0:1);playing(autoplay)
   engine.current.progress(autoplay?0:1,false)
  }catch{fail(true)}
 },[scene,mode,start])
 useEffect(()=>{
  if(!play||error)return
  let id=0,last=performance.now()
  const tick=(now:number)=>{
   const t=Math.min(1,progress.current+Math.max(0,Math.min(now-last,110))/2850)
   last=now;position(t)
   if(t>=1)playing(false);else id=requestAnimationFrame(tick)
  }
  id=requestAnimationFrame(tick)
  return()=>cancelAnimationFrame(id)
 },[play,error,scene])
 useEffect(()=>{engine.current?.progress(phase,xray)},[phase,xray,scene])
 useEffect(()=>{
  if(!tour||play||catalogue||phase!==1||error)return
  const timer=setInterval(()=>{if(!document.hidden)advanceRef.current()},1800)
  return()=>clearInterval(timer)
 },[tour,play,phase,catalogue,scene,error])
 useEffect(()=>{
  if(!big)return
  const previous=document.body.style.overflow
  document.body.style.overflow='hidden'
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')enlarge(false)}
  window.addEventListener('keydown',escape)
  return()=>{window.removeEventListener('keydown',escape);document.body.style.overflow=previous}
 },[big])
 function change(next:View){engine.current?.face(next);orient(next)}
 const status=error?'Unavailable':catalogue?(detail?'Isolated support':'Catalogue model'):phase<.18?'Find pipe':phase<.78?'Align support':phase<.95?'Verify fit':done?'Connected':'Matched'
 return <div className={'cvStage'+(big?' cvLarge':'')+(!scene?' cvWaiting':'')} inert={!scene} aria-hidden={!scene}>
 <div className="cvModel">
 <canvas ref={canvas} aria-label={row.code+' '+host+' interactive 3D '+(catalogue?(detail?'isolated support':'catalogue model'):'pipe connection')} className="cvCanvas" />
 {error?<div className="cvError" role="alert">3D rendering is unavailable. Enable WebGL 2 and reload the page. The checks and downloads still work.</div>:<>
 <div className="cvViewTools">
 <div className="cvPill">{controls.filter(v=>!catalogue||v!=='Joint').map(v=><button type="button" key={v} aria-pressed={v===view} onClick={()=>change(v)} title={v==='Fit'?'Fit the complete model':v==='Joint'?'Focus on the connection':v+' view'}>{v}</button>)}</div>
 <div className="cvPill">
 <button title="Reset view" aria-label="Reset view" onClick={()=>change('ISO')}><RotateCcw size={17}/></button>
 <button title={big?'Exit full screen':'Full screen'} aria-label={big?'Exit full screen':'Full screen'} onClick={()=>enlarge(!big)}>{big?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>
 </div></div>
 <div className="cvPill cvScale">
 <button title="Zoom in" aria-label="Zoom in" onClick={()=>engine.current?.zoom(1.25)}><ZoomIn size={19}/></button>
 <button title="Zoom out" aria-label="Zoom out" onClick={()=>engine.current?.zoom(.8)}><ZoomOut size={19}/></button>
 {!catalogue&&<button title="See through the pipe" aria-label="X-ray pipe" aria-pressed={xray} onClick={()=>see(!xray)}><Layers size={19}/></button>}
 </div>
 <div className="cvTips">{catalogue?(detail?'Selected assembly · Pipe hidden':'Catalogue illustration · Separate from the tested geometry'):<><MousePointer2 size={14}/>Drag to orbit · Scroll to zoom</>}</div>
 <div className="cvCode">{row.size||row.code} <span> / </span> {host==='Plant'?'Plant 3D':host==='Smart'?'Smart 3D':'E3D'}</div>
 </>}
 </div>
 <div className="cvTransport">
 {catalogue?<button className="cvBack" onClick={()=>show('assembly')}><ScanLine size={17}/>Show connection</button>:<>
 <button className="cvPlay" aria-label={play?'Pause connection':phase===1?'Replay connection':'Play connection'} title={play?'Pause':'Play connection'} disabled={error} onClick={()=>{if(phase>=1)position(0);playing(!play)}}>{play?<Pause size={17}/>:phase>=1?<RotateCcw size={17}/>:<Play size={17}/>}</button>
 <input aria-label="Connection progress" type="range" min="0" max="1000" value={Math.round(phase*1000)} disabled={error} style={{background:'linear-gradient(to right,#49dbbf '+phase*100+'%,#42576c '+phase*100+'%)'}} onChange={e=>{playing(false);position(+e.target.value/1000)}}/>
 <div className="cvPhase" title="Connection replay">{phase>=.95?<CheckCircle2 size={16}/>:<ScanLine size={16}/>}{status}</div>
 </>}
 <button className={'cvSwap'+(catalogue?' cvViewing':'')} onClick={()=>{show(catalogue?'assembly':'catalogue');see(false)}} aria-pressed={catalogue} aria-label={detail?'Isolate support':'Catalogue model'} title={detail?'Toggle pipe and mounting view':'Switch between the connection and the catalogue model'}><canvas ref={thumb} width={220} height={152}/><span>{detail?<>{catalogue?'Show':'Hide'}<br/>pipe</>:<>{catalogue?'Show':'Blender'}<br/>{catalogue?'connection':'model'}</>}</span></button>
 </div>
 </div>
}
export default function PluginViewer({rows,result,hosts,row,host,select,running,done}:Props){
 const detail=familyModel(row)
 const n=rows.indexOf(row),scene=result?.scene
 const art=row.tag==='C-'+row.code?catalogueArt[row.code as keyof typeof catalogueArt]:undefined
 const mounts=rows.filter(r=>r.reference)
 const [sequence,follow]=useState(''),[start,restart]=useState(0)
 const tour=!!sequence&&sequence===host+'-'+row.tag&&done&&!!scene
 useEffect(()=>{if(sequence&&!tour)follow('')},[tour,sequence])
 function visit(index:number){
  if(index===rows.length){follow('');return}
  follow(host+'-'+rows[index].tag)
  select(rows[index].tag,host)
 }
 function step(d:number){select(rows[(n+d+rows.length)%rows.length].tag,host)}
 const f=scene?.frame,fitted=row.project==='PHS-FIT-V1'||!!row.size
 return <section className="cvBox" aria-label="3D connection viewer">
 <div className="cvTabs" role="group" aria-label="Simulated environment">
 {hosts.map(([id,label])=><button key={id} aria-pressed={host===id} onClick={()=>select(row.tag,id)}>{label}</button>)}
 </div>
 <div className="cvMain">
 <aside className="cvInfo">
 {detail?<div className="cvOrder"><b>{row.code}</b><span>{row.size} / R{row.revision}</span></div>:<>
 <div className="cvCount"><b>Product {n+1} of {rows.length}</b>
 <div><button className="cvTour" title={tour?'Stop after this connection':'Replay all active records in this environment'} aria-pressed={tour} disabled={!done||rows.length<2} onClick={()=>{
    if(tour)follow('')
    else{restart(v=>v+1);visit(0)}
   }}>{tour?'Stop tour':'Play all'}</button>
 <button aria-label="Previous product" onClick={()=>step(-1)} disabled={rows.length===1}><ChevronLeft size={18}/></button>
 <button aria-label="Next product" onClick={()=>step(1)} disabled={rows.length===1}><ChevronRight size={18}/></button></div></div>
 <label className="cvPick"><select value={row.tag} aria-label="Demo product" onChange={e=>select(e.target.value,host)}>
 {rows.map(r=><option key={r.tag} value={r.tag}>{r.title?(r.size||r.code)+' · '+r.title:r.tag+' · '+r.code}</option>)}
 </select><ChevronDown size={18}/></label></>}
 <h2>{row.title||name(row.code)}</h2>
 <div className="cvBadges"><span>{row.contact||'R'+row.revision}</span><span>{row.vertical?'Vertical riser':'Horizontal pipe'}</span></div>
 <dl className="cvValues">
 <div><dt>Nominal bore</dt><dd>{row.nb?'DN '+row.nb:'Custom OD'}</dd></div>
 <div><dt>Outside diameter</dt><dd>{row.od} mm</dd></div>
 <div><dt>Insulation</dt><dd>{row.insulation?row.insulation+' mm':'Bare pipe'}</dd></div>
 {row.bearing?<><div><dt>Duty</dt><dd>{row.load} kN · {row.temp} °C</dd></div><div><dt>Bearing</dt><dd>{row.bearing} Ø{row.seat} mm</dd></div><div><dt>Radial gap</dt><dd>{+(row.gap??0).toFixed(3)} mm</dd></div></>:fitted?<><div><dt>Demo load</dt><dd>{row.load} kN{detail?' · '+row.temp+' °C':''}</dd></div>
 <div><dt>Seat diameter</dt><dd>{row.seat} mm</dd></div>
 <div className="cvWidth"><dt>Width along pipe</dt><dd>{result?.width!=null?result.width+' mm':'—'}</dd></div></>:row.category?<div><dt>Mounting</dt><dd>Simulated</dd></div>:<div><dt>Test case</dt><dd>{row.load} kN · {row.temp} °C</dd></div>}
 </dl>
 {detail&&scene&&<div className="cvProvenance"><b>{detail.part}</b>
 <details><summary>Model sources · {scene.bodies.length} bodies</summary>{detail.assets.map(f=><span key={f}>{f}</span>)}
 <span>{scene.bodies.reduce((n,b)=>n+b.faces.length/3,0).toLocaleString('en')} triangles</span></details></div>}
 {art&&scene&&<details className="cvBlender" data-model={art.file}>
 <summary>Blender model · {scene.illustration.length} parts</summary>
 <b>{art.kind==='Original component'?'Original PHS component in a demo assembly':art.kind==='Adapted base'?'Adapted PHS base with simulated straps':'New Blender demo assembly'}</b>
 <span>{art.file}</span>
 {art.sources.length>0&&<span>Includes {art.sources.join(', ')}</span>}
 <span>{scene.illustration.reduce((n,b)=>n+b.faces.length/3,0).toLocaleString('en')} triangles</span>
 {row.size&&<span>The catalogue view shows the reference assembly. The connection view follows the selected size.</span>}
 </details>}
 <div className="cvReadback">
 <b>{host==='Smart'?'Smart 3D position':host==='Plant'?'Plant 3D position':'E3D owner position'}</b>
 <span>E / N / U {f?' · '+units(host,f):' · Awaiting result'}</span>
 </div>
 <div className="cvLegend"><span>Pipe</span><span>{row.category||row.reference?'Demo mount':'Support'}</span><span>Match zone</span></div>
 </aside>
 <Stage row={row} scene={scene} host={host} done={done||!!result?.checks} tour={tour} start={start} advance={()=>visit(n+1)}/>
 {!scene&&<div className="cvLoading" role="status">{running?<RefreshCw size={26}/>:<Box size={26}/>}<b>{result?.issue?'Connection unavailable':running&&fitted?'Resizing and reconnecting…':running?'Building the 3D model…':'Run checks to view this connection'}</b><span>{result?.issue||'The model appears after the simulator reads the connection back.'}</span></div>}
 </div>
 <div className="cvNote">
 {!detail&&!row.category&&mounts.length>0&&!tour&&<button className="cvMountTour" disabled={!done} onClick={()=>{restart(v=>v+1);visit(rows.indexOf(mounts[0]))}}><Play size={15}/>Play {mounts.length} {mounts.length===1?'mount':'mounts'}</button>}
 <span>{row.bearing?<><b>{row.tag} · {row.part}.</b> {row.axis} load · {row.layer==='None'?'No packing':row.layer}. Demo revision {row.revision}. Use the checked drawing for installation.</>:detail?<><b>Demo only.</b> Pipe fit and the selected order code follow the approved test case. The scaled model and mounting details are illustrative. Live drawings keep their coordination outlines.</>:row.inputs?<><b>{row.size} · Component rating only.</b> The mounting and clearances are illustrative. Verify the complete load path separately.</>:row.size?<><b>{row.size} · Simulated connection.</b> Catalogue dimensions where available. Illustrative hardware and clearances require project review.</>:row.category?<><b>{row.contact} · {art?'Blender demo':row.source}</b> {fitted&&row.code.startsWith('PCS-')&&'The catalogue thickness identifies the original sample. '}{fitted&&!!row.insulation&&(bareSeat(row.code)?'Insulation cut away at the bare pipe. ':'Support seated on insulation. ')}{row.contact?.startsWith('Via')?'The highlighted assembly includes the supporting hardware. ':''}Simulated fit for training only. No load rating or live approval.</>:row.reference?<><b>{mountDetail(row)}</b> {row.code.startsWith('STRUT')?'Blender strut, lugs and plate':row.code==='HS'?'PHS snubber and Blender lugs':row.code==='COUNTERWEIGHT'?'PHS weight stack and Blender plate':'Blender fasteners'} with reconstructed fittings. Training only. Mounting details require PHS confirmation.</>:'The animation shows how the simulator matches the support to a pipe. Pipe wall thickness is illustrative.'}</span></div>
 </section>
}
