import {Help} from './Guide'
import {isFrame} from './sharedFrame'
import {courseApprovals,isCustomTour} from './customLesson'
import Tour,{AssemblyLink} from './Tour'
import type {Scene} from './tourLessons'
import ReleasedAssembly from './ReleasedAssembly'
import {steelPipe} from './steelPipe'
import {approvedLayout,reviewedLabel,profileKey} from './approvedPipe'
import {referenceFor,connectionHold} from './pipeDatum'
import {ComponentFields} from './ComponentFields'
import {canSize,resetFigure,linkedFigure,lookup} from './accessories'
import {useCatalog} from './publicCatalog'
import type {Account} from './Account'
import {lazy,Suspense,useState,useRef,useEffect} from 'react'
import {Calculator,Download,Printer,FolderOpen,Trash2,Plus,TriangleAlert,Undo2,Redo2,Copy,Box,MapPin,Compass,SlidersHorizontal,Layers,Files,CheckCircle2,ChevronDown} from 'lucide-react'
import {type Product,product,products,modes,pdf} from './catalog'
import {makeDesign,refreshSelection,part,arrangement,bounds,linework,nominal,type Part,type Design,type Mark} from './drawing'
import {bill,partRow,editGrades,review,reviewReport,steel} from './materials'
import {select} from './selection'
import {Paper} from './Paper'
import type {PaperMark} from './sheets'
import {autoLisp} from './autocad'
import {suggested,connect,directions,snapTo,drawingEntities} from './cad'
import {Options} from './Selector'
import {useProjects,identify,validDesign} from './Projects'
import {download,Materials} from './Bill'
import {geoReady,ifc,esri,prj} from './exchange'
import {occurrenceUid} from './coordination'
import {projectView,views,viewLabel,type View,type Projection} from './views'
import Viewer from './Viewer'
import './tools.css'
import './studio.css'
function start(initial:Product|undefined,pick:boolean,cad:boolean){
 const d=makeDesign()
 if(initial&&pick){
  try{
   const {s,m,mode}=JSON.parse(sessionStorage.getItem('phs.pick')??'null')
   const current=select(mode,s).find(t=>t.id===initial.id&&t.code===m.code)
   if(m.id===initial.id&&current&&canSize(m.id)){
    d.mode=mode;d.source=current;d.s={...s,nb:s.nb||'100',temp:s.temp||'100'}
    d.od=lookup(current.code)?.od??([3,4].includes(mode)&&current.id!=='PA10'?parseFloat(current.details[0]):steelPipe(current.id,+d.s.nb)?.od??nominal[d.s.nb]??+d.s.nb)
    d.insulation=mode===6?+s.insulation:mode===10?+s.lagging||0:0
   }
  }catch{}
 }
 if(initial&&!d.source){
  if(linkedFigure(initial.id)){d.mode=10;d.s={...d.s,...resetFigure(initial.id),load:''}}
  else if(initial.mode>=0){
   d.mode=initial.mode
   const id=initial.id
   if(d.mode===3)d.s.clamp=id
   if(d.mode===4)d.s.strutClamp=id
   if(id==='VSH')d.s.series='High load'
   if(id==='VSF')d.s.type='F'
   if(id==='V1')d.s.layout='Vertical'
   if(d.mode===5){d.s.dust=id==='SL07DS'?'Yes':'No';d.s.temp='25'}
   if(d.mode===6){d.s.lift=['CGS-B','CGS-D'].includes(id)?'Yes':'No';d.s.guide=['CGS-C','CGS-D'].includes(id)?'Yes':'No'}
   d.s.load=''
  }
 }
 if(cad&&!d.custom.length&&!initial)d.custom=arrangement(d).parts
 return identify(refreshSelection(d))
}
// Projected pipe ends coincide with insulation ends. Retain both item
// numbers and offset adjacent callouts, including end-on views.
function runCallouts(parts:Part[],indices:number[],r:number){
 const labels:{x:number,y:number,index:number,start:number}[]=[]
 parts.forEach((p,i)=>{
  const x=p.x+p.width/2+r*.09,start=p.y,index=indices[i]
  if(labels.some(t=>t.index===index&&t.x===x&&t.start===start))return
  let y=start
  for(let j=1;labels.some(t=>Math.abs(t.x-x)<r*.27&&Math.abs(t.y-y)<r*.18);j++){
   y=start+Math.ceil(j/2)*r*.21*(j%2?1:-1)
  }
  labels.push({x,y,index,start})
 })
 return labels
}
function ProjectionDrawing({view,parts,focus,edit,move,marks,indices,begin,pickPart}:{view:Projection,marks:Mark[],indices:number[],begin:()=>void,pickPart:(index:number)=>void,parts:Part[],focus:number,edit:boolean,move:(i:number,x:number,y:number)=>void}){
 const rect=bounds(parts)
 const drag=useRef<{i:number,x:number,y:number,moved:boolean,m:TMatrix,ox:number,oy:number}|null>(null)
 type TMatrix=DOMMatrix
 const {left,top,right,bottom,margin:r}=rect
 const shellLabels=demoId&&parts.some(p=>p.innerOD)?runCallouts(parts,indices,r):undefined
 return <svg className="elevation" viewBox={[left-1.6*r,top-r,right-left+3.3*r,bottom-top+2.45*r].join(' ')} role="img" aria-label={viewLabel(view)}
 onPointerMove={e=>{const d=drag.current;if(!d)return
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(d.m)
  if(!d.moved){
   if(Math.hypot(pt.x-d.x,pt.y-d.y)<.01)return
   d.moved=true;begin()
  }
  move(d.i,d.ox+pt.x-d.x,d.oy+pt.y-d.y)
 }} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 <path d={'M'+(left-r/2)+' '+top+'v'+(bottom-top)+' M'+left+' '+(bottom+r/2)+'h'+(right-left)} stroke="#7893b2" strokeWidth={r*.008}/>
 {[top,bottom].map(y=><path key={y} d={'M'+(left-r*.62)+' '+y+'h'+r*.32} stroke="#7893b2" strokeWidth={r*.011}/>)}
 {[left,right].map(x=><path key={x} d={'M'+x+' '+(bottom+r*.34)+'v'+r*.32} stroke="#7893b2" strokeWidth={r*.011}/>)}
 <g fill="#385777" textAnchor="middle" fontSize={r*.155}>
 <text transform={'translate('+(left-r*.76)+' '+(top+bottom)/2+') rotate(-90)'}>{+(bottom-top).toFixed(1)} mm</text>
 <text x={(left+right)/2} y={bottom+r*.8}>{+(right-left).toFixed(1)} mm</text></g>
 {parts.map((p,i)=><g key={i} style={{cursor:edit?'move':'default'}} onPointerDown={e=>{
  if(!edit)return
  pickPart(i)
  const svg=e.currentTarget.ownerSVGElement!,m=svg.getScreenCTM()!.inverse(),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m)
  svg.setPointerCapture(e.pointerId)
  drag.current={i,x:pt.x,y:pt.y,m,ox:p.x,oy:p.y,moved:false}
 }}>
 <rect x={p.x-p.width/2} y={p.y-p.height/2} width={p.width} height={p.height} fill={i===focus&&edit?'#ff781018':'transparent'} transform={'rotate('+(-p.angle)+' '+p.x+' '+p.y+')'}/>
 <path d={linework(p).map(([x,y,a,b])=>'M'+x+' '+y+'L'+a+' '+b).join(' ')} stroke={i===focus&&edit?'#dc5706':'#103b62'} strokeWidth={r*.011} fill="none"/>
 {!shellLabels&&<text x={p.x+p.width/2+r*.09} y={p.y} fontSize={r*.12} fill="#24486a">{indices[i]}</text>}
 </g>)}
 {shellLabels?.map(({x,y,index,start},i)=><g key={'callout'+i} pointerEvents="none" className="runCallout">
 {y!==start&&<line x1={x-r*.09} y1={start} x2={x} y2={y} stroke="#557897" strokeWidth={r*.008}/>}
 <text x={x} y={y} dy=".34em" fontSize={r*.13} fontWeight="600" fill="#24486a" stroke="white" strokeWidth={r*.035} paintOrder="stroke">{index}</text></g>)}
 {marks.map((m,i)=><g key={'m'+i} stroke="#bb4c15" strokeWidth={r*.012}>
 {m.kind!=='Note'&&<line x1={m.x} y1={m.y} x2={m.u} y2={m.v}/>}
 <text stroke="none" fill="#a94712" x={m.x} y={m.y-r*.055} fontSize={r*.14}>{m.kind==='Dimension'?Math.hypot(m.u-m.x,m.v-m.y).toFixed(1)+' mm':m.text}</text>
 </g>)}</svg>
}

