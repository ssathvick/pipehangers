// Produce static grid fallbacks from the same Three.js geometry used by the browser.
import {extraModels} from '../src/illustrations.ts'
import {model} from '../src/models.ts'
import * as T from 'three'
import sharp from 'sharp'
const N=768
for(const {id,img} of extraModels){
 const root=await model(id)
 root.rotation.set(.35,-.48,0,'ZXY')
 root.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(root,true)
 const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
 const scale=.89*N/Math.max(size.x,size.y)
 const rgba=Buffer.alloc(N*N*4),depth=new Float32Array(N*N).fill(-Infinity)
 const light=new T.Vector3(.25,.79,.57).normalize(),rim=new T.Vector3(-.65,.37,.64).normalize()
 root.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry,pos=g.getAttribute('position'),norm=g.getAttribute('normal'),ix=g.getIndex()
  const rgb=o.material.color.clone().convertLinearToSRGB()
  const v=Array.from({length:pos.count},(_,i)=>{
   const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).sub(center).multiplyScalar(scale)
   const n=new T.Vector3().fromBufferAttribute(norm,i).transformDirection(o.matrixWorld)
   const k=.67+.36*n.dot(light)+.15*n.dot(rim)+.45*Math.max(0,n.dot(rim))**20
   return {x:p.x+N/2,y:N/2-p.y,z:p.z,k}
  })
  for(let i=0;i<(ix?.count??pos.count);i+=3){
   const a=v[ix?ix.getX(i):i],b=v[ix?ix.getX(i+1):i+1],c=v[ix?ix.getX(i+2):i+2]
   const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,d=dx*ey-ex*dy
   if(Math.abs(d)<1e-6)continue
   const x1=Math.ceil(Math.min(a.x,b.x,c.x)),x2=Math.floor(Math.max(a.x,b.x,c.x))
   const y1=Math.ceil(Math.min(a.y,b.y,c.y)),y2=Math.floor(Math.max(a.y,b.y,c.y))
   for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
    const u=((x-a.x)*ey-(y-a.y)*ex)/d,w=((y-a.y)*dx-(x-a.x)*dy)/d,t=1-u-w
    if(u<0||w<0||t<0)continue
    const j=x+y*N,z=a.z*t+b.z*u+c.z*w
    if(z<=depth[j])continue
    depth[j]=z
    const k=255*(a.k*t+b.k*u+c.k*w)
    rgba[j*4]=Math.min(255,rgb.r*k);rgba[j*4+1]=Math.min(255,rgb.g*k);rgba[j*4+2]=Math.min(255,rgb.b*k);rgba[j*4+3]=255
   }
  }
 })
 if(!rgba.some(b=>b))throw Error('No geometry for '+id)
 await sharp(rgba,{raw:{width:N,height:N,channels:4}}).resize(300).webp({quality:88}).toFile('public'+img)
}
console.log('Rendered',extraModels.length,'catalog illustrations')
