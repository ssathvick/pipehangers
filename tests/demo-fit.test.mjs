import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalogueExamples} from '../worker/plugin-demo.js'
import {resizeExample,diameters,axialWidth,boreFor} from '../src/demoFit.ts'

const samples=catalogueExamples(), settings={od:219.1,insulation:50,load:12}
test('Training presets are the exact nominal/OD pairs from clamp drawings',()=>{
 const pairs=readFileSync(new URL('../native/geometry/clamps.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(','))
 assert.deepEqual(new Set(diameters.map(([dn,mm])=>dn+'='+mm)),new Set(pairs.map(p=>+p[1]+'='+Number(p[3]))))
 for(const [dn,mm] of diameters)assert.equal(boreFor(mm),dn)
 assert.equal(boreFor(219.11),0)
})
test('All 99 examples resize without changing the original exercises or adding an approval',()=>{
 const original=structuredClone(samples)
 assert.equal(new Set(samples.map(s=>s.code)).size,99)
 for(const sample of samples){
  const out=resizeExample(sample,settings)
  assert.equal(out.project,'PHS-FIT-V1')
  assert.equal(out.nb,200)
  assert.equal(out.seat,['PTB','TR','LUG'].includes(sample.code)?219.1:319.1)
  const [part,pipe]=out.parts
  assert.ok(!part.approvedSchedule)
  assert.equal(pipe.width,219.1)
  assert.equal(pipe.insulated,true)
  assert.equal(pipe[sample.vertical?'depth':'height'],219.1)
  const a=sample.vertical?'height':'depth'
  assert.ok(pipe[a]>out.seat*3)
  assert.ok(resizeExample(sample,{...settings,load:0}).parts[0][a]<part[a])
  assert.ok(resizeExample(sample,{...settings,load:250}).parts[0][a]>part[a])
  assert.ok(resizeExample(sample,{...settings,od:1220,insulation:200}).parts[0].width>part.width)
  assert.equal(resizeExample(sample,{od:20,insulation:0,load:0}).parts[1].insulated,false)
 }
 assert.deepEqual(samples,original)
})
test('Fitting rejects invalid values, approved exercises and compounding a resize',()=>{
 for(const extra of [{od:19.99},{od:1220.01},{od:NaN},{insulation:-1},{insulation:201},{load:Infinity},{load:-.01},{load:251},{load:1.111}]){
  assert.throws(()=>resizeExample(samples[0],{...settings,...extra}))
 }
 for(const project of ['PHS-DEMO-V1','PHS-FIT-V1',undefined])assert.throws(()=>resizeExample({...samples[0],project},settings))
})
test('Host width uses the pipe axis and includes every body',()=>{
 const b=[{vertices:new Float32Array([0,-15,20,1,0,25])},{vertices:new Float32Array([50,5,30])}]
 assert.equal(axialWidth(b,false),20)
 assert.equal(axialWidth(b,true),10)
})
