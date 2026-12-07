# TERRAVEX LIVE 3D MONITOR PERFORMANCE UPGRADE v150

## GitHub-এ ইনস্টল

১. ZIP extract করো।
২. `PATCH` folder খোলো।
৩. `PATCH`-এর ১৩টি ফাইল তোমার TERRAVEX repository-এর root folder-এ copy করো।
৪. একই নামের ফাইল replace করো। অন্য কোনো project file delete করবে না।
৫. GitHub-এ commit ও push করো।
৬. Deploy হওয়ার পর app একবার online অবস্থায় খোলো, v150 service worker install হতে দাও, তারপর page reload করো।

এটি cumulative patch: v147/v148-এর monitor, massing ও output-fidelity পরিবর্তন ধরে রেখেছে; Building Design input bridge-ও অন্তর্ভুক্ত করেছে; এবং Live 3D runtime-এ v150 performance update যোগ করেছে। এটি `fantastic-tribble-main (22).zip`-এর root layout এবং v148 পর্যন্ত update করা repository-এর জন্য প্রস্তুত। PATCH-এর ১৩টি ফাইলের কোনোটি নিয়ে repository-তে আলাদা local edit থাকলে replace করার আগে backup রাখবে।

## Monitor-এ কী পরিবর্তন হয়েছে

- আগের ৫০ ms redraw gate (সর্বোচ্চ প্রায় ২০ FPS) বাদ দিয়ে `requestAnimationFrame`-ভিত্তিক সর্বোচ্চ ৬০ rendered FPS pacing।
- ৭৫ Hz ও ১২০ Hz display-তেও অপ্রয়োজনীয় GPU load না বাড়িয়ে ৬০ FPS target।
- একই frame-এ একাধিক redraw request এলে একবারই render।
- Model, visual mode ও floor অনুযায়ী static view geometry cache।
- Selection/measurement marker আলাদা transient GPU buffer-এ; ছোট interaction-এর জন্য পুরো building mesh পুনরায় upload নয়।
- Field-design spatial overlay বদলালে কেবল সংশ্লিষ্ট line buffer refresh।
- Canvas pixel ratio সর্বোচ্চ ১.২৫ এবং render pixel budget সীমিত।
- High-performance WebGL hint এবং সমর্থিত হলে low-latency 2D fallback।
- Main thread দীর্ঘ সময় আটকে গেলে catch-up frame burst তৈরি করবে না।
- Monitor hidden/out-of-view হলে continuous animation থামবে।
- `TERRAVEX_LIVE_3D_MONITOR.getStatus()`-এ performance diagnostics যোগ হয়েছে।

## পরীক্ষার সীমাবদ্ধতা

Controlled RAF/WebGL-mock ও 2.5D harness-এ simulated 60/75/120 Hz display cadence-এ ৬০ rendered FPS পাওয়া গেছে। তবে বাস্তব Chromium visual test চালানোর সময় এই environment-এ Chromium-এর EGL/ANGLE graphics initialization ব্যর্থ হয়েছে। তাই real-device WebGL rendering, প্রকৃত hardware FPS অথবা live GitHub Pages deployment verified বলা হচ্ছে না। ৬০ FPS হলো target/cap, সব computer ও সব complex model-এ guarantee নয়। এই performance profile-এ WebGL multisample antialiasing বন্ধ রাখা হয়েছে; কিছু diagonal edge আগের তুলনায় কম softened দেখাতে পারে।

## QA script চালাতে

Patch apply করার পর repository root থেকে Node.js থাকলে চালানো যাবে:

```bash
node QA/test-live3d-performance-v150.cjs
node QA/test-field-design-input-bridge-regression-v150.cjs
node QA/test-live3d-output-fidelity-regression-v150.cjs
node QA/test-master-cad-field-summary-regression-v150.cjs
```

বিদ্যমান `footprint-render-geometry-v130.js` ও অন্যান্য app dependency repository-তে অক্ষত রাখতে হবে।
