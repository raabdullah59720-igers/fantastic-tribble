# Installation & Rollback — TERRAVEX v87

## Before installation
1. Download and keep a backup of your current GitHub repository/source ZIP.
2. Confirm that the repository corresponds to the uploaded baseline `fantastic-tribble-main (14).zip`.
3. Extract `TERRAVEX_ENGINEERING_WORKBENCH_UPGRADE.zip` on your computer.
4. Do not upload the ZIP itself as a repository file and expect GitHub Pages to extract it.

## Apply the patch
Copy the extracted files into the existing repository root, preserving their relative paths:

- Replace `index.html`.
- Replace `sw.js`.
- Add `engineering-construction-preparation.css`.
- Add `engineering-construction-preparation.js`.
- The remaining `.md`, `.txt`, and `.cjs` files are QA/install documentation and may be kept in the repository root or stored separately; they are not required at runtime.

Commit and push the changes to the branch used by GitHub Pages.

## After deployment
1. Open the deployed TerraVex app while online.
2. Hard-refresh the page (`Ctrl + Shift + R`).
3. If the old interface remains, close the app tab and reopen it after the new service worker activates. If needed, clear this site's cached data in browser settings, then reopen.
4. Open **AI Engineering Workbench** from the left navigation.
5. Upload a supported ASCII DXF and confirm:
   - the source appears in the file list;
   - the 2D monitor updates;
   - the 3D viewport shows source geometry when supported;
   - `RUN INTAKE & VALIDATION` updates the readiness review;
   - `GENERATE FINAL REVIEW` downloads an HTML report;
   - `PRINT / SAVE AS PDF` opens the browser print dialog;
   - `EXPORT PROJECT JSON` downloads the source manifest.

## Important format boundaries
- The existing browser preview supports a subset of ASCII DXF entities. It is not a full AutoCAD engine.
- IFC currently provides entity inventory, not full geometry rendering.
- DWG and Revit sources may be accepted as evidence but require external conversion/adapters for geometry extraction.
- PDF/Office files are not fully parsed by the existing workspace.
- The 3D monitor uses parsed source coordinates; it does not synthesize missing floors, walls, beams or columns.
- The new report is an intake/readiness report, not a construction-ready design report.
- The clash solver and verified material BOQ/rate engine are not connected in this release.
- No generative-AI inference endpoint is connected.

## Rollback
If the upgrade causes a problem:
1. Restore the backed-up `index.html` and `sw.js`.
2. Delete the two added runtime files:
   - `engineering-construction-preparation.css`
   - `engineering-construction-preparation.js`
3. Commit and push the rollback.
4. Hard-refresh the app and allow the restored service worker to activate.

No other existing application files are changed by this patch.
