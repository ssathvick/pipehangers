import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {makeDesign,part} from '../src/drawing.ts'
import {example,resolve,occurrence,sameSize} from '../src/training.ts'
import {designSchema} from '../src/schema.ts'

import {resizeRun} from '../src/connectedRun.ts'

const ids=new Set(['VS','PA10','RA2'])
const base={od:114.3,insulation:0,load:2},larger={od:168.3,insulation:25,load:5}
function setup(){
 const d=makeDesign();d.uid=crypto.randomUUID()
 Object.assign(d.s,{temp:'20',move:'0',load:'2',series:'Standard'})
 d.custom=[part('pipe',820,114.3,114.3,1620)]
 for(const z of [-560,0,560]){
  const q=example(z?'PA10':'VS',[])
  if(!z)q.c.factors.x=0
  const body=occurrence(q,resolve(q,[],ids).pick)
  const station=[part('beam',-32,390,64,135),body,part('rod',120,12,240,12,0,'RA2M12')]
  if(!z)station.push(part('plate',245,44,8,44))
  d.custom.push(...station.map(p=>({...p,z})))
 }
 d.custom.forEach(p=>p.uid=crypto.randomUUID())
 return d
}
// Run with the .NET 8 SDK on PATH from the site root. No account, adapter or network.
const key=crypto.randomUUID()
const input=[]
const add=(op,revision,data={})=>input.push({op,revision,key,...data})
const change=(d,f)=>{
 const r=resizeRun(d,f,ids)
 assert.ok(r.design,r.reason)
 const design=designSchema.parse(JSON.parse(JSON.stringify(r.design)))
 for(const x of design.custom)x.uid??=crypto.randomUUID()
 return design
}
const a=change(setup(),larger),b=change(a,{...base,insulation:15})
add('open',1,{design:a})
const incoming={next:2,design:b,host:'web'}
for(const failAfter of [0,1,2]){
 add('prepare',1,{...incoming,failAfter})
 add('inspect',1)
}
add('prepare',1,incoming)
add('rollback',1)
for(const tamper of [p=>p.custom[0].uid=crypto.randomUUID(),p=>p.custom.at(-1).z+=1,p=>p.custom[3].y+=10]){
 const d=structuredClone(b);tamper(d)
 add('prepare',1,{...incoming,design:d})
 add('inspect',1)
}
add('prepare',1,{...incoming,next:1})
add('inspect',1)
add('prepare',1,incoming)
add('commit',1)
let rev=2
for(const [i,host] of ['Plant','E3D','Smart'].entries()){
 const design=i===1?b:a
 add('edit',rev,{host,od:design.od,insulation:design.insulation,load:+design.s.load})
 add('prepare',rev,{host,next:rev+1,design})
 add('commit',rev++)
}
add('close',rev)
const dir=mkdtempSync(join(tmpdir(),'phs-assembly-'))
try{
 const file=join(dir,'cases.jsonl')
 writeFileSync(file,input.map(x=>JSON.stringify(x)).join('\n'))
 const res=spawnSync('dotnet',['run','--project','native/simulations/Simulate.csproj','-c','Release','--','--assembly',file],{encoding:'utf8',windowsHide:true,timeout:120000})
 assert.equal(res.status,0,res.error?.message||res.stderr)
 const replies=res.stdout.split(/\r?\n/).filter(l=>l.startsWith('{')).map(s=>JSON.parse(s))
 assert.equal(replies.length,input.length)
 const first=replies[0]
 assert.equal(first.Error,null)
 const failures=[1,3,5,9,11,13,15]
 for(const [i,r] of replies.entries()){
  if(failures.includes(i)){assert.ok(r.Error);assert.deepEqual(replies[i+1],first);continue}
  assert.equal(r.Error,null,'Step '+i+' / '+r.Error)
  if(!r.Hosts)continue
  assert.equal(r.Hosts.length,3)
  for(const [n,h] of r.Hosts.entries()){
   for(const k of ['Uids','Ids','Session','Pipe'])assert.deepEqual(h[k],first.Hosts[n][k])
   assert.equal(h.Joints,3);assert.equal(h.Triangles,44050);assert.ok(h.Gap<.01)
  }
 }
 assert.ok(replies.at(-2).Hosts.every(h=>h.Saves===5&&h.Reconnected===12))
 console.log('PASS three persistent stores, bidirectional pipe edits, stable identities and joints, stale revision, invalid geometry, changed pipe, cancelled save and rollback after each host')
}finally{rmSync(dir,{recursive:true,force:true})}
