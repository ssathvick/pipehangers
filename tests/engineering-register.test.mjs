import {editable,initialEntries} from '../src/listing.ts'
import {cases,example} from '../scripts/service-test-data.mjs'
import holds from '../src/serviceHolds.json' with {type:'json'}
import {approvedLayout} from '../src/approvedPipe.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,randomUUID,createHash} from 'node:crypto'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {register,validate,published} from '../worker/engineering-rules.js'
import {referenceFor} from '../src/pipeDatum.ts'
import {makeDesign,part} from '../src/drawing.ts'
const worker=(await import(process.env.PHS_TEST_DIST?'../dist/server/index.js':'../worker/index.js')).default
const origin='https://test.invalid',path='catalog/engineering'
const sample={code:'PA7-250-6-400',base:0,data:{source:'Private test drawing',revision:'QA',reason:'Test fixture only',od:273,limit:5,low:0,high:300,fields:[52,16,276,188,250,600,2000,-3]}}
const accept={decision:'approved',verified:true,feedback:'Test accepted'}
async function setup(t){
 const DB=openDatabase(),env={DB},cookie=clients(worker,DB,origin),users={}
 t.after(()=>DB.close())
 async function api(who,url=path,body,headers={}){
  const packet=url==='cad-link'
  const r=await worker.fetch(new Request(origin+'/api/'+url,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(!packet?{origin,'x-phs-project':'1',...users[who]}:{}),...headers},body:body&&JSON.stringify(body)}),env)
  return [r.status,await r.json()]
 }
 for(const role of ['designer','manager','client']){
  const h=users[role]={cookie:await cookie(role)}
  const scope=(await api(role,'account'))[1].account.scope
  h['x-phs-editor']=scope
  if(role!=='client')env['PHS_PRODUCT_'+role.toUpperCase()]=scope
 }
 const submit=data=>api('designer',path,data)
 const decide=(id,decision=accept)=>api('manager',path+'/'+id,decision)
 const live=async()=> (await api('anon','catalog'))[1].connections
 return {api,submit,decide,live,users,env}
}
test('Engineering register covers the previous exceptions and rejects invalid interface dimensions',()=>{
 const count=kind=>register.filter(r=>r.kind===kind).length
 assert.equal(count('PS'),884);assert.equal(count('verified'),754)
 assert.equal(register.filter(c=>c.group==='Families').length,51)
 assert.equal(register.filter(c=>c.group==='PA7 exceptions').length,98)
 assert.equal(register.filter(c=>c.group==='Size conflicts').length,9)
 for(const [code,od,fields] of [['PA8-10',17.1,[19,27,34,23,8]],['PA10-125',141.3,[200,16,18,71,50,90,6,6]],['PA6-750-4-490',762,[42,50,52,200,230,1200,2400]],['PA11-20',26.7,[127,50,30,30,50]],['PS1-100-3-400',114.3,[102,218,170,206,253,118]]]){
  const data={...sample.data,od,fields,high:100}
  assert.equal(validate(code,data),null,code)
  assert.equal(published(code,data,2).dims.length,8)
  assert.ok(validate(code,{...data,fields:fields.map(()=>0)}))
 }
 assert.ok(validate('PA10-125',{...sample.data,od:141.3,high:100,fields:[200,16,18,70,50,90,6,6]}))
 assert.ok(validate('PA6-750-4-490',{...sample.data,od:762,fields:[42,50,52,200,190,1200,2400]}))
 assert.ok(validate('PA7-250-6-400',{...sample.data,fields:[52,16,270,188,250,600,2000,-3]}))
})
test('Separate accounts, confidential review, manager return and atomic publication',async t=>{
 const {api,submit,decide,live,users}=await setup(t)
 assert.equal((await api('anon'))[0],401)
 assert.equal((await api('client'))[0],403)
 assert.equal((await api('manager',path,sample))[0],403)
 assert.equal((await api('designer',path,sample,{origin:'https://example.net'}))[0],403)
 assert.equal((await api('designer',path,sample,{'x-phs-editor':users.manager['x-phs-editor']}))[0],412)
 assert.equal((await submit({...sample,code:'OTHER'}))[0],422)
 assert.equal((await submit({...sample,data:{...sample.data,od:1}}))[0],422)
 const [a,{id}]=await submit(sample)
 assert.equal(a,201)
 assert.equal((await submit(sample))[0],409)
 assert.equal((await api('designer',path+'/'+id,accept))[0],403)
 assert.equal((await decide(id,{...accept,verified:false}))[0],422)
 assert.equal((await decide(id,{...accept,data:sample.data}))[0],422)
 assert.deepEqual(await live(),[])
 assert.equal((await decide(id,{decision:'returned',feedback:'Correct drawing'}))[0],200)
 assert.equal((await decide(id))[0],409)
 const [,r]=await submit(sample)
 assert.equal((await decide(r.id))[0],200)
 assert.equal((await decide(r.id))[0],409)
 assert.equal((await submit(sample))[0],409)
 const [p]=await live()
 assert.equal(p.code,sample.code);assert.equal(p.rev,1)
 for(const key of ['source','author','reason','feedback','submitted_by'])assert.ok(!(key in p))
 const [,next]=await submit({...sample,base:1})
 assert.equal((await live())[0].rev,1)
 assert.equal((await api('designer',path+'/'+next.id,{decision:'withdrawn',feedback:''}))[0],200)
 assert.equal((await api('manager'))[1].reviews.length,3)
 const record={source:'Document',revision:'QA',fields:['A1','B2','C3'],reason:'Document only'}
 const [code,other]=await submit({code:'HS',base:0,data:record})
 assert.equal(code,201);assert.equal((await decide(other.id))[0],200)
 assert.equal((await live()).length,1)
})
test('Approved references require an exact drawing and version. Supersession and suspension stop unchanged managed polls',async t=>{
 const {api,submit,decide,live}=await setup(t)
 const [,r]=await submit(sample)
 await decide(r.id)
 const [profile]=await live()
 const d=makeDesign();d.mode=3;d.od=273;d.uid=randomUUID()
 Object.assign(d.s,{nb:'250',clamp:'PA7',load:'1',temp:'25',unit:'kN',riserBand:'190',rodCentres:'650'})
 const p={...part('PA7',0,100,100,100,0,sample.code),uid:randomUUID()}
 const plan=(design,token='')=>referenceFor(p,design,[p],token,profile)
 const {token}=plan(d)
 assert.throws(()=>plan(d).apply(),/Confirm/)
 for(const details of [{temp:'360'},{load:'7'},{rodCentres:'550'}])assert.ok(plan({...d,s:{...d.s,...details}},token).issue)
 d.custom=plan(d,token).apply()
 const [created,row]=await api('client','projects',{design:d,revision:0})
 assert.equal(created,201,JSON.stringify(row))
 const secret=randomBytes(32).toString('hex'),mode='plant-v2'
 const device=createHash('sha256').update(mode+':'+secret).digest('hex').slice(0,24).toUpperCase()
 assert.ok((await api('client','projects/'+row.id+'/link',{device,revision:1}))[0]<300)
 const tick=(revision=0,scheduleVersion=1)=>api('client','cad-link',{mode,secret,revision,scheduleVersion})
 assert.equal((await tick(0,0))[0],412)
 const [status,snapshot]=await tick()
 assert.equal(status,200)
 assert.match(snapshot.parts[0].approvedSchedule,/^PA7,PA7-250-6-400,1,250,273,/)
 assert.equal((await tick(1))[0],200)
 const [,newRow]=await submit({...sample,base:1})
 await decide(newRow.id)
 assert.equal((await tick(1))[0],412)
 assert.equal((await live())[0].rev,2)
 assert.equal((await decide(r.id,{decision:'suspend',feedback:'Stale'}))[0],409)
 assert.equal((await decide(newRow.id,{decision:'suspend',feedback:'Hold'}))[0],200)
 assert.deepEqual(await live(),[])
 assert.equal((await tick())[0],412)
})
test('Complete conditional schedule, same selection, approval, dimensions and exact matching',()=>{
 assert.equal(cases.length,259)
 assert.equal(cases.filter(c=>c.basis).length,8)
 assert.deepEqual(holds,Object.fromEntries(register.filter(c=>c.kind==='record'&&c.group!=='Families').map(c=>[c.code,c.block])))
 for(const c of cases){
  const {a,d,p,data}=example(c)
  assert.equal(a.family,c.family)
  assert.ok(approvedLayout(a,{...d,insulation:d.insulation+1},p).issue,c.code)
  assert.ok(approvedLayout(a,{...d,s:{...d.s,load:'101'}},p).issue,c.code)
  assert.ok(approvedLayout(a,d,{...p,label:p.label+'!'}).issue,c.code)
  if(c.fixed.some(x=>x!=null))assert.ok(validate(c.code,{...data,fields:data.fields.map((v,i)=>c.fixed[i]!=null?v+1:v)}),c.code)
  if(c.kind==='cryo'){
   for(const bad of [{density:'240'},{insulation:'100'},{cradle:'300'},{guide:d.s.guide==='Yes'?'No':'Yes'}])
    assert.ok(approvedLayout(a,{...d,s:{...d.s,...bad}},p).issue)
   assert.ok(validate(c.code,{...data,limit:10000}))
   assert.ok(validate(c.code,{...data,high:101}))
  }
  if(c.family==='PR2')assert.ok(approvedLayout(a,{...d,s:{...d.s,height:'1'}},p).issue)
  if(c.kind==='PA7')assert.ok(validate(c.code,{...data,low:350,high:490}))
 }
 for(const code of ['PR2-100','PR4-25','PR2-750','PR2-1200','PCS A-50','PCS C-500']){
  assert.ok(register.find(c=>c.code===code).block,code)
  assert.equal(published(code,sample.data,1),undefined)
 }
})
test('Managed service connections require a live matching revision and a compatible adapter',async t=>{
 const {api,submit,decide,live}=await setup(t)
 const fields={...editable(initialEntries.find(p=>p.id==='PCS-A')),name:'PCS-A reviewed test listing'}
 const [state,change]=await api('designer','catalog/changes',{id:'PCS-A',base:0,action:'edit',fields,reason:'QA listing'})
 assert.equal(state,201)
 assert.equal((await api('manager','catalog/changes/'+change.id,{decision:'approved',feedback:'QA'}))[0],200)
 for(const code of ['PCS A-100','CGS-A · DN100','PR2-50','PR5-100','PA7-800-9-600',...cases.filter(c=>c.basis).map(c=>c.code)]){
  const c=cases.find(c=>c.code===code),{data,d,schedule}=example(c)
  const [submitted,{id}]=await submit({code,base:0,data})
  assert.equal(submitted,201,code)
  assert.equal((await live()).length,0)
  assert.ok((await decide(id))[0]<300)
  assert.equal((await live())[0]?.code,c.profileCode??code)
  assert.equal((await live())[0]?.pipeSpec,undefined)
  d.uid=randomUUID()
  for(const p of d.custom)p.uid=randomUUID()
  const [result,project]=await api('client','projects',{design:d,revision:0})
  assert.equal(result,201,code+' '+JSON.stringify(project))
  const secret=randomBytes(32).toString('hex'),mode='plant-v2'
  const device=createHash('sha256').update(mode+':'+secret).digest('hex').slice(0,24).toUpperCase()
  assert.ok((await api('client','projects/'+project.id+'/link',{device,revision:1}))[0]<300)
  const tick=(scheduleVersion=3)=>api('client','cad-link',{mode,secret,revision:0,scheduleVersion})
  if(c.kind!=='PA7')assert.equal((await tick(1))[0],412)
  if(c.basis)assert.equal((await tick(2))[0],412)
  const [status,reply]=await tick()
  assert.equal(status,200,code+' '+JSON.stringify(reply))
  assert.equal(reply.parts[0].approvedSchedule,schedule)
  assert.equal(!!reply.parts[1].insulated,d.insulation>0)
  assert.ok((await decide(id,{decision:'suspend',verified:true,feedback:'QA complete'}))[0]<300)
  assert.equal((await tick())[0],412)
 }
})
test('Steel exceptions require a separate line specification, the right bore and the exact outside diameter',()=>{
 const seen=[]
 for(const c of cases.filter(c=>c.basis)){
  const {data,a,d,p}=example(c)
  seen.push([a.family,a.nb,a.od])
  assert.match(validate(c.code,{...data,pipeSpec:undefined}),/specification/)
  assert.match(validate(c.code,{...data,pipeSpec:'  '}),/specification/)
  const wrong=c.dn===15?21.7:Math.round(a.od)
  assert.ok(validate(c.code,{...data,od:wrong}))
  assert.ok(approvedLayout(a,{...d,od:wrong},p).issue)
  assert.ok(approvedLayout(a,{...d,s:{...d.s,nb:c.dn===15?'12.5':'1000'}},p).issue)
  if(c.dn===15){
   assert.equal(a.od,21.3)
   assert.ok(p.label.includes(' · DN15 · '))
   assert.ok(validate(c.code,{...data,limit:0.701}))
   assert.equal(validate(c.code,{...data,limit:0.7}),null)
  }
 }
 assert.equal(seen.length,8)
 assert.deepEqual([...new Set(seen.map(x=>x[2]))].sort(),[1066.8,1219.2,21.3])
})
test('No numerical connection through a clarification note, even on an approved record',()=>{
 const codes=['TR','PTB','COUNTERWEIGHT','HS','STRUT-SS','STRUT-DOUBLE','STRUT-INCLINED','STRUT-RISER',...Object.keys(holds)]
 assert.equal(codes.length,21)
 for(const code of codes){
  const c=register.find(x=>x.code===code)
  const comment={source:'Test document',revision:'QA',reason:'Source needed',fields:c.fields.map(()=>'Open question')}
  assert.equal(c.kind,'record')
  assert.equal(validate(code,comment),null,code)
  assert.equal(published(code,comment,1),undefined,code)
 }
 for(const series of ['A','B','C','D','E','F']){
  const saddle=register.find(x=>x.code==='PCS '+series+'-100')
  assert.deepEqual(saddle.fields.slice(1,3),'ABC'.includes(series)?['Axis B (PR4)','Axis C (PR1)']:['Axis B (PR5)','Axis C (PR2)'])
 }
})
