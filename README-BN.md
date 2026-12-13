# TERRAVEX v184 — Intelligent Room Layout & Adjacency Upgrade

**এটি v183-এর ওপর cumulative GitHub upgrade package।** `PATCH/`-এ v162–v183 dependency chain এবং নতুন v184 runtime আছে। ZIP-টি সরাসরি GitHub-এ archive হিসেবে upload করলে App update হবে না; Extract করে `PATCH/`-এর file-গুলো repository root-এ একই relative path-এ বসাতে হবে।

## এই Upgrade-এ কী যুক্ত হয়েছে

`Engineering Studio → Mansion Studio / Engineering Development`-এর ভেতরে নতুন internal subpanel:

**02C / INTELLIGENT ROOM LAYOUT & ADJACENCY · v184**

এটি Area Programme থেকে deterministic, constraint-aware rectangular room zoning তৈরি করে। User required / preferred / forbidden adjacency, entry room ও entrance side, minimum room width/depth, corridor planning width এবং connected spatial graph নির্ধারণ করতে পারবেন। Current geometry-তে observed adjacency ও explicit door-to-wall geometric graph আলাদাভাবে audit করা যায়।

Engineering Output Command Center-এর `doStep 22.96`-এ নতুন output supplement যুক্ত হয়েছে:

`14-INTELLIGENT-ROOM-LAYOUT-v184/`

এর মধ্যে constraint template, room area programme, floor adjacency plan DXF, 3D open-surface zoning DXF, room/adjacency/door/constraint schedules, verification JSON এবং HTML report থাকে। Geometry অনুপস্থিত বা stale হলে HOLD drawing ও gap register দেওয়া হয়।

## Install

1. Repository-এর backup নিন।
2. ZIP Extract করুন।
3. `PATCH/`-এর সব 29টি file একই relative path-এ repository root-এ কপি করুন। 23টি নতুন file ADD হবে এবং 6টি integration file REPLACE হবে। কোনো file DELETE করা হবে না।
4. একবারে commit/push করুন; GitHub Pages deploy হলে browser-এ hard refresh দিন। পুরোনো v162–v183 dependency file আলাদা করে delete করবেন না।
5. বাংলা বিস্তারিত নির্দেশনা `DOCS/INSTALL-BN.md`-এ আছে।

## QA

- v184-specific automated checks: 22 static integration + 48 behavior/geometry tests.
- Cumulative v183 regression: 186 automated checks.
- DXF parser round-trip: 52 files (50 cumulative fixtures + 2 v184 fixtures).
- সব generated v184 DXF AC1015/R2000, `$INSUNITS=4` (millimetres); 2D plan-এ native `DIMENSION`, 3D view-এ `3DFACE` open mesh.

`QA/run-qa-v184.sh` চালালে full reproducible test suite run হবে। Node.js, Python 3 এবং `ezdxf` প্রয়োজন।

## Engineering limits

- Automatic optimizer বর্তমানে axis-aligned rectangular building footprint ও rectangular room packing-এ সীমাবদ্ধ। Irregular/curved footprint-এর জন্য এই optimizer ব্যবহার করা যাবে না।
- Result হলো schematic spatial planning; architecture approval বা construction-ready floor plan নয়।
- Shared-boundary adjacency door access নয়। Door graph শুধু supplied v172 `DOOR` opening এবং matching wall geometry থেকে geometric connectivity পরীক্ষা করে; accessibility, fire egress, travel-distance বা code compliance অনুমোদন করে না। v184 কোনো door/window নিজে থেকে বানায় না।
- Corridor width হলো user-configured rectangular planning check; code-compliant clear width বা egress check নয়।
- DXF model-space output; paper-space plot setup, AutoCAD Desktop acceptance ও live GitHub Pages runtime acceptance এই QA-তে করা হয়নি।
- 90%+ overall engineering accuracy, code compliance বা construction approval দাবি করা হচ্ছে না।

**Drawing footer:** MADE BY ABDULLAH AL RAFI
