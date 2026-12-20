import {projects} from '../worker/index.js'
import {editorScope} from '../worker/account.js'
import {openDatabase} from '../scripts/preview-db.mjs'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {test} from 'node:test'
const root='https://localhost',room='/api/demo/workbook/supportiq'
function testCloud(){
 const db=openDatabase(),files=new Map(),env={BUCKET:{put:async(k,v)=>files.set(k,v),get:async k=>({arrayBuffer:async()=>files.get(k).buffer})}}
 async function login(role){
  const owner=crypto.randomUUID(),token=randomBytes(32).toString('hex')
  const scope=await editorScope(owner)
  if(role!=='Guest')env['PHS_IQ_'+role.toUpperCase().replaceAll(' ','_')]=scope
  db.prepare('INSERT INTO phs_accounts(owner,email,salt,verifier,recovery,created) VALUES(?,?,?,?,?,?)').bind(owner,role.replaceAll(' ','-')+'@example.test','a','b','c',Date.now()).all()
  db.prepare('INSERT INTO phs_sessions(owner,digest,expires,generation) SELECT owner,?,?,generation FROM phs_accounts WHERE owner=?').bind(createHash('sha256').update(token).digest('hex'),Date.now()+60000,owner).all()
  return async(data,status=200,search='',headers={},workspace=room)=>{
   const res=await projects(new Request(root+workspace+search,{method:data?'POST':'GET',headers:{origin:root,'x-phs-simulation':'workbook-v1','x-phs-editor':scope,'x-phs-project':'1','content-type':'application/json',cookie:'__Host-phs='+token,...headers},body:data?JSON.stringify(data):undefined}),db,env)
   const r=await res.json()
   assert.equal(res.status,status,r.error||'Unexpected status')
   return r
  }
 }
 return {db,login,env}
}
const draft={format:'phs-supportiq-1',jobs:[{number:'90001',client:'Test',project:'Test',phase:4,decision:'Fake',lines:[{tag:'one',qty:1,hot:5000,span:1600,travel:5,ins:0,dn:100,temp:50,kind:'Variable',mount:'B'}]}]}
test('Shared demo rate proposals require distinct roles and cannot be overwritten on save',async()=>{
 const {db,login}=testCloud()
 try{
  const eng=await login('Engineering'),purchase=await login('Purchase'),director=await login('Director')
  const c=(version,input)=>({version,job:'90001',action:'desk',input})
  await eng({action:'save',version:0,store:draft})
  const propose={kind:'propose',source:'TEST',sourceRange:'Rate B2:B16',card:Array(15).fill(30),effective:'2025-01-01'}
  await eng(c(1,propose),403)
  await purchase(c(1,propose))
  const decision=c(2,{kind:'decide',id:1,note:'Simulated',approved:true})
  await purchase(decision,403)
  await director(decision)
  const apply=c(3,{kind:'apply',id:1})
  await director(apply,403)
  const {store}=await eng(apply)
  assert.equal(store.desk.applications.length,1)
  assert.deepEqual(store.jobs[0].rates,propose.card)
  store.desk.masters[0].decision.note='forged'
  store.jobs[0].rates[0]=55
  await eng({action:'save',version:4,store},422)
  store.jobs[0].rates[0]=30
  await eng({action:'save',version:4,store})
  assert.equal((await director()).store.desk.masters[0].decision.note,'Simulated')
  assert.equal((await eng(undefined,200,'?version=1')).store.desk,undefined)
 }finally{db.close()}
})
test('SupportIQ protects demo rooms, versions and workflow state independently of catalog roles',async()=>{
 const {db,login}=testCloud()
 try{
 const eng=await login('Engineering'),director=await login('Director'),guest=await login('Guest')
 const save={action:'save',version:0,store:draft}
 await guest(undefined,403);await director(save,403)
 await eng(save,412,'',{'x-phs-editor':'stale'})
 await eng(save,403,'',{origin:'https://other.example'})
 const open=await eng(save)
 assert.equal(open.version,1)
 assert.equal(open.store.jobs[0].phase,0)
 assert.equal(open.store.jobs[0].decision,'')
 await eng(save,409)
 await eng({...save,version:1,role:'Director'},400)
 const copy=await director()
 assert.deepEqual(copy.store,open.store)
 assert.equal(copy.history[0].permission,'Engineering')
 const next=await eng({...save,store:copy.store,version:1})
 assert.equal(next.version,2)
 assert.equal((await director(undefined,200,'?version=1')).version,1)
 await guest(undefined,403,'?version=1')
 await eng(undefined,404,'?file=1')
 await eng({action:'submit',version:2,base64:'AAAAAAAAAAAAAAAAAAAAAAAA',fileName:'bad.xlsx'},422)
 assert.equal((await director()).version,2)
 }finally{db.close()}
})
test('Role inbox follows pricing return, resubmission and approval without modifying enquiry versions',async()=>{
 const {db,login}=testCloud()
 try{
  const eng=await login('Engineering'),director=await login('Director'),guest=await login('Guest')
  const notices=fn=>fn(undefined,200,'?notifications=1')
  await guest(undefined,403,'?notifications=1')
  const store=structuredClone(draft),job=store.jobs[0].number
  store.jobs[0].due='2027-06-20'
  const move=(version,reason='')=>({action:'advance',job,version,reason,accept:true})
  await eng({action:'save',version:0,store})
  await eng(move(1))
  await eng(move(2,'Checked demo exceptions'))
  assert.equal((await notices(director)).unread,0)
  await eng(move(3))
  await eng(move(3),409)
  await eng(move(4,'Self approval'),403)
  const inbox=await notices(director)
  assert.equal(inbox.unread,1)
  assert.equal(inbox.items[0].kind,'requested')
  const msg=inbox.items[0].delivery
  assert.equal(msg.email,'simulated')
  assert.equal(msg.whatsapp,'simulated')
  assert.equal(msg.target,'Director')
  assert(msg.chat.includes(msg.link)&&msg.text.includes(msg.link)&&msg.link.includes('review=4'))
  assert.equal((await eng()).history[0].delivery.subject,msg.subject)
  assert.deepEqual(inbox.items[0].jobs,[job])
  assert.equal((await notices(eng)).unread,0)
  const read={action:'seen',room:'workbook',version:4}
  await eng(read,404)
  await guest(read,403)
  assert.equal((await director(read)).unread,0)
  assert.equal((await director(read)).unread,0)
  assert.equal((await director()).version,4)
  const back={action:'returnPrice',job,version:4,reason:'Confirm the coating allowance'}
  await eng(back,403)
  await director({...back,reason:' '},400)
  const corrected=await director(back)
  assert.equal(corrected.store.jobs[0].phase,1)
  assert.equal(corrected.store.jobs[0].rev,1)
  assert.equal((await notices(eng)).items[0].detail,back.reason)
  await director({...back,version:5},409)
  await eng(move(5,'Coating confirmed'))
  await eng(move(6))
  assert.equal((await notices(director)).unread,1)
  assert.equal((await director(undefined,200,'?review=7')).focus,job)
  await director(move(7,'Cost checked'))
  await director(move(7,'Cost checked'),409)
  const done=await notices(eng)
  assert.deepEqual(done.items.map(x=>x.kind),['approved','returned'])
  assert.equal(done.unread,2)
  assert.deepEqual(done.items.map(n=>n.delivery.target),['Engineering','Engineering'])
  assert(!JSON.stringify(done.items[1].delivery).includes(back.reason))
  assert.equal((await director()).history.filter(h=>h.delivery?.email==='simulated'&&h.delivery.whatsapp==='simulated').length,4)
  assert.equal((await eng()).store.jobs[0].phase,4)
  assert.equal((await notices(director)).items.length,2)
 }finally{db.close()}
})
test('A saved approval survives a permitted cost edit after validation changes object key order',async()=>{
 const {db,login}=testCloud()
 try{
  const {scopeOf}=await import('../src/iqCase.ts')
  const {validateJob}=await import('../src/supportIQ.ts')
  const eng=await login('Engineering')
  const j=validateJob({...draft.jobs[0],phase:2,decision:''})
  const l=j.lines[0]
  l.reply={id:'P03',answers:{},scope:scopeOf(j,l),digest:'a'.repeat(64),reference:'Training',decision:'Confirm',reason:'Test',
   preparer:'QA preparer',reviewer:'QA reviewer',reviewed:'2026-01-01',approver:'QA Director',at:new Date().toISOString(),
   summary:'Example',price:[100,...Array(14).fill(0)]}
  const store={format:'phs-supportiq-1',jobs:[validateJob(j)]}
  db.prepare('INSERT INTO phs_iq_demo_revisions(room,version,updated,actor,permission,event,title,body) VALUES (?,?,?,?,?,?,?,?)')
   .bind('workbook',1,new Date().toISOString(),'QA','Engineering','Testing','90001',JSON.stringify({store})).all()
  const edit=structuredClone(store);edit.jobs[0].freight=250
  const changed=structuredClone(edit);changed.jobs[0].lines[0].span+=5
  await eng({action:'save',store:changed,version:1},422)
  const after=await eng({action:'save',store:edit,version:1})
  assert.equal(after.store.jobs[0].freight,250)
  assert.equal(after.store.jobs[0].lines[0].reply.id,'P03')
 }finally{db.close()}
})
test('Server delegation, proposal seal, hold block and rehearsal survive cloud reopen',async()=>{
 const {db,login,env}=testCloud()
 try{
  const eng=await login('Engineering'),director=await login('Director'),mgr=await login('Sales Manager'),purchase=await login('Purchase')
  env.PHS_IQ_MANAGER_LIMIT='500000'
  const job='90001',store=structuredClone(draft),j=store.jobs[0]
  j.due='2028-06-01'
  j.factor=1.1
  await eng({action:'save',version:0,store},422)
  j.factor=1.4
  await eng({action:'save',version:0,store})
  const proposed={action:'activity',version:1,job,input:{kind:'Rate proposal',detail:'Illustrative only',card:Array(15).fill(100),ref:'Trial',due:'2027-01-12'}}
  await eng(proposed,403)
  const result=await purchase(proposed)
  const approval={action:'activity',version:2,job,input:{kind:'Rate approval',detail:'Test only',close:result.store.jobs[0].events[0].id}}
  await purchase(approval,403)
  const accepted=await director(approval)
  accepted.store.jobs[0].rates[1]=1
  await eng({action:'save',version:3,store:accepted.store},422)
  const move=version=>({action:'advance',version,job,reason:'Trial',accept:true})
  await eng(move(3));await eng(move(4));await eng(move(5))
  assert.equal((await mgr(undefined,200,'?notifications=1')).items[0].delivery.target,'Sales Manager')
  await director(move(6),403)
  await mgr(move(6))
  await eng(move(7),422)
  await eng({...move(7),action:'rehearse',accept:false},422)
  await eng({...move(7),action:'rehearse'})
  const done=await mgr()
  assert.equal(done.store.jobs[0].phase,5)
  assert.match(done.store.jobs[0].log.at(-1).what,/no issue/)
  assert.equal(done.store.jobs[0].events[1].role,'Director')
 }finally{db.close()}
})
test('Earlier two-role rehearsals stay private after adding department logins',async()=>{
 const {db,login,env}=testCloud()
 try{
  const eng=await login('Engineering'),sales=await login('Sales Manager'),buy=await login('Purchase')
  env.PHS_IQ_MANAGER_LIMIT='500000'
  db.prepare('INSERT INTO phs_iq_demo_revisions(room,version,updated,actor,permission,event,title,body) VALUES (?,?,?,?,?,?,?,?)')
    .bind('workbook',1,new Date().toISOString(),'QA','Engineering','Earlier room','90001',JSON.stringify({store:(await import('../src/supportIQ.ts')).parsePackage(draft)})).all()
  await sales(undefined,403)
  await buy(undefined,403,'?version=1')
  const before=await eng()
  assert.equal(before.managerLimit,0)
  await eng({action:'save',version:1,store:before.store})
  await sales(undefined,403)
  assert.equal((await eng()).team,false)
 }finally{db.close()}
})
test('Tour bookmarks are per account, room, case and mode, without workflow mutations',async()=>{
 const {db,login}=testCloud()
 try{
  const roles=['Engineering','Director','Sales Manager','Sales Assistant','Purchase','Planning','Contracts']
  const users=await Promise.all(roles.map(login)),[eng,director]=users,guest=await login('Guest')
  const jobs=['22925','23495','23924'].map(number=>({...draft.jobs[0],number}))
  const payload={action:'save',version:0,store:{...draft,jobs}}
  const path='?tour=1'
  const first={job:'22925',mode:'mine',status:'active',base:0,id:'queue'}
  await eng(first,404,path)
  const initial=await eng(payload)
  await guest(undefined,403,path)
  await guest(first,403,path)
  await director(first,403,path,{origin:'https://other.example'})
  await eng(first,412,path,{'x-phs-editor':'different'})
  await eng(first,401,path,{cookie:''})
  for(const bad of [{job:'90001'},{mode:'other'},{recipient:'other'},{status:'finished'},{base:-1},{id:'made-up'},{id:'Rate approval'}]){
   await eng({...first,...bad},400,path)
  }
  for(const [i,user] of users.entries()){
   assert.deepEqual((await user()).tours,[])
   for(const job of jobs)for(const mode of ['mine','team']){
    const put={...first,mode,job:job.number,id:i%2?'schedule':'queue'}
    const {mark}=await user(put,200,path)
    assert.equal(mark.revision,1)
    assert.deepEqual((await user(put,200,path)).mark,mark)
   }
   const rows=(await user(undefined,200,path)).tours
   assert.equal(rows.length,6)
   assert.equal(rows[0].job,'23924')
   assert.equal(rows[0].mode,'team')
   assert.equal(rows[0].id,i%2?'schedule':'queue')
  }
  const second={...first,id:'phase1',base:1,status:'paused'}
  assert.equal((await eng(second,200,path)).mark.revision,2)
  await eng({...second,id:'phase2'},409,path)
  const end={...first,id:'quiz',status:'finished',base:2}
  await eng(end,200,path)
  await eng(second,409,path)
  const restored=await eng()
  assert.equal(restored.tours[0].status,'finished')
  assert.equal(restored.tours[0].revision,3)
  assert.equal((await director()).tours.find(x=>x.mode==='mine'&&x.job==='22925').id,'schedule')
  assert.deepEqual(restored.store,initial.store)
  assert.deepEqual(restored.history,initial.history)
  assert.equal(restored.version,1)
  assert.equal((await eng(undefined,200,'?notifications=1')).unread,0)
  const other='/api/demo/'+crypto.randomUUID()+'/supportiq'
  await eng(payload,200,'',{},other)
  assert.deepEqual((await eng(undefined,200,path,{},other)).tours,[])
  await eng(first,200,path,{},other)
  assert.equal((await eng()).tours[0].status,'finished')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM phs_iq_demo_tours').bind().first().n,43)
 }finally{db.close()}
})
test('Director training report counts explicit steps, preserves gaps and rejects other readers',async()=>{
 const {db,login,env}=testCloud()
 try{
  const {trainingRows,totals}=await import('../src/iqTraining.ts')
  const roles=['Engineering','Director','Sales Manager','Sales Assistant','Purchase','Planning','Contracts']
  const users=await Promise.all(roles.map(login)),[eng,director]=users
  const jobs=['22925','23495','23924'].map(number=>({...draft.jobs[0],number}))
  const payload={action:'save',version:0,store:{...draft,jobs}}
  await eng(payload)
  for(const user of users.filter(u=>u!==director))await user(undefined,403,'?training=1')
  await director(undefined,401,'?training=1',{cookie:''})
  await director(payload,403,'?training=1')
  const report=()=>director(undefined,200,'?training=1')
  const a=await report()
  assert.equal(a.roles.length,7)
  assert.equal(trainingRows(a).length,42)
  assert.equal(totals(trainingRows(a)).done,0)
  const first={job:'22925',mode:'mine',status:'active',base:0,id:'queue'}
  await eng({...first,completed:['quiz']},400,'?tour=1')
  await eng({...first,completed:['Rate approval']},400,'?tour=1')
  await eng({...first,completed:['room','room']},200,'?tour=1')
  await eng({...first,base:1,id:'quiz',completed:['queue']},200,'?tour=1')
  await eng({...first,base:1,id:'register',completed:['register']},409,'?tour=1')
  await eng({...first,base:2,id:'quiz',status:'finished'},200,'?tour=1')
  const snap=await report()
  assert.ok(!JSON.stringify(snap).includes(env.PHS_IQ_ENGINEERING))
  assert.equal(snap.version,1)
  const rows=trainingRows(snap)
  const r=rows.find(x=>x.role==='Engineering'&&x.job==='22925'&&x.mode==='mine')
  assert.equal(r.status,'Steps pending')
  assert.equal(r.next.id,'register')
  assert.equal(r.done,3)
  assert.equal(totals(rows).done,3)
  assert.equal(totals(rows).complete,0)
  await eng({...first,base:3,id:'room',completed:[]},200,'?tour=1')
  assert.equal(totals(trainingRows(await report())).done,3)
  await eng({...first,base:4,id:'quiz',completed:r.steps.map(s=>s.id),status:'finished'},200,'?tour=1')
  assert.equal(totals(trainingRows(await report())).complete,1)
  const other='/api/demo/'+crypto.randomUUID()+'/supportiq'
  await eng(payload,200,'',{},other)
  assert.equal((await director(undefined,200,'?training=1',{},other)).marks.length,0)
  db.prepare('UPDATE phs_iq_demo_tours SET completed=NULL WHERE room=?').bind('workbook').all()
  const legacy=trainingRows(await report())
  assert.equal(totals(legacy).done,1)
  assert.equal(legacy.find(x=>x.legacy).status,'Earlier bookmark')
  delete env.PHS_IQ_ENGINEERING
  assert.equal((await report()).marks.length,0)
 }finally{db.close()}
})
test('Only a Director can reset one or all demo learners, atomically and without changing business records',async()=>{
 const {db,login,env}=testCloud()
 try{
  const {roles}=await import('../src/iqProcess.ts')
  const {trainingRows,totals}=await import('../src/iqTraining.ts')
  const users=await Promise.all(roles.map(login)),[eng,director]=users
  const jobs=['22925','23495','23924'].map(number=>({...draft.jobs[0],number}))
  const payload={action:'save',version:0,store:{...draft,jobs}}
  const initial=await eng(payload)
  const other='/api/demo/'+crypto.randomUUID()+'/supportiq'
  await eng(payload,200,'',{},other)
  const tour='?tour=1',reset='?resetTraining=1',report=()=>director(undefined,200,'?training=1')
  const first={job:'22925',mode:'mine',id:'quiz',status:'finished',completed:['room','quiz'],base:0}
  await eng(first,200,tour,{},other)
  for(const user of users)for(const job of jobs)for(const mode of ['mine','team']){
   await user({...first,mode,job:job.number},200,tour)
  }
  const before=await report()
  assert.equal(before.marks.length,42)
  const one={target:'Engineering',versions:{Engineering:before.versions.Engineering}}
  const all={target:'all',versions:before.versions}
  for(const user of users.filter(u=>u!==director))await user(one,403,reset)
  await director(undefined,403,reset)
  await director(one,401,reset,{cookie:''})
  await director(one,403,reset,{origin:'https://example.invalid'})
  await director(one,403,reset,{'x-phs-project':'0'})
  await director(one,403,reset,{'x-phs-simulation':'off'})
  await director(one,403,reset+'&tour=1')
  for(const bad of [{...one,recipient:'other'},{...one,target:'all'},{...one,target:'Guest',versions:{Guest:0}},{...one,room:'workbook'},{...one,versions:{Engineering:-1}}])await director(bad,400,reset)
  assert.deepEqual((await report()).marks,before.marks)
  const newer=await users[5]({...first,base:1},200,tour)
  await director(all,409,reset)
  assert.equal((await report()).marks.length,42)
  const prior=await report(),single=await director(one,200,reset)
  assert.deepEqual(single.marks,prior.marks.filter(r=>r.role!=='Engineering'))
  assert.ok(!JSON.stringify(single).includes(env.PHS_IQ_ENGINEERING))
  assert.equal(single.personal.tours.length,6)
  assert.equal(totals(trainingRows(single).filter(r=>r.role==='Engineering')).done,0)
  const cleaned=await eng()
  assert.deepEqual(cleaned.tours,[])
  assert.equal(cleaned.tourBases.length,6)
  assert.ok(cleaned.tourBases.every(t=>t.revision===2))
  await director(one,409,reset)
  await eng({...first,base:1},409,tour)
  await eng(first,409,tour)
  const fresh={...first,id:'room',status:'active',completed:[],base:2}
  const started=await eng(fresh,200,tour)
  assert.deepEqual(started.mark.completed,[])
  await eng({...fresh,base:1,completed:['room','quiz']},409,tour)
  await eng({...fresh,id:'queue',completed:['room'],base:3},200,tour)
  assert.equal(totals(trainingRows(await report()).filter(r=>r.role==='Engineering')).done,1)
  const team=await director({target:'all',versions:(await report()).versions},200,reset)
  assert.deepEqual(team.marks,[])
  assert.equal(team.personal.tourBases.length,6)
  assert.equal(totals(trainingRows(team)).done,0)
  assert.ok(trainingRows(team).every(r=>r.status==='Not started'&&r.pending===r.total))
  for(const user of users){
   const blank=await user(undefined,200,tour)
   assert.deepEqual(blank.tours,[])
   assert.equal(blank.tourBases.length,6)
  }
  await users[5]({...first,base:newer.mark.revision},409,tour)
  assert.deepEqual((await eng(undefined,200,tour,{},other)).tours[0].completed,first.completed)
  const after=await eng()
  for(const key of ['version','history','store','pending','updated'])assert.deepEqual(after[key],initial[key])
  assert.equal((await eng(undefined,200,'?notifications=1')).unread,0)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM phs_iq_demo_revisions').bind().first().n,2)
 }finally{db.close()}
})
