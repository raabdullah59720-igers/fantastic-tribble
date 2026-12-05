# QA Report — TERRAVEX v129 Interior Room Geometry

## Scope

`03 / LIVE 3D CONCEPT MASSING`-এ Mansion Studio room programme-কে live 3D geometry-তে যুক্ত করা এবং main 3D / all-floor 2D DXF exports-এ room zones, labels ও interior partitions যুক্ত করা। Existing solver algorithms পরিবর্তন করা হয়নি।

## Root cause addressed

1. Live 3D `advanced-workbench.js` model builder floor-wise room schedule ব্যবহার করছিল না; তাই exterior massing-এর বাইরে room partitions/room zone meshes তৈরি হচ্ছিল না।
2. Main 3D এবং 2D DXF exporters room names/areas schedule text হিসেবে দিত, কিন্তু room-zone polylines এবং partition geometry অন্তর্ভুক্ত করত না।
3. Recursive room treemap splits-এর কিছু partition endpoints footprint edge-এর মধ্যে (parent-cell bounds-এ) শেষ হয়। পুরোনো segment clipping শুধু footprint boundary intersections নিলে কিছু interior partition বাদ পড়ত। v129 shared bounded segment calculation দিয়ে এটির সমাধান করেছে।

## Implemented

- Fresh Mansion Studio report ও current Section 01 model/footprint check।
- একই source `partitionSegments` live 3D, 2D DXF ও 3D DXF-এ ব্যবহার।
- 3D WebGL model mesh/line arrays-এ room-zone overlays ও translucent interior wall panels যোগ।
- 2.5D fallback-এ partition outlines এবং room labels।
- Existing individual-floor, construction-sequence, exploded-floor modes-এ floor programme geometry অন্তর্ভুক্ত।
- 3D DXF: `Fxx_ROOM_ZONE`, `Fxx_ROOM_LABEL`, `Fxx_ROOM_WALL`, `Fxx_ROOM_PARTITION` layers; 3DFACE wall panels।
- 2D DXF: room-zone polylines, room label TEXT এবং partition LINE entities।
- Live room legend: selected floor-এর room names, area, partition count, wall display height/thickness ও area closure।
- Stale schedule, missing room areas, footprint mismatch, internal voids এবং area mismatch-এ fail-closed HOLD।

## Executed tests

`node QA/test-v129-interior-room-geometry.cjs`

**9/9 PASS**

- Rectangle footprint: 4 room zones, 3 partition segments, 2D/3D DXF records
- Concave L footprint: area closure and partition geometry
- Triangle footprint: area closure and partition geometry
- Pentagon footprint: area closure and partition geometry
- Multi-storey 3D DXF: two floors, 8 room labels, 24 3DFACE room-wall entities, partition edge records
- Stale floor schedule: room geometry safely held
- Internal courtyard/void: room geometry safely held
- Live 3D renderer static integration: room meshes, floor modes, and DXF routing
- UI mount and cache-busting references

Additional checks:

- `node --check advanced-workbench.js` — PASS
- `node --check building-floor-coordination-v111.js` — PASS
- `node --check live3d-interior-room-geometry-v129.js` — PASS
- HTML duplicate IDs — 0
- HTML referenced local resource audit — existing baseline has two unresolved legacy v113 accuracy-core references; these are not introduced by v129. Other non-file URLs / legal links are not runtime assets.
- Service-worker required shell assets — 142/142 present
- Preservation comparison against v128 assembled baseline — exactly 4 existing files changed (`index.html`, `sw.js`, `advanced-workbench.js`, `building-floor-coordination-v111.js`); 2 v129 assets added; no existing files deleted. `app.js`, architecture-form-studio, structural, RCC, steel, geotechnical, BIM, CAD, TABGES and other solver files remain byte-identical.
- ZIP integrity — PASS

## Not tested / limitations

- Real Chrome/Edge visual playback and WebGL interaction were not executed in this runtime.
- AutoCAD / Autodesk desktop application open-and-inspect test was not executed. DXF entity structure was programmatically parsed; target format uses standard DXF R12 entities.
- Revit-native BIM walls, doors and windows are not created.
- Room input currently carries names and areas, not approved per-room XY polygons. Generated room arrangement is area-balanced schematic zoning, not architectural wall coordinates.
- Door/window openings are omitted without explicit coordinates.
- Internal courtyard / atrium voids remain HOLD until hole-aware room partitioning is implemented.
- Room partition height (up to 2.7 m or 88% of floor-to-floor height) and 0.10 m display thickness are visualization defaults, not construction specifications.
- This upgrade is not a structural, fire, code-compliance or construction approval workflow.

## Result

Source-level integration and dynamic fixture/export checks pass. Live browser / Autodesk desktop acceptance remains pending and must be completed on the user's deployed app and target CAD software.
