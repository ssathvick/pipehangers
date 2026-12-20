import {offerID,releaseChecks,phsHolds,finishCheck} from './iqProcess.ts'
import type {Job,Quote,Workspace} from './supportIQ.ts'
import type {Grid} from './iqValidation.ts'
export const itemHeader=['Sr No','Item Code','Item Name','Description','Base price','Quantity','Bid Per','UOM/Duration','HSN/SAC Code','Delivery Terms','LD Terms','Warranty Terms']
const clean=(s:string)=>s.trim().toUpperCase()
export function readItems(data:string[][],source:string){
 const rows=data.filter(r=>r.some(v=>v?.trim()))
 if(rows.length<2||rows.length>251||itemHeader.some((v,i)=>clean(rows[0][i]||'')!==clean(v)))throw Error('Expected the 12-column customer item price workbook.')
 const seen=new Set<string>()
 return rows.slice(1).map((r,i)=>{
  const [serial,code,name,description,,qty,bid,unit]=r.map(v=>v?.trim()||'')
  if(!serial||!code||seen.has(clean(code))||!name||!description||!Number.isInteger(+qty)||+qty<=0)throw Error('Check the item code, quantity and description at row '+(i+2))
  seen.add(clean(code))
  return {serial,code,name,description,quantity:+qty,bid:bid||'',unit:unit||'',source:source.slice(0,120)}
 })
}
export function customerBid(j:Job,q:Quote){
 const data:Grid=[itemHeader],audit:Grid=[['Source','Item code','Name tag','Description tag','Matched support','Disposition']]
 const find=(v:string)=>clean(v.match(/\(([^()]+)\)\s*$/)?.[1]||v)
 const items=j.customerItems||[],holds=phsHolds(j,q),used=new Set<string>()
 const p=j.process
 for(const c of items){
  const name=find(c.name),desc=find(c.description)
  const row=q.rows.find(r=>clean(r.l.tag)===name)
  const duplicate=items.filter(x=>find(x.name)===name||find(x.description)===name).length>1
  const reason=name!==desc?'Conflicting item name and description':duplicate?'Repeated support reference':!row?'Unknown support tag':
    row.l.qty!==c.quantity?'Quantity mismatch':!row.design||row.priceHold||holds.some(h=>h.tag===row.l.tag)?'Outstanding PHS case':''
  if(!reason)used.add(name)
  data.push([c.serial,c.code,c.name,c.description,reason?'':row!.price,c.quantity,c.bid,c.unit,p.hs,p.delivery,p.damages,p.warranty])
  audit.push([c.source,c.code,name,desc,name===desc&&row?row.l.tag:'',reason?'HOLD / '+reason:'Draft / verify terms and rate'])
 }
 for(const r of q.rows)if(!used.has(clean(r.l.tag)))audit.push(['Enquiry','','','',r.l.tag,'HOLD / No unambiguous priced customer row'])
 return {data,audit}
}

