import {isCase} from '../src/iqTourPlan.ts'
import {deskCommand} from '../src/iqDeskSchema.ts'
import {deskAction,deskRole} from '../src/iqDesk.ts'
import {resetTraining,saveTour,tourRows,trainingRows} from './iq-tour.js'
import {recordWork,eventRoles,workInput,roles} from '../src/iqProcess.ts'
import {channelJoin,compose,deliveryView,dispatchMessages} from './iq-delivery.js'
import {DOMParser as XmlParser} from '@xmldom/xmldom'
import {z} from 'zod'
import {currentAccount,editorScope,iqRoleFor} from './account.js'
import {advance,estimate,parsePackage,requiredRole,reviseIQ,validateJob} from '../src/supportIQ.ts'
import {currentReply} from '../src/iqCase.ts'
import {openSheets} from '../src/readReturn.ts'
import {reviewCells,approveReturn} from '../src/iqReturn.ts'

const int=z.number().int().nonnegative().max(1e8)
const action=z.discriminatedUnion('action',[
 z.object({action:z.literal('desk'),version:int,job:z.string().regex(/^\d{5}$/),input:deskCommand}).strict(),
 z.object({action:z.literal('activity'),version:int,job:z.string().regex(/^\d{5}$/),input:workInput}).strict(),
 z.object({action:z.literal('document'),version:int,job:z.string().regex(/^\d{5}$/),fileName:z.string().trim().max(105).regex(/^[^/\\\x00-\x1f]+\.(pdf|xlsx|csv|tsv|txt|eml|dxf)$/i),base64:z.string().min(4).max(4194304)}).strict(),
 z.object({action:z.literal('seen'),version:int,room:z.union([z.literal('workbook'),z.string().regex(/^[a-f0-9-]{36}$/)])}).strict(),
 z.object({action:z.literal('returnPrice'),version:int,job:z.string().regex(/^\d{5}$/),reason:z.string().trim().min(2).max(320)}).strict(),
 z.object({action:z.literal('save'),version:int,store:z.unknown()}).strict(),
 z.object({action:z.literal('submit'),version:int,fileName:z.string().trim().max(190).regex(/^[^/\\\x00-\x1f]+\.xlsx$/i),base64:z.string().min(20).max(4194304)}).strict(),
 z.object({action:z.literal('approve'),version:int,digest:z.string().length(64),confirm:z.literal(true)}).strict(),
 z.object({action:z.literal('reject'),version:int,digest:z.string().length(64),reason:z.string().trim().min(2).max(320)}).strict(),
 ...['advance','revise','rehearse'].map(key=>z.object({action:z.literal(key),version:int,job:z.string().regex(/^\d{5}$/),reason:z.string().max(400),accept:z.boolean()}).strict())
])
// JSON object key order may change when a validated approval is restored.
// Compare the data, keeping array order and treating omitted optional fields alike.
function same(a,b){
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>same(v,b[i]))
 const keys=Object.keys(a).filter(k=>a[k]!==undefined)
 return keys.length===Object.keys(b).filter(k=>b[k]!==undefined).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
