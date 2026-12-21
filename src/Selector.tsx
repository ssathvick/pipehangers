import {Help} from './Guide'
import Tour from './Tour'
import {takeQuick} from './discovery'
import {ComponentFields} from './ComponentFields'
import {canSize,linkedFigure,resetFigure,profile,holdReason} from './accessories'
import {useCatalog} from './publicCatalog'
import {evidence} from './provenance'
import {useState} from 'react'
import {ClipboardList,SlidersHorizontal,ChevronDown,SquarePen,DraftingCompass,FileText,CheckCircle2,Info,TriangleAlert,Mail,Printer} from 'lucide-react'
import {type Product,product,modes,names,pdf} from './catalog'
import {select,defaults,type Criteria,type Match} from './selection'
import './tools.css'
function initialSpec(p?:Product){
 const s={...defaults}
 if(p&&linkedFigure(p.id))Object.assign(s,resetFigure(p.id))
 if(p?.mode===3)s.clamp=p.id
 if(p?.mode===4)s.strutClamp=p.id
 if(p?.id==='V1')s.layout='Vertical'
 if(p?.id==='VSH')s.series='High load'
 if(p?.id==='VSF')s.type='F'
 if(p?.id==='SL07DS')s.dust='Yes'
 if(p?.mode===5)s.temp='25'
 if(p?.mode===6){s.guide=['CGS-C','CGS-D'].includes(p.id)?'Yes':'No';s.lift=['CGS-B','CGS-D'].includes(p.id)?'Yes':'No'}
 return s
}
const examples:Criteria[]=[
 {load:'5',move:'15'},{load:'10',move:'100'},{load:'15',length:'2000'},{load:'2',nb:'100',temp:'300'},{load:'4',nb:'300',temp:'350'},{load:'35',temp:'25',move:'23',other:'10'},{load:'40',temp:'-160',nb:'200'},{load:'12'},{load:'4',move:'20'},{load:'30',move:'60'}]
