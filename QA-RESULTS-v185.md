# TERRAVEX v185.0.0 QA Results

## Summary

- Cumulative v183 regression: PASS (41 CAD Master + 40 Discipline Detailing + 39 Architectural Geometry + 53 Unified Development + 13 static integration + 50 generated DXF parser checks).
- Cumulative v184 regression: PASS (23 static integration + 48 room-layout assertions + 2 DXF round-trips, plus the v183 suite).
- v185 static integration: **22/22 PASS**.
- v185 functional/source-gate tests: **17/17 PASS**.
- v185 generated DXF round-trip: **30/30 PASS**.
- v185 DXF entities: **958**; native model-space DIMENSION entities: **19**; ezdxf audit errors: **0**.
- Synthetic full-scope fixture: 54 artifacts, 30 DXF, 139 Live 3D detail overlay segments, 0 gaps for the deliberately complete synthetic input.
- Total counted assertions/checks across cumulative v183/v184/v185 suites and DXF round-trips: 378.

## What was tested

1. JavaScript syntax for all cumulative PATCH JS files.
2. v183/v184 regression suites including prior architecture, room layout, solver, output and collision checks.
3. v185 runtime/script ordering, Service Worker cache/precache, Output Command Center step order, separate output folder and SHA-256 manifest integration.
4. Existing Live 3D Field Design Overlay preservation while a separate engineering detail overlay is added.
5. v185 revision, units, geometry envelope and source-reference validation.
6. Synthetic architectural, structural, reinforcement, steel, MEP, fire/egress, medical-gas and site inputs.
7. All 30 v185 DXFs read by ezdxf, audited, saved and reopened as AC1015 with `$INSUNITS=4`.

## Acceptance limits

- No live GitHub Pages browser smoke test was performed.
- No AutoCAD Desktop or Autodesk application open/plot acceptance was performed.
- No true Paper Space layout or CTB/STB plotting output is implemented; a Paper Space HOLD sheet is emitted.
- The 3D monitor detail is a bounded colour-coded wireframe overlay, not closed solids, semantic BIM or FEM contours.
- Structural/RCC/Steel/Geotechnical/MEP/Fire/Medical Gas calculations are not promoted to verified design by v185. User-provided calculation records remain source-tagged input.

A passing QA result confirms code-level and DXF-format checks described above; it does not certify engineering adequacy or construction approval.
