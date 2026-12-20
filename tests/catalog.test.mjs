import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {products,books,documents,files} from '../src/catalog.ts'
import {select,defaults,rates,min,max,travel} from '../src/selection.ts'
import {makeDesign,arrangement,csv,dxf,bom,linework} from '../src/drawing.ts'
import {model,reference} from '../src/models.ts'
import {Box3} from 'three'
import {NodeIO} from '@gltf-transform/core'
import {EXTMeshoptCompression,KHRMeshQuantization} from '@gltf-transform/extensions'
import {MeshoptDecoder} from 'meshoptimizer'
import tables from '../src/tables.json' with {type:'json'}
const pick=(i,obj)=>select(i,{...defaults,...obj})[0]
test('Catalog record counts, source files and page bounds',()=>{
 assert.equal(books.length,8)
 assert.equal(documents.length,71)
 const pages=JSON.parse(readFileSync('public/pages.json','utf8'))
 assert.equal(Object.values(pages).flat().length,486)
 for(const d of documents){
  const buffer=readFileSync('public/catalogues/'+d.file)
  assert.equal(buffer.subarray(0,4).toString(),'%PDF')
  assert.equal(createHash('sha256').update(buffer).digest('hex'),d.sha256)
 }
 assert.equal(products.length,new Set(products.map(p=>p.id)).size)
 for(const p of products){
  assert(p.start>=1&&p.end>=p.start&&p.end<=documents.find(d=>d.file===files[p.book]+'.pdf').count)
  assert(existsSync('public'+p.img))
 }
})
test('Every product has finite 3D geometry or a decodable standalone GLB',async()=>{
 await MeshoptDecoder.ready
 const io=new NodeIO().registerExtensions([EXTMeshoptCompression,KHRMeshQuantization]).registerDependencies({'meshopt.decoder':MeshoptDecoder})
 for(const id of [...reference,'VS','VSF','RS','HS','SL07','CGS','Factory','T-VSHANGER','T-VSG','T-VSF','T-VS','T-HFMT','T-RS']){
  const doc=await io.read('public/geometry/'+id+'.glb')
  assert(doc.getRoot().listMeshes().length>0,id)
  for(const mesh of doc.getRoot().listMeshes())for(const prim of mesh.listPrimitives()){
   const attr=prim.getAttribute('POSITION')
   assert(attr.getCount()>=3&&attr.getArray().every(Number.isFinite),id)
  }
 }
 for(const p of products){
  if([...reference,'VS','VSF','RS','HS','SL07','SL07DS','TR'].includes(p.id)||p.id.startsWith('CGS-'))continue
  const obj=await model(p.id),box=new Box3().setFromObject(obj,true)
  assert(!box.isEmpty()&&[...box.min.toArray(),...box.max.toArray()].every(Number.isFinite),p.id)
 }
})
test('Chart units and bounded selection',()=>{
 assert.equal(Object.keys(tables.dims).length,145)
 assert.equal(Object.keys(tables.constant).length,72)
 assert.equal(tables.clamps.length,2715)
 assert.equal(tables.dynamic.length,2223)
 rates.forEach((row,i)=>row.forEach((r,j)=>{
  if(j!==31)assert(Math.abs((max[j]-min[j])/(travel[i]*r)-1)<.015)
 }))
 const x=pick(0,{load:'5',move:'15'})
 assert.equal(x.code,'VS2-17-A')
 assert.match(x.details[2],/5,678 N cold/)
 assert.equal(pick(0,{load:'5000',move:'15',unit:'N'}).code,x.code)
 assert.notEqual(pick(0,{load:'5',move:'15',direction:'Down'}).details[2],x.details[2])
 assert(!pick(0,{load:'-1',move:'1'}))
 assert(!pick(0,{load:'5',move:'-1'}))
 assert(!pick(0,{load:'0',move:'10'}))
 assert(!pick(0,{load:'5',move:'900'}))
 assert.equal(pick(1,{load:'10',move:'100'}).code,'CD-15')
 assert.match(pick(1,{load:'10',move:'100'}).details[2],/140 mm/)
 assert(!pick(1,{load:'500',move:'600'}))
})
test('Strut, pipe and rod selection respects boundaries',()=>{
 assert.equal(pick(2,{load:'15',length:'2000'}).code,'RS-3')
 assert.equal(pick(2,{load:'15',length:'2001'}).code,'RS-4')
 assert(!pick(2,{load:'10',length:'6001'}))
 assert.equal(pick(3,{nb:'100',temp:'350',load:'2'}).code,'PA2-100-0')
 assert(!pick(3,{nb:'100',temp:'351',load:'2'}))
 assert(!pick(3,{nb:'100',temp:'601',load:'2',clamp:'PA3'}))
 assert.equal(pick(4,{strutClamp:'RY3',load:'4',temp:'400',nb:'15'}).code,'RY3-15-1-400')
 assert.equal(pick(7,{load:'5.21'}).code,'RA2M16')
})
test('Configuration rules and manual review paths',()=>{
 assert.equal(pick(5,{load:'250',unit:'kgf',move:'12.5',other:'25',temp:'25'}).code,'SL07-250 · R1 × R2')
 assert(!pick(5,{load:'250',unit:'kgf',move:'37.51',other:'25',temp:'25'}))
 assert(!pick(5,{load:'250',unit:'kgf',move:'10',other:'25',temp:'26'}))
 assert.equal(pick(6,{load:'5',nb:'100',temp:'-196',guide:'Yes',lift:'Yes'}).code,'CGS-D')
 assert(!pick(6,{load:'5',nb:'100',temp:'-197'}))
 assert(pick(9,{load:'5',move:'100'}).review)
 assert(!pick(8,{load:'5',move:'71'}))
})
test('Drawing, BOM, warnings and schematic export',()=>{
 const d=makeDesign(),a=arrangement(d)
 assert.equal(a.parts[1].label,'VS2-17-A')
 assert.equal(bom(a.parts).length,5)
 assert(a.parts.every(p=>linework(p).flat().every(Number.isFinite)))
 assert(dxf(a.parts,d).endsWith('0\r\nEOF\r\n'))
 assert(csv(a.parts,d).includes('PA2-100-2'))
 assert(arrangement({...d,offset:200,hydro:10}).warnings.length>=2)
})
