# Requires the .NET 8 Windows SDK, WiX tool and UI extension 5.0.2.
# dotnet tool install --global wix --version 5.0.2
# wix extension add -g WixToolset.UI.wixext/5.0.2
param([string]$Wix='wix.exe')
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    & "$PSScriptRoot/installer/Draw-Setup.ps1"
    dotnet.exe build PHSLink.csproj -c Release --nologo
    if ($LASTEXITCODE) {throw 'Connector build failed'}
    $msi='bin/Release/PHSLink-2026-x64.msi'
    & $Wix build -arch x64 -ext WixToolset.UI.wixext/5.0.2 -culture en-US -o $msi installer/Setup.wxs
    if ($LASTEXITCODE) {throw 'Setup build failed'}
    & $Wix msi validate $msi
    if ($LASTEXITCODE) {throw 'Windows Installer ICE validation failed'}
    $readback="bin/Release/check-$([guid]::NewGuid().ToString('N'))"
    & $Wix msi decompile $msi -o "$readback/package.wxs" -x "$readback/data"
    if ($LASTEXITCODE) {throw 'MSI readback failed'}
    $files=@{Plugin='bin/Release/net8.0-windows/PHSLink.dll'; ManifestFile='installer/PackageContents.xml'; UserGuide='README.md'}
    foreach($name in $files.Keys) {
        if ((Get-FileHash -LiteralPath "$readback/data/File/$name").Hash -ne (Get-FileHash -LiteralPath $files[$name]).Hash) {throw "Incorrect payload $name"}
    }
    [xml]$manifest=Get-Content -LiteralPath $files.ManifestFile -Raw
    $app=$manifest.ApplicationPackage
    if ($app.Components.ComponentEntry.LoadOnAutoCADStartup -ne 'True' -or $app.Components.RuntimeRequirements.SeriesMin -ne 'R25.1' -or $app.Components.RuntimeRequirements.SeriesMax -ne 'R25.1') {throw 'Unexpected target'}
    $doc=Get-Content -LiteralPath "$readback/package.wxs" -Raw
    if ($doc -match '<CustomAction |<RegistryValue ' -or $doc -notmatch 'ProgramFiles64Folder' -or $doc -notmatch 'PHSLink.bundle') {throw 'Check MSI scope or payload'}
    $digest=(Get-FileHash -LiteralPath $msi).Hash
    "$digest  PHSLink-2026-x64.msi" | Set-Content bin/Release/SHA256.txt -Encoding ascii
    $bundle='bin/Release/PHSLink-2026.zip'
    Compress-Archive -LiteralPath $msi,'bin/Release/SHA256.txt','README.md' -DestinationPath $bundle -Force
    if (Test-Path -LiteralPath '../public') {Copy-Item -LiteralPath $bundle -Destination '../public/PHSLink-2026.zip' -Force}
    Write-Output "Validated $msi  $digest"
} finally {
    Pop-Location
}
