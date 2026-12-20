import {key17,mountSchema,check17,release17} from '../src/mountRules.ts'
import {key222,geometrySchema,check222,release222} from '../src/geometryRules.ts'
import {familySchema,verify22,key22,release22} from '../src/familyRules.ts'
import {evidence} from '../src/specialEvidence.ts'
import {serviceCases,serviceCheck,serviceDimensions} from './service-schedules.js'
import {limitedRisers,riserRows} from '../src/riserLimits.ts'
import seed from './review-seed.json' with {type:'json'}
import contacts from '../src/pipeContacts.json' with {type:'json'}
import tables from '../src/tables.json' with {type:'json'}
import sizing from '../src/sizing.json' with {type:'json'}
import {z} from 'zod'
import {evaluate,workbookSchema} from '../src/workbookRules.ts'

const profiles={
 PA6:['Bolt diameter','Gap','Hole offset C','Minimum E','Maximum E','Minimum F','Maximum F'],
 PA7:['Eye diameter A','Plate thickness B','Clear opening','Minimum E','Maximum E','Minimum F','Maximum F','Signed offset C'],
 PA8:['Inside opening','Leg pitch','Leg length C','Thread length D','Thread diameter'],
 PA10:['Suspension height A','Suspension thread','Cross bolt','Inside radius','Strap width','RTO','Top thickness','Bottom thickness'],
 PS:['Foot width A','Foot length B','Centre height C','Overall width D','Overall length E','Clear opening'],
 seat:['Overall width','Axial depth','Overall height','Clear opening','Required pipe span']
}
const documents=[
 [/^CGS|^PCS/,['Insulation and outer diameter','Shoe or saddle dimensions','Restraint and clearance']],
 [/^PR/,['Roller profile and bore','Support elevation','Running clearance and travel']],
 [/^(ANCHOR|HST|HVA|HUC|HSL)/,['Concrete and embedment','Load limits and direction','Applicable approval']],
 [/^STRUT|^HS$/,['End connections and pin','Capacity and direction','Travel and dynamic limits']],
 [/^(LUG|PTB|TR)$/,['Pipe and branch geometry','Material and weld detail','Stress limits and reactions']],
 [/.*/,['Mounting and mating parts','Permitted loads and reactions','Operating limits and travel']]
]
const clamp=new Map([...tables.clamps,...riserRows].map(r=>[r[0],r]))
const odMap=new Map()
for(const [key,,dn,od]of [...tables.clamps,...tables.dynamic])if(key!=='PA6-150-4-600'){
 if(!odMap.has(dn))odMap.set(dn,new Set())
 odMap.get(dn).add(od)
}
const sizes=new Map(sizing.rows.map(r=>[r.code,r]))
const families=new Map(),cases=new Map()
function add(r){if(cases.has(r.code))throw Error('Duplicate connection code');cases.set(r.code,r)}
function rule(base,code,family,kind,dn){
 const known=odMap.get(dn)
 const od=code==='PA6-150-4-600'?undefined:(clamp.get(code)?.[3]??sizes.get(code)?.od??(known?.size===1?[...known][0]:undefined))
 const size=sizes.get(code)
 const axes=size?['Vertical','Axial','Lateral','Transverse'].filter((_,i)=>[size.cap,size.axial,size.lateral,size.transverse][i]>0):['Vertical']
 if(!axes.length)axes.push('Fit only')
 add({...base,code,family,dn,od,kind,axes,fields:profiles[kind],vertical:kind==='PA6'||kind==='PA7'})
}
for(const [group,code,state,finding,action,ref,trace]of seed){
 const base={code,finding,action,ref,trace}
 if(group==='51 families'){
  const r={...base,group:'Families',family:code}
  families.set(code,r)
  continue
 }
 if(group==='PS revisions'){
  for(let j=1;j<=4;j++){
   const k=code.replace('PS1–4','PS'+j),part=sizes.get(k)
   if(!part)throw Error('Unknown PS size')
   rule({...base,group:'Clamp bases'},k,part.id,'PS',part.nb)
  }
  continue
 }
 const [family,dn]=code.split('-')
 const riser=limitedRisers.find(r=>r.code===code)
 if(riser)Object.assign(base,{fixed:riser.fixed,finding:'Restricted PA7 temperature schedule · DN '+dn,action:riser.note+' Confirm material, lug and rod arrangement.'})
 base.group=group==='PA7 exceptions'?'PA7 exceptions':'Size conflicts'
 if(state==='Eligible')add({...base,family,kind:'verified'})
 else if(family==='PA7'&&!clamp.has(code))add({...base,family,kind:'record',fields:['Load table by temperature','Rod sizes','Dimensions and opening'],block:'The sizing library needs this load table before connection.'})
 else rule(base,code,family,family,+dn)
}
const seatFamilies=['PA11','PA13','PA15','PA16-STRAP','PA17','PA18','PAL','PBL']
for(const r of sizing.rows)if(seatFamilies.includes(r.id)){
 const f=families.get(r.id)
 rule({...f,group:'Seats and guides',ref:'pipeclamps-ancillaries-load-group.pdf#page='+r.p,trace:'Catalogue size · DN '+r.nb},r.code,r.id,'seat',r.nb)
}
for(const [code,dimensions] of Object.entries(contacts)){
 const family=code.split('-')[0],r=families.get(family)
 if(!r)continue
 const page=clamp.get(code)?.[1]??sizes.get(code)?.p
 add({...r,code,kind:'verified',group:'Verified sizes',ref:r.ref.split('#')[0]+'#page='+page,trace:'OD '+dimensions[0]+' mm · Plant Link 0.5 baseline'})
}
for(const [key,r]of families){
 const extra=evidence[key]
 if(extra){r.action=extra.required;r.ref=extra.ref;r.trace=extra.verified}
 const children=[...cases.values()].filter(c=>c.family===key)
 if(children.length)add({...r,kind:'group',count:children.length})
 else add({...r,kind:'record',block:'No direct straight bare-pipe interface is available. Approval records the decision only.',fields:documents.find(([re])=>re.test(key))[1]})
}
// Preserve earlier family-level decisions and histories independently of new size reviews.
for(const c of serviceCases(odMap)){
 const parent=cases.get(c.family)
 if(!parent)throw Error('Missing parent '+c.family)
 parent.block='This family entry records context only. Review individual codes under '+c.group+'.'
 parent.action=c.action.replace(/^PR4 .*?mm\. /,'')
 parent.count=(parent.count||0)+1
 add(c)
}
cases.get('PCS').action='Choose the exact series and DN under Protection saddles. Check the actual insulation in the table.'
export const register=[...cases.values()].sort((a,b)=>a.code.localeCompare(b.code,'en',{numeric:true}))
const text=n=>z.string().trim().min(2).max(n)
const manual=z.object({
 pipeSpec:text(200).optional(),source:text(200),revision:text(60),reason:text(1200),fields:z.array(z.union([z.number().finite(),text(600)])).max(12),
 axis:z.enum(['Vertical','Axial','Lateral','Transverse','Fit only']).optional(),od:z.number().optional(),limit:z.number().optional(),low:z.number().optional(),high:z.number().optional()
}).strict()
export const input=z.union([manual,z.object({mounts:mountSchema}).strict(),z.object({geometry:geometrySchema}).strict(),z.object({familyReturn:familySchema}).strict(),z.object({workbook:workbookSchema}).strict()])
const positive=x=>Number.isFinite(x)&&x>=.1&&x<=20000&&Math.abs(x*1000-Math.round(x*1000))<1e-6
export function validate(code,data){
 if(data.mounts)return code===key17?check17(data.mounts)[0]??null:'Unknown mounting schedule.'
 if(data.geometry)return code===key222?check222(data.geometry):'Unknown schedule.'
 if(data.familyReturn)return code===key22(data.familyReturn.family)?verify22(data.familyReturn)[0]??null:'Incorrect family identifier.'
 const c=cases.get(code)
 if(data.workbook)return c?.kind==='record'?evaluate(c,data.workbook).errors[0]??null:'Unknown workbook case.'
 if(!c||!c.fields||data.fields.length!==c.fields.length)return 'Choose an open case and supply every required field.'
 if(c.kind==='record')return data.fields.every(x=>typeof x==='string')&&Object.keys(data).length===4?null:'Supply engineering details with units for every field.'
 if(c.basis&&(!data.pipeSpec?.trim()||data.pipeSpec.trim().length<2))return 'Identify the approved steel pipe specification, line class and revision.'
 if(!c.basis&&data.pipeSpec!==undefined)return 'This record does not accept a separate pipe specification.'
 const {fields:v,od,limit,low,high}=data
 if(!c.axes.includes(data.axis??c.axes[0]))return 'Choose a supported load direction.'
 if(!positive(od)||od>3000||(c.od&&c.od!==od)||code==='PA6-150-4-600'&&![168,168.3].includes(od))return 'Confirm the exact OD for this catalogue bore.'
 if(!Number.isFinite(limit)||limit<=0||limit>100000||!Number.isFinite(low)||!Number.isFinite(high)||low>high||low< -273.15||high>1000)return 'Check the load and operating temperature range.'
 if(c.kind==='PA10'&&(low< -20||high>100)||['PA8','seat'].includes(c.kind)&&high>350)return 'The service range exceeds the supported catalogue range.'
 const max=clamp.get(code)?.[4]??sizes.get(code)?.temp
 if(max&&high>max)return 'The upper temperature exceeds the listed grade.'
 if(!v.every((x,i)=>c.kind==='PA7'&&i===7?Number.isFinite(x)&&Math.abs(x)<=20000:positive(x)))return 'Enter positive dimensions in mm with at most three decimal places. Only signed C can be zero or negative.'
 const failure=serviceCheck(c,data)
 if(failure)return failure
 const [a,b,d,e,f,g,h]=v
 if(c.vertical){
  if(e>f||g>h||g<=od+2*a||a>=od||b>=od)return 'Check E and F limits, hole size and rod clearance around the pipe.'
  if(c.kind==='PA7'&&(d<=od||d+4*b>=g||b>=e))return 'The plate must clear the OD and fit between the rod centres.'
 }
 if(c.kind==='PA8'&&(a<od||Math.abs(b-a-f)>.00001||d<=od/2||e>d||f>=a))return 'Check opening, leg length and pitch. Pitch must equal opening plus thread diameter.'
 if(c.kind==='PA10'&&(e<od/2||a<=od/2+d/2||g<=e-od/2||g>=a))return 'Check the inside radius, pin and RTO against the pipe and suspension height.'
 if(c.kind==='PS'&&(g<od||d<=g/2||e<=g||f<b||e<a))return 'Check the base, overall envelope, centreline height and opening.'
 if(c.kind==='seat'&&(e<od||f<b||a<e))return 'The clear opening must fit the pipe and the approved axial span must cover the depth.'
 return null
}
export function published(code,data,rev){
 if(data.mounts){
  const x=mountSchema.safeParse(data.mounts)
  return x.success&&code===key17?release17(x.data,rev):[]
 }
 if(data.geometry){
  const x=geometrySchema.safeParse(data.geometry)
  return x.success&&code===key222?release222(x.data,rev):[]
 }
 if(data.familyReturn){
  const parsed=familySchema.safeParse(data.familyReturn)
  if(!parsed.success||code!==key22(parsed.data.family))return []
  return release22(parsed.data,rev)
 }
 const c=cases.get(code)
 if(data.workbook){
  const parsed=input.safeParse(data)
  if(!parsed.success||c?.kind!=='record')return
  const {profile}=evaluate(c,parsed.data.workbook)
  if(profile)return {...profile,rev}
  return
 }
 if(!c?.fields||c.kind==='record'||validate(code,data))return
 const {fields:v,od,limit,low,high}=data
 if(!c.axes.includes(data.axis??c.axes[0]))return 'Choose a supported load direction.'
 const [a,b,d,e,f,g,h,i=0]=v
 const dims=serviceDimensions(c,v,od)??(c.vertical?[a,b,d,f,e,g,h,i]:c.kind==='PS'?[e,f,d,g,f,a,b,0]:[...v,...Array(8-v.length).fill(0)])
 return {code:c.profileCode??code,rev,axis:data.axis??c.axes[0],kind:c.kind,family:c.family,nb:c.dn,od,limit,low,high,dims}
}
