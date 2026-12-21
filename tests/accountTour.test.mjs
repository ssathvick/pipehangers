import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {accountLessons} from '../src/accountLessons.ts'

test('Each account practice step has a local screenshot and a visible highlight',()=>{
 const manual=readFileSync('docs-site/dist/guides.js','utf8')
 assert.deepEqual(Object.keys(accountLessons),['register','verify','reset','backup'])
 const images=new Set()
 for(const lesson of Object.values(accountLessons)){
  const [article,section='0']=lesson.guide.split('/s')
  const body=manual.split('\n'+article+'|')[1]?.split('\n%%')[0]
  assert.ok(body?.split('\n## ')[Number(section)+1],lesson.guide)
  assert.ok(lesson.choices[lesson.answer]&&lesson.why)
  for(const [image,top,[x,y,w,h],action,hint] of lesson.steps){
   const file=readFileSync('public/account-guide/'+image+'.jpg')
   assert.equal(file.readUInt16BE(0),0xffd8)
   assert.ok(file.equals(readFileSync('docs-site/dist/media/acct-'+image+'.jpg')),image)
   assert.ok(manual.includes('!acct-'+image+'|'),image)
   assert.ok(file.length>10000&&action&&hint)
   assert.ok(x>=0&&x+w<=480&&w>40&&y>=top&&y+h-top<=(image==='verify'?248:290),image)
   images.add(image)
  }
 }
 assert.equal(images.size,13)
})
test('Practice uses sample controls, with no account calls or credential fields',()=>{
 const src=readFileSync('src/AccountPractice.tsx','utf8')
 assert.doesNotMatch(src,/fetch\(|\/api\/|<form|<input|clipboard|sessionStorage|document\.cookie/)
 assert.match(src,/showModal\(/)
 assert.ok(src.includes("href={manual+'#'+current.guide}"))
 const flow=readFileSync('src/Account.tsx','utf8')
 for(const topic of ['verification','registration','password-reset'])assert.ok(flow.includes('topic="'+topic+'"'))
})
