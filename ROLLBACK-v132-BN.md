# TERRAVEX v132 Rollback

1. GitHub commit history থেকে v132 install-এর আগের `index.html`, `advanced-workbench.js` ও `sw.js` restore করুন (অথবা আপনার তৈরি backup থেকে ফিরিয়ে দিন)।
2. `footprint-live3d-shape-visual-repair-v132.js` delete করুন।
3. Cache clear করতে PWA app সম্পূর্ণ exit করে reopen করুন; browser-এ hard refresh দিন।
4. v128/v130/v131 footprint libraries এবং v129 interior modules delete করবেন না।
5. `site-plotting-animation-studio-v119.css` এবং `terravex-advanced-engineering-design-basis-v127.js/.css` restore assets; এগুলো অন্য বিদ্যমান module-এর dependency হতে পারে। Rollback-এর সময় এগুলো delete না করাই নিরাপদ।

Rollback-এর পর v131 monitor sync bridge থাকবে, তবে v132-এর lexical-scope repair ও final visual reconciler আর থাকবে না।
