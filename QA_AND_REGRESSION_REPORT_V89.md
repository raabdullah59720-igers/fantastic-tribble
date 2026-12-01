# TERRAVEX v89 — QA & Regression Report

## Test scope
The v89 patch was checked against the supplied TerraVex source and the Workbench integration assembled from the v88 panel implementation. The checks below are code-level and deterministic; they are not a substitute for a live GitHub Pages/browser acceptance test.

## Executed results

| Check | Result | Evidence |
|---|---|---|
| CAD geometry engine JavaScript syntax | PASS | `node --check engineering-cad-geometry-engine.js` |
| Workbench JavaScript syntax | PASS | `node --check engineering-ai-workbench.js` |
| Engineering project workspace JavaScript syntax | PASS | `node --check engineering-project-workspace.js` |
| Main app JavaScript syntax | PASS | `node --check app.js` |
| Service worker JavaScript syntax | PASS | `node --check sw.js` |
| CAD geometry deterministic tests | PASS | 15/15 tests in `test-cad-geometry-engine-v89.cjs` |
| Workbench regression harness | PASS | `test-engineering-ai-workbench.cjs` mock harness completed successfully |
| HTML parsing / structure | PASS | `index.html` parsed by Python's HTML parser |
| Duplicate HTML IDs | PASS | 0 duplicate IDs detected in final `index.html` |
| Local HTML asset references | PASS | 0 missing local script/stylesheet references detected |
| Service-worker shell assets | PASS | All listed local shell assets present in the inspected source tree |
| CSS delimiter balance | PASS | Curly-brace counts balanced in the new CAD stylesheet |
| ZIP archive integrity | PASS | Final ZIP tested with `ZipFile.testzip()` |
| Live browser UI / pointer interactions | NOT VERIFIED | Browser automation was blocked in this environment by `net::ERR_BLOCKED_BY_ADMINISTRATOR` |
| GitHub Pages deployment | NOT VERIFIED | No repository deployment was performed from this environment |

## CAD tests covered

1. Geometry normalization, bounds and layer inventory.
2. Closed rectangle length and planar area.
3. Duplicate consecutive vertex detection.
4. Bow-tie self-crossing candidate detection.
5. ASCII DXF serialization, `$INSUNITS`, layer and entity output.
6. LWPOLYLINE bulge tessellation and endpoint preservation.
7. Straight and closed bulge helper behavior.
8. Real parser handling of LWPOLYLINE bulge group 42.
9. 3D POLYLINE serialization when Z varies.
10. Hidden layer exclusion in DXF export.
11. Rejection of non-finite coordinates.
12. Safe rejection of geometry exceeding editor limits.
13. DXF-safe layer name normalization.
14. Full geometry totals retained when bounded topology analysis reaches its complexity cap.
15. Classic POLYLINE/VERTEX bulge tessellation.

## Regression harness
The Workbench mock regression harness verifies source selection, shared geometry get/set/reset behavior, 2D/3D drawing calls, monitor wiring, SVG/OBJ/report/JSON exports and report generation using a mocked browser canvas/document surface. This does not prove that every browser-specific pointer interaction behaves identically on every browser.

## Engineering and parser limitations

- The editor operates on the Workbench's parsed ASCII DXF geometry model, not arbitrary CAD/BIM formats.
- Imported circle, arc and bulge curve geometry is represented as a polyline approximation. It is not an exact analytic CAD curve.
- Bulge interpretation assumes the default XY plane; arbitrary OCS normals/UCS transforms are not applied.
- The 3D monitor is a source-coordinate wireframe projection, not solid modeling or BIM geometry.
- Geometry audit is a bounded 2D XY within-path proper-crossing screen; not comprehensive 3D clash detection.
- Geometry take-off reports source-unit path length and closed planar area, not material BOQ or market cost.
- No finite-element or code-compliance solver, construction approval workflow or AI inference service is installed by this patch.
- Source-file edits are held in browser memory until explicitly exported as DXF; they are not written back into the uploaded file.

## Release decision
**Code-level patch QA: PASS. Live deployment acceptance: PENDING.** Apply to a backed-up repository and perform the small ASCII DXF acceptance workflow in `INSTALLATION_AND_ROLLBACK_V89.md` before relying on it in a project environment.
