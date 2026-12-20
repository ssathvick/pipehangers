import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {gunzipSync} from 'fflate'
const $=id=>document.getElementById(id)
const library=window.phs
const products=library.products,menu=$('choose'),bodies={}
const all=[...library.samples.map(code=>code.split('-')[0]),...Object.keys(products).filter(k=>!products[k].sample).sort()]
let ids=all
function scope(){
 const value=$('scope').value,prior=menu.value
 ids=all.filter(k=>value==='all'||(value==='direct'?products[k].checked>0:products[k].axis===value))
 menu.replaceChildren(...ids.map(k=>new Option(k+' · '+products[k].name,k)))
 choose(Math.max(0,ids.indexOf(prior)))
}
function unpack(encoded,plain){
 const bytes=gunzipSync(Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)))
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 let pos=plain?0:6
 const u8=()=>bytes[pos++],u16=()=>view.getUint16((pos+=2)-2,true),u32=()=>view.getUint32((pos+=4)-4,true)
 const count=plain?library.samples.length:u16()
 for(let i=0;i<count;i++){
  const name=plain?ids[i]:String.fromCharCode(...Array.from({length:u8()},u8))
  const size=library.sizes[name],pieces=plain?u32():u16()
  bodies[name]=[]
  for(let j=0;j<pieces;j++){
   const material=plain?u32():u8(),nv=plain?u32():u16()*3,nf=plain?u32():u32()*3
   const xyz=new Float32Array(nv),index=new Uint32Array(nf)
   for(let n=0;n<nv;n++)xyz[n]=plain?view.getFloat32((pos+=4)-4,true):view.getInt16((pos+=2)-2,true)/64000*size[n%3]
   for(let n=0;n<nf;n++)index[n]=plain?u32():u16()
   bodies[name].push({material,xyz,index})
  }
 }
 if(pos!==bytes.length)throw Error('Check PHS mesh data')
}
unpack(library.mesh,false);unpack(library.examples,true)
const scene=new T.Scene(),root=new T.Group(),stage=$('stage')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
stage.appendChild(renderer.domElement)
const camera=new T.OrthographicCamera(-2,2,2,-2,.01,100),controls=new OrbitControls(camera,renderer.domElement)
const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
scene.environment=pmrem.fromScene(room,.035).texture
room.dispose();pmrem.dispose()
const light=new T.DirectionalLight(0xfff6df,1.55);light.position.set(-3,4,6)
scene.add(root,light,new T.HemisphereLight(0xf0fcff,0xa6bfd0,.98))
const style=[0x748995,0xc44b28,0x136078].map((color,i)=>new T.MeshStandardMaterial({color,metalness:i?.38:.73,roughness:i?.37:.305,side:T.DoubleSide}))
const metal=new T.MeshStandardMaterial({color:0xb0c4ce,metalness:.78,roughness:.28,side:T.DoubleSide})
const cut=new T.MeshStandardMaterial({color:0xef9642,roughness:.46,metalness:.3,side:T.DoubleSide})
const pipe=new T.Group()
for(const r of [57.15,50.2]){
 const cyl=new T.Mesh(new T.CylinderGeometry(r,r,255,100,1,true),metal)
 pipe.add(cyl)
}
for(const sign of [-1,1]){
 const rim=new T.Mesh(new T.RingGeometry(50.2,57.15,100),cut)
 rim.rotation.x=Math.PI/2;rim.position.y=sign*127.5
 pipe.add(rim)
}
let current=0,layout='iso',tube=true,wire=false
const draw=()=>renderer.render(scene,camera)
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h
 const half=1.48*Math.max(1,1/aspect)
 camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half
 camera.updateProjectionMatrix();renderer.setSize(w,h);draw()
}
function orient(mode){
 layout=mode
 for(const id of ['front','side','iso'])$(id).setAttribute('aria-pressed',String(mode===id))
 const xyz={iso:[4,2.2,7],front:[0,0,8],side:[8,0,0]}[mode]
 camera.position.set(...xyz);camera.zoom=1;camera.up.set(0,1,0);controls.target.set(0,0,0)
 camera.lookAt(0,0,0);camera.updateProjectionMatrix();controls.update();draw()
}
controls.minZoom=.4;controls.maxZoom=8;controls.enablePan=false
controls.addEventListener('change',draw)
controls.addEventListener('start',()=>{for(const id of ['front','side','iso'])$(id).setAttribute('aria-pressed','false')})
function choose(i){
 current=(i+ids.length)%ids.length
 const code=ids[current],info=products[code],clamp=!!info.sample,dims=info.dimensions
 menu.value=code;pipe.removeFromParent()
 root.traverse(obj=>obj.geometry?.dispose());root.clear();root.scale.setScalar(1);root.updateMatrixWorld(true)
 const item=new T.Group();root.add(item)
 let triangles=0
 for(const {material,xyz,index} of bodies[code]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setIndex(new T.BufferAttribute(index,1))
  g.computeVertexNormals();triangles+=index.length/3
  item.add(new T.Mesh(g,style[material]))
 }
 if(clamp){
  const size=+dims.OD/114.3,vertical=info.axis==='Vertical'
  pipe.scale.set(size,Math.max(size,+dims.span/160),size)
  pipe.rotation.x=vertical?Math.PI/2:0
  item.add(pipe)
 }
 pipe.visible=clamp&&tube
 item.rotation.x=-Math.PI/2
 const bounds=new T.Box3().setFromObject(item,true),center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
 root.scale.setScalar(2/Math.max(...size.toArray()))
 item.position.copy(center.negate())
 $('code').textContent=info.sample||code
 $('number').textContent=String(current+1).padStart(2,'0')+' / '+ids.length
 $('family').textContent=clamp?'DN '+dims.DN+'  /  '+info.axis+' pipe':info.kind+'  /  Reference'
 $('name').textContent=info.name
 $('desc').textContent=info.note
 const metrics=clamp?[['Pipe OD',dims.OD+' mm'],[info.axis==='Vertical'?'Height E · sample':'Interface span',dims.span+' mm'],...(info.axis==='Vertical'?[['Rod centres F · sample',dims.F+' mm']]:[]),['Eligible codes',info.checked.toLocaleString('en-IN')]]:[['Pipe connection',info.axis==='Indirect'?'Through assembly':'On hold'],['Catalogue sizing',info.hold?'On hold':'Check inputs'],['Triangles',triangles.toLocaleString('en-IN')]]
 $('metrics').innerHTML=metrics.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')
 $('book').href='https://pipehangers.co.in/catalogues/'+info.book+'.pdf#page='+(dims?.page||info.page)
 $('note').textContent=clamp?'Coordination only. Verify dimensions and loading before issue. Simulated connection tests passed for the listed codes.':'Illustrative geometry. Confirm dimensions and the specific model before issue.'
 $('pipe').hidden=!clamp
 orient('iso')
}
$('prev').onclick=()=>choose(current-1);$('next').onclick=()=>choose(current+1)
$('scope').onchange=scope
menu.onchange=()=>choose(menu.selectedIndex)
for(const id of ['front','side','iso','reset'])$(id).onclick=()=>orient(id==='reset'?'iso':id)
$('pipe').onclick=()=>{tube=!tube;pipe.visible=tube;$('pipe').setAttribute('aria-pressed',String(tube));draw()}
$('wire').onclick=()=>{wire=!wire;style.forEach(mat=>mat.wireframe=wire);$('wire').setAttribute('aria-pressed',String(wire));draw()}
new ResizeObserver(resize).observe(stage);resize();scope()
