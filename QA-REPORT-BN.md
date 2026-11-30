# V84.1 QA REPORT — TERRAVEX ENGINEERING ACCURACY & VERIFICATION

## সারসংক্ষেপ

**V84.1 module QA: 45/45 PASS (V84.1 no-flow-shift integration included)**। পাশাপাশি V83 baseline থেকে চালানো বিদ্যমান Engineering/Architecture/Site Assessment/Monitor contracts regression যাচাই করা হয়েছে। এগুলো source-level ও automated checks; live GitHub Pages browser/GPU acceptance test নয়।

## পরীক্ষার ফলাফল

| Test | Result | Scope |
|---|---:|---|
| V84 verification-module suite | 45/45 PASS (V84.1 no-flow-shift integration included) | API integration, placement, V83/V82 preservation, benchmark values, negative input guards, export/stale checks |
| Existing Engineering depth regression | 32 assertions PASS | Existing Engineering Depth system |
| Existing Architecture Form / Mansion regression | PASS | Legacy and extended universal-building suite |
| Engineering automation regression | 33 assertions PASS | Existing design-selection automation; legacy test cache expectation updated to V84 namespace for the test run only |
| V82 Site Assessment report integration | PASS | Location provenance, HTML/JSON report propagation, clear action |
| V83 Live 3D static integration contract | 16/16 PASS | Native WebGL monitor, base model, mount, navigation lifecycle, fallback, Site Assessment presence; cache assertion aligned to V84 namespace for test run only |
| Service Worker required assets | 73/73 present | Merged V83 app source + V84 package files |
| JavaScript syntax | PASS | `index.html` script source / `advanced-workbench.js` / `sw.js` / V84 module checked separately |

## 45 V84 checks-এর বিষয়

- V84 API আলাদা; বিদ্যমান solver API replace করে না।
- V84.1 launcher ও modal fixed-position portal; report monitor-এর পরে কোনো content block যোগ হয় না।
- V83 Live 3D bootstrap এবং V82 Site Assessment integration source-এ অক্ষত।
- Service Worker-এর V84 cache namespace ও নতুন module asset যুক্ত।
- Benchmark runner existing solver core history-তে entry লেখে না; worker আলাদা instance-এ চালায়।
- Input change হলে audit stale হয়।
- JSON/HTML annex export path আছে।
- Section property, simply supported beam, cantilever beam, Darcy–Weisbach, layered-wall heat transfer ও approved bar take-off known-answer values tolerance-এর মধ্যে মেলে।
- Invalid hollow dimensions, transitional Reynolds range এবং missing beam stiffness controlled rejection পায়।
- 2D frame limitation এবং geotechnical/site-data evidence limitation explicit থাকে।

## Regression notes

দুটি pre-existing test script পুরোনো cache namespace hard-code করেছিল (`v75` / `v83`)। V84 cache name-এ একই assertion চালানোর জন্য temporary test copy-তে শুধু expected cache string align করা হয়েছে; application source-কে পুরোনো cache name-এ ফেরানো হয়নি। এই alignment-এর পর automation suite 33 assertions এবং monitor static suite 16/16 পাস করেছে।

## কী পরীক্ষা করা হয়নি

- Live GitHub Pages deployment-এ বাস্তব browser execution ও GPU/WebGL visual acceptance এই পরিবেশে চালানো হয়নি।
- V84 UI card-এর real end-user browser click-through test হয়নি; automated source/runtime harness ব্যবহার করা হয়েছে।
- Web Worker execution-এর mathematical logic shipped worker source-এর test harness-এ যাচাই হয়েছে; browser-এর নিজস্ব CSP/worker-policy configuration আলাদাভাবে যাচাই করা হয়নি।
- পুরো building design-এর structural safety, code compliance, geotechnical adequacy বা construction readiness certify করা হয়নি।

## Engineering interpretation

45/45 PASS (V84.1 no-flow-shift integration included) মানে নির্দিষ্ট known-answer kernel test ও integration contract পাস করেছে। এর মানে নয় যে সব App calculation সঠিক, বা কোনো generated design construction-ready। V84 পুরোনো হিসাবের উপর independent checks, provenance এবং warning যোগ করে; পুরোনো formulas/dimensions স্বয়ংক্রিয়ভাবে পরিবর্তন করে না।

## Portable QA fixture

`QA/fixtures/engineering-solver-worker.js` is a test-only copy of the existing worker kernel so the included Node test can run after extracting the ZIP. It is **not** part of `REPLACE_IN_PROJECT_ROOT` and must not be copied over the live application's worker.


## Layout preservation check (V84.1)

- `#page-engineering`-এ নতুন section insert করা হয় না।
- `#engReportMonitor`-এর পরে `insertAdjacentHTML` নেই।
- Launcher ও modal `document.body`-তে fixed-position portal হিসেবে যুক্ত হয়।
- Existing page content-এর flow, ordering, grid বা margins পরিবর্তন করা হয় না; শুধু Engineering Section active থাকলে floating launcher দেখা যায়।
