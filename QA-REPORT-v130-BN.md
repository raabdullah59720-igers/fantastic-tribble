# TERRAVEX APEX v130 — QA & Devil's Advocate Report

## Root cause identified
v128 extended footprint IDs reached the engineering scenario model, but the v129 live 3D geometry builder used triangle-fan surface filling for the site ground, roof cap and floor plates. A centroid/first-vertex fan is not valid for arbitrary concave polygons. This produced missing, overfilled or visually misleading surfaces for L/T/U/H/C/E/F/I/Cross/Stepped/Offset-L/Double-wing and other concave shapes. The same fan approach existed in the 3D DXF roof cap export.

## Fix implemented
- Added a deterministic single-contour ear-clipping tessellator (`footprint-render-geometry-v130.js`).
- It removes duplicate and redundant collinear vertices, normalizes winding, detects self-intersection, and validates triangle count and area closure.
- Ground plane, roof surface and per-floor plates now use validated triangles.
- Planning/room polygons use the same tessellator; an invalid polygon retains its outline but does not receive a misleading filled surface.
- 3D DXF roof cap uses the same triangulation; invalid roof triangulation is called out in the export notes.
- Live 3D status exposes selected footprint shape, vertex count and triangulation result.
- Service-worker cache and script cache-busting updated to v130.

## Test results
- v128 footprint-engine regression: **42 end-to-end shape generations; 36 manual dimension cases; 36 geometry validations; 42 shape comparison candidates — PASS**.
- v129 interior-room regression: **9/9 PASS**.
- v130 tessellator + actual Engineering Studio scenario pipeline: **42/42 PASS** (6 legacy shapes + 36 new shapes).
- v130 live 3D renderer model-build test: **42/42 PASS**. Test deliberately used the renderer's Canvas2D fallback path to exercise geometry/model construction without claiming real WebGL acceptance.
- For each shape, generated scenario points were passed through the triangulator; triangle count was `n - 2`, triangle area matched polygon area within tolerance, and 3D DXF roof faces were generated.
- `node --check` for changed JS files: **PASS**.
- HTML duplicate-ID audit: **0 duplicate IDs**.
- Service-worker `REQUIRED_SHELL`: **143 assets**, includes the new v130 tessellator.
- ZIP integrity (`unzip -t`): **PASS**.

## Existing feature preservation
Only `index.html`, `sw.js` and `advanced-workbench.js` are replaced; one new tessellator is added. The v128 footprint geometry library is included as an identical dependency copy. v129 room coordinator, room-geometry module/CSS, architecture-form studio, all discipline solvers and other existing app files are not modified by this patch.

## Not tested / limitations
- Actual Chrome/Edge WebGL GPU rendering was not validated in this execution environment.
- AutoCAD/Revit application opening and visual inspection of the exported DXF were not run; the DXF text entities were generated and structurally checked by tests.
- The geometry library supports simple single-contour polygons. Internal courtyard holes and disconnected multi-part footprints are not covered by this tessellator.
- This is visualization/CAD-geometry correction, not a structural design or construction approval.
- The existing circle is represented by a 96-segment polygon; its polygonal surface area is a small amount lower than the analytic circle area. This legacy approximation was preserved.

## Acceptance boundary
All 42 supported footprint options pass the geometry and renderer model-build tests. Full visual confirmation on the user's deployed browser and GPU remains an installation-side acceptance test. Do not describe the browser/WebGL or AutoCAD check as passed until it has been performed on the target environment.
