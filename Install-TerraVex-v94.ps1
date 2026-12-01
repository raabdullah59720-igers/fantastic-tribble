[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)
$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v94] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v93 marker missing: $Description. Install v90, v91, v91.1, v92 and v93 first. No project files have been changed." }
}
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$required = @(
    $indexPath,
    $swPath,
    (Join-Path $ProjectRoot 'engineering-solid-model-engine-v90.js'),
    (Join-Path $ProjectRoot 'engineering-bim-clash-engine-v91.js'),
    (Join-Path $ProjectRoot 'engineering-independent-3d-monitors-v91-1.js'),
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js'),
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.css'),
    (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.js'),
    (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.css')
)
foreach ($path in $required) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required v92/v93 file missing: $path. Install the prior releases first." }
}
foreach ($name in @('engineering-ai-copilot-v94.js','engineering-ai-copilot-v94.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}
$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css93 = '<link rel="stylesheet" href="engineering-boq-bbs-construction-docs-v93.css?v=93">'
$js93 = '<script src="engineering-boq-bbs-construction-docs-v93.js?v=93" defer></script>'
Require-Marker $index $css93 'v93 stylesheet reference'
Require-Marker $index $js93 'v93 script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'
$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v93-boq-bbs-construction-docs';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v94-ai-engineering-copilot-workflow';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) { throw 'Expected v93 service-worker cache marker was not found. No project files have been changed.' }
Require-Marker $sw '"./engineering-boq-bbs-construction-docs-v93.js"' 'v93 script precache entry'
Require-Marker $sw '"./engineering-boq-bbs-construction-docs-v93.css"' 'v93 stylesheet precache entry'
$cssRef = '<link rel="stylesheet" href="engineering-ai-copilot-v94.css?v=94">'
$jsRef = '<script src="engineering-ai-copilot-v94.js?v=94" defer></script>'
if (-not $index.Contains($cssRef)) { $index = $index.Replace($css93,$css93 + "`r`n" + $cssRef) }
if (-not $index.Contains($jsRef)) { $index = $index.Replace($js93,$js93 + "`r`n" + $jsRef) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache,$newCache) }
$jsMarker = '  "./engineering-boq-bbs-construction-docs-v93.js",'
$cssMarker = '  "./engineering-boq-bbs-construction-docs-v93.css",'
if (-not $sw.Contains('"./engineering-ai-copilot-v94.js"')) {
    Require-Marker $sw $jsMarker 'v93 script shell entry'
    $sw = $sw.Replace($jsMarker,$jsMarker + "`r`n" + '  "./engineering-ai-copilot-v94.js",')
}
if (-not $sw.Contains('"./engineering-ai-copilot-v94.css"')) {
    Require-Marker $sw $cssMarker 'v93 stylesheet shell entry'
    $sw = $sw.Replace($cssMarker,$cssMarker + "`r`n" + '  "./engineering-ai-copilot-v94.css",')
}
Require-Marker $index $cssRef 'v94 stylesheet reference after integration'
Require-Marker $index $jsRef 'v94 script reference after integration'
Require-Marker $sw $newCache 'v94 service-worker cache generation'
Require-Marker $sw '"./engineering-ai-copilot-v94.js"' 'v94 script precache entry'
Require-Marker $sw '"./engineering-ai-copilot-v94.css"' 'v94 stylesheet precache entry'
# Validation is complete. Back up the two files changed by this installer before writing.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v94-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-ai-copilot-v94.js') -Destination (Join-Path $ProjectRoot 'engineering-ai-copilot-v94.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-ai-copilot-v94.css') -Destination (Join-Path $ProjectRoot 'engineering-ai-copilot-v94.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'v94 AI Engineering Copilot & Autonomous Workflow installed.'
Write-Step 'Command parsing is deterministic and local; no hosted LLM or external API was added.'
Write-Step 'Workflow delegates calculations to installed v91/v92/v93 engines and marks missing prerequisites as skipped/blocked.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v94 assets to the same GitHub Pages branch.'
