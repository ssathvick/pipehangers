import {defineConfig} from 'vite'
import {openDatabase} from './scripts/preview-db.mjs'
import {projects} from './worker/index.js'
function install(server){
 const db=openDatabase(server.config.mode==='smoke'?':memory:':'.phs-preview.sqlite')
 server.httpServer?.once('close',()=>db.close())
 server.middlewares.use(async(req,res,next)=>{
  if(!req.url.startsWith('/api/'))return next()
  res.setHeader('content-type','application/json')
  res.setHeader('cache-control','private, no-store')
  try{
   if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!/^(\[::1\]|127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host))throw Error()
   const headers=new Headers(req.headers)
   const local=new Request('http://'+req.headers.host+req.url,{method:req.method,headers,...(req.method==='GET'?{}:{body:req,duplex:'half'})})
   const answer=await projects(local,db,{PHS_PRODUCT_DESIGNER:process.env.PHS_PRODUCT_DESIGNER,PHS_PRODUCT_MANAGER:process.env.PHS_PRODUCT_MANAGER})
   res.statusCode=answer.status
   for(const name of ['Set-Cookie','X-PHS-Demo','X-PHS-Simulation']){
    if(answer.headers.has(name))res.setHeader(name,answer.headers.get(name))
   }
   res.end(JSON.stringify({...await answer.json(),local:true}))
  }catch{res.statusCode=503;res.end('{"error":"Local project service unavailable."}')}
 })
}
export default defineConfig({
 build:{outDir:'dist/client'},
 server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.phs-preview.sqlite*','**/.dev.vars*','**/.wrangler/**','**/wrangler.jsonc']}},
 plugins:[{name:'phs-local-projects',configureServer:install,configurePreviewServer:install}]
})
