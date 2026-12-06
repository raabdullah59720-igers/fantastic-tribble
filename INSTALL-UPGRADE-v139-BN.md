# TERRAVEX APEX v139 — CAD Export & Footprint Unification

## প্যাকেজের ধরন
এটি **upgrade-only patch**। পুরো অ্যাপ ZIP নয়। Source baseline: `fantastic-tribble-main (21).zip`.

## কী ঠিক করা হয়েছে
1. DXF header-এ explicit `$INSUNITS=6` (metres), `$MEASUREMENT=1` (metric) এবং ANSI-1252 codepage যোগ করা হয়েছে।
2. Main Engineering 2D/3D DXF exporter-এর default VPORT view এখন drawing extents-এর centre ও scale থেকে তৈরি হয়; আগের hard-coded 1000-unit view height-এর কারণে ছোট/মাঝারি drawing খুললে খুব ছোট বা দৃশ্যমান নয় মনে হওয়ার ঝুঁকি কমে।
3. Room-aware multi-floor 2D/3D DXF header-এও metre units এবং metric flag যোগ হয়েছে।
4. আগের 36 additional footprint geometry-র সঙ্গে 6 legacy shape (rectangle, square, circle, triangle, pentagon, octagon) একই v128 geometry catalogue-এ যুক্ত হয়েছে। ফলে editable Footprint Studio ও geometry API—দুটিই একই shape definitions ব্যবহার করে।
5. Rectangle/square-এর unit area ঠিক 1.0 হওয়ায় আগের strict `< 1` validator reject করত; validator এখন 1.0-কে গ্রহণ করে।
6. UI label-এ 42 actual shapes + None (মোট 43 selector choices) স্পষ্ট করা হয়েছে। Existing panels এবং RUN ALL flow অপরিবর্তিত।
7. Service Worker cache version v139 করা হয়েছে যাতে পুরোনো v138 shell cache থেকে stale code পরিবেশন না হয়।

## ইনস্টলেশন
1. GitHub repository-র বর্তমান deployed version-এর backup/commit নিন।
2. ZIP-এর ভিতরের `PATCH/` ফোল্ডারের ফাইলগুলো repository root-এ একই path-এ overwrite/add করুন।
3. অন্য কোনো v134–v138 module delete বা rename করবেন না।
4. GitHub Pages deployment সম্পন্ন হলে browser-এ hard refresh করুন (Ctrl+Shift+R)। PWA install করা থাকলে app পুরোপুরি বন্ধ করে পুনরায় খুলুন। Service Worker v139 cache নতুন করে তৈরি করবে।
5. Engineering Section-এ `03 · Plot / footprint geometry` থেকে shape বদলে live 2D/3D preview যাচাই করুন। `42-SHAPE FOOTPRINT DESIGN STUDIO`-তে সব geometry tile পাওয়া উচিত।
6. একটি 2D plan DXF এবং একটি 3D massing DXF download করুন। AutoCAD/AutoCAD LT/Autodesk viewer-এ Open দিয়ে খুলে প্রয়োজনে `ZOOM` → `Extents` চালান। Units = metres যাচাই করুন। 3D DXF-এ orbit/isometric view ব্যবহার করুন; DXF default view সব CAD app-এ একইভাবে interpret নাও হতে পারে।

## Rollback
আগের commit/backup থেকে `index.html`, `sw.js`, `advanced-workbench.js`, `building-floor-coordination-v111.js`, `footprint-geometry-library-v128.js`, `footprint-design-studio-v134.js` restore করুন। এরপর hard refresh করুন।

## গুরুত্বপূর্ণ engineering boundary
- DXF is a CAD interchange drawing, not native DWG/Revit/BIM.
- 3D massing is conceptual geometry; no guarantee of editable parametric solids in every Autodesk product/version.
- All 42 footprints are single-contour polygons; courtyard holes/multipart parcels are not enabled by this patch.
- Building concept catalogue items are retained and continue to be applied through the existing v137 coordinator; this patch fixes geometry unification and DXF presentation/units, not every individual concept's architectural detailing.
- No structural adequacy, code compliance, geotechnical, fire, MEP, or construction approval is implied.
