import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.js'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {makeDesign} from '../src/drawing.ts'

const server=process.env.PHS_TEST_DIST?(await import('../dist/server/index.js')).default:worker
// Only local Request objects and a new in-memory database. No call to an identity provider.
function fixture(t){
 const DB=openDatabase()
 const cookie=clients(server,DB,'https://local.invalid')
 t.after(()=>DB.close())
 return async (user,path='',method='GET',body,expected)=>{
  const headers={'Content-Type':'application/json','X-PHS-Project':'1','Origin':'https://local.invalid'}
  if(user)headers.cookie=await cookie(user)
  if(expected)headers['X-PHS-Editor']=expected
  const res=await server.fetch(new Request('https://local.invalid/api/projects'+path,{headers,method,body:body&&JSON.stringify(body)}),{DB})
  assert.equal(res.headers.get('cache-control'),'private, no-store')
  return {code:res.status,...await res.json()}
 }
}
const a='client-01',b='client-02'
const draft=notes=>({...makeDesign(),tag:'PH-001',title:'Steam header',notes})
test('Two clients with matching drawing names: private list, revision, history and archive access in both directions',async t=>{
 const call=fixture(t)
 const users=[a,b]
 const paths={}
 for(const who of users){
  const created=await call(who,'','POST',{design:draft('private-'+who),revision:0,owner:who===a?b:a})
  assert.equal(created.code,201)
  paths[who]='/'+created.id
  assert.equal((await call(who,paths[who],'PUT',{revision:1,design:draft('v2-'+who)})).revision,2)
 }
 for(const who of users){
  const other=who===a?b:a,own=paths[who],foreign=paths[other]
  for(const archived of [true,false]){
   const before=await call(other,foreign)
   const update=await call(other,foreign,'PUT',{revision:before.revision,design:before.design,archived})
   assert.equal(update.archived,Number(archived))
   assert.deepEqual((await call(who)).projects.map(r=>r.id),[own.slice(1)])
   for(const suffix of ['','/1','/2','/history','/'+update.revision]){
    const hidden=await call(who,foreign+suffix)
    assert.deepEqual(hidden,{code:404,error:'Project not found.'})
    assert.equal((await call('',foreign+suffix)).code,401)
   }
   const change={design:draft('unauthorised'),revision:update.revision,archived:!archived}
   const refused=await call(who,foreign,'PUT',change)
   assert.equal(refused.code,409)
   assert.deepEqual(refused,await call(who,'/'+crypto.randomUUID(),'PUT',change))
   assert.equal((await call('',foreign,'PUT',change)).code,401)
   assert.equal((await call(other,foreign+'/history')).history.length,update.revision)
   assert.equal((await call(other,foreign)).design.notes,'v2-'+other)
   assert.equal((await call(other,foreign+'/1')).design.notes,'private-'+other)
  }
 }
})
test('A switched browser account cannot reuse another open editor to read, copy, or append',async t=>{
 const call=fixture(t)
 const first=(await call(a)).scope,second=(await call(b)).scope
 assert.ok(first&&second&&first!==second)
 const doc={design:draft('A only'),revision:0}
 const row=await call(a,'','POST',doc,first)
 assert.equal(row.code,201)
 assert.equal((await call(b,'','POST',doc,first)).code,412)
 assert.equal((await call(b,'','GET',undefined,first)).code,412)
 assert.equal((await call(b,'/'+row.id,'PUT',{...doc,revision:1},first)).code,412)
 assert.equal((await call('', '','GET',undefined,first)).code,401)
 assert.equal((await call(b,'','GET',undefined,second)).projects.length,0)
 assert.equal((await call(a,'/'+row.id,'GET',undefined,first)).design.notes,'A only')
})

