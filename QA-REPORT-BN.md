# V86 QA Report — TERRAVEX Engineering Intelligence & Data Verification

## পরীক্ষার ফল

| QA group | Result |
|---|---:|
| V85 design geometry/source regression | 15/15 PASS |
| V85 Live 3D geometry regression | PASS — 32 Building / 20 Stair / 20 Window signatures distinct; combined composition generated |
| V85.1 Plot Geometry None runtime | 31/31 PASS; normal rectangle geometry regression PASS |
| V82 Site Assessment opt-in/data/report test | PASS — permission gate, one-shot location, 5 mocked provider adapters, missing-test disclosures, clear action |
| V82 Engineering report integration | PASS — report data, provenance, location accuracy, clear action |
| V84.1 known-answer numerical benchmark + compatibility | 42/42 PASS |
| V86 component/report integration | 9/9 PASS — independent Door/Window/Stair uploads, schedule save status, Workspace/Civil/Design/Composed report integration |
| V86 new runtime integration harness | PASS — 3 separate component monitors, Master Model, satellite data inclusion, automated workflow, no implicit location request |
| Existing static HTML IDs | 1,772 unchanged, same order; duplicate ID count 0 |
| Workspace preservation/PWA test | PASS — 77/77 shell assets, cache sync, append-only sections, CSS parse and dependency order |
| Service Worker shell | 77/77 required assets found in original source + replacement set; cache namespace matched to PWA checker |
| New CSS parsing | 0 parse errors in both new stylesheets |
| JavaScript syntax | All replacement JS files pass `node --check` |

## What was checked

- V85 Building Concept catalogue and live geometry remain present in `advanced-workbench.js`.
- 32 building, 20 staircase and 20 window profiles remain distinct in the existing Live 3D geometry test harness.
- Plot Geometry `None` retains no measured plot/footprint areas in report data while keeping only the explicitly labelled visual proxy.
- Door, Window and Stair each have independent upload control, source selector, monitor, dimension inputs and save/report status.
- Component source uploads reuse the existing `TERRAVEX_ENGINEERING_WORKSPACE.addFiles()` function.
- ASCII DXF path bounds are suggestions only; unknown units require explicit mm calibration.
- PDF/image/IFC/DWG/Revit limitations are reported rather than guessed.
- Saved dimensions and unsaved drafts are separated; an edited schedule is marked stale and unsaved values are not substituted into final reports.
- Component schedule is included in the component HTML/JSON export, Civil Engineering Final HTML report, Engineering Studio Design HTML/JSON data, Composed Design HTML report, Workspace Project Intake Review and unified Engineering Intelligence report.
- Workspace manifest includes Site Assessment, component schedules and latest Accuracy audit where available.
- Framework automated workflow uses only existing Workspace audit, Accuracy benchmarks/audit and eligible local Solver Core. If a solver Worker is not ready, it marks the run NOT_RUN rather than substituting a remote solver.
- Location request is not invoked by the Framework; it navigates to the existing explicit opt-in Site Assessment panel. Site Assessment remains one-time and user-triggered.

## Satellite-data integrity

This release reuses the existing V82 Site Assessment adapters. It does not create synthetic satellite results.

- Copernicus DEM GLO-90 via Open-Meteo Elevation API: 90 m terrain context.
- ERA5 via Open-Meteo Historical Weather: modelled/reanalysis rainfall and soil moisture at approximately 0.25° (~25 km).
- GloFAS v4 via Open-Meteo Flood API: modelled river discharge at approximately 0.05° (~5 km).
- Copernicus Data Space STAC: Sentinel-1 / Sentinel-2 scene catalogue metadata only; no raster pixel classification in this release.

No SPT/CPT/lab soil values, groundwater depth, measured water stage, site flood depth, bearing capacity, pile capacity or parcel-level survey are inferred from those products.

## Limitations / not tested

- The current environment did not complete a real GitHub Pages + user's GPU Chrome visual acceptance test. Runtime framework integration used a controlled DOM/provider harness; it is not proof of visual behavior in every browser/device.
- Provider connectivity was tested with mocked responses in the legacy V82 QA harness. The user's deployment must query live public endpoints after the user opts in.
- Native PDF viewers vary by browser; no OCR or automatic PDF measurement extraction is included.
- The existing IFC parser remains an entity inventory only. DWG/Revit geometry extraction is not added.
- DXF extents do not automatically identify clear door/window openings or certify stair geometry.
- Existing local engineering solvers remain within their original scope; this release does not add a full 3D structural FEM, geotechnical, MEP, fire or CFD solver.
- This is not a construction-ready or code-approved design system.

## Re-running QA

Run from the extracted package root with Node.js 20+ and Python 3:

```bash
node QA/test-v85-design-geometry.cjs REPLACE_IN_PROJECT_ROOT/advanced-workbench.js
node QA/test-v85-live-geometry.cjs REPLACE_IN_PROJECT_ROOT/advanced-workbench.js
node QA/test-none-runtime.cjs REPLACE_IN_PROJECT_ROOT/advanced-workbench.js
node QA/test-site-assessment-report.cjs REPLACE_IN_PROJECT_ROOT/site-assessment-report.js
node QA/test-engineering-site-report-integration.cjs REPLACE_IN_PROJECT_ROOT
node QA/test-engineering-accuracy-v86-compat.cjs
node QA/test-component-report-integration.cjs
node QA/test-v86-framework-runtime.cjs
python QA/test-preservation-and-pwa.py
```

The provider QA uses deterministic mocked responses and does not request real device location. For the PWA check against a separately extracted original source folder, set `TERRAVEX_MAIN_SOURCE_ROOT` before running the Python check.

The provider QA uses deterministic mocked responses and does not require location permission.
