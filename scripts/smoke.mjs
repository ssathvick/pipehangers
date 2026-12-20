// Run only against our own ephemeral loopback server. No cloud or persistent accounts.
import {preview} from 'vite'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {makeDesign} from '../src/drawing.ts'
import {documents} from '../src/catalog.ts'
import {createHash} from 'node:crypto'

delete process.env.PHS_PRODUCT_DESIGNER
delete process.env.PHS_PRODUCT_MANAGER
const server=await preview({mode:'smoke',preview:{port:0,host:'127.0.0.1',open:false}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const call=(path,headers={},body)=>fetch(origin+path,{headers:{...headers,Origin:origin,'Content-Type':'application/json','X-PHS-Project':'1'},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
async function register(name){
 const r=await call('/api/account/register',{},{email:name+'@example.test',password:randomBytes(22).toString('hex')})
 assert.equal(r.status,200)
 const {account}=await r.json()
 assert.equal(account.role,null)
 return {Cookie:r.headers.get('set-cookie').split(';')[0],'X-PHS-Editor':account.scope}
}
try{
 assert.equal(server.config.mode,'smoke')
 assert.ok((await (await call('/')).text()).includes('id="root"'))
 const {items}=await (await call('/api/catalog')).json()
 assert.equal(items.length,99)
 assert.equal(new Set(items.map(p=>p.id)).size,99)
 for(const p of items)assert.equal((await call(p.img)).headers.get('content-type')?.startsWith('image/'),true,p.id)
 for(const doc of documents){
  const file=readFileSync('dist/client/catalogues/'+doc.file)
  assert.equal(createHash('sha256').update(file).digest('hex'),doc.sha256,doc.file)
 }
 const template='PHS-Consolidated-Engineering-Return.xlsx'
 assert.deepEqual(Buffer.from(await (await call('/'+template)).arrayBuffer()),readFileSync('public/'+template))
 console.log('Built site, 99 listings and thumbnails, '+documents.length+' PDF checksums and workbook passed.')
 assert.equal((await call('/api/projects')).status,401)
 const designer=await register('author'),manager=await register('reviewer')
 assert.equal((await call('/api/catalog/engineering',designer)).status,403)
 process.env.PHS_PRODUCT_DESIGNER=designer['X-PHS-Editor']
 process.env.PHS_PRODUCT_MANAGER=manager['X-PHS-Editor']
 for(const [role,headers] of [['designer',designer],['manager',manager]]){
  assert.equal((await (await call('/api/catalog/manage',headers)).json()).role,role)
  const r=await call('/api/demo/workbook/catalog/engineering',{...headers,'X-PHS-Simulation':'workbook-v1'})
  assert.equal(r.status,200)
  assert.equal(r.headers.get('X-PHS-Demo'),'workbook')
  assert.equal(r.headers.get('X-PHS-Simulation'),'workbook-v1')
 }
 const created=await call('/api/projects',designer,{design:makeDesign(),revision:0})
 assert.equal(created.status,201)
 const {id}=await created.json()
 assert.equal((await call('/api/projects/'+id,designer)).status,200)
 assert.equal((await call('/api/projects/'+id,manager)).status,404)
 console.log('Roles, demo isolation headers, save, reopen and cross-account denial passed.')
}finally{
 await server.close()
}
