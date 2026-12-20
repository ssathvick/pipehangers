import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const root='public/360tour/'
const list=dir=>readdirSync(root+dir,{recursive:true,withFileTypes:true})
 .filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/').slice(root.length)).sort()
// One immutable object per panorama. Individual tiles are served by byte offset,
// so viewing one direction never requires downloading the entire panorama.
export function* tourObjects(){
 const groups=readdirSync(root+'tiles').sort().map(node=>list('tiles/'+node))
 groups.push(...[...list('media'),...list('videos')].map(name=>[name]))
 for(const group of groups){
  const parts=[],files={}
  let size=0
  for(const name of group){
   const bytes=readFileSync(root+name)
   files['/360tour/'+name]=[size,bytes.length]
   size+=bytes.length
   parts.push(bytes)
  }
  const data=Buffer.concat(parts)
  yield {id:createHash('sha256').update(data).digest('hex'),data,files}
 }
}
export function tourIndex(){
 const files={},sizes={}
 for(const {id,data,files:group} of tourObjects()){
  sizes[id]=data.length
  for(const [path,[offset,size]] of Object.entries(group))files[path]=[id,offset,size]
 }
 return {files,sizes}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const url=new URL(process.argv[2])
 if(url.protocol!=='https:')throw Error('Use the HTTPS site origin')
 let count=0
 for(const {id,data,files} of tourObjects()){
  const target=new URL('/360tour/prepare/'+id,url.origin)
  for(let attempt=1;;attempt++){
   try{
    const opts={redirect:'error',signal:AbortSignal.timeout(90000)}
    const ready=await fetch(target,{...opts,method:'HEAD'})
    if(ready.status===204)break
    if(ready.status!==404)throw Error('Check returned '+ready.status)
    const res=await fetch(target,{...opts,method:'PUT',body:data})
    if(res.status!==204)throw Error('Upload returned '+res.status+' '+(await res.text()).slice(0,100))
    break
   }catch(e){
    if(attempt===3)throw e
    console.warn(e.message,e.cause?.code||'')
    await new Promise(r=>setTimeout(r,1500*attempt))
   }
  }
  console.log(++count,Object.keys(files)[0],data.length)
 }
}
