# Devil's Advocate Review — v183

1. **Area packing is not architectural design.** It places rectangular zones to satisfy target areas on rectangular footprints. It does not optimize adjacency, circulation, furniture, accessibility, daylight, ventilation, egress, fire separation or building code. Keep its output schematic.
2. **Imported DXF coordinate alignment is a high-risk assumption.** `$INSUNITS` gives scale, not a survey datum or rotation. The operator must confirm the Section 01 local XY basis; survey/UTM data needs a controlled transform outside this importer.
3. **R12 and LWPOLYLINE support is intentionally narrow.** Bulges/arcs, 3D polylines, meshes and non-planar data are rejected, not approximated. If a source plan relies on arcs or complex blocks, use a properly exported 2D room-boundary DXF or authored JSON.
4. **Wall centre lines are not wall topology/assemblies.** The package does not infer masonry layers, fire rating, insulation, lintel design, wall junction construction or structural load-bearing status.
5. **3D axial truss is not 3D building FEM.** It cannot represent beam/column bending, shear, torsion, slabs, diaphragms, P-Delta, buckling or dynamic/seismic response. It must not be used as a substitute for a commercial or independently validated building solver.
6. **No fabricated discipline details.** RCC/steel, geotechnical, reinforcement, MEP, Fire and semantic BIM remain limited/HOLD when required calculation evidence is absent.
7. **DXF acceptance is partial.** The synthetic DXF set passes ezdxf parsing, audit, save and reopen. AutoCAD Desktop plotting, paper-space layouts, lineweight visual review and printer/PDF acceptance are not completed.
8. **Runtime acceptance is not complete.** Static integration and Node/browser-independent tests pass; live GitHub Pages browser session, actual user interaction, service-worker update in a deployed site and all monitors cannot be claimed tested here.
9. **No source destruction.** The package replaces six cumulative integration files, adds 21 files, declares zero deletes, preserves old output folders and collision-checks new artifact paths. Always back up local custom changes first.
