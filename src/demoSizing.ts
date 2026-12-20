import {chooseComponent,isTopic,topics,type Factors} from './componentSizing.ts'
import {steelPipe,pipeBasisNote} from './steelPipe.ts'
import tables from './tables.json' with {type:'json'}
import sizing from './sizing.json' with {type:'json'}
import contacts from './pipeContacts.json' with {type:'json'}
import blocked from './pipeHolds.json' with {type:'json'}
import serviceHolds from './serviceHolds.json' with {type:'json'}
import services from './supportTables.json' with {type:'json'}
import {temperatureSteps} from './riserLimits.ts'
import {boreFor,diameters,validFitValue,resizeExample,type Fit} from './demoFit.ts'

// The drawing key, the capacity row and the exact pipe size must all agree.
// No workbook answers, user credentials, live profiles or inferred capacities.
type Range={book?:string,inputs?:number[],axis?:string,id:string,key:string,dn:number,od:number,page:number,low:number,high:number,caps:number[],note:string,
 nominal?:number,installed?:number,dims?:number[],density?:number}
const drawings:Record<string,number[]>=contacts
const schedules:Record<string,(number|string)[]>=services
const mm=(dn:number,family='')=>diameters.find(x=>x[0]===dn)?.[1]??steelPipe(family,dn)?.od
const excluded:Record<string,string>={...blocked,...serviceHolds}
const reasons=new Map<string,string[]>()
const kgf=(kg:number)=>Math.round(kg*980665)/1e8
const lower=(a:(number|string)[])=>Math.min(kgf(+a[a.length-2]),+a[a.length-1])
const sizes:Range[]=[]
function admit(row:Range,hold=''){
 const {key,id,dn,od}=row
 const issue=excluded[key]||hold
 if(issue){const k=id+'-'+dn;reasons.set(k,[...reasons.get(k)??[],key+' · '+issue]);return}
 if(!od||mm(dn,id)!==od||!row.caps.some(c=>c>0))return
 sizes.push(row)
}
for(const cells of [...tables.clamps,...sizing.pa7]){
 const [label,page,dn,od,grade,rod,...loads]=cells,key=String(label),id=key.split('-')[0]
 const riser=['PA4','PA6','PA7'].includes(id),d=drawings[key]
 if(!riser&&id!=='PA2'&&id!=='PA3')continue
 admit({key,id,dn:+dn,od:+od,page:+page,low:0,high:+grade,caps:loads.map(v=>kgf(+v||0)),
  note:'Rod '+rod+(riser&&d?' · E '+d[1]+'–'+d[2]+' mm · F '+d[3]+'–'+d[4]+' mm. Minimum E and F shown. Confirm both and the riser stops.':' · Confirm rod, material and attachment.')},
  riser&&d?.[0]!==+od?'No matching riser drawing.':'')
}
for(const [label,page,dn,od,high,cap] of tables.dynamic){
 const key=String(label),id=key.split('-')[0]
 admit({key,id,page:+page,dn:+dn,od:+od,low:0,high:+high,caps:[+cap],note:'Strut clamp only. Verify pin, restraint direction and installation angle.'},
  drawings[key]?.[0]!==+od?'No matching restraint drawing.':'')
}
// PA10 safe working load in kgf and kN, Pipe Clamps & Ancillaries PDF p. 91.
for(const [dn,kg,k] of [[15,250,2.45],[20,250,2.45],[25,250,2.45],[32,250,2.45],[40,250,2.45],[50,250,2.45],[65,500,4.9],[80,500,4.9],[100,500,4.9],[125,600,5.88],[150,850,8.34],[175,850,8.34],[200,850,8.34],[250,1550,15.2],[300,1550,15.2],[350,1750,17.2],[400,1850,18.1],[450,2000,19.6],[500,2000,19.6],[600,2000,19.6],[750,2000,19.6]]){
 const key='PA10-'+dn
 admit({key,id:'PA10',dn,od:drawings[key]?.[0],page:91,low:-20,high:100,caps:[lower([kg,k])],note:'Clevis support. Confirm rod size and running clearance.'})
}
for(const r of sizing.rows){
 if(!('nb' in r)||!r.nb||!('cap' in r)||!r.cap||r.id!==r.v)continue
 const id=r.id,dn=r.nb,key=r.code,od=mm(dn,id),page=r.p
 if(!od)continue
 if(['PA8','PA20','PCL'].includes(id)){
  // Printed dual-unit rows, pp. 95 and 97. Use the lower limit.
  const cap=id==='PA8'?r.cap:Math.min(r.cap,kgf(id==='PCL'?150:dn<=50?280:dn===200?520:450))
  admit({id,key,dn,od,page,low:id==='PCL'?20:-20,high:id==='PCL'?20:350,caps:[cap],
   note:id==='PA8'?'Grip U-bolt · vertical load only. Check clearance, nuts and mounting.':'Upright base only. Confirm PA2 clips, base and fixings.'},drawings[key]?.[0]!==od?'No matching attachment drawing.':'')
 }
 const s=schedules[key]
 if(!s||+s[0]!==dn)continue
 if(id.startsWith('PCS-')&&'ins' in r&&r.ins){
  const installed=+s[4],nominal=r.ins
  admit({id,key,dn,od,page,low:20,high:20,caps:[lower(s)],installed,nominal,dims:[+s[1]],
    note:'Saddle only · '+nominal+' mm nominal / '+installed+' mm listed · radius A '+s[1]+' mm. Confirm length, insulation and mating roller. Length shown is illustrative.'},
   +s[1]<=od/2+Math.max(nominal,installed)||Math.min(+s[2],+s[3])<=+s[1]?'Check saddle clearance.':'')
 }
 if(/^PR[1-4]$/.test(id)){
  const loose=id==='PR1'||id==='PR4',short=id==='PR1'||id==='PR3'
  const mate=short?'PR1':'PR4',m=schedules[mate+'-'+dn]
  const [drop,width,end,shaft]=!m?[0,0,0,0]:short?[+m[1],+m[2],+m[4],+m[3]]:[+m[4],+m[1],+m[2],+m[3]]
  const [w,b,h]=loose?[width,end,drop+end/2]:short?[+s[1],+s[4],+s[3]]:[+s[4],+s[5],+s[2]]
  const fail=!m||2*drop-od<=shaft||2*drop-od>end||!loose&&(width>=w||end>b||drop+end/2>=h)||id==='PR2'&&+s[1]>h
  admit({id,key,dn,od,page,low:20,high:20,caps:[m?Math.min(lower(s),lower(m)):0],dims:[w,b,h,drop,b,width,end,shaft],
    note:pipeBasisNote(id,dn)+(loose?'Roller only. ':mate+'-'+dn+' limits also checked. ')+(id==='PR2'?'Maximum setting '+h+' mm shown. ':'')+'Check stand, travel and clearances.'},fail?'Unresolved roller geometry.':'')
 }
}
export const duties={
 auto:'Auto · bare suspension / insulated saddle',suspension:'Suspended clamp',riser:'Vertical riser',clevis:'Clevis hanger',grip:'Grip U-bolt',base:'Upright clamp base',
 saddle:'Protection saddle',roller:'Bare pipe roller',stand:'Roller with stand',RY3:'RY3 strut clamp',RY4:'RY4 strut clamp',RP5:'RP5 strut clamp',
 'CGS-A':'Cryogenic · free','CGS-B':'Cryogenic · anti-lift','CGS-C':'Cryogenic · guided','CGS-D':'Cryogenic · guided + anti-lift',...topics
}
export type Duty=keyof typeof duties
export type Conditions={factors?:Factors,down?:boolean,duty:Duty,temp:number,listed:boolean,density:number}
export const normal:Conditions={duty:'auto',temp:20,listed:false,density:240}
const groups:Record<string,string[]>={suspension:['PA2','PA3'],riser:['PA4','PA6','PA7'],clevis:['PA10'],grip:['PA8'],base:['PA20','PCL'],
 saddle:['PCS-A','PCS-B','PCS-C','PCS-D','PCS-E','PCS-F'],roller:['PR1','PR4'],stand:['PR3','PR2']}
