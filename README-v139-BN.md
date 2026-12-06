# TERRAVEX APEX v139 — CAD Export & Footprint Shape Repair

এই upgrade patch-টি `fantastic-tribble-main (21).zip` baseline-এর জন্য তৈরি। এতে 6টি existing source file replace করতে হবে; full application পুনরায় upload করার প্রয়োজন নেই।

- DXF metric units + extents-fitted initial viewport
- 2D/3D main engineering and multi-floor room-aware DXF headers
- 42 actual footprint shapes unified in one geometry catalogue; `None`-সহ selector-এ 43টি choice
- rectangle/square normalized-area validation regression fix
- Service Worker cache v139

ইনস্টল করার আগে `INSTALL-UPGRADE-v139-BN.md` পড়ুন। QA সীমাবদ্ধতা `QA-REPORT-v139-BN.md`-এ এবং devil's-advocate findings `DEVILS-ADVOCATE-v139-BN.md`-এ দেওয়া আছে।
