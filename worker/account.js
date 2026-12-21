import {accountMail} from './mail.js'
import {scrypt} from '@noble/hashes/scrypt.js'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {z} from 'zod'

const utf8=new TextEncoder()
function equalBytes(a,b){
 if(a.length!==b.length)return false
 if(crypto.subtle.timingSafeEqual)return crypto.subtle.timingSafeEqual(a,b)
 let mismatch=0
 for(let i=0;i<a.length;i++)mismatch|=a[i]^b[i]
 return mismatch===0
}
const random=n=>bytesToHex(crypto.getRandomValues(new Uint8Array(n)))
const hash=async text=>bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(text))))
const derive=(pass,salt)=>scrypt(utf8.encode(pass.normalize('NFC')),hexToBytes(salt),{N:16384,r:8,p:5,dkLen:32})
const lifetime=12*60*60
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}
const send=(status,data,cookie)=>Response.json(data,{status,headers:cookie?{...headers,'Set-Cookie':cookie}:headers})
const error=(status,message)=>send(status,{error:message})
const invalid=()=>error(401,'The email or password is incorrect.')
const local=req=>new URL(req.url).protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(new URL(req.url).hostname)
const cookieName=req=>local(req)?'phs_local':'__Host-phs'
const cookie=(req,value,age)=>cookieName(req)+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(local(req)?'':'; Secure')
async function sessionId(req){
 const prefix=cookieName(req)+'='
 const value=req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(prefix))?.slice(prefix.length)
 return /^[a-f0-9]{64}$/.test(value||'')?hash(value):null
}

