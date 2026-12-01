# TERRAVEX v90 — QA & Regression Report

## Scope

v90 adds a faceted prism mesh generator from an explicitly selected simple, closed, planar XY polyline. It extends the v89 Workbench's shared geometry document and 3D monitor. It is not a general-purpose solid CAD/BIM engine.

## Automated test results

| Test | Result |
|---|---|
| JavaScript syntax: `engineering-solid-model-engine-v90.js` | PASS |
| Convex polygon triangulation | PASS |
| Concave L-profile triangulation | PASS |
| Rectangular prism vertex/face counts | PASS |
| Rectangular prism plan area and volume | PASS |
| Reject open polyline | PASS |
| Reject non-planar XY profile | PASS |
| Reject self-intersecting bow-tie profile | PASS |
| Reject zero/negative extrusion height | PASS |
| Regenerate linked solid after source outline edits | PASS |
| Mark solid stale when source outline becomes invalid | PASS |
| Upper-side section clipping | PASS |
| Lower-side section clipping | PASS |
| OBJ vertex/face export | PASS |
| Exclude stale meshes from OBJ export | PASS |
| Preserve source-path linkage and units | PASS |
| Mocked browser mount / controls / shared 2D-to-3D model sync | PASS |

**14/14 deterministic solid-engine tests passed.**

The mocked integration harness also created a prism through the v90 UI action, selected the linked 2D path, changed the source outline through the shared geometry API, confirmed the dependent prism regenerated from 150 to 300 cubic drawing units, and verified the CAD report snapshot exposed the updated solid volume. This is a DOM/canvas mock test, not a live browser test.

## Integration checks

- The engine uses the v89 `TERRAVEX_AEC_WORKBENCH` shared geometry API.
- It requires the v89 CAD engine integration hooks `replaceSessionModel()` and `selectPathById()`; the included installer adds them and wires the 2D path-selection event.
- 2D CAD edits are passed into the shared Workbench model. Linked solids are regenerated from their source profiles; invalid profiles mark dependent solids stale.
- Selecting a solid in the 3D viewport or Object Tree selects its linked 2D source path through the v89 CAD API.
- Solid mesh faces are projected and shaded in the existing 3D monitor canvas. The section plane clips faces but does not generate a cap surface.
- The Workbench report snapshot is extended with solid object counts, units, and prism volume summaries.

## Not verified in this environment

- The PowerShell installer was statically checked for its required v89 integration markers but was not executed on Windows PowerShell in this environment.
- Live browser mouse interactions, GitHub Pages deployment, PWA/service-worker activation and mobile-device rendering were not run against the user's installed v89 repository.
- The actual integration must be acceptance-tested with a sample ASCII DXF after applying the patch. Use the exact workflow in `INSTALLATION_AND_ROLLBACK_V90.md`.

## Engineering boundaries

- Input is a single explicit closed planar XY polyline from a parsed ASCII DXF. The user must provide extrusion height; it is never inferred.
- Concave simple polygons are supported through ear-clipping triangulation. Polygon holes, nested loops, touching/collinear boundaries that prevent triangulation, self-intersecting profiles, non-planar loops and arbitrary UCS/OCS transforms are not supported.
- Mesh generation is a faceted prism approximation for visualization and OBJ/JSON export, not a parametric B-rep, BIM authoring model or fabrication-grade solid.
- The section view is an open half-space cutaway; it does not construct section caps.
- Mesh volume = closed planar profile area × explicitly supplied extrusion height. Volume units are the source drawing units cubed; unspecified drawing units remain unspecified.
- No finite-element solver, structural code check, load analysis, material specification, clash solver or construction approval is added.
- Source files are not modified. Generated solids and edits are browser-session data until exported.

## Release assessment

**Deterministic mesh-engine tests: PASS. Integration hooks: included via the installer. Live UI and deployment acceptance: PENDING.** Apply on a backed-up v89 repository and perform the sample DXF acceptance test before relying on the output.
