import test from 'node:test'
import assert from 'node:assert/strict'
import {models,newDrawing,example,resolve,resolveFit,familyIds,sameSize} from '../src/training.ts'
import {resizeProducts,validateProducts} from '../src/catalogueRun.ts'
import {bill} from '../src/materials.ts'
import {designSchema} from '../src/schema.ts'
import {bareSeat} from '../src/demoFit.ts'

const ids=new Set(Object.keys(models))
const approvals=[...familyIds].map(family=>({
 kind:'family',family,code:'F22 '+family+' TEST #1',imported:true,rev:2,nb:100,od:114.3,axis:'Vertical',service:'Exercise',
 low:-10,high:55,limit:5,minLoad:1,item:'EXAMPLE',dims:[400,320,350,114.3,950,family==='TR'?30:0,+(family==='STRUT-RISER'),22]
}))
function setup(k){
 const q=example(k,approvals)
 const d=newDrawing(q,resolve(q,approvals,ids).pick)
 d.uid=crypto.randomUUID();d.custom[0].uid=crypto.randomUUID()
 return d
}
test('All 99 demo fits prefer exact rows, survive reload and revert without a simulated rating',()=>{
 let total=0
 for(const k of ids){
  const d=setup(k),p=d.custom[0],q=p.training.demand
  let prior=d
  for(const [od,insulation] of [[168.3,25],[219.1,50],[88.9,80],[114.3,0],[141.3,40]]){
   const fit={od,insulation,load:q.fit.load}
   const exact=resolve({...q,fit},approvals,ids).pick
   const v=resizeProducts(prior,p.uid,fit,approvals,ids)
   const saved=designSchema.parse(JSON.parse(JSON.stringify(v)))
   validateProducts(saved,approvals,ids)
   const [part]=saved.custom
   assert.equal(part.uid,p.uid)
   assert.deepEqual(part.training.demand.fit,fit)
   assert.equal(!!part.training.reference,!exact,k)
   const row=bill(saved)[0]
   assert(row.dimensions.includes('OD '+od+' mm · '+insulation+' mm insulation'))
   if(!exact){
    const sim=resolveFit({...q,fit},approvals,ids)
    assert.equal(sim.pick.limit,undefined)
    assert.match(row.label,/^SIM FIT · /)
    assert(row.dimensions.includes('Ø '+(+(od+(bareSeat(k)?0:2*insulation)).toFixed(2))+' mm'))
    assert(!sameSize({...part,label:p.label},approvals,ids))
    if(familyIds.has(k))assert(!sameSize(part,[],ids))
    total++
   }else assert.equal(row.label,exact.label)
   prior=saved
  }
  const back=resizeProducts(prior,p.uid,q.fit,approvals,ids)
  assert.equal(back.custom[0].label,p.label)
  assert.equal(back.custom[0].training.reference,undefined)
 }
 assert(total>0)
})
test('Bulk diameter and insulation retain mixed loads and respect held inputs',()=>{
 const d=setup('HS');d.custom.push(setup('VSH').custom[0])
 const v=resizeProducts(d,'*',{od:215.5,insulation:0,load:0},approvals,ids,['od'])
 const w=resizeProducts(v,'*',{od:0,insulation:65,load:0},approvals,ids,['insulation'])
 assert.deepEqual(w.custom.map(p=>p.training.demand.fit),[2,100].map(load=>({od:215.5,insulation:65,load})))
 const p=w.custom[0],q=p.training.demand
 for(const patch of [{load:6},{load:0},{od:1221},{od:NaN},{insulation:-1},{insulation:201},{od:33.111}]){
  assert.throws(()=>resizeProducts(w,p.uid,{...q.fit,...patch},approvals,ids))
 }
 assert.throws(()=>validateProducts(w,approvals.map(a=>({...a,rev:3})),ids))
 assert.throws(()=>validateProducts(w,approvals,new Set(['VSH'])))
 assert(!resolveFit({...q,c:{...q.c,temp:601}},approvals,ids).pick)
})

