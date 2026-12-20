import {loadN} from './selection.ts'
import type {Design} from './drawing.ts'
export function interfaceReview(d:Design){
 const s=d.s
 const checks=[
  ['Line and piping specification',s.plantLine,s.plantSpec],
  ['Governing code, edition and design basis',s.plantStandard,s.plantEdition,s.plantBasis],
  ['Drawing and revision',d.drawing,d.revision],
  ['Independent review',d.drawn,d.checked,d.approver],
  ['Load case traceability',s.plantNode,s.stressSource,s.stressCase],
 ]
 const pending=checks.filter(([, ...values])=>values.some(v=>!v?.trim())).map(r=>r[0]!)
 if(s.stressSource&&(!s.stressLoad||d.custom.length||d.mode>1||d.template==='Rigid rod'||+s.stressLoad!==loadN(s)||s.direction!==s.stressDirection||!s.move||+s.move!==+s.stressMove))pending.push('Reconcile stress inputs with the current design')
 if(s.pcfE&&(!s.pcfRotation||s.pcfAxis!=='Horizontal'))pending.push('PCF placement for this support')
 if(s.flowCase&&(!s.flowBasis||s.flowBasis==='Unspecified'))pending.push('Pressure basis')
 return pending
}
export function plantNotes(d:Design){
 const s=d.s,out:string[]=[]
 if(s.plantLine||s.plantNode||s.plantStandard)out.push(['Plant interface',s.plantLine,s.plantNode&&'Node '+s.plantNode,s.plantSpec,s.plantStandard,s.plantEdition,s.plantChain&&'Station '+s.plantChain+' m',s.plantBasis].filter(Boolean).join(' / ')+'. Project references only.')
 if(s.pcfE)out.push('PCF pipe point E/N/U (mm) '+[s.pcfE,s.pcfN,s.pcfU].join(' / ')+' · '+s.pcfBore+' '+s.pcfUnit+' nominal · ' +s.plantUci+' · '+(s.pcfAxis||'Unverified')+'. Confirm centerline, units and orientation.')
 if(s.stressSource){
  const applied=s.stressLoad&&+s.stressLoad===loadN(s)&&s.direction===s.stressDirection&&s.move!==''&&+s.move===+s.stressMove&&!d.custom.length&&d.mode<=1&&d.template!=='Rigid rod'
  out.push([s.stressSource,s.stressNode,s.stressCase,s.stressTag,'Fxyz '+[s.fX,s.fY,s.fZ].join('/')+' '+s.forceUnit,s.stressAxis,s.stressConvention,applied?'Vertical input matches. Verify load path and combinations.':'Reference only. Reconcile the active inputs.'].filter(Boolean).join(' · '))
 }
 if(s.flowCase)out.push('Hydraulics reference only · '+[s.flowLine,s.flowNode,s.flowCase,s.flowKPa+' kPa ('+s.flowBasis+')',s.flowC+' C',s.flowRate+' '+s.flowUnit].join(' / ')+'. No support load derived.')
 return out
}
