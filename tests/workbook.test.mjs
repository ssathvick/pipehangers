import assert from 'node:assert/strict'
import test from 'node:test'
import {randomUUID,randomBytes,createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {DOMParser} from '@xmldom/xmldom'
import {readReturn} from '../src/readReturn.ts'
import {definitions,evaluate,inputs} from '../src/workbookRules.ts'
import {register,validate,published} from '../worker/engineering-rules.js'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {editable,initialEntries} from '../src/listing.ts'
import {makeDesign} from '../src/drawing.ts'
import {approvedLayout,releasedAssembly} from '../src/approvedPipe.ts'
import {referenceFor} from '../src/pipeDatum.ts'
const worker=(await import(process.env.PHS_TEST_DIST?'../dist/server/index.js':'../worker/index.js')).default
globalThis.DOMParser=DOMParser
const blank=await readReturn(new File([readFileSync('public/PHS-Engineering-Clarifications.xlsx')],'QA.xlsx'))
// Invented dimensions only for isolated regression tests. No release data is stored in the catalogue.
function sample(i){
 const d=definitions[i],c=register.find(x=>x.code===d.code)
 const entry=structuredClone(blank[i])
 const od=c.od??(c.dn===1050?1066.8:c.dn===1200?1219.2:114.3)
 const data={height:800,depth:240,shaft:12,low:0,high:90,limit:1,basis:'Private QA source detail',width:350,dn:100,od,span:1000,axis:'Vertical'}
 entry.extra=Object.fromEntries(Object.keys(inputs(d)).map(k=>[k,String(data[k])]))
 entry.sign=['Revise','Private QA document','B','p. 9','Test only','Mock Author','Mock Checker','2025-01-01']
 entry.answers=d.fields.map(([,,kind])=>[kind==='text'?'QA source note':'20',''])
 function set(obj){for(const [i,v]of Object.entries(obj))entry.answers[i-1][0]=String(v)}
 set({1:od})
 if(d.sheet==='Saddles')set({3:25,4:od/2+35,5:od/2+65,6:od/2+70,9:5,10:220,13:3})
 if(d.sheet==='Stands')set({3:750,4:860,5:430,9:220,10:55,11:40,12:13,13:od/2+20,14:350})
 if(d.sheet==='Rollers')set({3:45,4:30,5:12,6:od/2+12,7:24,9:11})
 if(i>=13)set({1:'QA-'+d.id})
 if(i>=13&&i<=16)set({3:0,4:95})
 if(d.code==='HS')set({7:100,8:400,9:500,10:445,11:478})
 if(d.code==='PTB')set({5:310,6:250,7:15,9:88,10:7,11:8})
 if(d.code==='TR')set({5:88,6:8,7:150,11:45})
 if(i>=17){set({9:12,10:13});if(i!==20)set({14:0,15:100})}
 return {code:c.code,base:0,data:{workbook:entry}}
}
test('Original Excel template, controlled schedule, rejected answers and scoped decisions',async()=>{
 assert.equal(blank.length,21);assert.equal(blank.flatMap(x=>x.answers).length,410)
 for(const [i,b] of blank.entries()){
  const rec=sample(i),c=register.find(x=>x.code===rec.code)
  assert.ok(evaluate(c,b).errors.length)
  assert.equal(validate(c.code,rec.data),null,c.code+' '+JSON.stringify(evaluate(c,rec.data.workbook).errors))
  for(const edit of [w=>w.sign[0]='Project only',w=>w.sign[0]='Pending',w=>w.sign[0]='Withdraw',w=>w.sign[5]=w.sign[6],w=>w.answers[0][0]='',w=>w.extra.limit='-1',w=>w.sign[7]='2025-02-29',w=>w.answers[1]=['Doc','']]){
   const w=structuredClone(rec.data.workbook);edit(w)
   assert.equal(published(c.code,{workbook:w},1),undefined,c.code)
  }
 }
 const {data,code}=sample(0)
 data.workbook.answers[2][0]='Schedule'
 assert.ok(validate(code,data))
 data.workbook.rows.push(['S01.03','QA','50','60.3','QA line','25','QA','25','mm','QA','QA'])
 assert.equal(validate(code,data),null)
 data.workbook.rows[0][8]='cm';assert.ok(validate(code,data))
 for(const [i,key,bad]of [[0,4,59],[3,4,200],[3,11,60],[11,7,19],[13,11,810],[15,10,70],[16,6,70],[17,9,50]]){
  const {code,data}=sample(i);data.workbook.answers[key-1][0]=String(bad)
  assert.ok(validate(code,data),code)
 }
 await assert.rejects(readReturn(new File(['x'],'bad.xlsm')))
 await assert.rejects(readReturn(new File(['x'],'bad.xlsx')))
})
test('Independent workbook release, three-plugin schedules, rechecks, privacy and suspension for 21 cases',async t=>{
 const DB=openDatabase(),env={DB},origin='https://test.invalid',cookie=clients(worker,DB,origin),users={}
 t.after(()=>DB.close())
 const path='catalog/engineering'
 async function api(role,url,body){
  const r=await worker.fetch(new Request(origin+'/api/'+url,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(url==='cad-link'?{}:{origin,'x-phs-project':'1',...users[role]})},body:body&&JSON.stringify(body)}),env)
  return [r.status,await r.json()]
 }
 for(const role of ['designer','manager','client']){
  const h=users[role]={cookie:await cookie(role)}
  const scope=(await api(role,'account'))[1].account.scope
  h['x-phs-editor']=scope
  if(role!=='client')env['PHS_PRODUCT_'+role.toUpperCase()]=scope
 }
 const approve={decision:'approved',verified:true,feedback:'Synthetic test'}
 const live=async()=> (await api('anon','catalog'))[1].connections
 const schedules=[]
 for(const i of blank.keys()){
  const req=sample(i),{code,data}=req,profile=published(code,data,1),family=profile.family
  if(!initialEntries.some(x=>x.id===family)){
   const fields={...editable(initialEntries.find(x=>x.id==='PCS')),code:family}
   const [status,r]=await api('designer','catalog/changes',{id:family,base:0,action:'add',fields,reason:'Synthetic listing'})
   assert.equal(status,201,family+JSON.stringify(r))
   assert.equal((await api('manager','catalog/changes/'+r.id,{decision:'approved',feedback:'QA'}))[0],200)
  }
  if(!i){
   assert.equal((await api('manager',path,req))[0],403)
   assert.equal((await api('client',path,req))[0],403)
   const bad=structuredClone(req);bad.data.workbook.extra.limit='500'
   assert.equal((await api('designer',path,bad))[0],422)
   assert.equal((await api('designer',path,{...req,data:{...data,profile}}))[0],422)
  }
  const [submitted,r]=await api('designer',path,req)
  assert.equal(submitted,201,JSON.stringify(r))
  const review=path+'/'+r.id
  assert.equal((await api('designer',path,req))[0],409)
  assert.equal((await api('designer',review,approve))[0],403)
  assert.equal((await api('manager',review,{...approve,verified:false}))[0],422)
  assert.deepEqual(await live(),[])
  assert.equal((await api('manager',review,approve))[0],200)
  assert.deepEqual(await live(),[profile],code+' profile must exclude all source data')
  assert.equal((await api('designer',path,req))[0],409)
  const design=makeDesign()
  Object.assign(design,releasedAssembly(profile,design,'0.5','20'),{uid:randomUUID()})
  const p=design.custom[0],check=token=>referenceFor(p,design,[p],token,profile)
  assert.ok(check('').issue)
  design.custom=check(check('').token).apply()
  assert.ok(approvedLayout(profile,{...design,insulation:design.insulation+1},p).issue)
  assert.ok(approvedLayout(profile,{...design,s:{...design.s,load:'99'}},p).issue)
  const [state,project]=await api('client','projects',{design,revision:0})
  assert.equal(state,201,code+JSON.stringify(project))
  const secret=randomBytes(32).toString('hex'),mode='plant-v2',device=createHash('sha256').update(mode+':'+secret).digest('hex').slice(0,24).toUpperCase()
  assert.ok((await api('client','projects/'+project.id+'/link',{device,revision:1}))[0]<300)
  const tick=(scheduleVersion=4)=>api('client','cad-link',{mode,secret,revision:0,scheduleVersion})
  assert.equal((await tick(3))[0],412)
  const [status,packet]=await tick()
  assert.equal(status,200,code+JSON.stringify(packet))
  assert.ok(packet.parts[0].approvedSchedule)
  assert.ok(!JSON.stringify(packet).includes('Private QA'))
  schedules.push(packet.parts[0].approvedSchedule)
  assert.equal((await api('manager',review,{decision:'suspend',feedback:'End test'}))[0],200)
  assert.deepEqual(await live(),[])
  assert.equal((await tick())[0],412)
 }
 if(process.env.PHS_TEST_SCHEDULES)writeFileSync(process.env.PHS_TEST_SCHEDULES,schedules.join('\n')+'\n')
})
test('Workbook rehearsal uses the real role checks with separate reviews, projects and link sessions',async t=>{
 const DB=openDatabase(),env={DB},origin='https://example.test',cookie=clients(worker,DB,origin),users={}
 t.after(()=>DB.close())
 async function api(role,url,body,sim=true){
  const r=await worker.fetch(new Request(origin+'/api/'+url,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(url==='cad-link'?{}:{origin,'x-phs-project':'1'}),...users[role],...(sim?{'x-phs-simulation':'workbook-v1'}:{})},body:body&&JSON.stringify(body)}),env)
  if(sim&&r.ok)assert.equal(r.headers.get('x-phs-simulation'),'workbook-v1')
  return [r.status,await r.json()]
 }
 for(const role of ['designer','manager','client']){
  const h=users[role]={cookie:await cookie(role)}
  const scope=(await api(role,'account',null,false))[1].account.scope
  h['x-phs-editor']=scope
  if(role!=='client')env['PHS_PRODUCT_'+role.toUpperCase()]=scope
 }
 const review='catalog/engineering',req=sample(3)
 assert.equal((await api('anon','catalog'))[0],401)
 assert.equal((await api('client','catalog'))[0],403)
 assert.equal((await api('manager','catalog/changes',{}))[0],400)
 assert.equal((await api('designer',review,req))[0],422)
 req.data.workbook.file='PHS-SIMULATION-isolation.xlsx'
 assert.equal((await api('designer',review,req,false))[0],422)
 const [created,row]=await api('designer',review,req)
 assert.equal(created,201)
 const key=review+'/'+row.id,approve={decision:'approved',verified:true,feedback:'Synthetic'}
 assert.equal((await api('manager',key,approve,false))[0],409)
 assert.equal((await api('designer',key,approve))[0],403)
 assert.equal((await api('manager',key,approve))[0],200)
 const [profile]=(await api('designer','catalog'))[1].connections
 assert.equal(profile.code,'PR2-100')
 assert.deepEqual((await api('anon','catalog',null,false))[1].connections,[])
 assert.deepEqual((await api('manager',review,null,false))[1].reviews,[])
 const design=makeDesign()
 Object.assign(design,releasedAssembly(profile,design,'0.5','20'),{uid:randomUUID()})
 const p=design.custom[0],check=token=>referenceFor(p,design,[p],token,profile)
 design.custom=check(check('').token).apply()
 const [state,project]=await api('designer','projects',{design,revision:0})
 assert.equal(state,201)
 const secret=randomBytes(32).toString('hex'),mode='plant-v2',device=createHash('sha256').update(mode+':'+secret).digest('hex').slice(0,24).toUpperCase()
 assert.equal((await api('designer','projects/'+project.id,null,false))[0],404)
 assert.equal((await api('designer','projects/'+project.id+'/link',{device,revision:1}))[0],200)
 const poll=(sim=true)=>api('designer','cad-link',{mode,secret,revision:0,scheduleVersion:4},sim)
 assert.equal((await poll(false))[0],401)
 assert.ok((await poll())[1].parts[0].approvedSchedule)
 assert.equal((await api('manager',key,{decision:'suspend',feedback:'Done'}))[0],200)
 assert.equal((await poll())[0],412)
 assert.equal((await api('designer','projects/'+project.id+'/link',{stop:true}))[0],200)
 assert.equal((await poll())[0],401)
})

