TERRAVEX v157 INSTALLATION GUIDE — বাংলা

প্যাকেজ: TERRAVEX-UNIFIED-PARAMETRIC-BUILDING-INTELLIGENCE-UPGRADE-v157.zip
ধরন: Incremental upgrade only; Full application ZIP নয়।

গুরুত্বপূর্ণ prerequisite
এই v157 প্যাকেজটি v156-এর cumulative installation-এর ওপর তৈরি। অর্থাৎ v154 + v155 + v156 ইতিমধ্যে install থাকা প্রয়োজন। v154-এর Engineering Live Output Centre shell/controller এবং v155/v156-এর category sync ও geometry fixes মুছে ফেলবে না।

১) GitHub repository-র বর্তমান branch/commit backup করুন।
২) ZIP extract করুন।
৩) ZIP-এর root থেকে শুধু এই ৩টি runtime file repository root-এ replace করুন:
   - advanced-workbench.js
   - index.html
   - sw.js
৪) `QA` folder repository root-এ যোগ করুন। এটি runtime-এর জন্য বাধ্যতামূলক নয়, কিন্তু regression test চালাতে প্রয়োজন।
৫) README, QA report, manifest, checksum ও rollback file documentation হিসেবে রাখতে পারেন।
৬) GitHub-এ commit/push করুন এবং deployment complete হতে দিন।
৭) পুরোনো browser tab বন্ধ করে deployed app নতুন করে খুলুন। তারপর Ctrl + Shift + R দিন।
৮) Service Worker পুরোনো cache ধরে রাখলে reload করুন এবং নতুন `v157` cache active হয়েছে কি না পরীক্ষা করুন।

অপরিবর্তিত রাখবে
- footprint-render-geometry-v130.js
- live-output-centre-v154.css
- live-output-centre-v154.js
- অন্য সব existing application file ও panel

কীভাবে ব্যবহার করবে
১) Section 01-এ building use, storeys, dimensions, floor height, site/footprint input দিয়ে Calculate করো।
২) বিদ্যমান 01B Category-Based Design Selector-এ design নির্বাচন করো।
৩) বিদ্যমান 03 Live 3D Concept Massing-এ model দেখো।
৪) Floor plan preview update হয়েছে কি না দেখো।
৫) 2D DXF, 3D DXF, SVG বা report export করার সময় Output Pack/report-এ unified model revision ও consistency audit পরীক্ষা করো।
৬) Geometry input বা category composition পরিবর্তন করলে পুনরায় Calculate/preview update করো; পুরোনো preview revision-কে নতুন model ধরে নিও না।

Regression test চালানো (Node.js 18+)
Repository root থেকে:
  node QA/test-unified-parametric-model-v157.cjs
  node QA/test-live3d-design-accuracy-v157.cjs
  node QA/test-category-sync-v157.cjs
  node QA/test-engineering-live-output-centre-v157.cjs
  node QA/test-unified-output-consistency-v157.cjs

Test file-গুলো repository root-এর existing index.html, advanced-workbench.js, sw.js, footprint-render-geometry-v130.js এবং v154 CSS/controller references ব্যবহার করে।

Rollback
ROLLBACK-v157-BN.txt অনুসরণ করে v156 backup থেকে advanced-workbench.js, index.html এবং sw.js restore করো।

সতর্কতা
- পুরো application ZIP দিয়ে repository overwrite করবে না।
- v154 CSS/controller বা v130 tessellator delete করবে না।
- Plot / footprint = NONE হলে generated polygon কেবল visual proxy; measured/surveyed geometry নয়।
- 60 Hz হলো target; real GPU-তে 60 FPS নিশ্চিত নয়।
- Concept geometry validation structural safety, code compliance বা construction approval নয়।
