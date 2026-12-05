# TERRAVEX v129 — Interior Room Geometry / 3D Massing / Autodesk DXF Upgrade

## পূর্বশর্ত

এই patchটি TERRAVEX v128 cumulative application baseline-এর ওপর তৈরি। v128 Footprint Geometry VVIP patch এবং তার আগের নির্ভরশীল upgrades আগে install করা থাকতে হবে। এটি Full App ZIP নয়।

## কী পরিবর্তন হবে

- `03 / LIVE 3D CONCEPT MASSING`-এ current Mansion Studio room programme থেকে floor-wise schematic room zones ও interior partition walls দেখানো হবে।
- Room names এবং area values 3D massing monitor-এর নিচের Interior Room Geometry panel-এ দেখা যাবে।
- AutoCAD-compatible 3D DXF export-এ floor-wise room-zone polylines, room labels এবং 3DFACE partition panels থাকবে।
- All-floor 2D DXF export-এ room-zone polylines, room labels এবং partition lines থাকবে।
- একই clipped partition segment set live preview এবং 2D/3D export-এ ব্যবহার হবে।
- stale/missing room programme, footprint mismatch, unsupported internal void বা area-closure failure হলে geometry `HOLD` হবে; অনুমান করে approved layout দেখাবে না।

## GitHub installation

ZIP root-এর ফাইলগুলো repository root-এ একই নাম/পথে copy করে নিচের কাজ করো:

### Replace existing files

1. `index.html`
2. `sw.js`
3. `advanced-workbench.js`
4. `building-floor-coordination-v111.js`

### Add new files

1. `live3d-interior-room-geometry-v129.js`
2. `live3d-interior-room-geometry-v129.css`

`QA/` folder-এর test script চাইলে local QA-এর জন্য repository-তে রাখতে পারো; runtime-এর জন্য এটি প্রয়োজনীয় নয়।

## Deploy ও verify

1. GitHub commit/push সম্পন্ন করো।
2. GitHub Pages deploy সম্পন্ন হলে app-এ hard refresh (`Ctrl + Shift + R`) করো।
3. Mansion Studio-তে সব floor-এর room names ও positive area values দিয়ে latest floor programme calculate করো।
4. Section 01 / Engineering calculation refresh করো।
5. `03 / LIVE 3D CONCEPT MASSING`-এ default Glass view এবং Individual Floor / Exploded Floor view পরীক্ষা করো।
6. Interior Room Geometry status-এ প্রতিটি floor-এর room count, area closure ও partition count দেখো।
7. Main 3D DXF এবং All Floor Plans DXF export করে AutoCAD/Autodesk-compatible CAD viewer-এ খুলে `Fxx_ROOM_ZONE`, `Fxx_ROOM_LABEL`, `Fxx_ROOM_WALL`, `Fxx_ROOM_PARTITION` layers পরীক্ষা করো।

## Important design boundary

বর্তমান room input source-এ room names ও areas আছে, architect-approved XY room polygons বা wall set-out নেই। তাই generated room partition হলো deterministic area-balanced schematic zoning—এটি অনুমোদিত architectural layout, construction wall set-out বা permit drawing নয়। Door/window openings স্বতন্ত্র coordinates না থাকায় তৈরি করা হয় না। Internal courtyard/atrium holes এখনো HOLD হয়। Native Revit wall/BIM objects তৈরি হয় না; DXF-এ standard POLYLINE, LINE, TEXT এবং 3DFACE entities থাকে।

## Rollback

`ROLLBACK-v129-BN.md` অনুসরণ করো। Browser storage/project data clear করার প্রয়োজন নেই।
