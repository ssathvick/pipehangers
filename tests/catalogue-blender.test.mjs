import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import sources from '../src/catalogueArt.json' with {type:'json'}
import tour from '../native/geometry/tour.json' with {type:'json'}
import approved from '../native/geometry/family-art.json' with {type:'json'}

test('All 99 training assemblies resolve to the Blender layer or a shared family model',()=>{
 const data=gunzipSync(readFileSync(new URL('../native/geometry/catalogue-art.bin.gz',import.meta.url)))
 let offset=0
 const read=n=>{const b=data.subarray(offset,offset+n);offset+=n;assert.equal(b.length,n);return b}
 const byte=()=>read(1)[0]
 assert.equal(read(8).toString(),'PHSCAT01')
 assert.equal(byte(),85)
 const seen=new Set(Object.keys(approved))
 for(const [code,model] of Object.entries(approved)){
  assert.equal(sources[code].file,model.file)
  assert.equal(sources[code].parts,model.parts.length)
 }
 for(let i=0;i<85;i++){
  const code=read(byte()).toString()
  assert(!seen.has(code))
  seen.add(code)
  const spec=sources[code]
  assert.equal(spec.file,'PHS-'+code+'.blend')
  const base=byte(),removed=read(byte()),n=byte()
  assert.equal(new Set(removed).size,removed.length)
  assert(removed.every(index=>index<base))
  assert.equal(base-removed.length+n,spec.parts)
  assert.equal(n,spec.added)
  if(spec.kind==='New assembly')assert(n>0)
  for(let j=0;j<n;j++){
   assert(byte()<8)
   const nv=read(2).readUInt16LE(),nf=read(4).readUInt32LE()
   assert(nv>=3&&nf>0&&nf<=200000)
   const v=read(nv*12),f=read(nf*6)
   for(let k=0;k<v.length;k+=4)assert(Math.abs(v.readFloatLE(k))<1300)
   for(let k=0;k<f.length;k+=2)assert(f.readUInt16LE(k)<nv)
  }
 }
 assert.equal(offset,data.length)
 assert.equal(seen.size,99)
 assert.deepEqual(seen,new Set(tour.map(row=>row.code)))
 assert.deepEqual(new Set(Object.keys(sources)),seen)
})

