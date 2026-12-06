# TERRAVEX APEX v142 — Unified Engineering Model & CAD Export

## উদ্দেশ্য

v142-এর লক্ষ্য হলো Section 01-এর বর্তমান project inputs থেকে একটি authoritative engineering concept model তৈরি করা এবং একই model revision দিয়ে:

- Engineering plan / floor-plan preview
- Building massing isometric preview
- Elevation ও section reference views
- 2D R12 DXF plan
- 3D R12 DXF massing
- Design Output Pack-এর model snapshot ও DXF artifacts

তৈরি করা।

## Source basis

- User-supplied baseline: `fantastic-tribble-main (21).zip`
- Cumulative logic base: v140 CAD/footprint companion fixes + v141 Section 01 / Output Pack reliability + v142 unified model pipeline
- Seven v142 root replacements: `advanced-workbench.js`, `index.html`, `sw.js`, `footprint-geometry-library-v128.js`, `footprint-design-studio-v134.js`, `building-floor-coordination-v111.js`, `architecture-form-studio.js`
- Existing v138 Output Command Center assets remain part of the baseline and are preserved.

এই bundle upgrade-only; এটি সম্পূর্ণ TerraVex application নয়।

## প্রধান সংশোধন

1. 2D plan, 3D massing, SVG preview ও Output Pack-এর জন্য `getUnifiedProjectModel()` authoritative geometry source।
2. Site boundary এবং building footprint-এর coordinate origin এখন bounding-box centre-এ normalize হয়; live 3D runtime-এর centre convention-এর সঙ্গে 2D/DXF মেলে। Raw `sitePoints` public API compatibility-র জন্য অক্ষত রাখা হয়েছে।
3. Selected concept-এর plan/isometric/elevation/section preview actual Section 01 footprint, storeys, floor height ও total height ব্যবহার করে; আর generic keyword-only shape template দিয়ে project geometry override করে না।
4. Catalog renderer Engineering Studio-এর public API দিয়ে unified model নেয়; আলাদা JavaScript closure-এর কারণে preview render-এ `ReferenceError` হওয়ার bug সংশোধিত।
5. Section 01-এর 2D/3D export buttons সরাসরি canonical `buildPlanDxf()` / `buildDxf()` ব্যবহার করে। Optional room-coordination DXF validation pass করলেই সেটি silently primary export হয়ে যায় না।
6. 3D DXF-এ side `3DFACE`, triangulated roof cap, floor-level outlines, Z extents এবং oblique initial viewport আছে।
7. DXF `AC1009 / R12`, `$INSUNITS=6` (metres), layer table ও extents ব্যবহার করে। Text annotations R12 `TEXT`/line entities; native editable associative DIMENSION objects নয়।
8. v142 revision ও source basis Output Pack-এর unified model snapshot-এ সংরক্ষিত হয়।
9. Service Worker cache key v142-এ bump করা হয়েছে; source ZIP-এ না থাকা legacy optional assets-কে required install list থেকে সরিয়ে optional caching-এ রাখা হয়েছে, যাতে তাদের 404 SW installation আটকে না দেয়। Missing module files এই package থেকে উদ্ভাবন বা placeholder হিসেবে যোগ করা হয়নি।

## Input workflow

1. `01 / PROJECT TYPE & STOREY INPUT`-এ building project type, storeys, footprint geometry এবং floor-plan arrangement নির্বাচন করুন।
2. নিজের মাপ ব্যবহার করতে **Use user-entered project dimensions** checkbox চালু করুন। তারপর dimension A/B (shape অনুযায়ী), floor-to-floor height ও site coverage লিখুন। Checkbox বন্ধ থাকলে Terravex typology assumptions ব্যবহার হয়।
3. `Calculate / Run Scenario` করুন এবং calculation status/current model যাচাই করুন।
4. `SELECT ANY DESIGN → GENERATE OUTPUT PACK`-এ category থেকে design যোগ করুন। Generate-এর সময় app live input থেকে পুনরায় calculate করে preflight/postflight validation করে; পুরোনো model দিয়ে output pack commit করবে না।
5. Engineering Section-এর 2D Plan DXF ও 3D Massing DXF export করুন অথবা Output Pack-এ থাকা Section 01 drawing files নিন।

## DXF opening

- AutoCAD: DXF open করুন; প্রয়োজনে `ZOOM` → `EXTENTS`; 3D ফাইলে `3DORBIT` ব্যবহার করুন।
- Autodesk-এর অন্য CAD/BIM অ্যাপে DXF import করলে import units **metres** নির্বাচন করুন। Revit-এ CAD import/linked CAD workflow ব্যবহার করুন; এটি native Revit family/parametric BIM model নয়।
- 3D DXF-টি faceted `3DFACE` concept massing shell; ACIS solid, Revit BIM, structural FEM বা construction-ready model নয়।

## Sample files

`QA/SAMPLE-CAD-OUTPUTS/`-এ manual-input regression test থেকে generated একটি 2D plan এবং 3D massing DXF আছে। Sample values: 52 m × 29 m, 10 storeys, 3.6 m floor-to-floor, 35% coverage। এগুলো QA fixture—ব্যবহারকারীর প্রকল্পের নকশা নয়।

## সীমা

- Auto mode-এ plot dimensions typology/geometry heuristics থেকে আসে; manual mode-এ user-entered values ব্যবহৃত হয় কিন্তু survey-verified নয়।
- Plot coverage uniform scale-based footprint concept তৈরি করে; legal setback/easement/buildable-area analysis নয়।
- `None` footprint নির্বাচন করলে internal neutral rectangular visual proxy থাকতে পারে; সেটিকে measured plot হিসেবে ধরবেন না।
- 2D output একটি representative schematic floor arrangement; সব storey-র unique plan variation, room-by-room dimensions, egress, door/window setout এখানে সমাধান করা হয়নি।
- Selected catalog building concepts-এর model views একই current project envelope-এ aligned হয়; source catalogue-র নাম/বর্ণনা থেকে 32টি আলাদা detailed parametric architectural system বা structural system স্বয়ংক্রিয়ভাবে উদ্ভাবন করা হয় না। Catalog component overlays generator family অনুযায়ী schematic।
- Structural member design, geotechnical capacity, MEP/fire sizing, code approval, BIM/IFC, construction certification এই patch-এর scope নয়।
- Independent `ezdxf` parser test pass করেছে; desktop AutoCAD/Autodesk GUI-তে manual opening এই build environment-এ করা হয়নি।
