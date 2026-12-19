# TERRAVEX v192 Stable Restoration + v194 DXF Download Recovery

## উদ্দেশ্য
এই patch-টি **v192-এর known-good CAD/Structural/Architectural/DXF Auto-Intake pipeline** পুনঃস্থাপন করে এবং v193-এর incompatible Live Output export override সরিয়ে দেয়। v193 converter আর load হয় না। Existing project inputs, localStorage, IndexedDB, catalogue selections এবং saved structural/architectural records মুছে ফেলা হয় না।

## Root cause
- v193 `engineering-live-output-autocad2007-v193.js` `TERRAVEX_ENGINEERING_STUDIO.exportCatalogPlanDXF` এবং `exportCatalogMassingDXF`-কে সরাসরি replace করেছিল। এতে v111-এর established floor-aware 2D/3D export + fallback/download route bypass হতো।
- v192 Structural/Architectural DXF cards এবং কিছু legacy CAD helpers Blob URL 1–1.5 seconds-এর মধ্যে revoke করত। কিছু browser/download managers-এর জন্য এই lifetime খুব কম হতে পারে।
- আগের shell cache নাম ছিল v210, v193 cache নাম v211। v194 নতুন v212 shell ব্যবহার করে, activate-এর সময় আগের `terravex-apex-shell-*` caches মুছে এবং fetch-এর সময় অন্য version-এর global cache result ব্যবহার করে না।

## কী পরিবর্তন হয়েছে
1. v192 `index.html` এবং প্রয়োজনীয় v192 runtime files পুনঃস্থাপন করা হয়েছে; v193 JS/CSS আর referenced নয়।
2. Existing v111 export provider-এর function overwrite করা হয়নি। কোনো stale v193 override একই page-এ থাকলে এবং তার function signature শনাক্ত হলে শুধু সেই দুই export reference v111-এ restore করা হয়।
3. DXF MIME-এর Blob URL-এর early revoke request defer করে 60 seconds পর release করা হয়। ZIP, PDF, JSON, image এবং অন্যান্য non-DXF download behaviour অপরিবর্তিত।
4. Live Output Centre-এ একটি ছোট stability status strip আছে; নতুন renderer, canvas loop, observer, auto-scroll বা polling loop যোগ করা হয়নি।
5. Service Worker cache v212; current release cache-তেই asset lookup হয়। Stale v193 shell assets থেকে accidental fallback বন্ধ।
6. Existing design, structural/architectural inputs, output pack, field package, annotations, auto-intake, 2D/3D model, language ও অন্য app features untouched.

## GitHub deployment
1. ZIP extract করুন। ZIP-এর ভেতরের folder-এর file-গুলো repository root-এ রাখুন; `index.html` এবং `sw.js` overwrite করুন।
2. ZIP-এ যেসব পুরোনো v192 runtime file আছে, সেগুলোও একই root-এ overwrite করুন। নতুন v194 JS/CSS root-এ যোগ করুন। অন্য app file delete করবেন না।
3. GitHub Pages deploy শেষ হলে app একবার reload করুন। নতুন service worker v212 install/activate হয়ে পুরোনো Terravex shell cache নিজে মুছে দেবে।
4. Engineering → Live Output Centre খুলে `STABLE v192 RESTORED` strip দেখুন।
5. 2D/3D DXF, Structural Studio DXF, Architectural Studio DXF, DXF Auto-Intake এবং Complete Field Package থেকে test download করুন।

## QA boundary
- Static asset/reference check, JS syntax, service-worker cache contract, export-provider preservation, v193 removal guard, DXF Blob URL retention and download-click ledger tests চালানো হয়েছে।
- v192 source DXF import/parser/round-trip fixtures আগের v192 implementation-এর একই files-এ preserved; v194 parser বা geometry generator পরিবর্তন করে না।
- Chromium headless full-app visual test এই environment-এ timeout করেছে; AutoCAD desktop open/save/plot test করা হয়নি। তাই এই দুটি external UI/desktop verification claim করা হচ্ছে না।
- Browser UI-এর download event initiation test করা হয়েছে; Operating System download manager-এর final file write এই environment থেকে নিশ্চয়তা দেওয়া যায় না।

## Format / engineering boundary
v192-এর structural/architectural geometry outputs, AC1015/R2000, mm normalisation এবং explicit INPUT HOLD handling অপরিবর্তিত। Live Output Centre-এর original v111 CAD route R12/metric output ও built-in validation/fallback-সহ পুনঃস্থাপিত। Output providers-এর format অনুযায়ী DXF-এর নিজস্ব header/version অক্ষত থাকবে; recovery guard file conversion বা reformat করে না।

`SOURCE-DERIVED PRELIMINARY CAD · ENGINEERING REVIEW REQUIRED · NOT FOR CONSTRUCTION`
