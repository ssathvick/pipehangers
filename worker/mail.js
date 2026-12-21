// The PHP endpoint holds only the public verification key. No mailbox password leaves cPanel.
const encoder=new TextEncoder()
const host='https://authmail.pipehangers.co.in'
export const fromAddress='info@pipehangers.co.in'
export async function mailRequest(env,to,subject,text,id=crypto.randomUUID()){
 // Signed cPanel is used only by installations without a transactional provider.
 // Never resend through another transport on a timeout or ambiguous response.
 if(env.PHS_RESEND_KEY){
  return ['https://api.resend.com/emails',{
   headers:{'Content-Type':'application/json','User-Agent':'PHS/1.0',
    Authorization:'Bearer '+env.PHS_RESEND_KEY,'Idempotency-Key':'phs/'+id},
   body:JSON.stringify({from:'Pipe Hangers & Supports <'+fromAddress+'>',reply_to:fromAddress,to:[to],subject,text})
  }]
 }
 const bytes=Uint8Array.from(atob(env.PHS_MAIL_SIGNING_KEY),s=>s.charCodeAt(0))
 const key=await crypto.subtle.importKey('pkcs8',bytes,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])
 const body=JSON.stringify({id,issued:Math.floor(Date.now()/1000),from:fromAddress,to,subject,text})
 const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(body))
 // HostGator's shared hosting front end expects this static acknowledgement cookie.
 return [host+'/send.php',{headers:{Cookie:'humans_21909=1','User-Agent':'PHS-Mail/1.0 (+https://pipehangers.co.in/)','Content-Type':'application/json','X-PHS-Signature':btoa(String.fromCharCode(...new Uint8Array(signature)))},body}]
}
const copy={
 register:['Verify your PHS email address','finish creating your PHS account'],
 confirm:['Confirm your PHS email address','verify the email on your existing PHS account'],
 reset:['Reset your PHS password','set a new PHS password'],
 welcome:['Welcome to Pipe Hangers & Supports','Your email address is verified. Open PHS Draw and PHS CAD from https://pipehangers.co.in/#projects. SupportIQ access is assigned separately by your administrator.'],
 changed:['Your PHS password was changed','Your password changed and previous sign-ins were revoked. If you did not request this, contact us immediately.']
}
export async function accountMail(env,email,kind,code){
 const [subject,detail]=copy[kind]
 const message=code?'Use this code to '+detail+':\n\n'+code+'\n\nIt expires in 10 minutes. Enter it only at https://pipehangers.co.in/. Do not share this code. If you did not request it, you can ignore this email.':detail
 const text=message+'\n\nPipe Hangers & Supports\n'+fromAddress
 // Record only the delivery stage and classification. The body, code, address
 // and headers must never enter the worker logs.
 let stage='sign',status=0,format='unknown'
 try{
  const [url,init]=await mailRequest(env,email,subject,text)
  stage='connect'
  const result=await fetch(url,{...init,method:'POST',redirect:'manual',signal:AbortSignal.timeout(12000)})
  status=result.status
  stage='acknowledge'
  format=result.headers.get('content-type')?.includes('application/json')?'json':'other'
  if(!result.ok||format!=='json')throw Error('Unconfirmed')
  const receipt=await result.json()
  if(!receipt||typeof receipt.id!=='string'||!receipt.id.trim()||receipt.id.length>128||receipt.error||
    (!env.PHS_RESEND_KEY&&receipt.id!==JSON.parse(init.body).id))throw Error('Unconfirmed')
 }catch(e){
  const cause=String(e?.message).match(/redirect|blocked|forbidden|dns|network|certificate|tls|timeout|disallowed|subrequest|connection|resolve|socket|hostname|fetch failed/i)?.[0]||'unclassified'
  console.error('PHS mail delivery',stage,status,format,e?.name||'Error',cause)
  throw Error('Mail delivery unavailable')
 }
}
