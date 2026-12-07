# TERRAVEX v157 — Unified Parametric Building Intelligence Upgrade

## Release purpose
Upgrade the existing automatic design workflow without creating a new panel. v157 establishes one canonical Section 01 parametric project model and links the existing consumers to that model's geometry, dimensions, levels, layout and revision identity.

## No new panel / no feature removal
- No panel, page or new visible section is added.
- Existing panel IDs and integration points remain in place.
- Existing 01B category selector and 03 Live 3D Concept Massing remain the current user workflow.
- Existing native WebGL renderer and 2.5D fallback remain the rendering paths; v157 does not introduce another renderer or animation loop.
- Existing export formats and controls remain in place.

## Main engineering changes

### 1. Canonical project model
`getUnifiedProjectModel()` now produces a versioned `terravex.unified-parametric-building-model.v157` snapshot with:
- deterministic model revision and cache identity;
- project use, storeys, floor-to-floor height and total height;
- site polygon and building footprint in local project XY metres;
- footprint edge lengths and orientation schedule;
- floor/datum elevation schedule;
- layout zoning, circulation, core, void, green, grid and pavilion geometry;
- active single-category or multi-category design identity;
- geometry validation, warnings, source-basis qualification and output contract.

The cache key includes complete profile data, geometry inputs, project dimensions, layout-driving inputs and selected component identity. A change in profile zones, layout style, footprint, storeys or selected composition invalidates the cached model. The canonical snapshot is authoritative for the project envelope, footprint, levels and planning layout; detailed catalogue component meshes still use their existing family-specific generators and are not converted into a fully normalized BIM object graph by this patch.

### 2. Geometry and dimension checks
- finite coordinate and polygon perimeter/area checks;
- shared v130 tessellator topology checks for site and footprint;
- complete footprint-edge containment screening against the site polygon, including crossings through concave notches (not vertex-only checks);
- storeys × floor-to-floor height consistency;
- footprint/site area, coverage and repeated-footprint GFA review warnings;
- dimension and floor-level schedules generated from the same model inputs.

If the model is invalid, dependent design generation is blocked instead of knowingly propagating invalid canonical geometry. For `Plot / footprint geometry = NONE`, the model explicitly labels its internal polygon as a visual proxy and does not report it as surveyed site or footprint dimensions.

### 3. Shared model consumers
- Existing 03 Live 3D Concept Massing reads canonical footprint and layout geometry and compares actual coordinate vertices and vertical dimensions against the canonical snapshot before accepting the link.
- Existing 2D floor-plan preview and 2.5D massing canvas consume canonical layout/footprint and record the revision only after the corresponding canvas draw completes. The output audit reports each preview separately.
- Existing SVG, 2D DXF, 3D DXF, technical report and Output Pack builders use the canonical model function and embed or expose its revision/provenance.
- The output-consistency audit differentiates on-demand export builders from outputs already rendered, rather than claiming a file has been generated before the user exports it.
- Existing category measurement schedules and selected-design Output Pack include the canonical model revision.

## Installation prerequisite
This is an incremental patch for an installation that already has v154 + v155 + v156 applied. v154's `live-output-centre-v154.css` and `live-output-centre-v154.js` are existing runtime dependencies and are intentionally not duplicated in this patch.

Replace only:
- `advanced-workbench.js`
- `index.html`
- `sw.js`

Keep the existing `footprint-render-geometry-v130.js`, `live-output-centre-v154.css` and `live-output-centre-v154.js` files intact.

## QA summary
- 22 canonical parametric model tests passed.
- 15 category-to-Live-3D synchronization tests passed.
- 16 existing Engineering Live Output Centre integration regression tests passed.
- 20 unified output-consistency static integration tests passed.
- Native WebGL harness passed simulated 60, 75 and 120 Hz schedules.
- 2.5D fallback harness passed.
- `node --check advanced-workbench.js` and `node --check sw.js` passed.
- ZIP integrity verified.

The Live 3D harness uses a controlled mock browser/WebGL environment. It is not a physical GPU benchmark; 60 Hz is a target/cadence and not a guarantee on a particular device.

## Engineering limitations — important
- This is a shared canonical project-envelope/layout integration, not a full parametric BIM/IFC system. Existing catalogue component-family generators remain in place; each component is not yet represented as a single editable BIM object with complete constraints and material specifications.
- The floor plan remains a broad zoning/circulation concept, not a verified room-by-room architectural plan. Typical floor plates are repeated; special podium, basement, refuge, mezzanine and roof variations are not inferred.
- The area method is a repeated typical footprint × storeys proxy; floor-specific deductions and variations are not automatically applied.
- Catalogue entries that have only a name and description do not gain undocumented source dimensions or original CAD geometry.
- DXF R12 is an AutoCAD-compatible line/text drawing format, not native parametric BIM; dimension annotations are line/text geometry, not native associative DIMENSION objects.
- No structural FEM, member capacity, seismic design, MEP routing solver, fire-code compliance or construction approval is performed by this upgrade.
- User-entered geometry requires survey verification; auto-assumed geometry is heuristic. A successful geometry check is not proof of professional design safety.
