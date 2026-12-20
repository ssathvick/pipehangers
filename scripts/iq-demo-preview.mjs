// Loopback only. Temporary role accounts and an in-memory database, never a hosted deployment.
import {preview} from 'vite'
import {randomUUID} from 'node:crypto'
import {writeFileSync,readFileSync,mkdtempSync,unlinkSync} from 'node:fs'
import {resolve,join,relative,isAbsolute,sep} from 'node:path'
import {tmpdir} from 'node:os'
import {roles} from '../src/iqProcess.ts'
const [input,credentials]=process.argv.slice(2)
const path=credentials?resolve(credentials):join(mkdtempSync(join(tmpdir(),'phs-')),'logins.txt')
for(const file of [input,path].filter(Boolean)){
 const rel=relative(process.cwd(),resolve(file))
 if(!isAbsolute(rel)&&!rel.startsWith('..'+sep))throw Error('Keep private data and login files outside the repository.')
}
const store=input?JSON.parse(readFileSync(input,'utf8')):{
 format:'phs-supportiq-1',
 jobs:['22925','23495','23924'].map((number,i)=>({
  number,client:'Practice',project:'Training example',
  lines:[{tag:['4065','DS-01','FWSP-12'][i],qty:1,hot:5000,span:1600,travel:5,ins:0,dn:100,temp:50,kind:'Variable',mount:'B'}]
 }))
}
process.env.PHS_IQ_PREVIEW_ISOLATED='1'
process.env.PHS_IQ_MANAGER_LIMIT='500000'
const port=Number(process.argv[4]||5239)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Use a valid local preview port.')
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:!!process.argv[4]},logLevel:'error'})
const root='http://127.0.0.1:'+server.httpServer.address().port,room=randomUUID(),url=root+'/?demo='+room+'#supportiq/cloud'
const headers={'Content-Type':'application/json',Origin:root,'X-PHS-Project':'1'}
const logins=['PHS SupportIQ | Temporary local rehearsal',url,'Use one account at a time or separate browser profiles. These logins expire when this local preview stops.','No email, WhatsApp, customer delivery, live catalogue or production database connection.','']
try{
 let engineering
 for(const role of roles){
  const email=role.toLowerCase().replaceAll(' ','-')+'@example.test',password=randomUUID()
  const r=await fetch(root+'/api/account/register',{method:'POST',headers,body:JSON.stringify({email,password})})
  if(!r.ok)throw Error('Local account creation failed for '+role)
  const scope=(await r.json()).account.scope
  process.env['PHS_IQ_'+role.toUpperCase().replaceAll(' ','_')]=scope
  if(role==='Engineering')engineering={Cookie:r.headers.get('set-cookie').split(';')[0],'X-PHS-Editor':scope}
  logins.push(role,email,password,'')
 }
 const response=await fetch(root+'/api/demo/'+room+'/supportiq',{method:'POST',headers:{...headers,...engineering,'X-PHS-Simulation':'workbook-v1'},body:JSON.stringify({action:'save',version:0,store})})
 if(!response.ok||response.headers.get('X-PHS-Demo')!==room)throw Error('Isolated save failed.')
 const state=await response.json()
 if(state.role!=='Engineering'||state.enabled.length!==roles.length)throw Error('Check local roles.')
 writeFileSync(path,logins.join('\r\n'),{flag:'wx',mode:0o600})
 if(!credentials)process.once('exit',()=>{try{unlinkSync(path)}catch{}})
 console.log('Temporary login file',path)
 console.log('Local rehearsal ready',url,state.store.jobs.map(j=>j.number).join(', '),state.enabled.length,'temporary roles. Stop with Ctrl+C.')
}catch(e){server.httpServer.close();throw e}
