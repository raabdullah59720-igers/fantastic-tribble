# TERRAVEX v91.1 — Independent 3D Monitors Upgrade Manifest

## Release
**TERRAVEX v91.1 — Independent Full-Model & Clash Visualization Monitors**

## Package type
Patch-only refinement for an existing TerraVex installation with v90 and v91 already installed. This is not a complete application archive and does not include the existing v90/v91 engines.

## Package files

| File | Action | Purpose |
|---|---|---|
| `engineering-independent-3d-monitors-v91-1.js` | ADD | Adds two independent canvases, 3D triangle rendering, independent camera/section state, issue-pair synchronization, object focus, hit selection and live refresh. |
| `engineering-independent-3d-monitors-v91-1.css` | ADD | Adds responsive two-monitor layout, controls, viewport and issue-pair styling. |
| `Install-TerraVex-v91-1.ps1` | INSTALLER | Validates v90/v91 markers, backs up `index.html`/`sw.js`, registers the new assets and advances the service-worker cache. |
| `test-independent-3d-monitors-v91-1.cjs` | QA | 18 deterministic geometry, section, render and independent-camera monitor tests. |
| `test-v91-1-installer.cjs` | QA | Static installer, integration marker and responsive layout checks. |
| `START_HERE_V91_1.md` | DOCUMENTATION | Release and quick-start information. |
| `INSTALLATION_AND_ROLLBACK_V91_1.md` | DOCUMENTATION | Automated/manual installation, acceptance and rollback. |
| `QA_AND_REGRESSION_REPORT_V91_1.md` | DOCUMENTATION | Test results and explicit limitations. |
| `UPGRADE_MANIFEST_V91_1.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V91_1.txt` | INTEGRITY | SHA-256 checksums for patch payload files, excluding this checksum list and ZIP wrapper. |

## New monitor architecture

### Monitor A — LIVE 3D MODEL MONITOR
- Independent canvas ID: `tvxV911ModelCanvas`.
- Renders every current visible v90 solid mesh unless the user selects a single object in the focus selector.
- Separate camera state: orbit, zoom, pan, perspective/orthographic, wireframe, section enabled/Z/side.
- Object register chips and click-to-select; selection dispatches a path selection event to the CAD workbench.
- Reset camera, fit model and full-screen controls.

### Monitor B — LIVE 3D CLASH VISUALIZATION MONITOR
- Independent canvas ID: `tvxV911ClashCanvas`.
- Reads the selected issue from the v91 issue register or its own issue selector.
- Isolates Object A and Object B only; orange = A and cyan = B.
- Draws actual pair mesh triangles and their AABB outline references.
- Separate camera state: orbit, zoom, pan, perspective/orthographic, wireframe, section enabled/Z/side.
- Reset camera, fit clash pair and full-screen controls.

## Synchronization model
Both monitors read `TERRAVEX_AEC_WORKBENCH.getGeometryDocument()` and v91's `TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot()`. They subscribe to `tvx:aew-workbench-rendered`, `tvx:engineering-workspace-updated`, `tvx:v90-rendered`, and v91 issue-register interactions. Camera and section state are not shared between monitors.

## Performance limits
Each viewport stops preparing triangles at 30,000 rendered triangles and visibly marks the render as limited. This is a browser-protection measure, not geometry simplification or a claim that the full model is visible.

## Scope limitations
- Uses current v90-generated triangular prism meshes only.
- The rendering is a Canvas 2D projection of genuine 3D mesh triangles, not a WebGL/B-rep renderer.
- Section clipping is uncapped/open.
- Clash view shows the selected v91 pair and AABB outline references, not exact collision volumes or intersection curves.
- No new BIM parser, IFC/Revit model importer, MEP solver, FEA or engineering approval workflow is included.

## Compatibility
Requires v90 and v91 files, v91 asset references, v91 service-worker cache marker, `TERRAVEX_AEC_WORKBENCH.getGeometryDocument()`, and v91's public `getSnapshot()` / `selectIssue()` APIs. The installer validates these markers before changing the repository.
