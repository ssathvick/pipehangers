import test from 'node:test'
import assert from 'node:assert/strict'
import {strFromU8,unzipSync} from 'fflate'
import {products,engineeringOptions} from '../src/catalog.ts'
import {examples,caesarXml,parsePCF,tableFeed,inputsFromFeed,assessment,pcfTable} from '../src/plantInput.ts'
import {makeDesign,arrangement} from '../src/drawing.ts'
import {components} from '../src/materials.ts'
import {parseTable,importRows,headers} from '../src/register.ts'
import {plantNotes,interfaceReview} from '../src/plantFields.ts'
import {plantPack,geoFeatures,solidsFor} from '../src/plantModel.ts'
import {designSchema} from '../src/schema.ts'
import {prj,geoReady,ifc} from '../src/exchange.ts'
const catalog=new Map([...products,...engineeringOptions].map(p=>[p.id,p]))
const d=()=>({...makeDesign(),uid:crypto.randomUUID()})
const pcf=examples.PCF
const opts={axis:'+Y',force:'Pipe on support',move:'15'}
const feed=mode=>tableFeed(parseTable(examples[mode]),mode)
const link=(text=pcf)=>inputsFromFeed(parsePCF(text)[0],'PCF',d(),opts,false)
const stress=()=>inputsFromFeed(feed('CAESAR II')[0],'CAESAR II',d(),opts,true)
test('PCF position units and nominal bore are independent and remain local',()=>{
 const [row]=parsePCF(pcf)
 assert.equal(row.data.pcfE,'5000');assert.equal(row.data.pcfBearing,'0')
 const x=link(pcf.replace('BORE MM','BORE INCH').replace('CO-ORDS MM','CO-ORDS INCH').replaceAll('3000 100','3000 4'))
 assert.equal(x.s.pcfE,'127000')
 assert.equal(x.s.pcfBore,'4')
 assert.equal(x.s.nb,'100')
 assert.equal(geoReady(x),false)
 assert.equal(x.s.load,'5')
 assert.equal(parsePCF(pcf.replace('BORE MM','BORE KG'))[0].issue.includes('unit'),true)
 assert.throws(()=>link(pcf.replace('4000 3000 100','4000 3000 50')),/bore/)
})
test('missing, duplicate and multi-line PCF references are checked separately',()=>{
 const another=pcf.slice(pcf.indexOf('PIPELINE-REFERENCE')).replace('QA-STEAM-100','P-2')
 const rows=parsePCF(pcf+another)
 assert.equal(rows[1].data.plantLine,'P-2')
 assert.ok(rows.every(x=>x.issue.includes('Duplicate')))
 assert.match(parsePCF(pcf.replace('CO-ORDS 5000 4000 3000 100','CO-ORDS 1 2'))[0].issue,/CO-ORDS/)
 const [h,r]=pcfTable(parsePCF(pcf))
 assert.deepEqual(h,headers)
 assert.equal(r[h.indexOf('DN')],'100')
 assert.equal(importRows([r],h,catalog)[0].design,undefined)
 for(const [key,value] of Object.entries({Figure:'VS',Load:'5',Unit:'kN',Tag:'PH-002',Temperature:'100',Span:'1200',OD:'114.3',Direction:'Up',Travel:'15'}))r[h.indexOf(key)]=value
 const draft=importRows([r],h,catalog)[0].design
 assert.equal(draft.s.plantLine,'QA-STEAM-100')
 assert.equal(draft.s.pcfAxis,'Horizontal')
})
test('placement requires a pipe and a verified horizontal axis, with its original tag and scale',()=>{
 const x=link()
 assert.throws(()=>solidsFor(x,true))
 x.s.pcfRotation='90'
 assert.throws(()=>solidsFor(x,true),/axis/)
 x.s.pcfRotation='0'
 const a=solidsFor(x),b=solidsFor(x,true)
 assert.equal(a.length,components(x).length-1)
 assert.deepEqual(b[0].points[0].map((v,i)=>Math.round(v-a[0].points[0][i])),[5000,4000,3000])
 const inclined=link(pcf.replace('2000 3000','2000 2000').replace('8000 3000','8000 5000'))
 assert.match(inclined.s.pcfAxis,/Inclined/)
 inclined.s.pcfRotation='0';assert.throws(()=>solidsFor(inclined,true))
 const cross=link(pcf+'PIPE\n    END-POINT 2000 4000 3000 100\n    END-POINT 9000 4000 3000 100')
 assert.equal(cross.s.pcfAxis,'Ambiguous junction')
})
test('CAESAR II XML uses restraint reports, signed axes and explicit displacement',()=>{
 const xml='<root><RESTRAINT_SUMMARY_REPORT><nodeRecord><NODE>A01</NODE><LOADCASE>OPE</LOADCASE><FX>0</FX><FY>-5</FY><FZ>0</FZ><FUNITS>kN</FUNITS></nodeRecord></RESTRAINT_SUMMARY_REPORT></root>'
 const [row]=tableFeed(caesarXml(xml),'CAESAR II')
 assert.equal(row.issue,'')
 assert.throws(()=>assessment(row.data,{...opts,move:''}))
 assert.throws(()=>assessment(row.data,{...opts,axis:''}))
 assert.throws(()=>assessment(row.data,{...opts,force:'Support on pipe'}),/uplift/)
 assert.deepEqual(assessment(row.data,opts),{load:'5000',direction:'Up',move:'15'})
 assert.throws(()=>caesarXml('<!DOCTYPE a>'+xml))
 assert.throws(()=>caesarXml('<PIPING><NODE>1</NODE></PIPING>'))
 const computed=inputsFromFeed(row,'CAESAR II',d(),opts,true)
 assert.equal(computed.source.code,'VS2-17-A')
 assert.equal(computed.s.stressCase,'OPE')
})
test('AutoPIPE accepts global vectors, blocks local data, changed tags and different nodes',()=>{
 const [row]=feed('AutoPIPE')
 const design=inputsFromFeed(row,'AutoPIPE',d(),opts,true)
 assert.equal(design.source.code,'VS2-17-A')
 assert.equal(design.s.plantNode,'A01')
 assert.throws(()=>inputsFromFeed(row,'AutoPIPE',stress(),opts,true),/differs/)
 assert.throws(()=>inputsFromFeed(row,'AutoPIPE',{...d(),tag:'B'},opts,true),/identifier/)
 assert.ok(tableFeed(parseTable(examples.AutoPIPE.replaceAll('Global','Local')),'AutoPIPE')[0].issue)
 assert.throws(()=>inputsFromFeed(row,'AutoPIPE',{...d(),custom:components(d())},opts,true),/generated/)
})
test('reversing axes and force convention is explicit, lateral forces and rotations remain held',()=>{
 const [case1,case2]=feed('CAESAR II')
 const r=case1.data
 assert.throws(()=>assessment(case2.data,opts),/uplift/)
 assert.equal(assessment(r,{axis:'-Y',force:'Support on pipe',move:''}).direction,'Down')
 assert.throws(()=>assessment({...r,fZ:'0.0001'},opts),/Combined/)
 assert.throws(()=>assessment({...r,mZ:'10'},opts),/Combined/)
 assert.throws(()=>assessment({...r,dX:'3'},opts),/Horizontal/)
 assert.equal(assessment({...r,dY:'1',moveUnit:'in'},opts).move,'25.4')
 const reevaluated=stress()
 reevaluated.s.load='123'
 assert.ok(interfaceReview(reevaluated).some(x=>x.includes('Reconcile')))
 assert.match(plantNotes(reevaluated).join(' '),/Reconcile/)
})
test('hydraulic conversions are reference only and travel and load do not change',()=>{
 const row=feed('PipelineStudio')[0]
 const value=inputsFromFeed(row,'PipelineStudio',stress(),opts,false)
 assert.equal(value.s.flowKPa,'1500')
 assert.equal(value.s.temp,'100');assert.equal(value.s.flowC,'120')
 assert.equal(value.s.load,'5000');assert.equal(value.s.move,'15')
 assert.equal(designSchema.parse(value).s.flowUnit,'m3/h')
 const bad={...row,data:{...row.data,flowLine:'different'}}
 assert.throws(()=>inputsFromFeed(bad,'PipelineStudio',value,opts,false),/differs/)
 assert.ok(tableFeed(parseTable(examples.PipelineStudio.replace('MPa','Unknown')),'PipelineStudio')[0].issue)
})
test('all WGS 84 UTM zones, hemispheres, datum and source IDs',()=>{
 for(const code of [32601,32660,32701,32760,32644,32756]){
  const x=designSchema.parse({...d(),wkid:code,east:500000,north:code<32700?1000000:9000000,elevation:10,datum:'Example'})
  assert.equal(geoReady(x),true)
  const f=geoFeatures(x).features[0]
  assert.equal(f.geometry.coordinates.length,2)
  assert.ok(Math.abs(f.geometry.coordinates[0]-(code%100*6-183))<1e-8)
  assert.equal(f.geometry.coordinates[1]>0,code<32700)
  assert.ok(ifc(x).includes(f.id))
  assert.ok(prj(x).includes(code<32700?'False_Northing",0.0':'False_Northing",10000000.0'))
 }
 for(const code of [32600,32661,32700,32761,4326])assert.equal(designSchema.safeParse({...d(),wkid:code}).success,false)
 assert.equal(geoReady({...d(),wkid:32644}),false)
})
test('the plant package contains traceable occurrences, a separate design basis and consistent geometry',async()=>{
 const x=inputsFromFeed(feed('CAESAR II')[0],'CAESAR II',link(),opts,true)
 x.s.pcfRotation='0';x.s.plantStandard='Client specification'
 const files=unzipSync(new Uint8Array(await plantPack([x],catalog).arrayBuffer())),folder='001-PH-001/'
 assert.match(strFromU8(files[folder+'local.dxf']),/3DFACE/)
 assert.match(strFromU8(files[folder+'PCF-placed.step']),/FACETED_BREP/)
 assert.match(strFromU8(files[folder+'drawing.ifc']),/Client specification/)
 assert.ok(!files['components.geojson'])
 assert.ok(!files['hydraulic-reference.csv'])
 assert.match(strFromU8(files['stress-return.csv']),/5678/)
 assert.match(strFromU8(files['design-basis.csv']),/Independent engineering review/)
 const metadata=JSON.parse(strFromU8(files[folder+'interface.json']))
 assert.equal(metadata.originInDrawing_mm.type,'Pipe centre')
 assert.equal(metadata.items.filter(b=>b.layer).length,4)
 assert.throws(()=>plantPack([x,x],catalog),/Duplicate/)
 assert.throws(()=>plantPack([x],new Map()),/unpublished/)
})
