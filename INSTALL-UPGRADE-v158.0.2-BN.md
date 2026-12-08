# TERRAVEX v158.0.2 — Installation Guide (বাংলা)

## 1. এই patch কোন source-এর জন্য

এই incremental upgrade তৈরি করা হয়েছে ব্যবহারকারীর সরবরাহ করা `fantastic-tribble-main (25).zip` source-এর ওপর। অন্য release বা আলাদা modified source tree-তে প্রয়োগ করার আগে file-diff মিলিয়ে নিতে হবে।

## 2. কীভাবে upload করবে

1. GitHub repository-তে বর্তমান source-এর backup/commit তৈরি করো।
2. এই ZIP extract করো।
3. extract করা `PATCH/` folder-এর ভিতরের পাঁচটি application file repository root-এ copy করো। `PATCH/` folder-টিকে repository-র মধ্যে আলাদা subfolder হিসেবে upload করবে না।
4. একই নামের চারটি existing file replace হবে; একটি নতুন JS file add হবে।
5. `PATCH/QA/`-তে থাকা তিনটি test script চাইলে repository-তে `QA/` folder-এ রাখো; এগুলো runtime app dependency নয়।
6. GitHub Pages/hosting deploy শেষ হলে browser-এ hard reload করো। PWA ব্যবহার করলে updated service worker/cache activate হয়েছে কি না নিশ্চিত করো।

### Application files

| Action | File |
|---|---|
| NEW | `engineering-field-construction-sheets-v158.js` |
| REPLACE | `index.html` |
| REPLACE | `sw.js` |
| REPLACE | `field-design-input-bridge-v149.js` |
| REPLACE | `engineering-output-command-center-v143.js` |

## 3. Test চালানো

App root থেকে:

```bash
node --check engineering-field-construction-sheets-v158.js
node --check field-design-input-bridge-v149.js
node --check engineering-output-command-center-v143.js
node --check sw.js
```

Bridge/sheet fixture test চালাতে:

```bash
node PATCH/QA/test-field-construction-sheets-v158.cjs
TVX_ROOT="$PWD" node PATCH/QA/test-field-design-input-bridge-v158.cjs
```

Full virtual-runtime export test চালাতে:

```bash
TVX_ROOT="$PWD" TVX_OUT_DIR="$PWD/qa-output" node PATCH/QA/test-field-package-runtime-v158.cjs
```

Windows PowerShell-এ environment variable set করার syntax আলাদা; test না চালালেও production patch কাজ করার জন্য test files প্রয়োজন নেই।

## 4. App-এ output কোথায় পাবে

আগের **Complete Field Package** action-ই ব্যবহার করবে। নতুন panel তৈরি হয়নি। ZIP-এর মধ্যে মূল model DXF-এর পাশাপাশি নিচের companion files থাকবে:

- `01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf`
- `02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf`
- `02-FIELD-SHEETS/FIELD-ENGINEERING-SHEETS-INDEX-v158.json`
- `03-SCHEDULES/RELATIVE-FLOOR-LEVEL-SCHEDULE-v158.csv`

মূল model DXF metre units-এ এবং Field Sheets DXF millimetre units-এ। আলাদা ফাইল হিসেবে খুলবে; একটিকে অন্যটির ওপর insert করার আগে units মিলিয়ে নেবে।

## 5. Rollback

সমস্যা হলে backup/আগের Git commit থেকে এই চারটি replaced file restore করো এবং নতুন `engineering-field-construction-sheets-v158.js` সরিয়ে দাও। তারপর redeploy করে hard reload করো। `sw.js`-এর নতুন cache name update-এর পর পুরোনো cached script ব্যবহার ঠেকাতে সাহায্য করে, তবে rollback-এ service worker update-ও নিশ্চিত করতে হবে।

## 6. Engineering boundary

Field sheet হলো source-derived coordination/data register। এটি নিজে থেকে signed IFC, full BIM/Revit model, verified structural design, geotechnical design, MEP routing design বা Approved-for-Construction drawing তৈরি করে না। যেসব value source input/module output-এ নেই সেগুলো Missing/Not Recorded হিসেবে থাকবে। Responsible discipline engineer-এর যাচাই ও approval ছাড়া construction execution-এ ব্যবহার করবে না।
