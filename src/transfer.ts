import * as T from 'three'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js'
import {fullScale} from './sceneParts.ts'
import {envelope,step,type Solid,type XYZ} from './step.ts'
import type {Part} from './drawing.ts'
export const transferTypes=['STEP','Surface STEP','OBJ','STL']
export function meshBodies(group:T.Group,parts:Part[]){
 const solids:Solid[]=[]
 group.updateMatrixWorld(true)
 let total=0
 group.children.forEach((child,index)=>{
  const obj:Solid={name:(index+1)+' '+parts[index].label,points:[],faces:[]}
  const seen=new Map<string,number>()
  child.traverse(m=>{
   if(!(m instanceof T.Mesh)||m.userData.decal)return
   const g=m.geometry,positions=g.getAttribute('position'),idx=g.index
   const handles:number[]=[]
   for(let i=0;i<positions.count;i++){
    const pt=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(m.matrixWorld).toArray().map(x=>+x.toFixed(6)) as XYZ
    const key=pt.join(',')
    if(!seen.has(key)){seen.set(key,obj.points.length);obj.points.push(pt)}
    handles.push(seen.get(key)!)
   }
   for(let j=0;j<(idx?.count??positions.count);j+=3){
    const face=[j,j+1,j+2].map(k=>handles[idx?idx.getX(k):k])
    if(new Set(face).size<3)continue
    const [a,b,c]=face.map(k=>new T.Vector3(...obj.points[k]))
    if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-18)continue
    obj.faces.push(face)
    if(++total>180000)throw Error('Surface STEP exceeds 180,000 facets. Export the active part, envelope STEP or STL instead.')
   }
  })
  if(!obj.faces.length)throw Error('Mesh has no usable faces.')
  solids.push(obj)
 })
 return solids
}
export async function modelFile(parts:Part[],tag:string,format:string){
 if(!parts.length||parts.some(p=>/^On hold ·|unsized/i.test(p.label)||![p.width,p.height,p.depth].every(n=>Number.isFinite(n)&&n>0)))throw Error('Resolve held or unsized parts before transfer.')
 if(format==='STEP')return new Blob([step(parts.map(envelope),tag)],{type:'application/step'})
 const group=await fullScale(parts)
 group.rotation.x=Math.PI/2
 group.updateMatrixWorld(true)
 let triangles=0
 group.children.forEach((node,i)=>{
  let j=0
  const decals:T.Object3D[]=[]
  node.traverse(o=>{
   if(o.userData.decal){decals.push(o);return}
   if(o instanceof T.Mesh){
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    o.name=((i+1)+'_'+parts[i].label+'_'+(++j)).replace(/[^\w.-]/g,'_')
   }
  })
  decals.forEach(o=>o.removeFromParent())
 })
 if(format==='Surface STEP')return new Blob([step(meshBodies(group,parts),tag,true)],{type:'application/step'})
 if(triangles>(format==='OBJ'?500000:2400000))throw Error('Model is too large for this format. Export individual parts or envelope STEP.')
 if(format==='STL'){
  const data=new STLExporter().parse(group,{binary:true})
  return new Blob([data.buffer as ArrayBuffer],{type:'model/stl'})
 }
 if(format==='OBJ')return new Blob(['# PHS coordination only, local millimetres, Z up\n',new OBJExporter().parse(group)],{type:'model/obj'})
 throw Error('Unknown exchange format')
}
