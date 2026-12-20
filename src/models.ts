import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {secondary} from './secondary.ts'
const gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache=new Map<string,Promise<T.Group>>()
export const reference=['H1','PA3','RA1','RA2','RA4','RA7','RA8','RA9','RA13','UA1','UA2','UA3','UA4','UA5']
export function center(g:T.Group){
 const bounds=new T.Box3().setFromObject(g,true),c=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
 const placed=new T.Group();g.position.sub(c);placed.add(g)
 placed.scale.setScalar(3/Math.max(...size.toArray()))
 const root=new T.Group();root.add(placed);root.updateMatrixWorld()
 return root
}
export function model(id:string):Promise<T.Group>{
 if(!cache.has(id))cache.set(id,build(id).then(center))
 return cache.get(id)!.then(m=>m.clone())
}
async function build(id:string){
 if(id.startsWith('T-')||[...reference,'VS','VSF','HS','RS','SL07','CGS'].includes(id)){
  const {scene}=await gltf.loadAsync('/geometry/'+id+'.glb')
  scene.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.isMeshStandardMaterial){
    const mat=o.material=o.material.clone() as T.MeshStandardMaterial
    mat.roughness=T.MathUtils.clamp(mat.roughness,.24,.56)
    if(id==='H1'||id==='PA3'){
     const painted=/chassis|back_cover|piston_plate|loading_block/.test(o.name.toLowerCase())
     mat.metalness=painted?.38:.82
     mat.roughness=painted?.31:.28
     mat.color.set(painted?'#e65408':/spring|loader/i.test(o.name)?'#414f5e':/indicator|protractor|plate/i.test(o.name)?'#173761':'#adb8c8')
    }
    if(id==='VS'||id==='VSF')if(mat.name==='red')mat.color.set('#f06416')
    mat.side=T.DoubleSide
   }
  })
  if(id==='H1'){
   const plate=scene.getObjectByName('cls_nameplate_PHS')
   if(typeof document!=='undefined'&&plate instanceof T.Mesh){
    const mark=await new T.TextureLoader().loadAsync('/phs.svg').catch(()=>null)
    if(mark){
     const label=document.createElement('canvas')
     label.width=572;label.height=180
     label.getContext('2d')!.drawImage(mark.image,0,0,572,180)
     const decal=new T.CanvasTexture(label)
     decal.colorSpace=T.SRGBColorSpace
     mark.dispose()
     plate.material.color.set('#e4eaf1')
     plate.material.metalness=.34
     const badge=new T.Mesh(new T.PlaneGeometry(1.68,1.32),new T.MeshBasicMaterial({map:decal,transparent:true,toneMapped:false}))
     badge.position.z=1.18
     badge.userData.decal=true
     plate.add(badge)
    }
   }
  }
  return scene
 }
 const g=new T.Group(),pi=Math.PI
 function material(hex:number,m=.81,r=.32){return new T.MeshStandardMaterial({color:hex,metalness:m,roughness:r,side:T.DoubleSide})}
 const steel=material(0xadb8c5),iron=material(0x46566a),blue=material(0x1c5086,.4),red=material(0xf47018,.4),light=material(0xe0e5eb,.69),black=material(0x202637,.24)
 function mesh(geo:T.BufferGeometry,x:number,y:number,z:number,mat=steel){
  const item=new T.Mesh(geo,mat);item.position.set(x,y,z);g.add(item);return item
 }
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,mat=steel)=>mesh(new RoundedBoxGeometry(w,h,d,2,.022),x,y,z,mat)
 function cyl(x:number,y:number,z:number,r:number,h:number,axis='y',mat=steel,segs=40){
  const o=mesh(new T.CylinderGeometry(r,r,h,segs),x,y,z,mat)
  if(axis==='x')o.rotation.z=pi/2
  if(axis==='z')o.rotation.x=pi/2
  return o
 }
 function bolt(x:number,y:number,z:number,length:number,axis='x',r=.068){
  cyl(x,y,z,r,length,axis,iron)
  for(const d of [-1,1])for(const washer of [true,false]){
   const off=d*(length/2-(washer?1.87:1)*r)
   cyl(x+(axis==='x'?off:0),y+(axis==='y'?off:0),z+(axis==='z'?off:0),r*(washer?1.88:1.68),r*(washer?.38:1.28),axis,washer?iron:light,washer?40:6)
  }
 }
 function arc(x:number,y:number,z:number,r:number,w:number,depth:number,from=0,to=pi*2,mat=steel){
  const s=new T.Shape()
  s.absarc(0,0,r,from,to,false);s.absarc(0,0,r-w,to,from,true);s.closePath()
  return mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.012,bevelSize:.01,bevelSegments:2,curveSegments:50}),x,y,z-depth/2,mat)
 }
 function spring(x:number,y:number,l:number,r:number){
  const points=Array.from({length:321},(_,i)=>new T.Vector3(Math.sin(i*pi/16)*r,(i/320-.5)*l,Math.cos(i*pi/16)*r))
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),320,l*.035,10,false),x,y,0,red)
  cyl(x,y,0,r*.26,l+.2,'y',iron)
  for(const d of [-1,1]){
   cyl(x,y+d*(l/2+.075),0,r+.17,.14,'y',blue)
   cyl(x+d*(r+.092),y,0,.044,l+.23,'y',steel)
   for(const h of [-1,1])cyl(x+d*(r+.092),y+h*(l/2+.181),0,.075,.095,'y',iron,6)
  }
 }
 const side=[-1,1]
 if(id==='VSG'){
  // The Type G drawing shows one spring at each end of a twin-channel beam.
  for(const i of side){
   spring(i*1.66,0,1.67,.35)
   arc(i*1.66,1.29,0,.206,.084,.16)
   box(0,.2,i*.245,2.63,.4,.058,iron)
   for(const k of side)box(0,.2+.18*k,i*.314,2.63,.045,.19,blue)
   box(i*1.22,.2,0,.09,.55,.8,steel)
   for(const z of side)bolt(i*1.18,.2,z*.13,.76,'y',.052)
  }
 }else if(id==='VU1'||id==='VU2'||id==='VUB'){
  // Inverted constant housing, paired lever plates, pivot and loading eye.
  spring(.39,1,1.63,.41)
  const base=id==='VUB'
  for(const i of side){
   for(const h of side)box(.39+h*.446,1,i*.49,.247,1.86,.075,blue)
   for(const h of side)box(.39,1+h*.806,i*.49,.79,.236,.065,blue)
   box(.29,-.26,i*.38,1.14,.9,.135,blue)
   box(-.27,-.21,i*.24,1.86,.28,.114,steel).rotation.z=-.58
   box(-1.04,-.05,i*.24,.21,.72,.116,steel)
   box(.39,1+i*.96,0,1.32,.11,1.15,iron)
  }
  bolt(.42,-.56,0,1.26,'z',.148)
  bolt(-1.04,-.28,0,.82,'z',.11)
  bolt(.02,-.09,0,1.23,'z',.09)
  cyl(-1.04,-.78,0,.071,.95,'y',iron)
  cyl(-1.04,-1.18,0,.15,.18,'y',light,6)
  if(base){
   box(.39,-.78,0,1.77,.135,1.41,steel)
   for(const i of side)for(const j of side)bolt(.39+i*.72,-.77,j*.53,.38,'y',.061)
  }else for(const i of id==='VU2'?side:[0]){
   const x=.39+.42*i
   box(x,2.135,0,.29,.26,.14,blue)
   arc(x,2.32,0,.197,.099,.15,0,pi*2,blue)
  }
 }else if(id==='COUNTERWEIGHT'){
  // Representative of the pivoted counterweight assembly on the combined catalog photo plate.
  box(1.51,-.28,0,1.24,.135,1.42,iron)
  for(const i of side){
   box(1.38,.17,i*.39,.35,.86,.14,blue)
   box(.08,.78,i*.22,4.48,.267,.13,steel).rotation.z=-.17
   for(const k of side)bolt(1.51+k*.47,-.27,i*.53,.38,'y',.065)
  }
  for(const x of [-1.89,1.38,2.02])bolt(x,.78-(x-.08)*.172,0,1.14,'z',.113)
  cyl(-1.89,.04,0,.071,2.19,'y',iron)
  for(let j=0;j<8;j++)cyl(-1.89,-.92+j*.137,0,.644,.123,'y',j===7?red:steel,56)
  for(const y of [-1.04,.163])cyl(-1.89,y,0,.15,.125,'y',iron,6)
  cyl(2.02,-.28,0,.078,1.51)
  arc(2.02,-1.175,0,.215,.094,.159,0,pi*2,blue)
 }else if(id==='SLIDE-GRAPHITE'||id==='SLIDE-BRONZE'){
  const pad=id==='SLIDE-GRAPHITE'?black:material(0xbc783c,.74)
  box(0,-.237,0,2.56,.175,1.84,blue)
  box(0,-.032,0,2.3,.245,1.62,pad)
  box(.25,.128,0,3.335,.064,2.145,light)
  box(.25,.248,0,3.42,.173,2.26,steel)
 }else if(id.startsWith('CGS')||id==='TR'){
  g.add(await model('CGS'))
  if(['CGS-C','CGS-D'].includes(id))for(const i of side)box(i*1.2,-.92,0,.11,1.35,1,blue)
  if(['CGS-B','CGS-D'].includes(id))for(const i of side){box(i*1.2,-1.08,0,.52,.12,1.8,iron);box(i*1.35,-1.3,0,.11,.42,1.8,iron)}
  if(id==='TR'){cyl(0,-1.98,0,.44,1.42);box(0,-2.71,0,1.41,.16,1.45)}
 }else if(id==='SL07DS'){
  g.add(await model('SL07'))
  for(const i of side){box(0,-.038,.813*i,2.8,.18,.09,black);box(1.4*i,-.038,0,.09,.18,1.69,black)}
 }else if(id==='VSH'){
  for(const i of side)spring(i*.68,0,2,.44)
  for(const i of side)box(0,i*1.23,0,2.75,.15,1.21,steel)
  cyl(0,1.51,0,.14,.58)
 }else if(id==='HFMT'||id==='V1'){
  spring(0,0,1.82,.51)
  for(const i of side){
   box(-.39,1.22,i*.22,1.53,.43,.11,blue).rotation.z=.4
   box(-.75,1.66,i*.22,.26,1.08,.115,blue)
  }
  bolt(.08,1.38,0,.8,'z');bolt(-.73,1.14,0,.8,'z')
  box(-.75,2.23,0,.81,.1,.68)
  if(id==='HFMT'){g.rotation.z=-pi/2;box(.62,1.32,0,.17,1.21,1.2,blue)}
 }else if(id==='SWB'){
  spring(0,0,2.13,.389)
  cyl(0,-1.61,0,.12,1.3)
  cyl(0,-2.1,0,.21,.145,'y',steel,6)
  arc(0,1.45,0,.3,.14,.25)
  g.rotation.z=pi/2
 }else if(id==='RSA'){
  cyl(0,0,0,.42,1.8,'x')
  for(const i of side){arc(i*1.28,0,0,.399,.17,.31);cyl(.89*i,0,0,.32,.43,'x',iron);cyl(i*.757,0,0,.51,.14,'x',steel,6)}
 }else if(id==='RWC'){
  box(0,-.66,0,1.33,.2,1.18)
  for(const i of side){box(i*.55,-.19,0,.218,.86,1.18);cyl(i*.55,.22,0,.59,.22,'x')}
  bolt(0,.22,0,2.2,'x',.181)
 }else if(id==='PA4'||id==='PA6'){
  for(const i of side){
   arc(0,0,0,.82,.113,.75,i<0?pi+.19:.19,i<0?2*pi-.19:pi-.19)
   for(const j of side)box(i*1.92,j*.147,0,2.39,.111,.75)
   for(const z of id==='PA6'?[-.2,.2]:[0])bolt(i*1.14,0,z,.694,'y')
   bolt(i*2.926,0,0,.726,'y')
  }
  g.rotation.x=-pi/2
 }else if(id==='PA7'){
  const sh=new T.Shape()
  sh.moveTo(-1,-1);sh.lineTo(1,-1);sh.lineTo(1,1);sh.lineTo(-1,1);sh.closePath()
  const hole=new T.Path();hole.absarc(0,0,.80,0,2*pi,false);sh.holes.push(hole)
  mesh(new T.ExtrudeGeometry(sh,{depth:.093,bevelEnabled:false,curveSegments:36}),0,.1,0).rotation.x=pi/2
  for(const i of side){box(0,-.143,i,4,.32,.08,iron);box(1.89*i,-.126,0,.16,.24,2.1);arc(i*1.89,.18,0,.22,.118,.164).rotation.y=pi/2;for(const z of side)bolt(i*.89,0,z*.861,.58,'y')}
 }else if(id==='RY3'||id==='RY4'||id==='PA8'){
  arc(0,0,0,.851,.125,.37,pi,2*pi)
  for(const i of side){
   cyl(i*.79,.56,0,.06,1.14);cyl(i*.79,1,0,.13,.13,'y',light,6)
  }
  if(id!=='PA8'){
   box(0,.839,0,2,.19,.56,iron)
   for(const i of side){
    if(id==='RY4')box(i*.329,1.133,0,.24,.96,.44).rotation.z=i*.55
    else box(i*.142,1.14,0,.116,.662,.41)
   }
   bolt(0,id==='RY4'?1.486:1.312,0,.752)
  }
 }else if(id==='PA10'){
  arc(0,0,0,.953,.081,.46,pi,2*pi)
  for(const i of side){
   box(i*.914,.704,0,.082,1.433,.46)
   box(i*.57,1.65,0,.08,.84,.46).rotation.z=i*.94
  }
  box(0,1.897,0,.55,.082,.46);cyl(0,2.08,0,.068,.63);bolt(0,1.04,0,2.3)
 }else if(id==='PA2'||id==='RP5'){
  for(const i of side){
   arc(0,0,0,.962,.11,.41,i<0?pi*.538:-pi*.462,i<0?pi*1.462:pi*.462)
   for(const j of side)box(i*.154,j*(j===1&&id==='RP5'?1.28:1.11),0,.113,j===1&&id==='RP5'?.83:.49,.41)
  }
  for(const h of id==='RP5'?[-1.129,1.104,1.537]:[-1.129,1.129])bolt(0,h,0,.666)
 }else{
  const other=secondary(id)
  if(!other)throw Error('Missing model '+id)
  return other
 }
 return g
}
