import {engineeringReview,engineeringWorkspace,activeProfiles} from './engineering.js'
import {z} from 'zod'
import {books,categories} from '../src/catalog.ts'
import {illustration} from '../src/illustrations.ts'
import {bookLengths,initialEntries} from '../src/listing.ts'
import {currentAccount,editorScope,roleFor} from './account.js'

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const send=(status,body)=>Response.json(body,{status,headers})
const fail=(status,error)=>send(status,{error})
const stale=()=>fail(409,'This product or review has changed. Refresh the list and review the latest version.')
const title=n=>z.string().trim().min(1).max(n)
const fields=z.object({
 name:title(100),code:title(64),cat:z.number().int().min(0).max(categories.length-1),
 description:title(1600),spec:title(140),model:title(32),book:z.enum(books),hasReference:z.boolean(),
 start:z.number().int().positive(),end:z.number().int().positive(),
 attributes:z.array(z.object({label:title(60),value:title(180)}).strict()).max(20)
}).strict()
const proposal=z.object({
 id:z.string().regex(/^[A-Z][A-Z0-9_-]{0,31}$/),base:z.number().int().nonnegative(),
 action:z.enum(['add','edit','hide','restore','archive']),reason:title(600),fields:fields.optional()
}).strict()
const decision=z.object({decision:z.enum(['approved','returned','withdrawn']),feedback:z.string().trim().max(600)}).strict()

