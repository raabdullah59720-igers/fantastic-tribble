# TERRAVEX v122 DXF Auto-Intake & Hybrid Workflow Upgrade

## এই প্যাচ কোন সংস্করণের জন্য

এই consolidated patch **TERRAVEX APEX v121**-এর ওপর তৈরি। এটি Full App নয়। v119 Standalone Site Plotting, v120 DXF Auto Intake এবং v121 APEX Construction Platform আগে থেকেই ইনস্টল থাকতে হবে। v121-এর পর এই ZIP-এর ফাইলগুলো repository root-এ overlay করুন।

## ইনস্টলেশন

1. GitHub repository-এর বর্তমান v121 branch/commit-এর backup নিন।
2. ZIP extract করুন।
3. ZIP-এর root-এর পাঁচটি application file repository root-এ একই path-এ upload করে **Replace** করুন:
   - `index.html`
   - `sw.js`
   - `site-plotting-animation-studio-v120.js`
   - `terravex-apex-construction-platform-v121.js`
   - `terravex-apex-construction-platform-v121.css`
4. `QA/`, `INSTALL-v122-BN.md`, `PATCH-MANIFEST-v122.md`, `QA-REPORT-v122-BN.md` ও `ROLLBACK-v122-BN.md` runtime application files নয়; documentation/test artefact হিসেবে repository-তে রাখতে পারেন।
5. GitHub Pages deploy সম্পন্ন হলে app-টি hard refresh করুন (`Ctrl + Shift + R`)। পুরোনো service-worker cache থাকলে একবার app বন্ধ করে পুনরায় খুলুন।
6. Design Intake Hub-এ একটি project select করুন অথবা DXF upload-এর সময় project না থাকলে prompted project registration সম্পন্ন করুন। এরপর `.dxf` file browse অথবা drag-and-drop করে upload করুন।
7. `Hybrid processing` default থাকবে। একটি DXF সফলভাবে binary storage-এ save হলে `Automatically open Site Plotting` checked থাকা অবস্থায় Site Plotting panel-এ পাঠানো হবে। একাধিক ফাইল দিলে প্রতিটি source record থেকে প্রয়োজনীয় DXF আলাদাভাবে খুলুন।

## DXF compatibility

- Intake: ASCII DXF, supported Binary DXF, UTF-16 DXF.
- Extracted geometry scope: common 2D entities, 3DFACE, 3D POLYLINE, supported MESH and legacy Polyface Mesh face geometry, plus supported BLOCK/INSERT expansion.
- `$INSUNITS` পাওয়া গেলে unit metadata দেখানো হয়। না পেলে `UNKNOWN · NATIVE DRAWING UNITS` দেখাবে। এই মানকে metre ধরে নেওয়া হবে না।
- ACIS-only `3DSOLID`, `REGION`, `BODY` বা proprietary proxy geometry সম্পূর্ণ tessellate করা হয় না। CAD থেকে supported polymesh/MESH/3DFACE geometry-সহ DXF export করুন।
- Browser safety limit: প্রতি file সর্বোচ্চ 50 MB; DXF parser সর্বোচ্চ 25,000 extracted entities ও 120,000 referenced vertices পর্যন্ত সীমাবদ্ধ। বড় drawing-এর জন্য প্রয়োজনীয় site/floor/discipline layer আলাদা করে export করুন।

## Hybrid workflow ব্যবহার

1. Upload source, file fingerprint এবং local binary storage record হয়।
2. Supported geometry parser চালু হয়; format, entity count, layers, bounds, unit status ও warnings নথিভুক্ত হয়।
3. Engineer-কে drawing revision, unit, local origin, CRS, layer mapping ও discipline-specific inputs যাচাই করতে হয়।
4. Manual correction source document ID/hash-এর সঙ্গে link হয়।
5. Independent validation ও professional approval আলাদা gate; upload বা parse সফল হলেই PASS/APPROVED হয় না।

## Data storage ও security boundary

এই baseline GitHub Pages static app। Uploaded binary ও project records browser-local IndexedDB/localStorage-এ থাকে। এগুলো cloud database, encrypted server vault, authenticated multi-user access বা cross-device sync নয়। Browser data clear করার আগে project metadata backup এবং source DXF আলাদাভাবে সংরক্ষণ করুন। Local role selector প্রকৃত authentication নয়।

## Test execution

Node.js দিয়ে repository root থেকে চালান:

```bash
node QA/test-v122-core.cjs
node QA/test-v122-dxf-parser.cjs
node QA/test-v122-intake-hybrid.cjs
node QA/test-v122-intake-storage.cjs
node QA/test-v122-large-bounds.cjs
node QA/test-v122-static.cjs
```

`QA/fixtures/`-এর চারটি DXF baseline archive-এর QA sample; এগুলো runtime demo data নয়।
