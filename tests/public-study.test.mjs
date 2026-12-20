import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {assetsById,example,envelope,models,resolve} from '../src/training.ts'
import {bareSeat} from '../src/demoFit.ts'

test('Each published Blender assembly has a distinct web mesh with matching part and triangle counts',()=>{
 const ids=Object.keys(models)
 assert.equal(ids.length,99)
 assert.deepEqual(new Set(Object.keys(assetsById)),new Set(ids))
 assert.equal(new Set(Object.values(assetsById).map(a=>a.hash)).size,99)
 for(const id of ids){
  const a=assetsById[id],m=models[id]
  const data=gunzipSync(readFileSync('public/geometry/training/'+id+'-'+a.hash+'.bin'))
  let i=0,count=0
  const next=()=>{const n=data.readUInt32LE(i);i+=4;return n}
  assert.equal(next(),m.parts,id)
  for(let j=0;j<m.parts;j++){
   assert.ok(next()<=7)
   const nv=next(),nf=next()
   assert.ok(nv>0&&nf>0&&nv%3===0&&nf%3===0,id)
   i+=4*nv
   for(let n=0;n<nf;n++)assert.ok(next()<nv/3,id)
   count+=nf/3
  }
  assert.equal(i,data.length,id)
  assert.equal(count,m.triangles,id)
 }
})

test('Public simulation responds to independent input changes without releasing a held service case',()=>{
 const available=new Set(Object.keys(models))
 for(const id of available){
  const initial=example(id,[]),a=assetsById[id]
  const chosen=resolve(initial,[],available)
  const fit={od:114.3,insulation:0,load:2},base=envelope(id,fit)
  const axis=a.vertical?'height':'depth'
  const wider=envelope(id,{...fit,od:168.3})
  const lagged=envelope(id,{...fit,insulation:45})
  const loaded=envelope(id,{...fit,load:8})
  assert.ok(wider.width>base.width,id)
  if(bareSeat(id))assert.equal(lagged.width,base.width,id)
  else assert.ok(lagged.width>base.width,id)
  assert.ok(lagged[axis]>base[axis]&&loaded[axis]>base[axis],id)
  assert.equal(loaded.width,base.width,id)
  assert.deepEqual(resolve(initial,[],available),chosen,id)
  assert.equal(resolve(initial,[],new Set()).pick,undefined,id)
 }
})
