import {limitedRisers} from './riserLimits'
import {useState} from 'react'
import {type Product,pdf} from './catalog'
import t from './tables.json'
import {min,max,rates,springHold,checkedSpring,reviewedRod} from './selection'
import {Table2} from 'lucide-react'
type Row={v:(string|number)[],page:number}
function spec(p:Product){
 const rows:Row[]=[]
 let columns:string[]=[]
 if(['PA2','PA3','PA4','PA6','PA7'].includes(p.id)){
  columns=['Part number','DN','OD mm','Rod',...(p.id==='PA2'?[350]:[350,400,490,530,560,580,600]).map(n=>n+'°C kgf')]
  for(const [code,page,nb,od,grade,rod,...ratings] of t.clamps)if(String(code).startsWith(p.id+'-'))
   rows.push({page:+page,v:[code,nb,od,reviewedRod(String(code))?.thread??rod,...columns.slice(4).map((_,i)=>ratings[i]??'—')]})
  if(p.id==='PA7')for(const r of limitedRisers)rows.push({page:r.page,v:[r.code,r.dn,r.od,r.rods,...r.printed.map((x,i)=>i>=r.start&&i<=r.end?x:'Hold')]})
 }else if(p.mode===4){
  columns=['Part number','DN','OD mm','Max °C','Max kN']
  for(const [code,page,...v] of t.dynamic)if(String(code).startsWith(p.id+'-'))rows.push({page:+page,v:[code,...v]})
 }else if(p.mode===0){
  columns=['Size','Min N','Max N','Rate N/mm','Travel mm']
  rates.forEach((r,i)=>r.forEach((k,j)=>{
   if((p.id==='VSH')!==(j>=29))return
   const h=checkedSpring(i,j)
   rows.push({v:['VS'+(i+1)+'-'+(j>=29?'H'+(j-28):j+1),h?.min??min[j],h?.max??max[j],h?.rate??(j===31?'Hold · H3':springHold(i,j)?'Restricted':k),h?.travel??[35,70,140,210,280][i]],page:j>=29?22:10})
  }))
 }else if(p.id==='RS'){
  columns=['Size','Pin mm','OD mm','Min mm','Max mm',...[1,2,3,4,5,6].map(n=>n+' m · kN')]
  for(const v of t.struts)rows.push({v,page:7})
 }else if(p.mode===1){
  columns=['Size','Travel mm','Chart load N']
  Object.entries(t.constant).forEach(([travel,vals])=>vals.forEach((load,i)=>{
   if(load)rows.push({v:['C'+'AAAABBBCCCDDDDDEEEEFFFFGGGGGGHHHII'[i]+'-'+(i+1),travel,load],page:i>=19?13:12})
  }))
 }else if(p.id==='RA2'){
  columns=['Rod','Capacity kN']
  for(const [r,k] of t.rods)rows.push({v:['M'+r,k],page:124})
 }
 return {columns,rows}
}
export default function Specs({p,q}:{p:Product,q:string}){
 const {columns,rows}=spec(p)
 const normalized=(s:string)=>s.trim().toLowerCase().replace(/[^0-9a-z.]/g,'')
 const matches=(r:Row,s:string)=>normalized(r.v.join(' ')).includes(normalized(s))
 const [term,set]=useState(q&&rows.some(r=>matches(r,q))?q:'')
 const [limit,more]=useState(10)
 if(!columns.length)return null
 const filtered=rows.filter(r=>matches(r,term))
 return <details className="specs" open={!!term}>
 <summary><Table2 size={17}/>Size and load tables · {rows.length.toLocaleString('en-US')} rows</summary>
 <p>Reference data only. {p.mode===1?'All chart rows are shown. Apply the mounting limits in the selector.':p.id==='RS'?'RS-10 and RS-11 use the larger minimum lengths on combined PDF p. 65.':p.mode===0?'Rates are in N/mm. VS4 and VS5 sizes 1–15 are restricted. H3 rows marked Hold require engineering confirmation.':'Check reviewed changes and the original PDF.'}</p>
 {(p.mode===0||p.mode===7||p.mode===3&&p.id!=='PA10')&&<p><a href={pdf('B',121)} target="_blank" rel="noreferrer">PHS material options · p. 121</a> · {p.mode===0?'The spring vendor confirms coil steel for the design.':p.mode===7?'Standard carbon steel rods include IS 2062 E250 Gr BR.':'IS 2062 E250 Gr BR is a carbon steel plate option. Check the part limit, design temperature and fasteners separately.'}</p>}
 <input value={term} placeholder="Filter by size, code or value" aria-label="Filter size table" onChange={e=>{set(e.target.value);more(10)}}/>
 <div className="tablewrap"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}<th>PDF</th></tr></thead>
 <tbody>{filtered.slice(0,limit).map((r,i)=><tr key={i}>{columns.map((c,i)=><td key={c}>{r.v[i]??'—'}</td>)}<td><a href={pdf(p.mode===0||p.mode===7?'B':p.book,r.page)} target="_blank" rel="noreferrer">p. {r.page}</a></td></tr>)}</tbody></table></div>
 {!filtered.length?<p>No matching sizes.</p>:filtered.length>limit&&<button className="example" onClick={()=>more(limit+25)}>Show more · {filtered.length} results</button>}
 </details>
}
