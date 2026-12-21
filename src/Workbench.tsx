import {Help} from './Guide'
import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {Network,Settings2,X,FolderOpen,Download,Boxes,CloudUpload,ChevronDown,FileSpreadsheet,ClipboardCheck} from 'lucide-react'
import type {Design,Part} from './drawing'
import {arrangement} from './drawing'
import {download} from './Bill'
import {applyOptions,projectOptions,checkCases,coldChoices,withTare} from './engineering'
import {useCatalog} from './publicCatalog'
import {type RecordInfo,identify,validDesign,type useProjects} from './Projects'
import {adjustments,transferIssue,fieldName,headers,template,importRows,register,toCSV,restoreSet,tagKey,type ImportRow} from './register'
import {backup,packDrawings,packet,workbook,revise,readTable} from './sets'
import {format} from './selection'
import './workbench.css'
type Cloud=ReturnType<typeof useProjects>
type Props={d:Design,parts:Part[],active:Part,patch:(change:Partial<Design>)=>void,cloud:Cloud,initial:string,close:()=>void}
const PlantExchange=lazy(()=>import('./PlantExchange'))
const tabs=['Checks','Drawing sets','3D transfer','Plant exchange','Settings']
const icons=[ClipboardCheck,FileSpreadsheet,Boxes,Network,Settings2]
const filename=(v:string)=>v.replace(/[^\w.-]+/g,'_').slice(0,80)||'PHS'
type Task=(job:()=>Promise<unknown>)=>void
function FileButton({label,accept,load}:{label:string,accept:string,load:(file:File)=>void}){
 const ref=useRef<HTMLInputElement>(null)
 return <><input type="file" ref={ref} hidden accept={accept} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)load(file)}}/><button className="outline" onClick={()=>ref.current?.click()}><FolderOpen/>{label}</button></>
}
function Menu({label,value,items,change}:{label:string,value:string,items:string[],change:(v:string)=>void}){
 return <label className="field">{label}<span className="select"><select value={value} onChange={e=>change(e.target.value)}>{items.map(t=><option key={t} value={t}>{t||'Ignore'}</option>)}</select><ChevronDown size={15}/></span></label>
}
export default function Workbench({d,parts,active,patch,cloud,initial,close}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const [plant,loadPlant]=useState(initial==='Plant exchange')
 const [tab,choose]=useState(initial),[msg,notify]=useState(''),[busy,lock]=useState(false),[error,fail]=useState('')
 const [only,pick]=useState(false),[cold,setCold]=useState(''),[unit,setUnit]=useState('kN')
 const [net,setNet]=useState(''),[tare,setTare]=useState('')
 const [filetype,setType]=useState('STEP')
 const {byId}=useCatalog()
 const match=arrangement(d).match
 const single=only?[{...active,x:0,y:0,z:0,angle:0}]:parts
 const disabled=!!transferIssue(d,byId,single)
 const variable=d.mode===0&&d.template!=='Rigid rod'
 const rows=cold&&variable?coldChoices(d.s,cold,unit).filter(x=>byId.has(x.match.id)):[]
 useEffect(()=>{const el=dialog.current!;el.showModal();return()=>el.close()},[])
 const task:Task=async job=>{
  if(busy)return
  lock(true);fail('');notify('')
  try{await job()}catch(e){fail(e instanceof Error?e.message:'Unable to complete this operation.')}finally{lock(false)}
 }
 function criteria(key:string,label:string,type='number',min=0,max=1e7){
  return <label className="field">{label}<input type={type} step="any" maxLength={key==='watermark'?48:96} min={min} max={max} value={d.s[key]||''} onChange={e=>{const v=e.target.value
   const value=type==='number'&&v?String(Math.max(min,Math.min(max,+v))):v
   patch({s:{...d.s,[key]:value},...(['reserveLoad','reserveTravel','maxTravel','installReserve'].includes(key)?{source:undefined}:{})})
  }}/></label>
 }
 return <dialog className="bench" aria-label="Engineering tools" ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <div className="benchHead"><div><small>{d.tag} · {d.title}</small><h2>Engineering tools</h2></div>
 <Help topic={tab==='Drawing sets'?'sets':tab==='3D transfer'?'exports':tab==='Plant exchange'?'exchange':tab==='Settings'?'settings':'checks'} section={tab==='3D transfer'?1:undefined}/><button className="icon" onClick={close} aria-label="Close engineering tools" disabled={busy}><X/></button></div>
 <div className="benchTabs">{tabs.map((t,i)=>{const Icon=icons[i];return <button aria-pressed={t===tab} key={t} disabled={busy} onClick={()=>{choose(t);if(t==='Plant exchange')loadPlant(true);notify('');fail('')}}><Icon/>{t}</button>})}</div>
 {error&&<div className="benchAlert" role="alert">{error}</div>}{(msg||busy)&&<div className="benchStatus" role="status">{msg||'Working…'}</div>}
 <fieldset className="benchMain" disabled={busy}>
 {tab==='Checks'&&<>
 <h3>Design conditions</h3>
 <p>{d.custom.length?'Manual assembly. Changes update suggestions. Use Rebuild from inputs to replace manual components.':'Changes apply to the current drawing.'} Independent engineering review is required.</p>
 {d.mode<=1&&d.template!=='Rigid rod'&&<><div className="benchGrid">{criteria('reserveLoad','Extra operating load (%)','number',0,100)}{criteria('reserveTravel','Extra travel (%)','number',0,100)}{variable&&criteria('maxTravel','Limit variable travel (mm)')}</div>
 <p>Reserves filter spring sizes only. Blank means no extra reserve. Constant supports retain the PHS overtravel allowance. Check the full load path independently.</p>
 <div className="caseResult"><b>{match&&byId.has(match.id)?'Suggested · '+match.code:'No catalog match'}</b>{match?.details.map(x=><span key={x}>{x}</span>)}</div></>}
 {variable&&<details open><summary>Calculate from cold load</summary>
 <p>Uses the current travel, direction and mounting. Choose a row to set the corresponding hot load in N.</p>
 <div className="benchGrid"><label className="field">Cold load<input type="number" step="any" min="0" value={cold} onChange={e=>setCold(e.target.value)}/></label><Menu label="Cold load unit" value={unit} change={setUnit} items={['kN','N','kgf','lbf']}/><div className="benchMetric">{d.s.move||'—'} mm · {d.s.direction}</div></div>
 {cold&&<div className="coldList">{rows.length?rows.map(r=><button key={r.match.code} onClick={()=>{patch({s:r.s,source:r.match});notify('Selected '+r.match.code+' at '+format(r.hot)+' N hot load.'+ (d.custom.length?' Rebuild the manual assembly to apply.':''))}}><strong>{r.match.code}</strong><span>{format(r.hot)} N hot</span><span>Use load</span></button>):<p>No verified spring matches this cold load.</p>}</div>}
 </details>}
 {d.mode<=1&&<><div className="benchGrid">{criteria('fittingReserve','Rod and clamp reserve (%)','number',0,100)}</div>
 <p>For generated suspensions, check rods and compatible clamps against the larger of cold and operating loads plus this allowance. Check any unselected connection separately.</p></>}
 {d.mode<=1&&<details><summary>Include confirmed tare</summary>
 <p>Use the net load before adding supported hardware. Apply once per hanger. This replaces the operating load. No weights are inferred from the assembly.</p>
 <div className="benchGrid"><label className="field">Net operating load (kN)<input type="number" min="0" step="any" value={net} onChange={e=>setNet(e.target.value)}/></label>
 <label className="field">Supported mass (kg)<input type="number" min="0" step="any" value={tare} onChange={e=>setTare(e.target.value)}/></label>
 <button className="outline" onClick={()=>task(async()=>{const s=withTare(d.s,net,tare);patch({s,source:undefined});notify('Operating load set to '+format(+s.load)+' N per hanger.')})}>Apply net load and tare</button></div></details>}
 {d.mode===2&&<><div className="benchGrid">{criteria('installReserve','Length tolerance ± (mm)')}</div><p>Screen both ends of the pin spacing range. Short struts with reduced adjustment are excluded when a tolerance is entered.</p><div className="caseResult">{match?.code||'No catalog match'} {match?.details.join(' · ')}</div></>}
 {d.mode===5&&<><div className="benchGrid">{criteria('friction','Sliding friction coefficient')}</div><p>Use a confirmed coefficient for the operating conditions and a normal load. See the <a href="/catalogues/low-friction-barings.pdf#page=4" target="_blank" rel="noreferrer">PHS bearing curves</a>.</p></>}
 <h3>Additional cases</h3>
 <div className="benchGrid">{criteria('testCase','Case name','text')}{criteria('extraLoad','Additional load (kN)')}{criteria('motionX','X travel (mm)','number',-1e7)}{criteria('motionZ','Depth travel (mm)','number',-1e7)}{criteria('angularLimit','Rod angle limit (°)','number',0.01,90)}<label className="field">Hydrotest (kN)<input type="number" min="0" step="any" value={d.hydro} onChange={e=>patch({hydro:Math.max(0,Math.min(1e7,+e.target.value))})}/></label></div>
 <p>The additional load checks the selected variable spring at the current travel. End angles assume a fixed top connection on a generated hanger. These checks do not recalculate steel or test stops.</p>
 <div className="caseResult">{checkCases(d,parts).map((t,i)=><span key={i}>{t}</span>)}<button className="reset" onClick={()=>download(filename(d.tag)+'-cases.txt',checkCases(d,parts).join('\n'))}>Download case notes</button></div></>}
 <div hidden={tab!=='Drawing sets'}><DrawingSets d={d} task={task} notify={notify} cloud={cloud} close={close}/></div>
 {plant&&<div hidden={tab!=='Plant exchange'}><Suspense fallback={<p role="status">Loading exchange tools…</p>}><PlantExchange d={d} patch={patch} notify={notify} task={task}/></Suspense></div>}
 {tab==='Settings'&&<>
 <h3>Project specification</h3><p>These entries are requests for review. Finish and service requests do not establish a material grade or weld capacity.</p>
 <div className="benchGrid">{criteria('coating','Requested finish','text')}{criteria('weld','Weld detail reference','text')}{criteria('watermark','Drawing watermark','text')}{criteria('services','Other service requests','text')}</div>
 <div className="checkline">{['Pre-assembly','Presetting','Extra nameplate','Inspection report'].map(t=>{
 const requests=(d.s.services||'').split(', ').filter(Boolean),on=requests.includes(t)
 const next=(on?requests.filter(x=>x!==t):[...requests,t]).join(', ')
 return <label key={t}><input type="checkbox" checked={on} disabled={next.length>96} onChange={()=>patch({s:{...d.s,services:next}})}/>{t}</label>
 })}</div>
 <h3>Reusable settings</h3><p>Transfer spring limits, mounting options, title block style and service requests. Private project identifiers and loads stay out of the settings file.</p>
 <div className="benchLine"><button className="outline" onClick={()=>download('PHS-settings.json',JSON.stringify(projectOptions(d),null,2),'application/json')}><Download/>Save settings</button>
 <FileButton label="Apply settings" accept=".json" load={file=>task(async()=>{if(file.size>16000)throw Error('Select a settings file.');patch(applyOptions(d,JSON.parse(await file.text())));notify('Settings applied. Review the suggested size before use.')})}/></div>
 <h3>Enquiry</h3><p>Review the local drawing package before attaching it to an email. Opening a draft sends nothing.</p>
 <a className="outline" href={'mailto:info@pipehangers.co.in?subject='+encodeURIComponent('PHS support enquiry · '+d.tag)+'&body='+encodeURIComponent('Please review my proposed support arrangement.\n'+[d.tag,match?.code||'Review required',d.s.load+' '+d.s.unit,d.s.move+' mm',d.s.coating,d.s.services].filter(Boolean).join(' / '))}>Draft email to PHS</a>
 </>}
 {tab==='3D transfer'&&<>
 <h3>Export geometry</h3><p>Millimetres · Z up · local drawing origin. A single part is centred without its installation rotation. Surface models are schematic and may contain open shells. Do not use for fabrication or mass estimation.</p>
 <div className="benchGrid"><Menu label="Scope" items={['Whole assembly','Active component']} value={only?'Active component':'Whole assembly'} change={v=>pick(v==='Active component')}/><Menu label="3D format" items={['STEP','Surface STEP','OBJ','STL']} value={filetype} change={setType}/></div>
 <div className="caseResult"><strong>{only?active.label:parts.length+' model components'}</strong>
 <span>{filetype==='STEP'?'STEP solids show rectangular clearance envelopes for each occurrence.':filetype==='Surface STEP'?'Detailed triangulated STEP surfaces from the viewer. Limit of 180,000 faces.':'Detailed schematic meshes from the viewer. Use millimetres when opening the file.'}</span></div>
 {disabled&&<p role="alert">Resolve unpublished or held components before export.</p>}
 <button className="primary" disabled={disabled} onClick={()=>task(async()=>{const {modelFile}=await import('./transfer');const file=await modelFile(single,d.tag,filetype)
 download(filename(d.tag+(only?'-'+active.label:''))+(filetype==='STEP'?'-envelopes':'-surface')+'.'+filetype.split(' ').at(-1)!.toLowerCase(),file);notify('Export ready · '+filetype)})}><Download/>Export {filetype}</button>
 </>}
 </fieldset></dialog>
}

