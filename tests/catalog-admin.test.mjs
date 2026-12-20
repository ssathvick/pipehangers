import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../worker/index.js'
import {openDatabase} from '../scripts/preview-db.mjs'
import {clients} from './client.mjs'
import {editable,initialEntries} from '../src/listing.ts'
const worker=process.env.PHS_TEST_DIST?(await import('../dist/server/index.js')).default:source
const origin='https://test.invalid'
const sample={id:'TEST-VS',base:0,action:'add',fields:{...editable(initialEntries[0]),name:'Approval test',code:'Test 1',hasReference:false,attributes:[{label:'Type',value:'Sample'}]},reason:'New variant'}
const edit=(p,fields)=>({id:p.id,base:p.revision,action:'edit',fields:{...editable(p),...fields},reason:'Correct listing'})
const approve={decision:'approved',feedback:''}
async function context(t){
 const DB=openDatabase(),env={DB},cookie=clients(worker,DB,origin)
 t.after(()=>DB.close())
 const headers={}
 async function request(who,path='catalog',data,extra={}){
  const r=await worker.fetch(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{'content-type':'application/json',origin,'x-phs-project':'1',...headers[who],...extra},body:data?JSON.stringify(data):undefined}),env)
  return {status:r.status,...await r.json()}
 }
 for(const who of ['designer','manager','client']){
  headers[who]={cookie:await cookie(who)}
  const scope=(await request(who,'account')).account.scope
  headers[who]['x-phs-editor']=scope
  if(who!=='client')env['PHS_PRODUCT_'+who.toUpperCase()]=scope
 }
 const submit=(body,who='designer')=>request(who,'catalog/changes',body)
 const decide=(id,body=approve,who='manager')=>request(who,'catalog/changes/'+id,body)
 const view=()=>request('visitor')
 const work=(who='designer')=>request(who,'catalog/manage')
 return {env,request,submit,decide,view,work}
}
test('Anonymous and client sessions cannot write or read reviews. No self-approval or manager edits',async t=>{
 const {request,env,submit,decide,work,view}=await context(t)
 assert.equal((await view()).items.length,99)
 for(const who of ['designer','manager','client'])assert.equal((await request(who,'account')).account.role,who==='client'?null:who)
 assert.equal((await work('visitor')).status,401)
 assert.equal((await work('client')).status,403)
 assert.equal((await submit(sample,'manager')).status,403)
 assert.equal((await submit(sample,'client')).status,403)
 assert.equal((await request('designer','catalog/changes',sample,{origin:'https://other.invalid'})).status,403)
 assert.equal((await request('designer','catalog/changes',sample,{'x-phs-editor':env.PHS_PRODUCT_MANAGER})).status,412)
 const row=await submit(sample)
 assert.equal(row.status,201)
 assert.equal((await decide(row.id,approve,'designer')).status,403)
 assert.equal((await decide(row.id,approve,'client')).status,403)
 assert.equal((await decide(row.id,{...approve,proposed:sample.fields})).status,422)
 assert.equal((await decide(row.id,{decision:'withdrawn',feedback:''})).status,403)
 env.PHS_PRODUCT_MANAGER=env.PHS_PRODUCT_DESIGNER
 assert.equal((await work()).status,403)
 delete env.PHS_PRODUCT_DESIGNER
 assert.equal((await decide(row.id,approve,'designer')).status,409)
 assert.equal((await view()).items.length,99)
})
test('Approval publishes exactly once. A record changes only on approval and can be hidden, archived and restored',async t=>{
 const {submit,decide,view,work}=await context(t)
 const added=await submit(sample)
 assert.equal((await submit(sample)).status,409)
 assert.ok(!JSON.stringify(await view()).includes(sample.id))
 assert.equal((await work('manager')).changes[0].proposed.name,sample.fields.name)
 assert.equal((await decide(added.id)).status,'approved')
 assert.equal((await decide(added.id)).status,409)
 const find=async()=> (await view()).items.find(p=>p.id===sample.id)
 const p=await find()
 assert.equal(p.mode,-1)
 assert.equal(p.custom,true)
 assert.equal(p.revision,1)
 assert.equal(p.attributes[0].label,'Type')
 assert.equal((await submit(sample)).status,409)
 const patch=edit(p,{name:'Replacement name'})
 const modify=await submit(patch)
 assert.equal((await find()).name,sample.fields.name)
 assert.equal((await decide(modify.id)).status,'approved')
 assert.equal((await find()).name,'Replacement name')
 assert.equal((await submit(patch)).status,409)
 let base=2,visible=true
 for(const action of ['hide','restore','archive','restore']){
  const change=await submit({action,id:p.id,base,reason:'Review '+action})
  assert.equal(change.status,201)
  assert.equal(!!await find(),visible)
  assert.equal((await decide(change.id)).status,'approved')
  visible=action==='restore';base++
  assert.equal(!!await find(),visible)
 }
 assert.equal((await find()).revision,6)
 assert.equal((await work()).changes.length,6)
 assert.ok(!JSON.stringify(await view()).includes('example.test'))
})
test('Every original listing supports edits, with the approved catalog unchanged during review',async t=>{
 const {submit,work,view,decide}=await context(t)
 for(const p of initialEntries){
  const row=await submit(edit(p,{attributes:[{label:'Reference',value:p.id}]}))
  assert.equal(row.status,201,p.id)
 }
 const pending=await work('manager')
 assert.equal(pending.changes.length,initialEntries.length)
 assert.deepEqual((await view()).items,initialEntries)
 const first=pending.changes[0]
 assert.equal((await decide(first.id)).status,'approved')
 const target=(await view()).items.find(p=>p.id===first.product_id)
 assert.deepEqual(target,{...first.previous,revision:1,attributes:[{label:'Reference',value:first.product_id}]})
})
test('Manager feedback, withdrawal and resubmission preserve the original engineering listing',async t=>{
 const {submit,decide,view,work}=await context(t)
 const vs=initialEntries[0],patch=edit(vs,{name:'Revised name'})
 for(const change of [edit(vs,{model:'H1'}),edit(vs,{end:920}),edit(vs,{hasReference:false}),edit(vs,{mode:5}),edit(vs,{name:' '})])
  assert.equal((await submit(change)).status,422)
 const first=await submit(patch)
 assert.equal((await decide(first.id,{decision:'returned',feedback:''})).status,422)
 assert.equal((await decide(first.id,{decision:'returned',feedback:'Add the type.'})).status,'returned')
 assert.equal((await work()).changes[0].feedback,'Add the type.')
 const second=await submit(patch)
 assert.equal((await decide(second.id,{decision:'withdrawn',feedback:''},'designer')).status,'withdrawn')
 assert.equal((await decide(second.id)).status,409)
 assert.equal((await view()).items[0].name,vs.name)
 const final=await submit(patch)
 const result=await Promise.all([decide(final.id),decide(final.id,{decision:'returned',feedback:'Check.'})])
 assert.equal(result.filter(row=>row.status===409).length,1)
 assert.equal((await view()).items[0].mode,vs.mode)
})

