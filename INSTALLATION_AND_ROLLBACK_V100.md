# TERRAVEX v100 — Installation & Rollback

## Prerequisite

The target repository must already contain the cumulative TerraVex upgrade chain through **v99**. This patch is not a standalone application. Do not apply it to the original pre-v90 application or to a fork whose module IDs/APIs differ.

The installer verifies the following existing runtime files before writing anything:

- `engineering-structural-analysis-engine-v92.js`
- `engineering-boq-bbs-construction-docs-v93.js`
- `engineering-ai-copilot-v94.js`
- `engineering-design-optimization-v95.js`
- `engineering-material-section-intelligence-v96.js`
- `engineering-steel-design-verification-v97.js`
- `engineering-rcc-design-verification-v98.js`
- `engineering-foundation-geotechnical-v99.js`
- `engineering-foundation-geotechnical-v99.css`
- `index.html`
- `sw.js`

It also checks the v99 Workbench host, index references, service-worker cache and precache entries.

## Install

1. Download and extract `TERRAVEX_V100_UNIFIED_CIVIL_STRUCTURAL_ENGINEERING_INTELLIGENCE_PATCH_ONLY.zip`.
2. Make a backup of the current repository or create a Git branch.
3. Open PowerShell in the extracted patch folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v100.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

5. The installer creates a timestamped `.terravex-v100-backup-*` directory inside the project, adds the two v100 runtime assets, inserts their stylesheet/script references after v99 references, and updates the service-worker cache/precache list.
6. Commit and push these project changes to the GitHub Pages branch:
   - `index.html` (modified)
   - `sw.js` (modified)
   - `engineering-unified-civil-structural-intelligence-v100.js` (new)
   - `engineering-unified-civil-structural-intelligence-v100.css` (new)
7. Wait for the repository's normal Pages deployment, then hard-refresh (`Ctrl + Shift + R`).
8. Open **Engineering Sector → AI Engineering Workbench**. The v100 Unified Civil & Structural panel is appended beneath the existing Workbench modules.

Do not upload the ZIP itself to GitHub expecting it to install. Extract it and run the installer against the existing repository.

## First acceptance test

1. Confirm all 11 module rows appear in the v100 registry. Modules not present or not mounted should show unavailable/not run status rather than a fabricated result.
2. Open v92, load a simple frame, run a clearly identified serviceability combination, then return to v100.
3. Select one restrained support node and the exact v92 result combination.
4. Confirm the load basis and map the frame global X direction to footing B or L.
5. Enter a unique project/load reference and check the serviceability confirmation box.
6. Preview the transfer. Verify N/uplift and the selected horizontal action against the v92 reaction schedule.
7. Apply only after checking the mapping. v99 fields are populated but the foundation review is not run automatically.
8. Capture a revision baseline, modify/run an upstream module, then compare the revision.
9. Generate HTML, JSON and CSV reports and inspect the included limitations.

## Rollback

Preferred rollback: revert the Git commit that installed v100.

Manual rollback:

1. Restore the backed-up `index.html` and `sw.js` from the `.terravex-v100-backup-*` directory.
2. Remove `engineering-unified-civil-structural-intelligence-v100.js` and `engineering-unified-civil-structural-intelligence-v100.css` if they did not exist before installation.
3. Hard-refresh the site. If necessary, unregister the TerraVex service worker in browser site settings and reload so the restored service worker is registered.

The `.cjs` test files and v100 documentation are QA/support files; they are not required by the browser runtime and need not be copied into the deployed repository.

## Safety note

The load-transfer wizard is intentionally conservative. It transfers only one v92 restrained support node reaction and one selected combination. It does not map planar `Mz` to footing `Mx/My`, infer SLS/ULS, aggregate multiple support nodes, verify tributary scope, populate soil parameters, or run the v99 foundation check. Confirm all values against the approved calculation basis and source report.
