import * as T from './lib/three.module.js'
export function mount(el) {
 const c=el.querySelector('.model'), sky=new T.Scene(), cam=new T.OrthographicCamera(-2,2,2,-2,.01,100), pivot=new T.Group()
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio||1)); c.append(renderer.domElement)
 cam.position.z=11;sky.add(pivot,new T.HemisphereLight(0xf3f8ff,0x92a5c8,1.7))
 function lamp(x,y,z,color,power){const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);sky.add(l)}
 lamp(4,8,6,0xfff5e9,2.7);lamp(-6,3,-3,0xaedbff,3.3);lamp(-4,-1,6,0xffffff,.95)
 let id=0,rev=0,disposed=false,built=false,down=null,apart=false,moving=!matchMedia('(prefers-reduced-motion: reduce)').matches,angle=0,visible=true
 const btn=x=>el.querySelector('[data-do="'+x+'"]')
 const render=()=>{if(!disposed)renderer.render(sky,cam)}
 function onsize(){const w=c.clientWidth,h=c.clientHeight;if(!h||!w)return;const a=w/h;const v=Math.max(1.55,1.96/a);cam.top=v;cam.bottom=-v;cam.left=-a*v;cam.right=a*v;cam.updateProjectionMatrix();renderer.setSize(w,h);render()}
 const size=new ResizeObserver(onsize);size.observe(c)
 function free(){pivot.traverse(t=>{if(t.isMesh){t.geometry.dispose();t.material.dispose()}});pivot.clear()}
 function update(){btn('play').innerHTML=moving?icons.Pause:icons.Play;btn('play').setAttribute('aria-label',moving?'Pause rotation':'Rotate automatically');btn('apart').setAttribute('aria-pressed',String(apart));btn('apart').innerHTML=icons.Boxes+(apart?'Assemble':'Explode')}
 function rotate(x,y){pivot.rotation.set(Math.min(1.4,Math.max(-1.4,x)),y,0,'XYZ');render()}
 function reset(){apart=false;angle=0;pivot.scale.setScalar(pivot.userData.size||1);pivot.traverse(m=>{if(m.isMesh)m.position.setScalar(0)});rotate(.18,-.41);update()}
 const ctrl=new AbortController()
 async function choose(code){
  const turn=++rev,info=el.querySelector('.hint');info.innerText='Loading model…'
  el.querySelectorAll('[data-code]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.code===code)))
  try{
   const raw=await fetch('media/'+code+'.bin',{signal:ctrl.signal}).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
   if(disposed||turn!==rev)return
   free();let i=0;const data=new DataView(raw),word=()=>{i+=4;return data.getUint32(i-4,true)}
   const count=word(),root=new T.Group(),V=T.Vector3
   if(!count||count>20000)throw Error()
   for(let j=0;j<count;j++){
    const finish=word(),nv=word(),nf=word(),g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(raw,i,nv),3));i+=4*nv
    g.setIndex(new T.BufferAttribute(new Uint32Array(raw,i,nf),1));i+=4*nf
    g.computeBoundingBox()
    const m=new T.Mesh(g,new T.MeshStandardMaterial({color:[0xadc5dd,0xf46010,0xff8b2f,0x3b5a7c,0xebaa58,0xefd8b6,0x24a79b,0x747f88][finish],side:T.DoubleSide,flatShading:true,metalness:.24,roughness:.45}))
    root.add(m)
   }
   const mid=new T.Box3().setFromObject(root,true).getCenter(new V())
   root.children.forEach(m=>m.userData.offset=m.geometry.boundingBox.getCenter(new V()).sub(mid))
   root.rotation.x=-Math.PI/2
   const b=new T.Box3().setFromObject(root,true),s=b.getSize(new V())
   root.position.sub(b.getCenter(new V()));pivot.add(root)
   pivot.userData.size=Math.min(3.38/Math.max(s.x,s.z),2.5/s.y)
   built=true;reset();info.innerText=({H1:'Constant spring hanger',VS:'Variable spring hanger',PA3:'Pipe clamp'})[code]+'  ·  Drag to rotate'
  }catch{if(!disposed&&turn===rev)el.classList.add('fallback')}
 }
 function stop(){moving=false;update()}
 c.onpointerdown=e=>{stop();c.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY]}
 c.onlostpointercapture=()=>down=null
 c.onpointermove=e=>{if(!down)return;rotate(pivot.rotation.x+(e.clientY-down[1])*.01,pivot.rotation.y+(e.clientX-down[0])*.012);down=[e.clientX,e.clientY]}
 c.onkeydown=e=>{if(e.key.startsWith('Arrow')){stop();e.preventDefault();rotate(pivot.rotation.x+({ArrowDown:.14,ArrowUp:-.14}[e.key]||0),pivot.rotation.y+({ArrowRight:.14,ArrowLeft:-.14}[e.key]||0))}}
 btn('play').onclick=()=>{moving=!moving;update()}
 btn('reset').onclick=reset
 btn('apart').onclick=()=>{if(!built)return;apart=!apart;pivot.scale.setScalar(pivot.userData.size*(apart?.7:1));pivot.traverse(m=>{if(m.isMesh)m.position.copy(m.userData.offset).multiplyScalar(apart?.43:0)});update();render()}
 el.querySelectorAll('[data-code]').forEach(b=>b.onclick=()=>choose(b.dataset.code))
 const vis=new IntersectionObserver(a=>visible=a[0].isIntersecting);vis.observe(c)
 let last=0
 function frame(now){if(visible&&moving&&built&&now-last>=33){last=now;angle+=.009;rotate(pivot.rotation.x,pivot.rotation.y+.006)}id=requestAnimationFrame(frame)}
 onsize();update();choose('H1');frame(0)
 return ()=>{disposed=true;rev++;ctrl.abort();cancelAnimationFrame(id);size.disconnect();vis.disconnect();free();renderer.dispose();renderer.forceContextLoss()}
}
