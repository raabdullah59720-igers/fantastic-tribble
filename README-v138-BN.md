# TERRAVEX APEX v138 — Engineering Output Command Center

**Release:** v138.0.0  
**Package type:** Upgrade-only patch  
**Source baseline audited:** `fantastic-tribble-main (20).zip`  
**Integration baseline:** current v137.1 `index.html` / `sw.js` with the v134–v137.1 runtime overlays already installed.

## উদ্দেশ্য

Engineering Section থেকে Standard ও Advanced output এক জায়গায় তৈরি করা, একই Project Model Revision-এর সব available evidence সংগ্রহ করা এবং output ZIP assembly-র সময় UI-কে যতটা সম্ভব responsive রাখা। এটি নতুন solver নয়; বিদ্যমান Engineering Studio, Floor Coordination, Design Catalog, Automation Review, Reinforcement এবং Solver APIs-কে orchestrate করে।

## Standard Output ZIP

বর্তমান Section 01 model থেকে যে outputs বাস্তবে পাওয়া যায় সেগুলো সংগ্রহ করে:

- Section 01 2D Plan DXF (R12 / metre)
- Section 01 3D Concept Massing DXF (R12 / metre)
- Model-derived SVG plan
- Section 01 Engineering HTML report ও report JSON
- Project dimension / level schedule CSV
- Non-structural finish allowance CSV
- সর্বশেষ saved Engineering review (যদি থাকে)
- Project Model, Project Identity, Output Manifest, README এবং Output Gap Register

Mock integration test-এ ১৪টি primary artifacts পাওয়া গেছে; manifest ও open-first README-সহ ZIP-এ মোট ১৬টি file হয়। Actual project অনুযায়ী available output-এর সংখ্যা কম-বেশি হবে।

## Advanced Output ZIP

Standard-এর সঙ্গে বিদ্যমান module থেকে পাওয়া গেলে আরও যুক্ত হয়:

- Room-aware all-floor plan ও 3D coordination DXF
- Room geometry bundle
- Committed Design Catalog composition, view SVG এবং component register
- Automatic Engineering model/report/foundation/workflow snapshots
- Reinforcement package, BBS, detail report/SVG এবং linked 2D/3D DXF
- Solver job status, Project Workspace evidence ও discipline input requirements

Mock integration test-এ ৩৪টি primary artifacts পাওয়া গেছে; manifest ও open-first README-সহ ZIP-এ মোট ৩৬টি file হয়। কোনো API/data না থাকলে সেটি তৈরি করে দেখানো হয় না; Output Gap Register-এ missing / blocked / review-required হিসাবে দেখানো হয়।

## গতি ও consistency ব্যবস্থা

1. শুরুতে একবার Section 01 Model ও fingerprint capture করা হয়।
2. Output builders ধাপে ধাপে চালানো হয়; বড় legacy builder call-গুলোর মাঝখানে browser event loop-কে yield করা হয়, যাতে progress/status update দেখা যায়।
3. বর্তমান saved Engineering audit snapshot পড়া হয়; output package তৈরি করতে solver বা analysis নিজে থেকে rerun করা হয় না।
4. ZIP এবং CRC assembly Web Worker-এ হয়; Worker unavailable হলে asynchronous CRC fallback ব্যবহৃত হয়।
5. একই page session-এ একই fingerprint ও একই mode-এর output থাকলে in-memory cached ZIP আবার ব্যবহার করা হয়।
6. Model, form input, catalog choice, solver revision, saved audit, reinforcement link বা floor-coordination revision বদলালে cache invalidation হয়।
7. Output তৈরির শেষে fingerprint আবার পরীক্ষা হয়; generation চলাকালে Project বদলে গেলে mixed-revision ZIP বাতিল করা হয়।
8. Low-memory desktop ব্যবহারের কথা মাথায় রেখে প্রতিটি artifact-এর সীমা ২৪ MB এবং মোট ZIP-এর সীমা ৮০ MB রাখা হয়েছে। বড় output আলাদা করে export করতে হবে।

## Installation-এর সংক্ষিপ্ত রূপ

- Repository root-এ `index.html` ও `sw.js` replace করুন।
- নতুন তিন runtime file (`engineering-output-command-center-v138.js`, `.css`, `engineering-output-zip-worker-v138.js`) একই root-এ add করুন।
- v134, v135, v136, v137.1 এবং মূল app-এর existing files মুছবেন না।
- সম্পূর্ণ নির্দেশনা `INSTALL-UPGRADE-v138-BN.md`-এ আছে।

## সতর্কতা ও সীমা

- Existing CAD/report APIs এখনও synchronous JavaScript function। v138 এগুলোকে একটির পর একটি stage করে এবং মাঝখানে UI yield করে; একটি legacy builder নিজে কয়েক সেকেন্ড সময় নিলে সেই নির্দিষ্ট call চলাকালে main thread সাময়িক ব্যস্ত থাকতে পারে। CAD generation পুরোপুরি worker-এ স্থানান্তর করা হয়নি।
- ZIP Worker uncompressed / stored ZIP তৈরি করে, যাতে compression CPU cost না থাকে; তাই ZIP size compressed archive-এর চেয়ে বড় হতে পারে।
- Same-revision cache শুধু বর্তমান page session-এ থাকে; browser refresh করলে cache হারায়।
- Advanced pack বিদ্যমান solver / analysis rerun করে না। সর্বশেষ calculation চাইলে সংশ্লিষ্ট Engineering module-এ আগে calculation/review চালাতে হবে।
- DXF header/EOF, SVG root, HTML wrapper, JSON/CSV structure check করা হয়; AutoCAD/Revit native round-trip, geometry accuracy, drawing dimensioning, load analysis বা code compliance certify করা হয় না।
- এটি AFC / approved-for-construction package নয়। Structural, geotechnical, MEP, fire, survey, temporary works, BOQ, clash resolution ও authority approval-এর ঘাটতি Output Gap Register-এ থাকবে।

বিস্তারিত review: `DEVILS-ADVOCATE-REPORT-v138-BN.md`।  
পরীক্ষার ফল: `QA-REPORT-v138-BN.md`।  
Rollback: `ROLLBACK-v138-BN.md`।
