[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)
$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v95] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v94 prerequisite marker missing: $Description. Install v90–v94 first. No project files have been changed." }
}
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$required = @(
    $indexPath, $swPath,
    (Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.js'),
    (Join-Path $ProjectRoot 'engineering-bim-clash-engine-v91.js'),
    (Join-Path $ProjectRoot 'engineering-independent-3d-monitors-v91-1.js'),
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js'),
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.css'),
    (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.js'),
    (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.css'),
    (Join-Path $ProjectRoot 'engineering-ai-copilot-v94.js'),
    (Join-Path $ProjectRoot 'engineering-ai-copilot-v94.css')
)
foreach ($path in $required) { if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required prior module missing: $path. Install v90, v91, v91.1, v92, v93 and v94 first." } }
foreach ($name in @('engineering-design-optimization-v95.js','engineering-design-optimization-v95.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}
$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css94 = '<link rel="stylesheet" href="engineering-ai-copilot-v94.css?v=94">'
$js94 = '<script src="engineering-ai-copilot-v94.js?v=94" defer></script>'
Require-Marker $index $css94 'v94 Copilot stylesheet reference'
Require-Marker $index $js94 'v94 Copilot script reference'
Require-Marker $index 'id="page-aecworkbench"' 'Engineering Workbench host'
$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v94-ai-engineering-copilot-workflow';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v95-design-intelligence-optimization';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) { throw 'Expected v94 service-worker cache marker was not found. No project files have been changed.' }
Require-Marker $sw '"./engineering-ai-copilot-v94.js"' 'v94 script precache entry'
Require-Marker $sw '"./engineering-ai-copilot-v94.css"' 'v94 stylesheet precache entry'
$css95 = '<link rel="stylesheet" href="engineering-design-optimization-v95.css?v=95">'
$js95 = '<script src="engineering-design-optimization-v95.js?v=95" defer></script>'
if (-not $index.Contains($css95)) { $index = $index.Replace($css94,$css94 + "`r`n" + $css95) }
if (-not $index.Contains($js95)) { $index = $index.Replace($js94,$js94 + "`r`n" + $js95) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache,$newCache) }
$jsMarker = '  "./engineering-ai-copilot-v94.js",'
$cssMarker = '  "./engineering-ai-copilot-v94.css",'
if (-not $sw.Contains('"./engineering-design-optimization-v95.js"')) {
    Require-Marker $sw $jsMarker 'v94 script shell entry'
    $sw = $sw.Replace($jsMarker,$jsMarker + "`r`n" + '  "./engineering-design-optimization-v95.js",')
}
if (-not $sw.Contains('"./engineering-design-optimization-v95.css"')) {
    Require-Marker $sw $cssMarker 'v94 stylesheet shell entry'
    $sw = $sw.Replace($cssMarker,$cssMarker + "`r`n" + '  "./engineering-design-optimization-v95.css",')
}
foreach ($marker in @($css95,$js95)) { Require-Marker $index $marker 'v95 index asset reference' }
foreach ($marker in @($newCache,'"./engineering-design-optimization-v95.js"','"./engineering-design-optimization-v95.css"')) { Require-Marker $sw $marker 'v95 service-worker integration' }
# No project file is written until all source markers, prerequisites and assets are validated.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v95-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-design-optimization-v95.js') -Destination (Join-Path $ProjectRoot 'engineering-design-optimization-v95.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-design-optimization-v95.css') -Destination (Join-Path $ProjectRoot 'engineering-design-optimization-v95.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'v95 Advanced Design Intelligence & Automated Engineering Optimization installed.'
Write-Step 'The panel delegates structural analysis to the installed v92 first-order 2D FEM solver.'
Write-Step 'Optimization is a bounded deterministic section-scale sweep using user-entered stress/deflection thresholds; it is not AI-generated or code-certified design.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v95 assets to the same GitHub Pages branch.'
