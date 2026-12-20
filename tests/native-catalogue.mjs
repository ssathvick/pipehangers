import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {resizeProducts,validateProducts} from '../src/catalogueRun.ts'
import {models,example,resolve,newDrawing,familyIds,assetsById} from '../src/training.ts'
import {diameters} from '../src/demoFit.ts'
import {bill,partRow} from '../src/materials.ts'

const available=new Set(Object.keys(models))
const approvals=[...familyIds].flatMap(family=>[1,2].map(n=>({
 kind:'family',family,code:'F22 '+family+' TEST #'+n,imported:true,rev:1,nb:100,od:114.3,axis:'Vertical',service:'Test',
 low:-10,high:55,limit:n*5,minLoad:1,item:'TEST'+n,dims:[400+n*10,320,350,114.3,950,family==='TR'?30:0,+(family==='STRUT-RISER'),22]
})))
function setup(code){
 const q=example(code,approvals)
 const design=newDrawing(q,resolve(q,approvals,available).pick)
 design.uid=crypto.randomUUID();design.custom[0].uid=crypto.randomUUID()
 return design
}
const commands=[],checks=[]
function command(data,check){
 commands.push(JSON.stringify(data))
 checks.push(check)
}
const hosts=['Plant','E3D','Smart']
const exercise=(initial,edits,negative=false)=>{
 let design=initial,revision=1
 const key=design.uid
 const original=new Map()
 const counts=new Map(design.custom.map(p=>[p.uid,0]))
 function inspect(d,counts){
  return r=>{
   assert.equal(r.Error,null,d.title+' '+r.Error)
   assert.equal(r.Hosts.length,3*d.custom.length)
   const seen=new Set()
   for(const h of r.Hosts){
    const k=h.Name+h.Target,p=d.custom.find(p=>p.uid===h.Target)
    assert(p&&hosts.includes(h.Name)&&!seen.has(k));seen.add(k)
    const {code,fit}=p.training.demand
    assert.equal(code,h.Family)
    assert.equal(h.Vertical,assetsById[code].vertical)
    if(!original.has(k))original.set(k,h)
    for(const f of ['Uids','Session','Pipe','Ids'])assert.deepEqual(h[f],original.get(k)[f])
    assert.deepEqual(h.Sizes,[p.label])
    assert.deepEqual([h.OD,h.Insulation,h.Load],[fit.od,fit.insulation,fit.load])
    assert.equal(h.SimulatedFit,!!p.training.reference);assert.equal(h.Joints,1);assert.ok(h.Triangles>0&&h.Gap<=h.Allowance)
    assert.equal(h.Reconnected,counts.get(h.Target))
   }
  }
 }
 command({op:'open',key,revision,design},inspect(design,new Map(counts)))
 for(const [host,which,patch] of edits){
  const p=design.custom[which==='*'?0:which]
  const target=which==='*'?'*':p.uid
  const fit={...p.training.demand.fit,...patch}
  const updated=resizeProducts(design,target,fit,approvals,available)
  const data={op:'prepare',key,revision,host,next:revision+1,design:updated}
  if(negative&&revision===1){
   for(const failAfter of [0,design.custom.length,design.custom.length*3-1]){
    command({...data,host:'web',failAfter},r=>assert.match(r.Error,/Injected/))
    command({op:'inspect',key,revision},inspect(design,new Map(counts)))
   }
   const wrong=structuredClone(updated);wrong.custom.at(-1).width+=5
   command({...data,host:'web',design:wrong},r=>assert.match(r.Error,/Stale/))
   command({op:'inspect',key,revision},inspect(design,new Map(counts)))
  }
  if(host!=='web'){
   command({op:'edit',key,revision,host,target,...fit},r=>{
    assert.equal(r.Error,null);assert.equal(r.Edit.Target,target);assert.equal(r.Edit.Name,host)
   })
   if(negative&&revision===1)command({...data,design},r=>assert.match(r.Error,/differs/))
  }
  for(const [i,t] of updated.custom.entries()){
   if(target!=='*'&&t.uid!==target){assert.equal(t.label,design.custom[i].label);continue}
   counts.set(t.uid,counts.get(t.uid)+1)
   assert.equal(t.uid,design.custom[i].uid)
   const row=partRow(bill(updated),i)
   assert.equal(row.label,t.label);assert.ok(row.dimensions.includes(fit.load+' kN'))
   if(familyIds.has(t.training.demand.code)&&fit.load>5)assert.notEqual(t.label,initial.custom[i].label)
  }
  command(data,inspect(updated,new Map(counts)))
  command({op:'commit',key,revision},inspect(updated,new Map(counts)))
  revision++;design=updated
 }
 command({op:'close',key,revision},r=>assert.equal(r.Error,null))
}
assert.equal(available.size,99)
for(const code of available){
 const d=setup(code),load=+d.s.load
 const original=d.custom[0].training.demand.fit
 exercise(d,[['Plant',0,{od:219.1,insulation:25}],['E3D',0,{od:88.9,insulation:50}],['Smart',0,{od:141.3,insulation:80}],['web',0,original]])
 exercise(d,['web',...hosts,'web'].map((name,i)=>[name,0,{load:familyIds.has(code)?[6,2,6,2,6][i]:+(load+[.1,.2,.15,.05,0][i]).toFixed(2)}]))
}
let diametersTested=0,insulationsTested=0
for(const code of available){
 const d=setup(code),demand=d.custom[0].training.demand,{fit}=demand
 for(const [field,options] of [['od',[168.3,88.9,114.3,219.1,273,60.3,...diameters.map(r=>r[1])]],['insulation',[25,50,0,80,100,130,150,180,200,10,20,30,40,45,65,1]]]){
  const other=options.find(v=>v!==fit[field]&&resolve({...demand,fit:{...fit,[field]:v}},approvals,available).pick)
  if(other===undefined)continue
  if(field==='od')diametersTested++;else insulationsTested++
  exercise(d,[...hosts,'web'].map((name,i)=>[name,0,{[field]:i%2?fit[field]:other}]))
 }
}
assert.equal(diametersTested,77)
assert.equal(insulationsTested,46)
const group=setup('PA10')
group.custom.push(setup('PA10').custom[0],setup('TR').custom[0])
assert.throws(()=>resizeProducts(group,'*',{load:249},approvals,available))
assert.throws(()=>validateProducts(group,[],available))
assert.throws(()=>validateProducts({...group,custom:[group.custom[0],group.custom[0]]},approvals,available))
exercise(group,[['Plant',0,{od:168.3}],['E3D','*',{load:2.1}],['Smart',2,{load:6}],['web',1,{od:88.9}]],true)
const dir=mkdtempSync(join(tmpdir(),'phs-catalogue-'))
try{
 const file=join(dir,'cases.jsonl')
 writeFileSync(file,commands.join('\n'))
 const res=spawnSync('dotnet',['run','--project','native/simulations/Simulate.csproj','-c','Release','--','--assembly',file],{encoding:'utf8',windowsHide:true,timeout:240000,maxBuffer:32*1024*1024})
 assert.equal(res.status,0,res.error?.message||res.stderr)
 const result=res.stdout.split(/\r?\n/).filter(l=>l.startsWith('{')).map(s=>JSON.parse(s))
 assert.equal(result.length,checks.length)
 for(const [i,check] of checks.entries())check(result[i])
 console.log('PASS 99 simulated or exact OD and insulation sweeps, 77 exact OD, 46 exact insulation, 99 catalogue families × 3 persistent hosts, both directions, repeat occurrences, rollback and BOM duty')
}finally{rmSync(dir,{recursive:true,force:true})}

