import {ids17} from '../src/mountRules.ts'
import {caseById} from '../src/geometryRules.ts'
import {select22} from '../src/familySelect.ts'
import tour from '../native/geometry/tour.json' with {type:'json'}
import {catalogueSample} from '../src/catalogueSample.ts'
import {entries} from './catalog.js'
import {activeProfiles} from './engineering.js'
import {scheduleParts} from './link.js'
import {approvedReference,releasedAssembly} from '../src/approvedPipe.ts'
import {makeDesign} from '../src/drawing.ts'
import {definitions,fieldId} from '../src/workbookRules.ts'

// Only numeric dimensions from the same approved revision as the schedule.
const dimensions={T01:[10],T02:[6,7],T03:[5,6,7,9,10],T04:[5,6,7],
 T05:[3,9,10],T06:[3,4,5,9,10],T07:[9,10],T08:[9,10]}
function demoProfile(p,w){
 const fields=dimensions[w.id]
 if(!fields)return p
 const d=definitions.find(e=>e.id===w.id)
 const mount=fields.map(i=>{
  const raw=w.answers[i-1][0]
  return Number(/^schedule$/i.test(raw)?w.rows.find(r=>r[0]===fieldId(d,i-1))[7]:raw)
 })
 return {...p,mount}
}

// Fixed demonstrations have no review IDs or approved schedules. No database
// reads or writes are required for this gallery after the role gate.
export function catalogueExamples(){
 return tour.map(catalogueSample)
}

// A synthetic drawing uses the same layout, referencing and schedule checks as a
// paired project. No model, session or approval is written on this route.
export async function pluginInputs(db,fullCatalogue=false,query){
 if(!db.simulation||!db.demo)throw Error('A named demo is required.')
 if(fullCatalogue)return Response.json({room:db.demo,rows:catalogueExamples()})
 const profiles=await activeProfiles(db,await entries(db),demoProfile)
 if(query?.get('range')==='mounts'){
  const rows=ids17.map(tag=>{
   const c=caseById.get(tag),code=c.family
   const a=profiles.find(p=>p.kind==='mount17'&&p.mounting?.id===tag&&p.family===code)
   if(!a)return {tag,code}
   const {od,dn:nb,insulation,vertical,load,temp}=c
   const info={tag,code,revision:a.rev,nb,od,insulation,load,temp,vertical,axis:a.axis,reference:true,
    seat:a.dims[3],gap:a.dims[10],bearing:a.mounting.bearing,layer:a.mounting.layer,part:a.item}
   try{
    // Project this demo decision only into a synthetic pair. Never persist it.
    const d=makeDesign(),profile={...a,imported:true}
    Object.assign(d,releasedAssembly(profile,d,String(load),String(temp)),{uid:crypto.randomUUID(),tag})
    const p=d.custom[0],ref=approvedReference(profile,p,d,[p],'')
    d.custom=approvedReference(profile,p,d,[p],ref.token).apply()
    const parts=scheduleParts(d,6,[profile])
    if(!parts?.[0]?.approvedSchedule||parts.length!==2)throw Error()
    return {...info,project:'PHS-DEMO-V1',parts}
   }catch{return {...info,issue:'Check the reviewed mounting dimensions and service.'}}
  })
  return Response.json({room:db.demo,rows})
 }
 if(query?.has('family')){
  const demand=Object.fromEntries(query)
  const a=select22(profiles,demand)
  if(!a||a.code!==demand.code||String(a.rev)!==demand.rev)return Response.json({error:'This size is no longer active. Refresh the catalogue.'},{status:409})
  const d=makeDesign()
  Object.assign(d,releasedAssembly(a,d,demand.load,demand.temp),{uid:crypto.randomUUID(),tag:'F22-'+a.family})
  const p=d.custom[0],ref=approvedReference(a,p,d,[p],'')
  d.custom=approvedReference(a,p,d,[p],ref.token).apply()
  const parts=scheduleParts(d,5,profiles)
  if(!parts?.[0]?.approvedSchedule||parts.length!==2)return Response.json({error:'Check the connection layout.'},{status:422})
  return Response.json({room:db.demo,rows:[{tag:d.tag,code:a.family,revision:a.rev,project:'PHS-DEMO-V1',size:a.item,title:a.service,od:a.od,nb:a.nb,vertical:a.dims[6]===1,insulation:a.dims[5],load:+demand.load,temp:+demand.temp,parts}]})
 }
 const rows=definitions.map(({id,code})=>{
  const profile=profiles.find(p=>p.imported&&(p.code===code||p.code.startsWith(code+' · ')))
  if(!profile)return {tag:id,code}
  const {rev,limit,low,high,nb,od,family,kind}=profile
  const load=Math.min(0.5,limit),temp=Math.max(low,Math.min(high,20))
  const info={tag:id,code,revision:rev,nb,od,load,temp,vertical:family==='STRUT-RISER',reference:kind==='interface'}
  try{
   const d=makeDesign()
   Object.assign(d,releasedAssembly(profile,d,String(load),String(temp)),{uid:crypto.randomUUID(),tag:'DEMO-'+id})
   const p=d.custom[0]
   const reference=token=>approvedReference(profile,p,d,[p],token)
   d.custom=reference(reference('').token).apply()
   const parts=scheduleParts(d,4,profiles)
   if(!parts?.[0]?.approvedSchedule||parts.length!==2)throw Error()
   return {...info,mount:profile.mount,project:'PHS-DEMO-V1',insulation:d.insulation,parts}
  }catch{return {...info,issue:'Check the approved layout and service limits.'}}
 })
 // Deliberately omit author names, decisions, free text and real identifiers.
 return Response.json({room:db.demo,rows})
}
