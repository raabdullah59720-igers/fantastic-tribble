# TERRAVEX v89 — Advanced CAD & Geometry Engine Upgrade Manifest

## Delivery model
This is a **patch-only upgrade**, not a complete TerraVex application archive. It is built against the uploaded `fantastic-tribble-main (14).zip` source and includes the independent AI Engineering Workbench baseline plus the v89 CAD Geometry Studio integration required for the new panel to work when applied to that source.

## Included files

| File | Action | Purpose |
|---|---|---|
| `index.html` | REPLACE | Adds the independent AI Engineering Workbench dashboard entry and monitor workspace, mounts CAD tools, and references v89 assets. |
| `app.js` | REPLACE | Adds the Workbench page title/navigation route and panel entry hook. |
| `engineering-project-workspace.js` | REPLACE | Keeps the local source intake/parser and adds tessellation for supported ASCII DXF LWPOLYLINE/classic POLYLINE bulges. |
| `sw.js` | REPLACE | Advances the app shell cache to v89 and precaches the Workbench/CAD assets. |
| `engineering-ai-workbench.css` | ADD / REPLACE | Independent Workbench panel styling. |
| `engineering-ai-workbench.js` | ADD / REPLACE | Shared source intake, 2D/3D monitor, bounded geometry review, quantity take-off and report/export API. |
| `engineering-cad-geometry-engine.css` | ADD | CAD toolbar, drawing workspace, layer manager, inspector and geometry audit styling. |
| `engineering-cad-geometry-engine.js` | ADD | Editable 2D CAD session, geometry validation, undo/redo, tools, layer operations and DXF export. |
| `test-engineering-ai-workbench.cjs` | QA helper | Regression harness for Workbench data binding, rendering and exports. |
| `test-cad-geometry-engine-v89.cjs` | QA helper | 15 deterministic Node tests for geometry, DXF parsing and DXF serialization. |
| `INSTALLATION_AND_ROLLBACK_V89.md` | DOCUMENTATION | Installation and rollback procedure. |
| `QA_AND_REGRESSION_REPORT_V89.md` | DOCUMENTATION | Test results and verification limitations. |
| `UPGRADE_MANIFEST_V89.md` | DOCUMENTATION | This file. |
| `SHA256SUMS_V89.txt` | INTEGRITY | SHA-256 checksums for the patch payload files (excluding this checksum list and the ZIP container). |

## CAD Geometry Studio capabilities

- Select paths and inspect their layer, vertex count, length, closure, plan area and vertex sample.
- Draw line, polyline, rectangle and circle approximations.
- Measure planar distance and coordinate deltas.
- Move a selected vertex in the active XY working plane while preserving that vertex's original Z value.
- Grid and vertex snapping, configurable working-plane Z, zoom-fit, mouse-wheel zoom and middle-button/Space-drag pan.
- Layer visibility, new active layer, layer rename, delete selected path, undo and redo (up to 40 snapshots).
- Bounded geometry QA for zero-length segments, duplicate consecutive vertices, degenerate closed planar paths and proper XY self-crossing candidates.
- Export visible edited geometry to ASCII DXF as LWPOLYLINE/3D POLYLINE/POINT entities.
- Synchronize the edited geometry into the Workbench's 3D source-coordinate wireframe, existing SVG/OBJ preview exporters, geometry take-off and report data.

## Important boundaries

- Geometric editing currently requires **parsed ASCII DXF source geometry**. Binary DXF, DWG, PDF, IFC solid geometry and Revit model geometry are not converted by this patch.
- Supported source entities in the existing parser include LINE, POINT, LWPOLYLINE, CIRCLE, ARC, classic POLYLINE, 3DFACE and SOLID. Other entities may be listed as unsupported or annotation-only.
- Bulged polyline segments, circles and arcs are tessellated into straight vertices. Exact analytic arc/bulge parameters are not preserved in the edit model or exported DXF.
- Bulge tessellation assumes the default XY plane; arbitrary DXF OCS extrusion normals and arbitrary UCS transforms are not interpreted.
- The 3D monitor remains a rotatable projection of source XYZ polylines/paths. It is **not** a B-rep solid modeler, BIM authoring tool or finite-element viewport. Planar sources remain planar.
- The audit is a bounded 2D XY proper-segment crossing screen within individual paths. It does not perform comprehensive inter-object, 3D, BIM or clearance clash detection.
- Length and closed planar area use source drawing units. They are geometric quantities only, not concrete/steel/earthwork quantities or a priced BOQ.
- Changes remain in the browser session and are not written back into the uploaded file. Export the edited drawing to DXF to retain the edits.
- No structural, geotechnical, hydraulic, MEP, fire, energy or other discipline solver is added or claimed.

## Compatibility expectation
Apply this patch to the uploaded `fantastic-tribble-main (14).zip` source or to an equivalent TerraVex source with the same existing IDs and workspace APIs. The file set also replaces the Workbench baseline so the patch can be applied even when the earlier v88 patch has not yet been installed. Back up the current repository first.
