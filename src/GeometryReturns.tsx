import {Help} from './Guide'
import {useState} from 'react'
import {Download,Upload,ChevronDown} from 'lucide-react'
import {caseById,geometryCases,key222,type Return222,type Answer222} from './geometryRules'
import {demoId} from './demo'
import {fetchCatalog} from './publicCatalog'
import './geometry.css'

export type GeometryReview={id:string,code:string,base:number,status:string,author:string,reviewer?:string,feedback?:string,suspended_at?:number,stop_reason?:string,data:{geometry:Return222}}
type Props={designer:boolean,request:(url:string,data?:object)=>Promise<any>,reload:()=>Promise<void>,reviews:GeometryReview[]}
const workbook='/PHS-222-engineering-return.xlsx'
const answers=(r?:GeometryReview)=>r&&!r.suspended_at?r.data.geometry.rows:[]
const describe=(a:Answer222)=>a.decision==='Exclude'?'Excluded':a.part+' · '+a.grade+' · seat Ø '+a.seat+' mm · axial span '+a.span+' mm · clearance '+a.access+' mm · '+a.limit+' kN · '+a.low+' to '+a.high+' °C'
function Evidence({g,old}:{g:Return222,old:Answer222[]}){
 const changes=g.rows.filter(r=>g.updated.includes(r.id))
 return <div className="gpEvidence"><p><b>{changes.length} changes</b> from {g.file} · {changes.filter(r=>r.decision==='Confirm').length} confirmed · {changes.filter(r=>r.decision==='Exclude').length} excluded</p>
 <details><summary>File checksum</summary><code>{g.digest}</code></details>
 <div className="gpList">{changes.map(a=>{
  const q=caseById.get(a.id)!,prev=old.find(x=>x.id===a.id)
  return <div key={a.id}><b>{a.id} · {q.family}</b> · Ø {q.od} / {q.insulation} mm · {q.load} kN · {q.temp} °C · {q.contact}
  {prev&&<p><del>{describe(prev)}</del></p>}
  <p>{describe(a)}</p><small>{a.source} · Rev {a.issue} · {a.checker}</small><br/>{a.notes}</div>
 })}</div></div>
}
export default function GeometryReturns({designer,request,reload,reviews}:Props){
 const [draft,preview]=useState<{g:Return222,base:number,active?:string}>()
 const [busy,wait]=useState(false),[info,tell]=useState(''),[error,fail]=useState(''),[comment,note]=useState(''),[ack,accept]=useState(false)
 const [q,search]=useState(''),[scope,filter]=useState('All'),[page,jump]=useState(0)
 const pending=reviews.find(r=>r.status==='pending'),current=reviews.find(r=>r.status==='approved')
 const prior=answers(current),version=current?current.base+1:0,active=current&&!current.suspended_at?current.id:undefined
 const confirmed=prior.filter(a=>a.decision==='Confirm').length
 const stale=draft&&(draft.base!==version||draft.active!==active)
 async function upload(file:File){
  wait(true);tell('');fail('');preview(undefined)
  try{
   const {readGeometry}=await import('./readGeometry')
   preview({g:await readGeometry(file,demoId,prior),base:version,active})
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 async function save(action:string){
  if(busy)return
  wait(true);tell('');fail('')
  try{
   if(action==='submit'){
    if(!draft||stale)throw Error('The schedule changed. Upload the file again.')
    await request('engineering',{code:key222,base:draft.base,data:{geometry:draft.g}})
   }else{
    const id=action==='suspend'?current?.id:pending?.id
    if(!id)throw Error('Refresh this review.')
    await request('engineering/'+id,{decision:action,feedback:comment,verified:ack})
   }
   preview(undefined);accept(false);note('')
   await Promise.all([reload(),fetchCatalog()])
   tell(action==='submit'?'Sent to the product manager.':action==='approved'?'Approved in this demo. Recheck saved parts before reconnecting.':'Decision saved in this demo.')
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 const rows=geometryCases.map(c=>{
   const a=prior.find(x=>x.id===c.id)
   return {c,a,status:a?.decision==='Confirm'?'Reviewed':a?'Excluded':'Simulated'}
 }).filter(({c,a,status})=>(scope==='All'||scope===status)&&[c.id,c.family,c.od,c.insulation,a?.part].join(' ').toLowerCase().includes(q.toLowerCase().trim()))
 const offset=Math.min(page,Math.max(0,Math.ceil(rows.length/10)-1))*10
 return <section className="gpCard" aria-label="Pipe geometry returns">
 <div className="gpTop"><div><small>DEMO ENGINEERING</small><h3>Pipe geometry · 222 combinations</h3><p>58 families across five pipe profiles. A manager’s decision changes only this demo.</p></div>
 <Help topic="geometry" section={designer?undefined:1}/><a className="outline" href={workbook} download><Download size={16}/> Download 222-case Excel</a></div>
 <div className="gpCounts"><span>{222-prior.length} simulated</span><span>{confirmed} reviewed</span><span>{prior.length-confirmed} excluded</span>{current&&<span>R{version}{current.suspended_at?' suspended':''}</span>}</div>
 {reviews[0]?.status==='returned'&&<p className="teamFeedback">Returned · {reviews[0].feedback}</p>}
 {current?.suspended_at&&<p className="teamFeedback">Suspended · {current.stop_reason}. Only simulated geometry remains.</p>}
 {error&&<p className="teamError" role="alert">{error}</p>}{info&&<p className="engGood" role="status">{info}</p>}
 {designer&&!pending&&<>
 <p>Complete or exclude any cases on Responses. Leave all other answers blank to retain their current status. The uploader checks IDs, inputs, dimensions, operating limits and evidence.</p>
 <label className="gpFile"><Upload size={16}/> Upload 222-case return<input disabled={busy} aria-label="Upload 222-case return" type="file" accept=".xlsx" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file)}}/></label>
 {draft&&<><Evidence g={draft.g} old={prior}/>{stale&&<p role="alert">The approved schedule changed. Re-upload before submitting.</p>}
 <button className="primary" disabled={busy||!!stale} onClick={()=>void save('submit')}>Submit {draft.g.updated.length} changes for review</button></>}
 </>}
 {pending&&<div key={pending.id}><h4>Pending review · {pending.author}</h4><Evidence g={pending.data.geometry} old={prior}/>
 {designer&&<button disabled={busy} className="outline" onClick={()=>void save('withdrawn')}>Withdraw submission</button>}</div>}
 {!designer&&(pending||active)&&<div className="gpActions">
 <label>Review comment<input value={comment} maxLength={800} placeholder="Record your decision and evidence" onChange={e=>note(e.target.value)}/></label>
 <label><input type="checkbox" checked={ack} onChange={e=>accept(e.target.checked)}/> {pending?'I checked the changed rows, references and operating limits.':'I understand suspension removes the entire active return from this demo.'}</label>
 <div className="teamButtons">{pending?<><button className="primary" disabled={busy||!ack||!comment.trim()} onClick={()=>void save('approved')}>Approve geometry in demo</button>
 <button className="outline" disabled={busy||!comment.trim()} onClick={()=>void save('returned')}>Return for correction</button></>:<button className="outline" disabled={busy||!comment.trim()||!ack} onClick={()=>void save('suspend')}>Suspend revision {version}</button>}</div></div>}
 <details><summary>Browse all 222 combinations <ChevronDown size={15}/></summary>
 <div className="gpSearch"><input type="search" aria-label="Find pipe case" placeholder="Family, case ID or diameter" value={q} onChange={e=>{search(e.target.value);jump(0)}}/>
 <select aria-label="Geometry status" value={scope} onChange={e=>{filter(e.target.value);jump(0)}}>{['All','Simulated','Reviewed','Excluded'].map(k=><option key={k}>{k}</option>)}</select></div>
 <div className="gpList">{rows.slice(offset,offset+10).map(({c,a,status})=><div key={c.id}>
 <b>{c.id} · {c.family} · {status}</b> · {c.od} mm OD · {c.insulation} mm insulation · {c.load} kN · {c.temp} °C
 <p>{a?describe(a):c.contact+' reference Ø '+c.seat+' mm · axial span '+c.span+' mm · clearance '+c.access+' mm · test limit '+c.testLoad+' kN'}</p>
 {a&&<small>{a.source} · Rev {a.issue} · {a.checker} · {a.notes}</small>}
 <a href={'#catalog/'+c.family+'/'+c.id}>View {c.id} in 3D</a></div>)}</div>
 <div className="gpSearch"><button className="outline" disabled={!offset} onClick={()=>jump(offset/10-1)}>Previous</button>{rows.length?offset+1:0}–{Math.min(offset+10,rows.length)} of {rows.length}<button className="outline" disabled={offset+10>=rows.length} onClick={()=>jump(offset/10+1)}>Next</button></div>
 <p>Simulated dimensions are illustrative. Approval updates the axial span, material and BOM for the exact test inputs. Mounting notes require separate engineering review.</p></details>
 {reviews.length>0&&<details><summary>Submission history ({reviews.length})</summary>{reviews.map(r=><details key={r.id}><summary>{r.status} · {r.author} · {r.data.geometry.file}</summary>
 {r.reviewer} {r.feedback} {r.stop_reason}<Evidence g={r.data.geometry} old={[]}/></details>)}</details>}
 </section>
}
