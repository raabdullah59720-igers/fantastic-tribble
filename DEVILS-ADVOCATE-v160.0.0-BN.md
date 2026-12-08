# TERRAVEX v160.0.0 — Devil's Advocate Review

## Main value

- The live monitor and Master DXF use the same canonical project revision.
- The existing `03 / LIVE 3D CONCEPT MASSING` stage is reused; no duplicate monitor is added.
- Existing v149 field marker buffer is preserved when v160 lines are merged.
- The Master DXF gains an explicit overlay layer, updated extents and a standalone companion DXF/JSON audit.
- Provider payloads must declare metres, project-local coordinates and exact model revision; invalid provider geometry is rejected.
- Missing discipline output is surfaced rather than fabricated.

## Critical weaknesses / residual risks

1. **Not all 15 disciplines are active 3D engines.** Current integration automatically emits canonical plan-grid reference lines, and can emit current room partition centrelines only when that source geometry is available. It does not generate structural members, reinforcement cages, foundation solids, MEP routes or fire systems from first principles.
2. **Provider registration still requires discipline-engine development.** Structural, reinforcement, foundation, MEP, fire, geotechnical and survey modules must register real project-world geometry; synthetic provider tests validate the contract only.
3. **The 44-line QA output is not survey set-out.** It is generated from project-local parametric grid lines and must not be used as legal site control, column centreline approval or foundation setting-out.
4. **Room partition lines, if available, are schematic centrelines.** They are not wall faces, wall thickness, opening frames or approved architectural set-out.
5. **Monitor line-overlay capacity is bounded.** The adapter respects the existing monitor's 750-segment limit, preserving legacy field markers first. If the total source geometry exceeds the available capacity, monitor status indicates truncation; the DXF capture has a separate 12,000-segment ceiling.
6. **Source coordinate integrity matters.** A provider that wrongly labels millimetres as metres or supplies an incorrect origin could pass numeric checks; provider source provenance and transformation remain engineering responsibilities.
7. **CAD presentation is R12 DXF.** Some rich annotation/parametric BIM features are outside this output format. The patch does not claim DWG, native Revit families, RVT or IFC.
8. **Desktop visualization not certified.** Parser validation cannot prove AutoCAD plotting, fonts, lineweights or all Autodesk version behavior.
9. **Web hosted acceptance pending.** Local environment blocked browser navigation, so the installed production app must be smoke-tested after deploy.

## Required follow-on development

- Connect each discipline engine to a revision-matched project-world provider.
- Implement robust member transform mappings for reinforcement and structural geometry.
- Add explicit CRS/datum/benchmark/survey metadata validation before any set-out export.
- Add 3D solid/mesh primitives and component picking for real beam/column/rebar/MEP objects, not line-only overlays.
- Create native BIM export path (IFC and/or Revit API) separately from DXF.
- Run AutoCAD desktop visual/plot checks and hosted-browser regression after deployment.

## Recommendation

Accept v160.0.0 only as a **live model ↔ DXF synchronization foundation**, not as a complete automatic engineering design or construction issue package.
