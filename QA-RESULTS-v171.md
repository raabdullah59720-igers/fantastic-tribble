# QA Results — TERRAVEX Consolidated Engineering CAD Detailing v171.0.0

## Executed test results

| Test area | Result |
|---|---:|
| v170 discipline-detailing regression tests | 40 / 40 PASS |
| v171 CAD Master engine tests | 41 / 41 PASS |
| JavaScript syntax checks in PATCH | 14 / 14 PASS |
| Generated R2000 DXF parse + save/reopen (ezdxf 1.4.4) | 20 / 20 PASS |
| Native `DIMENSION` entities in the 20 positive-detail fixtures | 27 |
| Main `index.html` IDs | 2,262 total; 2,262 unique; 0 duplicate |
| Script load order | v170 before v171 PASS |
| Service Worker cache + required shell asset | PASS |
| Patch manifest | 23 files = 17 ADD + 6 REPLACE; 0 DELETE |
| Output path collision guard | PASS (static integration + engine path uniqueness tests) |

## v171 CAD Master coverage tests

The 41 tests include:

- Canonical model validity, metre units and model revision propagation.
- Site/footprint coordinates converted to millimetres.
- AC1015/R2000 file header and `$INSUNITS=4`.
- Native model-space DIMENSION entities for measured geometry.
- Fresh / stale room-bundle reference validation.
- Exact façade schedule match / mismatch behavior.
- Fresh / stale Mansion report behavior.
- Stair/lift dimensional study generation.
- Open-shell 3DFACE classification (not a closed solid or BIM object).
- Structural CAD issuance only after a mocked successful v113 audit; failed audit emits HOLD.
- RCC, Steel and Geotechnical source-state evidence snapshots with revision-match caveat.
- User-entered reinforcement takeoff classification.
- Preliminary isolated footing dimensions and invalid/non-isolated HOLD behavior.
- Explicit MEP, Plumbing, Electrical, Fire, BIM/IFC and Construction HOLD sheets.
- Coverage / gap registers, source provenance and no fabricated values.
- Existing v169/v170 integrations retained; v171 script and cache wiring verified.
- Unique output paths and additive output folder policy.

## DXF parser acceptance

20 source-generated fixture DXFs were read with `ezdxf 1.4.4`, confirmed as `AC1015`, confirmed `$INSUNITS=4`, saved again, reopened, and checked for unchanged entity counts. The 20 fixtures included site, floor programme, four façade edges, building section, stair/lift study, open 3D shell, planar structural response, isolated footing and explicit discipline HOLD drawings.

This is parser/save/reopen evidence. It is **not** AutoCAD Desktop visual, printing or plotting acceptance.

## Release limitations / not performed

- Full GitHub Pages deployment and real browser interaction acceptance were not executed in this environment.
- AutoCAD Desktop / Autodesk Viewer visual review, plot/print and DWG round-trip were not executed.
- Paper-space layouts and plot styles are not configured or certified by this package.
- Native DIMENSION entities are static model-space dimensions, not associative to the upstream parametric model.
- Structural drawing is limited to the existing first-order planar 2D frame solver and requires the v113 source/response audit.
- RCC / Steel module state snapshots are not proven to match the current canonical model revision; they remain limited source-module information.
- Foundation geometry is a preliminary isolated footing screen from user-supplied values. Rebar takeoff is user-entered, not designed reinforcement.
- Complete 3D FEM, P-Delta, full BNBC/ACI/AISC design, automatic RCC reinforcement, full geotechnical/pile design, MEP/Fire calculation solvers, semantic IFC/BIM and construction approval are not delivered.
- No overall 90%+ engineering accuracy claim is made.

Automated tests establish only the specific behavior and file-format checks listed above. They do not certify design safety or construction suitability.