export function priceRestrictions(j:Job,q:Quote){
 const audit=j.customerItems?customerBid(j,q).audit.slice(1):[]
 const blocked=new Set(audit.filter(r=>String(r[5]).startsWith('HOLD')).map(r=>String(r[4])))
 return {blocked,unresolved:blocked.size>0}
}
export function projectPages(j:Job,q:Quote):Record<string,Grid>{
 const p=j.process,t=p.template==='TBWES',hold='HOLD / PHS review',ref=offerID(j)
 const documents:Grid=[['Submission','Reference or value','Review'],['Customer',j.client,'Demo only'],['Project',j.project,ref],
  ['Customer form family',t?'TBWES / working copy':'Project / working copy','Confirm current template revision'],
  ['Tender source',p.sourceRef||j.source,hold],['Drawing',p.drawing||'Missing',hold],['Standard',p.standard||'Missing',hold],
  ['Clause reference',p.clauses||'Missing',hold],['Delivery',p.delivery||'Missing',hold],['Warranty',p.warranty||'Missing',hold],
  ['Liquidated damages',p.damages||'Missing',hold],['Terms',j.terms,hold],['Inspection',j.inspectionPlan,hold],
  ...releaseChecks(j,q).map(s=>['Open check',s,hold])]
 const deviations:Grid=[['Document & page','Clause','Tag','Customer requirement','PHS proposal','Draft disposition','Review']]
 const price:Grid=[['Tag','Description','HS code','Qty','Unit INR','Amount INR','Delivery','Warranty','LD','Status']]
 const drawing:Grid=[['Drawing','Tag','Qty','Support type','Mount','Hot N','Travel mm','Cold N','Client rate N/cm','DN','Insulation mm','Height mm','Proposed model','Status']]
 const itp:Grid=[['Tag','Paint system','Surface preparation','Min µm','Proposed µm','Allowed makes','Proposed make','Inspection & tests','Exceptions','Status']]
 const holds=phsHolds(j,q)
 const bid=customerBid(j,q)
 for(const c of j.clauseRegister||[]){
  const orphan=c.tag!=='All'&&!j.lines.some(l=>l.tag===c.tag)
  deviations.push([c.document,c.clause,c.tag,c.requirement,c.proposal,c.status,orphan?'Tag changed / reconcile':hold])
 }
 const missing='Confirm'
 for(const a of q.rows){
  const l=a.l,s=l.spec,notes=holds.filter(v=>v.tag===l.tag).map(v=>v.id)
  const status=[...notes,!a.design?'Drawing hold':'',a.priceHold?'Price hold':'',hold].filter(Boolean).join(' / ')
  drawing.push([p.drawing||missing,l.tag,l.qty,l.kind,l.mount,l.hot,l.travel,l.cold||missing,l.clientRate?l.clientRate*10:missing,l.dn,l.ins,l.span,a.code||missing,status])
  const blocked=j.customerItems&&bid.audit.some(r=>r[4]===l.tag&&String(r[5]).startsWith('HOLD'))
  price.push([l.tag,l.kind+' / '+(a.code||missing),p.hs||missing,l.qty,blocked?'':a.price,blocked?'':a.sale,p.delivery||missing,p.warranty||missing,p.damages||missing,blocked?'HOLD / Item cross-check':status])
  itp.push([l.tag,p.paintSystem||j.finish,p.preparation||missing,p.minimum||missing,p.coat||missing,p.approvedMakes||missing,p.paintMake||missing,j.inspectionPlan,finishCheck(p).join(' / '),hold])
  for(const issue of a.issues.length?a.issues:['Review project specification and confirm any deviation']){
   deviations.push([s.document||p.sourceRef||missing,s.clause||p.clauses||missing,l.tag,issue,s.alternative||missing,'Engineering review',hold])
  }
 }
 const unresolved=j.customerItems&&bid.audit.some(r=>String(r[5]).startsWith('HOLD'))
 price.push(['','Additional charges','','','',q.add,'','','',hold],['','Total','','','',unresolved?'HELD':q.sale,'','','',hold])
 if(j.customerItems)for(const r of bid.audit.slice(1))if(String(r[5]).startsWith('HOLD'))documents.push(['Item '+(r[1]||r[4]),r[5],hold])
 const tender:Record<string,Grid>=j.customerItems?{'Customer price form':bid.data,'Item cross-check':bid.audit}:{}
 return {'Submission register':documents,...tender,[t?'PJ0711 working table':'Drawing schedule']:drawing,
  [t?'6498 deviation register':'Clause register']:deviations,[t?'N11PJCS24 painting and ITP':'Coating and inspection']:itp,'Item price list':price}
}
export function findHistory(w:Workspace,term:string){
 const rows:Grid=[['Enquiry','Revision','Customer','Category','Tag or reference','Evidence','Decision']]
 const tokens=term.toLowerCase().trim().split(/\s+/)
 for(const j of w.jobs){
  function add(type:string,tag:string,text:string,state:string,rev=j.rev){
   const row=[j.number,rev,j.client,type,tag,text,state]
   const str=(row.join(' ')+' '+j.project).toLowerCase()
   if(tokens.every(t=>str.includes(t)))rows.push(row)
  }
  for(const l of j.lines)add(l.kind,l.tag,[l.mount,l.refSize,l.pick,'DN '+l.dn,l.hot+' N',l.travel+' mm',l.spec.material,l.spec.factory,l.origin,l.note].filter(Boolean).join(' · '),l.kind==='Special'?'Factory review':j.phase>=4?'Demo sign-off only':'Review')
  for(const h of j.history)for(const s of h.lines)add('Prior offer',h.po,s,h.reason,h.rev)
  for(const c of j.clauseRegister||[])add('Clause',c.tag,c.document+' '+c.clause+' / '+c.requirement+' / '+c.proposal,c.status)
  for(const e of j.events)add(e.kind,e.ref,e.detail,e.role,e.rev)
  for(const q of j.questions)add('Clarification','',q.ask,q.reply||'Pending')
  for(const m of w.desk?.tracking||[])if(m.job===j.number)add('Milestone',m.reference,m.note,m.step,m.rev)
 }
 return rows
}
