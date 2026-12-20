import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,estimate,parsePackage,reviseIQ} from '../src/supportIQ.ts'
import {deskAction,orderCheck,parseOrder,orderForm} from '../src/iqDesk.ts'
import {openWork,recordWork,phsHolds} from '../src/iqProcess.ts'
import {projectPages,findHistory,itemHeader,readItems} from '../src/iqProjectPack.ts'
import {sheets} from '../src/iqFiles.ts'
import {analyseSource,proposal,readEmail} from '../src/iqIntake.ts'
import {selectedZip,validateKit} from '../src/iqValidation.ts'
import {strToU8,zipSync} from 'fflate'
const line={tag:'T-05',qty:2,hot:4500,span:1400,travel:5,dn:80,ins:10,temp:120,kind:'Variable',mount:'B'}
const demo=()=>parsePackage({format:'phs-supportiq-1',jobs:[{number:'22925',client:'Test',project:'Demo',process:{delivery:'12 weeks',warranty:'24 months'},lines:[line]}]})
test('A conflicting customer item must stay unpriced in all draft schedules',()=>{
 const j=demo().jobs[0],q=estimate(j)
 j.customerItems=readItems([itemHeader,['1','AB-1','Spring (T-15)','Spring (T-05)','', '2','Unit','PCE']],'bid.xlsx')
 const forms=projectPages(j,q)
 assert.match(forms['Item cross-check'][1][5],/Conflicting/)
 assert.equal(forms['Customer price form'][1][4],'')
 assert.equal(forms['Item price list'][1][4],'')
 assert.equal(sheets(j,q)['Price schedule'][1][2],'')
 assert.equal(sheets(j,q)['Price schedule'].at(-1)[3],'HELD')
})
test('Reader suggests a deadline without deciding conflicting dates and rejects ambiguous units',async()=>{
 const msg=new File(['Subject: Enquiry 23924\r\nFrom: sender@example.test\r\nMessage-ID: <t@example.test>\r\n\r\nDue 03-06-2027\nDeadline 04/06/2027\nTest pressure and inspection'], 'message.eml')
 const email=await readEmail(msg)
 assert.equal(email.contact,'sender@example.test')
 const res=analyseSource(email.subject+'\n'+email.body)
 assert.deepEqual(res.dates,['2027-06-03','2027-06-04'])
 assert.deepEqual(res.numbers,['23924'])
 const meta={client:'Test',project:'Demo',number:'22222'}
 const body='Page 1\nTag Quantity Kind Mount Hot_kN Travel_mm DN Temperature_C Insulation_mm Span_mm\nTT 2 Variable B 3.5 -4 90 175 20 900'
 assert.equal(proposal(body,meta).lines[0].hot,3500)
 assert.throws(()=>proposal(body.replace('Hot_kN','Hot_kN Hot_N'),meta),/conflicting units/)
})
test('Accuracy kit reads selected data only and rejects missing sheets and expansion limits',()=>{
 const b=zipSync({'run.js':strToU8('throw Error()'),'tables.json':strToU8('{}')})
 assert.throws(()=>validateKit(b),/Missing golden/)
 assert.throws(()=>selectedZip(b,()=>true,1),/oversized/)
})
test('PO comparison binds the exact revision, handles missing and extra lines and blocks handover',()=>{
 let w=demo(),j=w.jobs[0]
 Object.assign(j,{phase:7,po:'PO-1',wo:'WORK-1'})
 const q=estimate(j),rows=orderForm(j,q).map(r=>r.map(String)),order=parseOrder(rows)
 assert.equal(orderCheck(j,q,order).rows.length,1)
 assert.throws(()=>orderCheck(j,q,{...order,offer:'stale'}),/revision/)
 assert.throws(()=>orderCheck(j,q,parseOrder([...rows,rows[1]])),/Duplicate/)
 const changed=structuredClone(order)
 changed.items[0].qty++;changed.items[0].unit+=1;changed.warranty='30 months'
 changed.items.push({tag:'ADD',qty:1,unit:200})
 assert.equal(orderCheck(j,q,changed).rows.length-1,5)
 const input={kind:'compare',order:changed,file:'demo.csv',owner:'Buyer',due:'2027-04-01'}
 assert.throws(()=>deskAction(w,j.number,input,'Director','Director'),/assigned/)
 w=deskAction(w,j.number,input,'Contracts','Contracts').store
 j=w.jobs[0]
 assert.equal(w.desk.orders[0].issues,5)
 assert.throws(()=>advance(j,undefined,'Operations','Training only'),/discrepancies/)
 const e=openWork(j)[0]
 j=recordWork(j,{kind:'PO discrepancy',close:e.id,detail:'Training correction'},'Contracts','Contracts')
 w.jobs[0]=j
 const milestone=step=>({kind:'milestone',reference:'GAD-R1',owner:'Tester',due:'2027-01-01',note:'Training',step})
 assert.throws(()=>deskAction(w,j.number,milestone('Drawing review accepted'),'Engineering','Engineer'),/sequence/)
 for(const [step,role] of [['Drawing submitted','Engineering'],['Comments received','Engineering'],['Drawing revised','Engineering'],['Drawing review accepted','Engineering'],['Planning checked','Planning'],['Contract checked','Contracts']]){
  w=deskAction(w,j.number,{...milestone(step),reference:step},role,role).store
 }
 assert.equal(w.desk.tracking.length,6)
 assert.equal(advance(w.jobs[0],undefined,'Operations','Training only').phase,8)
 const revised=reviseIQ(w.jobs[0],undefined,'Amend')
 assert.throws(()=>orderCheck(revised,q,order),/revision/)
 assert.equal(parsePackage(w).desk,undefined)
 assert.deepEqual(parsePackage(w,true).desk,w.desk)
})
test('Customer schedules keep PHS cases visible, include manual clauses and never include internal costs',()=>{
 const w=demo(),j=w.jobs[0],q=estimate(j)
 j.process.template='TBWES'
 j.clauseRegister=[{tag:'All',document:'Drawing 123',clause:'3.1',requirement:'Check',proposal:'Recheck',status:'Deviation'}]
 const s=projectPages(j,q)
 assert.equal(s['6498 deviation register'][1][1],'3.1')
 assert.ok(s['N11PJCS24 painting and ITP'])
 assert.ok(s['Submission register'].some(r=>String(r[1]).includes('original cases')))
 assert.equal(phsHolds(j,q).length,9)
 assert.equal(findHistory(w,'Drawing 123').length,2)
 assert.ok(!s.Internal)
})
