param(
    [Parameter(Mandatory=$true)][string]$Model,
    [Parameter(Mandatory=$true)][string]$Package,
    [switch]$ExpectDecoderDetails,
    [switch]$Showcase,
    [switch]$Orbit,
    [switch]$RenderOnly
)
# Run with Windows PowerShell -STA with a large model to exercise the virtualized tree.
$ErrorActionPreference = 'Stop'
$env:SKETCHUPQL_DISABLE_UPDATE_CHECK = '1'
Add-Type -AssemblyName PresentationFramework,WindowsBase,System.Web.Extensions,System.IO.Compression.FileSystem
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$qa = Join-Path $root ('dist\qa-' + [Guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($qa) | Out-Null
$plugin = (Resolve-Path -LiteralPath $Package).Path
[IO.Compression.ZipFile]::ExtractToDirectory($plugin,$qa)
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $qa 'browser-data'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--enable-unsafe-swiftshader'
[void][Reflection.Assembly]::LoadFrom((Join-Path $root 'lib\QuickLook.Common.dll'))
foreach($dll in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll','QuickLook.Plugin.SketchUpQL.dll')) {
    $assembly = [Reflection.Assembly]::LoadFrom((Join-Path $qa $dll))
}
$flags = [Reflection.BindingFlags]'Instance,NonPublic'
$static = [Reflection.BindingFlags]'Static,NonPublic'
$type = $assembly.GetType('QuickLook.Plugin.SketchUpQL.SketchUpPreview',$true)
$lang = $assembly.GetType('QuickLook.Plugin.SketchUpQL.PreviewLanguage',$true)
# Direct the test instance's settings into the disposable package extraction.
$lang.GetField('Folder',$static).SetValue($null,$qa)
$lang.GetField('SettingsFile',$static).SetValue($null,(Join-Path $qa 'language.txt'))
$setLanguage = $lang.GetMethod('SetPreference',$static)
[void]$setLanguage.Invoke($null,@('en'))
function Pump {
    $frame = New-Object Windows.Threading.DispatcherFrame
    $frameTimer = New-Object Windows.Threading.DispatcherTimer
    $frameTimer.Interval = [TimeSpan]::FromMilliseconds(80)
    $frameTimer.Add_Tick({ $frameTimer.Stop(); $frame.Continue = $false })
    $frameTimer.Start()
    [Windows.Threading.Dispatcher]::PushFrame($frame)
}
function Evaluate([string]$expression) {
    $op = $web.CoreWebView2.ExecuteScriptAsync($expression)
    while (-not $op.IsCompleted) { Pump }
    $op.GetAwaiter().GetResult()
}
function WaitForModel {
    $deadline = [DateTime]::UtcNow.AddSeconds(150)
    while ([DateTime]::UtcNow -lt $deadline) {
        Pump
        $script:web = $type.GetField('web',$flags).GetValue($preview)
        if ($web -and $web.CoreWebView2) {
            $failure = Evaluate "document.getElementById('error')?.hidden === false ? document.getElementById('error').textContent : null"
            if ($failure -and $failure -ne "null") { throw $failure }
        }
        if ($web -and $web.CoreWebView2) {
            $count = Evaluate "window.__sketchupViewer?.state.loaded ? __sketchupViewer.state.records.length : 0"
            if ([int]$count -gt 0) { return [int]$count }
        }
    }
    throw 'Timed out waiting for geometry in the packaged viewer'
}
$path = (Resolve-Path -LiteralPath $Model).Path
$preview = [Activator]::CreateInstance($type,@($path.PSObject.BaseObject))
$window = New-Object Windows.Window
$window.Width=1120; $window.Height=760; $window.Left=-2000; $window.Top=0; $window.ShowInTaskbar=$false; $window.ShowActivated=$false
$window.Content=$preview
if ($Showcase) { $window.Width=1430; $window.Height=910 }
try {
    $window.Show()
    $objectCount = WaitForModel
    function Check([string]$expression) {
        $result = Evaluate $expression
        if ($result -ne 'true') { throw "Check failed ($result): $expression" }
    }
    function WaitFor([string]$expression) {
        $until = [DateTime]::UtcNow.AddSeconds(10)
        do {
            Pump
            if ((Evaluate $expression) -eq 'true') { return }
        } while ([DateTime]::UtcNow -lt $until)
        throw "Timed out: $expression"
    }
    [void](Evaluate "window.el=id=>document.getElementById(id);window.s=__sketchupViewer.state;window.list=el('tree').parentElement;window.tray=id=>{el('collapse').click();el(id+'Tab').click()}")
    function SaveCapture([string]$name) {
        1..5 | ForEach-Object { Pump }
        $out = Join-Path $qa ($name + '.png')
        $stream = [IO.File]::Create($out)
        try {
            $op = $web.CoreWebView2.CapturePreviewAsync([Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat]::Png,$stream)
            while (-not $op.IsCompleted) { Pump }
            [void]$op.GetAwaiter().GetResult()
        } finally { $stream.Dispose() }
        Write-Host $out
    }
    $pluginType = $assembly.GetType('QuickLook.Plugin.SketchUpQL.Plugin',$true)
    $probe = [Activator]::CreateInstance($pluginType)
    if (!$probe.CanHandle('example.SKP') -or $probe.CanHandle('example.3dm')) {throw 'Wrong file handler'}
    Write-Host (Evaluate "[el('metadata').innerText,el('savedViews').innerText,el('decoderMessages').textContent.slice(0,200),s.records.filter(r=>r.object.visible).length]")
    Check "s.loaded && s.records.some(r=>r.object.visible) && s.layers.length>0"
    Check "performance.getEntriesByType('resource').every(r=>r.name.startsWith(location.origin+'/') || r.name.startsWith('data:') || r.name.startsWith('blob:'))"
    $installed = $assembly.GetName().Version.ToString(3)
    Check "!el('pluginInfo').hidden && el('pluginVersion').textContent === 'v$installed' && el('pluginUpdate').hidden"
    SaveCapture 'preview'
    $web.CoreWebView2.PostWebMessageAsJson('{"type":"pluginUpdate","version":"9.0.0"}')
    WaitFor "!el('pluginUpdate').hidden && el('pluginUpdate').innerText.trim()==='Plugin update available' && el('pluginUpdate').title.includes('v9.0.0')"
    SaveCapture 'update-available'
    $web.CoreWebView2.PostWebMessageAsJson('{"type":"pluginUpdate","version":null}')
    WaitFor "el('pluginUpdate').hidden"
    Write-Host 'PASS installed version, simulated update and offline state'
    if ($Orbit) {
        # Use WebView2 input so the viewer gets real pointer capture, button masks and coordinates.
        function MouseEvent([string]$action, [int]$x, [int]$y, [string]$button, [int]$buttons, [int]$modifiers=0) {
            $argsJson = @{type=$action; x=$x; y=$y; button=$button; buttons=$buttons; clickCount=1; modifiers=$modifiers} | ConvertTo-Json -Compress
            $eventTask = $web.CoreWebView2.CallDevToolsProtocolMethodAsync('Input.dispatchMouseEvent', $argsJson)
            while (!$eventTask.IsCompleted) { Pump }
            [void]$eventTask.GetAwaiter().GetResult()
        }
        function OrbitDrag([int]$x, [int]$y, [int]$dx, [int]$dy, [string]$button) {
            $mask = if ($button -eq 'middle') { 4 } else { 1 }
            [void](Evaluate "window.beforeOrbit=cam().quaternion.clone();window.beforeZ=cam().position.z")
            MouseEvent mousePressed $x $y $button $mask
            MouseEvent mouseMoved ($x+$dx) ($y+$dy) $button $mask
            MouseEvent mouseReleased ($x+$dx) ($y+$dy) $button 0
            Pump
            Check "cam().quaternion.angleTo(beforeOrbit) > .01"
            Check "Math.abs(cam().matrixWorld.elements[2]) < 1e-6 && cam().matrixWorld.elements[6] > 0"
            if ($dy -eq 0) { Check "Math.abs(cam().position.z - beforeZ) < 1e-5" }
        }
        [void](Evaluate "window.cam=()=>__sketchupViewer.camera;window.rect=el('viewport').querySelector('canvas').getBoundingClientRect();Array.from(el('savedViews').querySelectorAll('button')).find(b=>b.textContent==='Village').click();el('measure').click()")
        Pump
        $x = [int](Evaluate 'Math.round(rect.left+rect.width*.61)')
        $y = [int](Evaluate 'Math.round(rect.top+rect.height*.52)')
        # Measure the starting surface independently of the orbit controller.
        MouseEvent mousePressed $x $y left 1
        MouseEvent mouseReleased $x $y left 0
        Check "!el('tapeClear').disabled"
        [void](Evaluate "window.anchor=cam().position.clone().fromBufferAttribute(__sketchupViewer.scene.children.find(o=>o.isLine && o.renderOrder===100).geometry.attributes.position,0);window.project=()=>anchor.clone().project(cam()).setZ(0);window.startPixel=project();el('orbit').click()")
        Check "Math.abs(startPixel.x) > .15"
        OrbitDrag $x $y 80 0 left
        Check "project().distanceTo(startPixel) < 1e-4"
        OrbitDrag $x $y -35 45 middle
        Check "project().distanceTo(startPixel) < 1e-4"
        SaveCapture 'orbit'
        [void](Evaluate "window.beforeOrbit=cam().quaternion.clone();window.beforePan=cam().position.clone()")
        MouseEvent mousePressed $x $y middle 4 8
        MouseEvent mouseMoved ($x+40) ($y+30) middle 4 8
        MouseEvent mouseReleased ($x+40) ($y+30) middle 0 8
        Check "cam().quaternion.angleTo(beforeOrbit) < 1e-6 && cam().position.distanceTo(beforePan) > .01"
        # No surface at the top left of the fitted view.
        [void](Evaluate "document.querySelector('[data-view=iso]').click();el('measure').click()")
        Pump
        $x = [int](Evaluate 'Math.round(rect.left+rect.width*.12)')
        $y = [int](Evaluate 'Math.round(rect.top+rect.height*.16)')
        MouseEvent mousePressed $x $y left 1
        MouseEvent mouseReleased $x $y left 0
        Check "el('tapeClear').disabled"
        OrbitDrag $x $y 60 0 middle
        Write-Host 'PASS Japanese Village off-center pivot, horizontal orbit, middle drag, upright horizon and empty-space orbit.'
        return
    }
    if ($Showcase) {
        Check "s.records.length===845 && el('decoderDetails').hidden && el('savedViews').querySelectorAll('button').length===8"
        [void](Evaluate "window.pickScene=name=>Array.from(el('savedViews').querySelectorAll('button')).find(b=>b.textContent===name).click();window.setMode=name=>{el('displayMode').value=name;el('displayMode').dispatchEvent(new Event('change'))}; tray('views'); pickScene('Village');el('stylesTab').click()")
        Check "s.ortho && s.view==='saved'"
        SaveCapture 'village'
        [void](Evaluate "pickScene('River valley');tray('layers')")
        SaveCapture 'valley'
        [void](Evaluate "pickScene('House and garden');setMode('hiddenLine');tray('styles')")
        SaveCapture 'hidden-line'
        [void](Evaluate "pickScene('West gate');setMode('original');tray('sun')")
        SaveCapture 'gate'
        [void](Evaluate "pickScene('Under the roof');setMode('mono');tray('layers')")
        Check "s.layers.filter(l=>!l.on).length===3"
        SaveCapture 'monochrome'
        [void](Evaluate "pickScene('Site plan');setMode('original');el('colorByTag').click();tray('layers')")
        Check "s.layers.filter(l=>!l.on).length===2"
        SaveCapture 'by-tag'
        [void](Evaluate "el('colorByTag').click();pickScene('On the street');setMode('original');tray('objects');el('search').value='Villager';el('search').dispatchEvent(new Event('input'))")
        SaveCapture 'street'
        [void](Evaluate "pickScene('House and garden');el('sectionToggle').click();el('sectionAxis').value='Y';el('sectionAxis').dispatchEvent(new Event('change'));el('sectionSlider').value=-29;el('sectionSlider').dispatchEvent(new Event('input'));tray('views')")
        SaveCapture 'section'
        [void](Evaluate "el('sectionToggle').click();pickScene('Village');tray('objects');el('search').value='West gate';el('search').dispatchEvent(new Event('input'));el('tree').querySelector('button').click();el('isolate').click();el('fit').click()")
        Check "s.isolated && s.records.filter(r=>r.object.visible).length===1"
        SaveCapture 'isolation'
        return
    }
    if ($RenderOnly) { return }
    [void](Evaluate "document.querySelector('[data-view=iso]').click();el('sectionToggle').click();el('sectionAxis').value='Z';el('sectionAxis').dispatchEvent(new Event('change'))")
    Check "s.section && s.view==='iso'"
    [void](Evaluate "el('sectionToggle').click();tray('sun');el('azimuth').value='113';el('azimuth').dispatchEvent(new Event('input'))")
    Check "!s.section && el('azimuthValue').value.startsWith('113')"
    foreach ($mode in 'hiddenLine','mono','shaded','wire','original') {
        [void](Evaluate "el('displayMode').value='$mode';el('displayMode').dispatchEvent(new Event('change'))")
        Pump
        Check "s.mode==='$mode' && s.records.every(r=>r.object.material===r.modes[s.mode])"
    }
    Check "Array.from(el('displayMode').options,o=>o.value).join(',')==='wire,hiddenLine,shaded,original,mono'"
    [void](Evaluate "el('colorByTag').click()")
    Check "s.colorByTag && s.records.every(r=>r.object.material===r.modes.byTag)"
    [void](Evaluate "el('xrayToggle').click()")
    Check "s.xray && s.mode==='original' && s.records.filter(r=>r.object.isMesh).every(r=>[r.object.material].flat().every(m=>m.transparent && m.opacity<=.32))"
    [void](Evaluate "el('xray').click();el('colorByTag').click()")
    Check "!s.xray && !s.colorByTag && s.records.every(r=>r.object.material===r.modes.original)"
    [void](Evaluate "el('sunMode').value='solar';el('time').value=0;el('time').dispatchEvent(new Event('input'))")
    Check "!el('night').hidden && !__sketchupViewer.scene.children.find(c=>c.isDirectionalLight).castShadow"
    [void](Evaluate "el('resetSun').click();el('fogEnable').click()")
    Check "!!__sketchupViewer.scene.fog"
    [void](Evaluate "el('fogEnable').click();el('palette').firstElementChild.click()")
    Check "s.records.some(r=>!r.object.visible)"
    [void](Evaluate "el('allMaterials').click(); document.querySelector('[data-view=bottom]').click()")
    Check "s.ortho && s.view==='bottom'"
    [void](Evaluate "tray('views');el('savedViews').querySelector('button')?.click()")
    Check "!el('savedViews').querySelector('button') || s.view==='saved'"
    if ((Split-Path $path -Leaf) -eq 'Cedar-Pavilion.skp') {
        Check "s.records.length===112 && el('savedViews').querySelectorAll('button').length===5"
        [void](Evaluate "window.sceneByName=name=>Array.from(el('savedViews').querySelectorAll('button')).find(b=>b.textContent===name).click();sceneByName('Open roof')")
        Check "!s.layers.find(l=>l.name==='Roof').on && s.records.filter(r=>r.object.visible).length===86"
        SaveCapture 'open-roof'
        [void](Evaluate "sceneByName('Plan')")
        Check "s.ortho && __sketchupViewer.camera.isOrthographicCamera"
        SaveCapture 'plan'
        [void](Evaluate "sceneByName('Saved camera')")
        Check "!s.ortho && s.layers.find(l=>l.name==='Roof').on"
    }
    [void](Evaluate "tray('layers');el('showAll').click();el('tree').querySelector('input').click()")
    Check "!s.layers[0].on && s.records.every(r=>!r.tagPath.includes(0)||!r.object.visible)"
    [void](Evaluate "el('showAll').click();window.fullBounds=el('liveBounds').textContent;tray('objects');list.scrollTop=list.scrollHeight")
    WaitFor "!!el('tree').querySelector('[data-index=' + CSS.escape(String(s.records.length-1)) + ']')"
    Check "el('tree').querySelectorAll('.tree-row').length < 100"
    [void](Evaluate "el('tree').lastElementChild.lastElementChild.querySelector('button').click();el('isolate').click();")
    Check "s.isolated && s.selected === s.records.at(-1) && s.records.filter(r=>r.object.visible).length === 1"
    [void](Evaluate "el('tree').lastElementChild.lastElementChild.previousElementSibling.querySelector('button').click()")
    Check "s.selected === s.records.at(-2) && s.selected.object.visible && el('liveBounds').textContent === 'Visible bounds: ' + el('selection').textContent.split(' · Bounds ').at(-1)"
    [void](Evaluate "el('tree').lastElementChild.lastElementChild.previousElementSibling.querySelector('input').click()")
    Check "el('liveBounds').textContent.includes('No visible geometry')"
    [void](Evaluate "el('showAll').click()")
    Check "el('liveBounds').textContent === fullBounds"
    [void](Evaluate "el('search').value=s.records.at(-1).name;el('search').dispatchEvent(new Event('input'))")
    Check "list.scrollTop === 0 && el('tree').querySelector('.tree-name').textContent.toLowerCase().includes(el('search').value.toLowerCase())"
    [void](Evaluate "el('search').value='';el('search').dispatchEvent(new Event('input'))")
    if ($ExpectDecoderDetails) {
        Check "!el('decoderDetails').hidden && el('decoderMessages').children.length > 0"
        Write-Host (Evaluate "el('decoderMessages').textContent.slice(0,400)")
    }
    [void](Evaluate "window.savedCamera=__sketchupViewer.camera;window.savedSelected=s.selected;el('enterImmersive').click()")
    WaitFor "document.body.classList.contains('immersive')"
    $full = $type.GetField('immersiveWindow',$flags).GetValue($preview)
    if ($full.WindowStyle -ne 'None' -or $full.ResizeMode -ne 'NoResize') { throw 'Native window frame is visible' }
    Check "innerWidth === screen.width && innerHeight === screen.height"
    Check "Array.from(document.querySelectorAll('button,input,select,summary,canvas')).filter(e=>e.getClientRects().length).every(e=>e===el('exitImmersive')||e===el('viewport').firstElementChild) && el('exitImmersive').getClientRects().length === 1"
    [void](Evaluate "el('exitImmersive').click()")
    WaitFor "!document.body.classList.contains('immersive') && el('enterImmersive').getClientRects().length === 1"
    Check "savedCamera === __sketchupViewer.camera && savedSelected === s.selected && s.loaded"
    if ($type.GetField('immersiveWindow',$flags).GetValue($preview) -or !$preview.Children.Contains($web)) { throw 'Preview did not return to its owner' }
    [void](Evaluate "el('enterImmersive').click()")
    WaitFor "document.body.classList.contains('immersive')"
    [void](Evaluate "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))")
    WaitFor "!document.body.classList.contains('immersive') && savedCamera === __sketchupViewer.camera"
    Write-Host "PASS $($objectCount) objects, bounded row count, last-row isolation, live dimensions, monitor-sized immersive view and preserved preview."
} finally { $preview.Dispose(); $window.Close() }
