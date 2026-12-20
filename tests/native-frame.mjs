import {spawnSync} from 'node:child_process'
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {courseIds,courseApprovals,chooseProduct,fitProduct} from '../src/customLesson.ts';import {buildFrame,resizeFrame,validateFrame,frameValues,frameEdit,frameGroups} from '../src/sharedFrame.ts'; const all=courseApprovals([]),piece=code=>({...fitProduct(chooseProduct(code,all),all,courseIds).piece,uid:crypto.randomUUID()});const make=(codes)=>buildFrame(codes.map(piece),'QA frame',{od:114.3,insulation:0,pitch:600},all,courseIds);
const cases=[],checks=[]
const send=(op,key,revision,body={},check=()=>{})=>{cases.push(JSON.stringify({op,key,revision,...body}));checks.push(check)}
for(const codes of [['VS','PA10','VSG','PA2'],['PA4','PA6','PA7','STRUT-RISER'],[...courseIds]]){
 let d=make(codes),key=d.uid,rev=1
 const ids=new Map()
 function inspect(design){
  const groups=frameGroups(design)
  return r=>{
   assert.equal(r.Error,null)
   assert.equal(r.Hosts.length,3*groups.length)
   for(const name of ['Plant','E3D','Smart'])for(const g of groups){
    const h=r.Hosts.find(h=>h.Name===name&&h.Reference===g.pipe.uid)
    assert.ok(h?.Pipe&&h.Session)
    assert.equal(h.Joints,g.products.length)
    assert.equal(h.Pitch,design.spacing)
    assert.equal(h.OD,design.od);assert.equal(h.Insulation,design.insulation)
    assert.deepEqual(h.FrameIds,g.fittings.map(p=>p.uid))
    assert.ok(h.Gap<=h.Allowance)
    assert.equal(h.Uids.length,g.products.length)
    for(const p of g.products){
     const i=h.Uids.indexOf(p.uid)
     assert.equal(h.Sizes[i],p.label)
     assert.equal(h.Loads[i],p.training.demand.fit.load)
    }
    const k=name+g.axis
    const stamp=[h.Session,h.Pipe,h.Uids,h.Ids,h.FrameIds]
    if(!ids.has(k))ids.set(k,stamp)
    assert.deepEqual(stamp,ids.get(k))
   }
  }
 }
 send('open',key,rev,{design:d},inspect(d))
 const wrongMount=codes.length===99?[
  p=>p.custom[p.custom.findIndex(x=>x.id==='UA1')+1].width++,
  p=>p.custom[p.custom.findIndex(x=>x.id==='UA6')+3].width++,
  p=>p.custom[p.custom.findIndex(x=>x.id==='VSH')+1].depth--,
  p=>p.custom[p.custom.findIndex(x=>x.id==='RA7')+2].label='SIM rod Ø12'
 ]:[]
 for(const bad of [p=>p.custom[2].x+=2,p=>p.custom[1].z+=5,p=>p.custom[3].height+=1,p=>p.custom[0].uid=crypto.randomUUID(),...wrongMount]){
  const invalid=structuredClone(d);bad(invalid)
  send('prepare',key,rev,{design:invalid,host:'web',next:rev+1},r=>assert.ok(r.Error))
  send('inspect',key,rev,{},inspect(d))
 }
 for(const source of ['web','Plant','E3D','Smart']){
  const {fields}=frameEdit(d,source,all,courseIds)
  const k=Object.keys(fields)[0]
  const params={...frameValues(d),[k]:+fields[k]}
  const next=resizeFrame(d,params,all,courseIds)
  if(source!=='web')send('edit',key,rev,{host:source,target:'*',fields:[k],...params},r=>assert.equal(r.Error,null))
  const body={design:next,host:source,next:rev+1}
  if(source==='web'){
   send('prepare',key,rev,{...body,failAfter:1},r=>assert.match(r.Error,/Injected/))
   send('inspect',key,rev,{},inspect(d))
  }
  send('prepare',key,rev,body,inspect(next))
  send('commit',key,rev,{},inspect(next))
  d=next;rev++
 }
 send('close',key,rev)
}
const dir=mkdtempSync(join(tmpdir(),'phs-frame-'))
try{
 const file=join(dir,'cases.jsonl')
 writeFileSync(file,cases.join('\n'))
 const r=spawnSync('dotnet',['run','--project','native/simulations/Simulate.csproj','-c','Release','--','--assembly',file],{encoding:'utf8',windowsHide:true,maxBuffer:32e6,timeout:145000})
 if(r.status!==0)console.log((r.stdout||'').split('\n').filter(x=>x.includes('error')).join('\n').slice(0,750))
 assert.equal(r.status,0,r.error?.message||r.stderr)
 const replies=r.stdout.split(/\r?\n/).filter(l=>l.startsWith('{')).map(s=>JSON.parse(s))
 assert.equal(replies.length,checks.length)
 for(const [i,reply] of replies.entries()){
  try{checks[i](reply)}catch(e){console.log('case',i,reply.Error);throw e}
 }
 console.log('PASS horizontal, vertical and 99-station frames, three hosts, hardware, shared pipes, two-way edit, stable identities, rejected tampering and rollback.')
}finally{rmSync(dir,{recursive:true,force:true})}
