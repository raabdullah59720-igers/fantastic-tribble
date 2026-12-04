# TERRAVEX v124 — Site Plotting Full-Sequence Duration Fix

## ইনস্টল করার আগে

এই patch-টি v123 application state-এর ওপর তৈরি। GitHub repository-তে v123 এবং আগের Site Plotting dependencies (v119/v120/v122) already installed আছে কি না নিশ্চিত করুন। পরিবর্তনের আগে repository branch/commit backup রাখুন।

## GitHub-এ প্রয়োগ

ZIP-এর root থেকে একই repository root-এ ফাইলগুলো copy করুন।

### Replace (৪টি)

1. `index.html`
2. `sw.js`
3. `site-plotting-animation-studio-v120.js`
4. `site-plotting-animation-studio-v119-webgl.js`

### Add (২টি)

5. `site-plotting-animation-studio-v120.css` — v123 service-worker-এর required asset; আগের overlay chain-এ এই ছোট compatibility stylesheet অনুপস্থিত থাকতে পারে।
6. `site-plotting-animation-studio-v124.css` — নতুন duration controls-এর styling।

`app.js`, TABGES, APEX workspaces, Thunderstorm, Storm-to-Fusion, Engineering, CAD, DXF/Hybrid intake অথবা অন্য কোনো module delete/replace করবেন না। ZIP-এ পূর্ণ app নেই।

## Deploy ও browser refresh

1. GitHub Pages deployment complete হওয়া পর্যন্ত repository commit/publish করুন।
2. App খুলে `Ctrl + Shift + R` hard refresh করুন।
3. Site Plotting Animation Studio খুলুন এবং `04 / FULL-DESIGN ANIMATION SETTINGS` দেখুন।
4. `Seconds per stage`-এ 15, 30, 60 বা 120 লিখে Enter/field blur করুন, অথবা quick preset চাপুন।
5. Upload করা design-এর `FULL DESIGN SEQUENCE` estimate-এ stage count × per-stage duration যাচাই করুন।
6. `Play full sequence` চাপলে প্রথম stage থেকে শেষ stage পর্যন্ত animation চলবে। Video export final stage সম্পন্ন হলে stop হবে (browser MediaRecorder support থাকলে)।

## Duration নিয়ম

- Editable: 0.7 থেকে 86,400 seconds (প্রতি stage সর্বোচ্চ 24 ঘণ্টা)।
- ৮ সেকেন্ড আর overall sequence limit নয়।
- Full sequence duration = generated stage count × seconds per stage.
- Sequence কেবল শেষ stage সম্পন্ন হলে শেষ হয়; user pause/stop করলে স্বাভাবিকভাবেই থামে।
- Parser-accepted geometry-র সব entity WebGL renderer-এ পাঠানো হয়; পুরোনো 15,000-entity silent truncation সরানো হয়েছে।
- Existing parser limits অপরিবর্তিত: সর্বোচ্চ 25,000 entities / 120,000 vertices এবং 50 MB source file।

## Compatibility notes

- `site-plotting-animation-studio-v120.js` filename ও পুরোনো global API aliases রাখা হয়েছে backward compatibility-এর জন্য; internal module version v124.0.0.
- নতুন stylesheet ও script cache-busting query এবং service-worker cache version v124 ব্যবহার করে।
- পুরোনো v118/v119/v120 CSS/JS files মুছবেন না।
