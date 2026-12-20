import layout from './iqReturnLayout.json' with {type:'json'}
import {z} from 'zod'
import type {Job,Line,Quote} from './supportIQ.ts'

const field=z.string().trim().max(160).default('')
const measure=z.number().min(0).max(1e7).default(0)
const date=z.union([z.literal(''),z.iso.date()]).default('')
export const roles=['Engineering','Director','Sales Manager','Sales Assistant','Purchase','Planning','Contracts'] as const
export type IQRole=typeof roles[number]
export const processSchema=z.object({
 contact:field,thread:field,portal:field,receipt:field,standard:field,drawing:field,
 delivery:field,warranty:field,damages:field,hs:field,paintSystem:field,sourceRef:field,
 template:z.enum(['Project','TBWES']).default('Project'),
 manager:field,assistant:field,clauses:field,paintMake:field,approvedMakes:field,coat:measure,minimum:measure,
 preparation:field,rateSource:field,effective:date,roundTo:z.union([z.literal(5),z.literal(10)]).default(10)
}).prefault({})
export const specSchema=z.object({
 material:field,option:field,bolt:field,axialLimit:measure,lateralLimit:measure,arrangement:field,
 bearing:z.enum(['Standard','Spherical seat','Stainless roller','Spherical seat and roller']).default('Standard'),
 document:field,clause:field,alternative:field,factory:field
}).prefault({})
export const departments=['Engineering','Planning','Contracts'] as const
export const workTypes=['Received mail','Portal receipt','Assignment','Follow-up','Negotiation','Deviation','Factory query','Supplier quote','Rate proposal','Rate approval','Rate return','Dispatch rehearsal','PO discrepancy','PO review','Amendment','Engineering','Planning','Contracts'] as const
export const workInput=z.object({
 kind:z.enum(workTypes),detail:z.string().trim().min(2).max(500),owner:field,due:date,ref:field,
 amount:z.number().min(0).max(1e9).optional(),close:z.uuid().optional(),
 card:z.array(z.number().min(0).max(1e9)).length(15).optional()
}).strict()
export type WorkInput=z.input<typeof workInput>
export const eventSchema=workInput.extend({id:z.uuid(),at:z.iso.datetime(),by:z.string().max(255),rev:z.int().min(0),role:z.enum(roles)})
export const snapshotSchema=z.object({finish:z.string(),version:z.string(),terms:z.string(),factor:z.number(),charges:z.number(),policy:z.string(),
 items:z.array(z.object({tag:z.string(),code:z.string(),qty:z.number(),spec:z.string(),sale:z.number()})).max(250)})
