# V85.1 QA Report — None Plot / Footprint Geometry

## ফলাফল

| পরীক্ষা | ফলাফল |
|---|---:|
| V85 design geometry regression | 15/15 PASS |
| Building geometry profiles | 32/32 unique signatures |
| Staircase geometry profiles | 20/20 unique signatures |
| Window geometry profiles | 20/20 unique signatures |
| None runtime / report / export checks | 31/31 PASS |
| Existing non-None geometry regression | PASS |
| JavaScript syntax: advanced-workbench.js | PASS |
| JavaScript syntax: sw.js | PASS |
| Existing HTML IDs | 1,772 preserved in same order |
| Duplicate HTML IDs | 0 |
| Script tags | 34 open / 34 close |
| None option | exactly 1 |
| Service Worker cache references | matched |
| ZIP integrity | verified separately after packaging |

## None runtime checks

The runtime test confirms:
- selected value is `none`;
- `geometry: none` and `plotGeometrySpecified: false` are retained;
- internal rectangle proxy is marked visual-only;
- plot area, GFA and zone area are null/unavailable;
- Catalogue dimension schedule reports `NO PLOT / FOOTPRINT GEOMETRY SELECTED · CONCEPT VISUAL PROXY ONLY`;
- 2D/3D DXF proxy uses `CONCEPT_PROXY` layer;
- live calculate path accepts None;
- existing non-None geometry regression still passes.

## Not tested

No live GitHub Pages deployment, real Chrome/GPU visual acceptance, AutoCAD open/plot acceptance or surveyed-site validation was performed in this environment.
