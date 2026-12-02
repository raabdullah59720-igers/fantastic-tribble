[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)

$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v99] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text,[string]$Marker,[string]$Description) {
    if (-not $Text.Contains($Marker)) {
        throw "Required v98 prerequisite marker missing: $Description. Install the Workbench upgrade chain through v98 first. No project files have been changed."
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
    (Join-Path $ProjectRoot 'engineering-rcc-design-verification-v98.js'),
    (Join-Path $ProjectRoot 'engineering-rcc-design-verification-v98.css')
)
foreach ($path in $requiredProjectFiles) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Required prerequisite file missing: $path. Install v90-v98 first. No project files have been changed."
    }
}
foreach ($name in @('engineering-foundation-geotechnical-v99.js','engineering-foundation-geotechnical-v99.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) {
        throw "Patch payload missing: $name. No project files have been changed."
    }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css98 = '<link rel="stylesheet" href="engineering-rcc-design-verification-v98.css?v=98">'
$js98 = '<script src="engineering-rcc-design-verification-v98.js?v=98" defer></script>'
Require-Marker $index $css98 'v98 RCC stylesheet reference'
Require-Marker $index $js98 'v98 RCC script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'

$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v98-rcc-design-verification';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v99-foundation-geotechnical';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) {
    throw 'Expected v98 service-worker cache marker was not found. Install the official v98 patch first. No project files have been changed.'
}
$js98Entry = '  "./engineering-rcc-design-verification-v98.js",'
$css98Entry = '  "./engineering-rcc-design-verification-v98.css",'
Require-Marker $sw $js98Entry 'v98 JavaScript shell entry'
Require-Marker $sw $css98Entry 'v98 CSS shell entry'

$css99 = '<link rel="stylesheet" href="engineering-foundation-geotechnical-v99.css?v=99">'
$js99 = '<script src="engineering-foundation-geotechnical-v99.js?v=99" defer></script>'
if (-not $index.Contains($css99)) { $index = $index.Replace($css98, $css98 + "`r`n" + $css99) }
if (-not $index.Contains($js99)) { $index = $index.Replace($js98, $js98 + "`r`n" + $js99) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache, $newCache) }
if (-not $sw.Contains('"./engineering-foundation-geotechnical-v99.js"')) {
    $sw = $sw.Replace($js98Entry, $js98Entry + "`r`n" + '  "./engineering-foundation-geotechnical-v99.js",')
}
if (-not $sw.Contains('"./engineering-foundation-geotechnical-v99.css"')) {
    $sw = $sw.Replace($css98Entry, $css98Entry + "`r`n" + '  "./engineering-foundation-geotechnical-v99.css",')
}
foreach ($marker in @($css99,$js99)) { Require-Marker $index $marker 'v99 index reference' }
foreach ($marker in @($newCache,'"./engineering-foundation-geotechnical-v99.js"','"./engineering-foundation-geotechnical-v99.css"')) { Require-Marker $sw $marker 'v99 service-worker integration' }

# All prerequisites and transformed integration markers are checked before any project file is written.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v99-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js','engineering-foundation-geotechnical-v99.js','engineering-foundation-geotechnical-v99.css')) {
    $existing = Join-Path $ProjectRoot $name
    if (Test-Path -LiteralPath $existing -PathType Leaf) { Copy-Item -LiteralPath $existing -Destination (Join-Path $backupDir $name) }
}
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-foundation-geotechnical-v99.js') -Destination (Join-Path $ProjectRoot 'engineering-foundation-geotechnical-v99.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-foundation-geotechnical-v99.css') -Destination (Join-Path $ProjectRoot 'engineering-foundation-geotechnical-v99.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'Advanced Foundation, Geotechnical & Soil–Structure Interaction Engine v99 installed.'
Write-Step 'Implemented: service-load resultant footing pressure, eccentricity, user-target sliding/overturning screens, selected settlement components, user-supplied axial pile-group resistance and preliminary geometry quantities.'
Write-Step 'Not implemented: soil strength inference from SPT/CPT, full BNBC compliance, punching/one-way footing structural design, pile lateral/uplift/group settlement, liquefaction and global stability.'
Write-Step 'The Foundation & Geotechnical workspace mounts inside the existing AI Engineering Workbench page; no original panel is replaced.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and the two v99 runtime assets to the GitHub Pages branch.'
