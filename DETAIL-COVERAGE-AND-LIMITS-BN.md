# Engineering CAD Detail Coverage & Limits — v170.0.0

## Source-derived deliverables

নিচের output কেবল তখনই active/source-derived drawing হবে যখন সংশ্লিষ্ট বর্তমান data, revision এবং validity gate pass করে:

| Discipline / Drawing | Source input | Classification / limitation |
|---|---|---|
| A-102 floor room programme | Floor Coordination `getRoomGeometryBundle()` | Area-balanced treemap zoning; actual wall/door room set-out নয়; schematic হিসেবে চিহ্নিত |
| A-302 facade opening elevations | Live 3D opening schedule + canonical footprint + door/window generator reconciliation | Generated opening positions/size দেখায়; full wall build-up, lintel, frame/hardware/flashing design নয় |
| A-501 stair/lift dimensional study | Current Mansion Studio report | Preliminary dimension study; BNBC egress/stair code approval নয়; lift vendor GA নয় |
| S-201 representative frame | Current Mansion Studio representative frame report | Single representative planar 2D frame result; full building 3D FEM বা full frame layout নয় |
| S-401 isolated footing screen | Current Mansion report isolated-footing preliminary bearing/eccentricity fields | Preliminary screening only; complete flexure, one-way/punching shear, settlement and reinforcement design নয় |
| S-402 pile arrangement | Explicit `pileDrawing.ready` and supplied positions/attributes | Only supplied pile drawing model; inferred pile positions/capacity নয় |
| S-501 engineer-entered reinforcement takeoff | Current user-entered bar schedule | Input/takeoff schedule; independently designed or code-verified rebar নয় |
| Roof metrics | Current roof summary fields | CSV/schedule only; location plan generated হয় না without located polygons |

## Explicit HOLD drawings

Missing/stale/unsupported items receive a visibly marked HOLD DXF and coverage/gap entry, not fabricated construction geometry:

- A-102: stale/unavailable room bundle
- A-302: stale/mismatched footprint or unreconciled window/door schedule
- A-501: stair/lift report unavailable or stale
- A-502: wall build-up and door/window construction details
- A-601: roof service coordination plan without located PV/tank/equipment polygons
- S-201: structural frame report unavailable/stale
- S-401 / S-403: foundation design types requiring unsupported checks or source geometry
- S-502: slab, shear wall and full member reinforcement details
- S-501: engineered reinforcement details not available; user-entered takeoff remains separately classified
- M-501: HVAC/mechanical routes and sizing
- P-501: plumbing/drainage routes and sizing
- E-501: electrical, lighting, cable and protection design
- F-501: fire hydraulics, sprinkler/hydrant and life-safety verification
- B-501: native BIM/IFC semantic coordination
- G-501: survey CRS/datum/control and signed survey evidence
- C-501: construction issue / approval and professional sign-off

## Required future solver/data capabilities

To replace these HOLD sheets with actual discipline drawings, the app needs verified inputs and discipline solvers for:

1. Wall assemblies, actual room boundaries, lintels, door/window frame and waterproofing details.
2. Full 3D structural model, load combinations, P-Delta/dynamic analysis and design-code-verified member checks.
3. Slab, punching shear, shear wall, beam-column joint and complete reinforcement detailing/BBS generation.
4. Foundation type-specific design including soil report, settlement, sliding, flexure, one-way shear, punching and pile capacity/group effects.
5. Located roof equipment/PV/tank/drainage geometry and verified support load paths.
6. HVAC thermal load, airflow, duct pressure loss, equipment selection and routed geometry.
7. Plumbing fixture demand, pipe flow/diameter, pump/tank and invert/slope network geometry.
8. Electrical demand, SLD, cable sizing, voltage drop, short circuit, earthing and photometric calculations.
9. Fire code/occupancy basis, hydraulic network, pumps, sprinkler/hydrant, alarm and egress verification.
10. Semantic BIM elements, stable IDs/properties, IFC import/export and round-trip validation.
11. Survey control points, CRS, datum, coordinate adjustment and signed survey evidence.

## CAD properties / acceptance limits

- DXF output is ASCII AutoCAD R12 / AC1009 with `$INSUNITS=4` (millimetres).
- A3 is a model-space frame, not a preconfigured paper-space layout/viewport.
- Graphic dimensions use LINE/TEXT; they are not native associative `DIMENSION` entities.
- Parser validation does not prove AutoCAD desktop visual/plot acceptance.
- 3D display is not native BIM/IFC or a validated closed-solid model unless explicitly stated by a source module.
- SHA-256 proves file identity/integrity, not engineering accuracy.
- HOLD drawing is a missing-input/approval register rendered in CAD form, not an engineered solution.
- No global 90%+ engineering accuracy, code compliance or construction-ready claim is made.
