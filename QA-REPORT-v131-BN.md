# TERRAVEX v131 QA Report — Footprint Selection to LIVE 3D Monitor

## Source-level finding

v130 geometry/renderer QA সরাসরি calculated model তৈরি করে renderer-এ পাঠাত; real UI dropdown event থেকে hidden `engShape`, recalculation, live monitor render এবং camera-fit lifecycle একসঙ্গে যাচাই করা হয়নি। ফলে shape library ও triangulator pass করলেও UI selection → monitor synchronization বাস্তবে বিচ্ছিন্ন থাকতে পারত।

v131-এ additive selection bridge যুক্ত হয়েছে। এটি capture-phase input/change events ধরে existing 180 ms calculation queue শেষ হওয়ার পর (420 ms debounce) current visible selector থেকে model পুনরায় calculate করে, monitor-এ force-render করে, camera reset করে এবং selected/calculated/rendered shape ID match যাচাই করে।

## Test results

| Test | Result |
|---|---:|
| UI selection → calculation → monitor sync | 43/43 PASS |
| Legacy footprint shapes | 6/6 PASS |
| New footprint shapes | 36/36 PASS |
| None / neutral proxy selector | 1/1 PASS |
| Footprint tessellation status | All tested geometry PASS |
| Roof tessellation status | All tested geometry PASS |
| Camera fit/reset call | 43/43 exercised |
| v128 shape engine regression | 42/42 PASS |
| v129 interior room geometry regression | 9/9 PASS |
| v130 footprint/tessellation regression | 42/42 PASS |
| v130 live renderer model-build regression | 42/42 PASS |
| JavaScript syntax checks | PASS |
| Service-worker required asset references | PASS |
| Duplicate HTML IDs | 0 |
| ZIP integrity | PASS |

## Test environment and limits

- v131 selector integration harness uses a mocked DOM and the existing monitor's Canvas2D fallback. It verifies event wiring, calculation result, monitor model state, shape identity, tessellation status and camera reset call.
- Native GPU/WebGL display was not validated in a real Chrome/Edge session in this environment.
- AutoCAD/Revit file opening was not part of this monitor synchronization fix.
- Therefore 43/43 is a source/runtime integration test result, not a claim of physical/browser GPU acceptance or construction-level engineering verification.

## Changed runtime files

- Replace: `index.html`
- Replace: `sw.js`
- Add: `footprint-live3d-selection-bridge-v131.js`

No legacy solver source is modified by this patch.
