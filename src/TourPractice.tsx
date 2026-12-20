import {useState} from 'react'
import {CircleCheck,RefreshCw} from 'lucide-react'
import {select,defaults} from './selection'
import type {Lesson} from './tourLessons'
import {practiceProducts,type TrialProps} from './tourLibrary'
import {useCatalog} from './publicCatalog'
import {catalogSearch} from './figureSearch'

function SearchExercise({trial,changeTrial}:TrialProps){
 const [q,search]=useState('')
 const {items}=useCatalog()
 const hits=q.trim()?catalogSearch(items,q).filter(p=>practiceProducts.has(p.id)):[]
 return <><label>Practice search<input type="search" value={q} placeholder={'Try '+trial.code} onChange={e=>search(e.target.value)}/></label>
 {q.trim()&&<div role="status" className={hits.length?'walkYes':'walkTry'}>{hits.length?hits[0].code+' · '+hits[0].name+(hits.length>1?' · '+hits.length+' results':''):'No match. Try a shorter name.'}</div>}
 {hits[0]&&hits[0].id!==trial.code&&<button className="walkAction" onClick={()=>changeTrial({code:hits[0].id})}>Practise with {hits[0].id}</button>}
 {hits[0]?.id===trial.code&&<div>Selected for the 3D exercise</div>}</>
}

/** Exercises own their inputs. No project or staff API is available to this component. */
export default function TourPractice({step,...inputs}:{step:Lesson}&TrialProps){
 const [v,set]=useState(''),[stage,advance]=useState(0),[response,say]=useState('')
 const [pick,choose]=useState(-1)
 function done(message:string){say(message);advance(2)}
 const field=(label:string,placeholder:string,numeric=false)=><label>{label}
  <input value={v} autoComplete="off" spellCheck={false} maxLength={96} inputMode={numeric?'decimal':'text'} placeholder={placeholder} onChange={e=>set(e.target.value)}/></label>
 const answer=(ok:boolean,text:string)=><div className={ok?'walkYes':'walkTry'} role="status">{ok&&<CircleCheck size={16}/>}{text}</div>
 const exercise=()=>{
  if(step.check){
   const [question,options,key,hint]=step.check
   return <><b>{question}</b><div className="walkOptions">{options.map((opt,i)=>
    <button key={i} aria-pressed={i===pick} className={pick===i?(i===key?'correct':'retry'):''} onClick={()=>choose(i)}>{opt}</button>)}</div>
    {pick>=0&&answer(pick===key,pick===key?hint:'Try again. '+hint)}</>
  }
  if(stage===2)return <>{answer(true,response)}<button className="walkAgain" onClick={()=>{advance(0);set('')}}><RefreshCw size={14}/>Try again</button></>
  const n=Number(v),valid=Number.isFinite(n)&&n>=0&&v.trim()!==''
  switch(step.exercise){
   case 'search':return <SearchExercise {...inputs}/>
   case 'number':return <>{field('Type a practice tag','Try PH-001')}{v&&answer(!!v.trim(),v.trim()?'Training area / '+v.trim():'Enter a tag.')}</>
   case 'load':{
    const matches=valid&&n>0&&n<=250?select(0,{...defaults,move:'15',load:v}):[]
    return <>{field('Operating load in kN','Try 5',true)}
     {v&&answer(!!matches.length,matches.length?matches[0].code+' · '+matches.length+' preliminary candidates. Compare another load.':'Try 5 kN for a chart match. No selection has been applied.')}</>
   }
   case 'diameter':return <>{field('Insulation on one side in mm','Try 50',true)}
    {v&&answer(valid&&n<=200,valid&&n<=200?'Overall diameter = 114.3 + 2 × '+n+' = '+Number((114.3+2*n).toFixed(2))+' mm':'Use 0 to 200 mm.')}</>
   case 'coordinate':return <><label>Move the sample rod along X <output>{pick<0?0:pick-50} mm</output>
    <input type="range" min="0" max="100" step="5" value={pick<0?50:pick} onChange={e=>choose(+e.target.value)}/></label>
    <svg viewBox="0 0 260 64" aria-label="Rod offset from a fixed point" role="img">
     <path d="M12 8H248M12 57H248" stroke="#98b3cb" strokeWidth="6"/>
     <path d="M130 8V57" strokeDasharray="4 2" stroke="#158072" strokeWidth="2"/>
     <g transform={'translate('+(pick<0?130:30+2*pick)+' 0)'} fill="#c5570a"><rect x="-3" y="10" width="6" height="44"/><rect x="-9" y="8" width="18" height="8"/><rect x="-9" y="49" width="18" height="8"/></g>
    </svg></>
   case 'grade':return <>{field('Project grade for this sample only','Try SAMPLE-A')}{v&&answer(true,'Sample bill · Item 2 · '+v+' · reference unchanged')}</>
   case 'amount':return <>{field('Rate per item in ₹','Try 150',true)}{v&&answer(valid&&n<1e9,valid&&n<1e9?'3 items × ₹'+n+' = ₹'+(3*n).toLocaleString('en-IN',{maximumFractionDigits:2}):'Enter a valid unit price.')}</>
   case 'code':return <>{field('Replace TRAIN-01A with TRAIN-01B','New product code')}{v&&answer(v.trim()==='TRAIN-01B',v.trim()==='TRAIN-01B'?'Updated sample code. ID TRAIN-01 stays fixed.':'Keep TRAIN-01 and change only the suffix to B.')}</>
   case 'return':
   case 'submit':{
    const back=step.exercise==='return'
    return <>{field(back?'Give the designer a reason':'Explain the sample change',back?'Request the revision number':'Code B per training sheet R2')}
    <button className="walkAction" disabled={!v.trim()} onClick={()=>done(back?'Sample returned with your comment. The previous version stays public.':'Sample is pending manager review. Nothing has been published.')}>{back?'Return sample for changes':'Submit sample for review'}</button></>
   }
   case 'release':return <><b>TRAIN-01A → TRAIN-01B</b><div>Training sheet R2 · Published</div>
    {stage===0?<button className="walkAction" onClick={()=>advance(1)}>Approve sample</button>:<>
     <div>Release this sample to the practice catalogue?</div>
     <div className="walkOptions"><button onClick={()=>advance(0)}>Cancel</button><button onClick={()=>done('Practice approval complete. No live listing changed.')}>Confirm sample approval</button></div></>}</>
   case 'save':return <><b>PH-001 · {stage?'v1 · Saved in exercise':'Unsaved practice drawing'}</b>
    <button className="walkAction" onClick={()=>stage?done('Opened PH-001 · v1 in this exercise. No cloud project created.'):advance(1)}>{stage?'Reopen sample':'Simulate Save to cloud'}</button></>
  }
 }
 if(!step.check&&!step.exercise)return null
 return <div className="walkLab"><small>{step.check?'Quick check':'Try it here · sample only'}</small>{exercise()}</div>
}
