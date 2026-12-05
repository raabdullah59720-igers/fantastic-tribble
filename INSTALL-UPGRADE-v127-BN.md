# TERRAVEX APEX v127 — Advanced Engineering Design Basis & Solver Calibration Bridge

## Upgrade type

এটি একটি **patch-only, background-service upgrade**। নতুন navigation item বা standalone page যোগ করে না। User input fields existing Engineering / Foundation / Reinforcement / Site Assessment / MEP / BIM / QA-QC / QS / Construction workspace-এর ভেতরে collapsible input groups হিসেবে যুক্ত হয়। Shared preflight, source/evidence integration এবং solver comparison functions background-এ কাজ করে।

## Compatibility baseline

এই patchটি ধারাবাহিক v126 application-এর ওপর install করতে হবে:

`fantastic-tribble-main (17).zip` → v119 → v120 → v121 → v122 → v123 → v124 → v125 → v126 → **v127**

v125 Universal Engineering Core ও v126 Project-Specific Engineering Evidence Engine উপস্থিত না থাকলে v127-এর evidence capture/readiness functions কাজ করবে না।

## Files

### Replace
- `index.html`
- `sw.js`

### Add
- `terravex-advanced-engineering-design-basis-v127.js`
- `terravex-advanced-engineering-design-basis-v127.css`

`QA/`, manifest, hashes ও Markdown files test/documentation; runtime-এর জন্য আবশ্যক নয়।

## Installation

1. GitHub repository-তে বর্তমান `index.html` ও `sw.js` backup করো অথবা আলাদা branch তৈরি করো।
2. ZIP extract করে root-level runtime files repository root-এ copy করো।
3. `index.html` ও `sw.js` replace করো; নতুন v127 JS/CSS add করো।
4. ZIP-এর `QA/` folder রাখতে চাইলে একই relative path-এ রাখো।
5. Commit/push ও GitHub Pages deployment সম্পন্ন করো।
6. App খুলে একবার hard refresh করো। Service Worker v127 shell install হলে পুরোনো shell cache replace হবে; এটি IndexedDB/localStorage project records মুছে দেয় না।
7. Engineering Studio-তে Project ID select/register করো। `UNIVERSAL ENGINEERING CORE` এবং `PROJECT-SPECIFIC ENGINEERING EVIDENCE ENGINE` আগের মতো থাকবে।
8. Existing panels-এর মধ্যে collapsible input groups খুঁজে পাবে: Project/Structural, Foundation/Survey, Material/QA, Site Context, Construction, MEP/Fire, BIM/CAD এবং QA/QC। QS এবং structural model assumptions-এর অতিরিক্ত input group যথাক্রমে QS ও Engineering Studio-তে থাকবে।
9. Source file আগে থেকেই existing Project Workspace/Design Intake-এ upload করে exact filename/document ID input form-এ reference করো। v127 input form original PDF/DWG/XLSX/IFC file নিজে upload বা parse করে না।
10. `RUN ALL DISCIPLINE PREFLIGHTS` দিয়ে v125 input preflight ও v126 evidence metadata readiness আলাদাভাবে দেখো। Provisional/missing/conflict items সংশোধন না করে calculation result-কে construction-ready ধরো না।
11. Solver Core-এর `SOLVER BENCHMARK COMPARISON` অংশে একই unit-এ expected/actual value, source reference এবং justified absolute tolerance দাও। এটি comparison log তৈরি করে; solver coefficients/algorithms পরিবর্তন করে না।
12. Project Input Manifest JSON export করে project document control-এ সংরক্ষণ করো।

## Integrated input groups

- Project design criteria and structural load register
- Survey/topography and geotechnical investigation evidence
- Material batch certificates and QC inspection records
- Climate/hazard, adjacent structures and utility records
- Construction method and temporary-works references
- MEP/fire design conditions and equipment references
- BIM/CAD schema, coordinates and revision basis
- QS measurement, rate, quotation and wastage basis
- Structural support, connection, diaphragm, mass-source and load-path references

## Solver comparison and accuracy boundary

- Benchmark comparison uses user-entered expected value, actual solver value, same-unit declaration and user-specified absolute tolerance.
- A match is `MATCHES_REFERENCE_WITHIN_USER_TOLERANCE`; mismatch is `OUT_OF_TOLERANCE`.
- Comparison entries remain pending review/provisional; reviewer identity and source validity are not authenticated.
- No solver coefficients, matrices, formulations, member design algorithms or code provisions are calibrated/changed by v127.
- The v125 preflight checks configured input presence/consistency. The v126 readiness checks evidence metadata completeness and conflicts. Neither is full design verification or construction approval.

## Data handling

- Uses existing v125/v126 browser-local IndexedDB/localStorage APIs; no new database store, server account, encrypted cloud sync or multi-device replication is added.
- Input provenance is explicit. `MEASURED`, `CERTIFIED`, `OFFICIAL`, `DERIVED`, `ASSUMED` and `SIMULATED` selections require their supporting metadata in the form, but the application cannot authenticate the source itself.
- Original files remain in existing document intake; v127 stores references and structured input only.
- Changed inputs mark dependent outputs STALE through the existing v125 dependency API. v127 does not silently rerun heavy solvers or clear stale flags.

## Backward compatibility

The patch only replaces `index.html` and `sw.js` to load/cache v127 runtime assets. It does not replace `app.js`, existing navigation IDs, TABGES, Structural v92, RCC v98, Steel v97, Geotechnical v99/v109, v112 verification core, CAD, Site Plotting v120/v124, APEX Construction v121, Fusion Chamber v123, or v125/v126 engine files.

## Known limitations

- The custom structural/MEP/BIM/QS input registers store evidence references; they do not automatically populate solver internals or perform new design calculations.
- Evidence metadata and provenance are user-entered declarations, not authenticated documents or credentials.
- MEP, BIM, Quantity and Construction inputs do not represent fully implemented discipline solvers.
- Browser-local storage is not a server database; browser data loss/device changes are not synchronized.
- Benchmark comparison is not automatic solver calibration; no underlying solver algorithm is altered.
- Browser interaction, live GitHub deployment and real-project engineering validation must be completed in the user's deployment environment.
