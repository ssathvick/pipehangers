import {Help} from './Guide'
import {useEffect,useState} from 'react'
import {Download,Upload} from 'lucide-react'
import {axes17,check17,fields17,key17,workbook17,type Mount17,type Row17} from './mountRules'
import {caseById} from './geometryRules'
import {demoId} from './demo'
import {fetchCatalog} from './publicCatalog'
import './geometry.css'
import './mountReturns.css'

export type Review17={id:string,base:number,code:string,status:string,author:string,reviewer?:string,feedback?:string,suspended_at?:number,stop_reason?:string,data:{mounts:Mount17}}
type Props={designer:boolean,reviews:Review17[],visible:Set<string>,request:(url:string,data?:object)=>Promise<any>,reload:()=>Promise<void>}
type Axis=Row17['axis']
const stats=(m:Mount17,d:string)=>m.rows.filter(r=>r.values.decision===d).length
function Evidence17({m,old,visible,assign}:{m:Mount17,old?:Mount17,visible:Set<string>,assign?:(axis:Axis,id?:string)=>void}){
 const [filter,select]=useState('')
 const matches=m.rows.filter(r=>[r.id,caseById.get(r.id)?.family,r.values.code,r.values.decision].join(' ').toLowerCase().includes(filter.toLowerCase().trim()))
 const options=axes17.map(x=><option key={x}>{x}</option>)
 return <div className="gpEvidence">
 <div className="gpCounts">{['Confirm','Hold','Revise','Exclude'].map(d=><span key={d}>{d} ({stats(m,d)})</span>)}</div>
 <details><summary>{m.file} · SHA-256</summary><code>{m.digest}</code></details>
 {assign&&!!stats(m,'Confirm')&&<p>Verify the load direction against the service record. Set each confirmed case below or apply one direction to all confirmed cases.</p>}
 <div className="gpSearch"><input value={filter} onChange={e=>select(e.target.value)} placeholder="Find a case, product or decision" aria-label="Filter mounting cases"/>
 {assign&&!!stats(m,'Confirm')&&<select aria-label="Set all confirmed load directions" value="" onChange={e=>assign(e.target.value as Axis)}><option disabled value="">Set all confirmed directions</option>{options}</select>}</div>
 <div className="gpList">
 {!matches.length&&<p>No matching cases.</p>}
 {matches.map(({values:v,id,axis})=>{
  const c=caseById.get(id)!,prev=old?.rows.find(r=>r.id===id)
  return <div key={id}>
  <div className="mtLine"><b>{id} · {c.family} DN {c.dn} · {String(v.decision)}</b>
  {v.decision==='Confirm'&&(assign?<select aria-label={id+' load direction'} value={axis??''} onChange={e=>assign(e.target.value as Axis||undefined,id)}><option value="">Load direction</option>{options}</select>:<span>{axis} load</span>)}</div>
  <small>OD {c.od} mm · insulation {c.insulation} mm · {c.load} kN at {c.temp} °C</small>
  {v.decision==='Confirm'?<p>{v.code} · {v.material} · {v.bearing} Ø {v.seat} mm · {v.layer==='None'?'No packing':v.layer+' '+v.fitted+' mm'} · gap {v.minGap} to {v.maxGap} mm</p>:<p>{v.why}</p>}
  {!visible.has(c.family)&&<strong>Hidden product. This case stays inactive.</strong>}
  {prev&&<small>Previous decision · {prev.values.decision} {prev.axis} {prev.values.code}</small>}
  <details><summary>Mounting details and evidence</summary><dl className="mtEvidence">
  {fields17(c.family).map(([k,n,l,u])=>{
   const val=v[k],before=prev?.values[k]
   if(val===undefined&&before===undefined)return null
   const display=(a:string|number|undefined)=>k==='date'&&typeof a==='number'?new Date((a-25569)*86400000).toISOString().slice(0,10):a
   return <div key={k}><dt>{n}. {l} {['Text','Ref.','Select','Date','Grade','Name','Code'].includes(u)?'':'('+u+')'}</dt><dd>{before!==undefined&&before!==val&&<del>{display(before)} </del>}{display(val)??'Removed'}</dd></div>
  })}</dl></details></div>
 })}</div></div>
}
export default function MountReturns({designer,reviews,request,reload,visible}:Props){
 const [draft,stage]=useState<{data:Mount17,base:number,prior?:string}>()
 const [busy,wait]=useState(false),[error,fail]=useState(''),[msg,success]=useState('')
 const [ack,verify]=useState(false),[comment,note]=useState('')
 const pending=reviews.find(r=>r.status==='pending')
 const current=reviews.filter(r=>r.status==='approved').sort((a,b)=>b.base-a.base)[0]
 const active=current&&!current.suspended_at?current:undefined,version=current?current.base+1:0
 useEffect(()=>{verify(false);note('')},[pending?.id,active?.id])
 const outdated=draft&&(draft.base!==version||draft.prior!==active?.id)
 const scope=demoId?'this demo':'the live catalogue'
 const missing=draft?.data.rows.filter(r=>r.values.decision==='Confirm'&&!r.axis).length??0
 async function upload(f:File){
  wait(true);stage(undefined);success('');fail('')
  try{
   const {read17}=await import('./readMount')
   const data=await read17(f,demoId)
   stage({data,base:version,prior:active?.id})
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 function assign(axis:Axis,id?:string){
  if(draft)stage({...draft,data:{...draft.data,rows:draft.data.rows.map(r=>(!id||id===r.id)&&r.values.decision==='Confirm'?{...r,axis}:r)}})
 }
 async function save(action:string){
  wait(true);fail('');success('')
  try{
   if(action==='submit'){
    if(!draft||outdated||pending)throw Error('The schedule changed. Upload the latest file again.')
    const error=check17(draft.data)[0]
    if(error)throw Error(error)
    await request('engineering',{code:key17,base:version,data:{mounts:draft.data}})
   }else{
    const id=action==='suspend'?active?.id:pending?.id
    if(!id)throw Error('Refresh the review.')
    await request('engineering/'+id,{decision:action,feedback:comment,verified:ack})
   }
   stage(undefined);note('');verify(false)
   await Promise.all([reload(),fetchCatalog()])
   success(action==='submit'?'Submitted to the product manager.':action==='approved'?'Mounting decisions saved for '+scope+'. Recheck saved projects before reconnecting.':'Decision recorded.')
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 return <section className="gpCard mt17" aria-label="Mounting approvals">
 <div className="gpTop"><div><small>{demoId?'DEMO ONLY':'ENGINEERING REVIEW'}</small><h3>Mounting arrangements · 17 cases</h3></div>
 <Help topic="mounts" section={designer?undefined:2}/><a className="outline" href={'/'+workbook17} download><Download size={16}/> Download mounting Excel</a></div>
 <p>PA7, PA8, PA20 and PCL. Complete one decision per column. Manager approval replaces the full set in {scope}. Only confirmed cases can connect.</p>
 <p>Plant 3D, E3D and Smart 3D use the numeric dimensions for coordination. Use Revise for interference fits or a substituted arrangement.  Refer to the checked drawing for lugs, welds, fixings, contact profiles and other written details.</p>
 {demoId&&active&&<a className="outline" href={'/?demo='+demoId+'&range=mounts#plugins'}>Inspect 17 cases in 3D</a>}
 {current&&<p className="teamFeedback">{active?'Revision '+version+' · '+stats(current.data.mounts,'Confirm')+' confirmed':'Revision '+version+' suspended. '+current.stop_reason}</p>}
 {reviews[0]?.status==='returned'&&<p className="teamFeedback">Returned for correction. {reviews[0].feedback}</p>}
 {designer&&!pending&&<><label className="gpFile"><Upload size={16}/> Upload 17-case workbook<input aria-label="Upload 17-case workbook" disabled={busy} type="file" accept=".xlsx" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/></label>
 {draft&&<><h4>Check the 17 proposed decisions</h4><Evidence17 m={draft.data} old={active?.data.mounts} visible={visible} assign={assign}/>
 {outdated?<p role="alert">Approval changed. Upload the workbook again.</p>:!!missing&&<p>{missing} load directions still required.</p>}
 <button className="primary" disabled={busy||!!missing||outdated} onClick={()=>void save('submit')}>Submit 17 cases for review</button></>}</>}
 {pending&&<><h4>Pending approval · {pending.author}</h4><Evidence17 m={pending.data.mounts} old={active?.data.mounts} visible={visible}/>
 {designer&&<button className="outline" disabled={busy} onClick={()=>void save('withdrawn')}>Withdraw mounting return</button>}</>}
 {!designer&&(pending||active)&&<div className="gpActions">
 <label>Mounting review comment<input aria-label="Mounting review comment" value={comment} maxLength={800} onChange={e=>note(e.target.value)}/></label>
 <label><input type="checkbox" checked={ack} onChange={e=>verify(e.target.checked)}/>{pending?' I checked the drawings, loads, material grades and all 17 decisions for '+scope+'.':' I understand suspension disables all cases in this revision.'}</label>
 <div className="teamButtons">{pending?<><button className="primary" disabled={busy||!ack||!comment.trim()} onClick={()=>void save('approved')}>Approve 17 mounting decisions</button>
 <button className="outline" disabled={busy||!comment.trim()} onClick={()=>void save('returned')}>Return mounting workbook</button></>:<button className="outline" disabled={busy||!ack||!comment.trim()} onClick={()=>void save('suspend')}>Suspend mounting revision {version}</button>}</div></div>}
 {error&&<div className="teamError" role="alert">{error}</div>}{msg&&<p role="status">{msg}</p>}
 {reviews.some(r=>r.status!=='pending')&&<details><summary>Mounting history</summary>{reviews.filter(r=>r.status!=='pending').map(r=><details key={r.id}><summary>R{r.base+1} · {r.suspended_at?'suspended':r.status} · {r.author}</summary><p>{r.reviewer} {r.feedback} {r.stop_reason}</p><Evidence17 m={r.data.mounts} visible={visible}/></details>)}</details>}
 </section>
}
