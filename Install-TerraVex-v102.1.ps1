[CmdletBinding()]
param(
    [string]$Root = (Get-Location).Path,
    [switch]$Rollback
)
$ErrorActionPreference = 'Stop'
$rootPath = (Resolve-Path -LiteralPath $Root).Path
$indexPath = Join-Path $rootPath 'index.html'
$jsName = 'terravex-multi-hazard-earth-intelligence-v102.js'
$coreName = 'terravex-multi-hazard-core-v102.js'
$cssName = 'terravex-multi-hazard-earth-intelligence-v102.css'
$version = '102.1.0'
$backupDir = Join-Path (Split-Path -Parent $rootPath) '.terravax-v1021-local-backup'
$indexBackup = Join-Path $backupDir 'index.html.v102-original'
$assets = @(
    @{ Name = $coreName; Backup = (Join-Path $backupDir $coreName) },
    @{ Name = $jsName; Backup = (Join-Path $backupDir $jsName) },
    @{ Name = $cssName; Backup = (Join-Path $backupDir $cssName) }
)

if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf)) {
    throw "index.html not found in '$rootPath'. No files changed."
}

if ($Rollback) {
    if (-not (Test-Path -LiteralPath $indexBackup -PathType Leaf)) {
        throw "No v102.1 backup found at '$backupDir'. Rollback cannot proceed; no files changed."
    }
    foreach ($a in $assets) {
        if (-not (Test-Path -LiteralPath $a.Backup -PathType Leaf)) { throw "Missing rollback asset backup: $($a.Backup). No files changed." }
    }
    Copy-Item -LiteralPath $indexBackup -Destination $indexPath -Force
    foreach ($a in $assets) { Copy-Item -LiteralPath $a.Backup -Destination (Join-Path $rootPath $a.Name) -Force }
    Write-Host 'TerraVex v102.1 rollback completed: restored the exact pre-v102.1 index.html and three v102 runtime assets.' -ForegroundColor Green
    Write-Host "Backup retained: $backupDir" -ForegroundColor DarkGray
    exit 0
}

$patchFiles = @($coreName, $jsName, $cssName)
foreach ($name in $patchFiles) {
    $source = Join-Path $PSScriptRoot $name
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Patch asset missing: $source. No app files changed." }
}
$html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
if ($html -notmatch '(?i)</head>' -or $html -notmatch '(?i)</body>') { throw 'Safety stop: index.html lacks closing head/body tags. No files changed.' }
foreach ($name in $patchFiles) {
    if ($html.IndexOf($name, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) {
        throw "Safety stop: expected v102 baseline reference '$name' was not found in index.html. Install the v102 base patch first. No files changed."
    }
    if (-not (Test-Path -LiteralPath (Join-Path $rootPath $name) -PathType Leaf)) {
        throw "Safety stop: existing v102 asset '$name' is missing from repository root. No files changed."
    }
}

New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
if (-not (Test-Path -LiteralPath $indexBackup)) { Copy-Item -LiteralPath $indexPath -Destination $indexBackup }
foreach ($a in $assets) {
    $destination = Join-Path $rootPath $a.Name
    if (-not (Test-Path -LiteralPath $a.Backup)) { Copy-Item -LiteralPath $destination -Destination $a.Backup }
}

$updated = $html
foreach ($name in $patchFiles) {
    $escaped = [regex]::Escape($name)
    $updated = [regex]::Replace($updated, '(?is)<link\b(?=[^>]*href\s*=\s*["''][^"'']*' + $escaped + '[^"'']*["''])[^>]*>\s*', '')
    $updated = [regex]::Replace($updated, '(?is)<script\b(?=[^>]*src\s*=\s*["''][^"'']*' + $escaped + '[^"'']*["''])[^>]*>\s*</script>\s*', '')
}
$cssTag = '<link rel="stylesheet" href="' + $cssName + '?v=' + $version + '">'
$coreTag = '<script src="' + $coreName + '?v=' + $version + '" defer></script>'
$jsTag = '<script src="' + $jsName + '?v=' + $version + '" defer></script>'
$updated = [regex]::Replace($updated, '(?i)</head>', "    $cssTag`r`n</head>", 1)
$updated = [regex]::Replace($updated, '(?i)</body>', "    $coreTag`r`n    $jsTag`r`n</body>", 1)
foreach ($name in $patchFiles) {
    if ([regex]::Matches($updated, [regex]::Escape($name)).Count -ne 1) { throw "Safety stop: reference normalization failed for $name. No updated index written; backups are available at $backupDir." }
}
foreach ($name in $patchFiles) { Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination (Join-Path $rootPath $name) -Force }
[System.IO.File]::WriteAllText($indexPath, $updated, [System.Text.UTF8Encoding]::new($false))
$verify = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
foreach ($name in $patchFiles) {
    if ($verify -notmatch [regex]::Escape($name + '?v=' + $version)) { throw "Post-install verification failed for $name. Use -Rollback. Backups: $backupDir" }
}
Write-Host 'TerraVex v102.1 Accuracy & Cross-Validation upgrade installed.' -ForegroundColor Green
Write-Host 'Updated only index.html and the three named v102 runtime assets. No service worker, other panel or v90-v101 module was changed.' -ForegroundColor Gray
Write-Host "Rollback: .\Install-TerraVex-v102.1.ps1 -Root `"$rootPath`" -Rollback" -ForegroundColor Cyan
