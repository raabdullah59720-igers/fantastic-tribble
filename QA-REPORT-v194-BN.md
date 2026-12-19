# TERRAVEX v192 Stable Restoration + v194 DXF Download Recovery · QA Report

## Source-derived root cause
- v193-এর `engineering-live-output-autocad2007-v193.js` সরাসরি `TERRAVEX_ENGINEERING_STUDIO.exportCatalogPlanDXF` এবং `.exportCatalogMassingDXF` replace করেছিল। v111 module-এ এই API-গুলো validated, floor-aware `export2D()` / `export3D()` route-এ bound ছিল। v193 override সেই established export/fallback route bypass করেছিল।
- v192 Structural / Architectural CAD modules এবং কিছু legacy DXF downloader 1–1.5 seconds-এর মধ্যে Blob URL revoke করত; কিছু modules immediate revoke করত। Browser download manager দেরিতে URL consume করলে download fail হতে পারে।
- v192/v193 service-worker shell cache ছিল v210/v211। Re-uploaded older patch-এর সঙ্গে existing PWA cache mixed/stale থাকলে পুরোনো entry আবার serve হওয়ার ঝুঁকি ছিল।

## Implemented recovery
1. v192-এর original index ও CAD/DXF runtime modules restore করা হয়েছে; v193 converter script/style আর index বা service-worker shell-এ নেই।
2. v111-এর existing `exportCatalogPlanDXF` / `exportCatalogMassingDXF` implementation অক্ষত রাখা হয়েছে। কোনো generator বা geometry builder replace করা হয়নি। একই page-এ stale v193 function signature শনাক্ত হলে মাত্র ওই two export references v111 provider-এ ফিরিয়ে দেওয়া হয়।
3. `application/dxf` এবং `application/dxf;charset=utf-8` Blob URL-এর early revoke request defer করে 60 seconds পর revoke হয়। JSON/ZIP/PDF/image এবং অন্য non-DXF Blob URL-এর revoke behaviour অপরিবর্তিত।
4. নতুন v212 service-worker shell cache: current-cache-only lookup, পুরোনো `terravex-apex-shell-*` cache cleanup, updated required shell list, v194 recovery JS/CSS precache। অন্য app cache delete করা হয় না।
5. Live Output Centre-এ ছোট recovery-status strip ও DXF download-initiation ledger। কোনো render loop, canvas, MutationObserver, auto-scroll বা polling loop যোগ হয়নি। Project/localStorage/IndexedDB data clear বা rewrite করা হয় না।

## Executed test results
- **Static integration checks: 13/13 PASS.** v193 references removed, v192 modules retained, recovery script final deferred script, static HTML ID sequence unchanged/unique, service-worker asset references present, v192 runtime code byte-for-byte unchanged, DXF-only URL guard and bounded cleanup validated.
- **Recovery runtime harness: 5/5 PASS.** Original CAD export methods preserved; conditional v193 override rollback; DXF URL 60-second retention; non-DXF immediate revoke unchanged; DXF download click ledger.
- **Service-worker lifecycle harness: 8 checks PASS.** v212 shell created; 224 required/optional assets fetched by simulated installation; v210/v211 Terravex caches removed on activation; unrelated app cache preserved; `caches.match()` global lookup not used.
- **JavaScript syntax: 9/9 patch JS PASS; service-worker syntax PASS.**
- **DXF read/audit/save/reopen fixtures: 13/13 PASS.** AC1015/R2000, `$INSUNITS=4` mm, zero ezdxf audit errors; 412 model-space entities, 33 DIMENSION entities and 52 3DFACE entities retained after reopen.
- **v192 source preservation:** 10 v192 runtime JS/CSS assets compared byte-for-byte with the supplied v192 patch and matched exactly. Existing v192 geometry/import/export engines were not rewritten.
- **Original export chain:** v111 still provides `exportCatalogPlanDXF`, `exportCatalogMassingDXF`, `exportAllFloorPlansDXF`, and `exportMainBuildingDXF`; v194 does not overwrite the healthy v111 route.

## Not verified / limitations
- Full-app Chromium visual smoke test was attempted but the headless Chromium process timed out in this environment. Therefore no browser-rendering/visual pass is claimed.
- AutoCAD desktop open/save/plot testing was unavailable. DXF fixtures were independently parsed, audited and round-tripped with `ezdxf`; this is not a substitute for AutoCAD 2007 desktop acceptance.
- Browser click initiation and Blob URL lifetime were simulated in the runtime harness; the operating-system download manager's final file write cannot be certified here.

## Output boundary
v192 drawing generators, engineering details, source-derived values, R12/R2000 output profiles and explicit HOLD rules remain unchanged. The recovery patch fixes the conflicting export override, short DXF Blob URL lifetime and stale cache route; it does not fabricate missing geometry or claim engineering approval.
