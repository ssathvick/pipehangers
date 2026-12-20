import test from 'node:test'
import assert from 'node:assert/strict'
import {bill} from '../src/materials.ts'
import {readLesson,billSignature} from '../src/assemblyLesson.ts'
import {designSchema} from '../src/schema.ts'
import {productsOf} from '../src/sharedFrame.ts'
import {mountParts,drilling} from '../src/frameMount.ts'
import {courseIds,courseApprovals,chooseProduct,fitProduct} from '../src/customLesson.ts';import {buildFrame,resizeFrame,validateFrame,frameValues,frameEdit,frameGroups} from '../src/sharedFrame.ts'; const all=courseApprovals([]),piece=code=>({...fitProduct(chooseProduct(code,all),all,courseIds).piece,uid:crypto.randomUUID()});const make=(codes)=>buildFrame(codes.map(piece),'QA frame',{od:114.3,insulation:0,pitch:600},all,courseIds);
test('Each of the 99 catalogue products can form two separate framed stations on a single shared pipe',()=>{
 for(const code of courseIds){
  const d=make([code,code])
  validateFrame(d,all,courseIds)
  assert.equal(d.custom.length,9)
  assert.equal(frameGroups(d).length,1)
  assert.equal(d.custom.filter(p=>p.id==='pipe').length,1)
  for(const id of ['beam','plate','rod'])assert.equal(d.custom.filter(p=>p.id===id).length,2)
  assert.equal(bill(d).reduce((n,r)=>n+r.qty,0),9)
  assert.ok(bill(d).some(r=>r.label===d.custom[1].label&&r.qty===2))
 }
})
test('Exact plate, flange, rod and base dimensions survive the demo bill',()=>{
 const d=make([...courseIds])
 const lookup=k=>d.custom.findIndex(p=>p.training?.demand.code===k)
 const allRows=productsOf(d).map(p=>mountParts(p))
 assert.deepEqual(['row','rod','plate','foot','flange'].map(k=>allRows.filter(m=>m[k]).length),[60,26,4,10,1])
 assert.equal(d.spacing,710)
 const plate=d.custom[lookup('UA1')+1]
 assert.deepEqual([plate.width,plate.height,plate.depth],[130,8,130])
 assert.deepEqual(drilling(plate.label),[130,8,100,9])
 assert.equal(d.custom[lookup('UA3')+1].width,150)
 assert.equal(d.custom[lookup('UA1')+2].width,8)
 assert.equal(d.custom[lookup('UA6')+3].width,100)
 assert.equal(d.custom[lookup('VSH')+1].width,650)
 assert.equal(d.custom[lookup('PA20')+1].depth,45)
 assert.equal(d.custom[lookup('PCL')+1].depth,150)
 assert.equal(d.custom[lookup('SL07')+1].width,40)
 assert.equal(d.custom[lookup('SL07DS')+1].width,60)
 assert.equal(d.custom[lookup('RA8-PIPE')+2].width,48)
 assert.equal(d.custom[lookup('PA8')+2].label,'SIM rod Ø12')
 assert.equal(d.custom[lookup('PA4')+2].label,'SIM rod Ø12')
 assert.ok(bill(d).some(r=>r.label==='UA5M08 · demo pair'&&r.qty===3))
 for(const i of [lookup('UA1')+1,lookup('UA6')+3,lookup('RA8-PIPE')+2]){
  const tampered=structuredClone(d);tampered.custom[i].width++
  assert.throws(()=>validateFrame(tampered,all,courseIds))
 }
})
test('Unverified references, incompatible rods and project dimensions stay on hold',()=>{
 const p=make(['UA1']).custom[1]
 for(const extra of [{reference:{od:114.3,insulation:0}},{rev:2}]){
  assert.equal(mountParts({...p,training:{...p.training,...extra}}).row,undefined)
 }
 assert.equal(mountParts({...p,thread:16}).rod,0)
 p.training.demand.fit.load=3
 assert.equal(mountParts(p).rod,0)
 assert.equal(mountParts(p).plate,undefined)
 const riser=make(['PA4']).custom[1]
 assert.equal(mountParts({...riser,label:'PA4-100-3-400'}).row,undefined)
 const d=buildFrame([piece('UA2'),piece('VSH')],'Earlier demo',{od:114.3,insulation:0,pitch:600},all,courseIds,undefined,true)
 validateFrame(d,all,courseIds)
 assert.equal(d.spacing,600)
 const upgraded=resizeFrame(d,frameValues(d),all,courseIds)
 assert.equal(upgraded.spacing,710)
 assert.deepEqual(upgraded.custom.map(p=>p.uid),d.custom.map(p=>p.uid))
 assert.equal(d.custom[2].label,'SIM bearing plate')
 assert.equal(upgraded.custom[2].label,'UA5M08 · demo pair')
})
test('All 99 share two axes with persistent hardware through CAD, Plant, E3D, Smart and Draw',()=>{
 let d=make([...courseIds])
 assert.equal(d.custom.length,398)
 const pinned=d.custom.map(p=>p.uid)
 for(const source of ['web','Plant','E3D','Smart']){
  const edit=frameEdit(d,source,all,courseIds)
  const k=Object.keys(edit.fields)[0]
  const next=resizeFrame(d,{...frameValues(d),[k]:+edit.fields[k]},all,courseIds)
  assert.notEqual(billSignature(next),billSignature(d))
  d=readLesson(JSON.parse(JSON.stringify(next)),d.uid)
  validateFrame(d,all,courseIds)
  assert.deepEqual(d.custom.filter(p=>p.id!=='demo-insulation').map(p=>p.uid),pinned)
  assert.deepEqual(frameGroups(d).map(g=>g.products.length),[95,4])
  assert.equal(bill(d).reduce((n,r)=>n+r.qty,0),d.custom.length)
 }
 assert.equal(d.spacing,860) // 650 mm VSH footprint + 60 mm clearance + 150 mm edit
 assert.equal(d.insulation,25)
 assert.equal(d.od,88.9)
 assert.equal(d.custom.length,403)
 assert.equal(designSchema.safeParse({...d,stage:'Issued'}).success,false)
})
test('Extreme pitch, excessive loads, tampering, overrides and unavailable families are held without modifying the drawing',()=>{
 const d=make(['VS','PA2','VSG','PA4']),before=structuredClone(d)
 for(const patch of [{load:249},{od:33.1},{pitch:201.1},{pitch:199},{pitch:10001},{insulation:-1}]){
  assert.throws(()=>resizeFrame(d,{...frameValues(d),...patch},all,courseIds))
 }
 assert.throws(()=>validateFrame(d,all,new Set(['VS'])))
 for(const mutate of [v=>v.custom[3].height++,v=>v.custom[4].y++,v=>v.custom[0].depth++,v=>v.custom[5].uid=v.custom[1].uid,v=>v.custom.pop(),v=>v.adjustments={a:{qty:1}}]){
  const bad=structuredClone(d);mutate(bad)
  assert.throws(()=>validateFrame(bad,all,courseIds))
 }
 const next=resizeFrame(d,{...frameValues(d),load:2.1},all,courseIds)
 assert.ok(productsOf(next).every(p=>p.training.demand.fit.load===2.1))
 assert.deepEqual(d,before)
})
test('Frame clearance expands requested pitch when the envelope needs it',()=>{
 const d=make([...courseIds])
 const next=resizeFrame(d,{...frameValues(d),od:219.1,pitch:200},all,courseIds)
 assert.ok(next.spacing>200)
 assert.equal(+next.s.frameMinimum,next.spacing)
 for(const g of frameGroups(next))assert.equal(g.pipe[g.axis==='V'?'height':'depth'],next.spacing*g.products.length+300)
})
