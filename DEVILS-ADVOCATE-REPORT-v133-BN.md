# Devil's Advocate Review — TERRAVEX v133

## What this patch actually integrates

- The 6 legacy footprint shapes and 36 v128 additional shapes are passed through one geometry-analysis service.
- Engineering Studio `calculateScenario()` now attaches the shape analysis to its result and feasibility flags.
- Footprint fingerprint/status are included in live 3D model metadata and view/status APIs.
- Architecture Form Studio screens all 42 candidate shapes using the same geometry service.
- The Engineering Concept Report includes geometric screening metrics, findings and limitations.
- Geometry invalidity can be BLOCKED; concavity/shape concerns are REVIEW_REQUIRED; valid geometry is `GEOMETRY_VALID_ONLY`.

## Devil's Advocate risks and mitigations

1. **Concave plan / re-entrant corners:** simple floor plates can have discontinuous diaphragms or stress concentration. Mitigation: reflex-corner and concavity indicators; flag for review. No actual code-defined torsional irregularity is inferred.
2. **False structural confidence:** a shape that triangulates correctly is not necessarily structurally safe. Mitigation: every result says `structuralAnalysisStatus: NOT_RUN`; no structural PASS is generated.
3. **Area mismatch / unit mistakes:** declared area can disagree with vertex-derived area. Mitigation: area closure tolerance and BLOCKED status. Circle boundary discretization gets a documented 0.1% tolerance due to 96-point polygonization.
4. **Self-intersecting or collapsed polygons:** they can corrupt massing and quantities. Mitigation: coordinate validation and triangulation failure block.
5. **Very narrow wings/connectors:** may cause poor constructability or discontinuous load paths. Mitigation: minimum/maximum edge ratio warning, not a design verdict.
6. **Elongated or low-compactness plans:** may require special lateral and facade review. Mitigation: bounding-box aspect ratio and compactness flags.
7. **Mesh / vertex load:** excessive vertices can hurt rendering and CAD downstream. Mitigation: vertex-count warning; no silent geometry simplification.
8. **Architecture candidate ranking:** score is a heuristic form-efficiency comparison, not structural capacity or code compliance. `structuralSafety` remains `NOT ASSESSED`.
9. **Unsupported holes / separate parts:** this engine handles a single outer contour only. Internal courtyard holes and disconnected multi-part footprints are not represented; the report states this limitation.
10. **Source evidence and dimensions:** generated or user-entered dimensions are not cadastral survey evidence. Survey verification remains required.
11. **3D structural model:** principal axes/plan moments are geometric screening values, not mass/stiffness centres or diaphragm/FEM outputs.
12. **CAD interoperability:** model metadata and report are connected, but AutoCAD/Revit visual acceptance was not run in this environment.

## Intentionally out of scope

- No replacement or modification of Structural v92, RCC v98, Steel v97, Geotechnical v99, BIM v91 or BOQ/BBS v93 numerical solver algorithms.
- No full 3D FEM, member design, foundation sizing, seismic response spectrum, wind analysis, diaphragm design, or code-certified construction output is claimed.
- No regulatory approval or professional engineer approval is issued by this software.
