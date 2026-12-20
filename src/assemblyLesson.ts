import {makeDesign,part,type Design,type Part} from './drawing.ts'
import {example,resolve,occurrence} from './training.ts'
import {runLayout} from './runLayout.ts'
import {resizeRun} from './connectedRun.ts'
import {designSchema} from './schema.ts'
import {courseIds,isCustomTour} from './customLesson.ts'
import {checkFrameShape,isFrame} from './sharedFrame.ts'
import {bill} from './materials.ts'

export const origins=['web','Plant','E3D','Smart'] as const
export type Origin=typeof origins[number]
export const sourceNames={web:'PHS CAD',Plant:'AutoCAD Plant 3D',E3D:'AVEVA E3D',Smart:'Hexagon Smart 3D'}
export const lessonIds=new Set(['VS','PA10','RA2'])
const positions=[-560,0,560]
const tag=(uid:string)=>'TRAIN-'+uid.slice(0,8).toUpperCase()

export const sharedLine=(d:Design)=>d.s.tourRun==='1'&&d.stage==='Simulation only'&&d.tag==='LINE-'+d.uid?.slice(0,8).toUpperCase()
export function buildLine(stations:Part[],title:string,pitch:number,available:Set<string>){
 if(!stations.length||stations.length>29||!Number.isInteger(pitch)||pitch<200||pitch>5000)throw Error('Choose 1–29 stations and a spacing of 200–5,000 mm.')
 const input=stations[0].training!.demand
 const {od,load,insulation}=input.fit
 if(stations.some(p=>{
  const q=p.training!.demand
  return !['VS','PA10'].includes(q.code)||q.c.temp!==input.c.temp||q.fit.od!==od||q.fit.insulation!==insulation||q.fit.load!==load
 }))throw Error('For a shared static run, use VS and PA10 stations with the same pipe, load and temperature.')
 const d=makeDesign()
 d.uid=crypto.randomUUID();d.title=title.trim()||'Shared pipe assembly';d.client='Training'
 d.tag='LINE-'+d.uid.slice(0,8).toUpperCase();d.stage='Simulation only';d.system='Shared pipe · '+pitch+' mm spacing'
 d.notes='Training only. Static '+load+' kN input at each support. Rod lengths are model spans. Bare seats, zero travel and illustrative cutbacks.'
 Object.assign(d.s,{tourRun:'1',demoDuty:'1',temp:String(input.c.temp),move:'0',unit:'kN',load:String(load),series:'Standard'})
 d.custom=[part('pipe',820,od,od,(stations.length-1)*pitch+500)]
 for(const [i,p] of stations.entries()){
  const z=(i-(stations.length-1)/2)*pitch
  const q=structuredClone(p.training!.demand)
  q.fit.insulation=0
  if(q.code==='VS')q.c.factors!.x=0
  const {pick,reason}=resolve(q,[],available)
  if(!pick)throw Error(reason)
  const station=[part('beam',-32,390,64,135),occurrence(q,pick),part('rod',120,12,240,12,0,'RA2M12')]
  if(q.code==='VS')station.push(part('plate',245,44,8,44))
  d.custom.push(...station.map(x=>({...x,z})))
 }
 d.custom.forEach(p=>p.uid=crypto.randomUUID())
 const {design,reason}=resizeRun(d,{od,load,insulation},available)
 if(!design)throw Error(reason)
 design.custom.forEach(p=>p.uid??=crypto.randomUUID())
 return readLesson(design,d.uid)
}

