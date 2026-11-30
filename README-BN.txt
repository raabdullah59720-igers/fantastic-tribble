TERRAVEX APEX — LIVE 3D MONITOR UPGRADE V80
============================================

এই V80 প্যাকেজটি তোমার আপলোড করা Main Source ZIP
`fantastic-tribble-main (12).zip` ধরে তৈরি। আগের V78/V79 প্যাকেজ কাজ না করার
পর মূল source, monitor mount, render lifecycle, CSS viewport এবং Service Worker
cache dependency আবার পরীক্ষা করা হয়েছে।

V80-এ কী ঠিক করা হয়েছে
----------------------
1. Native WebGL 3D renderer এখন `advanced-workbench.js`-এর ভেতরেই embedded।
   আলাদা `terravex-live3d-runtime.js` ফাইল যোগ করার প্রয়োজন নেই।
2. Section 01 Calculate হলে বর্তমান site polygon, coverage, storey ও height থেকে
   3D building massing তৈরি হবে। Catalogue থেকে কিছু Select না করলেও Base
   Project Massing দেখানোর ব্যবস্থা রাখা হয়েছে।
3. Engineering page-এ প্রবেশের পর layout settle হলে monitor আবার render/resize
   হবে। ফলে hidden page-এ প্রথম Calculate হওয়ার কারণে viewport-এর size ভুল
   থাকলে পুনরায় ঠিক হওয়ার সুযোগ থাকবে।
4. Monitor stage, canvas visibility, dimensions, render count ও engine status
   পরীক্ষা করার diagnostic API যোগ হয়েছে।
5. Native WebGL context / shader ব্যর্থ হলে text-only monitor না রেখে existing
   visual 2.5D fallback canvas দেখাবে এবং error status রাখবে।
6. Desktop-এ right-side sticky monitor; ছোট screen-এ monitor-first layout রাখা হয়েছে।
7. Service Worker cache version V80 করা হয়েছে। V80 আর কোনো নতুন runtime file
   mandatory cache-এ খোঁজে না।
8. Uploaded Main ZIP-এ না থাকা সাতটি `LEGAL/*.md` ফাইল আগের Service Worker-এর
   REQUIRED_SHELL list-এ ছিল। `cacheRequiredAsset()` সেগুলো না পেলে install
   ব্যর্থ করত। ওই অনুপস্থিত Legal download files-কে mandatory cache list ও
   PWA health check থেকে সরানো হয়েছে। Main ZIP-এ থাকা অন্য required assets-এর
   70/70 path যাচাই করা হয়েছে।

প্যাকেজের ফাইল
--------------
REPLACE_IN_PROJECT_ROOT/
  index.html
  advanced-workbench.js
  advanced-workbench.css
  sw.js

গুরুত্বপূর্ণ: এই V80-এ শুধু চারটি existing root file replace করতে হবে।
কোনো পঞ্চম runtime file নেই এবং অন্য কোনো panel/source file delete করার দরকার নেই।

GitHub Installation
-------------------
1. GitHub repository-এর বর্তমান branch/download-এর backup রাখো।
2. ZIP Extract করো।
3. `REPLACE_IN_PROJECT_ROOT` ফোল্ডারের ভেতরের চারটি ফাইল repository root-এ
   একই নামের ফাইলগুলোর জায়গায় Replace করো। Folder-টি নিজে nested করে upload করবে না।
4. অন্য কোনো file delete বা replace করবে না।
5. চারটি ফাইল Commit ও Push করো। GitHub Pages deployment complete হওয়া পর্যন্ত
   repository-এর Pages deployment status দেখো।
6. Published app URL-এ গিয়ে Ctrl + Shift + R দিয়ে Hard Refresh করো।
7. Engineering Studio → Section 01-এ Storey / Geometry / Coverage input ঠিক রেখে
   Calculate চাপো। প্রথমবার monitor card visible না হলে page থেকে বের হয়ে আবার
   Engineering Studio-তে ঢুকে দেখো; V80 entry lifecycle-এ render ও resize retry আছে।

যদি পুরোনো cache দেখা যায়
-------------------------
Chrome/Edge → F12 → Application → Service Workers-এ V80 worker active হয়েছে কি না
দেখো। Update হয়েছে কিন্তু পুরোনো shell থাকলে একবার page reload করো। দরকার হলে
Service Workers-এ পুরোনো worker Unregister করে page reload করো; V80 worker নতুন
cache তৈরি করবে। Site data clear করলে local preferences ও offline data মুছে যেতে পারে,
তাই সেটি শেষ বিকল্প হিসেবে ব্যবহার করবে।

Monitor Diagnostics
-------------------
App খোলা অবস্থায় F12 → Console-এ এই command চালাও:

  TERRAVEX_LIVE_3D_MONITOR.getStatus()

Native WebGL সফল হলে প্রত্যাশিত মূল মান:
  version: "v80-embedded"
  engine: "native-webgl"
  rendered: true
  stageVisible: true
  canvasConnected: true
  stageWidth: একটি positive সংখ্যা
  stageHeight: একটি positive সংখ্যা

আরও একবার জোর করে বর্তমান Section 01 model render করতে:

  TERRAVEX_LIVE_3D_MONITOR.refresh()

Engineering Studio-এর মাধ্যমে status পেতে:

  TERRAVEX_ENGINEERING_STUDIO.getLive3DStatus()

ফলাফল বুঝবে যেভাবে:
- `version` না এলে V80 JS load হয়নি বা পুরোনো source চলছে।
- `stageFound: false` হলে monitor HTML mount পাওয়া যায়নি।
- `stageVisible: false` বা width/height 0 হলে CSS/layout/mount সমস্যা রয়ে গেছে।
- `engine: "2.5d-fallback"` হলে Browser/device-এর WebGL context বা shader চালু হয়নি;
  এটি native 3D নয়, তবে visual fallback দৃশ্যমান থাকা উচিত।
- `engine: "native-webgl"`, `rendered: true`, `stageVisible: true` হলে renderer
  model তৈরি করে visible stage-এ attach করেছে।

Control
-------
- Mouse drag: orbit
- Mouse wheel: zoom
- Double click / Reset View: camera reset
- Glass / Solid / Wire: rendering mode
- Auto Rotate: automatic rotation
- Section 01 input change + Calculate: live model refresh

Engineering limitation
----------------------
এটি concept-stage architectural massing visualization। এটি BIM, FEM/structural solver,
construction-ready detail model, permit drawing বা professional certification নয়।
Catalogue component overlay-গুলো schematic visual representation। Dimensions, materials,
connections, code compliance ও structural safety qualified engineer দিয়ে independently
verify করতে হবে।

QA LIMITATION
-------------
Source/mock tests ও syntax/integration checks করা হয়েছে। এই কাজের environment-এ
Chrome/Chromium-এর graphics driver initialize না হওয়ায় বাস্তব browser/GitHub Pages-এ
GPU rendering-এর visual acceptance test করা যায়নি। তোমার published app-এর বাস্তব
WebGL status উপরের Console command দিয়ে যাচাই করতে হবে।
