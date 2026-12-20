import {Help} from './Guide'
import {useState} from 'react'
import {FileSpreadsheet,Upload,Download} from 'lucide-react'
import {families,keys,selectionFields,emptySchedule,axes,verify22,key22,selectable,textFields,type Return22} from './familyRules'
import {demoId} from './demo'
import {fetchCatalog} from './publicCatalog'
import './family.css'

export type Review22={id:string,code:string,base:number,status:string,author:string,reviewer?:string,feedback?:string,suspended_at?:number,stop_reason?:string,data:{familyReturn:Return22}}
type Props={designer:boolean,request:(url:string,data?:object)=>Promise<any>,reload:()=>Promise<void>,visible:Set<string>,reviews:Review22[]}
function FamilyEvidence({w,edit}:{w:Return22,edit?:(next:Return22)=>void}){
 const f=families.find(a=>a.code===w.family)!
 const locked=w.values.some(v=>v[0]===f.fields[0].id&&v[2].startsWith('PHS22:'))
 return <div className="f22Evidence">
 <p><strong>{w.sign[0]||'No scope'}</strong> / {w.sign[4]} / {w.sign[3]}<br/>Prepared by {w.sign[1]||'—'}. Checked by {w.sign[2]||'—'}. {w.sign[5]}</p>
 <details><summary>Workbook and evidence ({w.answers.length} fields)</summary>
 <p>{w.file} / SHA-256 {w.digest}</p>
 <dl className="engDiff">{w.answers.map(([id,mode,value,source],i)=><div key={id}><dt>{id} {f.fields[i].field} ({f.fields[i].unit})</dt>
 <dd>{f.fields[i].question}<p><b>{mode||'Missing'}</b> {value}</p>{source}</dd></div>)}</dl>
 {w.values.length>0&&<><h4>Size data</h4>{w.values.map((v,i)=><p key={i}>{v.join(' / ')}</p>)}</>}
 {w.editions.length>0&&<><h4>PS edition decisions</h4>{w.editions.map(v=><p key={v[0]}>{v.join(' / ')}</p>)}</>}
 </details>
 {selectable(w)?<>
 <p><b>Selection rows ({w.schedule.length})</b> / Only the listed cases can match. Supply the complete replacement set for this family. Use the full coordination envelope around the pipe in mm.</p>
 <p>Order codes, case names, dimensions and limits become public on live approval. Keep private details in the evidence reference. Confirm the exact service conditions for each case.</p>
 {w.schedule.map((r,i)=><fieldset key={i} className="f22Set"><legend>Size {i+1} / {r.item}</legend>
 <div className="f22Grid">{keys.map(k=>{
  const set=(v:string)=>edit?.({...w,schedule:w.schedule.map((a,j)=>i===j?{...a,[k]:v}:a)})
  const options=k==='axis'?axes:k==='orientation'?['Horizontal','Vertical']:null
  return <label key={k}>{selectionFields[k]}
  {!edit||locked?<b>{r[k]||'—'}</b>:options?<select value={r[k]} onChange={e=>set(e.target.value)}><option value="">Choose</option>{options.map(a=><option key={a}>{a}</option>)}</select>:
   <input type={textFields.includes(k)?'text':'number'} step="any" value={r[k]} onChange={e=>set(e.target.value)} maxLength={k==='service'?80:k==='item'?23:500}/>}</label>
 })}</div>
 {edit&&!locked&&<div className="teamButtons"><button type="button" className="authText" onClick={()=>edit({...w,schedule:w.schedule.filter((_,j)=>j!==i)})}>Remove size</button></div>}</fieldset>)}
 {edit&&!locked&&<button className="outline" type="button" onClick={()=>edit({...w,schedule:[...w.schedule,emptySchedule(w.family)]})}>Add selection row</button>}
 {locked&&<p>These cases came from Size data. Correct them in Excel and upload the workbook again.</p>}
 </>:<p>Record only. Approval releases no sizes and replaces earlier approvals for this family.</p>}
 </div>
}
export default function FamilyReturns({designer,request,reload,visible,reviews}:Props){
 const [drafts,set]=useState<Return22[]>([]),[base,version]=useState<Record<string,number>>({}),[selected,choose]=useState<string[]>([])
 const [busy,wait]=useState(false),[error,fail]=useState(''),[notice,say]=useState(''),[filter,show]=useState(''),[notes,change]=useState<Record<string,string>>({}),[confirmed,accept]=useState<string[]>([])
 const current=(code:string)=>Math.max(0,...reviews.filter(a=>a.code===key22(code)&&a.status==='approved').map(a=>a.base+1))
 const pending=reviews.filter(a=>a.status==='pending')
 function reset(){set([]);choose([]);say('');fail('')}
 async function open(file:File){
  reset();wait(true)
  try{
   const {readFamilyReturn}=await import('./readFamilies')
   const w=await readFamilyReturn(file,demoId)
   version(Object.fromEntries(w.map(a=>[a.family,current(a.family)])))
   show('');set(w)
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 const items=drafts.map((w,i)=>{
  const errors=verify22(w)
  const name=families[i].name
  const blank=!w.sign.some(Boolean)&&!w.answers.some(a=>a.slice(1).some(Boolean))&&!w.values.length
  const status=pending.some(a=>a.code===key22(w.family))?'Under review':current(w.family)!==base[w.family]?'Reload file':blank?'Blank':errors.length?'Needs input':'Ready'
  return {w,name,errors,status}
 })
 const ready=items.filter(x=>x.status==='Ready')
 async function submit(){
  wait(true);fail('');say('')
  const issues:string[]=[],sent:string[]=[]
  try{
   for(const {w} of ready.filter(x=>selected.includes(x.w.family))){
    try{await request('engineering',{code:key22(w.family),base:base[w.family],data:{familyReturn:w}});sent.push(w.family)}
    catch(e){issues.push(w.family+' '+(e as Error).message)}
   }
   choose([]);await reload()
   if(sent.length)say('Submitted for manager review. '+sent.join(', '))
   fail(issues.join(' / '))
  }finally{wait(false)}
 }
 async function decide(r:Review22,decision:string){
  wait(true);fail('');say('')
  try{
   await request('engineering/'+r.id,{decision,feedback:notes[r.id]||'',verified:confirmed.includes(r.id)})
   await Promise.all([reload(),fetchCatalog()])
   say(r.data.familyReturn.family+' '+(decision==='suspend'?'suspended':decision)+'.')
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 return <section className="returnBox f22">
 <div className="returnHead"><div><h3><FileSpreadsheet size={21}/> 22-family engineering return</h3>
 <p>{designer?'Upload the completed Excel file. Review each family and confirm its selection rows.':'Check the supporting data and each selection row before approval.'} {demoId?'Decisions apply only in this demo.':'Approved cases feed PHS Draw, PHS CAD and all three Plant Link adapters.'}</p></div>
 <Help topic="families" section={designer?undefined:2}/><a href="/PHS-22-Engineering-Return.xlsx" download><Download size={15}/> 22-family Excel</a>
 {designer&&<label className="primary"><Upload size={16}/> Upload 22 families<input type="file" aria-label="Upload 22 families" accept=".xlsx" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void open(f)}}/></label>}</div>
 <details><summary>How to supply automatic selection limits</summary>
 <p>Choose Standard range or Restricted range in Register. Give the service case a short name that identifies the approved combination of mounting, material, duty and clearance requirements. Use separate cases for different conditions. Only identical service cases compete by load.</p>
 <p>Add selection rows in the preview, or import them from Size data. For import, set the Orderable range reply to Size data. In Size data enter its field ID in B, order code in E, <b>PHS22:</b> followed by the service case in F, and the source drawing and revision in I.</p>
 <p>In G enter these 13 values separated by the | character, in order.</p><code>Horizontal or Vertical | load direction | DN | OD | insulation | minimum kN | maximum kN | minimum °C | maximum °C | width | depth | height | clear span</code>
 <p>Use mm for dimensions and Vertical, Axial, Lateral or Transverse for load direction. Use a published DN and OD. State the full pipe and support envelope. Attachments are reviewed separately. Only the entered responses and references are stored.</p>
 <p>For equipment requiring separate design, choose Project only and state the reason. Included parts and withdrawn ranges cannot enable selection.</p>
 </details>
 {error&&<p role="alert" className="teamError">{error}</p>}{notice&&<p role="status" className="teamNotice">{notice}</p>}
 {busy&&<p role="status">Checking engineering records…</p>}
 {items.length>0&&<><div className="returnHead"><b>{items[0].w.file}</b><span>{ready.length} ready / {items.filter(x=>x.status==='Needs input').length} need input / 22 families</span>
 <select aria-label="Filter family returns" value={filter} onChange={e=>show(e.target.value)}><option value="">All families</option>{['Ready','Needs input','Blank','Under review','Reload file'].map(v=><option key={v}>{v}</option>)}</select>
 <button className="authText" disabled={busy} onClick={reset}>Clear file</button></div>
 <div className="returnList">{items.filter(x=>!filter||x.status===filter).map(({w,name,status,errors})=><details key={w.family}>
 <summary><b>{w.family} / {name}</b><span>{status}</span></summary>
 {!visible.has(w.family)&&<p className="teamFeedback">Hidden product. Approval stays inactive until publication.</p>}
 <FamilyEvidence w={w} edit={busy||['Under review','Reload file'].includes(status)?undefined:next=>{set(drafts.map(x=>x===w?next:x));choose(selected.filter(k=>k!==w.family))}}/>
 {errors.length>0&&<div className="teamFeedback"><strong>{errors.length} checks need attention</strong><ul>{errors.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
 {status==='Ready'&&<label className="engCheck"><input type="checkbox" checked={selected.includes(w.family)} onChange={e=>choose(e.target.checked?[...selected,w.family]:selected.filter(k=>k!==w.family))}/>Include {w.family} for review</label>}</details>)}</div>
 <div className="teamButtons"><button className="primary" disabled={busy||!selected.length} onClick={submit}>Submit families ({selected.length})</button>
 <button className="outline" disabled={busy||!ready.length} onClick={()=>choose(ready.map(x=>x.w.family))}>Select ready families</button>
 <button className="authText" onClick={()=>choose([])}>Clear selection</button></div></>}
 <div className="returnHead"><strong>{pending.length} family reviews pending</strong>
 {demoId&&<a href={'/?demo='+demoId+'&range=family#plugins'}>Test approved sizes</a>}</div>
 <div className="returnList">{[...pending,...reviews.filter(a=>a.status!=='pending')].map(r=>{
  const w=r.data.familyReturn,p=r.status==='pending',verified=confirmed.includes(r.id)
  const latest=r.status==='approved'&&current(w.family)===r.base+1
  const state=latest?r.suspended_at?'Suspended':!visible.has(w.family)?'Hidden':w.schedule.length?w.schedule.length+' sizes active':'Recorded only':r.status==='approved'?'Superseded':r.status
  const feedback=notes[r.id]||''
  return <details key={r.id}>
   <summary><b>{w.family} / {families.find(f=>f.code===w.family)?.name} / R{r.base+1}</b><span>{state}</span></summary>
   <p>Submitted by {r.author}. {r.reviewer&&'Reviewed by '+r.reviewer+'.'} {r.feedback} {r.stop_reason}</p>
   <FamilyEvidence w={w}/>
   {!designer&&(p||latest&&!r.suspended_at)&&<>
    {p&&<label className="engCheck"><input type="checkbox" checked={verified} onChange={e=>accept(e.target.checked?[...confirmed,r.id]:confirmed.filter(id=>id!==r.id))}/>I checked the evidence, limits and complete replacement set for {w.family}.</label>}
    <label className="field">Review comment<textarea aria-label={'Review '+w.family} maxLength={800} value={feedback} onChange={e=>change({...notes,[r.id]:e.target.value})}/></label>
    <div className="teamButtons">{p?<><button className="primary" disabled={!verified||busy||!feedback.trim()} onClick={()=>decide(r,'approved')}>{selectable(w)?'Approve selection':'Approve record only'}</button>
     <button className="outline" disabled={busy||!feedback.trim()} onClick={()=>decide(r,'returned')}>Return for correction</button></>:<button className="outline" disabled={busy||!feedback.trim()} onClick={()=>decide(r,'suspend')}>Suspend family</button>}</div>
   </>}
   {designer&&p&&<button className="outline" disabled={busy} onClick={()=>decide(r,'withdrawn')}>Withdraw family</button>}
  </details>
 })}</div>
 </section>
}
