import {merge222} from '../src/geometryRules.ts'
import {key21,consolidatedSchema,plan21} from '../src/consolidated.ts'
import {definitions} from '../src/workbookRules.ts'
import {z} from 'zod'
import {register,input,validate,published} from './engineering-rules.js'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const send=(status,data)=>Response.json(data,{status,headers})
const fail=(status,error)=>send(status,{error})
const stale=()=>fail(409,'This record changed or already has a pending review. Refresh before continuing.')
const T='phs_engineering_reviews'
// A run shares review state between the two roles, scoped even for decisions by ID.
// The simulation adapter also routes every exercise to physically separate tables.
const scope17=(db,m)=>m.room===(db.demo||'')&&Boolean(db.simulation)===Boolean(db.demo)
const prefix=db=>db.demo?db.demo+'|':''
const partition=" AND substr(c.code,1,instr(c.code,'|'))=?"
const current="SELECT MAX(base) FROM "+T+" r WHERE r.code=c.code AND r.status='approved'"
const selectLatest="SELECT c.id,c.code,c.data,c.base,c.suspended_at FROM "+T+" c WHERE c.status='approved' AND (c.suspended_at IS NULL OR substr(c.code,-10)='M17/mounts') AND c.base=("+current+")"
// Only the public projection is cached. Every request still resolves the active
// immutable review ID, suspension, room and visible product set from storage.
let latestProjection
const inScope=(db,p)=>p?.room===(db.demo||'')&&Boolean(db.demo)===Boolean(db.simulation)
export async function activeProfiles(db,items,demoProjection,release={}){
 const visible=new Set(items.filter(p=>p.visibility==='published').map(p=>p.id))
 const {results}=await db.prepare(selectLatest+partition).bind(prefix(db)).all()
 const merged=results.find(r=>r.code===prefix(db)+key21)
 let overlay
 if(merged){
  const key=merged.id+'|'+merged.code+'|'+Boolean(db.simulation)+'|'+Boolean(demoProjection)
  if(latestProjection?.key===key)overlay=latestProjection.output
  else{
   const p=JSON.parse(merged.data).consolidated
   if(inScope(db,p)){
    const plan=plan21(p,register,merged.base+1,demoProjection)
    if(!plan.errors.length){overlay=plan.output;latestProjection={key,output:overlay}}
   }
  }
  if(overlay)Object.assign(release,{facts:overlay.facts,rev:merged.base+1,springs:visible.has('VSH')?overlay.springs:[],rods:visible.has('PA4')?overlay.rods:[]})
 }
 const rows=results.filter(r=>r!==merged).flatMap(r=>{
  const data=JSON.parse(r.data),p=published(r.code.slice(prefix(db).length),data,r.base+1)
  if(data.mounts&&!scope17(db,data.mounts))return []
  if(r.suspended_at)return db.demo&&data.mounts?p.map(a=>({family:a.family,code:a.code.split(' ').slice(0,2).join(' '),kind:'mount17',nb:a.nb,od:a.od,rev:a.rev,dims:[],axis:a.axis,limit:0,low:0,high:0})):[]
  if(data.geometry&&(!db.demo||!db.simulation||data.geometry.room!==db.demo||demoProjection))return []
  if(data.familyReturn&&data.familyReturn.room!==(db.demo||''))return []
  if(p&&db.simulation&&db.demo&&demoProjection&&data.workbook?.simulation==='PHS-DEMO-V1')return demoProjection(p,data.workbook)
  return p
 }).filter(p=>p&&visible.has(p.family))
 if(!overlay)return rows
 const additions=overlay.profiles.filter(a=>visible.has(a.family)&&!(demoProjection&&a.kind==='geometry222'))
 const codes=new Set(additions.map(a=>a.code))
 const mounts=new Set([...overlay.blocks,...additions.map(a=>a.mounting?.id).filter(Boolean)])
 return [...rows.filter(a=>!codes.has(a.code)&&!(a.kind==='family'&&overlay.replace.includes(a.family))&&
  !(a.kind==='mount17'&&mounts.has(a.code.split(' ')[1]))&&!(a.kind==='geometry222'&&mounts.has(a.code.slice(5)))),...additions]
}
export async function engineeringWorkspace(db,user,updates){
 const {results}=await db.prepare(`SELECT c.id,c.code,c.base,c.data,c.status,c.submitted_at,c.reviewed_at,c.feedback,c.suspended_at,c.stop_reason,
 a.email AS author,b.email AS reviewer,d.email AS suspendedBy
 FROM ${T} c JOIN phs_accounts a ON a.owner=c.submitted_by
 LEFT JOIN phs_accounts b ON b.owner=c.reviewed_by LEFT JOIN phs_accounts d ON d.owner=c.suspended_by
 WHERE 1=1 ${partition} ORDER BY c.submitted_at DESC,c.rowid DESC`).bind(prefix(db)).all()
 return send(200,{cases:updates?undefined:db.demo?register.filter(c=>definitions.some(d=>d.code===c.code)):register,reviews:results.map(r=>({...r,code:r.code.slice(prefix(db).length),data:JSON.parse(r.data)}))})
}
const proposal=z.object({code:z.string().min(1).max(80),base:z.number().int().nonnegative(),data:input}).strict()
const combined=proposal.extend({code:z.literal(key21),data:z.object({consolidated:consolidatedSchema}).strict()})
const decision=z.object({decision:z.enum(['approved','returned','withdrawn','suspend']),feedback:z.string().trim().max(800),verified:z.boolean().optional()}).strict()
export async function engineeringReview(db,user,role,id,body){
 const owner=user.owner,now=Date.now()
 if(!id){
  if(role!=='designer')return fail(403,'Only product designers can submit technical data.')
  const all=body?.code===key21
  if(!all&&JSON.stringify(body).length>390000)return fail(413,'Individual return too large.')
  const parsed=(all?combined:proposal).safeParse(body)
  if(!parsed.success)return fail(422,'Complete the required engineering fields, reference, revision and rationale.')
  const {code,base,data}=parsed.data
  const w=data.workbook,stored=prefix(db)+code
  if(all){
   if(!inScope(db,data.consolidated))return fail(422,'Wrong return workspace.')
   const issue=plan21(data.consolidated,register,base+1).errors[0]
   if(issue)return fail(422,issue)
  }else{
  const simulated=!!w&&(!!w.simulation||/^PHS-SIMULATION-/i.test(w.file)||w.sign[4].includes('Simulation only')||w.answers.some(a=>a[1].startsWith('Demo only'))||/^Mock drawing S?\d/i.test(w.sign[1]))
  if(data.mounts&&!scope17(db,data.mounts))return fail(422,'This mounting return belongs to a different workspace.')
  if(data.familyReturn&&(data.familyReturn.room!==(db.demo||'')||!!db.simulation!==!!db.demo))return fail(422,'This return belongs to a different workspace.')
  if(data.geometry){
   if(!db.demo||!db.simulation||data.geometry.room!==db.demo)return fail(422,'Pipe profile returns belong in their original demo only.')
   const g=data.geometry
   const prev=base?await db.prepare("SELECT data,suspended_at FROM "+T+" WHERE code=? AND base=? AND status='approved'").bind(stored,base-1).first():null
   const prior=prev&&!prev.suspended_at?JSON.parse(prev.data).geometry.rows:[]
   const merged=merge222(prior,g.rows.filter(a=>g.updated.includes(a.id)))
   if(JSON.stringify(merged)!==JSON.stringify(g.rows))return fail(422,'Keep earlier approved rows unchanged unless resubmitting them.')
  }
  if(db.demo&&!data.mounts&&!data.geometry&&!data.familyReturn&&!w?.simulation)return fail(422,'Upload the dedicated Demo mode workbook.')
  if(!data.mounts&&!data.geometry&&!data.familyReturn&&simulated!==Boolean(db.simulation))return fail(422,'Simulation workbooks must stay in the isolated exercise.')
  const issue=validate(code,data)
  if(issue)return fail(422,issue)
  if(base&&!data.workbook){
   const prior=await db.prepare("SELECT data FROM "+T+" WHERE code=? AND base=? AND status='approved'").bind(stored,base-1).first()
   if(prior&&JSON.parse(prior.data).workbook)return fail(422,'Upload a corrected workbook to replace this approval.')
  }
  }
  const row=await db.prepare(`INSERT INTO ${T}(id,code,base,data,submitted_by,submitted_at)
   SELECT ?,?,?,?,?,? WHERE COALESCE((SELECT MAX(base)+1 FROM ${T} WHERE code=? AND status='approved'),0)=?
   ON CONFLICT DO NOTHING RETURNING id`).bind(crypto.randomUUID(),stored,base,JSON.stringify(data),owner,now,stored,base).first()
  return row?send(201,row):stale()
 }
 const parsed=decision.safeParse(body)
 if(!parsed.success)return fail(422,'Invalid review action.')
 const {decision:status,feedback,verified}=parsed.data
 const withdraw=status==='withdrawn'
 if(role!==(withdraw?'designer':'manager'))return fail(403,'A separate catalog role is required.')
 if(!withdraw&&!feedback)return fail(422,'Provide a review comment.')
 if(status==='suspend'){
  const r=await db.prepare(`UPDATE ${T} AS c SET suspended_by=?,suspended_at=?,stop_reason=? WHERE id=? AND status='approved' AND suspended_at IS NULL AND base=(${current}) AND submitted_by<>? ${partition} RETURNING id`).bind(owner,now,feedback,id,owner,prefix(db)).first()
  return r?send(200,r):stale()
 }
 if(status==='approved'){
  if(!verified)return fail(422,'Confirm that you verified the evidence and operating limits.')
  const row=await db.prepare(`SELECT code,data,base FROM ${T} c WHERE id=? AND status='pending' ${partition}`).bind(id,prefix(db)).first()
  if(!row)return stale()
  if(row.code===prefix(db)+key21){
   const p=JSON.parse(row.data).consolidated
   if(!inScope(db,p)||plan21(p,register,row.base+1).errors.length)return fail(422,'Return this workbook for correction. Its scope or engineering values failed revalidation.')
  }else{
  const record=input.safeParse(JSON.parse(row.data))
  if(!record.success||record.data.mounts&&!scope17(db,record.data.mounts)||record.data.geometry&&(!db.demo||!db.simulation||record.data.geometry.room!==db.demo)||record.data.familyReturn&&record.data.familyReturn.room!==(db.demo||'')||validate(row.code.slice(prefix(db).length),record.data))return fail(422,'The evidence no longer satisfies the engineering checks. Return for correction.')
  }
 }
 const r=await db.prepare(`UPDATE ${T} AS c SET status=?,reviewed_by=?,reviewed_at=?,feedback=?
  WHERE id=? AND status='pending' AND submitted_by${withdraw?'=':'<>'}? AND base=COALESCE((${current})+1,0)
  ${partition} RETURNING id`).bind(status,owner,now,feedback,id,owner,prefix(db)).first()
 return r?send(200,r):stale()
}
