# TERRAVEX v124 — Rollback

1. GitHub commit history থেকে v124 প্রয়োগের আগের `index.html` ও `sw.js` restore করুন।
2. v124-এর আগের `site-plotting-animation-studio-v120.js` এবং `site-plotting-animation-studio-v119-webgl.js` restore করুন (repository backup / previous deployed release থেকে)।
3. `site-plotting-animation-studio-v124.css` delete করুন।
4. `site-plotting-animation-studio-v120.css` কেবল তখনই delete করবেন, যদি নিশ্চিত হন repository-তে অন্য কোনো stylesheet/link/service-worker entry সেটি refer করে না; safest rollback-এ রেখে দিন।
5. GitHub Pages redeploy হওয়ার পর hard refresh করুন।

এই ZIP full application backup নয়; তাই rollback-এর আগে Git commit/branch backup রাখা আবশ্যক।
