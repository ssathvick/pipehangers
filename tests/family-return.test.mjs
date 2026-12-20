import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {DOMParser} from '@xmldom/xmldom'
import {readFamilyReturn} from '../src/readFamilies.ts'
import {verify22,release22,key22,families} from '../src/familyRules.ts'
import {approvedModel,familyModel,familyNames} from '../src/familyModels.ts'
import {select22} from '../src/familySelect.ts'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {editable,initialEntries} from '../src/listing.ts'
import {makeDesign} from '../src/drawing.ts'
import {designSchema} from '../src/schema.ts'
import {approvedReference,releasedAssembly} from '../src/approvedPipe.ts'
import {scheduleParts} from '../worker/link.js'
const worker=(await import(process.env.PHS_TEST_DIST?'../dist/server/index.js':'../worker/index.js')).default
globalThis.DOMParser=DOMParser
const room=randomUUID()
const read=async file=>readFamilyReturn(new File([readFileSync(file)],'return.xlsx'),room)
const blank=await read('public/PHS-22-Engineering-Return.xlsx')
function sample(j){
 const w=structuredClone(blank[j])
 const r={item:w.family==='PS'?'PS1-100-3-400':w.family==='PS4'?'PS4-100-3-400':'TEST01',service:'QA case',axis:'Vertical',orientation:w.family==='STRUT-RISER'?'Vertical':'Horizontal',dn:'100',od:'114.3',lag:w.family==='TR'?'30':'0',min:'1',max:'5',low:'-10',high:'55',width:'400',depth:'320',height:'350',span:'950',ref:'Private test drawing rev B'}
 w.sign=['Restricted range','Test Author','Test Checker','2025-10-03','Test package','Scope note']
 w.answers=w.answers.map(([id])=>[id,'Attachment','Test.pdf','Drawing 42 rev B'])
 w.schedule=[r]
 return w
}
test('The issued 22-family return, limits, missing data and non-selectable decisions',async()=>{
 assert.equal(blank.length,22)
 assert.equal(blank.flatMap(w=>w.answers).length,418)
 for(const [j,b]of blank.entries()){
  assert.ok(verify22(b).length)
  const w=sample(j)
  assert.deepEqual(verify22(w),[])
  const x=release22(w,2)
  const r={...w.schedule[0],family:w.family,load:'5',temp:'55'}
  assert.equal(select22(x,r)?.family,w.family)
  for(const edit of [{temp:'56'},{load:'0.99'},{load:'5.01'},{axis:'Other'},{service:''},{od:'114.31'},{dn:'75'},{lag:'12'}])assert.equal(select22(x,{...r,...edit}),undefined)
  for(const change of [a=>a.answers[0][3]='',a=>a.answers[0][1]='Pending',a=>a.answers[1][1]='Project only',a=>a.sign[2]=a.sign[1],a=>a.sign[3]='2026-02-30',a=>a.schedule[0].max='0',a=>a.schedule[0].span='4',a=>a.schedule[0].od='100',a=>a.schedule[0].low='60',a=>a.schedule.push(a.schedule[0])]){
   const a=structuredClone(w);change(a);assert.ok(verify22(a).length);assert.equal(release22(a,1).length,0)
  }
  w.schedule=[];w.sign[0]='Project only';assert.deepEqual(verify22(w),[]);assert.deepEqual(release22(w,1),[])
 }
 await assert.rejects(read('public/PHS-Engineering-Clarifications.xlsx'))
})
test('Separate 22-family approval and release in all hosts, with no private evidence on the public feed',async t=>{
 const DB=openDatabase(),env={DB},origin='https://test.invalid',cookie=clients(worker,DB,origin),users={}
 t.after(()=>DB.close())
 async function api(role,url,body,scope=room){
  const r=await worker.fetch(new Request(origin+'/api/'+(scope?'demo/'+scope+'/':'')+url,{method:body?'POST':'GET',headers:{origin,'content-type':'application/json','x-phs-project':'1',...users[role],...(scope?{'x-phs-simulation':'workbook-v1'}:{})},body:body&&JSON.stringify(body)}),env)
  return [r.status,await r.json()]
 }
 for(const role of ['designer','manager','client']){
  const h=users[role]={cookie:await cookie(role)}
  const scope=(await api(role,'account',undefined,''))[1].account.scope
  h['x-phs-editor']=scope
  if(role!=='client')env['PHS_PRODUCT_'+role.toUpperCase()]=scope
 }
 const approve={decision:'approved',verified:true,feedback:'Test only'}
 const path='catalog/engineering',active=async(space=room)=>(await api('designer','catalog',undefined,space))[1].connections
 const cases=[]
 for(const [j,f] of families.entries()){
  if(!initialEntries.some(x=>x.id===f.code)){
   const fields={...editable(initialEntries.find(x=>x.id==='PCS')),code:f.code}
   const [s,r]=await api('designer','catalog/changes',{id:f.code,base:0,action:'add',fields,reason:'Test entry'},'')
   assert.equal(s,201)
   assert.equal((await api('manager','catalog/changes/'+r.id,{decision:'approved',feedback:'QA'},''))[0],200)
  }
  const w=sample(j),request={code:key22(f.code),base:0,data:{familyReturn:w}}
  if(!j){
   assert.equal((await api('manager',path,request))[0],403)
   assert.equal((await api('client',path,request))[0],403)
   assert.equal((await api('designer',path,request,''))[0],422)
   const bad=structuredClone(request);bad.data.familyReturn.schedule[0].od='1';assert.equal((await api('designer',path,bad))[0],422)
  }
  const [s,rec]=await api('designer',path,request);assert.equal(s,201,JSON.stringify(rec))
  const review=path+'/'+rec.id
  assert.equal((await active()).length,j)
  if(!j){
   assert.equal((await api('designer',review,approve))[0],403)
   assert.equal((await api('manager',review,{...approve,verified:false}))[0],422)
   assert.equal((await api('manager',review,approve,randomUUID()))[0],409)
   assert.equal((await api('designer',path,request))[0],409)
  }
  assert.equal((await api('manager',review,approve))[0],200)
  const profiles=await active()
  assert.ok(!JSON.stringify(profiles).includes('Private test'))
  const demand={...w.schedule[0],family:f.code,load:'2',temp:'20'}
  const a=select22(profiles,demand)
  assert.ok(a,f.code)
  const d=makeDesign()
  Object.assign(d,releasedAssembly(a,d,'2','20'),{uid:randomUUID()})
  const p=d.custom[0],ref=approvedReference(a,p,d,[p],'')
  d.custom=approvedReference(a,p,d,[p],ref.token).apply()
  assert.ok(designSchema.safeParse(d).success,f.code)
  assert.throws(()=>scheduleParts(d,4,profiles))
  assert.ok(scheduleParts(d,5,profiles)[0].approvedSchedule)
  d.s.load='6';assert.throws(()=>scheduleParts(d,5,profiles))
  const query=new URLSearchParams({...demand,code:a.code,rev:String(a.rev)})
  const [status,res]=await api('designer','plugin-checks?'+query)
  assert.equal(status,200,JSON.stringify(res));cases.push(res.rows[0])
  const preview=approvedModel(res.rows[0]),drawing=familyModel(preview)
  if(f.code==='PS'){
   const sample=size=>familyModel({...preview,size})
   assert.deepEqual(sample('PS1-100-3-400').assets,['pipe_base_holder.blend','phs_clamps_horizontal.blend'])
   for(const size of ['PS2-100','PS3-100','PS4-100','QA02',''])assert.ok(!sample(size).assets.includes('pipe_base_holder.blend'))
   assert.equal(familyModel({...preview,size:'PS1-100',tag:'PS'}),undefined)
  }
  assert.equal(preview.title,familyNames.get(f.code))
  assert.equal(preview.size,w.schedule[0].item)
  assert.ok(drawing.assets.some(source=>source.endsWith('.blend')))
  assert.equal(preview.seat,114.3)
  assert.equal(preview.vertical,f.code==='STRUT-RISER')
  assert.deepEqual(preview.parts,res.rows[0].parts)
  assert.throws(()=>approvedModel({...res.rows[0],tag:'S01'}))
  assert.throws(()=>approvedModel({...res.rows[0],project:'PHS-TOUR-V1'}))
  assert.throws(()=>approvedModel({...res.rows[0],parts:[]}))
  if(j===21){
   assert.equal((await api('manager',review,{decision:'suspend',feedback:'QA hold'}))[0],200)
   assert.ok(!select22(await active(),demand))
   assert.equal((await api('designer','plugin-checks?'+query))[0],409)
  }
 }
 assert.equal((await active('')).length,0)
 if(process.env.PHS_PACKETS)writeFileSync(process.env.PHS_PACKETS,JSON.stringify(cases))
 const local=sample(0);local.room=''
 const [s,row]=await api('designer',path,{code:key22(local.family),base:0,data:{familyReturn:local}},'')
 assert.equal(s,201)
 assert.equal((await api('manager',path+'/'+row.id,approve,''))[0],200)
 assert.equal((await active('')).length,1)
 const earlier=(await active(''))[0]
 const demand={...local.schedule[0],family:local.family,load:'4',temp:'20'}
 const proposal=base=>api('designer',path,{code:key22(local.family),base,data:{familyReturn:local}},'')
 local.schedule[0].max='3'
 local.sign[4]='Test package revision two'
 const [updated,next]=await proposal(1)
 assert.equal(updated,201,JSON.stringify(next))
 assert.equal(select22(await active(''),demand)?.rev,1)
 assert.equal((await api('manager',path+'/'+next.id,approve,''))[0],200)
 assert.equal((await active('')).length,1)
 assert.equal(select22(await active(''),demand),undefined)
 assert.equal(select22(await active(''),{...demand,load:'2'}).rev,2)
 const d=makeDesign()
 Object.assign(d,releasedAssembly(earlier,d,'2','20'),{uid:randomUUID()})
 const p=d.custom[0]
 d.custom=approvedReference(earlier,p,d,[p],approvedReference(earlier,p,d,[p],'').token).apply()
 const current=await active('')
 assert.throws(()=>scheduleParts(d,5,current))
 local.sign[0]='Project only';local.schedule=[];local.sign[4]='Test package revision three'
 const [held,hold]=await proposal(2)
 assert.equal(held,201,JSON.stringify(hold))
 assert.equal((await api('manager',path+'/'+hold.id,approve,''))[0],200)
 assert.equal((await active('')).length,0)
})
