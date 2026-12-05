# TERRAVEX v126 — Rollback Guide

1. Deploy-এর আগে backup করা `index.html` এবং `sw.js` ফিরিয়ে দাও।
2. নিচের নতুন runtime files remove করো:
   - `terravex-project-engineering-evidence-v126.js`
   - `terravex-project-engineering-evidence-v126.css`
   - `engineering-evidence-schema-v126.json`
3. Service Worker cache clear/refresh করতে site reload করো; browser storage clear কোরো না।
4. v126 evidence records v125 common evidence store-এ লেখা হয়। Rollback করলে UI আর দেখাবে না, কিন্তু records মুছে যাবে না। আগে `EXPORT EVIDENCE REPORT JSON` দিয়ে records backup করো।
5. Browser IndexedDB/LocalStorage manually delete কোরো না—এতে v125-এর project basis, material records, audit ও analysis metadata-ও হারাতে পারে।
6. v126 package-এ original documents embed করা হয়নি; source documents Document Control-এ আগের মতো থাকবে।
