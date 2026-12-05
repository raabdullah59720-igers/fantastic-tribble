# TERRAVEX v132 — Live 3D Footprint Visibility Fix

## কোন version-এর ওপর

এই patch **v131**-এর ওপর তৈরি। এটি Full App নয়; শুধু প্রয়োজনীয় integration patch। Install করার আগে GitHub repository-র `index.html`, `advanced-workbench.js` ও `sw.js` backup রাখুন।

## Replace করুন

1. `index.html`
2. `advanced-workbench.js`
3. `sw.js`

## Add করুন

1. `footprint-live3d-shape-visual-repair-v132.js`
2. `site-plotting-animation-studio-v119.css`
3. `terravex-advanced-engineering-design-basis-v127.js`
4. `terravex-advanced-engineering-design-basis-v127.css`

শেষের তিনটি asset এই patch-এ পুনরায় রাখা হয়েছে, কারণ v131 source tree-এর service-worker manifest ও HTML এগুলোকে reference করছিল কিন্তু source tree-তে file অনুপস্থিত ছিল। এগুলো existing v119/v127 module-এর আসল পূর্ববর্তী patch package থেকে নেওয়া; নতুন করে rewrite করা হয়নি।

## যা অবশ্যই অক্ষত রাখবেন

- `footprint-geometry-library-v128.js`
- `footprint-render-geometry-v130.js`
- `footprint-live3d-selection-bridge-v131.js`
- `live3d-interior-room-geometry-v129.js` ও CSS
- `building-floor-coordination-v111.js`
- `app.js`, TABGES, Structural, RCC, Steel, Geotechnical, BIM, BOQ/BBS, MEP, Fusion ও Site Plotting-এর অন্যান্য modules

কোনো existing file delete করবেন না।

## GitHub install steps

1. ZIP extract করুন।
2. উপরের Replace files repository-তে overwrite করুন।
3. Add files repository root-এ upload করুন।
4. Commit/push করুন এবং GitHub Pages deployment সম্পূর্ণ হতে দিন।
5. Browser-এর পুরোনো TERRAVEX tab বন্ধ করুন। PWA ব্যবহার করলে app পুরোপুরি exit করে পুনরায় খুলুন।
6. Desktop Chrome/Edge-এ `Ctrl + Shift + R` দিন।
7. `Engineering → 03 · Plot / footprint geometry` থেকে `L-shaped`, `U-shaped`, `Cross`, `Stepped rectangle`, `Hexagon` বা অন্য নতুন shape বেছে নিয়ে `LIVE 3D CONCEPT MASSING` দেখুন।
8. `engThreeModelStatus`-এ `LIVE 3D SHAPE MATCHED` ও selected shape name দেখা উচিত। কোনো mismatch হলে সেটি HOLD status-এ দেখাবে; আগের model-কে নতুন shape বলে দেখাবে না।

## Expected behaviour

- v128 library-র 36টি নতুন shape-এর selected polygon-ই live massing envelope হবে।
- Concave shape-এর courtyard/notch ফাঁকা থাকবে; bounding-box building overlay দিয়ে ফাঁকা অংশ ভরাট হবে না।
- Ground/floor/roof surfaces v130 ear-clipping tessellator দিয়ে তৈরি হবে।
- পুরোনো six geometry options-এ পূর্বের catalogue-profile behaviour বজায় থাকবে।
- Monitor model ও selected shape ID/coordinates mismatch হলে success দেখাবে না।

## Known limits

- নতুন shape-এ নামভিত্তিক building-archetype bounding-box overlay ইচ্ছাকৃতভাবে বাদ থাকে, কারণ তা irregular/concave footprint ঢেকে দিত। Selected footprint shell, surfaces, edge lines ও supported component overlays render হবে।
- Geometry remains conceptual massing, not a BIM-authoritative or construction model.
- This environment tested the 2.5D Canvas fallback and model pipeline. Actual GPU WebGL rendering on the user's Chrome/Edge device and AutoCAD/Revit visual acceptance were not available here.
