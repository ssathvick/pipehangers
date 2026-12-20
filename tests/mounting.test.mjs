import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {DOMParser} from '@xmldom/xmldom'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import worker from '../worker/index.js'
import {read17} from '../src/readMount.ts'
import {caseById} from '../src/geometryRules.ts'
import {check17,release17,fields17,ids17,key17} from '../src/mountRules.ts'
import {resolveFit,newDrawing,models,sameSize} from '../src/training.ts'
import {profileUpdates} from '../src/catalogueRun.ts'
import {bill} from '../src/materials.ts'
import {designSchema} from '../src/schema.ts'
import {approvedReference,releasedAssembly} from '../src/approvedPipe.ts'
import {scheduleParts} from '../worker/link.js'
import {makeDesign} from '../src/drawing.ts'
function values17(c){
 const f=c.family,id=c.id,jacket=id==='G080',seat=jacket?c.seat:c.od,bore=seat+(f==='PCL'?6:4)
 return {decision:'Confirm',checker:'QA verifier',author:'QA author',date:46001,route:'Special drawing',code:'QA-'+id,material:'TEST-GRADE',limit:3,low:0,high:80,bearing:jacket?'Jacket':'Bare pipe',seat,width:f==='PA7'?180:f==='PCL'?220:90,access:15,bore,minGap:0,maxGap:2,jacket:jacket?'Continuous':c.insulation?'Cut back':'No insulation',layer:f==='PA8'?'None':'Liner',free:3,fitted:2,length:30,pieces:2,plate:6,eye:16,depth:140,spacing:500,axisC:-8,dimD:20,type:'Grip PA8',clipbore:bore,turn:45,clips:2,centre:140,rise:200,base:f==='PCL'?220:360,breadth:55,hole:16,pitch:f==='PA8'?bore+16:270,reach:180,threaded:50,bend:bore/2}
}
function sample(room){
 const rows=ids17.map(id=>{
  const c=caseById.get(id),v=values17(c),values={}
  for(const [key,n] of fields17(c.family)){
   if(v.layer==='None'&&n>=58&&n<=65)continue
   values[key]=v[key]??'QA-TEST drawing section '+key
  }
  return {id,axis:'Vertical',values}
 })
 return {room,file:'PHS-SIMULATION-17.xlsx',digest:'1'.repeat(64),rows}
}
test('17-case mounting workbook locks the original register and requires complete answers',async()=>{
 globalThis.DOMParser=DOMParser
 const file='PHS-17-Mounting-Engineering-Return.xlsx'
 await assert.rejects(read17(new File([readFileSync('public/'+file)],file),'test'),/issues/)
 const data=sample('test')
 assert.deepEqual(check17(data),[])
 for(const change of [{limit:.1},{date:999999},{material:'TBD'},{code:'A,B'},{minGap:5},{fitted:9},{pieces:.5},{bore:21},{route:'Listed'},{spacing:2},{width:0},{seat:0},{author:'=A1'},{source:undefined},{low:50},{unknown:1}]){
  const x=structuredClone(data)
  Object.assign(x.rows[0].values,change)
  assert.ok(check17(x).length,JSON.stringify(change))
  assert.deepEqual(release17(x,1),[])
 }
 const x=structuredClone(data)
 x.rows[0]=x.rows[1]
 assert.ok(check17(x).length)
 assert.ok(check17({...data,room:''}).length)
 const mixed=sample('test')
 mixed.rows[0].values={decision:'Hold',why:'Awaiting drawing',author:'Owner'}
 mixed.rows[1].values.decision='Revise'
 mixed.rows[2].values.decision='Exclude'
 const out=release17(mixed,1)
 assert.equal(out.filter(a=>a.mounting).length,14)
 assert.equal(out.filter(a=>!a.dims.length).length,3)
})
test('Mounting revision takes precedence, keeps occurrence identity, refreshes BOM and blocks stale or legacy links',()=>{
 const all=release17(sample('test'),2),available=new Set(Object.keys(models))
 assert.equal(all.length,17)
 for(const a of all){
  const c=caseById.get(a.mounting.id),{family:code,od,insulation,load,wrap,profile,conditions}=c
  const input={code,fit:{od,insulation,load},profile,c:conditions,wrap}
  const old=newDrawing(input,resolveFit(input,[],available).pick)
  const updated=profileUpdates(old,all,available)
  assert.equal(updated.count,1)
  const saved=designSchema.parse({...old,custom:updated.custom}),p=saved.custom[0]
  assert.deepEqual(p.training.geometry.mount,a.dims)
  assert.equal(p.uid,old.custom[0].uid)
  assert.equal(bill(saved)[0].material,a.service)
  assert.ok(sameSize(p,all,available))
  assert.ok(!sameSize(p,[],available))
  assert.equal(profileUpdates(saved,[],available).count,0)
  assert.equal(resolveFit(input,[{...a,mounting:undefined,dims:[],limit:0}],available).pick,undefined)
  assert.equal(resolveFit({...input,fit:{...input.fit,load:load+.01}},all,available).pick?.geometry?.mount,undefined)
  const entry={...a,imported:true}
  const d={...makeDesign(),uid:randomUUID()}
  Object.assign(d,releasedAssembly(entry,d,'2','20'))
  const part=d.custom[0]
  const {token}=approvedReference(entry,part,d,d.custom,'')
  d.custom=approvedReference(entry,part,d,d.custom,token).apply()
  assert.throws(()=>scheduleParts(d,5,[entry]))
  assert.throws(()=>scheduleParts(d,6,[a]))
  assert.throws(()=>scheduleParts({...d,insulation:399},6,[entry]))
  const [support]=scheduleParts(d,6,[entry])
  assert.deepEqual(support.approvedSchedule.split(',').slice(5).map(Number),a.dims)
 }
})
test('Mounting upload, independent approval, all three demo hosts, suspension and room isolation',async t=>{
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


 const room=a.split('/')[1],mounts=sample(room)
 const first={code:key17,base:0,data:{mounts}}
 const submit=r=>api('designer',a+reg,r)
 const active=async path=>(await api('manager',path+'catalog'))[1].connections.filter(x=>x.kind==='mount17')
 const packets=async()=>(await api('manager',a+'plugin-checks?range=mounts'))[1].rows
 assert.equal((await api('designer',reg,first))[0],422)
 assert.equal((await api('designer',reg,{...first,data:{mounts:{...mounts,room:''}}}))[0],422)
 assert.equal((await api('designer',b+reg,first))[0],422)
 assert.equal((await api('manager',a+reg,first))[0],403)
 const bad=structuredClone(first)
 bad.data.mounts.rows[1].values.seat=1
 assert.equal((await submit(bad))[0],422)
 const [st,r]=await submit(first)
 assert.equal(st,201)
 assert.equal((await submit(first))[0],409)
 const review=a+reg+'/'+r.id
 const act={decision:'approved',verified:true,feedback:'Confirmed demo inputs'}
 assert.equal((await api('designer',review,act))[0],403)
 assert.equal((await api('manager',review,{...act,verified:false}))[0],422)
 assert.deepEqual(await active(a),[])
 assert.equal((await api('manager',review,act))[0],200)
 const records=await active(a)
 assert.equal(records.length,17)
 assert.ok(records.every(x=>x.mounting&&!x.imported))
 assert.doesNotMatch(JSON.stringify(records),/QA verifier|QA author|xlsx|drawing section/)
 assert.deepEqual(await active(b),[])
 assert.deepEqual(await active(''),[])
 assert.equal((await submit(first))[0],409)
 assert.equal((await packets()).filter(p=>p.parts?.[0].approvedSchedule).length,17)
 assert.equal((await api('manager',review,{...act,decision:'suspend'}))[0],200)
 assert.equal((await active(a)).filter(x=>x.mounting).length,0)
 assert.equal((await packets()).filter(p=>p.parts).length,0)
})
