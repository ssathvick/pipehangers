import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {DOMParser} from '@xmldom/xmldom'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import worker from '../worker/index.js'
import {readGeometry} from '../src/readGeometry.ts'
import {geometryCases,key222,issue222,release222} from '../src/geometryRules.ts'
import {resolveFit,newDrawing,models,sameSize} from '../src/training.ts'
import {profileUpdates} from '../src/catalogueRun.ts'
import {bill} from '../src/materials.ts'
import {designSchema} from '../src/schema.ts'
const ids=new Set(Object.keys(models))
const answers=geometryCases.map(c=>({id:c.id,part:'QA-'+c.id,grade:'QA only',decision:'Confirm',source:'Test drawing',issue:'01',checker:'QA',notes:'Fixture only',limit:c.testLoad,seat:c.seat,access:0,span:c.span+2,low:-20,high:80}))
function data(room,rows=answers){return {room,file:'QA.xlsx',digest:'f'.repeat(64),rows,updated:rows.map(r=>r.id)}}
test('222-case workbook matches the frozen register and rejects blank submissions',async()=>{
 globalThis.DOMParser=DOMParser
 const f=new File([readFileSync('public/PHS-222-engineering-return.xlsx')],'QA.xlsx')
 await assert.rejects(()=>readGeometry(f,'workbook',[]),/No changed answers/)
 assert.equal(new Set(geometryCases.map(c=>c.family)).size,58)
 assert.equal(new Set(geometryCases.map(c=>c.id)).size,222)
 for(const bad of [{limit:0},{access:null},{low:30},{seat:0},{grade:''},{source:''},{span:0},{decision:'Exclude'}]){
  assert.ok(issue222({...answers[0],...bad}))
 }
})
test('Every schedule case sizes, applies the reviewed span, keeps identity and updates the BOM',()=>{
 const approved=release222(data('workbook'),1)
 assert.equal(approved.length,222)
 for(const c of geometryCases){
  const {family:code,od,insulation,load,wrap,profile,conditions}=c
  const d={code,fit:{od,insulation,load},profile,c:conditions,wrap}
  const source=profile?[{kind:'family',family:code,code:'F22 '+code+' QA #1',imported:true,rev:1,nb:100,od:114.3,axis:'Vertical',service:'Demo only',
    low:-10,high:55,limit:5,minLoad:1,item:'QA',dims:[400,320,350,114.3,950,code==='TR'?30:0,+(code==='STRUT-RISER'),22]}]:[]
  const {pick}=resolveFit(d,source,ids)
  assert.equal(pick?.geometry?.id,c.id,c.id)
  assert.equal(pick.limit,undefined)
  const design=newDrawing(d,pick)
  const p=design.custom[0];p.uid=randomUUID()
  const all=[...source,...approved]
  const next=profileUpdates(design,all,ids)
  assert.equal(next.count,1)
  const saved=designSchema.parse({...design,custom:next.custom}),part=saved.custom[0]
  assert.equal(part.uid,p.uid)
  assert.equal(part[c.vertical?'height':'depth'],c.span+2)
  assert.equal(bill(saved)[0].material,'QA only')
  assert(sameSize(part,all,ids))
  assert(!sameSize(part,source,ids))
  assert.equal(profileUpdates(saved,source,ids).count,0)
  const excluded=all.map(a=>a.kind==='geometry222'?{...a,item:'',limit:0}:a)
  assert.equal(resolveFit(d,excluded,ids).pick,undefined)
  assert.equal(resolveFit({...d,fit:{...d.fit,od:od+.01}},all,ids).pick?.geometry,undefined)
 }
})
test('Independent review, partial update, demo isolation, suspension and stale version checks',async t=>{
 const DB=openDatabase(),env={DB},origin='https://example.test',cookie=clients(worker,DB,origin),users={}
 t.after(()=>DB.close())
 const a='demo/'+randomUUID()+'/',b='demo/workbook/',reg='catalog/engineering'
 async function api(role,url,body,flag=url.startsWith('demo/')){
  const r=await worker.fetch(new Request(origin+'/api/'+url,{method:body?'POST':'GET',headers:{'content-type':'application/json',origin,'x-phs-project':'1',...users[role],...(flag?{'x-phs-simulation':'workbook-v1'}:{})},body:body&&JSON.stringify(body)}),env)
  if(flag&&r.ok){
   assert.equal(r.headers.get('x-phs-simulation'),'workbook-v1')
   assert.equal(r.headers.get('x-phs-demo'),url.startsWith('demo/')?url.split('/')[1]:null)
  }
  return [r.status,await r.json()]
 }
 for(const role of ['designer','manager','client']){
  const h=users[role]={cookie:await cookie(role)}
  const scope=(await api(role,'account'))[1].account.scope
  h['x-phs-editor']=scope
  if(role!=='client')env['PHS_PRODUCT_'+role.toUpperCase()]=scope
 }

 const room=a.split('/')[1],one=answers.find(x=>x.id==='G088')
 const first={code:key222,base:0,data:{geometry:data(room,[one])}}
 const act={decision:'approved',verified:true,feedback:'Tested'}
 const submit=async r=>api('designer',a+reg,r)
 assert.equal((await api('designer',reg,first))[0],422)
 assert.equal((await api('designer',b+reg,first))[0],422)
 assert.equal((await api('manager',a+reg,first))[0],403)
 assert.equal((await submit({...first,data:{geometry:data(room,[{...one,seat:12}])}}))[0],422)
 const [st,r]=await submit(first);assert.equal(st,201)
 const review=a+reg+'/'+r.id
 assert.equal((await api('designer',review,act))[0],403)
 assert.equal((await api('manager',review,{...act,verified:false}))[0],422)
 const current=async(path=a)=> (await api('designer',path+'catalog'))[1].connections.filter(x=>x.kind==='geometry222')
 assert.deepEqual(await current(),[])
 assert.equal((await api('manager',review,act))[0],200)
 assert.equal((await current())[0].rev,1)
 assert.deepEqual(await current(b),[])
 assert.deepEqual(await current(''),[])
 assert.equal((await submit(first))[0],409)
 const g=data(room,[answers[0],one]);g.updated=['G001']
 const second={code:key222,base:1,data:{geometry:g}}
 const conflict=structuredClone(second);conflict.data.geometry.rows[1].part='unmarked change'
 assert.equal((await submit(conflict))[0],422)
 const [ok,s]=await submit(second);assert.equal(ok,201)
 assert.equal((await api('manager',a+reg+'/'+s.id,act))[0],200)
 assert.equal((await current()).find(x=>x.family==='PA3').rev,2)
 assert.equal((await api('manager',a+reg+'/'+s.id,{...act,decision:'suspend'}))[0],200)
 assert.deepEqual(await current(),[])
})
