# QA & Regression Report — TERRAVEX v87

## Scope actually implemented
This patch adds a dedicated control deck to the existing independent Engineering Project Workspace, renames the navigation/page label, and adds HTML review report / browser print-to-PDF / JSON manifest controls. It reuses the existing upload, DXF parser, 2D canvas, 3D viewport, discipline monitors and workspace API.

It does **not** add a general-purpose AI design generator, a new FEM solver, full BIM geometry extraction, a clash-detection engine, or a verified material BOQ/rate engine. No generative-AI inference service is connected.

## Verification results

| Check | Result | Notes |
|---|---|---|
| New integration contract | PASS | 9/9 focused assertions |
| JavaScript syntax | PASS | All top-level `.js` files in the source project, including the new module, passed `node --check` |
| CommonJS test syntax | PASS | All top-level `.cjs` files, including the new test, passed `node --check` |
| HTML ID uniqueness | PASS | 1,772 IDs; 1,772 unique; zero duplicates |
| Local script / stylesheet references | PASS | Zero missing relative references found in `index.html` |
| Service-worker asset registration | PASS | New CSS and JS are required cached assets; cache key bumped to v87 |
| Existing architecture preservation | PASS | `page-engworkspace`, original upload inputs, 2D canvas, 3D viewport, discipline monitor host and existing export controls remain in `index.html` |
| Existing selected regression suites | PASS | Architecture Studio, Engineering Depth System, Relay Server, RF Interference, Space Communications and Space Environment suites passed |
| Browser visual / real deployment test | NOT VERIFIED | No browser GUI or live GitHub Pages deployment was exercised |
| Native CAD interoperability | NOT VERIFIED | No AutoCAD/BricsCAD/IFC authoring application test was performed |

## Legacy test-harness caveats
The uploaded archive includes legacy tests with stale expectations or unresolved placeholder paths. Observed examples:
- Some tests attempt to read `REPLACE_IN_PROJECT_ROOT/...` instead of a project-relative file.
- Some tests require a `fixtures/engineering-solver-worker.js` file that is not present in the uploaded archive.
- Some tests assert older service-worker cache names (for example v75) or older automation module versions.
- Some tests use incomplete browser mocks (for example, a `window` object without `addEventListener`).

These tests were not treated as proof of a new runtime defect. They are recorded as NOT VERIFIED / legacy harness mismatch. The new focused contract test passed.

## Devil's Advocate findings
1. The title says AI-Assisted, but this patch does not connect to a generative-AI model. It currently uses local deterministic parsing and rules-based source review.
2. The 2D/3D previews are limited by the existing parser. Unsupported DXF entities, blocks, XREFs and binary DXF can make previews incomplete.
3. IFC is inventory-only in the existing workspace; full IFC geometry is not rendered.
4. DWG/Revit/PDF/Office inputs are not fully parsed by the existing browser workspace.
5. A parsed 3D coordinate range does not prove a complete building model.
6. No dedicated clash solver is connected. The new monitor explicitly says NOT CONNECTED.
7. No material semantic model or verified rate library is connected. The BOQ/cost monitor explicitly says NOT VERIFIED.
8. The generated HTML/PDF report is a source-intake and evidence-gap report, not a structural design report or construction approval.
9. The browser print workflow depends on popup permission and the browser's Save as PDF facility.
10. A qualified engineer must review any engineering design before construction use.

## Release decision
**PATCH PACKAGE: READY FOR CONTROLLED INTEGRATION INTO THE MATCHING UPLOADED BASELINE.**

**Engineering status: SOURCE INTAKE / GEOMETRY REVIEW ONLY — NOT FOR CONSTRUCTION.**

No claim is made that the app has been deployed or visually verified in a live browser.
