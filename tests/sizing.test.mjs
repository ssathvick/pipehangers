import {test} from 'node:test'
import assert from 'node:assert/strict'
import {products,engineeringOptions} from '../src/catalog.ts'
import {select,defaults} from '../src/selection.ts'
import {accessories,profile,canSize,linkedFigure,resetFigure,holdReason,boxFor} from '../src/accessories.ts'
import {makeDesign,arrangement,nominal,part,linework} from '../src/drawing.ts'
import {bill,review,schedule,components} from '../src/materials.ts'
import {suggested,connect} from '../src/cad.ts'
import {designSchema} from '../src/schema.ts'
import data from '../src/sizing.json' with {type:'json'}
const all=[...products,...engineeringOptions]
const req=(id,extra={})=>({...defaults,...resetFigure(id),load:'1',temp:'100',nb:'100',...extra})
const pick=(id,extra)=>select(10,req(id,extra))
function caseFor(p){
 const {id}=p,d=makeDesign(),mode=linkedFigure(id)?10:p.mode
 const overrides={
 VSF:{type:'F'},VSH:{series:'High load',load:'120',move:'2'},V1:{layout:'Vertical',move:'85'},RSA:{load:'2',length:'200'},SWB:{load:'2',move:'10'},
 ...mode===5&&{[id]:{load:'2',temp:'25',move:'10',dust:id==='SL07DS'?'Yes':'No'}},
 ...mode===6&&{[id]:{temp:'-100',lift:['CGS-B','CGS-D'].includes(id)?'Yes':'No',guide:['CGS-C','CGS-D'].includes(id)?'Yes':'No'}},
 ...mode===3&&{[id]:{clamp:id,load:'1',nb:({PA6:'250',PA7:'300'})[id]||'100'}},
 ...mode===4&&{[id]:{strutClamp:id,load:'1'}}
 }
 let s={...d.s,...overrides[id]}
 if(mode===10){
  const {first:r}=profile(id)
  s={...s,...resetFigure(id),load:'0.5',nb:String(r.nb||100),thread:r.r?String(r.r):'',eyeLength:'500',height:String(r.height||r.adjust?.[0]||500),spanS:'500',strutSize:'RS-1',flange:'100'}
 }
 const m=select(mode,s).find(x=>x.id===id||id==='PCS')
 assert.ok(m,id+' missing match')
 return {...d,mode,s,source:m,od:nominal[s.nb]||+s.nb,insulation:mode===6?+s.insulation:mode===10?+s.lagging:0}
}
test('All 99 listings have an insertion path or an explicit engineering hold',()=>{
 assert.equal(all.length,99)
 assert.equal(new Set(all.map(p=>p.id)).size,99)
 let held=0,fit=0
 for(const p of all){
  if(!canSize(p.id)){
   held++
   assert(holdReason(p.id).length>30)
   assert(suggested(p.id,part('beam',0,50,100,60),makeDesign()).blocked,p.id)
   assert(!pick(p.id).length)
   continue
  }
  const d=caseFor(p),m=d.source
  if(m.fit)fit++
  const gen=arrangement(d)
  assert.equal(gen.match?.code,m.code,p.id)
  for(const custom of [[],gen.parts]){
   const saved=designSchema.parse(JSON.parse(JSON.stringify({...d,custom})))
   const parts=components(saved),b=bill(saved)
   const main=parts.find(q=>q.id===m.id&&q.label.startsWith(m.code))
   assert(main,p.id)
   assert(parts.every(q=>linework(q).flat().every(Number.isFinite)),p.id)
   assert.equal(b.find(v=>v.label===main.label)?.qty,1,p.id)
   if(m.fit)assert.match(b.find(v=>v.label===main.label)?.reference.note,/Capacity on hold/)
   if(['CGS-A','PR1','RWC','PCS-C'].includes(m.id))assert.equal(b.find(v=>v.label===main.label)?.reference.href.split('#page=')[1],String(m.page))
   assert(schedule(saved).some(line=>line.includes(main.label)),p.id)
   assert(b.every(r=>!r.material),p.id)
   assert(!review(saved).flatMap(g=>g.findings).some(s=>s.startsWith('Sizing conflict')),p.id)
   const p2=connect(main,main,'Below')
   assert.equal(bill({...saved,custom:[main,p2]})[0].qty,2,p.id)
  }
 }
 assert.equal(held,21)
 assert.equal(fit,3)
})
test('Every indexed accessory has a reproducible fit or load check and a source page',()=>{
 for(const r of data.rows){
  const s=req(r.id,{variant:r.v,forceAxis:r.v.startsWith('PA17-')?'Transverse':'Vertical',nb:String(r.nb||100),thread:String(r.r||''),spanS:r.refs?String((r.refs.search(/[A-L]/)+1)*250):'500',height:String(r.adjust?.[0]||r.height||500),lagging:String(r.ins||0),flange:'100',eyeLength:'900',strutSize:'RS-'+r.code.split('-')[1]})
  const opts=accessories(s,1)
  const m=opts.find(v=>v.code===r.code||v.code.startsWith(r.code+' · '))
  assert.ok(m,r.code)
  assert.equal(m.page,r.p)
  assert(m.box.every(v=>Number.isFinite(v)&&v>0))
  if(!r.fit)assert(!accessories(s,1e10).length,r.code)
 }
})
test('Holds, connections and table boundaries',()=>{
 assert(!pick('UA6',{thread:'12',flange:'100',load:'5'}).length)
 assert.equal(pick('UA6',{thread:'12',flange:'100',load:'4.9'})[0].code,'UA6-2')
 assert(!pick('UA6',{flange:'255'}).length)
 assert(!pick('UA6').length)
 assert(!pick('RA4').length)
 assert(!pick('RA7',{thread:'12',load:'6'}).length)
 assert(!pick('TB6',{spanS:'321'}).length)
 assert.equal(pick('TB6',{spanS:'500',thread:'12'})[0].code,'TB6M12 · A · S500')
 assert(!pick('PR2',{height:'9999'}).length)
 assert(!pick('PCS-C',{lagging:'40'}).length)
 assert.equal(pick('PCS-C',{lagging:'50'})[0].id,'PCS-C')
 assert(!pick('PA15',{temp:'400'}).length)
 assert(!pick('RWC',{strutSize:'RS-1',load:'4.16'}).length)
 for(const nb of [350,400]){
  const s={...defaults,clamp:'PA7',nb:String(nb),temp:'400',unit:'kgf',load:'720'}
  assert(select(3,s).some(r=>r.code==='PA7-'+nb+'-1-400'))
  assert(!select(3,{...s,load:'721'}).some(r=>r.code==='PA7-'+nb+'-1-400'))
 }
 for(const [nb,key]of [['450','PA7-450-12-490'],['800','PA7-800-9-600']]){
  const find=temp=>select(3,{...defaults,clamp:'PA7',nb,temp:String(temp),load:'1'}).find(r=>r.code===key)
  assert(find(400)?.review)
  for(const t of [0,350,350.01,400.1,490,530,600,601])
   assert.equal(!!find(t),nb==='450'?t<=400:t>350&&t<=600)
 }
 assert(!select(4,{...defaults,strutClamp:'RP5',nb:'600',temp:'570',load:'1'}).some(x=>/RP5-600-[12]-570/.test(x.code)))
 assert(!select(0,{...defaults,load:'160',move:'1'}).some(v=>v.code.includes('-H3-')))
})
test('Cryogenic screens use all 228 bearing cells without extrapolation',()=>{
 assert.equal(Object.keys(data.cryo).length,19)
 for(const [nb,ratings] of Object.entries(data.cryo))ratings.forEach((row,i)=>row.forEach((cap,j)=>{
  const s={...defaults,temp:'-100',nb,density:String([160,240,320][i]),cradle:String(150*(j+1)),load:String(cap)}
  assert.equal(select(6,s)[0]?.page,2,JSON.stringify(s))
  assert.equal(select(6,{...s,load:String(cap+.001)}).length,0)
 }))
 const d=caseFor(products.find(p=>p.id==='CGS-A'))
 assert.match(bill(d)[0].label,/L150/)
 assert.equal(bill({...d,s:{...d.s,load:'99999'}})[0].qty,0)
})
test('Both bearing plates control actual slide envelope and unsupported service is rejected',()=>{
 const d=caseFor(products.find(p=>p.id==='SL07'))
 assert.deepEqual(boxFor(d.source,d.s),[65,15,65])
 assert.equal(bill(d)[0].dimensions,'65 × 15 × 65')
 assert.equal(suggested('SL07',part('beam',0,10,10,10),{...d,s:{...d.s,temp:'27'}}).blocked,true)
})
test('Half-inch DN15 steel uses the printed Nom. 12.5 cells without scaling the loads',()=>{
 for(const [i,row] of data.cryo['12.5'].entries())for(const [j,cap] of row.entries()){
  const s={...defaults,temp:'-100',nb:'15',density:String([160,240,320][i]),cradle:String(150*(j+1)),load:String(cap)}
  assert.equal(select(6,s)[0]?.page,2)
  assert.equal(select(6,{...s,load:String(cap+0.001)}).length,0)
 }
})
