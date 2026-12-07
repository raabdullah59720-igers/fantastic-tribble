# TERRAVEX v154 — ENGINEERING LIVE OUTPUT CENTRE REBUILD

**ধরন:** Upgrade-only patch · সম্পূর্ণ application ZIP নয়  
**Baseline:** `fantastic-tribble-main (24).zip`  
**Release:** `v154.0.0-live-output-centre-rebuild`

## কী পরিবর্তন হয়েছে

- পুরোনো `ENGINEERING LIVE OUTPUT CENTRE`-এর `<aside>` shell সরিয়ে নতুন responsive `<section>` shell বসানো হয়েছে।
- আগের integration ID ও API অক্ষত রাখা হয়েছে, যাতে design selector, catalogue composition, output pack, 3D/2D monitor এবং export workflow সংযুক্ত থাকে।
- একই authoritative v153 native WebGL runtime ব্যবহার করা হয়েছে; দ্বিতীয় WebGL renderer বা দ্বিতীয় animation loop তৈরি করা হয়নি।
- 16টি visual mode, floor/stage selector, Auto Rotate, Reset View, 2D plan, WebGL/2.5D fallback, DXF/SVG/report export এবং Package 02 output integration রাখা হয়েছে।
- নতুন monitor shell-এ runtime state, estimated FPS এবং viewport size status দেখানো হয়। FPS runtime status থেকে আসে; শুধু 60 Hz target লেখা থাকলেই 60 FPS হয়েছে—এমন দাবি করা হয় না।
- viewport resize event coalesce করে আগের renderer-এর `requestResize()` API-তে পাঠানো হয়।
- service-worker cache version v154 করা হয়েছে এবং নতুন CSS/JS shell cache-এ যুক্ত হয়েছে।

## GitHub-এ ইনস্টল

1. বর্তমান repository-র `index.html`, `advanced-workbench.js`, `sw.js` এবং `QA/` folder backup করুন।
2. এই ZIP extract করুন।
3. ZIP-এর root থেকে নিচের পাঁচটি runtime file repository root-এ upload/replace করুন:
   - `index.html`
   - `advanced-workbench.js`
   - `sw.js`
   - `live-output-centre-v154.css`
   - `live-output-centre-v154.js`
4. ZIP-এর `QA/` folder repository-র `QA/` folder-এ যোগ করুন।
5. সব পরিবর্তন GitHub-এ commit/push করুন।
6. deployment শেষ হলে পুরোনো tab বন্ধ করে site নতুন করে খুলুন; `Ctrl + Shift + R` দিন। PWA cache update না হলে site পুনরায় খুলে service worker update সম্পন্ন হতে দিন।
7. `Engineering Workbench / Integrated Output System` খুলে নতুন `ENGINEERING LIVE OUTPUT CENTRE` পরীক্ষা করুন।

**v153 আলাদা করে আগে ইনস্টল করা বাধ্যতামূলক নয়।** এই v154 patch-এর `advanced-workbench.js`, `index.html` ও `sw.js` v153 frame-stability runtime-সহ এসেছে; এটি baseline (24)-এর ওপর সরাসরি প্রয়োগের জন্য তৈরি।

## Regression test

Node.js 18+ ব্যবহার করে repository root থেকে চালান:

```bash
node --check advanced-workbench.js
node --check live-output-centre-v154.js
node --check sw.js
node QA/test-live3d-stability-v154.cjs
node QA/test-engineering-live-output-centre-v154.cjs
```

## Rollback

1. backup থেকে আগের `index.html`, `advanced-workbench.js`, `sw.js` ফিরিয়ে দিন।
2. `live-output-centre-v154.css` ও `live-output-centre-v154.js` সরিয়ে দিন।
3. GitHub commit/push করে hard refresh দিন।

## সীমা

- 60 FPS একটি render target/cap; বাস্তব FPS GPU, browser, display refresh rate, power mode, model complexity এবং background load-এর ওপর নির্ভর করে।
- QA-তে simulated WebGL/2.5D runtime এবং source integration test করা হয়েছে; physical GPU-তে browser benchmark বা live deployment visual acceptance test করা হয়নি।
- এই UI/performance rebuild কোনো FEM, structural design, code compliance বা construction approval তৈরি/সার্টিফাই করে না।
