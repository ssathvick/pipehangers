import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {seatLayer,seatedBodies} from '../src/demoSeats.ts'
import {assetsById} from '../src/training.ts'
import {geometryCases} from '../src/geometryRules.ts'

function read(id){
 const data=gunzipSync(readFileSync('public/geometry/training/'+id+'-'+assetsById[id].hash+'.bin'))
 let p=0
 function word(){p+=4;return data.readUInt32LE(p-4)}
 return Array.from({length:word()},()=>{
  const finish=word(),nv=word(),nf=word()
  const vertices=Float32Array.from({length:nv},()=>{p+=4;return data.readFloatLE(p-4)})
  return {finish,vertices,faces:Uint32Array.from({length:nf},word)}
 })
}
function distance(body,axis){
 const v=body.vertices,t=body.faces
 let min=Infinity
 for(let i=0;i<t.length;i++){
  const a=t[i]*3,b=t[i%3===2?i-2:i+1]*3
  const x=v[a],z=v[a+axis],dx=v[b]-x,dz=v[b+axis]-z
  const f=Math.min(1,Math.max(0,-(x*dx+z*dz)/Math.max(1e-20,dx*dx+dz*dz)))
  min=Math.min(min,Math.hypot(x+dx*f,z+dz*f))
 }
 return min
}

test('Exactly the 17 workbook clearances have contact layers',()=>{
 const matches=geometryCases.filter(c=>seatLayer(c.family,c.id))
 assert.deepEqual(matches.map(c=>Number(c.id.slice(1))),[80,81,82,83,94,95,96,97,98,99,100,101,102,111,112,113,114])
 assert.equal(seatLayer('PCL','G102'),undefined)
})
for(const code of ['PA7','PA8','PA20','PCL']){
 test(code+' has simultaneous bearing contact and unchanged reference geometry',()=>{
  const original=read(code),before=structuredClone(original)
  const a=assetsById[code],axis=a.vertical?1:2
  assert.equal(seatedBodies(original,seatLayer(code)),original)
  for(const c of geometryCases.filter(c=>c.family===code)){
   const layer=seatLayer(code,c.id),bodies=seatedBodies(original,layer)
   const radial=c.seat/a.od
   for(const body of bodies)assert(distance(body,axis)*radial-c.seat/2>=-.0001)
   const faces=code==='PA8'?[bodies[0],bodies[9]]:bodies.slice(original.length)
   assert.equal(faces.length,code==='PCL'?4:2)
   for(const face of faces)assert(Math.abs(distance(face,axis)*radial-c.seat/2)<.0001)
   for(const [i,insert] of layer.inserts.entries()){
    const source=original[insert.part].vertices,v=faces[i].vertices
    // Every liner's outside vertices coincide with the actual Blender bore.
    for(let k=0;k<v.length;k+=12){
     for(const [outer,inner] of [[3,0],[6,9]])for(let j=0;j<3;j++)
      assert(Math.abs(source[k+inner+j]-v[k+outer+j])<.00002)
    }
   }
   const zs=bodies.flatMap(b=>Array.from(b.vertices).filter((_,i)=>i%3===2))
   assert(Math.abs(Math.max(...zs)-layer.shiftZ-a.max[2])<.0001)
   assert(Math.abs(Math.min(...zs)-layer.shiftZ-a.min[2])<.0001)
  }
  assert.deepEqual(original,before)
 })
}
