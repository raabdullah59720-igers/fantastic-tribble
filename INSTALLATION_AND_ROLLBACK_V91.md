# TERRAVEX v91 — Installation & Rollback

## 1. Prerequisite
The target repository must already have **v89 Advanced CAD Geometry Engine** and **v90 3D Solid Modeling & Synchronized Monitors** installed. The installer checks the exact v90 integration markers and stops if they are absent or from a different version.

## 2. Automated Windows installation
Extract the patch ZIP, open PowerShell in the extracted patch directory, then run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v91.ps1 -ProjectRoot "C:\path\to\your\TerraVex-repository"
```

The installer:
- validates v90's index, service-worker and renderer/API integration markers before writing;
- adds `engineering-bim-clash-engine-v91.js` and `.css` references after the v90 assets;
- advances the service-worker cache name to `terravex-apex-shell-v91-bim-clash-engine` and precaches the two v91 assets;
- extends the v90 public API with `getRenderState()` and `projectPoint()` and emits `tvx:v90-rendered` for the selected-issue AABB overlay;
- creates a timestamped backup folder containing `index.html`, `sw.js` and `engineering-solid-model-engine-v90.js`;
- adds the v91 JS/CSS payload files.

The installer does not upload or commit to GitHub. Commit the modified files to the existing GitHub Pages branch after reviewing the diff.

## 3. Files changed by the installer

### Modified existing files
- `index.html`
- `sw.js`
- `engineering-solid-model-engine-v90.js`

### New files
- `engineering-bim-clash-engine-v91.js`
- `engineering-bim-clash-engine-v91.css`

The `.cjs` files in this package are QA helpers and are not required at runtime.

## 4. Manual installation (only for users comfortable editing source)
Copy the two v91 JS/CSS files to the repository root, then:
1. Add `<link rel="stylesheet" href="engineering-bim-clash-engine-v91.css?v=91">` after the v90 CSS reference in `index.html`.
2. Add `<script src="engineering-bim-clash-engine-v91.js?v=91" defer></script>` after the v90 JS reference in `index.html`.
3. In `sw.js`, change `terravex-apex-shell-v90-solid-model-sync` to `terravex-apex-shell-v91-bim-clash-engine` and add `./engineering-bim-clash-engine-v91.js` and `./engineering-bim-clash-engine-v91.css` to `REQUIRED_SHELL`.
4. In `engineering-solid-model-engine-v90.js`, add the v91 viewport bridge exactly as the installer does: expose `getRenderState()` and `projectPoint(point)` on `publicApi`, and dispatch `tvx:v90-rendered` at the end of `render3D()`.

Automated installation is safer because it validates the exact markers and applies the v90 bridge in one pass.

## 5. GitHub Pages acceptance test
1. Open the deployed TerraVex app and hard-refresh (`Ctrl + Shift + R`).
2. Open **AI Engineering Workbench** and upload a small ASCII DXF with a closed planar outline.
3. Generate two v90 prisms whose profiles overlap in XY and whose vertical ranges overlap. Example: create two 10 × 5 m profiles with partially overlapping coordinates and extrusion heights of 3 m.
4. Click **RUN 3D CLASH SCREEN**.
5. Confirm the 3D object register shows both current solids and the issue register lists a mesh contact/intersection finding.
6. Select that issue. In the 3D viewport, Object A's AABB should appear orange and Object B's AABB cyan.
7. Export the JSON, CSV and HTML report; open the HTML report and inspect the object/issue register.
8. Move one profile away or alter the source geometry; the previous issue results should be invalidated and require a new run.
9. Try clearance screening with a small positive threshold and confirm separated AABBs are reported as candidates, not confirmed collisions.

## 6. Rollback
Preferred method: revert the Git commit that installed v91.

Manual method: restore the timestamped backup copies of `index.html`, `sw.js` and `engineering-solid-model-engine-v90.js`; remove `engineering-bim-clash-engine-v91.js` and `engineering-bim-clash-engine-v91.css`; then hard-refresh. If an old service-worker cache persists, unregister the TerraVex service worker in browser site settings and reload.

## 7. Data handling
The v91 engine reads the v90 solid mesh data already held in the browser session. It does not upload model files to a new server and does not rewrite the source DXF. Clash results can be exported by the user as JSON, CSV or HTML.
