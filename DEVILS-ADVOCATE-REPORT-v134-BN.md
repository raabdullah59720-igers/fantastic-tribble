# Devil's Advocate Review — TERRAVEX v134

## Design and integration risks

1. **Visual mock vs real monitor:** v134 does not create a fake monitor. It calls the existing `TERRAVEX_LIVE_3D_MONITOR.render()` and checks returned model identity, vertex count and footprint coordinates. A failed comparison is marked HOLD.
2. **WebGL availability:** browser/GPU capability varies. Existing runtime can fall back to 2.5D canvas. That fallback is useful for continuity but must not be described as native 3D GPU rendering.
3. **Geometry edit invalidation:** vertex movement and transforms are re-triangulated before application. Invalid/self-intersecting or zero-area geometry is rejected.
4. **Area/perimeter drift:** values are recomputed from the applied vertex coordinates, not copied from the preset's nominal area. Vertex coordinates are retained to eight decimal places in the applied runtime model.
5. **Regular-polygon side dimensions:** side-defined polygons use uniform base scaling; edited X/Y geometry and rotation still may no longer represent a mathematically regular polygon. The editor does not claim equal sides after arbitrary vertex edits.
6. **Single outer contour limitation:** internal holes, disconnected wings/islands and multi-ring GIS polygons remain unsupported. Do not model courtyards as holes in the outer boundary; those require a future multi-ring geometry schema.
7. **Downstream architectural zoning:** existing floor-plan zoning is recalculated from the edited boundary, but generated zones remain schematic and may need manual design. It is not room-by-room architectural documentation.
8. **DXF semantics:** v134 uses existing ASCII DXF concept builders. DXF is a geometry exchange output; no native parametric BIM/IFC, verified dimension entities, layer standard certification or AutoCAD/Revit application acceptance is claimed.
9. **Persistence:** local drafts are stored in the user's browser localStorage, not cloud-synced. Browser storage deletion/device change can remove them; export JSON for durable storage.
10. **Engineering safety:** the analysis remains preliminary geometry screening. Wind/seismic response, structural members, diaphragm, foundations, soil, fire, egress and authority compliance are not solved by v134. Structural status remains `NOT_RUN`.

## Preservation strategy

- Existing panels/navigation and solver algorithms are preserved.
- v134 inserts a subordinate design studio inside the existing Section 01 input card only.
- Only `index.html` and `sw.js` are replaced; v134 JS/CSS and QA/docs are added.
- Existing v128/v130/v131/v132/v133 files are dependencies and are not copied or replaced by this patch.
