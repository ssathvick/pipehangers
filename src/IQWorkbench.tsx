import {useLayoutEffect,useState} from 'react'
import {guides,panels} from './iqWorkbenchPlan'
import {manual} from './Guide'
import {FlaskConical,ChevronDown} from 'lucide-react'
import {Export,FileButton,Hint,Nav,Rows,message,type Panel,type Props} from './IQTools'
import {Reader} from './IQReader'
import {findHistory,projectPages,readItems} from './iqProjectPack'
import {readTable} from './sets'
import {validateKit,type Grid} from './iqValidation'
import {offerID,phsHolds} from './iqProcess'
import {deskAction,deskRole} from './iqDesk'
import {MasterPanel,OrderPanel} from './IQOffice'
import './iqDesk.css'

const tabs:string[]=[...panels]
export default function IQWorkbench(props:Props&{hint?:{job:string,panel:number}}){
 const {team,j,store,dirty,commit}=props
 const key='phs.iq.tab.'+j.number
 const [tab,select]=useState(()=>sessionStorage.getItem(key)||'')
 const [info,report]=useState(''),[busy,wait]=useState(false)
 const current=tabs.includes(tab)?tab:''
 function set(s:string){select(s);report('');sessionStorage.setItem(key,s)}
 useLayoutEffect(()=>{if(props.hint?.job===j.number)set(tabs[props.hint.panel])},[props.hint])
 const edit=!team?.locked&&j.phase<2
 const allowed=!busy&&(!team||!!team.snap.version&&!team.readonly&&!team.snap.pending&&!dirty)
 async function run(f:()=>Promise<void>|void){
  if(busy)return
  wait(true);report('')
  try{await f()}catch(e){report(message(e))}finally{wait(false)}
 }
 const control:Panel={...props,busy,report,run,edit,allowed,send:async input=>{
  if(!allowed)throw Error('Save the current draft and finish any pending review.')
  if(team)await team.run({action:'desk',job:j.number,input},j.number)
  else{
   const role=deskRole(input)
   const result=deskAction(store,j.number,input,role,'Simulation / '+role)
   commit(result.store)
   report(result.event+' · Browser simulation')
  }
 }}
 const view=[Reader,Validation,MasterPanel,History,Pack,OrderPanel][tabs.indexOf(current)]
 const View=view
 return <section className="iqDesk iqControlDesk">
 <button type="button" className="iqDeskHead" aria-expanded={!!current} onClick={()=>set(current?'':tabs[0])}>
 <FlaskConical/><span><b>Enquiry workbench</b><small>Mail & documents · Validation · Cost master · History · Tender pack · Order tracking</small></span><ChevronDown/></button>
 {current&&<>
 <Nav list={tabs} value={current} set={set}/>
 {info&&<div role="status" className="iqAlert">{info}</div>}
 <div inert={busy} className="iqDeskBody" data-iq-panel={current}>
 <a className="iqPanelGuide" target="_blank" rel="noopener noreferrer" href={manual+'#'+guides[tabs.indexOf(current)]}>Illustrated guide</a>
 {team&&!allowed&&!busy&&<Hint>{dirty?'Save your changes to record new decisions.':'Read only until the latest workspace is saved and pending reviews are complete.'}</Hint>}
 <View {...control}/></div></>}
 </section>
}

function Validation({j,q,run,busy,report}:Panel){
 const [data,set]=useState<ReturnType<typeof validateKit>>(),[stock,choose]=useState(false),[filter,search]=useState('Review'),[query,type]=useState('')
 const [digest,hash]=useState('')
 const holds=phsHolds(j,q)
 const visible=data?.cells.filter((r,i)=>!i||((filter==='All'||filter===r[9]||filter==='Notes'&&r[11])&&r.slice(0,5).join(' ').toLowerCase().includes(query.toLowerCase())))||[]
 const lines:Grid=[['Tag','Price basis','Historical unit INR','Current unit INR','Delta INR','Drawing','Price','Original PHS cases','Notes'],
 ...q.rows.map(r=>[r.l.tag,r.origin,r.control??'No control',r.unit,r.control==null?'—':+(r.unit-r.control).toFixed(5),r.design?'Preliminary':'Held',r.priceHold?'Held':'Review',holds.filter(h=>h.tag===r.l.tag).map(h=>h.id).join(', '),r.issues.join(' / ')])]
 return <><h3 data-iq="wb-kit">Engineering validation</h3>
 <p>Load PHS_Accuracy_Test_Kit.zip or the complete additional inputs ZIP. The browser runs SupportIQ against the original Excel references. The kit stays on this device.</p>
 <div className="iqTools"><label>Comparison basis<select value={stock?'stock':'historic'} onChange={e=>{choose(e.target.value==='stock');set(undefined)}}><option value="historic">Historical Excel formulas</option><option value="stock">Bar-stock weight scenario</option></select></label>
 <FileButton label="Run accuracy kit" accept=".zip" disabled={busy} read={f=>run(async()=>{
  set(undefined);report('Comparing reference cells…')
  if(f.size>50e6)throw Error('Select the accuracy test ZIP under 50 MB.')
  const bytes=await f.arrayBuffer()
  const r=validateKit(new Uint8Array(bytes),stock)
  hash(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join(''))
  search(r.failed?'Review':'All');type('');set(r);report('')
 })}/></div>
 {data&&<>
 <div className="iqBadgeRow"><b>{(data.cells.length-1-data.failed).toLocaleString('en-IN')} matched</b><b>{data.failed.toLocaleString('en-IN')} differences</b><b>±0.00001 absolute tolerance</b></div>
 <Rows rows={data.summary}/><Hint>Historical constant and rigid comparisons only. Blank reference cells are skipped. Inspect lookup and load-band notes separately. A numerical match never clears PHS holds.</Hint>
 <div className="iqTools"><Nav list={['All','Review','Notes']} value={filter} set={search}/><input aria-label="Filter comparisons" placeholder="Suite, node, row or column" value={query} onChange={e=>type(e.target.value)}/>
 <Export run={run} title={'accuracy-'+(stock?'bar-stock':'historical')} pages={{Summary:data.summary,Method:[['Measure','Value'],['File SHA-256',digest],['Scope','Historical CSH and RH matrices, 22925 reference cases'],['Basis',stock?'Bar stock':'Historical'],['Absolute tolerance',0.00001],['Time UTC',new Date().toISOString()]],Comparison:data.cells}} label="Export all comparisons"/></div>
 {visible.length>1?<Rows rows={visible} limit={8}/>:<p>No matching cells.</p>}</>}
 <h3 data-iq="wb-controls">{j.number} · Current unit cost controls</h3>
 <Rows rows={lines} limit={6}/><Export run={run} title={offerID(j)+'-control'} pages={{Enquiry:lines}} label="Export enquiry checks"/>
 </>
}

