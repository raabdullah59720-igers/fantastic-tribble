# TERRAVEX APEX v125 — Installation Guide (বাংলা)

## এই patch কী করে

এই upgrade বিদ্যমান Engineering Studio-র মধ্যে একটি shared background card/service যোগ করে: **UNIVERSAL ENGINEERING INPUT, INTELLIGENCE & VERIFICATION CORE**। এটি নতুন navigation panel নয় এবং বিদ্যমান TABGES, Structural, RCC, Steel, Geotechnical, MEP, BIM, CAD, BOQ বা v112 Engineering Intelligence Core-কে replace করে না।

## Compatibility baseline

এই patch অবশ্যই তোমার ধারাবাহিক v124 application-এর ওপর প্রয়োগ করতে হবে:

`fantastic-tribble-main (17).zip` → v119 → v120 → v121 → v122 → v123 → v124 → **v125**

v119–v124-এর আগের patch stack install না থাকলে শুধু v125 বসিয়ে compatibility নিশ্চিত হবে না।

## Install steps

1. GitHub repository-র বর্তমান `index.html` ও `sw.js` আলাদা backup/branch-এ রাখো।
2. এই ZIP extract করো। ZIP-এর root-level files repository root-এ বসাও; `QA/` ফোল্ডার তার একই path-এ রাখো।
3. নিচের দুটি existing file **Replace** করো:
   - `index.html`
   - `sw.js`
4. নিচের তিনটি নতুন runtime asset **Add** করো:
   - `terravex-universal-engineering-core-v125.js`
   - `terravex-universal-engineering-core-v125.css`
   - `engineering-source-registry-v125.json`
5. `QA/` ফোল্ডারের tests repository-তে রাখতে পারো; এগুলো app runtime-এর অংশ নয়।
6. GitHub Pages deploy হলে browser-এ app reload করো। পুরোনো service-worker cache থাকলে প্রথম reload-এর পর আরেকবার hard refresh করো।
7. Engineering Studio খুলে `UNIVERSAL ENGINEERING INPUT, INTELLIGENCE & VERIFICATION CORE` card দেখো। এটি `Engineering Studio`-র মধ্যে থাকবে; নতুন sidebar panel হবে না।

## এই patch-এ যা পরিবর্তন হয় না

- `app.js` এই v125 patch-এ replace করা হয় না।
- Existing structural/RCC/steel/geotechnical solver source files replace করা হয় না।
- TABGES, Engineering Workspace, APEX workspaces, MEP/Fire, BIM, Site Plotting এবং Fusion Chamber-এর runtime modules replace করা হয় না।
- RUN ALL workflow বা existing navigation সরানো হয় না।

## First-time setup

1. Project Management থেকে একটি Project ID select/register করো।
2. Engineering Studio-র v125 card খুলে Project Design Basis-এ jurisdiction, governing code, discipline-specific codes, units, local amendments এবং coordinate metadata রেকর্ড করো।
3. প্রতিটি discipline-এর জন্য সঠিক code edition/authority adoption engineer দিয়ে নিশ্চিত করো।
4. Material properties-এর সঙ্গে exact source বা material test/evidence reference দাও।
5. Survey, borehole, SPT/CPT, laboratory, approved drawing ও অন্যান্য project evidence reference রেজিস্টার করো।
6. সংশ্লিষ্ট discipline বেছে `RUN INPUT PREFLIGHT` চালাও।
7. `RUN CORE SANITY TESTS` হলো unit/equilibrium/geometry sanity suite; এটি কোনো full engineering solver validation নয়।

## Data/storage সতর্কতা

এই release-এর Project Basis, evidence metadata, material records, audit log ও analysis records browser-এর IndexedDB-তে local-only সংরক্ষিত হয়; IndexedDB unavailable হলে সীমিত LocalStorage fallback চেষ্টা করা হয়। এটি server database, account-level access control, encrypted cloud backup বা multi-device sync নয়। Browser profile/device বদলালে data স্বয়ংক্রিয়ভাবে যাবে না। প্রয়োজনীয় report export/backup করো।

## Code/source সতর্কতা

Source Registry-তে authoritative publisher/government source-এর bibliographic metadata ও official link আছে; copyrighted code/standard-এর সম্পূর্ণ text embed করা হয়নি। Publisher-এর latest edition project jurisdiction-এ automatically adopted হয় না। Code clause, amendment, National Annex এবং AHJ adoption project engineer-কে যাচাই করতে হবে।

## Release limitation

v125 preflight source/units/input completeness ও project basis readiness পরীক্ষা করে। এটি পুরোনো discipline solver-কে নতুন করে validate করে না; নিজে থেকে 3D FEM, পূর্ণ RCC/Steel design, site-specific geotechnical design, MEP hydraulic/electrical design বা BIM clash certification তৈরি করে না। কোনো result স্বয়ংক্রিয়ভাবে construction-approved হয় না।
