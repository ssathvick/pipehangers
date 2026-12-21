import {Documentation,Help} from './Guide'
import {demoId} from './demo'
import DemoBar from './DemoBar'
import {canSize,holdReason,linkedFigure} from './accessories'
import {catalogSearch} from './figureSearch'
import {usePublicCatalog,useCatalog,fetchCatalog} from './publicCatalog'
import type {Entry} from './listing'
import {useEffect,useState,useRef,useMemo,lazy,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {Bookmark,Search,Menu,X,SlidersHorizontal,ChevronDown,ChevronUp,Layers3,Grid2X2,List,Download,FileText,Check,Cylinder,Box,ScanLine,Settings2,Component,MoveHorizontal,Anchor,PanelsTopLeft,Snowflake,BookOpen,ExternalLink,DraftingCompass,Filter,Waypoints,UserRound} from 'lucide-react'
import {categories,books,names,files,pdf,documents,type Product,type Book} from './catalog'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import Viewer from './Interactive'
import studyAssets from './trainingAssets.json'
const ProductStudy=lazy(()=>import('./ProductStudy'))
const hasStudy=(id:string)=>Object.hasOwn(studyAssets,id)
import {appTitles,sections,familySlugs,mainLinks,techLinks,fileLinks} from './navigation'
import {Corporate,SiteFooter} from './Corporate'
import './corporate.css'
import {SignIn,ProjectHome,useAccount,type Account} from './Account'
import {chosen,parseComparison,scope} from './discovery'
import {AddCompare,CompareTray,Comparison,Discovery,type Selection} from './Finder'
import './experience.css'
import type {Design} from './drawing'
const Tour=lazy(()=>import('./Tour'))
const TrainingCatalog=lazy(()=>import('./TrainingCatalog'))
const AssemblyTour=lazy(()=>import('./AssemblyTour'))
const SupportIQ=lazy(()=>import('./IQWorkspace'))
const PluginDemo=lazy(()=>import('./PluginDemo'))
const CatalogTeam=lazy(()=>import('./CatalogTeam'))
const Selector=lazy(()=>import('./Selector'))
const Studio=lazy(()=>import('./Studio'))
const TechnicalSchedule=lazy(()=>import('./TechnicalSchedule'))
const Specs=lazy(()=>import('./Specs'))
const Factory=lazy(()=>import('./Factory'))
const icons=[Cylinder,Component,MoveHorizontal,ScanLine,Settings2,Waypoints,Layers3,Snowflake]
const clean=(str:string)=>str.toLowerCase().replace(/[\u2010-\u2015]/g,'-').replace(/[^a-z0-9.]+/g,' ').trim()
type Corpus=Record<string,string[]>
function useStored<T>(key:string,initial:T){
 const [val,set]=useState<T>(()=>{try{return JSON.parse(localStorage.getItem(key)??'null')??initial}catch{return initial}})
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(val))}catch{}},[val,key])
 return [val,set] as const
}
function Header({page,count,account,find}:{find:()=>void,page:string,count:number,account:Account}){
 const [drop,set]=useState(''),[mobile,toggle]=useState(false)
 useEffect(()=>{set('');toggle(false)},[page])
 useEffect(()=>{
  function outside(e:Event){if(!(e.target as Element)?.closest?.('.navgroup'))set('')}
  function escape(e:KeyboardEvent){if(e.key==='Escape'){set('');toggle(false)}}
  document.addEventListener('pointerdown',outside);window.addEventListener('keydown',escape)
  return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',escape)}
 },[])
 const link=(id:string,label:string)=> <a key={id} className={page===id?'active':''} aria-current={page===id?'page':undefined} href={'#'+id} onClick={()=>{toggle(false);set('')}}>{label}</a>
 function group(label:string,items:string[][],root?:string){
  const active=items.some(([id])=>page===id)
  return <div className={'navgroup'+(active?' current':'')}>
   {root&&link(root,label)}
   <button aria-label={root?label+' menu':label} onClick={()=>set(drop===label?'':label)} aria-expanded={drop===label}>{!root&&label}<ChevronDown size={15}/></button>
   {drop===label&&<div className="dropdown">{(label==='Downloads'||label==='Resources')&&<Documentation onClick={()=>{toggle(false);set('')}}/>}{items.map(([id,title])=>link(id,title))}</div>}
  </div>
 }
 const app=Object.hasOwn(appTitles,page)
 return <header className={'sitebar '+(app?'appbar':'')}><div className="wrap head">
 <a className="brand" href="#home" aria-label="PHS home" onClick={()=>{set('');toggle(false)}}><img src="/phs.svg" alt="PHS"/><span>Pipe Hangers<br/>&amp; Supports</span></a>
 <nav aria-label="Main navigation" className={mobile?'open':''}>
 {link('home','Home')}
 <div className="projectMobile">{link('selector','Product Selector')}{account.user&&<button onClick={()=>{toggle(false);void account.leave()}}>Sign out</button>}</div>
 {!app&&group('About Us',mainLinks,'about')}
 {!app&&group('Products',[['products','All products'],['applications','By application'],['compare','Compare products'],...categories.map((cat,i)=>[familySlugs[i],cat]),['services','Site services']],'products')}
 {link('catalog','Catalogs')}
 {app?<>{link('draw','PHS Draw')}{link('cad','PHS CAD')}{link('factory','Factory Tour')}{group('Resources',[['applications','By application'],['compare','Compare products'],...fileLinks])}{group('Company',[...mainLinks,['services','Site services'],['engineering','Engineering software'],['contact','Contact us']])}</>:<>
 {group('Engineering',techLinks)}{group('Downloads',fileLinks)}{link('contact','Contact')}</>}
 <Documentation onClick={()=>{toggle(false);set('')}}/>
 </nav>
 <div className="actions"><button className="findSite" aria-label="Search site" title="Search products, documents and tools (Ctrl + K)" onClick={()=>{toggle(false);set('');find()}}><Search size={21}/></button>{app&&<a className={'saved '+(page==='saved'?'selected':'')} href="#saved" title="Saved products" aria-label={'Saved products, '+count}><Bookmark size={22} fill={count?'currentColor':'none'}/>{count>0&&<b>{count}</b>}</a>}
 <a href="#projects" className="accountLink" title={account.user?.email||"Sign in"}><UserRound size={18}/>{account.user?"My projects":"Sign in"}</a>
 <a href="#selector" className="primary"><SlidersHorizontal size={18}/><span>Product Selector</span></a>
 <button className="mobile icon" aria-label="Navigation menu" aria-expanded={mobile} onClick={()=>toggle(!mobile)}>{mobile?<X/>:<Menu/>}</button></div></div></header>
}
function SearchBar({q,set,placeholder}:{q:string,set:(v:string)=>void,placeholder:string}){
 const input=useRef<HTMLInputElement>(null)
 useEffect(()=>{function key(e:KeyboardEvent){if(e.key==='/'&&!document.querySelector('dialog')&&!(e.target as Element).matches('input,textarea,select')){e.preventDefault();input.current?.focus()}}
 window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[])
 return <div className="search"><Search size={22}/><input type="search" ref={input} value={q} aria-label={placeholder} placeholder={placeholder} onChange={e=>set(e.target.value)}/>{q?<button aria-label="Clear search" onClick={()=>{set('');input.current?.focus()}}><X size={18}/></button>:<kbd>/</kbd>}</div>
}
export function Dropdown({label,value,onChange,items}:{label:string,value:string,onChange:(s:string)=>void,items:string[]}){
 return <label className="select"><select value={value} aria-label={label} onChange={e=>onChange(e.target.value)}>{items.map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={16}/></label>
}
type Shared={tourScope:string,selection:Selection,saved:string[],toggle:(id:string)=>void,open:(p:Product,query?:string)=>void}
function saveBtn(p:Product,shared:Shared){
 const yes=shared.saved.includes(p.id)
 return <button onClick={()=>shared.toggle(p.id)} className={'favorite '+(yes?'selected':'')} aria-pressed={yes} title={yes?'Remove from saved':'Save product'} aria-label={(yes?'Unsave ':'Save ')+p.name}><Bookmark size={18} fill={yes?'currentColor':'none'}/></button>
}
function Catalog({shared,only,pages,category,search}:{shared:Shared,only:boolean,pages:Corpus,category:number,search:string}){
 const [q,setQ]=useState(search),[cat,setCat]=useState(category),[view,setView]=useStored('phs.layout','Grid'),[sort,setSort]=useState('Featured'),[show,setShow]=useState(false),[limit,more]=useState(12),[coll,collapse]=useState(false),[auto,check]=useState(false)
 const {items:products,byId}=useCatalog()
 const hero=byId.get("H1")||products[0]
 const source=only?products.filter(p=>shared.saved.includes(p.id)):products
 const text=clean(q)
 const filtered=useMemo(()=>catalogSearch(auto?source.filter(p=>canSize(p.id)):source,q),[q,auto,only,shared.saved,products])
 const result=filtered.filter(p=>cat<0||p.cat===cat)
 if(sort!=='Featured')result.sort((a,b)=>(sort==='Name A–Z'?1:-1)*a.name.localeCompare(b.name))
 const hits=useMemo(()=>text.length>1?findPages(pages,q):[],[pages,q])
 const reset=()=>{setCat(-1);check(false);setQ('');setSort('Featured');more(12)}
 const filters=<><div className="filterhead"><h3><SlidersHorizontal size={18}/>Filters</h3><button onClick={reset} className="reset">Reset all</button><button className="mobile" onClick={()=>setShow(false)} aria-label="Close filters"><X/></button></div>
 <button className="subhead" aria-expanded={!coll} onClick={()=>collapse(!coll)}>Category {coll?<ChevronDown size={17}/>:<ChevronUp size={17}/>}</button>
 {!coll&&<div className="cats">{['All Products',...categories].map((name,i)=>{
  const Icon=i?icons[i-1]:Grid2X2
  return <button key={name} className={cat===i-1?'on':''} onClick={()=>{setCat(i-1);more(12);setShow(false)}}><Icon size={17}/>{name}<small>{i?filtered.filter(p=>p.cat===i-1).length:filtered.length}</small></button>})}</div>}
 <label className="check"><input type="checkbox" checked={auto} onChange={e=>check(e.target.checked)}/>Product Selector available</label>
 <a className="compareNav" href="#compare">Compare products {shared.selection.list.length>0&&'('+shared.selection.list.length+')'}</a>
 <a className="fullpdf" download href={pdf('B')}><FileText size={21}/><span>Complete catalog<small>PDF · 220 pages</small></span><Download size={17}/></a></>
 return <>
 <section className="hero"><div className="wrap"><div className="blueprint"/>{hero&&<Viewer hero p={hero} onOpen={()=>shared.open(hero)}/>}<div className="herotext">
 <div className="guideHeading catalogHeading"><h1>{only?'Saved Products':'Product Catalog'}</h1>
 <Suspense fallback={null}><Tour role="catalog" scope={shared.tourScope} key={shared.tourScope}/></Suspense><Help topic="catalog"/></div>
 <p>{only?'Your bookmarked products on this device.':'Explore our range of engineered pipe hangers, supports and accessories.'}</p>
 <SearchBar q={q} set={v=>{setQ(v);more(12)}} placeholder="Search products, models or specs..."/>
 </div></div></section>
 <main className="wrap listing">
 {show&&<button aria-label="Dismiss" className="shade" onClick={()=>setShow(false)}/>}
 <aside className={'filters '+(show?'expanded':'')}>{filters}</aside>
 <section className="results">
 <div className="toolbar"><h2>{cat<0?only?'Saved Products':q?'Search Results':'All Products':categories[cat]} <span>{result.length}</span></h2>
 <button className="mobile outline" onClick={()=>setShow(true)}><Filter size={16}/> Filters</button>
 <div className="sort"><span>Sort by</span><Dropdown label="Sort products" value={sort} onChange={setSort} items={['Featured','Name A–Z','Name Z–A']}/></div>
 <div className="switch">{['Grid','List'].map(v=><button key={v} aria-label={v+' view'} aria-pressed={view===v} onClick={()=>setView(v)}>{v==='Grid'?<Grid2X2/>:<List/>}</button>)}</div></div>
 {hits.length>0&&!only&&<div className="inlinehit"><a href={'#search/'+encodeURIComponent(q)}><BookOpen size={18}/> {hits.length} matching PDF pages</a><a href={pdf(hits[0].b,hits[0].i)} target="_blank" rel="noreferrer">{names[hits[0].b]} · p. {hits[0].i}<ExternalLink size={15}/></a></div>}
 {result.length===0?<div className="empty">{only?<Bookmark/>:<Search/>}<h2>{only&&!source.length?'No saved products yet':'No products found'}</h2><p>{only&&!source.length?'Use the bookmark on a product to keep it here.':'Try a different term or search inside the manufacturer’s tables.'}</p>
 {only?<a className="outline" href="#catalog">Browse products</a>:<div className="buttons"><button className="outline" onClick={reset}>Clear filters</button><a className="primary" href={'#search/'+encodeURIComponent(q)}>Search PDFs</a></div>}</div>:
 <div className={'cards '+view}>{result.slice(0,limit).map(p=>
 <article className="card" key={p.id} data-product={p.id}><div className="stage"><span className="code">{p.code}</span>{saveBtn(p,shared)}<Viewer catalogue={hasStudy(p.id)} small p={p} onOpen={()=>shared.open(p,q)}/></div>
 <div className="cardcopy"><div className="eyebrow">{categories[p.cat]}</div><h3><button className="cardlink" onClick={()=>shared.open(p,q)}>{p.name}</button></h3>{view==='List'&&<p>{p.description}</p>}
 <div className="meta">{p.spec}{p.hasReference&&<a className="pdfbtn" title="Download product catalog" aria-label={'Download '+p.name+' PDF'} download href={pdf(p.book)}><Download size={16}/>PDF</a>}</div><div className="compareCard"><span>{scope(p.id)}</span><AddCompare p={p} selection={shared.selection}/></div></div></article>)}</div>}
 {result.length>limit&&<button className="outline loadmore" onClick={()=>more(limit+12)}>Show more products <ChevronDown size={17}/></button>}
 </section></main><CompareTray selection={shared.selection}/></>
}
function findPages(pages:Corpus,q:string){
 const words=clean(q).split(' ').filter(Boolean)
 if(!words.length)return []
 return books.filter(b=>b!=='R').flatMap(b=>(pages[files[b]]??[]).flatMap((s,i)=>{
  const normalized=clean(s)
  if(!words.every(w=>normalized.includes(w)))return []
  let j=s.toLowerCase().indexOf(q.toLowerCase())
  const rank=j>=0?0:normalized.includes(words.join(' '))?1:2
  if(j<0)j=s.toLowerCase().indexOf(words[0])
  return [{b,i:i+1,s:s.slice(Math.max(0,j-34),Math.max(0,j)+160),rank}]
 })).sort((a,b)=>a.rank-b.rank||Number(a.b==='B')-Number(b.b==='B'))
}
function LibraryPage({page,query,pages}:{page:string,query:string,pages:Corpus}){
 const search=page==='search'
 const [q,set]=useState(query),[tab,change]=useState(page==='manuals'?'Manuals':page==='news'?'Newsletters':'Catalogs')
 const hits=useMemo(()=>search?findPages(pages,q):[],[q,pages,search])
 const list=documents.filter(d=>d.group===tab&&clean(d.title+' '+d.file).includes(clean(q)))
 return <main className="wrap inside"><h1>{search?'Search PDF pages':'Document library'}</h1>
 <p>{search?'Search the text of seven distinct catalogs, including part numbers and specification tables. Some drawings contain image-only text.':'Original PHS catalogs, installation guides, quality records and publications. Check document dates before use.'}</p>
 <SearchBar q={q} set={set} placeholder={search?'Try PA3-100-0-400, turnbuckle or PTFE':'Search document titles'}/>
 {search?<><h2>{q?hits.length+' matching pages':'Search by part number or keyword'}</h2>{q&&!hits.length&&<p>Try fewer words or <a href="#resources">open the original PDFs</a>.</p>}
 {hits.map(h=><a className="row paper" target="_blank" rel="noreferrer" key={h.b+h.i} href={pdf(h.b,h.i)}><FileText/><div><strong>{names[h.b]} · PDF page {h.i}</strong><p>{h.s}</p></div><ExternalLink/></a>)}</>:
 <><div className="tabs">{['Catalogs','Manuals','Certificates & policies','Press','Newsletters'].map(t=><button key={t} className={tab===t?'on':''} onClick={()=>{change(t);set('')}}>{t}</button>)}</div>
 {list.length===0&&<p>No titles match your search in this section.</p>}
 {list.map(d=><div key={d.file} className="row paper"><FileText/><div><a target="_blank" rel="noreferrer" href={'/catalogues/'+d.file}><strong>{d.title}</strong></a><small>{d.count} {d.count===1?'page':'pages'} · {(d.bytes/1e6).toFixed(2)} MB · <a href={d.url} target="_blank" rel="noreferrer">PHS source</a></small></div><a className="outline" download href={'/catalogues/'+d.file} aria-label={'Download '+d.title}><Download size={18}/>PDF</a></div>)}</>}
 </main>
}
function Detail({p,close,shared,query}:{p:Product,query:string,close:()=>void,shared:Shared}){
 const ref=useRef<HTMLDialogElement>(null)
 const study=hasStudy(p.id)
 const variants:Record<string,string[][]>={
  VS:[['Illustration','VS'],['PHS hanger','T-VSHANGER'],['Rod assembly','T-VSG']],
  VSF:[['PHS Type F','T-VSF'],['Cylindrical','T-VS'],['Illustration','VSF']],
  RS:[['Strut','RS'],['PHS clamp assembly','T-RS']],
  HFMT:[['PHS assembly','T-HFMT'],['Illustration','HFMT']]
 }
 const listing=p as Entry
 const available=listing.custom?undefined:variants[p.id]
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 return <dialog className={study?'productStudy':''} aria-label={p.name} ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
 <div className="detail"><button className="icon close" onClick={close} aria-label="Close"><X/></button>
 {study?<Suspense fallback={<div className="viewer">Loading assembly…</div>}><ProductStudy p={p} variants={available} scope={shared.tourScope}/></Suspense>:<Viewer p={p}/>}
 <div className="pad"><div className="eyebrow">{categories[p.cat]} · {p.code}</div><h2>{p.name}</h2><p>{p.description}</p>
 <div className="specrow"><strong>{p.spec}</strong>{saveBtn(p,shared)}</div>
 <div className="compareCard"><AddCompare p={p} selection={shared.selection}/>{shared.selection.list.length>0&&<a href="#compare" onClick={close}>View comparison ({shared.selection.list.length})</a>}</div>
 {!canSize(p.id)?<p className="listingNote"><b>On hold</b> · {holdReason(p.id)}</p>:linkedFigure(p.id)&&<p className="listingNote">Catalog table available · Schematic layout for review. Confirm fit, service and grade before issue.</p>}
 {listing.attributes.length>0&&<dl className="listingFacts">{listing.attributes.map(a=><div key={a.label}><dt>{a.label}</dt><dd>{a.value}</dd></div>)}</dl>}
 {listing.hasReference&&<a className="book" target="_blank" rel="noreferrer" href={pdf(p.book,p.start)}><BookOpen size={21}/><span>{names[p.book]}<small>PDF {p.start===p.end?'page '+p.start:'pages '+p.start+'–'+p.end}</small></span><ExternalLink size={16}/></a>}
 {/^(PR[1-6]|PCS(-[A-F])?|CGS-[A-D]|VSF|VSG|HFMT|VU1|VU2|VUB|ANCHOR|HST|HUC|HVA|HSL-TZ|PA21|LUG|PTB|TR|HS|COUNTERWEIGHT|STRUT-(SS|DOUBLE|RISER|INCLINED))$/.test(p.id)&&<details className="specs"><summary>Engineering tables · Reference only</summary>
 <Suspense fallback={<p>Loading tables…</p>}><TechnicalSchedule code={p.id} family={p.id}/></Suspense></details>}
 {!listing.custom&&<Suspense fallback={null}><Specs p={p} q={query}/></Suspense>}<div className="buttons">{!canSize(p.id)?<a className="primary" href="#contact">Contact engineering</a>:<a className="primary" href={'#selector/'+p.id}><SlidersHorizontal size={17}/>{['RA4','PAL','PA22'].includes(p.id)?'Check dimensional fit':'Select size'}</a>}
 {listing.hasReference&&<a className="outline" download href={pdf(p.book)}><Download size={17}/>Catalog PDF</a>}
 {canSize(p.id)&&!linkedFigure(p.id)&&<a className="outline" href={'#cad/'+p.id}><DraftingCompass size={17}/>Use in CAD</a>}</div></div></div></dialog>
}
function Unavailable(){
 return <main className="wrap inside"><h1>Product unavailable</h1><Help topic="help"/><p>Choose a current catalog product with engineering data to continue.</p><a className="primary" href="#catalog">View catalog</a></main>
}
// Check availability on entry only. A later catalog change must never discard an open drawing.
function DrawingRoute({account,hash,initial,blocked,reopen,seed}:{seed?:Design,account:Account,hash:string,initial?:Entry,blocked:boolean,reopen?:string}){
 const [unavailable]=useState(blocked)
 if(blocked&&unavailable)return <Unavailable/>
 return <Studio seed={seed} pick={hash.endsWith('/selection')} account={account} reopen={reopen} cad={hash.split('/')[0]==='#cad'} initial={initial}/>
}
function App(){
 const [seed,insert]=useState<Design>()
 const account=useAccount(),catalog=usePublicCatalog(!demoId||!!account.user?.role)
 const [hash,setHash]=useState(location.hash),[saved,setSaved]=useStored<string[]>('phs.saved',[]),[detail,show]=useState<Product>(),[pages,setPages]=useState<Corpus>({})
 useEffect(()=>{function nav(e:HashChangeEvent){
  if(!/^#(cad|draw)$/.test(location.hash)&&!window.dispatchEvent(new Event('phs-leave',{cancelable:true}))){
   history.replaceState(null,'',e.oldURL);return
  }
  // Keep a pending insertion through lazy loading of both editors.
  if(!/^#(draw|cad)$/.test(location.hash))insert(undefined)
  setHash(location.hash);show(undefined);window.scrollTo(0,0)}window.addEventListener('hashchange',nav)

 return ()=>window.removeEventListener('hashchange',nav)},[])
 const [id='home',arg='']=hash.slice(1).split('/').filter(Boolean)
 const page=id==='catalogs'?'catalog':id==='signin'?'projects':id
 const gated=['draw','cad','projects','manage'].includes(page)
 const reopen=hash.match(/^#(?:cad|draw)\/open\/([a-f0-9-]{36})$/)?.[1]
 const app=Object.hasOwn(appTitles,page)
 useEffect(()=>{
  const label=app?appTitles[page]:Object.hasOwn(sections,page)?sections[page]:categories[familySlugs.indexOf(page)]
  if(demoId){document.title='Demo mode | PHS';return}
  document.title=page==='home'?'PHS | Pipe Hangers & Supports':(label||'Page not found')+' | PHS'
  if(!['search','catalog','saved'].includes(page)||Object.keys(pages).length)return
  const controller=new AbortController()
  fetch('/pages.json',{signal:controller.signal}).then(r=>r.json()).then(setPages).catch(()=>{})
  return ()=>controller.abort()
 },[page])
 const [detailQuery,lookup]=useState('')
 const [compare,setCompare]=useStored<string[]>('phs.comparison',[])
 const [finding,find]=useState(false)
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)&&!document.querySelector('dialog[open]')){
    e.preventDefault();find(true)
   }
  }
  window.addEventListener('keydown',key)
  return()=>window.removeEventListener('keydown',key)
 },[])
 const comparisonToken=page==='compare'&&arg
 const selection:Selection={list:chosen(comparisonToken?parseComparison(comparisonToken):Array.isArray(compare)?compare:[],catalog.byId),update:ids=>{
  setCompare(ids)
  if(comparisonToken)location.hash='compare'
 }}
 const shared={tourScope:account.user?.scope||'visitor',saved,selection,toggle:(id:string)=>setSaved(saved.includes(id)?saved.filter(s=>s!==id):[...saved,id]),open:(p:Product,q='')=>{lookup(q);show(p)}}
 const listing=detail&&catalog.byId.get(detail.id)
 const initial=catalog.byId.get(arg)
 const unavailable=!!arg&&!reopen&&(!initial||!canSize(initial.id))
 const requiresProducts=['compare','catalog','saved','draw','cad','selector'].includes(page)
 let query='',catalogSearchTerm=''
 try{
  query=decodeURIComponent(arg)
  if(arg==='find')catalogSearchTerm=decodeURIComponent(hash.split('/').slice(2).join('/')).slice(0,180)
 }catch{}
 const builder=hash==='#draw/assembly/custom'
 const lesson=demoId&&(builder?'#draw/assembly':hash).match(/^#(draw|cad)\/assembly(?:\/(tab|cloud)\/([a-f0-9-]{36}))?$/)
 if(lesson&&(lesson[2]!=='cloud'||account.user?.role)&&(lesson[1]==='draw'||lesson[3])){
  const staff=account.user?.role?account.user.scope:''
  return <><DemoBar account={account} page="assembly"/><Suspense fallback={<main className="wrap inside">Opening assembly tour…</main>}>
   {account.user===undefined&&!account.unavailable||staff&&catalog.status!=='ok'?<main className="wrap inside">{catalog.status==='error'?<button className="outline" onClick={fetchCatalog}>Retry loading catalogue</button>:'Opening training workspace…'}</main>:
    <AssemblyTour builder={builder} key={hash+staff} scope={staff} cad={lesson[1]==='cad'} cloud={lesson[2]==='cloud'} id={lesson[3]} available={staff?new Set(catalog.byId.keys()):undefined}/>}
  </Suspense></>
 }
 if(demoId)return <><DemoBar account={account} page={page}/>
 <Suspense fallback={<main className="wrap inside">Opening demo…</main>}>
 {page==='supportiq'?<SupportIQ account={account} cloudLogin={arg==='cloud'} key={account.user?.scope||'guest'} open={account.user?.role?(d,cad)=>{insert(d);location.hash=cad?'cad':'draw'}:undefined}/>:
 !account.user?<SignIn account={account} tool="manage"/>:
 !account.user.role?<main className="wrap inside"><h1>Catalog staff only</h1><Help topic="demo"/><p>Sign in with the product designer or product manager account.</p><button className="outline" onClick={account.leave}>Sign out</button></main>:
 page==='catalog'?catalog.status==='ok'?<TrainingCatalog scope={account.user.scope} key={account.user.scope+hash} initial={arg} open={(d,cad)=>{insert(d);location.hash=cad?'cad':'draw'}}/>:
 <main className="wrap inside">{catalog.status==='error'?<button className="outline" onClick={fetchCatalog}>Retry loading catalogue</button>:'Loading catalogue…'}</main>:
 page==='plugins'?<PluginDemo key={account.user.scope} scope={account.user.scope}/>:
 page==='projects'?<ProjectHome key={account.user.scope} account={account}/>:
 page==='draw'||page==='cad'?catalog.status==='ok'?<DrawingRoute seed={seed} hash={hash} key={account.user.scope} account={account} reopen={reopen} initial={initial} blocked={unavailable}/>:<main className="wrap inside">{catalog.status==='error'?<button className="outline" onClick={fetchCatalog}>Retry loading demo</button>:'Loading demo…'}</main>:
 <CatalogTeam engineering key={account.user.scope} account={account}/>}
 </Suspense></>
 return <><Header page={page} find={()=>find(true)} count={saved.filter(id=>catalog.byId.has(id)).length} account={account}/>
 {account.user?.role&&['catalog','saved'].includes(page)&&<div className="teamShortcut"><div className="wrap"><a href="#manage"><BookOpen size={16}/> {account.user.role==='designer'?'Manage products':'Review catalog changes'}</a></div></div>}
 {account.notice&&account.user&&<div className="sessionNote" role="status">{account.notice}</div>}<Suspense fallback={<main className="wrap inside">Loading engineering tools…</main>}>
 {gated&&!account.user?<SignIn account={account} tool={page}/>:page==='manage'?<CatalogTeam engineering={arg==='engineering'} key={account.user!.scope} account={account}/>:requiresProducts&&catalog.status!=='ok'?<main className="wrap inside">{catalog.status==='error'?<><p>Unable to load the approved catalog.</p><button className="outline" onClick={fetchCatalog}>Retry</button></>:'Loading catalog…'}</main>:page==='compare'?<Comparison key={hash} selection={selection} token={arg} open={shared.open}/>:page==='projects'?<ProjectHome key={account.user!.scope} account={account}/>:page==='factory'?<Factory section={arg}/>:['search','resources','manuals','news'].includes(page)?<LibraryPage page={page} query={query} key={hash} pages={pages}/>:!app?<Corporate page={page} topic={arg} open={shared.open}/>:page==='selector'?(unavailable?<Unavailable/>:<Selector key={hash} scope={shared.tourScope} quick={hash.endsWith('/quick')} initial={initial} open={shared.open}/>):page==='draw'||page==='cad'?<DrawingRoute hash={hash} key={account.user!.scope} account={account} reopen={reopen} initial={initial} blocked={unavailable}/>:<Catalog key={hash} search={catalogSearchTerm} category={familySlugs.indexOf(arg)} shared={shared} only={page==='saved'} pages={pages}/>}
 </Suspense>
 {finding&&<Discovery close={()=>find(false)} open={shared.open}/>}
 {listing&&<Detail key={listing.id} query={detailQuery} p={listing} close={()=>show(undefined)} shared={shared}/>}
 {!app?<SiteFooter/>:<footer><div className="wrap"><span>© Pipe Hangers &amp; Supports Private Limited</span><Documentation/><a href="#resources">Downloads</a><a href="#contact">Contact us</a><a href="mailto:info@pipehangers.co.in">info@pipehangers.co.in</a></div></footer>}</>
}
createRoot(document.getElementById('root')!).render(<App/>)
