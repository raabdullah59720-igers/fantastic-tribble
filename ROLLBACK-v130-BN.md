# TERRAVEX APEX v130 — Rollback

1. v130 install-এর আগে backup করা `index.html`, `sw.js` ও `advanced-workbench.js` restore করুন।
2. নতুন `footprint-render-geometry-v130.js` file মুছে দিন।
3. `footprint-geometry-library-v128.js` মুছবেন না—এটি v128 footprint selector ও architecture-form integration-এর dependency।
4. GitHub Pages redeploy করুন।
5. App খুলে `Ctrl + Shift + R` দিন। Service worker-এর পুরোনো cache বা stale page থাকলে browser site data/cache refresh করুন।
6. Rollback-এর পর v129 interior-room module ও v128 footprint feature চালু থাকার কথা; rollback-এর আগে data export/backup রাখুন।
