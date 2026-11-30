# TERRAVEX — Plot / Footprint Geometry: None Option (V85.1)

## এই আপগ্রেডে কী যোগ হয়েছে

`03 · Plot / footprint geometry` dropdown-এ নতুন **None · no plot / footprint geometry** option যোগ হয়েছে। এটি নির্বাচন করলে project-এর জন্য কোনো actual plot boundary বা footprint geometry দাবি করা হবে না।

### None নির্বাচিত থাকলে
- Plot/footprint dimension input নিষ্ক্রিয় থাকবে।
- কোনো plot area, footprint area, perimeter, site coverage বা FAR নির্ণয়/প্রকাশ করা হবে না।
- GFA ও plot-dependent finish/quantity values অনুপস্থিত (`NOT ASSESSED` / null) দেখানো হবে; proxy rectangle-এর মাপকে বাস্তব site measurement হিসেবে ব্যবহার করা হবে না।
- Engineering/report output-এ স্পষ্টভাবে `NO PLOT / FOOTPRINT GEOMETRY SELECTED` উল্লেখ থাকবে।
- Concept massing ও plan preview চালু রাখার জন্য internal rectangle **visual proxy** রাখা হয়েছে। এটি কেবল visual placeholder; survey boundary, legal parcel, measured dimension বা design input নয়।
- 2D/3D DXF export-এ proxy geometry `CONCEPT_PROXY` layer-এ থাকবে; বাস্তব plot/footprint layer বা dimension হিসেবে নয়।
- Catalogue dimension schedule-এ proxy dimension/area লুকানো থাকবে এবং unavailable status দেখাবে।

অন্য geometry option নির্বাচন করলে আগের geometry calculation path বজায় থাকে। Existing non-None geometry regression test-ও চালানো হয়েছে।

## কীভাবে ইনস্টল করবে

1. GitHub repository-র একটি backup/branch তৈরি করো।
2. ZIP-এর `REPLACE_IN_PROJECT_ROOT` ফোল্ডারের তিনটি ফাইল repository root-এ একই commit-এ replace করো:
   - `advanced-workbench.js`
   - `index.html`
   - `sw.js`
3. Commit ও Push করো এবং GitHub Pages deployment শেষ হতে দাও।
4. App-এর `Source Health & Offline System` থেকে `Refresh cached app shell` চালাও, তারপর hard refresh করো (`Ctrl + Shift + R`)।
5. Engineering/Building Concept-এর `03 · Plot / footprint geometry` dropdown-এ `None` নির্বাচন করে Calculate/Generate চালাও।

**এই আপগ্রেডে CSS, panel layout, navigation, 3D renderer, catalogue geometry profiles বা নতুন DOM ID যোগ/পরিবর্তন করা হয়নি।** `index.html`-এর বিদ্যমান 1,772টি ID এবং তাদের ক্রম অপরিবর্তিত আছে।

## Rollback

কোনো সমস্যা হলে `ROLLBACK_TO_V85`-এর একই তিনটি original V85 file repository root-এ ফিরিয়ে দাও, একই commit-এ push করো, তারপর Service Worker cache refresh/hard reload করো।

## QA-তে কী পরীক্ষা হয়েছে

- JavaScript syntax check (`advanced-workbench.js`, `sw.js`)
- V85 design geometry source regression: 15/15
- Live geometry catalogue: 32 building + 20 staircase + 20 window profiles; প্রতিটির আলাদা geometry signature
- None runtime: 31/31; live Calculate path, report output, dimension summary, catalogue schedule, DXF proxy layer এবং normal-geometry regression
- HTML existing IDs: 1,772; count/order অপরিবর্তিত; duplicate ID নেই
- PWA Service Worker cache name ও app cache references মেলানো
- ZIP integrity

## সীমাবদ্ধতা

এই QA source-level, Node-based runtime/mock-DOM এবং geometry regression test। GitHub Pages-এ live browser, actual GPU, AutoCAD বা CAD plotting acceptance test করা হয়নি। Internal concept proxy-কে surveyed plot geometry বা construction-ready drawing হিসেবে ব্যবহার করা যাবে না।
