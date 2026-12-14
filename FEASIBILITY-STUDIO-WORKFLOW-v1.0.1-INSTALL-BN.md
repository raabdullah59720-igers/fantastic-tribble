# TERRAVEX Feasibility Studio Workflow UI v1.0.1 — GitHub Installation

## এই ZIP কী করে
এই package শুধু `Engineering & Architecture Feasibility Studio`-এর navigation ও visual arrangement সাজায়। Original calculation engine, solver, CAD/3D module, BOQ/BBS logic বা report generator প্রতিস্থাপন করে না।

## GitHub repository-তে বসানোর নিয়ম
ZIP extract করে ফাইলগুলো repository-এর root-এ রাখুন, অর্থাৎ যেখানে আপনার বর্তমান `index.html` আছে।

1. `index.html` — repository-র বর্তমান `index.html`-এর সঙ্গে replace করুন। এই সংস্করণে শুধু নতুন CSS/JS reference যোগ করা হয়েছে।
2. `sw.js` — repository-র বর্তমান Service Worker-এর সঙ্গে replace করুন। এতে নতুন layout CSS/JS-কে existing offline shell cache-এ যোগ করা হয়েছে। পুরোনো cache namespace বদলানো হয়নি।
3. `feasibility-studio-workflow-v1.css` — নতুন file হিসেবে upload করুন।
4. `feasibility-studio-workflow-v1.js` — নতুন file হিসেবে upload করুন।
5. QA report ও manifest documentation হিসেবে রাখতে পারেন; এগুলো app runtime-এর জন্য প্রয়োজনীয় নয়।

**গুরুত্বপূর্ণ:** ZIP-এর ফাইলগুলো existing repository root-এ overlay করবেন। অন্য কোনো original app file delete করবেন না। এটি full application ZIP নয়।

## Deploy-এর পর
- GitHub Pages deployment সম্পন্ন হলে site একবার online অবস্থায় খুলুন।
- Desktop Chrome-এ hard refresh করুন।
- Service Worker update হওয়া পর্যন্ত একবার reload প্রয়োজন হতে পারে।
- Stage 00–09, 2D/3D monitor, original Civil/Mansion subpanel, CAD/export এবং project save/load flow পরীক্ষা করুন।

## Rollback
আগের repository revision বা backup থেকে `index.html` ও `sw.js` restore করুন, তারপর নতুন দুই layout asset (`feasibility-studio-workflow-v1.css`, `feasibility-studio-workflow-v1.js`) সরিয়ে দিন। অন্য কোনো file rollback করার প্রয়োজন নেই।

## QA সীমা
Source/static check এবং isolated Chromium fixture check পাস করেছে। এই execution environment-এ সম্পূর্ণ deployed application-কে local URL দিয়ে চালানো administrator policy দ্বারা blocked হয়েছে; তাই deployed-site full regression test সম্পন্ন হয়েছে বলে দাবি করা হচ্ছে না। বিস্তারিত: `FEASIBILITY-STUDIO-WORKFLOW-QA-v1.0.1.md`।
