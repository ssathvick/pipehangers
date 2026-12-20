import type {Approval} from './approvedPipe.ts'
import {customDesign,productDatum,courseKey} from './customLesson.ts'
import {resizeProducts,validateProducts} from './catalogueRun.ts'
import {part,type Design,type Part} from './drawing.ts'
import {bareSeat,boreFor,type Fit} from './demoFit.ts'
import {designSchema} from './schema.ts'
import {mountEdition,mountParts} from './frameMount.ts'
import type {Origin} from './assemblyLesson.ts'

export type FrameInput={od:number,insulation:number,pitch:number,load?:number}
export const isFrame=(d:Design)=>d.stage==='Simulation only'&&d.s.sharedFrame==='1'&&!!d.uid&&d.tag==='FRAME-'+d.uid.slice(0,8).toUpperCase()
export const productsOf=(d:Design)=>d.custom.filter(p=>p.training)
export const frameAxes=(parts:Part[])=>['H','V'].filter(k=>parts.some(p=>p.training&&courseKey(p)[0]===k))
export const frameValues=(d:Design):FrameInput=>({od:d.od,insulation:d.insulation,pitch:+d.s.framePitch})
const mm=(n:number)=>+n.toFixed(5)
const unique=(parts:Part[])=>parts.every(p=>!!p.uid)&&new Set(parts.map(p=>p.uid)).size===parts.length
export function frameGroups(d:Design){
 const groups:{axis:string,pipe:Part,products:Part[],fittings:Part[],sleeves:Part[]}[]=[]
 for(const p of d.custom){
  if(p.id==='pipe')groups.push({axis:p.label.startsWith('PHS riser')?'V':'H',pipe:p,products:[],fittings:[],sleeves:[]})
  else{
   const g=groups.at(-1)
   if(!g)throw Error('Shared pipe reference missing.')
   if(p.training)g.products.push(p)
   else if(p.id==='demo-insulation')g.sleeves.push(p)
   else g.fittings.push(p)
  }
 }
 return groups
}
export function checkFrameShape(d:Design){
 if(!isFrame(d)||!unique(d.custom)||d.s.demoDuty!=='1'||Object.keys(d.adjustments??{}).length||d.extras?.length)
  throw Error('Restore the saved demo frame before syncing.')
 const groups=frameGroups(d)
 if(!groups.length||groups.map(g=>g.axis).join('')!==frameAxes(d.custom).join('')||
  groups.some(g=>!g.products.length||g.products.length*3!==g.fittings.length||g.products.some(p=>courseKey(p)[0]!==g.axis)))
  throw Error('The station list or frame members changed. Start a new assembly.')
}

