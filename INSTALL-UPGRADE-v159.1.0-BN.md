# TERRAVEX v159.1.0 — Stability Upgrade (বাংলা Installation Guide)

## এই আপগ্রেড কোন সংস্করণের ওপর প্রয়োগ করবেন?

এই patch হলো **v159.0.0-এর পরের incremental upgrade**। এটি `fantastic-tribble-main (25).zip` baseline-এ তৈরি v159.0.0 source state-এর সঙ্গে মিলিয়ে প্রস্তুত করা হয়েছে।

আপনার deployed repository যদি v159.0.0-এ থাকে, তাহলে এই ZIP-এর `PATCH/` folder-এর ৫টি application file repository root-এ upload করে একই নামের file replace করুন। v158.1.0 বা v159.0.0-এর পুরোনো ZIP আলাদা করে আবার upload করার প্রয়োজন নেই।

## Upload পদ্ধতি

1. বর্তমান GitHub repository-তে একটি backup branch বা commit তৈরি করুন।
2. এই ZIP extract করুন।
3. `PATCH/` folder খুলুন।
4. নিচের ৫টি file repository root-এ upload করুন এবং overwrite/replace করুন:
   - `index.html`
   - `sw.js`
   - `field-design-input-bridge-v149.js`
   - `engineering-output-command-center-v143.js`
   - `field-execution-detail-engine-v159.js`
5. কোনো পুরোনো source file delete করবেন না। `PATCH/`-এ delete operation নেই।
6. GitHub Pages বা আপনার বর্তমান deployment method দিয়ে deploy করুন।
7. Deployment সম্পন্ন হলে browser-এ hard reload করুন। PWA/service-worker cache পুরোনো file ধরে রাখলে site-এর application storage থেকে পুরোনো service-worker registration/cache clear করে পুনরায় reload করুন; production app-এর data/storage অকারণে clear করবেন না।

## গুরুত্বপূর্ণ dependency

এই release-এ আগের Field Construction Sheets engine **v158.1.0** অপরিবর্তিতভাবে ব্যবহৃত হচ্ছে। v159.0.0 থেকে সেটি repository-তে থাকলে সেটি রেখে দিন; remove বা rename করবেন না। এই patch সেটির replacement নয়।

## Upgrade-এর পরে পরীক্ষা

1. TerraVex খুলে Engineering Project/Output panel স্বাভাবিকভাবে load হচ্ছে কি না দেখুন।
2. একটি non-critical test project দিয়ে `Complete Field Package` চালান।
3. ZIP খুলে `00-START-HERE/` ও `02-FIELD-SHEETS/` দেখুন।
4. `FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json` এবং `OUTPUT-GAP-REGISTER.csv` আগে পড়ুন।
5. `01-CAD/`-এর master DXF এবং `06-FIELD-EXECUTION/`-এর field drawings আলাদাভাবে খুলুন। প্রয়োজন হলে সংশ্লিষ্ট discipline sheet-ও খুলুন।
6. DXF drawing unit, scale, layer, text size, lineweight ও plotting setting AutoCAD/Autodesk-এ engineer দিয়ে যাচাই করুন।
7. Missing/blocked detail পূরণ ও approved engineering review না হওয়া পর্যন্ত output-কে IFC/approved construction drawing হিসেবে ব্যবহার করবেন না।

## Rollback

কোনো সমস্যা হলে backup branch/commit থেকে আগের v159.0.0-এর এই ৫টি file ফিরিয়ে দিন এবং আগের deployed service-worker cache version ব্যবহার করে পুনরায় deploy করুন। অন্য app modules বা user data মুছবেন না।

## Patch scope

- ৫টি application file replace।
- নতুন application file add: ০টি।
- application file delete: ০টি।
- Existing panels/DOM element IDs পরিবর্তন করার উদ্দেশ্য নেই; QA-তে baseline-এর 2,095টি ID এবং তাদের ক্রম অপরিবর্তিত পাওয়া গেছে।
