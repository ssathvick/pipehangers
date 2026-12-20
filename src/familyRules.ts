import {z} from 'zod'
import comparison from './psComparison.json' with {type:'json'}
import families from './familyFields.json' with {type:'json'}
import {diameters} from './demoFit.ts'
import type {Approval} from './approvedPipe.ts'
export {families}
const addedGroup='PS1–4-650-13-530'
export const key22=(code:string)=>'F22/'+code
export const axes=['Vertical','Axial','Lateral','Transverse']
export const selectionFields={
 item:'Order code',service:'Service case',orientation:'Pipe position',axis:'Load direction',dn:'DN',od:'OD (mm)',lag:'Insulation (mm)',min:'Min load (kN)',max:'Max load (kN)',low:'Min temp (°C)',high:'Max temp (°C)',width:'Width (mm)',depth:'Depth (mm)',height:'Height (mm)',span:'Clear span (mm)',ref:'Evidence and revision'
}
export type Schedule=Record<keyof typeof selectionFields,string>
export const keys=Object.keys(selectionFields) as (keyof Schedule)[]
export const emptySchedule=(family:string):Schedule=>({item:'',service:'',orientation:family==='STRUT-RISER'?'Vertical':'',axis:'',dn:'',od:'',lag:'',min:'',max:'',low:'',high:'',width:'',depth:'',height:'',span:'',ref:''})
export const textFields=['item','service','ref','axis','orientation']
const text=z.string().trim().max(1600)
const pair=z.tuple([text,text,text,text])
const line=z.tuple([text,text,text,text,text])
const structure=z.object(Object.fromEntries(keys.map(k=>[k,text])) as Record<keyof Schedule,typeof text>).strict()
export const familySchema=z.object({
 file:z.string().trim().max(200).regex(/\.xlsx$/i),digest:z.string().regex(/^[0-9a-f]{64}$/),family:z.string().max(32),
 room:z.string().max(36),sign:z.tuple([text,text,text,text,text,text]),
 answers:z.array(pair).max(32),values:z.array(line).max(300),editions:z.array(line).max(221),schedule:z.array(structure).max(300)
}).strict()
export type Return22=z.infer<typeof familySchema>
const recorded=['Project only','Included part','Withdrawn']
export const selectable=(w:Return22)=>['Standard range','Restricted range'].includes(w.sign[0])
const decimal=(v:string)=>/^-?\d+(?:\.\d{1,6})?$/.test(v)&&Number.isFinite(+v)
const fake=(v:string)=>/^(?:tbd|tba|pending|n\/?a|unknown|not available|none|-+|\?+)$/i.test(v.trim())
const evidence=(v:string)=>v.trim().length>=3&&!fake(v)
const bases=['Ancillaries','Complete','Revised','Split by pattern','Project only','Withdrawn']
const numeric=new Set(['kN','pieces','mm','MPa','°','Ratio','mm/s'])
const scalar=(val:string,unit:string)=>!numeric.has(unit)||decimal(val)&&+val>=0&&(unit!=='pieces'||Number.isSafeInteger(+val))
export function verify22(w:Return22){
 const errors:string[]=[],add=(s:string)=>errors.push(s)
 const f=families.find(x=>x.code===w.family)
 if(!f||w.answers.length!==f.fields.length)return ['Unknown family or incomplete question list.']
 const [scope,author,checker,day,revision,limits]=w.sign
 const auto=selectable(w)
 if(!auto&&!recorded.includes(scope))add('Register G — choose a completed scope.')
 if(![author,checker].every(a=>a.trim().length>=2&&!fake(a))||author.toLowerCase()===checker.toLowerCase())add('Register H–I — give different preparer and checker names.')
 if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day<'1900-03-01'||day>new Date(Date.now()+86400000).toISOString().slice(0,10))add('Register J — supply a valid check date, not a future date.')
 if(!evidence(revision))add('Register K — identify the source package and revision.')
 if(scope!=='Standard range'&&!evidence(limits))add('Register L — explain this scope and its exclusions.')
 if(!w.room&&/\b(?:PHS-SIMULATION|simulation only|demo only|mock drawing|simulated data|training only)\b/i.test(JSON.stringify(w)))add('Training data belongs in Demo mode.')
 if(new TextEncoder().encode(JSON.stringify(w)).length>380000)add('Submission is too large. Reference a controlled attachment instead.')
 const values=new Set<string>()
 for(const [id,item,condition,value,ref] of w.values){
  const j=f.fields.findIndex(q=>q.id===id)
  const k=JSON.stringify([id,item,condition]).toUpperCase()
  if(j<0||w.answers[j][1]!=='Size data')add(id+' — select Size data for this field or remove the unreferenced row.')
  else if(!item||!condition||!value||fake(value)||!evidence(ref)||!scalar(value,f.fields[j].unit))add(id+' — check item, conditions, value, units and source in Size data.')
  if(values.has(k))add(id+' — duplicate order code and case.')
  values.add(k)
 }
 const critical=new Set(['Orderable range','Use limits','Design basis','Material grades','Temperature limits','Selection logic','CAD connection','Bill of materials','Validation cases','Edition decision'])
 for(const [i,[id,mode,value,source]] of w.answers.entries()){
  const q=f.fields[i],label=q.id+' '+q.field
  if(id!==q.id){add(label+' — incorrect field ID.');continue}
  if(!mode||mode==='Pending'){add(label+' — answer required.');continue}
  if(!evidence(source))add(label+' — give the reference and revision or explain the decision.')
  if(mode==='N/A'||mode==='Project only'){
   if(auto&&(mode==='Project only'||critical.has(q.field)))add(label+' — selection requires a confirmed answer.')
  }else if(mode==='Direct'||mode==='Attachment'){
   if(!value||fake(value)||mode==='Direct'&&!scalar(value,q.unit))add(label+' — supply a valid '+(mode==='Direct'?q.unit:'file reference')+'.')
  }else if(mode==='Size data'){
   if(!w.values.some(r=>r[0]===id))add(label+' — missing Size data rows.')
  }else if(mode!=='PS sizes'||q.field!=='Edition decision')add(label+' — unrecognised response type.')
 }
 if(auto&&!w.answers.some(([,m],i)=>!critical.has(f.fields[i].field)&&['Direct','Attachment','Size data'].includes(m)))add('Supply the family-specific technical evidence before selecting a size.')
 const compare=w.answers.some(a=>a[1]==='PS sizes')
 const expanded=w.editions.some(r=>r[0]===addedGroup)
 if(w.editions.length!==(compare?expanded?222:221:0))add('PS sizes — reference all edition comparisons or use an attachment.')
 const index=new Set<string>()
 for(const [id,b,g,h,ref] of w.editions){
  if(id!==addedGroup&&!comparison.some(a=>a[0]===id)||index.has(id)||!bases.includes(b)||![g,h].every(v=>['T1','T2','See drawing','N/A'].includes(v))||[g,h].includes('N/A')&&bases.slice(0,2).includes(b)||!evidence(ref))add(id+' — check the edition, both pattern types and revision.')
  index.add(id)
 }
 if(auto&&!w.schedule.length)add('Add at least one exact selection row from the checked schedule.')
 if(!auto&&w.schedule.length)add('This scope cannot release selection rows.')
 const structuredCount=w.values.filter(v=>v[0]===f.fields[0].id&&v[2].startsWith('PHS22:')).length
 if(structuredCount&&structuredCount!==w.schedule.length)add('Use every structured Size data row exactly once.')
 const items=new Set<string>()
 for(const [i,r] of w.schedule.entries()){
  const err=(s:string)=>add('Size '+(i+1)+' — '+s)
  if(!/^[A-Za-z0-9][A-Za-z0-9_.+/-]{0,22}$/.test(r.item)||fake(r.item))err('use an order code up to 23 characters.')
  if(!evidence(r.service)||r.service.length>80||/[\x00-\x1f]/.test(r.service)||!evidence(r.ref))err('give a public service case (3–80 characters) and private evidence reference.')
  const match=w.values.filter(x=>x[0]===f.fields[0].id)
  const structured=match.filter(x=>x[2].startsWith('PHS22:'))
  if(structured.length&&!structured.some(x=>JSON.stringify([x[1],x[2].slice(6).trim(),...x[3].split('|').map(y=>y.trim()),x[4]])===JSON.stringify(keys.map(k=>r[k]))))err('the selection differs from the structured Size data record.')
  if(match.length&&!match.some(x=>x[1]===r.item))err('order code missing from Orderable range.')
  if(!axes.includes(r.axis)||!['Vertical','Horizontal'].includes(r.orientation)||f.code==='STRUT-RISER'&&r.orientation!=='Vertical')err('check pipe orientation and load direction.')
  if(keys.some(k=>!textFields.includes(k)&&(!decimal(r[k])||Math.abs(+r[k])>1e5))){err('complete all numeric fields using the indicated units.');continue}
  const {dn,od,lag,min,max,low,high,width,depth,height,span}=r
  if(![...diameters,[1050,1066.8],[1200,1219.2]].some(([d,o])=>d===+dn&&o===+od))err('DN and actual pipe OD must match the PHS pipe table.')
  if(+lag<0||+lag>200||f.code==='TR'&&+lag===0||+min<0||+max<=0||+min>+max||+low< -273.15||+high>1000||+low>+high)err('check insulation, load and temperature limits.')
  const opening=+od+2*+lag
  if(![width,height,depth,span].every(v=>+v>0&&+v<=20000)||+width<opening||+(r.orientation==='Vertical'?depth:height)<opening||+span<+(r.orientation==='Vertical'?height:depth))err('the coordination envelope must contain the pipe and insulation. Clear span must cover its axial dimension.')
  const key=[r.item,r.service,r.axis,r.orientation,+dn,+lag,+low,+high,+min,+max].join('|').toUpperCase()
  if(items.has(key))err('duplicate rating for the same order code and service case.')
  items.add(key)
  if(f.code==='PS'||f.code==='PS4'){
   const group=r.item.replace(/^PS\d-/,'PS1–4-')
   if(!(f.code==='PS'?/^PS[123]-/:/^PS4-/).test(r.item)||!(expanded&&group===addedGroup)&&!comparison.some(c=>c[0]===group)||+r.item.split('-')[1]!==+dn||+high>+r.item.split('-').at(-1)!)err('check the PS pattern, DN and temperature suffix.')
   const row=w.editions.find(a=>a[0]===r.item.replace(/^PS\d-/,'PS1–4-'))
   if(compare&&(!row||['Project only','Withdrawn'].includes(row[1])))err('the approved comparison must cover this size.')
  }
 }
 return errors
}
export function release22(w:Return22,rev:number):Approval[]{
 if(verify22(w).length||!selectable(w))return []
 return w.schedule.map((r,i)=>({
  kind:'family',family:w.family,code:'F22 '+w.family+' '+r.item+' #'+(i+1),imported:true,rev,
  axis:r.axis,nb:+r.dn,od:+r.od,limit:+r.max,low:+r.low,high:+r.high,
  dims:[+r.width,+r.depth,+r.height,+r.od+2*+r.lag,+r.span,+r.lag,r.orientation==='Vertical'?1:0,22],
  service:r.service,minLoad:+r.min,item:r.item
 }))
}
