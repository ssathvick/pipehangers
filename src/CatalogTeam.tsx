import {Help,type GuideTopic} from './Guide'
import Tour from './Tour'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,Archive,BookOpen,Box,Check,ChevronRight,Clock3,EyeOff,History,LogOut,PenTool,Plus,RefreshCw,RotateCcw,Search,ShieldCheck,Trash2,X} from 'lucide-react'
import {demoId,demoHref,workspaceFetch} from './demo'
import {checkSession,type Account} from './Account'
import {categories,books,names,pdf,type Book} from './catalog'
import {illustration as product,illustrations as products} from './illustrations'
import {editable,stateNames,initialEntries,verbs,bookLengths,type Entry,type State,type Action,type Proposal} from './listing'
import {fetchCatalog} from './publicCatalog'
import Engineering from './EngineeringRegister'
import {ClipboardCheck} from 'lucide-react'
import Viewer from './Viewer'
import './catalogTeam.css'

type Workspace={engineeringPending:number,items:Entry[],changes:Proposal[]}
type Tab='Engineering'|'Products'|'Pending review'|'History'
type Page={kind:'listing',item:Entry}|{kind:'change',change:Proposal}|{kind:'form',item?:Entry,action:Action,original?:Proposal}
function staffGuide(tab:Tab,page:Page|undefined,designer:boolean):GuideTopic{
 if(tab==='Engineering')return 'register'
 if(page?.kind==='form'||page?.kind==='change'){
  if(page.kind==='form'&&page.original)return 'return'
  if(page.kind==='change'){
   if(['returned','withdrawn'].includes(page.change.status))return 'return'
   if(!designer)return 'approve'
  }
  const action=page.kind==='form'?page.action:page.change.action
  return action==='add'?'add':action==='edit'?'edit':'visibility'
 }
 if(page?.kind==='listing'){
  if(page.item.visibility!=='published')return 'visibility'
  return designer?'edit':'approve'
 }
 if(tab==='History')return 'return'
 return tab==='Pending review'?'approve':'workspace'
}
const when=(time:number)=>new Date(time).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const states:State[]=['published','hidden','archived']
const outcomes={pending:'Pending review',approved:'Approved',returned:'Returned',withdrawn:'Withdrawn'}
function stateFor(action:Action,p:Entry):State{
 return action==='archive'?'archived':action==='hide'?'hidden':action==='restore'||action==='add'?'published':p.visibility
}
function Badge({value}:{value:State|Proposal['status']}){
 return <span className={'teamBadge '+value}>{({...stateNames,...outcomes})[value]}</span>
}
const actions=(p:Entry):Action[]=>p.visibility==='published'?['edit','hide','archive']:p.visibility==='hidden'?['edit','restore','archive']:['restore']
function Preview({item:p,stage}:{item:Entry,stage?:'Draft'|Proposal['status']}){
 return <aside className="teamPreview"><div className="teamModel"><Viewer p={p} small/></div>
  <div className="teamPreviewInfo">{stage==='Draft'?<span className="teamBadge">Draft preview</span>:<Badge value={stage??p.visibility}/>}
  {stage&&<small>{stage==='approved'?'Approved visibility':'Proposed visibility'} · {stateNames[p.visibility]}</small>}
  <small>{categories[p.cat]} · {p.code||p.id}</small>
  <h3>{p.name||'New product'}</h3><p>{p.description}</p><strong>{p.spec}</strong>
  {p.attributes.length>0&&<dl className="listingFacts">{p.attributes.map((a,i)=><div key={i}><dt>{a.label}</dt><dd>{a.value}</dd></div>)}</dl>}
  {p.hasReference&&<a target="_blank" rel="noreferrer" href={pdf(p.book,p.start)}><BookOpen size={16}/>{names[p.book]} · pp. {p.start}–{p.end}</a>}
  {p.custom&&<small>Illustration based on {product(p.model).name}. New entries are catalog listings only.</small>}</div>
 </aside>
}
const labels={id:'Product ID',code:'Product code',name:'Product name',visibility:'Visibility',cat:'Category',spec:'Key specification',description:'Description',model:'3D illustration',book:'Catalog reference',attributes:'Specifications'}
const values=(p:Entry)=>({id:p.id,code:p.code,name:p.name,visibility:stateNames[p.visibility],cat:categories[p.cat],spec:p.spec,description:p.description,model:product(p.model).name,book:p.hasReference?names[p.book]+' · '+p.start+'–'+p.end:'None',attributes:p.attributes.map(a=>a.label+' · '+a.value).join('\n')||'None'})
function Changes({before,after}:{before:Entry|null,after:Entry}){
 const a=before?values(before):null,b=values(after)
 const keys=(Object.keys(labels) as (keyof typeof labels)[]).filter(k=>a?.[k]!==b[k])
 return <div className="teamDiff"><div><b>Field</b>{a&&<b>Before</b>}<b>Proposed</b></div>
 {keys.map(k=><div key={k}><strong>{labels[k]}</strong>{a&&<span>{a[k]}</span>}<span>{b[k]}</span></div>)}</div>
}
const fresh:Entry={...initialEntries[0],custom:true,mode:-1,id:'',code:'',name:'',description:'',spec:'',hasReference:false,book:'B',start:1,end:1}
function ProposalForm({page,busy,submit,back}:{page:Extract<Page,{kind:'form'}>,busy:boolean,submit:(data:object)=>void,back:()=>void}){
 const {action,item,original}=page
 const writing=action==='add'||action==='edit'
 const [p,set]=useState<Entry>(original?.proposed??item??fresh),[reason,explain]=useState(original?.reason??'')
 const update=(patch:Partial<Entry>)=>set(old=>({...old,...patch}))
 const next={...p,visibility:stateFor(action,p)}
 function send(e:FormEvent){e.preventDefault();submit({action,id:p.id,base:item?.revision??0,reason,...(writing?{fields:editable(p)}:{})})}
 return <div className="teamColumns"><form className="teamPaper" onSubmit={send}>
  <h2>{verbs[action]} product</h2>
  {original?.feedback&&<p className="teamFeedback">Manager feedback · {original.feedback}</p>}
  {writing?<><p>Changes go to the product manager for approval.</p>
  <div className="teamFields">
   <label>Product ID<input required value={p.id} maxLength={32} disabled={action==='edit'} pattern="[A-Z]([A-Z0-9_]|-){0,31}" title="Start with a letter. Use letters, numbers, hyphens or underscores." placeholder="e.g. PHS-VS-01" onChange={e=>update({id:e.target.value.toUpperCase().trim()})}/></label>
   <label>Product code<input value={p.code} required maxLength={64} onChange={e=>update({code:e.target.value})}/></label>
   <label>Product name<input required maxLength={100} value={p.name} onChange={e=>update({name:e.target.value})}/></label>
   <label>Category<select value={p.cat} onChange={e=>update({cat:+e.target.value})}>{categories.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
  </div>
  <label>Key specification<input required maxLength={140} placeholder="Short summary for the catalog card" value={p.spec} onChange={e=>update({spec:e.target.value})}/></label>
  <label>Description<textarea required rows={4} maxLength={1600} value={p.description} onChange={e=>update({description:e.target.value})}/></label>
  <label>3D illustration<select value={p.model} disabled={!p.custom} onChange={e=>update({model:e.target.value,img:product(e.target.value).img})}>{products.map(m=><option key={m.id} value={m.id}>{m.id} · {m.name}</option>)}</select></label>
  <p>{p.custom?'Pick a representative model. Engineering selection and CAD insertion require validated component data.':'The engineering model, sizing tables and CAD geometry remain unchanged.'}</p>
  <label>Catalog reference<select value={p.hasReference?p.book:''} onChange={e=>update({book:(e.target.value||'B') as Book,hasReference:!!e.target.value,start:1,end:1})}>
  {p.custom&&<option value="">No linked PDF</option>}{books.map(b=><option key={b} value={b}>{names[b]} ({bookLengths[b]} pages)</option>)}</select></label>
  {p.hasReference&&<div className="teamFields">{(['start','end'] as const).map(k=><label key={k}>{k==='start'?'First page':'Last page'}<input type="number" required min={k==='start'?1:p.start} max={bookLengths[p.book]} value={p[k]||''} onChange={e=>update({[k]:+e.target.value})}/></label>)}</div>}
  <h3>Additional specifications</h3>
  {p.attributes.map((a,i)=><div className="teamAttribute" key={i}>{(['label','value'] as const).map(k=><input aria-label={'Specification '+(i+1)+' '+k} key={k} value={a[k]} required maxLength={k==='label'?60:180} placeholder={k==='label'?'Property':'Value and units'} onChange={e=>update({attributes:p.attributes.map((x,j)=>i===j?{...x,[k]:e.target.value}:x)})}/>)}
  <button type="button" className="icon" aria-label={'Remove specification '+(i+1)} onClick={()=>update({attributes:p.attributes.filter((_,j)=>j!==i)})}><Trash2/></button></div>)}
  <button type="button" className="authText" disabled={p.attributes.length>=20} onClick={()=>update({attributes:[...p.attributes,{label:'',value:''}]})}><Plus size={16}/>Add specification</button>
  </>:<><p>{action==='hide'?'Remove this listing from public results until it is published again.':action==='archive'?'Remove this listing from sale and keep its history and earlier drawings.': 'Make this listing publicly available again.'}</p><Changes before={item!} after={next}/></>}
  <label>Reason for change<textarea rows={2} required maxLength={600} placeholder="What should the manager check?" value={reason} onChange={e=>explain(e.target.value)}/></label>
  <div className="teamButtons"><button disabled={busy} className="primary">{busy?'Submitting…':'Submit for approval'}</button><button type="button" className="outline" disabled={busy} onClick={back}>Cancel</button></div>
 </form><Preview item={next} stage="Draft"/></div>
}

function Review({change:c,busy,designer,decide,rework}:{change:Proposal,busy:boolean,designer:boolean,decide:(d:string,n:string)=>void,rework?:()=>void}){
 const [comment,write]=useState(''),[confirm,ask]=useState(false)
 const pending=c.status==='pending'
 return <div className="teamColumns"><section className="teamPaper"><Badge value={c.status}/><h2>{verbs[c.action]} · {c.proposed.name}</h2>
 <p>{c.author} · {when(c.submitted_at)}</p>
 <div className="teamFeedback"><b>Reason for change</b><p>{c.reason}</p></div>
 <Changes before={c.previous} after={c.proposed}/>
 {pending?designer?<button className="outline" disabled={busy} onClick={()=>decide('withdrawn','')}>Withdraw proposal</button>:<>
 <label>Review comments<textarea rows={3} maxLength={600} placeholder="Required when returning a proposal" value={comment} onChange={e=>write(e.target.value)}/></label>
 {confirm?<div className="teamFeedback"><b>Confirm approval</b><p>{c.proposed.visibility==='published'?'This version will be visible to all visitors.':'This product will be unavailable in the public catalog.'}</p>
 <div className="teamButtons"><button disabled={busy} className="primary" onClick={()=>decide('approved',comment)}><Check size={17}/>Confirm approval</button><button disabled={busy} className="outline" onClick={()=>ask(false)}>Cancel</button></div></div>:
 <div className="teamButtons"><button disabled={busy} className="primary" onClick={()=>ask(true)}><Check size={18}/>Approve</button>
 <button className="outline" disabled={!comment.trim()||busy} onClick={()=>decide('returned',comment)}>Return for changes</button></div>}
 </>:<><p>{outcomes[c.status]} by {c.reviewer} · {when(c.reviewed_at!)}</p>{c.feedback&&<p className="teamFeedback">{c.feedback}</p>}{rework&&<button className="primary" onClick={rework}>Revise and resubmit</button>}</>}
 </section><Preview item={c.proposed} stage={c.status}/></div>
}

export default function CatalogTeam({account,engineering}:{account:Account,engineering:boolean}){
 const {role,scope,email}=account.user!,designer=role==='designer'
 const [workspace,set]=useState<Workspace>(),[page,open]=useState<Page>(),[tab,pick]=useState<Tab>(engineering?'Engineering':designer?'Products':'Pending review')
 const [query,search]=useState(''),[category,filter]=useState(-1),[visibility,show]=useState('all')
 const [error,fail]=useState(''),[notice,notify]=useState(''),[busy,wait]=useState(false),epoch=useRef(0)
 const [working,spin]=useState(false)
 async function request(path:string,data?:object){
  const res=await workspaceFetch('/api/catalog/'+path,{method:data?'POST':'GET',cache:'no-store',signal:AbortSignal.timeout(18000),headers:{'X-PHS-Editor':scope,'X-PHS-Project':'1','Content-Type':'application/json'},body:data?JSON.stringify(data):undefined})
  if([401,403,412].includes(res.status))checkSession()
  const r=await res.json()
  if(!res.ok)throw Error(r.error||'Unable to load the catalog.')
  return r
 }
 async function refresh(){
  if(!role)return
  const n=++epoch.current
  spin(true)
  try{
   const result=await request('manage')
   if(n===epoch.current){set(result);fail('')}
  }catch(e){if(n===epoch.current)fail((e as Error).message)}
  finally{if(n===epoch.current)spin(false)}
 }
 useEffect(()=>{void refresh()},[role])
 useEffect(()=>{
  if(page||busy)return
  const update=()=>{if(!document.hidden)void refresh()}
  window.addEventListener('focus',update);const timer=setInterval(update,20000)
  return()=>{window.removeEventListener('focus',update);clearInterval(timer)}
 },[page,busy])
 function go(next?:Page){open(next);fail('');notify('');window.scrollTo(0,0)}
 useEffect(()=>{if(engineering){pick('Engineering');open(undefined)}else if(tab==='Engineering')pick(designer?'Products':'Pending review')},[engineering])
 function changeTab(t:Tab){if(t==='Engineering'||engineering)location.hash=t==='Engineering'?'manage/engineering':'manage';pick(t);search('');filter(-1);show('all');go()}
 async function save(data:object,id?:string,outcome?:string){
  if(busy)return
  wait(true);fail('')
  try{
   await request('changes'+(id?'/'+id:''),data)
   changeTab(id?'History':'Pending review')
   notify(!id?'Submitted for manager approval. The public catalog is unchanged.':outcome==='approved'?'Approved. The catalog has been updated.':outcome==='returned'?'Returned to the designer with your comments.':'Proposal withdrawn.')
   await Promise.all([refresh(),fetchCatalog()])
  }catch(e){fail((e as Error).message);window.scrollTo(0,0)}
  finally{wait(false)}
 }
 if(!role)return <main className="wrap inside"><h1>Catalog staff only</h1><Help topic="workspace"/><p>Use your product designer or product manager account to continue.</p><div className="buttons"><a className="primary" href="#projects">My projects</a><button className="outline" onClick={account.leave}>Sign out</button></div></main>
 const pending=workspace?.changes.filter(c=>c.status==='pending')||[]
 const hit=(p:Entry)=>[p.name,p.id,p.code,p.spec,categories[p.cat]].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&(category<0||category===p.cat)
 const records=workspace?.items.filter(p=>hit(p)&&(visibility==='all'||visibility===p.visibility))||[]
 const rows=workspace?.changes.filter(c=>(tab==='History'?c.status!=='pending':c.status==='pending')&&hit(c.proposed))||[]
 const tabs:Tab[]=['Products','Pending review','History','Engineering']
 const chosen=page?.kind==='listing'?page.item:null
 const waiting=chosen&&pending.find(c=>c.product_id===chosen.id)
 const ticket=page?.kind==='change'?page.change:null
 const original=workspace?.items.find(p=>p.id===ticket?.product_id)
 const revise=ticket&&designer&&['returned','withdrawn'].includes(ticket.status)&&!pending.some(c=>c.product_id===ticket.product_id)&&(ticket.action==='add'?!original:original?.revision===ticket.base)
 const back=()=>{go();void refresh()}
 const topic=staffGuide(tab,page,designer)
 return <main className="wrap catalogTeam">
 <div className="teamTitle"><div><div className="accountKicker">{designer?<PenTool size={16}/>:<ShieldCheck size={17}/>}{designer?'Product designer':'Product manager'} · {email}</div>
 <div className="guideHeading"><h1>{demoId?'Workbook demo':'Catalog workspace'}</h1><Tour role={designer?'designer':'manager'} scope={scope}/><Help topic={topic}/></div></div>
 {!demoId&&<div className="teamButtons"><a className="primary" href={demoHref()}>Demo mode</a><a className="outline" href="#catalog"><BookOpen size={16}/>View catalog</a>
 <button className="outline" disabled={busy} onClick={account.leave}><LogOut size={16}/>Sign out</button></div>}</div>
 {demoId?null:page?<button className="authText" disabled={busy} onClick={back}><ArrowLeft size={16}/>Back to {tab.toLowerCase()}</button>:
 <div className="teamTabs"><div>{tabs.map((t,i)=>{const Icon=[Box,Clock3,History,ClipboardCheck][i];return <button data-walk={t==='Pending review'?'pending':t.toLowerCase()} key={t} aria-pressed={tab===t} onClick={()=>changeTab(t)}><Icon size={17}/>{t}{i===1&&<b>{pending.length}</b>}{i===3&&<b>{workspace?.engineeringPending||0}</b>}</button>})}</div>
 {designer&&tab!=='Engineering'&&<button className="outline" onClick={()=>changeTab('Engineering')}>Import engineering Excel</button>}
 {designer&&tab!=='Engineering'&&<button data-walk="new-product" className="primary" onClick={()=>go({kind:'form',action:'add'})}><Plus size={17}/>Add product</button>}</div>}
 {error&&<div className="teamError" role="alert">{error} {!page&&<button className="authText" onClick={refresh}>Try again</button>}</div>}
 {notice&&<div className="teamNotice" role="status"><Check size={18}/>{notice}<button onClick={()=>notify('')} aria-label="Dismiss"><X size={16}/></button></div>}
 {tab==='Engineering'?workspace?<Engineering request={request} designer={designer} refresh={refresh} visible={new Set(workspace.items.filter(p=>p.visibility==='published').map(p=>p.id))}/>:<p>Loading register…</p>:page?.kind==='form'?<ProposalForm page={page} busy={busy} back={back} submit={data=>save(data)}/>:
 ticket?<Review change={ticket} busy={busy} designer={designer} decide={(decision,feedback)=>save({decision,feedback},ticket.id,decision)}
  rework={revise?()=>go({kind:'form',item:original,action:ticket.action,original:ticket}):undefined}/>:
 chosen?<div className="teamColumns"><section className="teamPaper"><h2>{chosen.name}</h2>
  <p>{chosen.id} · {chosen.revision?'Revision '+chosen.revision:'Original catalog'} · {stateNames[chosen.visibility]}</p>
  {waiting?<button className="primary" onClick={()=>go({kind:'change',change:waiting})}>View pending review</button>:designer?<><p>Choose a change to submit for approval. Archiving removes the product from the catalog and retains the record.</p>
   <div className="teamButtons">{actions(chosen).map(k=>{const Icon=k==='edit'?PenTool:k==='hide'?EyeOff:k==='archive'?Archive:RotateCcw;return <button className={k==='edit'?'primary':'outline'} key={k} onClick={()=>go({kind:'form',item:chosen,action:k})}><Icon size={16}/>{verbs[k]}{k!=='restore'?' product':''}</button>})}</div></>:<p>Only the product designer can propose a change.</p>}
   <h3>Recent activity</h3>
   {workspace?.changes.some(r=>r.product_id===chosen.id)?workspace.changes.filter(r=>r.product_id===chosen.id).map(r=><button className="teamRecent" key={r.id} onClick={()=>go({kind:'change',change:r})}>{verbs[r.action]} · {when(r.submitted_at)} <Badge value={r.status}/></button>):<p>No recent requests for this product.</p>}
 </section><Preview item={chosen}/></div>:<>
 <div className="teamFilters">
  <label><Search size={18}/><input type="search" aria-label="Search catalog workspace" placeholder="Search name, ID or code" value={query} onChange={e=>search(e.target.value)}/></label>
  <select aria-label="Filter category" value={category} onChange={e=>filter(+e.target.value)}><option value={-1}>All categories</option>{categories.map((name,i)=><option key={i} value={i}>{name}</option>)}</select>
  {tab==='Products'&&<select aria-label="Filter status" value={visibility} onChange={e=>show(e.target.value)}><option value="all">All statuses</option>{states.map(s=><option key={s} value={s}>{stateNames[s]}</option>)}</select>}
  <button className="outline" aria-label="Refresh catalog" disabled={working} onClick={refresh}><RefreshCw size={16}/></button>
 </div>
 <div className="teamRegister">
 <div className="teamRegisterTitle"><h2>{tab} <span>{tab==='Products'?records.length:rows.length}</span></h2>
 <small>{tab==='History'?'Latest 100 decisions and withdrawals':tab==='Products'?'Includes hidden and archived listings':'Public listings stay unchanged until approval.'}</small></div>
 {!workspace?<p>{error?'Check your connection.':'Loading catalog…'}</p>:tab==='Products'?records.length?records.map(p=>{
  const proposed=pending.find(c=>c.product_id===p.id)
  return <button className="teamRow" key={p.id} onClick={()=>go({kind:'listing',item:p})}>
   <img src={p.img} alt="" loading="lazy"/><div><b>{p.name}</b><small>{p.id} · {p.code}</small></div><span>{categories[p.cat]}</span>
   <div><Badge value={p.visibility}/>{proposed&&<small>Pending review</small>}</div><span className="teamAction">{designer?'Manage':'View'}<ChevronRight/></span>
  </button>}):<p>No matching products.</p>:rows.length?rows.map(c=>
  <button className="teamRow" key={c.id} onClick={()=>go({kind:'change',change:c})}>
   <img src={c.proposed.img} alt=""/><div><b>{c.proposed.name}</b><small>{c.product_id} · {verbs[c.action]}</small></div>
   <div>{c.reviewer||c.author}<small>{when(c.reviewed_at||c.submitted_at)}</small></div><Badge value={c.status}/>
   <span className="teamAction">{c.status==='pending'&&!designer?'Review':'View'}<ChevronRight/></span>
  </button>):<div className="teamEmpty"><ShieldCheck/><h3>{query||category>=0?'No matching requests':tab==='History'?'No decisions yet':'No pending changes'}</h3>
  <p>{tab==='History'?'Reviewed and withdrawn requests will appear here.':'New proposals will appear here for manager review.'}</p></div>}
 </div></>}
 </main>
}

