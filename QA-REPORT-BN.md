# TERRAVEX DXF Detail Output & Completeness QA
## Version 1.0.0 · Internal source and fixture verification report

## 1. পরীক্ষার লক্ষ্য

ব্যবহারকারীর লক্ষ্য ছিল Feasibility Studio থেকে তৈরি DXF output-এ উপলব্ধ detailing যথাসম্ভব সম্পূর্ণভাবে দেখা এবং কোনো detail অনুপস্থিত/অসম্পূর্ণ থাকলে সেটি গোপন না করে report করা। সেই কারণে এই patch:

- existing DXF generators-এর generated artifacts audit করে;
- malformed বা unsupported DXF package issue আটকায়;
- FIELD mode-এ দুইটি mandatory primary CAD drawing অনুপস্থিত থাকলে issue আটকায়;
- discipline-wise detail coverage ও per-drawing diagnostics তৈরি করে;
- missing geometry অনুমান বা fabricate করে না;
- HTML, CSV এবং JSON QA reports ZIP-এর ভেতরে যুক্ত করে।

## 2. Baseline source inspection

Baseline: `fantastic-tribble-main (28).zip`.

Relevant existing systems observed:

- CAD Geometry Engine v89
- Unified CAD Detail v169
- Discipline Detail v170
- CAD Master v171
- Architectural Geometry v172
- Unified Design Development v183
- Intelligent Room Layout v184
- Construction Detail Coordination v185
- Engineering Output Command Centre v143
- Existing v159 DXF unit/header validation and normalization

The patch does not replace or rewrite the CAD generation/calculation engines. It modifies the Output Command Centre only to audit retained DXF files after the existing v159 unit gate and package the QA reports.

## 3. Detail scope register

The v186 QA module reports these 18 scopes:

1. Site survey, control & setting-out
2. Architectural floor plans & room geometry
3. Walls, wall junctions, doors & windows
4. Elevations & façade details
5. Building, wall & slab sections
6. Stairs & lifts
7. Roof, rainwater & drainage layout
8. 3D massing, coordination & architectural mesh
9. Structural grids, framing & member geometry
10. Structural analysis response & diagrams
11. Geotechnical & foundation details
12. Reinforcement details & BBS
13. Steel member & connection details
14. MEP, electrical, plumbing & HVAC routes
15. Fire, egress & life-safety details
16. BIM, CAD coordination & clash documentation
17. Quantity, BOQ & procurement drawing schedules
18. Paper Space layouts & plotting sheets

Coverage status values: `GENERATED`, `PARTIAL_WITH_HOLD`, `HOLD`, `DOCUMENTED_ONLY`, `MISSING`, `DXF_QA_FAIL`.

**Interpretation boundary:** scope matching is based on generated artifact paths/names and explicit HOLD markers. It reports that a matching drawing artifact is present; it is not semantic proof that every detail implied by the name exists or is correct. The per-drawing entity inventory provides additional file-level evidence, not engineering approval.

## 4. DXF structural checks

- ASCII DXF group-code/value pairs and complete pair count
- supported `AC1009` (R12) or `AC1015` (R2000) version
- explicit supported `$INSUNITS` (`4=mm`, `6=m`)
- HEADER, ENTITIES, ENDSEC and exactly one final EOF
- recognized drawable entities in model space
- declared/used layer references when a LAYER table exists
- duplicate handles in inspected entity records
- finite numeric coordinate and scalar values
- drawing extents
- native `DIMENSION` count versus text/line drawn dimensions
- `3DFACE` count and TEXT/MTEXT annotation count
- non-Model LAYOUT objects in OBJECTS and entities in `*Paper_Space` block definitions; Model Space and Paper Space counts are separate
- filename-unit mismatch warnings

Malformed drawings become hard failures. A valid HOLD drawing remains a valid status sheet, not a completed detail drawing.

## 5. Tests run

### Existing source generator regression tests

| Test suite | Result |
|---|---:|
| CAD Geometry Engine v89 | 15/15 passed |
| CAD Master v171 | 41/41 passed |
| Architectural Geometry v172 | 39/39 passed |
| Construction Detail Coordination v185 | 17/17 passed |
| EIVOS v130 | 27/27 passed |
| New DXF Detail Completeness v186 | 31/31 passed |
| Output Command Centre integration | 15/15 passed |

