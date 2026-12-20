import {z} from 'zod'
import template from './consolidatedIndex.json' with {type:'json'}
import {letter} from './templateCheck.ts'
import {families,keys,verify22,release22,type Return22,type Schedule} from './familyRules.ts'
import {definitions,fieldId,inputs,directions,evaluate,workbookSchema,type CaseInfo} from './workbookRules.ts'
import {answerSchema,caseById,issue222,release222} from './geometryRules.ts'
import {ids17,issues17,fields17,axes17,type Row17,releaseMountRow} from './mountRules.ts'
import type {Approval} from './approvedPipe.ts'
export const key21='C21/return'
export const workbook21='PHS-Consolidated-Engineering-Return.xlsx'
export const index21=template as unknown as {name:string,stamp:string,ids:string[],labels:string[],hint:string[],from:number,to:number,select:Record<string,string[]>}[]
const plain=z.string().max(32767).refine(s=>s===s.trim()&&!/^[=+@]|^-\D|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s),'Use plain values only')
const schedule=z.object(Object.fromEntries(keys.map(k=>[k,plain])) as Record<keyof Schedule,typeof plain>).strict()
export const consolidatedSchema=z.object({
 file:z.string().max(160).regex(/^[^\\/\x00-\x1f]+\.xlsx$/i),room:z.string().max(40),digest:z.string().regex(/^[a-f0-9]{64}$/),
 tabs:z.array(z.object({name:z.string().max(40),stamp:z.string().max(64),rows:z.array(z.array(plain).max(17)).max(523)}).strict()).length(21),
 extra:z.record(z.string().regex(/^(?:G\d{3}|[ST]\d\d)$/),z.record(z.string().regex(/^[a-z]{2,10}$/),plain)),
 sizes:z.array(z.object({id:z.string().max(40),row:schedule}).strict()).max(420)
}).strict()
export type Package21=z.infer<typeof consolidatedSchema>
export type Spring21={id:string,rate:number,min:number,max:number,travel:number}
export type Rod21={code:string,range:string,thread:string,grade:string,count:number,low:number,high:number}
export type Public21={facts:Record<string,{label:string,value:string}[]>,springs:Spring21[],rods:Rod21[],profiles:Approval[],blocks:string[],replace:string[]}
export type Plan21={errors:string[],held:string[],counts:number[],effects:string[],output:Public21,required:{id:string,fields:Record<string,string>}[],familyIds:string[]}
const same=(a:string,b:string)=>a.trim().replace(/\s+/g,' ').toLowerCase()===b.trim().replace(/\s+/g,' ').toLowerCase()
const numeric=(s:string)=>/^-?\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(+s)
const fake=(s:string)=>/^(?:tbc|tbd|pending|unknown|not confirmed|\?+|[-]+)$/i.test(s)
const sim=/(?:^|\b)(?:QA-|TEST-|SIMULAT(?:ION|ED)|DEMO\b|MOCK\b|DUMMY\b|TEST ONLY|TRAINING ONLY)/i
export function date21(s:string){
 let value=''
 if(/^\d{1,5}$/.test(s)&&+s>60)value=new Date((+s-25569)*86400000).toISOString().slice(0,10)
 if(/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s)value=s
 return value&&value<='9999-12-31'&&value>='1900-03-01'&&value<=new Date(Date.now()+86400000).toISOString().slice(0,10)?value:''
}
const signed:Record<number,number[]>={1:[1,2,3,7],2:[6,7,8],5:[12,13,14],6:[8,9,10],7:[3,5,4,6],8:[3,5,4,6],9:[4,5,6],10:[5,6,7],14:[13,11,14],20:[6,7,2]}
const fieldSheets=[3,4,11,12,16]
const outcomes=['Confirm','Correct','New data']
const yes=(v:string)=>outcomes.includes(v)
const scope=(v:string)=>['Standard range','Restricted range'].includes(v)
const fixedRows=index21.map(t=>new Set(t.ids))
const isCase=(id:string)=>fixedRows[10].has(id)
const ids=new Set(index21.flatMap(t=>t.ids))
const matchField=(id:string)=>fieldSheets.find(i=>fixedRows[i].has(id))
const axisOnly={axis:'Qualified load direction'}
export function plan21(p:Package21,cases:CaseInfo[],rev:number,projectDemo?:(a:Approval,w:import('./workbookRules.ts').Entry)=>Approval):Plan21{
 const output:Public21={facts:{},springs:[],rods:[],profiles:[],blocks:[],replace:[]}
 const result:Plan21={errors:[],held:[],counts:index21.map(()=>0),effects:[],output,required:[],familyIds:[]}
 const {errors,held,counts,effects,required,familyIds}=result
 const err=(s:string)=>{if(errors.length<250)errors.push(s)}
 const warn=(s:string)=>{if(held.length<300)held.push(s)}
 const raw=JSON.stringify(p)
 if(new TextEncoder().encode(raw).length>1650000)err('Use document references to keep response data below 1.65 MB.')
 const shape=consolidatedSchema.safeParse(p)
 if(!shape.success){
  const path=shape.error.issues[0].path
  const t=path[0]==='tabs'?index21[Number(path[1])]:undefined
  err(t&&path[2]==='rows'&&Number(path[4])>0?t.name+' '+letter(t.from+Number(path[4])-1)+(Number(path[3])+8)+' · use a plain value.':'Invalid return data. Check cell contents, lengths and file name. '+path.join('.'))
  return result
 }
 for(const [i,t] of index21.entries()){
  const tab=p.tabs[i]
  if(tab.name!==t.name||tab.stamp!==t.stamp||tab.rows.length!==(i?t.ids.length:1)||tab.rows.some((r,j)=>i?r[0]!==t.ids[j]||r.length!==1+t.labels.length:r.length!==6))err(t.name+' · wrong sheet version, IDs or column count.')
 }
 if(errors.length)return result
 const guide=p.tabs[0].rows[0]
 if(!guide.slice(0,5).every(Boolean)||!date21(guide[1])||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(guide[3]))err('Return guide · complete C52–C54, E52 and E53 with the return ID, date, coordinator, email and package ID.')
 else counts[0]=1
 if(!p.room&&[p.file,...guide,...Object.values(p.extra).flatMap(v=>Object.values(v)),...p.sizes.flatMap(a=>Object.values(a.row))].some(x=>sim.test(x)))err('Simulated data is allowed only in a demo workspace.')
 const data=p.tabs.map(t=>new Map(t.rows.filter(r=>r.slice(1).some(Boolean)).map(r=>[r[0],r.slice(1)])))
 const get=(i:number,id:string)=>data[i].get(id)??[]
 const variants=[...data[17].values()]
 const variantKeys=new Set<string>()
 const decisionAt=(i:number)=>i===1?4:i===2?1:0
 const pending=new Set<string>()
 for(let i=1;i<=20;i++){
  const t=index21[i]
  for(const [id,v] of data[i]){
   const at=(n:number)=>t.name+' '+id+' · '+letter(n+t.from)+(t.ids.indexOf(id)+8)+' '+t.labels[n]
   const issue=(s:string)=>err(t.name+' '+id+' · '+s)
   if(v.some((s,j)=>s.length>1600&&!(i===1&&j===5)))issue('Use shorter answers and cite the signed drawing.')
   for(const [n,choices]of Object.entries(t.select))if(v[+n]&&!choices.includes(v[+n]))err(at(+n)+' · choose a listed value.')
   if(!p.room&&v.some(x=>sim.test(x)))issue('Test data must stay in Demo mode.')
   const d=v[decisionAt(i)]
   if(i<17&&d==='Hold'){
    pending.add(i+'|'+id)
    if(!v.some((x,j)=>j!==decisionAt(i)&&x.length>=3))issue('Include the owner and next action for this hold.')
    warn(t.name+' '+id+' · on hold')
    continue
   }
   let needed=v.map((_,n)=>n)
   if(fieldSheets.includes(i))needed=['Not applicable','Project only'].includes(d)?[0,2]:[0,1,2]
   if(i===5&&['Exclude','Project only'].includes(d))needed=[0,10,11,12,13,14]
   if(i===6&&['Exclude','Project only'].includes(d))needed=[0,6,7,8,9,10]
   if(i===13&&!['Revised','Split by pattern'].includes(d))needed=[0,1,2,3]
   if(i===14&&d!=='Confirm')needed=[0,9,10,11,12,13,14]
   if(i===17)needed=[0,1,2,7,8,9,10,11,12,13]
   if(i===18)needed=needed.filter(j=>j!==9)
   if(i===20)needed=needed.slice(0,8)
   const missing=needed.find(j=>!v[j]||fake(v[j]))
   if(missing!==undefined){err(at(missing)+' · enter a confirmed value or put the decision on hold.');continue}
   if(signed[i]){
    const [a,b,day,last]=signed[i]
    if(same(v[a],v[b])||i===1&&same(v[1],v[6]))issue('Use an independent checker and approver.')
    if(!date21(v[day])||last!==undefined&&(!date21(v[last])||date21(v[last])<date21(v[day])))issue('Check the date and review sequence.')
   }
   if(i===2&&(v[0]==='Pending'||yes(d)&&!scope(v[0])&&v[0]!=='Included part'||v[0]==='Withdrawn'&&d!=='Exclude'))issue('Scope and decision disagree. Use Hold for a pending scope.')
   if(fieldSheets.includes(i)){
    if(d==='Schedule'&&!variants.some(a=>a[0]===id))issue('Missing matching row on Variants.')
    if(d==='PS editions'&&!['F08.02','F09.02'].includes(id))issue('PS editions applies to edition decisions only.')
    if(d==='See ID'){
     const seen=new Set([id]);let other=v
     while(other[0]==='See ID'){
      const k=other[1],tab=matchField(k)
      if(!tab||seen.has(k)||!data[tab].has(k)||get(tab,k)[0]==='Hold'){issue('Unknown, held or circular reference '+k);break}
      seen.add(k);other=get(tab,k)
     }
    }
    if(d==='Direct'&&i===11){
     const def=definitions.find(a=>id.startsWith(a.id+'.'))!
     const f=def.fields[+id.split('.')[1]-1]
     if(f[2]!=='text'&&(!numeric(v[1])||f[2]==='positive'&&+v[1]<=0||f[2]==='nonneg'&&+v[1]<0))issue('Check numeric value and sign in '+f[1]+'.')
    }
   }
   if(i===5&&!['Exclude','Project only'].includes(d)){
    const mm=Number(/^M(\d+)\b/i.exec(v[2])?.[1])
    const range=v[1].match(/\d+/g)?.map(Number)??[]
    if(!range.length||!mm||mm<range[0]||mm>range.at(-1)!||d==='Adopt PDF'&&(range[0]<8||range.at(-1)!>16)||d==='Adopt PDMS'&&mm!==20||!v.slice(4,7).every(numeric)||!Number.isInteger(+v[4])||+v[4]<1||+v[5]<=0||+v[6]<+v[5]||v.slice(1,4).some(s=>s.length>96))issue('Check the thread against the chosen basis, rod count and F range.')
   }
   if(i===6&&yes(d)){
    const [k,lo,hi,travel,load]=v.slice(1,6).map(Number),test=[5,10,20][+id.slice(1)-1]
    if(!v.slice(1,6).every(numeric)||Math.min(k,lo,travel)<=0||hi<=lo||test>travel||load<lo||load>hi||Math.abs(k*travel-(hi-lo))>1||Math.abs(lo+k*test-load)>1)issue('The rate, stroke, working range and chart load must agree to 1 N. Hold nonlinear or rounded exceptions for engineering review.')
   }
   if(i===13&&['Ancillaries','Complete'].includes(d)&&[v[1],v[2]].includes('N/A'))issue('Specify both pattern types for a governing edition.')
   if(i===14){
    if(d==='Confirm'){
     const a=answerSchema.safeParse({id,decision:d,part:v[1],grade:v[2],seat:+v[3],span:+v[4],access:+v[5],limit:+v[6],low:+v[7],high:+v[8],source:v[9],issue:v[10],checker:v[11],notes:v[12]})
     if(!a.success||!v.slice(3,9).every(numeric)||v[1].includes(','))issue('Check part, grade, dimensions, units, evidence and service limits.')
     else {const error=issue222(a.data);if(error)issue(error)}
    }else if(d==='Exclude'&&v.slice(1,9).some(Boolean))issue('Clear part, grade and ratings on excluded cases.')
   }
   if(i===15){
    const g=get(14,id)
    if(g[0]!=='Confirm'||same(g[13]||'',v[4])||!v.slice(5).every(numeric)||+v[5]<=0||+v[6]<=0||+v[7]<0)issue('Check the confirmed pipe case, checker and actual dimensions.')
   }
   if(i===16&&get(14,id.split('.')[0])[0]!=='Confirm')issue('Confirm the parent pipe case first.')
   if(i===17){
    const key=JSON.stringify(v.slice(0,9)).toUpperCase()
    if(variantKeys.has(key))issue('Duplicate schedule entry for the same field, order code and conditions.')
    variantKeys.add(key)
    const a=matchField(v[0])
    const fields=definitions.find(x=>x.id===v[0])
    if(fields&&Object.hasOwn(inputs(fields),v[8])||caseById.has(v[0])&&['axis','width','height','depth','span'].includes(v[8])){
     if(p.extra[v[0]]?.[v[8]]!==v[9])issue('The connection value must match the Variants row.')
    }
    const owner=v[0].match(/^[RP]-(.+)\.\d{2}$/)?.[1]??families.find(f=>f.fields.some(x=>x.id===v[0]))?.code??caseById.get(v[0].split('.')[0])?.family??cases.find(c=>c.code===definitions.find(d=>d.id===v[0].split('.')[0])?.code)?.family
    if(owner&&owner!==v[1])issue('This field belongs to '+owner+'.')
    if(!fixedRows[2].has(v[1])||!a&&!isCase(v[0])&&!caseById.has(v[0])||a&&get(a,v[0])[0]!=='Schedule')issue('Reference an active Schedule field, technical case or pipe case and a known family.')
    if(v.slice(3,5).some(s=>s&&(!numeric(s)||+s<=0))||v[6]&&!numeric(v[6]))issue('Check bore, diameter and temperature.')
   }
   if(i===18&&(!numeric(v[3])||+v[3]<=0||v[9]&&(!numeric(v[9])||+v[9]<0)||/^(?:none|n\/a)$/i.test(v[6])||v[6].length>96||v[1].length>96))issue('Provide a positive quantity, material grade and valid unit mass. Codes and grades must fit 96 characters.')
   if(i===19&&!ids.has(v[0]))issue('Unknown rule or family ID.')
   counts[i]++
  }
 }
 const resolved=(i:number,id:string)=>{
  let a=get(i,id),n=0
  while(a[0]==='See ID'&&n++<100){a=get(matchField(a[1])??i,a[1])}
  return a
 }
 const allowed=(gate:string,id:string)=>{
  const v=get(1,gate)
  return v[4]==='Approve'&&v[5].split(/[,\s;]+/).includes(id)
 }
 const eligible=(gate:string,id:string)=>allowed(gate,id)&&allowed('A11',id)
 const product=(id:string)=>{const v=get(2,id);return scope(v[0])&&yes(v[1])&&eligible('A01',id)}
 const fact=(family:string,label:string,value:string)=>{
  ;(output.facts[family]??=[]).push({label,value})
 }
 if(!counts[1]||!get(1,'A11')[4]||pending.has('1|A11'))err('Approval A11 · supply a completed release instruction, including the exact approved IDs.')
 if(!counts.slice(2).some(Boolean))err('There are no completed engineering responses in this return.')
 for(const [k,v] of data[2]){
  if(product(k)){fact(k,'Engineering review','R'+rev+' · '+v[0]);effects.push(k+' · publish reviewed scope')}
  else if(v[1]!=='Hold')warn(k+' · scope restricted or missing A01 and A11 release IDs')
 }

 // Explicit release IDs are separate from Excel's calculated completeness checks.
 for(const [id,v] of data[1]){
  if(v[4]!=='Approve')continue
  const signedIds=v[5].split(/[,;\s]+/).filter(Boolean)
  if(!signedIds.length)err('Approval '+id+' · list at least one approved ID.')
  for(const k of signedIds){
   if(!ids.has(k))err('Approval '+id+' · unknown release ID '+k+'. Use only comma-separated IDs in column L. Put comments in P.')
   else if(!data.some((rows,n)=>n>0&&rows.has(k)&&!pending.has(n+'|'+k)))err('Approval '+id+' · '+k+' is blank or held. Remove it from the approved IDs or complete the response.')
  }
 }
 for(const [id,v] of data[5])if(!['Exclude','Project only','Hold'].includes(v[0])){
  if(product('PA4')&&eligible('A02',id)){
   output.rods.push({code:id,range:v[1],thread:v[2],grade:v[3],count:+v[4],low:+v[5],high:+v[6]})
   fact('PA4',id,v[1]+' · '+v[4]+' × '+v[2]+' · '+v[3]+' · F '+v[5]+'–'+v[6]+' mm')
   effects.push(id+' · publish checked rod and F limits')
  }else warn(id+' · requires PA4, A02 and A11')
 }
 for(const [id,v] of data[6])if(yes(v[0])){
  if(product('VSH')&&eligible('A03',id)&&['H04','H05'].every(k=>yes(get(7,k)[0]))){
   const i=+id.slice(1)-1
   if(+v[4]>[35,70,140][i]){err(id+' · stroke exceeds the model travel.');continue}
   output.springs.push({id,rate:+v[1],min:+v[2],max:+v[3],travel:+v[4]})
   fact('VSH','VS'+(i+1)+'-H3',v[1]+' N/mm · '+v[2]+'–'+v[3]+' N · '+v[4]+' mm')
   effects.push(id+' · update H3 selection and drawing spring calculations')
  }else warn(id+' · requires VSH, A03, A11 and checked H04 and H05')
 }
 for(const [id,v] of data[18]){
  if(!eligible('A08',id))continue
  const family=caseById.get(v[0])?.family??v[0]
  if(product(family))fact(family,'BOM '+id,v[1]+' · '+v[3]+' '+v[4]+' · '+v[6])
  else warn(id+' · supply an approved product ID or G case as the BOM parent')
 }
 // An exact public grade follows the associated released item into the drawing.
 function publish(id:string,a:Approval){
  const grades=new Set([...data[18]].filter(([k,v])=>eligible('A08',k)&&[id,a.family].includes(v[0])&&[a.item,a.code].includes(v[1])).map(([,v])=>v[6]))
  const grade=[...grades][0]
  if(grades.size>1||grade&&(grade.length>96||a.grade&&grade!==a.grade))err(id+' · conflicting or overlong component grades.')
  if(grade)a.grade=grade
  output.profiles.push(a)
  effects.push(id+' · '+a.family+' · '+(a.item||a.code)+' · DN '+a.nb+' · '+a.limit+' kN')
  fact(a.family,'Connection '+id+' · '+a.code,(a.item||a.code)+' · DN '+a.nb+' · '+a.axis+' · '+a.limit+' kN · '+a.low+' to '+a.high+' °C'+(a.grade?' · '+a.grade:''))
 }
 for(const d of definitions){
  const id=d.id,sign=get(10,id),c=cases.find(x=>x.code===d.code)
  if(!sign.length||!['Confirm','Revise','New data'].includes(sign[0]))continue
  if(!c||!product(c.family)||!eligible('A05',id)){warn(id+' · requires approved '+(c?.family||d.code)+' and A05 and A11');continue}
  required.push({id,fields:inputs(d)})
  const answers=d.fields.map((_,j)=>{
   const [mode,val,doc]=resolved(11,fieldId(d,j))
   if(!mode||['Project only','Hold'].includes(mode))return ['','']
   return [mode==='Schedule'?'Schedule':mode==='Not applicable'?'N/A':mode==='Attachment'?'Doc':val,doc]
  })
  const rows=variants.filter(a=>a[0].startsWith(id+'.')).map(a=>[a[0],...a.slice(2,8),...a.slice(9,13)])
  const w=workbookSchema.safeParse({file:p.file,digest:p.digest,id,sign:[...sign.slice(0,7),date21(sign[7])],answers,rows,extra:p.extra[id]??{}})
  if(!w.success){err(id+' · complete all case fields and use short evidence references.');continue}
  const check=evaluate(c,w.data)
  if(!check.profile){for(const msg of check.errors)err(id+' · '+msg);continue}
  const profile={...check.profile,rev}
  publish(id,p.room&&projectDemo?projectDemo(profile,w.data):profile)
 }
 for(const f of families){
  const family=f.code,sign=get(2,family)
  if(!product(family)||!eligible('A04',family))continue
  familyIds.push(family)
  const answers:Return22['answers']=f.fields.map(a=>{
   const [mode,value,source]=resolved(12,a.id)
   const kind=mode==='Schedule'?'Size data':mode==='PS editions'?'PS sizes':mode==='Not applicable'?'N/A':mode
   return [a.id,kind||'',value||'',source||'']
  })
  const values:Return22['values']=variants.filter(a=>a[1]===family&&fixedRows[12].has(a[0])).map(a=>[a[0],a[2],a[8]==='PHS22'?'PHS22:'+a[7]:a[7],a[9],a[12]])
  const editions:Return22['editions']=answers.some(a=>a[1]==='PS sizes')?[...data[13]].map(([key,v])=>[key,v[0],v[1],v[2],v[3]]):[]
  if(answers.some(a=>a[1]==='PS sizes')&&editions.length!==222)err(family+' · complete all 222 PS comparisons or cite the controlled replacement schedule.')
  const w:Return22={file:p.file,digest:p.digest,family,room:p.room,answers,values,editions,
   sign:[sign[0],sign[6],sign[7],date21(sign[8]),sign.slice(3,6).join(' / '),sign[2]],schedule:p.sizes.filter(s=>s.id===family).map(s=>s.row)}
  if(w.values.length>300||w.schedule.length>300){err(family+' · maximum 300 rows per schedule.');continue}
  const issues=verify22(w)
  for(const msg of issues)err(family+' · '+msg)
  if(!issues.length){
   output.replace.push(family)
   for(const a of release22(w,rev))publish(family,{...a,code:a.code+' C21'})
  }
 }
 if(p.sizes.some(x=>!familyIds.includes(x.id)))err('Each selection schedule needs a released family on A01, A04 and A11.')
 for(const [id,v] of data[14]){
  const c=caseById.get(id)!
  if(!product(c.family)||!eligible('A06',id)){warn(id+' · requires approved '+c.family+' and A06 and A11');continue}
  if(v[0]==='Hold')continue
  if(v[0]!=='Confirm'){output.blocks.push(id);effects.push(id+' · disable this pipe case');continue}
  if(fixedRows[5].has(v[1])&&!output.rods.some(r=>r.code===v[1])){err(id+' · resolve '+v[1]+' on PA4 rods before release.');continue}
  const mount=ids17.includes(id),m=get(15,id)
  const x=p.extra[id]??{}
  if(mount){
   required.push({id,fields:axisOnly})
   if(!m.length){err(id+' · complete Mount cases and Mount fields.');continue}
   const values:Row17['values']={decision:'Confirm',why:v[12],source:m[3],rev:v[10],author:v[13],checker:m[4],date:Date.parse(date21(v[14]))/86400000+25569,code:v[1],material:v[2],limit:+v[6],low:+v[7],high:+v[8],bearing:m[0],jacket:m[1],layer:m[2],seat:+m[5],width:+m[6],access:+m[7]}
   for(const [k,n,,,rule]of fields17(c.family)){
    if(k in values)continue
    const [method,answer,ref]=resolved(16,id+'.'+n)
    if(!method||method==='Hold'||method==='Project only')continue
    if(rule==='text'||Array.isArray(rule))values[k]=method==='Not applicable'?ref:answer
    else if(method==='Direct'&&numeric(answer))values[k]=+answer
   }
   const row:Row17={id,values,axis:axes17.find(a=>a===x.axis)}
   const issues=issues17(row,!!p.room)
   for(const msg of issues)err(id+' · Mount fields · '+msg.replace(/^[A-Z]\d+ /,''))
   if(!issues.length)for(const a of releaseMountRow(row,rev,p.room))publish(id,{...a,imported:true,grade:v[2]})
  }else{
   // Seat, span and clearance alone do not specify a 3D support envelope.
   const a={id,decision:'Confirm' as const,part:v[1],grade:v[2],seat:+v[3],span:+v[4],access:+v[5],limit:+v[6],low:+v[7],high:+v[8],source:v[9],issue:v[10],checker:v[11],notes:v[12]}
   if(p.room)output.profiles.push(...release222({room:p.room,file:p.file,digest:p.digest,rows:[a],updated:[id]},rev))
   fact(c.family,id+' · '+a.part,a.grade+' · seat '+a.seat+' mm · axial span '+a.span+' mm · access '+a.access+' mm')
   effects.push(id+' · publish fit and grade')
   if(!eligible('A07',id)){warn(id+' · fit only. Include the ID on A07 for a checked coordination envelope.');continue}
   if(/^(?:PR[1-6]$|PCS|CGS-|PA(?:2|3|4|6|7|8|10)$)/.test(c.family)||c.contact==='Steel'&&c.insulation>0||c.family==='TR'&&!c.insulation){warn(id+' · this arrangement requires its own native mounting profile.');continue}
   required.push({id,fields:{...axisOnly,width:'Overall width (mm)',depth:'Overall depth (mm)',height:'Overall height (mm)',span:'Required clear length (mm)'}})
   const [w,b,h,l]=[x.width,x.depth,x.height,x.span].map(Number)
   if(!directions.includes(x.axis)||![x.width,x.depth,x.height,x.span].every(t=>numeric(t)&&+t>0&&+t<=20000)||w<c.seat||(c.vertical?b:h)<c.seat||(c.vertical?h:b)!==a.span||l<a.span){err(id+' · supply checked envelope dimensions, load direction and clear length consistent with the pipe span.');continue}
   if(!/^[A-Za-z0-9][A-Za-z0-9_.+/-]{0,22}$/.test(a.part)){err(id+' · approved model codes must use 1–23 letters, numbers or . + / _ -');continue}
   publish(id,{family:c.family,code:'F22 '+c.family+' '+a.part+' #'+id+' C21',item:a.part,service:'Pipe case '+id,grade:a.grade,imported:true,kind:'family',rev,nb:c.dn,od:c.od,axis:x.axis,minLoad:c.load,limit:a.limit,low:a.low,high:a.high,dims:[w,b,h,c.seat,l,c.insulation,c.vertical?1:0,22]})
  }
 }
 for(const [id,v]of Object.entries(p.extra)){
  const need=required.find(x=>x.id===id)
  if(!need||Object.keys(v).some(k=>!Object.hasOwn(need.fields,k)))err(id+' · additional input without an authorised release field.')
 }
 for(const [id,v] of data[20]){
  if(v.slice(0,8).some(s=>!s))continue
  if(!v[3].split(/[\s,;]+/).some(k=>ids.has(k))&&!index21.some(t=>t.ids.some(k=>v[3].includes(k+'–')||v[3].includes(k+'-'))))err(id+' · identify the covered ID or range on Evidence.')
 }
 for(const id of [...data[3].keys(),...data[4].keys()]){
  const k=id.slice(2,-3)
  if(!product(k)||!eligible('A02',id)||!['Direct','Attachment','Schedule'].includes(resolved(matchField(id)!,id)[0]))continue
  fact(k,'Mounting review '+id,'Reviewed detail · coordination reference R'+rev)
  effects.push(id+' · reviewed mounting reference')
 }
 if(!effects.length&&!errors.length)warn('No public changes. Evidence and project decisions will be recorded for staff only.')
 return result
}
