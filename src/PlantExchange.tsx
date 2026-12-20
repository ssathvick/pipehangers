import {useRef,useState} from 'react'
import {Download,FileUp,PackageOpen} from 'lucide-react'
import {download} from './Bill'
import {type Design,arrangement} from './drawing'
import {useCatalog} from './publicCatalog'
import {components} from './materials'
import {geoReady} from './exchange'
import {parseTable,toCSV,transferIssue} from './register'
import {readTable} from './sets'
import {plantNotes,interfaceReview} from './plantFields'
import {modes,axisOptions,forceOptions,examples,parsePCF,caesarXml,tableFeed,inputsFromFeed,pcfTable,type InputMode,type FeedRow,type Entry} from './plantInput'
import {anchor,geoFeatures,localParts,plantPack,safe,handoffGuide} from './plantModel'
import './plant.css'

type Props={d:Design,patch:(x:Partial<Design>)=>void,notify:(v:string)=>void,task:(job:()=>Promise<unknown>)=>void}
const empty={axis:axisOptions[0],force:forceOptions[0],move:''}
const descriptions:Record<InputMode,string>={
 PCF:'Bring in Isogen support centreline points, line references, bores and UCIs. The schedule needs verified PHS figures and loads before sizing.',
 'CAESAR II':'Use a restraint summary XML or a flat result table. Map each signed reaction to the global up axis. If no displacement vector is available, enter the signed upward movement for this case.',
 AutoPIPE:'Use one global support force vector per row from the support report. Pivot direction rows to Global FX, FY and FZ. Use signed global pipe movements, not local spring deformations.',
 PipelineStudio:'Bring in a station, scenario, operating pressure, temperature and flow from a table. Values are kept for review. They do not size a support or replace the design temperature.'
}
const fields=[['plantLine','Line identifier'],['plantNode','Stress node'],['plantSpec','Piping specification'],['plantChain','Chainage (m)'],['plantStandard','Design code'],['plantEdition','Code edition'],['plantBasis','Design basis reference']]
function textOf(r:Entry,mode:InputMode){
 if(mode==='PCF')return [r.plantLine,r.plantUci||r.plantTag||'No UCI',r.pcfBore&&r.pcfBore+' '+r.pcfUnit,r.pcfE&&[r.pcfE,r.pcfN,r.pcfU].join(', ')+' mm',r.plantSkey,r.pcfAxis]
 if(mode==='PipelineStudio')return [r.flowLine,r.flowNode,r.flowCase,r.flowKPa&&r.flowKPa+' kPa',r.flowC&&r.flowC+' °C',r.flowRate&&r.flowRate+' '+r.flowUnit]
 return [r.stressNode,r.stressTag,r.stressCase,r.fX&&[r.fX,r.fY,r.fZ].join(', ')+' '+r.forceUnit]
}
export default function PlantExchange({d,patch,task,notify}:Props){
 const {byId}=useCatalog(),parts=components(d),issue=transferIssue(d,byId)
 const [mode,choose]=useState<InputMode>('PCF'),[rows,fill]=useState<FeedRow[]>([]),[selected,pick]=useState(-1),[confirmed,confirm]=useState(false)
 const [query,filter]=useState(''),[options,set]=useState(empty),[page,go]=useState(0),[label,mark]=useState('')
 const file=useRef<HTMLInputElement>(null),title=safe(d.tag),o=anchor(parts),s=d.s
 const stress=mode==='CAESAR II'||mode==='AutoPIPE'
 const matches=rows.filter(r=>[...textOf(r.data,mode),r.issue].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const row=rows.find(r=>r.index===selected)
 const select=(n:number)=>{pick(n);confirm(false);set(v=>({...v,move:''}))}
 function show(value:FeedRow[],source:string){
  fill(value);mark(source);filter('');select(-1);go(0);set(empty)
 }
 const load=(f:File)=>task(async()=>{
  show([],'')
  if(f.size>4e6)throw Error('Use an input file up to 4 MB.')
  const xml=/\.xml$/i.test(f.name)
  if(xml&&mode!=='CAESAR II')throw Error('XML is supported for CAESAR II restraint summaries.')
  const result=mode==='PCF'?parsePCF(await f.text()):tableFeed(xml?caesarXml(await f.text()):await readTable(f),mode)
  show(result,f.name);notify('Review the source, units and chosen row before linking.')
 })
 const edit=(k:string,v:string)=>{confirm(false);patch({s:{...s,[k]:v}})}
 function preview(apply:boolean){
  try{
   if(!row)throw Error('Select one result.')
   return {d:inputsFromFeed(row,mode,d,options,apply)}
  }catch(e){return {error:(e as Error).message}}
 }
 const reference=preview(false),candidate=stress?preview(true):undefined
 function commit(apply:boolean){
  task(async()=>{
   const next=apply?candidate:reference
   if(!row||!confirmed||!next?.d)throw Error(next?.error||'Confirm the mapping first.')
   patch({s:next.d.s,source:next.d.source})
   confirm(false)
   notify(apply?'Operating inputs updated. Review the assembly and save the project.':'Linked to '+d.tag+' for reference. Design loads unchanged.')
  })
 }
 function unlink(kind:InputMode){
  const next={...s}
  for(const k of Object.keys(s)){
   if(kind==='PCF'?/^(pcf|plantUci|plantTag|plantSkey)/.test(k):kind==='PipelineStudio'?k.startsWith('flow'):/^(stress|[fdm][XYZ]$|forceUnit$|momentUnit$|moveUnit$)/.test(k))delete next[k]
  }
  patch({s:next});confirm(false);notify('Reference removed. Review the drawing inputs separately.')
 }
 const baseName=mode.replaceAll(' ','-')
 const template=()=>download('PHS-'+baseName+(mode==='PCF'?'.pcf':'.csv'),examples[mode])
 const log=()=>{
  const cols=[...new Set(rows.flatMap(r=>Object.keys(r.data)))]
  download(baseName+'-review.csv',toCSV([['Row','Review',...cols],...rows.map(r=>[r.index,r.issue||'Parsed for review',...cols.map(k=>r.data[k]||'')])]),'text/csv')
 }
 return <div className="plant">
 <div className="plantIntro"><div><h3>Plant exchange</h3><p>Connect a support point, analysis case or hydraulic scenario to {d.tag}. Import previews stay in this browser. Linked data follows your project’s save settings.</p></div>
 <button className="primary" disabled={!!issue} onClick={()=>task(async()=>{download(title+'-plant.zip',plantPack([d],byId));notify('Plant package ready · '+d.tag)})}><PackageOpen/>Plant ZIP</button></div>
 {issue&&<p role="alert">{issue} Resolve it before exporting geometry.</p>}
 <div className="plantModes">{modes.map(m=><button key={m} aria-pressed={mode===m} onClick={()=>{choose(m);show([],'');notify('')}}>{m}</button>)}</div>
 <p>{descriptions[mode]}</p>
 <div className="benchLine">
 <input ref={file} hidden type="file" accept={mode==='PCF'?'.pcf,.txt':mode==='CAESAR II'?'.xml,.xlsx,.csv,.tsv,.txt':'.xlsx,.csv,.tsv,.txt'} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)load(f)}}/>
 <button className="outline" onClick={()=>file.current?.click()}><FileUp/>Import {mode}</button>
 <button className="outline" onClick={template}><Download/>Template</button>
 <button className="reset" onClick={()=>task(async()=>show(mode==='PCF'?parsePCF(examples.PCF):tableFeed(parseTable(examples[mode]),mode),'Sample · for testing only'))}>Try sample</button>
 </div>
 {rows.length>0&&<>
 <div className="plantCaption"><strong>{label}</strong> · {rows.length} rows · {rows.filter(r=>r.issue).length} invalid</div>
 <div className="benchLine"><input className="benchFind" type="search" aria-label="Filter exchange records" placeholder="Find line, tag, node or case" value={query} onChange={e=>{filter(e.target.value);go(0);select(-1)}}/>
 <button className="reset" onClick={log}>Review CSV</button>
 {mode==='PCF'&&<button className="reset" disabled={!rows.some(r=>!r.issue)} onClick={()=>{download('PCF-inputs.csv',toCSV(pcfTable(rows)),'text/csv');notify('Fill missing inputs and import in Drawing sets, up to 100 rows at a time.') }}>Support schedule CSV</button>}</div>
 <div className="plantList">{matches.slice(page*40,page*40+40).map(r=><label key={r.index} className={r.index===selected?'plantPick':''}><input type="radio" name="phs-exchange-row" aria-label={'Source row '+r.index} disabled={!!r.issue} checked={r.index===selected} onChange={()=>select(r.index)}/><small>Row {r.index}</small><span>{textOf(r.data,mode).filter(Boolean).join(' · ')}{r.issue&&<strong>{r.issue}</strong>}</span></label>)}{!matches.length&&<p>No matching records</p>}</div>
 {matches.length>40&&<div className="benchLine"><button className="reset" disabled={!page} onClick={()=>{go(page-1);select(-1)}}>Previous</button>{page+1} / {Math.ceil(matches.length/40)}<button className="reset" disabled={(page+1)*40>=matches.length} onClick={()=>{go(page+1);select(-1)}}>Next</button></div>}
 {row&&<div className="plantReview">
 {stress&&<>
 <div className="benchGrid">{([['axis','Global up',axisOptions],['force','Force acts from',forceOptions]] as const).map(([k,name,opts])=><label className="field" key={k}>{name}<select value={options[k]} onChange={e=>{set({...options,[k]:e.target.value});confirm(false)}}>{opts.map(v=><option key={v}>{v}</option>)}</select></label>)}
 {!row.data.dX&&<label className="field">Signed up movement (mm)<input type="number" step="any" value={options.move} onChange={e=>{set({...options,move:e.target.value});confirm(false)}}/></label>}</div>
 <p>Use one approved operating case per hanger. Confirm the pipe movements, force signs, units and any missing moment data. Applying replaces the operating load and travel, clears entered tare and recalculates the suggestion.</p>
 {reference.error?null:candidate?.d?<div className="caseResult"><b>Preliminary · {candidate.d.source?.code}</b>{candidate.d.s.load} N · {candidate.d.s.move} mm {candidate.d.s.direction}<span>{arrangement(candidate.d).warnings.join(' ')}</span></div>:<p className="plantHold">Automatic selection on hold · {candidate?.error}</p>}
 </>}
 {mode==='PCF'&&<p>Confirm nominal bore against DN {s.nb||'unspecified'}. Inch bores are nominal sizes and need an explicit cross-check. This link does not move the site survey point.</p>}
 {reference.error?<p role="alert">{reference.error}</p>:<><label className="plantAgree"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>I checked row {row.index} against {d.tag}, its units and project basis. Replace the current {stress?'stress':mode} reference.</label>
 <div className="benchLine"><button className="outline" disabled={!confirmed} onClick={()=>commit(false)}>Link as reference</button>
 {stress&&<button className="primary" disabled={!confirmed||!candidate?.d} onClick={()=>commit(true)}>Apply operating case</button>}</div></>}
 </div>}
 </>}
 {!!plantNotes(d).length&&<div className="caseResult"><b>Current drawing</b>{plantNotes(d).map(t=><span key={t}>{t}</span>)}
 <div className="benchLine">{s.pcfE&&<button className="reset" onClick={()=>unlink('PCF')}>Unlink PCF</button>}{s.stressSource&&<button className="reset" onClick={()=>unlink('CAESAR II')}>Unlink stress</button>}{s.flowCase&&<button className="reset" onClick={()=>unlink('PipelineStudio')}>Unlink hydraulics</button>}</div></div>}
 <details open={!!s.pcfE}><summary>Line, placement and design basis</summary>
 <p>Record the governing project specification and edition. These references do not run a compliance check. Remove the source link first to change linked identifiers.</p>
 <div className="benchGrid">{fields.map(([k,n])=><label key={k} className="field">{n}<input maxLength={96} list={k==='plantStandard'?'code-list':undefined} value={s[k]||''} disabled={k==='plantLine'&&!!(s.pcfE||s.flowCase)||k==='plantNode'&&!!s.stressSource} type={k==='plantChain'?'number':'text'} step="any" onChange={e=>edit(k,e.target.value)}/></label>)}
 <datalist id="code-list">{['ASME B31.1','ASME B31.3','ASME B31.4','ASME B31.8','ISO 13623','EN 13480'].map(code=><option key={code} value={code}/>)}</datalist>
 {s.pcfE&&s.pcfAxis==='Horizontal'&&o.type==='Pipe centre'&&<label className="field">PCF rotation (°)<input type="number" step="any" min="-360" max="360" value={s.pcfRotation||''} placeholder="Local only" onChange={e=>edit('pcfRotation',e.target.value)}/></label>}</div>
 {s.pcfE&&<p>{s.pcfAxis!=='Horizontal'?'Local geometry only. PCF axis check · '+(s.pcfAxis||'Unverified'):o.type==='Pipe centre'?'PCF alignment '+s.pcfBearing+'° or 180° opposite. '+ 'Enter a checked rotation from plant east toward north for the local X axis. The pipe runs along local Y. Only use for a horizontal pipe. A blank rotation exports local files only.':'PCF placement requires exactly one pipe. Drawing-origin geometry only.'}</p>}
 </details>
 <details><summary>Design basis review · {interfaceReview(d).length} open</summary>
 <p>Confirm the applicable code and edition with the project engineer. The package includes a design basis register. Entries are checked for completeness only.</p>
 <ul>{interfaceReview(d).map(v=><li key={v}>{v}</li>)}</ul>
 <p>Verify loads, combinations, restraints, pipe stress, materials, anchorage, welds, survey and final approvals independently.</p></details>
 <details><summary>AVEVA E3D / PDMS, Smart 3D, CADWorx and Plant 3D</summary>
 <p>Use the Plant ZIP for IFC4, 3D DXF faces, STEP envelopes, references, stress handback and material schedules. Local origin · {o.type}. Local units · mm. Reference pipes stay out of the DXF, STEP and STL. Select multiple private projects under Drawing sets to export together.</p>
 <div className="benchLine"><button className="outline" disabled={!!issue} onClick={()=>task(async()=>{
 const {modelFile}=await import('./transfer')
 const blob=await modelFile(localParts(parts).map(r=>r.p),d.tag,'STL')
 download(title+'-plant-local.stl',blob);notify('Local STL ready. Verify scale in the receiving application.')
 })}>Local STL</button><button className="reset" onClick={()=>download('PHS-handoff.txt',handoffGuide)}>Transfer instructions</button></div>
 <p>These are file exchanges for coordination. Check translator support, coordinates and dimensional accuracy in the receiving version before attachment. Native catalog objects and solver databases require separate integration.</p></details>
 <details><summary>ArcGIS and survey exchange</summary>
 <p>{geoReady(d)?'Survey reference EPSG '+d.wkid+' · '+d.datum:'Set the UTM zone, north angle, surveyed origin, elevation and datum in the drawing location panel.'} The ZIP includes Esri JSON, survey points and a combined GeoJSON when survey data is complete. Elevation stays tied to its vertical reference.</p>
 <button className="outline" disabled={!geoReady(d)||!!issue} onClick={()=>task(async()=>download(title+'.geojson',JSON.stringify(geoFeatures(d)),'application/geo+json'))}>Download GeoJSON</button></details>
 </div>
}
