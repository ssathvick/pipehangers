import {pluginInputs} from './plugin-demo.js'
import {currentAccount,editorScope,roleFor} from './account.js'

// Independent data plane for signed-in catalogue team exercises. Use the actual
// request handlers and validators. Never accept a table name from a request.
const paths=/^\/api\/(?:catalog(?:\/manage|\/engineering(?:\/[a-f0-9-]{36})?)?|projects(?:\/[a-f0-9-]{36}(?:\/(?:link|history|[1-9]\d*))?)?|cad-link)$/
export async function exercise(req,db,env,run,demo=""){
 const failure=(status,error)=>Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}})
 const path=new URL(req.url).pathname
 if(demo&&(path.endsWith('/link')||path==='/api/cad-link'))return failure(403,'Desktop pairing is disabled in Demo mode.')
 const plugins=!!demo&&path==='/api/plugin-checks'&&req.method==='GET'
 if((!plugins&&!paths.test(path))||req.headers.get('x-phs-simulation')!=='workbook-v1')return failure(400,'Unknown simulation request.')
 const user=await currentAccount(req,db)
 if(!user)return failure(401,'Sign in to run a simulation.')
 const scope=await editorScope(user.owner)
 const role=roleFor(scope,env)
 if(!role)return failure(403,'Only the catalogue team can run simulations.')
 const isolated={
  simulation:true,demo,
  prepare(sql){
   const statement=sql.replace(/\bphs_(engineering_reviews|revisions|cad_sessions)\b/g,'phs_sim_$1')
   if(!/^\s*SELECT\b/i.test(statement)&&!(/^\s*(?:INSERT(?: OR IGNORE)? INTO|UPDATE)\s+phs_sim_(?:engineering_reviews|revisions|cad_sessions)\b/i.test(statement)))throw Error('Unexpected simulation write')
   return db.prepare(statement)
  }
 }
 if(plugins&&req.headers.get('x-phs-editor')!==scope)return failure(412,'Sign in again to run the demo.')
 const r=plugins?await pluginInputs(isolated,req.headers.get("x-phs-tour")==="catalogue-v1",new URL(req.url).searchParams):await run(req,isolated,env)
 const headers=new Headers(r.headers)
 if(demo)headers.set('X-PHS-Demo',demo)
 headers.set('X-PHS-Simulation','workbook-v1')
 headers.set('Cache-Control','private, no-store')
 return new Response(r.body,{status:r.status,headers})
}
