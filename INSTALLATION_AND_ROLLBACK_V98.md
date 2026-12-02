# TERRAVEX v98 — Installation & Rollback

## Before installation

1. Create a full backup or a Git branch of your current TerraVex repository.
2. Confirm that v90 through v97 have been installed and that the project contains the v97 Steel Design module.
3. Extract this v98 patch ZIP.

## Install with the PowerShell helper

Run PowerShell from the extracted patch directory:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v98.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer checks all prerequisite paths and exact v97 index/service-worker markers before writing. It creates `.terravex-v98-backup-YYYYMMDD-HHMMSS` and stores the prior `index.html`, `sw.js` and any previous v98 assets.

## Files installed

- `engineering-rcc-design-verification-v98.js` — RCC calculation and UI runtime.
- `engineering-rcc-design-verification-v98.css` — panel styling.

The installer modifies only:

- `index.html` — adds the v98 stylesheet/script references after v97.
- `sw.js` — advances the shell cache and precaches both v98 assets.

No v92/v97 solver or unrelated panel file is replaced.

## GitHub Pages deployment

1. Commit and push `index.html`, `sw.js`, `engineering-rcc-design-verification-v98.js` and `engineering-rcc-design-verification-v98.css` to the Pages branch.
2. Wait for the repository's own Pages deployment status to report completion.
3. Open TerraVex and hard-refresh (`Ctrl + Shift + R`). The v98 cache name should cause the service worker to create a new shell generation.
4. Open AI Engineering Workbench and locate the RCC Design workspace.
5. Test beam, column and slab modes with a small verified example.
6. Confirm unsupported ACI 318-25 / BNBC profiles block execution.

Do not upload the patch ZIP itself to the repository expecting GitHub Pages to extract it. The patch is extracted and installed into the existing source tree first.

## Rollback

Preferred rollback: revert the Git commit containing v98.

Manual rollback:

1. Restore the backed-up `index.html` and `sw.js` from `.terravex-v98-backup-*`.
2. Restore earlier v98 runtime files if they existed in the backup; otherwise delete `engineering-rcc-design-verification-v98.js` and `.css`.
3. Hard-refresh the browser.

The installer does not replace previous versions of the v92 or v97 modules.

## Engineering caution
The module is a bounded preliminary calculation tool. Do not use its output as a final design certificate, construction drawing or approval. It omits numerous required code checks and relies on user-provided loads, material strengths, section geometry, restraint and reinforcement inputs.
