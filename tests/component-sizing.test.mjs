import assert from 'node:assert/strict'
import {test} from 'node:test'
import {parts,partDefaults,topics,byTopic} from '../src/componentSizing.ts'
import {ratings,chooseSizes,normal,sourceFor} from '../src/demoSizing.ts'
import {catalogueExamples} from '../worker/plugin-demo.js'
const check=(duty,load,factors={},od=114.3,insulation=0,temp=20,down=false)=>chooseSizes({load,od,insulation},{...normal,duty,temp,down,factors:{...partDefaults(duty),...factors}}).matches
test('Only distinct catalogue families and reference rows enter component selection',()=>{
 const known=new Set(catalogueExamples().map(x=>x.code))
 assert.equal(new Set(parts.map(x=>x.id)).size,50)
 assert.equal(new Set([...ratings,...parts].map(x=>x.id)).size,76)
 assert.equal(parts.length,1512)
 assert.equal(new Set([...ratings,...parts].map(x=>x.key)).size,7375)
 for(const p of parts){
  assert.ok(known.has(p.id)&&p.limit>0&&p.page>0&&sourceFor(p.id,p.page,p.book).includes('.pdf#page='))
  assert.ok(!p.key.includes('-H3-')&&!/^VS[45]-(?:[1-9]|1[0-5])-/.test(p.key))
 }
 for(const topic in topics)assert.ok(byTopic(topic).length)
})
test('Printed thread rows stay separate even when the text layer merges sizes',()=>{
 assert.equal(check('RA1',3.5,{thread:10})[0].key,'RA1M10')
 assert.equal(check('RA1',3.51,{thread:10}).length,0)
 assert.equal(check('RA1',5)[0].key,'RA1M12')
 for(const variant of ['RA8','RA8A']){
  assert.equal(check('RA8',15.5,{thread:20,variant}).length,0)
  assert.equal(check('RA8',15.49,{thread:20,variant})[0].key,variant+'M20')
  assert.equal(check('RA8',20,{variant})[0].key,variant+'M24')
 }
 assert.equal(check('RA16',22,{thread:24,variant:'RA16A'})[0].key,'RA16AM24')
 assert.equal(check('UA6',1,{x:255}).length,0)
 assert.equal(check('RA1',5,{x:2}).length,0)
 assert.equal(check('RA1',5,{},114.3,0,21).length,0)
})
test('Exact OD, directional rows, insulation, height and span cannot be silently substituted',()=>{
 assert.equal(check('strap',1,{variant:'PA17-1'},26.7).length,0)
 assert.equal(check('strap',1,{variant:'PA17-1',axis:'Transverse'},26.7)[0].id,'PA17')
 assert.equal(check('PBL',1,{},26.7,2).length,0)
 assert.equal(check('PA21',1,{x:750}).length,0)
 assert.equal(check('TB6',1,{x:1001}).length,0)
 assert.equal(check('TB6',1,{x:1000})[0].key,'TB6M10 · A · S1000')
 assert.equal(check('TB6',1,{x:1000,thread:24}).length,0)
 assert.equal(check('RS',4,{x:1000})[0].id,'RS')
 assert.equal(check('RS',4,{x:1000.01})[0].key,'RS-3')
 assert.equal(check('RSA',1,{x:112}).length,0)
 assert.equal(check('RWC',4.16,{x:1}).length,0)
 assert.equal(check('RWC',4.16,{x:2})[0].key,'RWC-2')
 assert.equal(check('RA1',1,{},112.3).length,0)
})
test('Movement, temperature and load bands gate spring, constant and bearing rows',()=>{
 assert.equal(check('VS',5)[0].key,'VS1-17-A')
 assert.equal(check('VS',5,{x:300}).length,0)
 assert.equal(check('VS',5,{y:0}).length,0)
 assert.match(check('VS',5,{},114.3,0,20,true)[0].note,/Down 10 mm/)
 assert.equal(check('VUB',5)[0].key,'VUB CE-16')
 assert.equal(check('VUB',5,{x:10}).length,0)
 assert.equal(check('H1',1,{x:400}).length,0)
 assert.equal(check('SWB',2,{x:71}).length,0)
 assert.equal(check('SL07',1).length,0)
 assert.equal(check('SL07',.98,{},114.3,0,25).length,0)
 assert.equal(check('SL07',1,{y:38},114.3,0,25).length,0)
 assert.match(check('SL07',1,{x:25,y:37.5},114.3,0,25)[0].note,/90 × 115/)
})
