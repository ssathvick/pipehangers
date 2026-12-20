import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compose,deliveryView,dispatchMessages} from '../worker/iq-delivery.js'
import {openDatabase} from '../scripts/preview-db.mjs'

const room='4090cdd8-18ed-40ca-a5ee-3543aeb43df8'
const env={
 PHS_IQ_EMAIL_ROOM:room,PHS_IQ_WHATSAPP_ROOM:room,
 PHS_IQ_ENGINEERING_EMAIL:'eng@example.invalid',PHS_IQ_DIRECTOR_EMAIL:'director@example.invalid',
 PHS_IQ_ENGINEERING_WHATSAPP:'+12025550121',PHS_IQ_DIRECTOR_WHATSAPP:'+12025550122',
 PHS_IQ_ENGINEERING_WHATSAPP_OPT_IN:'yes',PHS_IQ_DIRECTOR_WHATSAPP_OPT_IN:'yes',
 PHS_IQ_WHATSAPP_FROM:'+12025550123',PHS_IQ_EMAIL_FROM:'demo@example.invalid',PHS_IQ_RESEND_KEY:'fake-email',
 PHS_IQ_TWILIO_ACCOUNT:'AC'+'a'.repeat(32),PHS_IQ_TWILIO_KEY:'SK'+'b'.repeat(32),PHS_IQ_TWILIO_SERVICE:'MG'+'c'.repeat(32),
 PHS_IQ_TWILIO_SECRET:'fake-sender',PHS_IQ_WHATSAPP_TEMPLATE:'HX'+'e'.repeat(32)
}
const sample=kind=>({kind,jobs:['22925','23495'],source:'Excel return v2',detail:'Private reason, amount 99500'})
const attempts=db=>db.prepare('SELECT version,channel,state FROM phs_iq_demo_delivery ORDER BY version,channel').bind().all().results
test('Demo notifications use two persisted previews without sending or replaying on configuration changes',async()=>{
 const db=openDatabase()
 try{
  let sends=0
  for(const kind of ['requested','approved','returned']){
   const plan=compose(sample(kind),room,2,{})
   const data=deliveryView({}, {delivery:plan})
   assert.equal(data.email,'simulated')
   assert.equal(data.whatsapp,'simulated')
   assert(!JSON.stringify(data).includes('99500'))
   assert.equal(data.target,kind==='requested'?'Director':'Engineering')
   assert(data.text.includes(data.link)&&data.chat.includes(data.link))
   assert.equal(compose(sample(kind),'workbook',2,env).email,'simulated')
   await dispatchMessages(db,env,room,2,plan,async()=>{sends++})
  }
  assert.equal(sends,0);assert.equal(attempts(db).length,0)
 }finally{db.close()}
})
test('Resend and Twilio requests use only the intended role and one attempt for each successful revision',async()=>{
 const db=openDatabase()
 try{
  const calls=[]
  const fake=async(url,init)=>{
   calls.push({url,...init})
   return Response.json(url.includes('twilio')?{sid:'mock-twilio',status:'queued'}:{id:'mock-resend'},{status:201})
  }
  for(const [i,kind] of ['requested','returned','requested','approved'].entries()){
   const msg=compose(sample(kind),room,i+1,env)
   const role=kind==='requested'?'DIRECTOR':'ENGINEERING'
   const dispatch=()=>dispatchMessages(db,env,room,i+1,msg,fake)
   await Promise.all([dispatch(),dispatch()])
   const pair=calls.slice(i*2)
   assert.equal(pair.length,2)
   const em=pair.find(c=>c.url==='https://api.resend.com/emails'),wa=pair.find(c=>c.url.endsWith('/Messages.json'))
   assert.equal(em.headers['Idempotency-Key'],'supportiq/'+room+'/'+(i+1)+'/email')
   assert.deepEqual(JSON.parse(em.body).to,[env['PHS_IQ_'+role+'_EMAIL']])
   assert.equal(JSON.parse(em.body).text,msg.text)
   const body=new URLSearchParams(wa.body)
   assert.equal(body.get('To'),'whatsapp:'+env['PHS_IQ_'+role+'_WHATSAPP'])
   assert.equal(body.get('ContentSid'),env.PHS_IQ_WHATSAPP_TEMPLATE)
   assert.equal(body.get('MessagingServiceSid'),env.PHS_IQ_TWILIO_SERVICE)
   assert.deepEqual(JSON.parse(body.get('ContentVariables')),msg.variables)
   assert.equal(body.has('Body'),false)
   assert(!JSON.stringify(pair).includes('99500'))
  }
  assert.equal(attempts(db).length,8)
  assert(attempts(db).every(x=>x.state==='accepted'))
 }finally{db.close()}
})
test('Failure isolation, consent and unknown results never masquerade as a delivered message',async()=>{
 const db=openDatabase()
 try{
  const msg=compose(sample('requested'),room,1,env)
  let count=0
  const fake=async url=>{
   count++
   if(url.includes('twilio'))throw Error('simulated disconnect')
   return Response.json({error:'blocked'},{status:403})
  }
  await dispatchMessages(db,{...env,PHS_IQ_DIRECTOR_WHATSAPP_OPT_IN:'no'},room,1,msg,fake)
  await dispatchMessages(db,{...env,PHS_IQ_RESEND_KEY:''},room,2,compose(sample('requested'),room,2,env),fake)
  assert.equal(count,2)
  assert.deepEqual(attempts(db).map(v=>v.state),['rejected','unconfigured','unconfigured','unknown'])
  assert.equal(deliveryView({updated:'2020-01-01'}, {delivery:msg}).whatsapp,'unknown')
 }finally{db.close()}
})
