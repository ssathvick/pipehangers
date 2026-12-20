import {useState} from 'react'
import {useCatalog} from './publicCatalog'
import {courseApprovals} from './customLesson'
import {productsOf,isFrame,resizeFrame} from './sharedFrame'
import {diameters} from './demoFit'
import {resizeRun} from './connectedRun'
import type {Design} from './drawing'

type Fields={pitch?:string,od:string,load:string,insulation:string}
export default function RunSizing({d,available,apply}:{d:Design,available:Set<string>,apply:(design:Design)=>void}){
 const {connections}=useCatalog()
 const framed=isFrame(d)
 const mixed=framed&&new Set(productsOf(d).map(p=>p.training!.demand.fit.load)).size>1
 const [draft,setDraft]=useState<{owner:Design,values:Fields,reason:string}>()
 const current=draft?.owner===d?draft:undefined
 const values=current?.values??{pitch:d.s.framePitch,od:String(d.od),load:mixed?'':d.s.load,insulation:String(d.insulation)}
 function update(change:Partial<Fields>){
  const fields={...values,...change}
  if(framed){
   try{
    const next=resizeFrame(d,{pitch:+(fields.pitch||0),od:+fields.od,insulation:fields.insulation?+fields.insulation:NaN,load:fields.load?+fields.load:undefined},courseApprovals([...connections.values()]),available)
    setDraft(undefined);apply(next)
   }catch(e){setDraft({owner:d,values:fields,reason:e instanceof Error?e.message:'Check frame dimensions.'})}
   return
  }
  const result=resizeRun(d,{od:+fields.od,load:+fields.load,insulation:fields.insulation.trim()?+fields.insulation:NaN},available)
  if(!result.design){setDraft({owner:d,values:fields,reason:result.reason});return}
  setDraft(undefined)
  apply(result.design)
 }
 const rods=d.custom.filter(p=>p.id==='rod')
 return <div className="runSizing">
 <h3>Resize assembly</h3>
 {framed?<p className="help">Simulated mountings · {rods.length} stations · {d.spacing} mm applied spacing. A load edit applies to all stations.</p>:<p className="help">Static demo · {rods.length} stations · {d.s.temp} °C. Enter the reaction at each support. Load is not divided between stations.</p>}
 <label className="field">Pipe OD (mm)<select value={values.od} onChange={e=>update({od:e.target.value})}>
 {diameters.map(([dn,od])=><option key={dn} value={od}>DN{dn} · {od} mm</option>)}</select></label>
 {framed&&<label className="field">Minimum spacing (mm)<input type="number" min={200} max={10000} value={values.pitch} onChange={e=>update({pitch:e.target.value})}/></label>}
 <div className="fields">
 <label className="field">Insulation (mm)<input type="number" min="0" max="200" step="0.01" value={values.insulation} onChange={e=>update({insulation:e.target.value})}/></label>
 <label className="field">Load per support (kN)<input type="number" min="0.01" max="250" step="0.01" value={values.load} onChange={e=>update({load:e.target.value})}/></label>
 </div>
 {current?<div className="manualNote" role="alert"><b>Change on hold.</b> {current.reason} The model, BOM and cloud save retain the last valid values.<br/><button className="reset" onClick={()=>setDraft(undefined)}>Restore valid inputs</button></div>
 :<p className="manualNote" role="status">DN{d.s.nb} · {d.od} mm OD · {d.insulation} mm insulation · {mixed?'mixed loads':d.s.load+' kN each'}<br/>{[...new Set(d.custom.filter(p=>p.training||p.id==='rod').map(p=>p.label))].join(' · ')}</p>}
 {framed?<p className="help">One pipe per direction. Rods, beams and plates are simulated and have no engineering rating.</p>:<><p className="help">The 3D model and BOM update together. Beam positions and steel sizes stay fixed. Rod lengths show the model spans.</p>
 <p className="help">Bare seats only. Insulation stops 10 mm outside each hanger envelope for illustration. Continuous insulation and fabricated connections require engineering review.</p></>}
 </div>
}
