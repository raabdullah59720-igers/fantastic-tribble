# TERRAVEX — Consolidated Architectural Geometry Master Upgrade v172.0.0

এই package-টি v171.0.0 cumulative upgrade-এর ওপর ভিত্তি করে তৈরি। এতে v162–v171-এর পূর্ববর্তী dependencies-সহ v172 Architectural Geometry Master যুক্ত আছে।

## কী যুক্ত হয়েছে

- Engineering & Architecture Feasibility Studio → Mansion Studio-এর মধ্যে `02A / ARCHITECTURAL GEOMETRY MASTER` internal subpanel।
- Current Section 01 canonical model থেকে revision-matched JSON template।
- Explicit room polygons, wall centre-lines/thickness/heights, door/window openings, stair, lift, slab thickness reference এবং roof/drain geometry validation।
- Engineering Output Command Center-এর স্বাভাবিক package generation-এ `12-ARCHITECTURAL-GEOMETRY-v172/` নামে আলাদা additive output folder।
- AC1015 / AutoCAD R2000 DXF, millimetre units, model-space native DIMENSION entities where geometry supports dimensions, schedules, validation and gap register।
- Service Worker cache integration।

## গুরুত্বপূর্ণ ব্যবহারপদ্ধতি

1. GitHub-এ PATCH folder-এর ফাইলগুলো একই relative path-এ বসান।
2. App deploy হওয়ার পর Section 01 calculate করুন।
3. Engineering & Architecture Feasibility Studio / Mansion Studio-তে `02A / ARCHITECTURAL GEOMETRY MASTER` খুলুন।
4. `Create current-model JSON template` চাপুন এবং JSON download করুন।
5. প্রকৃত মাপ/স্থানাঙ্কসহ room polygon, wall, opening, stair, lift, slab thickness ও roof data পূরণ করুন। Coordinates অবশ্যই Section 01 local XY metre system-এ হবে; `modelRevision` ও footprint অপরিবর্তিত রাখতে হবে।
6. JSON import করে `Validate geometry` চালান।
7. Engineering Output Command Center থেকে output generate করুন।
8. ZIP-এ `12-ARCHITECTURAL-GEOMETRY-v172/` folder দেখুন।

শুধু template তৈরি বা area programme থাকা অবস্থায় প্রকৃত room layout বানানো হবে না; HOLD DXF এবং input/gap schedule তৈরি হবে।

## সংরক্ষণ ও overwrite policy

- 0 file DELETE।
- পুরোনো v162–v171 dependency files PATCH-এ রাখা হয়েছে।
- 6টি বিদ্যমান integration file REPLACE; 19টি file ADD।
- নতুন generated output কেবল `12-ARCHITECTURAL-GEOMETRY-v172/`-এ যায়।
- কোনো output path আগে থাকলে সেটি overwrite না করে collision gap লেখা হয়।

## সীমাবদ্ধতা

এই module architectural geometry authoring ও CAD generation layer; এটি building-code approval, structural solver, MEP/fire solver, vendor lift approval, survey certification বা construction approval নয়। Stairs/lifts/roof/slab drawings are preliminary geometric studies. 3D wall output is an open 3DFACE surface mesh, not a closed solid or BIM model. AutoCAD Desktop plotting acceptance was not performed in this package build.
