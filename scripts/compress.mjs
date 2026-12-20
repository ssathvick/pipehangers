import {NodeIO} from '@gltf-transform/core'
import {EXTMeshoptCompression,KHRMeshQuantization} from '@gltf-transform/extensions'
import {dedup,weld,meshopt} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import fs from 'node:fs'
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions([EXTMeshoptCompression,KHRMeshQuantization]).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
for (const file of fs.readdirSync('public/geometry').filter(x=>x.endsWith('.glb'))){
 const full='public/geometry/'+file
 const doc=await io.read(full)
 if(doc.getRoot().listExtensionsUsed().some(x=>x.extensionName==='EXT_meshopt_compression'))continue
 await doc.transform(weld(),dedup(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:14}))
 const data=await io.writeBinary(doc)
 if(data.byteLength<fs.statSync(full).size)fs.writeFileSync(full,data)
 console.log(file,fs.statSync(full).size)
}
