import {chooseSizes,sizePacket,type Candidate,type Conditions} from './demoSizing.ts'
import {defaults,select} from './selection.ts'
import {boreFor,resizeExample,validFitValue,type Fit} from './demoFit.ts'
import {select22} from './familySelect.ts'
import {approvedModel} from './familyModels.ts'
import examples from './tourExamples.json' with {type:'json'}
import {catalogueSample} from './catalogueSample.ts'
import {example,familyIds} from './training.ts'
import {practiceProducts,type Trial} from './tourLibrary.ts'
import type {Row} from './PluginDemo'

export function settings(trial:Trial){
 const {code}=trial
 const base=example(code,[])
 if(code==='PA2')base.fit.load=5
 const sample=examples.find(a=>a.family===code)
 if(sample)base.fit={od:sample.od,insulation:sample.dims[5],load:2}
 const c=trial.c?.duty===base.c.duty?trial.c:base.c
 return {code,fit:trial.fit??base.fit,c}
}

export type PracticeResult={
 label:string,simulated:boolean,reason:string,match?:Candidate,row?:Row
}
// Static, synthetic profiles from PHS-22-DEMO-ONLY.xlsx. The training worker
// consumes the same two-part snapshot format as the staff simulator. No
// returned document, active approval, project or link token is involved.
function simulate(code:string,fit:Fit,c:Conditions):PracticeResult{
 const options=examples.filter(a=>a.family===code)
 const first=options[0]
 const hold=(reason:string)=>({label:code,simulated:true,reason})
 if(!first)return hold('No practice profile is available for this family.')
 const match=select22(options,{family:code,service:first.service,axis:first.axis,orientation:first.dims[6]?'Vertical':'Horizontal',
  dn:String(boreFor(fit.od)),od:String(fit.od),lag:String(fit.insulation),load:String(fit.load),temp:String(c.temp)})
 const choice=options.find(a=>a===match)
 if(choice){
  const parts=choice.parts.map(p=>({...p,uid:crypto.randomUUID()}))
  const row=approvedModel({tag:'F22-'+code,code,revision:choice.rev,project:'PHS-DEMO-V1',size:choice.item,
   title:choice.service,od:choice.od,nb:choice.nb,vertical:!!choice.dims[6],insulation:fit.insulation,load:fit.load,temp:c.temp,parts})
  return {simulated:true,label:'Demo · '+choice.item,row,reason:''}
 }
 if(!Number.isInteger(c.temp)||c.temp<first.low||c.temp>first.high||fit.load<first.minLoad||fit.load>Math.max(...options.map(a=>a.limit)))
  return hold('Outside the demo workbook. Try 1–10 kN and −10 to 55 °C. These are practice inputs only.')
 // Different geometry can still be inspected. Never retain the matched
 // workbook size or a rating when the reference pipe no longer matches.
 const row=resizeExample(catalogueSample(practiceProducts.get(code)!),fit)
 return {simulated:true,label:code+' · Ø '+row.seat+' mm',row,reason:''}
}

export function matchTrial(trial:Trial,available:ReadonlySet<string>=new Set(practiceProducts.keys())):PracticeResult{
 const {code}=trial
 const hold=(reason:string):PracticeResult=>({label:code,simulated:familyIds.has(code),reason})
 if(!available.has(code)||!practiceProducts.has(code))return hold('This product is unavailable. Choose another product.')
 const {fit,c}=settings(trial)
 if(!validFitValue('od',fit.od)||!validFitValue('insulation',fit.insulation)||!validFitValue('load',fit.load)||fit.load<=0)
  return hold('Use 20–1220 mm OD, 0–200 mm insulation and 0.01–250 kN with up to two decimals.')
 if(familyIds.has(code))return simulate(code,fit,c)
 const found=chooseSizes(fit,c)
 // PCS is the overview. Only an explicit PCS variant may supply its dimensions.
 const match=found.matches.find(m=>(m.id===code||code==='PCS'&&m.id.startsWith('PCS-'))&&available.has(m.id))
 if(!match)return hold(found.reason||'No matching row for '+code+'. Check the duty, pipe and service conditions.')
 if(code==='PA2'){
  const candidate=select(3,{...defaults,clamp:code,load:String(fit.load),nb:String(boreFor(fit.od)),temp:String(c.temp)})[0]
  if(candidate?.code!==match.key)return hold('The two sizing checks disagree. Request a review from PHS.')
 }
 const row=sizePacket(catalogueSample(practiceProducts.get(match.id)!),fit,c,match)
 return {simulated:false,label:match.key,match,row,reason:''}
}

export function guidance(code:string){
 const p=practiceProducts.get(code)!
 if(familyIds.has(code))return 'Try 2 kN and 8 kN to compare two synthetic workbook sizes. Change OD or insulation for an unrated fit. PHS sizing data is pending.'
 if(/^(VS|VSF|VSH|VU|H1|V1|HFMT)/.test(code))return 'Change movement under Service settings. Check the new spring size and travel before inspecting the carrier.'
 if(/^CGS-/.test(code))return 'Try a different insulation thickness and foam density. Only the vertical bearing load is checked.'
 if(code.startsWith('PCS'))return 'Compare insulation thickness with the saddle series. The PCS overview picks a matching variant.'
 if(p.vertical)return 'Check the vertical pipe and the two contact faces. Verify the stop and support arrangement separately.'
 if(p.contact==='Roller seat')return 'Look below the pipe for the roller. Compare a different DN and check the result before changing the load.'
 if(['RS','RSA','RWC','SWB'].includes(code))return 'Check the direction of restraint. Adjust the component settings to see which sizes meet the load.'
 if(p.contact.startsWith('Via '))return 'Check the selected component and its attachment separately. The illustrated carrier is for orientation.'
 return 'Change the pipe size or load. Check the selected row and inspect how the support meets the pipe.'
}
