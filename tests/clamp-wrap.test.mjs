import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {models,example,resolve,resolveFit,newDrawing,sameSize} from '../src/training.ts'
import {checkWrap} from '../src/clampWrap.ts'
import rows from '../src/clampWrap.json' with {type:'json'}
import {bill} from '../src/materials.ts'
import {designSchema} from '../src/schema.ts'
import {resizeProducts} from '../src/catalogueRun.ts'

const ids=new Set(Object.keys(models))
test('All reviewed clamps require an explicit arrangement and matching native geometry',()=>{
 const lib=JSON.parse(gunzipSync(readFileSync('public/geometry/plant-05.bin')))
 assert.equal(Object.keys(rows).length,25)
 for(const [code,row] of Object.entries(rows)){
  const id=code.split('-')[0],part=lib.models[code]
  assert.equal(part.id,id)
  for(let i=0;i<3;i++){
   assert.ok(Math.abs(row.lo[i]-Math.min(...part.parts.map(t=>t[i+2])))<.00001)
   assert.ok(Math.abs(row.hi[i]-Math.max(...part.parts.map(t=>t[i+2]+t[i+5])))<.00001)
  }
  const q=example(id,[])
  q.fit={od:row.od,insulation:25,load:2}
  assert.equal(resolve(q,[],ids).pick,undefined)
  assert.ok(resolveFit(q,[],ids).pick.reference)
  const demand={...q,wrap:true}
  const pick=resolveFit(demand,[],ids).pick
  assert.equal(pick.drawing,code)
  assert.equal(pick.page,row.page)
  const d=designSchema.parse(newDrawing(demand,pick))
  assert.equal(bill(d)[0].label,code)
  assert.match(bill(d)[0].dimensions,/Steel OD/)
  assert(sameSize(d.custom[0],[],ids))
  const copy=structuredClone(d.custom[0]);copy.training.demand.wrap=false
  assert(!sameSize(copy,[],ids))
  assert(!resolveFit({...demand,fit:{...q.fit,load:249}},[],ids).pick)
  assert(!resolveFit(demand,[],new Set()).pick)
 }
})
test('Wrap does not override insufficient clearance or the unlagged PA2 restriction',()=>{
 for(const id of ['PA2','PA3','RY3','RY4','RP5']){
  const q={...example(id,[]),wrap:true,fit:{od:88.9,insulation:80,load:2}}
  assert.ok(resolveFit(q,[],ids).pick.reference)
 }
 const e=checkWrap('PA4-80-0-400',88.9,80)
 assert.equal(2*e.axis,373)
 assert(e.margin>=50)
 const input=example('PA3',[])
 const d=newDrawing(input,resolve(input,[],ids).pick)
 d.uid=crypto.randomUUID()
 const id=d.custom[0].uid=crypto.randomUUID()
 const fit={od:168.3,insulation:25,load:2}
 const original=resizeProducts(d,id,fit,[],ids)
 const warm=resizeProducts(original,id,fit,[],ids,[],true)
 const reverted=resizeProducts(warm,id,fit,[],ids,[],false)
 assert.equal(warm.custom[0].training.drawing,'PA3-150-0-400')
 assert.equal(warm.custom[0].uid,id)
 assert.match(reverted.custom[0].label,/^SIM FIT/)
 assert.equal(reverted.custom[0].training.drawing,undefined)
})

