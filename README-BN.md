# TERRAVEX — TRUSTED ENGINEERING OUTPUT UPGRADE v166.0.0

এটি v165.0.0-এর ওপর একটি incremental upgrade-only patch। সম্পূর্ণ app ZIP নয়।

## মূল উন্নয়ন
- Source model এবং solver response-এর Node/Member/Combination identity যাচাই।
- Member endpoints, length এবং ordered diagram sample stations source geometry-র সঙ্গে মিলিয়ে দেখা।
- Raw applied load/reaction থেকে global equilibrium residual পুনর্গণনা।
- Member response envelope এবং inter-storey drift পুনর্গণনা করে supplied schedule-এর সঙ্গে মিল।
- Mismatch হলে detailed DXF/evidence manifest generation fail-closed।
- Combined multi-sheet master DXF-এর পাশাপাশি প্রতিটি A3 sheet-এর পৃথক R12 DXF।
- Source model, analysis snapshot, CSV, HTML report, sheet index, SHA-256 evidence manifest এবং SHA256SUMS-সহ delivery ZIP।
- Existing Engineering Output Command Center-এ evidence এবং sheet-wise CAD integration।

## সীমা
এটি বিদ্যমান v92 planar 2D first-order linear-elastic frame solver-এর result ও source-data integrity পরীক্ষা করে। এটি নতুন 3D FEM বা RCC/Steel code-design solver নয়। SHA-256 কেবল bytes-এর identity/integrity যাচাই করে; engineering correctness, structural safety বা code compliance প্রমাণ করে না।

প্রতিটি DXF-এ preliminary / engineer-review notice থাকে। পৃথক A3 DXF-গুলো 420 x 297 mm model-space sheet coordinates-এ তৈরি; preconfigured paper-space Layout, plot style বা native associative DIMENSION entity নয়। AutoCAD Desktop open/plot acceptance test এই release-এ সম্পন্ন হয়নি।
