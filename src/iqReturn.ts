import layout from './iqReturnLayout.json' with {type:'json'}
import {openSheets} from './readReturn.ts'
import {currentReply,engineeringReply,replySchema,scopeOf,type Reply} from './iqCase.ts'
import {assess,estimate,log,reviewed,reviseIQ,validateJob,type Job,type Workspace,type Line} from './supportIQ.ts'
import {rates} from './iqCost.ts'

type Case=typeof layout.cases[number]
type At=Awaited<ReturnType<typeof openSheets>>['at']
type Result={item:Case,message:string,reply?:Reply,prior?:boolean}
type Batch={results:Result[],digest:string,source:Workspace}
const forms=layout.inputs as unknown as Record<string,[number,string,string,string][]>
export const fieldsFor=(c:Case)=>forms[c.tab].filter(([n])=>n>=c.first&&n<=c.last)
const clean=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase()
const today=()=>new Date().toISOString().slice(0,10)
function date(s:string){
 if(/^\d{5}$/.test(s))s=new Date((Number(s)-25569)*86400000).toISOString().slice(0,10)
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s||s>today())throw Error('Use a valid Excel date on or before today.')
 return s
}
function field(raw:string,kind:string){
 if(!raw||/^[-–—]+$|^(tbc|tbd|pending|unknown|n\/?a|nil|null|hold|\?)$/i.test(raw))throw Error('Provide a definite answer.')
 if(raw.length>750||/^[=+@]/.test(raw)&&kind==='text')throw Error('Use plain text of up to 750 characters.')
 if(kind==='text')return raw
 if(kind==='date')return date(raw)
 if(kind.includes('/')){
  if(!kind.split('/').includes(raw))throw Error('Use a listed choice.')
  return raw
 }
 const n=Number(raw)
 if(!['pos','whole','signed','nonneg','money'].includes(kind)||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)||!Number.isFinite(n)||Math.abs(n)>1e8||
    (kind!=='signed'&&n<0)||(['pos','whole'].includes(kind)&&n===0)||kind==='whole'&&!Number.isSafeInteger(n)||
    kind==='money'&&Math.abs(n*100-Math.round(n*100))>.00001)throw Error('Check number, sign, units and precision.')
 return String(n)
}
export function priceReply(id:string,code:string,tare:number,v:Reply['answers']){
 const values=rates.map(()=>0),n=(i:number)=>Number(v[i])
 const bundle=id==='P05'
 if(v[bundle?16:12].toUpperCase()!==code||!/^VS4-\d+-B$/.test(code))throw Error('Confirm the exact screened order code '+code+'.')
 if(bundle){
  if(v[15]==='Direct VS4 unit'?n(27)!==0:n(27)>n(19)+n(23)+.001)throw Error('Reconcile the two extras with the selected method. Do not add extras to an inclusive VS4 base.')
  if(Math.abs(n(33)-tare)>.005||n(34)<n(33)||n(34)<n(20)+n(24))throw Error('Check accessory and assembly masses. A changed supported load requires engineering review.')
  values[0]=n(26);values[12]=n(27);values[10]=n(28);values[13]=n(29)
  if(Math.abs(n(31)-values.reduce((a,b)=>a+b,0))>.001)throw Error('Tag 557 D31 must reconcile with D26 to D29.')
 }else{
  if(v[13].toUpperCase()!=='INR'||v[14]==='Other cost')throw Error('Use an INR manufacturing or purchase cost per unit.')
  const end=v[16]
  if(/^\d{5}$/.test(end)||/^\d{4}-\d\d-\d\d$/.test(end)){
   const iso=end.length===5?new Date((+end-25569)*86400000).toISOString().slice(0,10):end
   if(!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso||iso<today())throw Error('This price is expired or the validity date is invalid.')
  }else if(/^\d+[/.\-]/.test(end)||/expired/i.test(end))throw Error('Use an Excel or ISO date for a dated expiry.')
  values[0]=n(17);values[10]=n(19);values[6]=n(20);values[13]=n(21);values[12]=n(22)
 }
 if(!(values[0]>0))throw Error('A positive base unit cost is required.')
 return values
}
function checkSource(at:At,i:number,j:Job,l:Line){
 const kg=j.number==='22925',u=kg?9.80665:1
 const base=assess(j,l)
 const expected={E:l.qty,F:l.refSize.replace(/\s+/g,' '),G:l.mount,H:base.code||'None',I:l.dn,J:l.temp,K:l.ins,L:l.travel,M:l.x,
  N:kg?l.z:'',O:kg?'kgf':'N',P:l.hot/u,Q:kg?l.cold/u:'',R:kg?l.hydro/u:'',W:l.span,X:l.rto,Y:l.rod,AA:l.clamp.replace(/\s+/g,' ').replace('Speader','Spreader')}
 for(const [col,val] of Object.entries(expected)){
  const cell=col+(i+7),raw=at('Source data',cell)
  if(typeof val==='string'?raw!==val:!raw||!Number.isFinite(+raw)||Math.abs(+raw-val)>.00001)throw Error('Source data '+cell+' differs from the loaded enquiry. Check the original revision.')
 }
}
function proposal(c:Case,i:number,j:Job,l:Line,at:At,digest:string){
 const r=i+7,sign=(col:string)=>at('Decisions',col+r)
 const decision=sign('I'),reason=sign('J')
 if(['Keep on hold','Need client'].includes(decision))throw Error(decision+' · '+(reason||'Add the follow-up action in Decisions J'+r+'.'))
 if(!['Confirm','Correct'].includes(decision))throw Error('Decisions I'+r+' needs Confirm or Correct.')
 const preparer=sign('E'),reference=sign('F'),reviewer=sign('G')
 if([preparer,reference,reviewer].some(s=>s.length<2||/^(tbc|tbd|pending|unknown|n\/?a)$/i.test(s))||clean(preparer)===clean(reviewer)||decision==='Correct'&&!reason)throw Error('Check Decisions row '+r+' for distinct names, document revision and correction reason.')
 const reviewedOn=date(sign('H'))
 if(!reviewed(j,l)||(l.pick&&!(c.id==='P05'&&l.evidence?.bundle&&l.pick==='VS4-22-B'))||l.extra||Object.keys(j.override).length)throw Error('Restore the original reviewed enquiry without manual substitutions or overrides.')
 checkSource(at,i,j,l)
 const v:Reply['answers']={}
 for(const [n,label,,kind] of fieldsFor(c)){
  const cell=c.col+n
  try{v[n]=field(at(c.tab,cell),kind)}catch(e){throw Error(c.tab+' '+cell+' · '+label+'. '+(e as Error).message)}
 }
 const data={id:c.id,answers:v,digest,preparer,reviewer,reference,reason,reviewed:reviewedOn,decision,
  approver:'Awaiting review',at:new Date().toISOString(),scope:scopeOf(j,l)}
 let reply:Reply
 if(c.id.startsWith('D')){
  const shape=engineeringReply(c.id,j,l,v)
  const model=shape.style==='Spreader'?shape.model.replace(/B$/,'G'):shape.style==='Base'?shape.model+'1':shape.model
  const summary=model+' · '+shape.qty+' × '+shape.style+' · '+shape.span+' mm · hot / cold '+shape.hot+' / '+shape.cold+' N per spring'
  reply=replySchema.parse({...data,shape,summary})
 }else{
  const code=assess(j,l).code
  const price=priceReply(c.id,code,l.tare,v)
  reply=replySchema.parse({...data,price,summary:code+' · INR '+price.reduce((a,b)=>a+b,0).toFixed(2)+' per assembly'})
 }
 const trial=estimate({...j,lines:[{...l,reply}]}).rows[0]
 if(!trial.design||!trial.choice?.passes||!trial.parts.length||trial.priceHold)throw Error('No passing drawing, BOM or cost basis. Recheck selection, reserve and attachment data.')
 return reply
}
export async function previewReturn(file:File,source:Workspace):Promise<Batch>{
 return reviewCells(await openSheets(file),source)
}
export function reviewCells({sheets,at,digest}:Awaited<ReturnType<typeof openSheets>>,source:Workspace):Batch{
 const names=['Register','Decisions','Source data',...Object.keys(forms)]
 if(sheets.size!==names.length||names.some(s=>!sheets.has(s)))throw Error('Choose the eight-sheet SupportIQ engineering and price return.')
 for(const [tab,rows] of Object.entries(forms))for(const [n,label,unit] of rows){
  at(tab,'B'+n,label);at(tab,'C'+n,unit)
 }
 if(!layout.cases.some(c=>source.jobs.some(j=>j.number===c.job)))throw Error('First use Open demo file to load the private SupportIQ enquiries 22925 and 23495.')
 for(const tab of ['Register','Decisions','Source data']){
  const end=tab==='Register'?24:20
  for(const [key,cell] of sheets.get(tab)!)if(/^B\d+$/.test(key)&&+key.slice(1)>end&&/^[DP]\d{2}$/i.test(cell.value))throw Error('Unexpected additional case in '+tab+' '+key+'. Keep the original fourteen rows.')
 }
 const results=layout.cases.map((item,i):Result=>{
  for(const tab of ['Register','Decisions','Source data']){
   const r=i+(tab==='Register'?11:7)
   at(tab,'B'+r,item.id);at(tab,'C'+r,item.job);at(tab,'D'+r,item.tag)
  }
  at(item.tab,item.tab==='Load cases'?'B'+(item.first===50?47:item.first-2):item.col+'6',item.label)
  const j=source.jobs.find(x=>x.number===item.job),l=j?.lines.find(x=>x.tag===item.tag)
  if(!j||!l)return {item,message:'Load the original enquiry and tag.'}
  if(currentReply(j,l))return {item,prior:true,message:'Already applied. Reopen the original package to replace an approval.'}
  try{
   const reply=proposal(item,i,j,l,at,digest)
   return {item,reply,message:reply.summary}
  }catch(e){return {item,message:e instanceof Error&&e.name!=='ZodError'?e.message:'Check field lengths, date and response details.'}}
 })
 return {results,digest,source}
}
export function approveReturn(store:Workspace,batch:Batch,engineering:string,pricing:string){
 if(store!==batch.source)throw Error('The workspace changed. Review the workbook again.')
 const accepted=batch.results.filter(r=>r.reply)
 if(!accepted.length)throw Error('No cases are ready for approval.')
 const eng=engineering.trim(),director=pricing.trim()
 const authors=new Set(accepted.map(r=>clean(r.reply!.preparer)))
 for(const r of accepted){
  const who=r.reply!.shape?eng:director
  if(who.length<2||who.length>120||authors.has(clean(who)))throw Error('Use a named demo approver different from the workbook preparer.')
 }
 if(eng&&director&&clean(eng)===clean(director))throw Error('Use separate Engineering and Director names.')
 const jobs=store.jobs.map(job=>{
  const rows=accepted.filter(r=>r.item.job===job.number)
  if(!rows.length)return job
  const j=job.phase>=2?reviseIQ(job,store.tables,'SupportIQ Excel return'):{...job,log:[...job.log]}
  j.lines=j.lines.map(l=>{
   const row=rows.find(r=>r.item.tag===l.tag)
   if(!row)return l
   const rr=row.reply!,approver=rr.shape?eng:director
   if(rr.scope!==scopeOf(j,l)||currentReply(j,l))throw Error('Stale or repeated approval. Refresh the review.')
   log(j,approver,'Demo '+(rr.shape?'Engineering':'Director')+' / '+rr.id+' / '+l.tag+' / '+rr.reference+' / '+batch.digest)
   return {...l,reply:{...rr,approver,at:new Date().toISOString()}}
  })
  const q=estimate(validateJob(j),store.tables)
  for(const row of rows){
   const out=q.rows.find(a=>a.l.tag===row.item.tag)
   if(!out?.reply||!out.design||out.priceHold||!out.parts.length)throw Error(row.item.id+' did not pass final recalculation. Nothing applied.')
  }
  return j
 })
 return {...store,jobs}
}
