# QA Report — TERRAVEX v143

## v143 direct tests
- Master DXF/UI regression test: 74 assertions pass (29 source/UI/master checks + 45 generated geometry-pair combinations).
- 45 generated 2D/3D shape-pair master files were parsed independently with `ezdxf`; 45/45 passed AC1009, metre units, P2D/M3D layer presence, 3DFACE presence, zero audit errors and zero audit fixes.
- 45 master file sizes in the test corpus: min 27,341 B; median 40,998 B; max 272,006 B.
- Runtime field-package smoke test used a browser DOM mock and current app modules. It preserved 52 m × 29 m manual dimensions, 10 storeys, 3.6 m floor-to-floor and 35% coverage; created one ZIP with 14 entries, one primary master CAD, report/schedule/gap-register files, unique extraction folder and unique download name. ZIP integrity test passed.
- Runtime master DXF external audit: AC1009, `$INSUNITS=6`, 526 model-space entities, 22 layers, LINE/POLYLINE/TEXT/3DFACE present, 6 3DFACE in the representative runtime fixture, audit errors 0, fixes 0; 58,375 bytes.
- No project storage write / `localStorage.setItem` / IndexedDB write introduced by v143 output code.

## Cumulative v142 companion regression (included in this cumulative v143 patch)
- 236 companion assertions PASS.
- 43/43 footprint options tested in the runtime harness.
- 32 concepts × 4 view types = 128 concept-view calls; no failures.
- Footprint engineering geometry: 222 assertions PASS.
- Footprint Design Studio: 320 assertions PASS.
- Manual-input / Output Pack test retained 52 × 29 m, 10 storeys, 3.6 m height and 35% coverage; model valid; pack committed; 2D/3D revision match.

## Static/source validation
- JavaScript syntax validation passed for modified runtime files.
- HTML duplicate-ID check: 2,092 IDs, no duplicates.
- Service Worker has the v143 cache name and both new runtime assets in its shell list.
- ZIP test: no corrupt entries; manifest and SHA-256 sums verified after packaging.

## What is not tested / cannot be claimed
- No live GitHub Pages deployment test was performed.
- No physical AutoCAD desktop, AutoCAD Web, or Autodesk Viewer GUI session was available; DXF validation was through independent parser + source/runtime harness.
- WebGL/GPU pixel output and performance on a physical 4 GB RAM laptop were not benchmarked.
- 3DFACE shell is not a native solid/BIM model.
- Output gap register still records missing/unverified deliverables. The package does not certify design or authorize construction.
