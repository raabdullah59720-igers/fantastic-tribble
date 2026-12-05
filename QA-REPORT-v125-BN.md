# TERRAVEX APEX v125 — QA & Devil's Advocate Report

**Build date:** 05 December 2026  
**Type:** Additive background-service upgrade  
**Target:** Existing v124 integrated stack  
**Delivery:** Patch only; not a complete application ZIP

## Implemented scope

- 19-entry engineering source metadata registry with official publisher/government links and adoption/edition cautions.
- Nine calculation-method metadata entries with stated scope limits.
- Project-specific jurisdiction, primary code, discipline code, edition/amendment and unit-system basis.
- Coordinate/CRS metadata presence checks (no coordinate datum transformation or survey certification).
- Explicit dimensional unit conversion for common engineering length, area, volume, force, stress, moment, mass, density/unit-weight, energy and angle units.
- Material property/evidence reference registration with provisional state.
- Document/test/survey reference metadata registry; the source file itself is not authenticated or parsed by this module.
- Discipline preflight for Architecture, Structural, RCC, Steel, Geotechnical, MEP, Fire, BIM, Quantity and Construction documentation.
- Twelve hand-checkable core numerical sanity benchmarks.
- Local scenario sensitivity range (not probabilistic reliability analysis).
- Analysis-run provenance, stale dependency flags, audit records and report export.
- Active Project ID switching reloads that project's basis and clears prior project's unsaved form fields.
- Shared integration with existing v112 knowledge/verification APIs and existing engineering workspace signals where those APIs are available.

## Automated test results

| Test suite | Result |
|---|---:|
| JavaScript syntax (`node --check`) | PASS |
| v125 core API tests | PASS |
| Unit conversion checks | 7 assertions PASS |
| Project basis/code-family checks | 5 assertions PASS |
| Discipline preflight / coordinate checks | 8 assertions PASS |
| Workflow guards | 4 assertions PASS |
| Core sanity benchmark suite | 12 / 12 PASS |
| Static HTML/script/service-worker integration | PASS |
| Service-worker required assets | 134 / 134 present |
| Existing module preservation comparison | 12 / 12 byte-identical to baseline |
| Existing navigation preservation | 8 / 8 checked baseline page IDs retained |
| ZIP integrity | checked at packaging |

The core sanity benchmarks test simple unit conversion, idealised geometry, equilibrium and algebra examples. They do **not** establish the correctness of the discipline solvers.

## Preservation audit

The v125 patch overwrites only `index.html` and `sw.js`, then adds the v125 JS/CSS/JSON assets and documentation/tests. The v125 patch does not replace `app.js`, solver source modules, TABGES engines, RCC/steel/geotechnical modules, v121 workspace module, v123 Fusion Chamber module or v120 Site Plotting module. Existing v112 verification/knowledge core is retained and queried through optional API integration.

## Deliberate non-claims / limitations

1. Source registry is bibliographic metadata + routing, not a complete global engineering textbook/code database. Full copyrighted standards are not embedded.
2. Publisher-current does not mean the code is adopted by the project's AHJ. Project adoption, edition, amendments, clause and National Annex need professional confirmation.
3. Material source/catalog values are not certified batch/product test data. Material entries stay PROVISIONAL.
4. Evidence registry records references and issuer metadata only. It does not inspect, authenticate or validate the referenced PDF/lab certificate/survey.
5. Unit conversion is limited to the explicit unit table; temperature offset conversions and CRS/datum transformations are not implemented.
6. The v112 and discipline solvers are observed/integrated where available but not upgraded or fully validated by v125. The included 12 benchmarks are not structural FEM, RCC, steel, geotechnical, MEP, fire or BIM solver validation.
7. Input preflight is an advisory completeness gate. Existing calculations are not intercepted or prevented from running; users must read the preflight and status warnings.
8. Project basis, materials, evidence metadata, audit and analysis history use browser-local IndexedDB with a LocalStorage fallback. There is no server database, cross-device sync, authenticated RBAC or encrypted cloud backup.
9. Reviewer names/references are recorded as user-entered metadata; no professional credential or approval authority is authenticated.
10. No output is automatically certified or approved for construction.
11. A real managed Chromium UI/browser regression run was not completed in this environment. Static integration and Node-level tests are reported separately; GitHub Pages deployment has not been field-verified.

## Release decision

**PATCH QA: PASS for syntax, unit/core tests, static integration, cache-asset presence and protected-module preservation.**

**CONSTRUCTION ENGINEERING VALIDATION: NOT CLAIMED.** Further solver-specific benchmark validation, code clause review, representative project test cases, independent professional checks and browser deployment testing remain required.
