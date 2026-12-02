[CmdletBinding()]
param(
    [string]$Root = (Get-Location).Path,
    [switch]$Rollback
)
$ErrorActionPreference = 'Stop'
$rootPath = (Resolve-Path -LiteralPath $Root).Path
$indexPath = Join-Path $rootPath 'index.html'
$jsName = 'terravax-ai-live-3d-monitor-v101.js'
$cssName = 'terravax-ai-live-3d-monitor-v101.css'
$indexBackup = Join-Path $rootPath 'index.html.pre-v101.2.bak'
$jsBackup = Join-Path $rootPath ($jsName + '.pre-v101.2.bak')
$cssBackup = Join-Path $rootPath ($cssName + '.pre-v101.2.bak')
$sourceJs = Join-Path $PSScriptRoot $jsName
$sourceCss = Join-Path $PSScriptRoot $cssName
$version = '101.2'

if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf)) {
    throw "index.html was not found in '$rootPath'. Run from the repository root or pass -Root. No files were changed."
}

$destJs = Join-Path $rootPath $jsName
$destCss = Join-Path $rootPath $cssName

if ($Rollback) {
    if (Test-Path -LiteralPath $indexBackup -PathType Leaf) {
        Copy-Item -LiteralPath $indexBackup -Destination $indexPath -Force
        Remove-Item -LiteralPath $indexBackup -Force
    }
    foreach ($pair in @(
        @{ Backup = $jsBackup; Target = $destJs },
        @{ Backup = $cssBackup; Target = $destCss }
    )) {
        if (Test-Path -LiteralPath $pair.Backup -PathType Leaf) {
            Copy-Item -LiteralPath $pair.Backup -Destination $pair.Target -Force
            Remove-Item -LiteralPath $pair.Backup -Force
        } else {
            Remove-Item -LiteralPath $pair.Target -Force -ErrorAction SilentlyContinue
        }
    }
    Write-Host 'TerraVex v101.2 rollback completed. The previous v101.1 integration has been restored where backups existed.' -ForegroundColor Green
    exit 0
}

foreach ($asset in @($sourceJs, $sourceCss)) {
    if (-not (Test-Path -LiteralPath $asset -PathType Leaf)) { throw "Required patch asset missing: $asset. No files were changed." }
}

$html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
if ($html -notmatch '(?i)</head>' -or $html -notmatch '(?i)</body>') {
    throw 'Safety stop: index.html must contain closing </head> and </body> tags. No files were changed.'
}

# Validate that the repository contains evidence of the intended AEC section.
# Its DOM ID is allowed to differ; the runtime resolves by exact section title.
$targetEvidence = ($html -match '(?i)page-aecworkbench') -or ($html -match '(?i)AI-Assisted\s+Engineering\s+Design\s*(?:&amp;|&)\s*Construction\s+Preparation\s+System')
if (-not $targetEvidence) {
    $scanFiles = Get-ChildItem -LiteralPath $rootPath -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object {
            $_.Extension.ToLowerInvariant() -in @('.html', '.js', '.mjs', '.cjs') -and
            $_.FullName -notmatch '[\\/](node_modules|\.git|dist|build|coverage|tests?|spec|__tests__)[\\/]' -and
            $_.FullName -notmatch '\.pre-v101(?:\.2)?\.bak$' -and
            $_.Name -notin @($jsName, $cssName, 'Install-TerraVex-v101.ps1', 'START_HERE_BN_EN.md', 'UPGRADE_MANIFEST.md', 'QA_AND_REGRESSION_REPORT.md')
        } | Select-Object -First 600
    foreach ($file in $scanFiles) {
        try {
            $content = [System.IO.File]::ReadAllText($file.FullName)
            if ($content -match '(?i)page-aecworkbench' -or $content -match '(?i)AI-Assisted\s+Engineering\s+Design\s*(?:&amp;|&)\s*Construction\s+Preparation\s+System') {
                $targetEvidence = $true; break
            }
        } catch { }
    }
}
if (-not $targetEvidence) {
    throw 'Safety stop: no AEC workbench ID or AI-Assisted Engineering Design & Construction Preparation System title was found in the repository. No files were changed. Verify you are using the correct TerraVex source repository.'
}

# Prepare the final index content before touching the repository.
$updated = $html
$escapedJs = [regex]::Escape($jsName)
$escapedCss = [regex]::Escape($cssName)
$updated = [regex]::Replace($updated, '(?is)<link\b(?=[^>]*href\s*=\s*["''][^"'']*' + $escapedCss + '[^"'']*["''])[^>]*>\s*', '')
$updated = [regex]::Replace($updated, '(?is)<script\b(?=[^>]*src\s*=\s*["''][^"'']*' + $escapedJs + '[^"'']*["''])[^>]*>\s*</script>\s*', '')
$cssTag = '<link rel="stylesheet" href="' + $cssName + '?v=' + $version + '">'
$jsTag = '<script src="' + $jsName + '?v=' + $version + '" defer></script>'
$updated = [regex]::Replace($updated, '(?i)</head>', "    $cssTag`r`n</head>", 1)
$updated = [regex]::Replace($updated, '(?i)</body>', "    $jsTag`r`n</body>", 1)
if ([regex]::Matches($updated, [regex]::Escape($jsName)).Count -ne 1 -or [regex]::Matches($updated, [regex]::Escape($cssName)).Count -ne 1) {
    throw 'Safety stop: asset-link normalization did not produce exactly one JS and one CSS reference. No files were changed.'
}

# Backups are created once so rerunning this installer stays idempotent.
if (-not (Test-Path -LiteralPath $indexBackup)) { Copy-Item -LiteralPath $indexPath -Destination $indexBackup }
if ((Test-Path -LiteralPath $destJs) -and -not (Test-Path -LiteralPath $jsBackup)) { Copy-Item -LiteralPath $destJs -Destination $jsBackup }
if ((Test-Path -LiteralPath $destCss) -and -not (Test-Path -LiteralPath $cssBackup)) { Copy-Item -LiteralPath $destCss -Destination $cssBackup }

Copy-Item -LiteralPath $sourceJs -Destination $destJs -Force
Copy-Item -LiteralPath $sourceCss -Destination $destCss -Force
[System.IO.File]::WriteAllText($indexPath, $updated, [System.Text.UTF8Encoding]::new($false))

$verify = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
if ($verify -notmatch [regex]::Escape($jsName + '?v=' + $version) -or $verify -notmatch [regex]::Escape($cssName + '?v=' + $version)) {
    throw 'Post-install verification failed: versioned v101.2 references are not present in index.html.'
}
Write-Host 'TerraVex v101.2 installed. The runtime resolves the actual AEC section by title and can fall back to #page-aecworkbench.' -ForegroundColor Green
Write-Host 'After GitHub Pages deployment, hard refresh and run in Console:' -ForegroundColor Cyan
Write-Host 'window.TERRAVEX_AI_LIVE_3D_MONITOR_V101.getMountStatus()'
Write-Host 'Rollback: .\Install-TerraVex-v101.ps1 -Rollback'
