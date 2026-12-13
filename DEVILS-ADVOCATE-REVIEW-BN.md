# v171 — Devil's Advocate Review / Release Risks

## যে ঝুঁকিগুলো পরীক্ষা করা হয়েছে

1. **Mixed revision risk:** Output generation-এর সময় Section 01 fingerprint পুনরায় পরীক্ষা করা হয়। v169/v170/v171 model revision mismatch হলে v171 supplement আটকায়।
2. **Stale programme risk:** Room bundle-এর `scheduleFresh`, model object identity এবং footprint point match ছাড়া schematic floor plan তৈরি হয় না।
3. **Wrong facade opening risk:** Live 3D window schedule exact generator reconciliation ছাড়া facade opening drawing তৈরি হয় না।
4. **Stale vertical design risk:** Mansion Studio report fresh না হলে stair/lift detail HOLD হয়।
5. **False structural verification risk:** Current v164 snapshot এবং v113 `SOURCE / RESPONSE CHECKS PASS` ছাড়া structural frame response CAD ইস্যু হয় না।
6. **Foundation overclaim risk:** শুধু isolated footing-এর user-supplied dimensions preliminary screen হিসেবে আঁকা হয়। Raft/combined/unsupported arrangement HOLD থাকে।
7. **Rebar overclaim risk:** User-entered takeoff schedule প্রকাশ হয়; member capacity থেকে automatic reinforcement design দাবি করা হয় না।
8. **Discipline fabrication risk:** MEP/Fire/semantic BIM/construction solver অনুপস্থিত থাকলে explicit HOLD drawing তৈরি হয়।
9. **Unit risk:** Canonical coordinates must be metres; CAD output uses millimetres and `$INSUNITS=4`.
10. **Overwrite risk:** নতুন সব output `11-CAD-MASTER-DETAILING-v171/` path-এ; duplicate path পাওয়া গেলে নতুন artifact skip হয়।

## যে ঝুঁকি এখনো খোলা

- R2000 DXF-গুলো AutoCAD Desktop-এ visually reviewed/printed নয়।
- Dimensions parametric source-এর সঙ্গে associative নয়; upstream model পরিবর্তন হলে নতুন package regenerate করতে হবে।
- Drawingগুলো model-space; paper-space sheet configuration, CTB/STB plotting ও annotation scale verification প্রয়োজন।
- Source RCC/Steel/Geotechnical state APIs থেকে পাওয়া report canonical Section 01 model revision-এর সঙ্গে identity-linked নয়; সে কারণে report export-এ revision mismatch caveat রাখা হয়েছে।
- Structural solver এখনও planar 2D first-order linear-elastic; full 3D FEM বা code-approved building design নয়।

## Release decision

**Software/package QA: PASS for the listed tests.**

**Engineering approval / construction issue: NOT ISSUED.**

এই release-কে additive CAD detail and evidence output integration হিসেবে বিবেচনা করতে হবে, complete multidisciplinary engineering design engine হিসেবে নয়।
