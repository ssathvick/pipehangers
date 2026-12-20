import {model,applyModel,edits,mappedParts,nativeEdits,applyMapped,lifecycleEdits,applyLifecycle} from '../src/linked.ts'
import {steelPipe} from '../src/steelPipe.ts'
import {approvedLayout,reviewedLabel,profileKey} from '../src/approvedPipe.ts'
import {entries} from './catalog.js'
import {activeProfiles} from './engineering.js'
import {saveSchema} from '../src/schema.ts'
const result=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const reject=(status,error)=>result(status,{error})
const active='expires>? AND NOT EXISTS (SELECT 1 FROM phs_revisions a WHERE a.owner=phs_cad_sessions.owner AND a.id=phs_cad_sessions.project AND a.revision>phs_cad_sessions.start_rev AND a.archived=1)'
export async function manage(req,db,owner,id,read){
 const now=Date.now()
 const row=await db.prepare('SELECT revision,archived,design FROM phs_revisions WHERE owner=? AND id=? ORDER BY revision DESC LIMIT 1').bind(owner,id).first()
 if(!row||row.archived)return reject(404,'Open an active project first.')
 if(req.method==='GET'){
  const session=await db.prepare('SELECT expires,last_seen FROM phs_cad_sessions WHERE owner=? AND project=? AND '+active+' ORDER BY expires DESC LIMIT 1').bind(owner,id,now).first()
  return result(200,{session,revision:row.revision})
 }
 if(!['POST','PUT'].includes(req.method)||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-phs-project')!=='1'||req.headers.get('sec-fetch-site')==='cross-site')return reject(403,'Use PHS Draw or CAD to manage links.')
 let body
 try{body=await read(req)}catch{return reject(400,'Invalid request.')}
 if(req.method==='PUT'){
  if(body===null)return reject(413,'Split the assembly into smaller projects.')
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return reject(415,'JSON required.')
  const saved=saveSchema.safeParse(body)
  if(!saved.success||saved.data.archived||!Number.isSafeInteger(body.expires))return reject(422,'Check the linked project and its fields.')
  const {design,revision}=saved.data
  if(!design.title.trim()||!design.tag.trim()||design.uid!==JSON.parse(row.design).uid)return reject(422,'Check the project name, tag and identity.')
  const json=JSON.stringify(design)
  // An acknowledgement may have been lost after the previous commit. Only
  // accept a retry of the same snapshot at the immediately following revision.
  const metadata='id,revision,saved_at,client,title,system,tag,archived'
  if(row.revision===revision+1&&row.design===json){
   const same=await db.prepare('SELECT '+metadata+' FROM phs_revisions WHERE owner=? AND id=? AND revision=?').bind(owner,id,row.revision).first()
   return result(200,same)
  }
  if(row.revision!==revision)return reject(409,'A newer version exists. Save a copy or reopen the project.')
  try{
   const parts=model(design)
   if(!parts.length||parts.length>150||parts.some(p=>!p.label.trim()))throw Error()
  }catch{return reject(422,'Check component names, sizes and identifiers.')}
  // Check the revision and the exact confirmed link again inside the insert.
  // A queued edit must never turn into a manual save after PHSSTOP or relinking.
  const updated=await db.prepare('INSERT INTO phs_revisions (owner,id,revision,saved_at,client,title,system,tag,archived,design) SELECT ?,?,?,?,?,?,?,?,0,? WHERE (SELECT MAX(revision) FROM phs_revisions WHERE owner=? AND id=?)=? AND EXISTS (SELECT 1 FROM phs_cad_sessions WHERE owner=? AND project=? AND expires=? AND last_seen>0 AND '+active+') RETURNING '+metadata)
   .bind(owner,id,revision+1,new Date().toISOString(),design.client,design.title,design.system,design.tag,json,owner,id,revision,owner,id,body.expires,Date.now()).first()
  if(updated)return result(200,updated)
  const current=await db.prepare('SELECT MAX(revision) AS revision FROM phs_revisions WHERE owner=? AND id=?').bind(owner,id).first()
  return current.revision!==revision?reject(409,'A newer version exists. Save a copy or reopen the project.'):reject(410,'Desktop link ended. Changes remain in this editor.')
 }
 if(body?.stop===true){
  await db.prepare('UPDATE phs_cad_sessions SET expires=0 WHERE owner=? AND project=? AND expires>0 RETURNING expires').bind(owner,id).first()
  return result(200,{session:null})
 }
 if(!/^[A-F0-9]{24}$/.test(body?.device||''))return reject(400,'Enter the device code shown by PHS Link.')
 if(body.revision!==row.revision)return reject(409,'Open the latest version before linking.')
 try{model(JSON.parse(row.design))}catch{return reject(422,'Save a copy with fresh component IDs before linking.')}
 const expires=now+4*60*60*1000
 const created=await db.prepare('INSERT OR IGNORE INTO phs_cad_sessions (device,owner,project,start_rev,expires) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM phs_cad_sessions WHERE owner=? AND project=? AND '+active+') RETURNING expires,last_seen').bind(body.device,owner,id,row.revision,expires,owner,id,now).first()
 return created?result(200,{session:created}):reject(409,'This project already has a link or the device code was used. Disconnect and request a fresh code.')
}
// Schedules are derived from the current approved record. They are never accepted
// in a project document or a native edit. Recheck every poll, even at the same revision.
export async function managedProfiles(db,design,version){
 if(!design.custom.some(p=>p.id==='pipe'&&reviewedLabel(p.label)))return
 return scheduleParts(design,version,await activeProfiles(db,await entries(db)))
}
// One implementation for Plant Link and read-only exercise snapshots.
export function scheduleParts(design,version,approved){
 const refs=design.custom.filter(p=>p.id==='pipe'&&reviewedLabel(p.label))
 if(!refs.length)return
 if(![1,2,3,4,5,6].includes(version)||refs.length!==1||design.custom.filter(p=>p.id==='pipe').length!==1)throw Error()
 const parts=mappedParts(design),pipe=refs[0]
 const found=[]
 for(const p of parts){
  const a=approved.find(x=>x.code===profileKey(p.label)&&x.family===p.id)
  if(!a)continue
  if(a.kind==='mount17'&&(version<6||!a.imported||!a.mounting))throw Error()
  if(a.kind==='family'&&version<5)throw Error()
  if(a.imported&&version<4)throw Error()
  if(version<3&&steelPipe(a.family,a.nb))throw Error()
  if(version<2&&['saddle','cryo','roller'].includes(a.kind))throw Error()
  const m=approvedLayout(a,design,p)
  if(m.issue||pipe.label!==m.label)continue
  if(![p.width,p.height,p.depth].every((n,i)=>Math.abs(n-m.dims[i])<.00001)||pipe.angle!==0||
     Math.abs(pipe.width-a.od)>=.05||Math.abs((m.vertical?pipe.depth:pipe.height)-pipe.width)>.00001||
     (m.vertical?pipe.height:pipe.depth)<(m.vertical&&!a.imported?p.height:a.dims[4]))throw Error()
  found.push(p)
  p.approvedSchedule=[a.family,p.label,a.rev,a.nb,a.od,...a.dims].join(',')
 }
 if(found.length!==1)throw Error()
 return parts
}
export async function exchange(req,db,read){
 if(req.method!=='POST'||req.headers.has('origin')||req.headers.has('sec-fetch-site'))return reject(403,'Desktop requests only.')
 let data
 try{data=await read(req)}catch{return reject(400,'Invalid exchange.')}
 if(!data||!/^([a-fA-F0-9]{64})$/.test(data.secret))return reject(401,'No link.')
 // Domain separation prevents a linked plant client from falling back to the full-replacement DWG protocol.
 const managed=data.mode==='plant-v2',mapped=managed||data.mode==='plant-v1'
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode((mapped?data.mode+':':'')+data.secret))
 const code=Array.from(new Uint8Array(hash).slice(0,12),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()
 const now=Date.now()
 const session=await db.prepare('SELECT * FROM phs_cad_sessions WHERE device=? AND '+active).bind(code,now).first()
 if(!session)return reject(401,'Pairing required or link expired.')
 const {owner,project}=session
 if(data.stop===true){
  await db.prepare('UPDATE phs_cad_sessions SET expires=0 WHERE device=? RETURNING expires').bind(code).first()
  return result(200,{stopped:true})
 }
 const row=await db.prepare('SELECT id,revision,tag,design,archived FROM phs_revisions WHERE owner=? AND id=? ORDER BY revision DESC LIMIT 1').bind(owner,project).first()
 if(!row||row.archived)return reject(401,'Project unavailable.')
 // PHSSTART first requests revision zero to show the confirmation prompt.
 // Only a subsequent poll or edit indicates that the drawing is monitoring.
 if((data.revision>0||data.edit)&&now-session.last_seen>15000)await db.prepare('UPDATE phs_cad_sessions SET last_seen=? WHERE device=? RETURNING last_seen').bind(now,code).first()
 let checked
 if(managed&&row.design.includes('approved R')){
  try{checked=await managedProfiles(db,JSON.parse(row.design),data.scheduleVersion)}
  catch{return reject(412,'Use the current Plant Link and review the approved pipe reference in PHS CAD.')}
 }
 if(!data.edit){
  if(data.revision===row.revision)return result(200,{revision:row.revision})
  try{return result(200,{revision:row.revision,project,tag:row.tag,parts:checked??(mapped?mappedParts:model)(JSON.parse(row.design))})}
  catch{return reject(422,'Check component identities before linking.')}
 }
 const parsed=(managed?lifecycleEdits:mapped?nativeEdits:edits).safeParse(data.edit)
 if(!parsed.success)return reject(422,'Check linked component data, sizes and limits.')
 const {revision,request}=parsed.data
 if(mapped&&data.revision!==revision)return reject(422,'Revision mismatch.')
 if(session.receipt===request&&session.saved_rev)return result(200,{revision:session.saved_rev,saved:true})
 if(revision!==row.revision)return reject(409,'Cloud revision changed. Local edits retained. Compare versions before linking again.')
 let json
 const design=JSON.parse(row.design)
 const ids=new Set(design.custom.map(p=>p.uid))
 const undo=!mapped&&design.custom.length&&revision>session.start_rev&&parsed.data.parts.some(p=>p.uid===p.from&&!ids.has(p.uid))
 const previous=undo?await db.prepare('SELECT design FROM phs_revisions WHERE owner=? AND id=? AND revision=? AND archived=0').bind(owner,project,revision-1).first():null
 try{json=JSON.stringify(managed?applyLifecycle(design,parsed.data):mapped?applyMapped(design,parsed.data):applyModel(design,parsed.data,previous?JSON.parse(previous.design):undefined))}catch{return reject(422,'Check linked parts and their identifiers.')}
 if(checked){
  try{if(!await managedProfiles(db,JSON.parse(json),data.scheduleVersion))throw Error()}
  catch{return reject(412,'Rebuild the current approved reference in PHS CAD before changing this connection.')}
 }
 if(new TextEncoder().encode(json).length>480000)return reject(413,'Split the assembly into smaller projects.')
 const inserted=await db.prepare('INSERT INTO phs_revisions (owner,id,revision,saved_at,client,title,system,tag,archived,design) SELECT owner,id,revision+1,?,client,title,system,tag,0,? FROM phs_revisions WHERE owner=? AND id=? AND revision=? AND archived=0 AND revision=(SELECT MAX(revision) FROM phs_revisions WHERE owner=? AND id=?) AND EXISTS (SELECT 1 FROM phs_cad_sessions WHERE device=? AND owner=? AND project=? AND expires>?) RETURNING revision')
  .bind(new Date().toISOString(),json,owner,project,revision,owner,project,code,owner,project,Date.now()).first()
 if(!inserted)return reject(409,'Project changed or disconnected. Compare before linking again.')
 await db.prepare('UPDATE phs_cad_sessions SET receipt=?,saved_rev=?,last_seen=? WHERE device=? RETURNING last_seen').bind(request,inserted.revision,now,code).first()
 return result(200,{revision:inserted.revision,saved:true})
}
