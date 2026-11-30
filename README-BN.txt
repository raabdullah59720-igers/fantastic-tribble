TERRAVEX APEX — LIVE 3D MONITOR UPGRADE V79
===========================================

এই প্যাকেজটি আগের V78 Live 3D Monitor সমস্যার জন্য তৈরি করা হয়েছে। V78-এ
মনিটরের render path Three.js CDN loader-এর ওপর নির্ভর করত। CDN/library load না
হলে 3D stage লুকিয়ে Canvas 2D preview দেখানো হতো। V79-এ Monitor-এর জন্য
self-contained native WebGL runtime যোগ করা হয়েছে; এতে 3D monitor-এর জন্য
Three.js/CDN download প্রয়োজন হয় না।

প্যাকেজে যা আছে
----------------
REPLACE_IN_PROJECT_ROOT/
  index.html
  advanced-workbench.js
  advanced-workbench.css
  sw.js
  terravex-live3d-runtime.js   [নতুন bundled renderer]

QA/
  QA-REPORT-BN.md
  TEST-RESULTS.txt

INSTALLATION — GitHub Repository
---------------------------------
1. তোমার বর্তমান TERRAVEX repository/ফোল্ডারের একটি backup রাখো।
2. ZIP Extract করো।
3. ZIP-এর REPLACE_IN_PROJECT_ROOT ফোল্ডারের ভেতরের পাঁচটি ফাইল তোমার
   repository-এর root folder-এ Copy করো। একই নামে থাকা চারটি ফাইল Replace
   করবে এবং terravex-live3d-runtime.js নতুন ফাইল হিসেবে যোগ করবে।
4. অন্য কোনো ফাইল Delete বা Replace করবে না। বিশেষ করে app.js, styles.css,
   অন্য panel, logo, data, library বা project assets অপরিবর্তিত রাখবে।
5. GitHub-এ Commit ও Push করো এবং Pages deployment সম্পন্ন হতে দাও।
6. তোমার HTTPS GitHub Pages URL খুলে Ctrl + Shift + R দিয়ে Hard Refresh করো।
7. Engineering Studio-তে যাও। Section 01-এর geometry / floors / coverage
   input ঠিক করে Calculate চাপো। Monitor Section 01 input থেকেই building
   massing তৈরি করবে।

PWA / CACHE REFRESH
-------------------
যদি পুরোনো interface দেখা যায়:
1. App-এর “Source Health & Offline System” panel খুলবে।
2. “Refresh cached app shell” বাটনে ক্লিক করবে।
3. Update complete হলে একবার page reload করবে।

MONITOR CONTROL
---------------
- Drag: camera orbit
- Mouse wheel: zoom
- Double-click বা View Reset: camera reset
- Glass / Solid / Wire: render mode
- Auto Rotate: automatic camera rotation চালু/বন্ধ
- Catalogue design নির্বাচন করলে Staircase, Structural Frame, Foundation,
  Balcony, Roof, Core, Systems ইত্যাদির schematic overlay যুক্ত হবে।
- কোনো design select না করলেও Section 01 Base Massing তৈরি হবে।
- Desktop-এ monitor ডান পাশে sticky থাকবে; smaller screen-এ monitor selector-এর
  ওপরে অগ্রাধিকার পাবে।

LIVE DIAGNOSTIC
---------------
Chrome/Edge-এ App খোলা অবস্থায় F12 → Console-এ লিখতে পারো:

  TERRAVEX_LIVE_3D_MONITOR.getStatus()

প্রত্যাশিত WebGL status:
  engine: "native-webgl"
  rendered: true

যদি engine "2.5d-fallback" দেখায়, তাহলে browser/device WebGL context বা shader
চালাতে পারেনি। এই ক্ষেত্রে visual fallback দেখা যাবে; এটি native 3D নয়। Console-
এর error এবং এই getStatus() result নিয়ে Bug Report করতে হবে।

গুরুত্বপূর্ণ সীমাবদ্ধতা
----------------------
- Native WebGL model হলো live conceptual massing visualization; এটি BIM,
  structural/FEM solver, construction drawing বা construction-ready model নয়।
- Selected catalogue components schematic overlay; final dimension, material,
  connection, code compliance বা structural safety যাচাই করে না।
- Runtime/Integration test-এ WebGL API mock ব্যবহার করা হয়েছে। এই build
  environment-এ Chromium graphics driver initialize না হওয়ায় GitHub Pages বা
  তোমার physical PC-তে পূর্ণ browser visual acceptance test করা সম্ভব হয়নি।
  তাই deployment-এর পর তোমার browser-এ getStatus() দিয়ে WebGL engine status
  যাচাই করা প্রয়োজন।

ROLLBACK
--------
সমস্যা হলে backup থেকে আগের চারটি ফাইল ফিরিয়ে দাও এবং নতুন
terravex-live3d-runtime.js সরিয়ে দাও। Source files delete করার আগে backup
নিশ্চিত করবে।