function DrawingSets({d,cloud,close,task,notify}:{d:Design,cloud:Cloud,close:()=>void,task:Task,notify:(s:string)=>void}){
 const {byId}=useCatalog()
 const [rows,set]=useState<ImportRow[]>([]),[picked,select]=useState<number[]>([]),[table,load]=useState<string[][]>([]),[map,assign]=useState<string[]>([]),[edits,edit]=useState<Record<string,string>>({}),[q,query]=useState(''),[cloudPick,include]=useState<string[]>([])
 const current=rows.filter(r=>picked.includes(r.row)&&r.design)
 const chosen=current.map(r=>r.design!)
 const active=cloud.list.filter(r=>!r.archived)
 const shown=active.filter(r=>[r.tag,r.client,r.system,r.title].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 const label=filename(chosen[0]?.title||'PHS')
 function prepare(value:ImportRow[]){
  set(value);select(value.filter(r=>r.design).map(r=>r.row))
  notify(value.filter(r=>r.design).length+' of '+value.length+' drawings ready for review.')
 }
 function fromDesigns(ds:Design[]){
  prepare(ds.map((design,i)=>({row:i+1,tag:design.tag,figure:design.source?.id||'Assembly',design,issue:'Review the saved drawing and its current checks.'})))
 }
 function loadFile(file:File){
  task(async()=>{
   if(file.size>20000000)throw Error('Use a smaller drawing set.')
   if(file.name.toLowerCase().endsWith('.json')){const restored=restoreSet(await file.text(),byId);load([]);prepare(restored);return}
   const a=await readTable(file)
   if(a.length<2||a.length>101||a[0].length>100||a.some(r=>r.length>a[0].length))throw Error('Use a header and 1–100 rows, up to 100 columns, on the first sheet.')
   const mapping=a[0].map(fieldName)
   load(a);assign(mapping);set([]);select([])
   prepare(importRows(a.slice(1),mapping,byId))
  })
 }
 function validate(ds:Design[]){
  for(const v of ds){
   const issue=transferIssue(v,byId)
   if(issue)throw Error(v.tag+' · '+issue+' Review it separately.')
  }
 }
 async function save(){
  validate(chosen)
  const live=await cloud.api()
  const used=new Set<string>(live.projects.filter((r:RecordInfo)=>!r.archived).map(tagKey))
  for(const design of chosen){
   const key=tagKey(design)
   if(used.has(key))throw Error('Tag '+design.tag+' already exists in this project and system. Use a suffix or deselect the row.')
   used.add(key)
  }
  let count=0
  try{
   for(const item of current){
    const design=identify(item.design!,true)
    await cloud.api('','POST',{design,revision:0})
    count++
    set(value=>value.map(r=>r.row===item.row?{...r,issue:'Saved as a new private drawing.'}:r))
    select(list=>list.filter(v=>v!==item.row))
    notify('Saved '+count+' of '+chosen.length+' as new drawings.')
   }
  }finally{await cloud.refresh()}
 }
 function exportSet(type:string){
  task(async()=>{
   if(type==='Adjustments CSV'){
    const values=adjustments(chosen)
    if(values.length<2)throw Error('Select drawings with variable or constant supports.')
    download(label+'-adjustments.csv',toCSV(values),'text/csv')
   }
   if(type==='Register CSV')download(label+'-index.csv',toCSV(register(chosen)),'text/csv')
   if(type==='Excel + BOM')download(label+'.xlsx',await workbook(chosen))
   if(type==='PDF set'){validate(chosen);download(label+'.pdf',packet(chosen).output('blob'))}
   if(type==='Backup')download(label+'.phs.json',backup(chosen),'application/json')
   if(type==='Plant ZIP'){const {plantPack}=await import('./plantModel');download(label+'-plant.zip',plantPack(chosen,byId))}
   if(type==='Drawing ZIP'){validate(chosen);download(label+'.zip',packDrawings(chosen))}
   notify(type+' ready · '+chosen.length+' drawings.')
  })
 }
 return <>
 <h3>Import or collect drawings</h3>
 <p>Load a support schedule, restore a PHS backup or select private drawings. Work here stays in this window until you save new drawings or download files.</p>
 <div className="benchLine">
 <FileButton accept=".csv,.tsv,.txt,.xlsx,.json" label="Import file" load={loadFile}/>
 <button className="outline" onClick={()=>{load([]);fromDesigns([d])}}>Use current drawing</button>
 <button className="outline" onClick={()=>download('PHS-input.csv',toCSV(template.map(r=>headers.map((_,i)=>r[i]||''))),'text/csv')}>CSV template</button>
 <button className="outline" onClick={()=>{load(template);assign(headers);prepare(importRows(template.slice(1),headers,byId))}}>Try sample set</button>
 </div>
 <details><summary>Input guide &amp; column mapping</summary>
 <p>Use CSV, TSV or the first sheet of XLSX. Required columns are Tag, Figure, Load and Unit. Use the PHS figure ID and N, kN, kgf or lbf. Set Length_unit to mm or in and Temp_unit to C or F. DN and thread sizes always use metric nominal sizes. Enter travel as a magnitude and set direction to Up or Down. Hydro_kN and Extra_kN stay in kN.</p>
 <p>Optional Tare_kg adds confirmed supported mass to a net hanger load. Fitting_reserve is a percentage. Install_reserve is the strut length tolerance. Friction uses the project coefficient. Survey coordinates are always in metres. Trapeze loads apply per hanger.</p>
 <p>Suspended supports require travel, DN, OD, temperature and span. The variable default is type A with 25% variation. Provide variant, axis, height, span or mating part where needed. Size optionally locks an exact PHS code. Ignored columns and forces are not evaluated. Solve load combinations in the source analysis first.</p>
 {!!table.length&&<><div className="benchGrid mapping">{table[0].map((h,i)=><Menu key={i} label={h||'Column '+(i+1)} items={['',...headers]} value={map[i]} change={v=>{assign(map.map((old,k)=>k===i?v:old));set([]);select([])}}/>)}</div>
 <div className="benchLine"><button className="primary" onClick={()=>task(async()=>prepare(importRows(table.slice(1),map,byId)))}>Check rows</button>
 <button className="outline" onClick={()=>download('PHS-columns.json',JSON.stringify({columns:table[0],fields:map}),'application/json')}>Save mapping</button>
 <FileButton label="Load mapping" accept=".json" load={f=>task(async()=>{if(f.size>30000)throw Error('Invalid mapping file.');const saved=JSON.parse(await f.text())
 if(JSON.stringify(saved.columns)!==JSON.stringify(table[0])||saved.fields?.length!==map.length)throw Error('Column headings differ.')
 const result=importRows(table.slice(1),saved.fields,byId);assign(saved.fields);prepare(result)})}/></div></>}
 </details>
 <details><summary>Private drawings · {active.length}</summary>
 <input className="benchFind" type="search" placeholder="Filter by project, client or tag" aria-label="Filter private drawings" value={q} onChange={e=>query(e.target.value)}/>
 <div className="benchLine"><button className="reset" onClick={()=>include(shown.slice(0,100).map(r=>r.id))}>Select filtered</button><button className="reset" onClick={()=>include([])}>Clear</button>
 <button className="outline" disabled={!cloud.ready||!cloudPick.length||cloudPick.length>100} onClick={()=>task(async()=>{
  const ds:Design[]=[]
  for(const r of active.filter(r=>cloudPick.includes(r.id)))ds.push(validDesign((await cloud.api('/'+r.id+'/'+r.revision)).design))
  load([]);fromDesigns(ds)
 })}>Load selected ({cloudPick.length})</button></div>
 <div className="savedSet">{shown.map(r=><label key={r.id}><input type="checkbox" checked={cloudPick.includes(r.id)} onChange={e=>include(e.target.checked?[...cloudPick,r.id]:cloudPick.filter(id=>id!==r.id))}/><b>{r.tag}</b> {r.title} · {r.system} · v{r.revision}</label>)}</div>
 </details>
 {!!rows.length&&<>
 <div className="benchLine"><h3>Drawing register · {chosen.length} selected</h3>
 <button className="reset" onClick={()=>set(old=>[...old].sort((a,b)=>a.tag.localeCompare(b.tag,'en',{numeric:true})))}>Sort by tag</button>
 <button className="reset" onClick={()=>select(rows.filter(r=>r.design).map(r=>r.row))}>Select valid</button>
 <button className="reset" onClick={()=>select([])}>Clear</button>
 <button className="reset" onClick={()=>download('PHS-import-log.csv',toCSV([['Row','Tag','Figure','Result','Details'],...rows.map(r=>[r.row,r.tag,r.figure,r.design?'Review':'Held',r.issue])]),'text/csv')}>Download log</button></div>
 <div className="setRows">{rows.map(r=><div key={r.row} className={r.design?'':'setHold'}>
 <input type="checkbox" aria-label={'Include row '+r.row} disabled={!r.design} checked={picked.includes(r.row)} onChange={e=>select(e.target.checked?[...picked,r.row]:picked.filter(v=>v!==r.row))}/>
 <div><b>{r.tag||'Missing tag'}</b><small>Row {r.row} · {r.figure}</small></div>
 <div><b>{r.design?r.design.custom.length?'Manual assembly':arrangement(r.design).match?.code||'Review':'On hold'}</b><small>{r.issue}</small></div>
 {r.design&&<button className="reset" onClick={()=>{if(cloud.canReplace()){cloud.reset(identify(r.design!,true),undefined,true);close()}}}>Open copy</button>}</div>)}</div>
 <details><summary>Batch edit selected copies</summary>
 <p>Only filled fields change. A dash clears finish, weld, services or watermark. The edits apply to the set in this window.</p>
 <div className="benchGrid">{Object.entries({title:'Project',client:'Client',system:'Pipe system',suffix:'Tag suffix',revision:'Revision',company:'Document owner',checked:'Checked by',drawn:'Prepared by',coating:'Finish',services:'Services',weld:'Weld reference',watermark:'Watermark'}).map(([k,name])=><label className="field" key={k}>{name}<input value={edits[k]||''} maxLength={k==='watermark'?48:80} onChange={e=>edit({...edits,[k]:e.target.value})}/></label>)}</div>
 <button className="outline" disabled={!chosen.length} onClick={()=>task(async()=>{
 const next=rows.map(r=>{if(!r.design||!picked.includes(r.row))return r
 const design=revise(r.design,edits,edits.suffix||'')
 return {...r,design,tag:design.tag,issue:'Updated draft. Review before saving.'}})
 const keys=next.flatMap(v=>v.design?[tagKey(v.design)]:[])
 if(new Set(keys).size!==keys.length)throw Error('This would duplicate a drawing tag.')
 set(next);edit({});notify('Updated selected drafts.')
 })}>Apply to selected</button></details>
 <div className="benchLine">{['Register CSV','Adjustments CSV','Excel + BOM','PDF set','Backup','Drawing ZIP','Plant ZIP'].map(k=><button className="outline" key={k} disabled={!chosen.length} onClick={()=>exportSet(k)}>{k}</button>)}</div>
 <div className="benchLine"><button disabled={!chosen.length||!cloud.ready||cloud.busy} className="primary" onClick={()=>task(save)}><CloudUpload/>Save {chosen.length} new private drawings</button></div>
 <p>Existing projects are preserved. Duplicate tags are checked within the same client, project and pipe system. Save progress is recorded per drawing. Use Backup for editable copies. The ZIP includes PDF, DXF, IFC and review files.</p>
 </>}
 </>
}
