[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)

$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v98] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text,[string]$Marker,[string]$Description) {
    if (-not $Text.Contains($Marker)) {
        throw "Required v97 prerequisite marker missing: $Description. Install v90-v97 first. No project files have been changed."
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
    (Join-Path $ProjectRoot 'engineering-steel-design-verification-v97.js'),
    (Join-Path $ProjectRoot 'engineering-steel-design-verification-v97.css')
)
foreach ($path in $requiredProjectFiles) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Required prerequisite file missing: $path. Install the AI Engineering Workbench and v90-v97 upgrades first. No project files have been changed."
    }
}
foreach ($name in @('engineering-rcc-design-verification-v98.js','engineering-rcc-design-verification-v98.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) {
        throw "Patch payload missing: $name. No project files have been changed."
    }
}

$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css97 = '<link rel="stylesheet" href="engineering-steel-design-verification-v97.css?v=97">'
$js97 = '<script src="engineering-steel-design-verification-v97.js?v=97" defer></script>'
Require-Marker $index $css97 'v97 Steel Design stylesheet reference'
Require-Marker $index $js97 'v97 Steel Design script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'

$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v97-steel-design-verification';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v98-rcc-design-verification';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) {
    throw 'Expected v97 service-worker cache marker was not found. Install the official v97 patch first. No project files have been changed.'
}
$js97Entry = '  "./engineering-steel-design-verification-v97.js",'
$css97Entry = '  "./engineering-steel-design-verification-v97.css",'
Require-Marker $sw $js97Entry 'v97 JavaScript shell entry'
Require-Marker $sw $css97Entry 'v97 CSS shell entry'

$css98 = '<link rel="stylesheet" href="engineering-rcc-design-verification-v98.css?v=98">'
$js98 = '<script src="engineering-rcc-design-verification-v98.js?v=98" defer></script>'
if (-not $index.Contains($css98)) { $index = $index.Replace($css97, $css97 + "`r`n" + $css98) }
if (-not $index.Contains($js98)) { $index = $index.Replace($js97, $js97 + "`r`n" + $js98) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache, $newCache) }
if (-not $sw.Contains('"./engineering-rcc-design-verification-v98.js"')) {
    $sw = $sw.Replace($js97Entry, $js97Entry + "`r`n" + '  "./engineering-rcc-design-verification-v98.js",')
}
if (-not $sw.Contains('"./engineering-rcc-design-verification-v98.css"')) {
    $sw = $sw.Replace($css97Entry, $css97Entry + "`r`n" + '  "./engineering-rcc-design-verification-v98.css",')
}
foreach ($marker in @($css98,$js98)) { Require-Marker $index $marker 'v98 index reference' }
foreach ($marker in @($newCache,'"./engineering-rcc-design-verification-v98.js"','"./engineering-rcc-design-verification-v98.css"')) { Require-Marker $sw $marker 'v98 service-worker integration' }

# All prerequisites and transformed integration markers are checked before the first write.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v98-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js','engineering-rcc-design-verification-v98.js','engineering-rcc-design-verification-v98.css')) {
    $existing = Join-Path $ProjectRoot $name
    if (Test-Path -LiteralPath $existing -PathType Leaf) { Copy-Item -LiteralPath $existing -Destination (Join-Path $backupDir $name) }
}
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-rcc-design-verification-v98.js') -Destination (Join-Path $ProjectRoot 'engineering-rcc-design-verification-v98.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-rcc-design-verification-v98.css') -Destination (Join-Path $ProjectRoot 'engineering-rcc-design-verification-v98.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'Advanced RCC Design & Structural Code Verification Engine v98 installed.'
Write-Step 'Implemented profile: ACI 318-19(22) selected rectangular beam, tied-column uniaxial P-M and one-way slab-strip branches only.'
Write-Step 'ACI 318-25 and BNBC 2020 remain visible but blocked as NOT IMPLEMENTED profiles.'
Write-Step 'Outputs are preliminary selected-check results, not code-compliance certification or construction approval.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v98 runtime assets to the GitHub Pages branch.'
