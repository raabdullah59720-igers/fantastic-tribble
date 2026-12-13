# TERRAVEX v185.0.0 — GitHub Installation Guide

## প্যাকেজ পরিচিতি

- Package: TERRAVEX CONSOLIDATED CONSTRUCTION DETAIL COORDINATION UPGRADE
- Version: 185.0.0
- Base source: `fantastic-tribble-main (26).zip`
- Previous cumulative patch: v184.0.0
- Repository patch files: 31 (25 ADD, 6 REPLACE, 0 DELETE)
- New output folder: `15-CONSTRUCTION-DETAIL-COORDINATION-v185/`
- New internal subpanel: `02D / CONSTRUCTION DETAIL COORDINATION`

এটি full application ZIP নয়। `PATCH/`-এ কেবল repository-তে যোগ/প্রতিস্থাপন করার developer files রয়েছে।

## Upload করার আগে

1. বর্তমান GitHub repository-এর একটি backup/branch তৈরি করো।
2. নিশ্চিত হও যে repository-তে v184 cumulative patch বা এর সমতুল্য v162–v184 dependencies আছে। এই v185 package-এ v184-এর cumulative PATCH files-ও রাখা হয়েছে।
3. GitHub repository-তে নিজের হাতে করা পরিবর্তন থাকলে REPLACE ফাইলগুলো সরাসরি overwrite না করে diff/merge করো।

## GitHub-এ প্রয়োগ

1. ZIP extract করো।
2. Extract করা `PATCH/` folder-এর ভেতরের সব file repository root-এ একই relative path বজায় রেখে upload করো।
3. `ADD` files নতুনভাবে যোগ হবে। `REPLACE` files একই নামের known integration files-এর updated cumulative copy।
4. `DOCS/` ও `QA/` repository root-এ upload করা বাধ্যতামূলক নয়; এগুলো developer documentation ও local verification-এর জন্য।
5. সব পরিবর্তন এক commit-এ push করো।
6. GitHub Pages deployment শেষ হলে browser-এ hard refresh করো। Service Worker cache v185-এ bump করা হয়েছে।

## নতুন panel ব্যবহার

1. Section 01-এ বর্তমান project calculate করো।
2. Mansion Studio / Engineering & Architecture Feasibility Studio-তে `02A / ARCHITECTURAL GEOMETRY MASTER` খুলে বর্তমান Section 01 revision-এর v172 JSON template তৈরি করো।
3. প্রকৃত Room Polygon, Wall Centreline/Thickness, Door/Window Opening, Stair, Lift ও Roof data দিয়ে v172 JSON পূরণ করে Validate করো।
4. একই Mansion Studio-তে `02D / CONSTRUCTION DETAIL COORDINATION` খুলে `Create detail JSON template` চাপো।
5. Structural Grid/Columns/Beams/Slabs/Shear Walls/Foundation, checked Rebar/BBS, Steel Connection references, MEP/Fire/Medical Gas XYZ routes, Egress, Survey Control, Parking/Landscape/Drainage data যোগ করো।
6. `Validate & apply to 3D monitor` চাপো। সফল হলে explicit detail wireframe `03 / LIVE 3D CONCEPT MASSING`-এ আলাদা overlay হিসেবে দেখা যাবে। বিদ্যমান Field Design Overlay অক্ষত থাকবে।
7. `ENGINEERING OUTPUT COMMAND CENTER` থেকে Output Pack Generate করো। v185 output `15-CONSTRUCTION-DETAIL-COORDINATION-v185/` folder-এ যোগ হবে।

## Input rules

- v172 geometry এবং v185 detail JSON-এর `modelRevision` অবশ্যই বর্তমান Section 01 revision-এর সঙ্গে মিলতে হবে।
- সব model coordinates ও dimensions metres-এ দিতে হবে; DXF export millimetres / `$INSUNITS=4` ব্যবহার করে।
- MEP/Fire/Medical Gas routes-এ XYZ points, size এবং source reference দিতে হবে।
- Analysis results, egress routes, survey control ও design-derived schedules-এর source reference দিতে হবে।
- Area programme একা room geometry নয়। Missing dimensions/coordinates অনুমান করে construction geometry তৈরি হয় না।
- Input অসম্পূর্ণ হলে সংশ্লিষ্ট output `HOLD` হবে।

## Rollback

1. GitHub-এ v185 commit revert করো অথবা আগের backup branch restore করো।
2. v185-এর দুইটি নতুন runtime file সরালে নতুন panel বন্ধ হবে; তবে সম্পূর্ণ rollback-এর জন্য `PATCH-MANIFEST-v185.json`-এর 6টি REPLACE file-ও আগের backup থেকে restore করতে হবে।
3. পুরোনো output artifacts মুছতে হবে না; v185 আলাদা output folder ব্যবহার করে।

## Package safety

- No DELETE operations.
- Existing output path collision হলে artifact skip করে gap register-এ লিখবে; overwrite করবে না।
- 31 repository patch files; 99-file repository patch constraint-এর মধ্যে।
- SHA-256 checksums `SHA256SUMS.txt`-এ রয়েছে।
