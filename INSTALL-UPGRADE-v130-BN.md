# TERRAVEX APEX v130 — Footprint Live 3D Monitor Fix

## উদ্দেশ্য
`03 / Plot / footprint geometry`-এ v128 থেকে যোগ হওয়া নতুন footprint-গুলোকে `LIVE 3D CONCEPT MASSING` monitor-এ সঠিকভাবে surface-fill, floor-plate ও roof-fill সহ দেখানো এবং 3D DXF roof cap-এ একই triangulation ব্যবহার করা।

## Baseline ও compatibility
- এই patch v129 (Interior Room Geometry) installed application-এর ওপর প্রয়োগ করতে হবে।
- v128 footprint library ও v129 interior-room modules অক্ষত থাকবে।
- Existing shape IDs, selector options, material colors, catalogue, layout controls, room-program workflow ও export actions মুছে বা rename করা হয়নি।
- নতুন rendering helper `footprint-render-geometry-v130.js` `advanced-workbench.js`-এর আগে load হয়।

## GitHub repository installation
1. বর্তমান repository-এর `index.html`, `sw.js` ও `advanced-workbench.js` backup রাখুন।
2. ZIP থেকে নিচের files repository root-এ copy করুন:

### Replace
- `index.html`
- `sw.js`
- `advanced-workbench.js`

### Add / ensure dependency exists
- `footprint-render-geometry-v130.js` (নতুন)
- `footprint-geometry-library-v128.js` (ZIP-এ identical dependency copy দেওয়া আছে; v128 copy আগে থেকেই থাকলে checksum মিলিয়ে identical file রাখুন)

3. `live3d-interior-room-geometry-v129.js` এবং `.css`, `building-floor-coordination-v111.js`, `architecture-form-studio.js`, `advanced-workbench.css` বা অন্য existing files delete করবেন না। এগুলো আগের patch chain-এর অংশ।
4. GitHub-এ commit/push করুন এবং Pages deployment শেষ হলে app hard-refresh করুন (`Ctrl + Shift + R`)।
5. Service worker নতুন `v130` cache তৈরি করবে। প্রথম online visit-এ নতুন helper ও updated renderer shell cache হবে।

## কীভাবে যাচাই করবেন
1. Engineering Section খুলুন।
2. `03 / Plot / footprint geometry` থেকে `L-Shape`, `U-Shape`, `H-Shape`, `C-Shape`, `E-Shape`, `Cross-Shape`, `Stepped Rectangle`, `Offset L` বা `Double-wing` নির্বাচন করুন।
3. Calculate/Run Scenario দিন।
4. `LIVE 3D CONCEPT MASSING`-এ perimeter outline-এর সঙ্গে ground, roof এবং floor plates-এর fill footprint-এর concave notch-এর বাইরে ছড়াচ্ছে কি না দেখুন।
5. `3D DXF` export করে CAD viewer-এ roof cap triangles এবং footprint perimeter পরীক্ষা করুন।
6. Monitor status-এ selected shape, vertex count ও `FOOTPRINT MESH PASS` দেখুন। Geometry invalid হলে সঠিক behaviour হবে `OUTLINE ONLY`—ভুল fill নয়।

## QA runner
Repository root থেকে:

```bash
node QA/test-v128-footprint-engine.cjs
node QA/test-v129-interior-room-geometry.cjs
node QA/test-v130-footprint-live3d.cjs
node QA/test-v130-live3d-renderer.cjs
```

Node.js 18+ recommended. QA runner-গুলো browser rendering বা AutoCAD acceptance test-এর বিকল্প নয়।
