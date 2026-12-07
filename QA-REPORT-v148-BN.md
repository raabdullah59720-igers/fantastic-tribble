# TERRAVEX v148 · Live Monitor ↔ Design Output Parity QA Report

## ফলাফল সারাংশ

v148 patch-এর লক্ষ্য হলো monitor-এ নির্বাচিত model revision, style, floor, dimensions, visible mesh/linework, room geometry status ও interaction overlays-কে Output Pack-এর evidence/drawing/report-এর সঙ্গে একই source snapshot-এ বাঁধা। Monitor এবং output-এর মধ্যে mismatch হলে drawing eligibility HOLD হবে; অনুপস্থিত engineering data কল্পনা করে পূরণ করা হবে না।

## কী পরিবর্তন হয়েছে

1. **Live Detail Register:** model revision ও timestamp, visual style/floor, renderer, building profile, input dimensions, plot extent/area/perimeter, footprint area, GFA, FAR, glazing ratio, floor height/total height, coverage, inset, tessellation/fit, clipped/rejected geometry, mesh/line counts, room/wall status, selected component, measurement এবং camera/auto-rotate state দেখায়।
2. **Read-only monitor capture:** Output Pack তৈরির সময় আগের audit routine দিয়ে style/floor পাল্টে selection মুছে ফেলা হয় না। বর্তমান monitor view read-only capture হয়; stale audit হলে তা warning হিসেবে আসে।
3. **3D DXF parity:** monitor mesh-এর প্রতিটি valid triangle `3DFACE` এবং active display-line buffer-এর প্রতিটি segment `LINE` হিসেবে রপ্তানি হয়। RGBA surface colour nearest AutoCAD indexed-colour layer-এ approximate করা হয়।
4. **2D parity:** নির্বাচিত floor-এর plan DXF ও SVG-তে পাওয়া গেলে room-partition centreline যোগ হয়।
5. **Evidence/report:** monitor detail JSON এবং HTML parity report একই model revision/style/floor/timestamp, dimensions, area/FAR, geometry counts, room status, camera/selection/measurement metadata ধারণ করে। Existing HTML-এ `</body>` না থাকলেও detail register `</html>`-এর আগে বসে।
6. **Stability:** বড় mesh-এর bounds বের করতে spread-operator argument expansion বাদ দিয়ে streaming bounds; output cache fingerprint-এ monitor revision/style/floor/selection/measurement/camera/display-line info; recalculation-এ geometry একই থাকলে provenance refresh হয়, selection reset হয় না।

## Regression test ফল

| Test | Result |
|---|---:|
| Live 3D output fidelity focused test | PASS |
| Large geometry bounds test (55,000 faces) | PASS |
| Engineering Live Output Centre acceptance | 21/21 PASS |
| 16 visual-style checks | 10 export-ready; 6 HOLD for missing linked geometry |
| Individual floor switch/export | 11/11 PASS |
| Field Package runtime build | PASS; 20 package entries; 100% completed |
| Monitor mesh ↔ 3D DXF entity parity | 928 triangles ↔ 928 `3DFACE`; 1,564 displayed segments ↔ 1,564 `LINE` |
| Output parity flags | same source timestamp, style, floor and footprint: TRUE |
| Master CAD compatibility test | 35/35 PASS; 6/6 shape masters PASS |
| JavaScript syntax checks | 7/7 PASS |
| Service worker required shell assets | 157/157 present |
| Generated Field Package ZIP integrity | PASS (`testzip` returned no bad member) |
| HTML report closing + detail fields | PASS; dimensions, extents, perimeter, FAR and glazing fields present |

### Sample fixture used

The field-package test used a 52 m × 29 m sample plot, 10 storeys, 3.6 m floor-to-floor height and 35% target coverage. It generated 20 package entries, including monitor evidence JSON, parity HTML, style-matched 3D DXF, selected-floor plan DXF and SVG. In that test fixture, the renderer reported `2.5d-fallback`; this does not prove a native WebGL browser render.

### Six visual styles held in the test fixture

`foundation`, `engineering-analysis`, `structural-frame`, `mep-coordination`, `reinforcement-detail` and `digital-twin` did not have the required selected drawable geometry/linked solver model in the fixture. They were explicitly marked unavailable/HOLD. This is preferable to exporting fictional geometry or analysis. Ten other style modes had current drawable geometry and passed the export checks.

## সীমাবদ্ধতা ও যা এখনো verified নয়

- **Native browser/WebGL visual smoke test:** not verified. Chromium navigation/rendering was blocked by the execution host policy; no claim of visual browser PASS is made.
- **Live GitHub Pages deployment:** not verified from this environment.
- **Room programme:** the sample fixture reported `ROOM GEOMETRY HOLD · FRESH FLOOR PROGRAMME REQUIRED`; therefore room-by-room schedules/partition walls were not fabricated. They are included when a fresh supported floor programme is available.
- **CAD visual parity:** triangle/line geometry counts and current view data are matched. DXF R12 cannot preserve browser shader lighting, anti-aliasing, material texture or camera pixel appearance. Indexed colours are approximations.
- **Engineering validity:** user-entered dimensions are recorded as such, not independently surveyed. This tool does not certify architecture, structure, foundations, fire/life safety, MEP, authority compliance or construction documents.
- One broader legacy visual regression harness did not complete within its runtime limit and is not counted as a passing test.

## Patch scope

11 replacement files in `PATCH/`. No existing user project data files are deleted by this patch. SHA-256 checksums are in `SHA256SUMS.txt`.
