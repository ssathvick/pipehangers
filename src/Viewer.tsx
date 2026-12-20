import type {Study} from './trainingModel'
import {demoId} from './demo'
import {fullScale} from './sceneParts'
import {useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {RotateCcw,Play,Pause,ZoomIn,ZoomOut,Box,Expand,Layers,Maximize,Minimize} from 'lucide-react'
import {model,reference} from './models'
import {engineeringOptions,type Product} from './catalog'
import {illustrate,type Entry} from './listing'
import './viewer.css'

export type DemoPart={innerOD?:number,id:string,label?:string,x:number,y:number,z:number,width:number,height:number,depth:number,angle:number}
let renderer:T.WebGLRenderer|undefined,env:T.Texture,failed=false
// Share one WebGL context across the grid. A visible tile only redraws when its view changes.
function studio(){
 if(failed)throw Error('WebGL unavailable')
 if(!renderer){
  try{
   renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
   renderer.toneMapping=T.ACESFilmicToneMapping
   renderer.toneMappingExposure=1.04
   const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
   env=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose()
  }catch(e){failed=true;throw e}
 }
 return renderer
}
const V=T.Vector3
const boxOf=(obj:T.Object3D)=>new T.Box3().setFromObject(obj,true)
function disposeTraining(root:T.Object3D){
 root.traverse(o=>{if(o instanceof T.Mesh&&o.userData.training){o.geometry.dispose();o.material.dispose()}})
}
async function layout(parts:DemoPart[],pipe:boolean,joined:boolean){
 if(joined&&demoId)parts=(await import('./customLesson')).courseLayout(parts as import('./drawing').Part[])
 const load=demoId?(await import('./trainingModel')).trainingBody:undefined
 const root=await fullScale(parts,load?p=>load(p,pipe):undefined)
 const box=boxOf(root);root.position.sub(box.getCenter(new V()))
 const parent=new T.Group();parent.add(root);parent.scale.setScalar(3/Math.max(...box.getSize(new V()).toArray()))
 return parent
}
type Props={joined?:boolean,catalogue?:boolean,study?:Study,pipe?:boolean,p:Product,instrument?:{current:(cmd:string)=>void},onReady?:(ready:boolean)=>void,showcase?:boolean,paused?:boolean,onInteract?:()=>void,small?:boolean,hero?:boolean,parts?:DemoPart[],onOpen?:()=>void,onSelect?:(slot:number)=>void}
export default function Viewer({p,joined=false,catalogue=false,study,pipe=false,instrument,onReady,showcase=false,paused=false,onInteract,small=false,hero=false,parts,onOpen,onSelect}:Props){
 if(!catalogue&&(p as Entry).custom)p=illustrate(p as Entry)
 const host=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),handle=useRef<(x:string)=>void>(()=>{})
 const [status,setStatus]=useState('loading'),[playing,setPlay]=useState(false),[exploded,setExplode]=useState(false),[full,setFull]=useState(false)
 const compact=small||hero||showcase
 const pick=useRef(onSelect);pick.current=onSelect
 const key=JSON.stringify(study??parts)
 const pose=useRef<{id:string,yaw:number,pitch:number,zoom:number}|undefined>(undefined)
 const [joining,join]=useState(false)
 useEffect(()=>{
  const el=host.current!,c=canvas.current!,ctx=c.getContext('2d',{alpha:true})!
  let alive=true,started=false,visible=false,dirty=true,hover=false,drag=false,spin=false,explode=false
  let lastX=0,lastY=0,total=0,lastTime=0,frame=0
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-2,2,2,-2,.01,80)
  cam.position.z=12
  scene.add(new T.HemisphereLight(0xeaf5ff,0x78849a,1.15))
  const sun=new T.DirectionalLight(0xfffaf0,2.25);sun.position.set(5,6,4);scene.add(sun)
  const back=new T.DirectionalLight(0xbadcff,2.15);back.position.set(-4,2,-3);scene.add(back)
  const rotating=new T.Group(),offset=new T.Group()
  rotating.add(offset);scene.add(rotating)
  let bounds=new V(),zoom=1,dist=3.75
  const front=showcase&&p.id==='VS'?-.13:p.id==='H1'?(hero?.69:-.52):p.id==='PA3'?1.1:p.id==='RS'||p.id==='HS'?-.61:-.52
  let yaw=front,pitch=hero?.29:.255,roll=!parts&&['RS','HS','SWB','RSA','RA2','RA1'].includes(p.id)?.52:0
  if(showcase){
   if(p.id==='VS'){pitch=.235;roll=-.20}
   if(p.id==='H1'){pitch=.31;roll=instrument?-.10:.08}
   if(p.id==='SL07')pitch=.42
   if(p.id==='RA8')roll=.55
   const rim=new T.DirectionalLight(0x91ceff,3.7);rim.position.set(2,4,-3);scene.add(rim)
   const keyLight=new T.DirectionalLight(0xfff8ee,1.1);keyLight.position.set(-3,3,4);scene.add(keyLight)
  }
  const longRun=joined||!!demoId&&parts?.some(t=>t.id==='pipe'&&t.depth>t.width*4)&&parts.some(t=>t.id==='beam')
  if(longRun){yaw=-1.14;pitch=.23}
  const initial={pitch,yaw}
  let start=0,lastPaint=0,touched=false,assemblyStart=-1
  if(catalogue){roll=0;if(study&&pose.current?.id===p.id)({yaw,pitch,zoom}=pose.current)}
  let animate=showcase&&!paused&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  if(parts&&!longRun)yaw=-.38
  const displacements:{mesh:T.Object3D,at:T.Vector3,delta:T.Vector3}[]=[]
  function rotate(){rotating.rotation.set(pitch,yaw,roll,'ZXY')}
  function fit(){
   rotate();rotating.updateMatrixWorld(true)
   const box=boxOf(rotating);bounds=box.getSize(new V())
   const size=box.getCenter(new V()).applyQuaternion(rotating.quaternion.clone().invert())
   offset.position.sub(size)
  }
  function queue(){if(!frame&&visible&&alive)frame=requestAnimationFrame(draw)}
  function draw(now:number){
   frame=0
   if(!visible||!alive||!offset.children.length)return
   const dt=Math.min(.04,(now-lastTime)/1000);lastTime=now
   if(animate&&!touched&&!drag){
    if(instrument&&lastPaint&&now-lastPaint<30&&!dirty){queue();return}
    lastPaint=now
    if(!start)start=now
    yaw=front+Math.sin((now-start)*.00062)*.31
    dirty=true
   }
   if(!drag&&(spin||hover)){yaw+=dt*(spin?.68:.33);dirty=true}
   if(assemblyStart>=0){
    const t=Math.min(1,Math.max(0,(now-assemblyStart)/1800))
    const s=t*t*(3-2*t)
    for(const d of displacements)d.mesh.position.copy(d.at).addScaledVector(d.delta,1-s)
    if(t===1){assemblyStart=-1;join(false)}
    dirty=true
   }
   if(dirty){
    const rr=studio(),ratio=Math.min(devicePixelRatio||1,compact?1.6:2)
    const w=Math.max(1,Math.round(el.clientWidth*ratio)),h=Math.max(1,Math.round(el.clientHeight*ratio)),aspect=w/h
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    dist=Math.max(bounds.y,bounds.x/aspect)*(instrument?1.13:showcase?1.085:hero?1.27:small?1.21:1.38)/zoom*(explode||assemblyStart>=0?1.33:1)
    cam.left=-dist*aspect/2;cam.right=-cam.left;cam.top=dist/2;cam.bottom=-cam.top;cam.updateProjectionMatrix();rotate()
    rr.toneMappingExposure=catalogue?.74:showcase?.76:p.id.startsWith('T-')?.79:.94;rr.setSize(w,h,false);rr.render(scene,cam)
    ctx.clearRect(0,0,w,h);ctx.drawImage(rr.domElement,0,0)
    if(study){
     pose.current={id:p.id,pitch,yaw,zoom}
     el.dataset.phase=assemblyStart>=0?'assembling':explode?'exploded':'connected'
    }
    dirty=false
   }
   if(spin||hover||animate&&!touched||assemblyStart>=0)queue()
  }
  function render(){dirty=true;queue()}
  async function init(){
   try{
    studio()
   scene.environment=env;scene.environmentIntensity=catalogue?.66:showcase?.76:.91
    const object=catalogue?await (await import('./trainingModel')).publicBody(p.id,study,pipe):parts?await layout(parts,pipe,joined):await model(p.id)
    if(!alive){if(demoId||catalogue)disposeTraining(object);return}
    if(catalogue){
     el.dataset.models=object.userData.blender
     el.dataset.dimensions=object.userData.extent.join(',')
    }
    if(demoId&&parts){
     const sources:string[]=[]
     object.traverse(o=>{if(o.userData.blender)sources.push(o.userData.blender)})
     el.dataset.models=sources.join(',')
    }
    if(showcase){
     object.traverse(obj=>{
      if(!(obj instanceof T.Mesh)||!obj.material.isMeshStandardMaterial)return
      const mat=obj.material=obj.material.clone()
      if(mat.name==='red'){mat.color.set('#ff5903');mat.metalness=.44;mat.roughness=.27}
      if(mat.name==='steel'){mat.color.set('#b4c4d6');mat.metalness=.86;mat.roughness=.235}
      if(mat.name==='grey')mat.color.set('#586d86')
     })
    }
    offset.add(object);fit()
    if(!compact||instrument){
     object.updateMatrixWorld(true)
     const middle=boxOf(object).getCenter(new V())
     object.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.parent||o.userData.decal)return
      const pos=boxOf(o).getCenter(new V())
      const delta=o.parent.worldToLocal(pos).sub(o.parent.worldToLocal(middle.clone())).multiplyScalar(.57)
      displacements.push({mesh:o,at:o.position.clone(),delta})
     })
    }
    setStatus('ready');onReady?.(true);render()
   }catch(e){if(alive)setStatus('error');console.warn('3D preview unavailable',p.id,e)}
  }
  function down(e:PointerEvent){if(e.button!==0)return;drag=true;touched=true;onInteract?.();lastX=e.clientX;lastY=e.clientY;total=0;c.setPointerCapture(e.pointerId)}
  function move(e:PointerEvent){
   if(!drag)return
   const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;total+=Math.abs(dx)+Math.abs(dy)
   yaw+=dx*.012;pitch=Math.max(-1.55,Math.min(1.55,pitch+dy*.012));render()
  }
  function up(e:PointerEvent){
   if(drag&&total<6&&e.type==='pointerup'){
    onOpen?.()
    if(parts&&pick.current){
     const box=c.getBoundingClientRect(),ray=new T.Raycaster()
     ray.setFromCamera(new T.Vector2(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height),cam)
     let obj:T.Object3D|null=ray.intersectObject(offset,true)[0]?.object
     while(obj&&obj.userData.slot==null)obj=obj.parent
     if(obj)pick.current(obj.userData.slot)
    }
   }
   drag=false
  }
  function enter(e:PointerEvent){if(compact&&!showcase&&e.pointerType==='mouse'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){hover=true;queue()}}
  function leave(){hover=false}
  function wheel(e:WheelEvent){if(compact)return;e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.45,4);render()}
  handle.current=(cmd)=>{
   if(cmd==='pause')animate=false
   if(cmd==='resume'){animate=true;touched=false;start=0}
   if(cmd==='left'||cmd==='right'){touched=true;yaw+=cmd==='left'?-.25:.25}
   if(cmd==='assemble'||cmd==='reset'||cmd==='explode'){
    assemblyStart=cmd==='assemble'?performance.now():-1;join(cmd==='assemble')
    if(cmd==='assemble'){explode=false;setExplode(false)}
   }
   if(cmd==='reset'){yaw=initial.yaw;pitch=initial.pitch;zoom=1;spin=false;explode=false;setPlay(false);setExplode(false)}
   if(cmd==='spin'){spin=!spin;setPlay(spin)}
   if(cmd==='explode'){explode=!explode;setExplode(explode)}
   if(cmd==='+'||cmd==='-')zoom=T.MathUtils.clamp(zoom*(cmd==='+'?1.2:1/1.2),.45,4)
   if(cmd==='explode'||cmd==='reset')for(const d of displacements)d.mesh.position.copy(d.at).addScaledVector(d.delta,explode?1:0)
   render()
  }
  if(instrument)instrument.current=handle.current
  join(false);onReady?.(false);setStatus('loading');setExplode(false);setPlay(false)
  const obs=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){if(!started){started=true;init()}else render()}})
  obs.observe(el)
  const resize=new ResizeObserver(render);resize.observe(el)
  c.addEventListener('pointerdown',down);c.addEventListener('pointermove',move);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up)
  c.addEventListener('pointerenter',enter);c.addEventListener('pointerleave',leave);c.addEventListener('wheel',wheel,{passive:false})
  return ()=>{alive=false;cancelAnimationFrame(frame);obs.disconnect();resize.disconnect()
   c.removeEventListener('pointerdown',down);c.removeEventListener('pointermove',move);c.removeEventListener('pointerup',up);c.removeEventListener('pointercancel',up)
   c.removeEventListener('pointerenter',enter);c.removeEventListener('pointerleave',leave);c.removeEventListener('wheel',wheel)
   if(instrument)instrument.current=()=>{}
   if(showcase)offset.traverse(o=>{if(o instanceof T.Mesh&&!o.userData.decal)o.material.dispose()})
   if(demoId||catalogue){disposeTraining(offset);delete el.dataset.models;delete el.dataset.dimensions;delete el.dataset.phase}
   scene.clear()
  }
 },[p.id,key,small,hero,showcase,pipe,catalogue,joined])
 useEffect(()=>{if(showcase)handle.current(paused?'pause':'resume')},[paused])
 useEffect(()=>{const change=()=>setFull(document.fullscreenElement===host.current);document.addEventListener('fullscreenchange',change);return()=>document.removeEventListener('fullscreenchange',change)},[])
 function control(cmd:string,title:string,icon:React.ReactNode,active=false){
  return <button className={'icon '+(active?'pressed':'')} aria-label={title} title={title} onClick={()=>handle.current(cmd)}>{icon}</button>
 }
 return <div className={'viewer '+(compact?'compact ':'')+(hero?'feature ':'')+(showcase?'showcase ':'')+(parts?'assembly ':'')} ref={host} data-status={status}>
 {status!=='ready'&&<img src={p.img} alt={p.name}/>}
 <canvas ref={canvas} tabIndex={showcase||study?0:undefined} onKeyDown={showcase||study?e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'){e.preventDefault();onInteract?.();handle.current(e.key==='Home'?'reset':e.key==='ArrowLeft'?'left':'right')}}:undefined} role="img" aria-label={(parts?'Assembly':p.name)+' interactive 3D model. Drag to rotate.'}/>
 {!compact&&<><small className="caption">{status==='error'?'3D unavailable · Enable WebGL 2':status==='loading'?'Loading 3D…':(study?'Simulation':parts?'Illustrative assembly':reference.includes(p.id)||p.id.startsWith('T-')?'Reference model':'Catalog illustration')+' · Drag to rotate'}</small>
 {status==='ready'&&<div className="viewtools">{study&&full&&control('assemble','Play assembly',<Box/>,joining)}{control('spin',playing?'Pause':'Auto-rotate',playing?<Pause/>:<Play/>,playing)}{control('-','Zoom out',<ZoomOut/>)}{control('+','Zoom in',<ZoomIn/>)}{control('explode','Exploded view',<Layers/>,exploded)}{control('reset','Reset view',<RotateCcw/>)}{document.fullscreenEnabled&&<button className="icon" title="Full screen" aria-label="Full screen" onClick={()=>full?document.exitFullscreen():host.current?.requestFullscreen()}>{full?<Minimize/>:<Maximize/>}</button>}</div>}</>}
 {small&&status==='ready'&&<span className="tag3d"><Box size={14}/>3D</span>}
 </div>
}
