// Isolated cross-device acceptance test. Uses synthetic enquiries and two empty browser contexts per login.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {randomUUID} from 'node:crypto'
import {roles} from '../src/iqProcess.ts'
import {planFor} from '../src/iqTourPlan.ts'
import {panels} from '../src/iqWorkbenchPlan.ts'

process.env.PHS_IQ_PREVIEW_ISOLATED='1'
const server=await createServer({server:{host:'127.0.0.1',port:5234,strictPort:true,hmr:false,watch:null},logLevel:'error'})
await server.listen()
const root=server.resolvedUrls.local[0],room=randomUUID(),url=root+'?demo='+room+'#supportiq/cloud'
const browser=await chromium.launch({channel:'chrome',headless:true})
const btn=(p,name)=>p.getByRole('button',{name,exact:true})
const path='/api/demo/'+room+'/supportiq'
const cases=['22925','23495','23924']
const choices=['register','queue','schedule','results','release','order','audit']
const errors=[]
const current=p=>p.locator('.iqCoach select')
async function actor(role,credentials,create){
 const p=await browser.newPage({viewport:create?{width:1360,height:870}:{width:390,height:844}})
 p.setDefaultTimeout(12000)
 p.setDefaultNavigationTimeout(65000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort())
 const response=await p.request.post(root+'api/account/'+(create?'register':'login'),{
  headers:{Origin:root.slice(0,-1),'X-PHS-Project':'1'},data:credentials})
 assert.ok(response.ok(),'Temporary login '+role)
 const {account}=await response.json()
 if(create)process.env['PHS_IQ_'+role.toUpperCase().replace(/ /g,'_')]=account.scope
 if(create&&role==='Engineering'){
  const jobs=cases.map(number=>({number,client:'Practice',project:'Training',lines:[{tag:'one',qty:1,hot:5000,span:1600,travel:5,ins:0,dn:100,temp:50,kind:'Variable',mount:'B'}]}))
  const r=await p.request.post(root.slice(0,-1)+path,{headers:{Origin:root.slice(0,-1),'X-PHS-Editor':account.scope,
   'X-PHS-Simulation':'workbook-v1','X-PHS-Project':'1'},data:{action:'save',version:0,store:{format:'phs-supportiq-1',jobs}}})
  assert.equal(r.status(),200)
 }
 await p.goto(url,{waitUntil:'domcontentloaded'})
 await p.locator('.iqCloud').waitFor({timeout:40000})
 assert.equal(await p.locator('.iqCloud .iqPill').first().textContent(),role)
 return p
}
async function synced(p){
 await p.locator('[data-tour-sync=saved]:visible').first().waitFor()
 assert.ok((await p.locator('.iqCloud>.iqBar p').first().textContent()).includes('v1 ·'))
}
async function start(p,job,mode,action){
 await btn(p,'Guided tour').click()
 const menu=p.locator('.iqTourPicker')
 await menu.getByRole('button',{name:new RegExp('^'+job)}).click()
 await btn(menu,mode).click()
 await btn(menu,action).click()
 await current(p).waitFor()
}
try{
 for(const [i,role] of roles.entries()){
  const credentials={email:'practice-'+i+'@example.test',password:randomUUID()}
  const a=await actor(role,credentials,true)
  if(i===0&&process.argv.includes('--workbench')){
   // Make several UI actions overlap one pending cloud save.
   await a.route('**/supportiq?tour=1',async r=>{
    await new Promise(resolve=>setTimeout(resolve,450))
    await r.continue()
   })
  }
  const modes=['Whole workflow',role+' tasks']
  const expected=(job,mode)=>choices[(i+cases.indexOf(job)+3*modes.indexOf(mode))%choices.length]
  for(const mode of modes)for(const job of cases){
   await start(a,job,mode,'Start tour')
   if(process.argv.includes('--workbench')){
    const steps=planFor(job,role,mode==='Whole workflow'?'team':'mine','Director')
    for(const lesson of steps.filter(t=>t.panel!=null)){
     await current(a).selectOption(lesson.id)
     assert.equal(await current(a).inputValue(),lesson.id)
     const panel=a.locator('[data-iq-panel="'+panels[lesson.panel]+'"]')
     await panel.locator('[data-iq-focus]').waitFor()
     assert.equal(await a.locator('.iqCoach a').getAttribute('href'),(server.config.env.VITE_DOCS_URL||'https://docs.pipehangers.co.in/').replace(/\/*$/,'/')+'#'+lesson.topic)
     if(lesson.check){
      const answers=a.locator('.iqQuiz button')
      await answers.nth(1-lesson.check.correct).click()
      assert(await btn(a.locator('.iqCoach'),'Next').isDisabled())
      await answers.nth(lesson.check.correct).click()
      await btn(a.locator('.iqCoach'),'Next').click()
     }
    }
   }
   await current(a).selectOption(expected(job,mode))
   if(job!=='23924'||mode!==modes[1])await btn(a,'Close guided tour').click()
   await synced(a)
  }
  const b=await actor(role,credentials,false)
  await current(b).waitFor()
  assert.equal(await b.getByLabel('Active enquiry').inputValue(),'23924')
  assert.equal(await current(b).inputValue(),expected('23924',modes[1]))
  if(i===0){
   await current(a).selectOption('queue')
   await synced(a)
   await current(b).selectOption('order')
   await btn(b,'Use cloud position').first().click()
   await synced(b)
   assert.equal(await current(b).inputValue(),'queue')
   await current(b).selectOption(expected('23924',modes[1]))
   await synced(b)
  }
  for(const mode of modes)for(const job of cases){
   await start(b,job,mode,'Resume tour')
   assert.equal(await current(b).inputValue(),expected(job,mode))
   if(process.argv.includes('--workbench')){
    const checks=planFor(job,role,mode==='Whole workflow'?'team':'mine','Director').filter(t=>t.check)
    for(const check of checks){
     const label=await current(b).locator('option[value="'+check.id+'"]').textContent()
     assert.ok(label.startsWith('\u2713'),[role,mode,job,check.id,'missing cloud credit'].join(' '))
    }
   }
   await b.locator('[data-iq-focus]').waitFor()
   assert.ok(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await synced(b)
  }
  if(i===0){
   await b.route('**/supportiq?tour=1',r=>r.abort(),{times:1})
   await current(b).selectOption('quiz')
   await btn(b,'Retry sync').first().click()
   await synced(b)
   await b.locator('.iqQuiz button').last().click()
   await btn(b,'Finish').click()
   await synced(b)
   await a.reload()
   await btn(a,'Guided tour').click()
   await btn(a,'Replay tour').waitFor()
   assert.equal(await a.locator('.iqCoach').count(),0)
  }
  await Promise.all([a.close(),b.close()])
  console.log(role,'resumed all three enquiries in both modes')
 }
 assert.deepEqual(errors,[])
 console.log('42 bookmarks, conflict protection, retry, completion and workspace isolation passed')
}finally{
 await browser.close()
 await server.close()
}
