# TERRAVEX APEX v126 — QA & Devil's Advocate Report (বাংলা)

## Build scope

v126 হলো v125-এর ওপর additive project-specific evidence intake and readiness layer। নতুন sidebar panel তৈরি হয়নি; v125 shared Engineering Core-এর পর Engineering Studio-তে card mount হয়। Existing solver implementations replace করা হয়নি।

## Implemented scope

1. Site Survey & Topography
2. Geotechnical & Geological Investigation
3. Building Design Criteria
4. Structural Load Register
5. Material Batch & Test Certificates
6. Climate & Natural Hazard Records
7. Adjacent Building & Structure Survey
8. Underground & Above-ground Utility Records
9. Construction Method & Temporary Works
10. Quality Test & Inspection Evidence

Cross-cutting behavior: seven provenance classes, category-specific JSON requirements, blank/null templates (no sample values pre-filled into the form), source file reference, optional v125 Trusted Source Registry ID and optional user-supplied SHA-256 field, duplicate reference+revision guard, numeric conflict scan, per-discipline evidence readiness, v125 dependency stale marking and JSON report export.

## Test results

| Test | Result |
|---|---|
| JavaScript syntax (`node --check`) | PASS |
| Category/schema parity | 10/10 PASS |
| Category-specific required-field validation | 10/10 PASS |
| Blank template guard | PASS |
| Missing structured field → PROVISIONAL | PASS |
| Malformed/oversized JSON → BLOCKED | PASS |
| ASSUMED provenance remains provisional | PASS |
| SIMULATED provenance remains simulation-only | PASS |
| Numeric value/unit validation | PASS |
| Geotechnical depth validation | PASS |
| Utility unknown-depth confidence rule | PASS |
| Date and design-life checks | PASS |
| Factored-load declaration check | PASS |
| Trusted Source Registry ID lookup | PASS |
| SHA-256 format validation | PASS |
| Duplicate reference/revision guard | PASS |
| Conflicting numeric observation detection | PASS |
| Discipline conflict gate | PASS |
| No-project cross-project list guard | PASS |
| v125 dependency mark-stale call | Mock integration PASS |
| Static script order / asset registration | PASS |
| HTML duplicate IDs | 0 detected |
| Service-worker REQUIRED_SHELL assets | 137/137 found |
| Protected existing source modules | 12/12 byte-identical |
| Existing files changed | `index.html`, `sw.js` only |
| New runtime assets | 3 additive files |
| ZIP integrity | PASS after packaging |

Commands used:

- `node --check terravex-project-engineering-evidence-v126.js`
- `node --check sw.js`
- `node QA/test-v126-engine.js`
- `node QA/test-v126-register-conflict.cjs`
- `node QA/test-v126-static.cjs`
- `TERRAVEX_BASELINE_DIR=/path/to/clean-v125-repository node QA/test-v126-preservation.cjs`

The register/conflict test uses a mocked v125 storage API. It does not prove browser IndexedDB persistence or multi-tab behavior.

## Data quality rules

- Default provenance is `USER_ENTERED`; users must explicitly select another class when supported by evidence. An optional source registry ID is checked against v125's known source metadata.
- MEASURED requires method and location; CERTIFIED requires laboratory and certificate metadata; OFFICIAL requires dataset identity; DERIVED requires derivation source/method.
- ASSUMED and SIMULATED records remain provisional and cannot be treated as physical site evidence.
- Form templates are blank/null. They do not preload example values as if they were project data.
- Numeric conflicts use a comparison identity assembled from sample/borehole-depth/batch/load/station/asset/utility/inspection IDs where available. This is a flagging heuristic, not a statistical adjudication.
- A conflict never triggers averaging, automatic source selection or automatic replacement.
- `PENDING_ENGINEER_REVIEW` means metadata-complete reference; it is not `VERIFIED`.
- SHA-256 field validates only the format of a user-entered hash; the application does not calculate the hash from the original file.

## Devil's advocate / known limitations

1. The module records metadata and user-entered structured JSON; it does not parse or authenticate PDF, DWG, DXF, XLSX, scan, laboratory certificate or survey file contents.
2. The supplied file reference and optional SHA-256 are user-provided. The module does not read the file to calculate the hash.
3. Issuer identity, laboratory accreditation, instrument calibration and professional credentials are not authenticated.
4. Provenance values are user declarations, not verified truth labels.
5. Category requirement lists are engineering evidence prompts, not exhaustive design criteria or an adopted-code compliance checklist. Project engineers must adapt them to each project and authority.
6. Numeric conflict detection can flag valid observations if comparison identity is incomplete; it only raises review flags and never chooses a result. Different units are not automatically converted for conflict comparison.
7. Evidence completeness does not prove calculation correctness. Existing FEM/RCC/steel/geotechnical/MEP/BIM solvers are not upgraded or certified by this patch.
8. Storage inherits v125 browser-local IndexedDB/localStorage behavior; no cloud database, encryption, server-side permissions, backup service or multi-device sync is introduced.
9. Chromium live UI, real IndexedDB and service-worker deployment tests were not completed in this build environment. Node/static checks are not substitutes for deployed browser acceptance.
10. No engineering design is automatically approved for construction.

## Preservation audit

The following source modules were compared by SHA-256 with the clean v125 working tree and remained byte-identical: `app.js`, Structural v92, RCC v98, Steel v97, Geotechnical v99, Geotechnical Core v109, v112 verification core, CAD geometry engine, TABGES building engine, APEX v121, Fusion Chamber v123 and Site Plotting v120.

Only `index.html` and `sw.js` are replaced. New v126 runtime JS/CSS/schema files are additive.
