[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)
$ErrorActionPreference = 'Stop'

function Write-Step([string]$Message) { Write-Host "[TERRAVEX v92] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v91.1 integration marker not found: $Description. Install v90, v91 and v91.1 first. No project files have been changed." }
}

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$solidPath = Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.js'
$clashPath = Join-Path $ProjectRoot 'engineering-bim-clash-engine-v91.js'
$monitorPath = Join-Path $ProjectRoot 'engineering-independent-3d-monitors-v91-1.js'
foreach ($p in @($indexPath,$swPath,$solidPath,$clashPath,$monitorPath)) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Required v90/v91/v91.1 file missing: $p. Install the prerequisite releases before v92." }
}
foreach ($name in @('engineering-structural-analysis-engine-v92.js','engineering-structural-analysis-engine-v92.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css91 = '<link rel="stylesheet" href="engineering-independent-3d-monitors-v91-1.css?v=91.1">'
$js91 = '<script src="engineering-independent-3d-monitors-v91-1.js?v=91.1" defer></script>'
Require-Marker $index $css91 'v91.1 independent monitor stylesheet reference'
Require-Marker $index $js91 'v91.1 independent monitor script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench page'

$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v91-1-independent-3d-monitors';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) { throw 'Expected v91.1 service-worker cache marker was not found. No project files have been changed.' }
Require-Marker $sw '"./engineering-independent-3d-monitors-v91-1.js"' 'v91.1 script precache entry'
Require-Marker $sw '"./engineering-independent-3d-monitors-v91-1.css"' 'v91.1 stylesheet precache entry'

$cssRef = '<link rel="stylesheet" href="engineering-structural-analysis-engine-v92.css?v=92">'
$jsRef = '<script src="engineering-structural-analysis-engine-v92.js?v=92" defer></script>'
if (-not $index.Contains($cssRef)) { $index = $index.Replace($css91,$css91 + "`r`n" + $cssRef) }
if (-not $index.Contains($jsRef)) { $index = $index.Replace($js91,$js91 + "`r`n" + $jsRef) }

if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache,$newCache) }
$jsMarker = '  "./engineering-independent-3d-monitors-v91-1.js",'
$cssMarker = '  "./engineering-independent-3d-monitors-v91-1.css",'
if (-not $sw.Contains('"./engineering-structural-analysis-engine-v92.js"')) {
    Require-Marker $sw $jsMarker 'v91.1 script shell entry'
    $jsEntry = '  "./engineering-structural-analysis-engine-v92.js",'
    $sw = $sw.Replace($jsMarker,$jsMarker + "`r`n" + $jsEntry)
}
if (-not $sw.Contains('"./engineering-structural-analysis-engine-v92.css"')) {
    Require-Marker $sw $cssMarker 'v91.1 stylesheet shell entry'
    $cssEntry = '  "./engineering-structural-analysis-engine-v92.css",'
    $sw = $sw.Replace($cssMarker,$cssMarker + "`r`n" + $cssEntry)
}

Require-Marker $index $cssRef 'v92 stylesheet reference after integration'
Require-Marker $index $jsRef 'v92 script reference after integration'
Require-Marker $sw $newCache 'v92 service-worker cache generation'
Require-Marker $sw '"./engineering-structural-analysis-engine-v92.js"' 'v92 script shell entry'
Require-Marker $sw '"./engineering-structural-analysis-engine-v92.css"' 'v92 stylesheet shell entry'

# All validations are completed before the project is backed up or modified.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v92-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-structural-analysis-engine-v92.js') -Destination (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-structural-analysis-engine-v92.css') -Destination (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))

Write-Step 'v92 2D linear-elastic frame solver installed.'
Write-Step 'Added model builder, supports, D/L/W nodal and member loading, user-defined combinations, reactions, SFD/BMD, displacement and elastic stress outputs.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v92 assets to the same GitHub Pages branch.'
Write-Step 'Acceptance: load the built-in simply supported demo and verify 30 kN reactions, 45 kN·m maximum moment and approximately 105.469 mm midspan deflection for 1.0D.'
