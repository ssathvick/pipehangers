import {RefreshCw,BookOpen} from 'lucide-react'
import {boreFor,diameters,type Fit} from './demoFit'
import {formatLimit,sourceFor} from './demoSizing'
import {guidance,matchTrial,settings} from './tourFit'
import {seedTrial,type TrialProps} from './tourLibrary'
import {useCatalog} from './publicCatalog'
import {ConditionsBar} from './SizingDemo'
import TourProducts from './TourProducts'

export default function TourSizer({compact=false,...exercise}:TrialProps&{compact?:boolean}){
 const {trial,changeTrial}=exercise
 const {byId}=useCatalog()
 const {code,c,fit}=settings(trial)
 const {match,row,simulated,reason,label}=matchTrial(trial,new Set(byId.keys()))
 const edit=(k:keyof Fit,value:number)=>changeTrial({code,c,fit:{...fit,[k]:value}})
 const number=(k:keyof Fit,title:string,max:number,min=0)=><label>{title}
  <input type="number" inputMode="decimal" min={min} max={max} step=".01" value={Number.isFinite(fit[k])?fit[k]:''}
   onChange={e=>edit(k,e.target.valueAsNumber)}/></label>
 const fields=<>
  <div className="walkFitFields">
   <label>Nominal bore<select aria-label="Practice nominal bore" value={boreFor(fit.od)?fit.od:''} onChange={e=>edit('od',+e.target.value)}>
    <option value="" disabled>Custom OD</option>
    {diameters.map(([dn,od])=><option key={dn} value={od}>DN {dn}</option>)}
   </select></label>
   {number('od','Pipe OD (mm)',1220,20)}
   {number('insulation','Insulation (mm)',200)}
   {number('load','Load (kN)',250,.01)}
  </div>
  <details key={code} className="walkService">
   <summary>Service settings · {Number.isFinite(c.temp)?c.temp+' °C':'check temperature'}</summary>
   <ConditionsBar locked c={c} change={next=>changeTrial({code,fit,c:next})}/>
  </details>
  <div className="walkFitResult" data-basis={reason?'hold':simulated?'simulation':row?.inputs?'component':'catalogue'} role="status">
   <strong>{reason?'On hold':label}</strong>
   {reason||(!match?<span>{row?.size?'Demo workbook · Unrated. The sample code and mounting are for training only.':'No workbook size for this pipe. Geometry only · Unrated. Reset to try both sample sizes.'}</span>:<>
    <span>{row?.inputs?'Component only':'Catalogue match'} · {formatLimit(match.limit)} kN limit</span>
    <a href={sourceFor(match.id,match.page,match.book)} target="_blank" rel="noopener noreferrer"><BookOpen/>Chart · p. {match.page}</a>
    <details><summary>Selection notes</summary>{match.note}</details></>)}
  </div>
  <button className="walkAgain" onClick={()=>changeTrial(seedTrial(code))}><RefreshCw/>Reset example</button>
 </>
 return <section className="walkFit" aria-label="Practice sizing">
  <TourProducts {...exercise}/>
  {compact?<details className="walkEdit"><summary>Change size and load</summary>{fields}</details>:<>
   <p>{guidance(code)}</p>{fields}
  </>}
 </section>
}
