# TERRAVEX APEX v68 — QA & Devil's Advocate Review

## Target source and change control
- Baseline: user upload `fantastic-tribble-main (9).zip`.
- Baseline extracted project files: 126.
- Updated project files: 127 (126 retained + 1 new regression-test file).
- Existing files changed: 6.
- Existing files removed: 0.
- New files: `test-engineering-layout-intelligence.cjs`.
- Application runtime files changed: `index.html`, `advanced-workbench.js`, `advanced-workbench.css`, `sw.js`.
- Existing QA tests updated only to match current versioned shared library loaders and v68 cache: `test-pwa-omnibox.cjs`, `test-earth-traffic-monitor.cjs`.

## What v68 adds
`Section 01 / PROJECT TYPE & STOREY INPUT → 04 · 2D floor-plan arrangement`
now offers 16 selectable arrangement strategies:
1. Auto by building use
2. Central service core
3. Linear / wing
4. Double-loaded corridor
5. Single-loaded corridor
6. Split-wing / dual-side core
7. Courtyard perimeter
8. Central atrium
9. U-shaped courtyard
10. L-shaped courtyard / wing
11. Biophilic daylight spine
12. Radial / hub-and-spoke
13. Cluster / neighbourhood
14. Modular grid / flexible bays
15. Podium-and-tower / mixed-use
16. Campus / pavilion clusters

Auto pattern selection is deterministic for the supported building-use profile. A user can override the automatic choice. The same `getPlanLayout()` model feeds the live canvas, SVG, 2D DXF, 3D DXF wireframe overlays and report/JSON schedule.

## CAD/report integration
- 2D DXF uses the current R12 / AC1009 export pipeline and has arrangement-specific layers, outlines, labels, dimensions and notes.
- SVG uses the same arrangement geometry and carries explicit gross-area / non-compliance caveats.
- 3D DXF massing now contains floor-zone wireframe overlays per storey plus core, void, green/daylight, corridor and grid layers. These are conceptual overlays only.
- HTML report includes selected pattern, geometry/data basis, zone schedule, gross polygon areas, coordination metrics, warnings and 3D DXF overlay notes.
- JSON report exposes `floorPlanArrangement` with machine-readable zone IDs, roles, areas, pattern metadata, metrics and warnings.
- Existing downloads and legacy catalogue design flows remain registered; no prior app file was removed.

## Verification results
- `node --check` across all 28 top-level `.js` files: PASS.
- All 11 top-level `test-*.cjs` suites: PASS.
- New `test-engineering-layout-intelligence.cjs`: PASS, 416 arrangement/export/report assertions plus deterministic auto-selection and non-rectangular footprint cases.
- Existing Engineering Companion: 32 assertions PASS.
- Existing styled R12 DXF export: 20 assertions PASS.
- Existing Architecture + Mansion regression suite: PASS.
- Earth Traffic monitor: 25 assertions PASS.
- PWA / satellite / environment integration suite: all invoked assertions PASS.
- Relay server: 14 check groups PASS.
- RF: 5/5 PASS.
- Space communications: 21 assertions PASS.
- Space environment: 11 assertions PASS.
- VPN bridge Python unit tests: 11/11 PASS.
- HTML: 1,613 IDs, no duplicate IDs.
- CSS: 23 files, zero tinycss2 parse errors.
- Local HTML resource checks: only `tel:` action URIs are non-file references; no missing relative asset paths.
- ZIP CRC/integrity: PASS.

## Devil's Advocate — important constraints
1. These are functional zoning *schematics*, not room-by-room floor plans. The implementation retains the source's three broad building-program zones. It does not invent a detailed room schedule.
2. Zone polygon areas are gross schematic geometry values. Some zone overlays can geometrically overlap a core/courtyard/atrium overlay; they must not be summed as net usable area or used for tender quantity.
3. No verified occupant-load, travel-distance, door swing, room-module, accessibility, fire/life-safety, stair/lift, window schedule or local authority compliance calculation is performed.
4. `LAYOUT_*_3D` items in the 3D DXF are wireframe coordination overlays. They are not walls, floor slabs, structural beams/columns, reinforcement or IFC/BIM solids. The same representative floor repeats at every storey; no basement/podium/tower/roof-level variation is generated. The 3D massing remains a solid footprint extrusion, so courtyard/atrium voids are not cut through that solid.
5. Structural/FEM, geotechnical, foundation, MEP, energy, fire engineering and full BIM clash solvers remain outside this upgrade. Missing inputs are not fabricated.
6. DXF is legacy text DXF (AC1009/R12), not native DWG. Dimension annotations are line/text entities and are not associative AutoCAD dimension objects.
7. Actual CAD open/save in AutoCAD/BricsCAD, visual browser matrix, GitHub Pages deployment, real project calculations and independent professional design approval were not executed.
8. No honest engineering release can guarantee absolute zero defects. Test coverage reduces risk but does not replace project-specific engineering checking.

## Release status
`SOURCE QA PASS / CONCEPT-LEVEL / NOT FOR CONSTRUCTION`
No GitHub push or deployment was performed by this package creation process.
