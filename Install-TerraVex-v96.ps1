[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)
$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[TERRAVEX v96] $Message" -ForegroundColor Cyan }
function Require-Marker([string]$Text, [string]$Marker, [string]$Description) {
    if (-not $Text.Contains($Marker)) { throw "Required v95 prerequisite marker missing: $Description. Install v90–v95 first. No project files have been changed." }
}
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$PatchRoot = $PSScriptRoot
$indexPath = Join-Path $ProjectRoot 'index.html'
$swPath = Join-Path $ProjectRoot 'sw.js'
$required = @(
    $indexPath, $swPath,
    (Join-Path $ProjectRoot 'engineering-structural-analysis-engine-v92.js'),
    (Join-Path $ProjectRoot 'engineering-design-optimization-v95.js'),
    (Join-Path $ProjectRoot 'engineering-design-optimization-v95.css')
)
foreach ($path in $required) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required v92/v95 module missing: $path. Install v90, v91, v91.1, v92, v93, v94 and v95 first." }
}
foreach ($name in @('engineering-material-section-intelligence-v96.js','engineering-material-section-intelligence-v96.css')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PatchRoot $name) -PathType Leaf)) { throw "Patch payload missing: $name" }
}
$index = [IO.File]::ReadAllText($indexPath)
$sw = [IO.File]::ReadAllText($swPath)
$css95 = '<link rel="stylesheet" href="engineering-design-optimization-v95.css?v=95">'
$js95 = '<script src="engineering-design-optimization-v95.js?v=95" defer></script>'
Require-Marker $index $css95 'v95 Design Intelligence stylesheet reference'
Require-Marker $index $js95 'v95 Design Intelligence script reference'
Require-Marker $index 'id="page-aecworkbench"' 'AI Engineering Workbench host'
$oldCache = "const CACHE_NAME = 'terravex-apex-shell-v95-design-intelligence-optimization';"
$newCache = "const CACHE_NAME = 'terravex-apex-shell-v96-material-section-intelligence';"
if (-not ($sw.Contains($oldCache) -or $sw.Contains($newCache))) { throw 'Expected v95 service-worker cache marker was not found. No project files have been changed.' }
Require-Marker $sw '"./engineering-design-optimization-v95.js"' 'v95 script shell entry'
Require-Marker $sw '"./engineering-design-optimization-v95.css"' 'v95 stylesheet shell entry'
$css96 = '<link rel="stylesheet" href="engineering-material-section-intelligence-v96.css?v=96">'
$js96 = '<script src="engineering-material-section-intelligence-v96.js?v=96" defer></script>'
if (-not $index.Contains($css96)) { $index = $index.Replace($css95,$css95 + "`r`n" + $css96) }
if (-not $index.Contains($js96)) { $index = $index.Replace($js95,$js95 + "`r`n" + $js96) }
if ($sw.Contains($oldCache)) { $sw = $sw.Replace($oldCache,$newCache) }
$jsMarker = '  "./engineering-design-optimization-v95.js",'
$cssMarker = '  "./engineering-design-optimization-v95.css",'
if (-not $sw.Contains('"./engineering-material-section-intelligence-v96.js"')) {
    Require-Marker $sw $jsMarker 'v95 script shell entry for v96 insertion'
    $sw = $sw.Replace($jsMarker,$jsMarker + "`r`n" + '  "./engineering-material-section-intelligence-v96.js",')
}
if (-not $sw.Contains('"./engineering-material-section-intelligence-v96.css"')) {
    Require-Marker $sw $cssMarker 'v95 stylesheet shell entry for v96 insertion'
    $sw = $sw.Replace($cssMarker,$cssMarker + "`r`n" + '  "./engineering-material-section-intelligence-v96.css",')
}
foreach ($marker in @($css96,$js96)) { Require-Marker $index $marker 'v96 index asset reference' }
foreach ($marker in @($newCache,'"./engineering-material-section-intelligence-v96.js"','"./engineering-material-section-intelligence-v96.css"')) { Require-Marker $sw $marker 'v96 service-worker integration' }
# All prerequisites, integration markers and payloads are validated before any project file is changed.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ProjectRoot ".terravex-v96-backup-$stamp"
New-Item -ItemType Directory -Path $backupDir | Out-Null
foreach ($name in @('index.html','sw.js')) { Copy-Item -LiteralPath (Join-Path $ProjectRoot $name) -Destination (Join-Path $backupDir $name) }
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-material-section-intelligence-v96.js') -Destination (Join-Path $ProjectRoot 'engineering-material-section-intelligence-v96.js') -Force
Copy-Item -LiteralPath (Join-Path $PatchRoot 'engineering-material-section-intelligence-v96.css') -Destination (Join-Path $ProjectRoot 'engineering-material-section-intelligence-v96.css') -Force
[IO.File]::WriteAllText($indexPath,$index,[Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($swPath,$sw,[Text.UTF8Encoding]::new($false))
Write-Step 'v96 Advanced Engineering Material Intelligence & Section Selection installed.'
Write-Step 'Built-in reference set includes one AISC W21X44 record and EN 1993-1-1:2022 S235–S700 grade rows where values are tabulated.'
Write-Step 'The complete AISC Shapes Database is not bundled; import a verified metric CSV/JSON catalogue using the supplied SI schema.'
Write-Step 'v92 receives E, A, I and section depth only. Fy/Fu remain reference-ledger data; no steel member code check is performed.'
Write-Step "Backup: $backupDir"
Write-Step 'Commit index.html, sw.js and both v96 assets to the same GitHub Pages branch.'
