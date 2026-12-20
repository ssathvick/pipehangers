import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chosen,comparisonPath,parseComparison,scope,needed,searchSite,quickTasks,stageQuick,takeQuick} from '../src/discovery.ts'
import {matchSpring} from '../src/springComparison.ts'
import {defaults,select} from '../src/selection.ts'
import {products,engineeringOptions} from '../src/catalog.ts'
const published=new Map([...products,...engineeringOptions].map(p=>[p.id,p]))
test('Comparison links resolve at most three distinct published figures, without draft data',()=>{
 const link=comparisonPath(['H1','VS','RA8-PIPE','PA2'])
 assert.equal(link,'#compare/H1,VS,RA8-PIPE')
 assert.deepEqual(chosen(parseComparison(link.split('/')[1]),published).map(p=>p.id),['H1','VS','RA8-PIPE'])
 assert.deepEqual(chosen(['VS','VS','draft','H1'],published).map(p=>p.id),['VS','H1'])
 assert.deepEqual(parseComparison('%ZZ'),[])
 const temporary=new Map(published)
 temporary.delete('VS')
 assert.deepEqual(chosen(['VS','H1'],temporary).map(p=>p.id),['H1'])
})
test('Comparison never promotes a hold or dimensional fit to a capacity check',()=>{
 assert.equal(published.size,99)
 const rows=[...published.values()]
 assert.equal(rows.filter(p=>scope(p.id)==='Engineering hold').length,21)
 assert.equal(rows.filter(p=>scope(p.id)==='Dimensional fit only').length,3)
 assert.equal(rows.filter(p=>scope(p.id)==='Vertical bearing only').length,4)
 for(const p of rows)if(scope(p.id)!=='Engineering hold')assert.ok(needed(p),p.id)
})
test('Search locates topic pages, software, manuals and certificates',()=>{
 assert(searchSite('CAD').pages.some(p=>p.href==='#cad'))
 assert(searchSite('LNG').pages.some(p=>p.href==='#applications/cryogenic'))
 assert(searchSite('installation').docs.some(p=>p.group==='Manuals'))
 assert(searchSite('ISO').docs.length)
 assert(!searchSite('manage').pages.some(p=>p.href==='#manage'))
})
test('All four quick forms pass the intended design inputs once and stay out of shared links',()=>{
 for(const t of quickTasks){
  const values={load:'5',unit:'kN',[t.other]:['15','15','1800','100'][t.mode],temp:'100',clamp:'PA2'}
  stageQuick({id:t.id,values})
  assert.deepEqual(takeQuick(t.id),values)
  assert.equal(takeQuick(t.id),undefined)
  assert(select(t.mode,{...defaults,...values}).some(m=>m.id===t.id),t.id)
 }
 stageQuick({id:'VS',values:{load:'18'}})
 assert.equal(takeQuick('H1'),undefined)
})
test('Multi-hanger screening returns only a match for that column, with a reproducible selector handoff',()=>{
 for(const [id,code] of [['VS','VS2-17-A'],['VSF','VS2-17-F'],['H1','CC-9'],['V1',undefined],['VSH',undefined]]){
  const {match,values}=matchSpring(id,'5','15','Up')
  assert.equal(match?.code,code)
  if(match)assert(select(published.get(id).mode,values).some(m=>m.code===code&&m.id===id))
 }
 assert(!matchSpring('HS','5','15','Up'))
 assert(!matchSpring('VS','5','550','Up').match)
 assert(!matchSpring('VS','0','15','Up').match)
 assert(!matchSpring('VSH','160','1','Up').match?.code.includes('-H3-'))
})
