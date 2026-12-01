[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectRoot = (Get-Location).Path
)
$ErrorActionPreference = 'Stop'

function Write-Step([string]$Message) { Write-Host "[TERRAVEX v91] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v90 integration point not found: $Description. Install v90 first and do not continue on a different application version." }
}

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$v90Path = Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.js'
foreach ($p in @($indexPath,$swPath,$v90Path)) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Required v90 file missing: $p" }
}
foreach ($name in @('engineering-bim-clash-engine-v91.js','engineering-bim-clash-engine-v91.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$v90 = [IO.File]::ReadAllText($v90Path)

Require-Marker $index '<script src="engineering-solid-model-engine-v90.js?v=90" defer></script>' 'v90 solid model script reference in index.html'
Require-Marker $index '<link rel="stylesheet" href="engineering-solid-model-engine-v90.css?v=90">' 'v90 solid model stylesheet reference in index.html'
Require-Marker $sw "terravex-apex-shell-v90-solid-model-sync" 'v90 service-worker cache version'
Require-Marker $sw '"./engineering-solid-model-engine-v90.js"' 'v90 script precache entry'
Require-Marker $sw '"./engineering-solid-model-engine-v90.css"' 'v90 stylesheet precache entry'
Require-Marker $v90 "const publicApi={version:'90.0.0',triangulatePolygon,buildPrism,clipPolygonZ,serializeOBJ,render:render3D,getSnapshot:()=>{" 'v90 public API registration point'

$renderNeedle = @'
const foot=$('tvxAew3dFoot');if(foot)foot.textContent='Generated prism mesh surfaces are synchronized with linked 2D profile edits. Section clipping is an open cutaway (no cap surface). Drag to orbit; wheel to zoom.';
'@
$renderNeedle = $renderNeedle.Trim()
$renderReplacement = $renderNeedle + "root.dispatchEvent(new CustomEvent('tvx:v90-rendered'));"
Require-Marker $v90 $renderNeedle 'v90 3D render completion marker'

# Expected v90 public API marker.
$apiNeedle = "const publicApi={version:'90.0.0',triangulatePolygon,buildPrism,clipPolygonZ,serializeOBJ,render:render3D,getSnapshot:()=>{"
$apiReplacement = @'
const publicApi={version:'90.0.0',triangulatePolygon,buildPrism,clipPolygonZ,serializeOBJ,render:render3D,getRenderState:()=>{const m=current(),r=canvas.getBoundingClientRect(),w=Math.max(320,r.width),h=Math.max(220,r.height),b=unionBounds(m);return {camera:{...state.camera},section:{...state.section},bounds:b,width:w,height:h};},projectPoint(point){const m=current(),r=canvas.getBoundingClientRect(),w=Math.max(320,r.width),h=Math.max(220,r.height),p=projection(point,unionBounds(m),w,h);return {x:p[0],y:p[1],depth:p[2]};},getSnapshot:()=>{
'@
$apiReplacement = $apiReplacement.Trim()
if (-not $v90.Contains($apiNeedle) -and -not $v90.Contains('getRenderState:()=>')) { throw 'Could not safely locate the v90 public API registration point.' }
if (-not $v90.Contains('getRenderState:()=>')) { $v90 = $v90.Replace($apiNeedle,$apiReplacement) }
if (-not $v90.Contains($renderReplacement)) { $v90 = $v90.Replace($renderNeedle,$renderReplacement) }
if (-not $v90.Contains('getRenderState:()=>') -or -not $v90.Contains('projectPoint(point)') -or -not $v90.Contains("tvx:v90-rendered")) { throw 'Failed to prepare the v90 public 3D viewport hooks. No files have been written.' }

$cssRef = '<link rel="stylesheet" href="engineering-solid-model-engine-v90.css?v=90">'
$jsRef = '<script src="engineering-solid-model-engine-v90.js?v=90" defer></script>'
if (-not $index.Contains('engineering-bim-clash-engine-v91.css')) { Require-Marker $index $cssRef 'v90 CSS reference'; $index = $index.Replace($cssRef,$cssRef + "`r`n<link rel=`"stylesheet`" href=`"engineering-bim-clash-engine-v91.css?v=91`">") }
if (-not $index.Contains('engineering-bim-clash-engine-v91.js')) { Require-Marker $index $jsRef 'v90 JS reference'; $index = $index.Replace($jsRef,$jsRef + "`r`n<script src=`"engineering-bim-clash-engine-v91.js?v=91`" defer></script>") }
if (-not $index.Contains('engineering-bim-clash-engine-v91.js?v=91') -or -not $index.Contains('engineering-bim-clash-engine-v91.css?v=91')) { throw 'Failed to add v91 asset references to index.html.' }

$sw = $sw.Replace("const CACHE_NAME = 'terravex-apex-shell-v90-solid-model-sync';","const CACHE_NAME = 'terravex-apex-shell-v91-bim-clash-engine';")
$swJsMarker = '  "./engineering-solid-model-engine-v90.js",'
$swCssMarker = '  "./engineering-solid-model-engine-v90.css",'
if (-not $sw.Contains('"./engineering-bim-clash-engine-v91.js"')) { Require-Marker $sw $swJsMarker 'v90 JS precache entry'; $swJsEntry = '  "./engineering-bim-clash-engine-v91.js",'; $sw = $sw.Replace($swJsMarker,$swJsMarker + "`r`n" + $swJsEntry) }
if (-not $sw.Contains('"./engineering-bim-clash-engine-v91.css"')) { Require-Marker $sw $swCssMarker 'v90 CSS precache entry'; $swCssEntry = '  "./engineering-bim-clash-engine-v91.css",'; $sw = $sw.Replace($swCssMarker,$swCssMarker + "`r`n" + $swCssEntry) }
if (-not $sw.Contains('terravex-apex-shell-v91-bim-clash-engine') -or -not $sw.Contains('"./engineering-bim-clash-engine-v91.js"') -or -not $sw.Contains('"./engineering-bim-clash-engine-v91.css"')) { throw 'Failed to update the v91 service-worker cache and shell entries.' }

# Recheck expected references before touching the repository.
if ($index.Contains('engineering-bim-clash-engine-v91.js?v=91') -and $sw.Contains('terravex-apex-shell-v91-bim-clash-engine')) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backupDir = Join-Path $ProjectRoot ".terravex-v91-backup-$stamp"
    New-Item -ItemType Directory -Path $backupDir | Out-Null
    foreach ($name in @('index.html','sw.js','engineering-solid-model-engine-v90.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
    [IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText($v90Path,$v90,[Text.UTF8Encoding]::new($false))
    Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-bim-clash-engine-v91.js') -Destination (Join-Path $ProjectRoot 'engineering-bim-clash-engine-v91.js') -Force
    Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-bim-clash-engine-v91.css') -Destination (Join-Path $ProjectRoot 'engineering-bim-clash-engine-v91.css') -Force
    Write-Step 'v91 BIM & 3D clash-screen files installed.'
    Write-Step "Backup: $backupDir"
    Write-Step 'Commit the changed files to the same GitHub Pages branch. The application must already have v90 solid modeling installed.'
    Write-Step 'Acceptance test: generate at least two v90 prism solids that overlap, touch, nest, or sit within the clearance threshold; run the v91 clash screen and inspect the issue register/3D AABB highlight.'
}
