import type {Part} from './drawing.ts'
export type XYZ=[number,number,number]
export type Solid={name:string,points:XYZ[],faces:number[][]}
const real=(x:number)=>{
 if(!Number.isFinite(x))throw Error('Non-finite model coordinate')
 return (+x.toFixed(7)).toFixed(7).replace(/0+$/,'')
}
const quote=(s:string)=>"'"+s.replace(/[^\x20-\x7e]/g,'_').replaceAll("'","''")+"'"
// X right, Y into the page, Z up. Keep the same local datum as the PHS drawing.
export function envelope(p:Part,i:number):Solid{
 const a=Math.PI*p.angle/180,c=Math.cos(a),s=Math.sin(a)
 const points:XYZ[]=[]
 for(const z of [-1,1])for(const [ix,iy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
  const x=ix*p.width/2,y=iy*p.height/2
  points.push([p.x+x*c-y*s,-p.z-z*p.depth/2,-p.y+y*c+x*s])
 }
 return {name:(i+1)+' '+p.label,points,faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]}
}
export function step(solids:Solid[],tag:string,surface=false){
 if(!solids.length)throw Error('No exportable geometry.')
 const lines:string[]=[]
 function add(type:string){const id='#'+(lines.length+1);lines.push(id+'='+type+';');return id}
 const mode=surface?'TRIANGULATED PRESENTATION SURFACES':'COORDINATION ENVELOPES'
 const app=add("APPLICATION_CONTEXT('automotive design')")
 add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,"+app+")")
 const pc=add("PRODUCT_CONTEXT('',"+app+",'mechanical')")
 const product=add('PRODUCT('+quote(tag)+','+quote(tag)+','+quote(mode)+',('+pc+'))')
 const formation=add("PRODUCT_DEFINITION_FORMATION('','',"+product+")")
 const context=add("PRODUCT_DEFINITION_CONTEXT('part definition',"+app+",'design')")
 const def=add("PRODUCT_DEFINITION('design','',"+formation+","+context+")")
 const shape=add("PRODUCT_DEFINITION_SHAPE('','',"+def+")")
 const mm=add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))')
 const rad=add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))')
 const ster=add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())')
 const tol=add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6),"+mm+",'distance_accuracy_value','')")
 const rep=add("(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+tol+"))GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[mm,rad,ster].join(',')+"))REPRESENTATION_CONTEXT('','3D'))")
 const origin=add("CARTESIAN_POINT('',(0.,0.,0.))"),z=add("DIRECTION('',(0.,0.,1.))"),x=add("DIRECTION('',(1.,0.,0.))")
 const placement=add("AXIS2_PLACEMENT_3D('',"+[origin,z,x].join(',')+")")
 const bodies=solids.map(obj=>{
  const pts=obj.points.map(pt=>add("CARTESIAN_POINT('',("+pt.map(real).join(',')+"))"))
  const faces=obj.faces.map(f=>{
   const loop=add("POLY_LOOP('',("+f.map(i=>pts[i]).join(',')+"))")
   const bound=add("FACE_OUTER_BOUND('',"+loop+",.T.)")
   const a=obj.points[f[0]],b=obj.points[f[1]],c=obj.points[f[2]]
   const edge=b.map((n,i)=>n-a[i]),other=c.map((n,i)=>n-a[i])
   const normal=edge.map((_,i)=>edge[(i+1)%3]*other[(i+2)%3]-edge[(i+2)%3]*other[(i+1)%3])
   const direction=(v:number[])=>add("DIRECTION('',("+v.map(n=>real(n/Math.hypot(...v))).join(',')+"))")
   const plane=add("PLANE('',"+add("AXIS2_PLACEMENT_3D('',"+[pts[f[0]],direction(normal),direction(edge)].join(',')+")")+")")
   return add("FACE_SURFACE('',("+bound+"),"+plane+",.T.)")
  })
  const shell=add((surface?'OPEN':'CLOSED')+"_SHELL('',("+faces.join(',')+"))")
  return add(surface?'SHELL_BASED_SURFACE_MODEL('+quote(obj.name)+',('+shell+'))':'FACETED_BREP('+quote(obj.name)+','+shell+')')
 })
 const repShape=add((surface?'MANIFOLD_SURFACE':'FACETED_BREP')+"_SHAPE_REPRESENTATION("+quote(mode)+",("+[placement,...bodies].join(',')+"),"+rep+")")
 add("SHAPE_DEFINITION_REPRESENTATION("+shape+","+repShape+")")
 return ["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('PHS "+mode+" - NOT FOR FABRICATION'),'2;1');",
 "FILE_NAME('PHS.step','"+new Date().toISOString().slice(0,19)+"',('PHS'),('PHS'),'PHS CAD','PHS','');",
 "FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));","ENDSEC;","DATA;",lines.join('\n'),"ENDSEC;","END-ISO-10303-21;"].join('\n')
}