export function buildLesson(available=lessonIds){
 const d=makeDesign()
 d.uid=crypto.randomUUID()
 d.title='DN100 hanger assembly practice'
 d.tag=tag(d.uid)
 d.system='DN100 training line'
 d.client='Training'
 d.notes='Training only. Static 2 kN input at each support. Rod lengths are model spans. Insulation cutbacks are illustrative.'
 Object.assign(d.s,{temp:'20',move:'0',load:'2',series:'Standard'})
 d.custom=[part('pipe',820,114.3,114.3,1620,0,'DN100 pipe / reference')]
 for(const z of positions){
  const q=example(z?'PA10':'VS',[])
  if(!z)q.c.factors!.x=0
  const {pick,reason}=resolve(q,[],available)
  if(!pick)throw Error(reason||'Missing training product.')
  const station=[part('beam',-32,390,64,135),occurrence(q,pick),part('rod',120,12,240,12,0,'RA2M12')]
  if(!z)station.push(part('plate',245,44,8,44))
  d.custom.push(...station.map(p=>({...p,z})))
 }
 d.custom.forEach(p=>p.uid=crypto.randomUUID())
 const {design,reason}=resizeRun(d,{od:114.3,load:2,insulation:0},available)
 if(!design)throw Error(reason)
 return readLesson(design,d.uid)
}
export function buildStep(d:Design,n:number):Design{
 return {...d,custom:d.custom.filter(p=>p.id==='pipe'||[0,-560,560].slice(0,n).includes(p.z))}
}
export function readLesson(value:unknown,uid?:string){
 const d=designSchema.parse(value) as Design
 if(isFrame(d)&&(!uid||uid===d.uid)){checkFrameShape(d);return d}
 if(isCustomTour(d)&&d.uid&&(!uid||d.uid===uid)&&d.s.demoDuty==='1'&&d.custom.length
  &&d.custom.every(p=>p.uid&&p.training&&courseIds.has(p.training.demand.code)&&p.angle===0)
  &&new Set(d.custom.map(p=>p.uid)).size===d.custom.length&&!d.extras?.length&&!Object.keys(d.adjustments??{}).length)return d
 const layout=runLayout(d)
 if(sharedLine(d)&&d.uid&&(!uid||uid===d.uid)&&layout&&layout.stations.length<=29&&d.custom.every(p=>p.uid)
  &&new Set(d.custom.map(p=>p.uid)).size===d.custom.length&&!d.extras?.length&&!Object.keys(d.adjustments??{}).length)return d
 if(!d.uid||uid&&d.uid!==uid||d.tag!==tag(d.uid)||!/^DN\d+ hanger assembly practice$/.test(d.title)
  ||!layout||layout.stations.length!==3||layout.pipe.z!==0||layout.pipe.depth!==1620
  ||layout.stations.some(({hanger},i)=>hanger.z!==positions[i]||hanger.id!==(i===1?'VS':'PA10'))
  ||d.custom.some(p=>!p.uid)||new Set(d.custom.map(p=>p.uid)).size!==d.custom.length)
  throw Error('This drawing is outside the assembly exercise. Open it in the full editor or start a new tour.')
 return d
}
type Row=ReturnType<typeof bill>[number]
export function billSignature(d:Design){
 return JSON.stringify(bill(d).map(r=>[r.key,r.qty]).sort())
}
export function changes(before:Row[],after:Row[]){
 const diff=(a:Row[],b:Row[])=>a.map(r=>({...r,count:r.qty-(b.find(t=>t.key===r.key)?.qty??0)})).filter(r=>r.count>0)
 return {added:diff(after,before),removed:diff(before,after)}
}
// A suggested edit always changes the current drawing, even after free practice.
export function nextEdit(done:Origin[],d:Design){
 const source=origins.find(s=>!done.includes(s))
 if(!source)return
 const load=+d.s.load===2?'5':'2',od=d.od===114.3?'168.3':'114.3'
 const insulation=d.insulation===50?'25':'50'
 switch(source){
 case 'web':return {source,fields:{od:'168.3',insulation:'25',load:+d.s.load===5&&d.od===168.3&&d.insulation===25?'2':'5'},hint:'Send the pipe size, insulation and duty to all three models. Look for sleeves in the bill.'}
 case 'Plant':return {source,fields:{load},hint:'Change the load per support. Check the spring size and the centre rod in the bill.'}
 case 'E3D':return {source,fields:{insulation},hint:'Change the insulation thickness. Check the sleeve dimensions between the bare support seats.'}
 case 'Smart':return {source,fields:{od,load:'2'},hint:'Resize the pipe. Check both clevis hangers and the cut lengths of the rods.'}
 }
}
