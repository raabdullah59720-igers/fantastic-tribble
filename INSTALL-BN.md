# TERRAVEX v164.0.0 — GitHub Upgrade Installation (বাংলা)

## এই Upgrade কোন Source-এর জন্য

- Required application baseline: `fantastic-tribble-main (26).zip`
- Required installed patches: `TERRAVEX-ENGINEERING-ANALYSIS-VERIFICATION-UPGRADE-v162.0.0` এবং `TERRAVEX-ENGINEERING-ANALYSIS-VERIFICATION-UPGRADE-v163.0.0`
- v164 একটি additive upgrade। এটি v161 বা মূল Source-এর ওপর একা install করা যাবে না।

## GitHub-এ Install

1. `TERRAVEX-ENGINEERING-ANALYSIS-VERIFICATION-UPGRADE-v164.0.0.zip` Extract করো।
2. Extract করা folder-এর `PATCH` folder খুলবে।
3. `PATCH`-এর চারটি file GitHub Repository Root-এ একই path-এ বসাও:
   - `index.html` — Replace
   - `sw.js` — Replace
   - `engineering-load-combination-envelope-v164.js` — Add
   - `engineering-load-combination-envelope-v164.css` — Add
4. নিচের dependency file-গুলো delete বা rename করবে না:
   - `engineering-analysis-verification-center-v162.js`
   - `engineering-analysis-verification-center-v162.css`
   - `engineering-analysis-verification-center-v163.js`
   - `engineering-analysis-verification-center-v163.css`
   - `engineering-structural-analysis-engine-v92.js`
5. Commit করে GitHub Pages deployment status যাচাই করো।
6. Deployment complete হলে website hard refresh করো। পুরোনো Service Worker cache থাকলে browser-এর ওই site-এর stored data/cache clear করে নতুন করে load করো।

## ব্যবহার করার নিয়ম

1. TerraVex → Engineering Project Workspace → internal `ENGINEERING ANALYSIS & VERIFICATION CENTER` খুলবে।
2. `02 · FRAME MODEL BUILDER`-এ project dimensions, member properties, support ও load input দিয়ে v163 frame model generate করো। Starter values illustrative; প্রকৃত project values নিজে যাচাই করে বসাতে হবে।
3. নিচের নতুন `06 · LOAD COMBINATION MATRIX & RESPONSE ENVELOPES` section-এ যাও।
4. `LOAD CURRENT v163 FRAME BUILDER MODEL` চাপো। অথবা `IMPORT STRUCTURAL JSON` থেকে schema-valid 2D frame JSON import করো। Workspace JSON select box থেকে load করতে হলে select box-এ click/focus করে file list refresh করো, তারপর file load করো।
5. Combination name এবং D/L/W factor নির্ধারণ করো। `+ ADD COMBINATION` দিয়ে সর্বোচ্চ ১২টি row যোগ করা যায়।
6. D ও L factor non-negative হতে হবে। W factor positive বা negative হতে পারে; negative W model-এ সংজ্ঞায়িত wind load-এর sign উল্টায়। এটি কোনো নতুন wind direction calculation বা wind-code procedure তৈরি করে না।
7. `RUN COMBINATION ANALYSIS & ENVELOPES` চাপো। Model diagnostics, প্রতিটি combination-এর equilibrium evidence, member demand envelope এবং inter-storey drift demand review করো।
8. `DOWNLOAD ENVELOPE CSV` অথবা `DOWNLOAD ENGINEERING REPORT HTML / PDF` ব্যবহার করো। HTML report খুলে Print → Save as PDF করা যায়।

## v164 কী করে

- Existing v92 2D frame solver-এ এক run-এ সর্বোচ্চ ১২টি user-defined D/L/W factor set চালায়।
- Negative W factor দিয়ে বিদ্যমান wind load-এর বিপরীত sign পরীক্ষা করতে পারে।
- Geometry references, node/member IDs, zero-length members, connectivity, section analysis properties এবং support definitions screen করে।
- প্রতিটি combination-এর global equilibrium residual check করে।
- Member-wise shear, bending moment, displacement, elastic stress ও axial force demand envelope তৈরি করে এবং governing combination দেখায়।
- Model-এর adjacent storey node pair থেকে horizontal inter-storey drift demand হিসাব করে।
- CSV ও HTML report export করে।

## গুরুত্বপূর্ণ Engineering সীমাবদ্ধতা

- v164 নতুন FEM solver নয়; এটি existing v92 planar 2D first-order, small-displacement, linear-elastic Euler–Bernoulli solver ব্যবহার করে।
- v92-এর সীমা: সর্বোচ্চ ২০টি input node, ২৪টি frame member এবং ১২টি combination।
- 3D building FEM, slab/diaphragm/shear-wall analysis, P-Delta, nonlinear, modal/seismic response spectrum, code-derived load-combination automation, RCC/steel capacity & detailing, geotechnical, MEP/fire এবং native BIM design v164-এ যোগ হয়নি।
- Drift demand-কে কোনো code limit-এর সঙ্গে তুলনা করে pass/fail দেওয়া হয় না। Elastic stress demand কোনো material capacity বা utilization check নয়।
- DXF-only drawing থেকে support, materials, section properties ও structural loads স্বয়ংক্রিয়ভাবে নির্ভরযোগ্যভাবে নির্ণয় করা যায় না।
- `RESPONSE CHECKS PASS` মানে শুধুমাত্র নির্বাচিত numerical response, finite-value ও equilibrium checks পাস করেছে; এটি code compliance, design safety, engineer approval বা construction readiness নয়।

## QA Test চালানো

Node.js ব্যবহার করে:

```bash
node /path/to/extracted-package/QA/run-v164-tests.cjs /path/to/terravex-repository-root
```

এটি repository root-এর v92, v162, v163 এবং v164 file ব্যবহার করে ২৩টি automated check চালাবে।

## Rollback

Rollback করতে GitHub-এ v164 install commit revert করো। বিকল্পভাবে আগের v163 `index.html` ও `sw.js` restore করে এই দুইটি নতুন file remove করো:

- `engineering-load-combination-envelope-v164.js`
- `engineering-load-combination-envelope-v164.css`

v162 ও v163 dependency file remove করবে না। Rollback শেষে site cache clear করে hard refresh করো।