const limits=new TextEncoder()
const plainLine=l=>({...l,reply:undefined})
const message='A newer cloud version is available. Reopen the workspace before editing.'
const b64=bytes=>{
 let buf=''
 for(let i=0;i<bytes.length;i+=8192)buf+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(buf)
}
function draft(input,saved){
 // Import ordinary enquiry values only. Workflow stages and signatures always originate here.
 const next=parsePackage(input)
 if(saved){
  if(saved.desk)next.desk=saved.desk
  if(!same(saved.tables,next.tables)||saved.jobs.some(j=>!next.jobs.find(n=>n.number===j.number)))throw Error('Use a new demo workspace to replace a package or remove enquiries.')
  next.jobs=next.jobs.map(j=>{
   const prev=saved.jobs.find(p=>p.number===j.number)
   if(!prev)return j
   if(prev.offerKey)j.offerKey=prev.offerKey
   j.events=prev.events
   const {phase,decision,basis,po,wo,handover,log,history,rev}=prev
   Object.assign(j,{phase,decision,basis,po,wo,handover,log,history,rev})
   j.lines=j.lines.map(l=>{
    const old=prev.lines.find(v=>v.uid===l.uid)
    if(old?.reply&&same(plainLine(old),plainLine(l))&&currentReply(j,{...l,reply:old.reply})&&same(j.override,prev.override))return {...l,reply:old.reply}
    return l
   })
   if((prev.events.some(e=>e.kind==='Rate approval'&&e.rev===rev)||saved.desk?.applications.some(a=>a.job===j.number))&&(!same(j.rates,prev.rates)||j.version!==prev.version||j.process.rateSource!==prev.process.rateSource||j.process.effective!==prev.process.effective))throw Error('Use the Purchase revision workflow for approved demo rates.')
   if(phase>=2&&!same(prev,j)){
    if(phase!==2)throw Error('Reopen the reviewed enquiry as a revision before editing it.')
    const permitted={...prev}
    for(const key of ['terms','rates','version','packing','freight','commission','inspection','testing','other','factor','limit','stock','override'])permitted[key]=j[key]
    permitted.lines=prev.lines.map((l,i)=>({...l,extra:j.lines[i]?.extra,reply:j.lines[i]?.reply}))
    if(!same(permitted,j))throw Error('Reopen a revision for an engineering change.')
    if(prev.lines.some((l,i)=>l.reply&&!j.lines[i]?.reply))throw Error('Reopen a revision before changing the approved cost or drawing.')
   }
   return j
  })
 }
 if(next.jobs.reduce((n,j)=>n+j.lines.length,0)>400)throw Error('Use up to 400 lines in one cloud workspace.')
 for(const j of next.jobs){
  if(!j.offerKey&&j.phase<2)j.offerKey=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase()
  estimate(j,next.tables)
 }
 return next
}
async function inbox(db,scope,role){
 const {results}=await db.prepare(`SELECT v.room,v.version,v.updated,v.permission,v.notification,r.seen_at,em.state AS email_state,wa.state AS whatsapp_state,
  SUM(CASE WHEN r.seen_at IS NULL THEN 1 ELSE 0 END) OVER () AS unread
  FROM phs_iq_demo_revisions v ${channelJoin} LEFT JOIN phs_iq_demo_reads r
  ON r.recipient=? AND r.room=v.room AND r.version=v.version
  WHERE v.notify_role=? ORDER BY (r.seen_at IS NULL) DESC,v.updated DESC,v.room DESC,v.version DESC LIMIT 60`).bind(scope,role).all()
 const items=results.map(row=>{
  const notice=JSON.parse(row.notification)
  const {room,version,updated,permission,seen_at}=row
  return {room,version,updated,permission,seen_at,...notice,delivery:deliveryView(row,notice)}
 })
 return {items,unread:results[0]?.unread??0}
}
function alertFor(kind,jobs,source,detail){
 return {kind,jobs:[...new Set(jobs)],source,detail}
}
function workbookAlert(batch,kind,detail){
 return alertFor(kind,batch.results.filter(r=>r.reply).map(r=>r.item.job),'Excel return v'+batch.version,detail)
}
export async function iqCloud(req,db,env,readBody,room){
 const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','X-PHS-Demo':room,'X-PHS-Simulation':'workbook-v1'}
 const reply=(status,data)=>Response.json(data,{status,headers})
 const fail=(status,error)=>reply(status,{error})
 const url=new URL(req.url)
 if(req.headers.get('x-phs-simulation')!=='workbook-v1'||req.headers.get('sec-fetch-site')==='cross-site')return fail(403,'Use the SupportIQ demo workspace.')
 const account=await currentAccount(req,db)
 if(!account)return fail(401,'Sign in again to open your cloud workspace.')
 const scope=await editorScope(account.owner),role=iqRoleFor(scope,env)
 if(!role)return fail(403,'A SupportIQ demo account is required.')
 if(scope!==req.headers.get('x-phs-editor'))return fail(412,'Account changed. Reload before continuing.')
 const actor=account.email
 // Only the server marks a new room as shared with all seven rehearsal roles.
 // A save or upload into a pre-existing two-person room must never broaden its audience.
 const originalRole=role==='Engineering'||role==='Director'
 const first=await db.prepare("SELECT json_extract(body,'$.team') AS shared FROM phs_iq_demo_revisions WHERE room=? AND version=1").bind(room).first()
 const shared=!first||first.shared===1
 if(!shared&&!originalRole)return fail(403,'This earlier rehearsal is restricted to its original reviewers. Use the seven-role workspace link.')
 const enabled=roles.filter(r=>iqRoleFor(env['PHS_IQ_'+r.toUpperCase().replaceAll(' ','_')],env)===r)
 const threshold=Number(env.PHS_IQ_MANAGER_LIMIT)
 const manager=shared&&enabled.includes('Sales Manager')&&Number.isFinite(threshold)&&threshold>0
 const route=q=>manager&&q.sale<threshold?'Sales Manager':'Director'
 const readStore=row=>{
  const body=JSON.parse(row.body)
  body.store=parsePackage(body.store,true)
  return body
 }
 const query=(sql,...args)=>db.prepare(sql).bind(room,...args)
 const lookup=async version=>version?query('SELECT * FROM phs_iq_demo_revisions WHERE room=? AND version=?',version).first():query('SELECT * FROM phs_iq_demo_revisions WHERE room=? ORDER BY version DESC LIMIT 1').first()
 const listing=async(row)=>{
  const history=(await query('SELECT v.version,v.updated,v.actor,v.permission,v.event,v.digest,v.file_name,v.notification,em.state AS email_state,wa.state AS whatsapp_state FROM phs_iq_demo_revisions v'+channelJoin+'WHERE v.room=? ORDER BY v.version DESC LIMIT 250').all()).results.map(row=>{
   const {notification,email_state,whatsapp_state,...event}=row
   return {...event,delivery:deliveryView(row,JSON.parse(notification))}
  })
  const rooms=(await db.prepare(`SELECT room,version,updated,title FROM phs_iq_demo_revisions r
   WHERE version=(SELECT MAX(version) FROM phs_iq_demo_revisions WHERE room=r.room)
   AND (?=1 OR json_extract(r.body,'$.team')=1)
   ORDER BY updated DESC LIMIT 100`).bind(originalRole?1:0).all()).results
  return {role,enabled,managerLimit:manager?threshold:0,version:row?.version??0,updated:row?.updated??null,history,rooms,...(row?readStore(row):{})}
 }
 const post=req.method==='POST'&&req.headers.get('origin')===url.origin&&req.headers.get('x-phs-project')==='1'&&/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')
 const reset=url.searchParams.has('resetTraining')
 if(reset||url.searchParams.has('training')){
  if(role!=='Director'||(reset?!post||url.search!=='?resetTraining=1':req.method!=='GET'))return fail(403,'Use the Director training dashboard.')
  const roster=new Map(enabled.filter(r=>shared||r==='Engineering'||r==='Director').map(r=>[r,env['PHS_IQ_'+r.toUpperCase().replaceAll(' ','_')]]))
  const row=await lookup(),store=row?readStore(row).store:null
  const routes=Object.fromEntries((store?.jobs||[]).filter(j=>isCase(j.number)).map(j=>[j.number,route(estimate(j,store.tables))]))
  if(reset){
   if(!row)return fail(409,'Save the demo workspace first.')
   const error=await resetTraining(req,readBody,db,room,roster,reply)
   if(error)return error
  }
  const progress=await trainingRows(db,room,roster)
  return reply(200,{asOf:Date.now(),version:row?.version||0,roles:[...roster.keys()],routes,...progress,
   ...(reset?{personal:await tourRows(db,room,scope,role)}:{})})
 }
 if(req.method==='GET'){
  if(url.searchParams.get('tour')==='1')return reply(200,await tourRows(db,room,scope,role))
  if(url.searchParams.get('notifications')==='1')return reply(200,await inbox(db,scope,role))
  const file=url.searchParams.get('file'),rev=url.searchParams.get('version')
  if((file||rev)&&!/^[1-9]\d{0,7}$/.test(file||rev))return fail(400,'Invalid version.')
  const row=await lookup(Number(file||rev))
  if(file){
   if(!row?.attachment)return fail(404,'This version has no upload.')
   const object=await env.BUCKET.get(row.attachment)
   if(!object)return fail(404,'Workbook unavailable.')
   const bytes=new Uint8Array(await object.arrayBuffer())
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
   if(digest!==row.digest)return fail(409,'The stored file does not match the submission.')
   return reply(200,{fileName:row.file_name,base64:b64(bytes)})
  }
  if(rev&&!row)return fail(404,'Cloud version unavailable.')
  const view=await listing(row)
  Object.assign(view,await tourRows(db,room,scope,role))
  const pick=url.searchParams.get('review')
  if(pick&&/^[1-9]\d{0,7}$/.test(pick)){
   const notice=await query('SELECT notification FROM phs_iq_demo_revisions WHERE room=? AND version=? AND notify_role=?',Number(pick),role).first()
   if(notice)view.focus=JSON.parse(notice.notification).jobs[0]
  }
  return reply(200,view)
 }
 if(!post)return fail(403,'Use the signed-in SupportIQ demo form.')
 if(url.searchParams.get('tour')==='1')return saveTour(req,readBody,db,room,scope,role,reply)
 let data
 try{data=action.parse(await readBody(req,4550000))}catch{return fail(400,'Check the action, revision and file size.')}
 if(data.action==='seen'){
  const allowed=await db.prepare('SELECT 1 AS ok FROM phs_iq_demo_revisions WHERE room=? AND version=? AND notify_role=?').bind(data.room,data.version,role).first()
  if(!allowed)return fail(404,'Notification unavailable.')
  await db.prepare('INSERT OR IGNORE INTO phs_iq_demo_reads(recipient,room,version,seen_at) VALUES (?,?,?,?)').bind(scope,data.room,data.version,new Date().toISOString()).all()
  return reply(200,await inbox(db,scope,role))
 }
 const last=await lookup()
 if(data.version!==(last?.version||0))return fail(409,message)
 const version=data.version+1,now=new Date().toISOString()
 let {store,pending}=last?readStore(last):{}
 let notification=null
 let event='',attachment=null,digest=null,fileName=null,upload
 try{
  if(data.action==='approve'||data.action==='reject'){
   if(!pending||pending.digest!==data.digest)return fail(409,'Reopen the pending workbook.')
   if(role!==pending.stage)return fail(403,'Waiting for '+pending.stage+' approval.')
   digest=pending.digest
   if(data.action==='reject'){
    event='Returned workbook v'+pending.version+' · '+data.reason
    if(role==='Director')notification=workbookAlert(pending,'returned',data.reason)
    pending=null
   }else{
    if(pending.results.some(r=>r.reply?.preparer.trim().toLowerCase()===actor.toLowerCase()))return fail(403,'The workbook preparer cannot approve their own return.')
    const drawings=pending.results.filter(r=>r.reply?.shape).length,prices=pending.results.filter(r=>r.reply?.price).length
    if(role==='Engineering'){
     pending.engineer=actor;pending.signed=now
     event='Approved '+drawings+' drawings · workbook v'+pending.version
    }else{
     if(drawings&&(!pending.engineer||pending.engineer===actor))return fail(403,'Independent Engineering approval is required.')
     event='Approved '+prices+' prices · workbook v'+pending.version
    }
    if(prices&&role==='Engineering'){
     pending.stage='Director'
     notification=workbookAlert(pending,'requested',drawings+' drawings reviewed. Review '+prices+' pricing cases.')
    }
    else{
     if(role==='Director')notification=workbookAlert(pending,'approved',prices+' pricing cases approved. The eligible updates have been applied.')
     store=approveReturn(store,{...pending,source:store},pending.engineer||'',role==='Director'?actor:'')
     for(const j of store.jobs)for(const l of j.lines)if(l.reply?.digest===digest&&l.reply.shape)l.reply.at=pending.signed
     pending=null
     event+=' · applied'
    }
   }
  }else{
   if(pending)return fail(409,'Complete or return the pending review before making changes.')
   if(data.action==='desk'){
    if(!store)return fail(409,'Save the demo workspace first.')
    if(deskRole(data.input)!==role)return fail(403,'Use the assigned demo department.')
    const result=deskAction(store,data.job,data.input,role,actor)
    store=result.store;event=result.event
   }else if(data.action==='activity'||data.action==='document'){
    const j=store?.jobs.find(j=>j.number===data.job)
    if(!j)return fail(404,'Save the demo enquiry first.')
    if(data.action==='activity'){
     if(!eventRoles(data.input.kind).includes(role))return fail(403,'Use the assigned department account.')
     const revised=recordWork(j,data.input,role,actor)
     store.jobs[store.jobs.indexOf(j)]=validateJob(revised)
     event=j.number+' · '+data.input.kind+' · '+data.input.detail.slice(0,125)
    }else{
     if(role!=='Engineering'||j.phase>1)return fail(403,'Only Engineering can file evidence in the draft.')
     upload=Uint8Array.from(atob(data.base64),s=>s.charCodeAt(0))
     if(!upload.length)return fail(422,'Empty file.')
     digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',upload)),n=>n.toString(16).padStart(2,'0')).join('')
     fileName=data.fileName
     attachment='private/supportiq/'+room+'/'+crypto.randomUUID()
     j.attachments.push('v'+version+' / '+fileName)
     validateJob(j)
     event=j.number+' · Filed source v'+version+' · '+fileName
    }
   }else if(data.action==='advance'||data.action==='rehearse'||data.action==='revise'||data.action==='returnPrice'){
    const j=store?.jobs.find(j=>j.number===data.job)
    if(!j)return fail(404,'Save this enquiry first.')
    const correction=data.action==='returnPrice'
    if(correction&&j.phase!==3)return fail(409,'Only enquiries awaiting commercial approval can be returned.')
    const price=(data.action==='advance'||correction)&&j.phase===3
    const quote=estimate(j,store.tables),reviewer=route(quote)
    if(role!==(price?reviewer:'Engineering'))return fail(403,'This step belongs to the other demo account.')
    const next=correction||data.action==='revise'?reviseIQ(j,store.tables,data.reason):advance(j,store.tables,requiredRole(j,quote),data.reason,data.accept,data.action==='rehearse')
    const row=next.log.at(-1)
    row.by=actor
    const ref='Enquiry R'+j.rev
    if(correction){
     row.what='Returned for correction · '+data.reason
     notification=alertFor('returned',[j.number],ref,data.reason)
    }else if(price)notification=alertFor('approved',[j.number],ref,data.reason.trim())
    else if(data.action==='advance'&&j.phase===2)notification=alertFor('requested',[j.number],ref,'Costing submitted. Review the estimate and approve or return it.')
    if(notification){
     notification.reviewer=reviewer
     notification.target=price?'Engineering':reviewer
    }
    store.jobs[store.jobs.indexOf(j)]=validateJob(next)
    event=j.number+' · '+row.what.slice(0,240)
   }else{
    if(role!=='Engineering')return fail(403,'Only Engineering can change the demo enquiries or submit an upload.')
    if(data.action==='save'){
     store=draft(data.store,store)
     event='Saved '+store.jobs.length+' enquiries'
    }else{
     if(!store)return fail(409,'Save the enquiries to the cloud first.')
     upload=Uint8Array.from(atob(data.base64),s=>s.charCodeAt(0))
     const file=new File([upload],data.fileName)
     const sheet=await openSheets(file,XmlParser)
     const batch=reviewCells(sheet,store),valid=batch.results.filter(r=>r.reply)
     if(!valid.length)return fail(422,'No new cases are ready for review.')
     digest=batch.digest;fileName=data.fileName
     pending={version,digest,fileName,submitted:actor,stage:valid.some(r=>r.reply.shape)?'Engineering':'Director',results:batch.results}
     if(pending.stage==='Director')notification=workbookAlert(pending,'requested','Review the submitted prices.')
     attachment='private/supportiq/'+room+'/'+crypto.randomUUID()
     event='Submitted '+valid.length+' cases · '+fileName
    }
   }
  }
 }catch(e){return fail(422,e instanceof z.ZodError?'Invalid enquiry data. Check the workbook and line values.':String(e.message||'Invalid data').slice(0,240))}
 const body=JSON.stringify({team:shared,store,pending:pending??null})
 if(limits.encode(body).length>1450000)return fail(413,'Split this package into smaller demo workspaces.')
 if(attachment)await env.BUCKET.put(attachment,upload)
 const title=store.jobs.map(j=>j.number).join(' · ').slice(0,110)
 if(notification)notification.delivery=compose(notification,room,version,env)
 const row=await query('INSERT INTO phs_iq_demo_revisions(room,version,updated,actor,permission,event,title,attachment,digest,file_name,body,notify_role,notification) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(version) FROM phs_iq_demo_revisions WHERE room=?),0)=? RETURNING version,updated',
  version,now,actor,role,event,title,attachment,digest,fileName,body,
  notification?(notification.target||(role==='Director'?'Engineering':'Director')):null,notification?JSON.stringify(notification):null,room,data.version).first()
 if(!row){
  if(attachment&&env.BUCKET.delete)await env.BUCKET.delete(attachment)
  return fail(409,message)
 }
 if(notification)await dispatchMessages(db,env,room,version,notification.delivery)
 return reply(200,await listing({...row,body}))
}
