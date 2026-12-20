import {geometryCases,type FitRecord} from './geometryRules.ts'
import {checkWrap,clampSize,wrapFamily} from './clampWrap.ts'
import {chooseSizes,normal,type Conditions,type Duty} from './demoSizing.ts'
import {parts as components,partDefaults} from './componentSizing.ts'
import {bareSeat,boreFor,validFitValue,type Fit} from './demoFit.ts'
import {select22} from './familySelect.ts'
import {type Approval,importedLabel} from './approvedPipe.ts'
import {springRow} from './selection.ts'
import {part,makeDesign,type Design,type Part} from './drawing.ts'
import assets from './trainingAssets.json' with {type:'json'}
import art from './catalogueArt.json' with {type:'json'}
import families from './familyFields.json' with {type:'json'}
export const assetsById:Record<string,typeof assets.VS>=assets
export const models:Record<string,typeof art.VS>=art
export const familyIds=new Set(families.map(f=>f.code))
const groups:Record<string,string>={PA2:'suspension',PA3:'suspension',PA4:'riser',PA6:'riser',PA7:'riser',PA10:'clevis',PA8:'grip',PA20:'base',PCL:'base',PR1:'roller',PR4:'roller',PR2:'stand',PR3:'stand'}
const componentFor=(k:string)=>components.find(r=>r.id===k)
export const dutyFor=(id:string)=>(componentFor(id)?.topic??groups[id]??(id.startsWith('PCS')?'saddle':id)) as Duty
export type Demand={wrap?:boolean,code:string,fit:Fit,c:Conditions,profile:string}
export type ReferenceFit={od:number,insulation:number}
export type Training={geometry?:FitRecord,rowLimit?:number,drawing?:string,reference?:ReferenceFit,demand:Demand,rev:number,spec?:string}
export type Pick={geometry?:FitRecord,rowLimit?:number,drawing?:string,reference?:ReferenceFit,spec?:string,label:string,id:string,dn:number,note:string,limit?:number,page?:number,book?:string,rev:number,axis?:string,thread?:number}
type Sizing={pick?:Pick,reason:string}
export const profileFor=(a:Approval)=>JSON.stringify([a.service,a.axis,a.dims[6],a.nb,a.od,a.dims[5]])
export const offers=(k:string,all:Approval[])=>all.filter(a=>a.kind==='family'&&a.imported&&a.family===k)
export function resolve({code,fit,c,profile}:Demand,all:Approval[],available:Set<string>):Sizing{
 const stop=(reason:string)=>({reason})
 if(!Object.hasOwn(assets,code)||!available.has(code))return stop('This product is unavailable in the demo catalogue.')
 if(c.duty!==dutyFor(code)||!validFitValue('od',fit.od)||!validFitValue('insulation',fit.insulation)||!validFitValue('load',fit.load)||fit.load<=0||!Number.isInteger(c.temp))return stop('Enter a valid pipe OD, insulation, positive load and whole temperature.')
 if(familyIds.has(code)){
  const options=offers(code,all),a=options.find(o=>profileFor(o)===profile)
  if(!a)return stop('A manager-approved service case is required in this demo. Use the 22-family workbook in Engineering.')
  const selected=select22(options,{family:code,service:a.service!,axis:a.axis,orientation:a.dims[6]?'Vertical':'Horizontal',dn:String(a.nb),od:String(fit.od),lag:String(fit.insulation),load:String(fit.load),temp:String(c.temp)})
  if(!selected||profileFor(selected)!==profile)return stop('No approved case covers this exact pipe, insulation, load and temperature.')
  return {reason:'',pick:{id:code,label:importedLabel(selected),dn:selected.nb,limit:selected.limit,rev:selected.rev,spec:[selected.dims[0],selected.dims[2],selected.dims[1]].join(' × '),axis:selected.axis,note:selected.item+' · '+a.service+' · '+selected.minLoad+'–'+selected.limit+' kN at '+selected.low+' to '+selected.high+' °C. Demo workbook only.'}}
 }
 const result=chooseSizes(fit,c)
 const p=result.matches.find(m=>(m.id===code||code==='PCS'&&m.id.startsWith('PCS-'))&&available.has(m.id))
 if(!p)return stop(result.reason||'No qualifying row for '+code+'. A different product will not be substituted.')
 const component=components.find(r=>r.id===code&&r.key===p.key)
 // A drawing envelope includes the connection hardware. The order line
 // needs the selected component / cut length, never that assembly's extents.
 let spec:string|undefined
 if(component){
  const x=c.factors?.x??partDefaults(component.topic).x
  switch(component.rule){
   case 'length':spec='L '+x+' mm';break
   case 'strut':case 'short':spec='Pin centres '+x+' mm';break
   case 'constant':spec='Travel '+x+' mm';break
   case 'slide':spec='Travel '+x+' × '+(c.factors?.y??0)+' mm';break
   case 'flange':spec='Flange '+x+' mm';break
   default:spec=component.box.join(' × ')
  }
 }else if(p.id.startsWith('CGS-'))spec='L '+p.dims?.[0]+' mm · '+fit.insulation+' mm insulation'
 else if(p.id.startsWith('PCS-'))spec='R '+p.dims?.[0]+' mm · '+p.nominal+' mm nominal'
 else if(/^PR[1-4]$/.test(p.id)&&p.dims)spec=[p.dims[0],p.dims[2],p.dims[1]].join(' × ')
 else spec='DN '+p.dn+' · OD '+p.od+' mm'
 return {reason:'',pick:{spec,id:p.id,label:p.key,dn:p.dn,note:p.note,limit:p.limit,page:p.page,book:p.book,rev:0,axis:p.axis,thread:component?.thread||springRow(p.key)?.thread||undefined}}
}
// Hot service must be chosen explicitly. Preserve the strict catalogue
// resolver for every other arrangement, including cold blocks and PA2.
function wrapPick(d:Demand,all:Approval[],available:Set<string>):Sizing|undefined{
 const {code,fit,c}=d
 if(!d.wrap||!wrapFamily(code)||c.temp<0||!validFitValue('insulation',fit.insulation))return
 const component=resolve({...d,fit:{...fit,insulation:0}},all,available).pick
 if(!component)return
 const r=checkWrap(component.label,fit.od,fit.insulation)
 if(!r||component.page!==r.page)return
 if(!r.clear)return {reason:'Insulation leaves '+r.margin+' mm after the hardware allowance. The demo requires at least 25 mm.'}
 const limit=code.startsWith('R')?Math.min(component.limit!,423*9.80665/1000):component.limit!
 if(fit.load>limit)return {reason:'Load exceeds the lower of the published limits.'}
 const riser=code==='PA4'||code==='PA6'
 return {reason:'',pick:{...component,rowLimit:component.limit,limit,drawing:component.label,
  spec:'Steel OD '+fit.od+' mm · '+(riser?'F '+(2*r.axis):'C '+r.axis)+' mm · A '+r.bolt+' mm',
  note:'Hot arrangement · insulation over the clamp. '+r.margin+' mm remains after reserving one full A at the axis. Check movement, hardware'+(riser?', E/F and riser stops':'')+' with PHS. Component only.'}}
}
// Demo geometry only. Revalidate the reference duty on every edit, including
// after cloud reload. Never reuse an order number or capacity at a new fit.
export function resolveFit(d:Demand,all:Approval[],available:Set<string>,source?:ReferenceFit):Sizing{
 const check=wrapPick(d,all,available)
 if(check?.pick)return check
 const exact=resolve(d,all,available)
 const {fit,code}=d
 if(exact.pick||!Object.hasOwn(assetsById,code)||!available.has(code)||
    !validFitValue('od',fit.od)||!validFitValue('insulation',fit.insulation))return exact
 const profile=offers(code,all).find(a=>profileFor(a)===d.profile)
 const base=source??(profile?{od:profile.od,insulation:profile.dims[5]}:example(code,all).fit)
 const {od,insulation}=base
 if(od===fit.od&&insulation===fit.insulation)return exact
 const ref=resolve({...d,fit:{...fit,od,insulation}},all,available).pick
 if(!ref)return exact
 // Bind this return to one tested duty. Do not extrapolate an answer to
 // another load, service, attachment, pipe or product.
 const row=geometryCases.find(c=>c.family===code&&c.od===fit.od&&c.insulation===fit.insulation&&
   c.load===fit.load&&c.temp===d.c.temp&&c.wrap===!!d.wrap&&c.profile===d.profile&&
   c.conditions.duty===d.c.duty&&c.conditions.density===d.c.density&&c.conditions.listed===d.c.listed&&
   !!d.c.down===!!('down' in c.conditions&&c.conditions.down)&&
   (!c.conditions.factors&&!d.c.factors||!!c.conditions.factors&&!!d.c.factors&&
     Object.entries(c.conditions.factors).every(([k,v])=>d.c.factors![k as keyof typeof d.c.factors]===v)))
 if(row){
  const mount=all.find(a=>a.kind==='mount17'&&a.family===code&&a.code.split(' ')[1]===row.id)
  if(mount){
   const m=mount.mounting,b=mount.dims
   if(!m||m.id!==row.id||mount.od!==fit.od||b[5]!==fit.insulation||b[7]!==17||mount.limit<fit.load||mount.low>d.c.temp||mount.high<d.c.temp)
    return {reason:row.id+' is on hold or excluded by the mounting review. Check Engineering before reconnecting.'}
   const geometry={id:row.id,seat:b[3],span:b[4],access:b[11],revision:mount.rev,grade:mount.service,mount:b}
   return {reason:'',pick:{id:code,dn:row.dn,axis:mount.axis,rev:ref.rev,reference:{od,insulation},geometry,
    label:'DEMO · '+mount.item+' · '+row.id+' R'+mount.rev,
    spec:'Mount R'+mount.rev+' '+row.id+' · Ø '+b[3]+' mm · axial '+b[4]+' mm · access '+b[11]+' mm',
    note:'Reviewed mounting · '+m.bearing+' · '+m.jacket+' · '+(m.layer==='None'?'No packing':m.layer+' '+m.thickness+' mm × '+m.qty)+' · '+mount.service+' · '+mount.axis+' load. Gap '+b[8]+' to '+b[9]+' mm. Coordination only.'}}
  }
  const answer=all.find(a=>a.kind==='geometry222'&&a.code==='G222/'+row.id&&a.family===code)
  if(answer&&(!answer.item||!answer.limit))return {reason:row.id+' was excluded by the product manager. See the engineering review.'}
  if(answer&&(answer.dims[0]!==row.seat||answer.limit<fit.load||answer.low>d.c.temp||answer.high<d.c.temp))return {reason:'Review the profile dimensions and service range.'}
  const geometry={id:row.id,seat:row.seat,span:answer?.dims[1]??row.span,access:answer?.dims[2]??row.access,revision:answer?.rev??0,...(answer?{grade:answer.service}:{})}
  const status=answer?'Demo review R'+answer.rev:'Simulated'
  return {reason:'',pick:{id:code,dn:row.dn,axis:ref.axis,rev:ref.rev,reference:{od,insulation},geometry,
   label:answer?'DEMO · '+answer.item+' · '+row.id+' R'+answer.rev:'SIM FIT · '+code+' · '+fit.od+' / '+fit.insulation+' mm',
   spec:status+' '+row.id+' · Ø '+row.seat+' mm · axial '+geometry.span+' mm · gap '+geometry.access+' mm',
   note:(check?.reason?check.reason+' ':'')+row.contact+' reference · '+(answer?'Reviewed return for this demo only. '+answer.service+' · '+answer.limit+' kN at '+answer.low+' to '+answer.high+' °C.':'Test limit '+row.testLoad+' kN. Synthetic dimensions and clearance. No engineering rating or order code.')+' The model shows an illustrative mount.'}}
 }
 const bare=bareSeat(code)
 const seat=+(fit.od+(bare?0:2*fit.insulation)).toFixed(2)
 return {reason:'',pick:{
  id:code,label:'SIM FIT · '+code+' · '+fit.od+' / '+fit.insulation+' mm',
  spec:'Simulated '+(bare?'bare ':'')+'seat Ø '+seat+' mm',dn:boreFor(fit.od),
  reference:{od,insulation},rev:ref.rev,axis:ref.axis,
  note:(check?.reason?check.reason+' ':'')+'Illustrative geometry only. No order code or load rating applies to this fit. Reference pipe OD '+od+' mm with '+insulation+' mm insulation.'
 }}
}
export function example(code:string,all:Approval[]):Demand{
 const asset=assetsById[code],component=componentFor(code)
 const duty=dutyFor(code)
 const a=offers(code,all)[0]
 const c:Conditions={...normal,duty,temp:code.startsWith('SL07')?25:20}
 if(component)c.factors={...partDefaults(duty),axis:component.axis,variant:['strap','chair','PBL'].includes(duty)?'':component.variant}
 // Example inputs only. Never search for friendlier conditions after a user edit.
 const od=['PA15','PA17','PA16-STRAP','PR2'].includes(code)?60.3:asset.od
 const fit={od:a?.od??od,insulation:a?.dims[5]??(code.startsWith('CGS-')?80:asset.lag),load:code==='VSH'?100:['PCL','PR2'].includes(code)?1:2}
 return {code,fit,c,profile:a?profileFor(a):''}
}
const dim=(n:number)=>Math.max(.01,Math.round(n*100)/100)
// The visible model includes demonstration fittings. Its extents are never
// passed back to a load / size table as published component dimensions.
export function envelope(id:string,fit?:Fit){
 const {od,lag,min,max,vertical}=assetsById[id]
 const seat=(d:number,t:number)=>d+(bareSeat(id)?0:2*t)
 const radial=fit?seat(fit.od,fit.insulation)/seat(od,lag):1
 const axial=fit?Math.pow(radial,.85)*Math.pow((fit.load+2)/7,.18)*(bareSeat(id)?1+.5*fit.insulation/(fit.od+2*fit.insulation):1):1
 const width=dim((max[0]-min[0])*radial),height=dim((max[2]-min[2])*(vertical?axial:radial)),depth=dim((max[1]-min[1])*(vertical?radial:axial))
 return {width,height,depth}
}
// PCS is the schedule overview. Keep its own training model and resolve a
// specific PCS-A through PCS-F part number for the bill.
export function modelId(p:{id:string,training?:Training}){
 return p.id.startsWith('PCS-')&&p.training?.demand.code==='PCS'?'PCS':p.id
}
function profileBox(demand:Demand,choice:Pick){
 if(choice.drawing)return clampSize(choice.drawing,demand.fit.insulation)
 const g=choice.geometry
 if(g?.mount)return {width:g.mount[0],depth:g.mount[1],height:g.mount[2]}
 const box=envelope(demand.code,g&&g.seat===demand.fit.od&&!bareSeat(demand.code)?{...demand.fit,insulation:0}:demand.fit)
 if(g)box[assetsById[demand.code].vertical?'height':'depth']=g.span
 return box
}
export function occurrence(demand:Demand,p:Pick):Part{
 const {width,height,depth}=profileBox(demand,p)
 return {...part(p.id,0,width,height,depth,0,p.label),thread:p.thread,training:{demand,rev:p.rev,...(p.geometry?{geometry:p.geometry}:{}),...(p.drawing?{drawing:p.drawing,rowLimit:p.rowLimit}:{}),spec:p.spec,...(p.reference?{reference:p.reference}:{})}}
}
export function sameSize(p:Part,all:Approval[],available:Set<string>){
 if(!p.training)return true
 const {demand,rev}=p.training
 const ref=p.training.reference
 const current=ref||demand.wrap?resolveFit(demand,all,available,ref).pick:resolve(demand,all,available).pick
 if((['id','span','seat','revision','access','grade'] as const).some(key=>p.training?.geometry?.[key]!==current?.geometry?.[key]))return false
 if(JSON.stringify(p.training.geometry?.mount)!==JSON.stringify(current?.geometry?.mount))return false
 if(p.training.rowLimit!==current?.rowLimit||p.training.drawing!==current?.drawing||!!ref!==!!current?.reference)return false
 if(!current||current.id!==p.id||current.label!==p.label||current.rev!==rev||current.spec!==p.training.spec)return false
 const size=profileBox(demand,current)
 return size.width===p.width&&size.depth===p.depth&&size.height===p.height
}
export function newDrawing(demand:Demand,p:Pick):Design{
 const d=makeDesign(),{fit:{load,od,insulation},c}=demand
 const {x,y}=c.factors??{x:0,y:0}
 const spring=['VS','VSF','VSH'].includes(p.id)
 return {...d,title:'Demo · '+p.id,stage:'Simulation only',od,insulation,
  s:{...d.s,...(spring?{move:String(x),direction:c.down?'Down':'Up',variation:String(y),type:p.id==='VS'?'A':'F',series:p.id==='VSH'?'High load':'Standard'}:{}),
   ...(p.id==='RS'||p.id==='RSA'?{length:String(x)}:{}),
   unit:'kN',nb:String(p.dn||boreFor(od)),load:String(load),temp:String(c.temp),lagging:String(insulation),insulation:String(insulation),forceAxis:p.axis||'Vertical'},
  custom:[occurrence(demand,p)]}
}
