import {useState} from 'react'
import {ChevronDown} from 'lucide-react'
import {stageQuick} from './discovery'
import {matchSpring} from './springComparison'
import {names,pdf} from './catalog'

export default function SpringCheck({ids}:{ids:string[]}){
 const [load,changeLoad]=useState(''),[move,changeMove]=useState(''),[direction,changeDirection]=useState('Up')
 const [ran,show]=useState(false)
 return <>
 <tr className="conditionRow noprint"><td colSpan={ids.length+1}>
 <form onChange={()=>show(false)} onSubmit={e=>{e.preventDefault();show(true)}}>
 <strong>Check the same conditions</strong>
 <label>Load (kN)<input required type="number" placeholder="kN" value={load} min="0.000001" step="any" onChange={e=>changeLoad(e.target.value)}/></label>
 <label>Travel (mm)<input required type="number" placeholder="mm" min={0} step="any" value={move} onChange={e=>changeMove(e.target.value)}/></label>
 <label>Cold to hot<span><select value={direction} onChange={e=>changeDirection(e.target.value)}><option>Up</option><option>Down</option></select><ChevronDown size={15}/></span></label>
 <button className="primary">Check sizes</button>
 </form>
 <p>Variable hangers use type A or base support F with 25% maximum variation. Constant hangers use horizontal H1 or vertical V1 suspension. Shared links include products only.</p>
 </td></tr>
 {ran&&<tr className="checkedSizes"><th scope="row">First table match<small>{load} kN · {move} mm · {direction}</small></th>
 {ids.map(id=>{
 const result=matchSpring(id,load,move,direction),m=result?.match
 return <td key={id} aria-live="polite">{result&&m?<><strong>{m.code}</strong><div>{m.details[1]}</div><div>{m.details[2]}</div>
 <a href={pdf(m.book,m.page)} target="_blank" rel="noreferrer">{names[m.book]} · p. {m.page}</a>
 <button className="noprint" onClick={()=>{stageQuick({id,values:result.values});location.hash='selector/'+id+'/quick'}}>Review match</button></>:<>No match under these conditions</>}</td>
 })}</tr>}
 </>
}
