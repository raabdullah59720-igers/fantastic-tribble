# Installation & rollback — TERRAVEX v165

## Before upload

1. Commit or download a backup of the current GitHub repository state.
2. Extract this ZIP. The files at the ZIP root must be copied to the repository root (the same folder that contains the current `index.html` and `sw.js`). Do not upload the enclosing folder as a nested directory.
3. Replace the seven files listed below. Keep all other repository files unchanged.

## Files to replace/add

| File | Action | Reason |
|---|---|---|
| `index.html` | Replace | v165 release marker and deployment guard script integration; carries v164 integration |
| `advanced-workbench.js` | Replace | Carries forward v164 Selected Design DXF/report recovery |
| `selected-design-persistent-output-v161.js` | Replace | Carries forward v164 persistent-selection recovery |
| `engineering-output-command-center-v143.js` | Replace | Field Package fingerprint, worker, fallback and archive validation repair |
| `engineering-output-zip-worker-v138.js` | Replace | Backward-compatible worker contract with v165 ZIP safety/progress improvements |
| `terravex-production-deployment-guard-v165.js` | Add | Non-blocking repository-subpath/PWA resource guard |
| `sw.js` | Replace | v205 cache shell and deployment guard precache |

The two v164 carry-forward files are included so this is a single cumulative patch. Replacing them on top of v164 is safe and avoids mixing versions.

## GitHub upload

1. Copy/replace the seven files in the repository root.
2. Commit and push to the branch configured for GitHub Pages.
3. After the GitHub Pages deployment completes, open the repository Pages URL and hard-refresh the page.
4. If the app is installed as a PWA, close all TERRAVEX windows and reopen it. The new service worker uses cache v205 and removes the prior v204 cache on activation.
5. Open `ENGINEERING WORKBENCH / INTEGRATED OUTPUT SYSTEM` and run `Complete Field Package ZIP` with a current calculated project model.
6. Check the generated package manifest, DXF QA report and explicit HOLD/missing-input register before using drawings outside the application.

## Validation after deployment

- Confirm the page release marker is `v165.0.0-field-delivery-deployment`.
- Confirm `/manifest.webmanifest`, `/sw.js`, `/engineering-output-zip-worker-v138.js` and the new deployment guard load under the repository subpath.
- Confirm service-worker scope is the repository path, not the domain root.
- Generate a field package and check the download, archive integrity and model fingerprint.
- Re-run a selected design 2D DXF, 3D DXF and HTML report export to verify the v164 recovery remains available.

## Rollback

Use the preceding Git commit or restore the seven files from the repository backup. Do not delete application modules or clear user project data as a rollback method. If rolling back manually, restore the previous `index.html`, output command centre, ZIP worker and `sw.js` together so script/cache versions remain aligned.

## Important

The Chromium verification in this package used a local server with the same `/IGERS-POWERCORE/` repository-subpath shape and a disposable browser profile. It is not a live deployment to your GitHub account. Run the post-deployment checks above on your actual Pages URL.
