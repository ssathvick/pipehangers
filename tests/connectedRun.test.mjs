import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDesign,part} from '../src/drawing.ts'
import {example,resolve,occurrence,sameSize} from '../src/training.ts'
import {designSchema} from '../src/schema.ts'
import {bill} from '../src/materials.ts'
import {resizeRun} from '../src/connectedRun.ts'

const ids=new Set(['VS','PA10','RA2'])
const base={od:114.3,insulation:0,load:2},larger={od:168.3,insulation:25,load:5}
function setup(){
 const d=makeDesign()
 Object.assign(d.s,{temp:'20',move:'0',load:'2',series:'Standard'})
 d.custom=[part('pipe',820,114.3,114.3,1620)]
 for(const z of [-560,0,560]){
  const q=example(z?'PA10':'VS',[])
  if(!z)q.c.factors.x=0
  const body=occurrence(q,resolve(q,[],ids).pick)
  const station=[part('beam',-32,390,64,135),body,part('rod',120,12,240,12,0,'RA2M12')]
  if(!z)station.push(part('plate',245,44,8,44))
  d.custom.push(...station.map(p=>({...p,z})))
 }
 d.custom.forEach(p=>p.uid=crypto.randomUUID())
 return d
}
const close=(n,m)=>assert.ok(Math.abs(n-m)<.00002,n+' vs '+m)
test('Rebuild a static run from pipe centre and station datums, including a hollow insulation BOM',()=>{
 const d=setup(),original=structuredClone(d)
 const {design,reason}=resizeRun(d,larger,ids)
 assert.ok(design,reason)
 assert.deepEqual(d,original)
 const copy=designSchema.parse(JSON.parse(JSON.stringify(design)))
 const p=copy.custom
 assert.equal(p.length,15)
 assert.deepEqual(p.slice(0,11).map(x=>x.uid),d.custom.map(x=>x.uid))
 assert.equal(p[0].width,168.3)
 assert.equal(copy.s.nb,'150')
 assert.equal(copy.s.load,'5')
 assert.equal(copy.s.insulation,'25')
 assert.ok(p.every(x=>sameSize(x,[],ids)))
 assert.deepEqual(p.filter(x=>x.training).map(x=>x.label),['PA10-150','VS1-16-A','PA10-150'])
 for(const r of p.filter(x=>x.id==='rod')){
  assert.equal(r.label,'RA2M16')
  close(r.y-r.height/2,0)
  close(r.height,r.z?560.85221:122.30859)
  if(!r.z)close(p.find(x=>x.id==='plate').y-4,r.height)
 }
 const sections=p.filter(x=>x.id==='demo-insulation')
 assert.deepEqual(sections.map(x=>x.depth),[212.21,417.035,417.035,212.21])
 assert.ok(sections.every(x=>x.innerOD===168.3&&x.width===218.3))
 assert.equal(bill(copy).length,9)
 assert.equal(bill(copy).reduce((n,b)=>n+b.qty,0),15)
 assert.deepEqual(bill(resizeRun(copy,larger,ids).design),bill(copy))
 const restored=resizeRun(copy,base,ids).design
 assert.equal(bill(restored).length,7)
 assert.equal(restored.custom.length,11)
 assert.ok(restored.custom.filter(x=>x.id==='rod').every(x=>x.thread===12))
 sections[0].innerOD=300
 assert.equal(designSchema.safeParse(copy).success,false)
})
test('Each station uses its own thread. Thickness changes keep seats bare.',()=>{
 const next=resizeRun(setup(),{...larger,load:2},ids).design
 assert.deepEqual(next.custom.filter(p=>p.id==='rod').map(p=>p.width),[16,12,16])
 const again=resizeRun(next,{...larger,load:2,insulation:50},ids).design
 assert.ok(again.custom.filter(p=>p.training).every(p=>p.training.demand.fit.insulation===0))
 assert.equal(again.custom.at(-1).width,268.3)
 assert.equal(again.custom.length,15)
})
test('No partial update for overload, invalid OD, unavailable rods, unsupported seats or clashes',()=>{
 const d=setup()
 for(const change of [{load:30},{od:141.3},{od:151},{load:0},{insulation:-1},{insulation:200.01}]){
  const r=resizeRun(d,{...larger,...change},ids)
  assert.ok(!r.design&&r.reason)
 }
 assert.ok(!resizeRun(d,larger,new Set(['PA10','VS'])).design)
 for(const update of [d=>d.custom[0].depth=1100,d=>d.custom[1].y=600,d=>d.custom[3].x=5,
  d=>d.custom[3].angle=15,d=>d.s.move='10',d=>d.adjustments={test:{qty:11}}]){
  const x=setup();update(x)
  assert.ok(!resizeRun(x,larger,ids).design, String(update))
 }
})
