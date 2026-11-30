TERRAVEX APEX — LIVE 3D MONITOR UPGRADE v78
===========================================

এই প্যাকেজটি আপনার আপলোড করা TERRAVEX Main Source (v77) থেকে তৈরি করা
incremental upgrade। পুরো অ্যাপ নতুন করে তৈরি করা হয়নি। মূল architecture,
অন্যান্য panel, catalogue, 2D plan, 03C reinforcement monitor এবং আগের
engineering calculation flow সংরক্ষণ করে Live 3D Monitor-এর প্রয়োজনীয়
চারটি root file আপডেট করা হয়েছে।

যে সমস্যাটি ঠিক করার লক্ষ্য
--------------------------
আগে catalogue থেকে কোনো design select না করলে monitor-এ শুধু text/status
দেখাতে পারত; Live 3D scene render হওয়ার শর্তটি selected catalogue design-এর
সঙ্গে যুক্ত ছিল। ফলে base project input থেকে default live building model
সবসময় render হতো না। এছাড়া viewer dock-এ export action-গুলো visual viewer-এর
আগে থাকায় কম height-এর screen-এ 3D viewport নিচে সরে যেত।

v78-এ পরিবর্তন
-------------
1. Catalogue selection ছাড়াও Section 01-এর current project inputs থেকে
   BASE PROJECT MASSING 3D scene তৈরি হবে।
2. WebGL/Three.js পাওয়া গেলে interactive Three.js model দেখাবে।
3. WebGL/Three.js unavailable হলে existing animated 2.5D building-massing
   fallback visible থাকবে; blank text-only monitor রাখা হবে না।
4. 3D scene current floor/storey count, height ও GFA থেকে HUD update করবে।
5. 3D model-এর pointer drag-to-orbit, wheel zoom, reset view ও render style
   controls রাখা হয়েছে।
6. Desktop-এ design selector এবং Live Output Monitor পাশাপাশি থাকবে।
   Selector scroll করার সময় monitor sticky থাকবে।
7. Dock-এর header-এর ঠিক পরেই 3D/2D viewer রাখা হয়েছে; export controls
   viewer-এর পরে, যাতে ছোট screen height-এ 3D viewport আগে দেখা যায়।
8. Mobile/tablet-এ এক কলামের responsive layout রাখা হয়েছে।
9. v78 asset URL এবং service-worker cache version bump করা হয়েছে।
10. Existing 2D Floor Plan এবং 03C reinforcement monitor সরানো হয়নি।

INSTALLATION — GitHub Repository
-------------------------------
সতর্কতা: প্রথমে আপনার বর্তমান GitHub repository/working directory-এর backup
রাখুন। ZIP-টি extract করুন।

REPLACE_IN_PROJECT_ROOT ফোল্ডারের ঠিক চারটি file আপনার app-এর root folder-এ
copy করুন এবং একই নামের file overwrite করুন:

- index.html
- advanced-workbench.js
- advanced-workbench.css
- sw.js

অন্য কোনো file delete বা replace করবেন না। তারপর GitHub-এ Commit ও Push করুন।

DEPLOY-এর পর
------------
1. GitHub Pages deploy সম্পন্ন হলে app একবার online খুলুন।
2. Browser-এ Ctrl + Shift + R দিয়ে hard refresh করুন।
3. পুরোনো service-worker cache থাকলে PWA/Cache panel থেকে “Refresh cached
   app shell” চালান, তারপর আরেকবার reload করুন।
4. Engineering Studio-তে গিয়ে Section 01 project inputs calculate করুন।
5. Design catalogue-এর কোনো item select না করেও BASE PROJECT MASSING দেখা
   উচিত। পরে catalogue থেকে design select করলে সেই component একই model-এ
   apply হবে।
6. 3D model-এ mouse drag করে orbit এবং wheel দিয়ে zoom পরীক্ষা করুন।

IMPORTANT LIMITS
----------------
- Three.js/WebGL live renderer-এর জন্য প্রথমবার internet/CDN access লাগতে পারে।
  CDN বা browser WebGL unavailable হলে 2.5D animated fallback দেখাবে।
- এটি concept massing monitor; BIM, survey-verified model বা construction-ready
  structural design নয়।
- Package-টি source-level QA-তে পরীক্ষা করা হয়েছে। এই runtime-এর Chromium
  স্থানীয় test server-টিকে organisation policy-তে block করায় end-to-end
  browser visual acceptance এখান থেকে সম্পন্ন করা যায়নি। আপনার deployed app-এ
  উপরের যাচাইগুলো করা আবশ্যক।

QA test চালাতে Node.js লাগবে। app-এর root folder-কে current working directory রেখে QA test script-টি
চালান: `node QA/test-live-3d-monitor-v78.cjs`। অর্থাৎ ZIP extract করার পর
QA folder-টি app root-এ কপি/রাখুন; source files root-এ থাকলে test চলবে।
