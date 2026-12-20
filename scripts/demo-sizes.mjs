import {validFitValue} from '../src/demoFit.ts'
import {screen,partDefaults,parts,componentTable} from '../src/componentSizing.ts'
import {writeFileSync} from 'node:fs'
import {catalogueExamples} from '../worker/plugin-demo.js'
import {nativeRatings,ratings,normal,sizePacket} from '../src/demoSizing.ts'

writeFileSync(new URL('../native/geometry/demo-sizes.csv',import.meta.url),nativeRatings()+componentTable())
if(process.argv[2]){
 const samples=catalogueExamples()
 const cases=ratings.map(r=>sizePacket(samples.find(s=>s.code===r.id),{
  od:r.od,insulation:r.nominal??(r.density?80:0),load:.1
 },normal,{...r,limit:r.caps[0],step:/^PA[23467]-/.test(r.key)?350:r.high}))
 writeFileSync(process.argv[2],JSON.stringify(cases))
}
if(process.argv[3]){
 const samples=catalogueExamples()
 const packets=parts.map(p=>{
  const f={od:p.od||114.3,insulation:0,load:.1}
  const factors={...partDefaults(p.topic),axis:p.axis,variant:p.variant}
  const c={...normal,duty:p.topic,temp:p.low===25?25:20,factors}
  if(['height','span','clevis','radius','strut','short'].includes(p.rule))factors.x=p.args[0]
  if(p.rule==='length')factors.x=p.args[0]+500
  if(['spring','constant','brace','slide'].includes(p.rule))factors.x=0
  if(['spring','brace','slide'].includes(p.rule))f.load=Math.ceil(p.args[0]*(p.rule==='brace'?.1:100))/100
  if(p.rule==='constant')while(factors.x<=680&&!screen(p,f,c))factors.x++
  const candidate=screen(p,f,c)
  if(!candidate||!validFitValue('load',f.load))throw Error(p.key+' '+JSON.stringify({f,c}))
  return sizePacket(samples.find(s=>s.code===p.id),f,c,candidate)
 })
 writeFileSync(process.argv[3],JSON.stringify(packets))
 const examples=packets.filter((p,i)=>packets.findIndex(r=>r.code===p.code)===i)
 if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(examples))
 console.log(packets.length+' component cases in '+examples.length+' families')
}
console.log(ratings.length+' demo configurations in '+new Set(ratings.map(r=>r.id)).size+' families')
