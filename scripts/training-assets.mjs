// Split the validated Blender simulator readback into individually cacheable assets.
// Input is the little-endian geometry dump from the catalogue QA run.
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import catalogue from '../src/catalogueArt.json' with {type:'json'}
import tour from '../native/geometry/tour.json' with {type:'json'}
const src=fs.readFileSync(process.argv[2])
const dir='public/geometry/training/'
fs.mkdirSync(dir,{recursive:true})
let at=0
const u32=()=>{const v=src.readUInt32LE(at);at+=4;return v}
const entries={}
while(at<src.length){
 const len=src[at++], k=src.toString('ascii',at,at+len)
 at+=len
 const t=tour.find(r=>r.code===k)
 assert(t&&catalogue[k]&&!entries[k])
 const start=at,n=u32()
 const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity)
 assert.equal(n,catalogue[k].parts)
 let triangles=0
 for(let i=0;i<n;i++){
   assert(u32()<8)
   const nv=u32(),nf=u32()
   assert(nv%3===0&&nf%3===0)
   triangles+=nf/3
   for(let j=0;j<nv;j++,at+=4){
     const v=src.readFloatLE(at)
     assert(Number.isFinite(v))
     min[j%3]=Math.min(min[j%3],v)
     max[j%3]=Math.max(max[j%3],v)
   }
   for(let j=0;j<nf;j++)assert(u32()<nv/3)
 }
 assert.equal(triangles,catalogue[k].triangles)
 const data=gzipSync(src.subarray(start,at),{level:9})
 const hash=createHash('sha256').update(data).digest('hex').slice(0,16)
 fs.writeFileSync(dir+k+'-'+hash+'.bin',data)
 entries[k]={hash,min,max,od:t.od,lag:t.insulation,vertical:t.vertical,category:t.category,contact:t.contact}
}
assert.equal(Object.keys(entries).length,99)
fs.writeFileSync('src/trainingAssets.json',JSON.stringify(entries,null,1)+'\n')
console.log('Verified all Blender meshes and wrote 99 training assets')
