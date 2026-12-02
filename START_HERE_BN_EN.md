# TERRAVEX v101.2 — Exact AEC Panel Target Recovery

## কী সমস্যা ঠিক করে

v101.1-এর installer ও runtime মূলত `#page-aecworkbench`-এর ওপর নির্ভরশীল ছিল। বাস্তব app-এর AI-Assisted Engineering Design & Construction Preparation System section অন্য `page-*` ID বা section container ব্যবহার করলে monitor সঠিক জায়গা খুঁজে পেত না। v101.2-তে runtime:

1. প্রথমে ওই system-এর প্রকৃত heading এবং তার page ancestor খোঁজে—sidebar/menu label-এর চেয়ে visible section heading-কে অগ্রাধিকার দেয়।
2. heading না থাকলে title text-সহ page/section container খোঁজে; তারপর legacy `#page-aecworkbench` fallback ব্যবহার করে।
3. container ID ভিন্ন হলেও title-based match হলে monitor সেখানে mount করে।
4. host page replace/re-render হলে document observer ও 1.8-second recovery loop দিয়ে monitor পুনরায় attach করে।
5. বর্তমান target ID, target খোঁজার পদ্ধতি, mount status এবং failure reason Console API-তে দেয়।
6. বিদ্যমান monitor DOM থাকলে duplicate তৈরি না করে একই node নতুন target-এ সরায়।

## Installation

1. ZIP extract করুন।
2. ZIP-এর ফাইলগুলো আপনার বর্তমান TerraVex repository root-এ copy করুন; পুরোনো unrelated file delete করবেন না।
3. সেই repository root-এ PowerShell খুলে চালান:

   `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1`

4. Installer repository source-এ AEC page ID অথবা exact target title না পেলে কোনো পরিবর্তন না করে stop করবে। Patch-এর নিজের documentation/runtime-কে source evidence হিসেবে গণ্য করে না।
5. Installer existing v101.1 index/JS/CSS-এর `.pre-v101.2.bak` backup রাখে, version query `v=101.2` করে এবং **service worker modify করে না**।
6. GitHub-এ changed files commit/push করুন। Pages deployment complete হলে `Ctrl+Shift+R` দিন।

## Runtime diagnosis

Chrome/Edge → TerraVex page → `F12` → Console:

`window.TERRAVEX_AI_LIVE_3D_MONITOR_V101.getMountStatus()`

Expected successful status:

- `runtimeLoaded: true`
- `targetFound: true`
- `mounted: true`
- `targetId`: actual DOM ID (may differ from `page-aecworkbench`)
- `reason: "mounted"`

Diagnostic meanings:

- **API is undefined:** JS file did not load, index.html did not deploy the v101.2 script reference, or an old service-worker/app cache is serving stale index. Verify Network tab for `terravax-ai-live-3d-monitor-v101.js?v=101.2`.
- **targetFound=false:** deployed DOM does not expose the expected title or legacy ID. The original page markup/source needs inspection; runtime will not guess a random location.
- **targetFound=true, mounted=false:** target found but mount did not complete; inspect Console errors and returned `lastError`.
- **mounted=true but not visible:** target DOM exists, so inspect active tab/page visibility and CSS/layout in DevTools. This is distinct from target discovery.

If a stale service worker is confirmed, use DevTools → Application → Service Workers → Update, then reload. Unregister/clear site data only if Update does not resolve the stale cached shell; it may clear app-local cached data.

## Rollback

`powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1 -Rollback`

Restores the pre-v101.2 index and v101 runtime assets, returning to the previous v101.1 state where backups exist.

## What this monitor does / does not do

- Read-only monitoring of geometry exposed by the parent AEC workbench and the v90–v100 browser APIs.
- Exports observed 2D SVG, observed non-planar 3D wire geometry OBJ, section-wise CSV, JSON and print-ready report.
- Does not synthesize a solid from planar 2D lines; OBJ remains disabled until genuine non-planar Z coordinates exist.
- Does not itself execute FEM, code verification, BIM clash computation or construction approval. An API status of `connected` means the getter was available, not that a design passed verification.

## English quick reference

- Release: TerraVex v101.2 target recovery.
- Target strategy: exact AEC section title discovery, then legacy `#page-aecworkbench` fallback.
- Install: `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1`
- Rollback: `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1 -Rollback`
- Console: `window.TERRAVEX_AI_LIVE_3D_MONITOR_V101.getMountStatus()`
- No service-worker changes; verify deployed asset URL query `v=101.2`.
