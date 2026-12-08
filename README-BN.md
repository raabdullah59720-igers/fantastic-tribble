# TERRAVEX v160.0.1 — Field Engineering Sheet Output Hotfix

এটি একটি focused upgrade-only patch। লক্ষ্য: `ENGINEERING OUTPUT COMMAND CENTER` থেকে `Field Engineering Sheet Engine`-এর DXF ও related schedule output নির্ভরযোগ্যভাবে তৈরি ও Final Field Package ZIP-এ যুক্ত করা।

## কী ঠিক করা হয়েছে

1. Output Command Center এখন Field Sheet, Core Register এবং Field Execution output আলাদা ধাপে তৈরি করে। কোনো optional Field Execution add-on ব্যর্থ হলেও valid Field Engineering Sheet output আর হারিয়ে যায় না।
2. Field Sheet builder-এর output যাচাই করা হয়: combined DXF, sheet index, level schedule এবং discipline DXF না পাওয়া গেলে নির্দিষ্ট error দেখাবে।
3. v158 Sheet Engine, v159 Execution Engine অথবা field input bridge অনুপস্থিত থাকলে Output Command Center same-origin script থেকে dependency load/recover করার চেষ্টা করে।
4. Preflight এখন dependencies সত্যিই ready না হওয়া পর্যন্ত success দেখায় না; missing/incompatible engine-এর কারণ status-এ জানায়।
5. Existing `ENGINEERING OUTPUT COMMAND CENTER` action এবং panel রেখেই integration repair করা হয়েছে; নতুন panel বা duplicate exporter যোগ করা হয়নি।

## PATCH ফোল্ডারের ফাইল

- `engineering-output-command-center-v143.js` — REPLACE
- `field-design-input-bridge-v149.js` — REPLACE
- `index.html` — REPLACE (script cache-busting version)
- `sw.js` — REPLACE (service-worker cache version)
- `engineering-field-construction-sheets-v158.js` — REPLACE/ADD as dependency support (API 158.1.0)

## Installation

1. GitHub repository-তে বর্তমান v160.0.0 code-এর একটি commit/backup রাখুন।
2. ZIP extract করুন।
3. `PATCH/`-এর পাঁচটি ফাইল repository root-এ upload করুন। একই নামের ফাইল overwrite করুন।
4. Commit/push করে hosting deploy সম্পন্ন হতে দিন।
5. Browser-এ hard reload করুন (`Ctrl+Shift+R`) অথবা site data/cache clear করে পুনরায় খুলুন।
6. `ENGINEERING OUTPUT COMMAND CENTER` খুলে Preflight/Generate Field Package চালান।
7. ZIP-এর `02-FIELD-SHEETS/`-এ `00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf`, `FIELD-ENGINEERING-SHEETS-INDEX-v158.1.json`, `RELATIVE-FLOOR-LEVEL-SCHEDULE-v158.1.csv` এবং `DISCIPLINE/` DXF আছে কি না যাচাই করুন।

## Expected result

Successful run-এ Command Center-এর status হবে `Complete Field Package downloaded` এবং ZIP তৈরি হবে। Sheet Engine অনুপস্থিত থাকলে auto-loader একই-origin path থেকে load করবে; load ব্যর্থ হলে generic “check” না দেখিয়ে dependency/file error জানাবে।

## Rollback

GitHub history থেকে আগের v160.0.0-এর চারটি সংশ্লিষ্ট ফাইল (`engineering-output-command-center-v143.js`, `field-design-input-bridge-v149.js`, `index.html`, `sw.js`) restore করুন। Sheet-engine support file আগের v160.0.0 version-এর সঙ্গে একই 158.1.0 API হলে অপরিবর্তিত রাখা যায়। তারপর deploy ও hard reload করুন।

## সীমা

এই hotfix export integration ও package assembly ঠিক করে। এটি অনুপস্থিত soil/structural/MEP calculation তৈরি করে না, এবং output তৈরি হওয়া মানেই IFC/approved-for-construction design নয়। Production browser এবং AutoCAD desktop plotting আপনার deployed environment-এ আলাদাভাবে যাচাই করতে হবে।
