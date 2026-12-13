# QA Results — v172.0.0

## Executed checks

- 39/39 Node.js assertions passed.
- 12/12 detailed architectural DXF fixtures parsed, reopened and ezdxf-audited.
- 1/1 no-input HOLD DXF parsed, reopened and ezdxf-audited.
- All tested DXF files reported AC1015 / R2000 and `$INSUNITS=4` (millimetres).
- Native model-space DIMENSION entities were present in dimensioned source-derived drawings.
- Updated JavaScript files passed `node --check`.
- index.html includes v172 JS/CSS references; Service Worker cache includes both assets; output command center includes step 22.9 and manifest status.

## Node assertions (39)

Template and no-fabricated-room behaviour; valid geometry; area calculation; revision/units/footprint mismatch; floor index/elevation mismatch; room outside/overlap; wall thickness envelope/base elevation; opening reference/length/height/duplicate ID; stair rise/type/outside; lift clearance/outside; slab thickness; roof type/drain position/duplicate ID; imported state/current revision/staleness; input-size cap; invalid canonical footprint; index/SW/output integration; generated artifact coverage; native DIMENSION and DXF headers.

## DXF parser/audit

A full valid synthetic fixture produced 12 DXF drawings (floor plan, wall sections, exterior elevations, stair plan/section, lift plan, slab thickness, roof plan and 3D wall mesh). A no-input case produced a separate HOLD DXF. All 13 files passed `ezdxf 1.4.4` read/reopen and audit checks.

## Not executed

- Full GitHub Pages browser interaction/deployment acceptance.
- Real AutoCAD Desktop open/plot acceptance.
- Professional architectural code/accessibility/egress review.
- Structural/RCC/MEP/fire design approval.
- Survey validation of user coordinates.

## Interpretation

These are software and synthetic-geometry test results only. They do not represent a global engineering accuracy percentage, code compliance or construction release.
