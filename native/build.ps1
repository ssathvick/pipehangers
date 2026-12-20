[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][ValidateSet('Shared','Test','Simulate','E3D','Smart3D','Plant3D')][string]$Target,
 [string]$Sdk,
 [string[]]$References=@()
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$dest=Join-Path $PSScriptRoot 'out'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
function Invoke-PhsCompiler([string[]]$arguments) {
 & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @arguments
 if ($LASTEXITCODE -ne 0) { throw "Compilation failed. Verify the installed host version and assembly references." }
}
if($Target -eq 'Simulate'){
 & dotnet run --project "$PSScriptRoot\simulations\Simulate.csproj" --configuration Release
 if($LASTEXITCODE -ne 0){throw 'Simulation failed'}
 return
}
if($Target -eq 'Plant3D'){
 $root=(Resolve-Path -LiteralPath $Sdk).Path
 $project=Join-Path $PSScriptRoot 'Plant3D\PHS.Plant3D.csproj'
 & dotnet build $project --configuration Release "-p:PlantSdk=$root" --nologo
 if ($LASTEXITCODE -ne 0) {throw 'Plant 3D 2026 base SDK and .NET 8 SDK required.'}
 $bundle=Join-Path $dest 'PHSPlantLink.bundle'
 New-Item -ItemType Directory -Force -Path "$bundle\Contents" | Out-Null
 Copy-Item -LiteralPath "$PSScriptRoot\Plant3D\PackageContents.xml" -Destination $bundle
 Copy-Item -LiteralPath "$PSScriptRoot\Plant3D\bin\Release\net8.0-windows\PHS.Plant3D.dll" -Destination "$bundle\Contents"
 Write-Output "Built $bundle"
 return
}
$flags=@('/nologo','/optimize+','/platform:x64','/langversion:5','/r:System.Core.dll','/r:System.Runtime.Serialization.dll','/r:System.Net.Http.dll','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:Microsoft.CSharp.dll','/r:System.Xml.dll')
$common=Join-Path $dest 'PHS.PlantLink.dll'
$sources=@(Get-ChildItem -LiteralPath "$PSScriptRoot\Shared","$PSScriptRoot\Adapters" -Filter '*.cs' -File | ForEach-Object { $_.FullName })
Invoke-PhsCompiler ($flags+@('/target:library',"/out:$common","/resource:$PSScriptRoot\geometry\catalogue-art.bin.gz,PHS.catalogue-art.bin.gz","/resource:$PSScriptRoot\geometry\family-art.bin.gz,PHS.family-art.bin.gz","/resource:$PSScriptRoot\geometry\tour.bin.gz,PHS.tour.bin.gz","/resource:$PSScriptRoot\geometry\library.bin.gz,PHS.products.bin.gz","/resource:$PSScriptRoot\geometry\bases.csv,PHS.bases.csv","/resource:$PSScriptRoot\geometry\contacts.csv,PHS.contacts.csv","/resource:$PSScriptRoot\geometry\demo-sizes.csv,PHS.demo-sizes.csv","/resource:$PSScriptRoot\geometry\clamps.csv,PHS.clamps.csv")+$sources)
if($Target -eq 'Shared'){Write-Output "Built $common";return}
if($Target -eq 'Test'){
 Invoke-PhsCompiler ($flags+@('/target:exe',"/r:$common","/out:$dest\Smoke.exe","$PSScriptRoot\tests\Smoke.cs"))
 & "$dest\Smoke.exe"
 if($LASTEXITCODE -ne 0){throw 'Smoke checks failed'}
 return
}
if(!$References.Count){
 if(!$Sdk){throw 'Specify the directory containing the licensed desktop assemblies or provide -References.'}
 $names=if($Target -eq 'E3D'){
  @('Aveva.ApplicationFramework','Aveva.ApplicationFramework.Presentation','Aveva.Core.Presentation','Aveva.Core.Database','Aveva.Core.Geometry','Aveva.Pdms.Database','Aveva.Pdms.Geometry')
 }else{
  @('CommonClient','CommonClientServices','CommonMiddle','CommonMiddleServices','Ingr.SP3D.Common.Client','Ingr.SP3D.Common.Client.Services','Ingr.SP3D.Common.Middle','Ingr.SP3D.Common.Middle.Services')
 }
 $References=@(Get-ChildItem -LiteralPath $Sdk -File -Filter '*.dll' | Where-Object {$names -contains $_.BaseName} | ForEach-Object {$_.FullName})
}
if(!$References.Count){throw 'No vendor assemblies found. Specify the correct SDK folder or an explicit -References list.'}
$vendor=@($References | ForEach-Object { '/r:'+(Resolve-Path -LiteralPath $_).Path })
$entry=if($Target -eq 'E3D'){'Addin'}else{'Command'}
Invoke-PhsCompiler ($flags+$vendor+@('/target:library',"/r:$common","/out:$dest\PHS.$Target.dll","$PSScriptRoot\$Target\$entry.cs"))
Write-Output "Keep PHS.$Target.dll and PHS.PlantLink.dll together in the approved add-in directory."
