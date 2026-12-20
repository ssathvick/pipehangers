import {Help} from './Guide'
import {useState} from 'react'
import {Download,Plus,Trash2} from 'lucide-react'
import {pdf} from './catalog'
import {bill,projectWorkbook,delimited} from './materials'
import type {Design,Adjustment} from './drawing'
export function download(name:string,value:string|Blob,type='text/plain;charset=utf-8'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(typeof value==='string'?new Blob([value],{type}):value)
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
export function Materials({d,patch,choose,report}:{d:Design,patch:(x:Partial<Design>)=>void,choose:(i:number)=>void,report:(s:string)=>void}){
 const [sort,order]=useState('Item')
 const rows=bill(d).sort((a,b)=>sort==='Part'?a.label.localeCompare(b.label):sort==='Material'?a.material.localeCompare(b.material):sort==='Amount'?(b.price||0)*b.qty-(a.price||0)*a.qty:a.idx-b.idx)
 const edit=(b:typeof rows[number],value:Adjustment)=>{
  if(b.extra!=null)patch({extras:d.extras?.map((r,i)=>i===b.extra?{...r,...value}:r)})
  else patch({adjustments:{...d.adjustments,[b.key]:{...d.adjustments?.[b.key],...value}}})
 }
 const prefix=(d.tag||'PHS').replace(/[^\w-]/g,'-')+'-BOM'
 const extras=d.extras||[]
 return <section className="paper pad bottom bill"><div className="sectionhead"><div className="guideHeading"><h2>Bill of materials</h2><Help compact topic="bom"/></div><div className="buttons">
 <select aria-label="Sort parts list" value={sort} onChange={e=>order(e.target.value)}>{['Item','Part','Material','Amount'].map(s=><option key={s} value={s}>Sort by {s.toLowerCase()}</option>)}</select>
 <button className="outline" onClick={()=>projectWorkbook([d],rows).catch(()=>report('Excel export failed. Try CSV.'))}><Download size={14}/>Excel</button>
 <button className="outline" onClick={()=>download(prefix+'.csv',delimited(d,rows),'text/csv')}>CSV</button>
 <button className="outline" onClick={()=>download(prefix+'.txt',delimited(d,rows,'\t'))}>Text</button></div></div>
 <p className="help">PHS references show material options. Enter the agreed project grade separately. Confirm service conditions, attachments and fasteners before issue.</p>
 <div className="tablewrap"><table><thead><tr>{['Item','Part number','Description','Project grade',d.custom.some(p=>p.training)?'Size / W × H × D (mm)':'W × H × D (mm)','Qty','kg / item','Total kg','Rate (₹)','Amount (₹)',''].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
 {rows.map(b=><tr key={b.key}><td>{b.idx}</td><td>{b.extra==null?<button onClick={()=>choose(b.refs[0])}>{b.label}</button>:<input aria-label={'Part code '+b.idx} maxLength={80} value={b.label} onChange={e=>patch({extras:extras.map((r,i)=>i===b.extra?{...r,code:e.target.value}:r)})}/>}</td>
 <td><input className="desc" maxLength={150} aria-label={'Description '+b.idx} value={b.name} onChange={e=>edit(b,{name:e.target.value})}/></td>
 <td className="grade"><input aria-label={'Material '+b.idx} placeholder="Specify" maxLength={96} value={b.material} onChange={e=>edit(b,{material:e.target.value})}/>
 {b.reference&&<div className="gradeRef">
 {b.reference.rate&&<a target="_blank" rel="noreferrer" href={pdf('B',b.reference.ratePage)}>{b.reference.rate} N/mm · p. {b.reference.ratePage}</a>}
 <strong>{b.reference.grade||b.reference.scope}</strong>
 <span>{b.reference.note}</span>
 <a href={b.reference.href} target="_blank" rel="noreferrer">{b.reference.source}</a>
 </div>}</td>
 <td>{b.dimensions||'Additional'}</td><td><input className="qty" aria-label={'Quantity '+b.idx} type="number" min={0} value={b.qty} onChange={e=>edit(b,{qty:Math.min(100000,Math.max(0,Math.floor(+e.target.value)))})}/>{b.extra==null&&b.qty!==b.refs.length&&<small>Model {b.refs.length}</small>}</td>
 <td><input aria-label={'Unit mass kg '+b.idx} type="number" step="any" min="0" placeholder={b.weight?String(b.weight.kg):'Unknown'} value={(b.extra!=null?b.mass:d.adjustments?.[b.key]?.mass)??''} onChange={e=>edit(b,{mass:e.target.value===''?undefined:Math.min(1e10,Math.max(0,+e.target.value))})}/>{b.weight&&<small><a href={b.weight.href} target="_blank" rel="noreferrer">{d.adjustments?.[b.key]?.mass==null?'Catalog':'Overridden'} · {b.weight.source}</a></small>}</td><td>{b.mass==null?'—':+(b.mass*b.qty).toFixed(4)}</td>
 <td><input aria-label={'Unit price '+b.label} type="number" step="any" min={0} placeholder="—" value={b.price??''} onChange={e=>edit(b,{price:e.target.value===''&&b.extra==null?undefined:Math.max(0,+e.target.value)})}/></td><td>{b.price==null?'—':(b.qty*b.price).toFixed(2)}</td>
 <td>{b.extra!=null?<button aria-label="Remove extra item" onClick={()=>patch({extras:extras.filter((_,i)=>i!==b.extra)})}><Trash2 size={16}/></button>:d.adjustments?.[b.key]&&<button onClick={()=>{const a={...d.adjustments};delete a[b.key];patch({adjustments:a})}}>Reset</button>}</td></tr>)}
 </tbody></table></div>
 <p className="help">Known mass · {+rows.reduce((n,b)=>n+(b.mass??0)*b.qty,0).toFixed(4)} kg · {rows.filter(b=>b.qty>0&&b.mass==null).length} lines without mass. Catalog kg values use the published kgf at standard gravity. Enter a verified project value to override. Clear it to restore the catalog. These entries do not change design loads.</p>
 <div className="sectionhead"><button disabled={extras.length>=100} className="outline" onClick={()=>patch({extras:[...extras,{name:'Additional item',material:'',qty:1,price:0,code:'EX-'+(extras.length+1)}]})}><Plus size={15}/>Add line</button><b>Priced items only · ₹{rows.reduce((a,b)=>a+Math.round(b.qty*(b.price||0)*100)/100,0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div></section>
}
