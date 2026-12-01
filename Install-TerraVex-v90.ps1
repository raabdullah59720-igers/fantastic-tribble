[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectRoot = (Get-Location).Path
)
$ErrorActionPreference = 'Stop'

function Write-Step([string]$Message) { Write-Host "[TERRAVEX v90] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v89 integration point not found: $Description. Confirm v89 is installed and do not continue on a different application version." }
}

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$cadPath = Join-Path $ProjectRoot 'engineering-cad-geometry-engine.js'
$workbenchPath = Join-Path $ProjectRoot 'engineering-ai-workbench.js'
foreach ($p in @($indexPath,$swPath,$cadPath,$workbenchPath)) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Required v89 file missing: $p" }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$cad = [IO.File]::ReadAllText($cadPath)
$wb = [IO.File]::ReadAllText($workbenchPath)
Require-Marker $index 'engineering-cad-geometry-engine.js?v=89' 'v89 CAD engine script reference in index.html'
Require-Marker $index 'engineering-cad-geometry-engine.css?v=89' 'v89 CAD engine stylesheet reference in index.html'
Require-Marker $index 'id="page-aecworkbench"' 'v89 independent AI Engineering Workbench page'
Require-Marker $wb 'setGeometryDocument' 'v89 shared geometry API in engineering-ai-workbench.js'
Require-Marker $cad 'state.model=normalize(model);a.setGeometryDocument(state.model);state.lastAudit=null;renderAll();setStatus(' 'v89 CAD edit-to-shared-model synchronization point'
$selectMarker = @'
state.selectedId=hit?.pathId||'';renderInspector();render();return;
'@
$selectMarker = $selectMarker.Trim()
Require-Marker $cad $selectMarker 'v89 2D path selection handler'
Require-Marker $cad 'getGeometryDocument:()=>state.model?cloneDocument(state.model):null,runAudit:()=>state.model?audit(state.model):null' 'v89 CAD API registration point'
if (-not $sw.Contains('terravex-apex-shell-v89-cad-geometry-engine')) { throw 'Expected v89 service-worker cache name not found. Install v89 first; this installer does not guess unknown cache versions.' }

$applyNeedle = 'state.model=normalize(model);a.setGeometryDocument(state.model);state.lastAudit=null;renderAll();setStatus('
$applyReplacement = 'state.model=normalize(model);state.model=normalize(a.setGeometryDocument(state.model)||state.model);state.lastAudit=null;renderAll();setStatus('
$cad = $cad.Replace($applyNeedle,$applyReplacement)

$selectNeedle = @'
state.selectedId=hit?.pathId||'';renderInspector();render();return;
'@
$selectNeedle = $selectNeedle.Trim()
$selectReplacement = @'
state.selectedId=hit?.pathId||'';window.dispatchEvent(new CustomEvent('tvx:cad-path-selected',{detail:{pathId:state.selectedId}}));renderInspector();render();return;
'@
$selectReplacement = $selectReplacement.Trim()
$cad = $cad.Replace($selectNeedle,$selectReplacement)

$apiNeedle = 'getGeometryDocument:()=>state.model?cloneDocument(state.model):null,runAudit:()=>state.model?audit(state.model):null'
$apiReplacement = @'
getGeometryDocument:()=>state.model?cloneDocument(state.model):null,replaceSessionModel(model){if(!model||!Array.isArray(model.paths))throw new Error('Invalid v90 shared CAD model.');state.model=normalize(model);const shared=api()?.setGeometryDocument?.(state.model);state.model=normalize(shared||state.model);state.lastAudit=null;renderAll();return cloneDocument(state.model);},selectPathById(id){const found=state.model?.paths.find(p=>p.id===id);if(!found)return false;state.selectedId=id;renderInspector();render();root.dispatchEvent(new CustomEvent('tvx:cad-path-selected',{detail:{pathId:id}}));return true;},runAudit:()=>state.model?audit(state.model):null
'@
$apiReplacement = $apiReplacement.Trim()
$cad = $cad.Replace($apiNeedle,$apiReplacement)

if (-not $cad.Contains('replaceSessionModel(model)') -or -not $cad.Contains('selectPathById(id)') -or -not $cad.Contains('tvx:cad-path-selected') -or -not $cad.Contains('state.model=normalize(a.setGeometryDocument(state.model)||state.model)')) { throw 'Could not safely apply all v90 CAD synchronization hooks. No files have been written.' }

$cssRef = '<link rel="stylesheet" href="engineering-cad-geometry-engine.css?v=89">'
$jsRef = '<script src="engineering-cad-geometry-engine.js?v=89" defer></script>'
if (-not $index.Contains('engineering-solid-model-engine-v90.css')) {
    $index = $index.Replace($cssRef, $cssRef + "`r`n<link rel=`"stylesheet`" href=`"engineering-solid-model-engine-v90.css?v=90`">")
}
if (-not $index.Contains('engineering-solid-model-engine-v90.js')) {
    $index = $index.Replace($jsRef, $jsRef + "`r`n<script src=`"engineering-solid-model-engine-v90.js?v=90`" defer></script>")
}
if (-not $index.Contains('engineering-solid-model-engine-v90.js') -or -not $index.Contains('engineering-solid-model-engine-v90.css')) { throw 'Failed to add v90 CSS/JS references to index.html.' }

$sw = $sw.Replace("const CACHE_NAME = 'terravex-apex-shell-v89-cad-geometry-engine';", "const CACHE_NAME = 'terravex-apex-shell-v90-solid-model-sync';")
$swMarker = '  "./engineering-cad-geometry-engine.js",'
if (-not $sw.Contains('"./engineering-solid-model-engine-v90.js"')) {
    Require-Marker $sw $swMarker 'v89 CAD script entry in service-worker REQUIRED_SHELL'
    $sw = $sw.Replace($swMarker, $swMarker + "`r`n  `"./engineering-solid-model-engine-v90.js`",`r`n  `"./engineering-solid-model-engine-v90.css`",")
}
if (-not $sw.Contains('terravex-apex-shell-v90-solid-model-sync') -or -not $sw.Contains('"./engineering-solid-model-engine-v90.css"')) { throw 'Failed to update v90 service-worker shell cache.' }

foreach ($name in @('engineering-solid-model-engine-v90.js','engineering-solid-model-engine-v90.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v90-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js','engineering-cad-geometry-engine.js')) {
    Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name)
}

# Write modified text files only after every required marker and payload has passed validation.
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($cadPath,$cad,[Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-solid-model-engine-v90.js') -Destination (Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-solid-model-engine-v90.css') -Destination (Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.css') -Force

Write-Step 'v90 solid modeling files installed.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit the changed files to the same GitHub Pages branch. The application must already have the v89 Engineering Workbench installed.'
Write-Step 'Acceptance test: upload an ASCII DXF containing one closed planar rectangle, select the outline, enter a positive extrusion height, create a solid, orbit/cutaway it, edit its 2D outline, and confirm the mesh regenerates.'
