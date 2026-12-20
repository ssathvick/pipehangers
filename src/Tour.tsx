import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowLeft,ArrowRight,ArrowUpRight,Check,CirclePlay,Compass,List,Pause,RotateCcw,X,ZoomIn,ZoomOut} from 'lucide-react'
import {lessons,titles,type Lesson,type Scene,type Role} from './tourLessons'
import {readTrial,seedTrial,type Trial} from './tourLibrary'
import {demoId} from './demo'
import {manual} from './Guide'
import TourProducts from './TourProducts'
import {canSize} from './accessories'
export function AssemblyLink({intro=false}:{intro?:boolean}){
 return <a href={'/?demo='+(demoId||'workbook')+'#draw/assembly'} target="_blank" rel="noopener" className={intro?'walkAssembly':'walkAssemblyShort'}>
 <span>{intro?'Build a hanger assembly':'Assembly tour'}</span><ArrowUpRight size={16}/>
 {intro&&<small>Choose from 99 products in PHS Draw, reopen in PHS CAD and practise two-way sync in three simulators.</small>}</a>
}
const TourSizer=lazy(()=>import('./TourSizer'))
const TourPractice=lazy(()=>import('./TourPractice'))
const TourPipe=lazy(()=>import('./TourPipe'))
import './tour.css'

type Props={role:Role,scope:string,product?:string,onScene?:(s:Scene|null)=>void}
type Mark={index:number,finished:boolean,trial?:Trial}
const fresh={index:-1,finished:false}
function progress(key:string,length:number):Mark{
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null')
  if(Number.isInteger(saved?.index)&&saved.index>=0&&saved.index<length&&typeof saved.finished==='boolean'){
   saved.trial=readTrial(saved.trial)
   return saved
  }
 }catch{/* Private browsing may disable local storage. */}
 return fresh
}
function targetFor(root:HTMLElement,step:Lesson){
 const t=step.target
 if(!t)return null
 const el=t.startsWith('@')?[...root.querySelectorAll<HTMLElement>('.inputs label.field')].find(label=>label.firstChild?.textContent?.trim().startsWith(t.slice(1))):root.querySelector<HTMLElement>(t)
 return el&&el.getClientRects().length?el:null
}
function useSpotlight(root:HTMLElement,step:Lesson|undefined,showSample:boolean){
 const ring=useRef<HTMLDivElement>(null),card=useRef<HTMLDivElement>(null)
 const [sample,useSample]=useState(false)
 useLayoutEffect(()=>{
  if(!step||showSample)return
  const target=targetFor(root,step)
  useSample(!target)
  if(!target)return
  const focus=ring.current!,box=card.current!
  let frame=0
  function locate(){
   if(!target?.isConnected||!target.getClientRects().length){useSample(true);return}
   const w=window.visualViewport?.width||innerWidth,h=window.visualViewport?.height||innerHeight
   const narrow=w<880
   const margin=narrow?10:22
   const cw=Math.min(400,w-2*margin)
   box.style.width=cw+'px'
   box.style.maxHeight=(h-(narrow?Math.max(104,h*.29):margin*2))+'px'
   const ch=box.offsetHeight
   const rect=target.getBoundingClientRect()
   const flipped=rect.left+rect.width/2>w/2
   const cx=narrow?margin:flipped?margin:w-cw-margin
   const cy=narrow?h-ch-margin:(h-ch)/2
   box.style.left=cx+'px';box.style.top=cy+'px'
   const topPad=Math.max(12,(document.querySelector('.sitebar')?.getBoundingClientRect().height??0)+6)
   const limit=narrow?cy-16:h-16
   const visible=Math.max(50,limit-topPad)
   const ty=topPad+Math.max(0,(visible-rect.height)/2)
   const dest=Math.max(0,window.scrollY+rect.top-ty)
   if(root instanceof HTMLDialogElement){
    root.scrollTo({top:root.scrollTop+rect.top-ty,behavior:'instant'})
   }else window.scrollTo({top:dest,behavior:'instant'})
   const r=target.getBoundingClientRect()
   const left=Math.max(!narrow&&flipped?cx+cw+14:6,r.left-5)
   const right=Math.min(!narrow&&!flipped?cx-14:w-6,r.right+5)
   const bounds=root instanceof HTMLDialogElement?root.getBoundingClientRect():null
   const top=Math.max(bounds?.top??5,r.top-5),bottom=Math.min(limit,bounds?.bottom??h,r.bottom+5)
   if(right-left<30||bottom-top<19){useSample(true);return}
   Object.assign(focus.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'})
  }
  const rerun=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(locate)}
  const ob=new ResizeObserver(rerun)
  ob.observe(target);ob.observe(box);ob.observe(root)
  window.addEventListener('resize',rerun)
  window.visualViewport?.addEventListener('resize',rerun)
  locate()
  return ()=>{ob.disconnect();cancelAnimationFrame(frame);window.removeEventListener('resize',rerun);window.visualViewport?.removeEventListener('resize',rerun)}
 },[root,step,showSample,sample])
 return {ring,card,sample}
}

