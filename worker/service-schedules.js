import {steelPipe,cryoKey,pipeBasisNote} from '../src/steelPipe.ts'
import source from '../src/supportTables.json' with {type:'json'}
import sizing from '../src/sizing.json' with {type:'json'}
import {limitedRisers,temperatureSteps} from '../src/riserLimits.ts'

const rollerFields=['Outside width','Axial depth','Pipe centre height','Roller axis drop','Roller face width','Roller end diameter','Shaft diameter']
const saddleFields=page=>['Seat radius A',page===100?'Axis B (PR4)':'Axis B (PR5)',page===100?'Axis C (PR1)':'Axis C (PR2)','Actual insulation','Confirmed saddle length']
const cryoFields=['Base width','Cradle length','Pipe centre height','Insulation','Density (kg/m³)']
const usableLoad=r=>Math.min(r.at(-1),r.at(-2)*.00980665)
const fits=(od,drop,diam,shaft)=>drop*2-od>shaft&&drop*2-od<=diam
const groupNames={roller:'Roller supports',saddle:'Protection saddles',cryo:'Cryogenic shoes'}
export function serviceCases(odMap){
 const result=[]
 function add(code,family,dn,kind,fields,fixed,cap,action,trace,ref,hold){
  const known=odMap.get(dn)
  const steel=steelPipe(family,dn)
  const od=steel?.od??(known?.size===1?[...known][0]:undefined)
  const block=hold||(!od?'No unique catalogue pipe OD. PHS must confirm the pipe size.':'')
  // Keep the historical PHS record key for review history. Only the integer
  // plant bore is sent to the desktop. Nom. 12.5 is a table key, never a pipe DN.
  const profileCode=kind==='cryo'?family+' · DN'+dn:code
  const c={group:groupNames[kind],family,code,profileCode,kind:block?'record':kind,dn,od,cap,action,trace,ref,
   basis:steel?pipeBasisNote(family,dn):undefined,
   finding:family+' · DN '+dn+(block?' · On hold':' · Vertical bearing only'),axes:['Vertical'],
   fields:block?['Corrected schedule and units','Governing drawing and interface','Load limits and clearances']:fields,
   fixed:block?undefined:fixed,block}
  result.push(c)
 }
 for(const [code,r] of Object.entries(source)){
  if(!/^(PCS |PR)/.test(code))continue
  const dn=r[0],family=code.split('-')[0].replace(' ','-'),known=odMap.get(dn),od=steelPipe(family,dn)?.od??(known?.size===1?[...known][0]:undefined)
  const page=family.startsWith('PCS')?('ABC'.includes(family.at(-1))?100:101):102+Math.floor((+family.at(-1)-1)/2)
  const ref='pipeclamps-ancillaries-load-group.pdf#page='+page
  const trace='PHS '+code+' · '+r.at(-2)+' kgf / '+r.at(-1)+' kN'
  let cap=usableLoad(r),hold=''
  if(family.startsWith('PCS')){
   if(od&&r[1]<=od/2+r[4])hold='Seat A does not clear the listed insulation and pipe. Verify the saddle section.'
   if(r[2]<=r[1]||r[3]<=r[1])hold='The catalogue roller axis falls inside the seat. Confirm dimensions B and C with PHS.'
   add(code,family,dn,'saddle',saddleFields(page),[...r.slice(1,5),null],cap,
    'Confirm axial length, running clearance, load path and actual installed insulation. Saddle only. The mating roller needs its own check.',trace,ref,hold)
   continue
  }
  const loose=family==='PR1'||family==='PR4'
  const m=loose?r:family==='PR3'?source['PR1-'+dn]:family==='PR2'?source['PR4-'+dn]:null
  let fixed=[null,null,r[2],null,null,null,null]
  if(m){
   const [drop,width,end,shaft]=family==='PR1'||family==='PR3'?[m[1],m[2],m[4],m[3]]:[m[4],m[1],m[2],m[3]]
   const [w,b,h]=loose?[width,end,drop+end/2]:family==='PR3'?[r[1],r[4],r[3]]:[r[4],r[5],null]
   cap=Math.min(cap,usableLoad(m))
   fixed=[w,b,h,drop,width,end,shaft]
   if(od&&!fits(od,drop,end,shaft))hold='Roller waist is outside the shaft and end diameter limits. Confirm the profile and OD.'
   if(!loose&&(width>=w||end>b||drop+end/2>=(h??r[2])))hold='Roller and stand envelopes conflict. Confirm the mating roller code and mounting.'
  }else if(family==='PR2'||family==='PR3')hold='No matching roller dimensions. Supply the approved assembly drawing.'
  if(family==='PR2'&&r[1]>r[2])hold='The printed minimum height exceeds the maximum. Confirm both settings.'
  add(code,family,dn,'roller',rollerFields,fixed,cap,
   (family==='PR2'?'PR4 · Confirm height '+r[1]+'–'+r[2]+' mm. ':family==='PR3'?'PR1 · ':'')+
   'Verify roller profile, mounting, running clearance, travel and governing load. This association must permit axial travel.',trace,ref,hold)
 }
 for(const suffix of 'ABCD')for(const key of Object.keys(sizing.cryo)){
  const family='CGS-'+suffix
  add(family+' · DN'+key,family,key==='12.5'?15:+key,'cryo',cryoFields,Array(5).fill(null),undefined,
   'Confirm one configuration per DN, including base width, centre height, insulation, density and length. Check creep, restraint and clearance separately.',
   'Vertical bearing over 60° only · No uplift or lateral rating','phspl-cryogenic.pdf#page=2')
 }
 return result
}
export function serviceCheck(c,{fields:v,od,limit,low,high}){
 const riser=limitedRisers.find(r=>r.code===c.code)
 if(riser){
  if(low<0||riser.start&&low<=temperatureSteps[riser.start-1]||high>temperatureSteps[riser.end]||
    limit>Math.min(...riser.printed.slice(riser.start,riser.end+1))*.00980665)return riser.note+' Check the load limit.'
 }
 if(c.fixed?.some((x,i)=>x!=null&&x!==v[i]))return 'Dimensions must match the verified schedule.'
 if(!Object.hasOwn(groupNames,c.kind))return
 if(c.cap&&limit>c.cap+1e-9)return 'Use the lower of the printed kN and converted kgf limits, including the roller.'
 const [w,b,h,d,f,g,s]=v
 if(c.kind==='roller'){
  if(!fits(od,d,g,s)||f>w||g>b||d+g/2>h||(!['PR1','PR4'].includes(c.family)&&(f>=w||d+g/2>=h)))return 'Verify the shaft, waist, roller and stand clearances.'
  const r=source[c.code]
  if(c.family==='PR2'&&(h<r[1]||h>r[2]))return 'Installed height is outside the adjustable range.'
 }
 if(c.kind==='cryo'){
  const load=sizing.cryo[cryoKey(c.dn)]?.[[160,240,320].indexOf(f)]?.[[150,300,450,600].indexOf(b)]
  if(!load||limit>load||![80,100,130,150,180,200,250].includes(d)||low< -196||high>100)return 'Check the vertical bearing table, insulation and service range.'
  if(w<od+2*d||h<=od/2+d)return 'Supply a base and centre height clearing the insulated envelope.'
 }
}
export function serviceDimensions(c,v,od){
 const [w,b,h,d,f,g,s]=v
 if(c.kind==='roller')return [w,b,h,d,b,f,g,s]
 if(c.kind==='saddle')return [2*w,f,w,b,f,d,h,0]
 if(c.kind==='cryo')return [w,b,h,od/2+d,b,d,f,0]
}
