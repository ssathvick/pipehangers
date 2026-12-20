// Compiled out of the public build. R2 verifies the allowlisted checksum while
// streaming, and an existing object cannot be replaced.
export async function prepareAsset(req,bucket,sizes,id){
 const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
 if(!/^[a-f0-9]{64}$/.test(id)||!Object.hasOwn(sizes,id))return reply(404)
 if(!bucket)return reply(503)
 const key='factory/'+id
 if(req.method==='HEAD')return reply(await bucket.head(key)?204:404)
 if(req.method!=='PUT'||!req.body||Number(req.headers.get('Content-Length'))!==sizes[id])return reply(400)
 await bucket.put(key,req.body,{sha256:id,onlyIf:{etagDoesNotMatch:'*'}})
 return reply(204)
}

export async function tourAsset(req,bucket,path,[id,offset,size]){
 if(!['HEAD','GET'].includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}})
 const tag='"'+id+'-'+offset+'"'
 const headers={'Content-Type':path.endsWith('.jpg')?'image/jpeg':path.endsWith('.mp3')?'audio/mpeg':'video/mp4',
  'Cache-Control':'public, max-age=86400','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff',ETag:tag}
 if(req.headers.get('If-None-Match')===tag)return new Response(null,{status:304,headers})
 let start=0,end=size-1,status=200
 const range=req.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/)
 const condition=req.headers.get('If-Range')
 if(range&&(range[1]||range[2])&&(!condition||condition===tag)){
  start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]))
  if(range[1]&&range[2])end=Math.min(end,Number(range[2]))
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  status=206
  headers['Content-Range']='bytes '+start+'-'+end+'/'+size
 }
 const length=end-start+1
 const key='factory/'+id
 const item=bucket&&(req.method==='HEAD'?await bucket.head(key):await bucket.get(key,{range:{offset:offset+start,length}}))
 if(!item)return new Response('Tour media unavailable',{status:503,headers:{'Cache-Control':'no-store'}})
 headers['Content-Length']=String(length)
 return new Response(item.body??null,{status,headers})
}
