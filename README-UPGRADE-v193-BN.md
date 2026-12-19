# TERRAVEX v193.0.0 — Live Output Centre AutoCAD 2007 DXF compatibility patch

## এই patch কী ঠিক করে

`ENGINEERING WORKBENCH / INTEGRATED OUTPUT SYSTEM / ENGINEERING LIVE OUTPUT CENTRE`-এর বিদ্যমান 2D ও 3D DXF export action-কে একই validated conversion pipeline-এ যুক্ত করা হয়েছে। মূল source geometry builder বদলানো হয়নি; additive wrapper তার তৈরি drawing-কে যাচাই করে AutoCAD 2007-এ খোলার উপযোগী পুরোনো-compatible DXF form-এ normalize করে।

- Output format: ASCII DXF, AC1015 / AutoCAD R2000, `$INSUNITS=4` (millimetres)।
- Source R12/AC1009 ও R2000/AC1015 drawings থেকে supported entity geometry convert হয়।
- Source units থাকলে inch/foot/metre/mm-সহ supported units millimetre-এ normalize হয়।
- Layer table, extents, viewport ও output metadata তৈরি হয়।
- LINE, TEXT, 3DFACE, 2D/3D POLYLINE, LWPOLYLINE, CIRCLE, ARC, POINT, SOLID/TRACE এবং dimension display-block geometry সমর্থিত।
- LWPOLYLINE curve bulge এবং vertex width preserve হয়; preview-তেও curved segment approximate করে দেখানো হয়।
- Live Output Centre-এ monitor, preview, generated entity/layer/unit information এবং last verified DXF re-download action যোগ হয়।
- Missing source units, unsupported entity/topology বা প্রয়োজনীয় geometry না থাকলে ভুল scale/geometry বানানোর বদলে export HOLD হয়।

## GitHub upload

ZIP-এর চারটি code file repository root-এ extract করে existing file overwrite করতে হবে:

1. `index.html`
2. `sw.js`
3. `engineering-live-output-autocad2007-v193.js` (new)
4. `engineering-live-output-autocad2007-v193.css` (new)

তারপর GitHub Pages deploy হওয়ার পর browser-এ hard refresh করতে হবে। Service worker cache version `v211...v193` করা হয়েছে, এবং নতুন JS/CSS shell cache manifest-এ যোগ করা হয়েছে।

## Compatibility note

Output AC1015 / R2000 schema ব্যবহার করে। এটি AutoCAD 2007-এ খোলার জন্য পুরোনো-compatible DXF version; এটি AutoCAD 2007-এর native AC1021 save-version নয়।
