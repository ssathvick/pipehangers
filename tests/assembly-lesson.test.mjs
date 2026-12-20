import test from 'node:test'
import assert from 'node:assert/strict'
import {buildLesson,buildStep,readLesson,billSignature,changes,nextEdit,lessonIds,origins} from '../src/assemblyLesson.ts'
import {lessonStore,matches} from '../src/lessonStore.ts'
import {resizeRun} from '../src/connectedRun.ts'
import {bill} from '../src/materials.ts'
import {runLayout} from '../src/runLayout.ts'

function storage(){
 const data=new Map()
 return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
}
function next(d,done){
 const {source,fields}=nextEdit(done,d)
 const f={od:d.od,insulation:d.insulation,load:d.s.load,...fields}
 const {design,reason}=resizeRun(d,{od:+f.od,load:+f.load,insulation:+f.insulation},lessonIds)
 assert.ok(design,reason)
 design.custom.forEach(p=>p.uid??=crypto.randomUUID())
 return {source,design:readLesson(design,d.uid)}
}
test('Assembly lesson builds three distinct support stations and groups identical items only',()=>{
 const d=buildLesson()
 assert.deepEqual([0,1,2,3].map(n=>buildStep(d,n).custom.length),[1,5,8,11])
 assert.equal(runLayout(d).stations.length,3)
 assert.equal(bill(d).length,7)
 assert.equal(bill(d).find(r=>r.label==='PA10-100').qty,2)
 assert.deepEqual(bill(d).filter(r=>r.label==='RA2M12').map(r=>r.qty),[2,1])
 assert.throws(()=>readLesson(buildStep(d,2)))
 assert.throws(()=>readLesson(d,crypto.randomUUID()))
 assert.throws(()=>readLesson({...d,tag:'other'}))
 assert.throws(()=>buildLesson(new Set(['VS','RA2'])))
})
test('Draw → CAD → simulators → Draw reopens the same saved drawing with a changed bill at every step',async()=>{
 const repo=lessonStore('workbook','',storage(),()=>assert.fail('Unexpected cloud request'))
 const first=await repo.request('',false,'POST',buildLesson())
 let current=first
 const stable=first.design.custom.map(p=>p.uid),done=[]
 for(const name of origins){
  repo.remember(current,false,done)
  const reopened=await repo.request(first.id,false,'GET')
  assert.ok(matches(reopened,repo.progress(false,first.id)))
  const {source,design}=next(reopened.design,done)
  assert.equal(source,name)
  assert.deepEqual(design.custom.slice(0,11).map(p=>p.uid),stable)
  assert.equal(runLayout(design).lag.length,4)
  const delta=changes(bill(reopened.design),bill(design))
  assert.ok(delta.added.length&&delta.removed.length)
  assert.notEqual(billSignature(design),billSignature(reopened.design))
  current=await repo.request(first.id,false,'PUT',design,reopened.revision,first.design.uid)
  assert.equal(matches(current,repo.progress(false,first.id)),false)
  done.push(name)
 }
 repo.remember(current,false,done)
 const v=await repo.request(first.id,false,'GET')
 assert.equal(v.revision,5)
 assert.ok(matches(v,repo.progress(false,v.id)))
 assert.equal(v.design.od,114.3);assert.equal(v.design.insulation,50);assert.equal(v.design.s.load,'2')
 assert.equal(nextEdit(done,v.design),undefined)
 assert.equal(bill(v.design).length,9)
 await assert.rejects(repo.request(v.id,false,'PUT',first.design,1,first.design.uid))
 assert.equal((await repo.request(v.id,false,'GET')).revision,5)
})
test('Tab practice is isolated by workspace, account and storage and cannot open cloud records as guest',async()=>{
 const tab=storage(),remote=()=>assert.fail('Unexpected cloud call')
 assert.throws(()=>lessonStore('','',tab,remote))
 const guest=lessonStore('workbook','',tab,remote)
 const v=await guest.request('',false,'POST',buildLesson())
 guest.remember(v,false,[])
 assert.equal(guest.last().id,v.id)
 await assert.rejects(guest.request(v.id,true,'GET'),/valid demo project/)
 for(const repo of [lessonStore('another','',tab,remote),lessonStore('workbook','other',tab,remote),lessonStore('workbook','',storage(),remote)]){
  await assert.rejects(repo.request(v.id,false,'GET'),/expired/)
  assert.equal(repo.last(),undefined)
 }
})
test('Demo cloud projects use fresh ids, scoped revisions and refuse stale or archived reads',async()=>{
 const id=crypto.randomUUID()
 let record
 const repo=lessonStore('workbook','auditor',storage(),async(scope,path,method,body)=>{
  assert.equal(scope,'auditor')
  assert.equal(path,method==='POST'?'':'/'+id)
  if(method!=='GET'){
   assert.equal(body.revision,record?.revision??0)
   record={id,revision:body.revision+1,design:body.design,archived:0}
  }
  return structuredClone(record)
 })
 const v=await repo.request('',true,'POST',buildLesson())
 const updated=next(v.design,[]).design
 await repo.request(id,true,'PUT',updated,1,v.design.uid)
 assert.equal((await repo.request(id,true,'GET')).design.od,168.3)
 await assert.rejects(repo.request(id,true,'GET',undefined,0,crypto.randomUUID()))
 record.archived=1
 await assert.rejects(repo.request(id,true,'GET'))
})