// Percentage bounds on the 1440 x 980 training screens. Open a close-up on
// the control in question instead of dropping readers at the top left.
type Area=[number,number,number,number]
const areas:Record<string,Area>={
 'bench-checks':[18,21,64,18],'bench-drawing-sets':[18,39,65,17],
 'bench-3d-transfer':[18,49,43,19],'bench-settings':[18,31,64,31],
 set:[18,61,65,32],pcf:[18,25,65,30],versions:[26,52,48,16],
 exports:[76,18,20,57],link:[32,56,37,32],paper:[13,14,72,39],
 library:[5,27,27,32],actions:[10,44,37,8],add:[13,39,49,10],
 submit:[12,65,49,19],pending:[10,41,83,13],diff:[13,55,47,12],
 approve:[11,77,48,16],return:[13,67,48,20],review:[10,29,50,31],
 case:[11,36,49,26],register:[12,37,79,25],mounts:[8,1,84,30],
 engineering:[9,4,82,24],plugins:[5,12,90,14],practice222:[9,36,46,8],
 assemblyTour:[5,25,90,21],catalog:[6,24,53,8],save:[58,10,16,8],
 selector:[8,35,36,46],results:[44,26,45,33],drawing:[6,49,25,41],
 location:[6,50,25,36],bom:[6,9,87,17],compliance:[34,7,62,28],
 cad:[6,46,26,43],draw:[5,20,26,28],side:[35,26,59,49],
 plan:[35,26,59,49],elevation:[35,26,59,49],designer:[8,20,84,17]
}
function areaFor(s:Lesson):Area{
 if(s.area)return s.area
 if(s.picture==='mounts'&&s.topic==='families')return [8,33,84,17]
 if(s.picture==='mounts'&&s.topic==='excel')return [8,54,84,13]
 if(s.picture==='add'&&s.target==='.teamPreview')return [12,49,50,42]
 if(s.picture==='submit'&&s.exercise!=='submit')return [12,27,50,37]
 return areas[s.picture]??[6,12,88,70]
}
function Example({step}:{step:Lesson}){
 const [zoom,change]=useState(false)
 const box=useRef<HTMLDivElement>(null)
 const [x,y,w,h]=areaFor(step)
 useLayoutEffect(()=>{
  const el=box.current!
  el.scrollTo(zoom?(x+w/2)*el.scrollWidth/100-el.clientWidth/2:0,zoom?(y+h/2)*el.scrollHeight/100-el.clientHeight/2:0)
 },[zoom,x,y,w,h])
 return <section className={'walkPhoto'+(zoom?' magnified':'')}>
  <div><span>Sample screen</span><button onClick={()=>change(!zoom)}>{zoom?<ZoomOut/>:<ZoomIn/>}{zoom?'Fit screen':'Enlarge'}</button></div>
  <div className="walkImage" ref={box}><div className="walkStage">
   <img width="1440" height="980" alt={step.title+' · sample PHS screen'} src={'/tour/'+step.picture+'.jpg'}/>
   <button className="walkZone" aria-label={zoom?'Close detail':'Enlarge highlighted area'} onClick={()=>change(!zoom)}
    style={{left:x+'%',top:y+'%',width:w+'%',height:h+'%'}}/>
  </div></div>
 </section>
}

