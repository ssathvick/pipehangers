import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDesign,part} from '../src/drawing.ts'
import {components,review,reviewReport,bill,checks,workbookData} from '../src/materials.ts'
import {ifc,esri} from '../src/exchange.ts'
import {projectView,viewLabel} from '../src/views.ts'
import {occurrenceUid} from '../src/coordination.ts'
import {designSchema} from '../src/schema.ts'
const d={...makeDesign(),uid:crypto.randomUUID(),grid:'G1',wkid:32644,east:400000,north:1100000,elevation:15,datum:'Test',company:'Test',issue:'2026-12-18',drawing:'TEST-1',drawn:'A',checked:'B',revision:'D1',requirements:'Test briefing',executionPlan:'Test plan'}
test('Drawing controls keep preparer, checker and approval person separate, reject empty fields and invalid calendar dates',()=>{
 assert.match(review(d)[0].findings.join(' '),/approval person/)
 const full=designSchema.parse({...d,approver:'C'})
 assert.deepEqual(review(full)[0].findings,[])
 assert.match(review({...full,issue:'2026-02-30',drawing:' '})[0].findings.join(' '),/drawing number.+calendar/)
 assert.ok(checks({...full,east:10}).some(m=>m.includes('UTM')))
 assert.equal(workbookData([full])[0].data[1][22],'C')
})
test('Occurrence references, modified and additional quantities, grades and stale BOM adjustments',()=>{
 const twin={...d,template:'Trapeze'}
 const row=bill(twin).find(r=>r.label==='VS2-17-A')
 assert.equal(row.refs.length,2)
 const v={...twin,adjustments:{stale:{},[row.key]:{qty:1}},extras:[{code:'',name:'',qty:0,price:0,material:''}]}
 const msg=checks(v).join(' ')
 for(const check of [/quantities differ/,/part numbers/,/whole-piece/,/material or grade/,/size or code/,/additional purchase/])assert.match(msg,check)
 const report=reviewReport(v)
 assert.equal(report.items.find(r=>r.number===row.label).modelCount,2)
 assert.equal(report.items.at(-1).source,'Additional')
 assert.equal(report.items.at(-1).references.length,0)
})
test('Global IDs persist into manual edits and agree across IFC4, IFC4.3 and GIS. Duplicate IDs block export',()=>{
 const original=esri(d).features.map(f=>f.attributes.GlobalIdIFC)
 const custom=components(d).map((p,i)=>({...p,uid:occurrenceUid(d,p,i),material:'Test grade'}))
 custom[0].width=700
 const doc={...d,custom}
 assert.deepEqual(esri(doc).features.map(f=>f.attributes.GlobalIdIFC),original)
 for(const schema of ['IFC4','IFC4X3_ADD2']){
  const data=ifc(doc,schema)
  assert.ok(data.includes("FILE_SCHEMA(('"+schema+"'))"))
  for(const id of original)assert.ok(data.includes(id))
  assert.match(data,/IFCMATERIAL\('Test grade'/)
 }
 custom[1].uid=custom[0].uid
 assert.throws(()=>ifc(doc),/Duplicate IFC/)
 assert.throws(()=>esri(doc),/Duplicate IFC/)
})
test('Projection names, coordinate signs and extents match each view',()=>{
 const p={...part('beam',60,700,80,150,12),z:40}
 assert.equal(viewLabel('Elevation'),'Schematic elevation in millimetres')
 for(const [side,name,expected] of [[true,'Side',[40,60,150,80]],[false,'Plan',[12,-40,700,150]]]){
  assert.equal(viewLabel(name),'Schematic '+name.toLowerCase()+' view in millimetres')
  const [{x,y,width,height}]=projectView([p],side)
  assert.deepEqual([x,y,width,height],expected)
 }
})

