import {Intake,Operations,Queue,ReleasePanel} from './IQControls'
import IQDesk from './IQWorkbench'
import {priceRestrictions} from './iqProjectPack'
import {releaseChecks,phsHolds} from './iqProcess'
import {useMemo,useState,useEffect,type ReactNode} from 'react'
import {Archive,BriefcaseBusiness,Check,CircleAlert,ClipboardCheck,CloudOff,Download,FileDown,FolderOpen,PackageCheck,Plus,RotateCcw,Settings2,ShieldCheck,Table2,Upload,X} from 'lucide-react'
import {actions,advance,estimate,extras,parsePackage,phases,requiredRole,reviseIQ,round,validateJob,type Job,type Line,type Workspace} from './supportIQ'
import {columns,example,extractFile,fromText,issuePack,saveIQ,sheets} from './iqFiles'
import {rates} from './iqCost'
import {toCSV} from './register'
import {demoId} from './demo'
import type {Design} from './drawing'
import './supportIQ.css'
import IQImport from './IQImport'
import IQTour,{tourJob} from './IQTour'
import {IQTraining} from './IQTrainingDashboard'
import {ReturnEnquiry} from './IQInbox'
import {CloudPanel,type Team} from './IQWorkspace'
import {currentReply} from './iqCase'
const steps=['Enquiry','Engineering','Costing','Offer','Orders']
const symbols=[FolderOpen,Settings2,Table2,ClipboardCheck,PackageCheck]
const stages=[0,1,2,4,5]
const currency=(n:number)=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})
const fmt=(n?:number)=>n==null?'—':round(n).toLocaleString('en-IN',{maximumFractionDigits:2})
const key='phs.supportiq.demo.1.'+demoId
const defaultJob=()=>validateJob({number:'90001',project:'Steam line supports',client:'Sample engineering',finish:'Primer and finish coat per project spec',source:'Illustrative training data',reserve:15,margin:10,lines:[
 {tag:'DEMO-01',hot:1800,qty:2,travel:3.737,dn:80,ins:50,span:400,mount:'F1',kind:'Variable',temp:155,rto:304,pad:16,plate:10,allowance:15,tare:3.4},
 {tag:'DEMO-02',hot:5000,qty:1,travel:-17,dn:100,ins:20,span:1400,mount:'B',kind:'Variable',temp:140,tare:6},
 {tag:'DEMO-03',hot:3000,qty:2,travel:0,dn:100,ins:10,span:1900,mount:'RIGID',kind:'Rigid',temp:100},
 {tag:'DEMO-04',hot:6000,qty:1,travel:63,dn:150,ins:25,span:1200,mount:'H1',kind:'Constant',temp:200,tare:9}]})