test('Demo workbook imports 410 answers and connection values with no manual edits and cannot be submitted live',async t=>{
 const sampleFile=new File([readFileSync('public/PHS-SIMULATION-Workbook.xlsx')],'renamed.xlsx')
 await assert.rejects(readReturn(sampleFile),/Demo mode/)
 await assert.rejects(readReturn(new File([readFileSync('public/PHS-Engineering-Clarifications.xlsx')],'template.xlsx'),true),/Live workbooks/)
 const rows=await readReturn(sampleFile,true)
 assert.equal(rows.length,21)
 assert.equal(rows.flatMap(r=>r.answers).length,410)
 for(const [i,row] of rows.entries()){
  assert.equal(row.simulation,'PHS-DEMO-V1')
  const c=register.find(c=>c.code===definitions[i].code)
  assert.deepEqual(evaluate(c,row).errors,[])
  assert.ok(published(c.code,{workbook:row},1))
 }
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
 assert.equal((await api('anon',a+'catalog'))[0],401)
 assert.equal((await api('client',a+'catalog'))[0],403)
 assert.equal((await api('designer',a+'catalog/changes',{}))[0],400)
 assert.equal((await api('designer',a+'catalog',null,false))[0],400)
 assert.equal((await api('designer','demo/invalid/catalog'))[0],400)
 assert.equal((await api('designer',a+reg))[1].cases.length,21)
 const msg={code:'PR2-100',base:0,data:{workbook:rows[3]}}
 assert.equal((await api('designer',reg,msg))[0],422)
 const stripped=structuredClone(msg)
 delete stripped.data.workbook.simulation
 assert.equal((await api('designer',reg,stripped))[0],422)
 assert.equal((await api('designer',a+reg,stripped))[0],422)
 assert.equal((await api('manager',a+reg,msg))[0],403)
 const [status,{id}]=await api('designer',a+reg,msg)
 assert.equal(status,201)
 assert.equal((await api('designer',a+reg,msg))[0],409)
 assert.equal((await api('manager',a+'catalog/manage'))[1].engineeringPending,1)
 assert.equal((await api('manager',b+'catalog/manage'))[1].engineeringPending,0)
 const key=reg+'/'+id,approve={decision:'approved',verified:true,feedback:'Demo review'}
 assert.deepEqual((await api('manager',a+'catalog'))[1].connections,[])
 assert.equal((await api('designer',a+key,approve))[0],403)
 assert.equal((await api('manager',b+key,approve))[0],409)
 assert.equal((await api('manager',a+key,approve))[0],200)
 assert.equal((await api('manager',a+'catalog'))[1].connections[0].code,msg.code)
 const [saved,project]=await api('designer',a+'projects',{design:makeDesign(),revision:0})
 assert.equal(saved,201)
 const path='projects/'+project.id
 assert.equal((await api('designer',a+path))[0],200)
 assert.equal((await api('manager',a+path))[0],404)
 assert.equal((await api('designer',a+path+'/link',{}))[0],403)
 for(const run of ['',b]){
  assert.deepEqual((await api('designer',run+'catalog'))[1].connections,[])
  assert.deepEqual((await api('manager',run+reg))[1].reviews,[])
  assert.equal((await api('designer',run+path))[0],404)
 }
 const suspend={decision:'suspend',feedback:'Exercise complete'}
 assert.equal((await api('manager',b+key,suspend))[0],409)
 assert.equal((await api('manager',a+key,suspend))[0],200)
 assert.deepEqual((await api('manager',a+'catalog'))[1].connections,[])
 assert.equal((await api('designer',b+reg,msg))[0],201)
 assert.deepEqual((await api('manager',reg,null,true))[1].reviews,[])
 assert.equal((await api('anon',a+'plugin-checks'))[0],401)
 assert.equal((await api('client',a+'plugin-checks'))[0],403)
 assert.equal((await api('designer','plugin-checks'))[0],404)
 assert.equal((await api('designer',a+'plugin-checks',{}))[0],400)
 assert.equal((await api('designer',a+'plugin-checks',null,false))[0],400)
 // An authenticated catalogue tour ignores both absent and active workbook decisions.
 for(const role of ['designer','manager','client']){
  users[role]['x-phs-tour']='catalogue-v1'
  const [status,result]=await api(role,b+'plugin-checks')
  assert.equal(status,role==='client'?403:200)
  if(status===200){
   assert.equal(result.rows.length,99)
   assert.ok(result.rows.every(r=>r.project==='PHS-TOUR-V1'&&r.parts.length===2&&!r.parts[0].approvedSchedule))
   assert.equal((await api(role,'plugin-checks'))[0],404)
  }
  delete users[role]['x-phs-tour']
 }
 const sample=async(root)=> (await api('designer',root+'plugin-checks'))[1].rows
 assert.equal((await sample(a)).filter(r=>r.parts).length,0,'suspended')
 assert.equal((await sample(b)).filter(r=>r.parts).length,0,'pending')
 for(const [i,w] of rows.entries()){
  const [state,r]=await api('designer',a+reg,{code:definitions[i].code,base:i===3?1:0,data:{workbook:w}})
  assert.equal(state,201)
  assert.equal((await api('manager',a+reg+'/'+r.id,approve))[0],200)
 }
 // This disposable database starts before the additional families were listed.
 const missing=rows.map((w,i)=>published(definitions[i].code,{workbook:w},1).family).filter(f=>!initialEntries.some(p=>p.id===f))
 assert.equal((await sample(a)).filter(r=>r.parts).length,rows.length-missing.length)
 for(const family of new Set(missing)){
  const fields={...editable(initialEntries.find(x=>x.id==='PCS')),code:family}
  const [status,r]=await api('designer','catalog/changes',{id:family,base:0,action:'add',fields,reason:'In-memory test catalogue'})
  assert.equal(status,201)
  assert.equal((await api('manager','catalog/changes/'+r.id,{decision:'approved',feedback:'QA'}))[0],200)
 }
 const packets=await sample(a)
 assert.equal(packets.length,21)
 assert.equal(packets[3].revision,2)
 assert.equal(packets.filter(r=>r.vertical).length,1)
 assert.equal(packets.filter(r=>r.reference).length,8)
 assert.ok(packets.slice(0,13).every(r=>!('mount' in r)))
 assert.deepEqual(packets.slice(13).map(r=>r.mount),[
  [445],[20,20],[310,250,15,88,7],[88,8,150],[20,12,13],[20,20,20,12,13],[12,13],[12,13]
 ])
 for(const [i,row] of packets.entries()){
  assert.equal(row.tag,definitions[i].id)
  assert.equal(row.project,'PHS-DEMO-V1')
  assert.equal(row.parts.length,2)
  assert.ok(row.parts[0].approvedSchedule)
  assert.equal(row.parts[1].id,'pipe')
  assert.equal(row.parts[1].width,row.od)
  assert.equal(row.parts[1].insulated??false,row.insulation>0)
  assert.equal(row.parts[1].label.includes('approved R'+row.revision),true)
 }
 assert.doesNotMatch(JSON.stringify(packets),/Demo Checker|Mock drawing|@example|workbook|submitted_by|digest/)
 assert.equal((await sample(b)).filter(r=>r.parts).length,0)
 assert.equal((await api('designer',a+'projects'))[1].projects.length,1)
 assert.deepEqual((await api('designer','projects'))[1].projects,[])
 assert.deepEqual((await api('manager',reg))[1].reviews,[])
 assert.deepEqual((await api('anon','catalog'))[1].connections,[])
})
