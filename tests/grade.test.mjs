import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDesign,part} from '../src/drawing.ts'
import {bill,editGrades,partRow,schedule} from '../src/materials.ts'
import {model,applyModel} from '../src/linked.ts'
import {designSchema} from '../src/schema.ts'

function fixture(base='',grade='QA-WEB',count=1){
 const custom=Array.from({length:count},(_,i)=>({...part('beam',0,610,60,160,i*800,'Beam'),material:base,uid:crypto.randomUUID()}))
 const d={...makeDesign(),uid:crypto.randomUUID(),custom}
 return {...d,adjustments:{[bill(d)[0].key]:{name:'QA steel',price:125,material:grade}}}
}
function panel(d,i,grade){
 return designSchema.parse({...d,...editGrades(d,d.custom,new Map([[i,grade]]))})
}
function native(d,update){
 const parts=model(d).map(({lines,...p})=>({...p,from:p.uid}))
 update(parts)
 return applyModel(d,{request:crypto.randomUUID(),revision:1,parts})
}
function check(d,expected){
 const rows=bill(d)
 assert.deepEqual(d.custom.map((_,i)=>partRow(rows,i).material),expected)
 assert.deepEqual(model(d).map(p=>p.material),expected)
 assert.deepEqual(schedule(d).slice(1).map(row=>row[9]),rows.map(r=>r.material))
}
test('Parts reads the active BOM reference across sort, reset and an explicitly cleared grade',()=>{
 const d=fixture('base','')
 d.custom.unshift({...part('beam',0,720,60,160,0,'Beam'),uid:crypto.randomUUID(),material:'different'})
 check(d,['different',''])
 assert.equal(partRow(bill(d).reverse(),1).material,'')
 check({...d,adjustments:{}},['different','base'])
})
test('Parts edits and PHSSET replace or clear an override without losing the single-row quantity, name or rate',()=>{
 for(const grade of ['','QA-NEW','base']){
  const d=fixture('base')
  Object.values(d.adjustments)[0].qty=4
  check(d,['QA-WEB'])
  for(const next of [panel(d,0,grade),native(d,p=>{p[0].material=grade})]){
   check(next,[grade])
   const row=bill(next)[0]
   assert.equal(row.qty,4)
   assert.equal(row.name,'QA steel')
   assert.equal(row.price,125)
   assert.equal(next.custom[0].uid,d.custom[0].uid)
   assert.deepEqual(Object.keys(next.adjustments),[row.key])
  }
  check(d,['QA-WEB'])
 }
})
test('Clearing one of two matching blocks preserves the sibling project grade, including a blank base',()=>{
 const d=fixture('','QA-WEB',2)
 for(const grade of ['','QA-NEW']){
  for(const next of [panel(d,1,grade),native(d,p=>{p[1].material=grade})]){
   check(next,['QA-WEB',grade])
   assert.deepEqual(bill(next).map(r=>r.qty),[1,1])
   assert.equal(bill(next)[0].price,125)
   check(native(next,p=>{p[0].x+=120}),['QA-WEB',grade])
  }
 }
})
test('Changing a grade to a key with an existing override keeps the other project grades',()=>{
 const d=fixture('A','B')
 d.custom.push({...d.custom[0],material:'B',uid:crypto.randomUUID()})
 d.adjustments[bill(d)[1].key]={material:'C'}
 check(d,['B','C'])
 check(panel(d,1,'A'),['B','A'])
 check(native(d,p=>{p[1].material='A'}),['B','A'])
})
test('A native copy, move and erase preserve a shared BOM grade and rate',()=>{
 const d=fixture()
 const copied=native(d,p=>p.push({...p[0],uid:crypto.randomUUID(),x:800}))
 check(copied,['QA-WEB','QA-WEB'])
 assert.equal(bill(copied)[0].qty,2)
 const moved=native(copied,p=>{p[1].angle=30})
 check(moved,['QA-WEB','QA-WEB'])
 const last=native(moved,p=>p.shift())
 check(last,['QA-WEB'])
 assert.equal(bill(last)[0].price,125)
})

