# TERRAVEX v73 — Seven Discipline Output Monitors

## Release scope
Adds seven separate discipline monitors inside the existing Engineering Project Workspace:
1. Reinforcement Detailing & BBS
2. MEP / Fire / Building Services
3. Quantity, BOQ & Member Design
4. Structural Analysis & Member Design
5. Geotechnical & Foundation Design
6. Survey & Site Engineering
7. Energy, Thermal & Environmental Analysis

Each monitor supports per-discipline source selection, 2D XY preview, 3D axonometric coordinate preview, source-geometry measurements, evidence/readiness checks, and separate downloads for 2D review DXF, 3D source DXF, HTML review report, print-to-PDF, and JSON record.

## Automated checks
- New monitor engine tests: **20 assertions PASS**.
- DOM/render tests for all seven cards: **32 assertions PASS**.
- Existing regression suites: **12 suites PASS**, including Architecture Studio, Engineering Companion, 416 floor-plan arrangement assertions, styled DXF, RF, Space Environment, Space Comms Relay, Earth Traffic, PWA/omnibox, voice-mail, v72 Legal Center and Connectivity Lab.
- VPN bridge tests: **11/11 PASS**.
- Root JavaScript/CJS syntax: **45 files, 0 syntax errors**.
- CSS parser: **27 files, 0 parse errors**.
- HTML: **1,752 IDs, 0 duplicates**.
- Static local references: **58 checked, 0 missing**.
- New monitor DOM tests verify seven monitor card render, separate action controls, safe text handling, empty/source states and selector binding.

## What the measured values mean
The values displayed are source-geometry measurements only, derived from the existing supported ASCII DXF parser subset: entity/layer counts, X/Y/Z extents, parsed path-length sums and closed polyline projected area where applicable. Units are converted to millimetres only when a supported DXF `$INSUNITS` value is present. Unknown units remain unknown.

These source measurements are **not** reinforcement quantities, BBS design, BOQ quantities, member capacity, structural forces, geotechnical parameters, MEP sizing, fire-system design, survey setting-out or energy-performance results. The monitor does not infer those values from a drawing bounding box.

## Explicit limitations
- Full reinforcement design, MEP/fire design, BOQ takeoff, full 3D structural FEM, member design, geotechnical/foundation design, survey/setting-out and energy/environmental solvers are not included in this release.
- Existing ASCII DXF parser subset only; unsupported DXF entities are counted/omitted from supported measurement operations.
- IFC remains entity inventory/evidence; full IFC geometry and property graph extraction are not implemented here.
- DWG, PDF and Office files are evidence-only unless the app already has a format-specific parser. HTML/SVG summaries are sanitized text/evidence, not executed content.
- 3D preview is an axonometric projection of parsed source coordinates. A 2D drawing is not artificially extruded into a solid BIM model.
- Exported DXFs are source-linework review copies, not fabrication or construction issue drawings. HTML reports can be printed/saved as PDF by the browser.
- Upload data remains in the browser session/local app workflow; this release does not create persistent server-side project storage.

## Manual testing not completed
Live GitHub Pages deployment, real Chrome/PWA visual test, WebGL hardware matrix, AutoCAD/BricsCAD opening, native DWG interoperability and full IFC parser interoperability were not performed. Browser launch in this build environment was blocked by administrator policy. No claim of 100% accuracy or construction approval is made.

## Release gate
Every discipline monitor marks solver-dependent design output as **ANALYSIS BLOCKED / SOLVER REQUIRED** until the correct discipline solver, complete inputs, applicable code edition and independent verification are connected. Qualified engineer review and approval remain mandatory before construction issue.