function History({store,choose,run}:Panel){
 const [term,search]=useState('')
 const rows=findHistory(store,term)
 return <><h3 data-iq="wb-history">Search this workspace</h3>
 <p>Find supports, prior revisions, factory queries, supplier quotations, clarifications and decisions. Any reuse requires a fresh engineering review.</p>
 <div className="iqTools"><input type="search" placeholder="Try a tag, DN, client or activity" aria-label="Find historical records" value={term} onChange={e=>search(e.target.value)}/><Export run={run} title="history" pages={{Results:rows}}/></div>
 <div className="iqTools">{store.jobs.filter(v=>rows.some(r=>r[0]===v.number)).map(v=><button key={v.number} className="iqBtn" onClick={()=>choose(v.number)}>Open {v.number}</button>)}</div>
 {rows.length>1?<Rows rows={rows}/>:<p>No records match this search.</p>}</>
}
function Pack({j,q,edit,update,run}:Panel){
 const pages=projectPages(j,q),p=j.process,clauses=j.clauseRegister||[]
 const [view,select]=useState(0),names=Object.keys(pages)
 return <><h3 data-iq="wb-tender">Customer submission drafts</h3>
 <Hint>Working schedules for customer review. Confirm the controlled form, document revision, paint specification and terms with PHS. Held items stay marked even after demo approval.</Hint>
 <fieldset disabled={!edit}><div className="iqGrid">
 <label>Form family<select value={p.template} onChange={e=>update({process:{...p,template:e.target.value as typeof p.template}})}><option>Project</option><option>TBWES</option></select></label>
 {([['sourceRef','Tender document and page'],['delivery','Delivery commitment'],['warranty','Warranty'],['damages','Liquidated damages'],['hs','HS code'],['paintSystem','Painting system reference']] as const).map(([k,label])=>
 <label key={k}>{label}<input maxLength={160} defaultValue={p[k]} onBlur={e=>{if(e.target.value!==p[k])update({process:{...p,[k]:e.target.value}})}}/></label>)}</div></fieldset>
 <div className="iqTools"><FileButton label="Load item price form" accept=".xlsx" disabled={!edit} read={f=>run(async()=>{
  const customerItems=readItems(await readTable(f),f.name)
  update({customerItems});select(2)
 })}/>{j.customerItems&&<span>{j.customerItems.length} customer items · {j.customerItems[0].source}</span>}</div>
 <p>Load the customer’s 12-column item workbook to cross-check both tag fields and quantity. The customer price form leaves unresolved rows blank.</p>
 <details data-iq="wb-clauses"><summary>Clause decisions · {clauses.length} proposed</summary>
 {clauses.map((c,i)=><div className="iqSum" key={i}><span>{c.tag} · {c.document} · {c.clause} · {c.status} · {c.proposal}</span><button className="iqBtn" disabled={!edit} onClick={()=>update({clauseRegister:clauses.filter((_,k)=>i!==k)})}>Remove</button></div>)}
 <form onSubmit={e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),v=(s:string)=>String(d.get(s)).trim()
  update({clauseRegister:[...clauses,{tag:v('tag'),document:v('document'),clause:v('clause'),requirement:v('requirement'),proposal:v('proposal'),status:v('status') as typeof clauses[number]['status']}]});f.reset()
 }}><fieldset disabled={!edit||clauses.length>=120}><div className="iqGrid">
 <label>Applies to<select name="tag"><option>All</option>{j.lines.map(l=><option key={l.uid}>{l.tag}</option>)}</select></label>
 <label>Proposed disposition<select name="status"><option>Review</option><option>Deviation</option><option>Nil proposed</option></select></label>
 {['document','clause','requirement','proposal'].map(k=><label key={k}>{k}<input name={k} required maxLength={k==='document'||k==='clause'?120:900}/></label>)}</div>
 <button className="iqBtn">Record proposed clause</button></fieldset></form></details>
 <div className="iqTools" data-iq="wb-pack"><Export run={run} title={offerID(j)+'-'+p.template} pages={pages} label="Download draft schedules"/></div>
 <Nav list={names} value={names[view]} set={s=>select(names.indexOf(s))}/><Rows rows={pages[names[view]]} limit={6}/>
 <p>These schedules also appear in the training ZIP after price review. {edit?'Save the draft before submitting it.':'Open an engineering revision to change these terms.'}</p></>
}
