# TERRAVEX APEX v134 — Installation Guide (বাংলা)

## Package type

এই ZIP upgrade-only overlay; standalone app নয়। Source হিসেবে `fantastic-tribble-main (20).zip`-এর cumulative v133 tree ব্যবহৃত হয়েছে। আলাদা v133 patch ZIP একসঙ্গে upload করার প্রয়োজন নেই, কারণ এই source tree-তেই v133 integration আছে।

## Replace files

1. `index.html`
2. `sw.js`

## Add files

1. `footprint-design-studio-v134.js`
2. `footprint-design-studio-v134.css`

`qa-footprint-design-studio-v134.cjs` local QA-এর জন্য; runtime-এ প্রয়োজন নেই। Documentation ও manifest files repository-তে রাখতে পারো।

## Installation

1. বর্তমান `index.html` এবং `sw.js` backup নাও।
2. ZIP-এর root files repository root-এ extract/overwrite করো; নতুন JS/CSS একই root-এ add করো।
3. GitHub Pages-এ commit/push করো। Deployment শেষ হলে site hard refresh (`Ctrl + Shift + R`) করো।
4. PWA ব্যবহার করলে app/tab বন্ধ করে আবার চালু করো। Cache পুরোনো থাকলে DevTools → Application → Service Workers থেকে পুরোনো worker unregister করে reload করো; আগে project data backup নাও।
5. `Engineering Studio → 01 / PROJECT TYPE & STOREY INPUT`-এ `03 · Plot / footprint geometry` থেকে shape নির্বাচন করো। একই card-এর নিচে `36-SHAPE FOOTPRINT DESIGN STUDIO` দেখা যাবে।
6. Shape tile বা পুরোনো dropdown থেকে shape নাও। Canvas-এ vertex drag করো অথবা selected vertex-এর normalized X/Y edit করো। Rotation/Scale X/Scale Y প্রয়োগ করা যায়।
7. `Apply geometry to 2D + live 3D` চাপলে current Section 01 dimension context-এ edited outline apply হবে। Existing 2D Floor Plan এবং Live 3D monitor—দুটিই একই model geometry থেকে refresh হবে।
8. Edited design-এর জন্য নতুন Studio-এর `Export edited 2D DXF` / `Export edited 3D DXF` ব্যবহার করো। Existing legacy export buttons আগের default calculation workflow-ই চালায়; custom vertex draft-এর জন্য নতুন v134 export buttons ব্যবহার করাই উচিত।
9. `Save design JSON` দিয়ে editable vertex draft সংরক্ষণ করো; `Import design JSON` দিয়ে পরে load করা যায়। Draft per shape browser local storage-এ auto-save হয়।

## Test command

Node.js 18+ / 20+ এ project root থেকে:

```bash
node qa-footprint-design-studio-v134.cjs
node qa-footprint-engineering-v133.cjs
node test-v132-footprint-visual-fidelity.cjs
```

## Acceptance / limitations

- Portable QA: 42 shape cases, vertex-derived area/perimeter, triangulation, affine transforms, invalid polygon rejection এবং structural status guard পরীক্ষা করে।
- Runtime monitor identity + exact footprint coordinate comparison apply-এর সময় করা হয়।
- এই environment-এ browser GPU pixel rendering, user's Chrome/Edge hardware, GitHub Pages deployment এবং AutoCAD/Revit application-open acceptance পরীক্ষা করা হয়নি।
- WebGL native mode না থাকলে existing renderer 2.5D canvas fallback ব্যবহার করতে পারে। Status badge থেকে engine mode দেখতে হবে।
- Geometry validation কোনো construction-ready architectural/structural approval নয়।
