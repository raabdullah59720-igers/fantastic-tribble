# v171 Feature Coverage, Source Basis & Limitations

## A. v171-এ বাস্তবে যোগ হওয়া output capability

| Output | Source basis | Classification |
|---|---|---|
| Site / footprint set-out DXF | Section 01 canonical polygons | Local XY reference; survey CRS নয় |
| Floor-zone plan DXF | Fresh v111 Floor Coordination bundle | Schematic area programme; actual room/wall plan নয় |
| Façade opening elevation DXF | v170 `compareWindowSchedule()` exact revision match | Generator-reconciled concept openings; construction lintel/frame detail নয় |
| Building envelope section DXF | Canonical footprint + level/storey arithmetic | Envelope datum only; slab/beam/foundation depth inferred নয় |
| Stair/lift study DXF | Fresh Mansion Studio report | Preliminary geometry; code/vendor acceptance নয় |
| Open 3D shell DXF | Canonical footprint + storey stack | Open 3DFACE surface; closed solid / BIM নয় |
| Structural frame response DXF | Current v164 snapshot + v113 `auditModel()` PASS | Existing first-order planar 2D linear-elastic frame only |
| RCC / Steel reports & status sheets | Existing v98/v97 module `getState()` | Selected source checks only; full capacity design নয় |
| Foundation plan / section | Fresh Mansion report, isolated footing user parameters | Preliminary isolated footing screen only |
| Reinforcement takeoff schedule | Mansion Studio user-entered rebar takeoff | Input-only; automatic rebar design নয় |
| MEP / Plumbing / Electrical / Fire / BIM / Construction | No validated complete provider in the inspected source | Explicit HOLD DXF and required-input list |

## B. CAD output standard

- DXF version: AC1015 / AutoCAD 2000 R2000.
- `$INSUNITS=4`: millimetres.
- Source geometry is in metres and converted to millimetres once at the CAD generation boundary.
- Site, envelope, floor, stair/lift and isolated-footing drawings use native model-space `DIMENSION` entities where source geometry supports a measurable dimension.
- Dimension text override is a fixed snapshot; it is not associative to the upstream parametric model.
- Output is model-space DXF. Paper-space Layout, viewport scale/plot style and AutoCAD Desktop plotting acceptance are not certified.
- Legacy R12 files from v166/v169/v170 are preserved; v171 does not rewrite them.

## C. Accuracy / stale-data gates

1. Valid Section 01 canonical model and known metre units are mandatory.
2. Output generation stops if the captured Section 01 model fingerprint changes during package generation.
3. v169, v170 and v171 model revision identifiers must agree.
4. Floor programme output requires `scheduleFresh`, exact `modelReference` object identity and footprint-coordinate match.
5. Façade output requires exact v170 opening schedule reconciliation against current Live 3D geometry.
6. Stair/lift and isolated footing study require a fresh Mansion Studio report.
7. Structural response drawing requires a current v164 snapshot and v113 source/response audit status `SOURCE / RESPONSE CHECKS PASS`.
8. Invalid footing geometry produces HOLD rather than a malformed drawing.
9. Existing path collisions are skipped; no output path is overwritten.
10. SHA-256 manifests verify artifact identity only, not engineering correctness.

## D. Source module caveats

- v92 structural engine: planar 2D first-order linear-elastic Euler–Bernoulli frame; not full 3D building FEM, P-Delta, modal/seismic solver or complete capacity design.
- v98 RCC: selected ACI beam / one-way slab strip / tied-column uniaxial checks; not complete BNBC 2020 or all RCC limit states.
- v97 Steel: selected AISC / EN member checks; not complete connection, instability and full building design.
- v99 Geotechnical: user-provided soil data and selected screens; not a fully autonomous site investigation / pile / soil-structure solver.
- Reinforcement Studio: user-entered bars/takeoff, not member-capacity-driven automatic rebar design.
- BIM v91: limited mesh/AABB screening, not semantic IFC/discipline-aware clash coordination.
- MEP and Fire: no complete calculation solver was found in source; therefore the DXF remains HOLD.

## E. Not tested / not claimed

- Full live GitHub Pages Browser Interaction and deployment acceptance.
- AutoCAD Desktop / Autodesk Viewer visual open, print, plot and DWG round-trip.
- Paper-space layout / CTB/STB acceptance.
- Native associative dimensions.
- IFC/RVT round-trip.
- Licensed engineer review, authority approval or construction issue.
- Overall 90%+ engineering accuracy.

A successful JS test or DXF parser round-trip demonstrates only the tested software/file-format properties. It is not proof of real-world design adequacy.
