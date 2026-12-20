// Off the UI thread, one exercise at a time. All models and saves are in memory.
import {dotnet} from './dotnet.js'
// The browser bridge sends compact little-endian buffers. Keep XYZ coordinates
// in model space until Three.js maps east / north / up to its scene axes.
function meshes(raw){
 const chars=atob(raw),bytes=new Uint8Array(chars.length)
 for(let i=0;i<chars.length;i++)bytes[i]=chars.charCodeAt(i)
 const {buffer}=bytes,ints=new Int32Array(buffer)
 let at=0
 const read=()=>ints[at++]
 if(read()!==1)throw Error('Unsupported model data.')
 function numbers(type,n){
  if(n<1||at+n>ints.length)throw Error('Truncated model data.')
  const view=new type(buffer,at*4,n);at+=n
  return view
 }
 function bodies(){
  const count=read()
  if(!count||count>4096)throw Error('Invalid mesh count.')
  return Array.from({length:count},()=>{
   const finish=read(),nv=read(),nf=read()
   if(nv%3||nf%3)throw Error('Invalid triangle data.')
   return {finish,vertices:numbers(Float32Array,nv),faces:numbers(Uint32Array,nf)}
  })
 }
 const scene={frame:numbers(Float32Array,11),bodies:bodies(),illustration:bodies()}
 if(at!==ints.length)throw Error('Unexpected model data.')
 return scene
}
// Reuse the WebAssembly runtime while a designer adjusts the controls.
// Only one simulator runs at once. New settings replace the queue, and each
// reply is tagged so a superseded run can never repopulate the results.
let runtime,active,processing=false
async function pump(){
 if(processing)return
 processing=true
 try{
  runtime??=dotnet.withConfigSrc(new URL('./blazor.boot.json',import.meta.url).href).create()
   .then(r=>r.getAssemblyExports('PHS.Demo.dll'))
  const {DemoBridge}=await runtime
  while(active){
   const job=active,row=job.rows.shift()
   if(!row){
    self.postMessage({token:job.token,done:true})
    active=null
    break
   }
   let first
   const packet=JSON.stringify(row)
   for(const host of ['Plant','E3D','Smart']){
    const result=await DemoBridge.Check(host,packet)
    if(active!==job)break
    const prefix=/^([1-9][0-9]*)\|/.exec(result)
    const msg={token:job.token,tag:row.tag,host,checks:prefix?Number(prefix[1]):0,issue:''}
    if(!prefix){self.postMessage({...msg,issue:result.slice(0,300)});continue}
    // Share only byte-identical host readbacks.
    if(first===result)self.postMessage({...msg,sameAs:'Plant'})
    else{
     if(host==='Plant')first=result
     const scene=meshes(result.slice(prefix[0].length))
     self.postMessage({...msg,scene},[scene.frame.buffer])
    }
   }
   // Allow priorities and cancellation between products.
   await new Promise(resolve=>setTimeout(resolve,0))
  }
 }catch(e){
  if(active)self.postMessage({token:active.token,error:String(e.message||e)})
  active=null
 }finally{processing=false}
}
self.onmessage=({data})=>{
 if(data.stop){active=null;return}
 if(data.priority){
  if(active?.token===data.token){
   const i=active.rows.findIndex(r=>r.tag===data.priority)
   if(i>0)active.rows.unshift(...active.rows.splice(i,1))
  }
  return
 }
 active={token:data.token,rows:Array.isArray(data)?data:data.rows}
 void pump()
}
