import {bareSeat} from './demoFit'
import type {Row} from './PluginDemo'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

type Body={finish:number,vertices:Float32Array,faces:Uint32Array}
export type HostScene={frame:Float32Array,bodies:Body[],illustration:Body[]}
export type View='ISO'|'End'|'Side'|'Fit'|'Joint'
export type Mode='assembly'|'catalogue'
type Display={seat?:number,mode:Mode,fitted:boolean,cut:boolean,lateral:boolean,branch:boolean,vertical:boolean,reference:boolean,saddle:boolean,stand:boolean}
// Both the full simulator and guided practice must orient the same geometry.
export function connectionDisplay(row:Row,mode:Mode,under=false):Display{
 return {mode,seat:row.bearing?row.seat:undefined,fitted:!!row.bearing||row.project==='PHS-FIT-V1'||!!row.size,
  cut:row.bearing?row.seat===row.od:bareSeat(row.code),
  lateral:!!row.category&&['RS','RSA','RWC','SWB'].includes(row.code),
  branch:under||row.code==='PTB'||row.code==='TR'||!!row.category&&['Via saddle','Roller seat'].includes(row.contact||''),
  reference:!!row.reference||!!row.category,saddle:/^(PCS|CGS)/.test(row.code),stand:row.code.startsWith('PR2'),vertical:!!row.vertical}
}
const V=T.Vector3,pi=Math.PI
const ease=(v:number)=>T.MathUtils.smootherstep(v,0,1)
const dispose=(root:T.Object3D)=>{
 const materials=new Set<T.Material>()
 root.traverse(obj=>{
  if(obj instanceof T.Mesh||obj instanceof T.Line||obj instanceof T.LineSegments){
   obj.geometry.dispose()
   for(const mat of [obj.material].flat())materials.add(mat)
  }
 })
 for(const material of materials)material.dispose()
 root.clear()
}
const paint=(color:number,roughness=.37,metalness=.46)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
const simple=(color:number,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,toneMapped:false,opacity,depthWrite:false,side:T.DoubleSide})
function solid(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material){
 const mesh=new T.Mesh(geometry,material)
 parent.add(mesh)
 return mesh
}
function edges(parent:T.Object3D,geometry:T.BufferGeometry,color:number,opacity:number){
 const wire=new T.LineSegments(new T.EdgesGeometry(geometry,31),new T.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false}))
 parent.add(wire)
 return wire
}
export function hostBodies(bodies:Body[],catalogue:boolean,reference:boolean,saddle:boolean){
 const root=new T.Group()
 // Preserve the handedness of the host coordinates. East, north, up -> X, -Z, Y.
 root.rotation.x=-pi/2
 const steel=paint(0xacc3d3,.29,.67),accent=paint(0xff7a15,.3,.38),mid=paint(0xef530e,.4,.41)
 const pale=paint(0xedd5a6,.68,.13)
 const finishes=[steel,mid,accent,paint(0x364f68),paint(0xd39547,.4,.55),pale,paint(0x24b9a6,.4,.18),paint(0x454951,.7,.15)]
 const used=new Set<T.Material>()
 for(const [i,b] of bodies.entries()){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(b.vertices,3))
  g.setIndex(new T.BufferAttribute(b.faces,1))
  // CAD solids use shared corners. Flat triangle normals keep square edges crisp.
  const mat=reference&&saddle&&!catalogue&&i===0?pale:catalogue||reference?(finishes[b.finish]??steel):
     saddle?(i===0?pale:accent):i===0?steel:i<=24?accent:mid
  mat.flatShading=true
  used.add(mat)
  solid(root,g,mat)
  if(!catalogue&&(reference?b.vertices.length<=36:saddle||i>=25))edges(root,g,0x241a12,.28)
 }
 for(const m of finishes)if(!used.has(m))m.dispose()
 return root
}
function radial(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')!
 const grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'rgba(0,5,14,.94)');grad.addColorStop(.52,'rgba(0,8,21,.50)');grad.addColorStop(1,'rgba(0,7,12,0)')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(canvas)
}
export function createViewport(canvas:HTMLCanvasElement){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.02
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,100000)
 const controls=new OrbitControls(camera,canvas)
 controls.screenSpacePanning=true;controls.zoomSpeed=.86;controls.minZoom=.25;controls.maxZoom=14
 const generator=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 const env=generator.fromScene(room,.04)
 scene.environment=env.texture;scene.environmentIntensity=.75
 generator.dispose();room.dispose()
 const main=new T.DirectionalLight(0xfff6e9,1.65),back=new T.DirectionalLight(0xa8e6ff,2.1)
 main.position.set(-4,8,5);back.position.set(2,4,-6)
 const root=new T.Group(),shadow=radial()
 scene.add(root,main,back,new T.HemisphereLight(0xe4f4ff,0x6f8392,.34))
 let options:Display,unit=100,center=new V(),all=new T.Box3()
 let schedule=0,closed=false,changing=false
 let joint=new V(),detail=0,lagged=false
 let floor:T.GridHelper|undefined,base:T.Mesh|undefined
 let animate=(v:number,x:boolean)=>{}
 function render(){
  schedule=0
  if(closed||!options)return
  const above=camera.position.y>controls.target.y+.01*unit
  if(floor)floor.visible=above
  if(base)base.visible=above
  renderer.render(scene,camera)
 }
 function update(){if(!closed&&!changing&&!schedule)schedule=requestAnimationFrame(render)}
 controls.addEventListener('change',update)
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h,false)
  if(!options)return
  const size=unit*Math.max(1,h/w*1.12)
  camera.top=size/2;camera.bottom=-size/2
  camera.right=size*w/h/2;camera.left=-camera.right
  camera.updateProjectionMatrix();update()
 }
 const observer=new ResizeObserver(resize)
 observer.observe(canvas)
 function face(next:View){
  if(!options)return
  const {vertical,mode,saddle,reference}=options
  const dir=next==='Joint'?(vertical?new V(1,.62,1.35):options.branch?new V(1.87,-.65,1.08):new V(1,reference?.45:-.49,1.35)):next==='End'?(vertical?new V(0,1,0):new V(0,0,1)):next==='Side'?new V(1,0,0):
    mode==='catalogue'?new V(.88,.49,1.48):options.lateral?new V(.62,.56,1.58):vertical?new V(.61,.52,1.55):reference?options.branch?new V(1.62,lagged?-.39:.37,1.06):new V(1.03,.42,1.49):
    new V(1.37,saddle?-.53:.49,1)
  changing=true
  camera.up.set(0,1,0)
  if(next==='End'&&vertical)camera.up.set(0,0,-1)
  const distance=Math.max(unit,all.getSize(new V()).length())
  controls.target.copy(next==='Fit'?all.getCenter(new V()):next==='Joint'?joint:center)
  camera.position.copy(controls.target).addScaledVector(dir.normalize(),distance*3)
  camera.near=distance*.001;camera.far=distance*12;camera.zoom=1
  camera.lookAt(controls.target);controls.update();resize()
  if(next==='Fit'||mode==='catalogue'){
   camera.updateMatrixWorld()
   const projected=all.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new V())
   camera.zoom=Math.min(2*camera.right/projected.x,2*camera.top/projected.y)*.8
  }
  if(next==='Joint')camera.zoom=Math.min(12,unit/detail)
  camera.updateProjectionMatrix()
  changing=false;update()
 }
 function display(data:HostScene,opt:Display,preview:HTMLCanvasElement|null){
  changing=true;dispose(root);options=opt
  const {frame:f,bodies,illustration}=data
  const catalogue=opt.mode==='catalogue'
  const start=new V(f[3]-f[0],f[5]-f[2],f[1]-f[4]),end=new V(f[6]-f[0],f[8]-f[2],f[1]-f[7])
  const axis=end.clone().sub(start).normalize(),length=start.distanceTo(end)
  const radius=f[9]/2,lag=f[10],outer=radius+lag
  const bearing=opt.seat?opt.seat/2:opt.fitted&&!opt.cut?outer:radius
  lagged=lag>0
  if(!catalogue&&preview){
   const g=hostBodies(illustration,true,false,false)
   const box=new T.Box3().setFromObject(g,true),r=box.getSize(new V()).length()*.54
   g.position.sub(box.getCenter(new V()))
   const c=new T.OrthographicCamera(-r*1.45,r*1.45,r,-r,.01,r*16)
   c.position.set(2.9*r,1.75*r,5*r);c.lookAt(0,0,0)
   scene.add(g)
   renderer.setSize(220,152,false);renderer.render(scene,c)
   const ctx=preview.getContext('2d')
   ctx?.clearRect(0,0,preview.width,preview.height)
   ctx?.drawImage(canvas,0,0,preview.width,preview.height)
   scene.remove(g);dispose(g)
  }
  const part=hostBodies(catalogue?illustration:bodies,catalogue,opt.reference,opt.saddle&&!opt.fitted)
  root.add(part)
  const bounds=new T.Box3().setFromObject(part,true),sz=bounds.getSize(new V())
  const extent=Math.max(sz.x,sz.y,sz.z)
  const pipeMats:T.MeshStandardMaterial[]=[],targets=new T.Group(),pipe=new T.Group()
  let zone:T.Mesh|undefined
  if(!catalogue){
   // Find the axial footprint of the contacting faces, excluding outboard
   // hardware and base plates. The host tangent check uses the true triangles.
   let contact=0
   if(opt.reference)for(const {vertices:v} of bodies){
    for(let j=0;j<v.length;j+=3){
     if(Math.hypot(v[j],v[j+(opt.vertical?1:2)])<=bearing*(opt.fitted?1.055:1.015))
      contact=Math.max(contact,Math.abs(v[j+(opt.vertical?2:1)]))
    }
   }
   pipe.position.lerpVectors(start,end,.5)
   pipe.quaternion.setFromUnitVectors(new V(0,1,0),axis)
   root.add(pipe)
   const shell=paint(0x457e9f,.35,.53),inner=paint(0x193c55,.6,.38),endcap=paint(0xa8cedf,.26,.58)
   const tube=(r:number,h:number,mat:T.MeshStandardMaterial)=>solid(pipe,new T.CylinderGeometry(r,r,h,128,1,true),mat)
   // OD follows the packet. The hollow end is a visual cue only, not a wall schedule.
   const bore=radius*.936
   shell.side=T.FrontSide;inner.side=T.BackSide
   tube(radius,length,shell);tube(bore,length,inner)
   pipeMats.push(shell,inner,endcap)
   for(const sign of [-1,1]){
    const lip=solid(pipe,new T.RingGeometry(bore,radius,128),endcap)
    lip.rotation.x=sign<0?pi/2:-pi/2;lip.position.y=sign*length/2
   }
   if(lag>0&&(!opt.saddle||opt.fitted)){
    const coat=paint(0xc6ad7e,.67,.16)
    pipeMats.push(coat)
    // Show a removable insulation section so the seated pad stays visible.
    const relieved=opt.fitted?opt.cut:opt.branch
    const endOfCoat=opt.fitted?relieved?length*.43:Math.min(length*.45,Math.max(contact+outer*.65,outer*1.8,extent*.19)):length/2
    const cut=relieved?Math.min(endOfCoat*.78,Math.max(radius*2.65,contact+radius*.65,opt.fitted?(opt.vertical?sz.y:sz.z)*.65:0)):0
    if(!cut)tube(outer,endOfCoat*2,coat)
    for(const sign of [-1,1]){
     if(cut)tube(outer,endOfCoat-cut,coat).position.y=sign*(endOfCoat+cut)/2
     for(const at of cut?[cut,endOfCoat]:[endOfCoat]){
      const cap=solid(pipe,new T.RingGeometry(radius,outer,128),coat)
      cap.rotation.x=sign<0?pi/2:-pi/2;cap.position.y=sign*at
     }
    }
   }
   targets.quaternion.copy(pipe.quaternion)
   root.add(targets)
   const half=opt.reference?contact+bearing*.12:(opt.vertical?sz.y:sz.z)/2
   joint.set(opt.vertical||opt.lateral?bearing*.8:0,opt.reference?(opt.vertical||opt.lateral?0:opt.branch?-bearing:bearing*.77):-outer,0)
   detail=opt.reference?Math.max(half*3.2,bearing*(lagged?5.6:4.7)):opt.stand?Math.min(480,sz.x*1.08):Math.max(outer*2,extent*.97)
   const guide=new T.Line(new T.BufferGeometry().setFromPoints([new V(0,-length*.57,0),new V(0,length*.57,0)]),
    new T.LineDashedMaterial({color:0x90fff0,dashSize:outer*.23,gapSize:outer*.16,transparent:true,opacity:.7,depthTest:false}))
   guide.computeLineDistances();guide.renderOrder=5;targets.add(guide)
   if(!opt.reference)for(const sign of [-1,1]){
    const ring=solid(targets,new T.TorusGeometry(outer*1.022,Math.max(outer*.009,extent*.002),8,100),simple(0x1fffcf,.85))
    ring.rotation.x=pi/2;ring.position.y=sign*half
   }
   zone=solid(targets,new T.CylinderGeometry(bearing*1.009,bearing*1.009,half*2,96,1,true),simple(0x21ffc6,.12))
   bounds.expandByPoint(new V(outer,outer,outer));bounds.expandByPoint(new V(-outer,-outer,-outer))
  }
  all=new T.Box3().setFromObject(part,true)
  if(!catalogue)all.union(new T.Box3().setFromPoints([start,end]).expandByVector(opt.vertical?new V(outer,0,outer):new V(outer,outer,0)))
  center=bounds.getCenter(new V())
  if(!catalogue&&!opt.vertical&&opt.stand)center.y+=bounds.getSize(new V()).y*.04
  const metric=bounds.getSize(new V())
  unit=catalogue?metric.length()*1.2:Math.max(metric.y*1.43,metric.x*1.45,metric.z*1.19,outer*3.8)
  const ground=Math.min(all.min.y,bounds.min.y)-unit*.07
  const grid=new T.GridHelper(unit*8,88,0x47869f,0x6095ac)
  grid.position.y=ground
  grid.material.transparent=true;grid.material.opacity=.175;grid.material.depthWrite=false
  root.add(grid);floor=grid
  const pad=solid(root,new T.PlaneGeometry(unit*1.55,unit*1.2),new T.MeshBasicMaterial({map:shadow,opacity:.77,transparent:true,depthWrite:false}))
  base=pad;pad.rotation.x=-pi/2;pad.position.y=ground+.001*unit
  const pipeY=pipe.position.y
  let prev:boolean|undefined
  animate=(v,xray)=>{
   const fraction=catalogue?1:ease((v-.14)/.64)
   const air=1-fraction
   if(!catalogue){
    part.position.set(0,0,0)
    if(opt.branch){
     part.position.y=-air*bearing*1.35
     grid.position.y=ground+part.position.y;pad.position.y=grid.position.y+.001*unit
    }else if(opt.reference)part.position.addScaledVector(axis,-air*Math.min(extent*.31,length*.23))
    else {
     part.position.y=-air*unit*.096
     targets.position.y=air*unit*.09
     pipe.position.y=pipeY+targets.position.y
     grid.position.y=ground+part.position.y;pad.position.y=grid.position.y+.001*unit
     if(opt.saddle)part.children[0].position.z=air*unit*.186
    }
    targets.visible=v>.06
    if(zone)(zone.material as T.MeshBasicMaterial).opacity=(v>.75?.085:.21)+(xray?.10:0)
    if(xray!==prev){
     pipeMats.forEach((mat,i)=>{
      mat.transparent=xray;mat.opacity=xray?(i===1?.045:i===2?.55:.24):1;mat.depthWrite=!xray;mat.needsUpdate=true
     })
     prev=xray
    }
   }
   update()
  }
  face('ISO')
 }
 return {display,face,progress:(t:number,xray:boolean)=>animate(t,xray),
  zoom:(scale:number)=>{camera.zoom=T.MathUtils.clamp(camera.zoom*scale,.25,14);camera.updateProjectionMatrix();update()},
  destroy(){
   closed=true;observer.disconnect();cancelAnimationFrame(schedule);controls.dispose()
   dispose(root);shadow.dispose();env.dispose();renderer.dispose()
  }
 }
}
