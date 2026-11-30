# TERRAVEX ENGINEERING ACCURACY & VERIFICATION UPGRADE V84.1.1

## উদ্দেশ্য

এই প্যাকেজটি V83-এর উপর একটি **additive, read-only accuracy-verification layer** যোগ করে। এটি পুরোনো engineering calculation, design generator, 3D monitor, satellite site-assessment, navigation, report generator বা project inputs প্রতিস্থাপন করে না। বিদ্যমান ফলাফলকে স্বাধীন arithmetic check, known-answer numerical benchmark, data provenance এবং solver-scope warnings দিয়ে যাচাই করতে সাহায্য করে।

## কী নতুন যুক্ত হচ্ছে

Engineering Section-এ `ENGINEERING ACCURACY & VERIFICATION` নামে একটি নতুন card যুক্ত হবে (বিদ্যমান Engineering report monitor-এর পর)। এতে চারটি action থাকবে:

1. **RUN FULL ACCURACY CHECK** — Section 01-এর current project envelope-এর arithmetic consistency, background evidence/provenance, বর্তমান 2D frame solver-এর সীমার মধ্যে available response checks এবং design workflow capability ledger পড়ে।
2. **RUN NUMERICAL BENCHMARKS** — বিদ্যমান `engineering-solver-worker.js`-এর ছয়টি deterministic local kernel-এর known-answer test এবং invalid-input guard পরীক্ষা করে। এটি আলাদা Web Worker ব্যবহার করে; core solver history-তে benchmark job যোগ করে না।
3. **EXPORT JSON ANNEX** — বর্তমান audit ও benchmark-এর machine-readable annex ডাউনলোড করে।
4. **EXPORT HTML ANNEX** — একই তথ্যের readable HTML annex ডাউনলোড করে।

Input পরিবর্তিত হলে আগের audit `STALE` হিসেবে চিহ্নিত হবে; পুনরায় চালানোর আগে পুরোনো ফলকে বর্তমান ফল ধরে নেওয়া যাবে না।

## Benchmark-এর scope

- Rectangular section properties
- Simply-supported beam with full-span UDL
- Cantilever beam with full-span UDL
- Darcy–Weisbach pipe head loss
- Layered-wall steady 1D heat transfer
- Approved rebar schedule-এর theoretical quantity take-off
- Invalid hollow-section dimensions reject করা
- Transitional Reynolds-number range reject করা
- প্রয়োজনীয় beam stiffness input অনুপস্থিত হলে reject করা

Numeric comparison tolerance: `max(1e-9, |reference| × 1e-7)`। Reference values shipped worker implementation থেকে আলাদাভাবে closed-form equation দিয়ে প্রস্তুত। এই পরীক্ষা কেবল ওই নির্দিষ্ট kernel ও input-case যাচাই করে; সম্পূর্ণ building design নয়।

## যা ইচ্ছাকৃতভাবে পরিবর্তন করা হয়নি

- বিদ্যমান calculator-এর formula/output বা default assumptions পরিবর্তন করা হয়নি।
- বিদ্যমান design dimension, geometry, preset বা selection স্বয়ংক্রিয়ভাবে বদলায় না।
- Live 3D Monitor-এর V83 native WebGL renderer ও camera controls অপরিবর্তিত রাখা হয়েছে।
- V82 Optional Site Assessment এবং তার report integration অপরিবর্তিত রাখা হয়েছে।
- Existing Civil/Engineering reports প্রতিস্থাপন করা হয়নি; V84.1 আলাদা verification annex দেয়।
- নতুন location permission, নতুন external API বা network feed চালু করা হয়নি। V84.1 শুধু App-এ আগে থেকে থাকা data পড়ে।

## Engineering সীমাবদ্ধতা

