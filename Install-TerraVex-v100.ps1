[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)

$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v100] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text,[string]$Marker,[string]$Description) {
    if (-not $Text.Contains($Marker)) {
        throw "Required v99 prerequisite marker missing: $Description. Install the TerraVex upgrade chain through v99 first. No project files have been changed."
    }
}

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'

$requiredProjectFiles = @(
    $indexPath,
    $swPath,
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js'),
    (Join-Path $ProjectRoot 'engineering-boq-bbs-construction-docs-v93.js'),
    (Join-Path $ProjectRoot 'engineering-ai-copilot-v94.js'),
    (Join-Path $ProjectRoot 'engineering-design-optimization-v95.js'),
    (Join-Path $ProjectRoot 'engineering-material-section-intelligence-v96.js'),
    (Join-Path $ProjectRoot 'engineering-steel-design-verification-v97.js'),
    (Join-Path $ProjectRoot 'engineering-rcc-design-verification-v98.js'),
    (Join-Path $ProjectRoot 'engineering-foundation-geotechnical-v99.js'),
    (Join-Path $ProjectRoot 'engineering-foundation-geotechnical-v99.css')
)
foreach ($path in $requiredProjectFiles) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Required installed module missing: $path. Install the official upgrades through v99 first. No project files have been changed."
    }
}
foreach ($name in @('engineering-unified-civil-structural-intelligence-v100.js','engineering-unified-civil-structural-intelligence-v100.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) {
        throw "Patch payload missing: $name. No project files have been changed."
    }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css99 = '<link rel="stylesheet" href="engineering-foundation-geotechnical-v99.css?v=99">'
$js99 = '<script src="engineering-foundation-geotechnical-v99.js?v=99" defer></script>'
Require-Marker $index $css99 'v99 Foundation stylesheet reference'
Require-Marker $index $js99 'v99 Foundation script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'

$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v99-foundation-geotechnical';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v100-unified-civil-structural-intelligence';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) {
    throw 'Expected v99 service-worker cache marker was not found. Install the official v99 patch first. No project files have been changed.'
}
$js99Entry = '  "./engineering-foundation-geotechnical-v99.js",'
$css99Entry = '  "./engineering-foundation-geotechnical-v99.css",'
Require-Marker $sw $js99Entry 'v99 JavaScript service-worker shell entry'
Require-Marker $sw $css99Entry 'v99 CSS service-worker shell entry'

$css100 = '<link rel="stylesheet" href="engineering-unified-civil-structural-intelligence-v100.css?v=100">'
$js100 = '<script src="engineering-unified-civil-structural-intelligence-v100.js?v=100" defer></script>'
if (-not $index.Contains($css100)) { $index = $index.Replace($css99, $css99 + "`r`n" + $css100) }
if (-not $index.Contains($js100)) { $index = $index.Replace($js99, $js99 + "`r`n" + $js100) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache, $newCache) }
if (-not $sw.Contains('"./engineering-unified-civil-structural-intelligence-v100.js"')) {
    $sw = $sw.Replace($js99Entry, $js99Entry + "`r`n" + '  "./engineering-unified-civil-structural-intelligence-v100.js",')
}
if (-not $sw.Contains('"./engineering-unified-civil-structural-intelligence-v100.css"')) {
    $sw = $sw.Replace($css99Entry, $css99Entry + "`r`n" + '  "./engineering-unified-civil-structural-intelligence-v100.css",')
}
foreach ($marker in @($css100,$js100)) { Require-Marker $index $marker 'v100 index reference' }
foreach ($marker in @($newCache,'"./engineering-unified-civil-structural-intelligence-v100.js"','"./engineering-unified-civil-structural-intelligence-v100.css"')) { Require-Marker $sw $marker 'v100 service-worker integration' }

# No project files are changed until all prerequisites and transformed integration markers pass.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v100-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js','engineering-unified-civil-structural-intelligence-v100.js','engineering-unified-civil-structural-intelligence-v100.css')) {
    $existing = Join-Path $ProjectRoot $name
    if (Test-Path -LiteralPath $existing -PathType Leaf) { Copy-Item -LiteralPath $existing -Destination (Join-Path $backupDir $name) }
}
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-unified-civil-structural-intelligence-v100.js') -Destination (Join-Path $ProjectRoot 'engineering-unified-civil-structural-intelligence-v100.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-unified-civil-structural-intelligence-v100.css') -Destination (Join-Path $ProjectRoot 'engineering-unified-civil-structural-intelligence-v100.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'Unified Civil & Structural Engineering Intelligence System v100 installed.'
Write-Step 'Integrated: module registry, session revision fingerprint comparison, v92 support reaction → v99 footing input transfer preview/application, unified HTML/JSON/CSV reports.'
Write-Step 'Load transfer is limited to one v92 restrained support node, user-confirmed SLS combination, vertical compression/uplift and one mapped horizontal plan direction. v92 Mz is not mapped to footing Mx/My.'
Write-Step 'The module aggregates separate solver outputs; it does not create a global simultaneous FEM/BIM analysis model or approve construction.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and the two v100 runtime assets to the GitHub Pages branch.'
