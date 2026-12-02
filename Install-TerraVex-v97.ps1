[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)

$ErrorActionPreference = 'Stop'

function Write-Step([string]$Message) {
    Write-Host "[TERRAVEX v97] $Message" -ForegroundColor Cyan
}

function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) {
        throw "Required v96 prerequisite marker missing: $Description. Install v90–v96 first. No project files have been changed."
    }
}

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'

$required = @(
    $indexPath,
    $swPath,
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js'),
    (Join-Path $ProjectRoot 'engineering-material-section-intelligence-v96.js'),
    (Join-Path $ProjectRoot 'engineering-material-section-intelligence-v96.css')
)
foreach ($path in $required) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Required v92/v96 module missing: $path. Install the prerequisite TerraVex upgrades through v96 first."
    }
}
foreach ($name in @('engineering-steel-design-verification-v97.js', 'engineering-steel-design-verification-v97.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) {
        throw "Patch payload missing: $name"
    }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)

$css96 = '<link rel="stylesheet" href="engineering-material-section-intelligence-v96.css?v=96">'
$js96 = '<script src="engineering-material-section-intelligence-v96.js?v=96" defer></script>'
Require-Marker $index $css96 'v96 Material & Section stylesheet reference'
Require-Marker $index $js96 'v96 Material & Section script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'

$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v96-material-section-intelligence';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v97-steel-design-verification';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) {
    throw 'Expected v96 service-worker cache marker was not found. No project files have been changed.'
}
Require-Marker $sw '"./engineering-material-section-intelligence-v96.js"' 'v96 script shell entry'
Require-Marker $sw '"./engineering-material-section-intelligence-v96.css"' 'v96 stylesheet shell entry'

$css97 = '<link rel="stylesheet" href="engineering-steel-design-verification-v97.css?v=97">'
$js97 = '<script src="engineering-steel-design-verification-v97.js?v=97" defer></script>'
if (-not $index.Contains($css97)) {
    $index = $index.Replace($css96, $css96 + "`r`n" + $css97)
}
if (-not $index.Contains($js97)) {
    $index = $index.Replace($js96, $js96 + "`r`n" + $js97)
}
if ($sw.Contains($oldCache)) {
    $sw = $sw.Replace($oldCache, $newCache)
}

$js96Marker = '  "./engineering-material-section-intelligence-v96.js",'
$css96Marker = '  "./engineering-material-section-intelligence-v96.css",'
if (-not $sw.Contains('"./engineering-steel-design-verification-v97.js"')) {
    Require-Marker $sw $js96Marker 'v96 script shell entry for v97 insertion'
    $sw = $sw.Replace($js96Marker, $js96Marker + "`r`n" + '  "./engineering-steel-design-verification-v97.js",')
}
if (-not $sw.Contains('"./engineering-steel-design-verification-v97.css"')) {
    Require-Marker $sw $css96Marker 'v96 stylesheet shell entry for v97 insertion'
    $sw = $sw.Replace($css96Marker, $css96Marker + "`r`n" + '  "./engineering-steel-design-verification-v97.css",')
}

foreach ($marker in @($css97, $js97)) {
    Require-Marker $index $marker 'v97 index asset reference'
}
foreach ($marker in @($newCache, '"./engineering-steel-design-verification-v97.js"', '"./engineering-steel-design-verification-v97.css"')) {
    Require-Marker $sw $marker 'v97 service-worker integration'
}

# All preconditions are checked before any target file is changed.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v97-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html', 'sw.js', 'engineering-steel-design-verification-v97.js', 'engineering-steel-design-verification-v97.css')) {
    $existing = Join-Path $ProjectRoot $name
    if (Test-Path -LiteralPath $existing -PathType Leaf) {
        Copy-Item -LiteralPath $existing -Destination (Join-Path $backupDir $name)
    }
}

Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-steel-design-verification-v97.js') -Destination (Join-Path $ProjectRoot 'engineering-steel-design-verification-v97.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-steel-design-verification-v97.css') -Destination (Join-Path $ProjectRoot 'engineering-steel-design-verification-v97.css') -Force
[IO.File]::WriteAllText($indexPath, $index, [Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath, $sw, [Text.UTF8Encoding]::new($false))

Write-Step 'v97 Advanced Steel Design & Structural Code Verification installed.'
Write-Step 'AISC 360-22 and EN 1993-1-1:2005+A1:2014 limited branches are available from the AI Engineering Workbench.'
Write-Step 'The module consumes v92 solver demands and v96 member section/material assignments.'
Write-Step 'Fy/Fu and applicability confirmations must be entered from verified product-standard/material data.'
Write-Step 'Unsupported limit states remain NOT CHECKED / INPUT REQUIRED; no complete code compliance or construction approval is implied.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v97 runtime assets to the same GitHub Pages branch.'
