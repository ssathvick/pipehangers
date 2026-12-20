import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const hash=f=>createHash('sha256').update(read(f)).digest('hex')
test('Catalog drawings, source fingerprints, template archive and runtime sizes agree',()=>{
 const meta=JSON.parse(read('native/geometry/catalogue.json'))
 assert.equal(meta.books['source.pdf'],hash('public/catalogues/complete.pdf'))
 assert.equal(meta.books['clamps.pdf'],hash('public/catalogues/pipeclamps-ancillaries-load-group.pdf'))
 const table=JSON.parse(read('src/tables.json'))
 const map=new Map(table.clamps.filter(r=>/^PA[23]-/.test(r[0])).map(r=>[r[0],r.slice(1,4)]))
 for(const line of read('native/geometry/clamps.csv','utf8').trim().split(/\r?\n/).slice(1)){
  const [code,nb,page,diameter,...dims]=line.split(',')
  assert.deepEqual(map.get(code),[+page,+nb,+diameter])
  assert.equal(dims.length,5)
  assert.ok(dims.every(n=>+n>0))
  map.delete(code)
 }
 assert.equal(map.size,0)
 assert.deepEqual(meta.matched,{PA2:210,PA3:1043})
 const templates=JSON.parse(read('native/geometry/models.json'))
 const data=gunzipSync(read('native/geometry/products.bin.gz'))
 assert.equal(data.toString('ascii',0,6),'PHS3D1')
 assert.equal(data.readUInt16LE(6),Object.keys(templates).length)
 for(const r of Object.values(templates)){
  assert.ok(r.faces>0&&r.objects.length>0)
  if(r.source.endsWith('.glb'))assert.equal(hash('public/geometry/'+r.source),r.sha256)
 }
 if(process.env.PHS_TEST_DIST)assert.equal(hash('public/PHS-Geometry.html'),hash('dist/client/PHS-Geometry.html'))
})
