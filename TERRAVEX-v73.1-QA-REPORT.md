# TERRAVEX v73.1 — Seven Discipline Monitor Render & Download Hotfix

## Defect addressed
The v73 monitors could display an empty preview when a selected upload was not a parsed ASCII DXF. Raster/PDF/SVG uploads were listed as evidence but not rendered, and canvas preview sizing could be unreliable when the Workspace page was initially hidden. The monitor also needed a guaranteed redraw when users navigated back into the Workspace.

## Changes
- Replaced canvas-only monitor previews with responsive inline SVG rendering for supported DXF linework.
- Added 2D XY and axonometric coordinate views, including X/Y/Z extent annotations.
- Added source preview for PNG/JPG/JPEG/WebP/SVG (2D evidence) and PDF (embedded/openable evidence).
- Explicitly labels DWG/IFC/RVT as evidence-only until a geometry converter/adapter is connected.
- Added source selection precedence: explicitly selected non-DXF file will not silently be replaced by an unrelated project DXF.
- Added per-monitor downloads: 2D DXF, 3D-coordinate DXF, 2D SVG, 3D SVG, measurements CSV, HTML review report, JSON record, and print/PDF fallback.
- Added source `File` reference to the Workspace snapshot for local image/PDF previews (no server upload introduced).
- Explicitly invokes monitor `enter()` during Workspace navigation and double-frame redraw.
- Bumped asset query versions and service-worker cache to v73.1.
- Preserved solver-blocked status for discipline calculations that are not implemented/connected.

## Automated tests executed
- `QA/v73/test-discipline-monitors.cjs` — 20 assertions PASS.
- `QA/v73/test-monitor-render.cjs` — 50 DOM/render assertions PASS.
- `QA/v73/test-discipline-render-download.cjs` — PASS: source parsing, 2D/3D SVG, dimensions, planar-source guard, source precedence, PDF/image preview routing, and real delegated click handler Blob download actions.
- `QA/test-engineering-project-workspace.cjs` — 16/16 PASS.
- `test-v69.3-runtime-auto-current-model.cjs` — 7 assertions PASS.
- Existing regression tests: Engineering Companion 32 PASS; Architecture/Mansion PASS; Styled DXF 20 PASS; Space Environment 11 PASS; Space Communications 21 PASS; RF Interference 5/5 PASS; Earth Traffic 25 PASS; Engineering Layout Intelligence 416 PASS; PWA Omnibox 9/9 PASS; Reinforcement Detail Studio 34 checks PASS; Relay server 14 check groups PASS; inherited earth/safety/location and satellite checks PASS.
- JavaScript/CJS syntax checks: all changed runtime and included test files PASS.
- CSS parser: 58 rules parsed, no syntax errors.
- HTML: 1,752 IDs, zero duplicates; 70 local `src`/`href` references checked, zero missing.
- ZIP CRC/integrity check PASS.

## What the drawings mean
- DXF source: 2D XY SVG and axonometric projection of parsed source coordinates. Non-zero source Z is preserved in the 3D coordinate view/export.
- Planar 2D DXF: the 3D view is explicitly planar at Z=0; it is not extruded into a solid model.
- Image/SVG source: 2D evidence preview only. No CAD geometry or dimensions are inferred from pixels.
- PDF source: browser PDF evidence preview/open action only. PDF vectors are not extracted into a CAD model.
- DWG/IFC/Revit: evidence indexed, but native geometry rendering/conversion is not implemented in this patch.

## Engineering limitations
The displayed measurements are source-geometry measurements: X/Y/Z extents, entity/layer counts, supported path-length sums, and supported closed-polyline projected area. They are not certified member dimensions, BOQ quantities, steel/concrete quantities, structural analysis, reinforcement design, foundation design, MEP sizing, survey certification, or energy simulation. Discipline cards remain blocked/solver-required where validated engineering inputs and discipline-specific solvers are absent. No construction approval is issued.

## Manual validation not completed
The environment blocked launching a real Chromium/Playwright browser (`ERR_BLOCKED_BY_ADMINISTRATOR`). Consequently, the patch has not been visually tested in the user's live GitHub Pages/PWA deployment, nor opened in AutoCAD/BricsCAD. Automated DOM rendering and click-to-download Blob tests passed, but this is not a substitute for deployment/browser/CAD interoperability testing.
