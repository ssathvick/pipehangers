import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,verify,randomBytes} from 'node:crypto'
import {openDatabase} from '../scripts/preview-db.mjs'
import src from '../worker/index.js'
import {compose,dispatchMessages} from '../worker/iq-delivery.js'
const worker=process.env.PHS_TEST_DIST?(await import('../dist/server/index.js')).default:src
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const origin='https://test.invalid'
const key=privateKey.export({format:'der',type:'pkcs8'}).toString('base64')
const password=()=>randomBytes(20).toString('hex')
const email='example+test@example.org'
function setup(t){
 const DB=openDatabase(),env={DB,PHS_MAIL_SIGNING_KEY:key},inbox=[]
 t.after(()=>DB.close())
 const mock=t.mock.method(globalThis,'fetch',async(url,init)=>{
  assert.equal(url,'https://authmail.pipehangers.co.in/send.php')
  assert.equal(init.redirect,'manual')
  assert.ok(verify('sha256',Buffer.from(init.body),publicKey,Buffer.from(init.headers['X-PHS-Signature'],'base64')))
  const mail=JSON.parse(init.body)
  assert.equal(mail.from,'info@pipehangers.co.in')
  assert.equal(mail.to,email)
  inbox.push(mail)
  return Response.json({id:mail.id})
 })
 async function call(action,fields,cookie=''){
  const r=await worker.fetch(new Request(origin+'/api/account'+(action?'/'+action:''),{method:fields?'POST':'GET',headers:{origin,'Content-Type':'application/json','X-PHS-Project':'1',cookie},body:fields?JSON.stringify({email,...fields}):undefined}),env)
  return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}
 }
 const request=(purpose,cookie)=>call('request-code',{purpose},cookie)
 const code=()=>inbox.at(-1).text.match(/\b\d{8}\b/)[0]
 return {DB,env,inbox,call,request,code,mock}
}
test('A missing signing key blocks hosted registration even with a provider key',async t=>{
 const {DB,env,request,call,mock}=setup(t)
 delete env.PHS_MAIL_SIGNING_KEY
 env.PHS_RESEND_KEY='unit-test-credential'
 assert.equal((await request('register')).status,503)
 assert.equal((await call('register',{password:password()})).status,401)
 assert.equal(mock.mock.callCount(),0)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM phs_accounts').bind().first().n,0)
})

