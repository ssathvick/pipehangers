import {mountMesh} from './mountMesh'
import * as T from 'three'
import {gunzipSync} from 'fflate'
import {hostBodies,type HostScene} from './demoScene'
import {assetsById,models,modelId,envelope} from './training'
import type {DemoPart} from './Viewer'
import type {Training} from './training'
import {checkWrap} from './clampWrap'
import {clampMesh} from './plantBodies'
import {bareSeat,type Fit} from './demoFit'
import {seatLayer,seatedBodies} from './demoSeats'

type Bodies=HostScene['bodies']
const cache=new Map<string,Promise<Bodies>>()
export function decodeTraining(code:string,bytes:Uint8Array){
 const raw=gunzipSync(bytes),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
 let at=0,triangles=0
 const word=()=>{const n=view.getUint32(at,true);at+=4;return n}
 const count=word(),bodies:Bodies=[]
 if(count!==models[code].parts)throw Error('Unexpected model part count')
 for(let i=0;i<count;i++){
  const finish=word(),nv=word(),nf=word()
  if(finish>7||nv%3||nf%3||!nv||!nf||at+(nv+nf)*4>raw.byteLength)throw Error('Invalid training mesh')
  const vertices=new Float32Array(raw.buffer,raw.byteOffset+at,nv);at+=nv*4
  const faces=new Uint32Array(raw.buffer,raw.byteOffset+at,nf);at+=nf*4
  if(faces.some(n=>n>=nv/3))throw Error('Invalid training mesh index')
  triangles+=nf/3
  bodies.push({finish,vertices,faces})
 }
 if(at!==raw.length||triangles!==models[code].triangles)throw Error('Incomplete training model')
 return bodies
}
function library(id:string){
 const found=cache.get(id)
 if(found)return found
 const request=fetch('/geometry/training/'+id+'-'+assetsById[id].hash+'.bin').then(async r=>{
  if(!r.ok)throw Error('Training asset unavailable')
  return decodeTraining(id,new Uint8Array(await r.arrayBuffer()))
 }).catch(e=>{cache.delete(id);throw e})
 cache.set(id,request)
 return request
}
export async function trainingBody(p:DemoPart&{training?:Training,segment?:number},pipe=false,preview?:Fit){
 const id=modelId(p)
 if(!Object.hasOwn(assetsById,id))return
 const a=assetsById[id],{vertical}=a
 const drawing=p.training?.drawing
 const row=drawing&&p.training&&checkWrap(drawing,p.training.demand.fit.od,p.training.demand.fit.insulation)
 const dims=p.training?.geometry?.mount,mounted=dims&&mountMesh(dims)
 const min=mounted?mounted.lo:row?row.lo:a.min,max=mounted?mounted.hi:row?row.hi:a.max
 const layer=row||mounted?undefined:seatLayer(id,p.training?.geometry?.id)
 const assembly=row?await clampMesh(p,drawing!,row.axis*2):hostBodies(mounted?mounted.bodies:seatedBodies(await library(id),layer),true,true,false)
 const group=new T.Group()
 group.userData.blender=mounted?p.label:drawing||models[id].file
 group.add(assembly)
 const center=min.map((v,i)=>(v+max[i])/2)
 // Tightening the U-bolt translates the envelope relative to the pipe.
 assembly.position.set(-center[0],-center[2]-(layer?.shiftZ??0),center[1])
 const lengths=min.map((v,i)=>max[i]-v)
 if(!row&&!mounted)group.scale.set(p.width/lengths[0],p.height/lengths[2],p.depth/lengths[1])
 group.rotation.z=p.angle*Math.PI/180
 group.position.set(p.x,-p.y,p.z)
 // Pipe references remain visual children, never standalone order items.
 if(pipe){
  const od=preview?.od??p.training?.demand.fit.od??a.od
  const lag=preview?.insulation??p.training?.demand.fit.insulation??a.lag
  const along=vertical?lengths[2]:lengths[1]
  const length=p.segment?p.segment/(vertical?group.scale.y:group.scale.z):preview?Math.max(along*1.6,3.7*(od+2*lag)/(vertical?group.scale.y:group.scale.z),lengths[0]*1.2*group.scale.x/(vertical?group.scale.y:group.scale.z)):layer?Math.max(along*1.6,3.6*(od+2*lag)/(vertical?group.scale.y:group.scale.z)):
   Math.max(5*(od+2*lag),along*1.8,a.od*3.5,lengths[0]*1.36)
  const shell=(diameter:number,color:number,opacity:number)=>{
   const r=diameter/group.scale.x/2
   const geo=new T.CylinderGeometry(r,r,length,layer?512:64,1,true)
   const mat=new T.MeshStandardMaterial({color,metalness:.48,roughness:.37,side:T.DoubleSide,transparent:opacity!==1,opacity,depthWrite:opacity===1})
   const obj=new T.Mesh(geo,mat)
   if(!vertical)obj.rotation.x=Math.PI/2
   obj.position.copy(assembly.position);group.add(obj)
   if(preview){obj.userData.decal=true;obj.userData.previewPipe=true}
   // Show the thickness of the jacket where the simulated support bears.
   if((layer||preview)&&diameter>od)for(const side of [-1,1]){
    const end=new T.Mesh(new T.RingGeometry(od/group.scale.x/2,r,512),
     new T.MeshStandardMaterial({color:0xe4b675,roughness:.6,side:T.DoubleSide}))
    end.rotation.x=Math.PI/2
    end.position.y=side*length/2
    end.userData.decal=true
    obj.add(end)
   }
  }
  shell(od,0x3686a7,1)
  if(dims&&dims[3]>od)shell(dims[3],0xe1bd86,.42)
  if(!dims&&lag&&!bareSeat(id))shell(od+2*lag,0xe1bd86,row ? .18 : layer ? .46 : .32)
  if((preview||p.segment)&&lag&&bareSeat(id)){
   // A cutback leaves contact with the steel visible.
   const ax=vertical?group.scale.y:group.scale.z
   const cut=Math.min(length*.79,Math.max(along*1.08,od/ax))
   const len=(length-cut)/2
   for(const sign of [-1,1]){
    const ring=new T.Mesh(new T.CylinderGeometry((od/2+lag)/group.scale.x,(od/2+lag)/group.scale.x,len,72,1,true),
     new T.MeshStandardMaterial({color:0xe1bd86,transparent:true,opacity:.65,side:T.DoubleSide}))
    ring.position.copy(assembly.position)
    if(!vertical)ring.rotation.x=Math.PI/2
    ring.position[vertical?'y':'z']+=sign*(cut+len)/2
    ring.userData.decal=ring.userData.previewPipe=true;group.add(ring)
   }
  }
 }
 group.traverse(o=>{if(o instanceof T.Mesh){if(row&&!o.userData.training)o.material=o.material.clone();o.userData.training=true}})
 return group
}

// Public studies use the checked Blender assets. The display geometry is
// intentionally kept outside the drawing, order and approval schemas.
export type Study={fit:Fit,proportion:number}
export async function publicBody(id:string,study?:Study,pipe=false){
 const a=assetsById[id]
 if(!a||!Object.hasOwn(assetsById,id))throw Error('No assembly for '+id)
 const size=envelope(id,study?.fit)
 if(study)size[a.vertical?'height':'depth']*=study.proportion
 const body=await trainingBody({id,...size,x:0,y:0,z:0,angle:0},pipe,study?.fit)
 if(!body)throw Error('No assembly for '+id)
 const bounds=new T.Box3().setFromObject(body,true)
 const centre=bounds.getCenter(new T.Vector3()),extent=bounds.getSize(new T.Vector3())
 body.position.sub(centre)
 const root=new T.Group()
 root.add(body)
 root.scale.setScalar(3/Math.max(...extent.toArray()))
 root.userData.blender=body.userData.blender
 root.userData.extent=[size.width,size.height,size.depth].map(x=>+x.toFixed(2))
 return root
}
