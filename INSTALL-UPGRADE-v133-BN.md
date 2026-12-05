# TERRAVEX APEX v133 — Installation Guide (বাংলা)

## Patch scope
এই ZIP হলো **upgrade-only patch**, Full App নয়। এটি v132-এর ওপর তৈরি।

## Replace (পুরোনো ফাইলের backup রেখে)
1. `index.html`
2. `advanced-workbench.js`
3. `architecture-form-studio.js`
4. `sw.js`

## Add
1. `footprint-engineering-analysis-v133.js`
2. `footprint-engineering-analysis-v133.css`

`qa-footprint-engineering-v133.cjs` ঐচ্ছিক QA script; GitHub Pages-এর runtime-এর জন্য এটি প্রয়োজন নেই। চাইলে repo-তে রাখবে, না চাইলে বাদ দিতে পারো।

## Installation steps
1. Repository-র বর্তমান `index.html`, `advanced-workbench.js`, `architecture-form-studio.js`, `sw.js` backup নাও।
2. ZIP-এর Replace files root path-এ overwrite করো এবং Add files একই root path-এ যোগ করো।
3. Commit/push করে GitHub Pages deployment সম্পন্ন হতে দাও।
4. Browser-এ পুরোনো TERRAVEX tab বন্ধ করো। Installed PWA থাকলে সেটিও বন্ধ করে আবার চালু করো।
5. Hard refresh: `Ctrl + Shift + R`। প্রয়োজন হলে DevTools → Application → Service Workers থেকে পুরোনো worker unregister করে page পুনরায় load করো; site data clear করার আগে project data backup নাও।
6. `Engineering Studio → Section 01`-এ shape ও dimensions নির্বাচন করে `Calculate concept` চালাও। একই section-এর `04 / FEASIBILITY FLAGS`-এর নিচে `FOOTPRINT ENGINEERING ANALYSIS · v133` card দেখা উচিত।
7. Architecture Form Studio চালালে 42টি geometry candidate-এর প্রতিটিতে geometry review status দেখা উচিত। Live 3D monitor status/geometry metadata-তে একই footprint fingerprint/status থাকবে।

## Dependency order
`footprint-geometry-library-v128.js` → `footprint-render-geometry-v130.js` → `footprint-engineering-analysis-v133.js` → `advanced-workbench.js` → `architecture-form-studio.js`। `index.html`-এ এই order রাখা হয়েছে।

## Important
- `None` নির্বাচন করলে geometry analysis `NOT_ASSESSED` হবে; internal neutral display proxy-কে actual footprint ধরা হবে না।
- Concave/re-entrant shape review flag পেতে পারে; এটি automatic rejection নয়।
- Geometry valid মানেই structural design PASS নয়। Structural analysis status ইচ্ছাকৃতভাবে `NOT_RUN` থাকে।
- Existing solver ও discipline modules-এর algorithm এই patch-এ বদলানো হয়নি।

## Optional QA run
Node.js 18+ থাকলে project root-এ:

```bash
node qa-footprint-engineering-v133.cjs
```

Expected result: `result: PASS`, 42 geometry options, 6 legacy + 36 additional, architecture candidates 42।
