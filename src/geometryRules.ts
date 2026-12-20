import {z} from 'zod'
import cases from './geometryCases.json' with {type:'json'}
import type {Approval} from './approvedPipe.ts'
export const key222='G222/schedule'
export const geometryCases=cases
export const caseById=new Map(cases.map(c=>[c.id,c]))
export type FitRecord={mount?:number[],grade?:string,id:string,span:number,seat:number,revision:number,access:number}
export const caseHeaders=['Case ID','Family','DN','Pipe OD (mm)','Insulation (mm)','Load (kN)','Temp (°C)','Pipe axis','Reference surface','Decision','PHS part code','Material grade','Seat OD (mm)','Axial span (mm)','Clearance (mm)','Max load (kN)','Min temp (°C)','Max temp (°C)','Drawing and page','Revision','Checked by','Mounting detail or reason']
export function fixedValues(c:typeof cases[number]){
 return [c.id,c.family,c.dn,c.od,c.insulation,c.load,c.temp,c.vertical?'Vertical':'Horizontal',c.contact]
}
const plain=(n:number)=>z.string().trim().max(n).refine(t=>!/^([=+@]|-\D)|[\u0000-\u001f]/.test(t),'Use plain text.')
const numeric=z.number().finite().min(-273).max(20000).refine(n=>Math.abs(n*1000-Math.round(n*1000))<1e-6)
export const answerSchema=z.object({
 id:z.string().regex(/^G\d{3}$/),decision:z.enum(['Confirm','Exclude']),
 part:plain(38),grade:plain(50),seat:numeric.nullable(),span:numeric.nullable(),access:numeric.nullable(),
 limit:numeric.nullable(),low:numeric.nullable(),high:numeric.nullable(),
 source:plain(120),issue:plain(32),checker:plain(70),notes:plain(450)
}).strict()
export type Answer222=z.infer<typeof answerSchema>
export function issue222(a:Answer222){
 const c=caseById.get(a.id)
 if(!c)return 'Unknown case ID.'
 if(a.source.length<3||!a.issue||a.checker.length<2||a.notes.length<6)return 'Give the drawing and page, revision, checker and mounting detail or exclusion reason.'
 const fields=[a.seat,a.span,a.access,a.limit,a.low,a.high]
 if(a.decision==='Exclude')return a.part||a.grade||fields.some(n=>n!==null)?'Clear K to R for an excluded case.':''
 if(!a.part||!a.grade||fields.includes(null))return 'Complete every field from part code through maximum temperature.'
 if(a.seat!==c.seat)return 'The '+c.contact.toLowerCase()+' reference surface requires a '+c.seat+' mm seat. Exclude if unsuitable.'
 if(a.span!<1||a.span!>5000||a.access!<0||a.access!>5000)return 'Span must be 1 to 5,000 mm and clearance 0 to 5,000 mm.'
 if(a.limit!<c.load||a.limit!>20000||a.low!>c.temp||a.high!<c.temp||a.high!>2000)return 'The capacity and temperature range must cover this case.'
 if(/^(?:SIM FIT|G\d{3}$|DEMO)|^(?:TBC|TBD|N\/A|NONE|UNKNOWN|PENDING)$/i.test(a.part)||/^(?:TBC|TBD|N\/A|NONE|UNKNOWN|PENDING)$/i.test(a.grade))return 'Provide a part code and grade or exclude the case.'
 return ''
}
export const geometrySchema=z.object({room:z.string().min(1).max(40),digest:z.string().regex(/^[0-9a-f]{64}$/),file:plain(160),rows:z.array(answerSchema).min(1).max(222),updated:z.array(z.string()).min(1).max(222)}).strict()
export type Return222=z.infer<typeof geometrySchema>
export function check222(g:Return222){
 const ids=new Set<string>()
 for(const a of g.rows){
  if(ids.has(a.id))return 'Duplicate case '+a.id
  ids.add(a.id)
  const message=issue222(a)
  if(message)return a.id+' · '+message
 }
 if(!g.file||new Set(g.updated).size!==g.updated.length||g.updated.some(id=>!ids.has(id)))return 'Check the submitted case list.'
 return ''
}
export function merge222(prior:Answer222[],updates:Answer222[]){
 const map=new Map(prior.map(r=>[r.id,r]))
 for(const a of updates)map.set(a.id,a)
 return [...map.values()].sort((a,b)=>a.id.localeCompare(b.id))
}
export function release222(g:Return222,rev:number):Approval[]{
 if(check222(g))return []
 return g.rows.map(a=>{
  const c=caseById.get(a.id)!
  return {family:c.family,code:'G222/'+a.id,kind:'geometry222',rev,nb:c.dn,od:c.od,
   axis:c.vertical?'Vertical':'Horizontal',dims:[a.seat??0,a.span??0,a.access??0],limit:a.limit??0,low:a.low??0,high:a.high??0,
   item:a.part,service:a.grade}
 })
}
