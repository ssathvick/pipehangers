import {useState,type ReactNode} from 'react'
import type {Approval} from './approvedPipe'
import {select22,type Demand22} from './familySelect'
import {useCatalog} from './publicCatalog'
import {familyNames} from './familyModels'
import './family.css'

type Props={preview?:boolean,children:(a:Approval,d:Demand22)=>ReactNode}
const group=(p:Approval)=>JSON.stringify([p.service,p.axis,p.dims[6],p.nb,p.od,p.dims[5]])
export default function FamilyPicker({children,preview=false}:Props){
 const {connections}=useCatalog()
 const options=[...connections.values()].filter(p=>p.kind==='family')
 const sample=(family:string)=>preview?options.find(x=>x.family===family&&x.service==='Demo only'&&x.nb===100&&x.minLoad===1&&x.limit===5&&x.low<=20&&x.high>=20):undefined
 const start=sample('VSG')
 const [code=start?.family??'',pick]=useState<string>(),[profile=start?group(start):'',choose]=useState<string>()
 const [load=start?'2':'',weight]=useState<string>(),[temp=start?'20':'',heat]=useState<string>()
 function changeFamily(next:string){
   const first=sample(next)
   pick(next);choose(first?group(first):'');weight(first?load||'2':'');heat(first?temp||'20':'')
 }
 const families=Array.from(new Set(options.map(p=>p.family))).sort()
 const cases=options.filter(p=>p.family===code)
 const rows=cases.filter((x,i)=>cases.findIndex(y=>group(y)===group(x))===i)
 const p=rows.find(x=>group(x)===profile)
 const d=p?{family:code,service:p.service!,axis:p.axis,orientation:p.dims[6]?'Vertical':'Horizontal',dn:String(p.nb),od:String(p.od),lag:String(p.dims[5]),load,temp}:null
 const a=d&&select22(cases,d)
 if(!options.length)return <p className="f22Help">No approved family cases are available. Submit the 22-family Excel return in Engineering and ask a separate product manager to approve a selection row.</p>
 return <section className={'f22Picker'+(preview?' f22Preview':'')}>
 {!preview&&<p>Match the exact service case, pipe and direction. The smallest adequate load rating within the approved temperature range is selected.</p>}
 <div className="f22Grid">
 <label>Approved family<select aria-label="Approved family" value={code} onChange={e=>changeFamily(e.target.value)}><option value="">Choose family</option>{families.map(x=><option key={x} value={x}>{x}{preview?' · '+familyNames.get(x):''}</option>)}</select></label>
 <label className="f22Case">Service case and pipe<select aria-label="Service case and pipe" value={profile} onChange={e=>choose(e.target.value)}><option value="">Choose approved conditions</option>{rows.map(x=><option key={group(x)} value={group(x)}>{x.service} / DN {x.nb} / OD {x.od} / {x.dims[5]} mm insulation / {x.dims[6]?'vertical':'horizontal'} pipe / {x.axis} load</option>)}</select></label>
 <label>Demand (kN)<input aria-label="Demand (kN)" type="number" min={0} step="any" value={load} onChange={e=>weight(e.target.value)}/></label>
 <label>Operating temperature (°C)<input aria-label="Operating temperature (°C)" type="number" step="any" value={temp} onChange={e=>heat(e.target.value)}/></label></div>
 {preview&&p&&<div className="f22Shortcuts">
 {sample(code)&&p.service==='Demo only'&&<><span>Test at 20 °C</span>{[2,7,11].map(n=><button key={n} type="button" aria-pressed={Number(load)===n&&Number(temp)===20} onClick={()=>{weight(String(n));heat('20')}}>{n} kN</button>)}</>}
 <span className="f22Index">{families.indexOf(code)+1} of {families.length} families</span>
 {families.length>1&&<button type="button" onClick={()=>changeFamily(families[(families.indexOf(code)+1)%families.length])}>Next family</button>}</div>}
 {!preview&&p&&<p>{p.service} / DN {p.nb} / OD {p.od} mm / {p.dims[5]} mm insulation / {p.dims[6]?'vertical':'horizontal'} pipe / {p.axis} load</p>}
 {p&&<details><summary>Approved limits</summary>{cases.filter(x=>group(x)===profile).map(x=><p key={x.code}>{x.item} / {x.minLoad}–{x.limit} kN / {x.low} to {x.high} °C</p>)}</details>}
 {a&&d?<><p className="f22Match" role="status"><strong>{a.item} / R{a.rev}</strong> fits {a.minLoad}–{a.limit} kN at {a.low} to {a.high} °C. {preview?'Simulated mounting for visual review.':'Confirm the application and mounting before use.'}</p>{children(a,d)}</>:p&&load&&temp?<p role="status" className="teamFeedback">Selection on hold. No approval covers this demand and temperature.</p>:null}
 </section>
}
