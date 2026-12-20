// One isolated .NET runtime per linked demo project. No network credentials
// enter the C# host sessions. The editor owns authenticated project saves.
import {dotnet} from './dotnet.js'
const runtime=dotnet.withConfigSrc(new URL('./blazor.boot.json',import.meta.url).href)
 .create().then(r=>r.getAssemblyExports('PHS.Demo.dll'))
let serial=Promise.resolve()
self.onmessage=({data})=>{
 serial=serial.then(async()=>{
  try{
   const {DemoBridge}=await runtime
   const reply=await DemoBridge.AssemblyRun(JSON.stringify(data))
   self.postMessage(JSON.parse(reply))
  }catch(e){self.postMessage({Error:e.message||'Simulation runtime unavailable.'})}
 })
}
