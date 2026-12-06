# Devil's Advocate Review — TERRAVEX v138

## মূল সিদ্ধান্ত

একটি monolithic `Generate All` action-এ প্রতিটি engineering solver চালিয়ে তারপর ZIP করা দ্রুত বা নির্ভরযোগ্য সমাধান নয়। কিছু module অসম্পূর্ণ input-এ blocked হতে পারে; solver state stale হতে পারে; সব calculation পুনরায় চালালে অপেক্ষা ও memory use বাড়ে; আর একাধিক module আলাদা সময়ে project state পড়লে output-এ mixed revision ঢুকে যেতে পারে। v138 তাই **capture → stage → validate → package → revision recheck** পদ্ধতি ব্যবহার করে।

## ঝুঁকি, সম্ভাব্য ব্যর্থতা ও নিয়ন্ত্রণ

| ঝুঁকি | Devil's Advocate প্রশ্ন | v138 নিয়ন্ত্রণ | অবশিষ্ট সীমা |
|---|---|---|---|
| Mixed revision | Drawing তৈরির মাঝখানে user input পাল্টালে? | Model fingerprint শুরু ও শেষে যাচাই; mismatch হলে ZIP বাতিল | API call চলার সময় change event queued হতে পারে; final check তা ধরে |
| Stale engineering data | পুরোনো solver result-কে নতুন design বলে দেখাবে? | Solver revision, saved audit time/status, reinforcement link ও floor revision fingerprint-এ যুক্ত; existing status unchanged | Source API যদি revision/time expose না করে, ওই module-এর internal change পুরোপুরি detect নাও হতে পারে |
| Unnecessary solver run | ZIP চাইলেই ভারী analysis চালাবে? | কোনো solver auto-run নয়; `getStudioAudit()` saved snapshot পড়া হয় | সর্বশেষ data চাইলে আগে user-কে module চালাতে হবে |
| UI freeze | সব CAD builder এক function-এ run করবে? | Plan DXF, massing DXF, SVG, report ও advanced artifacts আলাদা stage-এ; stage-এর মাঝে event-loop yield | Legacy builder প্রতিটি call-এর ভেতরে synchronous; একটি বড় call main thread block করতে পারে |
| ZIP CPU cost | Main thread-এ CRC ও archive assembly হবে? | Web Worker-এ ZIP/CRC; fallback-এ chunked CRC + UI yield | Web Worker নিষিদ্ধ/ব্যর্থ হলে fallback ধীর হতে পারে |
| Memory pressure | 4 GB RAM laptop-এ বড় ZIP crash করবে? | ২৪ MB/item, ৮০ MB total cap; ১২০ সেকেন্ড worker timeout | খুব বড় project-এ কিছু item আলাদা export করতে হবে; stored ZIP compressed নয় |
| Misleading completeness | সব module নেই তবু complete দেখাবে? | Output Gap Register ও READ-ME-তে unavailable/blocked evidence স্পষ্ট | Gap register নিজে engineering review বা approval নয় |
| Path corruption | ZIP extract করলে nested folders flatten হবে? | Path segment sanitize; folder separator preserve; traversal path reject | ZIP test এবং Python CRC integrity check করা হয়েছে; external unzipper compatibility hardware/browser-এ পুনরায় যাচাই করা উচিত |
| Cache ভুল | আগের ZIP নতুন model-এ reuse হবে? | Fingerprint ও change-event invalidation; cache only same mode/revision | Cache page memory-তে; refresh করলে পুনরায় generate হবে |
| Package too large | একসঙ্গে huge model package memory consume করবে? | per-item এবং total package limit | limit exceed হলে oversized file omit/gap বা package block হতে পারে; পৃথক export প্রয়োজন |

## Standard বনাম Advanced

- **Standard:** দ্রুত Section 01 core drawings/report/dimensions/finish output; optional floor coordination, catalog composition, structural snapshots, BBS এবং workspace evidence বাদ।
- **Advanced:** available catalog, floor coordination, saved Mansion/foundation/workflow evidence, reinforcement/BBS ও solver/workspace snapshots যোগ করে; তাই বেশি সময় ও memory লাগতে পারে।

Advanced মানেই বেশি accurate বা construction-ready নয়। এতে কেবল বেশি existing evidence যুক্ত হয়।

## Source-derived gaps / সতর্কতা

1. Current Engineering Studio `buildPlanDxf`, `buildDxf`, `buildSvg`, `buildHtmlReport`, `reportData` APIs ব্যবহার করা হয়। এরা existing source builders; v138 তাদের ভিতরের CAD geometry algorithm বদলায় না।
2. Floor coordination ও Mansion / Reinforcement / Solver results snapshot হিসেবে export হয়; v138 নিজে FEM, geotechnical, MEP, fire বা full BOQ solver implement করে না।
3. DXF check কেবল file wrapper/header/EOF পরীক্ষা। Native DIMENSION entity, scale, layer convention, entity closure, viewport, external CAD open/save fidelity বা drawing readability এতে প্রমাণ হয় না।
4. ZIP assembly worker-এ; legacy CAD/report builders main thread-এ। কোনো builder call ধীর হলে UI কিছু সময় আটকে যেতে পারে।
5. Stored ZIP compression করে না—CPU কম লাগে, কিন্তু file size বেশি হয়।
6. Same-session cache refresh-এর পর থাকে না।
7. কোনো generated file নিজে থেকেই AFC / approved-for-construction নয়; signed survey, adopted code, verified loads, soil test, discipline coordination এবং qualified professional sign-off আলাদা প্রয়োজন।

## QA-তে দেখা পুরোনো source-suite issue

এইগুলো v138-এ বদলানো হয়নি; release decision-এ স্বচ্ছতার জন্য উল্লেখ করা হলো:

- `test-model-output-accuracy-v116.cjs`: current v137.1 advanced-workbench implementation-সহ rerun-এ `each floor must receive zone/core/corridor geometry` assertion fail করেছে। v138 শুধু existing output API orchestrate করে; floor geometry engine পরিবর্তন করে না। এটি পরবর্তী আলাদা floor-program geometry fix-এর বিষয়।
- `test-engineering-automation-orchestrator.cjs`: পুরোনো test harness v74 API ও v75 cache নাম আশা করে, কিন্তু source-এ orchestrator v76। এর পাশাপাশি পুরোনো harness-এর DXF `NOTES` TEXT assertion-ও fail করে। Version/cache expectation stale; TEXT annotation assertion আলাদা unresolved source behaviour।
- `test-reinforcement-auto-generation.cjs`: test পুরোনো v69.2 release string আশা করে; source API v69.5, তাই assertion harness version mismatch-এ থামে।

## Release recommendation

v138-কে **Engineering output aggregation / delivery-speed improvement** হিসেবে release করা যেতে পারে; এটি drawing engine accuracy upgrade বা complete engineering design certification নয়। User-কে Standard/Advanced বেছে নেওয়ার সুযোগ, gap register এবং explicit approval boundary দিতে হবে।
