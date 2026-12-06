# v143 Installation Guide (বাংলা)

## এই package কোন version-এর জন্য
এই package `fantastic-tribble-main (21).zip` baseline-এর ওপর v142 cumulative update + v143 one-click delivery একত্র করেছে। এটি v142 আগে install করা থাকলেও একই final files overwrite করে install করা যাবে। এটি full application ZIP নয়।

## Install-এর আগে
- GitHub repository-র বর্তমান commit/ZIP backup রাখুন; সম্ভব হলে আলাদা branch-এ install করুন।
- একই নামের files-এর local copy রেখে দিন।

## Copy করার নিয়ম
`PATCH/` folder-এর ভেতরের 9টি file repository root-এ copy করুন:

1. `advanced-workbench.js` — replace
2. `index.html` — replace
3. `sw.js` — replace
4. `footprint-geometry-library-v128.js` — add/replace
5. `footprint-design-studio-v134.js` — add/replace
6. `building-floor-coordination-v111.js` — add/replace
7. `architecture-form-studio.js` — add/replace
8. `engineering-output-command-center-v143.js` — add
9. `engineering-field-delivery-v143.css` — add

`PATCH` directory-টি repository-তে nested folder হিসেবে upload করবেন না; এর contents root-এ বসবে।

## Preserve করতে হবে
- `engineering-output-zip-worker-v138.js`
- `engineering-output-command-center-v138.css`
- সব existing Engineering, live 3D, solver, catalog, reinforcement, workspace ও site-plotting JS/CSS
- অন্য সব existing project files/data

কোনো পুরোনো module delete করবেন না। এই patch download generation-এর জন্য browser localStorage/IndexedDB-তে project data overwrite করে না।

## Publish ও hard refresh
1. GitHub-এ changes commit/push করুন এবং Pages deployment সফল হওয়া নিশ্চিত করুন।
2. App open করে `Ctrl + Shift + R` দিন।
3. Engineering Studio → Engineering Output Command Center-এ যান।
4. `DOWNLOAD COMPLETE FIELD PACKAGE · MASTER CAD + FULL AVAILABLE ANALYSIS` একবার চাপুন।
5. ZIP extract করুন। ZIP-এর ভেতরে fingerprint/timestamp/sequence-সহ unique root folder থাকবে; আগের extraction-এর সঙ্গে নাম মিলে overwrite হওয়ার কথা নয়।
6. `00-START-HERE/README-OPEN-FIRST.html` খুলুন; তারপর `01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf` open করুন।

## AutoCAD / Autodesk opening
- Desktop AutoCAD: `OPEN` → DXF → `ZOOM` → `EXTENTS`; 3D অংশ দেখতে SW Isometric অথবা `3DORBIT`।
- 2D plan `P2D_`-prefix layer-এ, 3D massing `M3D_`-prefix layer-এ। Layer Properties দিয়ে আলাদা show/hide করা যাবে।
- Autodesk Viewer DXF support করে। AutoCAD Web-এ DXF view-only; editable workflow-তে desktop AutoCAD-এ `SAVEAS` → DWG করতে হবে।
- এই patch কোনো native DWG converter সরবরাহ করে না।

## Rollback
1. আগে রাখা `index.html` ও `sw.js` restore করুন।
2. v143-এর নতুন `engineering-output-command-center-v143.js` ও `engineering-field-delivery-v143.css` delete করুন।
3. v142 cumulative patch-ও rollback করতে চাইলে v142-এর আগে রাখা backup থেকে `advanced-workbench.js`, `footprint-geometry-library-v128.js`, `footprint-design-studio-v134.js`, `building-floor-coordination-v111.js`, `architecture-form-studio.js` restore করুন।

আরও বিস্তারিত: `ROLLBACK-v143-BN.md`।
