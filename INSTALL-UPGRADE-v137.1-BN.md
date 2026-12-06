# Installation — TerraVex v137.1

## আগে নিশ্চিত করো
এই package **overlay upgrade**। এটি `(20).zip`-এর bare source-এর ওপর একা install করার জন্য নয়। বর্তমান app-এ v134, v135 ও v136 update আগে থেকে থাকা প্রয়োজন, কারণ `index.html` এবং `sw.js` সেই বিদ্যমান modules-কে preserve করে।

## Installation steps
1. GitHub repository-এর publishing/root folder-এ `index.html`, `sw.js`, `advanced-workbench.js` backup করো।
2. এই ZIP Extract করো। Package root-এর চারটি runtime file repository root-এ copy করো এবং একই নামের ফাইল replace করো।
3. `footprint-concept-integration-v137.js` নতুন file হিসেবে root-এ থাকবে।
4. v134/v135/v136-এর runtime files delete বা rename করবে না।
5. GitHub Pages-এ commit/publish করো।
6. App খুলে hard refresh (`Ctrl+Shift+R`) করো। Service Worker cache identity `v137.1`-এ bump করা হয়েছে।

## ব্যবহার ও যাচাই
1. Engineering & Architecture Feasibility Studio / Section 01 খোলো।
2. `03 · Plot / footprint geometry` থেকে একটি footprint select করো।
3. Monitor update হওয়ার পর অন্য footprint select করো; আগের footprint আটকে থাকার কথা নয়।
4. এরপর Building Concept Library থেকে একটি Building Concept select/preview করো।
5. Live monitor ও 2D plan-এ selected footprint-ই outer boundary থাকবে; concept geometry তার ভেতরে fit হবে।
6. দ্রুত পরপর shape বদলালে শেষ selection-টিই final হওয়া উচিত।
7. Monitor status-এ `HOLD` এলে design applied ধরে নিও না; selection/geometry mismatch-এর কারণ ঠিক করতে হবে।

## Optional local QA
Repository root থেকে Node.js থাকলে:
```bash
node QA/test-v132-footprint-visual-fidelity.cjs
node QA/test-v132-ui-event-path.cjs
node QA/test-v137-footprint-concept-binding.cjs
node QA/test-v137-state-coordinator.cjs
node QA/qa-footprint-engineering-v133.cjs
```

## Compatibility note
বর্তমান app tree-তে v134/v135/v136 assets না থাকলে Service Worker install fail করতে পারে। সেক্ষেত্রে আগে matching prior patches apply করো; অসম্পূর্ণ dependency-কে এই patch নিজে থেকে fake file দিয়ে পূরণ করে না।
