import {useEffect,useMemo,useState} from 'react'
import {Download,FileSpreadsheet,Upload,ClipboardCheck} from 'lucide-react'
import {index21,key21,plan21,workbook21,type Package21,type Plan21} from './consolidated'
import {demoId} from './demo'
import {keys,axes,selectionFields,emptySchedule,textFields} from './familyRules'
import {directions,type CaseInfo} from './workbookRules'
import {fetchCatalog} from './publicCatalog'
import './consolidated.css'

export type Review21={id:string,code:string,base:number,status:string,author:string,reviewer?:string,feedback?:string,suspended_at?:number,stop_reason?:string,data:{consolidated:Package21}}
type Props={designer:boolean,reviews:Review21[],cases:CaseInfo[],visible:Set<string>,request:(url:string,data?:object)=>Promise<unknown>,reload:()=>Promise<void>}
type Preview={p:Package21,plan:Plan21,edit?:(p:Package21)=>void}
const guide=['Return ID','Sent','Coordinator','Email','Package','Restrictions']
function WorkbookRows({p,plan}:Preview){
 const [tab,choose]=useState(1),[query,filter]=useState(''),[limit,more]=useState(16)
 const t=index21[tab],labels=tab?t.labels:guide
 const rows=p.tabs[tab].rows.map((r,i)=>({id:tab?r[0]:'Return',hint:t.hint[i],values:tab?r.slice(1):r})).filter(a=>a.values.some(Boolean)&&[a.id,a.hint,...a.values].join(' ').toLowerCase().includes(query.toLowerCase()))
 return <div className="c21Review">
 <div className="c21Fields"><label>Inspect sheet<select value={tab} onChange={e=>{choose(+e.target.value);filter('');more(16)}}>{index21.map((t,i)=><option key={t.name} value={i}>{t.name} · {plan.counts[i]} complete</option>)}</select></label>
 <label>Search responses<input value={query} onChange={e=>{filter(e.target.value);more(16)}} placeholder="ID, part code or value"/></label></div>
 <p>{rows.length} matching responses · {tab?t.ids.length+' template rows':'Submission details'}</p>
 {rows.slice(0,limit).map(a=><details key={a.id}><summary>{a.id} {a.hint} · {a.values[tab===1?4:0]||'Review'}</summary>
 <dl className="engDiff">{labels.map((l,i)=><div key={l}><dt>{l}</dt><dd>{a.values[i]||'—'}</dd></div>)}</dl></details>)}
 {rows.length>limit&&<button className="outline" onClick={()=>more(limit+32)}>Show more responses</button>}
 </div>
}
function Inputs({p,plan,edit}:Preview){
 return <>
 {plan.required.map(({id,fields})=><details key={id} open={plan.required.length===1}>
 <summary>{id} · checked connection values</summary><div className="c21Fields">{Object.entries(fields).map(([k,label])=>{
  const current=p.extra[id]?.[k]||''
  const set=(v:string)=>edit?.({...p,extra:{...p.extra,[id]:{...p.extra[id],[k]:v}}})
  return <label key={k}>{label}{!edit?<b>{current}</b>:k==='axis'?<select value={current} onChange={e=>set(e.target.value)}><option value="">Choose direction</option>{directions.map(s=><option key={s}>{s}</option>)}</select>:<input type={k==='basis'?'text':'number'} step="any" value={current} onChange={e=>set(e.target.value)}/>}</label>
 })}</div></details>)}
 {plan.familyIds.map(id=><details key={id} open={plan.familyIds.length===1}><summary>{id} · approved size schedule</summary>
 {p.sizes.map(({id:family,row},i)=>family!==id?null:<fieldset key={i}><legend>{id} · {row.item||'New size'}</legend>
 <div className="c21Fields">{keys.map(k=>{
  const set=(v:string)=>edit?.({...p,sizes:p.sizes.map((s,j)=>i===j?{id,row:{...row,[k]:v}}:s)})
  const options=k==='axis'?axes:k==='orientation'?['Vertical','Horizontal']:null
  return <label key={k}>{selectionFields[k]}{!edit?<b>{row[k]}</b>:options?<select value={row[k]} onChange={e=>set(e.target.value)}><option value="">Choose</option>{options.map(s=><option key={s}>{s}</option>)}</select>:<input value={row[k]} type={textFields.includes(k)?'text':'number'} step="any" onChange={e=>set(e.target.value)}/>}</label>
 })}</div>{edit&&<button className="outline" onClick={()=>edit({...p,sizes:p.sizes.filter((_,j)=>i!==j)})}>Remove size</button>}</fieldset>)}
 {edit&&<button className="outline" onClick={()=>edit({...p,sizes:[...p.sizes,{id,row:emptySchedule(id)}]})}>Add {id} size</button>}</details>)}
 </>
}
function Report({p,plan,edit}:Preview){
 return <div className="c21Report">
 <strong>{p.file}</strong><div className="c21Stats">{['21 sheets read',plan.counts.reduce((a,b)=>a+b,0)+' complete rows',plan.output.profiles.filter(a=>a.imported).length+' connections',plan.held.length+' held or limited'].map(s=><span key={s}>{s}</span>)}</div>
 {plan.errors.length>0?<details open className="c21Errors" role="alert"><summary>{plan.errors.length} checks to resolve</summary><ul>{plan.errors.map((s,i)=><li key={i}>{s}</li>)}</ul></details>:<p role="status">Validation passed. Check the proposed changes and supporting documents.</p>}
 {!!plan.held.length&&<details><summary>Held and reference-only records</summary><ul>{plan.held.map((s,i)=><li key={i}>{s}</li>)}</ul></details>}
 <details open={!!plan.effects.length&&plan.effects.length<=10}><summary>Proposed changes ({plan.effects.length})</summary><ul>{plan.effects.map((s,i)=><li key={i}>{s}</li>)}</ul></details>
 {!!Object.keys(plan.output.facts).length&&<details><summary>Preview public catalogue values</summary><ul>{Object.entries(plan.output.facts).flatMap(([k,rows])=>rows.map((r,j)=><li key={k+j}><b>{k} · {r.label}</b> {r.value}</li>))}</ul></details>}
 {(!!plan.required.length||!!plan.familyIds.length)&&<details open={!!edit&&!!plan.errors.length}><summary>Connection schedule · {plan.required.length} cases and {plan.familyIds.length} families</summary><p>Use the signed drawing for each value. The pipe axis and load direction can differ.</p><Inputs p={p} plan={plan} edit={edit}/></details>}
 <details><summary>Inspect all 21 sheets and evidence</summary><p>File SHA-256 · {p.digest}</p><WorkbookRows p={p} plan={plan}/></details>
 </div>
}
export default function ConsolidatedReturn({designer,reviews,cases,request,reload,visible}:Props){
 const [draft,stage]=useState<{p:Package21,base:number,prior?:string}>()
 const [busy,wait]=useState(false),[error,fail]=useState(''),[status,tell]=useState('')
 const [comment,note]=useState(''),[ack,check]=useState(false),[history,inspect]=useState('')
 const pending=reviews.find(r=>r.status==='pending')
 const last=reviews.filter(r=>r.status==='approved').sort((a,b)=>b.base-a.base)[0]
 const current=last&&!last.suspended_at?last:undefined,base=last?last.base+1:0
 const p=pending?.data.consolidated??draft?.p
 const plan=useMemo(()=>p?plan21(p,cases,base+1):undefined,[p,cases,base])
 const changed=draft&&(draft.base!==base||draft.prior!==current?.id)
 const scope=demoId?'this isolated demo':'the live catalogue'
 const old=reviews.find(r=>r.id===history)
 useEffect(()=>{note('');check(false)},[pending?.id,current?.id])
 async function upload(file:File){
  wait(true);stage(undefined);tell('');fail('')
  try{const {readConsolidated}=await import('./readConsolidated')
   stage({p:await readConsolidated(file,demoId),base,prior:current?.id})
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 async function save(action:string){
  wait(true);fail('');tell('')
  try{
   if(action==='submit'){
    if(!p||!plan||plan.errors.length||pending||changed)throw Error('Check the file and current revision before submitting.')
    await request('engineering',{code:key21,base,data:{consolidated:p}})
   }else{
    const id=action==='suspend'?current?.id:pending?.id
    if(!id)throw Error('Refresh the review.')
    await request('engineering/'+id,{decision:action,verified:ack,feedback:comment})
   }
   stage(undefined);note('');check(false)
   await Promise.all([reload(),fetchCatalog()])
   tell(action==='submit'?'Sent to the product manager.':action==='approved'?'Revision approved for '+scope+'. Recheck saved drawings before reconnecting.':'Decision saved.')
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 return <section className="c21" aria-label="Consolidated engineering return">
 <div className="c21Head"><div className="c21Title"><FileSpreadsheet size={30}/><div><small>{demoId?'DEMO ONLY':'ENGINEERING'} · 21 SHEETS</small><h3>Consolidated Excel return</h3></div></div>
 <div className="teamButtons"><a className="outline" href={'/'+workbook21} download><Download size={17}/>Download template</a>
 {designer&&!pending&&<label className="primary c21Upload"><Upload size={17}/>{busy?'Checking…':'Upload consolidated Excel'}<input type="file" accept=".xlsx" aria-label="Upload consolidated Excel" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file)}}/></label>}</div></div>
 <p>One workbook covers the catalogue, sizing, pipe connections, mounting details and BOM. Approved configurations reach PHS Draw, PHS CAD, E3D, Plant 3D and Smart 3D.</p>
 <details><summary>How to prepare a single return</summary>
 <ol><li>Complete the yellow cells on Return guide and the relevant sheets. Use the original IDs and row order. Leave unused schedules blank. Enter Hold with an owner and next action for unresolved decisions.</li>
 <li>On Approval, use Approve and list exact IDs separated by commas in column L. Write notes in P. Include each released ID on A11 and on its discipline row. Approve the family on A01. A02 covers mounting fields and PA4, A03 covers H3, A04 covers selection families, A05 covers S and T cases, A06 covers G cases and A08 covers BOM lines.</li>
 <li>For example, a PA20 mount needs PA20 on A01, G080 on A06 and both on A11. For other G cases add the case to A07 to supply a coordination envelope. Use the checked schedule below for missing numerical values. No extra upload is needed.</li>
 <li>For an optional automatic size import, choose Schedule on the first family field. In Variants, give the field ID, family and order code in D–F, public service in K and PHS22 in L. In M separate the following by vertical bars (|) in order. Pipe orientation, load direction, DN, OD, insulation, minimum and maximum kN, minimum and maximum °C, width, depth, height and clear span in mm. Complete units, limits, drawing reference and checker in N–Q. Alternatively add the size directly in Connection schedule.</li>
 <li>Keep contact details and drawing references in the private fields. Order codes, grades, selected threads, service names and permitted limits can become public. Written rules, attachments, project-only decisions and approvals with limits require separate engineering review.</li>
 <li>Approval replaces the previous consolidated revision. Include every previously approved entry you want to keep. Review existing projects before syncing them again.</li></ol></details>
 {last&&<p>Consolidated revision {base} · {current?'active':'suspended'} {last.stop_reason}</p>}
 {reviews[0]?.status==='returned'&&<p className="teamFeedback">Returned for correction · {reviews[0].feedback}</p>}
 {pending&&<h4><ClipboardCheck size={17}/> Awaiting manager approval · {pending.author}</h4>}
 {p&&plan&&<><Report p={p} plan={plan} edit={!pending&&designer?next=>stage({p:next,base:draft!.base,prior:draft!.prior}):undefined}/>
 {Object.keys(plan.output.facts).some(k=>!visible.has(k))&&<p>Hidden products stay inactive until published.</p>}
 {current&&<p className="teamFeedback">This submission replaces consolidated revision {base}, including its previous connections. Check the full list before proceeding.</p>}</>}
 {changed&&!pending&&<p role="alert">The active revision changed. Reopen the file before submitting.</p>}
 {designer&&p&&<div className="teamButtons">{pending?<button className="outline" disabled={busy} onClick={()=>void save('withdrawn')}>Withdraw consolidated return</button>:<>
 <button className="primary" disabled={busy||!!changed||!!plan?.errors.length} onClick={()=>void save('submit')}>Submit one return for approval</button>
 <button className="outline" disabled={busy} onClick={()=>stage(undefined)}>Clear file</button></>}</div>}
 {!designer&&(pending||current)&&<div className="c21Actions"><label>Manager review comment<textarea maxLength={800} rows={2} value={comment} onChange={e=>note(e.target.value)}/></label>
 <label><input type="checkbox" checked={ack} onChange={e=>check(e.target.checked)}/> {pending?'I verified the signed evidence, release IDs, public values and replacement scope for '+scope+'.':'I understand that suspension removes this consolidated revision from '+scope+'.'}</label>
 <div className="teamButtons">{pending?<><button disabled={!ack||busy||!comment.trim()||!!plan?.errors.length} className="primary" onClick={()=>void save('approved')}>{demoId?'Approve consolidated demo':'Approve consolidated release'}</button>
 <button className="outline" disabled={busy||!comment.trim()} onClick={()=>void save('returned')}>Return for correction</button></>:<button className="outline" disabled={busy||!ack||!comment.trim()} onClick={()=>void save('suspend')}>Suspend consolidated revision</button>}</div></div>}
 {error&&<div role="alert" className="teamError">{error}</div>}{status&&<p role="status">{status}</p>}
 {reviews.some(r=>r.status!=='pending')&&<details><summary>Consolidated history and evidence</summary>{reviews.filter(r=>r.status!=='pending').map(r=><p key={r.id}><button className="outline" onClick={()=>inspect(history===r.id?'':r.id)}>R{r.base+1} · {r.suspended_at?'suspended':r.status} · {r.data.consolidated.file}</button> {r.author} / {r.reviewer} · {r.feedback} {r.stop_reason}</p>)}
 {old&&<Report p={old.data.consolidated} plan={plan21(old.data.consolidated,cases,old.base+1)}/>}</details>}
 </section>
}
