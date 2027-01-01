# Run from a clean Windows checkout with Node.js 24 and the .NET 8 SDK.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    & .\build-plugin.ps1 -RebuildWeb
    npm.cmd run build:demo
    if ($LASTEXITCODE) { throw 'Demo build failed' }
    npm.cmd test
    if ($LASTEXITCODE) { throw 'JavaScript tests failed' }
    dotnet run --project tests/ModelTransferTests.csproj -- tests/native-fixtures
    if ($LASTEXITCODE) { throw 'Model transfer tests failed' }
    $version = ([xml](Get-Content -Raw QuickLook.Plugin.Metadata.config)).Metadata.Version
    & .\tests\VerifyPackage.ps1 -Package "dist\QuickLook.Plugin.SketchUpQL_v$version.qlplugin"
} finally {
    Pop-Location
}
