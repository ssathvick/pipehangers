import {estimate,validateJob,type Job,type Quote,type Workspace} from './supportIQ.ts'
import {deskSchema,deskCommand,orderSchema,type Master,type DeskCommand,type Order} from './iqDeskSchema.ts'
import {recordWork,offerID,openWork,type IQRole} from './iqProcess.ts'
import type {Grid} from './iqValidation.ts'

export function cardPreview(j:Job,m:Master,tables:Workspace['tables']){
 const next=validateJob({...j,rates:m.card,version:'Demo master '+m.id+' / '+m.source.slice(0,90),
  process:{...j.process,rateSource:(m.source+' / '+m.sourceRange).slice(0,160),effective:m.effective}})
 const before=estimate(j,tables),after=estimate(next,tables)
 return {next,delta:after.sale-before.sale,changed:after.rows.filter((r,i)=>r.unit!==before.rows[i].unit).length,
  priced:after.rows.filter(r=>r.priceHold).length}
}
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toUpperCase()
export const orderHeaders=['PO','Offer','Tag','Quantity','Unit_INR','Charges_INR','Delivery','Warranty','Terms']
export function orderForm(j:Job,q:Quote):Grid{
 return [orderHeaders,...q.rows.map(r=>[j.po,offerID(j),r.l.tag,r.l.qty,r.price,q.add,j.process.delivery,j.process.warranty,j.terms])]
}
export function parseOrder(rows:string[][]):Order{
 const data=rows.filter(r=>r.some(x=>x?.trim()))
 if(data.length<2||orderHeaders.some((k,i)=>norm(data[0][i]||'')!==norm(k))||data[0].length!==orderHeaders.length)throw Error('Use the PO template with one row per tag.')
 const [po,offer,,,,charges,delivery,warranty,terms]=data[1]
 const items=data.slice(1).map((r,i)=>{
  if(r.length>orderHeaders.length||[0,1,5,6,7,8].some(k=>(r[k]||'').trim()!==(data[1][k]||'').trim()))throw Error('Order terms, references and total charges must be identical on each row.')
  if(![r[3],r[4],charges].every(v=>/^\d+(\.\d{1,2})?$/.test(v?.trim())))throw Error('Check quantity, rate and charges on row '+(i+2))
  return {tag:r[2],qty:+r[3],unit:+r[4]}
 })
 const parsed=orderSchema.safeParse({po,offer,charges:+charges,delivery:delivery||'',warranty:warranty||'',terms:terms||'',items})
 if(!parsed.success)throw Error('Check the PO reference, offer, tags, quantities and INR values.')
 return parsed.data
}
export function orderCheck(j:Job,q:Quote,o:Order){
 if(!j.po||o.po!==j.po||o.offer!==offerID(j))throw Error('PO or offer revision does not match this enquiry.')
 const lines=new Map(o.items.map(r=>[norm(r.tag),r]))
 if(lines.size!==o.items.length)throw Error('Duplicate PO tag. Resolve split quantities before comparison.')
 const rows:Grid=[['Tag','Field','Approved demo offer','PO','Review']]
 const compare=(tag:string,key:string,a:string|number,b:string|number)=>{
  const missing=a===''||b===''
  if(missing||(typeof a==='number'?a!==b:norm(a)!==norm(String(b))))rows.push([tag,key,a,b,missing?'Confirm missing field':'Mismatch'])
 }
 for(const r of q.rows){
  const k=norm(r.l.tag),item=lines.get(k)
  if(!item)rows.push([r.l.tag,'Item','Quoted','Missing','Missing item'])
  else{compare(r.l.tag,'Quantity',r.l.qty,item.qty);compare(r.l.tag,'Unit INR',r.price,item.unit);lines.delete(k)}
 }
 for(const r of lines.values())rows.push([r.tag,'Item','Absent',r.qty,'Additional item'])
 compare('PO','Charges INR',q.add,o.charges)
 compare('PO','Delivery',j.process.delivery,o.delivery)
 compare('PO','Warranty',j.process.warranty,o.warranty)
 compare('PO','Terms',j.terms,o.terms)
 const total=Math.round((o.items.reduce((a,x)=>a+x.qty*x.unit,0)+o.charges)*100)/100
 compare('PO','Total INR',q.sale,total)
 return {rows,total,difference:+(total-q.sale).toFixed(2)}
}
export function deskRole(cmd:DeskCommand):IQRole{
 if(cmd.kind==='propose')return 'Purchase'
 if(cmd.kind==='decide')return 'Director'
 if(cmd.kind==='compare'||cmd.kind==='milestone'&&cmd.step==='Contract checked')return 'Contracts'
 if(cmd.kind==='milestone'&&cmd.step==='Planning checked')return 'Planning'
 return 'Engineering'
}
export function deskAction(w:Workspace,number:string,input:DeskCommand,role:IQRole,by:string){
 const c=deskCommand.parse(input)
 if(deskRole(c)!==role)throw Error('Use the assigned demo department.')
 const d=deskSchema.parse(w.desk||{}),i=w.jobs.findIndex(j=>j.number===number)
 let j=w.jobs[i]
 if(!j)throw Error('Select an existing enquiry.')
 const at=new Date().toISOString(),audit={by,at},entry={...audit,job:number,rev:j.rev}
 let event=''
 if(c.kind==='propose'){
  if(d.masters.some(m=>!m.decision))throw Error('Decide the pending master first.')
  const id=d.masters.length+1
  d.masters.push({...c,id,...audit})
  event='Purchase proposed demo cost master '+id
 }else if(c.kind==='decide'){
  const m=d.masters.find(m=>m.id===c.id)
  if(!m||m.decision||m.by.toLowerCase()===by.toLowerCase())throw Error('Select an independent pending proposal.')
  m.decision={...audit,approved:c.approved,note:c.note}
  event=(c.approved?'Approved':'Returned')+' demo cost master '+m.id
 }else if(c.kind==='apply'){
  const m=d.masters.find(m=>m.id===c.id)
  if(!m?.decision?.approved||m.effective>at.slice(0,10))throw Error('Choose an approved effective revision.')
  if(j.phase>1||j.lines.some(l=>l.reply)||openWork(j).some(e=>e.kind==='Rate proposal'))throw Error('Use a draft without Excel decisions or a pending rate proposal.')
  const previous=d.applications.filter(a=>a.job===number&&a.rev===j.rev).at(-1)
  if(previous&&previous.id>=m.id)throw Error('Select a newer approved master.')
  j=cardPreview(j,m,w.tables).next
  d.applications.push({...entry,id:m.id})
  event='Applied demo cost master '+m.id+' to '+number
 }else if(c.kind==='compare'){
  if(j.phase<6||j.phase>7)throw Error('Compare after PO entry and before handover.')
  if(openWork(j).some(e=>e.kind==='PO discrepancy'))throw Error('Resolve the existing discrepancies before filing another comparison.')
  const result=orderCheck(j,estimate(j,w.tables),c.order),issues=result.rows.length-1
  d.orders.push({...entry,file:c.file,order:c.order,issues})
  event='Compared '+j.po+' with '+offerID(j)+' / '+issues+' exceptions'
  // Assign a single investigation linked to the entire saved variance register.
  if(issues)j=recordWork(j,{kind:'PO discrepancy',ref:c.file,detail:event+' · '+c.file,owner:c.owner,due:c.due},role,by)
 }else{
  if(j.phase!==7)throw Error('Record milestones after the work order and before handover.')
  const last=d.tracking.filter(t=>t.job===number&&t.rev===j.rev&&!['Planning checked','Contract checked'].includes(t.step)).at(-1)
  if(c.step==='Drawing submitted'&&last||['Drawing review accepted','Comments received'].includes(c.step)&&!['Drawing submitted','Drawing revised'].includes(last?.step||'')||c.step==='Drawing revised'&&last?.step!=='Comments received')throw Error('Check the drawing sequence. Submit, record comments, revise and review in order.')
  if(c.step==='Drawing revised'&&d.tracking.some(t=>t.job===number&&t.rev===j.rev&&t.reference===c.reference&&['Drawing submitted','Drawing revised'].includes(t.step)))throw Error('Provide the revised drawing reference.')
  if(c.step==='Contract checked'&&openWork(j).some(e=>e.kind==='PO discrepancy'))throw Error('Resolve outstanding PO discrepancies first.')
  d.tracking.push({...c,...entry})
  event=c.step+' / '+c.reference
 }
 if(c.kind!=='propose'&&c.kind!=='decide')j=validateJob({...j,log:[...j.log,{rev:j.rev,by,at,what:event}]})
 const jobs=w.jobs.slice();jobs[i]=j
 return {store:{...w,jobs,desk:deskSchema.parse(d)},event}
}
