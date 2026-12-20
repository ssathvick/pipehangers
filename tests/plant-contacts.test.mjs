import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {products,engineeringOptions} from '../src/catalog.ts'
import {makeDesign,arrangement,part} from '../src/drawing.ts'
import {designSchema} from '../src/schema.ts'
import {mappedParts} from '../src/linked.ts'
import {select} from '../src/selection.ts'
import {resetFigure} from '../src/accessories.ts'
import {connectionHold,referenceFor} from '../src/pipeDatum.ts'
import {decodeBodies,placedBody} from '../src/plantBodies.ts'
import {Box3,Vector3} from 'three'
import {solidsFor} from '../src/plantModel.ts'
const library=JSON.parse(read('native/geometry/preview.json'))
const audit=JSON.parse(read('native/geometry/contacts.json'))
const readRows=file=>read('native/geometry/'+file+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(','))
test('All 99 product identities have geometry and current contact source hashes',()=>{
 const all=[...products,...engineeringOptions].map(x=>x.id).sort()
 assert.deepEqual(Object.keys(library.products).sort(),all)
 const names=Object.keys(JSON.parse(read('native/geometry/library.json')))
 assert.equal(gunzipSync(read('native/geometry/library.bin.gz')).readUInt16LE(6),names.length)
 assert.deepEqual([...names.filter(k=>k!=='BOLT'),'PA2','PA3'].sort(),all)
 for(const [name,sha] of Object.entries(audit.books))assert.equal(createHash('sha256').update(read('public/catalogues/'+name)).digest('hex'),sha)
 assert.equal(Object.values(library.products).reduce((n,p)=>n+p.checked,0),4941)
})
test('Draw and CAD use the same catalogue records, reference axes, pipe identities and dimensions as Plant Link',()=>{
 const cases=[],matches=new Map()
 const web=decodeBodies(read('public/geometry/plant-05.bin'))
 if(process.env.PHS_TEST_DIST)assert.ok(read('public/geometry/plant-05.bin').equals(read('dist/client/geometry/plant-05.bin')))
 const rows=[...readRows('contacts'),...readRows('clamps').map(([code,nb,page,od,a,b,c,d,e])=>[code.split('-')[0],code,page,nb,od,a,b,c,d,e])]
 for(const [id,code,page,nb,od,a,b,c,d,e,f] of rows){
  const design={...makeDesign(),od:+od,uid:randomUUID(),mode:id.startsWith('R')?4:['PA8','PA22','PA20','PCL'].includes(id)?10:3}
  const variant=code.split('-')[0]
  design.s={...design.s,...resetFigure(id,variant),variant,nb,clamp:id,strutClamp:id,temp:'25',unit:'N',load:'1',riserBand:e,rodCentres:f||''}
  const key=variant+':'+nb
  if(!matches.has(key))matches.set(key,new Map(select(design.mode,design.s).map(m=>[m.code,m])))
  const selected=matches.get(key).get(code)
  assert.ok(selected,code+' missing in selection')
  design.source=selected
  const p=library.samples.includes(code)?arrangement(design).parts[0]:part(id,0,...(selected.box||[100,100,100]),0,code)
  assert.equal(p.label,code)
  let route=referenceFor(p,design,[p])
  if(['PA7','PA20','PCL'].includes(id)){
   assert.ok(route?.check,code)
   assert.throws(()=>route.apply(),/Confirm the project/)
   assert.throws(()=>referenceFor({...p,x:p.x+1},design,[{...p,x:p.x+1}],route.token).apply(),/Confirm the project/)
   route=referenceFor(p,design,[p],route.token)
  }
  assert.ok(route&&!route.issue,code+' '+route?.issue)
  design.custom=route.apply()
  const [item,pipe]=design.custom
  const render=web.models[code]
  assert.equal(render.id,item.id)
  if(library.samples.includes(code)){
   const body=placedBody(item,web)
   assert.ok(body?.children.length>1,code)
   assert.ok(Math.abs(body.position.y+pipe.y)<0.00001)
   const size=new Box3().setFromObject(body,true).getSize(new Vector3())
   assert.ok(size.toArray().every(x=>Number.isFinite(x)&&x>0))
   if(route.vertical){
    const larger=placedBody({...item,width:render.max[0],height:render.max[1]},web)
    const next=new Box3().setFromObject(larger,true).getSize(new Vector3())
    assert.ok(next.x>size.x&&next.y>=size.y)
    assert.ok(Math.abs(next.z-size.z)<.001)
   }
  }
  assert.equal(pipe.width,+od)
  assert.equal(route.vertical,['PA4','PA6','PA7'].includes(id))
  if(route.vertical){assert.equal(item.width,+f);assert.equal(item.height,+e);assert.equal(pipe.depth,+od)}
  else assert.equal(pipe.height,+od)
  assert.equal(referenceFor(item,design,design.custom),undefined)
  const cloud=mappedParts(design)
  cases.push(cloud)
  if(library.samples.includes(code)){
    assert.ok(designSchema.safeParse(design).success,code)
    assert.equal(cloud[1].id,'pipe')
    if(route.vertical)assert.throws(()=>solidsFor(design,true),/vertical/)
    assert.equal(mappedParts({...design,insulation:12})[1].insulated,true)
  }
 }
 assert.equal(cases.length,4941)
 if(process.env.PHS_SIM_FIXTURES)writeFileSync(process.env.PHS_SIM_FIXTURES,JSON.stringify(cases))
})
test('No invented contact for a held, non-grip, rotated, insulated or incomplete configuration',()=>{
 assert.equal(Object.keys(audit.held).length,105)
 for(const [key,value] of Object.entries(audit.held))assert.equal(connectionHold(key),value)
 assert.equal(connectionHold('PA8-150'),undefined)
 assert.match(connectionHold('PS4-100-3-400'),/Base dimensions/)
 const d=makeDesign()
 const seat=code=>part(code.split('-')[0],0,100,100,100,0,code)
 for(const code of [...Object.keys(audit.held),'PA9-100','PS1-100-3-400','RA1M08','PBH-100']){
  const p=seat(code);assert.equal(referenceFor(p,d,[p]),undefined,code)
 }
 const p=seat('PA4-100-0-400')
 assert.throws(()=>referenceFor(p,d,[p]).apply(),/dimensions/)
 d.s.rodCentres='300';d.s.riserBand='60'
 for(const change of [{od:100},{insulation:1}])assert.ok(referenceFor(p,{...d,...change},[p]).issue)
 p.angle=90;assert.ok(referenceFor(p,d,[p]).issue)
 d.s.temp='150'
 assert.ok(referenceFor(seat('PA10-100'),d,[p]).issue)
})