type SessionProps=Props & {root:HTMLElement,initial:Mark,end:(m:Mark)=>void,record:(m:Mark)=>void}
const introductions:Partial<Record<Role,string>>={
 catalog:'Size a product and connect it in 3D',study:'Explore a product in 3D',
 selector:'Choose a size and check the fit',plugins:'Connect a support in three simulators',training:'From a demo product to a pipe'
}
function Session({role,product,root,onScene,initial,end,record}:SessionProps){
 const steps=lessons[role],name=titles[role]
 const [n,change]=useState(initial.finished?0:Math.max(0,initial.index))
 const [mode,setMode]=useState<'contents'|'step'|'done'>(initial.finished||initial.index<0?'contents':'step')
 const [example,showExample]=useState(false)
 const active=mode==='step',step=steps[n]
 const [started,begin]=useState(initial.index>=0&&!initial.finished)
 const host=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null)
 const [trial,setTrial]=useState<Trial>(initial.trial??seedTrial(product))
 const previous=useRef({scroll:window.scrollY,active:document.activeElement,inside:root.scrollTop})
 const bookmark=(index:number,values=trial)=>({index,finished:false,...(introductions[role]?{trial:values}:{})})
 const mark=mode==='done'?{index:0,finished:true}:started?bookmark(n):initial
 const close=()=>end(mark)
 const go=(i:number)=>{
  if(i===steps.length){record({index:0,finished:true});setMode('done');return}
  if(i<0){setMode('contents');return}
  begin(true);showExample(false);change(i);record(bookmark(i));setMode('step')
 }
 const current=active?step:undefined
 const [scene,setScene]=useState<Lesson>()
 useLayoutEffect(()=>{
  const node=host.current!
  node.showModal()
  const {scroll,active}=previous.current
  return ()=>{
   node.close()
   if(root instanceof HTMLDialogElement)root.scrollTop=previous.current.inside
   if(active instanceof HTMLElement&&active.isConnected)active.focus({preventScroll:true})
   window.scrollTo({top:scroll,behavior:'instant'})
  }
 },[])
 useLayoutEffect(()=>{
  onScene?.(current?{panel:current.panel,view:current.view}:null)
  setScene(current)
 },[current,onScene])
 useLayoutEffect(()=>()=>onScene?.(null),[onScene])
 const {ring,card,sample}=useSpotlight(root,scene,example)
 const sizing=step.exercise==='size'
 const interactive=active&&(sizing||step.host)&&!example
 const illustration=sample||example||!!interactive
 const exercise={trial,changeTrial:(v:Trial)=>{setTrial(v);record(bookmark(n,v))}}
 useLayoutEffect(()=>{
  if(card.current)card.current.scrollTop=0
  heading.current?.focus({preventScroll:true})
 },[mode,n,illustration])
 useEffect(()=>{
  const closeRoute=()=>close()
  window.addEventListener('hashchange',closeRoute)
  return()=>window.removeEventListener('hashchange',closeRoute)
 })
 const groups=Array.from(new Set(steps.map(s=>s.group)))
 return <dialog className={'walkDialog '+(!active?'walkMenu':illustration?'walkExample':'walkLive')} ref={host} aria-labelledby="walk-title"
  onCancel={e=>{e.stopPropagation();e.preventDefault();close()}}
  onKeyDown={e=>{
   e.stopPropagation()
   if(e.ctrlKey||e.metaKey||e.altKey||!active||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(n+(e.key==='ArrowLeft'?-1:1))}
  }}>
  <div className="walkLight" ref={ring} aria-hidden="true"/>
  {active&&illustration&&(interactive?
   <Suspense fallback={<div className="walkPipe walkWaiting">Loading the 3D lesson…</div>}>
    <TourPipe host={step.host??'Plant'} {...exercise}/>
   </Suspense>:<Example step={step} key={n}/>)}
  <div ref={card} className="walkCard" style={!active||illustration?{top:'auto',left:'auto',width:'',maxHeight:''}:undefined}>
   <div className="walkHead"><span><Compass size={18}/>{name} tour</span>
    <button onClick={close} title={active?'Pause tour (Esc)':'Close tour'} aria-label={active?'Pause tour':'Close tour'}>{active?<><Pause size={14}/>Pause</>:<X size={20}/>}</button>
   </div>
   {mode==='contents'?<div className="walkIntro">
    <h2 tabIndex={-1} ref={heading} id="walk-title">{started?'Choose a lesson':introductions[role]??(role==='designer'?'Create your first listing':role==='manager'?'Review a catalogue change':'Learn '+name)}</h2>
    <p>{introductions[role]?'Choose a product to practise sizing and connecting it in AutoCAD Plant 3D, AVEVA E3D and Hexagon Smart 3D. Simulated fits carry no load rating.':'Follow the orange highlights and try the exercises in the tour panel.'} Practice leaves your work unchanged. You can pause and return in this browser.</p>
    {introductions[role]&&<section className="walkFast"><TourProducts {...exercise}/>
     <button onClick={()=>go(steps.findIndex(s=>s.exercise==='size'))}>Practise sizing in 3D</button></section>}
    <button className="walkMain" onClick={()=>go(started?n:0)}><CirclePlay/>{started?'Continue at step '+(n+1):'Begin tour'}<ArrowRight/></button>
    {role!=='designer'&&role!=='manager'&&<AssemblyLink intro/>}
    <div className="walkMeta"><b>Jump to a chapter</b><span>{steps.length} steps</span></div>
    <div className="walkChapters">{groups.map((g,k)=>{
     const start=steps.findIndex(s=>s.group===g)
     const count=steps.filter(s=>s.group===g).length
     return <button key={g} onClick={()=>go(start)}><i>{String(k+1).padStart(2,'0')}</i><span>{g}<small>{count} {count===1?'step':'steps'}</small></span><ArrowRight/></button>
    })}</div>
    {started&&<button onClick={()=>go(0)}><RotateCcw/>Restart from step 1</button>}
   </div>:mode==='done'?<div className="walkIntro">
    <span className="walkMedal"><Check/></span><h2 tabIndex={-1} ref={heading} id="walk-title">End of the tour</h2>
    <p>{introductions[role]?'Use the original chart and confirm the complete arrangement with engineering before ordering.':role==='designer'?'A designer proposes changes. Check the record and source before submitting a real request.':role==='manager'?'A manager reviews evidence independently. Always recheck the proposed visibility and scope of a live approval.':'Use the reviews, source charts and an independent engineering check before issuing a drawing.'} No practice changes were applied.</p>
    {(role==='catalog'||role==='study')&&canSize(trial.code)&&<a className="walkContinue" href={'#selector/'+trial.code} onClick={close}>Open {trial.code} in Product Selector</a>}
    {role!=='designer'&&role!=='manager'&&<AssemblyLink intro/>}
    {role==='training'&&<a className="walkContinue" href="#plugins" onClick={close}>Open demo plugins</a>}
    <button className="walkMain" onClick={close}>Back to work <ArrowRight/></button>
    <button onClick={()=>{change(0);setTrial(seedTrial(product));begin(false);setMode('contents')}}><RotateCcw/>Replay tour</button>
   </div>:<>
    <div className="walkMeter"><span style={{width:(n+1)*100/steps.length+'%'}}/></div>
    <div className="walkBody">
     <div className="walkMeta"><button onClick={()=>setMode('contents')} title="Choose a chapter"><List/>{step.group}</button><span>{n+1} / {steps.length}</span></div>
     <h2 id="walk-title" tabIndex={-1} ref={heading}>{step.title}</h2>
     <p>{step.text}</p>
     {(sizing||step.host)&&<Suspense fallback={<p>Loading sizing tools…</p>}><TourSizer compact={!sizing} {...exercise}/></Suspense>}
     {!sizing&&(step.exercise||step.check)&&<Suspense fallback={<p>Loading practice…</p>}><TourPractice key={n} step={step} {...exercise}/></Suspense>}
     <div className="walkRead">
      <a href={manual+'#'+step.topic} target="_blank" rel="noopener noreferrer">Full guide <ArrowUpRight/></a>
      {!sizing&&(!sample||step.host)&&<button onClick={()=>showExample(!example)}>{example?step.host?'Show 3D':'Show live screen':'See example'}</button>}
     </div>
    </div>
    <div className="walkFoot"><button onClick={()=>go(n-1)}><ArrowLeft/>{n?'Back':'Chapters'}</button>
     <button className="walkMain" onClick={()=>go(n+1)}>{n===steps.length-1?'Finish tour':'Next'}<ArrowRight/></button></div>
   </>}
  </div>
 </dialog>
}

export default function Tour(props:Props){
 const {role,scope,onScene}=props
 const key='phs.tour.v1.'+scope+'.'+role+(role==='study'?'.'+props.product:'')
 const [mark,set]=useState(()=>progress(key,lessons[role].length))
 const [root,open]=useState<HTMLElement|null>(null)
 function record(value:Mark){
  try{localStorage.setItem(key,JSON.stringify(value))}catch{/* Resume still works until this page is closed. */}
 }
 const label=mark.finished?'Replay tour':mark.index>=0?'Resume tour':'Start tour'
 return <>
  <button className="walkLaunch" type="button" aria-haspopup="dialog" title={titles[role]+' guided tour'} onClick={e=>open(e.currentTarget.closest<HTMLElement>('dialog,main,[data-tour-root]')??document.getElementById('root'))}><CirclePlay size={17}/>{label}</button>
  {root&&createPortal(<Session {...props} root={root} initial={mark} record={record} end={value=>{record(value);set(value);open(null);onScene?.(null)}}/>,document.body)}
 </>
}
