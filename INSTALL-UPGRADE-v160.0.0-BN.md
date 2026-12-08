# TERRAVEX v160.0.0 — Installation & Rollback (বাংলা)

## কোন baseline-এর জন্য

- Source baseline: `fantastic-tribble-main (25).zip`
- পূর্ববর্তী upgrade line: v159.1.0
- Release: v160.0.0
- Patch-only: সম্পূর্ণ app ZIP নয়।

## Upload করার আগে

1. GitHub repository-তে একটি backup commit তৈরি করো বা repository ZIP backup রাখো।
2. নিশ্চিত হও যে repository-তে v159.1.0-এর আগের working files আছে।
3. এই ZIP extract করো।

## GitHub upload

`PATCH/` folder-এর পাঁচটি file repository root-এ upload করো।

| File | Action |
|---|---|
| `engineering-live-model-sync-v160.js` | New file add |
| `engineering-output-command-center-v143.js` | Replace existing file |
| `index.html` | Replace existing file |
| `sw.js` | Replace existing file |
| `engineering-field-construction-sheets-v158.js` | Add/replace support dependency |

একই নামের file থাকলে পুরো file replace করবে; JS code-কে পুরোনো file-এর শেষে paste করবে না। কোনো `QA/` বা `DOCS/` file repository root-এ upload করার প্রয়োজন নেই।

তারপর commit/push করে GitHub Pages বা তোমার deployment target শেষ হতে দাও।

## Deployment verify

1. Site খুলে hard reload দাও (`Ctrl + Shift + R`)। প্রয়োজন হলে site data/service-worker cache clear করো।
2. Existing `03 / LIVE 3D CONCEPT MASSING` panel খুলে নিচের `LIVE ENGINEERING DETAIL · 3D MODEL ↔ MASTER DXF` section দেখো। নতুন duplicate panel খুঁজবে না।
3. Valid current project calculation/design generate করো এবং plot/footprint geometry declaration পরীক্ষা করো।
4. Status area-তে canonical revision ও live monitor revision একই কি না দেখো। `PARTIAL / BLOCKED` হলে blocker text পড়ো।
5. Existing Complete Field Package action চালাও।
6. ZIP থেকে Master DXF খুলে `M3D_TVX_MODEL_GRID_REF` ও `M3D_TVX_SYNC_NOTES` layer দেখো; live overlay আলাদা `06-FIELD-EXECUTION/` folder-এও থাকবে।
7. `09-LIVE-ENGINEERING-MODEL-SYNC-v160.json`-এ revision, counts ও discipline status check করো।

## AutoCAD / Revit note

DXF হলো AutoCAD-compatible CAD exchange drawing, native DWG নয়। Revit-এ এটি supported link/import workflow-এ ব্যবহার করা যাবে; এটি native editable Revit family/category/model element হয়ে যায় না। এই patch RVT বা IFC তৈরি করে না।

## Rollback

1. GitHub-এ v160 deployment commit revert করো অথবা backup commit restore করো।
2. আগের `index.html`, `sw.js`, `engineering-output-command-center-v143.js` restore করো।
3. `engineering-live-model-sync-v160.js` নতুন file-টি remove করা যায়, যদি restore করা `index.html`-এ তার script reference না থাকে।
4. `engineering-field-construction-sheets-v158.js` যদি v158.1 থেকে আগেই ব্যবহৃত হতো, rollback-এ সেটি সরাবে না; baseline-এর version অনুযায়ী restore করো।
5. Site hard reload করে পুরোনো service-worker cache revalidate করো।

## Safety

এই release-এর overlay coordination geometry; approved structural/foundation/MEP design বা legal survey set-out নয়। সংশ্লিষ্ট discipline-এর approved drawing ও qualified engineer review ছাড়া field construction নির্দেশ হিসেবে ব্যবহার করা যাবে না।
