import assert from 'node:assert/strict'
import {test} from 'node:test'
import {makeDesign,part,arrangement} from '../src/drawing.ts'
import {checks,reviewReport,schedule,workbookData,consolidate,bill} from '../src/materials.ts'
import {geometry,drawingEntities,suggested,connect,snapTo} from '../src/cad.ts'
import {autoLisp} from '../src/autocad.ts'
import {products} from '../src/catalog.ts'
import {pdfSheet} from '../src/sheets.ts'
import {governingLoad} from '../src/cadReview.ts'

const base=makeDesign(),d={...base,custom:arrangement(base).parts}
test('Manual assembly warns on stale size and preserves the old parts for review',()=>{
 assert.equal(governingLoad(d,d.custom),5678)
 assert.ok(!checks(d).some(x=>x.includes('conflict')))
 const changed={...d,s:{...d.s,load:'19'}}
 for(const field of [reviewReport(changed),workbookData([changed])[2],drawingEntities(changed)]){
  assert.match(JSON.stringify(field),/Sizing conflict/)
 }
 assert.equal(changed.custom[1].label,'VS2-17-A')
 assert.match(checks({...d,s:{...d.s,series:'High load'}}).join('\n'),/Sizing conflict/)
 assert.match(checks({...d,s:{...d.s,type:'F'}}).join('\n'),/Sizing conflict/)
 assert.match(checks({...d,insulation:25}).join('\n'),/PA2-100-2/)
 assert.match(checks({...d,od:150}).join('\n'),/diameter differs/)
 assert.match(checks({...d,mode:1}).join('\n'),/Sizing conflict/)
 assert.match(checks({...d,custom:[{...d.custom[1],id:'VSH',label:'VS1-H3-A'}]}).join('\n'),/H3 rates conflict/)
})
test('Ancillaries inherit an eligible rod, disallow an undersized connection, snap in the same plane',()=>{
 const spring=d.custom[1],rod=suggested('RA2',spring,d).value
 assert.equal(rod.label,'RA2M16')
 assert.equal(suggested('PA2',rod,d).value.label,'PA2-100-2')
 assert.match(suggested('RA4',rod,{...d,s:{...d.s,load:'300'}}).value.label,/unsized/)
 const bar=part('beam',0,60,70,100,13)
 const loc=connect(bar,rod,'Below')
 assert.deepEqual(snapTo([bar,rod],1,loc.x+2,loc.y+1),{x:loc.x,y:loc.y})
 assert.notDeepEqual(snapTo([{...bar,z:16},rod],1,loc.x+2,loc.y+1),{x:loc.x,y:loc.y})
})
test('Every catalog family renders finite CAD geometry and appears in the BOM',()=>{
 assert.equal(products.length,70)
 for(const p of products){
  const v=suggested(p.id,d.custom[0],d).value
  const manual={...d,custom:[v]}
  assert.equal(bill(manual)[0].qty,1)
  assert.ok(geometry(manual,false).some(e=>e.type==='LINE'&&e.layer===p.id),p.id)
  assert.doesNotMatch(drawingEntities(manual),/NaN|undefined|Infinity/,p.id)
 }
})
test('R2000 ownership, layer definitions, text, callout spacing, AutoLISP quoting and quantity',()=>{
 const demo={...d,company:'A") (oops) ("',notes:'Ø pipe'}
 const s=drawingEntities(demo)
 assert.match(s,/AcDbLayerTableRecord/)
 assert.ok(s.includes('330\r\n17\r\n100\r\nAcDbEntity\r\n8\r\nbeam\r\n100\r\nAcDbLine'))
 assert.ok(s.includes('100\r\nAcDbText'))
 const entities=geometry(demo),tags=entities.filter(e=>e.layer==='ITEMS')
 assert.ok(Math.abs(tags[3].y-tags[4].y)>tags[3].h)
 const script=autoLisp(demo)
 assert.equal(script.split('\r\n').filter(l=>l.startsWith('  ("PHS-')).length,entities.length)
 assert.doesNotMatch(script.replace(/"(?:\\.|[^"\\])*"/g,''),/oops/)
 assert.match(script,/c:PHSFRAME/)
 assert.match(script,/c:PHSCOPY/)
 assert.match(script,/c:PHSINSERT/)
 assert.match(script,/INSUNITS/)
 assert.match(s,/\\U\+00D8/)
})
test('A4 preview matches drawing pages, review status and parts list. Combined bill matches Excel.',()=>{
 const pages=[],pdf=pdfSheet({...d,grid:'B-4',orientation:'90'},pages)
 assert.equal(pages.length,pdf.getNumberOfPages())
 for(const sheet of pages)assert.ok(sheet.some(x=>x.caption==='NOT FOR FABRICATION'))
 assert.ok(pages[0].some(x=>x.caption?.includes('PLAN · B-4')))
 assert.ok(pages.some(a=>a.some(x=>x.caption?.includes('PARTS LIST'))))
 const records=[d,{...d,tag:'PH-002'}],rows=consolidate(records.flatMap((r,i)=>schedule(r).slice(i?1:0)))
 assert.equal(rows[1][4],2)
 assert.deepEqual(workbookData(records)[1].data.slice(1),rows.slice(1))
})
