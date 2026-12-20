import FamilyPicker from './FamilyPicker'
import {demoId} from './demo'
import {useState} from 'react'
import {importedLabel,releasedAssembly,type Approval} from './approvedPipe'
import type {Design} from './drawing'

export default function ReleasedAssembly({options,d,apply}:{options:Approval[],d:Design,apply:(x:Partial<Design>)=>void}){
 const [key,pick]=useState(''),[load,setLoad]=useState(''),[temp,setTemp]=useState(''),[confirm,check]=useState(false)
 const family=options.filter(x=>x.kind==='family')
 options=options.filter(x=>x.kind!=='family')
 const a=options.find(x=>x.code+'@'+x.rev===key)
 if(!options.length&&!family.length)return null
 const valid=a&&Number(load)>0&&Number(load)<=a.limit&&temp.trim()&&Number(temp)>=a.low&&Number(temp)<=a.high
 return <>
 {!!family.length&&<details className="manualNote"><summary>Auto select approved families</summary>
 <FamilyPicker>{(row,demand)=><UseSize key={JSON.stringify([row.code,row.rev,demand])} use={()=>apply(releasedAssembly(row,d,demand.load,demand.temp))}/>}</FamilyPicker></details>}
 {!!options.length&&<details className="manualNote">
 <summary>Approved workbook connections ({options.length})</summary>
 <label className="field">Released part<select value={key} onChange={e=>{pick(e.target.value);check(false);setLoad('');setTemp('')}}>
 <option value="">Select an approved configuration</option>
 {options.map(x=><option key={x.code} value={x.code+'@'+x.rev}>{importedLabel(x)} · DN{x.nb} · R{x.rev}</option>)}</select></label>
 {a&&<>
 <p>OD {a.od} mm · {a.axis} up to {a.limit} kN · {a.low} to {a.high} °C. {a.dims[6]===1&&a.kind==='mount17'||a.family==='STRUT-RISER'?'Vertical riser':'Horizontal pipe'} with {a.kind==='mount17'||a.kind==='saddle'||a.family==='TR'?a.dims[5]:0} mm insulation. Coordination only.</p>
 {a.mounting&&<p>Mount {a.mounting.id} · {a.service} · {a.mounting.bearing} Ø {a.dims[3]} mm · {a.mounting.layer==='None'?'No packing':a.mounting.layer+' '+a.mounting.thickness+' mm'} · installed gap {a.dims[8]} to {a.dims[9]} mm. Use Plant Link 0.11.0 or later.</p>}
 <div className="fields"><label className="field">Applied load (kN)<input type="number" step="any" value={load} onChange={e=>{setLoad(e.target.value);check(false)}}/></label>
 <label className="field">Service temperature (°C)<input type="number" step="any" value={temp} onChange={e=>{setTemp(e.target.value);check(false)}}/></label></div>
 <label className="connectionCheck"><input type="checkbox" checked={confirm} onChange={e=>check(e.target.checked)}/>Replace the current assembly and pipe settings with this configuration. Save a copy first to keep the previous layout.</label>
 <button className="outline" disabled={!valid||!confirm} onClick={()=>{apply(releasedAssembly(a,d,load,temp));pick('');check(false)}}>Load approved part</button>
 <p>{demoId?'Use the Plugins tab for a simulated pipe connection. Desktop pairing stays off.':'Confirm the pipe reference below, then sync with Plant Link 0.11.0.'}</p>
 </>}
 </details>}</>
}
function UseSize({use}:{use:()=>void}){
 const [confirmed,confirm]=useState(false)
 return <><label className="connectionCheck"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>I verified the exact conditions and want to replace the current assembly.</label>
 <button className="outline" disabled={!confirmed} onClick={()=>{use();confirm(false)}}>Use selected size</button>
 <p>Confirm the pipe reference below. The Plant Link pilot shows coordination outlines for this case.</p></>
}
