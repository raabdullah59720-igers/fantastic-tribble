# TERRAVEX v132 — QA & Root-Cause Report

## Root cause

`advanced-workbench.js`-এর embedded live 3D renderer একটি আলাদা JavaScript IIFE/scope-এর মধ্যে চলে। `makeGeometry()`-তে v132-এর আগে new-shape mode নির্ধারণের সময় `FOOTPRINT_GEOMETRY_V128` নামে bare lexical identifier ব্যবহার করা হয়েছিল। একই নামের `const` variable পরে Engineering Studio-র অন্য IIFE-তে declare করা; JavaScript lexical scope-এর কারণে embedded renderer সেটি access করতে পারে না। ফলে geometry তৈরির সময় `ReferenceError: FOOTPRINT_GEOMETRY_V128 is not defined` হতে পারত এবং native monitor নতুন model render করতে পারত না।

এটি `window.TERRAVEX_FOOTPRINT_GEOMETRY_V128`—geometry library-র exported shared API—দিয়ে replace করা হয়েছে।

## Secondary visual masking correction

Name-based building archetypes-এর কিছু generator bounding-box massing blocks তৈরি করে। এগুলো L/U/H/C/E/F/Cross/Stepped-এর মতো concave footprint-এর ভেতরের notch/courtyard ঢেকে দিত। v132-তে 36টি extended shape-এর ক্ষেত্রে ওই unrelated bounding-box archetype overlay bypass করা হয়; মূল selected polygon থেকে generated shell, roof/floor triangulation ও edge details-ই massing envelope নির্ধারণ করে। Legacy Rectangle/Square/আগের shape-গুলোর archetype behaviour রাখা হয়েছে।

## UI reconciliation

`footprint-live3d-shape-visual-repair-v132.js` existing selector event-এর পরে project calculation শেষ হতে দেয়, তারপর:
- visible selector-কে authoritative ধরে;
- hidden `engShape` synchronize করে;
- existing Engineering Studio calculation চালায়;
- existing live 3D runtime-এ result render করে;
- monitor-এর shape ID ও footprint coordinates compare করে;
- camera fit/reset ও visible stage refresh করে;
- mismatch হলে `HOLD/MISMATCH` দেখায়, false success নয়।

## Test results

| Test | Result |
|---|---:|
| All 43 selector options → calculation → renderer → monitor model | 43/43 PASS |
| Old geometry options | 6/6 PASS |
| New footprint options | 36/36 PASS |
| Concave/regular polygon footprint coordinate match | PASS |
| Roof + footprint triangulation status | 43/43 PASS |
| Actual UI input/change event path (L, U, Cross, Hexagon, Stepped, Ellipse) | 6/6 PASS |
| v131 selection-bridge regression baseline | 43/43 PASS |
| JS syntax (`advanced-workbench.js`, v132 bridge, `sw.js`, restored v127 JS) | PASS |
| Duplicate HTML IDs | 0 |
| Service-worker required shell assets | 145/145 present after restoring three referenced assets |
| ZIP integrity | PASS |

The automated harness exercised the integrated runtime in its 2.5D Canvas fallback and verified actual model coordinates/mesh buffer generation. It did **not** verify GPU WebGL on the user's device.

## Not tested / limits

- Real Chrome/Edge GPU WebGL rendering on user's device.
- AutoCAD/Revit application visual acceptance.
- Hardware/performance tests on the user's specific laptop.
- Construction accuracy: this feature is a conceptual massing visualisation, not a construction-grade BIM or engineering model.

## Preservation

Compared with v131 source tree, only `index.html`, `advanced-workbench.js`, and `sw.js` were modified. One v132 repair script and three missing-but-referenced assets were added. Existing solver and discipline modules were not edited or removed.
