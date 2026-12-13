# TERRAVEX APEX v168.0.0 — ইনস্টলেশন নির্দেশিকা

## প্যাকেজের উদ্দেশ্য

এই incremental patch বিদ্যমান `Storm-to-Fusion Research Chamber` প্যানেলকে browser-local research workspace হিসেবে চালু করে। এটি TerraVex-এর v167.0.0 chain-এর ওপর তৈরি। নতুন top-level panel তৈরি করা হয়নি; বিদ্যমান `stormfusion` route-ই ব্যবহার করা হয়েছে।

## GitHub Repository-তে প্রয়োগ

1. বর্তমান GitHub repository-এর একটি backup/commit তৈরি করুন।
2. ZIP extract করুন।
3. প্যাকেজের `PATCH/` ফোল্ডারের ভেতরের ছয়টি ফাইল repository root-এ একই path-এ copy করুন।
4. একই নামের ফাইল replace করুন; নতুন v168 JS/CSS file-ও root-এ add হবে।
5. Commit ও push করুন। GitHub Pages deploy শেষ হলে app hard-refresh করুন (`Ctrl+Shift+R`)।
6. Service Worker আপডেটের পর app একবার close/reopen করুন; প্রয়োজনে browser site data/cache clear করে আবার খুলুন।

## PATCH-এ থাকা ফাইল

- `index.html` — SFC connection desk ও source labels, v168 stylesheet/script reference
- `app.js` — `stormfusion` route title registration
- `sw.js` — v168 cache version এবং নতুন runtime asset precache
- `thunderstorm-energy-lab.js` — same-origin parent-এ synthetic pulse event bridge
- `storm-to-fusion-research-chamber-v168.js` — connection, local simulation, 3D view, report ও evidence logic
- `storm-to-fusion-research-chamber-v168.css` — panel styling

## Dependency

এই patch v167.0.0 application chain-এর ওপর নির্ভরশীল। আগের v162–v167 package থেকে install করা ফাইল delete/rename করবেন না। বিশেষত `external-library-loader.js`, `thunderstorm-energy-lab.html`, `thunderstorm-energy-lab.css`, `advanced-workbench.js` এবং আগের Engineering package files বজায় রাখুন।

এই package-এ সম্পূর্ণ app archive নেই; এটি শুধু প্রয়োজনীয় পরিবর্তিত/নতুন ফাইল ও documentation।

## প্রথমবার চালু করা

1. TerraVex খুলুন।
2. Sidebar → Laboratories → `Storm-to-Fusion Research Chamber` নির্বাচন করুন।
3. Panel active হলে এবং browser online থাকলে default Dhaka coordinates (`23.8103, 90.4125`) দিয়ে Open-Meteo read-only forecast connection স্বয়ংক্রিয়ভাবে চেষ্টা হবে।
4. `CONNECTED · MODEL FEED` দেখা গেলে provider response সফলভাবে parse হয়েছে। কেবল browser-এর `ONLINE` লেখা provider connection প্রমাণ করে না।
5. `CONNECT / TEST FEED` দিয়ে manual connection বা `REFRESH MODEL` দিয়ে নতুন response নিন। Location/timezone বদলালে পুনরায় connect করুন।
6. Device location ব্যবহার করতে `USE DEVICE LOCATION` বাটন চাপুন এবং browser permission দিন। অনুমতি ছাড়া geolocation চাওয়া হয় না।
7. Panel বন্ধ বা browser tab hidden হলে 3D rendering ও periodic refresh pause হয়। Panel আবার visible/active হলে auto-refresh enabled থাকলে resume হয়। Default interval 15 মিনিট।
8. `DISCONNECT` চাপলে automatic refresh বন্ধ হয়। পরে `CONNECT / TEST FEED` চাপলে manual reconnect করা যায়।

## Connection না হলে

- Browser online কিনা পরীক্ষা করুন।
- GitHub Pages HTTPS URL-এ app খুলুন।
- Latitude −90..+90, Longitude −180..+180 এবং অনুমোদিত timezone দিন।
- Provider HTTP error, timeout, CORS/network error বা rate limit হলে `CONNECTION FAILED` দেখাবে; cached values live হিসেবে দেখানো হবে না।
- `CAPE` provider থেকে না এলে সেটি `NOT RETURNED` থাকবে; কোনো synthetic value বসানো হবে না।
- WebGL/Three.js library load না হলে local conceptual canvas fallback থাকবে; retry control ব্যবহার করা যাবে।
- Thunderstorm Energy Lab iframe lazy-load হওয়ায় সেটি প্রথমবার চালু না থাকলে `Sync Thunderstorm Lab`-এ lab data পাওয়া নাও যেতে পারে। Direct Open-Meteo connector আলাদাভাবে কাজ করে।

## Output

- `Export JSON` — scenario, direct forecast snapshot, separate Lab snapshot, simulated pulse ledger, state ও local event evidence
- `Export CSV` — scenario, feed snapshot fields ও event history

সব output browser-generated local research evidence। এটি কোনো engineering approval, reactor readiness certificate বা physical system telemetry নয়।

## Rollback

GitHub-এর আগের commit restore করুন অথবা backup থেকে পূর্বের `index.html`, `app.js`, `sw.js` ও `thunderstorm-energy-lab.js` ফিরিয়ে দিন। নতুন v168 JS/CSS ফাইল remove করার আগে নিশ্চিত করুন যে `index.html` আর সেগুলো reference করছে না।
