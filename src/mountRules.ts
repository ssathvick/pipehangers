import {z} from 'zod'
import template from './mountTemplate.json' with {type:'json'}
import {caseById} from './geometryRules.ts'
import {build17,type Values17} from './mountMesh.ts'
import type {Approval} from './approvedPipe.ts'
export const key17='M17/mounts'
export const template17=template
export const workbook17='PHS-17-Mounting-Engineering-Return.xlsx'
export const ids17=Object.values(template.ids).flat()
export const axes17=['Vertical','Axial','Lateral','Transverse'] as const
type Field=[string,number,string,string,string|string[]]
export function fields17(family:string):Field[]{
 return [...template.shared,...template.family[family as keyof typeof template.family]] as Field[]
}
const rowSchema=z.object({
 id:z.string().regex(/^G\d{3}$/),axis:z.enum(axes17).optional(),
 values:z.record(z.string(),z.union([z.string().trim().min(1).max(850),z.number().finite()]))
}).strict()
export const mountSchema=z.object({room:z.string().max(40),file:z.string().trim().min(6).max(160).regex(/\.xlsx$/i),
 digest:z.string().regex(/^[0-9a-f]{64}$/),rows:z.array(rowSchema).length(17)}).strict()
export type Mount17=z.infer<typeof mountSchema>
export type Row17=z.infer<typeof rowSchema>
const marked=/(?:^|\b)(?:QA-|TEST-|TEST ONLY|SIMULAT(?:ION|ED)|DEMO\b|MOCK\b|DUMMY\b|SAMPLE\b|EXAMPLE\b)/i
export function issues17(row:Row17,demo:boolean,needAxis=true){
 const c=caseById.get(row.id)
 if(!c||!ids17.includes(row.id))return ['Unknown mounting ID.']
 const v:Values17=row.values,errs:string[]=[]
 const fields=fields17(c.family)
 const group=fields.filter(([k,r])=>r<=22||v.decision==='Confirm'&&(!(r>=58&&r<=65)||v.layer!=='None'))
 const hold=v.decision==='Hold'
 const addr=String.fromCharCode(69+template.ids[c.family as keyof typeof template.ids].indexOf(c.id))
 const bad=(id:string,msg:string)=>{const f=fields.find(a=>a[0]===id);errs.push((f?addr+f[1]+' '+f[2]+' — ':'')+msg)}
 if(Object.keys(v).some(k=>!fields.some(f=>f[0]===k)))errs.push('Unexpected response field.')
 for(const [key,r,,,rule] of fields){
  const value=v[key]
  if(value===undefined){
   if(hold?['decision','why','author'].includes(key):group.some(f=>f[0]===key))bad(key,'required')
   continue
  }
  if(Array.isArray(rule)||rule==='text'){
   if(typeof value!=='string'||!value.trim()||/^[=+@]|^-\D|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))bad(key,'use plain text')
   else if(Array.isArray(rule)&&!rule.includes(value))bad(key,'choose a listed option')
   else if(!demo&&marked.test(value))bad(key,'test data belongs in a demo workspace')
   else if((key!=='detail'||c.insulation)&&/^(?:tbc|tbd|unknown|pending|n\/?a|none supplied|[-?]+)$/i.test(value))bad(key,'supply an actual value or drawing reference')
   else if(key==='code'&&(value.length>40||/[,\r\n]/.test(value))||key==='material'&&(value.length>96||/[\r\n]/.test(value)))bad(key,'use a part code up to 40 characters without commas or a grade up to 96 characters')
  }else if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1e6||
    rule==='date'&&(!Number.isInteger(value)||value<1||value>Math.floor(Date.now()/86400000)+25570)||
    rule==='pos'&&value<=0||rule==='qty'&&(!Number.isInteger(value)||value<1)||rule==='nonneg'&&value<0||rule==='temp'&&value< -273.15)bad(key,'check numeric value, sign, date or unit')
  if(v.decision==='Confirm'&&v.layer==='None'&&r>=58&&r<=65)bad(key,'clear this when packing is None')
 }
 if(v.decision!=='Confirm'||errs.length)return errs
 if(needAxis&&!row.axis)errs.push('Choose the load direction from the checked service specification.')
 if(v.route==='Alternative'||v.type&&v.type!=='Grip PA8'||v.clips!==undefined&&v.clips!==2)bad('decision','use Revise for a substitute, loose U-bolt or different clip count')
 if((c.family==='PA7'||c.id==='G114')&&v.route!=='Special drawing')bad('route','outside the published DN range. Supply a special drawing or use Revise.')
 if(+v.limit<c.load||+v.low>c.temp||+v.high<c.temp||+v.high>2000)bad('limit','capacity and temperature range must cover the test duty')
 if(String(v.author).trim().toLowerCase()===String(v.checker).trim().toLowerCase())bad('checker','identify the independent checker')
 if(v.clipbore!==undefined&&+v.bore<+v.seat)bad('bore','the free opening is smaller than the specified bearing OD. Use Revise for an interference fit.')
 if(['Lugs','Shoe','Other'].includes(String(v.bearing))&&+v.seat!==c.od)bad('seat','for a non-circular bearing, give the associated pipe OD and reference the contact faces on the drawing')
 if(+v.minGap>+v.maxGap)bad('minGap','the minimum exceeds the maximum')
 if(c.insulation===0?(v.jacket!=='No insulation'||v.bearing==='Jacket'):v.jacket==='No insulation')bad('jacket','does not match the case insulation')
 if(v.bearing==='Bare pipe'&&(+v.seat!==c.od||v.jacket==='Continuous'))bad('seat','use pipe OD and show a cutback for steel contact')
 if(v.bearing==='Jacket'&&(+v.seat<c.seat||v.jacket==='Cut back'))bad('seat','confirm the jacket OD and treatment')
 if((v.bearing==='Structural insert'||v.jacket==='Load insert')&&v.layer==='None')bad('layer','describe the insert and its thickness')
 if(!errs.length)try{build17(c.family,c.od,c.insulation,v)}catch(e){errs.push((e as Error).message)}
 return errs
}
export function check17(m:Mount17,needAxis=true){
 if(!m.room&&marked.test(m.file))return ['Use a demo workspace for test files.']
 if(m.rows.length!==17||!ids17.every(id=>m.rows.filter(r=>r.id===id).length===1))return ['All 17 unique mounting IDs are required.']
 return m.rows.flatMap(a=>issues17(a,!!m.room,needAxis).map(msg=>caseById.get(a.id)!.family+' '+a.id+' '+msg))
}
// Public payloads contain only approved mounting data. Names, filenames,
// reviewer notes, controlled references and comments remain staff-only.
export function release17(m:Mount17,rev:number):Approval[]{
 if(check17(m).length)return []
 return m.rows.flatMap(row=>releaseMountRow(row,rev,m.room))
}
export function releaseMountRow(row:Row17,rev:number,room:string):Approval[]{
  if(issues17(row,!!room).length)return []
  const {id,values:v,axis}=row
  const c=caseById.get(id)!
  const base={family:c.family,code:'M17 '+id,kind:'mount17',rev,nb:c.dn,od:c.od,axis:axis??'Vertical'}
  if(v.decision!=='Confirm')return room?[{...base,dims:[],limit:0,low:0,high:0}]:[]
  return [{...base,code:base.code+' R'+rev+' '+v.code,imported:!room,low:+v.low,high:+v.high,limit:+v.limit,
   dims:build17(c.family,c.od,c.insulation,v),item:String(v.code),service:String(v.material),
   mounting:{id,bearing:String(v.bearing),layer:String(v.layer),jacket:String(v.jacket),qty:Number(v.pieces)||0,thickness:Number(v.fitted)||0}}]
}
