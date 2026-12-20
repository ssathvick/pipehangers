// Rebuild the fixed exercise from the synthetic 22-family workbook only.
// No account, database, signatures, review notes or real approvals are used.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {DOMParser} from '@xmldom/xmldom'
import {readFamilyReturn} from '../src/readFamilies.ts'
import {release22} from '../src/familyRules.ts'
import {makeDesign} from '../src/drawing.ts'
import {approvedReference,releasedAssembly} from '../src/approvedPipe.ts'
import {scheduleParts} from '../worker/link.js'

globalThis.DOMParser=DOMParser
const file=new File([readFileSync(process.argv[2])],'PHS-22-DEMO-ONLY.xlsx')
const source=await readFamilyReturn(file,'workbook')
const samples=source.flatMap(row=>release22(row,1))
assert.equal(samples.length,44)
assert.equal(new Set(samples.map(s=>s.family)).size,22)
const fixtures=samples.map(a=>{
 assert.equal(a.service,'Demo only')
 assert.deepEqual([a.nb,a.od,a.low,a.high,a.minLoad],[100,114.3,-10,55,1])
 assert.ok(a.limit===5||a.limit===10)
 const d=makeDesign()
 Object.assign(d,releasedAssembly(a,d,String(a.limit),'20'),{uid:crypto.randomUUID(),tag:'F22-'+a.family})
 const p=d.custom[0]
 const ref=approvedReference(a,p,d,[p],'')
 d.custom=approvedReference(a,p,d,[p],ref.token).apply()
 const parts=scheduleParts(d,5,samples)
 assert.ok(parts[0].approvedSchedule&&parts.length===2)
 return {...a,parts:parts.map(({uid,...v})=>({...v,material:'Training only'}))}
})
writeFileSync(new URL('../src/tourExamples.json',import.meta.url),'[\n'+fixtures.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n')
