import {build} from 'vite'
import {cp,mkdir,readFile} from 'node:fs/promises'
await build({build:{outDir:'dist/client',emptyOutDir:true}})
const html=await readFile('dist/client/index.html','utf8')
await build({configFile:false,publicDir:false,define:{PHS_HTML:JSON.stringify(html)},build:{
 outDir:'dist/server',emptyOutDir:true,target:'es2022',lib:{entry:'worker/entry.js',formats:['es'],fileName:()=> 'index.js'}
}})
await mkdir('dist/.openai',{recursive:true})
// Deployment identifiers belong to the target host and stay outside Git.
try{await cp('.openai/hosting.json','dist/.openai/hosting.json')}
catch(error){if(error.code!=='ENOENT')throw error}
await cp('drizzle','dist/.openai/drizzle',{recursive:true})
