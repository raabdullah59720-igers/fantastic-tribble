# TERRAVEX v157 QA REPORT — বাংলা

## ফলাফল

| পরীক্ষা | ফলাফল |
|---|---:|
| Canonical parametric model tests | 22/22 PASS |
| 01B → 03 category synchronization | 15/15 PASS |
| Existing Engineering Live Output Centre regression | 16/16 PASS |
| Unified output-consistency integration | 20/20 PASS |
| Native WebGL simulated 60 Hz | PASS |
| Native WebGL simulated 75 Hz | PASS |
| Native WebGL simulated 120 Hz | PASS |
| 2.5D fallback | PASS |
| `node --check advanced-workbench.js` | PASS |
| `node --check sw.js` | PASS |
| ZIP integrity | PASS |

উল্লিখিত চারটি deterministic suite-এ মোট 73টি named checks PASS করেছে। Live 3D harness পৃথকভাবে চারটি rendering condition চালিয়েছে: native WebGL 60/75/120 Hz এবং 2.5D fallback।

## কী যাচাই করা হয়েছে

- একই input-এ canonical model cache/revision স্থিতিশীল থাকে।
- Single component ও composed category selection model identity-তে অন্তর্ভুক্ত হয়।
- Layout style বা সম্পূর্ণ profile-zone data বদলালে cached model invalidation হয়।
- Convex ও concave site-এর footprint containment পরীক্ষা হয়; শুধু vertex নয়, edge notch-crossing-ও ধরা হয়।
- Storeys × floor-to-floor height এবং level elevation schedule যাচাই হয়।
- Plot geometry NONE থাকলে output-এ NO-GEOMETRY-PROXY status ও warning থাকে।
- Live 3D coordinate vertices ও vertical stack canonical model-এর সঙ্গে মেলে কি না পরীক্ষা হয়।
- 2D floor-plan ও 2.5D massing preview draw সম্পন্ন হওয়ার পর model revision stamp করে; audit দুই preview-কে আলাদা status দেয়।
- Existing floor plan, 2.5D massing, DXF, SVG, report ও Output Pack-এর canonical revision integration static regression-এ যাচাই হয়।
- নতুন Panel ID, নতুন WebGL renderer বা competing animation loop যোগ হয়নি।

## গুরুত্বপূর্ণ সীমাবদ্ধতা

- Rendering test mock browser/WebGL harness-এ; বাস্তব GPU benchmark নয়।
- 60 Hz target/cadence; বাস্তব machine-এ guaranteed FPS নয়।
- v157 project envelope, footprint, levels ও planning layout-এর canonical source নির্ধারণ করে; family-specific component mesh generator-গুলো আগের মতোই থাকে। এটি complete editable BIM object graph নয়।
- Output conceptual geometry; BIM/IFC বা construction-ready design নয়।
- Profile zone/footprint geometry checks সফল হলেই room planning, structure বা fire egress code-compliant প্রমাণিত হয় না।
- Auto-assumed dimensions survey-verified নয়; user input-ও independent survey ছাড়া verified নয়।
