import {build} from 'vite'
import {cp,readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {tourIndex} from './tour-media.mjs'

// A regular installation serves all tour files from the static asset directory.
// Hosts with a separate media bucket can switch to indexed byte ranges.
const packed=process.env.PHS_PACK_TOUR==='1'
await build({build:{outDir:'dist/client',emptyOutDir:true,copyPublicDir:!packed}})
if(packed){
 const media=new Set(['videos','tiles','media'].map(dir=>resolve('public/360tour',dir)))
 await cp('public','dist/client',{recursive:true,filter:path=>!media.has(resolve(path))})
}
const html=await readFile('dist/client/index.html','utf8')
const define={
 PHS_HTML:JSON.stringify(html),
 PHS_TOUR:JSON.stringify(packed?tourIndex():{files:{},sizes:{}}),
 PHS_STAGE_TOUR:JSON.stringify(packed&&process.env.PHS_STAGE_TOUR==='1')
}
await build({configFile:false,publicDir:false,define,build:{
 outDir:'dist/server',emptyOutDir:true,target:'es2022',lib:{entry:'worker/entry.js',formats:['es'],fileName:()=> 'index.js'}
}})
