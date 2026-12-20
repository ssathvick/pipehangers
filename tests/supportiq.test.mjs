import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,estimate,parsePackage,requiredRole,reviseIQ,validateJob} from '../src/supportIQ.ts'
import {fromText,example,issuePack,sheets} from '../src/iqFiles.ts'
import {toCSV} from '../src/register.ts'
import {designSchema} from '../src/schema.ts'
const sample=()=>fromText(toCSV(example),{number:'90001',client:'Test',project:'Example',due:'2027-04-05',margin:10,reserve:15})
test('Independent project reserve at both ends changes the selection and flags manual failures',()=>{
 const j=sample(),l=j.lines[0]
 assert.equal(estimate(j).rows[0].code,'VS2-13-F')
 const r=estimate({...j,reserve:0,margin:0}).rows[0]
 assert.equal(r.code,'VS1-13-F')
 assert.equal(estimate(j).rows[0].parts[0].qty,2)
 assert.ok(designSchema.safeParse(r.design).success)
 const held=estimate({...j,lines:[{...l,pick:r.code}]}).rows[0]
 assert(!held.design);assert.equal(held.parts.length,0)
 assert(estimate({...j,lines:[{...l,hydro:-1}]}).held)
 assert(estimate({...j,lines:[{...l,refSize:'SPL special'}]}).held)
 assert(estimate({...j,lines:[{...l,mount:'G'}]}).held)
 assert.throws(()=>validateJob({...j,lines:[l,l]}))
 assert.throws(()=>validateJob({...j,lines:[{...l,qty:-1}]}))
})
test('Extras pass through, quantity and unit rounding are applied before separate charges',()=>{
 const j=sample(),q=estimate(j)
 const q2=estimate({...j,freight:111,packing:49,testing:50,limit:q.sale+200})
 assert.equal(q2.sale-q.sale,210)
 assert.equal(q.contribution,q2.contribution)
 assert.equal(q2.route,'Director')
 assert(q2.rows.every(r=>r.price%10===0))
 assert.equal(sheets(j,q).Technical.length,2)
})
test('Sign-offs require routing, clarification, disposition and revision review',async()=>{
 let j=sample()
 assert.throws(()=>advance(j,null,'Director'))
 j=advance(j,null,'Sales')
 assert.throws(()=>advance({...j,questions:[{ask:'Grade?',reply:''}]},null,'Engineering','ok',true))
 assert.throws(()=>advance(j,null,'Engineering','ok',false))
 await assert.rejects(issuePack(j,estimate(j)))
 j=advance(j,null,'Engineering','Review holds',true)
 j=advance(j,null,'Estimation')
 assert.throws(()=>advance(j,null,'Director','approval',true))
 j=advance(j,null,requiredRole(j,estimate(j)),'Reviewed',true)
 assert.throws(()=>advance(j,null,'Sales','',true),/blocked/)
 await assert.rejects(issuePack(j,estimate(j)),/blocked/)
 j=advance(j,null,'Sales','',true,true)
 for(const value of ['PO-1','WO-1','GAD and planning'])j=advance(j,null,requiredRole(j,estimate(j)),value,true)
 assert.equal(j.phase,8);assert.equal(j.log.length,8)
 const revised=reviseIQ(j,null,'Revise material')
 assert.equal(revised.phase,1);assert.equal(revised.decision,'');assert.equal(revised.wo,'')
 assert.equal(revised.history[0].wo,'WO-1')
 assert.equal(parsePackage({format:'phs-supportiq-1',jobs:[j]}).jobs[0].phase,0)
 await assert.rejects(issuePack(revised,estimate(revised)))
})
test('Reject malformed imports and preserve signed travel, load and quantities',()=>{
 assert.throws(()=>fromText('Tag,Unit\nT-1,N',{}))
 const j=sample();assert.equal(j.lines[0].travel,3.737)
 assert.equal(estimate(j).quantity,2)
 assert.throws(()=>parsePackage({format:'phs-supportiq-1',jobs:[j,j]}))
})


test('A replacement F1 is held when its installed dimension cannot fit, independent of cost',()=>{
 const j=validateJob({number:'90011',client:'Test',project:'Fit review',lines:[
  {tag:'X',qty:1,kind:'Variable',mount:'F1',dn:100,span:360,temp:225,ins:50,refSize:'VS2-16',hot:3900,travel:-18,pick:'VS3-15-F'}
 ]})
 const r=estimate(j).rows[0]
 assert.equal(r.code,'VS3-15-F')
 assert(r.fitHold&&r.issues.some(s=>s.includes('Height hold')))
 assert(!r.design)
 assert.equal(sheets(j,estimate(j)).Technical[1].at(-1),'HOLD')
})
test('Source-bound estimates require the exact inputs, controls, rate and candidate',()=>{
 const costs=Array(15).fill(0)
 costs[0]=500;costs[3]=100;costs[13]=100
 const j=validateJob({number:'90012',client:'Test',project:'Repricing',lines:[
  {tag:'X',qty:1,kind:'Variable',mount:'F1',dn:100,span:360,temp:225,ins:50,refSize:'VS2-16',hot:3900,travel:-18,pick:'VS3-15-F',costs,control:700}
 ]})
 const l=j.lines[0],basis=Object.fromEntries(Object.entries(l).filter(([,v])=>typeof v!=='object'))
 const calc={code:l.pick,components:costs.map((v,i)=>i===0?600:v),control:800,baseline:700,height:661-(3900-18*13.3-2248)/13.3,rodLength:0,mass:0,minimum:661,rate:13.3,bolt:'M20',rateRow:3,entryRow:14}
 const use=(change={},patch={})=>estimate(validateJob({...j,lines:[{...l,evidence:{ref:'Test only',job:j.number,basis,calc:{...calc,...patch}},...change}]})).rows[0]
 assert.equal(use().unit,800)
 assert(use().fitHold)
 assert(!use({span:400}).calc)
 assert(!use({edited:true}).calc)
 assert(!use({pick:'VS3-16-F'}).calc)
 for(const patch of [{control:805},{baseline:703},{rate:13.4},{bolt:'M16'},{height:400}])assert(!use({},patch).calc)
})
test('Foot studies require the reviewed configuration and isolate the stool from the BOM',()=>{
 const j=validateJob({number:'90013',client:'Test',project:'Unit only',lines:[
  {tag:'X',qty:1,kind:'Constant',mount:'HFMT',dn:500,span:678,rto:650,temp:380,ins:200,hot:21000,travel:-75,refSize:'CE-17'}
 ]})
 const l=j.lines[0]
 assert(!estimate(j).rows[0].design)
 const evidence={ref:'Demo',job:j.number,basis:{...l},foot:true}
 const d=estimate({...j,lines:[{...l,evidence}]}).rows[0].design
 assert.equal(d?.custom[0].id,'HFMT')
 assert.deepEqual(d.custom.map(p=>p.id),['HFMT','plate','pipe'])
 assert(designSchema.safeParse(d).success)
 assert(!estimate({...j,lines:[{...l,evidence,rto:605}]}).rows[0].design)
 assert(!estimate({...j,reserve:40,lines:[{...l,evidence}]}).rows[0].design)
})
