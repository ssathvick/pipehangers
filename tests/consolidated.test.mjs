import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,writeFileSync} from 'node:fs'
import {DOMParser} from '@xmldom/xmldom'
import {randomUUID} from 'node:crypto'
import {readConsolidated} from '../src/readConsolidated.ts'
import {workbook21,index21,key21,plan21} from '../src/consolidated.ts'
import {readReturn} from '../src/readReturn.ts'
import {ids17,fields17} from '../src/mountRules.ts'
import {caseById} from '../src/geometryRules.ts'
import {families} from '../src/familyRules.ts'
import {register} from '../worker/engineering-rules.js'
import {approvedReference,releasedAssembly} from '../src/approvedPipe.ts'
import {makeDesign} from '../src/drawing.ts'
import {bill} from '../src/materials.ts'
import {scheduleParts} from '../worker/link.js'
import {springRow,setH3} from '../src/selection.ts'
import {clients} from './client.mjs'
import {initialEntries,editable} from '../src/listing.ts'
import {openDatabase} from '../scripts/preview-db.mjs'
import worker from '../worker/index.js'
globalThis.DOMParser=DOMParser
const room=randomUUID()
const file=name=>new File([readFileSync('public/'+name)],name)
const blank=await readConsolidated(file(workbook21),room)
const sample=await readReturn(file('PHS-SIMULATION-Workbook.xlsx'),true)
const check=p=>plan21(p,register,1)
function values17(c){
 const f=c.family,id=c.id,jacket=id==='G080',seat=jacket?c.seat:c.od,bore=seat+(f==='PCL'?6:4)
 return {decision:'Confirm',checker:'QA verifier',author:'QA author',date:46001,route:'Special drawing',code:'QA-'+id,material:'TEST-GRADE',limit:3,low:0,high:80,bearing:jacket?'Jacket':'Bare pipe',seat,width:f==='PA7'?180:f==='PCL'?220:90,access:15,bore,minGap:0,maxGap:2,jacket:jacket?'Continuous':c.insulation?'Cut back':'No insulation',layer:f==='PA8'?'None':'Liner',free:3,fitted:2,length:30,pieces:2,plate:6,eye:16,depth:140,spacing:500,axisC:-8,dimD:20,type:'Grip PA8',clipbore:bore,turn:45,clips:2,centre:140,rise:200,base:f==='PCL'?220:360,breadth:55,hole:16,pitch:f==='PA8'?bore+16:270,reach:180,threaded:50,bend:bore/2}
}
function filled(){
 const p=structuredClone(blank)
 const set=(n,id,v)=>{
  const row=p.tabs[n].rows.find(x=>x[0]===id)
  assert(row,id)
  assert.equal(v.length,row.length-1,id)
  row.splice(1,row.length-1,...v.map(String))
 }
 const date='46001',a='Demo Designer',b='Demo Verifier'
 p.tabs[0].rows[0]=['Demo R01',date,a,'user@example.test','Private package','Demo only']
 for(const id of index21[2].ids)set(2,id,['Standard range','Confirm','Approved limits','DWG 21','B','Sheet 1',a,b,date])
 for(const k of [3,4])set(k,index21[k].ids[0],['Direct','Detail 1','DWG 21 B',''])
 const rod=index21[5].ids[0]
 set(5,rod,['Adopt PDF','M8–M16','M16 RH','Test-CS',2,400,1200,'By drawing','Detail 2','See limit','Correct PDMS','DWG 21 B',a,b,date])
 set(6,'H01',['Correct',2600,113729,204729,35,126729,'Linear','DWG B',a,b,date])
 for(const id of ['H04','H05'])set(7,id,['Confirm','Operating scope','DWG B',a,date,b,date])
 set(8,'P01',['Client action','Line list','DWG B',a,date,b,date])
 set(9,'LIB-A1',['Hold','Owner review','','','','',''])
 for(const w of sample){
  set(10,w.id,[...w.sign.slice(0,-1),date])
  w.answers.forEach(([x,y],j)=>set(11,w.id+'.'+String(j+1).padStart(2,'0'),['Direct',x,y]))
  p.extra[w.id]=w.extra
 }
 for(const f of families){
  for(const q of f.fields)set(12,q.id,['Attachment','test.pdf','Test rev B'])
  p.sizes.push({id:f.code,row:{item:f.code==='PS'?'PS1-100-3-400':f.code==='PS4'?'PS4-100-3-400':'TEST01',service:'QA service',axis:'Vertical',orientation:f.code==='STRUT-RISER'?'Vertical':'Horizontal',dn:'100',od:'114.3',lag:f.code==='TR'?'30':'0',min:'1',max:'5',low:'-10',high:'55',width:'400',depth:'320',height:'350',span:'950',ref:'Private test drawing rev B'}})
 }
 for(const id of ['F08.02','F09.02'])set(12,id,['PS editions','See tab','Drawing rev B'])
 for(const id of index21[13].ids)set(13,id,['Complete','T1','T2','Detail 1',''])
 for(const id of index21[14].ids){
  const c=caseById.get(id)
  set(14,id,['Confirm','IT-'+id,'TEST-GRADE',c.seat,160,15,3,0,80,'DWG 100 p1','R1',b,'Checked fit',a,date])
  if(!ids17.includes(id))continue
  const v=values17(c)
  set(15,id,[v.bearing,v.jacket,v.layer,'B p.23',b,v.seat,v.width,v.access])
  for(const [key,n] of fields17(c.family)){
   const field=id+'.'+n
   if(index21[16].ids.includes(field)&&!(v.layer==='None'&&n>=58&&n<=65))set(16,field,['Direct',v[key]??'Detail '+key,'DWG 21 B'])
  }
  p.extra[id]={axis:'Vertical'}
 }
 p.extra.G001={axis:'Vertical',width:'400',height:'420',depth:'160',span:'500'}
 set(3,'R-H1.01',['Schedule','V001','DWG 2',''])
 set(17,'V001',['R-H1.01','H1','H1-EX','100','114.3','CS','20','Vertical','Offset',30,'mm','1','DWG B',b])
 set(18,'B001',['VSG','TEST01','Assembly',1,'set','Included','CS 1','Paint','Fixed',2,'Cert','DWG 4',b])
 set(19,'E001',['H1','Accepted','A','20','PASS','2','DWG 1','BOM','ok','Doc 1',b])
 set(20,'DOC001',['Private drawing','Rev 1',date,'VSG','1','Drawing',a,b,''])
 const gates={A01:index21[2].ids,A02:[rod,'R-H1.01'],A03:['H01'],A04:families.map(f=>f.code),A05:index21[10].ids,A06:index21[14].ids,A07:['G001'],A08:['B001']}
 gates.A11=[...new Set(Object.values(gates).flat())]
 for(const [id,codes]of Object.entries(gates))set(1,id,['QA return',a,b,date,'Approve',codes.join(','),'Demo manager',date,'Private signed release','On approval'])
 return p
}
const full=filled()
if(process.env.C21_FIXTURE)writeFileSync(process.env.C21_FIXTURE,JSON.stringify(full))
test('all 21 worksheets, IDs, signed scope, schedules, linked dimensions, held and numeric decisions',async()=>{
 assert.equal(index21.length,21)
 assert(check(blank).errors.length)
 await assert.rejects(readConsolidated(file('PHS-17-Mounting-Engineering-Return.xlsx'),room),/21-sheet/)
 const plan=check(full)
 assert.deepEqual(plan.errors.slice(0,6),[])
 assert.equal(plan.output.profiles.filter(a=>a.imported).length,61)
 assert.equal(plan.output.profiles.filter(a=>a.kind==='geometry222').length,205)
 assert.equal(plan.output.springs.length,1)
 assert.equal(plan.output.profiles.find(a=>a.family==='VSG'&&a.kind==='family').grade,'CS 1')
 for(let i=0;i<21;i++){
  const p=structuredClone(full)
  p.tabs[i].stamp='modified'
  assert.ok(check(p).errors.length)
 }
 for(const [i,row,col,v]of [[6,0,2,'2802'],[14,0,4,'250'],[5,0,3,'M20'],[1,0,3,'Demo Designer'],[3,0,1,'See ID'],[17,0,1,'missing'],[18,0,4,'-2'],[20,0,3,'xxx'],[15,0,6,'invalid']]){
  const p=structuredClone(full);p.tabs[i].rows[row][col]=v
  assert.ok(check(p).errors.length,[i,row,col].join(','))
 }
 const no=structuredClone(full);no.room=''
 assert.ok(check(no).errors.some(s=>s.includes('Demo mode')||s.includes('demo workspace')))
})
test('one review, independent approval, workspace isolation, publication, three host inputs and suspension',async t=>{
 const DB=openDatabase(),env={DB},origin='https://example.test',cookie=clients(worker,DB,origin),users={}
 t.after(()=>DB.close())
 async function api(role,url,body){
  const r=await worker.fetch(new Request(origin+'/api/'+url,{method:body?'POST':'GET',headers:{'content-type':'application/json',origin,'x-phs-project':'1',...users[role],...(url.startsWith('demo/')?{'x-phs-simulation':'workbook-v1'}:{})},body:body&&JSON.stringify(body)}),env)
  return [r.status,await r.json()]
 }
 for(const role of ['designer','manager','client']){
  const h=users[role]={cookie:await cookie(role)}
  const scope=(await api(role,'account'))[1].account.scope
  h['x-phs-editor']=scope
  if(role!=='client')env['PHS_PRODUCT_'+role.toUpperCase()]=scope
 }
 for(const code of index21[2].ids.filter(k=>!initialEntries.some(x=>x.id===k))){
  const fields={...editable(initialEntries.find(x=>x.id==='PCS')),code}
  const [s,r]=await api('designer','catalog/changes',{id:code,base:0,action:'add',fields,reason:'Test entry'})
  assert.equal(s,201,r.error)
  assert.equal((await api('manager','catalog/changes/'+r.id,{decision:'approved',feedback:'QA'}))[0],200)
 }
 const u='demo/'+room+'/catalog',reg=u+'/engineering',body={code:key21,base:0,data:{consolidated:full}}
 assert.equal((await api('manager',reg,body))[0],403)
 assert.equal((await api('designer','catalog/engineering',body))[0],422)
 const bad=structuredClone(body);bad.data.consolidated.tabs[14].rows[0][4]='999'
 assert.equal((await api('designer',reg,bad))[0],422)
 const [s,r]=await api('designer',reg,body)
 assert.equal(s,201,r.error)
 assert.equal((await api('designer',reg,body))[0],409)
 assert.equal((await api('designer',u))[1].connections.length,0)
 const decide={verified:true,feedback:'Reviewed all signs',decision:'approved'},path=reg+'/'+r.id
 assert.equal((await api('designer',path,decide))[0],403)
 assert.equal((await api('manager',path,{...decide,verified:false}))[0],422)
 assert.equal((await api('manager',path,decide))[0],200)
 const pub=(await api('designer',u))[1]
 const demo='demo/'+room+'/plugin-checks'
 const cases=(await api('designer',demo))[1].rows
 assert.equal(cases.filter(r=>r.parts?.[0].approvedSchedule).length,21)
 assert.equal(cases.filter(r=>r.mount?.length).length,8)
 assert.equal((await api('designer',demo+'?range=mounts'))[1].rows.filter(r=>r.parts).length,17)
 assert.equal(pub.engineeringRevision,1)
 assert.doesNotMatch(JSON.stringify(pub),/Private package|Demo Designer|Private drawing|Private signed|user@example/)
 assert.ok(pub.items.find(x=>x.id==='PA4').attributes.some(a=>a.value.includes('M16 RH')))
 setH3(pub.springs);assert.equal(springRow('VS1-H3-A').rate,2600);setH3([]);assert.ok(springRow('VS1-H3-A').hold)
 assert.equal((await api('client','catalog'))[1].engineeringRevision,undefined)
 assert.equal((await api('designer','demo/workbook/catalog'))[1].engineeringRevision,undefined)
 const packets=[]
 for(const a of pub.connections.filter(x=>x.imported)){
  const d=makeDesign(),load=Math.max(a.minLoad||0,Math.min(2,a.limit))
  Object.assign(d,releasedAssembly(a,d,String(load),'20'),{uid:randomUUID()})
  const unit=d.custom[0],ref=approvedReference(a,unit,d,d.custom,'')
  d.custom=approvedReference(a,unit,d,d.custom,ref.token).apply()
  const parts=scheduleParts(d,6,pub.connections)
  assert.ok(parts[0].approvedSchedule)
  if(a.grade)assert.equal(bill(d)[0].material,a.grade)
  const mount=cases.find(c=>c.code===a.family)?.mount
  packets.push({tag:'F22-'+a.family,project:'PHS-DEMO-V1',code:a.family,revision:a.rev,parts,nb:a.nb,od:a.od,insulation:d.insulation,vertical:a.dims[6]===1,size:a.item||a.code,mount})
 }
 assert.equal(packets.length,61)
 if(process.env.C21_PACKETS)writeFileSync(process.env.C21_PACKETS,JSON.stringify(packets))
 assert.equal((await api('manager',path,{...decide,decision:'suspend'}))[0],200)
 assert.equal((await api('designer',u))[1].connections.length,0)
})
