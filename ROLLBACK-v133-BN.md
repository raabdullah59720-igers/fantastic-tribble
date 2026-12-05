# TERRAVEX v133 — Rollback Guide (বাংলা)

1. v133 install করার আগে রাখা backup থেকে `index.html`, `advanced-workbench.js`, `architecture-form-studio.js`, `sw.js` ফিরিয়ে দাও।
2. নতুন `footprint-engineering-analysis-v133.js` ও `footprint-engineering-analysis-v133.css` মুছে দাও।
3. GitHub Pages redeploy হলে পুরোনো app tab/PWA বন্ধ করে পুনরায় চালু করো এবং hard refresh করো।
4. `sw.js`-এর cache version পুরোনো baseline-এ ফিরে গেলে পুরোনো shell cache আবার ব্যবহার হবে।
5. Browser local project data মুছবে না; rollback-এর জন্য site data clear করার প্রয়োজন নেই।

এই patch কোনো existing engineering solver data migration করে না।
