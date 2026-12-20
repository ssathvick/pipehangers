import {Help} from './Guide'
import Tour from './Tour'
import {useEffect,useRef,useState} from 'react'
import {BookOpen,Box,CheckCircle2,DraftingCompass,Layers,Plus,RefreshCw,Search,X} from 'lucide-react'
import {seatLayer,seatNote} from './demoSeats'
import {assetsById,example,models,modelId,sameSize,resolveFit,offers,profileFor,envelope,occurrence,newDrawing,familyIds,type Demand} from './training'
import {profileUpdates} from './catalogueRun'
import {caseById,geometryCases} from './geometryRules'
import {checkWrap,wrapFamily} from './clampWrap'
import {formatLimit,sourceFor} from './demoSizing'
import {ConditionsBar} from './SizingDemo'
import {diameters,boreFor,type Fit} from './demoFit'
import {product} from './catalog'
import {useCatalog} from './publicCatalog'
import {part,type Design,type Part} from './drawing'
import {loadN} from './selection'
import {directions} from './cad'
import Viewer from './Viewer'
import './training.css'

type Editor={applyGeometry?:(custom:Part[])=>void,resize?:()=>void,d:Design,active:Part,full:boolean,place:(p:Part,where:string,design:Design)=>void}
type Props={scope?:string,initial?:string,editor?:Editor,open?:(d:Design,cad:boolean)=>void}
export default function TrainingCatalog({initial,editor,open,scope}:Props){
 const {byId,connections}=useCatalog()
 const ids=Object.keys(models).filter(k=>byId.has(k)),available=new Set(ids),all=Array.from(connections.values())
 const [q,search]=useState(''),[group,filter]=useState('')
 const [start]=useState(()=>initial&&available.has(initial)?initial:ids[0])
 function preset(id:string,key:string){
  const row=caseById.get(id)
  if(!row||row.family!==key)return example(key,all)
  const {od,insulation,load,conditions,profile,wrap}=row
  return {code:key,fit:{od,insulation,load},wrap,profile,c:conditions as Demand['c']}
 }
 const [d,set]=useState<Demand>(()=>editor?.active.training?.demand??preset(editor?'':location.hash.split('/')[2],start||'VS'))
 const [pipe,show]=useState(true),[where,put]=useState('Right'),[keep,pin]=useState(false)
 const visible=ids.filter(k=>(!group||assetsById[k].category===group)&&[k,byId.get(k)?.name,byId.get(k)?.description,assetsById[k].category,assetsById[k].contact].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 const {code,fit,c,profile}=d
 const a=assetsById[code],entry=byId.get(code)
 const family=familyIds.has(code)
 const profiles=offers(code,all).filter((p,i,rows)=>rows.findIndex(r=>profileFor(r)===profileFor(p))===i)
 const saved=editor?.active.training
 const referenceFit=saved&&saved.demand.code===code&&saved.demand.profile===profile?saved.reference??(saved.drawing?{od:saved.demand.fit.od,insulation:0}:saved.demand.fit):undefined
 const {pick,reason}=resolveFit(d,all,available,referenceFit)
 const schedules=geometryCases.filter(r=>r.family===code)
 const drawing=pick?.drawing&&checkWrap(pick.drawing,fit.od,fit.insulation)
 function choose(k:string){
  if(!k)return
  const next=example(k,all)
  if(keep){next.fit=fit;next.c.temp=c.temp;if(d.wrap&&wrapFamily(k))next.wrap=true}
  set(next)
 }
 function changeQuery(text:string,category:string){
  search(text);filter(category)
  const matches=ids.filter(k=>(!category||assetsById[k].category===category)&&[k,byId.get(k)?.name,byId.get(k)?.description,assetsById[k].category,assetsById[k].contact].join(' ').toLowerCase().includes(text.trim().toLowerCase()))
  const exact=matches.find(k=>k===text.trim().toUpperCase())
  if(exact||!matches.includes(code))choose(exact??matches[0])
 }
 if(!ids.length)return <p role="status">No demonstration models are available.</p>
 const title=editor?'Size & insert':'Digital catalogue'
 function field(key:keyof Fit,label:string){
  return <label>{label}<input type="number" aria-label={label} step=".01" min={key==='load'?.01:0} value={Number.isFinite(fit[key])?fit[key]:''}
   onChange={e=>set({...d,fit:{...fit,[key]:e.target.valueAsNumber}})}/></label>
 }
 const sized=pick&&occurrence(d,pick)
 const id=sized?modelId(sized):code
 const object=assetsById[id]
 const reference=object&&{...part(id,0,1,1,1),...envelope(id)}
 const empty=!visible.length||!a||!entry||!visible.includes(code)
 const info=models[id]
 const mounted=pick?.geometry?.mount
 const layer=mounted?undefined:seatLayer(id,pick?.geometry?.id)
 const isExample=JSON.stringify(d)===JSON.stringify(example(code,all))
 return <div data-tour-root="" className={'tc '+(editor?'tcInset':'wrap')}>
 <header><div><span className="tcKicker">PHS · DEMO LIBRARY</span><h1>{title}</h1></div>
 <div className="guideHeading"><Help topic="sync" section={0}/>{scope&&!editor&&<Tour role="training" product={code} scope={scope}/>}</div><span className="tcCount"><Box size={18}/>{visible.length} of {ids.length} products</span></header>
 <div className="tcFind">
 <label><span><Search size={15}/> Find a product</span><input type="search" value={q} placeholder="Code, name or application" onChange={e=>changeQuery(e.target.value,group)}/></label>
 <label>Category<select aria-label="Catalogue category" value={group} onChange={e=>changeQuery(q,e.target.value)}><option value="">All categories</option>{[...new Set(ids.map(k=>assetsById[k].category))].map(g=><option key={g}>{g}</option>)}</select></label>
 <label>Product<select aria-label="Catalogue product" value={empty?'':code} onChange={e=>choose(e.target.value)}>{empty&&<option value="">Choose a product</option>}{visible.map(k=><option key={k} value={k}>{k} · {byId.get(k)?.name}</option>)}</select></label>
 <button className="outline" onClick={()=>changeQuery('','')}>Clear filters</button>
 </div>
 {empty?<p className="tcEmpty">No matching product. Clear the filters or enter another code.</p>:<>
 <section className="tcSplit">
 <article className="tcModel">
 <div className="tcIntro"><strong>{code}</strong><div><h2>{entry.name}</h2><span>{a.category} · {a.vertical?'Vertical riser':'Horizontal pipe'} · {a.contact}</span></div></div>
 <div className="tcStage">
 <Viewer p={product(id)} pipe={pipe} parts={[sized??reference]}/>
 <button aria-pressed={pipe} className="tcPipe" onClick={()=>show(!pipe)}>{pipe?'Hide pipe':'Show pipe'}</button>
 </div>
 <div className="tcFacts"><span><Box size={16}/>{mounted||drawing?pick?.label:info.file}</span><span>{mounted?'Approved mounting':drawing?'Catalogue dimensions':(info.parts+(layer?.inserts.length??0))+' mesh parts'}</span><span>{pick?.geometry?.revision?'Reviewed demo fit':drawing?'Steel contact':sized?'Simulated fit':'Reference size'}</span></div>
 <div className="tcNotes">{mounted&&<p data-mount={pick?.geometry?.id}>Manager-approved demo mounting · bearing Ø{mounted[3]} mm · radial gap {+mounted[10].toFixed(3)} mm. Refer to the checked drawing for hardware and fabrication details.</p>}{layer&&<p data-seat={pick?.geometry?.id}>{seatNote(id,pick?.geometry?.id)} {fit.insulation>0?'The amber jacket is the contact surface.':'The blue pipe is the contact surface.'}</p>}<p>{entry.description}</p>
 <details><summary>Model and catalogue sources</summary>
 <p>{info.kind==='Original component'?'Includes original PHS components.':info.kind==='Adapted base'?'Adapted PHS base.':'Blender reconstruction.'} {info.sources.join(' · ')}</p>
 {pick&&pick.id!==id&&<p>The PCS overview shows the family model. The BOM uses the selected {pick.id} size.</p>}
 {pick?.page&&<a href={sourceFor(pick.id,pick.page,pick.book)} target="_blank" rel="noreferrer"><BookOpen size={16}/> View chart · page {pick.page}</a>}</details>
 </div>
 </article>
 <section className="tcForm" aria-label="Automatic sizing">
 <div className="tcHead"><h2>Automatic sizing</h2><button onClick={()=>set(example(code,all))}><RefreshCw size={14}/>{isExample?'Example inputs':'Reset example'}</button></div>
 {schedules.length>0&&<label className="gpPreset">Pipe geometry cases
 <select aria-label="Pipe geometry cases" value={pick?.geometry?.id??''} onChange={e=>set(preset(e.target.value,code))}>
 <option value="">Select a test profile</option>{schedules.map(r=><option key={r.id} value={r.id}>{r.id} · Ø {r.od} / {r.insulation} mm · {r.load} kN{r.wrap?' · hot':''}</option>)}</select></label>}
 <div className="tcFields">
 {family&&<label className="tcWide">Approved demo case<select value={profile} onChange={e=>{const row=profiles.find(x=>profileFor(x)===e.target.value)
 if(row)set({...d,profile:e.target.value,fit:{...fit,od:row.od,insulation:row.dims[5]}})}}>
 {!profiles.some(p=>profileFor(p)===profile)&&<option value="">No matching approval</option>}
 {profiles.map(x=><option key={x.code} value={profileFor(x)}>{x.service} · DN {x.nb} · {x.dims[5]} mm · {x.axis}</option>)}</select></label>}
 <label>Nominal bore<select aria-label="Nominal bore" value={boreFor(fit.od)||''} onChange={e=>{const x=diameters.find(([n])=>n===+e.target.value);if(x)set({...d,fit:{...fit,od:x[1]}})}}>
 <option disabled value="">Custom OD</option>{diameters.map(([n])=><option key={n} value={n}>DN {n}</option>)}</select></label>
 {field('od','Outside diameter (mm)')}{field('insulation','Insulation (mm)')}{field('load','Load (kN)')}
 <ConditionsBar locked c={c} change={c=>set({...d,c})}/>
 </div>
 {wrapFamily(code)&&<div className="tcKeep"><label><input type="checkbox" checked={!!d.wrap} onChange={e=>set({...d,wrap:e.target.checked})}/> Hot service · insulation outside clamp</label>
 <a href="/catalogues/significance-of-pipe-size-part-ii.pdf#page=2" target="_blank" rel="noreferrer">PHS Newsletter 27</a></div>}
 <div className="tcKeep"><label><input type="checkbox" checked={keep} onChange={e=>pin(e.target.checked)}/> Keep pipe, load and temperature when switching</label>
 {editor&&<button onClick={()=>set({...d,c:{...c,temp:Number(editor.d.s.temp)},fit:{od:editor.d.od,insulation:editor.d.insulation,load:loadN(editor.d.s)/1000}})}>Use project inputs</button>}</div>
 <div className={'tcAnswer'+(!pick?' tcHold':pick.reference?' tcSimulated':'')} role="status">
 {pick?<><span><CheckCircle2 size={16}/>{pick.geometry?.revision?'Reviewed demo geometry · R'+pick.geometry.revision:pick.reference?'Simulated fit · unrated':(drawing?'Catalogue clamp only':pick.rev?'Demo approval · R'+pick.rev:'Catalogue match')+' · '+formatLimit(pick.limit!)+' kN limit'}</span>
 <strong data-size={pick.label}>{pick.label}</strong>
 {pick.spec&&<p><b>BOM · {pick.spec}{/^[\d.]+ ×/.test(pick.spec)?' mm':''}</b></p>}<p>{pick.note}</p>{layer&&<p>The gap in the BOM is the workbook clearance. It is separate from the contact check at the {fit.insulation?'insulation':'pipe'} surface.</p>}{drawing&&<p><a href={sourceFor(code,drawing.page)} target="_blank" rel="noreferrer">Clamp drawing · p. {drawing.page}</a> · <a href={'/catalogues/complete.pdf#page='+drawing.complete} target="_blank" rel="noreferrer">Complete catalogue · p. {drawing.complete}</a></p>}</>:<><strong>Selection on hold</strong><p>{reason}</p></>}
 </div>
 {editor?<div className="tcInsert"><label>Placement<select aria-label="Placement" value={where} onChange={e=>put(e.target.value)}>
 {directions.map(dir=><option key={dir} value={dir}>{dir}{['Left','Right','In front'].includes(dir)?' of':''} active part</option>)}<option value="replace">Replace active part</option></select></label>
 <button className="primary" disabled={!pick||editor.full&&where!=='replace'} onClick={()=>pick&&editor.place(sized!,where,newDrawing(d,pick))}><Plus size={17}/>{where==='replace'?'Replace part':'Insert part'}</button>
 {editor.full&&where!=='replace'&&<p>150 parts reached. Replace an existing part.</p>}</div>:
 <div className="tcActions">{[false,true].map(cad=><button className={cad?'outline':'primary'} key={String(cad)} disabled={!pick} onClick={()=>pick&&open?.(newDrawing(d,pick),cad)}>{cad?<DraftingCompass size={18}/>:<Layers size={18}/>}Insert in PHS {cad?'CAD':'Draw'}</button>)}</div>}
 <p className="tcHelp">Demo only. Unlisted dimensions use a simulated fit when the reference duty is valid. The BOM counts the selected product once. Pipe references, mounting hardware in the illustration and mesh parts are excluded. Model dimensions are illustrative.</p>
 </section>
 </section></>}
 </div>
}

export function TrainingTools({editor,pipe,show}:{editor:Editor,pipe:boolean,show:(value:boolean)=>void}){
 const {byId,connections}=useCatalog()
 const [visible,set]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const {active,d}=editor
 const stamped=d.custom.filter(p=>p.training)
 const all=Array.from(connections.values()),available=new Set(byId.keys())
 const held=stamped.filter(p=>!sameSize(p,all,available))
 const changes=held.length&&editor.applyGeometry?profileUpdates(d,all,available):undefined
 const model=models[modelId(active)],meta=active.training
 useEffect(()=>{
  if(!visible)return
  const modal=dialog.current!
  modal.showModal()
  return ()=>modal.close()
 },[visible])
 return <div className="tcTools">
 <div><button className="primary" onClick={()=>set(true)}><Box size={17}/>Size &amp; insert</button>
 {editor.resize&&<button className="outline" onClick={editor.resize}>Resize assembly</button>}
 {model&&<span>{meta?.geometry?.mount?'Reviewed contact surfaces':meta?.drawing?meta.drawing+" · catalogue geometry":model.file+" · "+(model.parts+(seatLayer(active.id,meta?.geometry?.id)?.inserts.length??0))+" mesh parts"}</span>}
 {d.custom.every(p=>!!p.training)&&meta&&<button className="outline" onClick={()=>show(!pipe)}>{pipe?'Hide pipe':'Show pipe'}</button>}</div>
 {editor.resize&&<p>DN{d.s.nb} · OD {d.od} mm · {d.insulation} mm insulation · {d.s.load} kN per support · bare seats · demonstration only</p>}
 {!editor.resize&&meta&&<p>{meta.geometry?meta.geometry.id+' · '+(meta.geometry.revision?'Demo review R'+meta.geometry.revision:'Simulated')+' · '+meta.geometry.span+' mm axial span':meta.drawing?'Steel contact · hot arrangement':meta.reference?'Simulated fit · unrated':meta.rev?'Demo approval R'+meta.rev:'Catalogue selection'} · OD {meta.demand.fit.od} mm · {meta.demand.fit.insulation} mm insulation · {meta.demand.fit.load} kN · {meta.demand.c.temp} °C. Save a product project to resize it in Plant Link, or use Size &amp; insert.</p>}
 {meta?.geometry?.mount&&<p>Reviewed mounting · bearing Ø{meta.geometry.mount[3]} mm · gap {+meta.geometry.mount[10].toFixed(3)} mm</p>}
 {meta?.geometry&&!meta.geometry.mount&&seatLayer(active.id,meta.geometry.id)&&<p>{seatNote(active.id,meta.geometry.id)}</p>}
 {!editor.resize&&!!stamped.length&&<p>Model extents include simulated hardware. The BOM uses the selected component. Each inserted size keeps its own inputs.</p>}
 {!!held.length&&<p role="alert">Recheck {held.map(p=>p.label).join(', ')}. The current part or approval no longer matches the selection.</p>}
 {!!changes?.count&&<button className="outline" onClick={()=>editor.applyGeometry?.(changes.custom)}>Update {changes.count} pipe profiles in this drawing</button>}
 {visible&&<dialog ref={dialog} className="tcDialog" aria-label="Size and insert product" onCancel={()=>set(false)}>
 <button className="tcClose" aria-label="Close library" onClick={()=>set(false)}><X size={21}/></button>
 <TrainingCatalog initial={active.id} editor={{...editor,place:(...args)=>{editor.place(...args);set(false)}}}/>
 </dialog>}
 </div>
}
