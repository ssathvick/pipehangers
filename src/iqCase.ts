import {z} from 'zod'
import {part,type Design} from './drawing.ts'
import {springRow,min,max} from './selection.ts'
import type {Job,Line} from './supportIQ.ts'

const who=z.string().trim().min(2).max(120)
export const replySchema=z.object({
 id:z.string().regex(/^[DP]0[1-9]$/),digest:z.string().regex(/^[a-f0-9]{64}$/),
 answers:z.record(z.string().regex(/^\d{1,2}$/),z.string().max(750)),
 preparer:who,reviewer:who,decision:z.enum(['Confirm','Correct']),reference:z.string().min(1).max(350),
 reviewed:z.iso.date(),reason:z.string().max(500),approver:who,at:z.iso.datetime(),
 scope:z.string().max(1400),summary:z.string().max(300),
 price:z.array(z.number().min(0).max(1e9)).length(15).optional(),
 shape:z.object({
   style:z.enum(['Special','Hydro','Spreader','Pair','Base']),model:who,hot:z.number().positive(),cold:z.number().positive(),
   hydro:z.number(),span:z.number().positive(),qty:z.int().positive(),tare:z.number().nonnegative(),
   rto:z.number().positive(),pad:z.number().nonnegative(),plate:z.number().nonnegative(),gap:z.number().nonnegative()
 }).optional()
})
export type Reply=z.infer<typeof replySchema>
export function scopeOf(j:Job,l:Line){
 return JSON.stringify([j.number,j.reserve,j.margin,j.variation,j.includeTare,j.stock,j.version,j.finish,
  l.uid,l.tag,l.qty,l.kind,l.mount,l.hot,l.cold,l.travel,l.tare,l.hydro,l.span,l.rto,l.dn,l.ins,l.temp,l.x,l.z,l.pad,l.plate,
  l.allowance,l.refSize,l.refRate,l.clientRate,l.rod,l.clamp,l.edited,l.pick,l.extra,l.control,...(Object.values(l.spec).some(v=>v&&v!=='Standard')?[l.spec]:[])])
}
export function currentReply(j:Job,l:Line){
 const reply=l.reply
 if(reply&&reply.scope===scopeOf(j,l))return reply
}
export function returnedLine(l:Line,r:Reply){
 const g=r.shape!
 const base=g.style==='Base',group=g.style==='Spreader'
 return {...l,qty:g.qty,mount:base?'F1':'B',hot:g.hot-g.tare*9.80665,tare:g.tare,cold:g.cold,hydro:g.hydro,
  span:g.span,refSize:g.model.slice(0,-2),pick:g.model,refRate:springRow(g.model)!.rate!,
  rto:g.rto,pad:g.pad,plate:g.plate,allowance:g.gap,evidence:undefined,edited:false,
  rod:base?l.rod:'M'+springRow(g.model)!.thread,
  clamp:group?'Returned spreader':g.style==='Special'?r.answers[30].slice(0,80):g.style==='Hydro'?r.answers[17].slice(0,80):g.style==='Pair'?'Lock nut':l.clamp}
}
// Build a preliminary billable layout. No user-entered string becomes a catalogue record.
export function applyShape(d:Design,reply:Reply,parts:Design['custom']){
 const s=reply.shape!,v=reply.answers,od=d.od
 const label=(x:string)=>x.replace(/[\r\n]/g,' ').slice(0,90)
 const spring=parts.find(p=>p.id==='VS'||p.id==='VSF')
 if(!spring)throw Error('No supported spring body.')
 d.notes=label('DEMO / '+reply.id+' / '+reply.summary)+' / Dimensions and references require PHS review.'
 if(s.style==='Base'){
  const bottom=s.pad+s.plate, seat=Math.max(od,200)
  const unit={...spring,y:s.rto/2,height:s.rto,label:label(v[14])}
  d.custom=[unit,part('pipe',-bottom-od/2,od,od,od*4,0,'Pipe OD '+od)]
  if(s.pad)d.custom.push(part('plate',-s.pad/2,seat,s.pad,seat,0,'Graphite interface'))
  if(s.plate)d.custom.push(part('plate',-s.pad-s.plate/2,seat,s.plate,seat,0,'Seat and shims'))
 }else if(s.style==='Spreader'){
  const span=+v[29],h=s.span,rod=springRow(s.model)!.thread!
  // The return supplies beam section depth x breadth and centre spacing.
  const dims=v[40].match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)!
  const depth=+dims[1],width=+dims[2],seat=h+od/2+d.insulation,body=spring.height
  if(body+depth/2>=seat)throw Error('Review the returned beam depth and hanger length.')
  d.spacing=span;d.template='Trapeze'
  d.custom=[part('beam',-30,span+spring.width+100,60,160,0,'Top steel'),
   part('TB6',seat+depth/2,span+width,depth,width,0,label('Type G spreader '+v[40])),part('pipe',h,od,od,od*4,0,'Pipe OD '+od)]
  for(const x of [-span/2,span/2]){
   d.custom.push({...spring,x,y:body/2,label:label(s.model.slice(0,-1)+'G')},
    {...part('rod',(seat+body)/2,rod,seat-body,rod,x,'RA2M'+rod),thread:rod})
  }
 }else if(s.style==='Special'){
  const body=+v[18],outer=+v[17]
  d.custom=parts.map(p=>{
   if(p===spring)return {...p,width:outer,depth:outer,height:body,y:body/2,label:label(v[12])}
   if(p.id==='rod'){
    const end=p.y+p.height/2
    if(end<=s.rto)throw Error('Returned RTO leaves no room for a rod.')
    return {...p,height:end-s.rto,y:(end+s.rto)/2,label:label(v[28])}
   }
   return p.id==='PA3'?{...p,label:label(v[30])}:p
  })
  if(body<s.rto)d.custom.push(part('rod',(body+s.rto)/2,+v[29],s.rto-body,+v[29],0,'Special can connection'))
 }else if(s.style==='Hydro'){
  d.custom=parts.map(p=>p.id==='PA3'?{...p,label:label(v[17])}:p)
 }else if(s.style==='Pair'){
  d.custom=parts.filter(p=>p.id!=='PA3'&&p.id!=='PA2')
  const rod=d.custom.find(p=>p.id==='rod')
  if(rod)d.custom.push(part('plate',rod.y+rod.height/2,rod.width*2,rod.width,rod.width*2,0,'Lock nut / confirm seat'))
 }
}
export function engineeringReply(id:string,j:Job,l:Line,v:Reply['answers']){
 const n=(k:number)=>Number(v[k])
 const special=['D01','D02','D03'].includes(id),base=['D07','D08','D09'].includes(id)
 const style=special?'Special':base?'Base':id==='D04'?'Hydro':id==='D05'?'Spreader':'Pair'
 const match=v[special?12:base?14:id==='D04'?17:id==='D05'?39:63].toUpperCase().match(/\b(VS[1-5]-\d{1,2})(?:[- ](F1|[A-G]))?\b/)
 const mount=base?'F':id==='D05'?'G':'B'
 if(!match||!match[2]||match[2][0]!==mount||match[2]==='F1'&&!base)throw Error('Give the final VS series and size with the correct '+mount+' mounting.')
 const model=match[1]+'-'+(base?'F':'B'),spec=springRow(model)
 if(!spec?.rate||spec.hold)throw Error('The specified spring is outside the reviewed catalogue.')
 const k=spec.rate,index=+match[1].split('-')[1]-1
 let hot=0,cold=0,span=l.span,hydro=l.hydro,tare=0,rto=l.rto,qty=l.qty,pad=0,plate=0,gap=0
 if(!j.includeTare)throw Error('Enable ancillary weight for the returned load cases.')
 if(special){
  if(v[14]!=='Per support')throw Error('Give the hydrotest loads per support. A pair or another basis needs a load distribution review.')
  hot=n(22);cold=n(23);tare=n(31);hydro=n(15);rto=n(27)
  if(hydro+.01<l.hydro||n(16)<hydro||n(24)<Math.abs(l.travel)+n(25)+n(26)||Math.min(n(25),n(26))<j.reserve)throw Error('Insufficient test rating, working travel or reserve.')
  if(n(19)*2>=n(17)||n(18)>rto||rto>=span||n(29)>=n(17))throw Error('Check can diameter, wall, height, pin and installed take-out.')
  if(!new RegExp('\\bM'+spec.thread+'\\b','i').test(v[28]))throw Error('Confirm the M'+spec.thread+' rod interface or obtain an engineered transition.')
  if(Math.abs(k-n(21))>.005)throw Error('Special spring rate differs from the selected working row.')
 }else if(base){
  hot=n(26);cold=n(27);span=n(15);rto=n(16)+n(17);pad=n(20);plate=n(21)+n(22);gap=n(23)
  if(v[13]!=='Revise space')throw Error('A changed spring, mounting or alternative solution needs a separate fit review.')
  if(n(17)<-n(18)||n(17)>n(19)||rto<=0||rto+pad+plate+gap>span)throw Error('Check installed J, adjustment limits and the available clear height.')
  if(Math.abs(k-n(28))>.005||Math.min(n(29),n(30))<j.reserve)throw Error('Confirm the selected spring rate and both travel reserves.')
  if(l.evidence?.calc?.code!==model||Math.abs(n(16)-l.evidence.calc.height)>0.5)throw Error('This alternate F1 model or height needs a new dimensional check.')
 }else if(id==='D04'){
  hot=n(18);cold=n(19);hydro=n(11)
  if(hydro<0||n(16)<n(15)||(['Carries load','Restrained'].includes(v[13])&&n(15)<hydro)||(['Disconnected','No contact'].includes(v[13])&&hydro!==0)||v[13]==='Other'||['Other','Uplift'].includes(v[9]))throw Error('Uplift or inadequate test restraint requires manual engineering review.')
  if(Math.abs(n(20)-k)>.005)throw Error('Check the returned rate against the selected spring.')
 }else if(id==='D05'){
  if(n(26)!==1||n(27)!==2)throw Error('Only one two-spring spreader is covered by this layout.')
  if(n(33)!==n(34)||n(35)!==n(36)||n(37)!==n(38))throw Error('Unequal reactions need a separate load-sharing design.')
  hot=n(33);cold=n(35);hydro=n(37);qty=1;tare=(n(41)+n(42))/2
  const dims=v[40].match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
  if(!dims||+dims[1]<=0||+dims[2]<=0||+dims[2]>=n(29))throw Error('Include beam depth x breadth in mm in the profile, for example 125 x 70.')
  if(n(29)<=l.dn+2*l.ins+250||n(29)>1600||match[1]!=='VS2-17')throw Error('Check centres, pipe clearance and Type G model against the reviewed spreader range.')
 }else{
  qty=n(50);hot=n(57);cold=n(58);hydro=n(59)
  if(qty!==2||[0,1,2].some(i=>Math.abs(n(54+i)-n(57+i)-n(60+i))>.005||n(57+i)!==n(60+i)))throw Error('Reconcile node totals and both spring reactions. Unequal loads need a separate layout.')
 }
 if(id==='D05'||id==='D06'){
  const rates=[...v[id==='D05'?39:63].matchAll(/(\d+(?:\.\d+)?)\s*N\s*\/\s*mm/gi)]
  if(!rates.length||rates.some(r=>Math.abs(Number(r[1])-k)>.005))throw Error('Give the matching spring rate in N/mm alongside the final model.')
 }
 if(hydro<0||hot<=tare*9.80665||span>50000||rto<=0||rto>span||Math.abs(cold-hot-k*l.travel)>Math.max(2,hot*.001))throw Error('Check the signed test force, installed height, hot load and calculated cold preset.')
 const upper=(max[index]-Math.max(hot,cold))/k,lower=(Math.min(hot,cold)-min[index])/k
 if(special&&(n(25)>upper+.1||n(26)>lower+.1)||base&&(n(29)>upper+.1||n(30)>lower+.1))throw Error('The reported reserve exceeds the available catalogue travel.')
 return {style,model,hot,cold,hydro,qty,span,tare,rto,pad,plate,gap} as NonNullable<Reply['shape']>
}
