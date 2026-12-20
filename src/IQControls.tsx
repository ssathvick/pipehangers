import {useState,type FormEvent} from 'react'
import {phsHolds,workQueue,changes,correspondence,departments,eventRoles,finishCheck,offerID,openWork,questionsFor,recordWork,releaseChecks,workTypes,type WorkInput} from './iqProcess'
import {saveIQ,extractFile,reconcile,mailReference} from './iqFiles'
import type {Job,Quote} from './supportIQ'
import type {Team} from './IQWorkspace'
import {toCSV} from './register'
import {rates} from './iqCost'
import './iqControls.css'
type Props={j:Job,q:Quote,team?:Team,dirty:boolean,save:(j:Job)=>void,update:(patch:Partial<Job>)=>void}
const error=(e:unknown)=>e instanceof Error?e.message.slice(0,230):'Review the values.'
const today=()=>new Date().toLocaleDateString('sv-SE')
function Grid({rows}:{rows:(string|number)[][]}){
 return <div className="iqScroll iqShort"><table><thead><tr>{rows[0].map((s,i)=><th key={i}>{s}</th>)}</tr></thead><tbody>{rows.slice(1).map((r,k)=><tr key={k}>{r.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div>
}
function draft(j:Job,q:Quote,kind:string){saveIQ(offerID(j)+'-'+kind+'.txt',correspondence(j,q,kind))}
export function ReleasePanel({j,q}:{j:Job,q:Quote}){
 const items=releaseChecks(j,q),held=phsHolds(j,q)
 return <section className="iqControl" data-iq="release"><div className="iqBar"><h2>{offerID(j)}</h2><span className="iqPill iqHold">External issue disabled</span></div>
 <p>Only watermarked training copies are available. A rehearsal never authorises delivery, purchasing or production.</p>
 <div className="iqTags">{items.map((t,i)=><span key={i}>{t}</span>)}</div>
 {held.length>0&&<details><summary>Outstanding PHS decisions · {held.length}</summary><Grid rows={[['Case','Tag','Decision','Simulation','Release'],...held.map(h=>[h.id,h.tag,h.type,h.status,'Held'])]}/></details>}
 <div className="iqTools"><button className="iqBtn" onClick={()=>draft(j,q,'Offer')}>Draft offer letter</button><button className="iqBtn" onClick={()=>draft(j,q,'Order')}>Draft PO acknowledgement</button>
 <button className="iqBtn" onClick={()=>saveIQ(offerID(j)+'-review.csv',toCSV([['Demo only','Action'],...items.map(x=>[j.number,x])]))}>Export open checks</button></div></section>
}
export function Intake({j,q,update,team,dirty}:Props){
 const [rows,setRows]=useState<(string|number)[][]>(),[info,say]=useState(''),[busy,wait]=useState(false)
 const p=j.process,off=!!team?.locked||j.phase>1,asks=questionsFor(j,q)
 function field(key:keyof Job['process'],name:string,type='text'){
  return <label key={key}>{name}<input key={p[key]} disabled={off} maxLength={160} defaultValue={p[key]} type={type} min={type==='number'?0:undefined} onBlur={e=>{
   const v=type==='number'?Number(e.target.value):e.target.value.trim()
   if(v!==p[key])update({process:{...p,[key]:v}})
  }}/></label>
 }
 async function read(f:File,mode:string){
  wait(true);say('')
  try{
   if(mode==='compare'){
    setRows(undefined)
    const differences=reconcile(j,await extractFile(f))
    setRows(differences);say(f.name+' · '+(differences.length-1)+' differences. Original values preserved.')
   }else if(mode==='mail'){
    if(f.size>3e6)throw Error('Use an exported message under 3 MB.')
    const ref=mailReference(await f.text())
    if(p.thread&&p.thread!==ref.thread)throw Error('Message refers to a different conversation. Review the thread before filing.')
    update({process:{...p,contact:ref.contact,thread:ref.thread},attachments:[...j.attachments,f.name]})
    say('Matched email headers · '+ref.subject+'. Original file stays local. File separately for cloud retention.')
   }else if(team){
    if(f.size>3*1024*1024)throw Error('Use a file up to 3 MiB.')
    let bytes=''
    for(const n of new Uint8Array(await f.arrayBuffer()))bytes+=String.fromCharCode(n)
    await team.run({action:'document',job:j.number,fileName:f.name,base64:btoa(bytes)},j.number)
   }
  }catch(e){say(error(e))}finally{wait(false)}
 }
 function importBtn(mode:string,title:string,accept:string,disabled:boolean){
  return <label className="iqBtn">{title}<input hidden type="file" accept={accept} disabled={disabled||busy} onChange={e=>{const f=e.target.files?.[0];if(f)void read(f,mode);e.target.value=''}}/></label>
 }
 return <section className="iqControl"><div className="iqBar"><h2>Intake and requirements</h2><span className="iqPill">{j.area} desk · {offerID(j)}</span></div>
 <details data-iq="source"><summary>Correspondence, assignment and source documents</summary>
 <div className="iqGrid">{field('contact','Customer email or contact')}{field('thread','Conversation reference')}{field('portal','Tender portal and reference')}{field('receipt','Receipt reference')}{field('manager','Sales Manager')}{field('assistant','Sales Assistant')}</div>
 <div className="iqTools">{importBtn('mail','Read email headers','.eml',off)}{team&&importBtn('file','File in cloud','.pdf,.csv,.tsv,.xlsx,.txt,.dxf,.eml',off||dirty||!team.snap.version)}
 <button className="iqBtn" onClick={()=>draft(j,q,'Acknowledgement')}>Draft acknowledgement</button></div>
 <p>Export an email as EML to read the sender and conversation ID. Nothing is sent. {team&&'Save edits before filing a source. Download originals up to 3 MiB from Files and history.'}</p></details>
 <details data-iq="spec"><summary>Specifications, coating and client approvals</summary><div className="iqGrid">{field('standard','Applicable standards and revisions')}{field('drawing','Arrangement reference')}{field('clauses','Client clauses')}{field('preparation','Surface preparation')}{field('approvedMakes','Permitted makes, comma separated')}{field('paintMake','Proposed paint make')}{field('minimum','Required minimum (µm)','number')}{field('coat','Proposed thickness (µm)','number')}</div>
 <p>{finishCheck(p).join(' · ')||'Entered coating matches the project inputs. Confirm with PHS.'}</p></details>
 <details><summary>Compare a second schedule by tag</summary><p>Use a supported annexure or template. The comparison uses N, mm and N/mm. Positive travel is upwards. Verify all units before resolving conflicts.</p>
 <div className="iqTools">{importBtn('compare','Compare schedule','.csv,.xlsx,.tsv,.pdf,.dxf',false)}
 {rows&&rows.length>1&&<><button className="iqBtn" onClick={()=>saveIQ(offerID(j)+'-differences.csv',toCSV(rows))}>Download differences</button><button className="iqBtn" disabled={off||j.questions.length>=100} onClick={()=>{
 const add=rows.slice(1).map(([t,k,x,y])=>('Confirm '+t+' / '+k+' · '+x+' vs '+y).slice(0,120)).filter(s=>!j.questions.some(v=>v.ask===s)).slice(0,100-j.questions.length)
 update({questions:j.questions.concat(add.map(ask=>({ask,reply:''})))})
 say(add.length+' queries added. Review the complete difference register.')
 }}>Raise queries</button></>}</div>{rows&&<Grid rows={rows}/>}</details>
 {busy&&<p>Reading file…</p>}{info&&<p role="status">{info}</p>}
 <details><summary>{asks.length} suggested customer questions</summary>{asks.map(x=><p key={x}>{x}</p>)}
 <div className="iqTools"><button className="iqBtn" disabled={off||!asks.length||j.questions.length+asks.length>100} onClick={()=>update({questions:j.questions.concat(asks.map(ask=>({ask,reply:''})))})}>Add to clarifications</button>
 <button className="iqBtn" onClick={()=>draft(j,q,'Clarifications')}>Draft clarification request</button></div></details></section>
}
export function Operations({j,q,team,dirty,save}:Props){
 const [kind,select]=useState<WorkInput['kind']>('Follow-up'),[info,say]=useState(''),[pending,wait]=useState(false)
 const open=openWork(j),tasks=open.filter(e=>e.due&&e.kind!=='Rate proposal'),closed=j.events.filter(e=>e.rev===j.rev)
 const proposal=open.find(e=>e.kind==='Rate proposal')
 const role=team?.snap.role??eventRoles(kind)[0]
 const can=!team||!!team.snap.version&&!team.readonly&&!team.snap.pending&&!dirty
 const delta=changes(j,q)
 async function send(input:WorkInput){
  if(pending)return
  wait(true);say('')
  try{
   if(team)await team.run({action:'activity',job:j.number,input},j.number)
   else{
    const by=eventRoles(input.kind)[0]
    save(recordWork(j,input,by,'Demo '+by));say(input.kind+' recorded in this rehearsal.')
   }
  }catch(e){say(error(e))}finally{wait(false)}
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget),get=(k:string)=>String(form.get(k)||'').trim()
  void send({kind,detail:get('detail'),owner:get('owner'),ref:get('ref'),due:get('due'),amount:get('amount')?Number(get('amount')):undefined,
   ...kind==='Rate proposal'?{card:rates.map((_,i)=>Number(get('rate'+i)))}:{},
   ...kind==='Rate approval'||kind==='Rate return'?{close:proposal?.id}:{} })
 }
 return <section className="iqControl" data-iq="tasks"><div className="iqBar"><h2>Tasks and decisions</h2><span className="iqPill">{tasks.length} open · {tasks.filter(e=>e.due<today()).length} overdue</span></div>
 <p>{j.process.manager||'Assign Sales Manager'} · {j.process.assistant||'Assign assistant'} · {team?team.snap.role:'Browser role simulation'}</p>
 {tasks.map(e=><div className="iqSum" key={e.id}><span>{e.owner} · {e.due} · {e.detail}</span><button className="iqBtn" disabled={!can||pending||!!team&&!eventRoles(e.kind).includes(role)} onClick={()=>void send({kind:e.kind,close:e.id,detail:'Completed / '+e.detail.slice(0,460)})}>Complete</button></div>)}
 {proposal&&<details open><summary>Pending rate proposal · {proposal.ref} · {proposal.due}</summary><p>{proposal.by} · {proposal.detail}</p>
 <Grid rows={[[ 'Component','Current INR','Proposed INR'],...rates.map((x,i)=>[x,j.rates[i],proposal.card![i]])]}/></details>}
 <details data-iq="activity"><summary>Record activity, department review or rate revision</summary>
 <form onSubmit={submit}><div className="iqGrid">
 <label>Activity<select aria-label="Activity" value={kind} onChange={e=>select(e.target.value as WorkInput['kind'])}>{workTypes.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Owner<input name="owner" maxLength={160}/></label>
 <label>{kind==='Rate proposal'?'Effective date':'Follow-up date'}<input name="due" type="date"/></label>
 <label>Source / reference<input name="ref" maxLength={160}/></label>
 <label>Proposed amount (INR)<input name="amount" type="number" min="0" step=".01"/></label>
 <label>Action or reason<input name="detail" required minLength={2} maxLength={500}/></label>
 </div>
 {kind==='Rate proposal'&&<><p>Propose a dated fallback card per unit in INR. This is confined to this enquiry. Approval resets returned cases and keeps trial prices on hold.</p><div className="iqGrid">{rates.map((r,i)=><label key={r}>{r}<input name={'rate'+i} type="number" min="0" step="any" required defaultValue={j.rates[i]}/></label>)}</div></>}
 <p>Assigned to {eventRoles(kind).join(' or ')}. {team&&!can?'Save the cloud draft and finish pending Excel reviews first.':''} {kind==='Rate approval'&&'Approval clears prior Excel decisions. Recheck affected cases.'}</p>
 <button className="iqBtn iqGo" disabled={!can||pending||!eventRoles(kind).includes(role)}>Record {kind.toLowerCase()}</button></form></details>
 {info&&<p role="status">{info}</p>}
 {j.phase>=6&&<div className="iqTags">{departments.map(d=><span key={d}>{d} · {closed.some(e=>e.kind===d)?'Recorded':'Pending'}</span>)}</div>}
 {delta.length>1&&<details open><summary>Revision comparison · R{j.rev-1} to R{j.rev}</summary><Grid rows={delta}/><button className="iqBtn" onClick={()=>saveIQ(offerID(j)+'-impact.csv',toCSV(delta))}>Download impact</button></details>}
 <details data-iq="audit"><summary>Activity register · {j.events.length} entries</summary><Grid rows={[[ 'Revision','Activity','Role','Recorded by','Detail','Reference','Due','INR'],...j.events.slice().reverse().map(e=>[e.rev,e.kind,e.role,e.by,e.detail,e.ref,e.due,e.amount??''])]}/></details></section>
}
export function Queue({jobs,choose}:{jobs:Job[],choose:(id:string)=>void}){
 const [filter,set]=useState('')
 const rows=workQueue(jobs,today()),shown=rows.filter(t=>Object.values(t).join(' ').toLowerCase().includes(filter.toLowerCase()))
 return <section className="iqControl"><details data-iq="queue"><summary>Department queue · {rows.length} tasks · {rows.filter(x=>x.status==='Overdue').length} overdue</summary>
 <div className="iqTools"><input aria-label="Filter department queue" placeholder="Filter by owner, enquiry or department" value={filter} onChange={e=>set(e.target.value)}/>
 <button className="iqBtn" onClick={()=>saveIQ('DEMO-work-queue.csv',toCSV([['Enquiry','Department','Action','Owner','Due','Status'],...shown.map(t=>Object.values(t))]))}>Download queue</button></div>
 <div className="iqScroll iqShort"><table><thead><tr>{['Enquiry','Department','Action','Owner','Due','Status'].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{shown.map((t,i)=><tr key={i}><td><button onClick={()=>choose(t.job)}>{t.job}</button></td><td>{t.desk}</td><td>{t.step}</td><td>{t.owner}</td><td>{t.due||'Pending'}</td><td>{t.status}</td></tr>)}</tbody></table></div></details></section>
}
