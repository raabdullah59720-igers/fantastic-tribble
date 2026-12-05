# QA & Regression Report — TERRAVEX v133

## Summary

- Target baseline: TERRAVEX cumulative v132 source.
- Patch type: upgrade only.
- New geometry analysis engine: `footprint-engineering-analysis-v133.js`.
- No new standalone panel/navigation entry was created.

## v133 test results

- 42 geometry options analyzed: 6 legacy + 36 additional.
- Portable geometry and integration QA: 222 assertions passed.
- Architecture Form Studio produced geometry analysis for all 42 candidate shapes.
- `None`: `NOT_ASSESSED`.
- Self-intersection: `GEOMETRY_BLOCKED`.
- Zero-area/collapsed input: `GEOMETRY_BLOCKED`.
- L-shape: one reflex/re-entrant corner detected and status `GEOMETRY_REVIEW_REQUIRED`.
- All tested footprint and coverage-scaled building polygons passed v130 ear-clipping triangulation.
- Structural status remained `NOT_RUN` for all shape analyses.

## Existing regression suites executed

- v132 selector/event path: 6/6 passed.
- v132 footprint visual-fidelity suite: 43/43 passed.
- Architecture Form Studio legacy + extended suite: PASS.
- Structural v92 solver: 17/17 passed.
- RCC v98 design verification: 29/29 passed.
- Steel v97 design verification: 21/21 passed.
- Geotechnical v99: 34/34 passed.
- BIM v91 clash engine: 18/18 passed.
- BOQ/BBS v93: 15/15 passed.

## Static integration audit

- JavaScript syntax checks: `footprint-engineering-analysis-v133.js`, `advanced-workbench.js`, `architecture-form-studio.js`, `sw.js` passed `node --check`.
- Script dependency order: v128 geometry → v130 tessellator → v133 analysis → Engineering Studio → Architecture Form Studio.
- Service-worker required shell: 147 paths; 0 missing; 0 duplicate entries.
- HTML IDs: 2,081 unique IDs; 0 duplicates.
- Compared with v132 HTML, 0 previous IDs were removed; only 3 v133 analysis metric IDs were added. No navigation IDs were added or removed.
- ZIP CRC/integrity checked after packaging.

## Not tested / limitations

- Managed Chromium process could not complete a stable headless page run in this build environment. Real Chrome/Edge UI, GPU/WebGL rendering and PWA install/activation remain unverified.
- AutoCAD/Revit import and visual acceptance not run.
- No real project survey, load, material or soil dataset was available for engineering validation.
- This is footprint geometry validation and preliminary plan-form screening only, not full structural design or construction approval.
