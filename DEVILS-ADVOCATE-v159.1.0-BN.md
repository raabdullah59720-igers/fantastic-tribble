# Devil's Advocate Review — TERRAVEX v159.1.0

## ইতিবাচক দিক

- Generate/cancel/restart race-এর ownership fix আছে।
- ZIP path ও file-size validation preflight-এর পরে এবং archive build-এর আগে করা হয়।
- DXF unit omission আর silently pass করে না; trusted unit না থাকলে artifact বাদ/রেকর্ড হয়।
- Stale source revision-এর specialist drawing বর্তমান project-এর সঙ্গে mix করা হয় না।
- Optional evidence বা malformed non-critical drawing পুরো package থামিয়ে দেয় না; critical master/field drawing-এর জন্য fail-closed আচরণ রাখা হয়েছে।
- 2,095টি static HTML ID এবং তাদের order baseline-এর সঙ্গে মিলে গেছে।

## এখনও যে ঝুঁকিগুলো রয়ে গেছে

1. এই QA environment browser navigation আটকে দেয়; তাই hosted browser এবং real user UI interaction নিশ্চিত হয়নি।
2. Native AutoCAD/Autodesk plotting, font, annotation overlap, paper size, viewport scale, xref এবং layer visibility পরীক্ষা হয়নি। DXF parse হওয়া মানে drawing visually correct হওয়া নয়।
3. Package test-এ 45টি gap ছিল। এটি expected QA outcome: source fixture-এ soil, structural, MEP বা other model data অনুপস্থিত/উপলভ্য ছিল না। User project-এও gap register না দেখে execution করা যাবে না।
4. Source floor-coordination engine-এর documented capacity 60 floors। UI/model input বেশি floor গ্রহণ করলেও generated floor geometry-এর supported limit আলাদা; 60-এর বেশি হলে incomplete status ধরে নিতে হবে।
5. Floor footprint-এ usable site geometry না থাকলে reliable set-out drawing তৈরি হবে না; `none` বা unknown site outline-কে অনুমান করে boundary করা যাবে না।
6. Reinforcement/structural reference CAD শুধুমাত্র current linked verified source module output থেকে তৈরি হতে পারে; generic placeholderকে rebar schedule বা design calculation হিসেবে ব্যবহার করা যাবে না।
7. Native DWG/RVT/BIM authoring এই patch-এর scope নয়; deliverable এখনও R12 DXF এবং companion reports/schedules।
8. ZIP runtime test isolated harness-এ; production browser, CDN availability, service-worker rollout, authentication permissions এবং concurrent user usage আলাদা acceptance test চায়।

## Release recommendation

**v159.1.0 can be deployed as a stability/integration patch over v159.0.0 after backup.**

এটিকে engineering design approval, structural safety certification, code compliance certificate অথবা IFC drawing release হিসেবে ব্যবহার করা যাবে না। Production-এ deploy করার পর একটি controlled project দিয়ে test package generate করতে হবে; তারপর responsible engineer-কে blockers, all relevant sheets, DXF scale/units এবং plotted PDF review করে approval দিতে হবে।
