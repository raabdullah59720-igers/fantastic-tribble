# TERRAVEX v90 — 3D Solid Modeling & Synchronized Monitors

## This is a v89-to-v90 patch

Install v89 first. This patch extends the existing **AI Engineering Workbench** and its CAD Geometry Engine. It is not a complete TerraVex application ZIP and it must not be installed over the original pre-v89 source without first applying v89.

## Recommended Windows installation (PowerShell)

1. Download and extract `TERRAVEX_V90_3D_SOLID_MODEL_SYNC_PATCH_ONLY.zip`.
2. Back up or commit your current TerraVex repository.
3. Open PowerShell in the extracted patch folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v90.ps1 -ProjectRoot "C:\path\to\your\fantastic-tribble-main"
```

5. Review the output. The installer creates a `.terravex-v90-backup-<timestamp>` folder in the project root.
6. Commit the updated files to the same GitHub Pages branch and allow Pages to deploy.
7. Hard-refresh the deployed site (`Ctrl + Shift + R`). The service-worker shell cache is advanced to v90.

The installer checks for the expected v89 integration markers before modifying the project. If the source does not match those markers, it stops instead of guessing or replacing unrelated files.

## Manual installation (without PowerShell)

Copy these two new files to the root of the existing v89 TerraVex project:

- `engineering-solid-model-engine-v90.js`
- `engineering-solid-model-engine-v90.css`

Then make the following three small integrations.

### 1. `index.html`

Immediately after the existing v89 CAD stylesheet link, add:

```html
<link rel="stylesheet" href="engineering-solid-model-engine-v90.css?v=90">
```

Immediately after the existing v89 CAD engine script, add:

```html
<script src="engineering-solid-model-engine-v90.js?v=90" defer></script>
```

### 2. `engineering-cad-geometry-engine.js`

The v89 CAD API currently has a private session model. v90 needs two small public hooks and one synchronization event.

A. In `applyModel()`, replace:

```javascript
state.model=normalize(model);a.setGeometryDocument(state.model);state.lastAudit=null;renderAll();
```

with:

```javascript
state.model=normalize(model);state.model=normalize(a.setGeometryDocument(state.model)||state.model);state.lastAudit=null;renderAll();
```

B. In the Select tool branch, after the `state.selectedId=hit?.pathId||'';` assignment, dispatch the selected path ID:

```javascript
window.dispatchEvent(new CustomEvent('tvx:cad-path-selected',{detail:{pathId:state.selectedId}}));
```

C. In the `TERRAVEX_CAD_GEOMETRY_ENGINE` API object, add these methods before `runAudit`:

```javascript
replaceSessionModel(model){if(!model||!Array.isArray(model.paths))throw new Error('Invalid v90 shared CAD model.');state.model=normalize(model);const shared=api()?.setGeometryDocument?.(state.model);state.model=normalize(shared||state.model);state.lastAudit=null;renderAll();return cloneDocument(state.model);},
selectPathById(id){const found=state.model?.paths.find(p=>p.id===id);if(!found)return false;state.selectedId=id;renderInspector();render();root.dispatchEvent(new CustomEvent('tvx:cad-path-selected',{detail:{pathId:id}}));return true;},
```

### 3. `sw.js`

- Change the v89 cache name to `terravex-apex-shell-v90-solid-model-sync`.
- Add `"./engineering-solid-model-engine-v90.js",` and `"./engineering-solid-model-engine-v90.css",` to `REQUIRED_SHELL`.

The included PowerShell installer performs these edits automatically and is preferred over manual copy/paste.

## First acceptance test

Use a small ASCII DXF containing one explicit closed rectangular LWPOLYLINE.

1. Open **Engineering Sector → AI Engineering Workbench**.
2. Upload the ASCII DXF and wait for `GEOMETRY PARSED`.
3. In the 2D CAD monitor, select the closed polyline. The 3D panel's profile dropdown should list its layer, path ID and plan area.
4. Enter a positive extrusion height in the drawing's units (for example, `3`). Select **CREATE 3D SOLID**.
5. Confirm the new mesh appears in the 3D monitor and in the 3D Object Tree.
6. Drag inside the 3D viewport to orbit; use the wheel to zoom.
7. Change projection to Orthographic, enable Section/Cutaway, and adjust Section Z.
8. Select the solid in the 3D view or Object Tree. The linked 2D source path should become selected in the 2D CAD monitor.
9. Move a vertex of the original 2D profile. The linked solid should regenerate. If the edited outline becomes invalid, its status must change to `STALE` rather than showing an apparently current solid.
10. Export Solid OBJ, 3D Model JSON and the 3D Model Report.

## Rollback

Preferred: revert the Git commit created for v90.

If installed with the PowerShell script, restore these backed-up files from `.terravex-v90-backup-<timestamp>`:

- `index.html`
- `sw.js`
- `engineering-cad-geometry-engine.js`

Then remove the two new v90 assets:

- `engineering-solid-model-engine-v90.js`
- `engineering-solid-model-engine-v90.css`

Hard-refresh after rollback. If a stale service worker persists, unregister the TerraVex worker in browser site settings and reload.

## Session/data note

Generated 3D solids are held in the browser's active Workbench session. They do not rewrite the uploaded source DXF. Export OBJ/JSON or the model report to retain generated solids. Re-uploading the original source or clearing the session discards session edits and generated solids.