import {demoId} from './demo'
import {runLayout} from './runLayout'
const RunLink=lazy(()=>import('./RunLink'))
const RunSizing=lazy(()=>import('./RunSizing'))
const TrainingTools=lazy(()=>import('./TrainingCatalog').then(m=>({default:m.TrainingTools})))
const Workbench=lazy(()=>import('./Workbench'))
const panels=['Design','Parts','Drawing','Location']
const icons=[SlidersHorizontal,Layers,Files,MapPin]
export default function Studio({cad,initial,pick,account,reopen,seed}:{seed?:Design,cad:boolean,initial?:Product,pick:boolean,account:Account,reopen?:string}){
 const [pipe,showPipe]=useState(true)
 const [simulating,simulatingNow]=useState(false)
 const jumpRun=()=>document.querySelector('.runLink')?.scrollIntoView({block:'center'})
 const [d,set]=useState<Design>(()=>demoId&&seed?identify(seed):start(initial,pick,cad)),[status,message]=useState('')
 const [focus,choose]=useState(0),[userView,setView]=useState<View>('3D'),[snap,snapping]=useState(true),[item,changeItem]=useState('RA4')
 const [userPanel,tab]=useState(d.custom.length||cad&&d.source?'Parts':'Design'),[dir,attach]=useState('Below')
 const [scene,previewScene]=useState<Scene|null>(null)
 const view=scene?.view??userView,panel=scene?.panel??userPanel
 const [prev,past]=useState<Design[]>([]),[next,future]=useState<Design[]>([])
 const [workbench,launch]=useState('')
 const [search,filter]=useState(''),[dropdown,expand]=useState(false)
 const [preview,showPaper]=useState<PaperMark[][]>()
 const drop=useRef<HTMLDivElement>(null)
 const generated=arrangement(d),custom=!!d.custom.length,parts=custom?d.custom:generated.parts.map((p,i)=>({...p,uid:occurrenceUid(d,p,i)}))
 const i=focus<parts.length?focus:0,active=parts[i],name=(d.drawing||d.tag||'PHS').replace(/[^\w-]/g,'-')
 const {byId,items,connections}=useCatalog()
 const linkedRun=demoId&&(isFrame(d)||runLayout(d))
 const catalogueRun=demoId&&custom&&parts.every(p=>!!p.training)
 const match=generated.match&&byId.has(generated.match.id)&&canSize(generated.match.id)?generated.match:undefined
 const staleReference=parts.some(t=>t.id==='pipe'&&reviewedLabel(t.label)&&!parts.some(p=>{
  const a=connections.get(profileKey(p.label))
  if(!a)return false
  const m=approvedLayout(a,d,p)
  return !m.issue&&m.label===t.label&&m.dims.every((v,i)=>Math.abs(v-[p.width,p.height,p.depth][i])<.00001)
 }))
 const unlisted=[...new Set(parts.map(p=>p.id).filter(id=>product(id)&&!byId.has(id)))]
 const groups=review(d),warnings=groups.flatMap(g=>g.findings),rows=bill(d,parts)
 const selectedRow=partRow(rows,i)
 const idx=parts.map((p,n)=>partRow(rows,n).idx)
 const [dragging,setDragging]=useState(false)
 useEffect(()=>{
  if(!dragging)return
  const finish=()=>setDragging(false)
  window.addEventListener('pointerup',finish,true)
  window.addEventListener('pointercancel',finish,true)
  window.addEventListener('blur',finish)
  return()=>{window.removeEventListener('pointerup',finish,true);window.removeEventListener('pointercancel',finish,true);window.removeEventListener('blur',finish)}
 },[dragging])
 const cloud=useProjects(d,(val,linked)=>{
  set(val);past([]);future([]);showPaper(undefined)
  if(linked)choose(Math.max(0,val.custom.findIndex(p=>p.uid===active.uid)))
  else{choose(0);tab(val.custom.length?'Parts':'Design');setView('3D')}
 },message,cad,dragging,account,reopen,!!seed)
 const conflicts=warnings.filter(x=>/conflict|PHS restricts|Selection changed|Check the spring type|unsized components|No indexed match/i.test(x))
 const matches=select(d.template==='Rigid rod'?7:d.mode,d.s).filter(m=>byId.has(m.id)&&canSize(m.id))
 const availableItem=byId.has(item)||Object.hasOwn(steel,item)?item:'beam'
 const [extra,setExtra]=useState<Record<string,string>>({})
 const preset=extra.figure===availableItem?extra:{...resetFigure(availableItem),...(d.mode===10&&d.s.figure===availableItem?Object.fromEntries(Object.keys(resetFigure(availableItem)).map(k=>[k,d.s[k]])):{}),...(availableItem==='RWC'&&active.id==='RS'?{strutSize:active.label}:{})}
 const choice=suggested(availableItem,active,d,preset)
 const [connectionCheck,confirmConnection]=useState('')
 const approval=connections.get(profileKey(active.label))
 const datum=referenceFor(active,d,parts,connectionCheck,approval)
 const pipeHold=approval?undefined:connectionHold(active.label)
 const reference=pipeHold?<div className="manualNote"><strong>Plant Link · Connection on hold</strong><p>{active.label} · {pipeHold}</p></div>:datum&&<div className="manualNote">
 <strong>Plant Link · {datum.vertical?'Vertical riser':'Horizontal pipe'} · OD {datum.od} mm</strong>
 {'limits' in datum&&<p><b>Engineering approval · {datum.limits}</b><br/>Coordination only. Use Plant Link 0.11.0 or later.</p>}
 {approval?.kind==='saddle'&&<label className="field">Installed insulation (mm)<input type="number" step="any" min={0} value={d.insulation} onChange={e=>patch({insulation:+e.target.value})}/></label>}
 {datum.vertical&&!approval?.imported&&<><p>{datum.range}</p><div className="fields">{spec('riserBand',active.id==='PA7'?'Height E (mm)':'Band E (mm)')}{spec('rodCentres','Rod centres F (mm)')}</div></>}
 {datum.check&&<label className="connectionCheck"><input type="checkbox" checked={connectionCheck===datum.token} onChange={event=>confirmConnection(event.target.checked?datum.token:'')}/> {datum.check}</label>}
 <p>{datum.issue||'Apply the catalogue layout and add one matching pipe reference. Confirm the connection in Plant Link.'}</p>
 <button className="outline" disabled={!!datum.issue} onClick={()=>{confirmConnection('');patch({custom:datum.apply()});tab('Parts')}}>Add pipe reference</button>
 </div>
 const hold=active.label.startsWith('On hold ·')
 const info=byId.get(availableItem)
 useEffect(()=>{function outside(e:MouseEvent){if(!drop.current?.contains(e.target as Node))expand(false)}
  document.addEventListener('mousedown',outside);return()=>document.removeEventListener('mousedown',outside)
 },[])
 useEffect(()=>{if(!initial)tab(cad||demoId&&d.custom.some(p=>p.training)?'Parts':'Design')},[cad])
 function snapshot(){past(a=>[...a.slice(-49),d]);future([])}
 function patch(x:Partial<Design>,drag=false){
  if(!drag)snapshot()
  if(x.custom)x.custom=x.custom.map((p,n)=>({...p,uid:p.uid||crypto.randomUUID()}))
  set(o=>({...o,...x}));message('')
 }
 function undo(redo=false){
  const stack=redo?next:prev
  if(!stack.length)return
  set(stack[stack.length-1]);choose(0);message('')
  if(redo){future(next.slice(0,-1));past([...prev,d])}else{past(prev.slice(0,-1));future([...next,d])}
 }
 function update(k:string,v:string){
  if(k==='riserBand'||k==='rodCentres'){patch({s:{...d.s,[k]:v}});return}
  const pipeOD=steelPipe(d.mode===10?d.s.figure:'',+v)?.od??nominal[v]
  patch({s:{...d.s,[k]:v},source:undefined,...(k==='insulation'&&d.mode===6?{insulation:+v}:{}),...(k==='nb'&&pipeOD?{od:pipeOD}:{})})
 }
 function edit(j:number,x:Partial<Part>,drag=false){
  choose(j);patch({custom:parts.map((p,n)=>n===j?{...p,...x}:p)},drag)
 }
 function move(j:number,x:number,y:number){
  const t=snap?snapTo(parts,j,x,y):{x,y}
  edit(j,{x:+t.x.toFixed(2),y:+t.y.toFixed(2)},true)
 }
 function place(p:Part,where:string,drawing:Design){
  if(!demoId)return
  const replace=where==='replace'
  if(!replace&&parts.length>=150)return
  const next=replace?parts.map((t,n)=>n===i?{...p,x:t.x,y:t.y,z:t.z,angle:t.angle,uid:t.uid}:t):[...parts,connect(active,p,where)]
  const only=replace&&next.length===1
  patch({custom:next,...(only?{s:drawing.s,od:drawing.od,insulation:drawing.insulation,source:undefined}:{})})
  choose(replace?i:parts.length);tab('Parts');setView('3D');showPipe(true)
  requestAnimationFrame(()=>document.querySelector('.studio .drawingPane')?.scrollIntoView({block:'nearest'}))
  confirmConnection('');message(p.label+' · '+(replace?'Part replaced':'Part inserted')+' · BOM updated')
 }
 function add(p:Part){
  if(parts.length>=150)return
  patch({custom:[...parts,{...connect(active,p,dir),uid:crypto.randomUUID()}]});choose(parts.length);filter('')
 }
 function field(k:keyof Design,label:string,kind='text'){
  return <label className="field">{label}<input type={kind} maxLength={84} step={kind==='number'?'any':undefined} value={String(d[k]??'')} onChange={e=>patch({[k]:kind!=='number'?e.target.value:e.target.value===''?undefined:+e.target.value})}/></label>
 }
 function spec(k:string,label:string){return <label className="field">{label}<input type="number" step="any" value={d.s[k]??''} onChange={e=>update(k,e.target.value)}/></label>}
 function dim(k:'od'|'insulation'|'span'|'offset'|'hydro'|'spacing',label:string,min=0){
  return <label className="field">{label}<input type="number" step="any" min={min} value={d[k]??900} onChange={e=>patch({[k]:Math.max(min,+e.target.value),...(k==='insulation'&&d.mode===10?{s:{...d.s,lagging:e.target.value},source:undefined}:{})})}/></label>
 }
 function options(label:string,v:string,items:string[],set:(s:string)=>void){return <label className="field">{label}<Options label={label} v={v} set={set} items={items}/></label>}
 function sel(k:string,label:string,items:string[]){return options(label,d.s[k],items,v=>update(k,v))}
 async function load(file?:File){
  if(!file||!cloud.canReplace())return
  try{
   if(file.size>500000)throw Error()
   const v=validDesign(JSON.parse(await file.text()))
   cloud.reset(v,undefined,true);message('Imported as a new project. Save to keep a copy.')
  }catch{message('This file is not a supported PHS project.')}
 }
 async function output(format:string){
  expand(false)
  if(format==='Plant'){launch('Plant exchange');return}
  if(format==='Transfer'){launch('3D transfer');return}
  if(format==='Register'){launch('Drawing sets');return}
  try{
   if(format==='LISP')download(name+'.lsp',autoLisp(d),'text/plain')
   if(format==='Review')download(name+'-review.json',JSON.stringify(reviewReport(d),null,2),'application/json')
   if(format==='Preview'){const {pdfSheet}=await import('./sheets');const pages:PaperMark[][]=[];pdfSheet(d,pages);showPaper(pages);return}
   if(format==='PDF'){const {pdfSheet}=await import('./sheets');download(name+'.pdf',pdfSheet(d).output('blob'))}
   if(format==='DXF'||format==='Model')download(name+(format==='Model'?'-model':'')+'.dxf',drawingEntities(d,format==='DXF'),'application/dxf')
   if(format==='IFC4.3')download(name+'-IFC4X3.ifc',ifc(d,'IFC4X3_ADD2'),'application/x-step')
   if(format==='IFC')download(name+'.ifc',ifc(d),'application/x-step')
   if(format==='Esri')download(name+'.esri.json',JSON.stringify(esri(d),null,2),'application/json')
   if(format==='PRJ')download(name+'.prj',prj(d))
   if(format==='File')download(name+'.phs.json',JSON.stringify(d,null,2),'application/json')
   message('Export ready · '+format)
  }catch(e){message((e as Error).message);if(['PRJ','Esri'].includes(format))tab('Location')}
 }
 function gotoPart(j:number){choose(j);tab('Parts');window.scrollTo(0,0)}
 function mark(m:Mark,k:number){const a=[...d.marks||[]];a[k]=m;patch({marks:a})}
 const selections=[...Object.entries(steel).map(([id,name])=>({id,name})),...items]
 const filtered=selections.filter(x=>(x.name+' '+x.id).toLowerCase().includes(search.toLowerCase()))
 const variables=d.mode===0&&d.template!=='Rigid rod'
 const template=d.template||'Single'
 if(cloud.privacy)return cloud.privacy
 return <main className="wrap inside tools studio">
 <div className="pagehead"><div className="guideHeading"><h1>{cad?'PHS CAD':'PHS Draw'}</h1>
 <Tour key={cad?'cad':'draw'} role={cad?'cad':'draw'} scope={account.user!.scope} onScene={previewScene}/><AssemblyLink/>
 <Help topic={panel==='Location'?'location':panel==='Drawing'?'sheet':panel==='Parts'?'cad':linkedRun?'sync':'draw'}/></div><div className="buttons">
 <button data-walk="tools" className="outline" onClick={()=>launch('Checks')}><Calculator size={16}/>Engineering tools</button>
 {cloud.controls}{cloud.cadLink}
 <div className="downloadMenu" ref={drop}>
 <button className="outline" onClick={()=>expand(!dropdown)} aria-expanded={dropdown}><Download size={15}/>Export<ChevronDown size={14}/></button>
 {dropdown&&<div className="menuitems"><Help compact topic="exports" label="Export help"/>{[['PDF','A4 drawing & parts list · PDF'],['Plant','Plant, stress & GIS exchange'],['Transfer','3D · STEP / OBJ / STL'],['Register','Drawing set · import / export'],['DXF','Drawing with frame · DXF'],['Model','1:1 geometry · DXF'],['LISP','AutoCAD insert · AutoLISP'],['IFC4.3','Coordination model · IFC4.3 ADD2'],['IFC','Coordination model · IFC4'],['Esri','ArcGIS features · JSON'],['PRJ','Map projection · PRJ'],['Review','BIM and BOM review · JSON'],['File','PHS project · JSON']].map(([key,label])=><button key={key} onClick={()=>output(key)}>{label}</button>)}</div>}
 </div></div></div>
 {cloud.dialog}
 {workbench&&<Suspense fallback={<p role="status">Loading engineering tools…</p>}><Workbench initial={workbench} d={d} parts={parts} active={active} cloud={cloud} patch={patch} close={()=>launch('')}/></Suspense>}
 {staleReference&&<p className="sessionNote" role="alert">Plant Link · The current approval or drawing no longer matches the pipe reference. Review the size, remove the old reference and add it again before syncing.</p>}
 {unlisted.length>0&&<p role="status" className="sessionNote">This drawing contains parts outside the current catalog ({unlisted.join(', ')}). Confirm availability with PHS before use.</p>}
 {preview&&<Paper pages={preview} close={()=>showPaper(undefined)} save={()=>output('PDF')}/>}
 <div className="contextLine">{cloud.bar}{status&&<span className="statusText" role="status">{status}</span>}</div>
 {demoId&&<Suspense fallback={<p>Loading model library…</p>}><TrainingTools editor={{active,d,place,applyGeometry:simulating?undefined:custom=>patch({custom}),full:parts.length>=150,resize:linkedRun?simulating?jumpRun:()=>{tab('Design');document.querySelector('.inputs .tooltabs')?.scrollIntoView({block:'center'})}:undefined}} pipe={pipe} show={showPipe}/></Suspense>}
 {(linkedRun||catalogueRun)&&cloud.live&&<Suspense fallback={null}><RunLink key={cloud.live.id} d={d} cad={cad} cloud={cloud} available={new Set(byId.keys())} approvals={isCustomTour(d)||isFrame(d)?courseApprovals(Array.from(connections.values())):Array.from(connections.values())} connected={simulatingNow}/></Suspense>}
 <div className="work">
 <section className="inputs paper pad noprint">
 <div className="sectionhead"><h2>Project</h2><button className="reset" onClick={()=>{if(cloud.canReplace()){cloud.reset(start(undefined,false,cad));message('New layout.')}}}>New layout</button></div>
 <div data-walk="identity" className="fields">{field('title','Project name')}{field('tag','Tag number')}</div>
 <button className="reset" onClick={()=>launch('Drawing sets')}>Import supports or manage drawing sets</button>
 <details><summary>Client, system & files</summary><Help compact topic="versions" section={2} label="File help"/>
 <div className="fields">{field('client','Client')}{field('system','Pipe system')}</div>
 <div className="buttons"><button className="outline" onClick={()=>output('File')}>Export file</button><label className="outline" style={{cursor:'pointer'}}><FolderOpen size={15}/>Import file<input hidden type="file" accept=".json" onChange={e=>{load(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/></label></div></details>
 <div className="tooltabs">{panels.map((label,n)=>{const Icon=icons[n];return <button key={label} aria-pressed={panel===label} onClick={()=>tab(label)}><Icon size={17}/>{label}</button>})}</div>
 {panel==='Design'&&((linkedRun||catalogueRun)&&simulating?<button className="primary" onClick={jumpRun}>Resize in Plant Link</button>:linkedRun?<Suspense fallback={<p>Loading assembly…</p>}><RunSizing d={d} available={new Set(byId.keys())} apply={design=>{patch(design);choose(0)}}/></Suspense>:<>
 <button className="reset" onClick={()=>launch('Checks')}>Cold loads, reserves &amp; case checks</button>
 {custom&&<div className="manualNote">Manual assembly active. Changes to inputs update sizing suggestions. <button className="reset" disabled={!match&&d.template!=='Rigid rod'} onClick={()=>{patch({custom:[]});choose(0)}}>Rebuild from inputs</button></div>}
 {options('Support type',modes[d.mode],modes,v=>patch({mode:modes.indexOf(v),source:undefined,template:'Single'}))}
 {d.mode<=1&&options('Arrangement',template,d.mode===0?['Single','Trapeze','Rigid rod']:['Single','Trapeze'],v=>patch({template:v as Design['template'],source:undefined}))}
 <div className="fields">
 {spec('load',template==='Trapeze'?'Load per hanger':'Operating load')}{sel('unit','Unit',['kN','N','kgf','lbf'])}
 {d.mode===2?spec('length','Pin spacing (mm)'):[0,1,5,8,9].includes(d.mode)&&spec('move','Travel (mm)')}
 {variables&&sel('direction','Movement',['Up','Down'])}{d.mode===1&&sel('layout','Mounting',['Horizontal','Vertical'])}
 {variables&&<>{sel('series','Spring series',['Automatic','Standard','High load'])}{sel('range','Travel range',['Automatic','VS1','VS2','VS3','VS4','VS5'])}{spec('variation','Variation (%)')}{sel('type','Spring type',['A','B','C','D','E','F'])}</>}
 {d.mode===10&&<ComponentFields s={d.s} project change={x=>patch({s:{...d.s,...x},source:undefined,...(x.lagging!==undefined?{insulation:+x.lagging||0}:{})})}/>}
 {d.mode===3&&sel('clamp','Pipe clamp',['PA2','PA3','PA4','PA6','PA7','PA10'])}
 {d.mode===4&&sel('strutClamp','Strut clamp',['RY3','RY4','RP5'])}
 {d.mode===5&&<>{spec('other','Cross travel (mm)')}{sel('dust','Dust seal',['Yes','No'])}</>}
 {d.mode===6&&<>{sel('insulation','PUF (mm)',['80','100','130','150','180','200','250'])}{sel('density','Density (kg/m³)',['160','240','320'])}{sel('lift','Anti-lift',['Yes','No'])}{sel('guide','Guided',['Yes','No'])}</>}
 {d.mode===7&&sel('rod','Rod',['RA2','RA3'])}
 {d.mode===6&&<label className="field">Cradle length (mm)<select value={d.s.cradle||''} onChange={e=>update('cradle',e.target.value)}><option value="">Shortest match</option>{[150,300,450,600].map(a=><option key={a}>{a}</option>)}</select></label>}
 {d.mode===6&&<small>Use DN15 for ½-inch steel, OD 21.3 mm. Nom. 12.5 is the PHS table row.</small>}
 {spec('nb','Nominal bore (mm)')}{dim('od','Pipe OD (mm)',1)}
 {dim('span','Beam to pipe (mm)',1)}{dim('offset','Horizontal shift (mm)',-5000)}
 {spec('temp','Temperature (°C)')}{d.mode!==10&&dim('insulation','Insulation (mm)')}{dim('hydro','Hydrotest (kN)')}
 {template==='Trapeze'&&dim('spacing','Rod spacing (mm)',1)}
 </div>
 {!match&&d.mode===10&&<div className="manualNote">No eligible size. Check the figure, governing load, bore and connection inputs. No component will be issued.</div>}
 {matches.length>0&&template!=='Rigid rod'&&options('Suggested size',match?.code||matches[0].code,[...new Set([...(match?[match.code]:[]),...matches.map(m=>m.code)])],code=>patch({source:matches.find(m=>m.code===code)}))}
 {template!=='Rigid rod'&&matches.length===0&&<p className="warn">No eligible size for these inputs. Check the source chart.</p>}
 {!custom&&reference}
 {custom?<button className="primary" disabled={!match&&d.template!=='Rigid rod'} onClick={()=>{patch({custom:[]});choose(0)}}>Rebuild from inputs</button>:<button className="outline" disabled={!match&&d.template!=='Rigid rod'} onClick={()=>{patch({custom:parts});tab('Parts')}}>Edit components</button>}
 </>)}
 {panel==='Parts'&&<>
 <ReleasedAssembly options={[...connections.values()].filter(a=>a.imported)} d={d} apply={u=>{confirmConnection('');patch(u);choose(0)}}/>
 {options('Active component',i+1+' · '+active.label,parts.map((p,n)=>n+1+' · '+p.label),v=>choose(parseInt(v)-1))}
 {!active.training&&reference}
 <label className="field">Part number<input maxLength={84} value={active.label} onChange={e=>edit(i,{label:e.target.value})}/></label>
 <div className="fields">{(['x','y','z','angle','width','height','depth'] as const).map((k,n)=><label key={k} className="field">{['X (mm)','Y down (mm)','Z (mm)','Rotation (°)','Width (mm)','Height (mm)','Depth (mm)'][n]}<input type="number" step="any" value={+active[k].toFixed(2)} onChange={e=>edit(i,{[k]:Math.max(n>3?1:-1e6,+e.target.value)})}/></label>)}
 <label className="field">Material<input placeholder="Grade" maxLength={96} value={selectedRow.material} onChange={e=>patch(editGrades(d,parts,new Map([[i,e.target.value]])))}/></label></div>
 {selectedRow.refs.length>1&&<p className="help">This grade applies to the selected component. Edit BOM item {selectedRow.idx} to change all {selectedRow.refs.length} together.</p>}
 <label className="check"><input type="checkbox" checked={snap} onChange={e=>snapping(e.target.checked)}/>Snap endpoints · 5 mm grid</label>
 <div className="buttons"><button className="outline" onClick={()=>add(active)} disabled={hold||parts.length>=150}><Copy size={14}/>Duplicate</button><button className="outline" disabled={parts.length===1} onClick={()=>{patch({custom:parts.filter((_,n)=>n!==i)});choose(0)}}><Trash2 size={14}/>Remove</button></div>
 <div className="sectionhead"><h3>Component library</h3><Help compact topic="library"/></div>
 <div className="quickparts">{['RA2','RA4','RA8','RA13','UA1','PA2','beam','column','channel','brace'].filter(k=>byId.has(k)||Object.hasOwn(steel,k)).map(k=><button key={k} title={byId.get(k)?.name||steel[k]} aria-pressed={availableItem===k} onClick={()=>{filter('');changeItem(k)}}>{product(k)?<img alt="" src={product(k).img}/>:<Box size={23}/>}{k}</button>)}</div>
 <label className="field">Search components<input placeholder="Part code or name" value={search} onChange={e=>{const v=e.target.value;filter(v);const hit=selections.find(x=>(x.name+' '+x.id).toLowerCase().includes(v.toLowerCase()));if(hit)changeItem(hit.id)}}/></label>
 {filtered.length?<><label className="field">Component library<select value={availableItem} onChange={e=>changeItem(e.target.value)}>{filtered.map(x=><option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}</select></label>
 <p className="help"><b>{choice.value.label}</b> · {choice.info} {info&&<a target="_blank" href={pdf(info.book,info.start)} rel="noreferrer">Catalog</a>}</p>
 {linkedFigure(availableItem)&&<p className="help">Uses the project load, bore and temperature from Design. Connections are schematic.</p>}
 {linkedFigure(availableItem)&&<div className="fields"><ComponentFields fixed project s={preset} change={x=>setExtra({...preset,...x})}/></div>}
 {options('Connect to active component',dir,directions,attach)}
 <button className="primary" onClick={()=>add(choice.value)} disabled={hold||parts.length>=150||choice.blocked||(!byId.has(choice.value.id)&&!Object.hasOwn(steel,choice.value.id))}><Plus size={16}/>Add {dir.toLowerCase()}</button></>:<p>No matching components.</p>}
 </>}

 {panel==='Drawing'&&<>
 {options('A4 title block',d.frame||'PHS',['PHS','Client','Compact'],v=>patch({frame:v as Design['frame']}))}
 {field('company','Document owner')}
 <label className="field">Watermark on PDF and framed DXF<input maxLength={48} placeholder="Optional review stamp" value={d.s.watermark||''} onChange={e=>patch({s:{...d.s,watermark:e.target.value}})}/></label>
 <div className="fields">{field('drawing','Drawing number')}{field('revision','Revision')}{field('drawn','Prepared by')}{field('checked','Checked by')}{field('approver','Approval person')}{field('issue','Issue date','date')}{field('discipline','Discipline')}</div>
 {field('requirements','BIM exchange requirements reference')}
 {field('executionPlan','BIM execution plan reference')}
 {options('Information status',d.stage||'Work in progress',['Work in progress','Shared for review','Returned for revision','For coordination','Archived record'],v=>patch({stage:v}))}
 <label className="field">Drawing notes<textarea rows={3} maxLength={1000} value={d.notes} onChange={e=>patch({notes:e.target.value})}/></label>
 <div className="sectionhead"><h3 data-walk="markup">Elevation markup</h3><button className="reset" disabled={(d.marks||[]).length>=200} onClick={()=>{mark({kind:'Dimension',x:active.x-active.width/2,y:active.y+active.height/2+20,u:active.x+active.width/2,v:active.y+active.height/2+20,text:''},d.marks?.length||0);setView('Elevation')}}>Add markup</button></div>
 {d.marks?.map((m,j)=><div key={j} className="mark">
 {options('Type',m.kind,['Dimension','Line','Note'],v=>mark({...m,kind:v as Mark['kind']},j))}
 <div className="fields">{(['x','y','u','v'] as const).slice(0,m.kind==='Note'?2:4).map((k,n)=><label className="field" key={k}>{['Start X','Start Y','End X','End Y'][n]}<input type="number" value={m[k]} onChange={e=>mark({...m,[k]:+e.target.value},j)}/></label>)}</div>
 {m.kind!=='Dimension'&&<label className="field">Text<input maxLength={100} value={m.text} onChange={e=>mark({...m,text:e.target.value},j)}/></label>}
 <button className="reset" onClick={()=>patch({marks:d.marks!.filter((_,i)=>i!==j)})}>Remove markup</button></div>)}
 <button className="outline" onClick={()=>output('PDF')}><Printer size={16}/>Download A4 PDF</button>
 <details><summary data-walk="autocad">Insert into AutoCAD</summary><Help topic="autocad" compact/><p className="help">Export the AutoLISP file and review it before using APPLOAD in millimetre model space. In that same drawing, run PHSINSERT for the assembly or PHSFRAME for the sheet. Pick the base point. PHSCOPY copies the insertion for PASTECLIP into another mm drawing. Edit project data in PHS CAD before exporting again. AutoCAD changes stay in the drawing. Use Zoom Extents to see all objects.</p><button className="outline" onClick={()=>output('LISP')}>Download AutoLISP</button></details>
 </>}
 {panel==='Location'&&<>
 {field('grid','Grid reference')}
 <div className="fields">{field('orientation','North angle (°)')}{field('elevation','Elevation (m)','number')}</div>
 <label className="field">Survey CRS · WGS 84<select value={d.wkid??''} onChange={e=>patch({wkid:+e.target.value||undefined})}><option value="">Select UTM zone</option>{[32600,32700].map(offset=><optgroup key={offset} label={offset===32600?'Northern hemisphere':'Southern hemisphere'}>{Array.from({length:60},(_,i)=><option key={i} value={offset+i+1}>Zone {i+1}{offset===32600?'N':'S'} · EPSG {offset+i+1}</option>)}</optgroup>)}</select></label>
 <div className="fields">{field('east','Easting (m)','number')}{field('north','Northing (m)','number')}</div>
 {field('datum','Vertical datum / benchmark')}
 <p className="help">Enter surveyed coordinates for the model origin. Use clockwise grid north from the top of the plan. X runs right, Z runs up in plan, and positive Y runs down in elevation.</p>
 <button className="outline" onClick={()=>setView('Plan')}><Compass size={16}/>View location plan</button>
 <button className="outline" onClick={()=>output('IFC')}>Export IFC4 · {geoReady(d)?'Surveyed':'Local'}</button>
 {geoReady(d)?<div className="buttons"><button className="outline" onClick={()=>output('Esri')}>Esri JSON</button><button className="outline" onClick={()=>output('PRJ')}>PRJ</button></div>:<p className="help">Complete the survey reference to enable GIS export. Check the project CRS with the surveyor.</p>}
 </>}
 </section>
 <div className="drawingPane"><div className="paper sheet">
 <div className="studiohead"><div className="buttons"><button className="icon" aria-label="Undo" title="Undo" disabled={!prev.length} onClick={()=>undo()}><Undo2 size={17}/></button><button className="icon" title="Redo" aria-label="Redo" disabled={!next.length} onClick={()=>undo(true)}><Redo2 size={17}/></button><h2>{custom?active.label:match?.code??'Unsized'}</h2></div>
 <div className="switcher">{views.map(t=><button key={t} aria-pressed={view===t} onClick={()=>setView(t)}>{t}</button>)}</div></div>
 {view==='3D'?<Viewer joined={!!catalogueRun&&isCustomTour(d)} pipe={!!demoId&&pipe&&(parts.length===1||!!catalogueRun)&&!!active.training} p={product(demoId&&product(active.id)?active.id:match?.id??'VS')} parts={parts} onSelect={gotoPart}/>:<div className="drawingView">
 <ProjectionDrawing view={view} parts={view==='Elevation'?parts:projectView(parts,view==='Side')} focus={i} edit={view==='Elevation'} begin={()=>{setDragging(true);snapshot()}} pickPart={j=>{choose(j);tab('Parts')}} move={move} indices={idx} marks={view==='Elevation'?d.marks||[]:[]}/>
 {view==='Plan'&&<><svg aria-label={'Grid north, '+(Number(d.orientation)||0)+' degrees clockwise from top'} role="img" style={{position:'absolute',right:18,top:14}} width="70" height="85" viewBox="0 0 70 85"><g transform={'rotate('+(Number(d.orientation)||0)+' 35 42)'}><text x="35" y="18" fill="#152e50" textAnchor="middle">N</text><path d="M35 22L22 60L35 50L48 60Z" fill="#1b4671"/></g></svg>
 <div className="planlabel">{d.grid||'Local grid'} · E {d.east??'—'} / N {d.north??'—'} / EL {d.elevation??'—'} m</div></>}
 </div>}
 <div className={'titlebar '+d.frame}><strong>{d.company||'PHS'} · {d.title} · {d.tag}</strong><span>{[d.client,d.system,d.grid,d.drawing,d.revision?'Rev '+d.revision:''].filter(Boolean).join(' / ')}</span><span>{d.stage||'Work in progress'} · mm</span></div>
 <div className="taskrow"><span aria-live="polite">{parts.length} {parts.length===1?'component':'components'} · {view==='3D'?'Select a part in 3D':view==='Elevation'?'Elevation · Drag a part to edit':view+' view · Envelope dimensions in mm'}</span><Help compact topic="views" section={view==='3D'?0:view==='Plan'?2:1} label="View help"/><button onClick={()=>output('Preview')}>A4 preview</button></div>
 </div>
 {conflicts.length>0&&<div className="cadConflict" role="alert"><strong>Check the assembly before export</strong><p>{conflicts[0]}</p><button className="reset" onClick={()=>tab('Design')}>Review inputs</button></div>}
 {d.notes&&<p>{d.notes}</p>}
 {!linkedRun&&(!custom||panel==='Design')&&match&&<div className="sizing"><div className="sectionhead"><b>{custom?'Suggested':'Selection'} · {match.code}</b><a target="_blank" rel="noreferrer" href={pdf(match.book,match.page)}>Source chart · p. {match.page}</a></div><p className="help">{match.details.join(' · ')}</p>{match.note&&<p className="help">{match.note}</p>}</div>}
 <details className="quality" open={warnings.some(x=>/hydrotest|4°|unsized|insufficient/i.test(x))}>
 <summary>{warnings.length?<TriangleAlert size={16}/>:<CheckCircle2 size={16}/>} Review checks · {warnings.length}</summary>
 <div className="sectionhead"><div className="guideHeading"><h3>BIM and BOM review</h3><Help compact topic="review"/></div><button className="outline" onClick={()=>output('Review')}><Download size={15}/>Review JSON</button></div>
 {groups.map(g=><section key={g.section} className="reviewGroup">
 <h4>{g.section} <small>{g.basis}</small></h4>
 {g.findings.length?g.findings.map(w=><p key={w}>{w}</p>):<p>No automated findings</p>}</section>)}
 <p>Approval names identify responsibilities. Verify authorization, document uniqueness and project requirements with the issuer. The IFC models use simplified envelopes.</p>
 </details>
 <p className="help">Preliminary layouts only. Verify all dimensions and connections before fabrication.</p>
 </div></div>
 <Materials d={d} patch={patch} choose={gotoPart} report={message}/>
 </main>
}
