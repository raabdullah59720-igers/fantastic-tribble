# v183 Feature Coverage & Engineering Limitations

## Implemented in this cumulative package

### A. Parametric room-area zoning
- Current Section 01 canonical model এবং exact footprint/revision-এ operate করে।
- Axis-aligned four-corner rectangular footprint only।
- Mansion Studio-র fresh room-area programme থেকে rectangular shelf packing; target area ও room polygon area reconcile করে।
- Exterior/interior wall centreline, explicit thickness এবং user-entered wall height তৈরি করে।
- Residual space unassigned থাকে; programme sum/room layout mismatch হলে operation block হয়।
- Output `SCHEMATIC`; room adjacency, circulation, door/window, fire egress, daylight, ventilation, accessibility বা code requirement solve করে না।

### B. ASCII DXF room geometry import
- Closed ROOM/SPACE/ZONE LWPOLYLINE এবং classic R12 POLYLINE/VERTEX/SEQEND import করে।
- WALL layer-এর LINE entity optional wall centreline হিসেবে নেয়।
- `$INSUNITS` বাধ্যতামূলক; codes 1,2,4,5,6 supported। Unit guess করা হয় না।
- 10 MB file limit; recognised entity count ও polyline vertex limits রয়েছে।
- User confirmation লাগে যে source XY origin/orientation Section 01 local XY-এর সঙ্গে একই। এটি survey CRS conversion নয়।
- Non-zero Z/elevation, 3D polyline, polygon mesh, polyface, bulge/curve এবং open/non-room polygons reject/ignore হয়। Curves arc থেকে approximate করা হয় না।
- Room/wall geometry v172 validator দিয়ে footprint, model revision, floor, unit ও geometric constraints-এ যাচাই হয়।

### C. Additive geometry protection
- Current v172 imported geometry না থাকলে current revision-matched geometry fallback হয়।
- Existing floor geometry explicit `replaceExisting=true` ছাড়া replace করা যায় না।
- DXF import-এ target floor replace করলে অন্য floor-এর geometry clone থেকে preserve হয়।
- Auto-layout/import source model revision ও footprint mismatch হলে fail closed করে।

### D. Limited 3D axial truss analysis
- Linear, small-displacement, pin-jointed axial truss; 3 translation DOF per node।
- Node/member count and unit schema validation, duplicate ID/endpoint/connectivity/stale revision checks, singular matrix rejection।
- Displacements, support reactions, member axial force/stress এবং global force equilibrium residual calculates।
- DXF/CSV/JSON evidence দেয়। Status শুধু `RESPONSE CHECKS PASS · 3D AXIAL TRUSS ONLY`।

## Existing capability carried forward

- v171 CAD master R2000 writer, native model-space dimensions in supported existing drawings।
- v172 room/wall/opening/stair/lift/roof geometric authoring and DXF output।
- v164 load-combination envelope, v165 detailed structural 2D output, v166 traceable CAD evidence, v169/v170/v171 unified CAD supplements, v172 Architectural Geometry and v168 Storm-to-Fusion dependencies carried in the cumulative patch.

## Not implemented / limited / HOLD

| Discipline | Current actual status | Not to infer |
|---|---|---|
| Full 3D building structural FEM | NOT IMPLEMENTED; separate axial-only truss exists | Beam-column bending, shear, torsion, slab/wall FEM, P-Delta, buckling, modal or seismic approval |
| 2D frame solver | Existing planar first-order linear frame only | Full 3D building behaviour |
| RCC | Existing selected v98 checks | Complete BNBC/ACI design, all limit states, reinforcement design approval |
| Steel | Existing selected v97 checks | Complete stability, connection, weld/bolt and all code checks |
| Geotechnical | Existing preliminary input-dependent v99 checks | Soil strength/capacity without investigation, SPT/CPT interpretation or site evidence |
| Reinforcement/BBS | Existing user-entered takeoff | Automatically designed rebar unless valid design demand is supplied |
| HVAC / Electrical / Plumbing / Fire | HOLD; no complete solver exposed | Sizing, hydraulic/electrical compliance or life-safety approval |
| BIM / IFC | Limited AABB clash screening only | Semantic IFC authoring, round-trip or discipline-aware coordination |
| CAD | R2000 model-space output | Paper-space layouts, plot styles or AutoCAD Desktop acceptance |
| Automatic room layout | Schematic rectangular zone placement | Architect-approved layout, room adjacency, egress or usable-space optimization |

## Accuracy statements

Automated test pass rate and DXF parser success are software quality evidence only. They are not an engineering accuracy percentage. This package does not claim 90%+ overall engineering accuracy, code compliance, survey accuracy, construction suitability or professional approval. Qualified discipline review remains necessary.
