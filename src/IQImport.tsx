import {useRef,useState} from 'react'
import type {Team} from './IQWorkspace'
import {FileSpreadsheet,X} from 'lucide-react'
import {approveReturn,fieldsFor,previewReturn} from './iqReturn'
import {currentReply} from './iqCase'
import type {Workspace} from './supportIQ'
import layout from './iqReturnLayout.json'
import './iqImport.css'

type Batch=Awaited<ReturnType<typeof previewReturn>>
export default function IQImport({store,commit,team,dirty}:{store:Workspace,team?:Team,dirty?:boolean,commit:(next:Workspace,notice:string)=>void}){
 const upload=useRef<File|undefined>(undefined)
 async function submit(){
  if(!team){step(drawings?'Engineering':'Director');return}
  if(!upload.current||busy||!batch)return
  wait(true);setStatus('')
  try{
   const data=new Uint8Array(await upload.current.arrayBuffer())
   let s=''
   for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192))
   await team.run({action:'submit',base64:btoa(s),fileName:upload.current.name})
   close()
  }catch(e){setStatus((e as Error).message)}finally{wait(false)}
 }
 const box=useRef<HTMLDialogElement>(null)
 const [batch,setBatch]=useState<Batch>(),[status,setStatus]=useState(''),[busy,wait]=useState(false)
 const [name,setName]=useState(''),[stage,setStage]=useState(''),[engineer,saveEng]=useState(''),[ack,check]=useState(false)
 const [filename,setFile]=useState('')
 const receipts=store.jobs.flatMap(j=>j.lines.flatMap(l=>{
  const reply=currentReply(j,l),item=layout.cases.find(c=>c.id===reply?.id)
  return reply&&item?[{item,reply,message:reply.summary,prior:true}]:[]
 }))
 const results=stage==='audit'?receipts:batch?.results??[]
 const ready=results.filter(r=>r.reply&&!r.prior)
 const drawings=ready.filter(r=>r.reply?.shape).length,prices=ready.length-drawings
 const held=results.filter(r=>!r.reply&&!r.prior).length
 function step(s:string){setStage(s);setName('');check(false);setStatus('');if(box.current)box.current.scrollTop=0}
 function open(s:string){setBatch(undefined);setFile('');saveEng('');step(s);box.current?.showModal()}
 function close(){box.current?.close();setBatch(undefined)}
 async function read(file?:File){
  if(!file)return
  upload.current=file;wait(true);setStatus('');setBatch(undefined);setFile(file.name)
  try{setBatch(await previewReturn(file,store))}
  catch(e){setStatus((e as Error).message||'Unable to read Excel. Choose the original .xlsx file.')}
  finally{wait(false)}
 }
 const eng=stage==='Engineering',approve=eng||stage==='Director'
 function sign(){
  if(!batch||!ack||!approve)return
  const who=name.trim(),key=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ')
  if(who.length<2||ready.some(r=>key(r.reply!.preparer)===key(who)))return setStatus('Enter a demo approver different from the preparer.')
  if(eng&&prices){saveEng(who);step('Director');return}
  try{
   const next=approveReturn(store,batch,eng?who:engineer,eng?'':who)
   commit(next,'Demo approvals applied across the loaded enquiries · '+drawings+' drawings and '+prices+' costs updated. '+held+' cases left for review. Open Approved returns for the record.')
   close()
  }catch(e){setStatus((e as Error).message)}
 }
 return <>
  {!team?.locked&&<button data-iq="import" className="iqBtn" disabled={!!team&&(dirty||!team.snap.version)} onClick={()=>open('Review')}><FileSpreadsheet/>Import Excel return</button>}
  {!!receipts.length&&<button data-iq="receipts" className="iqBtn" onClick={()=>open('audit')}>Approved returns ({receipts.length})</button>}
  <dialog ref={box} className="iqReturn" aria-label="SupportIQ Excel return" onCancel={e=>{if(busy)e.preventDefault()}}>
   <div className="iqBar"><h2>{stage==='audit'?'Approved returns':approve?stage+' approval':'Engineering and price return'}</h2>
    <button className="iqBtn" aria-label="Close return" disabled={busy} onClick={close}><X/></button></div>
   <p>Demo only · {team?'The shared cloud saves submitted files and signed reviews.':'This tab keeps the responses and simulated approvals.'} The live catalog and customer orders stay unchanged.</p>
   {stage==='Review'&&<>
    <p>{!team&&<>First load the private enquiries with <b>Open demo file</b>. </>}Select the completed eight-sheet .xlsx file with the Decisions tab. Paste values into the response cells. Leave the labels, units and case IDs intact.</p>
    <label className="iqBtn iqGo iqUpload"><FileSpreadsheet/>{busy?'Checking workbook…':'Choose completed Excel'}
     <input hidden type="file" aria-label="Completed Excel" accept=".xlsx" disabled={busy} onChange={e=>{void read(e.target.files?.[0]);e.target.value=''}}/></label>
    <p>{filename}</p>
   </>}
   {batch&&<div className="iqReturnStats"><strong>{drawings} drawings ready</strong><strong>{prices} prices ready</strong><span>{held} held</span><span>{results.length-ready.length-held} already applied</span></div>}
   {stage==='Review'&&batch&&<>
    <p>Expand each case to check the evidence. Only ready cases will be submitted. Unresolved cases will stay on hold. Affected enquiries already reviewed will reopen as a revision.</p>
    {ready.length>0&&<button className="iqBtn iqGo" disabled={busy} onClick={()=>void submit()}>{team?'Submit to cloud':'Submit for review'}</button>}
   </>}
   {approve&&<>
    <p>{eng?'Review the returned loads, mounting details and drawing references. Existing costs on revised drawings remain estimates.':'Review the effective dates, inclusions and unit costs in INR. Manufacturing factors and enquiry extras still apply.'}</p>
    {engineer&&<p>Engineering signed by {engineer}. Both approvals will take effect together.</p>}
    <label>{stage} approver (simulation)<input maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Enter a demo name"/></label>
    <label className="iqCheck"><input type="checkbox" checked={ack} onChange={e=>check(e.target.checked)}/>I reviewed these {eng?drawings+' drawing':prices+' pricing'} cases for demo use only.</label>
    <div className="iqTools"><button disabled={!ack||name.trim().length<2} className="iqBtn iqGo" onClick={sign}>{eng?'Approve drawings':'Approve prices'}</button>
     <button className="iqBtn" onClick={close}>Reject and discard</button></div>
   </>}
   {!!status&&<div className="iqAlert" role="alert">{status}</div>}
   {results.filter(r=>!approve||(r.reply&&!r.prior&&!!r.reply.shape===eng)).map(({item:c,reply:r,prior,message})=>
    <details key={c.id} className="iqResponse"><summary><b>{c.id} · {c.job} / {c.tag}</b>
     <span className={r||prior?'iqPill':'iqHoldBadge'}>{prior?'Applied':r?'Ready':'Hold'}</span><span>{message}</span></summary>
     {r?<><p>{c.tab} · {r.decision} by {r.preparer} · Reviewed by {r.reviewer} on {r.reviewed} · {r.reference} · {r.reason}</p>
      {prior&&<p>Approved by {r.approver} on {r.at.slice(0,10)} · Workbook {r.digest.slice(0,12)}</p>}
      <dl>{fieldsFor(c).map(([n,k,u])=><div key={n}><dt>{c.col+n} · {k}</dt><dd>{r.answers[n]} {['text','ref','type','code','date'].includes(u)?'':u}</dd></div>)}</dl></>:<p>{c.tab} · Check this case and its decision before submitting a fresh copy.</p>}
    </details>)}
   <div className="iqTools"><button className="iqBtn" disabled={busy} onClick={close}>{stage==='audit'?'Close records':'Cancel import'}</button></div>
  </dialog>
 </>
}