export function buildFrame(parts:Part[],title:string,settings:FrameInput,all:Approval[],available:Set<string>,prior?:Design,legacy=false){
 const {od,insulation,pitch,load}=settings
 if(!Number.isInteger(pitch)||pitch<200||pitch>10000)throw Error('Use a minimum spacing of 200–10,000 mm.')
 if(!unique(parts)||parts.some(p=>!p.training))throw Error('Select distinct catalogue occurrences.')
 const dn=boreFor(od)
 if(!dn)throw Error('Choose a listed nominal bore for the shared pipe.')
 const base=customDesign(parts,title)
 validateProducts(base,all,available)
 const fields:(keyof Fit)[]=['od','insulation']
 if(load!==undefined)fields.push('load')
 const sized=resizeProducts(base,'*',{od,insulation,load:load??0},all,available,fields)
 const old=prior?frameGroups(prior):[]
 const poses=sized.custom.map(productDatum)
 const stock:Part[]=[]
 let minimum=200
 for(const p of poses){
  const {plate,foot}=mountParts(p,legacy)
  const span=courseKey(p)[0]==='H'?Math.max(p.depth,plate?.[0]??0,foot?.[1]??0)+2*Math.abs(p.z):p.height+2*Math.abs(p.y)
  minimum=Math.max(minimum,Math.ceil((span+60)/10)*10)
 }
 const step=Math.max(pitch,minimum)
 const outer=od+2*insulation
 const axes=frameAxes(poses)
 const extent=Math.max(outer,...poses.map(p=>Math.abs(p.x)+p.width/2))
 for(const axis of axes){
  const vertical=axis==='V',group=poses.filter(p=>courseKey(p)[0]===axis)
  const last=old.find(g=>g.axis===axis)
  const length=step*group.length+300
  const x=vertical&&axes.length>1?Math.ceil(2*extent+600):0
  const pipe=part('pipe',0,od,vertical?length:od,vertical?od:length,x,(vertical?'PHS riser DN':'PHS pipe DN')+dn+' / shared demo')
  stock.push({...pipe,uid:last?.pipe.uid??crypto.randomUUID()})
  let start=-length/2
  const sleeves:Part[]=[]
  function sleeve(end:number){
   if(!insulation)return
   if(end-start<1)throw Error('Increase spacing to separate adjacent insulation cutbacks.')
   const mid=mm((start+end)/2)
   const s=part('demo-insulation',vertical?mid:0,outer,outer,mm(end-start),x,(vertical?'Riser ':'')+'Insulation '+insulation+' mm / demo')
   sleeves.push({...s,uid:last?.sleeves[sleeves.length]?.uid??crypto.randomUUID(),innerOD:od,z:vertical?0:mid})
  }
  for(const [i,p] of group.entries()){
   const position=(i-(group.length-1)/2)*step
   const {segment:_,...body}=p
   const mounted={...body,x:mm(x+p.x),y:mm(p.y+(vertical?position:0)),z:mm(p.z+(vertical?0:position))}
   stock.push(mounted)
   // The mating face remains the model envelope, even for a known interface.
   const m=mountParts(p,legacy),gauge=m.diameter,thick=m.thickness
   const drop=Math.max(180,Math.ceil((od+2*insulation)*.75))
   const reach=vertical?mounted.x+p.width/2:mounted.y+(p.y>0?1:-1)*p.height/2
   const direction=vertical||p.y>0?1:-1
   const bracket=(id:string,distance:number,w:number,h:number,b:number,label:string,slot:number)=>{
    const s=part(id,vertical?mounted.y:mm(reach+direction*distance),w,h,b,vertical?mm(reach+distance):mounted.x,label)
    stock.push({...s,z:mounted.z,angle:vertical?90:0,uid:last?.fittings[3*i+slot]?.uid??crypto.randomUUID()})
   }
   const face=vertical?p.height:p.width
   const depth=p.depth
   bracket('plate',thick/2,m.plate?.[0]??m.foot?.[0]??mm(face+20),thick,m.plate?.[0]??m.foot?.[1]??mm(depth+20),m.plateLabel,0)
   bracket('rod',thick+drop/2,gauge,drop,gauge,m.rodLabel,1)
   bracket('beam',thick+drop+32,m.flange||mm(Math.max(240,face+60)),64,Math.min(135,step-20),m.beamLabel,2)
   if(insulation&&bareSeat(p.training!.demand.code)){
    const half=(vertical?p.height:p.depth)/2+10
    const center=vertical?mounted.y:mounted.z
    sleeve(center-half);start=center+half
   }
  }
  sleeve(length/2)
  stock.push(...sleeves)
 }
 const uid=prior?.uid??base.uid!
 const d:Design={...sized,uid,stage:'Simulation only',tag:'FRAME-'+uid.slice(0,8).toUpperCase(),custom:stock,
  system:'Shared demo · '+step+' mm spacing',od,insulation,spacing:step,
  notes:'Training only. Some dimensions follow PHS interfaces. Steelwork, lengths, mounting positions and SIM items are illustrative. No engineering ratings. One shared pipe per orientation. Pitch is a minimum with illustrative clearance.',
  s:{...sized.s,tour99:'0',sharedFrame:'1',...(!legacy?{mountEdition}:{}),framePitch:String(pitch),frameMinimum:String(minimum),nb:String(dn)}}
 return designSchema.parse(d) as Design
}
export function resizeFrame(d:Design,settings:FrameInput,all:Approval[],available:Set<string>){
 checkFrameShape(d)
 return buildFrame(productsOf(d),d.title,settings,all,available,d)
}
export function validateFrame(d:Design,all:Approval[],available:Set<string>){
 checkFrameShape(d)
 if(d.s.mountEdition&&d.s.mountEdition!==mountEdition)throw Error('Rebuild this frame using the current mounting tables.')
 const result=buildFrame(productsOf(d),d.title,frameValues(d),all,available,d,!d.s.mountEdition)
 if(result.spacing!==d.spacing||result.custom.length!==d.custom.length||result.custom.some((a,i)=>{
  const b=d.custom[i]
  return a.uid!==b.uid||a.id!==b.id||a.label!==b.label||a.innerOD!==b.innerOD||
   (['x','y','z','width','height','depth','angle'] as const).some(k=>Math.abs(a[k]-b[k])>.0001)
 }))throw Error('The frame no longer matches the pipe and station inputs. Rebuild it before connecting.')
}
type Report={Name:string,Session:string,Pipe:string,Target:string,Ids:string[],Uids:string[],Sizes:string[],Joints:number,Gap:number,Allowance:number,Triangles:number,
 Reference?:string,FrameIds?:string[],Loads?:number[],Pitch?:number,OD:number,Insulation:number,Saves:number,Reconnected:number}
