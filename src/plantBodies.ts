import * as T from 'three'
import {gunzipSync,strFromU8} from 'fflate'
import type {DemoPart} from './Viewer'

type Recipe={id:string,offset:number,box:number[],max:number[]|null,parts:number[][]}
type Library={arrays:number[][],shapes:number[][],models:Record<string,Recipe>}
let resource:Promise<Library>|undefined
const palette=[0x748995,0xc44b28,0x136078].map(color=>new T.MeshStandardMaterial({color,roughness:.35,metalness:.59,side:T.DoubleSide}))

// This asset is emitted by the native geometry test project. Its coordinates are
// east, north, up. Convert once to Three's x, -depth, height frame at the root.
export function decodeBodies(bytes:Uint8Array):Library{
 const data=JSON.parse(strFromU8(gunzipSync(bytes))) as Library
 if(Object.keys(data.models).length!==4962)throw Error('Incomplete Plant Link reference geometry')
 return data
}
function library(){
 return resource??=fetch('/geometry/plant-05.bin').then(async r=>{
   if(!r.ok)throw Error('Plant Link reference geometry unavailable')
   return decodeBodies(new Uint8Array(await r.arrayBuffer()))
 }).catch(e=>{resource=undefined;throw e})
}
export function placedBody(p:DemoPart,lib:Library){
 if(!p.label||!Object.hasOwn(lib.models,p.label))return
 const m=lib.models[p.label]
 if(m.id!==p.id||p.angle!==0)return
 const dims=[p.width,p.height,p.depth]
 if(m.max){
  if(m.max.some((max,i)=>dims[i]<m.box[i]||dims[i]>max)||Math.abs(p.depth-m.box[2])>=.00001)return
 }else if(p.id!=='PBL'&&dims.some((d,i)=>Math.abs(d-m.box[i])>=.00001))return
 const body=new T.Group()
 for(const t of m.parts){
  const [x,y,z,f]=lib.shapes[t[0]].map(i=>lib.arrays[i])
  const points=new Float32Array(x.length*3)
  for(let axis=0;axis<3;axis++){
   const values=[x,y,z][axis],k=axis===2?1:0
   const rel=m.max&&m.max[k]>m.box[k]?(dims[k]-m.box[k])/(m.max[k]-m.box[k]):0
   const value=(j:number)=>rel?t[j]+rel*(t[j+6]-t[j]):t[j]
   const lo=value(2+axis),range=value(5+axis)/1e6
   for(let i=0;i<x.length;i++)points[3*i+axis]=lo+range*values[i]
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(points,3))
  geometry.setIndex(f);geometry.computeVertexNormals()
  body.add(new T.Mesh(geometry,palette[t[1]]))
 }
 body.rotation.x=-Math.PI/2
 body.position.set(p.x,-p.y-m.offset,p.z)
 return body
}

export async function plantBody(p:DemoPart){
 if(p.label?.startsWith('M17 ')){
  const [{getApproval},{hostBodies},{mountMesh}]=await Promise.all([import('./publicCatalog'),import('./demoScene'),import('./mountMesh')])
  const a=getApproval(p.label)
  if(!a?.imported||a.kind!=='mount17'||p.id!==a.family||p.angle!==0||
   [p.width,p.depth,p.height].some((v,i)=>Math.abs(v-a.dims[i])>.00001))throw Error('Select the current approved mounting revision.')
  const root=hostBodies(mountMesh(a.dims).bodies,true,true,false)
  root.position.set(p.x,-p.y,p.z)
  return root
 }
 if(!p.label||! /^(?:PA(?:2|3|4|6|7|8|10|20|22|23)|PCL|PBH|RY[34]|RP5)-\d/.test(p.label))return
 return placedBody(p,await library())
}

// Reuse the native model at the reviewed size. The demo viewer owns placement.
export async function clampMesh(p:DemoPart,key:string,spacing:number){
 const lib=await library(),entry=lib.models[key]
 if(!entry||entry.id!==p.id)throw Error('No matching catalogue mesh.')
 const [w,height,depth]=entry.box
 const width=entry.max?spacing:w
 const body=placedBody({...p,label:key,width,height,depth,x:0,y:0,z:0,angle:0},lib)
 if(!body)throw Error('Check the clamp arrangement.')
 body.position.set(0,0,0)
 return body
}
