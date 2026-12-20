import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {familyModel} from '../src/familyModels.ts'

test('Blender demo families match their source labels, mesh counts and training scope',()=>{
 const file=n=>readFileSync(new URL('../native/geometry/family-art.'+n,import.meta.url))
 const info=JSON.parse(file('json'))
 const data=gunzipSync(file('bin.gz'))
 let pos=0
 const read=n=>{const slice=data.subarray(pos,pos+n);pos+=n;assert.equal(slice.length,n);return slice}
 const byte=()=>read(1)[0]
 assert.equal(read(8).toString(),'PHSFAM01')
 const count=byte()
 assert.equal(count,14)
 const seen=new Set()
 for(let i=0;i<count;i++){
  const code=read(byte()).toString()
  assert(!seen.has(code))
  seen.add(code)
  const entry=info[code],bodies=byte()
  const model=familyModel({code,tag:'F22-'+code,size:'DEMO'})
  assert.equal(model.assets[0],'Demo-'+code+'.blend')
  assert.equal(model.assets[0],entry.file)
  assert.equal(model.assets.includes('RA4_5_6_lock_full_washer.blend'),entry.sources.length>0)
  assert.equal(familyModel({code,tag:'C-'+code}),undefined)
  assert.equal(familyModel({code,tag:code}),undefined)
  assert.equal(entry.parts.length,bodies)
  assert(bodies>=8)
  for(const part of entry.parts){
   assert(byte()<8)
   const nv=read(2).readUInt16LE(),nf=read(4).readUInt32LE()
   assert.equal(part.triangles,nf)
   const v=read(nv*12),f=read(nf*6)
   for(let j=0;j<v.length;j+=4)assert(Math.abs(v.readFloatLE(j))<500)
   for(let j=0;j<f.length;j+=2)assert(f.readUInt16LE(j)<nv)
  }
 }
 assert.equal(pos,data.length)
 assert.deepEqual([...seen].sort(),['ANCHOR','COUNTERWEIGHT','HSL-TZ','HST','HUC','HVA','PA22','PAL','PS4','PTB','SLIDE-BRONZE','SLIDE-GRAPHITE','TB8','TR'])
})

