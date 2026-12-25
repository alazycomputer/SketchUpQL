param([Parameter(Mandatory=$true)][string]$Package)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$meta = ([xml](Get-Content -Raw -LiteralPath (Join-Path $root 'QuickLook.Plugin.Metadata.config'))).Metadata
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Package).Path)
try {
    $entries = @{}
    foreach ($entry in $archive.Entries) {
        $name = $entry.FullName.Replace('\','/')
        if (!$entry.Name) {continue}
        if ($entries.ContainsKey($name) -or $name -match '(^/|\.\./|:|QuickLook\.Common\.dll|\.skp$|node_modules/|SketchUpAPI\.dll)') {
            throw "Unexpected package entry $name"
        }
        $entries[$name]=$entry
    }
    $dll = $meta.Namespace + '.dll'
    $files = @($dll,'QuickLook.Plugin.Metadata.config','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll',
        'Assets/viewer.html','Assets/viewer.bundle.js','Assets/skp-worker.bundle.js','Assets/viewer.css','Assets/sketchupql-mark.svg',
        'LICENSE','LICENSES/OpenSKP-MIT.txt','LICENSES/jpeg-js-BSD.txt','LICENSES/Threejs-MIT.txt')
    foreach ($arch in 'x64','x86','arm64') { $files += "runtimes/win-$arch/native/WebView2Loader.dll" }
    foreach ($name in $files) {
        if (!$entries.ContainsKey($name) -or !$entries[$name].Length) {throw "Missing entry $name"}
    }
    foreach ($name in $entries.Keys) {
        $stream = $entries[$name].Open()
        try { $hash = (Get-FileHash -Algorithm SHA256 -InputStream $stream).Hash }
        finally { $stream.Dispose() }
        $source = Join-Path $root $name
        if ($name -match '\.dll$') { $source = Join-Path (Join-Path $root 'bin/Release/net48') $name }
        if ($hash -ne (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash) { throw "Stale file $name" }
    }
    $identity=[Reflection.AssemblyName]::GetAssemblyName((Join-Path $root "bin/Release/net48/$dll"))
    if ($identity.Name -cne $meta.Namespace -or $identity.Version.ToString(3) -ne $meta.Version) { throw 'Assembly and manifest differ' }
    if ((Split-Path $Package -Leaf) -cne ($meta.Namespace + '_v' + $meta.Version + '.qlplugin')) { throw 'Package name mismatch' }
    Write-Host "PASS $($identity.Name) v$($meta.Version) with $($entries.Count) verified files"
} finally { $archive.Dispose() }
