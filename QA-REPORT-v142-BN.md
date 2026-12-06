# v142 QA Report (বাংলা)

## Combined patch test results

পরীক্ষা চালানো হয়েছে `fantastic-tribble-main (21).zip`-এর extracted source-এর ওপর v142-এর সাতটি PATCH file বসিয়ে। অর্থাৎ v140 companion modules এবং v141/v142 advanced-workbench logic একই runtime harness-এ একসঙ্গে ছিল।

| Test | ফলাফল |
|---|---:|
| Section 01 footprint choices (42 shapes + None) | 43/43 pass |
| 2D + 3D DXF for all selector choices | 86 files generated |
| Additional selected-concept and manual-input Output Pack exports | 4 files generated |
| Independent `ezdxf` parse/audit | 90/90 DXF files, 0 parser/audit errors |
| DXF metre units | 90/90 `$INSUNITS=6` |
| 3D visible surfaces | 1,532 `3DFACE` entities in audited set |
| DXF entities | 23,380 across 90 generated files |
| Building concepts | 32 concepts |
| Concept preview views | 128/128 calls (plan/isometric/elevation/section), no failures |
| Manual input scenario | 52 × 29 m; 10 storeys; 3.6 m floor-to-floor; 35% coverage retained exactly |
| Output Pack runtime commit | PASS; unified snapshot revision matched both 2D and 3D DXF |
| v140 cumulative companion integration | 236/236 assertions pass |
| Footprint engineering analysis regression | 222 assertions pass |
| Footprint Design Studio geometry regression | 320 assertions pass |
| Existing v132 UI event regression | 6/6 pass |
| Existing v132 footprint visual regression | 43/43 pass |
| JavaScript syntax | all 5 patched JavaScript files + Service Worker pass `node --check` |
| HTML ID audit | 2,092 IDs; duplicate IDs 0 |
| Required Service Worker shell | 153 required entries resolve from supplied source + v142 replacements |

## Root causes found and fixed

1. 2D plan/DXF used origin-based scaling while live 3D centred shape geometry on its bounding-box centre. Non-symmetric polygon footprints could move or scale differently. v142 aligns the transforms.
2. 3D DXF had a top-style initial view / inconsistent Z-aware extents. v142 sets Z extents and an oblique `*Active` VPORT and requires visible `3DFACE` entities before download.
3. Section 01 DXF buttons could prefer a room-coordination DXF that passed basic checks but was not the canonical unified project model. v142 routes direct Section 01 exports through `buildPlanDxf()` / `buildDxf()`; the room-aware package remains a separate optional artifact.
4. Catalog renderer lived in a different JavaScript scope but called private `getUnifiedProjectModel()`, creating a runtime `ReferenceError`. v142 calls the Engineering Studio public API.
5. v140 companion geometry/CAD fixes are included in this cumulative package: square/circle/regular-polygon shape constraints, 42-shape catalogue, footprint event synchronization, Architecture Form Studio de-duplication and CAD extents/units, and floor-coordination DXF layer/surface handling.
6. Output Pack model revision is snapshotted and verified against both canonical plan and massing DXF.
7. Service Worker cache key and changed script URLs are v142-busted; inherited unavailable optional legacy assets are not made install-blocking and are not fabricated.

## What was actually verified

- 43 footprint choices (42 actual geometries + `None`) were exercised in the 2.5D fallback runtime. The harness checked input shape, monitor shape, transformed footprint coordinates, tessellation, unified model validity and generated DXF.
- 32 building concepts x 4 preview views = 128 rendering calls returned valid SVG with the current unified model revision.
- Manual mode test submitted 52 m x 29 m, 10 storeys, 3.6 m floor-to-floor, 35% coverage. Values persisted in the current model, Section 01 was ready, Output Pack committed, and the same `TVX142` revision appeared in 2D and 3D output.
- `ezdxf 1.4.4` independently loaded and audited all 90 generated DXF files: 45 plan files and 45 massing files; no parser or audit errors.
- Companion regression tests also checked 42 shape geometry options, square/circle dimensional constraints, 42 architecture candidates, and the studio/analysis compatibility interfaces.

## Not tested / remaining limits

- AutoCAD desktop / Autodesk GUI manual open testing was not available. Independent parser compatibility is good evidence, not a guarantee for all CAD products and versions.
- Live GitHub Pages deployment, user's browser cache, and user-specific project drawings were not tested end-to-end.
- Native WebGL/GPU performance and the user's 4 GB RAM machine were not benchmarked; the runtime geometry harness used the 2.5D fallback.
- 3D output is R12 `3DFACE` faceted massing, not ACIS solids, native BIM or IFC. Text/line dimensions are not associative native DIMENSION entities.
- Concept views share current project envelope and typology massing. They do not synthesize complete unique architecture from every catalogue name.
- 2D zoning is schematic; detailed room partitions, door/window setout, egress and level-specific plans are not generated from the catalogue name alone.
- No structural, geotechnical, MEP, fire, code-compliance, permit or construction certification is implied.
