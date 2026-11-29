# v74 implementation scope and engineering boundaries

## Automatic trigger points
1. `engCalculate` click schedules an audit after the existing calculate handler has updated the model.
2. `terravex:design-catalog-selected` schedules the audit and eligible solver cycle when a catalog design/composition is applied.
3. Catalog output mutation is also observed as a compatibility fallback.
4. Normal field edits refresh audit output but do not launch a full solver run on every keystroke.

## Review outputs
- 2D SVG: plot polygon, footprint, available layout zones, geometry/area summary and project-level issues.
- 3D SVG: conceptual footprint extrusion with storey level lines, height summary and project-level issue panel.
- 2D / 3D DXF: existing Studio DXF builder output with ASCII-safe project-level TEXT notes in `NOTES` layer.
- HTML report / JSON audit / solver-job JSON.

## Checks and work packages
Seven work packages are tracked: Reinforcement/BBS, MEP/Fire/Building Services, Quantity/BOQ/Member Design, Structural Analysis/Member Design, Geotechnical/Foundation, Survey/Site, and Energy/Thermal/Environmental.

## Not implemented by v74
- Full 3D finite-element model assembly/solve.
- Automatic RCC/steel member capacity design.
- Automatic reinforcement demand/detailing from verified structural forces.
- Foundation design/settlement/liquefaction calculations.
- MEP, electrical, plumbing, fire protection design solvers.
- Semantic IFC/DWG/Revit geometry reconstruction.
- Complete model-derived BOQ/cost database.
- Survey certification, setting-out certification, code approval or professional signatures.

## Release classification
`CONCEPT / PRELIMINARY ENGINEERING READINESS REVIEW · NOT A STRUCTURAL DESIGN OR CONSTRUCTION APPROVAL`.
