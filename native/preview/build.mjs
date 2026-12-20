import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
const meta=JSON.parse(readFileSync('native/geometry/library.json'))
const b64=n=>readFileSync('native/geometry/'+n).toString('base64')
const results=await build({configFile:false,publicDir:false,logLevel:'silent',build:{write:false,minify:'oxc',lib:{entry:'native/preview/view.js',formats:['iife'],name:'Viewer'},target:'es2022'}})
const chunk=[results].flat()[0].output.find(q=>q.type==='chunk').code
const json=JSON.stringify({...JSON.parse(readFileSync('native/geometry/preview.json','utf8')),mesh:b64('library.bin.gz'),examples:b64('demo.gz'),sizes:Object.fromEntries(Object.entries(meta).map(([k,v])=>[k,v.extent]))})
const html=readFileSync('native/preview/index.html','utf8').replace('/*SCRIPT*/',()=>('window.phs='+json+';\n'+chunk).replace(/<\/script/gi,'<\\/script'))
const licenses=['three','fflate'].map(n=>readFileSync('node_modules/'+n+'/LICENSE','utf8')).join('\n')
writeFileSync('public/PHS-Geometry.html',html+'\n<!--\n'+licenses+'\n-->\n')
console.log('Viewer',html.length)
