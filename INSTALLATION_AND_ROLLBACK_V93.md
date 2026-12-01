# TERRAVEX v93 — Installation & Rollback

## Prerequisites
The target TerraVex repository must already contain the v92 Structural Analysis & Calculation Solver integration:

- `index.html` with `#page-aecworkbench` and the v92 CSS/JS references.
- `sw.js` with cache marker `terravex-apex-shell-v92-structural-analysis-solver` and v92 JS/CSS precache entries.
- `engineering-structural-analysis-engine-v92.js` and `.css`.

Install the prior TerraVex upgrades through v92 first. The v93 installer checks these markers and aborts before modifying project files if they are missing.

## Automated Windows installation
1. Extract the v93 patch ZIP into a separate folder.
2. Back up/branch your repository before installation.
3. Open PowerShell in the extracted patch folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v93.ps1 -ProjectRoot "C:\path\to\your\TerraVex-repository"
```

The installer validates v92 markers, creates a timestamped backup folder containing `index.html` and `sw.js`, copies the two v93 assets into the repository root, adds stylesheet/script references, and advances the service-worker cache generation. It is designed to avoid duplicate references if rerun.

## Manual installation
Copy these new files into the repository root:

- `engineering-boq-bbs-construction-docs-v93.js`
- `engineering-boq-bbs-construction-docs-v93.css`

In `index.html`, add after the v92 references:

```html
<link rel="stylesheet" href="engineering-boq-bbs-construction-docs-v93.css?v=93">
<script src="engineering-boq-bbs-construction-docs-v93.js?v=93" defer></script>
```

In `sw.js`:
- Change `CACHE_NAME` from `terravex-apex-shell-v92-structural-analysis-solver` to `terravex-apex-shell-v93-boq-bbs-construction-docs`.
- Add `"./engineering-boq-bbs-construction-docs-v93.js"` and `"./engineering-boq-bbs-construction-docs-v93.css"` to the `REQUIRED_SHELL` array.

Do not replace or delete the v92 solver, v91 clash, v91.1 monitor, v90 solid model or v89 CAD modules.

## GitHub Pages
1. Commit the extracted/copy-applied files to the same repository branch used by GitHub Pages.
2. Let the repository's normal Pages deployment complete.
3. Open the site and hard-refresh (`Ctrl + Shift + R`).
4. Open **AI Engineering Workbench** and scroll to **BOQ, BBS & Construction Documentation**.
5. Follow the acceptance test in `START_HERE_V93.md`.

Do not upload the ZIP itself expecting GitHub Pages to extract it. Extract it first and copy the contained files to their matching repository paths.


## Optional QA checks
Run these from an extracted patch folder. Node.js is required for the `.cjs` tests. The browser smoke test additionally requires Python Playwright and a Chromium/Chrome browser. For the v92 integration test, set `TERRAVEX_ROOT` to your installed TerraVex repository root.

```powershell
node .\test-boq-bbs-construction-docs-v93.cjs
node .\test-installer-markers-v93.cjs
$env:TERRAVEX_ROOT = "C:\path\to\your\TerraVex-repository"
node .\test-v92-integration-v93.cjs
python .\test-browser-v93.py --project-root $env:TERRAVEX_ROOT
```

The browser test builds a controlled test page with the installed v92 engine and v93 module; it is a smoke test, not a live GitHub Pages deployment acceptance test.

## Rollback
Preferred rollback: revert the Git commit that introduced v93.

Manual rollback:
1. Restore `index.html` and `sw.js` from the `.terravex-v93-backup-*` folder created by the installer.
2. Remove `engineering-boq-bbs-construction-docs-v93.js` and `engineering-boq-bbs-construction-docs-v93.css` if they were newly added by v93.
3. Hard-refresh the deployed application.

This rollback removes only v93 changes; it leaves the previously installed v92 and earlier releases intact.
