# v155 QA Report — বাংলা

## ফলাফল

| পরীক্ষা | ফলাফল |
|---|---:|
| `advanced-workbench.js` syntax | PASS |
| `sw.js` syntax | PASS |
| 01B → 03 latest-wins synchronization | PASS |
| একই frame-এ একাধিক event coalescing | PASS |
| সর্বশেষ category composition render | PASS |
| selection clear → Section 01 base massing restore | PASS |
| 60 Hz simulated display | PASS |
| 75 Hz simulated display | PASS |
| 120 Hz simulated display | PASS |
| WebGL unavailable → 2.5D fallback | PASS |
| v154 panel integration regression | 16/16 PASS |
| category sync regression | 13/13 PASS |
| ZIP integrity | PASS |

## Harness পর্যবেক্ষণ
- Native WebGL এবং 2.5D fallback—দুই পথেই category sync পরীক্ষা করা হয়েছে।
- 60/75/120 Hz simulated schedule-এ render cadence target-এর কাছাকাছি ছিল।
- একই animation frame-এ ৮টি category event পাঠালে একটি geometry rebuild হয়েছে।
- Clear event পাঠালে category overlay সরিয়ে Section 01 base massing ফিরেছে।
- Frame stall recovery-তে catch-up draw burst তৈরি হয়নি।

## সীমাবদ্ধতা
- এটি controlled test harness; বাস্তব laptop/GPU/browser-এ physical benchmark নয়।
- বাস্তব 60 FPS নিশ্চিত নয়।
- Catalogue-এর কিছু entry name/description ভিত্তিক; সেগুলোর output schematic archetype, source-accurate CAD/BIM নয়।
- Structural FEM, seismic member design, foundation capacity, code compliance বা construction approval এই patch-এর scope নয়।