const cryoSteps=[80,100,130,150,180,200]
for(const id of Object.keys(duties).filter(s=>s.startsWith('CGS-'))){
 for(const [key,loads] of Object.entries(sizing.cryo)){
  const dn=key==='12.5'?15:+key,od=mm(dn)
  if(!od)continue
  loads.forEach((caps,i)=>caps.forEach((cap,j)=>{
   const length=[150,300,450,600][j],density=[160,240,320][i]
   admit({id,dn,od,key:id+' DN'+dn+' L'+length+' D'+density,page:2,low:-196,high:100,caps:[cap],density,dims:[length],
    note:'Vertical bearing only · '+length+' mm cradle · '+density+' kg/m³ HD PUF. Confirm mounting, creep, guide and uplift separately. Shoe outline simulated.'})
  }))
 }
}
export const ratings=sizes
// The native offline reader and the three in-browser adapters check the same rows.
export function nativeRatings(){
 return sizes.map(r=>[r.key,r.id,r.dn,r.od,r.low,r.high,r.nominal||0,r.installed||0,r.caps.join('/'),...(r.dims??[])].join(',')).join('\n')+'\n'
}
export const formatLimit=(k:number)=>String(Math.floor(k*10000+1e-8)/10000)
export type Candidate=Range&{limit:number,step:number}
export type Decision={matches:Candidate[],reason:string,reference?:{id:string,page:number}}
export function chooseSizes(f:Fit,c:Conditions):Decision{
 const hold=(reason:string,reference?:{id:string,page:number})=>({matches:[],reason,reference})
 if(!validFitValue('od',f.od)||!validFitValue('insulation',f.insulation)||!validFitValue('load',f.load)||f.load<=0)return hold('Enter a positive load and valid pipe dimensions.')
 if(!Number.isFinite(c.temp)||!Number.isInteger(c.temp)||c.temp< -196||c.temp>600)return hold('Enter a whole service temperature from −196 to 600 °C.')
 if(isTopic(c.duty))return chooseComponent(f,c)
 const dn=boreFor(f.od)||(f.od===1066.8?1050:f.od===1219.2?1200:0),duty=c.duty==='auto'?f.insulation?'saddle':'suspension':c.duty
 if(!dn)return hold('No exact PHS outside diameter. Choose a DN preset or confirm the pipe size with PHS.')
 const ids=groups[duty]||[duty],cryo=duty.startsWith('CGS-')
 if(cryo&&!cryoSteps.includes(f.insulation))return hold('Cryogenic bearing needs a published insulation thickness of '+cryoSteps.join(', ')+' mm.')
 if(!cryo&&duty!=='saddle'&&f.insulation)return hold('This connection requires a bare pipe. Choose a saddle or cryogenic bearing for insulation.')
 const held=ids.flatMap(i=>reasons.get(i+'-'+dn)??[])
 const exact=sizes.filter(r=>ids.includes(r.id)&&r.od===f.od&&r.dn===dn&&(!cryo||r.density===c.density))
 if(!exact.length)return hold(held[0]||'No verified size for this pipe and support arrangement.')
 const lag=exact.filter(r=>duty!=='saddle'||(c.listed?r.installed:r.nominal)===f.insulation)
 if(!lag.length){
  const excludedRow=sizing.rows.find(x=>x.id.startsWith('PCS-')&&'nb' in x&&x.nb===dn&&'ins' in x&&
   (c.listed?Number(schedules[x.code]?.[4]):x.ins)===f.insulation&&excluded[x.code])
  if(excludedRow)return hold(excludedRow.code+' · '+excluded[excludedRow.code],{id:excludedRow.id,page:excludedRow.p})
  return hold('No exact saddle match. Available '+(c.listed?'listed':'nominal')+' thicknesses for DN '+dn+' are '+[...new Set(exact.map(r=>c.listed?r.installed:r.nominal))].sort((a,b)=>Number(a)-Number(b)).join(', ')+' mm.')
 }
 const eligible:Candidate[]=[]
 for(const r of lag){
  if(c.temp<r.low||c.temp>r.high)continue
  const i=r.caps.length===1?0:temperatureSteps.findIndex(t=>t>=c.temp)
  const limit=r.caps[i]
  if(limit>0)eligible.push({...r,limit,step:/^PA[23467]-/.test(r.key)?temperatureSteps[i]:r.high})
 }
 if(!eligible.length)return hold(lag.every(r=>r.low===20&&r.high===20)?'This table has no temperature curve. Only a 20 °C demonstration is available.':'No published rating for this temperature and arrangement.')
 const fits=eligible.filter(r=>r.limit>=f.load)
 if(!fits.length){
  const best=eligible.reduce((a,b)=>a.limit>=b.limit?a:b)
  return hold(best.key+' · highest checked limit '+formatLimit(best.limit)+' kN is below '+f.load+' kN. No larger pipe or different insulation substituted.',best)
 }
 fits.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)||a.high-b.high||a.limit-b.limit||a.key.localeCompare(b.key,'en',{numeric:true}))
 return {matches:fits.filter((r,i)=>fits.findIndex(m=>m.id===r.id)===i),reason:''}
}
export function sizePacket<T extends Parameters<typeof resizeExample>[0]>(row:T,f:Fit,c:Conditions,p:Candidate){
 if(row.code!==p.id)throw Error('Unexpected product family.')
 const ref=resizeExample(row,f)
 const label='Demo '+p.key
 // A stable demo envelope for the transport. The host builds the selected
 // drawing directly, never the load-dependent gallery mesh.
 const parts=[{...ref.parts[0],label,width:350,depth:240,height:800},
  {...ref.parts[1],label:(row.vertical?'PHS riser DN':'PHS pipe DN')+p.dn+' / '+label+' / demo',depth:row.vertical?f.od:Math.max(3000,10*ref.seat),height:row.vertical?Math.max(3000,10*ref.seat):f.od}]
 return {...ref,nb:p.dn,inputs:p.inputs,axis:p.axis,book:p.book,title:row.title?.replace(/ · \d+ mm$/,''),parts,project:'PHS-PICK-V1',size:p.key,limit:p.limit,temp:c.temp,step:p.step,page:p.page,listed:c.listed&&p.id.startsWith('PCS-'),note:p.note}
}
export function sourceFor(id:string,page:number,book?:string){
 if(book)return '/catalogues/'+({A:'pipeclamps-ancillaries-load-group',B:'complete',D:'dynamic-restraints',L:'low-friction-barings',C:'constant',V:'variable-effort-supports'} as Record<string,string>)[book]+'.pdf#page='+page
 return '/catalogues/'+(id.startsWith('CGS-')?'phspl-cryogenic':/^(RY|RP)/.test(id)?'dynamic-restraints':'pipeclamps-ancillaries-load-group')+'.pdf#page='+page
}
