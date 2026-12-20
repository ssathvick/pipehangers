import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {randomUUID,randomBytes,createHash} from 'node:crypto'
import {clients} from '../tests/client.mjs'
import {openDatabase} from './preview-db.mjs'
import {makeDesign,arrangement} from '../src/drawing.ts'
import {resetFigure} from '../src/accessories.ts'
import {referenceFor} from '../src/pipeDatum.ts'
import {cases,example} from './service-test-data.mjs'
import {bill} from '../src/materials.ts'
const service=(await import(process.env.PHS_TEST_DIST?'../dist/server/index.js':'../worker/index.js')).default

async function simulate(name,approved=''){
 const DB=openDatabase(), env={DB}
 const url='https://test.invalid'
 const client=clients(service,DB,url)
 async function request(path,body,method=body?'POST':'GET'){
  const headers={'content-type':'application/json'}
  if(path!=='cad-link')Object.assign(headers,{origin:url,cookie:await client('support-simulation'),'x-phs-project':'1'})
  const res=await service.fetch(new Request(url+'/api/'+path,{method,headers,body:body&&JSON.stringify(body)}),env)
  const data=await res.json()
  assert.ok(res.ok,path+' '+res.status+' '+data.error)
  return data
 }
 const design={...makeDesign(),uid:randomUUID(),approver:'QA',notes:'Retain'}
 design.custom=arrangement(design).parts.filter(p=>['VS','PA2','pipe'].includes(p.id)).map(p=>({...p,uid:randomUUID()}))
 let identity=approved
 const original=design.custom.find(p=>p.id==='VS')
 if(approved){
  // Synthetic QA values in a new in-memory database. Never seed production.
  async function staff(role,path,body){
   const cookie=await client(role),headers={'content-type':'application/json',cookie,origin:url,'x-phs-project':'1'}
   const scope=(await (await service.fetch(new Request(url+'/api/account',{headers}),env)).json()).account.scope
   env['PHS_PRODUCT_'+role.toUpperCase()]=scope
   const res=await service.fetch(new Request(url+'/api/catalog/engineering'+path,{method:'POST',headers:{...headers,'x-phs-editor':scope},body:JSON.stringify(body)}),env)
   const r=await res.json();assert.ok(res.ok,r.error);return r
  }
  const code=approved,record=cases.find(c=>c.code===code),qa=record&&example(record)
  const review=await staff('designer','',{code,base:0,data:qa?.data??{source:'Simulated base',revision:'QA',reason:'Fixture only',fields:[102,218,170,206,253,118],od:114.3,low:0,high:200,limit:6}})
  await staff('manager','/'+review.id,{decision:'approved',feedback:'Simulation',verified:true})
  const a=(await request('catalog')).connections.find(v=>v.code===(record?.profileCode??code))
  assert.ok(a)
  identity=a.code
  design.mode=10;design.s={...design.s,...resetFigure('PS','PS1'),nb:'100',load:'1',unit:'kN',temp:'25'}
  if(qa)Object.assign(design,{mode:qa.d.mode,s:qa.d.s,od:qa.d.od,insulation:qa.d.insulation})
  design.custom=[]
  const p={...arrangement(design).parts[0],uid:randomUUID(),y:1200}
  assert.equal(p.label,qa?.p.label??code)
  const route=referenceFor(p,design,[p],'',a)
  design.custom=[original,...referenceFor(p,design,[p],route.token,a).apply()]
 }
 const path='projects/'+(await request('projects',{design,revision:0})).id
 const secret=randomBytes(32).toString('hex')
 const device=createHash('sha256').update('plant-v2:'+secret).digest('hex').slice(0,24).toUpperCase()
 const link=path+'/link'
 const {session:{expires}}=await request(link,{device,revision:1})
 const child=spawn('dotnet',['native/simulations/bin/Release/net8.0/Simulate.dll','--worker',name,String(design.insulation),String(design.s.nb),String(design.od)],{windowsHide:true,stdio:['pipe','pipe','inherit']})
 const exit=once(child,'exit')
 const lines=createInterface({input:child.stdout})
 const edits=[]
 try{
  child.stdin.write(secret+'\n')
  for await(const line of lines){
   if(line==='web'||line==='remove'){
    const {design,revision}=await request(path)
    if(line==='web'){
     assert.equal(revision,4)
     const part=design.custom.find(p=>p.uid===original.uid)
     part.width=450
     design.custom.push({...part,x:part.x+555,uid:randomUUID()})
    }else{
     assert.equal(revision,5)
     design.custom.pop()
    }
    await request(link,{revision,design,expires},'PUT')
    continue
   }
   const packet=JSON.parse(line)
   assert.equal(packet.mode,'plant-v2')
   const response=await request('cad-link',packet)
   if(packet.edit){
    edits.push(packet.edit.ops[0].action)
    const doc=await request(path)
    const rows=bill(doc.design).filter(r=>r.label===original.label)
    assert.equal(doc.design.notes,'Retain')
    assert.equal(doc.design.approver,'')
    if(doc.revision===2)assert.equal(rows[0].qty,2)
    if(doc.revision===3)assert.equal(rows.length,2)
    if(doc.revision===4)assert.equal(rows[0].qty,1)
   }
   child.stdin.write(JSON.stringify(response)+'\n')
  }
  assert.equal((await exit)[0],0)
  assert.deepEqual(edits,['copy','update','remove'])
  assert.equal((await request(path)).revision,6)
  await request('cad-link',{mode:'plant-v2',secret,stop:true})
  assert.equal((await request(link)).session??null,null)
  console.log('PASS',name,approved?'approved '+identity+' through both staff roles, managed pipe, BOM, six saves and reopen':'PA2 DN100, BOM, six saves and reopen')
 }finally{
  if(child.exitCode===null)child.kill()
  DB.close()
 }
}
for(const host of ['Plant','E3D','Smart']){await simulate(host);for(const code of ['PS1-100-3-400','PR1-100','CGS-A · DN100',...cases.filter(c=>c.basis).map(c=>c.code)])await simulate(host,code)}
