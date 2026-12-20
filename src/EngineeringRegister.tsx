import {Help} from './Guide'
import ConsolidatedReturn,{type Review21} from './ConsolidatedReturn'
import {key21} from './consolidated'
import MountReturns,{type Review17} from './MountReturns'
import {key17} from './mountRules'
import GeometryReturns,{type GeometryReview} from './GeometryReturns'
import {key222} from './geometryRules'
import {demoId} from './demo'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {Check,ClipboardCheck,FileText,RefreshCw,Search,ShieldCheck} from 'lucide-react'
import {fetchCatalog} from './publicCatalog'
import TechnicalSchedule from './TechnicalSchedule'
import FamilyReturns,{type Review22} from './FamilyReturns'
import ExcelReturn,{ReturnDetails} from './ExcelReturn'
import type {Entry as WorkbookEntry} from './workbookRules'
import './engineering.css'
import './returns.css'

type Case={profileCode?:string,basis?:string,code:string,family:string,kind:string,group:string,finding:string,action:string,ref:string,trace:string,fields?:string[],dn?:number,od?:number,axes?:string[],count?:number,vertical?:boolean,block?:string,cap?:number,fixed?:(number|null)[]}
type Evidence={workbook?:WorkbookEntry,pipeSpec?:string,axis?:string,source:string,revision:string,reason:string,fields:(number|string)[],od?:number,limit?:number,low?:number,high?:number}
type Review={id:string,code:string,base:number,data:Evidence,status:string,submitted_at:number,author:string,reviewer?:string,reviewed_at?:number,feedback?:string,suspended_at?:number,suspendedBy?:string,stop_reason?:string}
type Props={designer:boolean,request:(url:string,data?:object)=>Promise<any>,refresh:()=>Promise<void>,visible:Set<string>}
const when=(t:number)=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const groups=['Families','Size conflicts','PA7 exceptions','Clamp bases','Seats and guides','Roller supports','Protection saddles','Cryogenic shoes','Verified sizes']
const limitFields={od:'Pipe OD (mm)',limit:'Maximum load (kN)',low:'Minimum temperature (°C)',high:'Maximum temperature (°C)'}
const keys=Object.keys(limitFields) as (keyof typeof limitFields)[]
function outcome(c:Case,rows:Review[],visible:boolean){
 const latest=rows[0],current=rows.find(r=>r.status==='approved')
 const legacy=c.basis&&!current?.data.pipeSpec
 const released=c.kind!=='record'||!!current?.data.workbook
 const active=current&&!current.suspended_at&&released&&!legacy&&visible
 const status=c.kind==='group'?'Sizes':c.kind==='verified'?'Verified':latest?.status==='pending'?'Pending':latest?.status==='returned'?'Returned':
  current?.suspended_at?'Suspended':current?!released||legacy?'Recorded':active?'Enabled':'Unlisted':'Open'
 return {latest,current,status,active}
}
function Badge({status}:{status:string}){
 const theme=['Enabled','Verified','Recorded'].includes(status)?'approved':['Suspended','Returned'].includes(status)?'returned':status==='Pending'?'pending':''
 return <span className={'teamBadge '+theme}>{status}</span>
}
function Details({c,data,prior}:{c:Case,data:Evidence,prior?:Evidence}){
 if(data.workbook)return <ReturnDetails c={c} w={data.workbook}/>
 if(c.basis&&!data.pipeSpec)return <p>Earlier clarification · {data.source} · {data.revision}<br/>{data.fields.join(' · ')}<br/>{data.reason}</p>
 const fields=(d:Evidence)=>[d.source,d.revision,...(c.basis?[d.pipeSpec]:[]),...(c.kind==='record'?[]:[d.axis??c.axes?.[0],...keys.map(k=>d[k])]),...d.fields,d.reason]
 const labels=['Source drawing or document','Source revision',...(c.basis?['Steel pipe specification and revision']:[]),...(c.kind==='record'?[]:['Direction',...Object.values(limitFields)]),...(c.fields||[]).map(s=>s+(c.kind==='record'||s.includes('kg/m')?'':' (mm)')),'Engineering rationale']
 const values=fields(data),old=prior&&(!c.basis||prior.pipeSpec)?fields(prior):undefined
 return <dl className="engDiff">{labels.map((key,i)=><div key={key}><dt>{key}</dt><dd>{old&&old[i]!==values[i]&&<del>{old[i]}</del>}{values[i]}</dd></div>)}</dl>
}
function Decision({c,go,rows,designer,busy,visible,send,back,error,notice}:{c:Case,go:()=>void,rows:Review[],designer:boolean,busy:boolean,visible:boolean,send:(data:object,id?:string)=>void,back:()=>void,error:string,notice:string}){
 const {latest,current,status,active}=outcome(c,rows,visible)
 const pending=latest?.status==='pending',record=c.kind==='record'
 const [editing,edit]=useState(!current||latest?.status==='returned'),[stopping,stop]=useState(false)
 const [comment,note]=useState(''),[checked,check]=useState(false)
 const prior=latest?.data.workbook||c.basis&&!latest?.data.pipeSpec?undefined:latest?.data
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  const field=(k:string)=>String(form.get(k)??'').trim()
  const data={...(c.basis?{pipeSpec:field('pipeSpec')}:{}),source:field('source'),revision:field('revision'),reason:field('reason'),
   fields:c.fields!.map((_,i)=>record?field('v'+i):Number(field('v'+i))),
   ...(record?{}:{axis:field('axis'),...Object.fromEntries(keys.map(k=>[k,Number(field(k))]))})}
  send({code:c.code,base:current?current.base+1:0,data})
 }
 const review=(decision:string)=>send({decision,feedback:comment,verified:checked},decision==='suspend'?current!.id:latest.id)
 const imported=!!latest?.data.workbook
 const decisionText=demoId?'Approve in demo':imported&&visible?'Approve and enable in all three plugins':record&&!imported?'Record engineering decision':visible?'Approve and enable':'Approve data for unlisted product'
 return <>
 <button type="button" className="authText" onClick={back} disabled={busy}>Back to register</button>
 <div className="teamColumns">
 <section className="teamPaper">
 <Badge status={status}/><Help topic={imported?'excel':'register'} section={imported?2:designer?1:2} compact label="Review help"/>
 <h2>{c.profileCode??c.code}{c.dn&&!c.profileCode?.includes(' · DN')?' · DN '+c.dn:''}</h2>
 {c.basis&&<p className="teamFeedback">{c.basis}</p>}
 {record&&!!c.count&&<button className="outline" onClick={go}>Review {c.count} sizes</button>}
 {active&&<p className="engGood">Revision {current!.base+1} {demoId?'is enabled in this demo. Run Plugins to test the connection, or use Approved workbook connections in Draw or CAD.':'is live in Draw, CAD and Plant Link 0.10.1.'}</p>}
 {latest?.status==='returned'&&<p className="teamFeedback">Returned by {latest.reviewer} · {latest.feedback}</p>}
 {c.block&&!active&&!imported&&<p className="teamFeedback">{c.block}</p>}
 {!visible&&(!record||imported)&&<p className="teamFeedback">Hidden or unlisted product. Approved data stays inactive until the product is published.</p>}
 {c.kind==='verified'?<p>Already verified in the original connection library. No outstanding submission.</p>:
 !demoId&&designer&&!pending&&editing&&!imported&&!current?.data.workbook?<form onSubmit={submit}>
 {c.fixed&&<p className="engMeta">Shaded values are fixed by the catalogue. Confirm all operating limits from a controlled source.</p>}
 {c.cap&&<p><strong>Screening ceiling · {Math.floor(c.cap*1000000)/1000000} kN</strong><br/>Use the lower of the listed kN and converted kgf values, including the mating roller where specified.</p>}
 <p>{record?'Provide the missing information, including units.':'Enter the values from the governing drawing. Approval applies only to this exact size.'}</p>
 <div className="teamFields">
 <label>Source drawing or document<input name="source" required minLength={2} maxLength={200} defaultValue={prior?.source}/></label>
 <label>Source revision<input name="revision" required minLength={2} maxLength={60} defaultValue={prior?.revision}/></label></div>
 {c.basis&&<label>Steel pipe specification, line class and revision<input name="pipeSpec" required minLength={2} maxLength={200} defaultValue={prior?.pipeSpec}/></label>}
 {!record&&<><h3>Operating limits</h3><label>Load direction<select name="axis" defaultValue={prior?.axis||c.axes?.[0]}>{c.axes?.map(a=><option key={a}>{a}</option>)}</select></label><div className="teamFields">
 {keys.map(k=><label key={k}>{limitFields[k]}<input name={k} required type="number" step="any" min={k==='od'||k==='limit'?0.0001:-273.15} readOnly={k==='od'&&!!c.od} defaultValue={k==='od'?c.od??prior?.od:prior?.[k]}/></label>)}</div></>}
 <h3>{record?'Technical clarification':'Connection dimensions · mm'}</h3>
 <div className={record?'':'teamFields'}>{c.fields?.map((f,i)=><label key={f}>{f}{record?<textarea name={'v'+i} required minLength={2} maxLength={600} rows={2} defaultValue={prior?.fields[i]}/>:<input name={'v'+i} required type="number" step=".001" min={f.startsWith('Signed')?-20000:.1} max={20000} readOnly={c.fixed?.[i]!=null} defaultValue={c.fixed?.[i]??prior?.fields[i]}/>}</label>)}</div>
 <label>Engineering rationale<textarea name="reason" required minLength={2} rows={3} maxLength={1200} placeholder="Explain which values govern and how the discrepancy was resolved." defaultValue={prior?.reason}/></label>
 {error&&<p className="teamError" role="alert">{error}</p>}
 <div className="teamButtons"><button className="primary" disabled={busy}>Submit for approval</button><button className="outline" type="button" onClick={back}>Cancel</button></div>
 </form>:<>
 {latest?<><h3>{pending?'Proposed data':'Latest submission'}</h3><p>{latest.author} · {when(latest.submitted_at)}</p>
 <Details c={c} data={latest.data} prior={pending?current?.data:undefined}/></>:<p>Awaiting a product designer’s submission.</p>}
 {designer&&pending&&<button className="outline" disabled={busy} onClick={()=>review('withdrawn')}>Withdraw submission</button>}
 {designer&&!pending&&demoId?<p>Upload the sample from the register to submit this record.</p>:designer&&!pending&&(imported||current?.data.workbook)?<p>Upload a corrected workbook from the register to propose another revision.</p>:designer&&!pending&&<button className="outline" onClick={()=>edit(true)}>Propose a revision</button>}
 {!designer&&current&&!current.suspended_at&&(!record||!!current.data.workbook)&&<button className="authText" onClick={()=>{stop(!stopping);note('');check(false)}}>{stopping?'Cancel suspension':(demoId?'Suspend demo revision ':'Suspend live revision ')+(current.base+1)}</button>}
 {!designer&&(pending||stopping)&&<div className="engDecision">
 {demoId&&!stopping&&<p className="teamFeedback">Add a comment and confirm your review to enable this part in the demo. You can also return it with a comment for the designer.</p>}
 {imported&&!demoId&&!stopping&&<p className="teamFeedback">Check the cited documents, line class, model, limits and installation against the original evidence. Approval releases this single configuration for coordination in Plant 3D, E3D and Smart 3D. Superseded references must be checked again.</p>}
 <h3>{stopping?'Suspend the current connection':'Manager review'}</h3>
 <label>Review comment<textarea rows={3} maxLength={800} value={comment} onChange={e=>note(e.target.value)} placeholder="Record your decision or request a specific correction."/></label>
 <label className="engCheck"><input type="checkbox" checked={checked} onChange={e=>check(e.target.checked)}/>{demoId?(stopping?'Disable this revision in the demo.':'I reviewed the simulated values for this exercise.'):stopping?'Stop new connections and block further sync of references to this revision.':'I checked the source revision, values, units and applicable operating limits.'}</label>
 <div className="teamButtons"><button className="primary" disabled={busy||!comment.trim()||!checked} onClick={()=>review(stopping?'suspend':'approved')}>{stopping?'Confirm suspension':decisionText}</button>
 {!stopping&&<button className="outline" disabled={busy||!comment.trim()} onClick={()=>review('returned')}>Return for changes</button>}</div></div>}
 {error&&<p className="teamError" role="alert">{error}</p>}
 </>}
 {notice&&<div className="teamNotice" role="status"><Check size={17}/>{notice}</div>}
 </section>
 <aside className="teamPaper"><h2>Source and scope</h2><p>{active&&current?.data.workbook?'Original finding · ':''}{c.finding}</p><p><strong>PHS confirmation</strong></p><p>{c.action}</p>
 {c.fields&&!record&&<p><strong>{c.vertical?'Vertical riser':c.kind==='saddle'||c.kind==='cryo'?'Horizontal insulated pipe':'Horizontal bare pipe'}</strong> · A project check remains required. {['PS','seat','saddle','cryo','roller'].includes(c.kind)?'The plugin shows schematic clearance geometry. The association defines no movement, load path or weld.':''}</p>}
 <a className="engLink" href={'/catalogues/'+c.ref} target="_blank" rel="noopener"><FileText size={17}/>Catalog PDF · p. {c.ref.split('=')[1]}</a>
 {!c.trace.startsWith('PHS Three.js')&&<p className="engMeta">{c.trace}</p>}<TechnicalSchedule released={!!active} code={c.code} family={c.family} dn={c.dn}/>
 <h3>Decision history</h3>
 {!rows.length&&<p>No submissions yet.</p>}
 {rows.map(r=><details key={r.id}><summary>{r.status==='approved'?'Approved · R'+(r.base+1):r.status} · {when(r.submitted_at)}</summary>
 <p>Submitted by {r.author}</p><Details c={c} data={r.data}/>
 {r.reviewer&&<p>{r.reviewer} · {when(r.reviewed_at!)}<br/>{r.feedback}</p>}
 {r.suspended_at&&<p>Suspended by {r.suspendedBy} · {when(r.suspended_at)}<br/>{r.stop_reason}</p>}</details>)}
 </aside></div></>
}

