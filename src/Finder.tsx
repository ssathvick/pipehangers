import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {Search,BookOpen,FileText,Columns3,Check,X,Plus,Printer,Link2,Mail,SlidersHorizontal,PanelTop,Rotate3D} from 'lucide-react'
import {categories,pdf,names,type Product} from './catalog'
import {useCatalog} from './publicCatalog'
import type {Entry} from './listing'
import {catalogSearch} from './figureSearch'
import {canSize,holdReason} from './accessories'
import {chosen,comparisonPath,compareLimit,fitOnly,needed,parseComparison,scope,searchSite} from './discovery'
import Viewer from './Interactive'
import './finder.css'

const SpringCheck=lazy(()=>import('./SpringCheck'))
type Open=(p:Product,query?:string)=>void
export type Selection={list:Entry[],update:(next:string[])=>void}
const quick=[['selector','Product selector'],['compare','Compare products'],['projects','My projects'],['manuals','Installation manuals'],['resources','Document library'],['factory','3D factory tour'],['contact','Contact PHS']]
export function Discovery({close,open}:{close:()=>void,open:Open}){
 const {items,status}=useCatalog()
 const box=useRef<HTMLDialogElement>(null)
 const [value,set]=useState('')
 const q=value.trim(),matches=useMemo(()=>q?catalogSearch(items,q):[],[items,q])
 const {pages,docs}=useMemo(()=>searchSite(q),[q])
 const encoded=encodeURIComponent(q)
 const pagesLink='#search/'+encoded
 const results=!!(matches.length||docs.length||pages.length)
 useEffect(()=>{const d=box.current!;d.showModal();d.querySelector('input')?.focus();return()=>d.close()},[])
 function inspect(p:Entry){close();open(p,q)}
 function submit(){
  if(!q)return
  if(matches.length)return inspect(matches[0])
  if(pages.length){location.hash=pages[0].href;close();return}
  if(docs.length){box.current?.querySelector<HTMLAnchorElement>('[data-document]')?.click();return}
  location.hash=pagesLink;close()
 }
 return <dialog aria-label="Search PHS" ref={box} className="discover" onCancel={close} onClick={e=>{if(e.target===box.current)close()}}>
 <div><form onSubmit={e=>{e.preventDefault();submit()}}><Search size={21}/><input autoComplete="off" aria-label="Search products, documents and tools" value={value} onChange={e=>set(e.target.value)} maxLength={120} placeholder="Search products, documents and tools"/><button type="button" aria-label="Close search" onClick={close}><X/></button></form>
 <div className="findBody">
 {!q?<><h3>Quick links</h3>{quick.map(([id,label])=><a key={id} href={'#'+id} onClick={close}><PanelTop/>{label}</a>)}</>:<>
 {status!=='ok'&&<p role="status">{status==='loading'?'Loading products…':'Product search is temporarily unavailable.'}</p>}
 {matches.length>0&&<><h3>Products · {matches.length}</h3>
 {matches.slice(0,5).map(p=><button key={p.id} onClick={()=>inspect(p)}><img src={p.img} alt=""/><span>{p.name}<small>{p.code} · {scope(p.id)}</small></span></button>)}
 <a className="findAll" href={'#catalog/find/'+encoded} onClick={close}>All matching products ({matches.length})</a></>}
 {!!pages.length&&<><h3>Pages &amp; tools</h3>{pages.slice(0,5).map(p=><a href={p.href} key={p.href} onClick={close}><PanelTop/>{p.label}</a>)}</>}
 {!!docs.length&&<><h3>Documents</h3>{docs.slice(0,6).map(d=><a key={d.file} data-document href={'/catalogues/'+d.file} target="_blank" rel="noreferrer"><FileText/><span>{d.title}<small>{d.group} · PDF</small></span></a>)}</>}
 {!results&&<p>No matching titles. Try a figure code or check the catalog text.</p>}
 <a href={pagesLink} className="findAll" onClick={close}><BookOpen/>Search inside the catalog PDFs</a>
 </>}
 </div></div>
 </dialog>
}
export function AddCompare({p,selection}:{p:Product,selection:Selection}){
 const ids=selection.list.map(v=>v.id),added=ids.includes(p.id)
 if(!added&&ids.length>=compareLimit)return <a className="compareToggle" href="#compare" title="Remove a product to add another"><Columns3/>Review 3</a>
 return <button className="compareToggle" onClick={()=>selection.update(added?ids.filter(id=>id!==p.id):[...ids,p.id])} aria-pressed={added} aria-label={(added?'Remove from comparison ':'Compare ')+p.name}>{added?<Check/>:<Plus/>}{added?'Added':'Compare'}</button>
}
export function CompareTray({selection}:{selection:Selection}){
 if(!selection.list.length)return null
 return <div className="tray noprint"><div className="wrap"><div className="trayChips">{selection.list.map(p=><button key={p.id} title={'Remove '+p.name} onClick={()=>selection.update(selection.list.filter(t=>t.id!==p.id).map(t=>t.id))}>{p.id}<X size={15}/></button>)}</div>
 <button className="clearAll" onClick={()=>selection.update([])}>Clear</button>
 <a href="#compare"><Columns3 size={18}/>Compare ({selection.list.length})</a></div></div>
}
function Insert({add,existing}:{add:(id:string)=>void,existing:Entry[]}){
 const [q,setQ]=useState('')
 const {items}=useCatalog()
 const filtered=items.filter(p=>!existing.includes(p))
 const suggestions=(q.trim()?catalogSearch(filtered,q):filtered.sort((a,b)=>Number(b.cat===existing[0]?.cat)-Number(a.cat===existing[0]?.cat))).slice(0,8)
 return <div className="insertPick noprint">
 <h2>{existing.length?'Add a product':'Choose your first product'}</h2>
 <div className="search"><Search size={20}/><input type="search" placeholder="Product name or figure" aria-label="Find product to compare" value={q} onChange={e=>setQ(e.target.value)} maxLength={100}/></div>
 <div>{suggestions.map(p=><button key={p.id} onClick={()=>{add(p.id);setQ('')}}><Plus/><span>{p.name}<small>{p.code}</small></span></button>)}
 {!suggestions.length&&<p>No other products match this search.</p>}</div>
 </div>
}
export function Comparison({open,selection,token}:{open:Open,selection:Selection,token:string}){
 const {byId}=useCatalog()
 const requested=token?parseComparison(token):selection.list.map(p=>p.id)
 const items=chosen(requested,byId)
 const ids=items.map(p=>p.id)
 const link=location.origin+location.pathname+comparisonPath(ids)
 const [copy,report]=useState('')
 const [differences,filter]=useState(false)
 function change(next:string[]){
  report('')
  selection.update(next)
  if(token)location.hash='compare'
 }
 const rows:[string,(p:Entry)=>string][]=[
  ['Product family',p=>categories[p.cat]],['Application',p=>p.description],['Specification',p=>p.spec],
  ['Selection scope',p=>scope(p.id)],['To check',p=>canSize(p.id)?needed(p):holdReason(p.id)],
  ...Array.from(new Set(items.flatMap(p=>p.attributes.map(a=>a.label)))).map((label):[string,(p:Entry)=>string]=>[label,p=>p.attributes.find(a=>a.label===label)?.value||'—'])
 ]
 const mail='mailto:info@pipehangers.co.in?subject='+encodeURIComponent('PHS product enquiry')+'&body='+encodeURIComponent('Please review these products for my application.\n\n'+items.map(p=>p.id+' · '+p.name).join('\n')+'\n'+link+'\n\nService and operating conditions\n\nLoad and movement\n\nPipe size and temperature\n\nQuantity\n')
 return <main className="wrap comparePage inside">
 <div className="compareTop"><div><h1>Compare products</h1><p>Inspect up to three catalog products side by side.</p></div>
 <div className="buttons noprint">
 <a className="outline" href="#catalog"><BookOpen size={18}/>Catalog</a>
 {items.length>0&&<><button className="outline" onClick={()=>window.print()}><Printer size={17}/>Print</button><button className="outline" onClick={async()=>{try{await navigator.clipboard.writeText(link);report('Copied product link')}catch{report('Select the link to copy it')}}}><Link2 size={17}/>Copy link</button>
 <a href={mail} className="primary"><Mail size={17}/>Draft enquiry</a></>}
 </div></div>
 {copy&&<div role="status" className="copyLink">{copy}<input readOnly aria-label="Public comparison link" onClick={e=>e.currentTarget.select()} value={link}/></div>}
 {requested.length!==items.length&&<p role="status">Only currently published, distinct products are shown.</p>}
 {items.length>=2&&<label className="check noprint"><input type="checkbox" checked={differences} onChange={e=>filter(e.target.checked)}/>Show differences only</label>}
 {items.length>0&&<div className="compareScroll" tabIndex={0} aria-label="Product comparison">
 <table style={{minWidth:155+items.length*219}}><thead><tr><th scope="col"><Rotate3D/><span>Drag to rotate</span></th>{items.map(p=><th key={p.id} scope="col">
 <div className="compareProduct"><Viewer small p={p} onOpen={()=>open(p)}/><button aria-label={'Remove '+p.name} className="removeCompare noprint" onClick={()=>change(ids.filter(id=>id!==p.id))}><X size={17}/></button></div>
 <small>{p.code}</small><button className="compareTitle" onClick={()=>open(p)}>{p.name}</button></th>)}</tr></thead>
 <tbody>
 {ids.length>=2&&ids.every(id=>['VS','VSF','VSH','H1','V1'].includes(id))&&<Suspense fallback={null}><SpringCheck key={ids.join()} ids={ids}/></Suspense>}
 {rows.map(([name,value])=>differences&&items.length>=2&&new Set(items.map(value)).size===1?null:<tr key={name}><th scope="row">{name}</th>{items.map(p=><td key={p.id}>{value(p)||'—'}</td>)}</tr>)}
 <tr><th scope="row">Source</th>{items.map(p=><td key={p.id}>{p.hasReference?<a href={pdf(p.book,p.start)} target="_blank" rel="noreferrer">{names[p.book]} · p. {p.start}</a>:'Contact engineering'}</td>)}</tr>
 <tr className="noprint"><th scope="row">Next step</th>{items.map(p=><td key={p.id}>{canSize(p.id)?<a className="outline" href={'#selector/'+p.id}><SlidersHorizontal size={16}/>{fitOnly(p.id)?'Check fit':'Select size'}</a>:<a className="outline" href="#contact">Contact engineering</a>}</td>)}</tr></tbody>
 </table></div>}
 {items.length>0&&<p className="compareNote">Preliminary catalog information only. Verify design conditions, connections, materials and ratings before ordering.</p>}
 {items.length<compareLimit&&<Insert existing={items} add={id=>change([...ids,id])}/>}
 </main>
}
