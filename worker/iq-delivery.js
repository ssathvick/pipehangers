import {mailRequest,fromAddress} from './mail.js'
// The revision is the outbox entry. A delivery attempt never controls an approval.
// Both transports default to simulation. Only server configuration can enable a named room.
const headings={requested:'Director approval requested',approved:'Approved by Director',returned:'Returned for correction'}
const guidance={
 requested:'Please review the submission and approve it or return it for correction.',
 approved:'The review is complete. Open SupportIQ to see the approved results.',
 returned:'Read the correction request in SupportIQ, revise the submission and submit it again.'
}
const rooms=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const phone=/^\+[1-9]\d{6,14}$/
const address=/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/
const channels=['email','whatsapp']
const status=(room,channel,env)=>rooms.test(room)&&env['PHS_IQ_'+channel.toUpperCase()+'_ROOM']===room?'pending':'simulated'

// No raw spreadsheet answers, rates, attachments, tokens or reviewer free text go off site.
export function compose(notice,room,version,env){
 const target=notice.target||(notice.kind==='requested'?'Director':'Engineering')
 const title=headings[notice.kind].replace('Director',notice.reviewer||'Director'),jobs=notice.jobs.join(', ')
 const link='https://pipehangers.co.in/?demo='+room+'&review='+version+'#supportiq/cloud'
 const subject='[PHS SupportIQ demo] '+title+' · '+jobs
 const text=['Hello '+target+',',title+' · '+jobs,notice.source+' · Workspace '+room.slice(0,8)+' · Version '+version,
  guidance[notice.kind],'Sign in to review\n'+link,'Training only. No commercial or manufacturing release.'].join('\n\n')
 const variables={'1':title,'2':jobs,'3':link}
 const chat='PHS SupportIQ demo\n'+title+'\nEnquiry '+jobs+'\nSign in to review '+link+'\nTraining use only.'
 return {target,link,subject,text,chat,variables,email:status(room,'email',env),whatsapp:status(room,'whatsapp',env)}
}
function requestFor(channel,msg,key,env){
 const recipient='PHS_IQ_'+msg.target.toUpperCase().replaceAll(' ','_')
 if(channel==='email'){
  const from=env.PHS_IQ_EMAIL_FROM,to=env[recipient+'_EMAIL']
  if(env.PHS_RESEND_KEY||env.PHS_MAIL_SIGNING_KEY)return address.test(to)&&to!==fromAddress
   ?mailRequest(env,to,msg.subject,msg.text,env.PHS_RESEND_KEY?key:undefined):undefined
  if(!address.test(from)||!address.test(to)||!env.PHS_IQ_RESEND_KEY||to===from)return
  return ['https://api.resend.com/emails',{
   headers:{Authorization:'Bearer '+env.PHS_IQ_RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':key},
   body:JSON.stringify({from,to:[to],subject:msg.subject,text:msg.text})
  }]
 }
 const account=env.PHS_IQ_TWILIO_ACCOUNT,sid=env.PHS_IQ_TWILIO_KEY,secret=env.PHS_IQ_TWILIO_SECRET
 const to=env[recipient+'_WHATSAPP'],from=env.PHS_IQ_WHATSAPP_FROM
 const template=env.PHS_IQ_WHATSAPP_TEMPLATE,service=env.PHS_IQ_TWILIO_SERVICE
 if(env[recipient+'_WHATSAPP_OPT_IN']!=='yes'||!phone.test(to)||!phone.test(from)||to===from||
  !/^AC[0-9a-f]{32}$/i.test(account)||!/^SK[0-9a-f]{32}$/i.test(sid)||!secret||
  !/^HX[0-9a-f]{32}$/i.test(template)||!/^MG[0-9a-f]{32}$/i.test(service))return
 return ['https://api.twilio.com/2010-04-01/Accounts/'+account+'/Messages.json',{
  headers:{Authorization:'Basic '+btoa(sid+':'+secret),'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({From:'whatsapp:'+from,To:'whatsapp:'+to,MessagingServiceSid:service,
   ContentSid:template,ContentVariables:JSON.stringify(msg.variables)}).toString()
 }]
}
export async function dispatchMessages(db,env,room,version,msg,send=fetch){
 // Only the winning revision may dispatch. Never replay simulated history after activation.
 return Promise.allSettled(channels.map(async channel=>{
  if(msg[channel]!=='pending'||status(room,channel,env)!=='pending')return
  const claimed=await db.prepare("INSERT INTO phs_iq_demo_delivery(room,version,channel,state,attempted) VALUES(?,?,?,'sending',?) ON CONFLICT DO NOTHING RETURNING version")
   .bind(room,version,channel,new Date().toISOString()).first()
  if(!claimed)return
  let state='unconfigured',ref=null
  try{
   const spec=await requestFor(channel,msg,'supportiq/'+room+'/'+version+'/'+channel,env)
   if(spec){
    state='unknown'
    const [url,init]=spec
    const response=await send(url,{...init,method:'POST',redirect:'manual',signal:AbortSignal.timeout(6500)})
    if(response.ok){
     const result=await response.json()
     const key=channel==='email'?result.id:result.sid
     if(typeof key==='string'&&key.length&&key.length<=128){
      ref=key
      state=['failed','undelivered','canceled'].includes(result.status)?'rejected':'accepted'
     }
    }else if(response.status>=400&&response.status<500)state='rejected'
   }
  }catch{state='unknown'}
  await db.prepare('UPDATE phs_iq_demo_delivery SET state=?,provider_reference=? WHERE room=? AND version=? AND channel=?')
   .bind(state,ref,room,version,channel).all()
 }))
}
export const channelJoin=" LEFT JOIN phs_iq_demo_delivery em ON em.room=v.room AND em.version=v.version AND em.channel='email' LEFT JOIN phs_iq_demo_delivery wa ON wa.room=v.room AND wa.version=v.version AND wa.channel='whatsapp' "
export function deliveryView(row,notice){
 if(!notice?.delivery)return
 const {variables,...info}=notice.delivery
 for(const channel of channels){
  const result=row[channel+'_state']
  if(info[channel]==='pending'){
   const busy=!result||result==='sending'
   info[channel]=busy?Date.now()-Date.parse(row.updated)>120000?'unknown':'pending':result
  }
 }
 return info
}