export default function Engineering({designer,request,refresh,visible}:Props){
 const [mounts,setMounts]=useState<Review17[]>([])
 const [packages,setPackages]=useState<Review21[]>([])
 const [geometries,setGeometry]=useState<GeometryReview[]>([])
 const [families22,returned]=useState<Review22[]>([])
 const [cases,set]=useState<Case[]>([]),[reviews,list]=useState<Review[]>([]),[active,open]=useState<Case>()
 const [group,filter]=useState(''),[family,choose]=useState(''),[query,search]=useState(''),[stage,show]=useState(''),[page,jump]=useState(0)
 const [error,fail]=useState(''),[busy,wait]=useState(false),[notice,tell]=useState('')
 const seq=useRef(0)
 async function load(delta=false){
  const n=++seq.current
  try{
   const r=await request('engineering'+(delta?'?updates=1':''))
   if(n!==seq.current)return
   if(r.cases)set(r.cases)
   returned(r.reviews.filter((x:Review22)=>x.code.startsWith('F22/')))
   setMounts(r.reviews.filter((x:Review17)=>x.code===key17))
   setGeometry(r.reviews.filter((x:GeometryReview)=>x.code===key222))
   setPackages(r.reviews.filter((x:Review21)=>x.code===key21))
   list(r.reviews.filter((x:Review)=>x.code!==key21&&x.code!==key222&&x.code!==key17&&!x.code.startsWith('F22/')));fail('')
  }catch(e){if(n===seq.current)fail((e as Error).message)}
 }
 useEffect(()=>{void load()},[])
 useEffect(()=>{
  if(!cases.length||active||busy)return
  const tick=()=>{if(!document.hidden)void load(true)}
  const handle=setInterval(tick,20000);window.addEventListener('focus',tick)
  return()=>{clearInterval(handle);window.removeEventListener('focus',tick)}
 },[cases.length,active,busy])
 async function send(data:object,id?:string){
  if(busy)return
  wait(true);fail('');tell('')
  try{
   await request('engineering'+(id?'/'+id:''),data)
   await Promise.all([load(true),refresh(),fetchCatalog()])
   tell(id?'Decision saved. Check the current status above.':'Submitted to the product manager.')
   window.scrollTo(0,0)
  }catch(e){fail((e as Error).message)}
  finally{wait(false)}
 }
 const byCode=new Map<string,Review[]>()
 for(const r of reviews){if(!byCode.has(r.code))byCode.set(r.code,[]);byCode.get(r.code)!.push(r)}
 function reset(){filter('');choose('');search('');show('');jump(0)}
 function route(c?:Case){
  seq.current++;tell('');fail('');window.scrollTo(0,0)
  if(c?.kind==='group'){reset();choose(c.code);return}
  open(c);if(!c)void load(true)
 }
 if(active)return <div className="engineering"><Decision go={()=>{reset();choose(active.family);route()}} key={active.code+(byCode.get(active.code)?.[0]?.id||'')+reviews.filter(r=>r.code===active.code).map(r=>r.status+r.suspended_at).join()} c={active} rows={byCode.get(active.code)||[]} designer={designer} visible={visible.has(active.family)} busy={busy} send={send} back={()=>route()} error={error} notice={notice}/></div>
 const items=cases.map(c=>({c,...outcome(c,byCode.get(c.code)||[],visible.has(c.family))}))
 const metrics=[['Open','Needs data'],['Pending','Pending approval'],['Returned','Returned'],['Enabled',demoId?'Demo approvals':'Live approvals']]
 const needle=query.trim().toLowerCase()
 const hits=items.filter(({c,status,active})=>(!family||c.family===family&&c.group!=='Families')&&(!group||c.group===group)&&(!stage||status===stage||stage==='Enabled'&&active)&&[c.code,c.profileCode||'',c.basis||'',c.finding,c.action,c.trace,c.family].some(s=>s.toLowerCase().includes(needle)))
 const priority=(x:typeof hits[number])=>x.status==='Pending'?0:x.status==='Returned'?1:x.c.group==='Size conflicts'?2:x.c.group==='Families'?3:x.status==='Verified'?5:4
 hits.sort((a,b)=>priority(a)-priority(b))
 const first=Math.min(page,Math.max(0,Math.ceil(hits.length/18)-1))*18
 return <section className="engineering">
 <div className="engHeader"><div><h2>Engineering clarifications</h2><p>{demoId?(designer?'Use “New demo” to start fresh. To review in another browser, choose “Copy demo link” and sign in there as manager.':'Select Pending approval, open a record, then enter a review comment. Each approval applies to this demo only.'):designer?'Resolve a discrepancy and submit supporting data for independent review.':'Check proposed values against the source drawing before releasing a connection.'}</p></div>
 <button className="outline" onClick={()=>void load()}><RefreshCw size={16}/>Refresh</button></div>
 {error&&<div className="teamError" role="alert">{error}</div>}
 {!cases.length?<p>{error?'Unable to load engineering records.':'Loading engineering register…'}</p>:<>
 <ConsolidatedReturn designer={designer} reviews={packages} cases={cases} visible={visible} request={request} reload={async()=>{await Promise.all([load(true),refresh()])}}/>
 <details className="oldImports"><summary>Earlier workbook formats and reviews · {[...mounts,...geometries,...families22].filter(x=>x.status==='pending').length} pending</summary>
 <MountReturns designer={designer} reviews={mounts} visible={visible} request={request} reload={async()=>{await Promise.all([load(true),refresh()])}}/>
 {demoId&&<GeometryReturns designer={designer} reviews={geometries} request={request} reload={async()=>{await Promise.all([load(true),refresh()])}}/>}
 <FamilyReturns designer={designer} reviews={families22} visible={visible} request={request} reload={async()=>{await Promise.all([load(true),refresh()])}}/>
 {designer&&<ExcelReturn cases={cases} reviews={reviews} visible={visible} request={request} reload={async()=>{await Promise.all([load(true),refresh()])}}/>}
 </details>
 <div className="guideHeading"><h3>Individual connection reviews</h3>{!designer&&<Help compact topic="excel" section={2} label="Workbook help"/>}</div>
 <p>These counts cover individual submissions only. Consolidated returns and their decisions appear above.</p>
 <div className="engMetrics">{metrics.map(([value,label],i)=>{const Icon=[FileText,ClipboardCheck,RefreshCw,ShieldCheck][i]
 return <button key={value} aria-pressed={stage===value} onClick={()=>{reset();show(stage===value?'':value)}}><Icon size={21}/><strong>{items.filter(r=>value==='Enabled'?r.active:r.status===value).length}</strong>{label}</button>})}</div>
 <div className="engTools"><label><Search size={17}/><input type="search" aria-label="Search engineering register" value={query} onChange={e=>{search(e.target.value);jump(0)}} placeholder="Search code, issue or dimension"/></label>
 <select aria-label="Review group" value={group} onChange={e=>{filter(e.target.value);choose('');jump(0)}}><option value="">All groups</option>{groups.map(g=><option key={g}>{g}</option>)}</select>
 <select aria-label="Engineering status" value={stage} onChange={e=>{show(e.target.value);jump(0)}}><option value="">All decisions</option>{['Open','Pending','Returned','Enabled','Recorded','Suspended','Unlisted','Verified','Sizes'].map(s=><option key={s}>{s}</option>)}</select>
 <button className="authText" onClick={reset}>Clear filters</button></div>
 <div className="teamRegister"><div className="teamRegisterTitle"><h2>{family?family+' sizes':'Review register'} <span>{hits.length}</span></h2><small>Each size and pattern requires a separate decision.</small></div>
 {hits.slice(first,first+18).map(({c,status,active,current})=><button key={c.code} className="engRow" onClick={()=>route(c)}>
 <div><b>{c.profileCode??c.code}</b><small>{c.group}</small></div><div>{active&&current?.data.workbook?'Approved workbook configuration · R'+(current.base+1):c.finding}{active&&status!=='Enabled'&&<small>{demoId?'A previous demo approval is active.':'A previous approval is live.'}</small>}</div><Badge status={status}/><strong>{c.kind==='group'?c.count+' sizes':status==='Pending'&&!designer?'Review':designer&&!demoId&&status==='Open'?'Enter data':'View'}</strong>
 </button>)}
 {!hits.length&&<div className="teamEmpty">No records match these filters.</div>}
 {hits.length>18&&<div className="engPages"><button className="outline" disabled={!first} onClick={()=>{jump(first/18-1);window.scrollTo(0,0)}}>Previous</button>{first+1}–{Math.min(first+18,hits.length)} of {hits.length}<button className="outline" disabled={first+18>=hits.length} onClick={()=>{jump(first/18+1);window.scrollTo(0,0)}}>Next</button></div>}
 </div></>}
 </section>
}
