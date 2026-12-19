# TERRAVEX v193 — QA report

## Root cause located

Live Output Centre-এর পুরোনো 2D/3D export route v111 builder-এর R12/AC1009 + metre-oriented validation/download contract-এর সঙ্গে বাঁধা ছিল। একই application-এর নতুন CAD/detailing workflow R2000/mm drawing তৈরি করে; ফলে application-এর DXF version ও unit handling একরকম ছিল না। Live Output Centre-এর নিজস্ব verified preview/re-download/metadata display-ও ছিল না। R12 নিজে invalid নয়; সমস্যা ছিল app-এর mixed export contract ও output verification path।

## Implemented repair

- Existing `exportCatalogPlanDXF` ও `exportCatalogMassingDXF` actions wrap করে v193 validated converter-এ route করা হয়েছে।
- Export output AC1015/R2000 ASCII DXF এবং explicit millimetre units-এ normalize হয়।
- Supported source unit-গুলো mm-এ scale করা হয়; `$INSUNITS` অনুপস্থিত হলে scale অনুমান করা হয় না।
- Layer declarations, model/paper block records, extents, viewport ও DXF handles লেখা হয়।
- Dimension entity থাকলে তার anonymous display block-এর visible geometry flatten করে রাখা হয়।
- LWPOLYLINE/classic 2D POLYLINE-এ curve bulge ও width preserve করা হয়। Unsupported mesh/polyface/unknown entity silently discard না করে HOLD করা হয়।
- Live Output Centre-এ monitor, preview, output metadata ও re-download action যোগ করা হয়েছে।
- `index.html` script/style references এবং service-worker required shell/cache version update করা হয়েছে।

## Executed tests

| Test | Result |
|---|---|
| v193 JS syntax (`node --check`) | PASS |
| Updated service-worker JS syntax | PASS |
| Live Output Centre 2D export hook | PASS |
| Live Output Centre 3D export hook | PASS |
| Simulated download event / Blob creation | 2 of 2 PASS |
| Live monitor, preview status and re-download action | PASS in DOM harness |
| Actual v111 2D source builder output | 108 entities, AC1015/mm, audit 0 |
| Actual v111 3D source builder output | 526 entities, AC1015/mm, audit 0 |
| Actual generated files save/reopen entity preservation | PASS, 2D and 3D |
| Existing 57 DXF fixture corpus | 51 converted; 6 safely held |
| Converted corpus independent `ezdxf` audit | 51/51, 10,121 modelspace entities, audit errors 0 |
| Converted corpus save/reopen entity-count match | 51/51 PASS |
| Bulge + width synthetic LWPOLYLINE fixture | PASS, values preserved |
| Bulge + width classic R12 2D POLYLINE fixture | PASS, converted to LWPOLYLINE |
| Missing `$INSUNITS` safety hold | PASS |
| Unsupported entity safety hold | PASS |

### Why six source fixtures were held

- Four drawings did not contain supported explicit `$INSUNITS`; no scale is guessed.
- Two drawings did not contain the spatial geometry required by the 3D conversion test.

These were expected safe holds, not conversion failures. The test harness classifies source geometry before requiring 3D output.

## Not verified in this environment

- Chromium headless visual run timed out, so no full real-browser UI visual pass is claimed.
- AutoCAD 2007 / Autodesk desktop was not installed here; direct desktop-open verification is not claimed.
- Simulated Blob/download initiation is verified; a user's actual browser download manager and operating-system file association still need deployment-side confirmation.

## Files in this patch

Only modified `index.html` and `sw.js`, new v193 JS/CSS, and this documentation are included. No full application ZIP is included.
