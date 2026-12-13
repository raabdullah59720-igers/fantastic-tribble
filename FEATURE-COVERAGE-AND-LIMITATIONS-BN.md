# v172 Feature Coverage & Engineering Limits

## Implemented

- Current Section 01 canonical model revision and exact footprint identity gating.
- Metre-only local XY authoring input; no unit guessing.
- Room polygon and overlap checks.
- Wall centre-line, thickness envelope, height, floor base datum and type checks.
- Door/window/vent wall reference, offset, width, sill and vertical fit checks.
- Floor order/elevation reconciliation.
- Stair plan envelopes, riser/tread arithmetic and canonical floor-rise matching.
- Lift shaft/car/door nominal clearance and footprint checks.
- Optional lift pit/overhead range checks.
- Optional slab thickness reference with explicit non-structural status.
- Roof type/outline/slope/direction and drain location checks.
- AC1015/R2000 DXF export in millimetres; native model-space DIMENSION entities.
- Floor plans, wall sections, exterior wall elevations, stair/lift/roof study sheets, open wall 3DFACE surface mesh, schedules, snapshots, validation/gap reports.
- Exact model revision and footprint identity are rechecked at output time.
- 5 MB JSON input size limit.
- Collision-safe new output folder; previous outputs retained.

## Input required

The template does not infer room coordinates from room names/areas. An architect/authorized user must enter actual geometry in Section 01 local XY metres and keep the current modelRevision and footprint exact. For surveyed status, attach and independently check survey evidence.

## Not implemented / not certified

- Automatic room-layout solver from an area programme.
- DXF-to-parametric wall/room extraction.
- Complete wall junction topology, wall joins, wall assembly/finish layers, lintel/frame design.
- Full slab boundary/opening geometry and structural slab calculation.
- Stair egress/handrail/headroom/fire/code/structural verification; stair section is developed rise/run profile only.
- Lift vendor general arrangement, rail, machine, pit/overhead and structural reaction verification.
- Roof drainage hydraulic sizing, waterproofing and wind uplift design.
- Closed B-rep solids, Revit objects or native BIM.
- Full 3D structural FEM, RCC/steel design, foundation/geotechnical, MEP/fire solvers.
- Construction approval or professional engineer sign-off.
- AutoCAD Desktop reopen/plot acceptance and paper-space sheet configuration.

## Status semantics

- `GEOMETRY CHECKS PASS · REVIEW REQUIRED` means the entered geometric constraints passed this module; it is not code compliance or approval.
- `HOLD` drawings show missing inputs only; they are not completed design drawings.
- `SURVEYED` flags produce a warning requiring external survey evidence.
- SHA-256 proves file identity, not engineering correctness.
