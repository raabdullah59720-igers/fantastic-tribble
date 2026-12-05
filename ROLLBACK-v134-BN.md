# TERRAVEX v134 — Rollback Guide

1. `index.html` এবং `sw.js`-এর v134 backup থেকে restore করো অথবা একই source baseline `fantastic-tribble-main (20).zip` থেকে original copies ফেরত দাও।
2. `footprint-design-studio-v134.js` এবং `footprint-design-studio-v134.css` remove করো।
3. GitHub Pages redeploy করে hard refresh করো। PWA cache পুরোনো থাকলে Service Worker unregister করে reload করো।
4. v134 local design drafts `terravex-footprint-design-v134` key-তে browser localStorage-এ রাখা হয়; rollback-এর সময় স্বয়ংক্রিয়ভাবে মুছে যায় না। প্রয়োজন হলে JSON export করে রাখো, তারপর browser storage manually clear করো।
5. Rollback-এ v128–v133 geometry, renderer, Engineering Studio বা অন্য panel/source files remove করবে না।