export function checkFrameReports(d:Design,hosts:Report[],previous?:Report[]){
 const groups=frameGroups(d)
 const reject=()=>{throw Error('One or more fittings, pipe identities or station contacts failed the shared frame check.')}
 if(hosts.length!==3*groups.length)reject()
 for(const name of ['Plant','E3D','Smart'])for(const group of groups){
  const key=(h:Report)=>h.Name===name&&h.Target==='frame-'+group.axis&&h.Reference===group.pipe.uid
  const h=hosts.find(key),before=previous?.find(key)
  if(!h||!h.Session||!h.Pipe||h.OD!==d.od||h.Insulation!==d.insulation||h.Pitch!==d.spacing||
    h.Joints!==group.products.length||h.Uids.length!==h.Joints||h.Ids.length!==h.Joints||!(h.Gap<=h.Allowance)||!(h.Triangles>0)||
    JSON.stringify(h.FrameIds)!==JSON.stringify(group.fittings.map(p=>p.uid)))return reject()
  for(const p of group.products){
   const i=h.Uids.indexOf(p.uid!)
   if(i<0||h.Sizes[i]!==p.label||h.Loads?.[i]!==p.training!.demand.fit.load)reject()
  }
  if(previous&&(!before||before.Session!==h.Session||before.Pipe!==h.Pipe||before.Saves>=h.Saves||
    h.Reconnected<before.Reconnected+h.Joints||JSON.stringify([before.Ids,before.Uids,before.FrameIds])!==JSON.stringify([h.Ids,h.Uids,h.FrameIds])))reject()
 }
}
export function frameEdit(d:Design,source:Origin,all:Approval[],available:Set<string>){
 const candidates:[keyof FrameInput,number][]=[
  ['od',source==='Smart'?88.9:168.3],['pitch',d.spacing!+150],['insulation',d.insulation===25?50:25],['od',114.3],['od',219.1],['pitch',+d.s.framePitch-100]]
 if(source==='Plant')candidates.unshift(...candidates.splice(1,1))
 if(source==='E3D')candidates.unshift(...candidates.splice(2,1))
 for(const [k,value] of candidates){
  if(frameValues(d)[k]===value)continue
  try{
   const next=resizeFrame(d,{...frameValues(d),[k]:value},all,available)
   if(k==='pitch'&&next.spacing===d.spacing)continue
   const hint=k==='pitch'?'Move the stations to '+value+' mm spacing. Check the shared pipe length.':k==='insulation'?'Try '+value+' mm insulation and inspect the jacket and each seat.':'Resize the whole pipe to OD '+value+' mm. Check every station and the updated bill.'
   return {source,fields:{[k]:String(value)},hint}
  }catch{ /* Use another valid edit. */ }
 }
}
