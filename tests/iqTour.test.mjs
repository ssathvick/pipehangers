import test from 'node:test'
import assert from 'node:assert/strict'
import {planFor,cases,rolePages,isCase} from '../src/iqTourPlan.ts'
import {roles,eventRoles} from '../src/iqProcess.ts'
import {trainingRows} from '../src/iqTraining.ts'
import {guides} from '../src/iqWorkbenchPlan.ts'
test('Workbench lessons cover all five phases, both modes and delegated reviewers without losing prior credits',()=>{
 for(const job of Object.keys(cases))for(const role of roles)for(const mode of ['mine','team'])for(const route of ['Sales Manager','Director']){
  const steps=planFor(job,role,mode,route)
  const desk=steps.filter(t=>t.panel!=null)
  assert.deepEqual([...new Set(desk.map(t=>t.panel))],[0,1,2,3,4,5])
  assert.equal(desk.filter(t=>t.check).length,2)
  for(const t of desk){
   assert.equal(t.topic,guides[t.panel])
   assert.equal(t.target,t.id)
   if(t.check)assert.ok(t.check.choices[t.check.correct])
  }
  const allowed=new Set(['Sales Manager','Director'].flatMap(r=>planFor(job,role,mode,r).map(s=>s.id)))
  assert(allowed.size<=64)
  assert([...allowed].every(key=>key.length<=48))
  const old=steps.filter(s=>s.panel==null).map(s=>s.id)
  const mark={job,mode,role,status:'finished',id:'quiz',completed:old}
  const data={marks:[mark],roles:[role],routes:{[job]:route}}
  const row=()=>trainingRows(data).find(x=>x.job===job&&x.mode===mode)
  assert.equal(row().done,old.length)
  assert.equal(row().pending,desk.length)
  assert.equal(row().next.id,'wb-mail')
  mark.completed=steps.map(s=>s.id)
  assert.equal(row().status,'Complete')
 }
})

test('All SupportIQ accounts have an enquiry path and a role help page',()=>{
 assert.deepEqual(Object.keys(rolePages).sort(),[...roles].sort())
 assert.equal(isCase('90001'),false)
 for(const id of Object.keys(cases)){
  const reviewer=id==='22925'?'Director':'Sales Manager'
  const full=planFor(id,'Engineering','team',reviewer)
  assert.deepEqual(full.flatMap(s=>s.phase==null?[]:[s.phase]),[0,1,2,3,4,5,6,7])
  assert.equal(new Set(full.map(s=>s.id)).size,full.length)
  assert.equal(full.some(s=>s.id==='return'),id==='23495')
  assert.equal(full.some(s=>s.id==='upload'),id!=='23924')
  assert.equal(full.some(s=>s.id==='Rate proposal'),id==='23924')
  for(const s of full)if(s.activity)assert.ok(eventRoles(s.activity).includes(s.by))
  for(const role of roles){
   const mine=planFor(id,role,'mine',reviewer)
   assert.equal(mine[0].id,'room')
   assert.equal(mine.at(-1).id,'quiz')
   assert.ok(mine.some(s=>s.by===role))
   assert.ok(mine.every(s=>!s.by||s.by===role||s.watch.includes(role)))
   assert.deepEqual(planFor(id,role,'team',reviewer),full)
  }
 }
})
test('Commercial steps follow current delegation and separate pricing from rate approval',()=>{
 for(const route of ['Director','Sales Manager']){
  const plan=planFor('23924','Engineering','team',route)
  assert.equal(plan.find(s=>s.phase===3).by,route)
  assert.equal(plan.find(s=>s.id==='Rate approval').by,'Director')
  assert.equal(planFor('23495','Engineering','team',route).find(s=>s.id==='return').by,route)
 }
 assert.deepEqual(planFor(undefined,'Planning','mine','Director').map(x=>x.id),['room','load','select'])
})
