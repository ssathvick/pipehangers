import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'

test('Native pilot download matches maintained source and contains only first-party Windows libraries',()=>{
 const download=readFileSync('public/PHS-Plant-Link.zip')
 if(process.env.PHS_TEST_DIST)assert.ok(download.equals(readFileSync('dist/client/PHS-Plant-Link.zip')),'Rebuild the browser distribution after updating the native package')
 const files=unzipSync(download)
 const names=Object.keys(files)
 assert.deepEqual(names.filter(n=>/\.(?:dll|exe|msi)$/i.test(n)).sort(),
   ['Framework/PHS.PlantLink.dll','PHSPlantLink.bundle/Contents/PHS.Plant3D.dll'])
 for(const name of names.filter(n=>n.endsWith('.dll')))assert.equal(strFromU8(files[name].slice(0,2)),'MZ')
 const manifest=strFromU8(files['SHA256SUMS.txt']).trim().split('\n')
 assert.equal(manifest.length,names.length-1)
 for(const entry of manifest){
  const [hash,name]=entry.split('  ')
  assert.equal(createHash('sha256').update(files[name]).digest('hex'),hash)
  if(name.startsWith('source/')||name==='README.md'){
   const local='native/'+name.replace(/^source\//,'')
   if(name.endsWith('.gz')){assert.ok(readFileSync(local).equals(files[name]));continue}
   const source=readFileSync(local,'utf8')
   assert.equal(strFromU8(files[name]).replaceAll('\r\n','\n'),source.replaceAll('\r\n','\n'))
  }
 }
 for(const name of ['E3D/Addin.cs','Smart3D/Command.cs','Shared/Geometry.cs','Shared/Connections.cs','geometry/products.bin.gz','geometry/clamps.csv','geometry/library.bin.gz','geometry/contacts.csv','geometry/coverage.csv','Shared/Interfaces.cs','Shared/DemoMounts.cs','Shared/DemoFittings.cs','Shared/CatalogueTour.cs','geometry/tour.bin.gz','geometry/tour-parts.json','geometry/tour.json','geometry/tour_parts.py','geometry/tour_index.py','geometry/demo_fittings.py','simulations/ConnectionsTest.cs','Shared/Sync.cs','Shared/Managed.cs','Shared/ManagedWindow.cs','Shared/Store.cs','Adapters/VendorStores.cs','Plant3D/Assembly.cs','simulations/Simulate.csproj','simulations/Simulate.cs','simulations/PlantDouble.cs','simulations/Wire.cs','Shared/LinkWindow.cs','Plant3D/Commands.cs','tests/Smoke.cs','build.ps1']) assert.ok(files['source/'+name])
 for(const name of ['Shared/PluginDemo.cs','Shared/Mounting.cs','simulations/DemoExercise.cs','browser/DemoBridge.cs','browser/PHS.Demo.csproj'])assert.ok(files['source/'+name])
 assert.ok(readFileSync('public/PHS-Geometry.html').equals(files['PHS-Geometry.html']))
 assert.match(readFileSync('src/CadLink.tsx','utf8'),/href="\/PHS-Geometry.html"/)
 const resources=JSON.parse(readFileSync('public/plant-demo-v1/blazor.boot.json','utf8')).resources
 for(const name of ['PHS.Demo.wasm','System.Text.Json.wasm','System.Private.CoreLib.wasm']){
  const data=readFileSync('public/plant-demo-v1/'+name)
  assert.equal(resources.assembly[name],'sha256-'+createHash('sha256').update(data).digest('base64'))
  if(process.env.PHS_TEST_DIST)assert.ok(data.equals(readFileSync('dist/client/plant-demo-v1/'+name)))
 }
 const xml=strFromU8(files['PHSPlantLink.bundle/PackageContents.xml'])
 assert.match(xml,/AppVersion="0\.11\.0"/)
 assert.match(xml,/Platform="Plant3D" SeriesMin="R25.1" SeriesMax="R25.1"/)
 assert.match(xml,/Command Global="PHSPLANT"/)
 assert.match(xml,/LoadOnAutoCADStartup="False"/)
 assert.equal(xml,strFromU8(files['source/Plant3D/PackageContents.xml']))
 assert.match(readFileSync('src/CadLink.tsx','utf8'),/href="\/PHS-Plant-Link.zip"/)
})
