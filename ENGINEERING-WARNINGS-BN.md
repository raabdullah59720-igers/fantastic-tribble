# v185 Engineering Warnings

1. **Revision identity:** v185 requires the v172 geometry and v185 discipline JSON to match the current Section 01 `modelRevision`. A stale input blocks output.
2. **Units:** Input is metres; DXF is millimetres. No automatic unit guessing is permitted.
3. **Architectural geometry:** Room polygons, wall centre-lines/thickness and openings must be explicitly authored and validated. Area-only zones are not promoted to construction geometry.
4. **Structural geometry:** Columns, beams, slabs, shear walls and foundations are drawn from supplied dimensions. This is not a full 3D FEM or code design.
5. **Reinforcement/steel:** BBS and connection sketches are only as reliable as their source calculation and engineer input. v185 does not independently design bars, bolts or welds.
6. **MEP/Fire/Medical Gas:** Routes are 3D coordinate polylines with sizes and source references. They are not hydraulic, electrical, thermal or life-safety verification.
7. **Egress:** Egress route geometry is not travel-distance, occupant-load, exit-capacity, accessibility or fire-code approval.
8. **Survey:** CRS/datum and source references are recorded. v185 does not certify survey control or convert local XY into a national grid.
9. **3D monitor:** Overlay is a colour-coded wireframe. It is not a watertight solid, BIM element or analysis contour.
10. **CAD:** R2000 AC1015, millimetre units, model-space dimensions and model-space title blocks are emitted. True Paper Space and plot style setup remain HOLD.
11. **No accuracy percentage:** No global 90%+ accuracy claim is made. Accuracy depends on input provenance, geometry, discipline solvers, independent benchmarks and professional checking.
12. **Construction release:** Do not issue for construction until discipline-specific calculations, code checks, independent review, authority requirements and signed approval are complete.
