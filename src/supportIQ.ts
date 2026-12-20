import {processSchema,specSchema,snapshotSchema,eventSchema,geometry,snapshot,releaseChecks,openWork} from './iqProcess.ts'
import {replySchema,currentReply,returnedLine,applyShape,type Reply} from './iqCase.ts'
import {z} from 'zod'
import {makeDesign,nominal,arrangement,part,type Design} from './drawing.ts'
import {bill} from './materials.ts'
import {select,defaults,springRow,min,max,checkedSpring,type Match} from './selection.ts'
import {costParts,rates,type Input} from './iqCost.ts'
import {deskSchema} from './iqDeskSchema.ts'
const pos=z.number().positive().max(1e8),num=z.number().min(0).max(1e9),signed=z.number().min(-1e7).max(1e7)
const label=z.string().trim().max(120),required=label.min(1)
const scalar=z.union([z.string().max(300),z.number(),z.boolean(),z.null()])
const obj=z.record(z.string().max(80),scalar)
// Reviewed scenarios are local workbook extracts. Never carry them over to a different case or edited line.
const evaluated=z.object({
 code:required,components:z.array(num).length(rates.length),baseline:pos,control:pos,height:pos,
 rodLength:num,mass:num,minimum:pos,rate:pos,bolt:required,rateRow:pos,entryRow:pos
})
const evidence=z.object({
 job:required,basis:z.object({spec:specSchema.optional()}).catchall(scalar),ref:required,installed:pos.optional(),foot:z.boolean().optional(),
 bundle:z.boolean().optional(),missing:z.boolean().optional(),calc:evaluated.optional()
})
const line=z.object({
 spec:specSchema,evidence:evidence.optional(),reply:replySchema.optional(),
 uid:z.uuid().default(()=>crypto.randomUUID()),tag:required.max(64),qty:z.number().int().min(1).max(10000),kind:z.enum(['Variable','Constant','Rigid','Special']),mount:required.max(18),
 hot:pos,travel:signed,cold:num.default(0),x:signed.default(0),z:signed.default(0),dn:pos,temp:signed,ins:num,span:pos,
 refSize:label.default(''),refRate:num.default(0),clientRate:num.default(0),rod:label.default(''),clamp:label.default(''),origin:label.default('Manual'),
 tare:num.default(0),mass:num.default(0),hydro:signed.default(0),rto:num.default(0),pad:num.default(0),plate:num.default(0),allowance:num.default(0),
 costs:z.array(num).length(rates.length).optional(),control:num.optional(),legacy:obj.optional(),
 pick:label.default(''),note:z.string().max(500).default(''),extra:num.default(0),edited:z.boolean().default(false)
})
const text=z.string().max(900)
const job=z.object({
 customerItems:z.array(z.object({serial:required,code:required,name:text.min(1),description:text.min(1),quantity:z.int().min(1).max(10000),bid:label,unit:label,source:required})).min(1).max(250).optional(),
 clauseRegister:z.array(z.object({tag:required.max(64),document:required,clause:required,requirement:text.min(1),proposal:text.min(1),status:z.enum(['Review','Deviation','Nil proposed'])})).max(120).optional(),
 offerKey:z.string().regex(/^[A-F0-9]{12}$/).optional(),process:processSchema,events:z.array(eventSchema).max(400).default([]),
 number:required.regex(/^\d{5}$/),client:required,project:required,lines:z.array(line).min(1).max(250),
 reserve:num.max(500).default(12.5),margin:num.max(100).default(0),variation:num.max(100).default(25),
 finish:label.default('For review'),source:label.default('Manual entry'),area:z.enum(['Domestic','Export']).default('Domestic'),
 due:label.default(''),owner:label.default('Estimator'),attachments:z.array(label).max(100).default([]),
 questions:z.array(z.object({ask:required,reply:label})).max(100).default([]),
 includeTare:z.boolean().default(true),stock:z.boolean().default(false),
 rates:z.array(num).length(rates.length).default([4500,300,200,140,100,110,320,80,60,110,500,280,0,240,90]),
 override:z.record(z.string().regex(/^[A-Za-z0-9 .:_-]{1,60}$/),num).default({}),
 version:required.default('Demo rate card 01'),factor:z.number().min(1.4,'Manufacturing factor must be 1.4 to 3.0').max(3,'Manufacturing factor must be 1.4 to 3.0').default(1.6),limit:pos.default(500000),
 packing:num.default(0),freight:num.default(0),inspection:num.default(0),commission:num.default(0),testing:num.default(0),other:num.default(0),
 terms:text.default('Training only. Delivery and payment terms subject to review.'),inspectionPlan:text.default('Verify material certificates, dimensions and load test records. Hold for quality review.'),
 phase:z.number().int().min(0).max(8).default(0),rev:z.number().int().min(0).default(0),
 basis:text.default(''),decision:text.default(''),po:label.default(''),wo:label.default(''),handover:text.default(''),
 log:z.array(z.object({at:label,by:label,what:text,rev:num})).max(2500).default([]),
 history:z.array(z.object({snapshot:snapshotSchema.optional(),rev:num,total:num,reason:text,po:label,wo:label,lines:z.array(label).max(250)})).max(100).default([])
}).superRefine((j,ctx)=>{
 const ids=new Set(j.lines.map(l=>l.tag.trim().toUpperCase()))
 if(new Set(j.lines.map(l=>l.uid)).size!==j.lines.length)ctx.addIssue({code:'custom',message:'Duplicate drawing identifiers'})
 if(ids.size!==j.lines.length)ctx.addIssue({code:'custom',message:'Duplicate tag within enquiry'})
})
const tables=z.record(z.string().max(80),z.union([obj,z.record(z.string(),z.array(scalar)),z.array(z.array(scalar))]))
const bundle=z.object({format:z.literal('phs-supportiq-1'),jobs:z.array(job).min(1).max(25),tables:tables.optional(),desk:deskSchema.optional()})
export type Job=z.infer<typeof job>
export type Line=z.infer<typeof line>
export type Workspace=z.infer<typeof bundle>
export const validateJob=(input:unknown)=>job.parse(input)
export function parsePackage(input:unknown,restore=false):Workspace{
 const v=bundle.parse(input)
 if(!restore)delete v.desk
 if(new Set(v.jobs.map(x=>x.number)).size!==v.jobs.length)throw Error('Repeated enquiry number')
 // A file is a data source, never a transferable approval.
 if(!restore)for(const j of v.jobs){delete j.offerKey;j.phase=0;j.decision='';j.basis='';j.po='';j.wo='';j.handover='';j.log=[];j.events=[];j.history=[];j.rev=0;for(const l of j.lines)delete l.reply}
 return v
}
export const phases=['Received','Assigned','Engineering checked','Priced','Approved','Offer rehearsed','PO recorded','WO assigned','Handed over']
export const actions=['Register & assign','Record engineering review','Submit costing','Approve price','Rehearse offer','Record demo PO','Create work order','Complete handover']
export const extras=['packing','freight','inspection','testing','commission','other'] as const
export const round=(n:number)=>Math.round(n*100)/100
export const unitKey=(l:Line,code:string)=>(code+' '+l.mount).trim()
const anchors='tag qty kind mount hot cold travel tare span dn ins temp x z refSize refRate rod clamp hydro rto pad plate allowance'.split(' ') as (keyof Line)[]
export function reviewed(j:Job,l:Line){
 const e=l.evidence
 if(!e||e.job!==j.number||l.edited||!anchors.every(key=>e.basis[key]===l[key]))return
 return e
}
// Supplier's foot-mounted CE layout. This draws the unit and contact envelope only.
// Constant Effort Supports, pp. 24-25 (FA, FS, FT, FU, FC, SA, D, J4, FQ) and 34.
function footStudy(j:Job,l:Line,choice?:{m:Match}){
 if(!reviewed(j,l)?.foot||!choice||l.kind!=='Constant'||l.mount!=='HFMT'||l.refSize!==choice.m.code||l.span-l.rto!==28||l.dn!==500)return
 const dims=l.refSize==='CE-17'?[120,519,132,671]:l.refSize==='CE-19'?[110,583,121,663]:null
 if(!dims)return
 const [travel,can,pivot,j4]=dims
 if(!choice.m.details.some(x=>x.endsWith('Provided travel '+travel+' mm'))||Math.abs(j4-l.rto)>25||Math.abs(l.travel)+Math.max(25,2*j.reserve)>travel)return
 const left=235+65-pivot,right=pivot+110+can
 const od=nominal[l.dn]
 return [
  part('HFMT',l.rto/2,left+right,l.rto,410,(right-left)/2,l.refSize+' HFMT / travel '+travel+' mm'),
  part('plate',-14,120,28,120,0,'Graphite + SS interface / 28 mm stack allowance'),
  part('pipe',-28-od/2,od,od,3*od,0,'Pipe OD '+od)
 ]
}
function costStudy(j:Job,l:Line){
 const c=reviewed(j,l)?.calc
 if(!c||!l.costs||!l.control||!j.includeTare||l.kind!=='Variable'||(l.pick&&c.code!==l.pick))return
 const spring=springRow(c.code),base=l.mount==='F1'
 // Pair only with the published take-out / J and matching fastener on each reviewed row.
 const dimension:Record<string,[number,string]>={
  'VS3-15-B':[491,'M16'],'VS3-19-B':[533,'M24'],'VS3-21-B':[658,'M36'],
  'VS3-15-F':[661,'M20'],'VS2-21-F':[454,'M20'],'VS2-20-F':[427,'M20']
 }
 if(dimension[c.code]?.[0]!==c.minimum||dimension[c.code]?.[1]!==c.bolt)return
 const total=(values:number[])=>values.reduce((a,b)=>a+b,0)
 if(!spring||spring.hold||spring.rate!==c.rate||Math.abs(total(c.components)-c.control)>.001||
    Math.abs(total(l.costs)-l.control)>.001||Math.abs(c.baseline-l.control)>.001||!c.components[0]||!c.components[13])return
 if(base?(!c.code.endsWith('-F')||c.bolt!=='M20'||!c.components[3]||c.rodLength!==0):
    (l.mount!=='B'||!c.code.endsWith('-B')||l.rod!=='M'+spring.thread||c.rodLength<300||!c.components[10]))return
 const ix=Number(c.code.split('-')[1])-1
 const displacement=(l.hot+c.mass*9.80665+l.travel*c.rate-min[ix])/c.rate
 if(!Number.isFinite(displacement)||Math.abs(c.minimum+(base?-1:1)*displacement-c.height)>.001)return
 return c
}
export function assess(j:Job,original:Line){
 const r=currentReply(j,original)
 const l=r?.shape?returnedLine(original,r):original
 const row=screenLine(j,l,false,r)
 return row.calc&&row.code!==row.calc.code?screenLine(j,l,true,r):row
}
function screenLine(j:Job,l:Line,withoutStudy:boolean,reply?:Reply){
 const issues:string[]=[]
 const fix=l.mount.toUpperCase(),base=/^(F[1-4]?|BM1)$/.test(fix)
 const type=base?'F':({TS1:'A',TS2:'B',TS3:'C',TA:'D',ES:'E'} as Record<string,string>)[fix]||fix
 const rigid=l.kind==='Rigid',constant=l.kind==='Constant'
 const evidence=reviewed(j,l),calc=withoutStudy?undefined:costStudy(j,l)
 const gross=l.hot+(j.includeTare?(calc?.mass??l.tare)*9.80665:0)
 const s={...defaults,type,unit:'N',load:String(gross),move:String(Math.abs(l.travel)),direction:l.travel<0?'Down':'Up',variation:String(j.variation),temp:String(l.temp),nb:String(l.dn),insulation:String(l.ins),layout:fix.startsWith('V')?'Vertical':'Horizontal'}
 const mode=rigid?7:constant?1:0
 const available=l.kind==='Special'?[]:select(mode,s).filter(m=>rigid||constant||!!springRow(m.code))
 function screen(m:Match){
  const spec=springRow(m.code),k=spec?.rate||0
  const cold=gross+k*l.travel
  if(!k)return {m,k,cold,upper:0,lower:0,passes:true}
  const [,ser,heavy,id]=m.code.match(/^VS(\d)-(H?)(\d+)/)!
  const ix=Number(id)-1+(heavy?29:0),reviewed=checkedSpring(Number(ser)-1,ix)
  const lo=reviewed?.min??min[ix],hi=reviewed?.max??max[ix]
  const peak=Math.max(gross,cold),low=Math.min(gross,cold)
  const upper=(hi-peak)/k,lower=(low-lo)/k
  return {m,k,cold,upper,lower,passes:upper>=j.reserve&&lower>=j.reserve&&lo<=low*(1-j.margin/100)&&hi>=peak*(1+j.margin/100)}
 }
 const candidates=available.map(screen)
 const best=candidates.find(c=>c.passes)
 const choice=l.pick?candidates.find(c=>c.m.code===l.pick):best
 const code=choice?.m.code||''
 const foot=footStudy(j,l,choice)
 // F1 J at minimum load, PHS Variable Effort Supports pp. 11, 13. An old RTO cannot establish a new fit.
 const jMin:Record<string,number>={'VS3-15-F':661,'VS2-21-F':454,'VS2-20-F':427}
 const isF1Change=fix==='F1'&&!!l.refSize&&code!==l.refSize+'-F'
 const installed=isF1Change&&choice?.k&&jMin[code]?jMin[code]-(choice.cold-min[Number(code.split('-')[1])-1])/choice.k:undefined
 const fitHold=isF1Change&&(installed===undefined||installed+l.pad+l.plate-25>l.span)
 if(isF1Change&&installed===undefined)issues.push('Height hold. Verify the new F1 installed dimension before insertion.')
 if(calc)issues.push('Catalogue installed dimension '+round(calc.height)+' mm. '+(base?'M20 base hardware. Verify the pad and available height.':'Recalculated rod '+round(calc.rodLength)+' mm and ancillary mass '+round(calc.mass)+' kg. Confirm cut length and attachment geometry.'))
 if(fitHold&&installed!==undefined)issues.push('Height hold. Installed J '+round(installed)+' mm plus interface layers exceeds '+l.span+' mm even with 25 mm adjustment. Confirm a revised arrangement.')
 if(!reply?.price&&evidence?.bundle)issues.push('Archived combination only. PHS must confirm the spring and additional hardware split.')
 if(foot)issues.push('HFMT unit envelope only. Confirm graphite and stainless steel interface, lateral clearances and site steel separately. Verify the stool height with the client.')
 if(!reply?.price&&evidence?.missing&&code.startsWith('VS4-'))issues.push('No matching VS4 rate. The price is illustrative and needs PHS confirmation.')
 if(!choice)issues.push(l.pick?'Chosen size fails the current catalogue screen':'No qualifying selection. Hold for engineering.')
 if(choice&&!choice.passes)issues.push('Override fails project reserve. Hold for engineering.')
 if(!reply?.shape&&l.pick&&l.pick!==best?.m.code)issues.push('Manual choice requires a recorded reason.')
 if(constant&&!foot&&!['H1','V1'].includes(fix))issues.push('Constant mounting outside automatic assembly scope.')
 if(/^G|^DS/.test(fix))issues.push('Type G needs spreader weight and load-sharing review.')
 if(l.cold&&l.clientRate&&Math.abs(l.cold-l.hot-l.clientRate*l.travel)>Math.max(3,.01*l.hot))issues.push('Conflicting customer hot and cold loads.')
 const resolved=j.number==='22925'&&l.tag==='1025'&&code==='VS2-21-B'&&l.refSize==='VS2-21'&&
  !!evidence?.installed&&l.cold===l.hot&&l.qty===1&&l.refRate>0&&l.travel<0&&
  Math.abs((l.hot+l.refRate*l.travel-evidence.installed)/9.80665)<.5
 if(evidence&&!calc&&!foot&&!resolved&&!evidence.bundle&&!evidence.missing&&!l.pick)issues.push(evidence.ref)
 if(resolved)issues.push('Reference drawing only. The stress report and PHS proposal agree on '+round(evidence!.installed!/9.80665)+' kgf installed before accessories. The annexure lists '+round(l.cold/9.80665)+' kgf. Confirm the discrepancy before issue.')
 const conflict=!reply?.shape&&j.number==='22925'&&['1025','4095'].includes(l.tag)&&!resolved
 if(conflict)issues.push('Clarify inconsistent client loads before issue.')
 if(l.kind==='Special')issues.push('Manual factory review only. No catalogue selection or automatic pricing.')
 const special=l.kind==='Special'||/^SPL/i.test(l.refSize)
 if(special)issues.push('Special spring. Hold for factory engineering.')
 if(/^SPL/i.test(l.clamp))issues.push('Special attachment '+l.clamp+' is not represented by the standard clamp. Confirm fabrication separately.')
 if(l.clientRate&&choice?.k&&Math.abs(l.clientRate-choice.k)>.01)issues.push('Client rate differs. Record deviation against the project reserve clause.')
 const size=code.replace(/-[A-F]$/,'')
 if(l.refRate&&choice?.k&&Math.abs(l.refRate-choice.k)>.005)issues.push('Rate differs from the historical sheet. Verify the rate revision.')
 if(base&&Math.hypot(l.x,l.z)>25)issues.push('Confirm offset and available adjustment.')
 if(l.refSize&&size!==l.refSize&&!rigid)issues.push('Different from archived selection '+l.refSize+'.')
 if(l.hydro<0)issues.push("Negative hydrotest load. Clarify sign and basis.")
 const stated=reply?.shape&&reply.shape.style!=='Base'
 const testLoad=stated?l.hydro:l.hydro<0?0:l.hydro||Math.max(gross,choice?.cold??gross)*2
 if(!stated&&!l.hydro)issues.push('Hydrotest scenario only. Confirm load and test stops.')
 if(l.hydro&&l.hydro<Math.max(gross,choice?.cold??gross))issues.push('Check stated hydrotest load against governing service load.')
 const angle=foot?0:Math.atan2(Math.hypot(l.x,l.z),l.span)*180/Math.PI
 if(!base&&!foot&&!rigid&&angle>4)issues.push('Rod angle exceeds 4 degrees.')
 const stack=foot?l.span:(installed??calc?.height??l.rto)+l.pad+l.plate+l.allowance,gap=l.span-stack
 if(base&&(!l.rto||gap<0||gap>80))issues.push(!l.rto?'Confirm spring RTO height.':gap<0?'Insufficient base height.':'Review pedestal height.')
 if(base&&(l.temp===150||l.temp>400))issues.push('Confirm slider material at project temperature.')
 if(!nominal[l.dn])issues.push('Confirm actual pipe OD.')
 const slider=foot?'Graphite + SS':!base?'N/A':l.temp<150?'PTFE + SS':l.temp>150&&l.temp<=400?'Graphite + SS':'Review'
 if(!l.tare&&!rigid)issues.push('Confirm supported ancillary weight.')
 if(!j.includeTare&&l.tare)issues.push('Ancillary mass excluded by estimator.')
 const cl=foot?'HFMT support only':base?'Base plate and hardware':l.temp<=400?'CS clamp / confirm hardware':l.temp<530?'Alloy clamp / review':l.temp>530&&l.temp<=600?'High-temperature clamp / review':'Special material review'
 let design:Design|undefined
 if(!fitHold&&!special&&!conflict&&l.hydro>=0&&choice&&choice.passes&&nominal[l.dn]&&(!rigid||fix==='RIGID')&&(!constant||foot||['H1','V1'].includes(fix))){
  const d:Design={...makeDesign(),uid:l.uid,title:'SupportIQ demo '+j.number,client:'Demo',system:'Training only',tag:l.tag,s,span:l.span,od:nominal[l.dn],insulation:l.ins,hydro:testLoad/1000,mode:rigid?0:mode,template:rigid?'Rigid rod':'Single',source:choice.m,revision:String(j.rev),notes:'DEMO / NOT FOR CONSTRUCTION',drawing:'IQ-'+j.number}
  d.s.watermark='DEMO'
  const a=arrangement(d)
  if(a.match?.code===code){
   if(foot){
    d.custom=foot
    d.source={...choice.m,id:'HFMT',page:25,details:[...choice.m.details.slice(1),'HFMT / graphite and stainless steel / stool excluded'],note:'Foot-mounted unit only. Site stool and interface require separate approval.'}
    d.notes='DEMO / HFMT unit only / site stool excluded / verify actual installed height'
   }
   if(resolved)d.notes='DEMO / stress report p. 100 and PHS proposal / client cold-load confirmation required'
   if(calc&&!base)d.notes='DEMO / RTO '+round(calc.height)+' mm / estimated rod '+round(calc.rodLength)+' mm / check final cuts'
   if(reply?.shape)applyShape(d,reply,a.parts)
   design=d
  }
  issues.push(...a.warnings)
 }
 const parts=design?bill(design).map(b=>({code:b.label,item:b.name,qty:b.qty*l.qty,mass:b.mass??0})):[]
 if(!design)issues.push('No automatic drawing. Reference line only.')
 const geo=geometry(l,gap,!!foot)
 issues.push(...geo.checks)
 const alternative=!best&&!rigid&&!constant&&!special?select(1,{...s,layout:'Horizontal',reserveLoad:String(j.margin)}).find(c=>c.id==='H1'):undefined
 const spreader=reply?.shape?.style==='Spreader'
 return {geometry:geo,alternative,l:spreader?{...l,mount:'G'}:l,reply,calc,evidence,fitHold,foot:!!foot,resolved,gross,code:spreader?code.replace(/-B$/,'-G'):code,size,issues,parts,design,angle,stack,gap,slider,cl,testLoad,choice,best,candidates}
}
export function estimate(j:Job,T?:Input){
 if(!Number.isFinite(j.factor)||j.factor<1.4||j.factor>3)throw Error('Manufacturing factor must be between 1.4 and 3.0.')
 const rows=j.lines.map(l=>{
  const a=assess(j,l),key=unitKey(l,a.size||l.refSize||l.kind)
  let origin='Illustrative rate card',values=j.rates.slice(),control:number|undefined
  const unchanged=!l.edited&&(a.size===l.refSize||l.kind==='Rigid'||!a.design)
  if(l.kind==='Special'){
   values=values.map(()=>0);origin='Factory quote required'
  }else if(a.reply?.price){
   values=a.reply.price.slice()
   control=values.reduce((v,n)=>v+n,0)
   origin='Approved demo return / '+a.reply.id
  }else if(a.reply?.shape&&l.costs){
   values=(costStudy(j,l)?.components??l.costs).slice()
   if(a.reply.shape.style==='Spreader')values=values.map(n=>n*l.qty/a.l.qty)
   origin='Historical estimate / recheck revised drawing'
   a.issues.push('Historical cost retained for training. Confirm costing for the returned layout before any offer.')
  }else if(a.calc&&a.choice?.passes){
   values=a.calc.components.slice();control=a.calc.control
   origin='Assembly 040 / recalculated '+(a.fitHold?'base hardware and finish / fit held':'rod, couplers and finish')
  }else if(unchanged&&l.legacy&&T){
   const calc=costParts(T,l.legacy,l.kind==='Rigid',j.stock)
   values=calc.amounts;origin=l.kind==='Rigid'?'Rigid Rev6':'Assembly 040 / constant'
   control=l.control
   a.issues.push(...calc.warnings)
  }else if(unchanged&&l.costs){
   values=l.costs.slice();control=l.control;origin=a.evidence?.bundle?'Archive only / VS3 base and typed extras, split unconfirmed':'Assembly 040 / saved components'
  }else{
   if(l.kind==='Rigid')values[0]=0
   const suffix=({A:'TS1',B:'TS2',C:'TS3',D:'TA',E:'ES',F:'BM1',F1:'BM1'} as Record<string,string>)[l.mount]
   const rateKey=a.size.replace(/^VS/,'V')+suffix
   if(a.design&&l.kind==='Variable'&&suffix&&T?.vlhcost?.[rateKey]?.[0]>0){
    values=l.costs?.slice()||values
    values[0]=T!.vlhcost[rateKey][0];origin='Repriced spring / provisional hardware'
    a.issues.push('Recheck attachment costs and weights after reselection.')
   }else a.issues.push('Illustrative cost. Obtain approved rates.')
  }
  const sum=()=>values.reduce((v,n)=>v+n,0)
  if(control!=null&&Math.abs(control-sum())>.001)a.issues.push('Cost differs from workbook control.')
  if(!a.reply&&l.evidence?.calc&&(!a.calc||!a.choice?.passes)&&a.size!==l.refSize&&unchanged){origin='Unmatched historical costs / review';a.issues.push('Original workbook cost only. Recalculate before pricing.')}
  if(!a.design)origin+=' / reference only'
  if(l.kind!=='Special'&&Object.hasOwn(j.override,key)){values[0]=j.override[key];origin+=' / revised unit'}
  if(l.kind!=='Special')values[12]+=l.extra
  const unit=round(sum()),cost=round(unit*a.l.qty),price=Math.ceil(Number((unit*j.factor).toFixed(7))/j.process.roundTo)*j.process.roundTo
  if(values.some(v=>v<0||!Number.isFinite(v))||!Number.isSafeInteger(price*a.l.qty))throw Error('Check rate card values')
  return {...a,cost,unit,values,origin,key,price,sale:price*a.l.qty,control,priceHold:l.kind==='Special'||Object.hasOwn(j.override,key)||!!l.extra||(control!=null&&Math.abs(control-sum())>.001)||origin.startsWith('Illustrative')||origin.startsWith('Repriced')||origin.startsWith('Archive only')||origin.startsWith('Unmatched')}
 })
 const mfg=round(rows.reduce((s,r)=>s+r.cost,0)),add=round(extras.reduce((s,k)=>s+j[k],0))
 const sale=round(rows.reduce((s,r)=>s+r.sale,0)+add)
 const quantity=rows.reduce((s,r)=>s+r.l.qty,0)
 return {rows,mfg,add,sale,quantity,contribution:round(sale-add-mfg),route:sale>=j.limit?'Director':'Sales Manager',held:rows.filter(r=>!r.design).length,issues:rows.filter(r=>r.issues.length).length}
}
export type Quote=ReturnType<typeof estimate>
export function requiredRole(j:Job,q:Quote){
 return ['Sales','Engineering','Estimation',q.route,'Sales','Sales','Planning','Operations'][j.phase]
}
export function log(j:Job,by:string,what:string){
 j.log.push({at:new Date().toISOString(),rev:j.rev,by,what})
 return j
}
export function advance(j:Job,T:Input|undefined,by:string,value='',accept=false,rehearse=false){
 const q=estimate(j,T),p=j.phase,u=value.trim()
 if(p>=8||by!==requiredRole(j,q))throw Error('Switch to the required demo role.')
 if(rehearse&&p!==4)throw Error('Only an approved simulation may be rehearsed.')
 if(!p&&(!j.owner.trim()||!/^\d{4}-\d\d-\d\d$/.test(j.due)||!Number.isFinite(Date.parse(j.due))))throw Error('Assign a reviewer and deadline.')
 if(p===1){
  if(openWork(j).some(e=>e.kind==='Rate proposal'))throw Error('Review the pending rate proposal first.')
  if(j.questions.some(r=>!r.reply.trim()))throw Error('Answer every customer clarification first.')
  if(!u||q.issues&&!accept)throw Error('Record the review and acknowledge all open engineering exceptions.')
  if(q.rows.some(r=>!r.reply?.shape&&r.l.pick&&r.l.pick!==r.best?.m.code&&!r.l.note.trim()))throw Error('Add a reason to each manual substitution.')
 }
 if(p===2&&(!q.sale||q.rows.some(r=>!r.cost)))throw Error('Every line needs a cost basis.')
 if(p===3&&(!u||!accept))throw Error('A reason and simulated sign-off are required.')
 if(p===4&&(!j.decision||!j.basis))throw Error('Reviews are incomplete.')
 if(p===4){
  const holds=releaseChecks(j,q)
  if(holds.length&&(!rehearse||!accept))throw Error('Release blocked. '+holds.join(' / ')+'. Use an acknowledged rehearsal only.')
 }
 if(p===7&&openWork(j).some(x=>x.kind==='PO discrepancy'))throw Error('Close purchase order discrepancies before handover.')
 if(p>=5&&!u)throw Error('Enter the reference or handover notes.')
 if((p===5||p===6)&&u.length>80)throw Error('Use a shorter order reference.')
 if(p===5&&j.history.some(r=>r.po&&r.po===u)&&!accept)throw Error('Confirm the amended purchase order.')
 const patch=p===1?{basis:u}:p===3?{decision:u}:p===5?{po:u}:p===6?{wo:u}:p===7?{handover:u}:{}
 return log({...j,...patch,phase:p+1,log:[...j.log]},by,[actions[p],u,p===3?'INR '+q.sale:p===4?'Simulation only / no issue or release':''].filter(Boolean).join(' / ').slice(0,900))
}
export function reviseIQ(j:Job,T:Input|undefined,reason:string){
 if(j.phase<2||!reason.trim())throw Error('A revision needs a reason.')
 const q=estimate(j,T)
 const history=[...j.history,{snapshot:snapshot(j,q),rev:j.rev,total:q.sale,reason,po:j.po,wo:j.wo,lines:q.rows.map(r=>[r.l.tag,r.code||'Held',r.l.qty,r.sale].join(' / '))}]
 return log({...j,history,rev:j.rev+1,phase:1,log:[...j.log],po:'',wo:'',handover:'',basis:'',decision:''},'Sales','Reopened for review / '+reason)
}