test('Only a verified registration creates a client, welcome and reset preserve the owner and invalidate sessions',async t=>{
 const {DB,call,request,code,inbox}=setup(t)
 const old={password:password()},next={password:password()}
 assert.equal((await call('register',old)).status,401)
 const req=await request('register')
 assert.equal(req.status,200)
 const pin=code()
 assert.equal(JSON.stringify(req).includes(pin),false)
 assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM phs_accounts').bind().first().n,0)
 assert.equal((await call('login',old)).status,401)
 assert.equal((await call('register',{...old,code:pin,iqRole:'Director'})).status,400)
 const user=await call('register',{...old,code:pin})
 assert.equal(user.body.account.verified,true)
 assert.equal(user.body.account.iqRole,undefined)
 assert.equal(user.body.account.role,null)
 assert.match(inbox.at(-1).subject,/Welcome/)
 assert.equal((await call('register',{...old,code:pin})).status,401)
 assert.equal((await request('reset')).status,200)
 const resetCode=code()
 const reset=await call('reset',{...next,code:resetCode})
 assert.equal(reset.body.account,null)
 assert.ok(reset.body.recoveryCode)
 assert.match(inbox.at(-1).subject,/changed/)
 assert.equal((await call('',null,user.cookie)).body.account,null)
 assert.equal((await call('reset',{...next,code:resetCode})).status,401)
 assert.equal((await call('recover',{...old,code:user.body.recoveryCode})).status,401)
 assert.equal((await call('login',old)).status,401)
 assert.equal((await call('login',next)).body.account.scope,user.body.account.scope)
})
test('Transactional sender handles verification, welcome, reset, changed and authorized SupportIQ messages',async t=>{
 const {DB,env,inbox,call,request,code,mock}=setup(t)
 const ids=new Set()
 env.PHS_RESEND_KEY='unit-test-credential'
 mock.mock.mockImplementation(async(url,init)=>{
  assert.equal(url,'https://api.resend.com/emails')
  assert.equal(init.redirect,'manual')
  assert.equal(init.method,'POST')
  assert.equal(init.headers.Authorization,'Bearer '+env.PHS_RESEND_KEY)
  assert.ok(!init.headers.Cookie)
  const id=init.headers['Idempotency-Key']
  assert.match(id,/^phs\//)
  assert.ok(!ids.has(id));ids.add(id)
  assert.ok(!init.body.includes(env.PHS_RESEND_KEY))
  const mail=JSON.parse(init.body)
  assert.equal(mail.from,'Pipe Hangers & Supports <info@pipehangers.co.in>')
  assert.equal(mail.reply_to,'info@pipehangers.co.in')
  assert.deepEqual(mail.to,[email])
  inbox.push(mail)
  return Response.json({id:crypto.randomUUID()})
 })
 assert.equal((await request('register')).status,200)
 const user=await call('register',{code:code(),password:password()})
 assert.equal(user.body.account.verified,true)
 assert.equal(user.body.notified,true)
 assert.equal((await request('reset')).status,200)
 const replacement=password()
 const reset=await call('reset',{code:code(),password:replacement})
 assert.equal(reset.body.notified,true)
 assert.equal((await call('',null,user.cookie)).body.account,null)
 assert.equal((await call('login',{password:replacement})).body.account.scope,user.body.account.scope)
 const room=crypto.randomUUID()
 env.PHS_IQ_DIRECTOR_EMAIL=email
 env.PHS_IQ_EMAIL_ROOM=room
 const msg=compose({kind:'requested',jobs:['22925'],source:'Engineering'},room,1,env)
 await dispatchMessages(DB,env,room,1,msg)
 await dispatchMessages(DB,env,room,1,msg)
 assert.equal(inbox.length,5)
 assert.deepEqual(inbox.map(x=>x.subject.split(' ')[0]),['Verify','Welcome','Reset','Your','[PHS'])
 assert.equal(ids.size,5)
})
test('A provider error, a redirect or a missing receipt invalidates the challenge without fallback',async t=>{
 const {DB,env,request,mock}=setup(t)
 env.PHS_RESEND_KEY='unit-test-credential'
 for(const response of [Response.json({message:'failed'},{status:403}),Response.redirect(origin),Response.json({})]){
  mock.mock.mockImplementation(async()=>response)
  const result=await request('register')
  assert.equal(result.status,503)
  assert.equal(DB.prepare('SELECT count(*) AS n FROM phs_email_actions').bind().first().n,0)
 }
 assert.equal(mock.mock.callCount(),3)
})

test('Rate limit, resend rotation, guess limit, expiry and failed transport',async t=>{
 const {DB,call,request,code,mock}=setup(t)
 const register=code=>call('register',{password:password(),code})
 assert.equal((await request('register')).status,200)
 const pin=code()
 assert.equal((await request('register')).status,429)
 DB.prepare('UPDATE phs_email_actions SET issued=0').bind().all()
 assert.equal((await request('register')).status,200)
 const latest=code()
 assert.equal((await register(pin)).status,401)
 for(let i=0;i<4;i++)assert.equal((await register(latest==='11111111'?'22222222':'11111111')).status,401)
 assert.equal((await register(latest)).status,401)
 DB.prepare('UPDATE phs_email_actions SET expires=0,attempts=0').bind().all()
 assert.equal((await register(latest)).status,401)
 mock.mock.mockImplementation(async()=>new Response('',{status:502}))
 assert.equal((await request('register')).status,503)
 assert.equal(DB.prepare('SELECT count(*) n FROM phs_email_actions').bind().first().n,0)
})
test('Existing unverified email needs the signed-in owner, and an intervening recovery invalidates a reset',async t=>{
 const {DB,env,call,request,inbox,code}=setup(t)
 delete env.PHS_MAIL_SIGNING_KEY
 const old={password:password()},next={password:password()}
 assert.equal((await call('register',old)).status,401)
 assert.equal((await request('register')).status,503)
 env.PHS_LOCAL_ACCOUNTS=true
 const legacy=await call('register',old)
 env.PHS_MAIL_SIGNING_KEY=key
 assert.equal(legacy.body.account.verified,false)
 assert.equal((await request('reset')).status,200)
 assert.equal(inbox.length,0)
 assert.equal((await request('confirm')).status,403)
 assert.equal((await request('confirm',legacy.cookie)).status,200)
 const pin=code()
 assert.equal((await call('confirm',{code:pin})).status,403)
 assert.equal((await call('confirm',{code:pin},legacy.cookie)).status,200)
 assert.equal((await call('',null,legacy.cookie)).body.account.verified,true)
 DB.prepare('UPDATE phs_email_actions SET issued=0').bind().all()
 await request('reset')
 const stale=code()
 assert.equal((await call('recover',{...next,code:legacy.body.recoveryCode})).status,200)
 assert.equal((await call('reset',{...old,code:stale})).status,401)
})
test('SupportIQ sends through the same sender only for an explicitly configured room',async t=>{
 const {DB,env,inbox}=setup(t)
 const room=crypto.randomUUID()
 const mail=()=>compose({kind:'requested',jobs:['22925'],source:'Engineering'},room,1,env)
 assert.equal(mail().email,'simulated')
 env.PHS_IQ_EMAIL_ROOM=room
 env.PHS_IQ_DIRECTOR_EMAIL=email
 await dispatchMessages(DB,env,room,1,mail())
 assert.equal(inbox.length,1)
 assert.match(inbox[0].subject,/SupportIQ/)
})