export async function editorScope(owner){
 return hash('phs-editor-v1:'+owner)
}
export async function currentAccount(req,db){
 const digest=await sessionId(req)
 if(!digest)return null
 return db.prepare('SELECT a.owner,a.email,a.verified_at,a.generation,s.expires FROM phs_sessions s JOIN phs_accounts a ON s.owner=a.owner AND s.generation=a.generation WHERE s.digest=? AND s.expires>?').bind(digest,Date.now()).first()
}
// A session identifies the account. Roles are assigned only by server configuration.
export function roleFor(scope,env){
 if(!scope||env.PHS_PRODUCT_DESIGNER===env.PHS_PRODUCT_MANAGER)return null
 return scope===env.PHS_PRODUCT_DESIGNER?'designer':scope===env.PHS_PRODUCT_MANAGER?'manager':null
}
export function iqRoleFor(scope,env){
 if(!scope||roleFor(scope,env))return null
 const matches=['Engineering','Director','Sales Manager','Sales Assistant','Purchase','Planning','Contracts'].filter(
  name=>env['PHS_IQ_'+name.toUpperCase().replaceAll(' ','_')]===scope)
 return matches.length===1?matches[0]:null
}
async function info(account,env){
 const scope=await editorScope(account.owner)
 return {email:account.email,verified:!!account.verified_at,scope,expires:account.expires,role:roleFor(scope,env),...(iqRoleFor(scope,env)?{iqRole:iqRoleFor(scope,env)}:{})}
}
async function limit(db,key,max,now){
 const row=await db.prepare('INSERT INTO phs_auth_limits (bucket,attempts,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN expires<=? THEN 1 ELSE attempts+1 END, expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING attempts')
  .bind(await hash(key),now+600000,now,now).first()
 return row.attempts<=max
}
async function issue(req,db,env,user,recoveryCode,notified){
 const token=random(32),expires=Date.now()+lifetime*1000
 const old=await sessionId(req)
 if(old)await db.prepare('DELETE FROM phs_sessions WHERE digest=?').bind(old).all()
 const issued=await db.prepare('INSERT INTO phs_sessions (digest,owner,generation,expires) SELECT ?,owner,generation,? FROM phs_accounts WHERE owner=? AND generation=? RETURNING owner')
  .bind(await hash(token),expires,user.owner,user.generation).first()
 if(!issued)return invalid()
 return send(200,{account:await info({...user,expires},env),recoveryCode,notified},cookie(req,token,lifetime))
}
const address=z.string().trim().toLowerCase().max(254).email()
const challengeRequest=z.object({email:address,purpose:z.enum(['register','reset','confirm'])}).strict()
const confirmation=z.object({email:address,code:z.string().max(16)}).strict()
const credentials=z.object({email:address,password:z.string().min(1).max(256),code:z.string().max(96).optional()}).strict()
const wrongCode=()=>error(401,'The email code is invalid or expired. Check the latest message or request a new code.')
const unavailable=()=>error(503,'Email delivery is unavailable. Please try again in a few minutes.')
const throttled=()=>error(429,'Too many attempts. Wait ten minutes before trying again.')
async function proof(env,challenge,code){
 const key=await crypto.subtle.importKey('raw',utf8.encode(env.PHS_MAIL_SIGNING_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return bytesToHex(new Uint8Array(await crypto.subtle.sign('HMAC',key,utf8.encode('phs-mail:'+challenge+':'+code))))
}
async function requestCode(db,env,email,purpose,user,now,ip){
 if(!env.PHS_MAIL_SIGNING_KEY){console.error('PHS mail delivery missing key');return unavailable()}
 if(!await limit(db,'send:'+ip,20,now)||!await limit(db,'mail:'+purpose+':'+email,4,now))return throttled()
 const accepted=()=>send(200,{requested:true})
 // Unverified legacy accounts require a signed-in confirmation first.
 const eligible=purpose==='register'?!user:purpose==='reset'?!!user?.verified_at:!!user&&!user.verified_at
 const challenge=random(24)
 let value
 do{value=crypto.getRandomValues(new Uint32Array(1))[0]}while(value>=4200000000)
 const code=String(value%100000000).padStart(8,'0')
 const digest=await proof(env,challenge,code)
 await db.prepare('DELETE FROM phs_email_actions WHERE expires<=?').bind(now).all()
 const row=await db.prepare(`INSERT INTO phs_email_actions(email,purpose,owner,generation,challenge,digest,issued,expires)
  VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(email,purpose) DO UPDATE SET
  owner=excluded.owner,generation=excluded.generation,challenge=excluded.challenge,digest=excluded.digest,
  issued=excluded.issued,expires=excluded.expires,attempts=0 WHERE phs_email_actions.issued<=? RETURNING challenge`)
  .bind(email,purpose,user?.owner??null,user?.generation??null,challenge,digest,now,now+600000,now-60000).first()
 if(!row)return error(429,'Please wait one minute between code requests. Use the most recent code.')
 if(!eligible)return accepted()
 try{await accountMail(env,email,purpose,code)}
 catch{
  await db.prepare('DELETE FROM phs_email_actions WHERE challenge=?').bind(challenge).all()
  return unavailable()
 }
 return accepted()
}
async function claim(db,env,email,purpose,code,user){
 if(!env.PHS_MAIL_SIGNING_KEY||!/^\d{8}$/.test(code||''))return false
 const row=await db.prepare(`UPDATE phs_email_actions SET attempts=attempts+1
  WHERE email=? AND purpose=? AND expires>? AND attempts<5 RETURNING *`).bind(email,purpose,Date.now()).first()
 if(!row||row.owner!==(user?.owner??null)||row.generation!==(user?.generation??null))return false
 if(!equalBytes(hexToBytes(row.digest),hexToBytes(await proof(env,row.challenge,code))))return false
 return !!await db.prepare('DELETE FROM phs_email_actions WHERE email=? AND purpose=? AND challenge=? AND expires>? RETURNING challenge')
  .bind(email,purpose,row.challenge,Date.now()).first()
}
async function notify(env,email,kind){
 try{await accountMail(env,email,kind);return true}catch{return false}
}
export async function accountApi(req,db,readBody,env){
 const url=new URL(req.url),path=url.pathname
 if(path==='/api/account'&&req.method==='GET'){
  const user=await currentAccount(req,db)
  return send(200,{account:user?await info(user,env):null})
 }
 if(req.method!=='POST')return error(405,'Use the project sign-in form.')
 if(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('x-phs-project')!=='1')return error(403,'Use the project sign-in form.')
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return error(415,'JSON required.')
 if(path==='/api/account/logout'){
  const key=await sessionId(req)
  if(key)await db.prepare('DELETE FROM phs_sessions WHERE digest=?').bind(key).all()
  return send(200,{account:null},cookie(req,'',0))
 }
 const action=path.match(/^\/api\/account\/(login|register|recover|request-code|confirm|reset)$/)?.[1]
 if(!action)return error(404,'Account action not found.')
 let body
 try{body=await readBody(req,4096)}catch{return error(400,'Invalid request.')}
 if(body===null)return error(413,'Account details are too long.')
 const schema=action==='request-code'?challengeRequest:action==='confirm'?confirmation:credentials
 const data=schema.safeParse(body)
 if(!data.success)return error(400,'Check your email address and the required fields.')
 const {email,password,code,purpose}=data.data
 if(password!==undefined&&action!=='login'&&(Array.from(password.normalize('NFC')).length<15||!password.trim()||password.trim().toLowerCase()===email))
  return error(400,'Use a unique password of at least 15 characters.')
 const now=Date.now(),ip=req.headers.get('cf-connecting-ip')
 if(!await limit(db,'source:'+(ip||'shared'),ip?60:240,now))return throttled()
 if(action!=='request-code'&&!await limit(db,'account:'+email,12,now))return throttled()
 await db.prepare('DELETE FROM phs_auth_limits WHERE expires<=?').bind(now).all()
 await db.prepare('DELETE FROM phs_sessions WHERE expires<=?').bind(now).all()
 if(action==='confirm'||purpose==='confirm'){
  const current=await currentAccount(req,db)
  if(!current||current.email!==email||current.verified_at)return error(403,'Sign in to your unverified account first.')
  if(action==='request-code')return requestCode(db,env,email,purpose,current,now,ip||'shared')
  if(!await claim(db,env,email,action,code,current))return wrongCode()
  const updated=await db.prepare('UPDATE phs_accounts SET verified_at=? WHERE owner=? AND generation=? AND verified_at IS NULL RETURNING owner')
   .bind(now,current.owner,current.generation).first()
  return updated?send(200,{verified:true}):wrongCode()
 }
 const existing=await db.prepare('SELECT * FROM phs_accounts WHERE email=?').bind(email).first()
 if(action==='request-code')return requestCode(db,env,email,purpose,existing,now,ip||'shared')
 if(action==='login'){
  const candidate=derive(password,existing?.salt||random(16))
  if(!existing||!equalBytes(candidate,hexToBytes(existing.verifier)))return invalid()
  await db.prepare('DELETE FROM phs_auth_limits WHERE bucket=?').bind(await hash('account:'+email)).all()
  return issue(req,db,env,existing)
 }
 const salt=random(16),recoveryCode=random(24).match(/.{8}/g).join('-')
 const recovery=await hash(recoveryCode.replaceAll('-',''))
 if(action==='reset'){
  if(!existing?.verified_at||!await claim(db,env,email,'reset',code,existing))return wrongCode()
  const updated=await db.prepare('UPDATE phs_accounts SET salt=?,verifier=?,recovery=?,generation=generation+1 WHERE owner=? AND generation=? AND verified_at IS NOT NULL RETURNING owner')
   .bind(salt,bytesToHex(derive(password,salt)),recovery,existing.owner,existing.generation).first()
  if(!updated)return wrongCode()
  await db.prepare('UPDATE phs_cad_sessions SET expires=0 WHERE owner=? AND expires>0').bind(updated.owner).all()
  return send(200,{account:null,recoveryCode,notified:await notify(env,email,'changed')},cookie(req,'',0))
 }
 if(action==='recover'){
  const supplied=await hash((code||'').toLowerCase().replace(/[\s-]/g,''))
  const failure=()=>error(401,'Check your email address and recovery code.')
  if(!existing||!equalBytes(hexToBytes(supplied),hexToBytes(existing.recovery)))return failure()
  const updated=await db.prepare('UPDATE phs_accounts SET salt=?,verifier=?,recovery=?,generation=generation+1 WHERE owner=? AND recovery=? RETURNING owner,email,generation,verified_at')
   .bind(salt,bytesToHex(derive(password,salt)),recovery,existing.owner,supplied).first()
  if(!updated)return failure()
  await db.prepare('UPDATE phs_cad_sessions SET expires=0 WHERE owner=? AND expires>0').bind(updated.owner).all()
  return issue(req,db,env,updated,recoveryCode,updated.verified_at?await notify(env,email,'changed'):undefined)
 }
 // Only injected by the loopback preview server and the isolated test harness.
 const preview=env.PHS_LOCAL_ACCOUNTS===true&&!env.PHS_MAIL_SIGNING_KEY
 if(!preview&&(!await claim(db,env,email,'register',code,existing)||existing))return wrongCode()
 const owner='phs:'+crypto.randomUUID()
 const user=await db.prepare('INSERT INTO phs_accounts (owner,email,salt,verifier,recovery,created,verified_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING owner,email,generation,verified_at')
  .bind(owner,email,salt,bytesToHex(derive(password,salt)),recovery,now,preview?null:now).first()
 if(!user)return error(409,'Unable to create this account. Try signing in or use your recovery code.')
 return issue(req,db,env,user,recoveryCode,preview?undefined:await notify(env,email,'welcome'))
}
