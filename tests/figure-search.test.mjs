import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {Box3} from 'three'
import {catalogSearch} from '../src/figureSearch.ts'
import {extraModels,illustration} from '../src/illustrations.ts'
import {model} from '../src/models.ts'
import {initialEntries,illustrate} from '../src/listing.ts'
test('Digital catalog finds folded codes, table part suffixes and figure names',()=>{
 const id=(q)=>catalogSearch(initialEntries,q)[0]?.id
 for(const [q,expected] of [['PA2','PA2'],['PA2-100-0-400','PA2'],['RA3M20','RA2'],['pa 23','PA22'],['RA13B','RA13'],['CGS-D','CGS-D'],['SL07DS','SL07DS'],['RWC-10','RWC'],['PA16','LUG']]){
  assert.equal(id(q),expected,q)
 }
 const variant={...initialEntries[0],id:'CCC-18',name:'Support test',custom:true,mode:-1,code:'CCC 18',attributes:[{label:'Alternate description',value:'Indexed support'}]}
 assert.equal(catalogSearch([variant],'ccc18')[0],variant)
 assert.equal(catalogSearch([variant],'indexed support')[0],variant)
 assert.equal(catalogSearch(initialEntries,'ccc18').length,0)
 assert.deepEqual(catalogSearch(initialEntries,''),initialEntries)
})
test('A figure search excludes misleading word fragments, near sizes and other saddle series',()=>{
 const list=initialEntries
 for(const [text,id] of [['PS4','PS4'],['PCS F','PCS-F'],['pcs-a','PCS-A'],['Type G','VSG']]){
  assert.deepEqual(catalogSearch(list,text).map(p=>p.id),[id])
 }
})
test('Released extra figures have one explicit listing, a 3D mesh, a thumbnail and no implicit sizing mode',async()=>{
 for(const row of extraModels){
  const entries=initialEntries.filter(p=>p.id===row.id)
  assert.equal(entries.length,1)
  assert.equal(entries[0].mode,-1)
  assert.equal(entries[0].model,row.id)
  assert.equal(entries[0].custom,true)
  assert(existsSync('public'+row.img))
  assert.equal(illustration(row.id),row)
  const display=illustrate({...initialEntries[0],mode:-1,custom:true,model:row.id})
  assert.equal(display.id,row.id)
  assert.equal(display.mode,-1)
  const obj=await model(display.id),bounds=new Box3().setFromObject(obj,true)
  assert(!bounds.isEmpty()&&[...bounds.min.toArray(),...bounds.max.toArray()].every(Number.isFinite),row.id)
 }
})
