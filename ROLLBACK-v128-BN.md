# TERRAVEX v128 Rollback

1. v128 deploy করার আগে নেওয়া v127 backup থেকে `index.html`, `sw.js`, `advanced-workbench.js` এবং `architecture-form-studio.js` restore করুন।
2. v127 `sw.js` restore হওয়ার পর browser/PWA reload করুন, যাতে v128 cache shell আর active না থাকে।
3. এরপর `footprint-geometry-library-v128.js` delete করা যাবে, কারণ restored v127 `index.html` আর file-টি load করবে না।
4. অন্য application file বা user project data delete করবেন না।

Backup না থাকলে এই ZIP-এর `index.html`, `sw.js`, `advanced-workbench.js` এবং `architecture-form-studio.js`-কে v127 rollback source হিসেবে ব্যবহার করবেন না; এগুলো v128 patch files। সেক্ষেত্রে মূল v127 upgrade package থেকে আগের versions পুনরুদ্ধার করুন।
