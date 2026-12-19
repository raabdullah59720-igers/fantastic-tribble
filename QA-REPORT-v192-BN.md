# TERRAVEX v192 QA Report

## ফলাফল
**Automated source/import/export checks: PASS.** **Independent DXF audit: PASS.** **Browser visual / AutoCAD desktop: NOT VERIFIED.**

## সম্পন্ন পরীক্ষা

| পরীক্ষা | ফলাফল |
|---|---|
| Modified/new JS syntax (`node --check`, 9 modules) | PASS |
| 2D ASCII DXF fixture → extraction → R2000/mm generation | PASS |
| 3D mesh / polyface DXF fixture → extraction → R2000/mm generation | PASS |
| R12 metre-based 3D DXF → scale conversion → R2000/mm | PASS |
| Binary DXF import fixture | PASS |
| `$INSUNITS` missing: automatic unit assumption blocked | PASS |
| `$INSUNITS` missing: explicit mm selected → extraction and export | PASS |
| `.dwg` rejection and 50 MB upload limit | PASS |
| Auto-prefill refresh of prior untouched auto values | PASS |
| Manual field preservation; blank matching fields only prefilling | PASS |
| Existing HTML IDs preserved (2,265 unique legacy IDs) | PASS |
| v192 JS/CSS references and service-worker precache entries | PASS |
| Complete Field Package / integrated Design Intelligence pack source-artifact integration references | PASS (static integration assertions) |

## Fixture results

| Source fixture | Input geometry | Extracted field transfer | Output |
|---|---:|---:|---|
| Architectural 2D floor plan, R2000/mm | 57 entities / 130 vertices / 10 layers | 44 fields / 6 categories | 91 entities; R2000/mm round-trip PASS |
| Explicit 3D architectural wall mesh, R2000/mm | 55 entities / 211 vertices / 4 layers | 37 fields / 5 categories | 131 entities; 104 3DFACE facets; round-trip PASS |
| 3D massing, R12/metres | 1,685 entities / 3,359 vertices / 14 layers | 13 fields / 2 categories | 1,715 entities; R2000/mm round-trip PASS |
| Additional source library fixtures | Various plan, slab, stair, site and structural evidence sheets | Structural prefill confirmed on slab/stair source fixtures; other categories remain evidence-dependent | PASS |

## Independent DXF audit (`ezdxf` 1.4.4)
Generated DXF files were opened independently, audited, saved, and reopened.

| Generated file | DXF version | `$INSUNITS` | Entities | Audit errors | Audit fixes | Reopen count |
|---|---|---:|---:|---:|---:|---:|
| 2D floor plan | AC1015 | 4 (mm) | 93 | 0 | 0 | 93 |
| 3D wall mesh | AC1015 | 4 (mm) | 133 | 0 | 0 | 133 |
| R12-metre 3D massing | AC1015 | 4 (mm) | 1,717 | 0 | 0 | 1,717 |

Binary DXF input and no-unit explicit-selection paths also completed internal R2000/mm round-trip checks.

## Known limitations / not verified
- Chromium headless visual run timed out in this environment; visual UI behavior is **not verified**.
- AutoCAD desktop open/render/plot check was not available; desktop CAD compatibility is not claimed as tested.
- DXF parser cannot reconstruct absent design values or every proprietary/proxy/ACIS solid. Those values remain blank/HOLD and unsupported source content is disclosed when detected.
- A v185-specific legacy static test harness hardcodes the retired v185 release identifier; it is not applicable to the v192 release marker. v192-specific static integration and source-preservation assertions were run instead.
- The supplied baseline `index.html` already referenced `design-output-fidelity-v136.css` and `.js` files that were absent from the uploaded ZIP. These pre-existing missing files were not introduced or changed by this patch.

## Release classification
`SOURCE-DERIVED PRELIMINARY CAD · ENGINEERING REVIEW REQUIRED · NOT FOR CONSTRUCTION`
