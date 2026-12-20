import type {Design,Part} from './drawing.ts'
import {loadN,select,springRow} from './selection.ts'
import tables from './tables.json' with {type:'json'}
import {product} from './catalog.ts'

import {cryoRows,additionalClamps,lookup,linkedFigure,canSize,holdReason} from './accessories.ts'
function arrangementLabel(d:Design){
 const {s}=d
 const cradle=cryoRows(s,loadN(s))[0]
 const m=select(6,s)[0]
 return m&&cradle?m.code+' · DN'+s.nb+' · '+s.density+' kg/m³ · '+s.insulation+' mm · L'+cradle.length:''
}
const clampCodes=new Map([...tables.clamps,...additionalClamps].map(row=>[String(row[0]),row]))
export const rodSize=(p:Part)=>Number(p.label.match(/^RA[23]M(\d+)$/)?.[1])||undefined
export function governingLoad(d:Design,parts:Part[]){
 const n=loadN(d.s)
 if(d.s.direction!=='Up')return n
 const rates=parts.map(p=>{
  const r=springRow(p.label)
  return r&&r.id===p.id?r.rate||0:0
 })
 return n+Math.max(0,...rates)*Math.max(0,+d.s.move||0)
}

// A manual arrangement can contain multiple load paths. Evaluate each support against
// the entered case and avoid inferring connections solely from co-located envelopes.
export function cadFindings(d:Design,parts:Part[]){
 const out:string[]=[],s=d.s,manual=d.custom.length>0
 const n=governingLoad(d,parts)
 if(!Number.isFinite(n)||n<=0)out.push('Enter a positive operating load in a supported unit.')
 const variable=parts.filter(p=>['VS','VSF','VSH'].includes(p.id))
 const choices=manual?select(d.mode,s):[]
 const rods=parts.filter(p=>p.id==='rod'||p.id==='RA2')
 const clamps=parts.filter(p=>clampCodes.has(p.label))
 const single=variable.length===1&&rods.length===1&&clamps.length<=1
 for(const p of variable){
  const row=springRow(p.label)
  if(!row||row.id!==p.id||row.hold)continue
  if(manual&&(d.mode===0&&d.template==='Rigid rod'||d.mode!==0||!choices.some(m=>m.id===p.id&&m.code===p.label)))
   out.push('Sizing conflict. '+p.label+' does not match the current support type, load, movement, variation or mounting inputs. Check the manual assembly.')
  if(single&&row.thread&&rodSize(rods[0])!==row.thread)
   out.push('Connection conflict. '+p.label+' requires M'+row.thread+'. Check '+rods[0].label+'.')
 }
 if(manual&&d.mode===0&&d.source?.code.startsWith('VS')&&!variable.some(p=>p.label===d.source?.code))
  out.push('Selection changed. The manual drawing does not contain '+d.source.code+'. Reconcile the parts and design inputs.')
 for(const p of rods){
  const size=rodSize(p)
  const r=tables.rods.find(([mm])=>mm===size)
  if(!r||!size){out.push('Verify the hanger rod size and rating for '+p.label+'.');continue}
  // Training envelopes include the carrier. Only the selected thread describes the rod.
  if(p.training?p.thread!==size:p.thread&&p.thread!==size||p.width!==size||p.depth!==size)
   out.push('Connection conflict. Thread or diameter differs from '+p.label+'.')
  if(r[1]*1000<n)out.push('Sizing conflict. '+p.label+' is below the governing load. Check each load path.')
 }
 const eligible=new Map<string,Set<string>>()
 for(const p of clamps){
  const row=clampCodes.get(p.label)!
  if(!eligible.has(p.id))eligible.set(p.id,new Set(select(3,{...s,clamp:p.id,load:String(n),unit:'N'}).map(m=>m.code)))
  if(!eligible.get(p.id)?.has(p.label)||Math.abs(+row[3]-d.od)>=.1||p.id==='PA2'&&d.insulation>0)
   out.push('Sizing conflict. Review '+p.label+' against load, pipe bore, OD, insulation and temperature.')
  const limits=String(row[5]).match(/\d+/g)?.map(Number)
  const size=rods.length===1?rodSize(rods[0]):p.thread
  if(size&&limits&&(size<limits[0]||size>limits[1]||p.thread&&p.thread!==size))
   out.push('Connection conflict. Verify the M'+size+' rod and the '+row[5]+' range for '+p.label+'.')
 }
 if(manual){
  for(const p of parts){
   if(p.id==='pipe'&&Math.abs(p.width-d.od)>=.1)out.push('Sizing conflict. The pipe diameter differs from the design OD.')
   if(p.id==='pipe'&&p.width!==p.height||p.id==='rod'&&p.width!==p.depth)out.push('Check the circular section of '+p.label+'. The IFC profile uses its width as diameter.')
   const prod=product(p.id)
   if(prod?.mode===6&&d.mode===6&&(!choices.some(m=>m.id===p.id)||p.label!==p.id&&p.label!==arrangementLabel(d)))
    out.push('Sizing conflict. Recheck vertical rating, insulation and cradle length for '+p.label+'.')
   if(prod&&!canSize(p.id))out.push('Selection on hold. '+holdReason(p.id))
   // F22 item keys are reviewed against the workspace revision, not the
   // legacy figure lookup. Keep the engineering hold visible for every case.
   if(p.training?.rev){out.push('Demo workbook selection only. Verify '+p.label+' against released PHS data.');continue}
   if(linkedFigure(p.id)){
    const rec=lookup(p.label)
    if(!rec||rec.id!==p.id)out.push('Sizing conflict. Check the component code and its catalog reference for '+p.label+'.')
    else{
     if(rec.fit)out.push('Fit only. The load rating for '+p.label+' remains on hold.')
     if(rec.nb&&rec.nb!==Number(s.nb)||rec.od&&Math.abs(rec.od-d.od)>=.1||rec.temp&&Number(s.temp)>rec.temp)
      out.push('Sizing conflict. Verify pipe size, OD and temperature for '+p.label+'.')
     if(rec.r&&p.thread&&p.thread!==rec.r)out.push('Connection conflict. Verify thread for '+p.label+'.')
     if(d.mode===10&&d.source?.id===p.id&&!choices.some(m=>m.code===p.label))
      out.push('Sizing conflict. Rebuild '+p.label+' for the new requirements.')
     if(d.mode!==10&&rec.cap&&!rec.axial&&!rec.lateral&&!rec.transverse&&rec.cap*1000<n)
      out.push('Sizing conflict. '+p.label+' is below the governing load.')
    }
   }
   if(prod&&prod.mode>=0&&prod.mode!==0&&p.id!=='RA2'&&!clampCodes.has(p.label)&&p.id!=='RA3'&&d.mode===prod.mode&&prod.mode!==6&&
    !choices.some(m=>m.id===p.id&&m.code===p.label))
    out.push('Sizing conflict. Check '+p.label+' against the selected support family and criteria.')
   if(prod?.mode===-1&&!p.id.startsWith('UA')&&!p.id.startsWith('RA')&&p.label===p.id)
    out.push('Verify part code and dimensions for '+p.id+'. The library uses a schematic envelope.')
  }
 }
 return [...new Set(out)]
}

