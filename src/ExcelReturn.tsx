import {Help} from './Guide'
import {demoId} from './demo'
import {useState} from 'react'
import {FileSpreadsheet,Upload} from 'lucide-react'
import {decisionLabels,definitions,directions,evaluate,fieldId,inputs,type CaseInfo,type Entry} from './workbookRules'
import type {Approval} from './approvedPipe'

function Profile({a}:{a:Approval}){
 const [width,depth,height,,span]=a.dims
 return <div className="engGood"><strong>{a.code} · DN {a.nb} / OD {a.od} mm</strong>
 <p>{a.axis} · {a.limit} kN · {a.low} to {a.high} °C</p>
 <p>Width {width} mm · Depth {depth} mm · Height {height} mm · Clear length {span} mm</p>
 <p>{demoId?'Demo only':'Plant Link 0.10.1'} · {a.family==='STRUT-RISER'?'Vertical':'Horizontal'} pipe coordination. {a.kind==='interface'?'The plugin displays a clearance reference only.':''}</p></div>
}
export function ReturnDetails({w,c,compact=false}:{w:Entry,c:CaseInfo,compact?:boolean}){
 const d=definitions.find(x=>x.id===w.id)!
 const {errors,profile}=evaluate(c,w)
 return <div className="returnDetails">
 {!compact&&<><p><strong>{w.id} · {w.file}</strong></p><details><summary>Workbook fingerprint</summary>SHA-256 {w.digest}</details>
 {profile?<Profile a={profile}/>:<p className="teamError">{errors.join(' ')}</p>}</>}
 <dl className="engDiff">
 {w.sign.map((value,i)=><div key={i}><dt>{decisionLabels[i]}</dt><dd>{value||'Missing'}</dd></div>)}
 {!compact&&Object.entries(inputs(d)).map(([k,label])=><div key={k}><dt>{label}</dt><dd>{w.extra[k]}</dd></div>)}
 </dl>
 <details open={!compact}><summary>{w.answers.length} engineering responses</summary>
 <dl className="engDiff">{w.answers.map(([ans,note],j)=><div key={j}><dt>{fieldId(d,j)} · {d.fields[j][0]} ({d.fields[j][1]})</dt><dd>{ans||'Missing'}{note&&<p>{note}</p>}</dd></div>)}</dl>
 {w.rows.length>0&&<><b>Schedule</b><p>Field, model, DN, OD, line specification, temperature, case, value, unit, limits and reference</p>
 {w.rows.map((row,j)=><p key={j}>{row.join(' · ')}</p>)}</>}</details>
 </div>
}
type Props={cases:CaseInfo[],reviews:{code:string,base:number,status:string}[],visible:Set<string>,request:(url:string,data?:object)=>Promise<any>,reload:()=>Promise<void>}
export default function ExcelReturn({cases,reviews,visible,request,reload}:Props){
 const [rows,set]=useState<Entry[]>([]),[busy,spin]=useState(false),[error,fail]=useState(''),[notice,tell]=useState('')
 const [selected,pick]=useState<string[]>([]),[base,version]=useState<Record<string,number>>({})
 const current=(code:string)=>{const r=reviews.find(x=>x.code===code&&x.status==='approved');return r?r.base+1:0}
 async function open(file:File){
  set([]);pick([]);spin(true);fail('');tell('')
  try{
   const {readReturn}=await import('./readReturn')
   const result=await readReturn(file,!!demoId)
   version(Object.fromEntries(definitions.map(d=>[d.code,current(d.code)])))
   set(result)
  }catch(ex){fail('Could not read the return. '+(ex as Error).message)}
  finally{spin(false)}
 }
 const items=rows.map((w,i)=>{
  const d=definitions[i],c=cases.find(x=>x.code===d.code)!
  const occupied=reviews.some(r=>r.code===c.code&&r.status==='pending')
  const empty=!w.answers.some(a=>a.some(Boolean))&&!w.sign.some(Boolean)&&!w.rows.length
  const {errors,profile}=evaluate(c,w)
  const status=occupied?'Pending review':current(c.code)!==base[c.code]?'Reopen workbook':empty?'Blank':errors.length?'Needs input':'Ready'
  return {w,c,d,status,errors,profile}
 })
 const ready=items.filter(x=>x.status==='Ready')
 const chosen=ready.filter(x=>selected.includes(x.w.id))
 async function submit(){
  if(!chosen.length||busy)return
  spin(true);fail('');tell('')
  const success:string[]=[],issues:string[]=[]
  for(const {c,w} of chosen){
   try{await request('engineering',{code:c.code,base:base[c.code],data:{workbook:w}});success.push(c.code)}
   catch(ex){issues.push(c.code+' · '+(ex as Error).message)}
  }
  await reload();pick([]);spin(false);fail(issues.join(' · '))
  if(success.length)tell((demoId?'Submitted. Sign out and sign back in as product manager on this link to review · ':'Submitted for independent review · ')+success.join(', '))
 }
 return <section className="returnBox">
 <div className="returnHead"><div><h3><FileSpreadsheet size={21}/> Engineering workbook</h3>
 <p>{demoId?'Download the sample, then upload the same file. It includes 13 sizes, 8 technical records and the connection values on the Demo Inputs sheet.':'Import completed responses for 13 sizes and 8 technical records. Only selected entries are sent for review. Keep source documents available to the manager.'}</p></div>
 <Help topic="excel"/><a href={demoId?'/PHS-SIMULATION-Workbook.xlsx':'/PHS-Engineering-Clarifications.xlsx'} download>{demoId?'Download demo Excel':'Download blank Excel'}</a>
 <label className="primary"><Upload size={17}/> Upload Excel<input aria-label="Upload Excel" type="file" accept=".xlsx" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void open(f)}}/></label></div>
 {error&&<div className="teamError" role="alert">{error}</div>}{notice&&<div role="status" className="teamNotice">{notice}</div>}
 {busy&&<p role="status">Processing responses…</p>}
 {!!items.length&&<>
 <div className="returnHead"><b>{rows[0].file}</b><span>{ready.length} ready · {items.filter(r=>r.status==='Blank').length} blank · {items.length} records</span>
 <button disabled={busy} className="authText" onClick={()=>{set([]);pick([]);fail('');tell('')}}>Clear preview</button></div>
 <p>{demoId?'Expand S04 · PR2-100 and tick Include for manager review, or select all ready. Submit your selection, then sign out and sign back in as product manager here.':'Expand a record to check the answers. Use one configuration per record. Enter the exact connection values from the cited drawing. Supply numeric answers in the specified units. For a referenced numeric field, use a matching Schedule row. A new approval replaces that record’s previous revision.'}</p>
 <div className="returnList">{items.map(({w,d,c,errors,status,profile})=><details key={w.id}>
 <summary><b>{w.id} · {d.code}</b><span>{status}</span></summary>
 {!visible.has(c.family)&&<p className="teamFeedback">Hidden product. Approval will stay inactive.</p>}
 <ReturnDetails w={w} c={c} compact/>
 <fieldset disabled={busy||status==='Pending review'}><legend>{demoId?'Simulated connection values':'Confirm from the controlled drawing'}</legend>
 <div className="teamFields">{Object.entries(inputs(d)).map(([k,label])=>{
  const edit=(v:string)=>{set(rows.map(x=>x===w?{...x,extra:{...x.extra,[k]:v}}:x));pick(selected.filter(id=>id!==w.id))}
  return <label key={k}>{label}{k==='axis'?<select value={w.extra[k]??''} onChange={e=>edit(e.target.value)}><option value="">Select direction</option>{directions.map(s=><option key={s}>{s}</option>)}</select>:<input type={k==='basis'?'text':'number'} step="any" value={w.extra[k]??''} onChange={e=>edit(e.target.value)} maxLength={400}/>}</label>
 })}</div></fieldset>
 {errors.length>0&&<div className="teamFeedback"><strong>{errors.length} checks need attention</strong><ul>{errors.map((e,j)=><li key={j}>{e}</li>)}</ul></div>}
 {profile&&<Profile a={profile}/>}
 {status==='Ready'&&<label className="engCheck"><input type="checkbox" disabled={busy} checked={selected.includes(w.id)} onChange={e=>pick(e.target.checked?[...selected,w.id]:selected.filter(id=>id!==w.id))}/>Include {d.code} for manager review</label>}
 </details>)}</div>
 <div className="teamButtons"><button className="primary" disabled={busy||!chosen.length} onClick={()=>void submit()}>Submit selected ({chosen.length})</button>
 <button className="outline" disabled={!ready.length||busy} onClick={()=>pick(ready.map(x=>x.w.id))}>Select all ready</button>
 <button className="authText" disabled={busy||!selected.length} onClick={()=>pick([])}>Clear selection</button></div>
 </>}
 </section>
}
