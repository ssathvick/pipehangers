import {approvedReference,profileKey,type Approval} from './approvedPipe.ts'
import serviceHolds from './serviceHolds.json' with {type:'json'}
import holds from './pipeHolds.json' with {type:'json'}
import contacts from './pipeContacts.json' with {type:'json'}
import {lookup} from './accessories.ts'
import tables from './tables.json' with {type:'json'}
import type {Design,Part} from './drawing.ts'

// Sizes are independently checked again inside Plant Link before any native write.
const sizes=new Map<string,number[]>(Object.entries(contacts))
for(const [code,,,od] of tables.clamps)if(/^PA[23]-/.test(String(code)))sizes.set(String(code),[Number(od),0])
export function connectionHold(label:string){
 if(/^CGS-[A-D] · DN12\.5\b/.test(label))return 'PHS Nom. 12.5 is the ½-inch table key. Select DN15 only for a verified 21.3 mm OD steel pipe.'
 if(Object.hasOwn(serviceHolds,profileKey(label)))return (serviceHolds as Record<string,string>)[profileKey(label)]
 if(Object.hasOwn(holds,label))return (holds as Record<string,string>)[label]
 if(/^PS[1-4]-/.test(label))return 'Base dimensions differ between the catalogue editions. Confirm the governing drawing with PHS.'
}
export function referenceFor(p:Part,d:Design,parts:Part[],confirmation='',approved?:Approval){
 if(approved&&approved.family===p.id&&approved.code===profileKey(p.label)&&!parts.some(t=>t.id==='pipe')&&parts.length<150)return approvedReference(approved,p,d,parts,confirmation)
 const row=sizes.get(p.label),[family,bore]=p.label.split('-')
 if(!row||p.id!==(family==='PA23'?'PA22':family)||parts.some(t=>t.id==='pipe')||parts.length>=150)return
 const [od,span,maxE,minF,maxF,bolt]=row
 const vertical=row.length===6,hanger=family==='PA2'||family==='PA3'
 const e=Number(d.s.riserBand),f=Number(d.s.rodCentres)
 const checks:Record<string,string>={
  PA7:'I checked the project lug arrangement, plate opening and E and F dimensions for this riser.',
  PA20:'I checked the upright base and mating PA2 clip for this horizontal run.',
  PCL:'I checked both PA2 clips and their spacing on the PBL base. This is the standard upright arrangement.'
 }
 const check=checks[family]
 const token=JSON.stringify([d.uid,p.uid,p.label,p.x,p.y,p.z,p.angle,d.od,d.insulation,d.s.nb,d.s.temp,e,f])
 const issue=family==='PA10'&&(!d.s.temp?.trim()||!(+d.s.temp>=-20&&+d.s.temp<=100))?'Check PA10 service temperature (−20 to 100 °C).':
  d.insulation!==0?'Remove insulation only if this pipe is bare.':
  Math.abs(d.od-od)>=.05||Number(d.s.nb)!==Number(bore)?'Check pipe DN and OD against the catalogue.':
  p.angle!==0?'The support must be unrotated.':
  vertical&&!(e>=span&&e<=maxE&&f>=minF&&f<=maxF)?'Enter confirmed E and F dimensions from the project.':
  check&&confirmation!==token?'Confirm the project arrangement before adding this reference.':''
 const w=Math.max(120,od*1.6),size=Math.max(40,od)
 const dims=vertical?[f,e,od+2*bolt]:hanger?[size+32,size*1.62,Math.max(30,size*.28)]:
    ['PA8','PA22','PA20','PCL'].includes(p.id)?lookup(p.label)!.box:[w,w*1.15,w*.77]
 const length=Math.max(600,od*3,2*(vertical?e:span))
 const suffix=check?' / checked'+(family==='PA7'?' E'+Math.round(e*1000)/1000+' F'+Math.round(f*1000)/1000:''):''
 const pipe:Part={id:'pipe',label:(vertical?'PHS riser DN':'PHS pipe DN')+bore+' / '+p.label+suffix,
   x:p.x,y:p.y+(hanger?od*.1:0),z:p.z,width:od,height:vertical?length:od,depth:vertical?od:length,angle:0,price:0}
 return {issue,od,vertical,check,token,range:vertical?'E '+span+'–'+maxE+' mm · F '+minF+'–'+maxF+' mm':'',
  apply:()=>{
    if(issue)throw Error(issue)
    return [...parts.map(t=>t===p?{...t,width:dims[0],height:dims[1],depth:dims[2]}:t),{...pipe,uid:crypto.randomUUID()}]
  }}
}
