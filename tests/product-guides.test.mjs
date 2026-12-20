import assert from 'node:assert/strict'
import {test} from 'node:test'
import {existsSync} from 'node:fs'
import {productLessons} from '../src/productLessons.ts'
import {matchTrial,settings} from '../src/tourFit.ts'
import {practiceProducts,readTrial} from '../src/tourLibrary.ts'
import {familyIds} from '../src/training.ts'
import {sizePacket} from '../src/demoSizing.ts'
import {catalogueExamples} from '../worker/plugin-demo.js'

test('All product guides teach three hosts and have an illustration for every step',()=>{
 assert.equal(Object.keys(productLessons).length,5)
 for(const steps of Object.values(productLessons)){
  assert.deepEqual(steps.flatMap(s=>s.host?[s.host]:[]),['Plant','E3D','Smart'])
  assert.equal(steps.filter(s=>s.exercise==='size').length,1)
  for(const s of steps){
   assert.ok(existsSync('public/tour/'+s.picture+'.jpg'))
   const [x,y,w,h]=s.area
   assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=100&&y+h<=100)
   if(s.check)assert.ok(s.check[1][s.check[2]])
  }
 }
})
test('Guided PA2 selection and geometry agree with the full demo, including on-hold examples',()=>{
 const pa2=catalogueExamples().find(r=>r.code==='PA2')
 const omitIds=row=>JSON.parse(JSON.stringify(row,(k,v)=>k==='uid'?undefined:v))
 for(const od of [88.9,114.3,168.3])for(const load of [2,5,8,50]){
  const trial=readTrial({od,load})
  const result=matchTrial(trial)
  if(load===50||od===88.9&&load===8){assert.equal(result.row,undefined);continue}
  const row=result.row
  assert.equal(row.parts[1].width,od)
  assert.equal(row.load,load)
  assert.equal(row.code,'PA2')
  assert.deepEqual(omitIds(row),omitIds(sizePacket(pa2,trial.fit,settings(trial).c,result.match)))
 }
 assert.equal(matchTrial({code:'PA2'}).match.key,'PA2-100-2')
 assert.equal(matchTrial(readTrial({od:114.3,load:8})).match.key,'PA2-100-3')
})
test('Every practice product gets its own valid example. No hidden family, invalid input, or wrong size gets connected',()=>{
 assert.equal(practiceProducts.size,99)
 let simulated=0,components=0
 for(const code of practiceProducts.keys()){
  const initial=settings({code})
  const {row,match,reason}=matchTrial(initial)
  assert.ok(row,code+' '+reason)
  assert.ok(row.code===code||code==='PCS'&&row.code.startsWith('PCS-'))
  assert.equal(row.parts[0].id,row.code)
  assert.equal(row.parts[1].width,row.od)
  assert.equal(row.load,initial.fit.load)
  assert.equal(row.insulation,initial.fit.insulation)
  assert.equal(matchTrial(initial,new Set()).row,undefined)
  assert.equal(matchTrial(readTrial(JSON.parse(JSON.stringify(initial)))).label,matchTrial(initial).label)
  for(const edit of [{od:NaN},{load:0},{load:251},{insulation:-1},{od:1221}]){
   assert.equal(matchTrial({...initial,fit:{...initial.fit,...edit}}).row,undefined)
  }
  if(familyIds.has(code)){
   simulated++
   assert.equal(row.project,'PHS-DEMO-V1')
   assert.equal(match,undefined)
   assert.equal(row.limit,undefined)
   assert.equal(row.tag,'F22-'+code)
   assert.ok(row.parts[0].approvedSchedule)
  }else{
   if(row.inputs)components++
   assert.ok(row.limit>=row.load&&row.page>0)
   assert.equal(row.project,'PHS-PICK-V1')
   assert.equal(row.size,match.key)
  }
 }
 assert.deepEqual([simulated,components],[22,50])
})
test('Synthetic workbook choices never follow a change of pipe, or bypass an exercise hold',()=>{
 for(const code of familyIds){
  const {fit,c}=settings({code})
  const sample=edit=>matchTrial({code,fit:{...fit,...edit},c})
  const low=sample({load:5}),high=sample({load:5.01})
  assert.notEqual(low.row.size,high.row.size)
  assert.ok(low.simulated&&high.simulated&&high.row.size)
  assert.ok(sample({load:10}).row)
  assert.equal(sample({load:10.01}).row,undefined)
  assert.equal(sample({load:.99}).row,undefined)
  assert.equal(matchTrial({code,fit,c:{...c,temp:56}}).row,undefined)
  for(const edit of [{od:168.3},{insulation:50}]){
   const other=sample(edit)
   assert.equal(other.row.project,'PHS-FIT-V1')
   assert.ok(other.simulated&&!other.match&&!other.row.size&&!other.row.limit&&!other.row.parts[0].approvedSchedule)
  }
 }
})
