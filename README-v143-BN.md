# TERRAVEX APEX v143 — One-Click Field Delivery & Master CAD

এই upgrade package-এ v142-এর cumulative geometry/Section 01 reliability fixes এবং v143-এর one-click field package একসঙ্গে আছে। Source baseline: `fantastic-tribble-main (21).zip`। সম্পূর্ণ app ZIP নয়; শুধু প্রয়োজনীয় replacement/addition files দেওয়া হয়েছে।

## v143-এর মূল পরিবর্তন
- Section 01-এর একাধিক সাধারণ 2D plan / 3D massing DXF download control-এর বদলে `DOWNLOAD COMPLETE FIELD PACKAGE · MASTER CAD + FULL AVAILABLE ANALYSIS` নামে একটি primary download action।
- একটিমাত্র primary R12 DXF-এ 2D plan বামে এবং 3D massing ডানে, পৃথক `P2D_` ও `M3D_` layer family-তে।
- File format: ASCII DXF AC1009/R12, metre unit `$INSUNITS=6`, bounded extents, initial top viewport, `LINE` / `POLYLINE` / `TEXT` / `3DFACE` entity।
- Repeated 3D floor-grid overlay line master drawing থেকে বাদ, যাতে drawing দ্রুত load হয়; 2D plan grid এবং full source-derived analysis/snapshots package-এ থাকে।
- Field ZIP-এ available Section 01 model, report, schedule, design catalogue, floor coordination, reinforcement/BBS, solver/workspace/discipline evidence এবং specialist CAD APIs থেকে যা পাওয়া যায় তা যোগ হয়। Missing/unverified outputs `OUTPUT-GAP-REGISTER.csv`-এ reason/action-সহ দেখানো হয়।
- Download filename ও ZIP-এর ভেতরের root folder unique fingerprint + timestamp + sequence ব্যবহার করে। App কোনো existing project file বা browser storage-এ output লিখে overwrite করে না।

## Autodesk ব্যবহার
- Desktop AutoCAD: ZIP extract করে `01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf` open করুন; `ZOOM` → `EXTENTS`; 3D দেখতে SW Isometric / `3DORBIT`।
- Autodesk Viewer: DXF browser viewing supported।
- AutoCAD Web: Autodesk-এর 14 April 2026 help অনুযায়ী DXF view-only; edit করতে desktop AutoCAD-এ DXF open করে `SAVEAS` → DWG করতে হবে। এই patch proprietary DWG generate করে না।

## Install
1. Current repository-এর backup/branch নিন।
2. `PATCH/`-এর 9টি file repository root-এ copy করুন; একই নামের file replace করুন।
3. Existing v138 ZIP worker/CSS এবং অন্য engineering modules delete করবেন না।
4. Commit/publish করুন; তারপর browser-এ `Ctrl + Shift + R`।
5. Engineering Output Command Center থেকে একটিমাত্র Complete Field Package download করুন।

## Safety boundary
DXF parser pass মানে native AutoCAD/Revit GUI round-trip, engineering adequacy বা construction approval pass নয়। 3D massing হলো faceted `3DFACE` shell, ACIS solid/BIM/IFC নয়। Existing solver jobs silently rerun হয় না। Field use-এর আগে dimension, datum, survey, soil, structural, MEP, fire, BOQ, code এবং responsible professional approval আলাদাভাবে যাচাই করতে হবে।
