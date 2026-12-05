# TERRAVEX APEX v135 — QA & Regression Report

**Build:** v135.0.0  
**Source baseline:** `fantastic-tribble-main (20).zip`  
**Cumulative patch:** v134 runtime + v135 field documentation / coordination module  
**Package type:** upgrade-only overlay

## Changes

- Added `field-construction-issue-v135.js` and `.css`.
- Injects a field documentation workspace after the existing catalog Output Pack area on the existing Engineering Studio page.
- Updates `index.html` only for v134/v135 stylesheet/runtime registration.
- Updates service-worker cache identity and required runtime asset list.
- Existing `advanced-workbench.js`, Section 01 model engine, BOQ/BBS module, solver and project workspace calculation engines were not edited by this patch.

## Automated tests

| Suite | Result | Scope |
|---|---:|---|
| v132 visual fidelity | 43/43 PASS | Controlled 2.5D fallback harness |
| v132 UI event path | 6/6 PASS | Controlled event harness |
| v133 footprint analysis | 222 assertions PASS | Geometry / validation / evidence rules |
| v134 shape design studio | 278 assertions PASS | 42 profiles, transforms, invalid polygon and status guard |
| v135 field issue engine | 24/24 PASS | Geometry gates, drawing register, discipline status, output report, DXF and ZIP interfaces |
| Generated v135 mock ZIP | PASS | `unzip -t` reports no archive errors |

## Static integration audit

- `index.html` parsed by Python HTML parser.
- **2,081 IDs, 0 duplicates.**
- **149/149** service-worker `REQUIRED_SHELL` files present in the supplied source tree after patch integration.
- v134/v135 JS and service worker passed `node --check`.
- v134/v135 CSS parsed without CSS syntax errors using `tinycss2`.
- No original computation engine or `advanced-workbench.js` was modified.

## Existing source gaps retained (not introduced by v135)

Direct local reference audit found 11 missing references in the supplied baseline tree:

- `engineering-computational-design-accuracy-core-v113.js` and `.css`.
- `storm-to-fusion-research-chamber-v123.js` and `.css`.
- Seven `LEGAL/*.md` linked documents.

The two JS/CSS pairs are still referenced by the supplied HTML; the seven legal documents are referenced links. v135 does not fabricate these files. They should be restored from the authoritative source archive in a separate source-integrity repair.

## Not verified

- Native Chrome/Edge WebGL GPU pixel rendering.
- Live GitHub Pages/PWA deployment.
- Actual browser print/PDF pagination across target printers.
- AutoCAD/Revit open, regeneration and plotting acceptance.
- Full BIM/IFC spatial clash and clearance checking.
- Structural/FEM, geotechnical/foundation, MEP, electrical, plumbing and fire design validation.
- Accuracy/authenticity of survey data, approvals, permits, material submittals or user-entered BOQ rows.
- Professional review, statutory approval and construction release.

## Release decision

**PASS for controlled documentation-assembler integration only.** The output is marked NOT FOR CONSTRUCTION. It can organise evidence and generate traceable field-preparation schedules, but it cannot replace the signed/stamped construction issue set, independent calculations, authority approvals or competent site supervision.
