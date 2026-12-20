import {test} from 'node:test'
import assert from 'node:assert/strict'
import {priceReply,reviewCells,approveReturn,fieldsFor} from '../src/iqReturn.ts'
import {estimate,validateJob,parsePackage} from '../src/supportIQ.ts'
import {engineeringReply} from '../src/iqCase.ts'
import layout from '../src/iqReturnLayout.json' with {type:'json'}

// All values synthetic. Exercise the workbook contract without a private estimate or master.
function fixture(){
 const item=layout.cases.find(c=>c.id==='P03'),job=validateJob({number:item.job,client:'QA',project:'Test',phase:4,
  lines:[{tag:item.tag,qty:1,mount:'B',kind:'Variable',dn:250,hot:9700,ins:0,temp:100,span:2000,travel:54.5}]})
 const l=job.lines[0]
 l.evidence={job:item.job,basis:{...l},ref:'Test only',missing:true}
 const store={format:'phs-supportiq-1',jobs:[job]}
 const sheets=new Map(['Register','Decisions','Source data',...Object.keys(layout.inputs)].map(k=>[k,new Map()]))
 const set=(t,k,v)=>sheets.get(t).set(k,{value:String(v),formula:''})
 const at=(t,k,expected)=>{
  const raw=sheets.get(t).get(k)?.value??''
  if(expected!=null&&raw!==expected)throw Error('Template changed')
  return raw
 }
 for(const [i,c] of layout.cases.entries()){
  for(const tab of ['Register','Decisions','Source data']){
   const r=i+(tab==='Register'?11:7)
   set(tab,'B'+r,c.id);set(tab,'C'+r,c.job);set(tab,'D'+r,c.tag)
  }
  set(c.tab,c.tab==='Load cases'?'B'+(c.first===50?47:c.first-2):c.col+'6',c.label)
  for(const [n,label,unit] of fieldsFor(c)){
   set(c.tab,'B'+n,label);set(c.tab,'C'+n,unit)
  }
 }
 const code=estimate(job).rows[0].code
 const row=layout.cases.indexOf(item)+7
 for(const [k,v] of Object.entries({E:1,G:'B',H:code,I:l.dn,J:l.temp,K:0,L:l.travel,M:0,O:'N',P:l.hot,W:l.span,X:0}))set('Source data',k+row,v)
 for(const [k,v] of Object.entries({E:'Maker',F:'Test R1',G:'Checker',H:44500,I:'Confirm'}))set('Decisions',k+row,v)
 for(const [k,v] of Object.entries({11:'Dummy R1',12:code,13:'INR',14:'Purchase cost',15:44000,16:'Until superseded',17:500,18:'QA',19:12,20:15,21:40,22:0,23:'QA',26:'QA',27:'QA'}))set(item.tab,item.col+k,v)
 const read=()=>reviewCells({sheets,at,digest:'a'.repeat(64)},store)
 return {read,store,set,row}
}
test('Returns require exact sheet identifiers, units, signed decisions and matching enquiries',()=>{
 const {read,set,row}=fixture()
 const result=()=>read().results.find(r=>r.item.id==='P03')
 assert.ok(result().reply,result().message)
 set('Decisions','I'+row,'Need client');assert.match(result().message,/Need client/)
 set('Decisions','I'+row,'Correct');assert.match(result().message,/reason/)
 set('Decisions','J'+row,'QA only');set('VS4 pricing','F17',-80);assert.match(result().message,/F17/)
 set('VS4 pricing','F17',500);set('Source data','P'+row,11);assert.match(result().message,/Source data/)
 set('VS4 pricing','C17','USD');assert.throws(read,/Template/)
})
test('Approval is local, recalculates unit costs, reopens a revision and never travels in a file',()=>{
 const {store,read}=fixture(),batch=read()
 const initial=JSON.stringify(store)
 assert.throws(()=>approveReturn(store,batch,'','maker'),/approver/)
 assert.throws(()=>approveReturn({...store},batch,'','Director'),/changed/)
 const after=approveReturn(store,batch,'','Director')
 assert.equal(JSON.stringify(store),initial)
 assert.equal(after.jobs[0].rev,1);assert.equal(after.jobs[0].phase,1)
 const quote=estimate(after.jobs[0]).rows[0]
 assert.equal(quote.unit,567);assert.equal(quote.priceHold,false)
 assert.equal(parsePackage(after).jobs[0].lines[0].reply,undefined)
 assert.equal(parsePackage(after,true).jobs[0].lines[0].reply.approver,'Director')
})
test('Tag 557 requires independent totals, compatible tare and no duplicated extras',()=>{
 const v={15:'Direct VS4 unit',16:'VS4-22-B',19:3,20:1,23:4,24:2,26:100,27:0,28:25,29:6,31:131,33:5,34:12}
 const verify=patch=>priceReply('P05',v[16],5,{...v,...patch})
 assert.equal(verify({}).reduce((a,b)=>a+b),131)
 for(const patch of [{27:7,31:138},{31:130},{33:10},{34:2},{16:'VS4-21-B'}])assert.throws(()=>verify(patch))
 assert.equal(verify({15:'VS3 plus extras',27:7,31:138})[12],7)
})
test('Do not generate a matched pair for unequal forces, bad node totals or incompatible rates',()=>{
 const v={50:2,54:6000,55:6534,56:10000,57:3000,58:3267,59:5000,60:3000,61:3267,62:5000,63:'VS2-15-B / 26.7 N/mm'}
 const verify=p=>engineeringReply('D06',{includeTare:true},{span:2300,rto:450,travel:10},{...v,...p})
 assert.equal(verify({}).qty,2)
 for(const p of [{57:3010,60:2990},{55:7000},{63:'VS2-15-B / 15 N/mm'}])assert.throws(()=>verify(p))
})
