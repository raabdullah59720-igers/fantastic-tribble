[CmdletBinding()]
param(
    [string]$Root = (Get-Location).Path,
    [switch]$Rollback
)
$ErrorActionPreference = 'Stop'
$indexPath = Join-Path $Root 'index.html'
$jsName = 'terravax-ai-live-3d-monitor-v101.js'
$cssName = 'terravax-ai-live-3d-monitor-v101.css'
$indexBackup = Join-Path $Root 'index.html.pre-v101.bak'
$jsBackup = Join-Path $Root ($jsName + '.pre-v101.bak')
$cssBackup = Join-Path $Root ($cssName + '.pre-v101.bak')

if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf)) {
    throw "index.html was not found in '$Root'. Run from the repository root or pass -Root. No files were changed."
}

if ($Rollback) {
    if (Test-Path -LiteralPath $indexBackup -PathType Leaf) {
        Copy-Item -LiteralPath $indexBackup -Destination $indexPath -Force
    }
    foreach ($pair in @(@{Backup=$jsBackup; Target=(Join-Path $Root $jsName)}, @{Backup=$cssBackup; Target=(Join-Path $Root $cssName)})) {
        if (Test-Path -LiteralPath $pair.Backup -PathType Leaf) {
            Copy-Item -LiteralPath $pair.Backup -Destination $pair.Target -Force
            Remove-Item -LiteralPath $pair.Backup -Force
        } else {
            Remove-Item -LiteralPath $pair.Target -Force -ErrorAction SilentlyContinue
        }
    }
    Write-Host 'TerraVex v101 rollback completed. Available pre-v101 backups were restored.' -ForegroundColor Green
    exit 0
}

$sourceJs = Join-Path $PSScriptRoot $jsName
$sourceCss = Join-Path $PSScriptRoot $cssName
foreach ($asset in @($sourceJs, $sourceCss)) {
    if (-not (Test-Path -LiteralPath $asset -PathType Leaf)) { throw "Required patch asset missing: $asset. No files were changed." }
}

$html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
if ($html -notmatch 'id\s*=\s*["'']page-aecworkbench["'']') {
    throw "Safety stop: this index.html does not contain id='page-aecworkbench'. The patch was NOT installed. No files were changed. The exact AEC workbench source is required; do not force-install into another page."
}
$cssTag = '<link rel="stylesheet" href="' + $cssName + '?v=101.1">'
$jsTag = '<script src="' + $jsName + '?v=101.1" defer></script>'
$changed = $false
if ($html -match [regex]::Escape($cssName)) {
    $before = $html
    $html = [regex]::Replace($html, '(<link\b[^>]*href=["''][^"'']*' + [regex]::Escape($cssName) + ')(?:\?[^"'']*)?(["''])', '$1?v=101.1$2', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    if ($html -ne $before) { $changed = $true }
} else {
    if ($html -notmatch '(?i)</head>') { throw 'Safety stop: </head> was not found; index.html left unchanged.' }
    $html = [regex]::Replace($html, '(?i)</head>', "    $cssTag`r`n</head>", 1); $changed = $true
}
if ($html -match [regex]::Escape($jsName)) {
    $before = $html
    $html = [regex]::Replace($html, '(<script\b[^>]*src=["''][^"'']*' + [regex]::Escape($jsName) + ')(?:\?[^"'']*)?(["''])', '$1?v=101.1$2', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    if ($html -ne $before) { $changed = $true }
} else {
    if ($html -notmatch '(?i)</body>') { throw 'Safety stop: </body> was not found; index.html left unchanged.' }
    $html = [regex]::Replace($html, '(?i)</body>', "    $jsTag`r`n</body>", 1); $changed = $true
}

# Preserve the first pre-v101 source and preserve any existing v101 assets before refreshing them.
if ($changed -and -not (Test-Path -LiteralPath $indexBackup)) { Copy-Item -LiteralPath $indexPath -Destination $indexBackup }
$destJs = Join-Path $Root $jsName; $destCss = Join-Path $Root $cssName
if ((Test-Path -LiteralPath $destJs) -and -not (Test-Path -LiteralPath $jsBackup)) { Copy-Item -LiteralPath $destJs -Destination $jsBackup }
if ((Test-Path -LiteralPath $destCss) -and -not (Test-Path -LiteralPath $cssBackup)) { Copy-Item -LiteralPath $destCss -Destination $cssBackup }
if ([System.IO.Path]::GetFullPath($sourceJs) -ne [System.IO.Path]::GetFullPath($destJs)) { Copy-Item -LiteralPath $sourceJs -Destination $destJs -Force }
if ([System.IO.Path]::GetFullPath($sourceCss) -ne [System.IO.Path]::GetFullPath($destCss)) { Copy-Item -LiteralPath $sourceCss -Destination $destCss -Force }
if ($changed) { [System.IO.File]::WriteAllText($indexPath, $html, [System.Text.UTF8Encoding]::new($false)) }

$verify = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
if ($verify -notmatch [regex]::Escape($jsName) -or $verify -notmatch [regex]::Escape($cssName)) {
    throw 'Post-install verification failed: v101 runtime links are not present in index.html.'
}
Write-Host 'TerraVex v101.1 persistence hotfix installed into #page-aecworkbench.' -ForegroundColor Green
Write-Host 'The monitor now auto-remounts if the host AEC workbench replaces its page contents.'
Write-Host 'Check browser console: window.TERRAVEX_AI_LIVE_3D_MONITOR_V101.getMountStatus()'
Write-Host 'Rollback: .\Install-TerraVex-v101.ps1 -Rollback'
