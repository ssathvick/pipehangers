import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
export function clients(server,DB,origin){
 const logins=new Map()
 async function create(name){
  const res=await server.fetch(new Request(origin+'/api/account/register',{method:'POST',headers:{origin,'Content-Type':'application/json','X-PHS-Project':'1'},body:JSON.stringify({email:name+'@example.test',password:randomBytes(24).toString('hex')})}),{DB,PHS_LOCAL_ACCOUNTS:true})
  assert.equal(res.status,200)
  return res.headers.get('set-cookie').split(';')[0]
 }
 return name=>{
  if(!logins.has(name))logins.set(name,create(name))
  return logins.get(name)
 }
}

