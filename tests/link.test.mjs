import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import source from '../worker/index.js'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {makeDesign,arrangement} from '../src/drawing.ts'
import {bill} from '../src/materials.ts'
const service=process.env.PHS_TEST_DIST?(await import('../dist/server/index.js')).default:source
async function fixture(t,plant=false){
 const DB=openDatabase()
 const cookie=clients(service,DB,'https://test.invalid')
 t.after(()=>DB.close())
 async function call(path,body,who='A',status=200,method=body?'POST':'GET'){
  const headers={'content-type':'application/json'}
  if(who)Object.assign(headers,{cookie:await cookie(who),'x-phs-project':'1',origin:'https://test.invalid'})
  const res=await service.fetch(new Request('https://test.invalid/api/'+path,{method,headers,body:body&&JSON.stringify(body)}),{DB})
  const out=await res.json()
  assert.equal(res.status,status,out.error||path)
  return out
 }
 const doc={...makeDesign(),uid:randomUUID(),checked:'Reviewer',approver:'Signatory',notes:'keep',extras:[{name:'Test',code:'Extra',material:'',qty:2,price:10}]}
 doc.custom=arrangement(doc).parts.map(p=>({...p,uid:randomUUID()}))
 const project='projects/'+(await call('projects',{design:doc,revision:0},'A',201)).id
 const secret=randomBytes(32).toString('hex')
 const mode=plant===2?'plant-v2':'plant-v1'
 const device=createHash('sha256').update((plant?mode+':':'')+secret).digest('hex').slice(0,24).toUpperCase()
 const link=project+'/link',pair={device,revision:1}
 const sync=(data={},status=200)=>call('cad-link',{secret,...data},null,status)
 await sync({},401)
 await call(link,pair,'B',404)
 await call(link,pair)
 const snap=await sync(plant?{mode}:{})
 const parts=snap.parts.map(({lines,...p})=>({...p,from:p.uid}))
 return {DB,call,doc,link,project,pair,sync,parts,snap}
}
test('Managed support mode handles copy, resize and removal with retained BOM, identity, price and scope',async t=>{
 const {call,link,project,sync,snap}=await fixture(t,2)
 const host=(data={},status=200)=>sync({mode:'plant-v2',...data},status)
 await sync({mode:'plant-v1'},401)
 await sync({},401)
 await host({revision:1})
 const item=snap.parts.find(p=>p.id==='VS'),uid=item.uid
 const child={...item,uid:randomUUID(),x:item.x+250}
 const copy={action:'copy',uid,part:child}
 const update={action:'update',uid,part:{...item,height:item.height+50}}
 const edit=(revision,ops)=>({revision,edit:{request:randomUUID(),revision,ops}})
 for(const ops of [[{...copy,uid:randomUUID()}],[{...copy,part:{...child,price:99}}],[copy,copy],[{...copy,part:{...child,id:'other'}}],
    [{...update,part:{...item,width:-10}}],[{...update,part:{...item,height:0}}],[{...update,part:{...item,angle:70}}],
    [{action:'remove',uid:snap.parts.find(p=>p.id==='pipe').uid}],[{action:'remove',uid:snap.parts.find(p=>p.id==='beam').uid}],
    [{...copy,part:item}],[],[{action:'remove',uid:randomUUID()}]]){
  await host(edit(1,ops),422)
 }
 const request=edit(1,[copy])
 assert.equal((await host(request)).revision,2)
 assert.equal((await host(request)).revision,2)
 const saved=(await call(project)).design
 assert.equal(saved.custom.length,snap.parts.length+1)
 assert.equal(saved.checked,'')
 assert.equal(saved.approver,'')
 assert.equal(saved.notes,'keep')
 assert.equal(saved.extras[0].price,10)
 assert.equal(bill(saved).find(r=>r.label===item.label).qty,2)
 assert.equal(saved.custom.find(p=>p.uid===child.uid).price,saved.custom.find(p=>p.uid===uid).price)
 await host(edit(1,[update]),409)
 assert.equal((await host(edit(2,[update]))).revision,3)
 assert.equal((await host()).parts.find(p=>p.uid===uid).height,update.part.height)
 assert.equal(bill((await call(project)).design).filter(r=>r.label===item.label).length,2)
 assert.equal((await host(edit(3,[{action:'remove',uid:child.uid}]))).revision,4)
 const final=await host()
 assert.deepEqual(final.parts,snap.parts.map(p=>p.uid===uid?update.part:p))
 assert.equal(bill((await call(project)).design).find(r=>r.label===item.label).qty,1)
 const {expires}=(await call(link)).session
 const d=(await call(project)).design
 d.custom.push({...d.custom.find(p=>p.uid===uid),uid:randomUUID()})
 assert.equal((await call(link,{design:d,revision:4,expires},'A',200,'PUT')).revision,5)
 assert.equal((await host({revision:4})).parts.length,final.parts.length+1)
 await host({stop:true})
 await host(edit(5,[update]),401)
})
test('Plant clients patch mapped occurrences, preserving other parts and cloud scope',async t=>{
 const {call,link,project,sync}=await fixture(t,true)
 await sync({},401)
 await sync({stop:true},401)
 const host=(data={},expected=200)=>sync({mode:'plant-v1',...data},expected)
 const initial=await host()
 const selected=initial.parts.find(p=>p.id!=='pipe')
 const {uid,x,y,z,label}=selected
 assert.ok(uid&&label)
 assert.equal('lines' in selected,false)
 assert.equal('price' in selected,false)
 assert.equal('notes' in initial,false)
 assert.equal((await call(link)).session.last_seen,0)
 assert.deepEqual(await host({revision:1}),{revision:1})
 const {expires,last_seen}= (await call(link)).session
 assert.ok(last_seen>0)
 const patch={uid,x:x+3.5,y:y+8,z:z-19,material:'PHS-QA',label:label+' QA'}
 const edit={revision:1,request:randomUUID(),parts:[patch]}
 for(const parts of [[],[patch,patch],[{...patch,uid:randomUUID()}],[{...patch,price:500}],[{...patch,width:55}],[{...patch,label:'   '}],[{...patch,x:1e12}]]){
  await host({revision:1,edit:{...edit,parts}},422)
 }
 assert.equal((await host({revision:1,edit})).revision,2)
 assert.equal((await host({revision:1,edit})).revision,2)
 await host({revision:1,edit:{...edit,request:randomUUID()}},409)
 const r2=await host()
 assert.deepEqual(r2.parts,initial.parts.map(p=>p.uid===uid?{...p,...patch}:p))
 const {design}=await call(project)
 assert.equal(design.checked,'')
 assert.equal(design.approver,'')
 assert.equal(design.notes,'keep')
 assert.equal(design.extras.length,1)
 assert.ok(bill(design,design.custom).some(row=>row.material==='PHS-QA'))
 design.custom.find(p=>p.uid===uid).z=117
 assert.equal((await call(link,{revision:2,design,expires},'A',200,'PUT')).revision,3)
 assert.equal((await host({revision:2})).parts.find(p=>p.uid===uid).z,117)
 await host({stop:true})
 await host({},401)
 await call(link,{revision:3,design,expires},'A',410,'PUT')
})
test('Paired CAD changes preserve identities, BOM counts, grades, history and client scope',async t=>{
 const {DB,call,link,project,pair,sync,parts,snap}=await fixture(t)
 assert.equal(snap.parts.length,5)
 assert.ok(snap.parts[0].lines.length)
 assert.ok(!('notes' in snap))
 assert.equal((await call(link)).revision,1)
 await call(link,pair,'A',409)
 await call(link,undefined,'B',404)
 await call('cad-link',{secret:pair.device},null,401)
 await call('cad-link',{},'A',403)
 const copy={...parts[0],uid:randomUUID(),x:830,angle:45}
 const edit={request:randomUUID(),revision:1,parts:[...parts,copy]}
 assert.equal((await sync({edit})).revision,2)
 assert.equal((await sync({edit})).revision,2)
 const saved=(await call(project)).design
 assert.equal(saved.custom.length,6)
 assert.equal(saved.approver,'')
 assert.equal(saved.notes,'keep')
 assert.equal(saved.extras.length,1)
 assert.equal(bill(saved)[0].qty,2)
 assert.equal(saved.custom[5].uid,copy.uid)
 assert.equal((await call(project+'/1')).design.custom.length,5)
 const second={request:randomUUID(),revision:2,parts:parts.map((p,i)=>i?p:{...p,width:750,y:-145,material:'QA steel'})}
 assert.equal((await sync({edit:second})).revision,3)
 const latest=await call(project)
 assert.equal(bill(latest.design)[0].qty,1)
 assert.equal(bill(latest.design)[0].material,'QA steel')
 assert.equal(latest.design.custom[0].width,750)
 assert.equal(latest.design.custom[0].y,-145)
 await call(project,{revision:3,design:{...latest.design,custom:latest.design.custom.map(p=>({...p,z:42}))}},'A',200,'PUT')
 assert.equal((await sync({revision:3})).parts[0].z,42)
 await sync({edit:{...second,request:randomUUID(),revision:3}},409)
 assert.equal((await call(project)).revision,4)
 await call(link,{stop:true})
 await sync({},401)
 await call(link,{...pair,revision:4},'A',409)
})
test('Browser autosave waits for desktop confirmation and syncs the grade, geometry and quantities in both directions',async t=>{
 const {call,doc,project,sync,link}=await fixture(t)
 const {session}=await call(link)
 const expires=session.expires
 const design=structuredClone(doc)
 design.custom[0].x=830
 design.custom.push({...design.custom[0],x:-830,uid:randomUUID()})
 design.adjustments={[bill(design)[0].key]:{material:'QA-WEB',price:125}}
 const put=(data={},status=200,who='A')=>call(link,{revision:1,design,expires,...data},who,status,'PUT')
 await sync({revision:0})
 assert.equal((await call(link)).session.last_seen,0)
 await put({},410)
 await sync({revision:1})
 await put({},404,'B')
 await put({expires:expires+1},410)
 await put({archived:true},422)
 await put({design:{...design,title:''}},422)
 await put({design:{...design,uid:randomUUID()}},422)
 await put({design:{...design,custom:design.custom.map(p=>({...p,label:''}))}},422)
 assert.equal((await call(project)).revision,1)
 assert.equal((await put()).revision,2)
 assert.equal((await put()).revision,2) // lost response, same commit
 assert.equal((await call(project+'/history')).history.length,2)
 const received=await sync({revision:1})
 assert.equal(received.revision,2)
 assert.deepEqual(received.parts.filter(p=>p.material==='QA-WEB').map(p=>p.x),[830,-830])
 assert.equal(bill((await call(project)).design)[0].qty,2)
 const changed=received.parts.map(({lines,...p},i)=>({...p,from:p.uid,...(i===5?{material:'QA-CAD'}:{})}))
 await sync({edit:{revision:2,request:randomUUID(),parts:changed}})
 await put({revision:2},409)
 const next=await call(project)
 assert.equal(next.revision,3)
 assert.equal(bill(next.design)[5].material,'QA-CAD')
 assert.equal((await put({revision:3,design:{...next.design,notes:'subsequent web edit'}})).revision,4)
 await call(link,{stop:true})
 await put({revision:4},410)
 assert.equal((await call(project)).revision,4)
})
test('Queued web changes cannot cross a disconnect, expiry, archive or account switch',async t=>{
 const {DB,call,doc,project,sync,link}=await fixture(t)
 await sync({revision:1})
 const {expires}=(await call(link)).session
 const pending={revision:1,expires,design:{...doc,tag:'queued'}}
 await sync({stop:true})
 await call(link,pending,'A',410,'PUT')
 const key=randomBytes(32).toString('hex')
 const device=createHash('sha256').update(key).digest('hex').slice(0,24).toUpperCase()
 const newer=(await call(link,{device,revision:1})).session
 await call('cad-link',{secret:key,revision:1},null)
 assert.notEqual(newer.expires,expires)
 await call(link,pending,'A',410,'PUT')
 await call(link,pending,'B',404,'PUT')
 DB.prepare('UPDATE phs_cad_sessions SET expires=1 WHERE device=? RETURNING expires').bind(device).first()
 await call(link,{...pending,expires:newer.expires},'A',410,'PUT')
 await call(project,{revision:1,design:doc,archived:true},'A',200,'PUT')
 await call(link,pending,'A',404,'PUT')
 assert.equal((await call(project)).revision,2)
})
test('Only a live device can edit, no foreign IDs or empty/duplicate assemblies',async t=>{
 const {DB,call,project,sync,parts,pair}=await fixture(t)
 for(const bad of [[],[parts[0],parts[0]],[{...parts[0],from:randomUUID()}],[{...parts[0],width:-1}],[{...parts[0],price:99}]]){
  await sync({edit:{parts:bad,revision:1,request:randomUUID()}},422)
 }
 assert.equal((await call(project)).revision,1)
 DB.prepare('UPDATE phs_cad_sessions SET expires=1 WHERE device=? RETURNING expires').bind(pair.device).first()
 await sync({},401)
})
test('Block recreation preserves BOM order, immediate native erase undo restores the original ID',async t=>{
 const {call,project,sync,parts}=await fixture(t)
 const edit=(revision,ps)=>sync({edit:{revision,request:randomUUID(),parts:ps}})
 await edit(1,[...parts.slice(1),{...parts[0],x:-50,width:750}])
 const v2=(await call(project)).design
 assert.deepEqual(v2.custom.map(p=>p.uid),parts.map(p=>p.uid))
 assert.equal(bill(v2)[0].label,parts[0].label)
 await edit(2,parts.slice(1))
 assert.equal((await call(project)).design.custom.length,4)
 await edit(3,[...parts].reverse())
 assert.deepEqual((await call(project)).design.custom.map(p=>p.uid),parts.map(p=>p.uid))
})
test('Archive and restore invalidate the old link',async t=>{
 const {call,project,sync,doc}=await fixture(t)
 for(const revision of [1,2])await call(project,{revision,design:doc,archived:revision===1},'A',200,'PUT')
 await sync({},401)
})
