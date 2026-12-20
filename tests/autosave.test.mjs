import {test} from 'node:test'
import assert from 'node:assert/strict'
import {autoPlan,queueSave,idleMs} from '../src/autosave.ts'

const state={cad:true,ready:true,dirty:true,locked:false,historical:false,dragging:false,busy:false,revision:2,expires:5000,snapshot:'v'}
const plan=x=>autoPlan({...state,...x},1000)
test('Only changes to the latest linked Draw or CAD project schedule automatic saves',()=>{
 assert.equal(plan({}).delay,idleMs)
 assert.equal(plan({cad:false,draw:true}).delay,idleMs)
 for(const x of [{cad:false},{ready:false},{dirty:false},{locked:true},{historical:true},{dragging:true},{busy:true},{revision:0},{expires:0},{expires:999}]){
  assert.equal(plan(x).delay,null,JSON.stringify(x))
 }
})
test('Fast changes coalesce and cancellation never commits a draft',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const sent=[]
 const schedule=v=>queueSave(plan({snapshot:v}).delay,()=>sent.push(v))
 const cancel=schedule('first')
 t.mock.timers.tick(idleMs-1)
 cancel()
 schedule('second')
 t.mock.timers.tick(idleMs-1)
 assert.deepEqual(sent,[])
 t.mock.timers.tick(1)
 assert.deepEqual(sent,['second'])
 schedule('disconnected')()
 t.mock.timers.tick(20000)
 assert.deepEqual(sent,['second'])
})
test('Retries back off, conflicts pause across keystrokes and edits during a request queue against the new revision',()=>{
 const issue={revision:2,expires:5000,snapshot:'v',message:'Offline',attempt:1,conflict:false}
 assert.equal(plan({issue}).delay,2000)
 assert.equal(plan({issue:{...issue,attempt:9}}).delay,30000)
 assert.equal(plan({issue:{...issue,attempt:0}}).delay,null)
 assert.equal(plan({issue:{...issue,attempt:0},snapshot:'corrected'}).delay,idleMs)
 const conflict={...issue,attempt:0,conflict:true}
 assert.equal(plan({issue:conflict,snapshot:'changed'}).delay,null)
 assert.equal(plan({issue:conflict,revision:3}).delay,idleMs)
 assert.equal(plan({busy:true,snapshot:'next'}).delay,null)
 assert.equal(plan({revision:3,snapshot:'next'}).delay,idleMs)
})
