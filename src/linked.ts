import {z} from 'zod'
import {designSchema} from './schema.ts'
import {components,bill,partRow,editGrades} from './materials.ts'
import {linework,type Design} from './drawing.ts'
import {occurrenceUid,identityIssue} from './coordination.ts'

// The drawing has access to linked occurrences only. Project identity, title,
// pricing, approval fields and client information are never accepted from it.
const num=z.number().min(-1e7).max(1e7)
const size=z.number().positive().max(1e7)
const plain=z.string().max(96).refine(s=>!/[\u0000-\u001f]/.test(s))
const change=z.object({uid:z.uuid(),from:z.uuid(),label:plain,material:plain,
 x:num,y:num,z:num,angle:num,width:size,height:size,depth:size}).strict()
export const edits=z.object({revision:z.number().int().positive(),request:z.uuid(),parts:z.array(change).min(1).max(150)}).strict()
const nativePatch=z.object({uid:z.uuid(),x:num,y:num,z:num,material:plain,label:plain.trim().min(1)}).strict()
export const nativeEdits=z.object({revision:z.number().int().positive(),request:z.uuid(),parts:z.array(nativePatch).min(1).max(150)}).strict()
const managedPart=change.omit({from:true}).extend({id:plain.min(1)})
const operation=z.discriminatedUnion('action',[
 z.object({action:z.literal('remove'),uid:z.uuid()}).strict(),
 z.object({action:z.enum(['copy','update']),uid:z.uuid(),part:managedPart}).strict()
])
export const lifecycleEdits=z.object({revision:z.number().int().positive(),request:z.uuid(),ops:z.array(operation).min(1).max(150)}).strict()
function eligible(p:{id:string,label:string}){
 return !['pipe','beam','column','brace','channel','angle','plate'].includes(p.id)&&
    !!p.label.trim()&&!/^(?:On hold|Unsized)/i.test(p.label)
}
// A managed session may duplicate an existing occurrence. Its identifier,
// catalog family, commercial fields and engineering evidence come from the server.
export function applyLifecycle(d:Design,body:z.infer<typeof lifecycleEdits>){
 const current=mappedParts(d),base=new Map(current.map(p=>[p.uid,p]))
 const next=new Map(current.map(({id,...p})=>[p.uid,{...p,from:p.uid}]))
 const touched=new Set<string>()
 for(const op of body.ops){
  const old=base.get(op.uid)
  if(!old||!eligible(old))throw Error('Unknown or protected occurrence.')
  const target=op.action==='remove'?op.uid:op.part.uid
  if(touched.has(target))throw Error('Duplicate operation.')
  touched.add(target)
  if(op.action==='remove'){next.delete(op.uid);continue}
  const {id,...p}=op.part
  if(id!==old.id||!eligible(op.part)||p.angle!==old.angle)throw Error('Unsupported substitution.')
  if(op.action==='copy'?(base.has(target)||old.label!==p.label||old.material!==p.material||old.width!==p.width||old.height!==p.height||old.depth!==p.depth):target!==op.uid)
   throw Error('Invalid occurrence.')
  next.set(target,{...p,from:op.uid})
 }
 if(!next.size||next.size>150)throw Error('Assembly limit.')
 return applyModel(d,{request:body.request,revision:body.revision,parts:[...next.values()]})
}
// Host adapters map a subset. Never treat an unbound plant item as an erase.
export function mappedParts(d:Design){
 const parts=index(d),rows=bill(d,parts)
 return parts.map(({uid,label,id,x,y,z,angle,width,height,depth},i)=>({uid,label,id,x,y,z,angle,width,height,depth,material:partRow(rows,i).material,...(id==='pipe'&&d.insulation>0?{insulated:true}:{})}))
}
export function applyMapped(d:Design,body:z.infer<typeof nativeEdits>){
 const patch=new Map(body.parts.map(p=>[p.uid,p]))
 if(patch.size!==body.parts.length)throw Error('Duplicate binding.')
 const parts=mappedParts(d).map(({id,...p})=>{
  const change=patch.get(p.uid)
  patch.delete(p.uid)
  if(change&&(id==='pipe'||!change.label.trim()||/^(?:On hold|Unsized)/i.test(p.label)))throw Error('Held component.')
  return {...p,...change,from:p.uid}
 })
 if(patch.size)throw Error('Unknown binding.')
 return applyModel(d,{...body,parts})
}
function index(d:Design){
 const parts=components(d)
 if(identityIssue(d,parts))throw Error('Save a fresh project copy before linking.')
 return parts.map((p,i)=>({...p,uid:occurrenceUid(d,p,i)}))
}
export function model(d:Design){
 const parts=index(d),rows=bill(d,parts)
 return parts.map((p,i)=>{
  const r=partRow(rows,i)
  const {uid,label,x,y,z,angle,width,height,depth}=p
  return {uid,label,x,y,z,angle,width,height,depth,material:r.material,
   lines:linework({...p,x:0,y:0,angle:0}).map(a=>a.map(n=>+n.toFixed(7)))}
 })
}
export function applyModel(d:Design,body:z.infer<typeof edits>,previous?:Design){
 const old=index(d),byId=new Map(old.map(p=>[p.uid,p])),ids=new Set<string>()
 const oldRows=bill(d,old),adjustments={...d.adjustments}
 // Block recreation in AutoCAD changes enumeration order. Keep surviving
 // occurrences in project order, then append genuinely new copies.
 const prior=previous?index(previous):[]
 const order=new Map((previous?[...prior,...old.filter(p=>!prior.some(q=>p.uid===q.uid))]:old).map((p,i)=>[p.uid,i]))
 const incoming=new Map(body.parts.map(p=>[p.uid,p.material]))
 const staged=body.parts.map(({from,...fields})=>{
  // Allow immediate native undo of an erase using this same project's previous version.
  const p=byId.get(from)??prior.find(q=>q.uid===from&&q.uid===fields.uid)
  if(!p||!fields.label.trim()||ids.has(fields.uid)||(fields.uid!==from&&byId.has(fields.uid)))throw Error('Unknown component or duplicate identifier.')
  ids.add(fields.uid)
  for(const k of ['x','y','z','width','height','depth'] as const)
   if(Math.abs(fields[k]-p[k])<.00000051)fields[k]=p[k]
  if(Math.abs((fields.angle-p.angle)%360)<.00000051)fields.angle=p.angle
  const sameSpec=fields.label===p.label&&fields.width===p.width&&fields.height===p.height&&fields.depth===p.depth
  const next={...p,...fields,material:sameSpec&&byId.has(from)?p.material:fields.material}
  return next
 }).sort((a,b)=>(order.get(a.uid)??Infinity)-(order.get(b.uid)??Infinity))
 // Do not let a stale manual count mask a copied or erased reference.
 const rows=bill(d,staged)
 for(const r of oldRows){
  if(!r.refs.length||!adjustments[r.key])continue
  const other=rows.find(b=>b.key===r.key)
  if(!other){delete adjustments[r.key];continue}
  if(r.refs.length!==other.refs.length){const {qty,...rest}=adjustments[r.key];adjustments[r.key]=rest}
 }
 const grades=new Map(staged.map((p,i)=>[i,incoming.get(p.uid)!]))
 const revised=editGrades({...d,adjustments},staged,grades)
 const next=designSchema.parse({...d,...revised,stage:'Work in progress',checked:'',approver:''}) as Design
 const {custom}=next
 if(identityIssue(next,custom))throw Error('Duplicate identifier.')
 return next
}
