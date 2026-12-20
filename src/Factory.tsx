import {useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {RotateCcw,Maximize,ZoomIn,ZoomOut,Eye,EyeOff,Play,Pause,View,Box,Images,MapPin} from 'lucide-react'
import media from './media.json'
import './factory.css'
const views=[
 {title:'Site overview',pos:[44,54,104],aim:[0,2,-1]},
 {title:'Entry gate',pos:[3,5,43],aim:[0,4,17]},
 {title:'Pipework',pos:[-16,5.1,1.4],aim:[-19,6,-12]},
 {title:'Suspended hangers',pos:[-21.5,9.65,-6.62],aim:[-18.72,8.33,-12.08]},
 {title:'Base supports',pos:[2.6,1.93,-9.1],aim:[4.3,.85,-12.1]}
]
const tour:Record<number,string>={1:'Entrance',12:'Spring store',13:'Training area',14:'Product bay 1',15:'Product bay 2',16:'Product bay 3',17:'Test station 2',18:'Test station 1',19:'Expansion area'}
function color(n:string){
 const s=n.toLowerCase()
 return s.includes('phsorange')?0xed6816:s.includes('glass')?0x23516e:s.includes('grass')?0x638657:s.includes('blue')?s.includes('sheet')?0x1379a3:0x134e82:s.includes('floor')?0xadb4b6:s.includes('red')?0xbd4124:s.includes('white')?0xf8f9ff:s.includes('yellow')?0xe1d7b1:s.includes('black')?0x273346:s.includes('wood')?0xa47c63:s.includes('steel')?0x8091a1:0xc2cdd7
}
function Tour({node}:{node:number}){
 const holder=useRef<HTMLDivElement>(null)
 const [err,error]=useState(''),[busy,setBusy]=useState(true),[roof,cover]=useState(true),[auto,play]=useState(false),[view,choose]=useState(0)
 const command=useRef((_s:string,_v=0)=>{})
 useEffect(()=>{
  let alive=true,frame=0
  const el=holder.current!
  let renderer:T.WebGLRenderer
  try{renderer=new T.WebGLRenderer({antialias:true})}catch{error('WebGL 2 is required for the tour.');return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=T.SRGBColorSpace
  const canvas=renderer.domElement;el.prepend(canvas)
  const world=new T.Scene(),cam=new T.PerspectiveCamera(node?74:43,1,.015,800)
  world.background=new T.Color(0xe0edf5)
  const controls=new OrbitControls(cam,canvas)
  controls.enableDamping=true;controls.autoRotateSpeed=.93
  controls.minDistance=node?.01:.45;controls.maxDistance=node?.01:187
  controls.enablePan=!node;controls.enableZoom=!node
  if(node)controls.rotateSpeed=-.38
  controls.maxPolarAngle=node?Math.PI:Math.PI*.52
  function draw(){if(!alive||frame)return;frame=requestAnimationFrame(()=>{
   frame=0;controls.update();renderer.render(world,cam);if(controls.autoRotate)draw()
  })}
  function resize(){renderer.setSize(el.clientWidth,el.clientHeight);cam.aspect=el.clientWidth/Math.max(1,el.clientHeight);cam.updateProjectionMatrix();draw()}
  const observer=new ResizeObserver(resize);observer.observe(el)
  controls.addEventListener('change',draw)
  function location(i:number){
   choose(i);const v=views[i]
   if(node){cam.position.set(0,0,.01);controls.target.set(0,0,0);cam.fov=74;cam.updateProjectionMatrix()}
   else{cam.position.fromArray(v.pos);controls.target.fromArray(v.aim)}
   controls.update();draw()
  }
  function zoom(z:number){
   if(node){cam.fov=T.MathUtils.clamp(cam.fov*z,30,105);cam.updateProjectionMatrix()}
   else cam.position.sub(controls.target).multiplyScalar(z).add(controls.target)
   controls.update();draw()
  }
  function hide(flag:boolean){
   world.traverse(o=>{if(o.name.startsWith('Cover'))o.visible=!flag});cover(!flag);draw()
  }
  function wheel(e:WheelEvent){if(node){e.preventDefault();zoom(e.deltaY>0?1.1:.91)}}
  canvas.addEventListener('wheel',wheel,{passive:false})
  command.current=(key,i=0)=>{
   if(key==='location'){location(i);hide(false)}
   if(key==='auto'){controls.autoRotate=!controls.autoRotate;play(controls.autoRotate);draw()}
   if(key==='roof')hide(!!i)
   if(key==='reset'){controls.autoRotate=false;play(false);location(0);hide(false)}
   if(key==='plus'||key==='minus')zoom(key==='plus'?.8:1.25)
  }
  error('');play(false);setBusy(true);cover(true);location(0);resize()
  const loader=new T.TextureLoader()
  async function loadScene(){
   if(node){
    // Pano2VR cube tiles include a one-pixel gutter around each image.
    await Promise.all(Array.from({length:24},async(_,i)=>{
     const face=Math.floor(i/4),x=(i>>1)%2,y=i%2
     const texture=await loader.loadAsync('/factory/tour/'+node+'/'+face+x+y+'.jpg')
     if(!alive){texture.dispose();return}
     texture.colorSpace=T.SRGBColorSpace
     const w=x?250:510,h=y?250:510
     texture.repeat.set(w/(w+2),h/(h+2));texture.offset.set(1/(w+2),1/(h+2))
     const plane=new T.Mesh(new T.PlaneGeometry(w/38+.012,h/38+.012),new T.MeshBasicMaterial({map:texture}))
     plane.position.set(((x?510:0)+w/2-380)/38,(380-(y?510:0)-h/2)/38,-10)
     const side=new T.Group();side.add(plane)
     if(face<4)side.rotation.y=-face*Math.PI/2
     else side.rotation.x=face===4?Math.PI/2:-Math.PI/2
     world.add(side);draw()
    }))
   }else{
    const file=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/geometry/Factory.glb')
    if(!alive)return
    world.add(new T.HemisphereLight(0xffffff,0x9aa4b6,1.78))
    const key=new T.DirectionalLight(0xfff4e2,2.35);key.position.set(44,73,45);world.add(key)
    const fill=new T.DirectionalLight(0xe0efff,.66);fill.position.set(-49,12,-31);world.add(fill)
    file.scene.traverse(o=>{
     if(o instanceof T.Mesh){
      o.material=new T.MeshStandardMaterial({color:color(o.name),side:T.DoubleSide,roughness:.64,metalness:o.name.startsWith('Supports')?.19:.025})
     }
    })
    world.add(file.scene)
    const floor=new T.Mesh(new T.PlaneGeometry(600,600),new T.MeshBasicMaterial({color:0xd4dfe6}))
    floor.rotation.x=-Math.PI/2;floor.position.y=-.6;world.add(floor)
    const grid=new T.GridHelper(400,80,0xc5d0d7,0xc5d0d7);grid.position.y=-.58;world.add(grid)
   }
   setBusy(false);draw()
  }
  loadScene().catch(()=>{if(alive){setBusy(false);error('Scene could not load. Choose another view or refresh the page.')}})
  return ()=>{alive=false;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();canvas.removeEventListener('wheel',wheel);canvas.remove()
   world.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}})
   renderer.dispose();renderer.forceContextLoss()
  }
 },[node])
 return <article className="paper plant">
 <div className="pan" ref={holder}>
 {(busy||err)&&<span className="loading">{err||'Loading scene…'}</span>}
 <div className="viewtools">
 {!node&&<button className="icon" disabled={busy} onClick={()=>command.current('roof',Number(roof))}>{roof?<EyeOff/>:<Eye/>}{roof?'Hide roof':'Show roof'}</button>}
 <button className="icon" title="Auto-rotate" onClick={()=>command.current('auto')}>{auto?<Pause/>:<Play/>}</button>
 <button className="icon" title="Zoom in" onClick={()=>command.current('plus')}><ZoomIn/></button>
 <button className="icon" title="Zoom out" onClick={()=>command.current('minus')}><ZoomOut/></button>
 <button className="icon" title="Reset view" onClick={()=>command.current('reset')}><RotateCcw/></button>
 <button className="icon" title="Full screen" onClick={()=>document.fullscreenElement?document.exitFullscreen():holder.current?.requestFullscreen()}><Maximize/></button>
 </div></div>
 {!node&&<div className="tabs">{views.map((v,i)=><button disabled={busy} className={i===view?'on':''} key={i} onClick={()=>command.current('location',i)}>{v.title}</button>)}</div>}
 </article>
}
const sections=[
 {slug:'',name:'3D factory',icon:Box,help:'Explore the plant model and installed supports. Drag to orbit, scroll to zoom and right-drag to pan.'},
 {slug:'360',name:'360° tour',icon:View,help:'Drag to look around. Follow the hotspots or choose one of 18 locations, including six 360° videos.'},
 {slug:'stations',name:'Quick views',icon:MapPin,help:'Choose a station for a lightweight panorama. Drag to look around the factory.'},
 {slug:'media',name:'Photos & video',icon:Images,help:'Factory photographs and video from the PHS archive.'}
]
export default function Factory({section}:{section?:string}){
 const [node,pick]=useState(1)
 const current=sections.find(s=>s.slug===section)??sections[0]
 return <main className="wrap inside"><h1>Thanjavur factory</h1>
 <p>{current.help}</p>
 <div className="tabs plantModes" role="group" aria-label="Factory views">{sections.map(s=><button key={s.slug} type="button" aria-pressed={s===current} className={s===current?'on':''} onClick={()=>{location.hash=s.slug?'factory/'+s.slug:'factory'}}><s.icon size={18} aria-hidden="true"/>{s.name}</button>)}</div>
 {current.slug==='360'?<iframe className="plantTour" title="Thanjavur factory 360° tour" src="/360tour/" allowFullScreen allow="autoplay; gyroscope; accelerometer; xr-spatial-tracking"/>:
 current.slug==='media'?<div className="medias">{media.map(m=><article className="paper" key={m.file}>
 {m.kind==='video'?<video controls playsInline preload="metadata" src={'/factory/media/'+m.file}/>:<img src={'/factory/media/'+m.file} alt={m.title}/>}
 <div className="pad"><h2>{m.title}</h2><p>{m.description}</p></div></article>)}</div>:
 <><Tour node={current.slug==='stations'?node:0}/>{current.slug==='stations'&&<div className="tabs">{Object.entries(tour).map(([id,label])=><button key={id} className={node===+id?'on':''} onClick={()=>pick(+id)}>{label}</button>)}</div>}</>}
 </main>
}
