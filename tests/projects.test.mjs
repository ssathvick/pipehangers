import {test} from 'node:test'
import assert from 'node:assert/strict'
import {projects} from '../worker/index.js'
import worker from '../worker/index.js'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {makeDesign} from '../src/drawing.ts'
const db=openDatabase()
const cookie=clients(worker,db,'https://test.example')
const doc=makeDesign()
async function req(who,method='GET',path='',data,origin='https://test.example'){
 const headers={'Content-Type':'application/json','X-PHS-Project':'1',Origin:origin}
 if(who)headers.cookie=await cookie(who)
 const resp=await projects(new Request('https://test.example/api/projects'+path,{method,headers,body:JSON.stringify(data)}),db)
 return {status:resp.status,data:await resp.json()}
}
test('Authentication, origin and project input checks',async()=>{
 for(const method of ['GET','POST','PUT'])assert.equal((await req('',method)).status,401)
 assert.equal((await req('a','POST','',{revision:0,design:doc},'https://other.example')).status,403)
 assert.equal((await req('a','POST','',{revision:0,design:{...doc,custom:[{}]}})).status,422)
 assert.equal((await req('a','POST','',{revision:0,design:{...doc,notes:'a'.repeat(500001)}})).status,413)
})
test('Private saves, reopen across connections, version conflicts, archive and restore',async()=>{
 const created=await req('a','POST','',{design:doc,revision:0,owner:'b'})
 assert.equal(created.status,201)
 const path='/'+created.data.id
 assert.deepEqual((await req('a','GET',path)).data.design,doc)
 assert.equal((await req('b')).data.projects.length,0)
 for(const suffix of ['','/history','/1'])assert.equal((await req('b','GET',path+suffix)).status,404)
 const edit={revision:1,design:{...doc,title:'Updated'}}
 assert.equal((await req('b','PUT',path,edit)).status,409)
 const results=await Promise.all([req('a','PUT',path,edit),req('a','PUT',path,edit)])
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
 assert.equal((await req('a','GET',path)).data.design.title,'Updated')
 assert.equal((await req('a','GET',path+'/1')).data.design.title,doc.title)
 assert.equal((await req('a','GET',path+'/history')).data.history.length,2)
 assert.equal((await req('a','PUT',path,{...edit,revision:2,archived:true})).data.archived,1)
 assert.equal((await req('a','PUT',path,{revision:3,design:doc})).data.archived,0)
 assert.equal((await req('a')).data.projects[0].revision,4)
})