export const offerID=(j:Job)=>'DEMO-Q-'+j.number+(j.offerKey?'-'+j.offerKey:'')+'-R'+j.rev
export function snapshot(j:Job,q:Quote){
 return {finish:[j.finish,j.process.paintMake,j.process.coat,j.process.minimum,j.process.preparation].join(' / '),version:j.version,terms:j.terms,factor:j.factor,charges:q.add,
  policy:[j.reserve,j.margin,j.variation,j.includeTare,j.process.standard,j.process.drawing,j.process.roundTo].join(' / '),
  items:q.rows.map(({l,code,sale})=>({tag:l.tag,code,qty:l.qty,sale,spec:JSON.stringify([l.kind,l.mount,l.hot,l.travel,l.cold,l.hydro,l.tare,l.span,l.dn,l.ins,l.temp,l.x,l.z,l.pad,l.plate,l.rto,l.allowance,l.spec])}))}
}
export function changes(j:Job,q:Quote){
 const last=j.history.at(-1),old=last?.snapshot,now=snapshot(j,q)
 const rows:(string|number)[][]=[['Tag','Change','Previous','Current','Impact INR']]
 if(!last)return rows
 rows.push(['Project','Total',last.total,q.sale,+(q.sale-last.total).toFixed(2)])
 if(!old)return rows
 for(const key of ['finish','version','terms','factor','charges','policy'] as const)
  if(old[key]!==now[key])rows.push(['Project',key,old[key],now[key],''])
 for(const tag of new Set([...old.items,...now.items].map(a=>a.tag))){
  const a=old.items.find(x=>x.tag===tag),b=now.items.find(x=>x.tag===tag)
  const detail=(x:typeof a)=>x?[x.code||'Held',x.qty+' units',x.sale+' INR'].join(' / '):'Absent'
  const kinds=!a?'Addition':!b?'Deletion':(['spec','code','qty','sale'] as const).filter(k=>a[k]!==b[k]).join(', ')
  if(kinds)rows.push([tag,kinds,detail(a),detail(b),+((b?.sale||0)-(a?.sale||0)).toFixed(2)])
 }
 return rows
}
export function gradeOptions(temp:number){
 // Enquiry to submission process, items 19-23. Never use these suggestions as a released specification.
 if(temp<=400)return ['IS 2062 / IS 1367 Gr.4.6 and Gr.4.0','A36 / A193 B7 and A194 2H']
 if(temp>=401&&temp<530)return ['A387 Gr.11 / A193 B16 and A194 Gr.7','A387 Gr.12 / A193 B16 and A194 Gr.7']
 if(temp>530&&temp<=600)return ['A387 Gr.22 / A193 B16 and A194 Gr.7']
 return []
}
export function geometry(l:Line,gap:number,foot:boolean){
 const base=foot||/^(F[1-4]?|BM1)$/i.test(l.mount),rod=!base&&l.kind!=='Special'&&l.kind!=='Rigid'
 const offset=rod?l.span*Math.tan(4*Math.PI/180):undefined,movement=Math.hypot(l.x,l.z)
 const checks:string[]=[]
 const {axialLimit,lateralLimit,bearing,option,bolt}=l.spec
 if(offset!=null&&movement>offset)checks.push('Resultant travel exceeds the 4° envelope.')
 if(axialLimit&&Math.abs(l.x)>axialLimit)checks.push('X exceeds the entered axial limit.')
 if(lateralLimit&&Math.abs(l.z)>lateralLimit)checks.push('Z exceeds the entered lateral limit.')
 if(!base&&!gradeOptions(l.temp).length)checks.push('Temperature boundary or grade outside chart. Confirm with PHS.')
 if(option||bolt||bearing!=='Standard')checks.push('Requested option needs a factory drawing and separate cost approval.')
 if(base&&l.temp===155)checks.push('Confirm slider against the 155 °C project exception.')
 if(base&&!foot&&gap>80)checks.push('Pedestal required by height rule. Confirm dimensions and interface.')
 return {offset,movement,checks,base,grades:base?[]:gradeOptions(l.temp),pedestal:base&&!foot&&gap>80}
}
export function finishCheck(p:Job['process']){
 const approved=p.approvedMakes.split(/[,|]/).map(x=>x.trim().toLowerCase()).filter(Boolean)
 return [!p.paintMake||!approved.length?'Confirm approved paint make':!approved.includes(p.paintMake.toLowerCase())?'Make outside project list':'',
  !p.minimum||!p.coat?'Confirm dry film thickness':p.coat<p.minimum?'Coating below project minimum':'',
  !p.preparation?'Surface preparation missing':''].filter(Boolean)
}
export function questionsFor(j:Job,q:Quote){
 const p=j.process,rows=q.rows,asks:string[]=[]
 if(!p.standard)asks.push('Which project standards and revision apply?')
 if(!p.drawing)asks.push('Provide the arrangement drawing, reference and revision.')
 if(finishCheck(p).length)asks.push('Confirm coating system, thickness, preparation and approved manufacturer.')
 if(rows.some(r=>!r.l.spec.material))asks.push('Confirm pipe material and permitted clamp and fastener grades.')
 if(rows.some(r=>r.l.hydro<=0))asks.push('Confirm hydrotest loads, signs and test stops for the flagged tags.')
 if(rows.some(r=>r.l.clientRate&&Math.abs((r.choice?.k||0)-r.l.clientRate)>.01))asks.push('Confirm the proposed spring rate deviations against the project reserve clause.')
 if(rows.some(r=>r.fitHold||r.gap<0&&r.geometry.base))asks.push('Confirm installed height and available adjustment for the affected base supports.')
 if(rows.some(r=>r.l.tag==='1025'&&j.number==='22925'||r.issues.some(t=>t.includes('inconsistent client loads'))))asks.push('Reconcile annexure and stress report loads for the conflicting tags.')
 return asks.filter(ask=>!j.questions.some(v=>v.ask===ask))
}
export const openWork=(j:Job)=>j.events.filter(e=>e.rev===j.rev&&!e.close&&!j.events.some(x=>x.close===e.id))
export function phsHolds(j:Job,q:Quote){
 return layout.cases.filter(c=>c.job===j.number).map(c=>{
  const row=q.rows.find(r=>r.l.tag===c.tag)
  return {id:c.id,tag:c.tag,type:c.id.startsWith('D')?'Drawing':'Price',status:row?.reply?'Simulated only':row?'Awaiting PHS':'Tag removed / reconcile with PHS'}
 })
}
export function releaseChecks(j:Job,q:Quote){
 const checks:string[]=[]
 const count=(n:number,label:string)=>{if(n)checks.push(n+' '+label)}
 count(phsHolds(j,q).length,'original cases awaiting PHS confirmation')
 count(q.held,'drawing holds')
 count(q.rows.filter(r=>r.priceHold).length,'price holds')
 count(q.rows.filter(r=>r.reply).length,'simulated Excel decisions')
 count(q.issues,'lines with engineering review notes')
 count(j.clauseRegister?.length||0,'project clause decisions pending PHS sign-off')
 if(j.customerItems)checks.push('Customer item schedule requires tag and price sign-off')
 count(j.questions.filter(v=>!v.reply).length,'unanswered questions')
 count(questionsFor(j,q).length,'missing project confirmations')
 count(openWork(j).filter(x=>x.due||x.kind==='Rate proposal'||x.kind==='PO discrepancy').length,'open tasks')
 if(!j.process.rateSource||!j.process.effective)checks.push('Dated price master required')
 if(!j.basis||!j.decision)checks.push('Review signatures incomplete')
 return [...checks,...finishCheck(j.process)]
}
export function eventRoles(kind:string):IQRole[]{
 if(kind==='Rate approval'||kind==='Rate return')return ['Director']
 if(kind==='Rate proposal')return ['Purchase']
 if(kind==='Planning'||kind==='Contracts'||kind==='Engineering')return [kind]
 if(kind==='PO review')return ['Contracts']
 if(kind==='PO discrepancy')return ['Engineering','Contracts']
 if(['Follow-up','Negotiation','Assignment','Dispatch rehearsal','Received mail','Portal receipt'].includes(kind))return ['Sales Manager','Sales Assistant']
 return ['Engineering']
}
export function recordWork(j:Job,input:WorkInput,role:IQRole,by:string){
 const v=workInput.parse(input),k=v.kind
 if(!eventRoles(k).includes(role))throw Error('This activity belongs to a different role.')
 const prev=v.close?openWork(j).find(e=>e.id===v.close):undefined
 if(v.close&&!prev)throw Error('This activity is closed or belongs to a different revision.')
 if(prev&&prev.kind!==k&&!(prev.kind==='Rate proposal'&&['Rate approval','Rate return'].includes(k)))throw Error('Select the matching activity.')
 if(!prev&&['Follow-up','Assignment'].includes(k)&&(!v.owner||!v.due))throw Error('Assign an owner and follow-up date.')
 if(k==='Dispatch rehearsal'&&j.phase<5)throw Error('Rehearse the offer first.')
 if((departments.some(d=>d===k)||k==='PO review')&&j.phase<7)throw Error('Record a work order first.')
 if(k==='PO discrepancy'&&(!prev&&(!v.owner||!v.due)))throw Error('A discrepancy requires an owner and due date.')
 if(k==='PO discrepancy'&&(j.phase<6||j.phase>=8))throw Error('Record discrepancies after the PO and before handover.')
 if(k==='Rate proposal'){
  if(j.version.startsWith('Demo master '))throw Error('Use the shared cost master to revise these rates.')
  if(j.phase>1||v.close||!v.card||!v.ref||!v.due||!v.card.some(n=>n>0)||openWork(j).some(e=>e.kind===k))throw Error('Submit one dated rate proposal with a source during intake or assignment.')
 }else if(v.card)throw Error('Only Purchase can propose rates.')
 if(k==='Rate approval'||k==='Rate return'){
  if(!prev?.card||prev.kind!=='Rate proposal'||prev.by===by||j.phase>1)throw Error('Review a pending Purchase proposal independently before engineering review.')
  if(k==='Rate approval'){
   // Updates the enquiry fallback amounts only. Archived and returned prices stay separate.
   j={...j,rates:prev.card.slice(),version:prev.ref.slice(0,120),process:{...j.process,rateSource:prev.ref,effective:prev.due},lines:j.lines.map(l=>({...l,reply:undefined}))}
  }
 }
 const e=eventSchema.parse({...v,role,by,rev:j.rev,id:crypto.randomUUID(),at:new Date().toISOString()})
 return {...j,events:[...j.events,e],log:[...j.log,{rev:j.rev,by,at:e.at,what:k+' / '+v.detail}]}
}
export function correspondence(j:Job,q:Quote,kind:string){
 const body=[kind==='Acknowledgement'?'We acknowledge receipt of the enquiry for '+j.project+'. Response due '+(j.due||'to be agreed')+'.':'',
 kind==='Clarifications'?j.questions.filter(x=>!x.reply).map(v=>v.ask).concat(questionsFor(j,q)).join('\n'):'',
 kind==='Offer'?'Draft technical proposal for '+q.quantity+' supports. Review the attached schedules and deviations.':'',
 kind==='Order'?'PO '+(j.po||'pending')+' / WO '+(j.wo||'pending')+'\n'+j.terms+'\n'+j.handover+'\nAuthorised acceptance and discrepancy review pending.':'']
 return ['DEMO ONLY / UNSENT / NO RELEASE',kind+' / '+offerID(j),j.client+' / '+j.project,'To '+(j.process.contact||'contact pending'),...body.filter(Boolean),'Outstanding checks',...releaseChecks(j,q)].join('\n')
}
export function workQueue(jobs:Job[],date:string){
 const rows:{job:string,desk:string,step:string,owner:string,due:string,status:string}[]=[]
 for(const j of jobs){
  const add=(desk:string,step:string,owner:string,due='')=>rows.push({job:j.number,desk,step,owner:owner||'Unassigned',due,
   status:!due?'Schedule':due<date?'Overdue':due===date?'Today':'Upcoming'})
  const p=j.process
  if(!j.phase)add(j.area,'Register and acknowledge',p.assistant,j.due)
  if(j.phase===1)add('Engineering','Check '+j.lines.length+' tags',j.owner,j.due)
  if(j.phase===2)add('Estimation','Prepare pricing',j.owner,j.due)
  if(j.phase===3)add('Commercial','Price decision','Assigned reviewer',j.due)
  if(j.phase===4)add('Sales','Review training package',p.assistant,j.due)
  if(j.phase===5)add('Sales','Follow up with client',p.manager)
  if(j.phase===6)add('Planning','Assign work order','Planning')
  if(j.phase===7)for(const dept of departments)
   if(!j.events.some(e=>e.rev===j.rev&&e.kind===dept))add(dept,dept==='Engineering'?'Prepare GAD':dept==='Planning'?'Check spring list':'Check terms and PO',dept)
  for(const e of openWork(j)){
   if(e.kind==='Rate proposal')add('Director','Review rate source '+e.ref,'Director')
   else if(e.due)add(e.role,e.detail,e.owner,e.due)
  }
 }
 return rows.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))
}
