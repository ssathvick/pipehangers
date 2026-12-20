import test from 'node:test'
import assert from 'node:assert/strict'
import {courseIds,courseApprovals,chooseProduct,fitProduct,customDesign,courseLayout,runCount,checkCourse} from '../src/customLesson.ts'
import {courseEdit,checkStations} from '../src/courseSync.ts'
import {buildLine,readLesson,billSignature,origins,nextEdit} from '../src/assemblyLesson.ts'
import {resizeRun} from '../src/connectedRun.ts'
import {resizeProducts} from '../src/catalogueRun.ts'
import {bill} from '../src/materials.ts'

const all=courseApprovals([])
const piece=code=>{
 const r=fitProduct(chooseProduct(code,all),all,courseIds)
 assert.ok(r.piece,code+': '+r.reason)
 return {...r.piece,uid:crypto.randomUUID()}
}
const mixed=()=>customDesign(['VS','PA10','PA10','VSG','PA4'].map(piece))
test('A custom static run uses actual rods, beams and plates at station pitch and cuts back the insulation',()=>{
 const parts=['VS','PA10','VS','PA10'].map(piece)
 let d=buildLine(parts,'Four supports',750,courseIds)
 assert.equal(d.custom.length,15)
 assert.deepEqual(d.custom.filter(p=>p.id==='beam').map(p=>p.z),[-1125,-375,375,1125])
 assert.equal(d.custom.filter(p=>p.id==='rod'&&p.label==='RA2M12').length,4)
 assert.equal(d.custom.filter(p=>p.id==='plate').length,2)
 for(let i=0;i<4;i++){
  const edit=nextEdit(origins.slice(0,i),d)
  const fit={od:d.od,insulation:d.insulation,load:d.s.load,...edit.fields}
  const {design,reason}=resizeRun(d,{od:+fit.od,insulation:+fit.insulation,load:+fit.load},courseIds)
  assert.ok(design,reason)
  design.custom.forEach(p=>p.uid??=crypto.randomUUID())
  assert.notEqual(billSignature(d),billSignature(design))
  d=readLesson(design,d.uid)
  assert.equal(d.custom.filter(p=>p.id==='demo-insulation').length,5)
 }
 assert.throws(()=>buildLine(parts,'Bad pitch',0,courseIds))
 assert.throws(()=>buildLine([...parts,piece('PA2')],'Incompatible',750,courseIds))
 assert.throws(()=>buildLine(parts,'No rods',750,new Set(['VS','PA10'])))
})
test('All 99 choices can coexist in one saved drawing and each simulator suggestion changes its bill',()=>{
 let d=customDesign([...courseIds].map(piece))
 assert.equal(courseIds.size,99)
 assert.equal(bill(d).reduce((n,r)=>n+r.qty,0),99)
 assert.equal(d.custom.filter(p=>p.training.rev).length,22)
 const ids=d.custom.map(p=>p.uid)
 checkCourse(d,all,courseIds)
 for(const source of origins){
  const before=billSignature(d)
  const edit=courseEdit(d,'*',source,all,courseIds)
  assert.ok(edit,source)
  const [k]=Object.keys(edit.fields)
  d=resizeProducts(d,'*',{...d.custom[0].training.demand.fit,[k]:+edit.fields[k]},all,courseIds,[k])
  d=readLesson(JSON.parse(JSON.stringify(d)),d.uid)
  assert.notEqual(billSignature(d),before)
  assert.deepEqual(d.custom.map(p=>p.uid),ids)
  checkCourse(d,all,courseIds)
 }
})
test('Aligned horizontal segments meet end to end. A vertical station is separated.',()=>{
 const d=mixed(),p=courseLayout(d.custom)
 assert.equal(runCount(p),2)
 assert.ok(p.every(i=>i.segment>0&&Number.isFinite(i.x+i.y+i.z)))
 assert.equal(p[1].z+p[1].segment/2,p[2].z-p[2].segment/2)
 assert.equal(bill(d).find(r=>r.label===p[1].label).qty,2)
 const before=billSignature(d)
 const next=resizeProducts(d,p[1].uid,{od:168.3,insulation:0,load:2},all,courseIds)
 assert.equal(runCount(next.custom),3)
 assert.equal(next.custom[1].label,'PA10-150')
 assert.deepEqual(next.custom[2],d.custom[2])
 assert.equal(bill(next).length,bill(d).length+1)
 assert.throws(()=>resizeProducts(d,'*',{od:114.3,insulation:0,load:249},all,courseIds))
 assert.equal(before,billSignature(d))
})
test('Sample data never replaces a workspace family or escapes its demo. Changed assemblies are held.',()=>{
 const d=mixed(),workspace=[{...all.find(a=>a.family==='VSG'),code:'Local test',limit:.5}]
 assert.equal(courseApprovals(workspace).filter(r=>r.family==='VSG').length,1)
 assert.equal(workspace.length,1)
 assert.throws(()=>checkCourse(d,courseApprovals(workspace),courseIds))
 assert.throws(()=>checkCourse(d,all,new Set(['VS'])))
 assert.throws(()=>readLesson({...d,stage:'Issued'}))
 assert.throws(()=>readLesson({...d,custom:[d.custom[0],d.custom[0]]}))
 assert.throws(()=>readLesson({...d,adjustments:{a:{qty:2}}}))
})
test('Each station needs three distinct host results with matching size, contact and stable identities',()=>{
 const d=mixed()
 const hosts=d.custom.flatMap(p=>['Plant','E3D','Smart'].map(Name=>{
  const {code,fit}=p.training.demand
  return {Name,Target:p.uid,Family:code,Session:'session',Pipe:'pipe',Saves:1,Ids:[p.uid],Uids:[p.uid],Sizes:[p.label],Joints:1,Gap:0,Allowance:.01,OD:fit.od,Load:fit.load,Insulation:fit.insulation,Triangles:1}
 }))
 checkStations(d,hosts)
 for(const patch of [{Name:'Smart'},{Session:'different'},{Pipe:'moved'},{Joints:0},{Load:77},{Sizes:['stale']},{Gap:10},{Triangles:0}]){
  const wrong=structuredClone(hosts);Object.assign(wrong[0],patch)
  assert.throws(()=>checkStations(d,wrong,hosts))
 }
 assert.throws(()=>checkStations(d,hosts.slice(1)))
})
