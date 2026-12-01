# TERRAVEX v90 — Patch Manifest

## Release
**TERRAVEX v90 — 3D Solid Modeling & Synchronized Monitors**

Target: an existing repository with the v89 AI Engineering Workbench and Advanced CAD Geometry Engine already installed.

## Included patch files

| File | Action | Purpose |
|---|---|---|
| `engineering-solid-model-engine-v90.js` | ADD | Extrusion mesh generator, shared-model synchronization, 3D solid renderer, section clipping, object selection, OBJ/JSON export and 3D model report. |
| `engineering-solid-model-engine-v90.css` | ADD | 3D modeling controls, object tree, cutaway/projection controls and responsive styling. |
| `Install-TerraVex-v90.ps1` | INSTALLER | Backs up and patches v89 `index.html`, `sw.js` and `engineering-cad-geometry-engine.js`; copies the two new assets. |
| `test-solid-model-engine-v90.cjs` | QA | 14 deterministic Node.js tests for triangulation, prism mesh generation, regeneration, section clipping and OBJ export. |
| `test-solid-model-mount-v90.cjs` | QA | Mocked control/mount test for solid generation, 2D–3D link, regeneration and volume report snapshot. |
| `test-v90-installer-markers.cjs` | QA | Static inspection of the PowerShell installer integration markers. |
| `INSTALLATION_AND_ROLLBACK_V90.md` | DOCUMENTATION | Automated and manual installation, acceptance test and rollback instructions. |
| `QA_AND_REGRESSION_REPORT_V90.md` | DOCUMENTATION | Test results and engineering limitations. |
| `UPGRADE_MANIFEST_V90.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V90.txt` | INTEGRITY | SHA-256 checksums for each payload file, excluding this checksum file and ZIP wrapper. |

## New v90 functionality

- Create a triangular prism mesh from a selected closed planar XY polyline with a user-supplied positive extrusion height.
- Convex and concave simple polygon triangulation via ear clipping.
- Solid object tree, source-path linking and object selection in the 3D viewport.
- 2D path selection highlights its linked 3D object; 3D solid selection selects its source 2D CAD path.
- Linked solid regeneration when a source outline changes. Invalid/deleted source loops cause stale/missing statuses instead of silently retaining an apparently current mesh.
- Perspective/orthographic projection, orbit, zoom, reset camera, isolation and section-plane clipping.
- Mesh OBJ export, model JSON export and a 3D model report.
- v89 Workbench report snapshot gains solid count, current/stale count and volume summary.

## Integration changes made by installer

- Add v90 JS/CSS references to the existing v89 `index.html`.
- Advance the service-worker shell cache to v90 and precache the new assets.
- Add `replaceSessionModel()` and `selectPathById()` to the v89 CAD Geometry Engine API.
- Dispatch the 2D path-selection event to keep the 2D inspector and linked 3D solid selection synchronized.
- Ensure CAD edits receive the shared geometry model returned by the Workbench, including dependent solids.

## Explicit non-goals / limitations

- Not a full parametric B-rep CAD kernel or BIM authoring engine.
- Does not infer a building, bridge, wall, slab or component from arbitrary linework. The user must select an explicitly closed, simple, planar XY profile and enter an extrusion height.
- Polygon holes, nested loops, self-intersecting outlines, non-planar profiles and arbitrary UCS/OCS transforms are not supported.
- Section clipping is an open cutaway; no section cap is created.
- Mesh geometry and volume are geometric visualization outputs, not structural analysis, code compliance, fabrication approval or construction release.
- Does not add FEA solvers, material take-off or market pricing.
- Generated solids remain session data until exported. The uploaded DXF is not rewritten.

## Compatibility
Install only on a backed-up TerraVex repository that already has v89's `AI Engineering Workbench`, `engineering-ai-workbench.js`, `engineering-cad-geometry-engine.js` and v89 shared geometry API. The installer checks expected v89 markers and aborts on mismatch.
