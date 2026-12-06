# TERRAVEX APEX v137.1 — Footprint / Building Concept Overlay & Selection Sync Fix

## উদ্দেশ্য
`03 · Plot / footprint geometry`-তে নতুন footprint select করলে আগের shape আটকে থাকা এবং ৩৬টি extended footprint-এর ওপর Building Concept সঠিকভাবে না বসার সমস্যা সংশোধন করা।

## এই patch-এ যা বদলেছে
- Section 01-এর visible `engGeometry` selection-কে current authoritative footprint হিসেবে reconcile করা।
- Hidden legacy `engShape` value-কে visible selection-এর সঙ্গে sync রাখা।
- Preview Building Concept-কে stale committed design-এর বদলে অগ্রাধিকার দেওয়া।
- Legacy v131/v132/v134 delayed refresh শেষ হওয়ার পরে v137.1 final reconciliation চালানো; rapid selection-এর পুরোনো render যেন নতুন selection-কে overwrite না করে।
- ৩৬টি extended footprint-এর ক্ষেত্রে rectangular archetype block না বসিয়ে selected footprint-সম্মত concept profile geometry generate করা।
- Concave footprint-এর L/U/H/C cut-out-এ stair/core/site/system/partition placement পরীক্ষা করা; safe interior fit না পেলে item বাদ দিয়ে fit-warning রাখা।
- Roof ও foundation plan/DXF boundary-তে bounding rectangle নয়, selected polygon boundary ব্যবহার করা।
- Plan overlay-এর opening/louver/bay graphics footprint-এর ভেতরে fit হলে তবেই draw/export করা।
- Mismatch হলে monitor state-কে `HOLD` দেখানো; ভুল geometry-কে successful বলে না দেখানো।

## Runtime files
- `index.html`
- `sw.js`
- `advanced-workbench.js`
- `footprint-concept-integration-v137.js`

`QA/`-তে regression test scripts রাখা হয়েছে।

## সীমা
এটি concept geometry/visual integration fix; এটি FEM/structural adequacy, code compliance, survey verification, clash-free BIM বা construction approval নয়। Native WebGL GPU pixel rendering এই build environment-এ verified হয়নি।
