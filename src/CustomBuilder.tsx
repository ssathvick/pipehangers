import {useMemo,useState,type ComponentType} from 'react'
import {ArrowDown,ArrowUp,Box,Check,Cloud,Copy,Layers3,Plus,RotateCcw,Trash2} from 'lucide-react'
import {product} from './catalog'
import type {Design,Part} from './drawing'
import type {Approval} from './approvedPipe'
import type {Demand} from './training'
import type {lessonStore} from './lessonStore'
import {practiceProducts} from './tourLibrary'
import {diameters,boreFor,type Fit} from './demoFit'
import {chooseProduct,customDesign,fitProduct,checkCourse,fitLabel,runCount,courseKey} from './customLesson'
import FrameScene from './FrameScene'
import {buildFrame,isFrame,productsOf,frameAxes} from './sharedFrame'
import {buildLine} from './assemblyLesson'
import {ConditionsBar} from './SizingDemo'
import Viewer from './Viewer'
import './customBuilder.css'

type Props={scope:string,available:Set<string>,all:Approval[],store:ReturnType<typeof lessonStore>,seed?:Design,
 Bill:ComponentType<{design:Design,previous?:Design,slot:number,select:(i:number)=>void}>}
const fresh=(p:Part)=>({...p,uid:crypto.randomUUID()})
const entries=[...practiceProducts.values()]
const note='Pipe segments with the same OD, insulation and direction line up in 3D. Each station has its own simulator connection. Reference pipes and illustrative fittings are excluded from the bill.'
function metrics(parts:Part[],slot:number){
 const part=parts[slot],set=part?[part]:parts
 const value=(k:keyof Fit,unit:string)=>{
  const values=new Set(set.map(p=>p.training!.demand.fit[k]))
  return values.size>1?'Mixed':[...values][0]+' '+unit
 }
 return [['Pipe OD',value('od','mm')],['Insulation',value('insulation','mm')],['Load',value('load','kN')]]
}
export function CourseScene({parts,slot,select,preview=false}:{parts:Part[],slot:number,select:(n:number)=>void,preview?:boolean}){
 const [solo,focus]=useState(false)
 const selected=parts[slot],single=solo&&selected
 const count=runCount(parts)
 return <div className="atPanel atStage cbStage">
  <div className="atBetween"><b><Layers3 size={16}/>{preview?'Product preview':parts.length+' '+(parts.length===1?'station':'stations')+' · '+count+(count===1?' run':' runs')}</b>
   {!preview&&<select aria-label="Inspect station" value={selected?slot:-1} onChange={e=>{select(+e.target.value);focus(+e.target.value!==-1)}}>
    <option value={-1}>Whole assembly</option>{parts.map((p,i)=><option key={p.uid} value={i}>#{i+1} · {p.training!.demand.code}</option>)}
   </select>}
  </div>
  <Viewer p={product('VS')} pipe joined parts={single?[selected]:parts} onSelect={i=>select(single?slot:i)}/>
  {selected&&!preview&&<div className="atPick"><b>#{slot+1} · {selected.label} · {fitLabel(selected)}</b>
    <button onClick={()=>{if(solo)select(-1);focus(!solo)}}>{solo?'Show assembly':'Isolate station'}</button></div>}
  <div className="atMetrics">{metrics(parts,slot).map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
  <p className="cbNote">{note}</p>
 </div>
}

export default function CustomBuilder({scope,available,all,store,seed,Bill}:Props){
 const options=entries.filter(r=>available.has(r.code))
 const [uid]=useState(()=>crypto.randomUUID())
 const [title,name]=useState(seed?seed.title.slice(0,84)+' copy':'My hanger assembly')
 const [parts,setParts]=useState<Part[]>(()=>seed?productsOf(seed).map(fresh):[])
 const [history,record]=useState<Part[][]>([])
 const [slot,select]=useState(-1),[editing,replace]=useState(-1)
 const [query,find]=useState(''),[category,filter]=useState('')
 const [tie,match]=useState(true),[review,finish]=useState(false)
 const [demand,set]=useState(()=>chooseProduct(available.has('VS')?'VS':options[0]?.code??'VS',all))
 const [preview,peek]=useState(false)
 const [line,share]=useState(!!seed&&isFrame(seed)),[pitch,space]=useState(Number(seed?.s.framePitch??600))
 const [practice,simulate]=useState(!!seed&&isFrame(seed))
 const [pipeOD,diameter]=useState<number>(),[lag,insulate]=useState<number>()
 const [busy,lock]=useState(false),[error,fail]=useState('')
 const filtered=options.filter(r=>(!category||category===r.category)&&[r.code,r.title,r.category,r.contact].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const groups=[...new Set(options.map(r=>r.category))]
 const {code,c,fit}=demand,info=practiceProducts.get(code)!
 const {pick,piece,reason}=fitProduct(demand,all,available)
 const prev=history.at(-1)
 const previous=useMemo(()=>prev?.length?customDesign(prev,title,uid):undefined,[prev,title,uid])
 const design=useMemo(()=>parts.length?customDesign(parts,title,uid):undefined,[parts,title,uid])
 const classic=parts.length<=29&&parts.every(p=>p.id==='VS'||p.id==='PA10')
 const simulated=!classic||practice
 const shared=review&&line
 const first=parts[0]?.training?.demand.fit
 const od=pipeOD??(first&&boreFor(first.od)?first.od:114.3)
 const insulation=lag??first?.insulation??0
 const connected=useMemo(()=>{
  if(!shared)return
  try{return {drawing:simulated?buildFrame(parts,title,{pitch,od,insulation},all,available):buildLine(parts,title,pitch,available)}}
  catch(e){return {error:e instanceof Error?e.message:'Check the station settings.'}}
 },[shared,title,pitch,parts,available,simulated,all,od,insulation])
 const current=editing>=0?parts[editing]:parts.at(-1)
 function choose(code:string,same=tie){
  set(chooseProduct(code,all,same?current?.training?.demand.fit:undefined))
  peek(true);fail('')
 }
 function mutate(next:Part[],index=-1){
  if(busy||next.length>150)return
  record(h=>[...h.slice(-19),parts]);setParts(next);select(index);replace(-1);peek(false);fail('')
 }
 function edit(i:number){
  replace(i);select(i);set(parts[i].training!.demand);find('');filter('');peek(true)
  document.querySelector('.cbPicker')?.scrollIntoView({block:'nearest'})
 }
 function move(i:number,offset:number){
  const next=parts.slice()
  next.splice(i+offset,0,...next.splice(i,1));mutate(next,i+offset)
 }
 function allStations(){
  try{
   const pieces=options.map(r=>{
    const size=fitProduct(chooseProduct(r.code,all),all,available)
    if(!size.piece)throw Error(r.code+' · '+size.reason)
    return fresh(size.piece)
   })
   mutate(pieces);share(true);simulate(true);space(600);diameter(114.3);insulate(0)
   name('Shared pipe practice · '+pieces.length+' stations')
   finish(true);window.scrollTo(0,0)
  }catch(e){fail(e instanceof Error?e.message:'Check the sample product sizes.')}
 }
 function add(){
  if(!piece)return
  const i=editing<0?parts.length:editing
  const next=parts.slice()
  next[i]=fresh(piece)
  mutate(next,i)
 }
 async function save(cloud:boolean){
  const drawing=shared?connected?.drawing:design
  if(!drawing||busy)return
  lock(true);fail('')
  const here=location.href
  try{
   if(!shared)checkCourse(drawing,all,available)
   const v=await store.request('',cloud,'POST',drawing)
   store.remember(v,cloud,[])
   if(here===location.href)location.hash='#draw/assembly/'+(cloud?'cloud':'tab')+'/'+v.id
  }catch(e){fail(e instanceof Error?e.message:'Check this drawing before saving.')}
  finally{lock(false)}
 }
 const change=(patch:Partial<Demand>)=>{set({...demand,...patch});peek(true)}
 const number=(k:keyof Fit,label:string)=><label>{label}<input type="number" min={k==='load'?.01:k==='od'?20:0} max={k==='load'?250:k==='od'?1220:200} step=".01"
  value={Number.isFinite(fit[k])?fit[k]:''} onChange={e=>change({fit:{...fit,[k]:e.target.valueAsNumber}})}/></label>
 const showing=!!piece&&(!parts.length||preview)
 const last=store.last()
 return <main className="wrap atLesson cbBuilder">
  <header className="atBetween"><div><div className="atKicker"><Box size={17}/> PHS Draw · Custom assembly</div><h1>Build your own hanger</h1></div>
   <div className="atActions">{!parts.length&&options.length>0&&<button className="primary" onClick={allStations}><Layers3 size={17}/>Try all {options.length} on shared pipes</button>}
   {last&&!parts.length&&<a className="outline" href={'#cad/assembly/'+(last.cloud?'cloud':'tab')+'/'+last.id}>Resume saved tour</a>}
   <a className="outline" href="#draw/assembly">Guided example</a></div>
  </header>
  <ol className="atTrack">{['Choose & size','Review & save','Reopen in CAD','Sync & check BOM'].map((t,i)=><li key={t} className={i===0&&review?'finished':''} aria-current={i===+review?'step':undefined}><span>{i+1}</span>{t}</li>)}</ol>
  <div className="atGrid">
   {connected?.drawing&&simulated?<FrameScene d={connected.drawing} slot={slot} select={select}/>:connected?.drawing?<div className="atPanel atStage">
    <div className="atBetween"><b>Shared pipe · {parts.length} supports</b><span>{pitch} mm spacing</span></div>
    <Viewer p={product('VS')} parts={connected.drawing.custom} onSelect={select}/>
    <p className="cbNote">Static duty with zero spring travel. Rod lengths and spring sizes are recalculated at bare pipe seats. Confirm actual fittings and spacing with PHS.</p>
   </div>:showing||parts.length?<CourseScene parts={showing?[piece!]:parts} slot={showing?-1:slot} select={showing?()=>{}:select} preview={showing}/>:<div className="atStage atPanel cbHold">No valid preview. Correct the sizing inputs or reset the example.</div>}
   <div className="atGuide">
    {!review?<section className="atPanel atCoach cbPicker">
     <div className="atKicker">{editing<0?'Add a station':'Replace station '+(editing+1)} · {options.length} products</div>
     <h2>Choose a product</h2>
     {error&&<p role="alert">{error}</p>}
     <div className="cbFields"><label>Search<input type="search" placeholder="Code or name" value={query} onChange={e=>find(e.target.value)}/></label>
     <label>Category<select value={category} onChange={e=>filter(e.target.value)}><option value="">All categories</option>{groups.map(k=><option key={k}>{k}</option>)}</select></label></div>
     <label>Product · {filtered.length} matches<select aria-label="Assembly product" value={filtered.some(p=>p.code===code)?code:''} onChange={e=>choose(e.target.value)}>
      <option value="" disabled>{filtered.length?'Select from results':'No matching products'}</option>
      {groups.map(k=>filtered.some(p=>p.category===k)&&<optgroup key={k} label={k}>{filtered.filter(p=>p.category===k).map(p=><option key={p.code} value={p.code}>{p.code} · {p.title}</option>)}</optgroup>)}
     </select></label>
     {(query||category)&&<div className="cbResults">{filtered.slice(0,5).map(r=><button key={r.code} onClick={()=>{choose(r.code);find('');filter('')}}>{r.code} · {r.title}</button>)}<button onClick={()=>{find('');filter('')}}>Clear filters</button></div>}
     {parts.length>0&&<label className="cbSame"><input type="checkbox" checked={tie} onChange={e=>{match(e.target.checked);choose(code,e.target.checked)}}/>Use {editing>=0?'this':'the last'} station’s OD and insulation for new choices</label>}
     <div className="cbFields cbSize">
      <label>Nominal bore<select aria-label="Station nominal bore" value={boreFor(fit.od)?fit.od:''} onChange={e=>change({fit:{...fit,od:+e.target.value}})}>
       <option disabled value="">Custom</option>{diameters.map(([dn,od])=><option key={dn} value={od}>DN {dn}</option>)}
      </select></label>
      {number('od','Pipe OD (mm)')}{number('insulation','Insulation (mm)')}{number('load','Load (kN)')}
     </div>
     <details><summary>Service settings · {Number.isFinite(c.temp)?c.temp+' °C':'Check temperature'}</summary><ConditionsBar locked c={c} change={c=>change({c})}/></details>
     <div role="status" className={'cbBasis '+(!piece?'cbInvalid':piece.training?.rev||piece.training?.reference?'cbSim':'')}>
      <strong>{code} · {info.vertical?'Vertical':'Horizontal'} · {info.contact}</strong>
      {piece?<><b>{piece.label}</b> {fitLabel(piece)}{piece.training?.rev||piece.training?.reference?' · Training only, unrated':' · Check the full arrangement with PHS.'}
       <details><summary>Selection details</summary>{pick?.note}</details></>:<>On hold · {reason}</>}
     </div>
     <div className="atActions"><button className="primary" disabled={!piece||!filtered.some(p=>p.code===code)||editing<0&&parts.length>=150} onClick={add}><Plus size={16}/>{editing<0?'Add to assembly':'Replace station'}</button>
      {editing>=0&&<button className="outline" onClick={()=>{replace(-1);peek(false)}}>Cancel edit</button>}
      <button className="outline" onClick={()=>choose(code,false)}>Reset example</button>
      {parts.length>0&&piece&&<button className="outline" onClick={()=>peek(!preview)}>{preview?'Show assembly':'Preview product'}</button>}
     </div>
    </section>:<section className="atPanel atCoach">
     <div className="atKicker">PHS Draw · Review</div><h2>Check your bill</h2>
     <p>{parts.length} stations · Check the diagram, duty and quantities. Save a new drawing to practise sync in PHS CAD.</p>
     <div className={'cbBasis'+(simulated&&line?' cbSim':'')}>
      <label className="cbSame"><input type="checkbox" checked={line} onChange={e=>{share(e.target.checked);select(-1);fail('')}}/>Shared pipe with automatic framing</label>
      {line&&classic&&<label className="cbSame"><input type="checkbox" checked={practice} onChange={e=>simulate(e.target.checked)}/>Use simulated plates and rods at every station</label>}
      {simulated?<><p>One shared pipe per direction. Select a station to see PHS dimensions and simulated fittings. Loads stay individual. Mountings are unrated.</p>
      {shared&&<><div className="cbFields">
       <label>Shared pipe<select aria-label="Shared pipe diameter" value={od} onChange={e=>diameter(+e.target.value)}>{diameters.map(([dn,size])=><option key={dn} value={size}>DN {dn} · {size} mm</option>)}</select></label>
       <label>Insulation (mm)<input aria-label="Shared insulation (mm)" type="number" min={0} max={200} step=".01" value={Number.isFinite(insulation)?insulation:''} onChange={e=>insulate(e.target.valueAsNumber)}/></label>
      </div><p>{frameAxes(parts).map(a=>a==='H'?'Horizontal run':'Vertical riser').join(' + ')} · All products resize to the shared diameter and insulation.</p></>}</>:<p>VS and PA10 · Static sizing with RA2 rods, zero travel and insulation cut back at each seat.</p>}
      {line&&<label>Station spacing (mm)<input type="number" min={200} max={simulated?10000:5000} value={Number.isFinite(pitch)?pitch:''} onChange={e=>space(e.target.valueAsNumber)}/></label>}
      {simulated&&connected?.drawing&&<p role="status">Applied spacing {connected.drawing.spacing} mm. The demo increases spacing to clear products and mounting pads. Minimum for these sizes is {connected.drawing.s.frameMinimum} mm.</p>}
      {connected?.error&&<p role="alert">On hold · {connected.error}. The model and bill retain the unframed stations.</p>}
     </div>
     <label>Assembly name<input maxLength={96} value={title} onChange={e=>name(e.target.value)}/></label>
     <div className="atActions">
      {scope&&<button className="primary" disabled={busy||!!connected?.error} onClick={()=>save(true)}><Cloud size={16}/>Save to demo cloud</button>}
      <button className={scope?'outline':'primary'} disabled={busy||!!connected?.error} onClick={()=>save(false)}>Save in this tab</button>
      <button className="outline" disabled={busy} onClick={()=>{select(-1);finish(false);fail('')}}>Back to builder</button>
     </div>
     {error&&<p role="alert">{error}</p>}
    </section>}
    {!shared&&<section className="atPanel cbList">
     <div className="atBetween"><h2>Stations · {parts.length}</h2>{!review&&history.length>0&&<button className="outline" onClick={()=>{record(history.slice(0,-1));setParts(prev!);select(-1);replace(-1);peek(false);fail('')}}><RotateCcw size={14}/>Undo</button>}</div>
     {!parts.length&&<p>Add your first product, then choose another. Select Review and save to connect the stations on shared pipes with beams, rods and plates.</p>}
     {parts.length>0&&<ol>{parts.map((p,i)=><li key={p.uid} data-current={i===slot}>
      <button className="cbRow" onClick={()=>{select(i);peek(false)}}><strong>{i+1} · {p.label}</strong><small>{courseKey(p).replaceAll('/',' · ')} mm · {p.training!.demand.fit.load} kN · {fitLabel(p)}</small></button>
      {!review&&<div>
       <button onClick={()=>edit(i)} aria-label={'Edit station '+(i+1)}>Edit</button>
       <button aria-label={'Duplicate station '+(i+1)} disabled={parts.length>=150} onClick={()=>mutate([...parts.slice(0,i+1),fresh(p),...parts.slice(i+1)],i+1)}><Copy/></button>
       <button aria-label={'Move station '+(i+1)+' up'} disabled={!i} onClick={()=>move(i,-1)}><ArrowUp/></button>
       <button aria-label={'Move station '+(i+1)+' down'} disabled={i===parts.length-1} onClick={()=>move(i,1)}><ArrowDown/></button>
       <button aria-label={'Remove station '+(i+1)} onClick={()=>mutate(parts.filter(t=>t!==p))}><Trash2/></button>
      </div>}
     </li>)}</ol>}
     {!review&&parts.length>0&&<p>Choose shared pipes and automatic framing in the review step.</p>}
     {!review&&parts.length>0&&<button className="primary" disabled={editing>=0} onClick={()=>{peek(false);select(-1);finish(true);window.scrollTo(0,0)}}><Check size={17}/>Review and save</button>}
    </section>}
    <aside>Training only. Simulated geometry and sample workbook selections have no engineering rating. Verify the assembly with PHS before project use. Tab drawings expire when the tab closes.</aside>
   </div>
   {connected?.drawing?<Bill design={connected.drawing} slot={slot} select={select}/>:design&&<Bill design={design} previous={previous} slot={slot} select={i=>{select(i);peek(false)}}/>}
  </div>
 </main>
}
