[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)
$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v93] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v92 marker missing: $Description. Install v92 first. No project files have been changed." }
}
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$required = @(
    $indexPath,
    $swPath,
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js'),
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.css')
)
foreach ($path in $required) { if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required v92 file missing: $path. Install v92 before v93." } }
foreach ($name in @('engineering-boq-bbs-construction-docs-v93.js','engineering-boq-bbs-construction-docs-v93.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}
$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css92 = '<link rel="stylesheet" href="engineering-structural-analysis-engine-v92.css?v=92">'
$js92 = '<script src="engineering-structural-analysis-engine-v92.js?v=92" defer></script>'
Require-Marker $index $css92 'v92 stylesheet reference'
Require-Marker $index $js92 'v92 script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'
$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v93-boq-bbs-construction-docs';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) { throw 'Expected v92 service-worker cache marker was not found. No project files have been changed.' }
Require-Marker $sw '"./engineering-structural-analysis-engine-v92.js"' 'v92 script precache entry'
Require-Marker $sw '"./engineering-structural-analysis-engine-v92.css"' 'v92 stylesheet precache entry'
$cssRef = '<link rel="stylesheet" href="engineering-boq-bbs-construction-docs-v93.css?v=93">'
$jsRef = '<script src="engineering-boq-bbs-construction-docs-v93.js?v=93" defer></script>'
if (-not $index.Contains($cssRef)) { $index = $index.Replace($css92,$css92 + "`r`n" + $cssRef) }
if (-not $index.Contains($jsRef)) { $index = $index.Replace($js92,$js92 + "`r`n" + $jsRef) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache,$newCache) }
$jsMarker = '  "./engineering-structural-analysis-engine-v92.js",'
$cssMarker = '  "./engineering-structural-analysis-engine-v92.css",'
if (-not $sw.Contains('"./engineering-boq-bbs-construction-docs-v93.js"')) {
    Require-Marker $sw $jsMarker 'v92 script shell entry'
    $jsEntry = '  "./engineering-boq-bbs-construction-docs-v93.js",'
    $sw = $sw.Replace($jsMarker,$jsMarker + "`r`n" + $jsEntry)
}
if (-not $sw.Contains('"./engineering-boq-bbs-construction-docs-v93.css"')) {
    Require-Marker $sw $cssMarker 'v92 stylesheet shell entry'
    $cssEntry = '  "./engineering-boq-bbs-construction-docs-v93.css",'
    $sw = $sw.Replace($cssMarker,$cssMarker + "`r`n" + $cssEntry)
}
Require-Marker $index $cssRef 'v93 stylesheet reference after integration'
Require-Marker $index $jsRef 'v93 script reference after integration'
Require-Marker $sw $newCache 'v93 service-worker cache generation'
Require-Marker $sw '"./engineering-boq-bbs-construction-docs-v93.js"' 'v93 script precache entry'
Require-Marker $sw '"./engineering-boq-bbs-construction-docs-v93.css"' 'v93 stylesheet precache entry'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v93-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-boq-bbs-construction-docs-v93.js') -Destination (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-boq-bbs-construction-docs-v93.css') -Destination (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'v93 BOQ, BBS and Construction Documentation module installed.'
Write-Step 'Frame take-off imports centreline length and gross section-envelope volume only; material classification is not inferred.'
Write-Step 'BBS is user-entered schedule data; cut lengths, shape codes and detailing requirements remain engineering inputs.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v93 assets to the same GitHub Pages branch.'
