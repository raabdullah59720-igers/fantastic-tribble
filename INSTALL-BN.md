# v166.0.0 ইনস্টলেশন নির্দেশনা

## পূর্বশর্ত
এই patch **v165.0.0-এর ওপর** প্রয়োগ করতে হবে। v162, v163, v164 এবং v165-এর পূর্ববর্তী dependency JS/CSS ফাইলগুলো repository-তে আগে থেকেই থাকতে হবে। এটি standalone app নয়।

## GitHub-এ প্রয়োগ
1. ZIP Extract করুন।
2. Extract করা `PATCH` folder খুলুন।
3. এর ৫টি ফাইল আপনার TerraVex GitHub repository root-এ upload করুন—যে folder-এ `index.html` আছে।
4. একই নামের ফাইল Replace করুন: `index.html`, `sw.js`, `engineering-computational-design-accuracy-core-v113.js`, `engineering-detail-drawing-pack-v165.js`, `engineering-output-command-center-v143.js`।
5. Commit করুন এবং GitHub Pages deployment সম্পন্ন হলে app refresh করুন।
6. Browser-এ Ctrl+F5 দিন। Service Worker পুরোনো থাকলে DevTools → Application → Service Workers থেকে পুরোনো registration unregister করে page reload করুন।

**গুরুত্বপূর্ণ:** GitHub-এ ZIP ফাইলটি শুধু upload করলে source update হবে না। `PATCH` folder-এর ভেতরের ৫টি file repository root-এ বসাতে হবে। `PATCH` folder নিজে nested folder হিসেবে upload করবেন না।

## Rollback
Upgrade-এর আগে উপরোক্ত ৫টি মূল ফাইলের backup রাখুন। সমস্যা হলে backup থেকে একই ৫টি ফাইল restore করে commit করুন। v162–v165 dependency ফাইল মুছবেন না।

## ব্যবহার
1. Engineering Project Workspace খুলুন।
2. Engineering Analysis & Verification Center-এ একটি structural model load করুন।
3. v164 Load Combination Matrix analysis পুনরায় চালান।
4. `07 · COMPUTATIONAL DESIGN CORE & TRUSTED ENGINEERING OUTPUT`-এ Build / Refresh চালান।
5. Audit status-এ BLOCKED থাকলে issue package তৈরি হবে না; CHECK থাকলে তা review hold হিসেবে report/manifest-এ থাকবে।
6. Trusted Delivery ZIP download করুন। এর মধ্যে master DXF, প্রতিটি পৃথক A3 DXF, CSV/HTML, model/analysis evidence, manifest এবং SHA256SUMS থাকবে।

SHA-256 ব্যবহারের জন্য GitHub Pages-এর HTTPS/secure context প্রয়োজন। Hash API unavailable হলে evidence ZIP issuance বন্ধ থাকবে।
