// Node 24+. Reuse the PHS catalogue's authored models. Family templates never grant a pipe connection.
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {model} from '../../src/models.ts'
import {products,engineeringOptions,files} from '../../src/catalog.ts'
import {canSize,holdReason} from '../../src/accessories.ts'
import {Box3,Vector3} from 'three'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
globalThis.ProgressEvent ??= class {constructor(type,init){Object.assign(this,init)}}
globalThis.Request=class extends Request {constructor(url,...p){super(new URL(url,'http://library.local'),...p)}}
globalThis.fetch=async request=>{
 const url=new URL(request.url)
 if(url.origin!=='http://library.local'||!/^\/geometry\/(HS|SL07|CGS)\.glb$/.test(url.pathname))throw Error(url)
 return new Response(read('../../public'+url.pathname))
}
import {MeshoptSimplifier} from 'meshoptimizer'
await MeshoptSimplifier.ready
const all=[...products,...engineeringOptions]
if(all.length!==99||new Set(all.map(p=>p.id)).size!==99)throw Error('Catalogue changed')
const meta=JSON.parse(read('models.json')),base=gunzipSync(read('products.bin.gz'))
// Keep the original Blender extraction separate for repeatable regeneration.
if(base.readUInt16LE(6)!==21)throw Error('Expected 20 Blender templates plus the fastener')
const bytes=[base],index={}
const push=(value,len=2)=>{const b=Buffer.alloc(len);b.writeUIntLE(value,0,len);bytes.push(b)}
const toBytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
for(const p of all){
 const src=p.model||p.id,k=p.id
 const native=meta[k],glb=['HS','SL07'].includes(k),param=['PA2','PA3'].includes(k)
 const source=native?native.source:param?'PHS clamp tables + Blender fasteners':glb?k+'.glb':'PHS Three.js / '+src
 index[k]={name:p.name,source,kind:native?'Blender':param?'Parametric':glb?'PHS GLB':'Illustration',page:p.start,book:files[p.book],sizing:canSize(k),hold:canSize(k)?'':holdReason(k)}
 if(native||param)continue
 const obj=await model(src)
 obj.updateMatrixWorld(true)
 const bounds=new Box3().setFromObject(obj,true),size=bounds.getSize(new Vector3()),mid=bounds.getCenter(new Vector3())
 if(!size.toArray().every(n=>Number.isFinite(n)&&n>0))throw Error(k)
 const pieces=[]
 obj.traverse(mesh=>{
   if(!mesh.isMesh)return
   const g=mesh.geometry,pos=g.attributes.position,idx=g.index?.array||Array.from({length:pos.count},(_,i)=>i)
   const tint=mesh.material.color?.getHex()||0,x=tint>>16,z=tint&255
   const shade=x>z*1.22?1:z>x*1.55?2:0
   const points=[],mapped=[],seen=new Map()
   for(let i=0;i<pos.count;i++){
     const v=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).sub(mid).divide(size)
     const q=[v.x,-v.z,v.y].map(n=>Math.round(n*64000)),s=q.join()
     if(!seen.has(s)){seen.set(s,points.length/3);points.push(...q)}
     mapped.push(seen.get(s))
   }
   if(points.length>65534*3)throw Error('dense '+k)
   const tri=[]
   for(let i=0;i<idx.length;i+=3){
     const a=mapped[idx[i]],b=mapped[idx[i+1]],c=mapped[idx[i+2]]
     if(a===b||b===c||a===c)continue
     const v=j=>new Vector3().fromArray(points,j*3)
     if(v(b).sub(v(a)).cross(v(c).sub(v(a))).lengthSq()===0)continue
     tri.push(a,b,c)
   }
   if(!tri.length)return
   const input=new Uint32Array(tri)
   const [faces]=tri.length>300?MeshoptSimplifier.simplify(input,new Float32Array(points),3,Math.max(300,Math.floor(tri.length/12)*3),.008):[input]
   const [map,n]=MeshoptSimplifier.compactMesh(faces)
   const vertices=new Int16Array(n*3)
   for(let j=0;j<map.length;j++)if(map[j]<n)vertices.set(points.slice(j*3,j*3+3),map[j]*3)
   pieces.push([shade,vertices,new Uint16Array(faces)])
 })
 if(!pieces.length)throw Error('no geometry '+k)
 push(k.length,1);bytes.push(Buffer.from(k));push(pieces.length)
 for(const [finish,xyz,tri] of pieces){
  push(finish,1);push(xyz.length/3);push(tri.length/3,4);bytes.push(toBytes(xyz),toBytes(tri))
 }
 meta[k]={source,extent:[size.x,size.z,size.y],faces:pieces.reduce((sum,p)=>sum+p[2].length/3,0),sha256:createHash('sha256').update(glb?read('../../public/geometry/'+k+'.glb'):Buffer.concat([read('../../src/models.ts'),read('../../src/secondary.ts')])).digest('hex')}
}
base.writeUInt16LE(Object.keys(meta).length,6)
write('library.bin.gz',gzipSync(Buffer.concat(bytes),{level:9}))
write('families.json',JSON.stringify(index,null,2)+'\n')
write('library.json',JSON.stringify(meta,null,2)+'\n')
console.log('Family index',Object.keys(index).length,'mesh records',Object.keys(meta).length,read('library.bin.gz').length)
