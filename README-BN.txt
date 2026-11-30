TERRAVEX — MEASUREMENT-ONLY DRAWING EXPORT UPGRADE R5
====================================================

আপনার নির্দিষ্ট নির্দেশ অনুযায়ী DXF drawing export-এ এখন কেবল measurement/dimension
লেখা থাকবে। সব measurement লেখায় TVX_MEASUREMENT_BOLD style ব্যবহার করা হয়েছে
(Windows Arial Bold TrueType font: arialbd.ttf)। Drawing-এর নিচে একবারই থাকবে:

    MADE BY ABDULLAH AL RAFI

কোনো Engineering Analysis paragraph, audit note, catalogue name, zone description,
extra metadata বা report disclaimer DXF drawing-এ append করা হবে না। Full analysis
HTML/JSON report export আলাদা থাকবে; সেগুলো DXF drawing-এ ঢোকানো হবে না।

PACKAGE CONTENTS
----------------
REPLACE_IN_PROJECT_ROOT/
  advanced-workbench.js
  engineering-automation-orchestrator.js
  index.html
  sw.js

TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-MEASUREMENTS-ONLY-R5.dxf
PREVIEW_TOP_VIEW.png
QA-SUMMARY.txt

INSTALLATION (GITHUB / LOCAL PROJECT)
-------------------------------------
1. আপনার TERRAVEX repository-এর সম্পূর্ণ ZIP/working copy backup নিন।
2. ZIP খুলুন। REPLACE_IN_PROJECT_ROOT ফোল্ডারের চারটি ফাইল project-এর root-এ
   কপি করে আগের ফাইলগুলোর ওপর overwrite করুন। অন্য ফাইল delete বা replace করবেন না।
3. GitHub-এ চারটি updated file commit ও push করুন।
4. GitHub Pages deploy শেষ হলে app Chrome-এ খুলুন এবং Ctrl+Shift+R চাপুন।
5. App-এর PWA/Cache panel থাকলে app shell refresh করুন; updated service worker cache
   v78 ব্যবহার করবে। Browser offline থাকলে প্রথমে online অবস্থায় reload করুন।
6. এরপর নতুন করে 2D বা 3D DXF export করুন। পুরোনো download করা DXF নিজে থেকে বদলাবে না।

IMPORTANT
---------
- নতুন 2D ও 3D DXF export: geometry বজায় রেখে measurement-only text তৈরি করবে।
- 3D level datum lines থাকবে; level elevation values আলাদা 2D rows-এ থাকবে, যাতে
  Top/Plan view-তে একই X/Y স্থানে লেখা overlap না করে।
- Measurement text আলাদা style TVX_MEASUREMENT_BOLD ব্যবহার করবে। AutoCAD/Windows-এ
  Arial Bold font (arialbd.ttf) ইনস্টল/resolve হতে হবে।
- এই patch AutoCAD 2007 GUI-তে চালিয়ে দেখা হয়নি। Included DXF R12/AC1009 হিসেবে
  structural parsing এবং save/reload validation পাস করেছে। প্রথমে backup copy-তে খুলুন।
- কোনো structural calculation বা construction approval এই patch-এর অংশ নয়।
