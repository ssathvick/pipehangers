import {useRef,useState} from 'react'
import {BookOpen,Box,ChevronDown,ChevronLeft,ChevronRight,Layers,Maximize2,Pause,Play,Rotate3D,SlidersHorizontal,RotateCcw,Search,Columns3} from 'lucide-react'
import {applicationPaths,applicationNames} from './navigation'
import {useCatalog,fetchCatalog} from './publicCatalog'
import {quickTasks,stageQuick,comparisonPath} from './discovery'
import {type Product} from './catalog'

import Viewer from './Interactive'

type Open=(p:Product)=>void
const ids=['H1','VS','RS','PA2','CGS-A','HS','SL07','UA2']
export function Showroom({open}:{open:Open}){
 const {byId,status}=useCatalog()
 const models=ids.flatMap(id=>byId.has(id)?[byId.get(id)!]:[])
 const [index,pick]=useState(0),[pause,stop]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 const current=models[index%models.length]
 const control=useRef<(action:string)=>void>(()=>{})
 const [split,expand]=useState(false),[ready,setReady]=useState(false)
 function cycle(delta:number){
  pick((index+delta+models.length)%models.length)
  expand(false);setReady(false)
 }
 return <>
 <section className="showroom">
 <div className="frame stageGrid">
 <div className="intro">
 <div className="kicker">Engineered in India</div>
 <h1>Pipe Hangers<br/><span>&amp;</span> Supports</h1>
 <p>Explore industrial pipe supports in 3D, size a hanger and take your selection into PHS Draw or PHS CAD.</p>
 <div className="calls"><a href="#catalog" className="solid"><BookOpen/>Explore catalog</a><a className="tourBtn" href="#factory"><Box/>3D factory tour</a></div>
 </div>
 <div className="instrument" aria-label="Interactive product showcase">
 <svg className="dial" viewBox="0 0 600 600" fill="none" stroke="currentColor" aria-hidden="true">
 <circle cx="300" cy="300" r="268"/><circle cx="300" cy="300" r="221" strokeDasharray="3 6"/>
 {Array.from({length:120},(_,i)=><path key={i} d={'M300 23v'+(i%10===0?21:i%5===0?13:6)} transform={'rotate('+3*i+' 300 300)'}/>)}
 <path d="M300 0v600M0 300h600" strokeDasharray="18 6 2 6"/>
 </svg>
 {current?<><div className="showObject">
 <Viewer key={current.id} p={current} showcase instrument={control} onReady={setReady} paused={pause} onInteract={()=>stop(true)} onOpen={()=>open(current)}/>
 </div>
 <div className="modelFine">
 {ready&&<><button aria-pressed={split} aria-label="Exploded view" title="Exploded view" onClick={()=>{expand(!split);control.current('explode')}}><Layers/></button>
 <button aria-label={pause?'Resume motion':'Pause motion'} title={pause?'Resume motion':'Pause motion'} onClick={()=>stop(!pause)}>{pause?<Play/>:<Pause/>}</button>
 <button aria-label="Reset model" title="Reset model" onClick={()=>{control.current('reset');expand(false);stop(true)}}><RotateCcw/></button></>}
 <button aria-label="Inspect product" title="Inspect product" onClick={()=>open(current)}><Maximize2/></button>
 </div>
 <div className="readout">
 <button className="cycle" aria-label="Previous model" onClick={()=>cycle(-1)} disabled={models.length<2}><ChevronLeft/></button>
 <div aria-live="polite">
 <button onClick={()=>open(current)}>{current.name}</button>
 <div><span>{String(index%models.length+1).padStart(2,'0')} / {String(models.length).padStart(2,'0')}</span>{ready?<><Rotate3D/>{split?'Exploded view':'Drag to rotate'}</>:'View product'}</div>
 </div>
 <button className="cycle" aria-label="Next model" onClick={()=>cycle(1)} disabled={models.length<2}><ChevronRight/></button>
 </div></>:status==='error'?<button className="outline" onClick={fetchCatalog}>Retry catalog</button>:<div className="loadingModel">{status==='loading'?'Loading products…':'No featured products available'}</div>}
 </div></div>
 </section>
 <QuickSize/>
 </>
}
function QuickSize(){
 const {byId}=useCatalog()
 const [key,choose]=useState('VS'),[load,setLoad]=useState(''),[amount,setAmount]=useState(''),[direction,change]=useState('Up'),[temp,setTemp]=useState('')
 const available=quickTasks.filter(t=>byId.has(t.id))
 const task=available.find(t=>t.id===key)??available[0]
 return <section className="quicksize" aria-label="Quick sizing">
 <form className="frame" onSubmit={e=>{
  e.preventDefault()
  if(!task)return
  const values={load,unit:'kN',[task.other]:amount,...(task.mode===0?{direction}:{}),...(task.mode===3?{temp}:{})}
  stageQuick({id:task.id,values})
  location.hash='selector/'+task.id+'/quick'
 }}>
 <div className="quickTitle"><SlidersHorizontal/><div><h2>Quick sizing</h2><a href="#selector">Full product selector</a></div></div>
 {task&&<>
 <label>Support type<div><select value={task.id} onChange={e=>{choose(e.target.value);setAmount('')}}>{available.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><ChevronDown/></div></label>
 <label>{task.mode<2?'Operating load':'Design load'}<div><input required type="number" min="0.000001" step="any" placeholder="Enter load" value={load} onChange={e=>setLoad(e.target.value)}/><span>kN</span></div></label>
 <label>{task.label}<div><input required type="number" min={task.min} step={task.mode===3?1:'any'} placeholder="Enter mm" value={amount} onChange={e=>setAmount(e.target.value)}/><span>mm</span></div></label>
 {task.mode===0?<label>Cold to hot<div><select value={direction} onChange={e=>change(e.target.value)}><option>Up</option><option>Down</option></select><ChevronDown/></div></label>:task.mode===3?<label>Temperature<div><input required type="number" min="0" step="any" placeholder="Enter °C" value={temp} onChange={e=>setTemp(e.target.value)}/><span>°C</span></div></label>:<div className="brief">{task.mode===1?'Horizontal suspension':'Axial restraint'}</div>}
 <button className="solid" type="submit"><Search/>Find matches</button>
 </>}
 </form></section>
}

const contexts=[
 {image:'/company/refinery.webp',ids:['VS','H1','V1'],title:'Thermal movement',body:'Compare spring hangers for lines that rise or fall as they heat up. Have the operating load, cold-to-hot travel and available headroom ready.',guide:'site-erection-storage',link:'Installation guides'},
 {image:'/factory/media/fabrication.webp',ids:['PA2','PA3','PA4'],title:'Pipe attachments',body:'Review horizontal and riser clamps against the line size and insulation. Check the service temperature, material and rod connection with the project team.',guide:'other-services',link:'Engineering services'},
 {image:'/company/cryogenics1.jpg',ids:['CGS-A','CGS-B','CGS-C'],title:'Insulated supports',body:'Compare guided and anti-lift options. The selector screens vertical bearing loads. Ask PHS to review uplift, lateral forces and thermal contraction.',guide:'cryogenics',link:'Cryogenic supports'},
 {image:'/company/Rigid-Struts1.jpg',ids:['RS','RSA','HS'],title:'Movement restraints',body:'Review rigid struts and hydraulic snubbers by connection spacing and restraint function. Snubbers require a project-specific dynamic review by PHS.',guide:'services',link:'Site inspections'}
]
export function Applications({open,topic}:{open:Open,topic?:string}){
 const [tab,set]=useState(0)
 const standalone=topic!==undefined
 const n=standalone?Math.max(0,applicationPaths.indexOf(topic)):tab
 const current=contexts[n],{byId}=useCatalog()
 const Heading=standalone?'h1':'h2'
 const items=current.ids.flatMap(id=>byId.has(id)?[byId.get(id)!]:[])
 return <section className={'usecases frame area'+(standalone?' standalone':'')}>
 <div className="kicker">Applications</div><Heading>Find supports by application</Heading>
 <div className="useTabs">{applicationNames.map((name,i)=><button key={name} aria-pressed={n===i} onClick={()=>{if(standalone)location.hash='applications/'+applicationPaths[i];else set(i)}}>{name}</button>)}</div>
 <div className="useContent" aria-live="polite">
 <img key={applicationNames[n]} src={current.image} loading="lazy" alt=""/>
 <div><h3>{current.title}</h3><p>{current.body}</p>
 <div className="useParts">{items.map(p=><button key={p.id} title={p.name} onClick={()=>open(p)}>{p.code}</button>)}</div>
 <div className="calls">{items.length>1&&<a className="solid" href={comparisonPath(items.map(p=>p.id))}><Columns3/>Compare products</a>}
 <a className="guide" href={'#'+current.guide}>{current.link}</a></div></div>
 </div>
 </section>
}
