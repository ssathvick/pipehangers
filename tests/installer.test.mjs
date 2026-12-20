import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
test('AutoCAD 2026 startup manifest and all-user MSI agree on identity and layout',()=>{
 const setup=read('autocad/installer/Setup.wxs')
 const app=read('autocad/installer/PackageContents.xml')
 for(const key of ['ProductCode','UpgradeCode']){
  const value=setup.match(new RegExp(key+'="([^"]+)"'))[1]
  assert.ok(app.includes(key+'="'+value+'"'))
 }
 assert.match(app,/Platform="AutoCAD" SeriesMin="R25.1" SeriesMax="R25.1"/)
 assert.match(app,/LoadOnAutoCADStartup="True" LoadOnAppearance="False" LoadOnCommandInvocation="False"/)
 const version=read('autocad/PHSLink.csproj').match(/<Version>([\d.]+)<\/Version>/)[1]
 assert.ok(app.includes('ModuleName="./Contents/Windows/2026/'+version+'/PHSLink.dll"'))
 assert.ok(app.includes('AppVersion="'+version+'"')&&app.includes(' Version="'+version+'"'))
 assert.ok(setup.includes('Version="'+version+'"')&&setup.includes('Id="VersionFolder" Name="'+version+'"'))
 assert.ok(read('src/CadLink.tsx').includes('installer ('+version+')'))
 assert.ok(read('autocad/README.md').startsWith('# PHS Link '+version+' '))
 assert.match(setup,/UpgradeCode="\{9F126CB8-2A65-42BD-BF4B-1470883E6099\}"/)
 assert.doesNotMatch(setup,/ProductCode="\{1D98C617-2472-4FC3-A257-23D1DF239C51\}"/)
 assert.match(setup,/Scope="perMachine"/)
 assert.match(setup,/ProgramFiles64Folder[\s\S]*Name="Autodesk"[\s\S]*Name="ApplicationPlugins"[\s\S]*Name="PHSLink.bundle"[\s\S]*Name="Contents"[\s\S]*Name="Windows"[\s\S]*Name="2026"[\s\S]*PHSLink.dll/)
 assert.doesNotMatch(setup,/<CustomAction |<RegistryValue |SECURELOAD|TRUSTEDPATHS/)
})
test('Startup registers the ribbon independently of project authorization',()=>{
 const code=read('autocad/Plugin.cs')
 const commands=read('autocad/Link.cs')+code
 assert.match(code,/ExtensionApplication\(typeof\(PipeHangers.Link\)\)/)
 assert.match(code,/App.Idle\+=EnsureRibbon/)
 assert.doesNotMatch(code,/Exchange\(|PHS_LINK_1|SetSystemVariable|NETLOAD/)
 for(const cmd of ['PHSCONNECT','PHSSTART','PHSSTOP','PHSSET','PHSSTATUS','PHSABOUT']){
  assert.ok(commands.includes('CommandMethod("'+cmd+'")'))
  assert.ok(code.includes(',"'+cmd+'",'))
 }
 assert.match(read('src/CadLink.tsx'),/Download the PHS Link installer/)
})
