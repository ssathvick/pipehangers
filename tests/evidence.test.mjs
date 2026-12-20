import test from 'node:test'
import assert from 'node:assert/strict'
import {arrangement,makeDesign,refreshSelection} from '../src/drawing.ts'
import {bill,checks,reviewReport,schedule} from '../src/materials.ts'
import {evidence} from '../src/provenance.ts'
import {select,springRow,rates,min,max} from '../src/selection.ts'
import {suggested} from '../src/cad.ts'
import {ifc} from '../src/exchange.ts'

test('All 166 VS rows obey PHS selection restrictions for suspension and base mount',()=>{
 const d=makeDesign()
 let eligible=0,restricted=0,hold=0
 rates.forEach((r,i)=>r.forEach((value,j)=>{
  const blocked=(i>=3&&j<15)||j===31
  if(j===31)hold++
  else if(blocked)restricted++
  else eligible++
  for(const type of ['A','F']){
   const range='VS'+(i+1)
   const code=range+'-'+(j<29?j+1:'H'+(j-28))+'-'+type
   const row=springRow(code)
   assert.equal(row.rate,blocked?undefined:value)
   assert.equal(row.page,j<29?10:22)
   const matches=select(0,{...d.s,type,unit:'N',load:String((min[j]+max[j])/2),move:'0',range})
   const match=matches.find(m=>m.code===code)
   assert.equal(!!match,!blocked,code)
   if(match)assert.deepEqual([match.book,match.page],['B',row.page])
  }
 }))
 assert.deepEqual([eligible,restricted,hold],[133,30,3])
 for(const code of ['VS3-30-A','VS4-H1-A','VS3-H4-E','VS1-17-G','VS2-17-A?'])assert.equal(springRow(code),undefined)
})
test('Old selections refresh only matching codes and unresolved choices stay on hold',()=>{
 const d=makeDesign()
 const original={...select(0,d.s)[0],book:'V',page:7,note:'old footer'}
 const sample=refreshSelection({...d,source:original})
 assert.deepEqual([original.book,sample.source.book,sample.source.page,sample.source.note],['V','B',10,''])
 assert.equal(springRow(sample.source.code).rate,(7117-3953)/70)
 assert.equal(Math.round(4.61*9.80665*10)/10,45.2)
 assert.match(sample.source.details.join(' '),/13.56%.*5,678 N.*261 mm.*M16/)
 for(const code of ['VS4-10-A','VS2-H3-A']){
  const saved={...d,source:{...original,code,id:code.includes('H')?'VSH':'VS'}}
  const a=arrangement(saved)
  assert.equal(a.match.code,code)
  assert.equal(a.match.review,true)
  assert.deepEqual(a.match.details,[])
  assert.equal(bill(saved)[1].reference.rate,undefined)
  const manual={...d,custom:a.parts}
  assert.match(checks(manual).join(' '),/restricts|conflict/)
 }
})
test('PHS grade options never replace a supplied project material or create false IFC associations',()=>{
 const d={...makeDesign(),uid:crypto.randomUUID()}
 const rows=bill(d)
 assert.deepEqual(rows.map(b=>b.reference.grade),['','','IS 2062 E250 Gr BR','IS 2062 E250 Gr BR',''])
 assert.equal(rows[2].material,'')
 assert.equal(rows[3].reference.scope,'Clamp plate')
 assert.match(rows[0].reference.note,/Gr A.*BR/)
 assert.match(rows[1].reference.note,/vendor/)
 assert.match(rows[4].reference.note,/client/)
 assert.doesNotMatch(ifc(d),/=IFCMATERIAL\(/)
 const changed={...d,adjustments:{[rows[2].key]:{material:'Customer steel'}}}
 assert.equal(schedule(changed)[3][9],'Customer steel')
 assert.equal(schedule(changed)[3][28],rows[2].reference.grade)
 assert.match(ifc(changed),/=IFCMATERIAL\('Customer steel'/)
 assert.equal(reviewReport(changed).items[1].reference.rate,45.2)
 assert.equal(evidence('RA2','RA3M16','100').grade,rows[2].reference.grade)
 for(const args of [['PA2','PA2-100-2','351'],['PA2','PA2-100-2',''],['PA3','PA3-100-0-490','300'],['PA2','PA2-100-99','100'],['rod','RA2M17','100'],['RA8','RA8M16','100'],['UA3','UA3M08','100'],['RY3','RY3-15-1-400','100']])
  assert(!evidence(...args)?.grade)
})
test('Rod size follows connection X and capacity. Unsupported fittings stay unsized',()=>{
 const d=makeDesign()
 const light={...d,s:{...d.s,load:'0.05',move:'0'}}
 const a=arrangement(light)
 assert.equal(a.parts[2].label,'RA2M12')
 assert.equal(suggested('rod',a.parts[1],light).value.thread,12)
 assert.equal(springRow('VS3-H7-A').thread,100)
 assert.equal(springRow('VS1-23-C').thread,36)
 assert.equal(springRow('VS2-17-F').thread,undefined)
 assert.equal(select(7,{...d.s,load:'275.81'})[0].code,'RA2M90')
 assert.equal(select(7,{...d.s,load:'652.4'})[0].code,'RA2M120')
 assert.equal(select(7,{...d.s,load:'652.41'}).length,0)
 assert.match(suggested('UA3',{...a.parts[1],label:'VS1-H4-A'},d).value.label,/unsized/)
})

