# Build from the pinned runtime version in the current .NET 8 SDK.
$ErrorActionPreference = "Stop"
$scratch = Join-Path $PSScriptRoot ("bin/demo-" + [guid]::NewGuid().ToString('N'))
$build = Join-Path $scratch "out"
$target = Join-Path $PSScriptRoot '../../public/plant-demo-v1'
dotnet publish (Join-Path $PSScriptRoot 'PHS.Demo.csproj') -c Release --artifacts-path $scratch -o $build
if ($LASTEXITCODE -ne 0) { throw "Demo build failed" }
$framework = Join-Path $build 'wwwroot/_framework'
$version = (Get-ChildItem -LiteralPath $framework -Filter 'dotnet.native.*.js').Name.Split('.')[2..4] -join '.'
$packages = if ($env:NUGET_PACKAGES) { $env:NUGET_PACKAGES } else { Join-Path $HOME '.nuget/packages' }
$runtime = Join-Path $packages "microsoft.netcore.app.runtime.mono.browser-wasm/$version"
New-Item -ItemType Directory -Force -Path $target | Out-Null
Get-ChildItem -LiteralPath $framework -File | Copy-Item -Destination $target
foreach ($notice in 'LICENSE.TXT','THIRD-PARTY-NOTICES.TXT') {
 Copy-Item -LiteralPath (Join-Path $runtime $notice) -Destination $target
}
