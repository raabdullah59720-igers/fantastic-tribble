# TERRAVEX v159.0.0 — Installation Guide (বাংলা)

## এই প্যাকেজ কী

এটি **incremental upgrade patch**। পূর্বের `v158.1.0 FULL DETAIL SHEETS` ইতিমধ্যে app-এ install থাকা আবশ্যক। এটি সম্পূর্ণ app ZIP নয়।

## PATCH folder থেকে যে ফাইলগুলো upload করবেন

Repository root-এ নিচের ৫টি application file দিন:

| কাজ | ফাইল | পদক্ষেপ |
|---|---|---|
| Replace | `index.html` | আগের ফাইল replace |
| Replace | `sw.js` | আগের ফাইল replace |
| Replace | `field-design-input-bridge-v149.js` | আগের ফাইল replace |
| Replace | `engineering-output-command-center-v143.js` | আগের ফাইল replace |
| Add | `field-execution-detail-engine-v159.js` | নতুন ফাইল add |

`PATCH/`-এর ভেতরের file-গুলো repository root-এ upload করবেন; `PATCH` folder-টিকে repository-র ভিতরে nested folder হিসেবে upload করবেন না।

## Install ধাপ

1. GitHub repository-তে আগে একটি commit/backup তৈরি করুন।
2. ZIP extract করুন।
3. `PATCH/`-এর পাঁচটি file repository root-এ upload করুন; উপরের table অনুযায়ী চারটি replace এবং একটি add হবে।
4. Commit করে hosting deploy সম্পন্ন করুন।
5. Browser-এ hard reload করুন। PWA/service-worker cache পুরোনো হলে site-এর cached data clear করে আবার load করুন।
6. TerraVex-এর আগের **Complete Field Package** action ব্যবহার করে নতুন package generate করুন।
7. ZIP-এর `00-START-HERE/README-OPEN-FIRST.html` এবং `00-START-HERE/FIELD-EXECUTION-DETAIL-INDEX-v159.json` দেখুন।
8. CAD-এর জন্য `06-FIELD-EXECUTION/` এবং previous multi-discipline sheet-এর জন্য `02-FIELD-SHEETS/` খুলুন।
9. `02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json` ও `04-REPORTS/FIELD-EXECUTION-DETAIL-COMPLETENESS-REPORT-v159.html` দেখে missing/blocked item পূরণ/যাচাই করুন।

## গুরুত্বপূর্ণ dependency

`engineering-field-construction-sheets-v158.js`-এর `version` অবশ্যই `158.1.0` হতে হবে। v158.1.0 আগে install না থাকলে আগে সেই release-এর patch install করুন, তারপর v159.0.0। v158.0.x-এর ওপর সরাসরি v159 patch চালাবেন না।

## Rollback

1. আগের Git commit restore করুন অথবা backup থেকে চারটি replaced file ফিরিয়ে দিন: `index.html`, `sw.js`, `field-design-input-bridge-v149.js`, `engineering-output-command-center-v143.js`।
2. নতুন `field-execution-detail-engine-v159.js` মুছে দিন।
3. আগের commit redeploy করে browser/PWA cache refresh করুন।

## Field-use সতর্কতা

DXF হলো R12 ASCII DXF; native DWG, RVT, IFC বা পূর্ণ editable BIM নয়। Local XY set-out survey control নয়। V111 floor plan/room partition schematic coordination; approved architectural wall/opening set-out নয়। Reinforcement CAD কেবল current linked member থাকলে তৈরি হয় এবং সীমিত member detail; 3D output centreline wireframe। Structural frame output 2D preliminary analysis reference। Geotechnical, foundation, MEP, fire, temporary works ও code-specific design source module থেকে প্রকৃত design geometry না এলে gap/register-এ pending থাকবে। ITP, sequence ও daily record CSV হলো template; অনুমোদিত method statement নয়।

কোনো file parser test পাস করলেই drawing engineering-wise correct বা construction-approved হয় না। Surveyor, architect, structural engineer, geotechnical engineer, MEP/fire engineer এবং responsible authority/contract অনুযায়ী qualified reviewer-এর signed approval প্রয়োজন।
