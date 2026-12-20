import layers from '../native/geometry/demo-seats.json' with {type:'json'}
import type {HostScene} from './demoScene'

type Layer={count:number,cases:string[],shiftZ:number,moves:number[],inserts:{part:number,vertices:number[]}[]}
type Bodies=HostScene['bodies']
const profiles:Record<string,Layer>=layers

// Only scheduled demonstration occurrences can have a layer. The original
// reference, order geometries and the cached Blender meshes stay unchanged.
export function seatLayer(code:string,id?:string){
 const layer=Object.hasOwn(profiles,code)?profiles[code]:undefined
 return id&&layer?.cases.includes(id)?layer:undefined
}
export function seatNote(code:string,id?:string){
 const layer=seatLayer(code,id)
 if(!layer)return
 return layer.moves.length?'Demo grip fit. The crown and backing plate meet the reference surface. Hardware positions are illustrative.':
  'The teal split liners fill the clearance in this demo only. They are excluded from the BOM.'+(code==='PA7'?' Riser lugs and welds require a project check.':'')
}
export function seatedBodies(original:Bodies,layer?:Layer):Bodies{
 if(!layer)return original
 if(original.length!==layer.count)throw Error('Unexpected Blender assembly')
 if(layer.moves.length){
  if(layer.moves.length!==original.length)throw Error('Check grip hardware')
  return original.map((body,i)=>{
   const vertices=body.vertices.slice()
   for(let k=2;k<vertices.length;k+=3)vertices[k]+=layer.moves[i]
   return {...body,vertices}
  })
 }
 return original.concat(layer.inserts.map(({part,vertices})=>{
  const source=original[part]
  if(source.vertices.length!==vertices.length)throw Error('Check liner topology')
  return {finish:6,faces:source.faces,vertices:new Float32Array(vertices)}
 }))
}
