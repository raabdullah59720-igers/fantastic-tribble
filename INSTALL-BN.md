# v172 Installation Guide (বাংলা)

## Base / compatibility

- এই ZIP হলো cumulative upgrade; এটি v171.0.0 source integration-এর পরবর্তী version।
- এতে পূর্ববর্তী v162–v171 dependencies PATCH folder-এর মধ্যে অন্তর্ভুক্ত।
- PATCH-এ 25টি repository file: 19 ADD, 6 REPLACE, 0 DELETE।

## Install

1. GitHub repository-এর বর্তমান branch/commit backup করুন।
2. ZIP extract করুন।
3. Extracted `PATCH/` folder-এর সব file-এর relative path অক্ষুণ্ণ রেখে repository root-এ copy/upload করুন।
4. Existing file overwrite prompt এলে PATCH-MANIFEST-v172.json অনুযায়ী শুধু REPLACE status-এর 6টি file replace করুন; ADD status-এর 19টি file add করুন।
5. এক commit-এ push করুন।
6. GitHub Pages deployment complete হলে hard refresh করুন। Service Worker update না হলে site data/cache clear করে reload করুন।

## নতুন panel কোথায়

`Engineering & Architecture Feasibility Studio` → Mansion Studio-এর ভিতরে `02A / ARCHITECTURAL GEOMETRY MASTER`। এটি নতুন top-level panel নয়।

## প্রকৃত geometry input workflow

1. Section 01 calculate করুন।
2. নতুন subpanel থেকে current-model JSON template তৈরি/download করুন।
3. JSON-এ প্রতিটি floor-এর room polygon, wall centre-line/thickness/height/base elevation, opening wall reference/offset/size/sill, stair geometry, lift shaft/car/door geometry, slab thickness এবং roof outline/slope/drain input দিন।
4. Coordinates মিটারে, Section 01 local XY-তে দিতে হবে। `project.modelRevision` এবং `footprint` পরিবর্তন করবেন না। নতুন model revision/footprint হলে fresh template তৈরি করুন।
5. JSON import করে Validate Geometry চালান। `GEOMETRY CHECKS PASS · REVIEW REQUIRED` হলে valid geometry retained হয়।
6. Engineering Output Command Center-এ output generate করুন।
7. Downloaded ZIP-এ `12-ARCHITECTURAL-GEOMETRY-v172/` folder থাকবে।

## Output contents

- A-101 floor plans with rooms/walls/openings
- A-301 exterior wall elevations
- A-401 wall sections
- A-411 slab-thickness reference sections / HOLD
- A-511 stair plan + A-512 developed stair profile / HOLD
- A-601 lift shaft/car/door layout / HOLD
- A-701 roof plan / HOLD
- A-801 open 3DFACE wall surface mesh / HOLD
- room/wall/opening/stair/lift/slab/roof schedules
- geometry validation JSON, source input snapshot, gap register, summary, SHA-256 manifest/checksum (when secure-context hash API is available)

## Non-overwrite behaviour

- নতুন generated artifacts শুধু নতুন `12-ARCHITECTURAL-GEOMETRY-v172/` folder-এ থাকে।
- আগে থেকেই একই output path থাকলে পুরোনো file রাখা হয়; নতুন file skip করে gap register-এ collision লেখা হয়।
- `Clear imported model` শুধু v172 imported geometry state clear করে; Section 01 model ও পুরোনো output file পরিবর্তন করে না।
- ZIP install-এর আগে backup রাখুন। Integration source-এ 6টি REPLACE file আছে; এগুলো additive output policy মেনে existing features preserve করার জন্য merge করা সংস্করণ।

## QA

Node.js এবং Python 3 প্রয়োজন। DXF round-trip test-এর জন্য `python -m pip install ezdxf==1.4.4` চালান। এরপর `QA/run-qa-v172.sh` execute করুন। Browser runtime, GitHub Pages deployment এবং AutoCAD Desktop plot/open acceptance আলাদাভাবে পরীক্ষা করতে হবে।
