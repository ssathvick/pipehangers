import {useState} from 'react'
import {rates} from './iqCost'
import {readTable} from './sets'
import {saveIQ} from './iqFiles'
import {toCSV} from './register'
import {orderCheck,parseOrder,orderForm,cardPreview} from './iqDesk'
import {steps,type Order} from './iqDeskSchema'
import {offerID,openWork} from './iqProcess'
import {Export,FileButton,Hint,Rows,type Panel} from './IQTools'
import type {Grid} from './iqValidation'

const val=(form:FormData,k:string)=>String(form.get(k)||'').trim()
const money=(x:number)=>'₹'+x.toLocaleString('en-IN',{maximumFractionDigits:2})
export function MasterPanel({team,store,allowed,send,j,run}:Panel){
 const role=team?.snap.role,d=store.desk
 const masters=d?.masters||[],pending=masters.find(m=>!m.decision),active=masters.filter(m=>m.decision?.approved)
 const [note,write]=useState(''),[selected,select]=useState(0),[card,edit]=useState(j.rates.map(String))
 const m=active.find(v=>v.id===selected)||active.at(-1)
 const list:Grid=[['Revision','Source','Sheet or range','Effective','Proposed by','Proposed UTC','Decision','Reviewer','Decision UTC','Reason',...rates],...masters.map(v=>[v.id,v.source,v.sourceRange,v.effective,v.by,v.at,v.decision?v.decision.approved?'Approved for demo':'Returned':'Pending',v.decision?.by||'',v.decision?.at||'',v.decision?.note||'',...v.card])]
 const impact:Grid=[['Enquiry','Revision','Current basis','Fallback lines changed','Offer delta INR','Price holds after','Status']]
 for(const job of store.jobs)if(m){
  const x=cardPreview(job,m,store.tables)
  impact.push([job.number,job.rev,job.version,x.changed,x.delta,x.priced,job.phase>1?'Revision required':job.lines.some(l=>l.reply)?'Excel decisions locked':'Draft'])
 }
 return <>
 <h3 data-iq="wb-master">Shared cost master · {j.number}</h3>
 <Hint>One register per demo workspace. Purchase proposes, Director decides and Engineering applies one revision to a draft. These 15 fallback amounts never overwrite archived costs or the production OVE COST workbook.</Hint>
 {!team&&<p>Browser practice simulates all three roles. Use separate accounts in cloud mode.</p>}
 <div className="iqTools"><button className="iqBtn" onClick={()=>saveIQ('DEMO-rates.csv',toCSV([['Component','INR'],...rates.map((n,i)=>[n,j.rates[i]])]))}>Download current rate template</button>
 {masters.length>0&&<Export run={run} title="master-history" pages={{Versions:list,Impact:impact,Applications:[['Enquiry','Revision','Master','By','Time'],...(d?.applications||[]).map(a=>[a.job,a.rev,a.id,a.by,a.at])]}}/>}</div>
 {masters.length>0&&<Rows rows={list}/>}
 {(!role||role==='Purchase')&&!pending&&<details data-iq="wb-proposal"><summary>Propose a new master</summary>
 <FileButton disabled={!allowed} label="Load 15 rates" accept=".xlsx,.csv,.tsv" read={f=>run(async()=>{
  const rows=await readTable(f)
  if(rows.length!==16||rows[0].join('|')!=='Component|INR'||rates.some((s,i)=>rows[i+1][0]!==s||!/^\d+(\.\d\d?)?$/.test(rows[i+1][1])))throw Error('Use the exact 15-component rate template in INR.')
  edit(rows.slice(1).map(r=>r[1]))
 })}/>
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget)
  run(()=>send({kind:'propose',source:val(f,'source'),sourceRange:val(f,'range'),effective:val(f,'date'),card:card.map(Number)}))
 }}><fieldset disabled={!allowed}><div className="iqGrid"><label>Source and version<input name="source" required maxLength={120}/></label><label>Sheet and cell range<input name="range" required maxLength={120}/></label><label>Effective date<input name="date" type="date" required/></label>
 {card.map((v,i)=><label key={i}>{rates[i]} · INR<input required type="number" min={0} max={1e9} step=".01" value={v} onChange={e=>edit(card.map((n,k)=>k===i?e.target.value:n))}/></label>)}</div>
 <button className="iqBtn iqGo">Submit master for review</button></fieldset></form></details>}
 {pending&&<>
 <h3 data-iq="wb-decision">Pending master {pending.id} · {pending.source}</h3>
 <Rows rows={[['Component','Current INR','Proposal INR','Delta INR'],...rates.map((s,i)=>[s,j.rates[i],pending.card[i],+(pending.card[i]-j.rates[i]).toFixed(2)])]} limit={15}/>
 {(!role||role==='Director')&&<div className="iqTools"><input placeholder="Reason for decision" aria-label="Master decision" value={note} maxLength={120} onChange={e=>write(e.target.value)}/>
 {[true,false].map(approved=><button key={String(approved)} className="iqBtn" disabled={!allowed||!note.trim()} onClick={()=>run(()=>send({kind:'decide',id:pending.id,approved,note}))}>{approved?'Approve master':'Return master'}</button>)}</div>}</>}
 {m&&<>
 <label data-iq="wb-apply">Impact preview<select value={m.id} onChange={e=>select(+e.target.value)}>{active.map(x=><option key={x.id} value={x.id}>v{x.id} · {x.source} · {x.effective}</option>)}</select></label>
 <Rows rows={impact}/>
 {(!role||role==='Engineering')&&<button className="iqBtn iqGo" disabled={!allowed||j.phase>1||j.lines.some(l=>l.reply)||m.effective>new Date().toISOString().slice(0,10)} onClick={()=>run(()=>send({kind:'apply',id:m.id}))}>Apply v{m.id} to {j.number}</button>}</>}
 {!masters.length&&<p>No rate proposals yet. Sign in as Purchase to propose a dated revision.</p>}
 </>
}

