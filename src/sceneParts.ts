import * as T from 'three'
import {drilling} from './frameMount.ts'
import {plantBody} from './plantBodies.ts'
import {model} from './models.ts'
import {engineeringOptions} from './catalog.ts'
import type {DemoPart} from './Viewer'
const V=T.Vector3
const boxOf=(obj:T.Object3D)=>new T.Box3().setFromObject(obj,true)
export async function fullScale(parts:DemoPart[],training?:(p:DemoPart)=>Promise<T.Object3D|undefined>){
 const root=new T.Group()
 const placed=await Promise.all(parts.map(async (p,i)=>{
  const detailed=(training&&await training(p))??await plantBody(p)
  if(detailed){detailed.userData.slot=i;return detailed}
  let obj:T.Object3D
  if(['beam','channel','column','angle','plate','brace'].includes(p.id)){
   obj=new T.Group()
   const surface=new T.MeshStandardMaterial({color:0x3b5875,metalness:.68,roughness:.39})
   const slab=(x:number,y:number,z:number,w:number,h:number,t:number)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,t),surface);mesh.position.set(x,y,z);obj.add(mesh)
   }
   const drill=p.id==='plate'&&drilling(p.label)
   if(drill){
    const [side,t,pitch,hole]=drill,s=side/2
    const contour=new T.Shape()
    contour.moveTo(-s,-s);contour.lineTo(s,-s);contour.lineTo(s,s);contour.lineTo(-s,s);contour.closePath()
    for(const x of [-pitch/2,pitch/2])for(const z of [-pitch/2,pitch/2]){
     const path=new T.Path()
     path.absarc(x,z,hole/2,0,2*Math.PI,true);contour.holes.push(path)
    }
    const geo=new T.ExtrudeGeometry(contour,{depth:t,curveSegments:16,bevelEnabled:false})
    geo.translate(0,0,-t/2);geo.rotateX(Math.PI/2)
    obj.add(new T.Mesh(geo,surface))
   }else if(p.id==='beam'&&p.label?.startsWith('SIM I-beam')){
    slab(0,-.4375,0,1,.125,1);slab(0,.4375,0,1,.125,1);slab(0,0,0,8/p.width,.75,1)
   }else if(p.id==='plate')slab(0,0,0,1,1,1)
   else {
    slab(0,-.44,0,1,.12,1)
    if(p.id!=='angle')slab(0,.44,0,1,.12,1)
    slab(0,0,['channel','angle'].includes(p.id)?-.44:0,1,1,.12)
    if(p.id==='column')obj.rotation.z=Math.PI/2
   }
  }else if(p.id==='demo-insulation'&&p.innerOD&&p.innerOD<p.width){
   const shape=new T.Shape(),bore=new T.Path()
   shape.absarc(0,0,p.width/2,0,2*Math.PI,false)
   bore.absarc(0,0,p.innerOD/2,0,2*Math.PI,true)
   shape.holes.push(bore)
   const geo=new T.ExtrudeGeometry(shape,{depth:p.depth,curveSegments:64,bevelEnabled:false})
   geo.translate(0,0,-p.depth/2)
   if(p.label?.startsWith('Riser Insulation'))geo.rotateX(Math.PI/2)
   obj=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xd4a458,metalness:.2,roughness:.55}))
   obj.userData.training=true
  }else if(p.id==='pipe'||p.id==='rod'){
   obj=new T.Mesh(new T.CylinderGeometry(.5,.5,1,56),new T.MeshStandardMaterial({color:0x9ca9b6,metalness:.64,roughness:.36}))
   if(p.id==='pipe'&&!p.label?.startsWith('PHS riser DN'))obj.rotation.x=Math.PI/2
  }else obj=await model(engineeringOptions.find(t=>t.id===p.id)?.model??p.id)
  const sz=boxOf(obj).getSize(new V())
  const wrap=new T.Group();wrap.add(obj)
  wrap.scale.set(p.width/sz.x,p.height/sz.y,p.depth/sz.z)
  wrap.position.set(p.x,-p.y,p.z);wrap.rotation.z=p.angle*Math.PI/180
  wrap.userData.slot=i;return wrap
 }))
 root.add(...placed)
 return root
}
