# TERRAVEX — Engineering Load Combination & Envelope Upgrade v164.0.0

v164 হলো v162 + v163 Engineering Analysis & Verification Center-এর ওপর additive upgrade। এটি নতুন Top-Level Panel তৈরি করে না; existing `ENGINEERING ANALYSIS & VERIFICATION CENTER` internal builder subpanel-এ `06 · LOAD COMBINATION MATRIX & RESPONSE ENVELOPES` যোগ করে।

## নতুন capability
- v163 Frame Builder-এর current model load করা অথবা schema-valid 2D frame JSON import করা।
- বিদ্যমান v92 solver-এর ১২-combination ceiling পর্যন্ত custom D/L/W factor matrix।
- Negative W factor দিয়ে entered wind load-এর reverse sign response।
- Model topology/property/support screening।
- Combination-wise equilibrium verification।
- Member demand envelope: V, M, axial force, displacement, elastic stress estimate।
- Inter-storey horizontal drift demand।
- CSV + HTML/Print-PDF report export।
- Builder বা Project Workspace পরিবর্তিত হলে stale-result invalidation; reload ছাড়া পুরোনো ফলাফল export বন্ধ।

## Install
`DOCS/INSTALL-BN.md` অনুসরণ করো। v162 ও v163 patch আগে install থাকতে হবে। `PATCH` folder-এর চারটি file repository root-এ একই path-এ copy/replace করো।

## QA
`QA/run-v164-tests.cjs`-এর ২৩টি automated test PASS করেছে। Full browser/GitHub Pages deployment এবং AutoCAD Desktop acceptance এই package build-এ সম্পন্ন হয়নি।

## সীমাবদ্ধতা
এটি v92-এর planar 2D linear-elastic solver পুনর্ব্যবহার করে। পূর্ণ 3D FEM, code-derived combination automation, RCC/Steel capacity design, geotechnical, MEP/fire, native BIM বা ৯০%+ global accuracy claim নেই। বিস্তারিত: `DOCS/FEATURE-SCOPE-AND-LIMITS-BN.md`।
