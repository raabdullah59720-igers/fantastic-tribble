[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)
$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v91.1] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v91 integration point not found: $Description. Install v91 first; no project files have been changed." }
}

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$v90Path = Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.js'
$v91Path = Join-Path $ProjectRoot 'engineering-bim-clash-engine-v91.js'
foreach ($p in @($indexPath,$swPath,$v90Path,$v91Path)) {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Required v90/v91 file missing: $p. Install v90 and v91 before v91.1." }
}
foreach ($name in @('engineering-independent-3d-monitors-v91-1.js','engineering-independent-3d-monitors-v91-1.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}
$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$v91 = [IO.File]::ReadAllText($v91Path)
Require-Marker $index '<script src="engineering-bim-clash-engine-v91.js?v=91" defer></script>' 'v91 clash engine script reference in index.html'
Require-Marker $index '<link rel="stylesheet" href="engineering-bim-clash-engine-v91.css?v=91">' 'v91 clash engine stylesheet reference in index.html'
if (-not ($sw.Contains('terravex-apex-shell-v91-bim-clash-engine') -or $sw.Contains('terravex-apex-shell-v91-1-independent-3d-monitors'))) { throw 'Required v91 service-worker cache marker not found. Install v91 first; no project files have been changed.' }
Require-Marker $sw '"./engineering-bim-clash-engine-v91.js"' 'v91 script precache entry'
Require-Marker $sw '"./engineering-bim-clash-engine-v91.css"' 'v91 stylesheet precache entry'
Require-Marker $v91 'function installMonitor()' 'v91 BIM clash monitor initializer'
Require-Marker $v91 'tvxV91Monitor' 'v91 monitor root ID'
Require-Marker $v91 'getSnapshot:()=>state.report?clone(state.report):null' 'v91 issue report API'

$cssRef = '<link rel="stylesheet" href="engineering-bim-clash-engine-v91.css?v=91">'
$jsRef = '<script src="engineering-bim-clash-engine-v91.js?v=91" defer></script>'
if (-not $index.Contains('engineering-independent-3d-monitors-v91-1.css?v=91.1')) {
    $index = $index.Replace($cssRef,$cssRef + "`r`n<link rel=`"stylesheet`" href=`"engineering-independent-3d-monitors-v91-1.css?v=91.1`">")
}
if (-not $index.Contains('engineering-independent-3d-monitors-v91-1.js?v=91.1')) {
    $index = $index.Replace($jsRef,$jsRef + "`r`n<script src=`"engineering-independent-3d-monitors-v91-1.js?v=91.1`" defer></script>")
}
if (-not $index.Contains('engineering-independent-3d-monitors-v91-1.css?v=91.1') -or -not $index.Contains('engineering-independent-3d-monitors-v91-1.js?v=91.1')) {
    throw 'Failed to add both v91.1 asset references. No project files have been changed.'
}

$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v91-bim-clash-engine';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v91-1-independent-3d-monitors';"
if (-not $sw.Contains($newCache)) {
    Require-Marker $sw $oldCache 'v91 cache name before cache upgrade'
    $sw = $sw.Replace($oldCache,$newCache)
}
$jsMarker = '  "./engineering-bim-clash-engine-v91.js",'
$cssMarker = '  "./engineering-bim-clash-engine-v91.css",'
if (-not $sw.Contains('"./engineering-independent-3d-monitors-v91-1.js"')) {
    Require-Marker $sw $jsMarker 'v91 JS shell entry'
    $jsEntry = '  "./engineering-independent-3d-monitors-v91-1.js",'
    $sw = $sw.Replace($jsMarker,$jsMarker + "`r`n" + $jsEntry)
}
if (-not $sw.Contains('"./engineering-independent-3d-monitors-v91-1.css"')) {
    Require-Marker $sw $cssMarker 'v91 CSS shell entry'
    $cssEntry = '  "./engineering-independent-3d-monitors-v91-1.css",'
    $sw = $sw.Replace($cssMarker,$cssMarker + "`r`n" + $cssEntry)
}
if (-not $sw.Contains($newCache) -or -not $sw.Contains('"./engineering-independent-3d-monitors-v91-1.js"') -or -not $sw.Contains('"./engineering-independent-3d-monitors-v91-1.css"')) {
    throw 'Failed to update the v91.1 service-worker cache and shell entries. No project files have been changed.'
}

# Verify target text before making a backup or changing the repository.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v91-1-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-independent-3d-monitors-v91-1.js') -Destination (Join-Path $ProjectRoot 'engineering-independent-3d-monitors-v91-1.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-independent-3d-monitors-v91-1.css') -Destination (Join-Path $ProjectRoot 'engineering-independent-3d-monitors-v91-1.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'Two independent 3D monitors installed: Full Model + Clash Pair Visualization.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js, and the two new assets to the same GitHub Pages branch.'
Write-Step 'Acceptance: create at least two v90 solids; run v91 clash screening; select an issue; orbit/zoom/section each new monitor separately.'
