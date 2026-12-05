# TERRAVEX APEX v125 — Rollback Guide (বাংলা)

যদি v125 card বা service-worker update-এ সমস্যা দেখা যায়:

1. v125 install-এর আগে রাখা backup/branch থেকে `index.html` ও `sw.js` restore করো।
2. Repository root থেকে শুধু এই নতুন v125 runtime files সরাও:
   - `terravex-universal-engineering-core-v125.js`
   - `terravex-universal-engineering-core-v125.css`
   - `engineering-source-registry-v125.json`
3. `QA/`-তে যোগ করা test files চাইলে সরানো যাবে; এগুলো runtime dependency নয়।
4. আগের v119, v120, v121, v122, v123 ও v124 files মুছবে না।
5. নতুন deploy-এর পর browser hard refresh করো; service worker নতুন HTML/JS না দেখালে site data/cache clear করার আগে local project data export/backup করে নাও।

## Local database

v125 আলাদা IndexedDB database name ব্যবহার করে: `terravex-universal-engineering-core-v125`। Rollback-এর জন্য এটি delete করা বাধ্যতামূলক নয়। Delete করলে v125-এর স্থানীয় Project Basis, material/evidence metadata, audit ও analysis-run records হারাবে। অন্য TERRAVEX database মুছবে না।

## Recovery check

- Engineering Studio খুলে v125 card আর load হচ্ছে কি না দেখো।
- Existing TABGES, Structural, RCC, Steel, Geotechnical, Engineering Workspace, Site Plotting ও Fusion Chamber খুলে দেখো।
- Browser console-এ missing script বা service-worker error থাকলে backup files পুনরায় restore করো।
