import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {DOMParser} from '@xmldom/xmldom'
import {tourObjects} from '../scripts/tour-media.mjs'
import {tourAsset,prepareAsset} from '../worker/tour-media.js'
const dir=new URL('../public/360tour/',import.meta.url)
const read=p=>readFileSync(new URL(p,dir),'utf8')
const xml=new DOMParser().parseFromString(read('pano.xml'),'application/xml')
const tags=(el,tag)=>Array.from(el.getElementsByTagName(tag))
const nodes=tags(xml,'panorama')
const ids=nodes.map(n=>n.getAttribute('id'))
const page=read('index.html')
function asset(name){
 const n=statSync(new URL(name,dir)).size
 assert.ok(n>0&&n<25*1024*1024,name+' must be a deployable static asset')
}

test('The factory location menu matches the complete Pano2VR tour and all hotspots resolve',()=>{
 const options=[...page.matchAll(/<option value="(node\d+)"/g)].map(m=>m[1])
 assert.equal(ids.length,18)
 assert.deepEqual(options,ids)
 const media=new Set(tags(xml,'source').map(e=>e.getAttribute('url')))
 const reached=new Set(),pending=[xml.documentElement.getAttribute('start')]
 while(pending.length){
  const id=pending.pop()
  if(reached.has(id))continue
  reached.add(id)
  assert.ok(ids.includes(id),id)
  for(const h of tags(nodes[ids.indexOf(id)],'hotspot')){
   const url=h.getAttribute('url')
   if(url.startsWith('{'))pending.push(url.slice(1,-1))
   else if(url)media.add(url)
  }
 }
 assert.equal(reached.size,ids.length)
 assert.equal(tags(xml,'video').length,6)
 assert.equal([...media].filter(x=>x.endsWith('.mp4')).length,7)
 for(const p of media)asset(p)
 for(const p of page.matchAll(/<script defer src="([^"]+)"/g))asset(p[1])
 for(const id of ids)asset('images/preview_nodeimage_'+id+'.jpg')
})

test('All 1,674 panorama tiles are present at the levels requested by the player',()=>{
 let count=0
 for(const input of tags(xml,'input')){
  const size=Number(input.getAttribute('leveltilesize'))
  const path=input.getAttribute('leveltileurl')
  assert.ok(size>0)
  // The preview strip and headset thumbnail are separate from the six cube faces.
  for(const face of ['6','vr']){
   asset(path.replace('%c',face).replace(/%[lxy]/g,'0'))
   count++
  }
  for(const [l,level] of tags(input,'level').reverse().entries()){
   for(let c=0;c<6;c++)
    for(let x=0;x<Math.ceil(+level.getAttribute('width')/size);x++)
     for(let y=0;y<Math.ceil(+level.getAttribute('height')/size);y++){
      asset(path.replace('%l',l).replace('%c',c).replace('%x',x).replace('%y',y))
      count++
     }
  }
 }
 assert.equal(count,1674)
})

test('Cloud storage ranges reproduce every panorama tile, film and audio file exactly',async()=>{
 let total=0
 for(const {id,data,files} of tourObjects()){
  for(const [path,[offset,size]] of Object.entries(files)){
   const expected=readFileSync(new URL(path.slice('/360tour/'.length),dir))
   assert.equal(size,expected.length)
   assert.ok(expected.equals(data.subarray(offset,offset+size)),path)
   total++
  }
 }
 assert.equal(total,1682)
})

test('Tour media supports seeking and never reads past the selected file',async()=>{
 const bucket={get:async(key,{range:{offset,length}})=>({body:'abc12345def'.slice(offset,offset+length)}),head:async()=>({})}
 const serve=(range,method='GET')=>tourAsset(new Request('https://test/movie.mp4',{method,headers:range?{Range:range}:{}}),bucket,'movie.mp4',['key',3,5])
 const full=await serve()
 assert.equal(full.headers.get('content-type'),'video/mp4')
 assert.equal(await full.text(),'12345')
 for(const [range,expected] of [['0-1','12'],['2-','345'],['-1','5'],['2-100','345'],['-55','12345']]){
  const res=await serve('bytes='+range)
  assert.equal(res.status,206)
  assert.equal(await res.text(),expected)
 }
 assert.equal((await serve('bytes=2-3')).headers.get('content-range'),'bytes 2-3/5')
 for(const range of ['5-','4-1','-0'])assert.equal((await serve('bytes='+range)).status,416)
 const head=await serve(null,'HEAD')
 assert.equal(head.headers.get('content-length'),'5')
 assert.equal(head.body,null)
 assert.equal((await serve(null,'PUT')).status,405)
})

test('Media preparation accepts only fixed objects with exact size and R2 checksum enforcement',async()=>{
 const id='a'.repeat(64),sizes={[id]:3}
 const upload=(name,body)=>prepareAsset(new Request('https://test',{method:'PUT',body,headers:{'Content-Length':String(body.length)}}),
  {put:async(key,stream,options)=>{
   assert.equal(key,'factory/'+id)
   assert.equal(options.sha256,id)
   assert.equal(options.onlyIf.etagDoesNotMatch,'*')
  }},sizes,name)
 assert.equal((await upload('x','abc')).status,404)
 assert.equal((await upload(id,'abcde')).status,400)
 assert.equal((await upload(id,'abc')).status,204)
})