const labels=['Support vertical load through thermal travel','Maintain effort through vertical movement','Resist axial loads at a fixed pin spacing','Attach a hanger to a pipe','Connect a strut or snubber to a pipe','Allow movement on a low-friction surface','Insulate and restrain a cold line','Suspend an assembly from threaded rod','Control vibration with a preloaded spring','Restrain shock while allowing thermal movement','Check a component against its own catalog row']
export function Options({label,v,set,items}:{label:string,v:string,set:(x:string)=>void,items:string[]}){
 return <span className="select"><select aria-label={label} value={v} onChange={e=>set(e.target.value)}>{items.map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={16}/></span>
}
export default function Selector({initial,open,quick,scope}:{scope:string,initial?:Product,quick?:boolean,open:(p:Product)=>void}){
 const {byId}=useCatalog()
 const [prefill]=useState(()=>quick&&initial?takeQuick(initial.id):undefined)
 const [mode,change]=useState(initial&&linkedFigure(initial.id)?10:initial&&initial.mode>=0?initial.mode:0),[s,update]=useState<Criteria>(()=>({...initialSpec(initial),...prefill})),[results,result]=useState<Match[]|null>(()=>prefill?select(mode,s):null),[more,expand]=useState(false)
 const matches=results?.filter(m=>byId.has(m.id)&&(mode!==10||byId.has(s.figure)))
 const figure=mode===10?profile(s.figure,s.variant):undefined
 const held=mode===9?'HS':initial&&!canSize(initial.id)&&initial.mode===-1?initial.id:''
 function example(){
  const r=figure?.first
  if(r){
   update({...s,unit:'kN',load:'0.5',nb:String(r.nb||100),temp:'100',thread:r.r?String(r.r):'',strutSize:'RS-1',flange:'100',spanS:'500',eyeLength:'500',height:String(r.height||r.adjust?.[0]||500)})
  }else update({...s,...examples[mode],unit:'kN'} as Criteria)
  result(null)
 }
 function set(k:string,v:string){result(null);expand(false);update({...s,[k]:v})}
 function field(k:string,title:string,unit='',lo=0,hi?:number){
  return <label className="field">{title}<div className="unit"><input required type="number" min={lo} max={hi} step={k==='nb'&&mode!==6?1:'any'} placeholder="Enter value" value={s[k]} onChange={e=>set(k,e.target.value)}/>{unit&&<span>{unit}</span>}</div></label>
 }
 function option(k:string,label:string,items:string[]=['No','Yes']){
  return <label className="field">{label}<Options label={label} v={s[k]} set={v=>set(k,v)} items={items}/></label>
 }
 function submit(){
  if(held)return
  result(select(mode,s));expand(false)
  if(innerWidth<900)requestAnimationFrame(()=>document.querySelector('.recommendations')?.scrollIntoView({behavior:'smooth',block:'start'}))
 }
 function carry(m:Match,to:string){sessionStorage.setItem('phs.pick',JSON.stringify({m,s,mode}));location.hash=to+'/'+m.id+'/selection'}
 return <main className="wrap inside tools">
 <div className="pagehead"><div className="guideHeading"><h1>Product Selector</h1><Help topic="select"/><Tour role="selector" product={initial?.id} key={scope} scope={scope}/></div><a href="#catalog" className="outline">Browse catalog</a></div>
 <p>{prefill?'Preliminary matches use the settings shown below. Review the mounting, limits and design conditions before using any preliminary match.':'Enter the design conditions to find a preliminary match in the PHS selection tables.'}</p>
 <div className="work">
 <form className="paper pad inputs" data-pa2={mode===3&&s.clamp==='PA2'||undefined} onSubmit={e=>{e.preventDefault();submit()}}>
 <div className="sectionhead"><h2><SlidersHorizontal/> Requirements</h2><button type="button" className="reset" onClick={()=>{update(initialSpec(mode===10&&initial&&linkedFigure(initial.id)||mode===initial?.mode?initial:undefined));result(null)}}>Reset</button></div>
 <label className="field">Application<Options label="Application" v={modes[mode]} items={modes} set={v=>{const i=modes.indexOf(v);change(i);update({...defaults,temp:i===5?'25':''});result(null)}}/></label>
 <p className="help">{labels[mode]}.</p>
 <div className="fields">
 {mode===10&&<ComponentFields s={s} change={x=>{result(null);update({...s,...x})}}/>}
 {field('load',mode<2?'Operating load':'Design load','',.000001)}
 {option('unit','Load unit',['kN','N','kgf'])}
 {[0,1,5,8,9].includes(mode)&&field('move',mode===5?'X movement (±)':mode===8?'Deflection':mode===9?'Travel required':'Vertical movement','mm')}
 {mode===0&&<>{option('direction','Cold to hot',['Up','Down'])}{field('variation','Max. variation','%',0,100)}{option('type','Mounting type',['A','B','C','D','E','F'])}{option('series','Spring series',['Automatic','Standard','High load'])}{option('range','Travel range',['Automatic','VS1','VS2','VS3','VS4','VS5'])}</>}
 {mode===1&&option('layout','Suspension',['Horizontal','Vertical'])}
 {mode===2&&field('length','Pin-to-pin length','mm',1)}
 {mode===3&&option('clamp','Clamp type',['PA2','PA3','PA4','PA6','PA7','PA10'])}
 {mode===4&&option('strutClamp','Clamp type',['RY3','RY4','RP5'])}
 {[3,4,6].includes(mode)&&field('nb','Nominal bore','mm',1)}
 {mode===6&&<small>For NPS ½ steel with 21.3 mm OD, use DN15. The catalogue lists this row as Nom. 12.5.</small>}
 {mode===5&&field('other','Y movement (±)','mm')}
 {([4,5,6].includes(mode)||mode===3&&s.clamp!=='PA10')&&field('temp','Temperature','°C',mode===6?-196:0)}
 {mode===6&&<>{option('insulation','Insulation (mm)',['80','100','130','150','180','200','250'])}{option('density','Density (kg/m³)',['160','240','320'])}<label className="field">Cradle length (mm)<select value={s.cradle||''} onChange={e=>set('cradle',e.target.value)}><option value="">Shortest match</option>{[150,300,450,600].map(a=><option key={a}>{a}</option>)}</select></label>{option('guide','Lateral guides')}{option('lift','Anti-lift')}</>}
 {mode===5&&option('dust','Dust seal')}
 {mode===7&&option('rod','Rod type',['RA2','RA3'])}
 </div>
 <p className="help">{['Include attachments in the hot load. Types A–E are hangers and Type F is base mounted. The PHS chart restricts VS4 and VS5 sizes 1–15. Type G and high-load H3 require manual review.','Includes overtravel of 10% or 25 mm, whichever is greater. Suspended models only.','Use the total pin spacing in the installed condition.','PA2 is unlagged, PA3 is three-bolt, PA4, PA6 and PA7 are riser clamps, and PA10 is a clevis hanger.','Confirm attachment geometry and pin compatibility in the PDF.','PHS publishes these loading ranges at 25 °C only.','Vertical bearing only. Lateral and uplift ratings remain on hold.','RA2 is a hanger rod. RA3 is an all-thread rod.','Check the allowable reaction against your stress analysis.','PHS must confirm the specific model and operating limits.','Only listed sizes are eligible. Verify connections and material before issue.'][mode]}</p>
 {held?<p className="notice">On hold · {holdReason(held)}</p>:<button type="submit" className="primary fill"><SlidersHorizontal size={17}/>{figure?.first?.fit?'Find dimensional matches':'Find matching products'}</button>}
 <button className="example" type="button" disabled={!!held||mode===10&&!figure?.first} onClick={example}>Fill example values</button>
 </form>
 <section className="recommendations">
 {!matches?<div className="paper empty"><ClipboardList/><h2>Matching products</h2><p>Complete the requirements to see model codes, selection calculations and the original catalog pages.</p>{initial&&initial.mode===mode&&<img src={initial.img} alt={initial.name}/>}</div>:matches.length===0?<div className="paper empty"><TriangleAlert/><h2>No verified table match</h2>{s.figure==='PR2'&&mode===10&&+s.nb===100&&<p>PR2-100 is on hold. Printed height limits conflict.</p>}<p>These requirements fall outside the indexed rows or need a project-specific check. Keep your design limits and request a review from PHS.</p><a className="outline" href="mailto:info@pipehangers.co.in"><Mail size={16}/>Contact engineering</a><a className="outline" href="#resources">View source catalogs</a></div>:
 <><div className="sectionhead"><h2>{matches.length} {matches.length===1?'candidate':'candidates'}</h2><button className="outline noprint" onClick={()=>print()}><Printer size={16}/>Print</button></div>
 {matches.slice(0,more?matches.length:3).map((m,i)=>{
 const p=byId.get(m.id)!,ref=evidence(m.id,m.code,s.temp)
 return <article className="paper pad match" key={m.code}>
 <div className="matchtitle"><img src={p.img} alt=""/><div><small className={m.review?'review':'pass'}>{m.review?<Info size={15}/>:<CheckCircle2 size={15}/>}{m.fit?'Fit only · rating on hold':m.review?'Engineering review':i===0?'First table match':'Alternative'}</small><h2>{m.code}</h2><button onClick={()=>open(p)}>{p.name}</button></div></div>
 <ul>{m.details.map(d=><li key={d}>{d}</li>)}</ul><p className="help">{m.note}</p>
 {ref&&<p className="help"><strong>{ref.scope}{ref.grade?' · '+ref.grade:''}</strong> · {ref.note} <a href={ref.href} target="_blank" rel="noreferrer">{ref.source}</a></p>}
 <a className="book" href={pdf(m.book,m.page)} target="_blank" rel="noreferrer"><FileText size={17}/>{names[m.book]} · p. {m.page}</a>
 {canSize(m.id)&&<div className="buttons noprint"><button className="primary" onClick={()=>carry(m,'draw')}><SquarePen size={17}/>Use in PHS Draw</button><button className="outline" onClick={()=>carry(m,'cad')}><DraftingCompass size={17}/>Open in CAD</button></div>}
 </article>})}
 {matches.length>3&&<button className="outline" onClick={()=>expand(!more)}>{more?'Show fewer':'Show all matches'}</button>}</>}
 <div className="notice"><Info size={19}/><p>Preliminary selection only. Confirm loads, material, temperature, movement, attachment geometry and hydrotest conditions with a qualified piping engineer before ordering or fabrication.</p></div>
 </section></div></main>
}

