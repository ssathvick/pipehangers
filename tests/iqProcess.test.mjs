import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateJob,estimate,advance,reviseIQ,parsePackage} from '../src/supportIQ.ts'
import {gradeOptions,geometry,finishCheck,changes,recordWork,openWork,releaseChecks} from '../src/iqProcess.ts'
import {reconcile,mailReference,fromText} from '../src/iqFiles.ts'
const schedule='Tag,Quantity,Kind,Mount,Hot_kgf,Travel_mm,DN,Temperature_C,Insulation_mm,Span_mm,Client_rate_N_cm\nT,3,Variable,B,500,-3,100,380,20,1000,294'
const meta={number:'91001',client:'Client',project:'Trial',due:'2027-01-15'}
const make=()=>fromText(schedule,meta)
test('Import units, tag reconciliation and mail headers do not change customer values',()=>{
 const j=make()
 assert.equal(j.lines[0].hot,500*9.80665)
 assert(Math.abs(j.lines[0].clientRate-29.4)<1e-6)
 assert.equal(reconcile(j,schedule).length,1)
 assert.equal(reconcile(j,schedule.replace('500,-3','501,-4')).length,3)
 assert.equal(j.lines[0].travel,-3)
 assert.throws(()=>fromText(schedule.replace('Hot_kgf','Hot_kgf,Hot_N'),meta),/conflicting/)
 assert.equal(mailReference('From: example\r\nMessage-ID: <same>\r\n\r\nFrom: fake').thread,'<same>')
 assert.throws(()=>mailReference('From: a'))
})
test('Boundaries, offsets, pedestal and finish review stay separate from material approval',()=>{
 assert.equal(gradeOptions(400).length,2)
 assert.equal(gradeOptions(530).length,0)
 assert.equal(gradeOptions(530.1).length,1)
 const l=make().lines[0]
 const g=geometry({...l,x:70,z:4,spec:{...l.spec,lateralLimit:2}},0,false)
 assert(Math.abs(g.offset-69.9268)<.001)
 assert.equal(g.checks.length,2)
 assert(!geometry({...l,mount:'F1'},80,false).pedestal)
 assert(geometry({...l,mount:'F1'},81,false).pedestal)
 assert.equal(finishCheck({paintMake:'One',approvedMakes:'One, Two',coat:24,minimum:25,preparation:'QA'}).length,1)
 assert.equal(finishCheck({paintMake:'one',approvedMakes:'One, Two',coat:25,minimum:25,preparation:'QA'}).length,0)
})
test('Pricing bound enforcement and special manual holds',()=>{
 const j=make()
 for(const factor of [1.39,3.01]){
  assert.throws(()=>validateJob({...j,factor}));assert.throws(()=>estimate({...j,factor}))
 }
 for(const factor of [1.4,3])assert(estimate({...j,factor}).sale>0)
 const special=validateJob({...j,lines:[{...j.lines[0],kind:'Special'}]})
 const q=estimate(special)
 assert(q.held&&q.rows[0].priceHold&&!q.sale&&!q.rows[0].parts.length)
 assert.throws(()=>advance({...special,phase:2},null,'Estimation'),/cost basis/)
})
test('Independent fallback rate proposal approval and review gates',()=>{
 const proposal={kind:'Rate proposal',card:Array(15).fill(10),due:'2026-06-12',ref:'TEST-1',detail:'Training fallback'}
 const j=make()
 assert.throws(()=>recordWork(j,proposal,'Engineering','test1'))
 const a=recordWork(j,proposal,'Purchase','test1')
 assert.throws(()=>advance({...a,phase:1},null,'Engineering','ok',true),/pending rate/)
 const approval={kind:'Rate approval',close:a.events[0].id,detail:'Test only'}
 assert.throws(()=>recordWork(a,approval,'Director','test1'))
 const b=recordWork(a,approval,'Director','test2')
 assert.equal(b.version,'TEST-1')
 assert.equal(openWork(b).length,0)
 assert(estimate(b).rows[0].priceHold)
 assert.throws(()=>recordWork(b,approval,'Director','test2'))
 assert.equal(parsePackage({format:'phs-supportiq-1',jobs:[b]}).jobs[0].events.length,0)
})
test('Negotiation, changes, release and department activity require a matching role and stage',()=>{
 let j=make()
 const task={kind:'Follow-up',owner:'Sales',detail:'Follow up',due:'2026-06-04'}
 j=recordWork(j,task,'Sales Assistant','s')
 assert.throws(()=>recordWork(j,{...task,kind:'Contracts'},'Contracts','c'))
 assert(releaseChecks(j,estimate(j)).some(x=>x.includes('open tasks')))
 j=recordWork(j,{kind:task.kind,close:j.events[0].id,detail:'done'},'Sales Assistant','s')
 j=reviseIQ({...j,phase:6,po:'Trial'},null,'Amended quantity')
 assert(!j.po&&!j.decision)
 j.lines[0].qty=4
 const diff=changes(j,estimate(j))
 assert(diff.some(r=>r[0]==='T'&&r[1].includes('qty')&&r[4]>0))
})
