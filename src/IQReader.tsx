import {useState} from 'react'
import {analyseSource,candidateTable,normalized,proposal,readSource,supported,tenderZip,type Source} from './iqIntake'
import {reconcile} from './iqFiles'
import {estimate} from './supportIQ'
import {Export,FileButton,Hint,Rows,message,type Panel} from './IQTools'
import type {Grid} from './iqValidation'
import {readItems} from './iqProjectPack'
import {parseTable} from './register'

export function Reader({store,j,edit,create,update,busy,run,report}:Panel){
 const [doc,set]=useState<Source>(),[original,file]=useState<File>(),[email,keep]=useState<Source>()
 const [page,select]=useState(1),[table,paste]=useState(''),[ack,check]=useState(false)
 const [id,number]=useState(''),[client,customer]=useState(''),[project,title]=useState(''),[due,date]=useState('')
 const [contact,from]=useState(''),[thread,reference]=useState('')
 const [tableReview,review]=useState<{rows:Grid,diff:Grid}>()
 const [archive,unpack]=useState<File[]>([])
 const findings=analyseSource(doc?.text||'')
 function load(f:File,ocr=false,attachment=false,matrix=false){
  run(async()=>{
   if(!attachment){keep(undefined);unpack([]);from('');reference('');date('');title('');number('');customer('')}
   set(undefined);file(f);check(false);review(undefined);paste('')
   if(/\.zip$/i.test(f.name)){unpack(await tenderZip(f));return}
   const r:Source=matrix?{name:f.name+' · p'+page,note:'PJ0711 draft. Verify Fig A to F1 mapping, signed movements and N/cm to N/mm conversion. Blank optional measurements require confirmation.',...await (await import('./iqOCR')).ocr(f,page,report,true)}:await readSource(f,page,ocr,report)
   const a=analyseSource(r.text)
   if(r.mail){keep(r);from(r.mail.contact.slice(0,160));reference(r.mail.thread.slice(0,160));title(r.mail.subject.slice(0,120))}
   if(a.dates.length===1)date(a.dates[0])
   if(a.numbers.length===1)number(a.numbers[0])
   set(r);paste(candidateTable(r.text));report('')
  })
 }
 const duplicate=store.jobs.filter(v=>thread.trim()&&v.process.thread.toLowerCase()===thread.trim().toLowerCase())
 const files=email?.mail?.files||[]
 const source=[email?.name,doc?.name].filter((s,i,a)=>s&&a.indexOf(s)===i).join(' / ').slice(0,120)
 const meta={number:id,client,project,due,source,process:{...j.process,contact,thread,sourceRef:source}}
 const conflict=!!id&&j.number!==id||!!thread&&!!j.process.thread&&thread!==j.process.thread||duplicate.some(v=>v.number!==j.number)
 const match=store.jobs.find(v=>v.number===id)
 return <>
 <h3 data-iq="wb-mail">Read an enquiry or attachment</h3>
 <p>Choose an exported email, schedule or drawing. Review text locally. Only confirmed entries go into the draft. No links, scripts or macros are opened.</p>
 <div className="iqTools"><FileButton disabled={busy} label="Read mail or document" read={f=>{select(1);load(f)}} accept=".msg,.eml,.zip,.pdf,.docx,.xlsx,.csv,.tsv,.dxf,.txt,.png,.jpg,.jpeg"/>
 {original&&/\.pdf$/i.test(original.name)&&<><label>Scan page<input min="1" type="number" value={page} onChange={e=>select(+e.target.value)}/></label>
 <button className="iqBtn" disabled={busy} onClick={()=>load(original,true,true)}>Run English OCR</button>
 <button className="iqBtn" disabled={busy} onClick={()=>load(original,true,true,true)}>Read PJ0711 table</button></>}</div>
 {email?.mail&&<div className="iqMail"><b>{email.mail.subject||'Untitled message'}</b><p>{email.mail.contact} · {files.length} attachments · {email.mail.omitted} omitted</p><div className="iqTools">
 <button className="iqBtn" disabled={busy} onClick={()=>{set(email);paste(candidateTable(email.text));check(false);review(undefined);file(undefined)}}>Mail body</button>
 {files.map((f,i)=><button key={i} className="iqBtn" disabled={!supported.test(f.name)&&!f.name.toLowerCase().endsWith('.zip')||!f.size||busy} onClick={()=>{select(1);unpack([]);load(f,false,true)}}>{f.name} · {Math.ceil(f.size/1024)} KB</button>)}</div></div>}
 {!!archive.length&&<><p>ZIP register · Unavailable formats remain listed for manual review. Convert legacy XLS to XLSX separately.</p>
 <div className="iqTools">{archive.map((f,i)=><button key={i} className="iqBtn" disabled={!f.size||busy} onClick={()=>{select(1);load(f,false,true)}}>{f.name}</button>)}</div></>}
 {doc&&<>
 <h3>{doc.name}</h3><p>{doc.note} {doc.confidence!=null&&'Mean OCR confidence '+doc.confidence+'%.'} {doc.text.length>=180000&&'Preview limited to 180,000 characters.'}</p>
 {doc.text.includes('HSN/SAC Code')&&doc.text.includes('Bid Per')&&<button className="iqBtn iqGo" disabled={!edit} onClick={()=>run(()=>{
  update({customerItems:readItems(parseTable(doc.text),doc.name)})
  report('Open Tender pack → Item cross-check. Confirm any conflicts with PHS.')
 })}>Cross-check customer price form with {j.number}</button>}
 {doc.image&&doc.evidence&&<><img src={doc.image} alt="Original drawing schedule" style={{maxWidth:'100%'}}/><details><summary>OCR evidence per cell</summary><Rows rows={doc.evidence}/><Export run={run} title="PJ0711-OCR" pages={{Evidence:doc.evidence}}/></details></>}
 <Hint>Check suggested numbers and dates against the source. Dates with the day first use DD/MM/YYYY. {findings.numbers.join(' · ')} {findings.dates.join(' · ')} {findings.fields.length===501&&'Showing the first 500 findings.'}</Hint>
 {findings.fields.length>1&&<><Rows rows={findings.fields} limit={5}/><Export run={run} title={j.number+'-source-review'} pages={{Source:[['Document','Subject','Sender','Thread'],[source,email?.mail?.subject||'',contact,thread]],Evidence:findings.fields}} label="Export findings"/></>}
 <div className="iqGrid">{([['Enquiry number',id,number,5],['Customer for new draft',client,customer,120],['Project for new draft',project,title,120],['Review sender',contact,from,160],['Thread reference',thread,reference,160],['Suggested deadline',due,date,10]] as const).map(([label,v,change,max])=><label key={label}>{label}<input type={label==='Suggested deadline'?'date':'text'} value={v} maxLength={max} onChange={e=>{change(e.target.value);check(false)}}/></label>)}</div>
 {(match||duplicate.length>0||conflict)&&<Hint>Check the match. {match&&'Existing enquiry '+id+'. '} {duplicate.length>0&&'Thread already on '+duplicate.map(x=>x.number).join(', ')+'. '} {conflict&&'Conflicting number or thread. Current enquiry protected.'}</Hint>}
 <details data-iq="wb-source" open><summary>Source text and schedule review</summary>
 <p>Keep the schedule header and rows for import. Correct any OCR mistakes, including decimal points and signs. Review units before using an annexure, a technical sheet or the SupportIQ template.</p>
 <textarea rows={7} aria-label="Extracted source text" value={table} onChange={e=>{paste(e.target.value);review(undefined);check(false)}}/>
 <div className="iqTools"><button className="iqBtn" onClick={()=>{
  try{const meta={number:j.number,client:j.client,project:j.project}
   const candidate=proposal(table,meta)
   review({rows:normalized(candidate),diff:reconcile(j,candidateTable(table))});check(false);report('')
  }catch(e){report(message(e))}
 }}>Check schedule against {j.number}</button>
 <button className="iqBtn" onClick={()=>{paste(candidateTable(doc.text));review(undefined);check(false)}}>Restore extracted text</button></div>
 {tableReview&&<><Rows rows={tableReview.rows} limit={4}/><p>{tableReview.diff.length-1} differences from the active enquiry.</p>
 {tableReview.diff.length>1&&<Rows rows={tableReview.diff} limit={5}/>}
 <Export run={run} title={j.number+'-extracted-draft'} pages={{Schedule:tableReview.rows,Differences:tableReview.diff}} label="Export reviewed table"/></>}
 </details>
 <label className="iqCheck"><input type="checkbox" checked={ack} onChange={e=>check(e.target.checked)}/>I checked the source, sender, deadline and proposed data. Keep engineering review open.</label>
 <div className="iqTools"><button className="iqBtn" disabled={!edit||conflict||!ack} onClick={()=>{
  update({due:due||j.due,process:{...meta.process,contact:contact||j.process.contact,thread:thread||j.process.thread},attachments:[...new Set([...j.attachments,source])]});check(false)
 }}>Apply correspondence to {j.number}</button>
 <button className="iqBtn iqGo" disabled={!ack||!tableReview||!!match||!!duplicate.length||store.jobs.length>=25||!id||!client.trim()||!project.trim()||!(/^\d{5}$/).test(id)} onClick={()=>run(()=>{
  const draft=proposal(table,{...meta,process:undefined,attachments:[source],questions:[{ask:'Confirm extracted schedule, units and source revision with Engineering.',reply:''}]})
  draft.process={...draft.process,contact,thread,sourceRef:source}
  estimate(draft,store.tables);create(draft)
 })}>Create reviewed draft</button></div></>}
 </>
}
