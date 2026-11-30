# TERRAVEX V85 — 32 Building + 20 Stair + 20 Window Geometry Upgrade

## উদ্দেশ্য
V84.1-এর Existing workspace, Engineering Accuracy, Satellite Site Assessment, Live 3D Monitor, Navigation ও report workflow অক্ষত রেখে Building Concept, Staircase এবং Window নির্বাচনকে প্রকৃত embedded Live 3D geometry, 2D plan ও DXF overlay-তে প্রয়োগ করা।

## Replace করার ফাইল (একই GitHub commit-এ)
`REPLACE_IN_PROJECT_ROOT` থেকে শুধু এই ৩টি ফাইল Root-এ Replace করুন:
- `advanced-workbench.js`
- `index.html`
- `sw.js`

নতুন আলাদা JavaScript asset বা CSS file নেই। Existing V84.1 `engineering-accuracy-verification.js`, `site-assessment-report.js`, stylesheet, data, other panels ও তাদের scripts অপরিবর্তিত।

## Install
1. Repository-এর বর্তমান V84.1 state-এর backup রাখুন।
2. ZIP Extract করুন।
3. `REPLACE_IN_PROJECT_ROOT`-এর ৩টি ফাইল Root-এ Replace করুন; অন্য কিছু Delete করবেন না।
4. তিনটি ফাইল একই Commit & Push-এ পাঠান।
5. GitHub Pages deployment সম্পন্ন হলে App-এর Source Health / PWA অংশে **Refresh cached app shell** চালান, তারপর Chrome Hard Reload করুন।
6. Building Concept থেকে একটি design card select করুন: নির্বাচনের সঙ্গে সঙ্গে Live 3D preview বদলাবে।
7. Staircase এবং Window category থেকে design select করুন; একই Model-এ Stair ও Window shape update হওয়া উচিত।
8. Preview পছন্দ হলে **Generate Output Pack** চাপুন। এটি staged composition commit করে এবং saved/design exports update করে।
9. Live 3D Monitor, 2D Plan এবং DXF output পরীক্ষা করুন।

## Geometry coverage
- Building Concepts: ৩২টি explicit name-to-archetype profile।
- Staircases: ২০টি পৃথক schematic profile—straight, U-shaped, dog-leg, L-shaped, spiral, helical, double-helix, floating, cantilever, scissor, mono-stringer, zigzag, curved, geometric, open-riser, winder, split, suspended, smart-modular ও glass।
- Windows: ২০টি পৃথক façade treatment—panoramic, floor-to-ceiling, sliding, casement, tilt-turn, bay, bow, corner-glass, frameless, electrochromic, skylight, clerestory, louvered, pivot, folding, arched, circular, double-glazed, acoustic-insulated ও solar-smart।
- একই selected component profile Live 3D, 2D plan এবং DXF plan overlay-তে ব্যবহার হয়।

## যাচাই ও সীমাবদ্ধতা
মূল catalogue records-এ নাম/typology আছে, কিন্তু প্রতিটি item-এর পূর্ণ original CAD drawing, dimensions, connection details, material specification বা code design নেই। তাই V85 নাম ও typology অনুযায়ী পৃথক parametric **schematic** geometry তৈরি করে; এটি source drawing-এর exact reconstruction নয়। Stair riser/tread, headroom, landing, egress, guardrail, support এবং accessibility code-compliance আলাদাভাবে design/check করতে হবে। Window treatment visual representation; glass/frame/anchor, wind/water/thermal/acoustic performance calculation নয়। Building massing profile structural design, load path, foundation বা reinforcement design নয়। Output-কে construction-ready বা code-certified হিসেবে ব্যবহার করবেন না।

## Layout & preservation
নতুন panel, DOM block বা CSS যোগ করা হয়নি। Existing DOM-এর ১,৭৭২টি ID এবং তাদের order অপরিবর্তিত; mount script-এর ID-ও একই। `index.html`-এ কেবল existing `advanced-workbench.js` cache-buster ও renderer metadata value বদলেছে; `sw.js`-এ cache version rotate হয়েছে। V84.1 Accuracy, Satellite Assessment, existing workspace positions এবং navigation অপরিবর্তিত।

## QA
ZIP-এর `QA` folder-এ source-contract test এবং embedded `makeGeometry()` runtime test আছে। Runtime test ৩২ building + ২০ staircase + ২০ window profile-এর mesh/line buffers, finite values এবং geometry uniqueness পরীক্ষা করে। এটি mock DOM/WebGL-free test; physical Chrome/GPU visual test নয়।

## Rollback
Rollback প্রয়োজন হলে `ROLLBACK_TO_V84_1` থেকে `advanced-workbench.js`, `index.html`, `sw.js` একই commit-এ restore করুন। এই তিনটি rollback file V84.1 baseline-এর SHA-256-এর সঙ্গে মিলিয়ে দেওয়া হয়েছে।
