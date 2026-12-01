# TERRAVEX v89 — Installation & Rollback

## Before installation

1. Download and extract the patch ZIP locally.
2. Download/clone your current TerraVex repository and make a full backup or create a Git branch.
3. Confirm that the target repository is the TerraVex project corresponding to the uploaded `fantastic-tribble-main (14).zip` source. This patch is not designed for an unrelated TerraVex fork with different DOM IDs or module APIs.

## Copy into the repository root

Copy the patch's root-level files into the matching root-level repository directory.

### Replace these existing files

- `index.html`
- `app.js`
- `engineering-project-workspace.js`
- `sw.js`

### Add these files (or replace them if an earlier v88 Workbench already installed them)

- `engineering-ai-workbench.css`
- `engineering-ai-workbench.js`

### Add these new v89 files

- `engineering-cad-geometry-engine.css`
- `engineering-cad-geometry-engine.js`

### Optional QA helper files

- `test-engineering-ai-workbench.cjs`
- `test-cad-geometry-engine-v89.cjs`

The `.cjs` test files are not needed by the browser at runtime. Keep them in the repository root if you want to run the included checks with Node.js, or store them in a separate QA directory after adjusting their relative paths.

## GitHub deployment

1. Commit the extracted/copy-applied files to the same repository branch used by GitHub Pages.
2. Wait for the repository's normal Pages deployment to complete; this patch does not create a new build pipeline.
3. Open the deployed application and hard-refresh (`Ctrl + Shift + R`). The v89 service-worker cache name causes a new cache generation and removes the prior TerraVex shell cache during activation.
4. Open **Engineering Sector → AI Engineering Workbench**.
5. Upload a small **ASCII DXF** containing LINE/LWPOLYLINE geometry. Select the source and confirm the CAD toolbar becomes active.
6. Try Select, Line, Polyline, Rectangle, Circle, Measure, Move Vertex, Undo/Redo, layer visibility and DXF Export.
7. Confirm that the 3D wireframe, existing SVG/OBJ export, geometry review and final report reflect the edited session geometry.

Do not upload the ZIP file itself as a repository file expecting GitHub Pages to extract/install it. Extract the patch and copy its contents to the matching repository paths first.

## Rollback

Preferred rollback: revert the Git commit that introduced this patch.

Manual rollback: restore the backed-up copies of `index.html`, `app.js`, `engineering-project-workspace.js` and `sw.js`, then remove these added files if they were not present before:

- `engineering-ai-workbench.css`
- `engineering-ai-workbench.js`
- `engineering-cad-geometry-engine.css`
- `engineering-cad-geometry-engine.js`

Keep the original v88 Workbench files if they existed before this v89 patch. The test `.cjs` files and v89 documentation can also be removed independently.

After rollback, hard-refresh the app. If a stale service worker remains, unregister the TerraVex service worker in the browser's site settings and reload the site so the restored source can register its original worker.

## Recovery note
CAD edits are browser-session edits only. They do not mutate the uploaded source file. Before navigating away or clearing the session, export the edited geometry as `TERRAVEX-CAD-EDITED-GEOMETRY.dxf` if you need to preserve it.
