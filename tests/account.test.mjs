import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {openDatabase} from '../scripts/preview-db.mjs'
import source from '../worker/index.js'
const worker=process.env.PHS_TEST_DIST?(await import('../dist/server/index.js')).default:source
const origin='https://test.invalid'
const random=()=>randomBytes(24).toString('hex')
function setup(t){
 const DB=openDatabase()
 t.after(()=>DB.close())
 const user={email:'Test.User@EXAMPLE.org',password:random()}
 async function call(path,data,cookie='',headers={}){
  const r=await worker.fetch(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{origin,'Content-Type':'application/json','X-PHS-Project':'1',cookie,...headers},body:data?JSON.stringify(data):undefined}),{DB,PHS_LOCAL_ACCOUNTS:true})
  const set=r.headers.get('Set-Cookie')
  assert.equal(r.headers.get('cache-control'),'private, no-store')
  return {status:r.status,body:await r.json(),cookie:set?.split(';')[0],set}
 }
 return {DB,user,call}
}
test('Private browsing requires PHS credentials. Earlier identity headers alone grant nothing',async t=>{
 const {call}=setup(t)
 const headers={'oai-authenticated-user-id':'old-id','oai-authenticated-user-email':'existing@example.org'}
 assert.equal((await call('account',null,'',headers)).body.account,null)
 assert.equal((await call('projects',null,'',headers)).status,401)
 assert.equal((await call('projects',{},'',headers)).status,401)
 const form=readFileSync('src/Account.tsx','utf8')
 const emailInput=form.match(/<input\b[^>]*\bname="email"[^>]*>/)?.[0]||''
 assert.match(emailInput,/\btype="email"/)
 assert.match(emailInput,/\brequired\b/)
 assert.match(emailInput,/readOnly=\{sent\|\|busy\}/)
 assert.match(form,/name="password"/)
 assert.doesNotMatch(readFileSync('src/Projects.tsx','utf8'),/oai-authenticated-user|oauth\/authorize/i)
})
test('Register, sign out, sign back in, session expiry and CSRF checks',async t=>{
 const {DB,user,call}=setup(t)
 const register='account/register',login='account/login'
 assert.equal((await call(register,user,'',{origin:'https://other.invalid'})).status,403)
 assert.equal((await call(register,{...user,password:'short'})).status,400)
 assert.equal((await call(register,{...user,owner:'other'})).status,400)
 const created=await call(register,user)
 assert.equal(created.status,200)
 for(const flag of ['__Host-phs=','Secure','HttpOnly','SameSite=Lax','Path=/'])assert.ok(created.set.includes(flag))
 assert.ok(created.body.recoveryCode)
 assert.equal(created.body.account.email,user.email.toLowerCase())
 assert.equal((await call(register,{...user,email:user.email.toLowerCase()})).status,409)
 const row=DB.prepare('SELECT * FROM phs_accounts').bind().first()
 assert.ok(!JSON.stringify(row).includes(user.password))
 assert.notEqual(row.recovery,created.body.recoveryCode)
 assert.equal((await call('projects',null,created.cookie)).status,200)
 assert.equal((await call('account/logout',{},created.cookie,{origin:'https://other.invalid'})).status,403)
 assert.match((await call('account/logout',{},created.cookie)).set,/Max-Age=0/)
 assert.equal((await call('projects',null,created.cookie)).status,401)
 assert.equal((await call(login,{...user,password:random()})).status,401)
 const again=await call(login,{...user,email:user.email.toLowerCase()})
 assert.notEqual(again.cookie,created.cookie)
 assert.equal(again.body.account.scope,created.body.account.scope)
 assert.ok(!again.body.recoveryCode)
 DB.prepare('UPDATE phs_sessions SET expires=0').bind().all()
 assert.equal((await call('projects',null,again.cookie)).status,401)
})
test('Recovery is single use, rotates credentials, revokes other sessions and preserves owner',async t=>{
 const {call,user}=setup(t)
 const a=await call('account/register',user),b=await call('account/login',user)
 const newer={...user,password:random()}
 const recovery={...newer,code:a.body.recoveryCode}
 assert.equal((await call('account/recover',{...newer,code:random()})).status,401)
 const reset=await call('account/recover',recovery)
 assert.equal(reset.status,200)
 assert.notEqual(reset.body.recoveryCode,a.body.recoveryCode)
 assert.equal(a.body.account.scope,reset.body.account.scope)
 assert.equal((await call('account/recover',recovery)).status,401)
 for(const session of [a,b])assert.equal((await call('projects',null,session.cookie)).status,401)
 assert.equal((await call('account/login',user)).status,401)
 assert.equal((await call('account/login',newer)).status,200)
})
test('Authentication attempts are throttled and the throttle expires',async t=>{
 const {call,user,DB}=setup(t)
 for(let i=0;i<12;i++)assert.equal((await call('account/recover',user)).status,401)
 assert.equal((await call('account/recover',user)).status,429)
 DB.prepare('UPDATE phs_auth_limits SET expires=0').bind().all()
 assert.equal((await call('account/recover',user)).status,401)
})

