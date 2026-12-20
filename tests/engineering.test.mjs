import {test} from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync,strFromU8} from 'fflate'
import {products,engineeringOptions} from '../src/catalog.ts'
import {makeDesign,arrangement,part} from '../src/drawing.ts'
import {components,bill,schedule,consolidate,unitWeight,reviewReport} from '../src/materials.ts'
import {select,loadN} from '../src/selection.ts'
import {coldChoices,checkCases,projectOptions,applyOptions} from '../src/engineering.ts'
import {headers,template,importRows,parseTable,toCSV,register,restoreSet,adjustments,transferIssue,fieldName} from '../src/register.ts'
import {packDrawings,backup,packet,revise} from '../src/sets.ts'
import {modelFile} from '../src/transfer.ts'
import {designSchema} from '../src/schema.ts'
const catalog=new Map([...products,...engineeringOptions].map(p=>[p.id,p]))
const sample=()=>importRows(template.slice(1),headers,catalog).map(r=>r.design)
const withChanges=(changes={})=>headers.map((k,i)=>String(changes[k]??template[1][i]??''))
const run=changes=>importRows([withChanges(changes)],headers,catalog)[0]
test('cold to operating load, up and down, excludes blocked and invalid springs',()=>{
 const {s}=makeDesign()
 for(const [direction,cold] of [['Up','5.678'],['Down','4.322']]){
  const rows=coldChoices({...s,direction},cold,'kN')
  const choice=rows.find(v=>v.match.code==='VS2-17-A')
  assert.equal(choice.hot,5000)
  assert.equal(loadN(choice.s),5000)
 }
 assert.deepEqual(coldChoices(s,'-5','N'),[])
 assert.ok(!coldChoices({...s,move:'1'},'150','kN').some(r=>r.match.code.includes('-H3-')))
 assert.ok(!coldChoices({...s,range:'VS5',move:'1'},'1','kN').length)
})
test('load and travel reserves screen capacity without rewriting nominal loads',()=>{
 const {s}=makeDesign()
 const viable=x=>select(0,{...s,...x}).find(x=>x.code==='VS2-17-A')
 assert.ok(viable({reserveLoad:'25'}))
 assert.ok(!viable({reserveLoad:'30'}))
 assert.ok(!viable({reserveTravel:'100'}))
 assert.ok(!viable({maxTravel:'14'}))
 assert.ok(viable({maxTravel:'15'}))
 assert.deepEqual(select(0,{...s,reserveTravel:'-1'}),[])
 assert.match(select(1,{...s,reserveTravel:'100'})[0].details.join(' '),/Required row 60 mm/)
 const d=run({Fitting_reserve:'100'}).design
 assert.match(arrangement(d).warnings.join(' '),/11356 N/)
 assert.equal(loadN(d.s),5000)
})
test('schedule import checks exact size, axes, publication, metric and imperial units',()=>{
 assert.deepEqual(sample().map(d=>d.source.code),['VS2-17-A','CC-9','RS-3'])
 const d=run({Unit:'lbf',Load:5000/4.4482216152605,Length_unit:'in',Travel:15/25.4,Span:1200/25.4,OD:4.5,Temp_unit:'F',Temperature:'212',Size:'VS2-17-A'}).design
 assert.equal(d.od,114.3);assert.equal(d.s.move,'15');assert.equal(d.s.temp,'100');assert.equal(d.span,1200)
 for(const c of [{Unit:'ton'},{Size:'VS1-H3-A'},{Figure:'HS'},{Figure:'Unknown'},{Direction:''},{Temperature:''},{Load:'-1'},{Angle_limit:'0'},{Fitting_reserve:'101'},{OD:''}])assert.equal(run(c).design,undefined)
 const limited=new Map(catalog);limited.delete('VS')
 assert.equal(importRows([template[1]],headers,limited)[0].design,undefined)
 assert.equal(fieldName('Operating load'),'Load')
 assert.equal(fieldName('Movement'),'Travel')
})
test('mixed schedule, tag collision, mapping and CSV safety',()=>{
 const results=importRows([withChanges(),withChanges({Tag:'qa-001'}),withChanges({Tag:'Other',Figure:'HS'}),withChanges({System:'Other'})],headers,catalog)
 assert.deepEqual(results.map(r=>!!r.design),[false,false,false,true])
 assert.match(results[0].issue,/Duplicate/)
 assert.throws(()=>importRows([template[1]],[...headers,'Tag'],catalog))
 assert.throws(()=>importRows(Array(101).fill(template[1]),headers,catalog))
 const csv=toCSV([headers,withChanges({Client:'PHS, one',Notes:'=1+1',Offset:'-30'})])
 const [h,row]=parseTable(csv)
 assert.equal(row[h.indexOf('Client')],'PHS, one')
 assert.equal(row[h.indexOf('Notes')],"'=1+1")
 assert.equal(row[h.indexOf('Offset')],'-30')
})
test('batch revisions and settings preserve originals and identity',()=>{
 const ds=sample(),v=revise(ds[0],{title:'Example',watermark:'CHECK',coating:'Requested'},'-A')
 assert.equal(ds[0].tag,'QA-001');assert.equal(v.tag,'QA-001-A')
 assert.equal(v.uid,ds[0].uid);assert.ok(v.uid)
 assert.equal(restoreSet(backup([v,...ds]),catalog).filter(r=>r.design).length,4)
 assert.equal(revise(v,{watermark:'-'},'').s.watermark,'')
 const settings=projectOptions(v)
 assert.equal(settings.settings.load,undefined)
 assert.equal(applyOptions(ds[1],settings).s.watermark,'CHECK')
 assert.throws(()=>applyOptions(ds[1],{...settings,settings:{...settings.settings,reserveLoad:'101'}}))
 assert.equal(register(ds).length,4)
})
test('catalog weights have exact code, source and length, manual masses stay separate',()=>{
 const [d,,rs]=sample()
 assert.equal(unitWeight(part('RS',0,2000,1,1,0,'RS-3')).kg,9.5)
 assert.equal(unitWeight(part('RS',0,1800,1,1,0,'RS-3')),undefined)
 assert.equal(unitWeight(part('RY3',0,1,1,1,0,'RY3-100-1-400')).kg,1.9)
 assert.equal(unitWeight(part('RY4',0,1,1,1,0,'RY3-100-1-400')),undefined)
 const line=bill(rs).find(r=>r.label.startsWith('RWC'))
 assert.equal(line.mass,.41);assert.equal(line.qty,2)
 const clamp=bill(d).find(b=>b.weight);assert.ok(clamp.mass>0)
 const copy=designSchema.parse({...d,adjustments:{[clamp.key]:{mass:10,qty:2}}})
 assert.equal(bill(copy)[clamp.idx-1].mass,10)
 const rows=schedule(copy),row=rows[clamp.idx]
 assert.deepEqual(row.slice(34),[10,20,'Project entry'])
 const combined=consolidate([...rows,...rows.slice(1)]).find(r=>r[0]===clamp.label)
 assert.equal(combined[15],40);assert.equal(combined[16],'Project entry')
 assert.equal(loadN(copy.s),5000)
})
test('adjustments show installed variable rate, hydro hold, known weights and no invented constant rate',()=>{
 const rows=sample();const d=rows[0]
 d.s.motionX='400';d.s.angularLimit='3';d.s.extraLoad='10';d.hydro=12
 const report=checkCases(d,components(d)).join('\n')
 assert.match(report,/Exceeds 3 deg/);assert.match(report,/Outside spring selection/);assert.match(report,/independent approval/)
 assert.deepEqual(reviewReport(d).cases,checkCases(d,components(d)))
 const list=adjustments(rows)
 assert.equal(list.length,3);assert.deepEqual(list[1].slice(9,12),[5678,45.2,13.56]);assert.equal(list[2][10],'')
 const manual={...d,custom:components(d)}
 assert.equal(adjustments([manual])[1][9],'')
})
test('on-hold, changed, withdrawn and invalid legacy springs cannot enter transfers',()=>{
 const d=sample()[0]
 assert.equal(transferIssue(d,catalog),'')
 assert.ok(transferIssue({...d,s:{...d.s,load:'1'}},catalog))
 for(const label of ['VS1-H3-A','VS5-12-A','unsized','VS1-X']){
  const manual={...d,custom:[part(label.includes('H3')?'VSH':'VS',0,10,10,10,0,label)]}
  assert.ok(transferIssue(manual,catalog))
 }
})
test('input survey, tare, trapeze, sliding friction and rigid tolerance are explicit project conditions',()=>{
 const tr=run({Arrangement:'Trapeze',Spacing:'950',Tare_kg:'10',North:'0',Easting_m:450000,Northing_m:1200000,Elevation_m:10,EPSG:32644,Datum:'Project benchmark'}).design
 assert.equal(tr.wkid,32644)
 assert.equal(tr.template,'Trapeze');assert.equal(adjustments([tr]).length,3)
 assert.equal(loadN(tr.s),5098.0665)
 assert.match(checkCases(tr,components(tr)).join(' '),/project tare/)
 assert.equal(run({Tare_kg:'-1'}).design,undefined)
 assert.equal(run({Easting_m:'230000'}).design,undefined)
 const slide=run({Figure:'SL07',Temperature:25,Friction:0.07,Travel:10}).design
 assert.match(checkCases(slide,components(slide)).join(' '),/350 N sliding force/)
 const rs=run({Figure:'RS',Length:2000,Install_reserve:'5'}).design
 assert.match(rs.source.details[0],/3 m chart length/)
 assert.equal(run({Figure:'RS',Length:2000,Install_reserve:'2100'}).design,undefined)
})
test('drawing packet, project ZIP, watermark, editable backup and IFC files',async()=>{
 const set=sample()
 set[0].s.watermark='CHECK ONLY'
 const files=unzipSync(new Uint8Array(await packDrawings(set).arrayBuffer()))
 assert.equal(Object.keys(files).length,17)
 assert.match(strFromU8(files['001-QA-001.dxf']),/PHS_WATERMARK/)
 assert.match(strFromU8(files['001-QA-001.ifc']),/IFCPROJECT/)
 assert.equal(parseTable(strFromU8(files['hanger-adjustments.csv'])).length,3)
 assert.ok(packet(set).getNumberOfPages()>=3)
 assert.equal(restoreSet(strFromU8(files['drawing-set.phs.json']),catalog)[0].design.s.watermark,'CHECK ONLY')
})
test('solid STEP, surface STEP, OBJ and binary STL have expected topology',async()=>{
 const parts=[{...part('plate',20,20,30,40,10,'P1'),angle:30,z:-25}]
 const text=async k=>(await modelFile(parts,'Test',k)).text()
 assert.match(await text('STEP'),/FACETED_BREP/)
 assert.match(await text('Surface STEP'),/SHELL_BASED_SURFACE_MODEL/)
 assert.equal(((await text('OBJ')).match(/^f /gm)||[]).length,12)
 const stl=await modelFile(parts,'Test','STL')
 assert.equal(new DataView(await stl.arrayBuffer()).getUint32(80,true),12)
})
