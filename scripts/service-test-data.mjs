import {register,validate,published} from '../worker/engineering-rules.js'
import {resetFigure,lookup} from '../src/accessories.ts'
import {profileKey,approvedLayout} from '../src/approvedPipe.ts'
import {makeDesign,part,arrangement} from '../src/drawing.ts'
import {referenceFor} from '../src/pipeDatum.ts'
import source from '../src/supportTables.json' with {type:'json'}
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

// Synthetic approval values are confined to tests. Never write to a PHS database.
export const cases=register.filter(c=>['roller','saddle','cryo'].includes(c.kind)||c.kind==='PA7'&&c.fixed)
export function example(c){
 const {code,family,kind,od,dn}=c
 const fields=c.fixed.map((f,i)=>{
  if(f!=null)return f
  if(kind==='cryo')return [od+200,150,od/2+100,80,160][i]
  if(kind==='saddle')return 250
  if(family==='PR2')return source[code][2]
  return [od+30,40,0,od/2+8,od,24,8][i]
 })
 const data={...(c.basis?{pipeSpec:'Local QA fixture only'}:{}),source:'Simulation',revision:'QA',reason:'Disposable',fields,od,limit:0.1,low:375,high:400}
 if(kind!=='PA7')Object.assign(data,{low:0,high:50})
 assert.equal(validate(code,data),null,code+' '+validate(code,data))
 const a=published(code,data,1),d=makeDesign()
 d.mode=kind==='cryo'?6:lookup(code)?10:3
 d.s={...d.s,...resetFigure(family,lookup(code)?.v),clamp:family,unit:'N',load:'1',nb:String(dn),temp:String(data.low),riserBand:'350',rodCentres:'1500',forceAxis:a.axis,
  height:String(fields[2]),insulation:'80',density:'160',guide:['CGS-C','CGS-D'].includes(family)?'Yes':'No',lift:['CGS-B','CGS-D'].includes(family)?'Yes':'No'}
 d.od=od
 d.insulation=kind==='cryo'?80:kind==='saddle'?fields[3]:0
 const p=kind==='PA7'?part(family,0,100,100,100,0,code):arrangement(d).parts[0]
 assert.equal(profileKey(p.label),c.profileCode??code)
 const m=approvedLayout(a,d,p)
 assert.equal(m.issue,'',code+' '+m.issue)
 assert(m.label.length<=96)
 const prior=referenceFor(p,d,[p],'',a)
 assert(prior.issue)
 const ref=referenceFor(p,d,[p],prior.token,a)
 assert.equal(ref.issue,'')
 d.custom=ref.apply()
 return {a,d,p,data,schedule:[family,p.label,a.rev,dn,od,...a.dims].join(',')}
}
if(process.argv[2]==='--fixture'){
 const lines=cases.map(c=>example(c).schedule)
 console.log(lines.length,'simulated profiles')
 writeFileSync(process.argv[3],lines.join('\n')+'\n')
}