- Current structural frame capability হলো representative **2D first-order linear-elastic Euler–Bernoulli plane frame**; এটি 1–8 storey scope-এর বাইরে ব্যবহারের জন্য নয়। এটি full 3D FEM, diaphragm/torsion, P-Delta, nonlinear/dynamic/modal seismic analysis, complete code member design বা construction release নয়।
- Background satellite/reanalysis data site-specific SPT/CPT/laboratory soil test, measured groundwater depth বা gauge water level-এর বিকল্প নয়। Missing evidence `NOT SUPPLIED` / `NOT MEASURED` হিসেবে দেখাতে হবে।
- Existing concept design, floor arrangement, catalogue overlays বা quantities-কে construction-ready BIM/engineering design হিসেবে certify করা হয় না।
- V84.1 কোনো external OpenSees, PyNite, CalculiX বা OpenFOAM solver connect করেছে বলে দাবি করে না।

## Installation (GitHub Pages)

**আগে সম্পূর্ণ repository backup নাও।** তারপর ZIP-এর `REPLACE_IN_PROJECT_ROOT` ফোল্ডার থেকে নিচের চারটি ফাইল repository root-এ copy করো:

| File | Action |
|---|---|
| `index.html` | Replace existing |
| `advanced-workbench.js` | Replace existing |
| `sw.js` | Replace existing |
| `engineering-accuracy-verification.js` | Add new |

অন্য কোনো ফাইল delete বা replace করবে না। `engineering-accuracy-verification.js` যেন একই root-এ থাকে—`index.html` এবং `sw.js`-এর পাশে।

**সব চারটি file একই GitHub commit-এ push করো।** Service Worker-এর install list-এ নতুন JS file বাধ্যতামূলক; আগে `sw.js` আর পরে JS upload করলে মাঝখানে cache install ব্যর্থ হতে পারে।

1. GitHub Pages deployment সম্পন্ন করো।
2. App খুলে একবার hard refresh করো (`Ctrl + Shift + R`)।
3. App-এর `Source Health & Offline System` / `PWA` অংশ থেকে **Refresh cached app shell** চালাও।
4. Engineering Section খুলে Engineering Section active থাকলে নিচের ডান পাশে fixed `ENGINEERING ACCURACY · V84.1` launcher দেখো। এটি চাপলে Verification modal খুলবে। Modal বন্ধ করলে আগের workspace-এ ফিরবে।
5. প্রথমে `RUN FULL ACCURACY CHECK`, তারপর `RUN NUMERICAL BENCHMARKS` চালাও।
6. প্রয়োজন হলে JSON/HTML annex export করো।

Console diagnostic:

```js
TERRAVEX_ENGINEERING_ACCURACY.getStatus()
```

Expected initial shape:

```js
{
  version: "v84",
  mounted: true,
  stale: false,
  auditAvailable: false,
  benchmarkStatus: "NOT_RUN"
}
```

Audit/benchmark চালানোর আগে `auditAvailable: false` এবং `benchmarkStatus: NOT_RUN` স্বাভাবিক।

## Rollback

কোনো সমস্যা হলে `ROLLBACK_TO_V83` ফোল্ডারের `index.html`, `advanced-workbench.js`, `sw.js` আগের V83 versions দিয়ে replace করো। নতুন `engineering-accuracy-verification.js` মুছে দেওয়া যেতে পারে; তবে rollback করা `index.html` আর এটি load করবে না। এরপর Commit & Push এবং hard refresh করো।

## Files

- `REPLACE_IN_PROJECT_ROOT/` — চারটি installation file
- `ROLLBACK_TO_V83/` — তিনটি V83 rollback file
- `QA/QA-REPORT-BN.md` — পরীক্ষা, ফলাফল ও সীমাবদ্ধতা
- `QA/test-engineering-accuracy-v84.cjs` — V84.1 source/kernel test
- `PATCH-MANIFEST.txt` — file-by-file পরিবর্তন


## Layout Preservation (V84.1)

V84 accuracy panel আর `engReportMonitor`-এর পরে content block হিসেবে বসে না। Engineering page active হলে একটি ছোট fixed-position launcher দেখা যায়; সেটি চাপলেই modal খুলবে। Launcher/modal page flow থেকে বাইরে, তাই বিদ্যমান section-এর DOM order, margins, grid placement এবং vertical positions পরিবর্তন করে না। নতুন launcher একটি floating control হিসেবে দেখা যাবে।
