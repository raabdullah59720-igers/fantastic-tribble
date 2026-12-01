# TERRAVEX AI Engineering Workbench v88 — Installation & Rollback

## Before installation

1. Open the existing TERRAVEX GitHub repository.
2. Download or retain a backup of the current `index.html`, `app.js`, `engineering-project-workspace.js`, and `sw.js`.
3. Extract `TERRAVEX_AI_ENGINEERING_WORKBENCH_V88_PATCH_ONLY.zip` on your computer.

## Apply the patch

Copy the extracted files into the **existing repository root**, preserving the file names:

### Replace these existing files
- `index.html`
- `app.js`
- `engineering-project-workspace.js`
- `sw.js`

### Add these new files
- `engineering-ai-workbench.css`
- `engineering-ai-workbench.js`
- `test-engineering-ai-workbench.cjs` (optional runtime QA script; recommended to keep in the repository or run locally)

The three `.md` / checksum documents are delivery documentation and may also be kept in the repository root.

Do not upload the ZIP itself as a substitute for extracting and applying its contents. Do not delete or replace any other TERRAVEX file.

## Verify after GitHub Pages deployment

1. Commit and push the patch files to the same branch/path used by the existing GitHub Pages deployment.
2. Wait for the Pages deployment to complete.
3. Open the site and perform a hard refresh (`Ctrl + Shift + R`).
4. If the old interface persists, close the tab and reopen the site; the service-worker cache namespace has been changed to v88 to trigger a fresh shell cache.
5. In the left sidebar, open **AI Engineering Workbench** under **Engineering Sector**.
6. Upload a small ASCII DXF containing LINE / LWPOLYLINE geometry. Confirm the 2D monitor renders the actual source geometry.
7. Rotate the 3D monitor by dragging and zoom with the mouse wheel. A planar DXF must remain planar; a DXF with non-zero Z coordinates should show its source Z variation.
8. Run Project Review. Check the evidence summary, potential XY crossing screen, and geometry take-off.
9. Export SVG, OBJ, HTML report and JSON. Open the HTML report and use Print → Save as PDF if a PDF is required.
10. Also open the original **Engineering Project Workspace** and **Engineering Studio** to confirm their existing pages still load.

## Rollback

If the new panel causes an issue:

1. Restore the four backed-up original files: `index.html`, `app.js`, `engineering-project-workspace.js`, and `sw.js`.
2. Delete only the two added runtime files: `engineering-ai-workbench.css` and `engineering-ai-workbench.js`.
3. Remove the optional test file and delivery documents if desired.
4. Commit and push the rollback.
5. Hard-refresh the site. If a stale cached shell remains, clear this site's browser cache/service-worker data and reopen the site.

## Data handling note

The new UI reuses the existing local-first Engineering Project Workspace ingestion API. Uploaded source files are held in browser-session memory by that existing module; the new patch does not add a first-party upload server. The new panel's **Clear Session** action clears the shared workspace source session, including files visible in the original Engineering Project Workspace.
