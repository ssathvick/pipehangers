import {useState} from 'react'
import {Layers3} from 'lucide-react'
import type {Design,Part} from './drawing'
import {product,pdf,names} from './catalog'
import {mountParts} from './frameMount'
import holds from './frameHolds.json'
import Viewer from './Viewer'
import {frameGroups,productsOf} from './sharedFrame'
import {fitLabel} from './customLesson'

// Inspection crops the pipe and its jacket only in the view. All selections
// still refer back to their original indices in the full drawing and bill.
export default function FrameScene({d,slot,select}:{d:Design,slot:number,select:(i:number)=>void}){
 const groups=frameGroups(d),all=productsOf(d)
 const [focus,show]=useState('')
 const index=(p:Part)=>d.custom.indexOf(p)
 const selected=d.custom[slot]
 const isolated=all.find(p=>p.uid===focus)
 const group=groups.find(g=>g.axis===focus||isolated&&g.products.includes(isolated))
 let parts=d.custom,ids=parts.map((_,i)=>i)
 if(group){
  const {pipe,axis,products,fittings,sleeves}=group
  const j=isolated?products.indexOf(isolated):-1
  const original=isolated?[pipe,isolated,...fittings.slice(j*3,j*3+3),...sleeves]:[pipe,...products,...fittings,...sleeves]
  const vertical=axis==='V',along=vertical?'y':'z'
  const length=d.spacing!,middle=(j-(products.length-1)/2)*length
  parts=[];ids=[]
  for(const p of original){
   let copy=p
   if(isolated&&p===pipe)copy={...p,[along]:middle,[vertical?'height':'depth']:length}
   if(isolated&&p.id==='demo-insulation'){
    const start=Math.max(middle-length/2,p[along]-p.depth/2),end=Math.min(middle+length/2,p[along]+p.depth/2)
    if(end<=start)continue
    copy={...p,[along]:(end+start)/2,depth:end-start}
   }
   parts.push(copy);ids.push(index(p))
  }
 }
 const legacy=!d.s.mountEdition
 const stations=all.map(p=>({p,m:mountParts(p,legacy)}))
 const active=stations.find(({p})=>selected===p||d.custom.slice(index(p)+1,index(p)+4).includes(selected))??stations.find(({p})=>p===isolated)
 const m=active?.m,row=m?.row,code=active?.p.training?.demand.code
 const book=code&&product(code)
 const hold=code&&Object.hasOwn(holds,code)?holds[code as keyof typeof holds]:
  active&&/^PA4-(?:100-3-(?:400|490|530|560|600)|125-3-400)$/.test(active.p.label)?
  'PHS confirmation required. The PDMS reference says M20 and the printed table lists M8–M16.':''
 const changed=stations.filter(({m})=>m.rod||m.foot||m.plate||m.flange).length
 return <div className="atStage atPanel cbStage">
  <div className="atBetween"><b><Layers3 size={16}/>{all.length} stations · {groups.length} shared {groups.length===1?'pipe':'pipes'}</b>
   <select aria-label="Inspect shared frame" value={focus} onChange={e=>{show(e.target.value);select(d.custom.findIndex(p=>p.uid===e.target.value))}}>
    <option value="">Whole assembly</option>
    {groups.map(g=><optgroup key={g.axis} label={g.axis==='V'?'Vertical riser':'Horizontal pipe'}>
     <option value={g.axis}>{g.axis==='V'?'Vertical':'Horizontal'} · {g.products.length} stations</option>
     {g.products.map((p,i)=><option key={p.uid} value={p.uid}>{g.axis}{i+1} · {p.training!.demand.code}</option>)}
    </optgroup>)}
   </select></div>
  {all.length>6&&<div className="atPick"><b>{isolated?isolated.training!.demand.code+' · '+fitLabel(isolated):'Select a station to inspect its fittings.'}</b>
   <div className="cbSteps">{[-1,1].map(dir=><button key={dir} onClick={()=>{
    const j=isolated?all.indexOf(isolated):dir>0?-1:0
    const p=all[(j+dir+all.length)%all.length]
    show(p.uid!);select(index(p))
   }}>{dir<0?'← Previous':'Next →'}</button>)}</div></div>}
  <Viewer p={product('VS')} parts={parts} onSelect={n=>select(ids[n])}/>
  {selected&&<div className="atPick"><b>{selected.label}{selected.training?' · '+fitLabel(selected):''}</b>
   {selected.training&&focus!==selected.uid&&<button onClick={()=>show(selected.uid!)}>Isolate station</button>}
   {focus&&<button onClick={()=>{show('');select(-1)}}>Show all</button>}</div>}
  <div className="atMetrics">{[['Pipe OD',d.od],['Insulation',d.insulation],['Spacing',d.spacing]].map(([k,v])=><div key={k}>{k}<strong>{v} mm</strong></div>)}</div>
  <div className="cbNote cbMount">
   {legacy?<b>Earlier demo frame · Recalculate in sync to use matching PHS dimensions.</b>:active&&m&&book?
    <>
     <strong>{code} · {row?'PHS mounting details':'Simulated mounting'}</strong>
     <span>{row?.note??(hold||(active.p.training?.reference||active.p.training?.rev?'This station uses a demo fit or workbook example.':'No matching frame interface for this size and arrangement.'))}</span>
     {m.plate&&<span>UA5 ceiling plate · {m.plate[0]} mm square × {m.plate[1]} mm, four Ø{m.plate[3]} holes at {m.plate[2]} mm centres. Pairing for practice.</span>}
     {m.foot&&<span>Demo pad follows the PHS base footprint. Pad thickness is simulated.</span>}
     {m.flange>0&&<span>Input flange {m.flange} mm within the 63–{row!.flange![1]} mm range. Beam section is simulated.</span>}
     <span>{m.rod?'M'+m.rod+' rod diameter · simulated length':row?.rod?'Rod on hold · check load or fit. Simulated rod shown.':'Simulated rod'}{!m.plate&&!m.foot?' · simulated plate':''}{!m.flange?' · simulated beam':''}</span>
     <nav aria-label="Mounting references">
      <a href={pdf(row?.book??book.book,row?.page??book.start)} target="_blank" rel="noreferrer">{row?names[row.book]+' · PDF p. '+row.page:'Family catalogue'}</a>
      {m.plate&&row?.page!==9&&<a href={pdf('A',9)} target="_blank" rel="noreferrer">UA5 · PDF p. 9</a>}
      {!!m.rod&&<a href={pdf('B',124)} target="_blank" rel="noreferrer">Rod table · PDF p. 124</a>}
      {row?.pdms&&<span>PHS PDMS reference</span>}
     </nav>
    </>:
    <><strong>{changed} of {all.length} stations use PHS dimensions for frame fittings</strong>
    <span>Choose a station to check rod, plate and beam details against its source. SIM marks illustrative dimensions.</span></>}
   <small>Training only · Support positions and steelwork require project approval.</small>
  </div>
 </div>
}
