import {currentAccount,editorScope,accountApi} from './account.js'
import {iqCloud} from './supportiq.js'
import {exercise} from './simulation.js'
import {catalogApi} from './catalog.js'
import {legacy} from './legacy.js'
import {manage,exchange} from './link.js'
import {saveSchema} from '../src/schema.ts'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const reply=(status,data)=>Response.json(data,{status,headers})
const error=(status,message)=>reply(status,{error:message})
const fields='id,revision,saved_at,client,title,system,tag,archived'
const latest='revision=(SELECT MAX(x.revision) FROM phs_revisions x WHERE x.owner=r.owner AND x.id=r.id)'
async function readBody(request,limit=500000){
 const reader=request.body?.getReader()
 if(!reader)throw Error()
 const decoder=new TextDecoder('utf-8',{fatal:true})
 let bytes=0,s=''
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  bytes+=value.byteLength
  if(bytes>limit){await reader.cancel();return null}
  s+=decoder.decode(value,{stream:true})
 }
 return JSON.parse(s+decoder.decode())
}
export async function projects(req,db,env={}){
 const url=new URL(req.url)
 if(url.pathname.startsWith('/api/demo/')){
  const m=url.pathname.match(/^\/api\/demo\/(workbook|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\/(.+)$/)
  if(!m)return error(400,'Invalid demo link.')
  if(m[2]==='supportiq')return iqCloud(req,db,env,readBody,m[1])
  url.pathname='/api/'+m[2]
  return exercise(new Request(url.toString(),req),db,env,dispatch,m[1])
 }
 if(req.headers.has('x-phs-simulation'))return exercise(req,db,env,dispatch)
 return dispatch(req,db,env)
}
async function dispatch(req,db,env){
 const url=new URL(req.url)
 if(url.pathname==='/api/cad-link')return exchange(req,db,readBody)
 if(url.pathname==='/api/account'||url.pathname.startsWith('/api/account/'))return accountApi(req,db,readBody,env)
 if(url.pathname==='/api/catalog'||url.pathname.startsWith('/api/catalog/'))return catalogApi(req,db,env,readBody)
 const accountId=(await currentAccount(req,db))?.owner
 const owner=accountId&&db.demo?'DEMO/'+db.demo+'/'+accountId:accountId
 if(!owner)return error(401,'Sign in to access your private projects.')
 const path=url.pathname.match(/^\/api\/projects(?:\/([a-f0-9-]{36})(?:\/(link|history|[1-9]\d{0,8}))?)?$/)
 if(!path)return error(404,'Project not found.')
 if(!db)return error(503,'Project storage is unavailable.')
 const [,id,rev]=path
 const scope=await editorScope(accountId)
 const expected=req.headers.get('x-phs-editor')
 if(expected&&expected!==scope)return error(412,'Account changed. Return to the original account before continuing.')
 if(rev==='link')return manage(req,db,owner,id,readBody)
 const run=(sql,...args)=>db.prepare(sql).bind(owner,...args)
 if(req.method==='GET'){
  if(!id){
   const {results}=await run('SELECT '+fields+' FROM phs_revisions r WHERE owner=? AND '+latest+' ORDER BY saved_at DESC').all()
   return reply(200,{projects:results,scope})
  }
  if(rev==='history'){
   const {results}=await run('SELECT '+fields+' FROM phs_revisions WHERE owner=? AND id=? ORDER BY revision DESC',id).all()
   return results.length?reply(200,{history:results}):error(404,'Project not found.')
  }
  const row=await run('SELECT '+fields+',design FROM phs_revisions WHERE owner=? AND id=?'+(rev?' AND revision=?':'')+' ORDER BY revision DESC LIMIT 1',id,...(rev?[Number(rev)]:[])).first()
  return row?reply(200,{...row,design:JSON.parse(row.design)}):error(404,'Project not found.')
 }
 if(rev||req.method!==(id?'PUT':'POST'))return error(405,'Unsupported operation.')
 if((req.headers.get('origin')&&req.headers.get('origin')!==url.origin)||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('x-phs-project')!=='1')return error(403,'Use the project workspace to save.')
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return error(415,'JSON required.')
 let input
 try{input=await readBody(req)}catch{return error(400,'Invalid project file.')}
 if(input===null)return error(413,'Project is too large. Split the assembly into separate tags.')
 const result=saveSchema.safeParse(input)
 if(!result.success)return error(422,'Check project fields, dimensions and component limits.')
 const {design,revision,archived}=result.data
 if(!db.demo&&design.custom.some(p=>p.training||p.id==='demo-insulation'))return error(422,'Training models belong in a demo project.')
 if(!design.title.trim()||!design.tag.trim())return error(422,'Enter a project name and tag.')
 if(id?revision===0:revision!==0||archived)return error(400,'Check the project revision.')
 const uid=id||crypto.randomUUID()
 // One atomic insert. An outdated revision cannot replace or append to another user's drawing.
 const sql='INSERT INTO phs_revisions (owner,id,revision,saved_at,client,title,system,tag,archived,design) SELECT ?,?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(revision) FROM phs_revisions WHERE owner=? AND id=?),0)=? RETURNING '+fields
 const row=await run(sql,uid,revision+1,new Date().toISOString(),design.client,design.title,design.system,design.tag,+archived,JSON.stringify(design),owner,uid,revision).first()
 return row?reply(id?200:201,row):error(409,'A newer version exists. Open its history or save your changes as a separate copy.')
}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  const redirect=legacy(path)
  if(redirect&&['GET','HEAD'].includes(req.method))return new Response(null,{status:302,headers:{Location:redirect}})
  if(path.startsWith('/api/')){
   try{return await projects(req,env.DB,env)}catch{return error(503,'Cloud storage is temporarily unavailable. Your changes are still in the editor.')}
  }
  if(path==='/'||path==='/index.html')return new Response(PHS_HTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}})
  return env.ASSETS?env.ASSETS.fetch(req):new Response('Missing file',{status:404})
 }
}