function initial():Workspace{
 try{const data=sessionStorage.getItem(key);if(data)return parsePackage(JSON.parse(data),true)}catch{}
 return {format:'phs-supportiq-1',jobs:[defaultJob()]}
}
function Input({label,value,change,type,off,step,placeholder}:{label:string,value:any,change:(v:any)=>void,type?:string,off?:boolean,step?:number,placeholder?:string}){
 const numeric=typeof value==='number'
 return <label>{label}<input key={String(value)} aria-label={label} disabled={off} type={type||(numeric?'number':'text')} step={step||'any'} defaultValue={value} placeholder={placeholder} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{const el=e.currentTarget,v=numeric?Number(el.value):el.value.trim()
 if((numeric&&!el.value)||!el.validity.valid){el.value=String(value);return}
 if(v!==value){change(v);el.value=String(value)}
 }}/></label>
}
function Alert({children}:{children:ReactNode}){return <div className="iqAlert"><CircleAlert size={17}/><span>{children}</span></div>}
function Bar({title,children}:{title:string,children?:ReactNode}){return <div className="iqBar"><h2>{title}</h2>{children}</div>}
export default function SupportIQ({open,team}:{team?:Team,open?:(d:Design,cad:boolean)=>void}){
 const [startState]=useState<Workspace>(()=>team?team.snap.store??{format:'phs-supportiq-1',jobs:[defaultJob()]}:initial())
 const [store,setStore]=useState(startState),[number,setNumber]=useState(()=>team?team.job||tourJob(team):sessionStorage.getItem(key+'.number')||'')
 const dirty=!!team&&store!==startState,locked=!!team?.locked
 useEffect(()=>{
  if(!dirty)return
  function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=''}
  function leave(e:Event){if(!window.confirm('Discard unsaved changes to this cloud draft?'))e.preventDefault()}
  window.addEventListener('beforeunload',warn);window.addEventListener('phs-leave',leave)
  return()=>{window.removeEventListener('beforeunload',warn);window.removeEventListener('phs-leave',leave)}
 },[dirty])
 const jobs=store.jobs,j=jobs.find(d=>d.number===number)||jobs[0]
 const [step,show]=useState(0),[line,setLine]=useState(0),[query,search]=useState(''),[only,filter]=useState(false)
 const [notice,say]=useState(''),[busy,wait]=useState(false),[modal,dialog]=useState(''),[reason,write]=useState(''),[ack,accept]=useState(false),[role,as]=useState('')
 const [source,paste]=useState(''),[file,fileName]=useState(''),[question,ask]=useState('')
 const [meta,edit]=useState({client:'New account',project:'New enquiry',number:''})
 const [pending,stage]=useState<Workspace>()
 const q=useMemo(()=>estimate(j,store.tables),[j,store.tables])
 const route=team?(team.snap.managerLimit>0&&q.sale<team.snap.managerLimit?'Sales Manager':'Director'):q.route
 const p=j.phase,review=team?(p===3?route:p<8?'Engineering':''):requiredRole(j,q),a=q.rows[line]||q.rows[0],l=j.lines[line]||j.lines[0]
 useEffect(()=>{if(team)return;try{sessionStorage.setItem(key,JSON.stringify(store));sessionStorage.setItem(key+'.number',j.number)}catch{say('Browser storage is full. Save a local file before leaving.')}},[store,j.number])
 function run(fn:()=>void){try{fn()}catch(e){say(e instanceof Error?e.message.slice(0,330):'Review the data and try again.')}}
 function close(){dialog('');write('');accept(false);say('');stage(undefined)}
 function switchTo(id:string){setNumber(id);setLine(0);show(0);search('');filter(false);close()}
 function save(candidate:Job){
  const checked=validateJob(candidate)
  const affected=estimate(checked,store.tables).rows
  for(const [i,l] of checked.lines.entries())if(l.reply&&(!currentReply(checked,l)||Object.hasOwn(checked.override,affected[i].key)))delete l.reply
  setStore(old=>({...old,jobs:old.jobs.map(x=>x.number===j.number?checked:x)}))
 }
 function update(patch:Partial<Job>,at=1){
  if(locked)return say('The current cloud copy is read only.')
  if(p>at)return say('Open a revision to change this record.')
  run(()=>{
   const next={...j,...patch}
   const removed=j.lines.some((l,i)=>{
    const other=next.lines.find(x=>x.uid===l.uid)
    return currentReply(j,l)&&(!other||!currentReply(next,other)||Object.hasOwn(next.override,q.rows[i].key))
   })
   save(next);say(removed?'Affected demo approvals cleared. Recheck the drawing and cost holds before proceeding.':'')
  })
 }
 function lineEdit(patch:Partial<Line>,cost=false){
  const updated={...l,...patch,reply:undefined,...cost||('pick' in patch)||('note' in patch)?{}:{edited:true,pick:''}}
  update({lines:j.lines.map(v=>v===l?updated:v)},cost?2:1)
 }
 const [deskHint,focusDesk]=useState<{panel:number,job:string}>()
 const controls={j,q,team,dirty,save,update}
 const rateLock=!!store.desk?.applications.some(a=>a.job===j.number)||j.events.some(e=>e.kind==='Rate approval'&&e.rev===j.rev)
 const holds=releaseChecks(j,q)
 const spec=(k:keyof Line['spec'],title:string)=><Input key={k+l.uid} label={title} value={l.spec[k]} off={locked||p>1} change={v=>lineEdit({spec:{...l.spec,[k]:v}})}/>
 function duplicate(){
  let n=j.lines.length+1
  while(j.lines.some(x=>x.tag.toUpperCase()==='NEW-'+n))n++
  const {evidence,reply,legacy,costs,control,...copy}=l
  update({lines:[...j.lines,{...copy,uid:crypto.randomUUID(),tag:'NEW-'+n,refSize:'',refRate:0,pick:'',note:'',edited:true,origin:'Copied for review'}]})
  setLine(j.lines.length);filter(false);search('')
 }
 function field(k:keyof Job,label:string,at=1,type?:string){return <Input key={k} label={label} value={j[k]} off={locked||p>at} type={type} change={v=>update({[k]:v},at)}/>}
 function datum(k:keyof Line,label:string){return <Input key={l.tag+k} label={label} value={l[k]} off={locked||p>1} change={v=>lineEdit({[k]:v})}/>}
 const saveCopy=()=>saveIQ('PHS-private-demo.json',JSON.stringify(store))
 function start(){
  const next=Math.max(10000,...jobs.map(x=>+x.number+1))
  edit({client:'',project:'',number:String(next)});paste('');fileName('');say('');dialog('new')
 }
 async function load(f?:File){
  if(!f)return
  say('');wait(true)
  try{
   if(/\.json$/i.test(f.name)){
    if(f.size>5e6)throw Error('Use a demo package under 5 MB.')
    const data=parsePackage(JSON.parse(await f.text()))
    data.jobs.forEach(job=>estimate(job,data.tables))
    stage(data);dialog('load')
   }else{const t=await extractFile(f);fileName(f.name);paste(t);if(!t.trim()||/^Page \d+\s*$/.test(t))say('Image-only document. Transcribe the table or load an Excel schedule.')}
  }catch(e){say('Import stopped. '+(e as Error).message.slice(0,320))}
  finally{wait(false)}
 }
 function next(){
  say('');as('');write('');accept(false);dialog('advance')
 }
 function proceed(){
  if(team){
   void team.run({action:modal==='revise'?'revise':p===4?'rehearse':'advance',job:j.number,reason,accept:ack},j.number).catch(e=>say(e.message))
   return
  }
  run(()=>{
   const revised=modal==='revise'
   const updated=revised?reviseIQ(j,store.tables,reason):advance(j,store.tables,role,reason,ack,p===4)
   save(updated);close()
   show(updated.phase===1?1:updated.phase<4?2:updated.phase===4?3:4)
   say(revised?'New revision opened. Prior approvals have been cleared.':phases[updated.phase]+' in the demo.')
  })
 }
 async function download(internal:boolean){
  wait(true);say('')
  try{saveIQ('DEMO-'+j.number+'-R'+j.rev+(internal?'-Internal':'-Offer')+'.zip',await issuePack(j,q,internal,true));say('Package generated locally. All documents are for training only.')}
  catch(e){say((e as Error).message)}
  finally{wait(false)}
 }
 const toolbar=<>{team&&<IQTraining team={team}/>}<IQTour focusDesk={focusDesk} team={team} jobs={jobs} job={j} route={route==='Director'?'Director':'Sales Manager'} dirty={dirty} modal={!!modal} tab={step} show={show} choose={switchTo}/><button className="iqBtn" onClick={saveCopy}><Download/>Save file</button>
 {!locked&&!team?.snap.version&&<label className="iqBtn"><FolderOpen/>Open demo file<input type="file" hidden accept=".json" onChange={e=>{void load(e.target.files?.[0]);e.target.value=''}}/></label>}
 <IQImport store={store} team={team} dirty={dirty} commit={(next,msg)=>{setStore(next);say(msg);show(1);filter(false);search('');setLine(0)}}/>
 {!locked&&<button className="iqBtn iqGo" onClick={start}><Plus/>New enquiry</button>}</>
 const status=notice||busy?<div role="status" className="iqNotice">{busy?'Processing locally…':notice}<button aria-label="Dismiss" onClick={()=>say('')}><X size={16}/></button></div>:null
 const tabs=<div className="iqStages" role="navigation" aria-label="Enquiry stages">{steps.map((name,i)=>{
  const Icon=symbols[i],done=p>=[1,2,4,5,8][i]
  return <button key={name} aria-current={i===step?'step':undefined} onClick={()=>{show(i);say('')}}><Icon size={18}/>{name}{done?<Check size={15}/>:null}</button>
 })}</div>
 return <main className="iq">
 <div className="iqTop"><div><div className="iqBrand"><BriefcaseBusiness size={23}/>SupportIQ</div><p>{team?'Private demo cloud · Email and WhatsApp previews in Notifications.':<><CloudOff size={14}/> Browser-only rehearsal. <a href="#supportiq/cloud">Sign in to cloud</a></>} No live orders or catalog changes.</p></div><div className="iqTools">{toolbar}</div></div>
 {team&&<CloudPanel team={team} store={store} dirty={dirty} job={j.number}/>}
 <div className="iqHero"><div><div className="iqLabel">Enquiry register</div>
 <select aria-label="Active enquiry" value={j.number} onChange={e=>switchTo(e.target.value)}>{jobs.map(job=><option key={job.number} value={job.number}>{job.number} · {job.project}</option>)}</select>
 <div className="iqMeta">{j.client} &nbsp; / &nbsp; Rev {j.rev} &nbsp; / &nbsp; {j.area}</div></div>
 <div className="iqFigures">{[['Lines',q.rows.length],['Supports',q.quantity],['Held drawings',q.held],['Held prices',q.rows.filter(r=>r.priceHold).length],['Demo offer',currency(q.sale)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div></div>
 {tabs}
 {j.customerItems&&priceRestrictions(j,q).unresolved&&<Alert>Customer item references need confirmation. The demo estimate includes provisional amounts. Customer draft totals are held. Open Enquiry workbench → Tender pack → Item cross-check.</Alert>}
 {q.rows.some(row=>row.reply)&&<Alert>{phsHolds(j,q).length} PHS decisions remain on hold. The figures above include simulated approvals only. See Offer for the outstanding tags.</Alert>}
 <div className="iqAction"><span><b>{phases[p]}</b> {review&&<> · Next review by {review}</>}</span><div className="iqTools">
 {!locked&&p>=2&&<button className="iqBtn" disabled={dirty} onClick={()=>{close();dialog('revise')}}><RotateCcw/>{p>=6?'Amend order':'New revision'}</button>}
 {p<8&&(!team||(!team.readonly&&!team.snap.pending&&!!team.snap.version&&team.snap.role===review))&&<button className="iqBtn iqGo" disabled={dirty} onClick={next}>{team&&p===2?'Submit costing to '+route:actions[p]}</button>}
 {team&&team.snap.role===route&&p===3&&!team.readonly&&!team.snap.pending&&<ReturnEnquiry team={team} job={j.number} key={j.number}/>}</div></div>
 {!modal&&status}
 <IQDesk hint={deskHint} key={j.number} {...controls} store={store} choose={switchTo} commit={setStore}
 create={draft=>{if(locked||jobs.some(x=>x.number===draft.number))throw Error('Use a new number in an editable Engineering workspace.')
 setStore({...store,jobs:[...jobs,draft]});switchTo(draft.number);say('Draft added. Confirm the schedule and answer the engineering query before review.')}}/>
 {step===0&&<>
 <Queue jobs={jobs} choose={switchTo}/>
 <Intake key={j.number} {...controls}/>
 <div className="iqColumns"><section data-iq="details"><Bar title="Enquiry details"><span className="iqPill">{j.source}</span></Bar>
 <div className="iqGrid">{field('client','Customer')}{field('project','Project')}{field('due','Response due',1,'date')}{field('owner','Assigned to')}
 <label>Route<select disabled={locked||p>1} value={j.area} onChange={e=>update({area:e.target.value as Job['area']})}><option>Domestic</option><option>Export</option></select></label>
 {field('finish','Paint specification')}</div>
 <div className="iqTools"><button className="iqBtn" onClick={()=>saveIQ(j.number+'-acknowledgement.txt','DEMO ONLY / Enquiry '+j.number+' R'+j.rev+'\nReceipt acknowledged for '+j.project+'. '+q.quantity+' supports. Due '+j.due+'. Assigned to '+j.owner+'.\n'+j.questions.map(v=>v.ask+' / '+(v.reply||'Awaiting clarification')).join('\n'))}><FileDown/>Acknowledgement</button>
 <label className="iqBtn"><Plus/>Register document<input type="file" hidden disabled={locked||p>1} onChange={e=>{const f=e.target.files?.[0];if(f)update({attachments:[...j.attachments,f.name]});e.target.value=''}}/></label></div>
 {j.attachments.map((n,i)=><p key={i}>Document {i+1} · {n} (local reference only)</p>)}
 </section>
 <section data-iq="queries"><Bar title="Customer clarifications"/><p>Record missing requirements or conflicting loads. Unanswered requests block engineering review.</p>
 <div className="iqTools"><input aria-label="Question" placeholder="Question for customer" value={question} maxLength={120} disabled={locked||p>1} onChange={e=>ask(e.target.value)}/><button className="iqBtn" disabled={locked||p>1||!question.trim()} onClick={()=>{update({questions:[...j.questions,{ask:question.trim(),reply:''}]});ask('')}}>Add query</button></div>
 {j.questions.map((v,i)=><Input key={i} label={v.ask} value={v.reply} off={locked||p>1} placeholder="Record customer response" change={reply=>update({questions:j.questions.map((r,k)=>i===k?{...r,reply}:r)})}/>)}
 {team?<p>Save edited enquiries before submitting Excel. Only Engineering can edit the cloud draft. The assigned commercial reviewer checks prices. Downloaded JSON files restart without approvals.</p>:<p>Use <b>Open demo file</b> to load the three private cases. Save a file before closing the tab. Imported files always restart at intake. Excel approvals stay in this tab. Reapprove them after opening a saved file.</p>}</section></div>
 <section><Bar title="Enquiry register">{!team&&<button className="iqBtn" onClick={()=>dialog('clear')}>Clear session</button>}</Bar>
 <div className="iqScroll"><table><thead><tr>{['Enquiry','Customer','Project','Owner','Due','Lines','Revision','Stage'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
 {jobs.map(x=><tr key={x.number} className={x===j?'iqOn':''}><td><button onClick={()=>switchTo(x.number)}>{x.number}</button></td><td>{x.client}</td><td>{x.project}</td><td>{x.owner}</td><td>{x.due||'Set deadline'}</td><td>{x.lines.length}</td><td>{x.rev}</td><td>{phases[x.phase]}</td></tr>)}</tbody></table></div></section></>}
 {[0,2,4].includes(step)&&<Operations key={j.number+'-'+step} {...controls}/>}
 {step===1&&<>
 <section data-iq="rules"><Bar title="Project rules"><button className="iqBtn" onClick={()=>saveIQ('DEMO-review.csv',toCSV(sheets(j,q).Deviations))}>Deviation log</button></Bar>
 <div className="iqGrid four">{field('reserve','Reserve per end (mm)')}{field('margin','Load margin each side (%)')}{field('variation','Max variation (%)')}
 <label className="iqCheck"><input type="checkbox" checked={j.includeTare} disabled={locked||p>1} onChange={e=>update({includeTare:e.target.checked})}/>Add accessory mass</label></div>
 <p>Travel is signed, positive upwards. Both spring positions must stay inside the working chart with the requested margins. Confirm customer-specific rules, mass and hydrotest conditions.</p></section>
 <div className="iqWorkspace"><section data-iq="schedule"><Bar title="Support schedule"><span className="iqPill">{q.issues} for review</span></Bar>
 <div className="iqTools"><input aria-label="Search tags" placeholder="Search tags or sizes" value={query} onChange={e=>search(e.target.value)}/><label className="iqCheck"><input type="checkbox" checked={only} onChange={e=>filter(e.target.checked)}/>Held only</label></div>
 <div className="iqScroll iqTall"><table><thead><tr>{['Tag','Qty','PHS record','Proposed','Cold N','Status'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{q.rows.map((r,i)=>{
 if((only&&r.design&&!r.priceHold)||!(r.l.tag+' '+r.code+' '+r.l.refSize).toLowerCase().includes(query.toLowerCase()))return null
 return <tr className={a===r?'iqOn':''} key={r.l.tag} onClick={()=>setLine(i)}><td><button>{r.l.tag}</button></td><td>{r.l.qty}</td><td>{r.l.refSize||'—'}</td><td>{r.code||'—'}</td><td>{r.choice?.k?fmt(r.choice.cold):'—'}</td><td><span className={'iqPill '+(!r.design?'iqHold':'')}>{!r.design?'Hold':r.priceHold?'Price hold':r.issues.length?'Review':'Screened'}</span></td></tr>})}</tbody></table></div>
 <p>{q.held} held lines stay in the estimate as references. {q.rows.filter(r=>r.fitHold).length} have mounting height holds. No automatic drawings are issued for them.</p>
 </section>
 <section data-iq="line"><Bar title={l.tag}><span className="iqPill">{l.kind} · {l.mount}</span></Bar><p>{l.origin}</p>
 <details><summary>Edit or copy this line</summary><div className="iqGrid">
 {datum('tag','Tag')}<label>Type<select value={l.kind} disabled={locked||p>1} onChange={e=>lineEdit({kind:e.target.value as Line['kind']})}>{['Variable','Constant','Rigid','Special'].map(k=><option key={k}>{k}</option>)}</select></label>
 {datum('mount','Mounting code')}{datum('rod','Rod')}{datum('clamp','Clamp')}</div>
 <p>Special types require a factory quotation. Copied and changed rows require review.</p>
 <div className="iqTools"><button className="iqBtn" disabled={locked||p>1||j.lines.length>=250} onClick={duplicate}>Copy line</button>
 <button className="iqBtn" disabled={locked||p>1||j.lines.length<=1} onClick={()=>{if(confirm('Remove '+l.tag+' from this demo revision?')){update({lines:j.lines.filter(v=>v!==l)});setLine(0)}}}>Remove line</button></div></details>
 {a.reply&&<Alert>Approved demo return {a.reply.id} · {a.reply.summary} · {a.reply.approver}. The fields below show the original enquiry. Editing this line clears its approval.</Alert>}
 {a.evidence&&<p><b>Source check</b> · {a.evidence.ref}</p>}
 {a.resolved&&<Alert>Reconciled for preliminary layout only. Customer confirmation remains open.</Alert>}
 {a.foot&&<Alert>Foot-mounted unit only. Site stool and its foundation are outside this drawing.</Alert>}
 <div className="iqGrid">{datum('hot','Operating load (N)')}{datum('travel','Travel (mm)')}{datum('tare','Ancillary mass (kg)')}{datum('span','Assembly length (mm)')}{datum('hydro','Hydro input (N)')}{datum('qty','Quantity')}</div>
 <details><summary>Pipe, motion and mounting inputs</summary><div className="iqGrid">{datum('dn','DN')}{datum('temp','Temperature (°C)')}{datum('ins','Insulation (mm)')}{datum('x','X travel (mm)')}{datum('z','Z travel (mm)')}{datum('mount','Mount')}{datum('rto','RTO height (mm)')}{datum('pad','Pad (mm)')}{datum('plate','Plate (mm)')}{datum('allowance','Allowance (mm)')}{datum('clientRate','Client N/mm')}{datum('cold','Client cold N')}</div></details>
 <label>Selection<select disabled={locked||p>1} value={l.pick} onChange={e=>lineEdit({pick:e.target.value})}><option value="">Automatic · {a.best?.m.code||'Hold'}</option>{a.candidates.map(c=><option key={c.m.code} value={c.m.code}>{c.m.code} {c.passes?'':'· fails reserve'}</option>)}</select></label>
 <div className="iqFacts"><span>Checked hot <b>{fmt(a.gross)} N</b></span><span>Rate <b>{fmt(a.choice?.k||undefined)} N/mm</b></span><span>Upper / lower <b>{a.choice?.k?fmt(a.choice.upper)+' / '+fmt(a.choice.lower)+' mm':'—'}</b></span><span>Rod angle <b>{a.foot?'N/A':fmt(a.angle)+'°'}</b></span><span>Hydro {a.l.hydro?'input':'scenario ×2'} <b>{fmt(a.testLoad)} N</b></span><span>Stack / balance <b>{fmt(a.stack)} / {fmt(a.gap)} mm</b></span></div>
 <p>{a.cl} · Slider {a.slider} · Reference {a.l.clamp||'unspecified'} {a.l.rod}</p>
 <details><summary>Materials, offset and client deviations</summary>
 <p>{a.geometry.grades.join(' or ')||'Confirm the mounting and material specification.'} · Guidance only</p>
 <p>{a.geometry.offset!=null?'4° offset limit '+fmt(a.geometry.offset)+' mm · Resultant '+fmt(a.geometry.movement)+' mm. Verify direction and clearance.':a.geometry.pedestal?'Pedestal review required. Confirm dimensions.':'Verify mounting dimensions.'}</p>
 {a.alternative&&<p>Review constant alternative {a.alternative.code}. An alternative requires a new mounting and cost check.</p>}
 <div className="iqGrid">{spec('material','Pipe material')}{spec('arrangement','Mounting drawing and revision')}{spec('axialLimit','X axial limit (mm)')}{spec('lateralLimit','Z lateral limit (mm)')}
 <label>Requested clamp<select disabled={locked||p>1} value={l.spec.option} onChange={e=>lineEdit({spec:{...l.spec,option:e.target.value}})}><option value="">Project review</option>{Array.from(new Set([...a.geometry.grades,'A516 Gr.70','SS304','SS316','A387 Gr.91','IS 2062 / A193 B7 and A194 2H',l.spec.option].filter(Boolean))).map(v=><option key={v}>{v}</option>)}</select></label>
 {spec('bolt','Requested bolting')}<label>Optional bearing<select disabled={locked||p>1} value={l.spec.bearing} onChange={e=>lineEdit({spec:{...l.spec,bearing:e.target.value as Line['spec']['bearing']}})}>{['Standard','Spherical seat','Stainless roller','Spherical seat and roller'].map(v=><option key={v}>{v}</option>)}</select></label>
 {spec('document','Client document')}{spec('clause','Clause')}{spec('alternative','Offered alternative')}{spec('factory','Factory query reference')}</div>
 <p>Requests are recorded for quotation and do not substitute unapproved parts in the BOM.</p>
 <button className="iqBtn" disabled={locked||p>1||j.lines.length<2} onClick={()=>{
 if(confirm('Copy pipe material and movement limits to other lines of this type? Changed lines will require new reviews.')){
 const {material,axialLimit,lateralLimit}=l.spec
 update({lines:j.lines.map(x=>x===l||x.kind!==l.kind?x:{...x,spec:{...x.spec,material,axialLimit,lateralLimit},reply:undefined})})
 }
 }}>Fill down project inputs for this type</button></details>
 {a.issues.length>0&&<Alert>{a.issues.join(' ')}</Alert>}
 {datum('note','Disposition or override reason')}
 {a.parts.length>0&&<><details><summary>BOM · {a.parts.length} items</summary>{a.parts.map((b,i)=><p key={i}>{b.qty} × {b.code} · {b.item}</p>)}</details>
 {open?<div className="iqTools">{['Draw','CAD'].map((n,i)=><button key={n} className="iqBtn" onClick={()=>open(a.design!,!!i)}>PHS {n}</button>)}</div>:<p>{team?'Drawing exports are available in the offer. Catalog editing requires a separate staff account.':'Sign in as demo staff to open a drawing in Draw or CAD. Drawing exports are available in the offer.'}</p>}</>}
 </section></div></>}
 {step===2&&<>
 <div className="iqColumns">
 <section data-iq="estimate"><Bar title="Manufacturing estimate"/><div className="iqGrid">{rateLock?<p>Approved fallback card · {j.version}</p>:field('version','Rate card revision',2)}{field('factor','Manufacturing factor',2)}{team?<p>Cloud routing · {team.snap.managerLimit?'Director from '+currency(team.snap.managerLimit):'Director only until delegation is configured'}</p>:field('limit','Director threshold (INR)',2)}
 <label>Round unit price up to<select disabled={locked||p>1} value={j.process.roundTo} onChange={e=>update({process:{...j.process,roundTo:Number(e.target.value) as 5|10}})}><option value={10}>₹10</option><option value={5}>₹5</option></select></label>
 <label className="iqCheck"><input type="checkbox" disabled={locked||p>2} checked={j.stock} onChange={e=>update({stock:e.target.checked},2)}/>Test bar-stock weight</label></div>
 <details><summary>Fallback rates · INR per unit</summary><p>Illustrative component amounts for unpriced or modified assemblies. Archived prices take precedence.</p>
 <div className="iqGrid">{rates.map((v,i)=><Input key={v} label={v} value={j.rates[i]} off={locked||p>2||rateLock} change={n=>update({rates:j.rates.map((amt,k)=>k===i?n:amt)},2)}/>)}</div></details>
 <div className="iqGrid">{extras.map(k=>field(k,k.charAt(0).toUpperCase()+k.slice(1)+' (INR)',2))}</div></section>
 <section data-iq="summary"><Bar title="Offer summary"><span className="iqPill">{route}</span></Bar>
 {[['Manufacturing',q.mfg],['Separate charges',q.add],['Contribution before overhead',q.contribution],['Proposed selling price',q.sale]].map(([v,n])=><div key={v} className="iqSum"><span>{v}</span><b>{currency(+n)}</b></div>)}
 <p>{j.process.rateSource||'Unverified rate source'} · {j.process.effective||'Effective date pending'}. Factor 1.4 to 3.0 applies to manufacturing only. Unit prices round up to ₹{j.process.roundTo} before quantity. Packaging and other charges are added once. Factor and routing thresholds are simulated.</p>
 <Alert>{q.rows.filter(r=>r.priceHold).length} price holds in this estimate. {q.rows.filter(r=>r.origin.startsWith('Illustrative')).length} lines use illustrative rates. {q.rows.filter(r=>r.origin.startsWith('Repriced')).length} use provisional attachments. {q.rows.filter(r=>r.evidence?.bundle&&r.priceHold).length} archived bundles need an item breakdown. {q.rows.filter(r=>r.fitHold).length} mounting heights require review. Confirm the dated price master and load calculations before commercial use.</Alert></section></div>
 <div className="iqWorkspace"><section data-iq="costs"><Bar title="Line costs"/><div className="iqScroll iqTall"><table><thead><tr>{['Tag','Qty','Unit cost','Selling price','Cost basis'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{q.rows.map((r,i)=><tr key={r.l.tag} className={r===a?'iqOn':''} onClick={()=>setLine(i)}><td><button>{r.l.tag}</button></td><td>{r.l.qty}</td><td>{currency(r.unit)}</td><td>{currency(r.sale)}</td><td>{r.origin}</td></tr>)}</tbody></table></div></section>
 <section><Bar title={l.tag+' · '+a.key}/><p>{a.origin}</p>
 {a.reply&&<p>Excel {a.reply.id} · {a.reply.reference} · {a.reply.approver} · {a.reply.summary}</p>}
 {a.evidence&&<p><b>Source check</b> · {a.evidence.ref}</p>}
 {a.calc&&<p>Recalculated from the matching enquiry workbook. The starting component total matched its original control. {a.fitHold?'Confirm the new installed height before use.':'Calculated rod length '+fmt(a.calc.rodLength)+' mm. Confirm final cut length.'}</p>}
 {a.priceHold&&<Alert>Price on hold. {a.evidence?.bundle?'The archived allowance has no confirmed breakdown.':'Obtain an approved cost for the screened size and hardware.'}</Alert>}
 {l.kind!=='Rigid'&&<Input label="Spring cost for this size and mount (INR)" value={a.values[0]} off={locked||p>2} change={v=>update({override:{...j.override,[a.key]:v}},2)}/>}
 <Input label="Extra per unit (INR)" value={l.extra} off={locked||p>2} change={extra=>lineEdit({extra},true)}/>
 {a.values.map((v,i)=>v!==0&&<div key={i} className="iqSum"><span>{rates[i]}</span><b>{currency(v)}</b></div>)}
 <div className="iqSum"><b>Total for {l.qty}</b><b>{currency(a.cost)}</b></div></section></div></>}
 {(step===3||step===4)&&<ReleasePanel j={j} q={q}/>}
 {step===3&&<div className="iqColumns"><section data-iq="offer"><Bar title="Technical and commercial offer"/><p>Enquiry {j.number} · R{j.rev} · {j.client}</p>
 {field('terms','Commercial terms',2)}{field('inspectionPlan','Inspection and quality hold points')}
 <p>Finish · {j.finish}</p><p>Engineering · {j.basis||'Review pending'}</p><p>Commercial · {j.decision||'Approval pending'}</p>
 <Alert>All files carry a demo designation. No message or order is sent. Held drawings are omitted and exceptions are listed in the deviation log.</Alert>
 <div className="iqTools"><button className="iqBtn iqGo" disabled={busy||p<4} onClick={()=>download(false)}><Archive/>Training offer ZIP</button>
 <button className="iqBtn" disabled={busy||p<4} onClick={()=>download(true)}>Internal ZIP</button></div></section>
 <section><Bar title="Package contents"/>{Object.entries(sheets(j,q)).map(([name,rows])=><div key={name} className="iqSum"><span>{name==='Internal'?'Internal cost sheet · restricted':name}</span><b>{rows.length-1} rows</b></div>)}
 <p>{q.rows.filter(r=>r.priceHold).length} prices on hold. Demo totals include these amounts.</p>
 <p>Offer PDF, Excel, CSV and {q.rows.length-q.held} drawing sets with PDF, DXF, IFC and review data. The internal ZIP adds costs, approvals and handover.</p></section></div>}
 {step===4&&<div className="iqColumns"><section data-iq="order"><Bar title="Order and handover"/>{[['Purchase order',j.po],['Work order',j.wo],['Handover',j.handover]].map(([k,v])=><div key={k} className="iqSum"><span>{k}</span><b>{v||'Pending'}</b></div>)}
 <h3>Handover checklist</h3><p>Engineering · general arrangement drawings, held tags and deviations</p><p>Planning · spring schedule, quantities and lead times</p><p>Contracts · price changes and terms</p><p>Production · simulation only, no manufacturing release</p>
 <button className="iqBtn" onClick={()=>download(true)} disabled={busy||p<6}><FileDown/>Download handover</button></section>
 <section><Bar title="Negotiation and revisions"/>{j.history.length===0?<p>No prior versions. Use New revision for negotiations or Amend order after recording a PO.</p>:j.history.map(h=><details key={h.rev}><summary>R{h.rev} · {currency(h.total)} · {h.reason}</summary><p>{h.po} {h.wo}</p>{h.lines.map(x=><p key={x}>{x}</p>)}</details>)}
 <h3>Activity</h3>{[...j.log].reverse().map((x,i)=><p key={i}><b>{x.by} · R{x.rev}</b> &nbsp; {x.what}<br/>{new Date(x.at).toLocaleString()}</p>)}</section></div>}
 <div className="iqFoot"><ShieldCheck size={16}/> Demo workspace · No external issue or manufacturing release. Save changes before closing this tab.</div>
 {modal&&<div className="iqShade"><section role="dialog" aria-modal="true" aria-label="SupportIQ action" className="iqDialog">
 <Bar title={({new:'New enquiry',advance:actions[p],load:'Open private demo',revise:'Reopen for review',clear:'Clear this tab'})[modal]||'Review'}><button aria-label="Close" onClick={close}><X/></button></Bar>{status}
 {modal==='new'&&<>
 <div className="iqGrid">{(['number','project','client'] as const).map((k,i)=><Input key={k} value={meta[k]} label={['Enquiry number','Project name','Customer name'][i]} change={v=>edit(o=>({...o,[k]:v}))}/>)}</div>
 <div className="iqTools"><label className="iqBtn"><Upload/>Read document<input hidden type="file" accept=".pdf,.xlsx,.csv,.tsv,.txt,.dxf" onChange={e=>{void load(e.target.files?.[0]);e.target.value=''}}/></label>
 <button className="iqBtn" onClick={()=>saveIQ('SupportIQ-template.csv',toCSV(example))}>CSV template</button>
 <button className="iqBtn" onClick={()=>paste(toCSV(example))}>Example row</button></div>
 <p>Review extracted text before creating lines. Use the template or an Annexure A table. PDF and DXF text may need rearranging. Scans require manual input. No macros run.</p>
 <label>{file||'Schedule text'}<textarea rows={7} value={source} placeholder={columns.join(',')} onChange={e=>paste(e.target.value)}/></label>
 <button className="iqBtn iqGo" disabled={busy} onClick={()=>run(()=>{
 if(jobs.some(x=>x.number===meta.number))throw Error('Choose an unused five-digit number.')
 if(jobs.length>=25)throw Error('Save and clear this session before adding another enquiry.')
 const candidate=fromText(source,{...meta,source:file||'Manual entry',attachments:file?[file]:[]})
 estimate(candidate,store.tables);setStore({...store,jobs:[...jobs,candidate]});switchTo(candidate.number)
 })}>Create enquiry</button></>}
 {modal==='load'&&pending&&<><p>This will replace the session with {pending.jobs.length} enquiries. Approvals and order status restart at intake. {team?'Click Save to cloud after opening the package.':'No data is uploaded.'}</p>{pending.jobs.map(d=><div className="iqSum" key={d.number}><span>{d.number} · {d.project}</span><b>{d.lines.length} lines</b></div>)}
 <div className="iqTools"><button className="iqBtn" onClick={saveCopy}>Save current file</button><button className="iqBtn iqGo" onClick={()=>{setStore(pending);switchTo(pending.jobs[0].number)}}>Open enquiries</button></div></>}
 {modal==='clear'&&<><p>Remove this SupportIQ session and restore the training example. Save any work first.</p><button className="iqBtn iqGo" onClick={()=>{setStore({format:'phs-supportiq-1',jobs:[defaultJob()]});switchTo('90001')}}>Reset local demo</button></>}
 {modal==='revise'&&<><p>The current totals and order references will remain in history. Changes require a fresh engineering and price review.</p><label>Reason for revision<textarea aria-label="Reason for revision" value={reason} maxLength={400} onChange={e=>write(e.target.value)}/></label><button className="iqBtn iqGo" onClick={proceed}>Start revision</button></>}
 {modal==='advance'&&<><p>{j.number} · R{j.rev} · {q.quantity} supports · {currency(q.sale)}</p>
 {team?<p>Signed in as {team.email} · {team.snap.role} · This action will be saved in cloud history. {p===2?'The commercial reviewer will receive an in-app notification.':p===3?'Engineering will receive an in-app notification.':''}</p>:<label>Acting role (simulation)<select value={role} onChange={e=>as(e.target.value)}><option value="">Choose {review}</option>{['Sales','Engineering','Estimation','Sales Manager','Director','Planning','Operations'].map(r=><option key={r}>{r}</option>)}</select></label>}
 {p===0&&!j.due&&<Input label="Response deadline" type="date" value={j.due} change={due=>update({due})}/>}
 {p===1&&<Alert>{q.issues} lines have review notes. {q.held} drawings remain on hold. Consult the Engineering and deviation schedules. This action cannot release a held part.</Alert>}
 {p===3&&<Alert>{j.version} · {currency(q.mfg)} manufacturing plus {currency(q.add)} separate charges. Review all provisional costs and exceptions.</Alert>}
 {[1,3,5,6,7].includes(p)&&<label>{({1:'Engineering disposition',3:'Price approval reason',5:'Purchase order number',6:'Work order number',7:'Handover recipients and notes'} as Record<number,string>)[p]}<textarea rows={3} maxLength={400} value={reason} onChange={e=>write(e.target.value)}/></label>}
 {p===4&&<Alert>Rehearsal only. External release remains blocked. {holds.join(' · ')}</Alert>}
 {(p===1||p===3||p===4||p===5&&j.history.some(h=>h.po))&&<label className="iqCheck"><input type="checkbox" checked={ack} onChange={e=>accept(e.target.checked)}/>I reviewed the exceptions and accept this simulation only.</label>}
 <button className="iqBtn iqGo" disabled={(team?dirty:!role)||(p===4&&!ack)} onClick={proceed}>Confirm demo action</button></>}
 </section></div>}
 </main>
}
