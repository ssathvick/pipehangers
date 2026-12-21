import {defineConfig} from 'vite'
import {fileURLToPath} from 'node:url'
import {openAsBlob,readFileSync} from 'node:fs'
import {Readable} from 'node:stream'
import {openDatabase} from './scripts/preview-db.mjs'
import {tourIndex} from './scripts/tour-media.mjs'
import {tourAsset} from './worker/tour-media.js'
import {projects} from './worker/index.js'
function preview(server){
 // vite preview serves the built client with local copies of the hosted media.
 // Resolve only indexed paths, never a free-form path supplied by a request.
 const {files}=tourIndex()
 server.middlewares.use(async(req,res,next)=>{
  const path=req.url.split('?')[0]
  if(!Object.hasOwn(files,path))return next()
  try{
   const [id,offset,size]=files[path]
   const file=await openAsBlob('public'+path)
   const bucket={head:async()=>file,get:async(_, {range})=>({
    body:file.slice(range.offset-offset,range.offset-offset+range.length).stream()
   })}
   const answer=await tourAsset(new Request('http://localhost'+path,{method:req.method,headers:req.headers}),bucket,path,[id,offset,size])
   res.writeHead(answer.status,Object.fromEntries(answer.headers))
   if(!answer.body)return res.end()
   const data=Readable.fromWeb(answer.body)
   res.once('close',()=>data.destroy())
   data.on('error',()=>res.destroy()).pipe(res)
  }catch(e){next(e)}
 })
 install(server)
}
function install(server){
 const db=openDatabase(server.config.mode==='smoke'||process.env.PHS_IQ_PREVIEW_ISOLATED==='1'?':memory:':'.phs-preview.sqlite')
 const localFiles=new Map()
 const images={put:async(k,v)=>localFiles.set(k,Uint8Array.from(v)),get:async k=>localFiles.has(k)?{arrayBuffer:async()=>localFiles.get(k).buffer}:null}
 server.httpServer?.once('close',()=>db.close())
 server.middlewares.use(async(req,res,next)=>{
  // Vite otherwise falls back to the main React entry for this directory.
  if(/^\/360tour\/(?:\?|$)/.test(req.url))req.url=req.url.replace('/360tour/','/360tour/index.html')
  if(!req.url.startsWith('/api/'))return next()
  res.setHeader('content-type','application/json')
  res.setHeader('cache-control','private, no-store')
  try{
   if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!/^(\[::1\]|127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host))throw Error()
   const headers=new Headers(req.headers)
   const local=new Request('http://'+req.headers.host+req.url,{method:req.method,headers,...(req.method==='GET'?{}:{body:req,duplex:'half'})})
   const answer=await projects(local,db,{PHS_LOCAL_ACCOUNTS:true,PHS_PRODUCT_DESIGNER:process.env.PHS_PRODUCT_DESIGNER,PHS_PRODUCT_MANAGER:process.env.PHS_PRODUCT_MANAGER,BUCKET:images,PHS_IQ_ENGINEERING:process.env.PHS_IQ_ENGINEERING,PHS_IQ_DIRECTOR:process.env.PHS_IQ_DIRECTOR,...Object.fromEntries(['SALES_MANAGER','SALES_ASSISTANT','PURCHASE','PLANNING','CONTRACTS','MANAGER_LIMIT'].map(k=>['PHS_IQ_'+k,process.env['PHS_IQ_'+k]]))})
   res.statusCode=answer.status
   for(const k of ['x-phs-demo','x-phs-simulation'])if(answer.headers.has(k))res.setHeader(k,answer.headers.get(k))
   if(answer.headers.has('set-cookie'))res.setHeader('Set-Cookie',answer.headers.get('set-cookie'))
   res.end(JSON.stringify({...await answer.json(),local:true}))
  }catch{res.statusCode=503;res.end('{"error":"Local project service unavailable."}')}
 })
}
// Tesseract requests the exact language filename. Serve the locally installed assets,
// including on machines without a CDN or any network access.
const ocrResources={
 'iq-ocr/eng.traineddata.gz':'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
 'iq-ocr/worker.min.js':'tesseract.js/dist/worker.min.js',
 'iq-ocr/tesseract-core-lstm.wasm.js':'tesseract.js-core/tesseract-core-lstm.wasm.js'
}
const ocrAsset=fileName=>readFileSync(fileURLToPath(new URL('./node_modules/'+ocrResources[fileName],import.meta.url)))
const ocrPlugin={name:'local-ocr',
 generateBundle(){for(const fileName of Object.keys(ocrResources))this.emitFile({type:'asset',fileName,source:ocrAsset(fileName)})},
 configureServer(server){
  server.middlewares.use((req,res,next)=>{
   const key=req.url.slice(1).split('?')[0]
   if(!Object.hasOwn(ocrResources,key))return next()
   res.setHeader('content-type',key.endsWith('.js')?'text/javascript':'application/octet-stream')
   res.end(ocrAsset(key))
  })
 }}
export default defineConfig({
 resolve:{alias:[{find:/^iconv-lite$/,replacement:fileURLToPath(new URL('./src/iqMsgCodec.ts',import.meta.url))}]},
 build:{outDir:'dist/client'},
 server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.phs-preview.sqlite*','**/.dev.vars*','**/.wrangler/**','**/wrangler.jsonc']}},
 plugins:[ocrPlugin,{name:'phs-local-projects',configureServer:install,configurePreviewServer:preview}]
})
