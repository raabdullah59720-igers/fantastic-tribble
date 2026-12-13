# QA Results — TERRAVEX Consolidated v183.0.0

## Executed checks

| Test group | Result |
|---|---:|
| v171 CAD master regression suite | 41/41 PASS |
| v170 discipline-detailing regression suite | 40/40 PASS |
| v172 architectural geometry regression suite | 39/39 PASS |
| v183 unified design development tests | 53/53 PASS |
| v183 static integration tests | 13/13 PASS |
| Generated v172/v183 DXF fixtures | 50/50 parsed, audited, saved and reopened |
| JavaScript syntax | 16/16 files PASS |
| HTML ID uniqueness | 2,262 IDs; zero duplicates |

The five assertion suites total 186/186 PASS. DXF parser checks are a separate fixture check, not an engineering accuracy score.

## DXF round-trip details

- ezdxf: 1.4.4
- DXF version: AC1015 / AutoCAD R2000
- `$INSUNITS`: 4 (millimetres)
- Generated fixture files: 50
- Model-space entities after round trip: 1,279
- Native `DIMENSION` entities: 114
- `3DFACE` entities: 180
- All 50 files passed `doc.audit()`, `saveas()` and reopen checks.

## v183-specific test coverage

- Rectangular area-program zoning, room target-area reconciliation and non-overlap.
- Wall thickness/height explicit input and footprint envelope validation.
- Existing geometry no-overwrite guard and retention of other floors.
- LWPOLYLINE import; R12 POLYLINE/VERTEX/SEQEND import.
- Rejection of unitless input, non-zero Z, curves/bulges, 3D polyline/mesh/polyface flags, missing SEQEND and out-of-footprint geometry.
- 3D pin-jointed axial-truss input validation, stability/singularity rejection, solve response, displacement/member schedules and global equilibrium residual.
- Explicit limited/HOLD status for full 3D frame FEM, RCC, Steel, Geotechnical, automatic reinforcement, MEP, Fire and semantic BIM.
- Service Worker v183 cache, page script/CSS links, Output Command Center step 22.95, collision-safe output folder.

## Not completed / not claimed

- Live GitHub Pages deployment/browser interaction acceptance.
- AutoCAD Desktop open/plot/print acceptance or paper-space layout review.
- Survey-grade coordinate validation.
- Full 3D building-frame FEM, P-Delta, modal/seismic, complete BNBC/ACI/AISC design, complete geotechnical, design-derived reinforcement, MEP/Fire solvers or semantic IFC round trip.
- 90%+ overall engineering accuracy.

Automated tests prove only the software behaviour and synthetic-fixture outcomes described above. They do not constitute independent engineering approval, code compliance, or permission to construct.
