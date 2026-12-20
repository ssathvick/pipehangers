import {type Design,type Part} from './drawing.ts'
import {bill,components} from './materials.ts'
import {product} from './catalog.ts'

import {zoneLabel,geoReady,occurrenceUid,identityIssue,drawingType} from './coordination.ts'
export {geoReady}
export function locationOf(d:Design,p:Part){
 if(!geoReady(d))throw Error('Choose the surveyed WGS 84 UTM zone and enter easting, northing, elevation, vertical datum and north angle.')
 const a=+d.orientation*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 return {x:d.east!+(c*p.x-s*p.z)/1000,y:d.north!+(s*p.x+c*p.z)/1000,z:d.elevation!-p.y/1000}
}
export function prj(d:Design){
 if(!geoReady(d))throw Error('Complete the survey reference first.')
 const zone=d.wkid!%100,hemi=d.wkid!>=32700?'S':'N'
 return 'PROJCS["WGS_1984_UTM_Zone_'+zone+hemi+'", GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",'+(hemi==='S'?'10000000.0':'0.0')+'],PARAMETER["Central_Meridian",'+(zone*6-183)+'.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]'
}
function guid(seed:string,index:number){
 // IFC compressed GlobalId using the application's stable UUID and a role/occurrence number.
 const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
 let n=BigInt('0x'+seed.replaceAll('-',''))^BigInt(index)
 let out=''
 for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n}
 return out
}
const componentId=(d:Design,p:Part,i:number)=>guid(occurrenceUid(d,p,i),0)
export function esri(d:Design){
 const parts=components(d),rows=bill(d,parts)
 const fault=identityIssue(d,parts)
 if(fault)throw Error(fault)
 const features=parts.map((p,i)=>{
  const b=rows.find(r=>r.refs.includes(i))!
  return {geometry:locationOf(d,p),attributes:{OBJECTID:i+1,GlobalIdIFC:componentId(d,p,i),Project:d.title,ClientName:d.client,PipeSystem:d.system,Drawing:d.drawing||'',Rev:d.revision||'',SupportTag:d.tag,GridRef:d.grid,Item:b.idx,PartNo:p.label,PartName:b.name,Material:b.material,CatalogueGrade:b.reference?.grade||'',MaterialScope:b.reference?.scope||'',MaterialSource:b.reference?.source||'',MaterialReview:b.reference?.note||'',SpringRate_N_per_mm:b.reference?.rate??null,SpringRateSource:b.reference?.ratePage?'PHS 2020 p. '+b.reference.ratePage:'',Width_mm:p.width,Height_mm:p.height,Depth_mm:p.depth,Angle_deg:p.angle,VerticalRef:d.datum!,Status:d.stage||'Work in progress'}}
 })
 const fields=Object.entries(features[0].attributes).map(([name,value])=>({name,alias:name,...(typeof value==='number'||name==='SpringRate_N_per_mm'?{type:name==='OBJECTID'?'esriFieldTypeOID':name==='Item'?'esriFieldTypeInteger':'esriFieldTypeDouble'}:{type:'esriFieldTypeString',length:512})}))
 return {objectIdFieldName:'OBJECTID',geometryType:'esriGeometryPoint',hasZ:true,hasM:false,spatialReference:{wkid:d.wkid},fields,features}
}
const str=(s:string)=>"'"+s.replaceAll("'","''").replace(/[\\\u0000-\u001f\u007f-\uffff]/g,c=>'\\X2\\'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'\\X0\\')+"'"
const num=(n:number)=>{if(!Number.isFinite(n))throw Error('Non-finite geometry');return n.toFixed(9).replace(/0+$/,'')}
export function ifc(d:Design,schema:'IFC4'|'IFC4X3_ADD2'='IFC4'){
 const parts=components(d),rows=bill(d,parts),lines:string[]=[]
 const fault=identityIssue(d,parts)
 if(fault)throw Error(fault)
 const add=(kind:string,...args:string[])=>{lines.push('#'+(lines.length+1)+'=IFC'+kind+'('+args.join(',')+');');return '#'+lines.length}
 const id=(n:number)=>str(guid(d.uid!,n))
 const vec=(...n:number[])=>'('+n.map(num).join(',')+')'
 const pt=(...n:number[])=>add('CARTESIANPOINT',vec(...n))
 const dir=(...n:number[])=>add('DIRECTION',vec(...n))
 const origin=pt(0,0,0),up=dir(0,0,1),axis=add('AXIS2PLACEMENT3D',origin,'$','$')
 const context=add('GEOMETRICREPRESENTATIONCONTEXT','$',"'Model'",'3','0.00001',axis,'$')
 const unit=add('SIUNIT','*','.LENGTHUNIT.','.MILLI.','.METRE.')
 const units=add('UNITASSIGNMENT','('+unit+')')
 if(geoReady(d)){
  const metre=add('SIUNIT','*','.LENGTHUNIT.','$','.METRE.')
  const crs=add('PROJECTEDCRS',str('EPSG:'+d.wkid),str('WGS 84 / UTM zone '+zoneLabel(d.wkid!)),"'WGS 84'",str(d.datum!),"'UTM'",str(zoneLabel(d.wkid!)),metre)
  const angle=+d.orientation*Math.PI/180
  add('MAPCONVERSION',context,crs,num(d.east!),num(d.north!),num(d.elevation!),num(Math.cos(angle)),num(Math.sin(angle)),'0.001')
 }
 const object=(n:number,name:string)=>[id(n),'$',str(name),'$','$']
 const project=add('PROJECT',...object(1,d.title),'$','$','('+context+')',units)
 let place=add('LOCALPLACEMENT','$',axis)
 const site=add('SITE',...object(2,d.client||'Site'),place,'$','$','.ELEMENT.','$','$','$','$','$')
 place=add('LOCALPLACEMENT',place,axis)
 const building=add('BUILDING',...object(3,d.system||'Plant'),place,'$','$','.ELEMENT.','$','$','$')
 place=add('LOCALPLACEMENT',place,axis)
 const floor=add('BUILDINGSTOREY',...object(4,d.grid||'Level'),place,'$','$','.ELEMENT.','0.')
 const aggregate=(n:number,parent:string,children:string[])=>add('RELAGGREGATES',id(n),'$','$','$',parent,'('+children.join(',')+')')
 aggregate(5,project,[site]);aggregate(6,site,[building]);aggregate(7,building,[floor])
 place=add('LOCALPLACEMENT',place,axis)
 const assembly=add('ELEMENTASSEMBLY',...object(8,d.tag),place,'$',str(d.tag),'.NOTDEFINED.','.NOTDEFINED.')
 add('RELCONTAINEDINSPATIALSTRUCTURE',id(9),'$','$','$','('+assembly+')',floor)
 const props=(n:number,ref:string,name:string,dict:Record<string,string|number>)=>{
  const values=Object.entries(dict).map(([k,v])=>add('PROPERTYSINGLEVALUE',str(k),'$',typeof v==='number'?'IFCREAL('+num(v)+')':'IFCTEXT('+str(v)+')','$'))
  const set=add('PROPERTYSET',id(n),'$',str(name),'$','('+values.join(',')+')')
  add('RELDEFINESBYPROPERTIES',id(n+1),'$','$','$','('+ref+')',set)
 }
 props(10,assembly,'PHS_Drawing',{Drawing:d.drawing||d.tag,Revision:d.revision||'',Owner:d.company||'',IssueDate:d.issue||'',ApprovalPerson:d.approver||'',DocumentType:drawingType,Discipline:d.discipline||'',ExchangeRequirements:d.requirements||'',ExecutionPlan:d.executionPlan||'',PreparedBy:d.drawn||'',CheckedBy:d.checked||'',Stage:d.stage||'Work in progress',System:d.system,Grid:d.grid,Load:d.s.load+' '+d.s.unit,Travel_mm:d.s.move,Temperature_C:d.s.temp,Notes:d.notes,LineIdentifier:d.s.plantLine||'',NodeIdentifier:d.s.plantNode||'',PipeSpec:d.s.plantSpec||'',PCF_UCI:d.s.plantUci||'',CodeBasis:d.s.plantStandard||'',CodeEdition:d.s.plantEdition||'',DesignReference:d.s.plantBasis||'',StressCase:d.s.stressCase||'',HydraulicScenario:d.s.flowCase||'',Representation:'Coordination envelopes only. Verify before fabrication.'})
 const members=parts.map((p,i)=>{
  const b=rows.find(r=>r.refs.includes(i))!,angle=p.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  const local=add('LOCALPLACEMENT',place,add('AXIS2PLACEMENT3D',pt(p.x,p.z,-p.y),dir(-s,0,c),dir(c,0,s)))
  const pipe=p.id==='pipe',rod=p.id==='rod',height=pipe?p.depth:p.height
  const section=pipe||rod?add('CIRCLEPROFILEDEF','.AREA.','$','$',num(p.width/2)):add('RECTANGLEPROFILEDEF','.AREA.','$','$',num(p.width),num(p.depth))
  const solidAt=pipe?add('AXIS2PLACEMENT3D',pt(0,-height/2,0),dir(0,1,0),dir(1,0,0)):add('AXIS2PLACEMENT3D',pt(0,0,-height/2),'$','$')
  const solid=add('EXTRUDEDAREASOLID',section,solidAt,up,num(height))
  const shape=add('SHAPEREPRESENTATION',context,"'Body'","'SweptSolid'",'('+solid+')')
  const rep=add('PRODUCTDEFINITIONSHAPE','$','$','('+shape+')')
  const entity=pipe?'PIPESEGMENT':p.id==='column'?'COLUMN':['beam','channel','brace','angle'].includes(p.id)?'BEAM':p.id==='plate'?'PLATE':'BUILDINGELEMENTPROXY'
  const ref=add(entity,str(componentId(d,p,i)),'$',str(p.label),str(b.name),str(p.id),local,rep,str(d.tag+'-'+(i+1)),'.NOTDEFINED.')
  if(b.material){const material=add('MATERIAL',str(b.material),'$','$');add('RELASSOCIATESMATERIAL',id(5000+i),'$','$','$','('+ref+')',material)}
  props(2000+i*2,ref,'PHS_Part',{Item:b.idx,PartNumber:p.label,Product:product(p.id)?.name||b.name,Description:b.name,ModelCount:b.refs.length,ListedQuantity:b.qty,Unit:'No.',Grade:b.material,
   CatalogueGrade:b.reference?.grade||'',MaterialScope:b.reference?.scope||'',MaterialSource:b.reference?.source||'',MaterialReview:b.reference?.note||'',
   ...(b.reference?.rate?{SpringRate_N_per_mm:b.reference.rate,SpringRateSource:'PHS 2020 p. '+b.reference.ratePage}:{}),Width_mm:p.width,Height_mm:p.height,Depth_mm:p.depth,SupportTag:d.tag,Reference:d.tag+'-'+(i+1)})
  return ref
 })
 aggregate(12,assembly,members)
 return ["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('PHS coordination geometry'),'2;1');","FILE_NAME('PHS.ifc','"+new Date().toISOString().slice(0,19)+"',("+str(d.drawn||'PHS')+"),("+str(d.company||'PHS')+"),'PHS','PHS Engineering','');","FILE_SCHEMA(('"+schema+"'));","ENDSEC;","DATA;",...lines,"ENDSEC;","END-ISO-10303-21;"].join('\n')
}
