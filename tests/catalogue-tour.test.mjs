import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {readFileSync as read} from 'node:fs'
import {products,engineeringOptions} from '../src/catalog.ts'
import {catalogueExamples} from '../worker/plugin-demo.js'

test('The complete gallery is a distinct set of unscheduled training pairs',()=>{
 const rows=catalogueExamples()
 assert.deepEqual(rows.map(r=>r.code).sort(),[...products,...engineeringOptions].map(p=>p.id).sort())
 assert.equal(new Set(rows.map(r=>r.tag)).size,99)
 assert.equal(new Set(rows.flatMap(r=>r.parts.map(p=>p.uid))).size,198)
 assert.equal(rows.filter(x=>x.vertical).length,4)
 assert.equal(rows.filter(x=>x.reference).length,8)
 for(const r of rows){
  const [part,pipe]=r.parts
  assert.ok(r.source&&r.title&&r.category&&r.contact)
  assert.equal(part.id,r.code)
  assert.equal(part.label,'Demo '+r.code)
  assert.equal(part.approvedSchedule,undefined)
  assert.equal(pipe.width,r.od)
  assert.equal(pipe.insulated,r.insulation>0)
  assert.equal(pipe.label.startsWith('PHS riser'),r.vertical)
  assert.equal(r.load,undefined)
 }
})
test('The isolated Blender export matches its manifest and has valid triangle indices',()=>{
 const metadata=JSON.parse(read('native/geometry/tour-parts.json'))
 const b=gunzipSync(read('native/geometry/tour.bin.gz'))
 assert.equal(b.toString('ascii',0,7),'PHSFIT1')
 assert.equal(b[7],14)
 let pos=8
 for(const [code,m] of Object.entries(metadata)){
  const len=b[pos++]
  assert.equal(b.toString('ascii',pos,pos+len),code)
  pos+=len
  const vertices=b.readUInt16LE(pos),faces=b.readUInt32LE(pos+2)
  assert.equal(faces,m.faces)
  assert.match(m.sha256,/^[0-9a-f]{64}$/)
  assert.ok(m.bounds.every(n=>n>0))
  pos+=6+6*vertices
  for(let j=0;j<faces*3;j++,pos+=2)assert.ok(b.readUInt16LE(pos)<vertices)
 }
 assert.equal(pos,b.length)
})
