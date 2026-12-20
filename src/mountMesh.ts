// M17 wire format. Every measurement is in mm. These primitives show the
// coordinated contact surfaces. Text-only welds, anchors, lugs and fastener
// details stay with the checked drawing and are never turned into solids.
export type Values17=Record<string,string|number>
export type MountBody={finish:number,vertices:Float32Array,faces:Uint32Array}
export function build17(f:string,od:number,lag:number,v:Values17){
 const num=(k:string)=>Number(v[k]),seat=num('seat'),span=num('width'),radius=seat/2,packing=num('fitted')||0
 const bore=num('bore'),clip=num('clipbore')||bore,opening=clip/2
 const low=num('minGap'),high=num('maxGap'),riser=f==='PA7',pitch=num('pitch')
 const gap=f==='PA8'?Math.max(0,low):opening-packing-radius
 const units:number[]=[]
 const requireFit=(ok:boolean,reason:string)=>{if(!ok)throw Error(reason)}
 const box=(x:number,y:number,z:number,w:number,d:number,h:number,finish=0)=>units.push(0,finish,x,y,z,w,d,h,0,0)
 const band=(y:number,r:number,t:number,length:number,start:number,arc:number,finish=2,x=0,z=0,axis=riser?2:1)=>
  units.push(axis,finish,x,axis===2?0:y,axis===2?y:z,r,t,length,start,arc)
 const split=(y:number,r:number,t:number,width:number,angle=0,finish=2)=>{
  for(const a of [angle,angle+180])band(y,r,t,width,a,180,finish)
 }
 requireFit(seat>=od&&seat<=5000&&bore>=od&&clip>=od,'Check installed OD, clear opening and pipe OD.')
 requireFit(gap>=-1e-6&&gap>=low-1e-6&&gap<=high+1e-6,'The installed opening, packing and seat do not fit the stated gap limits. Refer interference fits for revision.')
 requireFit(span>=1&&span<=5000&&num('access')<=5000,'Check the axial span and access clearance.')
 const length=num('length')
 if(packing)requireFit(length<=span&&packing<=num('free'),'Check free thickness, installed thickness and bearing length.')
 // Screen thicknesses only describe the line weight of surfaces whose
 // fabrication section is referenced in the drawing, not tabulated.
 const skin=Math.min(3,Math.max(.3,seat/100))
 if(riser){
  const rod=num('spacing'),eye=num('eye'),t=num('plate'),h=num('depth'),z=span/2-t/2
  requireFit(t<=span&&h<=span&&rod>bore+2*t+eye,'Check the plate, E, installed axial span and rod centres F.')
  if(packing)split(span/2-length/2,opening-packing,packing,length,0,6)
  split(z,opening,t,t)
  for(const side of [-1,1]){
   box(0,side*(opening+1.5*t),span/2-h/2,rod,t,h)
   box(side*rod/2,0,z,t,2*opening+2*t,t)
   band(z,eye/2,skin,t,0,360,0,side*rod/2)
  }
 }else if(f==='PA8'){
  const reach=num('reach'),rod=pitch-bore,bend=num('bend'),leg=bore/2
  requireFit(rod>0&&rod<=span&&bend<=leg&&bend>0&&reach>radius+packing+gap&&num('threaded')<=reach,'Check grip A, B, C, D, bend and axial span.')
  requireFit(leg>=radius+packing+gap-1e-6,'The U-bolt legs cannot clear this installed seat.')
  const top=radius+gap+packing,cz=top-bend,dx=leg-bend
  requireFit(cz+reach>0,'The bend extends past the threaded end.')
  // Curved grip with optional straight bridge between corner bends.
  if(dx>.00001)box(0,0,top+rod/2,dx*2,rod,rod,2)
  for(const sign of [-1,1]){
   band(0,bend,rod,rod,sign<0?90:0,90,2,sign*dx,cz)
   box(sign*pitch/2,0,(cz-reach)/2,rod,rod,reach+cz,2)
   box(sign*pitch/2,0,-reach+num('threaded')/2,rod*.65,rod*1.03,num('threaded'),3)
  }
  box(0,0,-top-skin/2,pitch+rod,span,skin)
  if(packing)split(0,radius+gap,packing,length,0,6)
 }else{
  const twin=f==='PCL',height=num('rise'),base=num('base'),space=twin?num('centre'):0
  const plate=twin?skin:num('plate'),breadth=twin?base:num('breadth')
  const depth=span-space,strip=packing?length:depth
  requireFit(height>opening+skin+plate&&depth>0&&breadth<=span&&strip<=depth&&(!twin||strip<=space),'Check base height, width, clip spacing and axial span against the bearing length.')
  const angle=twin?num('turn'):0
  if(!twin)requireFit(base>pitch+num('hole')&&num('hole')<breadth,'The anchor holes must fit on the plate.')
  else requireFit(space<base&&Math.abs(angle)<=360,'Check the clip orientation and spacing on the base.')
  for(const y of twin?[-space/2,space/2]:[0]){
   if(packing)split(y,opening-packing,packing,length,angle,6)
   split(y,opening,skin,strip,angle)
   const a=angle*Math.PI/180
   for(const side of [-1,1]){
    const d=side*(opening+2*skin)
    box(d*Math.cos(a),y,d*Math.sin(a),skin*2,strip,skin*2,3)
   }
  }
  const w=twin?clip:base,web=height-plate-opening-skin
  box(0,0,-height+plate/2,w,breadth,plate)
  box(0,0,-height+plate+web/2,skin,breadth,web)
  if(!twin)for(const s of [-1,1])band(-height+plate+skin/2,num('hole')/2,skin,skin,0,360,3,s*pitch/2,0,2)
 }
 const dims=[0,0,0,seat,span,lag,Number(riser),17,low,high,Math.max(0,gap),num('access'),...units]
 requireFit(dims.every(x=>Number.isFinite(x)&&Math.abs(x)<=20000),'Check the dimensions and drawing references.')
 const model=mountMesh(dims)
 for(let j=0;j<3;j++)dims[j]=+(model.hi[j]-model.lo[j]).toFixed(3)
 requireFit(dims.slice(0,3).every(x=>x>0&&x<=20000),'Invalid mounting extent.')
 // Keep zero identical through JSON storage and the text plant schedule.
 return dims.map(n=>n===0?0:n)
}
export function mountMesh(d:number[]){
 if(d[7]!==17||d.length<22||d.length>412||(d.length-12)%10)throw Error('Invalid mounting geometry.')
 const bodies:MountBody[]=[],lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity)
 for(let i=12;i<d.length;i+=10){
  const [type,finish,x,y,z,a,b,c,start,arc]=d.slice(i,i+10)
  if(!(a>0&&b>0&&c>0&&[0,1,2].includes(type)&&finish>=0&&finish<=7))throw Error('Check the mounting surface dimensions.')
  const v:number[]=[],t:number[]=[]
  if(!type){
   for(const s of [-1,1])for(const j of [-1,1,2,-2])v.push(x+Math.sign(j)*a/2,y+(Math.abs(j)-1.5)*b,z+s*c/2)
   t.push(0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7)
  }else{
   const sweep=Math.PI*arc/180,inner=a/Math.cos(sweep/128)
   for(let k=0;k<=64;k++){
    const phi=Math.PI*start/180+sweep*k/64
    for(const j of [-1,1,2,-2]){
     const r=inner+(j>0?b:0),ax=(Math.abs(j)-1.5)*c,u=Math.sin(phi)*r
     v.push(x+r*Math.cos(phi),y+(type===2?-u:ax),z+(type===2?ax:u))
    }
    if(!k){t.push(0,2,1,0,3,2);continue}
    for(let j=0;j<4;j++){
     const p=k*4+j,q=k*4+(j+1)%4
     t.push(p-4,q-4,q,p-4,q,p)
    }
    if(k===64)t.push(256,257,258,256,258,259)
   }
  }
  v.forEach((n,j)=>{lo[j%3]=Math.min(lo[j%3],n);hi[j%3]=Math.max(hi[j%3],n)})
  bodies.push({finish,vertices:new Float32Array(v),faces:new Uint32Array(t)})
 }
 return {bodies,lo,hi}
}
