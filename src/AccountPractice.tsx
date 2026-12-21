import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {BookOpen,Check,CheckCircle2,KeyRound,List,MailCheck,RotateCcw,ShieldCheck,UserRoundPlus,X} from 'lucide-react'
import {accountLessons,type Topic} from './accountLessons'
import {manual} from './Guide'
import './accountPractice.css'

const icons={register:UserRoundPlus,verify:MailCheck,reset:KeyRound,backup:ShieldCheck}
const topics=Object.keys(accountLessons) as Topic[]
// Only a step number is kept on this device. The practice screen has no access to account values.
const key=(id:Topic)=>'phs.account.practice.1.'+id
function read(id:Topic){
 try{
  const saved=Number(localStorage.getItem(key(id)))
  if(Number.isInteger(saved)&&saved>=0&&saved<=accountLessons[id].steps.length+1)return saved
 }catch{}
 return 0
}
export default function AccountPractice({initial,close}:{initial:Topic|'menu',close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null)
 const [topic,select]=useState(initial),[index,set]=useState(()=>{
  if(initial==='menu')return 0
  const at=read(initial)
  return at>accountLessons[initial].steps.length?0:at
 })
 const [wrong,retry]=useState(false),[noImage,hide]=useState(false)
 const current=topic==='menu'?null:accountLessons[topic]
 const step=current?.steps[index],total=(current?.steps.length??0)+1
 const height=step?.[0]==='verify'?248:290
 function go(id:Topic|'menu',n=0){
  retry(false);hide(false);select(id);set(n)
  if(id!=='menu')try{localStorage.setItem(key(id),String(n))}catch{}
 }
 useLayoutEffect(()=>{
  const root=dialog.current!
  root.showModal()
  return ()=>root.close()
 },[])
 useEffect(()=>{
  heading.current?.focus({preventScroll:true})
  dialog.current?.scrollTo(0,0)
 },[topic,index])
 const complete=index===total
 return <dialog className="acctPractice" aria-labelledby="practiceTitle" ref={dialog}
  onCancel={e=>{e.preventDefault();close()}}>
  <div className="acctTop">
   <button type="button" onClick={()=>go('menu')} disabled={!current}><List size={18}/>Account tours</button>
   <button type="button" aria-label="Close guided tour" onClick={close}><X size={21}/></button>
  </div>
  <div className="acctInside">
   <div className="acctTraining"><ShieldCheck size={17}/>Practice only · No emails or account changes</div>
   <h2 id="practiceTitle" ref={heading} tabIndex={-1}>{current?current.title:'What would you like to practise?'}</h2>
   {!current?<><p>Choose a tour. Select the highlighted controls on sample screens. You can resume on this device.</p>
    <div className="acctChoices">{topics.map(id=>{
     const tour=accountLessons[id],Icon=icons[id],at=read(id),count=tour.steps.length+1
     return <button key={id} type="button" onClick={()=>go(id,at===count?0:at)}>
      <Icon size={23}/><span><b>{tour.title}</b><small>{tour.intro}</small></span>
      <em>{at===count?<><Check size={16}/>Replay</>:at?'Resume '+(at+1)+'/'+count:count+' steps'}</em>
     </button>
    })}</div></>:<>
    <div className="acctMeter"><progress aria-label="Tour progress" max={total} value={Math.min(total,index+1)}/><strong>{complete?'Complete':'Step '+(index+1)+' of '+total}</strong></div>
    {step?<div aria-live="polite">
     <h3>{step[3]}</h3><p>{step[4]}</p>
     {!noImage&&<div className="acctSample" style={{aspectRatio:'480 / '+height}}>
      <img alt="" draggable={false} key={step[0]} onError={()=>hide(true)} src={'/account-guide/'+step[0]+'.jpg'}
       style={{width:'100%',top:-(step[1]/height)*100+'%'}}/>
      <button type="button" className="acctSpot" aria-label={'Practise '+step[3]} onClick={()=>go(topic,index+1)}
       style={{left:step[2][0]/4.8+'%',top:(step[2][1]-step[1])/height*100+'%',width:step[2][2]/4.8+'%',height:step[2][3]/height*100+'%'}}/>
     </div>}
     <small>{noImage?'Use Next to continue without the image.':'Select the highlighted area or choose Next. No typing needed.'}</small>
    </div>:complete?<div className="acctDone" role="status"><CheckCircle2 size={35}/><h3>Tour complete</h3><p>{current.why}</p><p>Close the tour to use the real form.</p></div>:
    <div className="acctQuiz"><h3>{current.question}</h3>
     {current.choices.map((answer,i)=><button type="button" key={answer} onClick={()=>i===current.answer?go(topic,total):retry(true)}>{answer}</button>)}
     {wrong&&<p role="alert">{current.why} Try again.</p>}
    </div>}
    <div className="acctControls">
     {complete?<button type="button" onClick={()=>go(topic)}><RotateCcw size={16}/>Replay</button>:<button type="button" onClick={()=>index?go(topic,index-1):go('menu')}>{index?'Back':'All tours'}</button>}
     <a target="_blank" rel="noopener noreferrer" href={manual+'#'+current.guide}><BookOpen size={17}/>Full guide</a>
     {step?<button type="button" className="acctNext" onClick={()=>go(topic,index+1)}>Next</button>:complete?<button type="button" className="acctNext" onClick={close}>Done</button>:null}
    </div>
   </>}
  </div>
 </dialog>
}
