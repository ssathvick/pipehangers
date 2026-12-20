import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,existsSync} from 'node:fs'
import source from '../worker/index.js'
import {sections,appTitles,downloads,demos,familySlugs,techLinks,mainLinks,fileLinks,contactLinks} from '../src/navigation.ts'
import {categories,products,documents} from '../src/catalog.ts'
import company from '../src/company.json' with {type:'json'}
const site=process.env.PHS_TEST_DIST?(await import('../dist/server/index.js')).default:source
const targets=new Set([...Object.keys(sections),...Object.keys(appTitles),...familySlugs])
const original='index home values resources quality safety our-products constant-hangers variable-hangers cryogenics rigid-struts hydraulic-nubbers hydraulic-snubbers ancillaries slide-bearings site-services other-services phs-cad phs-draw catalogue quality-policy msmed iso-certificate hse ntpc bhel-Registration engineers-india-registration site-erection-storage stability-certificate pollution press-release newsletter group-contact manufacturing-contact sales-contact'.split(' ')
test('Original PHP pages redirect to valid pages and retain only the intended destination',async()=>{
 for(const slug of original){
  const response=await site.fetch(new Request('https://example.org/'+slug+'.php?ref=test'),{})
  assert.equal(response.status,302,slug)
  const url=response.headers.get('Location')
  assert.ok(url.startsWith('/#')&&targets.has(url.slice(2)),url)
  if(slug==='catalogue')assert.equal(url,'/#catalog')
  if(['index','home'].includes(slug))assert.equal(url,'/#home')
 }
 for(const [route,method] of [['/api/index.php','GET'],['/unknown.php','GET'],['/newsletter.php','POST'],['/catalogues/constant.pdf','GET']]){
  const response=await site.fetch(new Request('https://example.org'+route,{method}),{})
  assert.equal(response.headers.get('Location'),null)
 }
})
test('Company menus and all product family previews reference the right destination',()=>{
 for(const [id] of [...techLinks,...mainLinks,...fileLinks,...contactLinks])assert.ok(targets.has(id),id)
 assert.equal(categories.length,familySlugs.length)
 assert.equal(demos.length,categories.length)
 for(const [i,id] of demos.entries()){
  const p=products.find(p=>p.id===id)
  assert.equal(p?.cat,i,id)
  assert.ok(existsSync('public'+p.img),p.img)
 }
 const images=readdirSync('public/company')
 for(const section of company.sections)assert.ok(images.includes(section.image),section.image)
 assert.ok(images.includes('refinery.webp'))
})
test('Each document archive contains its own original downloads, including mixed-case BHEL links',()=>{
 for(const id of Object.keys(downloads)){
  const docs=documents.filter(d=>d.pages.some(p=>p.toLowerCase()===id+'.php'))
  assert.ok(docs.length>0,id)
  for(const d of docs)assert.ok(existsSync('public/catalogues/'+d.file),d.file)
  if(id==='newsletter')assert.equal(docs.length,40)
  if(id==='press-release')assert.equal(docs.length,3)
  if(id==='bhel-registration')assert.equal(docs.length,2)
 }
})

