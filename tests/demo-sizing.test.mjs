import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {catalogueExamples} from '../worker/plugin-demo.js'
import {componentTable} from '../src/componentSizing.ts'
import {ratings,nativeRatings,chooseSizes,normal,sizePacket} from '../src/demoSizing.ts'
import excluded from '../src/pipeHolds.json' with {type:'json'}
import holds from '../src/serviceHolds.json' with {type:'json'}
const select=(od,insulation,load,settings={})=>chooseSizes({od,insulation,load},{...normal,...settings})
const keys=r=>r.matches.map(x=>x.key)

test('The isolated catalogue covers only known families, agrees with the native reader and excludes held sizes',()=>{
 const all=new Set(catalogueExamples().map(r=>r.code))
 assert.equal(new Set(ratings.map(r=>r.key)).size,ratings.length)
 assert.equal(new Set(ratings.map(r=>r.id)).size,26)
 for(const r of ratings){
  assert.ok(all.has(r.id))
  assert.ok(!holds[r.key]&&!excluded[r.key])
  assert.ok(r.caps.every(x=>Number.isFinite(x)&&x>=0))
  assert.ok(r.dn>0&&r.od>0&&r.page>0)
 }
 const copy=readFileSync(new URL('../native/geometry/demo-sizes.csv',import.meta.url),'utf8')
 assert.equal(copy.replaceAll('\r',''),nativeRatings()+componentTable())
})
test('Clamp size follows load and temperature, using exact OD and the next published grade',()=>{
 assert.deepEqual(keys(select(114.3,0,5)),['PA2-100-2','PA3-100-2-400'])
 assert.equal(select(114.3,0,7.25).matches[0].key,'PA2-100-2')
 assert.equal(select(114.3,0,7.26).matches[0].key,'PA2-100-3')
 assert.equal(select(114.3,0,5,{temp:351}).matches[0].step,400)
 assert.equal(select(114.3,0,3,{temp:401}).matches[0].key,'PA3-100-0-490')
 for(const f of [[114.31,0,5],[114.3,0,250],[114.3,0,0],[114.3,0,-1],[114.3,0,Infinity],[114.3,0,5,{temp:601}],[114.3,0,5,{temp:NaN}],[114.3,0,5,{duty:'saddle'}]])assert.equal(select(...f).matches.length,0)
})
test('Insulation is never rounded to another series. The lower kgf/kN limit governs.',()=>{
 const r=select(219.1,50,10.66)
 assert.deepEqual(keys(r),['PCS C-200'])
 assert.equal(r.matches[0].installed,52)
 assert.equal(r.matches[0].limit,10.6696352)
 assert.deepEqual(keys(select(219.1,50,10.67)),[])
 assert.deepEqual(keys(select(219.1,52,8)),[])
 assert.deepEqual(keys(select(219.1,52,8,{listed:true})),['PCS C-200'])
 assert.deepEqual(keys(select(219.1,50,8,{duty:'suspension'})),[])
 assert.deepEqual(keys(select(219.1,50,8,{temp:40})),[])
 assert.match(select(60.3,25,1).reason,/PCS A-50/)
 assert.match(select(141.3,0,1,{duty:'clevis'}).reason,/PA10-125/)
})
test('Specific duties keep geometry holds, mating roller limits, steel cross-references and cryogenic density',()=>{
 assert.deepEqual(keys(select(219.1,0,5,{duty:'stand'})),['PR3-200','PR2-200'])
 assert.deepEqual(keys(select(219.1,0,5.89,{duty:'stand'})),['PR3-200'])
 assert.ok(!keys(select(114.3,0,1,{duty:'stand'})).includes('PR2-100'))
 assert.deepEqual(keys(select(1066.8,0,45,{duty:'stand'})),['PR3-1050'])
 assert.deepEqual(keys(select(1219.2,0,45,{duty:'roller'})),['PR1-1200'])
 assert.deepEqual(keys(select(1067,0,45,{duty:'stand'})),[])
 assert.deepEqual(keys(select(168.3,0,2,{duty:'riser'})),['PA6-150-0-400'])
 assert.deepEqual(keys(select(219.1,80,20,{duty:'CGS-A',temp:-120})),['CGS-A DN200 L300 D240'])
 assert.deepEqual(keys(select(219.1,80,20,{duty:'CGS-D',density:320})),['CGS-D DN200 L150 D320'])
})
test('Screening builds separate demonstration inputs without altering catalogue samples or granting approval',()=>{
 const samples=catalogueExamples(),before=structuredClone(samples),fit={od:114.3,load:5,insulation:0}
 for(const r of chooseSizes(fit,normal).matches){
  const packet=sizePacket(samples.find(s=>s.code===r.id),fit,normal,r)
  assert.equal(packet.project,'PHS-PICK-V1')
  assert.equal(packet.size,r.key)
  assert.equal(packet.parts[0].label,'Demo '+r.key)
  assert.ok(!packet.parts.some(p=>p.approvedSchedule))
  assert.ok(!packet.parts.some(p=>p.price))
 }
 assert.deepEqual(before,samples)
})
