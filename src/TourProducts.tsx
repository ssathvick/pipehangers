import {useState} from 'react'
import {ChevronLeft,ChevronRight,Search,X} from 'lucide-react'
import {practiceProducts,seedTrial,type TrialProps} from './tourLibrary'
import {useCatalog} from './publicCatalog'

export default function TourProducts({trial,changeTrial}:TrialProps){
 const {items}=useCatalog()
 const [q,find]=useState(''),[search,show]=useState(false)
 const options=items.filter(p=>practiceProducts.has(p.id))
 const filtered=options.filter(p=>[p.id,p.code,p.name,practiceProducts.get(p.id)?.category].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 const groups=new Map<string,typeof filtered>()
 for(const p of filtered){
  const category=practiceProducts.get(p.id)!.category
  if(!groups.has(category))groups.set(category,[])
  groups.get(category)!.push(p)
 }
 const order=Array.from(groups.values()).flat()
 const current=filtered.findIndex(p=>p.id===trial.code)
 const choose=(code:string)=>{changeTrial(seedTrial(code));find('');show(false)}
 function cycle(direction:number){
  const n=current<0?0:(order.findIndex(p=>p.id===trial.code)+direction+order.length)%order.length
  if(order[n])choose(order[n].id)
 }
 return <div className="walkProducts">
  <div><label>Practice product <span>· {options.length} available</span></label>
   <button onClick={()=>{show(!search);find('')}}>{search?<><X/>Close</>:<><Search/>Find</>}</button></div>
  {search&&<input autoFocus type="search" placeholder="Code, name or category" aria-label="Find practice product" value={q} onChange={e=>find(e.target.value)}/>}
  <div className="walkChoose">
   <button aria-label="Previous practice product" onClick={()=>cycle(-1)} disabled={!filtered.length}><ChevronLeft/></button>
   <select aria-label="Practice product" value={current<0?'':trial.code} onChange={e=>choose(e.target.value)}>
    {current<0&&<option value="" disabled>{filtered.length?'Choose a product':'No matching products'}</option>}
    {Array.from(groups,([category,products])=><optgroup label={category} key={category}>
     {products.map(p=><option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}
    </optgroup>)}
   </select>
   <button aria-label="Next practice product" onClick={()=>cycle(1)} disabled={!filtered.length}><ChevronRight/></button>
  </div>
  {search&&q&&<div className="walkSearchResults">{filtered.slice(0,4).map(p=><button key={p.id} onClick={()=>choose(p.id)}>{p.id} · {p.name}</button>)}</div>}
 </div>
}
