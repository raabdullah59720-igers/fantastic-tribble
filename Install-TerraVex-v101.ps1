[CmdletBinding()]
param(
    [string]$Root = (Get-Location).Path,
    [switch]$Rollback
)
$ErrorActionPreference = 'Stop'
$indexPath = Join-Path $Root 'index.html'
$jsName = 'terravax-ai-live-3d-monitor-v101.js'
$cssName = 'terravax-ai-live-3d-monitor-v101.css'
$backupPath = Join-Path $Root 'index.html.pre-v101.bak'

if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf)) {
    throw "index.html was not found in '$Root'. Run this installer from the repository root or pass -Root. No files were changed."
}

if ($Rollback) {
    if (-not (Test-Path -LiteralPath $backupPath -PathType Leaf)) {
        throw "Rollback backup '$backupPath' does not exist. No files were changed."
    }
    Copy-Item -LiteralPath $backupPath -Destination $indexPath -Force
    Remove-Item -LiteralPath (Join-Path $Root $jsName) -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $Root $cssName) -Force -ErrorAction SilentlyContinue
    Write-Host 'TerraVex v101 rolled back. Original index.html restored; v101 assets removed.' -ForegroundColor Green
    exit 0
}

$sourceJs = Join-Path $PSScriptRoot $jsName
$sourceCss = Join-Path $PSScriptRoot $cssName
foreach ($asset in @($sourceJs, $sourceCss)) {
    if (-not (Test-Path -LiteralPath $asset -PathType Leaf)) { throw "Required patch asset missing: $asset. No files were changed." }
}

$html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
if ($html -notmatch 'id\s*=\s*["'']page-aecworkbench["'']') {
    throw "Safety stop: this index.html does not contain the expected AEC workbench anchor id='page-aecworkbench'. The patch was NOT installed. Supply the matching TerraVex AEC workbench source and do not force-install this overlay."
}

$cssTag = '<link rel="stylesheet" href="' + $cssName + '?v=101">'
$jsTag = '<script src="' + $jsName + '?v=101" defer></script>'
$changed = $false
if ($html -notmatch [regex]::Escape($cssName)) {
    if ($html -notmatch '(?i)</head>') { throw 'Safety stop: </head> was not found; index.html left unchanged.' }
    $html = [regex]::Replace($html, '(?i)</head>', "    $cssTag`r`n</head>", 1)
    $changed = $true
}
if ($html -notmatch [regex]::Escape($jsName)) {
    if ($html -notmatch '(?i)</body>') { throw 'Safety stop: </body> was not found; index.html left unchanged.' }
    $html = [regex]::Replace($html, '(?i)</body>', "    $jsTag`r`n</body>", 1)
    $changed = $true
}

# Only create a rollback copy immediately before the first actual v101 index change.
if ($changed -and -not (Test-Path -LiteralPath $backupPath)) {
    Copy-Item -LiteralPath $indexPath -Destination $backupPath
}

$destJs = Join-Path $Root $jsName
$destCss = Join-Path $Root $cssName
if ([System.IO.Path]::GetFullPath($sourceJs) -ne [System.IO.Path]::GetFullPath($destJs)) { Copy-Item -LiteralPath $sourceJs -Destination $destJs -Force }
if ([System.IO.Path]::GetFullPath($sourceCss) -ne [System.IO.Path]::GetFullPath($destCss)) { Copy-Item -LiteralPath $sourceCss -Destination $destCss -Force }
if ($changed) { [System.IO.File]::WriteAllText($indexPath, $html, [System.Text.UTF8Encoding]::new($false)) }

Write-Host 'TerraVex v101 installed into page-aecworkbench.' -ForegroundColor Green
Write-Host 'Added: terravax-ai-live-3d-monitor-v101.js and terravax-ai-live-3d-monitor-v101.css'
Write-Host 'Modified: index.html only (plus the first-install rollback backup). Service worker and existing modules were not changed.'
Write-Host 'If a previous v101 install existed, this run refreshes the assets without adding duplicate tags.'
