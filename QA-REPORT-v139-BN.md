# QA Report — TERRAVEX v139

## Passed checks
- Source ZIP integrity: passed (`zipfile.testzip()` returned no corrupt entry).
- Geometry library: 42/42 shape IDs present.
- Per-shape checks: vertex count, polygon area/perimeter validation, area-scaled geometry generation; regular polygon side-length generation where applicable.
- Special regression: rectangle and square with normalized area factor 1.0 now pass validation.
- DXF checks: executed the actual primary R12 header and VPORT functions in isolation; `$INSUNITS=6`, `$MEASUREMENT=1`, viewport centre and height derived from drawing extents passed. Room-aware DXF metric header source check passed.
- JavaScript syntax checks: modified JS files passed Node syntax validation.
- HTML integration check: 2,092 IDs scanned; no duplicate IDs found.
- Existing v132 footprint visual-fidelity harness: 43/43 passed using its 2.5D fallback engine.

## Known non-passing / unavailable checks
- Existing `test-styled-dxf-export.cjs` stops before assertions because the test's mock `window` does not implement `addEventListener`. The harness must be repaired before it can serve as a valid regression test.
- Native AutoCAD/Autodesk desktop launch/open test was not available in this environment.
- Live GitHub Pages deployment, browser PWA cache behavior, and the user's actual project designs were not executed here.

## Acceptance status
Source-level geometry and DXF metadata/viewport fixes are verified. Native Autodesk interoperability is **pending user-side opening test**. No certification or construction-readiness claim is made.
