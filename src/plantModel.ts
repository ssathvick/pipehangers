import {strToU8,zipSync} from 'fflate'
import proj4 from 'proj4'
import type {Design,Part} from './drawing.ts'
import type {Product} from './catalog.ts'
import {esri,ifc,prj,geoReady} from './exchange.ts'
import {occurrenceUid,identityIssue} from './coordination.ts'
import {components,bill,schedule,consolidate,reviewReport} from './materials.ts'
import {envelope,step,type XYZ,type Solid} from './step.ts'
import {plantNotes,interfaceReview} from './plantFields.ts'
import {register,adjustments,toCSV,transferIssue} from './register.ts'
import {springRow} from './selection.ts'
import template from './dxf-template.json' with {type:'json'}

export const safe=(s:string)=>s.replace(/[^\w-]/g,'_').slice(0,52)||'PHS'
export function anchor(parts:Part[]){
 const pipes=parts.filter(p=>p.id==='pipe')
 const p=pipes.length===1?pipes[0]:undefined
 return {type:p?'Pipe centre':'Drawing origin',x:p?.x??0,y:p?.z??0,z:p?-p.y:0}
}
// Design coordinates are right, down and depth. Plant coordinates match the IFC placement axes.
export function localParts(parts:Part[]){
 const o=anchor(parts)
 return parts.map((p,i)=>({index:i,p:{...p,x:p.x-o.x,y:p.y+o.z,z:o.y-p.z}})).filter(r=>r.p.id!=='pipe')
}
export function solidsFor(d:Design,placed=false){
 const s=d.s,parts=components(d),rows=localParts(parts)
 if(!rows.length)throw Error('No support components to transfer.')
 const solids=rows.map(({index,p})=>envelope(p,index))
 if(!placed)return solids
 if(parts.some(p=>p.id==='pipe'&&p.label.startsWith('PHS riser DN')))throw Error('Riser reference requires vertical placement. Use local export.')
 if(anchor(parts).type!=='Pipe centre'||![s.pcfE,s.pcfN,s.pcfU,s.pcfRotation].every(v=>v?.trim()&&Number.isFinite(+v))||Math.abs(+s.pcfRotation)>360)throw Error('PCF placement requires one pipe, a complete PCF point and a confirmed plan rotation.')
 if(s.pcfUnit==='MM'&&s.nb&&+s.pcfBore!==+s.nb)throw Error('Drawing bore differs from PCF.')
 if(s.pcfAxis!=='Horizontal'||!s.pcfBearing?.trim())throw Error('Unconfirmed straight horizontal PCF pipe. Leave rotation blank to export local geometry.')
 if(s.pcfBearing?.trim()&&(!Number.isFinite(+s.pcfBearing)||Math.abs(Math.sin((+s.pcfRotation-Number(s.pcfBearing))*Math.PI/180))>0.00001))throw Error('Plan rotation does not match the PCF pipe axis. Use '+s.pcfBearing+'° or reverse by 180°.')
 const a=+s.pcfRotation*Math.PI/180,c=Math.cos(a),sn=Math.sin(a)
 return solids.map(b=>({...b,points:b.points.map(([x,y,z])=>[+s.pcfE+c*x-sn*y,+s.pcfN+sn*x+c*y,+s.pcfU+z] as XYZ)}))
}
export function plantDxf(solids:Solid[]){
 const bounds=[0,1,2].map(index=>{
  const values=solids.flatMap(o=>o.points.map(p=>p[index]))
  return [Math.min(...values),Math.max(...values)]
 })
 const [[minx,maxx],[miny,maxy],[minz,maxz]]=bounds
 if(!solids.length||bounds.flat().some(n=>!Number.isFinite(n)))throw Error('Check the 3D coordinates.')
 const hex=(n:number)=>n.toString(16).toUpperCase()
 const layers=solids.map(o=>'PHS_'+safe(o.name))
 const fields:Record<string,number|string>={minx,miny,maxx,maxy,cx:(minx+maxx)/2,cy:(miny+maxy)/2,size:Math.max(maxy-miny,(maxx-minx)/1.34,1)*1.18,count:2+layers.length,next:hex(4096+solids.reduce((n,o)=>n+o.faces.length,0))}
 const out=template.head.map(v=>v.startsWith('@')?String(fields[v.slice(1)]):v)
 out[out.indexOf('$EXTMIN')+6]=String(minz)
 out[out.indexOf('$EXTMAX')+6]=String(maxz)
 layers.forEach((layer,i)=>out.push(...template.layer.map(v=>v==='@handle'?hex(256+i):v==='PHS_PLACEHOLDER'?layer:v)))
 out.push(...template.tables)
 let handle=4096
 solids.forEach((b,i)=>b.faces.forEach(face=>{
  out.push('0','3DFACE','5',hex(handle++),'330','17','100','AcDbEntity','8',layers[i],'100','AcDbFace')
  face.forEach((k,j)=>b.points[k].forEach((n,index)=>out.push(String(10*(index+1)+j),String(+n.toFixed(7)))))
  out.push('70','0')
 }))
 out.push(...template.tail)
 return out.join('\r\n')+'\r\n'
}
export function geoFeatures(d:Design){
 const layer=esri(d)
 const crs='+proj=utm +zone='+String(d.wkid!%100)+(d.wkid!>=32700?' +south':'')+' +datum=WGS84 +units=m +no_defs'
 const transform=proj4(crs,'EPSG:4326')
 return {type:'FeatureCollection',features:layer.features.map(({attributes:a,geometry:p},i)=>{
  const [lon,lat]=transform.forward([p.x,p.y])
  if(!Number.isFinite(lon+lat)||lat>84||lat< -80||Math.abs(lon)>180||(d.wkid!>=32700?lat>0:lat<0))throw Error('Survey location is outside the selected UTM hemisphere.')
  return {type:'Feature',id:a.GlobalIdIFC,geometry:{type:'Point',coordinates:[lon,lat]},
   properties:{...a,Line:d.s.plantLine||'',Node:d.s.plantNode||'',PCF_UCI:d.s.plantUci||'',Chainage_m:d.s.plantChain||'',Easting_m:p.x,Northing_m:p.y,Elevation_m:p.z,EPSG:d.wkid,Reference:d.tag+'-'+(i+1)}}
 })}
}
function modelData(d:Design,parts:Part[]){
 const a=anchor(parts),rows=bill(d,parts)
 const items=parts.map((p,index)=>{
  const item=rows.find(r=>r.refs.includes(index))!
  return {occurrence:occurrenceUid(d,p,index),reference:d.tag+'-'+(index+1),item:item.idx,figure:p.id,part:p.label,description:item.name,grade:item.material,unitMassKg:item.mass??null,role:p.id==='pipe'?'Pipe reference only':'Coordination envelope',layer:p.id==='pipe'?'':'PHS_'+safe((index+1)+' '+p.label),local_mm:[p.x-a.x,p.z-a.y,-p.y-a.z],size_mm:[p.width,p.depth,p.height],frontRotation_deg:p.angle}
 })
 const context=['plantLine','plantNode','plantSpec','plantTag','plantUci','plantChain','plantSkey','plantStandard','plantEdition','plantBasis','pcfDirection','pcfAxis','pcfBearing','pcfE','pcfN','pcfU','pcfRotation','pcfBore','pcfUnit','stressSource','stressCase','stressGuid','stressNumber','stressNode','stressTag','stressAxis','stressConvention','stressLoad','stressMove','stressDirection','forceUnit','momentUnit','moveUnit','fX','fY','fZ','mX','mY','mZ','dX','dY','dZ','flowLine','flowNode','flowCase','flowKPa','flowBasis','flowC','flowRate','flowUnit']
 return {format:'PHS-Plant-1',representation:'Coordination only. Requires engineering review.',project:d.title,drawing:d.drawing||'',tag:d.tag,revision:d.revision||'',uid:d.uid,context:Object.fromEntries(context.filter(k=>d.s[k]).map(k=>[k,d.s[k]])),notes:plantNotes(d),originInDrawing_mm:a,axes:['right','depth','up'],items}
}
export const handoffGuide=[
 'PHS / PLANT EXCHANGE   |   Preliminary coordination only',
 '',
 'Check the project revision, source units, axis directions, line, pipe point, pipe orientation, spatial reference and one known dimension in the receiving system.',
 'Each folder contains a separate support. Import one geometry representation per folder. Drawing data, selected cases and part numbers are in interface.json. The item reference and occurrence UUID link the geometry to the schedule.',
 'Local STEP and DXF use millimetres, Z up, X right, Y depth. Their insertion point is the single model pipe centre or, without one unique pipe, the drawing origin. They exclude reference pipes. Local models are rectangular envelopes and may overlap.',
 'When present, PCF-placed files are an alternative in plant coordinates, not UTM. The specified rotation turns local X counterclockwise from plant east toward north. Placement assumes a horizontal pipe. Check the source isometric before use.',
 'IFC4 uses the original drawing origin and includes pipe references. The offset to the local insertion point is originInDrawing_mm. Check map conversion and component coordinates before combining models.',
 '',
 'AVEVA E3D / PDMS: use a compatible import translator or the separate local STL from Plant exchange where supported. Verify unit scale, component class and attachments. No PML or legacy PHS plug-in is required to inspect the neutral data.',
 'Smart 3D: use a supported Smart Interop Publisher configuration to translate the proxy-free R2000 DXF or a supported IFC4 input into reference data. Check version, mapping and translator requirements.',
 'CADWorx: open the 3D DXF in the supported AutoCAD or BricsCAD host, verify mm and save as a DWG reference. Native library and specification assignment are separate.',
 'AutoCAD Plant 3D: open the local DXF in millimetre model space. Check the insertion point, use PLANTPIPESUPPORTCONVERT on accepted objects, specify the confirmed pipe point and validate connection and properties. Host versions may need conversion of the faces to accepted geometry first.',
 'CAESAR II / AutoPIPE: reconcile line, tag, case and node in stress-return.csv with the source model. Transfer only approved loads or stiffness. Never substitute a cold setting for a reaction or sum repeated values. No solver database is edited.',
 'PipelineStudio: hydraulic-reference.csv preserves context. Confirm gauge versus absolute pressure and flow basis. No stress, surge or support reaction has been calculated from these values.',
 'ArcGIS Pro: use JSON To Features with the Esri JSON or the combined GeoJSON point collection. GeoJSON follows RFC 7946 longitude, latitude. Elevation is an attribute tied to the stated vertical reference. Coordinates are component centres, not a surveyed pipeline route.',
 'Consult the review files. Reconcile manual items, excluded pipes, missing weights, quantities and grades before material take-off. No code compliance or fabrication release is implied.'
].join('\r\n')
export function plantPack(ds:Design[],catalog:Map<string,Product>){
 if(!ds.length||ds.length>100)throw Error('Choose 1–100 drawings.')
 if(ds.reduce((n,d)=>n+components(d).length,0)>1500)throw Error('Split the exchange into groups of up to 1,500 components.')
 const files:Record<string,Uint8Array>={}
 const add=(name:string,data:string)=>{files[name]=strToU8(data)}
 const ids=new Set<string>(),points:ReturnType<typeof geoFeatures>['features']=[]
 const reaction:(string|number)[][]=[['Line','Tag','Drawing revision','Node','Case','Source','Axis up','Force convention','FX','FY','FZ','Force unit','MX','MY','MZ','Moment unit','Part reference','Part','Design load N per hanger','Move mm','Direction','Rate N/mm','Cold N','Usage','Reconciliation']]
 const flow=[['Line','Tag','Station','Scenario','Pressure kPa','Pressure basis','Temperature C','Flow','Flow unit','Usage']]
 for(const [i,d] of ds.entries()){
  const parts=components(d),s=d.s
  const issue=transferIssue(d,catalog,parts)||identityIssue(d,parts)
  if(issue)throw Error(d.tag+' · '+issue)
  for(const uid of [d.uid!,...parts.map((p,i)=>occurrenceUid(d,p,i))]){
   if(ids.has(uid.toLowerCase()))throw Error('Duplicate model identity. Save a separate copy.')
   ids.add(uid.toLowerCase())
  }
  const folder=String(i+1).padStart(3,'0')+'-'+safe(d.tag)+'/'
  add(folder+'interface.json',JSON.stringify(modelData(d,parts),null,2))
  add(folder+'review.json',JSON.stringify(reviewReport(d),null,2))
  add(folder+'drawing.ifc',ifc(d))
  const emit=(name:string,solids:Solid[])=>{add(folder+name+'.dxf',plantDxf(solids));add(folder+name+'.step',step(solids,d.tag))}
  emit('local',solidsFor(d))
  if(s.pcfE&&s.pcfRotation?.trim())emit('PCF-placed',solidsFor(d,true))
  if(geoReady(d)){
   add(folder+'ArcGIS.json',JSON.stringify(esri(d)))
   add(folder+'survey.prj',prj(d))
   points.push(...geoFeatures(d).features)
  }
  const hangers=adjustments([d]).slice(1)
  for(const r of hangers.length?hangers:[[]]){
   const part=r[5]||'',rate=springRow(String(part))?.rate
   reaction.push([s.plantLine||d.system,d.tag,d.revision||'',s.stressNode||s.plantNode||'',s.stressCase||'',s.stressSource||'',s.stressAxis||'',s.stressConvention||'',s.fX||'',s.fY||'',s.fZ||'',s.forceUnit||'',s.mX||'',s.mY||'',s.mZ||'',s.momentUnit||'',r[4]||'',part,r[6]||'',r[7]??'',r[8]||'',r[10]&&rate||'',r[9]??'',r[6]?'Selected hanger inputs only. Verify in stress model.':'Review manually. No automatic setting.',plantNotes(d).join(' | ')])
  }
  if(s.flowCase)flow.push([s.flowLine,d.tag,s.flowNode,s.flowCase,s.flowKPa,s.flowBasis,s.flowC,s.flowRate,s.flowUnit,'Context only'])
 }
 if(points.length){
  add('components.geojson',JSON.stringify({type:'FeatureCollection',features:points}))
  add('survey-points.csv',toCSV([['Tag','Reference','EPSG','Easting_m','Northing_m','Elevation_m','Datum','Longitude','Latitude','IFC_ID'],...points.map(({properties:p,geometry:g})=>[p.SupportTag,p.Reference,p.EPSG!,p.Easting_m,p.Northing_m,p.Elevation_m,p.VerticalRef,...g.coordinates,p.GlobalIdIFC])]))
 }
 const bom=ds.flatMap((d,i)=>schedule(d).slice(i?1:0))
 add('parts.csv',toCSV(bom));add('consolidated.csv',toCSV(consolidate(bom)))
 add('drawings.csv',toCSV(register(ds)))
 add('design-basis.csv',toCSV([['Project','Tag','Line','Pipe specification','Governing code','Edition','Basis reference','Survey EPSG','Pending information','Status'],...ds.map(d=>[d.title,d.tag,d.s.plantLine||'',d.s.plantSpec||'',d.s.plantStandard||'',d.s.plantEdition||'',d.s.plantBasis||'',geoReady(d)?String(d.wkid):'Local',interfaceReview(d).join(' | '),'Independent engineering review required'])]))
 add('stress-return.csv',toCSV(reaction))
 if(flow.length>1)add('hydraulic-reference.csv',toCSV(flow))
 add('READ-ME.txt',handoffGuide)
 return new Blob([zipSync(files,{level:4}).buffer as ArrayBuffer],{type:'application/zip'})
}
