import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import worker from '../worker/index.js'
import {clients} from './client.mjs'
import {openDatabase} from '../scripts/preview-db.mjs'
import {assetsById,models,example,newDrawing,resolve,occurrence,sameSize,modelId,familyIds} from '../src/training.ts'
import {bill,review,schedule} from '../src/materials.ts'
import {designSchema} from '../src/schema.ts'
import {connect} from '../src/cad.ts'
const keys=new Set(Object.keys(models))
const cases=[...familyIds].flatMap(family=>[1,2].map(rev=>({
 kind:'family',family,code:'F22 '+family+' TEST #'+rev,imported:true,rev:1,nb:100,od:114.3,axis:'Vertical',service:'Demo only',
 low:-10,high:55,limit:rev*5,minLoad:1,item:'TEST'+rev,dims:[400,320,350,114.3,950,family==='TR'?30:0,+(family==='STRUT-RISER'),22]
})))
test('99 editable models have individually loadable demo meshes with correct bounds and faces',()=>{
 assert.equal(keys.size,99)
 for(const k of keys){
  const ref=assetsById[k]
  const file=readFileSync('public/geometry/training/'+k+'-'+ref.hash+'.bin')
  assert.equal(createHash('sha256').update(file).digest('hex').slice(0,16),ref.hash)
  const bytes=gunzipSync(file)
  let cursor=0,faces=0
  const word=()=>{const n=bytes.readUInt32LE(cursor);cursor+=4;return n}
  const n=word()
  assert.equal(n,models[k].parts)
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity)
  for(let i=0;i<n;i++){
   assert(word()<8)
   const nv=word(),nf=word()
   for(let j=0;j<nv;j++,cursor+=4){
    const a=j%3,v=bytes.readFloatLE(cursor)
    lo[a]=Math.min(lo[a],v);hi[a]=Math.max(hi[a],v)
   }
   for(let j=0;j<nf;j++)assert(word()<nv/3)
   faces+=nf/3
  }
  assert.deepEqual(lo,ref.min);assert.deepEqual(hi,ref.max)
  assert.equal(faces,models[k].triangles)
  assert.equal(cursor,bytes.length)
 }
})
test('Every catalogue example sizes, inserts, collates in the BOM and survives project serialization',()=>{
 const seen=new Set()
 for(const k of keys){
  const input=example(k,cases),{pick,reason}=resolve(input,cases,keys)
  assert(pick,k+' '+reason)
  if(k==='PCS')assert(pick.id.startsWith('PCS-'))
  else assert.equal(pick.id,k)
  assert(pick.limit>=input.fit.load)
  const d=designSchema.parse(JSON.parse(JSON.stringify(newDrawing(input,pick))))
  const p=d.custom[0]
  assert.equal(modelId(p),k);seen.add(modelId(p))
  assert(sameSize(p,cases,keys))
  assert(!sameSize({...p,width:p.width+1},cases,keys))
  assert.equal(bill(d)[0].label,pick.label)
  assert.deepEqual(review(d).flatMap(r=>r.findings).filter(x=>/Sizing conflict|Connection conflict/.test(x)),[],k)
  assert.deepEqual(schedule(d)[1].slice(12,14),[1,1])
  const duplicate=connect(p,occurrence(input,pick),'Right')
  d.custom.push(duplicate)
  assert(duplicate.x>p.x)
  assert.equal(bill(d).length,1)
  assert.equal(bill(d)[0].qty,2)
  assert.deepEqual(schedule(d)[1].slice(12,14),[2,2])
  d.custom.pop()
  assert.equal(bill(d)[0].qty,1)
  for(const change of [{load:0},{load:251},{od:0},{insulation:-1},{od:NaN}]){
   assert.equal(resolve({...input,fit:{...input.fit,...change}},cases,keys).pick,undefined)
  }
  assert(!resolve(input,cases,new Set()).pick)
  if(familyIds.has(k)){
   assert(!resolve(input,[],keys).pick)
   assert(!sameSize(p,[],keys))
   assert(!sameSize(p,cases.map(a=>({...a,rev:2})),keys))
   assert.equal(resolve({...input,fit:{...input.fit,load:7}},cases,keys).pick?.limit,10)
   assert(!resolve({...input,fit:{...input.fit,load:11}},cases,keys).pick)
  }
 }
 assert.deepEqual(seen,keys)
})
test('Only the originating demo can save and reopen a training project. Production rejects a demo payload.',async t=>{
 const DB=openDatabase(),env={DB},origin='https://test.invalid',cookie=clients(worker,DB,origin)
 t.after(()=>DB.close())
 const session=await cookie('designer')
 const room=randomUUID()
 async function api(space,path,body){
  const res=await worker.fetch(new Request(origin+'/api/'+(space?'demo/'+space+'/':'')+path,{method:body?'POST':'GET',
  headers:{cookie:session,origin,'content-type':'application/json','x-phs-project':'1','x-phs-editor':env.PHS_PRODUCT_DESIGNER||'',...(space?{'x-phs-simulation':'workbook-v1'}:{})},body:body&&JSON.stringify(body)}),env)
  return [res.status,await res.json()]
 }
 env.PHS_PRODUCT_DESIGNER=(await api('','account'))[1].account.scope
 const baseline=await api('','catalog')
 const demand=example('VS',[]),choice=resolve(demand,[],keys).pick
 const design=newDrawing(demand,choice)
 design.custom=Array.from(keys,k=>{const input=example(k,cases);return occurrence(input,resolve(input,cases,keys).pick)})
 const data={design,revision:0}
 assert.equal((await api('','projects',data))[0],422)
 const [status,item]=await api(room,'projects',data)
 assert.equal(status,201)
 const path='projects/'+item.id
 const [code,record]=await api(room,path)
 assert.equal(code,200)
 assert.deepEqual(schedule(record.design),schedule(design))
 assert(record.design.custom.every(p=>sameSize(p,cases,keys)))
 assert.equal((await api(randomUUID(),path))[0],404)
 assert.equal((await api('',path))[0],404)
 assert.deepEqual(await api('','catalog'),baseline)
})
test('Different cut lengths of the same rod remain separate BOM lines',()=>{
 const first=example('RA2',[]),second=structuredClone(first)
 second.c.factors.x=first.c.factors.x+200
 const d=newDrawing(first,resolve(first,[],keys).pick)
 d.custom.push(occurrence(second,resolve(second,[],keys).pick))
 const list=bill(d)
 assert.equal(list.length,2)
 assert.equal(list[0].label,list[1].label)
 assert.notEqual(list[0].dimensions,list[1].dimensions)
 assert(list[0].dimensions.includes('500 mm'))
 assert(list[1].dimensions.includes('700 mm'))
})

