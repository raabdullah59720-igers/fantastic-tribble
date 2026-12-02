# TERRAVEX v99 — Installation & Rollback

## Target version
Apply to the same TerraVex repository used for the Engineering Workbench upgrades through v98. Do not apply to an unrelated fork or an older pre-v98 tree.

## Before installation
1. Make a full repository backup or create a Git branch.
2. Download and extract the v99 patch ZIP to a local directory.
3. Verify the prerequisite files and markers listed below.

## Prerequisites checked by installer
- `index.html`
- `sw.js`
- `engineering-structural-analysis-engine-v92.js`
- `engineering-rcc-design-verification-v98.js`
- `engineering-rcc-design-verification-v98.css`
- `id="page-aecworkbench"`
- v98 RCC stylesheet/script references and service-worker cache entries.

The installer refuses to write changes if prerequisites or patch payloads are missing.

## Install with PowerShell
Run PowerShell in the extracted patch directory:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v99.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer:
1. Validates prerequisites and payload files.
2. Inserts the v99 CSS and JavaScript references into `index.html` only if absent.
3. Updates the service-worker cache from `terravex-apex-shell-v98-rcc-design-verification` to `terravex-apex-shell-v99-foundation-geotechnical`.
4. Adds the two v99 assets to the service-worker shell list only if absent.
5. Creates a timestamped `.terravex-v99-backup-*` folder before writing.
6. Copies the two runtime assets and writes the modified index/service worker.

It does not copy or repackage the full application.

## GitHub Pages deployment
1. Review `git diff` and confirm only `index.html`, `sw.js`, and the two v99 runtime assets changed/appeared.
2. Commit and push to the branch configured for GitHub Pages.
3. Wait for the repository's ordinary Pages deployment to complete.
4. Open the deployed app and hard-refresh (`Ctrl + Shift + R`).
5. Open **Engineering Sector → AI Engineering Workbench → Foundation & Geotechnical**.
6. Run the illustrative acceptance test from `START_HERE_V99.md`.

Do not upload the ZIP archive as a single repository file and expect GitHub Pages to extract it.

## Manual rollback
Preferred: revert the Git commit that added v99.

Alternative:
1. Restore `index.html` and `sw.js` from the timestamped `.terravex-v99-backup-*` directory.
2. Remove `engineering-foundation-geotechnical-v99.js` and `engineering-foundation-geotechnical-v99.css` if they did not exist before v99.
3. Commit the rollback and hard-refresh the site.

If the service worker appears stale, unregister the site service worker in browser DevTools → Application → Service Workers, then reload so the restored shell registers again.

## Data preservation
The v99 module keeps data in the current browser page/session state. It does not upload user data to a server and does not persist foundation input automatically across sessions. Export JSON and reports before closing/reloading if you need to retain a review. This patch does not modify uploaded CAD or source project files.