// The single approved review is also the publication. A pending record can never
// replace a live row, even when the same item is being viewed by multiple staff.
const latest="SELECT proposed FROM phs_catalog_changes c WHERE status='approved' AND base=(SELECT MAX(base) FROM phs_catalog_changes WHERE product_id=c.product_id AND status='approved')"
export async function entries(db){
 const {results}=await db.prepare(latest+' ORDER BY submitted_at,id').bind().all()
 const all=new Map(initialEntries.map(p=>[p.id,p]))
 for(const row of results){const p=JSON.parse(row.proposed);all.set(p.id,p)}
 return [...all.values()]
}
async function workspace(db,role){
 const items=await entries(db)
 if(db.demo){
  const p=await db.prepare("SELECT COUNT(*) AS n FROM phs_engineering_reviews WHERE status='pending' AND code GLOB ?").bind(db.demo+'|*').first()
  return send(200,{role,items,engineeringPending:p.n,changes:[]})
 }
 const {results}=await db.prepare(`SELECT c.id,c.product_id,c.base,c.action,c.previous,c.proposed,c.submitted_at,c.reason,c.status,c.reviewed_at,c.feedback,a.email AS author,b.email AS reviewer
 FROM phs_catalog_changes c JOIN phs_accounts a ON a.owner=c.submitted_by
 LEFT JOIN phs_accounts b ON b.owner=c.reviewed_by
 WHERE c.status='pending' OR c.id IN (SELECT id FROM phs_catalog_changes WHERE status<>'pending' ORDER BY reviewed_at DESC LIMIT 100)
 ORDER BY COALESCE(c.reviewed_at,c.submitted_at) DESC,c.id DESC`).bind().all()
 const pending=await db.prepare("SELECT COUNT(*) AS n FROM phs_engineering_reviews WHERE status='pending' AND instr(code,'|')=0").bind().first()
 return send(200,{role,items,engineeringPending:pending.n,changes:results.map(r=>({...r,proposed:JSON.parse(r.proposed),previous:r.previous?JSON.parse(r.previous):null}))})
}
async function submit(db,account,body){
 const parsed=proposal.safeParse(body)
 if(!parsed.success)return fail(422,'Check the product ID, required fields, reference pages and reason for this change.')
 const {id,base,action,fields:data,reason}=parsed.data
 const all=await entries(db),before=all.find(p=>p.id===id)
 if(action==='add'&&before)return fail(409,'That ID is already in use. Restore the existing listing or choose a different ID.')
 if(action!=='add'&&!before)return fail(404,'Product not found.')
 if(base!==(before?.revision??0))return stale()
 let proposed
 if(action==='add'||action==='edit'){
  if(!data||!illustration(data.model))return fail(422,'Choose an illustration from the PHS model library.')
  if(!before&&(/^(BEAM|ROD|PIPE|CHANNEL|ANGLE|PLATE|COLUMN|BRACE)$/.test(id)||id.startsWith('T-')))return fail(422,'This item ID is reserved for the CAD library.')
  if(before&&!before.custom&&(data.model!==before.model||!data.hasReference))return fail(422,'Keep the original engineering model and catalog reference.')
  if(data.start>data.end||data.end>bookLengths[data.book])return fail(422,'The page range is outside this catalog.')
  if(new Set(data.attributes.map(a=>a.label.toLowerCase())).size!==data.attributes.length)return fail(422,'Use a different label for each specification.')
  if(data.code!==before?.code&&all.some(v=>v.id!==id&&v.code.toLowerCase()===data.code.toLowerCase()))return fail(409,'Another product uses this catalog code.')
  if(before&&Object.entries(data).every(([k,v])=>JSON.stringify(v)===JSON.stringify(before[k])))return fail(422,'Make at least one change to the listing.')
  proposed={...data,id,mode:before?.mode??-1,custom:before?.custom??true,img:illustration(data.model).img,visibility:before?.visibility??'published',revision:base+1}
 }else{
  const visibility={hide:'hidden',archive:'archived',restore:'published'}[action]
  if(data||before.visibility===visibility||action==='hide'&&before.visibility!=='published')return fail(422,'That action does not apply to this product.')
  proposed={...before,revision:base+1,visibility}
 }
 const uid=crypto.randomUUID()
 const row=await db.prepare(`INSERT INTO phs_catalog_changes(id,product_id,base,action,previous,proposed,submitted_by,submitted_at,reason)
 SELECT ?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(base)+1 FROM phs_catalog_changes WHERE product_id=? AND status='approved'),0)=?
 ON CONFLICT DO NOTHING RETURNING id`).bind(uid,id,base,action,before?JSON.stringify(before):null,JSON.stringify(proposed),account.owner,Date.now(),reason,id,base).first()
 return row?send(201,{id:row.id}):stale()
}
async function review(db,account,role,id,body){
 const parsed=decision.safeParse(body)
 if(!parsed.success)return fail(422,'Check your review and limit comments to 600 characters.')
 const {decision:status,feedback}=parsed.data
 const withdraw=status==='withdrawn'
 if(role!==(withdraw?'designer':'manager'))return fail(403,'This action requires a different catalog role.')
 if(status==='returned'&&!feedback)return fail(422,'Tell the designer what needs to change.')
 const row=await db.prepare(`UPDATE phs_catalog_changes SET status=?,reviewed_at=?,reviewed_by=?,feedback=?
 WHERE id=? AND status='pending' AND submitted_by${withdraw?'=':'<>'}?
 AND base=COALESCE((SELECT MAX(a.base)+1 FROM phs_catalog_changes a WHERE a.product_id=phs_catalog_changes.product_id AND a.status='approved'),0)
 AND (?<>'approved' OR NOT EXISTS (SELECT 1 FROM phs_catalog_changes other WHERE other.status='approved'
 AND other.product_id<>phs_catalog_changes.product_id AND lower(json_extract(other.proposed,'$.code'))=lower(json_extract(phs_catalog_changes.proposed,'$.code'))
 AND other.base=(SELECT MAX(prior.base) FROM phs_catalog_changes prior WHERE prior.product_id=other.product_id AND prior.status='approved')))
 RETURNING id`).bind(status,Date.now(),account.owner,feedback,id,account.owner,status).first()
 return row?send(200,{id,status}):fail(409,'This review is closed, has a duplicate code, or needs a different reviewer. Refresh to check the latest version.')
}
export async function catalogApi(req,db,env,readBody){
 const url=new URL(req.url),path=url.pathname
 if(path==='/api/catalog'&&req.method==='GET'){
  const items=(await entries(db)).filter(p=>p.visibility==='published')
  const release={}
  const connections=await activeProfiles(db,items,undefined,release)
  const rows=items.map(p=>release.facts?.[p.id]?{...p,attributes:[...p.attributes,...release.facts[p.id]]}:p)
  return send(200,{items:rows,connections,...(release.rev?{engineeringRevision:release.rev,springs:release.springs,rods:release.rods}:{})})
 }
 const user=await currentAccount(req,db)
 if(!user)return fail(401,'Sign in first.')
 const scope=await editorScope(user.owner),role=roleFor(scope,env)
 if(!role)return fail(403,'This account cannot manage the product catalog.')
 if(req.headers.get('x-phs-editor')!==scope)return fail(412,'Your account changed. Sign in again.')
 if(req.method==='GET'&&path==='/api/catalog/engineering')return engineeringWorkspace(db,user,url.searchParams.has('updates'))
 if(req.method==='GET'&&path==='/api/catalog/manage')return workspace(db,role)
 if(req.method!=='POST')return fail(405,'Unsupported catalog operation.')
 if(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('x-phs-project')!=='1')return fail(403,'Submit changes from the catalog workspace.')
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return fail(415,'JSON required.')
 let data
 try{data=await readBody(req,path==='/api/catalog/engineering'?1700000:32768)}catch{return fail(400,'Invalid request.')}
 if(data===null)return fail(413,'This change is too large.')
 const eng=path.match(/^\/api\/catalog\/engineering(?:\/([a-f0-9-]{36}))?$/)
 if(eng)return engineeringReview(db,user,role,eng[1],data)
 if(path==='/api/catalog/changes')return role==='designer'?submit(db,user,data):fail(403,'Only product designers can submit changes.')
 const key=path.match(/^\/api\/catalog\/changes\/([a-f0-9-]{36})$/)?.[1]
 return key?review(db,user,role,key,data):fail(404,'Review not found.')
}

