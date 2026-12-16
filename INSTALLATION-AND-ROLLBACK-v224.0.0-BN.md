# TERRAVEX v224.0.0 — Installation & Rollback

## Scope

এই patch-টি আগের v187.1 Field CAD ও v223 Trust/Release foundation বহন করে এবং v224 Advanced Field CAD + 3D Monitor extension যোগ করে। ZIP-টি repository-root overlay; ZIP-এর ভেতরের root files সরাসরি তোমার GitHub Pages repository root-এ extract/copy করতে হবে। ZIP ফাইলটি নিজে GitHub-এ upload করলেই application deploy হবে না।

## কী যোগ/পরিবর্তন হয়েছে

### ADD
- `engineering-advanced-field-cad-3d-monitor-v224.js`
- `engineering-advanced-field-cad-3d-monitor-v224.css`
- `QA/preflight-v224.cjs`
- `QA/test-preflight-v224.cjs`
- `QA/test-v224-advanced-cad3d.cjs`
- `QA/run-v224-tests.sh`
- `QA/browser-smoke-v224.py`
- v224 test, manifest, checksum এবং এই নির্দেশিকা।

### REPLACE
- `index.html` — v224 stylesheet/runtime linkage এবং release metadata; existing page IDs/routes/script references রাখা হয়েছে।
- `sw.js` — v224 cache namespace এবং দুই নতুন v224 asset precache।
- `advanced-workbench.js` — existing WebGL renderer-এ triangle-normal lighting ও চারটি adaptive quality profile; original mesh CPU data, picking, 16 mode identifiers এবং 2.5D fallback structure রাখা হয়েছে।
- `geotechnical-intelligence-core-v109.js` — v223 foundation থেকে আসা এক-argument mount compatibility fix।

### ADD / SAME-HASH CARRY-FORWARD
- `design-intelligence-field-cad-export-v187.js`
- `engineering-trust-release-control-v223.js`
- `engineering-trust-release-control-v223.css`

এই তিনটি v187/v223 foundation asset-এর hash আগের known releases-এর সঙ্গে একই। Repository-তে একই hash থাকলে overwrite করার প্রয়োজন নেই। Unknown custom content থাকলে merge ছাড়া replace করবে না।

## Install sequence

1. GitHub repository-র একটি backup branch তৈরি করো অথবা repository clone-এর বাইরে backup রাখো।
2. ZIP extract করো। Archive root-এ থাকা file/folder-গুলো repository root-এ copy করো; অতিরিক্ত wrapper folder তৈরি কোরো না।
3. Repository root থেকে চালাও:

   ```bash
   node QA/preflight-v224.cjs .
   ```

4. `TARGET REPOSITORY PREFLIGHT: PASS` দেখালে patch install করা যাবে। `ALREADY APPLIED` মানে একই v224 entrypoint ইতিমধ্যে আছে। `MERGE REQUIRED` এলে কোনো file force-replace কোরো না; customized `index.html`, `sw.js` বা runtime file আগে manually merge করতে হবে।
5. Matching files copy/replace করে GitHub-এ commit ও push করো।
6. Deployment শেষে browser-এ hard refresh করো (`Ctrl+Shift+R`)। Service worker নতুন v224 cache namespace ব্যবহার করবে। Local Storage বা IndexedDB clear করার প্রয়োজন নেই।

## Supported baselines

Preflight known-hash হিসেবে সমর্থন করে:
- Original uploaded Terravex source baseline।
- Known v187.1 Field CAD root overlay।
- Known v223 Engineering Trust root overlay।
- এই v224 package ইতিমধ্যে applied থাকলে idempotent recognition।

অন্য customized build হলে `MERGE REQUIRED` প্রত্যাশিত এবং এটি নিরাপত্তা-ব্যবস্থা, installation failure নয়।

## Rollback

1. GitHub-এর আগের backup commit/branch-এ ফিরে যাওয়াই সবচেয়ে নিরাপদ।
2. Backup না থাকলে replace হওয়া চারটি file-এর pre-install copy থেকে restore করো: `index.html`, `sw.js`, `advanced-workbench.js`, `geotechnical-intelligence-core-v109.js`।
3. নতুন runtime/CSS files (`engineering-advanced-field-cad-3d-monitor-v224.js`, `.css`) এবং v187/v223 foundation assets শুধু তখনই সরাবে, যখন যাচাই করেছ অন্য active code সেগুলো reference করে না। সাধারণ rollback-এ files রেখে দেওয়া নিরাপদ; পুরোনো index এগুলো load করবে না।
4. Local Storage/IndexedDB clear কোরো না।
5. Restore-এর পর page reload করে Engineering, CAD export এবং 3D Monitor smoke test করো।

## Functional behavior and limits

- 2D package: room set-out, wall/opening-chain elevation, column/beam geometric sections, explicit source schedules এবং v172/v185 source drawings/hold sheets যেখানে input আছে।
- 3D package: validated v172 wall mesh এবং v185 detail-coordination line overlay যেখানে source আছে। Mesh/wireframe closed solid বা semantic BIM নয়।
- Reinforcement CSV কেবল explicit v185 input register; এটি independent reinforcement design/BBS certification নয়।
- Column/beam section sheets geometric cross-sections; capacity, reinforcement বা connection design নয়।
- Missing slab, roof, stair, lift, MEP/fire বা অন্য discipline inputs fabricated হবে না; source engine-এর HOLD/INPUT REQUIRED status থাকবে।
- 3D graphics enhancement বর্তমানে normal-based directional shading ও adaptive resolution/quality profiles। Full PBR materials, texture library, real shadow/AO/reflection pipeline এই patch-এ implement করা হয়নি।
- এই test environment-এ Chromium WebGL context unavailable ছিল; তাই actual GPU shader compilation, visual quality comparison ও FPS benchmark unverified। Browser UI controls এবং তিনটি real ZIP download event পৃথকভাবে test করা হয়েছে।
- Isolated test-harness result live GitHub Pages বা construction approval-এর সমতুল্য নয়।
