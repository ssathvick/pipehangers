import {useState} from 'react'
import {RotateCcw,SlidersHorizontal} from 'lucide-react'
import {boreFor,diameters,limits,validFitValue} from './demoFit'
import type {Fit} from './demoFit'
import './fitControls.css'

const fields=[
 ['od','Pipe outside diameter','mm',.1],
 ['insulation','Insulation thickness','mm',1],
 ['load','Load','kN',.1]
] as const
export default function FitControls({value,active,onChange,count,total,running,sizing,onInvalid}:{
 sizing?:boolean,onInvalid?:()=>void,
 value:Fit,active:boolean,onChange:(next:Fit|null)=>void,count:number,total:number,running:boolean
}){
 const [draft,edit]=useState<Partial<Record<keyof Fit,string>>>({})
 const values={...value,...draft}
 const invalid=fields.find(([key])=>values[key]===''||!validFitValue(key,Number(values[key])))
 function set(key:keyof Fit,raw:string,typing=false){
  const next={...draft,[key]:raw}
  if(!typing)delete next[key]
  edit(next)
  const v={...value,...next,[key]:raw}
  if(!fields.some(([k])=>v[k]===''||!validFitValue(k,Number(v[k]))))
   onChange({od:Number(v.od),insulation:Number(v.insulation),load:Number(v.load)})
  else if(sizing)onInvalid?.()
 }
 function reset(){edit({});onChange(null)}
 return <section className="fitPanel" aria-label="Pipe and load settings">
 <div className="fitHeading"><strong><SlidersHorizontal size={17}/>Simulation inputs</strong>
 <span className="fitStatus" role="status">{sizing?(invalid?'Check inputs':!total?'On hold':running?'Checking '+count+' / '+total:'Catalogue limits'):invalid?'Last valid fit retained':running?(active?'Reconnecting ':'Connecting ')+count+' / '+total:active?(count===total?'Applied to all 99 products':'Custom settings'):'Individual samples'}</span>
 <button type="button" onClick={reset} disabled={!active&&!Object.keys(draft).length}><RotateCcw size={15}/>{sizing?'Reset inputs':'Reset samples'}</button></div>
 <div className="fitFields">
 {fields.map(([key,name,unit,step])=>{
  const [min,max]=limits[key]
  return <div className="fitField" key={key}>
  <div><label htmlFor={'fit-'+key}>{name}</label>
   <div className="fitNumber"><input id={'fit-'+key} type="number" inputMode="decimal" aria-label={name+' ('+unit+')'} min={min} max={max} step="0.01"
    aria-invalid={invalid?.[0]===key} value={values[key]} onChange={e=>set(key,e.target.value,true)}
    onBlur={()=>{if(!invalid)edit({})}}/><span>{unit}</span></div>
  </div>
  <div>
   <input type="range" min={min} max={max} step={step} value={value[key]} aria-label={name+' slider'} aria-valuetext={value[key]+' '+unit}
    onChange={e=>set(key,e.target.value)} />
   {key==='od'&&<select aria-label="Nominal bore preset" value={boreFor(value.od)||sizing&&[1066.8,1219.2].includes(value.od)?value.od:''} onChange={e=>set('od',e.target.value)}>
    <option disabled value="">Custom OD</option>
    {diameters.map(([dn,mm])=><option key={dn} value={mm}>DN {dn} · {mm} mm</option>)}
   {sizing&&<><option value={1066.8}>PR1/3 · 1066.8 mm</option><option value={1219.2}>PR1/3 · 1219.2 mm</option></>}
   </select>}
  </div></div>
 })}
 </div>
 {invalid?<div className="fitError" role="alert">Enter {invalid[1].toLowerCase()} between {limits[invalid[0]][0]} and {limits[invalid[0]][1]} {invalid[2]} with up to two decimal places.</div>:
 <div className="fitHelp">{sizing?'Use the design load at one support. Catalogue matches are preliminary. Simulation only · no changes to products or projects.':'Changes apply to all 99 products in all three simulators. Load adjusts the illustrated width along the pipe. No load capacity is calculated.'}</div>}
 </section>
}
