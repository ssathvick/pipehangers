import {useMemo,useRef,useState} from 'react'
import {Box,Cylinder,Play,RotateCcw,BookOpen,ChevronDown} from 'lucide-react'
import {models,assetsById,resolve,example,familyIds,offers,profileFor,type Demand} from './training'
import {useCatalog} from './publicCatalog'
import {bareSeat,boreFor,diameters,validFitValue,limits,type Fit} from './demoFit'
import {formatLimit,sourceFor} from './demoSizing'
import {ConditionsBar} from './SizingDemo'
import {canSize} from './accessories'
import Viewer from './Viewer'
import Tour from './Tour'
import type {Product} from './catalog'
import './productStudy.css'

export default function ProductStudy({p,variants,scope}:{p:Product,variants?:string[][],scope:string}){
 const {connections,byId}=useCatalog()
 const id=p.id,asset=assetsById[id],model=models[id]
 const all=useMemo(()=>[...connections.values()].filter(a=>a.imported),[connections])
 const options=offers(id,all)
 const [d,change]=useState<Demand>(()=>example(id,all))
 const [pipe,showPipe]=useState(true),[variant,choose]=useState(-1)
 const instrument=useRef<(cmd:string)=>void>(()=>{})
 const {fit,c}=d
 const valid=(Object.keys(limits) as (keyof Fit)[]).every(k=>validFitValue(k,fit[k]))&&fit.load>0
 const [previous,save]=useState(fit)
 function update(next:Demand){
  change(next);choose(-1)
  const v=next.fit
  if((Object.keys(limits) as (keyof Fit)[]).every(k=>validFitValue(k,v[k]))&&v.load>0)save(v)
 }
 const values=valid?fit:previous
 const initial=example(id,all)
 const {pick,reason}=valid?resolve(d,all,new Set(byId.keys())):{pick:undefined,reason:''}
 const service=familyIds.has(id)
 const source=model.kind==='Original component'?'Includes PHS components':model.kind==='Adapted base'?'Adapted PHS base':'Reconstructed assembly'
 const preset=(od:number)=>update({...d,fit:{...fit,od}})
 const set=(k:keyof Fit,value:number)=>update({...d,fit:{...fit,[k]:value}})
 const ratio=(k:'x'|'y'|'thread')=>{
  const n=c.factors?.[k],base=initial.c.factors?.[k]
  return n!=null&&base!=null&&Number.isFinite(n)&&n>=0?(n+10)/(base+10):1
 }
 // This visual travel factor is never returned to sizing, drawings or the BOM.
 const proportion=Math.min(1.6,Math.max(.7,Math.pow(ratio('x')*ratio('y')*ratio('thread'),.18)))
 const key=variant>=0&&variants?.[variant]?.[1]
 const surface=bareSeat(id)?'Exposed pipe':values.insulation?'Insulated pipe':'Bare pipe'
 const field=(k:keyof Fit,name:string,unit:string)=><label>{name}<span className="studyNumber">
 <input type="number" aria-label={name+' ('+unit+')'} min={k==='load'?.01:limits[k][0]} max={limits[k][1]} step=".01"
 value={Number.isNaN(fit[k])?'':fit[k]} aria-invalid={!validFitValue(k,fit[k])||k==='load'&&fit.load<=0} onChange={e=>set(k,e.target.valueAsNumber)}/><span>{unit}</span></span></label>
 const nominal=boreFor(fit.od)
 return <section className="study" data-family={id} aria-label="Interactive product study">
 <header className="studyHeader"><strong><Box size={17}/>{p.code}</strong><b className="studyTitle">{p.name}</b><span>3D · {asset.vertical?'Vertical':'Horizontal'}</span></header>
 {key?<Viewer key={key} p={{...p,id:key}}/>:<Viewer key={id} catalogue p={p} instrument={instrument} pipe={pipe} study={{fit:values,proportion}}/>}
 <div className="studyTools">
 <Tour role="study" product={id} scope={scope} key={scope+id}/>
 <button aria-pressed={pipe&&!key} onClick={()=>{if(key){choose(-1);showPipe(true)}else showPipe(!pipe)}}><Cylinder size={15}/>{key?'Assembly':pipe?'Hide pipe':'Show pipe'}</button>
 {!key&&<button onClick={()=>instrument.current('assemble')}><Play size={15}/>Play assembly</button>}
 <button onClick={()=>{update(initial);showPipe(true);instrument.current('reset')}}><RotateCcw size={14}/>Reset</button>
 </div>
 {variants&&<div className="studyViews"><button aria-pressed={!key} onClick={()=>choose(-1)}>Live 3D</button>{variants.map(([text],i)=><button key={text} aria-pressed={variant===i} onClick={()=>choose(i)}>{text}</button>)}</div>}
 <div className="studyPanel">
 <div className="studyLabel"><b>Simulate a fit</b><span>{surface} · Ø {+(values.od+2*values.insulation).toFixed(2)} mm</span></div>
 <div className="studyInputs">
 <label>Pipe size<select aria-label="Nominal pipe size" value={nominal||''} onChange={e=>preset(diameters.find(a=>a[0]===+e.target.value)![1])}>
 <option disabled value="">Custom</option>{diameters.map(([dn])=><option key={dn} value={dn}>DN {dn}</option>)}</select></label>
 {field('od','Pipe OD','mm')}{field('insulation','Insulation','mm')}{field('load','Load','kN')}
 </div>
 {key&&<p>Viewing a fixed reference. Edit a value to return to the simulation.</p>}
 {!valid&&<p className="studyError" role="alert">Showing the last valid fit. Enter OD 20–1220 mm, insulation 0–200 mm and load 0.01–250 kN, with up to two decimals.</p>}
 <details className="studyMore"><summary>Service &amp; sizing inputs <ChevronDown size={15}/></summary>
 {options.length>0&&<label>Approved service<select value={d.profile} onChange={e=>{const a=options.find(a=>profileFor(a)===e.target.value)!;update({...d,profile:profileFor(a),fit:{...d.fit,od:a.od,insulation:a.dims[5]}})}}>
 {options.map(a=><option value={profileFor(a)} key={a.code}>{a.service} · {a.axis} · DN {a.nb}</option>)}</select></label>}
 <ConditionsBar locked c={c} change={c=>update({...d,c})}/>
 </details>
 {valid&&<div className={'studyResult'+(!pick?' review':'')} role="status">
 {pick?<><strong>{canSize(id)||pick.rev?'Catalogue reference':'Component reference'} · {pick.label}</strong>
 {pick.page&&<a href={sourceFor(pick.id,pick.page,pick.book)} target="_blank" rel="noreferrer"><BookOpen size={14}/> p. {pick.page}</a>}
 <p>{pick.limit?formatLimit(pick.limit)+' kN · ':''}{c.temp} °C · {pick.rev?'Reviewed service case R'+pick.rev:pick.note}</p></>:
 <><strong>{service&&!options.length?'Engineering review required':'No catalogue match'}</strong>
 <p>{service&&!options.length?'A confirmed service case is needed for automatic sizing.':reason||'Check the pipe dimensions, duty and service inputs.'}</p></>}
 </div>}
 <details className="studyMore provenance"><summary>{source} · {model.parts} parts <ChevronDown size={15}/></summary>
 <p>{model.file}{model.sources.length?' · '+model.sources.join(' · '):''}</p>
 <p>{asset.contact}. Pipe diameter and insulation change the model proportions. Load and movement adjust the illustrated span. The assembly sequence shows the relative positions of components.</p></details>
 <p className="studyNote">Illustrative geometry only. Confirm load, material, clearance and mounting before use. These inputs do not change saved projects.</p>
 </div></section>
}
