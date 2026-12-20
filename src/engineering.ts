import {plantNotes} from './plantFields.ts'
import {rates,select,springRow,loadN,format,type Criteria,type Match} from './selection.ts'
import type {Design,Part} from './drawing.ts'

export function withTare(s:Criteria,net:string,tare:string):Criteria{
 const load=Number(net),kg=Number(tare)
 if(!(load>0&&load<=1e7&&kg>=0&&kg<=1e7&&tare.trim()))throw Error('Enter the net operating load in kN and confirmed supported mass in kg.')
 return {...s,load:String(load*1000+kg*9.80665),unit:'N',netKN:net,tareKg:tare}
}
export function coldChoices(s:Criteria,value:string,unit:string){
 const force=loadN({load:value,unit}),movement=+s.move
 if(!value.trim()||!(force>0)||!Number.isFinite(force)||!s.move?.trim()||!Number.isFinite(movement)||movement<0)return []
 const choices:{match:Match,s:Criteria,hot:number}[]=[]
 for(const rate of new Set(rates.flat())){
  if(!(rate>0))continue
  const hot=force-(s.direction==='Down'?-1:1)*rate*movement
  if(!(hot>0))continue
  const input={...s,load:String(hot),unit:'N'}
  for(const m of select(0,input)){
   const row=springRow(m.code)
   if(row?.rate===rate&&row.id===m.id)choices.push({match:m,s:input,hot})
  }
 }
 return choices.sort((a,b)=>a.match.code.localeCompare(b.match.code,'en',{numeric:true}))
}
export function checkCases(d:Design,parts:Part[]){
 const s=d.s,hot=loadN(s),out:string[]=plantNotes(d)
 if(d.mode<=1&&s.tareKg&&s.netKN&&Math.abs(+s.netKN*1000+Number(s.tareKg)*9.80665-hot)<1e-6)out.push('Operating load includes '+s.netKN+' kN net and '+s.tareKg+' kg project tare per hanger at standard gravity.')
 if(d.mode===2&&s.installReserve)out.push('Length range ±'+s.installReserve+' mm from nominal. Strut chart screened at the longest length. Confirm actual adjuster travel.')
 if(d.mode===5&&s.friction&&Number.isFinite(hot)&&hot>0&&Number.isFinite(+s.friction)&&+s.friction>=0)out.push('Project friction coefficient '+s.friction+' × normal load '+format(hot)+' N gives '+format(hot*+s.friction)+' N sliding force. Verify contact pressure, material, temperature and lateral restraint. No lateral capacity check.')
 if(d.mode<=1&&d.template!=='Rigid rod'&&(s.reserveLoad||s.reserveTravel||s.maxTravel)){
  out.push('Spring check only. Extra load '+(s.reserveLoad||0)+'%, extra travel '+(s.reserveTravel||0)+'%'+(d.mode===0&&s.maxTravel?', variable travel limit '+s.maxTravel+' mm':'')+'. Check the supporting structure and fittings separately.')
 }
 if(d.mode<=1&&s.fittingReserve)out.push('Separate rod and clamp reserve '+s.fittingReserve+'% above the greater of operating and cold load. Applies to generated suspensions only.')
 if(s.coating||s.services||s.weld)out.push('Requested only, subject to PHS approval. '+[s.coating&&'Finish '+s.coating,s.services,s.weld&&'Weld reference '+s.weld].filter(Boolean).join(' / '))
 if(s.extraLoad||s.motionX||s.motionZ||s.angularLimit||s.testCase)out.push('Project cases for review. '+[s.extraLoad&&'Supplementary vertical load '+s.extraLoad+' kN',s.testCase&&'Case '+s.testCase,s.motionX&&'X movement '+s.motionX+' mm',s.motionZ&&'Z depth movement '+s.motionZ+' mm'].filter(Boolean).join(' / '))
 if(d.hydro>0)out.push('Hydrotest '+d.hydro+' kN. Stops, temporary support and test ratings require independent approval.')
 if(!Number.isFinite(hot)||hot<=0)return out
 const seen=new Set<string>()
 for(const p of parts){
  const spring=springRow(p.label)
  if(!spring?.rate||spring.id!==p.id||seen.has(p.label)||!s.move?.trim()||+s.move<0||!Number.isFinite(+s.move))continue
  seen.add(p.label)
  const cold=hot+(s.direction==='Down'?-1:1)*spring.rate*+s.move
  out.push(p.label+' / Hot '+format(hot)+' N / Cold '+format(cold)+' N / Variation '+format(Math.abs(hot-cold)/hot*100)+'% / '+spring.rate+' N/mm. PHS 2020 p. '+spring.page+'.')
  if(s.extraLoad&&+s.extraLoad>0){
   const test=select(0,{...s,unit:'N',load:String(hot+1000*+s.extraLoad)}).some(m=>m.code===p.label)
   out.push(p.label+' / Additional case '+format(hot+1000*+s.extraLoad)+' N at operating travel. '+(test?'Within spring chart only.':'Outside spring selection. Review required.'))
  }
 }
 if(!d.custom.length&&d.mode<=1&&(s.motionX||s.motionZ||s.angularLimit)){
  const rod=parts.find(p=>p.id==='rod')
  if(rod){
   const dy=rod.height*Math.cos(rod.angle*Math.PI/180)-(d.template==='Rigid rod'?0:(s.direction==='Down'?-1:1)*+s.move)
   const dx=d.offset+Number(s.motionX||0),dz=Number(s.motionZ||0),limit=Number(s.angularLimit||4)
   const theta=Math.atan2(Math.hypot(dx,dz),dy)*180/Math.PI
   if(!(dy>0&&limit>0&&limit<=90&&Number.isFinite(theta)))out.push('Check movement and rod geometry. No valid end angle.')
   else out.push('Fixed upper point, schematic rod angle. Cold '+format(Math.abs(rod.angle))+' deg, hot '+format(theta)+' deg. '+(Math.max(Math.abs(rod.angle),theta)>limit?'Exceeds ':'Compare with ')+limit+' deg project limit. Confirm spring take-up.')
  }
 }
 return out
}
export const optionKeys=['fittingReserve','reserveLoad','reserveTravel','maxTravel','angularLimit','variation','coating','services','weld','watermark','type','range','direction','series','layout'] as const
export function projectOptions(d:Design){
 return {format:'phs-settings-1',frame:d.frame||'PHS',settings:Object.fromEntries(optionKeys.map(k=>[k,d.s[k]||'']))}
}
export function applyOptions(d:Design,value:unknown){
 const v=value as ReturnType<typeof projectOptions>
 if(v?.format!=='phs-settings-1'||!['PHS','Compact','Client'].includes(v.frame))throw Error('Select a PHS settings file.')
 const next={...d.s}
 const enums:Record<string,string[]>={direction:['Up','Down'],type:['A','B','C','D','E','F'],range:['Automatic','VS1','VS2','VS3','VS4','VS5'],series:['Automatic','Standard','High load'],layout:['Horizontal','Vertical']}
 for(const k of optionKeys){
  const a=v.settings?.[k]
  if(typeof a!=='string'||a.length>96||enums[k]&&!enums[k].includes(a))throw Error('Invalid setting for '+k)
  if(['fittingReserve','reserveLoad','reserveTravel','maxTravel','variation','angularLimit'].includes(k)&&a&&(!Number.isFinite(+a)||+a<0||+a>(k==='maxTravel'?1e7:k==='angularLimit'?90:100)))throw Error('Invalid value for '+k)
  next[k]=a
 }
 return {frame:v.frame,s:next,source:undefined}
}