### Independent DXF parser round-trips (ezdxf 1.4.4)

| Generator fixture group | Files parsed, audited, saved and reopened |
|---|---:|
| Architectural Geometry v172 | 13/13 |
| Unified Design Development v183 | 50/50 |
| Construction Detail Coordination v185 | 30/30 |
| **Total** | **93/93** |

v183 read-back: 1,279 entities, 114 native DIMENSION, 180 3DFACE.

v185 read-back: 958 entities, 19 native DIMENSION, ezdxf audit error count 0 and reopen passed for all 30 files.

### Combined source-generated fixture audit

93 DXF drawings from v172, v183 and v185 test output folders were audited:

- 83 structurally valid/valid-with-warnings drawings
- 10 valid explicit HOLD drawings
- 0 structural parser failures
- 2,649 recognized entities
- 33 distinct declared layer names
- 166 native DIMENSION entities
- 232 3DFACE entities
- 763 TEXT/MTEXT annotations
- 0 Paper Space layouts in those particular source fixtures; the existing Paper Space deliverable is an explicit HOLD
- test-scope map: 15 generated/partially generated scopes, 1 held scope, 2 missing drawing scopes

The 2 missing DXF scopes in that fixture set are dedicated BIM/Clash documentation and dedicated Quantity/BOQ DXF drawings. Other non-DXF schedules/records may exist; `MISSING` here means no matching dedicated DXF artifact was detected in the fixture package.

### Additional parser fixture

A separate R2000 DXF was generated with model-space entities, a real non-Model LAYOUT object and Paper Space block entities. The parser correctly detected two non-Model layouts (`Layout1`, `A3`) and reported Model Space and Paper Space entities separately. CSV header/data column counts were also checked.

### Preservation checks

- Original static HTML IDs: 2,262 before and after; 0 missing, 0 added, 0 duplicates.
- Existing CAD/solver/calculation source modules were not modified.
- Existing output gap register and manifest remain in use; DXF coverage gaps are merged without duplicate artifact labels.
- Service Worker shell/cache version and precache entry updated for the new helper.
- `node --check` passed for v186 helper and modified output orchestrator.
- ZIP integrity is checked at packaging time.

## 6. Known limitations (must read)

1. **This patch is a DXF QA and output-coverage integration, not a new geometry engine.** It does not add drawings that the existing CAD generators cannot currently create.
2. Architectural Geometry v172 requires architect-authored room polygons, wall geometry/thickness, openings, stairs/lifts and roof geometry tied to the exact current Section 01 revision. Room-area schedules alone cannot create those coordinates. Missing/invalid data yields HOLD.
3. Current 3DFACE wall meshes are faceted surfaces, not closed solid/BIM geometry.
4. Native DIMENSION presence is counted; v171 dimensions may have fixed overrides and are not necessarily associative/parametric.
5. Current structural response is source-limited/planar where applicable; this patch does not introduce a full 3D FEM solver.
6. Reinforcement/BBS detail is user-input/source-dependent; this patch does not design reinforcement.
7. MEP/Fire routes are geometry unless an independently validated discipline solver supplies sizing/calculation evidence.
8. BIM/Clash and dedicated BOQ DXF details remain missing/held unless corresponding providers produce drawing artifacts.
9. Paper Space detection verifies layout objects and paper-space block entities, but does not validate viewport scale, page setup, CTB/STB, fonts or actual plotted-sheet appearance.
10. Scope status is based on artifact naming/path and explicit status markers. It is not semantic recognition of every represented component.
11. Chromium headless smoke harness timed out in this environment. A full deployed-app browser run was not completed.
12. AutoCAD Desktop open/save/plot tests were not run. ezdxf round-trip is an independent parser test, not proof of AutoCAD compatibility.
13. No project-specific input model was provided, so the actual user's project drawing was not validated; testing used source-generated fixtures.

## 7. Acceptance recommendation

Apply the patch to a backup branch. Generate a new sample output package from a real project, inspect the HTML/CSV/JSON audit, open each primary DXF in the intended CAD application, compare against the current revision-matched source model, and have the responsible architect/engineers review and approve it. Do not use these outputs as approved construction drawings without professional review.
