import assert from 'node:assert/strict'
import {test} from 'node:test'
import {makeDesign,part} from '../src/drawing.ts'
import {geoReady,locationOf,ifc,esri,prj} from '../src/exchange.ts'
import {bill,workbookData,components,checks} from '../src/materials.ts'
import {drawingEntities,suggested,connect,joint} from '../src/cad.ts'
import {pdfSheet} from '../src/sheets.ts'
import {designSchema} from '../src/schema.ts'
import xlsx from 'write-excel-file/node'
import {writeFileSync} from 'node:fs'
const d={...makeDesign(),client:'Plant engineer',company:'Owner',uid:crypto.randomUUID(),wkid:32644,east:400000,north:1100000,elevation:15,datum:'Project datum',orientation:'90',revision:'P01',drawing:'D-001',hydro:12,offset:130,marks:[{kind:'Dimension',text:'',x:0,y:0,u:80,v:100}]}
test('Draw templates, manual geometry, connected part sizing, dimensions and matching part references',()=>{
 const twin={...d,template:'Trapeze'}
 assert.equal(components(twin).length,7)
 assert.equal(bill(twin).find(b=>b.label==='VS2-17-A').qty,2)
 const rod=components(d)[2]
 const fitting=suggested('RA4',rod,d).value
 assert.equal(fitting.thread,16)
 const b=connect(rod,fitting,'Below')
 assert.deepEqual(joint(b,-1,'y'),joint(rod,1,'y'))
 assert.ok(components({...d,template:'Rigid rod'}).some(p=>p.id==='UA1'))
 assert.ok(designSchema.safeParse({...d,custom:[b]}).success)
 assert.ok(checks(d).find(x=>x.includes('4°')))
 assert.ok(checks(d).find(x=>x.includes('Hydrotest')))
 assert.ok(drawingEntities(d).includes('\r\n8\r\nFRAME\r\n'))
 assert.ok(!drawingEntities(d,false).includes('\r\n8\r\nFRAME\r\n'))
})
test('Survey controls, stable component references, units and rotation in Esri and IFC',()=>{
 assert.equal(geoReady(makeDesign()),false)
 assert.throws(()=>esri({...d,north:undefined}))
 assert.deepEqual(locationOf(d,part('beam',2000,20,20,20,1000)),{x:400000,y:1100001,z:13})
 const gis=esri(d),model=ifc(d)
 assert.ok(prj(d).includes('44N'))
 assert.equal(gis.spatialReference.wkid,32644)
 assert.equal(gis.hasZ,true)
 assert.equal(gis.features.length,components(d).length)
 for(const v of gis.features)assert.ok(model.includes(v.attributes.GlobalIdIFC))
 assert.ok(model.includes('IFCMAPCONVERSION'))
 assert.ok(!ifc({...d,wkid:undefined}).includes('IFCMAPCONVERSION'))
})
test('Excel workbook collates quantities and prices. Vector A4 includes drawing and schedule.',async()=>{
 const key=bill(d)[0].key
 const priced={...d,adjustments:{[key]:{material:'Steel',price:35,qty:4}}}
 const sheets=workbookData([priced,priced])
 assert.equal(sheets[1].data[1][4],8)
 assert.equal(sheets[1].data.at(-1).at(-1),280)
 const book=await xlsx(sheets).toBuffer()
 assert.equal(book.subarray(0,2).toString(),'PK')
 const pdf=pdfSheet(priced)
 assert.ok(pdf.getNumberOfPages()>=2)
 if(process.env.PHS_SAMPLE_DIR){
  const dir=process.env.PHS_SAMPLE_DIR
  for(const [ext,s] of Object.entries({xlsx:book,pdf:Buffer.from(pdf.output('arraybuffer')),ifc:ifc(priced),json:JSON.stringify(esri(priced)),dxf:drawingEntities(priced)}))writeFileSync(dir+'/test.'+ext,s)
 }
})
