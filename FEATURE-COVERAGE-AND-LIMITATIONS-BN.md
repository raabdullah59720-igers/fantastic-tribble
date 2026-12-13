# v184 Feature Coverage & Engineering Limits

## Implemented

- Mansion Studio/v172 room-area programme থেকে candidate room zoning.
- Deterministic constrained search over rectangular room candidates.
- Required adjacency: configured minimum shared-boundary length.
- Preferred adjacency: candidate scoring preference; guarantee নয় যদি অন্য hard constraints-এর সঙ্গে conflict হয়.
- Forbidden adjacency: pair-এর মধ্যে shared boundary নিষিদ্ধ.
- Entry room এবং SOUTH/NORTH/EAST/WEST entrance-side transform.
- Per-room minimum width/depth এবং exterior-side preference/contact.
- User-defined corridor planning width; corridor/passage/hallway নামযুক্ত room-এর ছোট plan dimension যাচাই.
- Connected shared-boundary spatial graph.
- Observed geometry constraint re-check; generated room boundaries-এর ক্ষেত্রে exterior wall thickness inset berücksichtigt.
- Explicit v172 DOOR opening-to-wall geometry থেকে আলাদা door connectivity graph.
- Stale model/geometry revision ও geometry fingerprint mismatch block.
- Existing geometry replace করার আগে explicit user opt-in; explicit opening থাকলে automatic replacement block.
- v172 Geometry Master validator integration.
- R2000/mm 2D floor adjacency DXF, native model-space DIMENSION entities, R2000/mm 3D 3DFACE open-surface zoning DXF.
- Room area, adjacency, door graph, constraint CSV; JSON verification; HTML report.
- Output Command Center-এর additive step `22.96`, আলাদা folder এবং path-collision protection.

## Explicit constraints

- Maximum 80 room per floor.
- Building footprint অবশ্যই 4-corner axis-aligned rectangle হতে হবে.
- Room optimizer rectangular shelf-packing heuristic; এটি global optimum guarantee করে না.
- Search candidate cap user-configurable 12–240; প্রতিটি ordering-এর জন্য কয়েকটি aspect variant পরীক্ষা হয়.
- Room target area-এর পরিমাণ floor-এর usable internal rectangular area অতিক্রম করতে পারবে না.
- Wall thickness, wall height ও aspect settings নির্দিষ্ট validation range-এর মধ্যে হতে হবে.
- Input area, coordinates এবং canonical model metre unit-এ হতে হবে.

## Not implemented / not claimed

- Irregular polygon, curved perimeter বা non-rectangular room partition optimization.
- Automatic door/window location বা construction details.
- Actual door-based routing unless explicit v172 door openings exist.
- Accessible route, fire egress, travel distance, occupant load বা building-code compliance.
- Daylight, ventilation, acoustic, privacy বা furniture/circulation optimization.
- Full architectural approval, permit drawing বা construction-ready floor plan.
- Native BIM/IFC solid object generation; 3D DXF হলো open `3DFACE` surface mesh.
- Paper-space layouts, CTB/STB plotting profile বা AutoCAD Desktop plot acceptance.
- Full 3D structural frame FEM, RCC/Steel final design, geotechnical foundation design, MEP/Fire calculations.

## Interpretation of status

- `SCHEMATIC`: generated from room-area programme and constraints; architect review needed.
- `OBSERVED GEOMETRIC ADJACENCY`: current polygons have shared boundaries; not door access.
- `DOOR GRAPH CONNECTIVITY CHECK PASS · GEOMETRIC ONLY`: explicit door-to-wall mappings form a geometric graph; still not egress/accessibility approval.
- `NOT VERIFIED · NO EXPLICIT DOOR OPENINGS`: no actual door-access claim.
- `HOLD`: required current input or verified source is missing.

## Output folder

`14-INTELLIGENT-ROOM-LAYOUT-v184/`

Typical contents: input template and area programme; per-floor adjacency plan; open 3D room-zone mesh; room/adjacency/door/constraint schedules; optimizer evidence (only if exact geometry fingerprint matches); verification JSON and HTML report.