export function OrderPanel({j,q,store,team,allowed,run,send}:Panel){
 const [input,set]=useState<{file:string,order:Order}>()
 const role=team?.snap.role,can=allowed&&j.phase>=6&&j.phase<8
 const records=(store.desk?.orders||[]).filter(a=>a.job===j.number&&a.rev===j.rev)
 const last=records.at(-1),o=input||last,check=o&&orderCheck(j,q,o.order)
 const tracking=(store.desk?.tracking||[]).filter(a=>a.job===j.number&&a.rev===j.rev)
 const timeline:Grid=[['Milestone','Reference','Owner','Due','Note','Recorded by','UTC'],...tracking.map(r=>[r.step,r.reference,r.owner,r.due,r.note,r.by,r.at])]
 const issues=openWork(j).filter(e=>e.kind==='PO discrepancy')
 const options=steps.filter(t=>!role||role===(t==='Planning checked'?'Planning':t==='Contract checked'?'Contracts':'Engineering'))
 return <><h3 data-iq="wb-po">Reconcile the purchase order</h3>
 <p>Use the approved demo offer as the baseline. Replace the template values with the incoming PO. Keep one row per tag, repeating the same total charges and terms. Enter rates in INR.</p>
 {j.phase<6&&<Hint>Record the demo PO after the offer rehearsal to start comparison.</Hint>}
 <div className="iqTools">
 <button className="iqBtn" disabled={j.phase<6} onClick={()=>saveIQ(offerID(j)+'-PO-template.csv',toCSV(orderForm(j,q)))}>Download PO template</button>
 <FileButton label="Compare incoming PO" accept=".csv,.tsv,.xlsx" disabled={j.phase<6} read={f=>run(async()=>{
  set(undefined)
  const order=parseOrder(await readTable(f));orderCheck(j,q,order)
  set({file:f.name.slice(0,120),order})
 })}/></div>
 {check&&o&&<>
 <h3 data-iq="wb-file">{o.file} · {input?'Preview':'Latest saved comparison'}</h3>
 <div className="iqBadgeRow"><b>{check.rows.length-1} exceptions</b><b>Offer {money(q.sale)}</b><b>PO {money(check.total)}</b><b>Delta {money(check.difference)}</b></div>
 <Rows rows={check.rows}/>{input&&(!role||role==='Contracts')&&
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget)
 run(async()=>{await send({kind:'compare',...input,owner:val(f,'owner'),due:val(f,'due')});set(undefined)})}}>
 <fieldset disabled={!can||!!issues.length}><div className="iqGrid"><label>Review owner<input name="owner" maxLength={120} required/></label><label>Resolution due<input type="date" required name="due"/></label></div>
 <button className="iqBtn iqGo">File comparison and flag discrepancies</button></fieldset></form>}</>}
 {issues.map(e=><Hint key={e.id}>{e.detail} · {e.owner} · {e.due} · Resolve in Tasks and decisions before handover.</Hint>)}
 <h3 data-iq="wb-milestones">Drawing and departmental reviews</h3>
 <p>After work order entry, Engineering records the general arrangement drawing and any customer comments. Planning and Contracts log their checks. Track each revision separately.</p>
 <Rows rows={timeline}/>
 {!!options.length&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget)
 run(()=>send({kind:'milestone',step:val(f,'step') as typeof steps[number],reference:val(f,'ref'),note:val(f,'note'),owner:val(f,'owner'),due:val(f,'due')}))}}>
 <fieldset disabled={!allowed||j.phase!==7}><div className="iqGrid">
 <label>Milestone<select name="step">{options.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Reference and revision<input required name="ref" maxLength={120}/></label><label>Owner<input required name="owner" maxLength={120}/></label><label>Target date<input type="date" required name="due"/></label>
 <label>Evidence or comments<input required name="note" maxLength={120}/></label></div>
 <button className="iqBtn">Record milestone</button></fieldset></form>}
 <div data-iq="wb-report"><Export run={run} title={offerID(j)+'-order-review'} pages={{Milestones:timeline,Reviews:[['File','Exceptions','Filed by','UTC'],...records.map(r=>[r.file,r.issues,r.by,r.at])],
 ...Object.fromEntries(records.map((r,i)=>['Comparison '+(i+1),orderCheck(j,q,r.order).rows])),...(input&&check?{Preview:check.rows}:{})}} label="Export order review"/></div>
 </>
}
