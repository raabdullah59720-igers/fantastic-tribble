# TERRAVEX DXF Auto-Intake & Value Extraction v192

## উদ্দেশ্য
বর্তমান **Structural Design & CAD Automation Studio** subpanel-এর মধ্যেই 2D/3D DXF upload, source geometry extraction, structural/architectural draft prefill, live monitor এবং নতুন editable R2000/mm DXF generation যুক্ত করা হয়েছে। এটি patch-only upgrade; সম্পূর্ণ app নয়। v189 Structural Studio ও v190 Architectural Studio integration-সহ প্রয়োজনীয় পূর্ববর্তী patch files-ও এই ZIP-এ অন্তর্ভুক্ত।

## GitHub-এ ইনস্টল
1. ZIP extract করে সব ফাইল repository root-এ রাখুন।
2. GitHub-এ একই path-এ ফাইলগুলো upload/replace করুন। কেবল ZIP-এর ফাইলগুলোই upload করবেন; অন্য app files মুছবেন না।
3. GitHub Pages deploy শেষ হলে browser-এ hard refresh দিন। নতুন service-worker shell cache version v210-এ উন্নীত হয়েছে এবং v192 JS/CSS precache তালিকায় আছে।
4. Engineering section → **Structural Design & CAD Automation Studio** → **2D / 3D DXF Auto-Intake & Value Extraction** খুলুন।

## ব্যবহার
1. `.dxf` ফাইল upload করুন (ASCII অথবা Binary DXF; সর্বোচ্চ 50 MB)।
2. DXF `$INSUNITS` metadata থাকলে সেটি স্বয়ংক্রিয়ভাবে পড়া হবে। metadata না থাকলে Drawing Unit থেকে mm, m, cm, ft অথবা in বেছে নিন। unit অনির্দিষ্ট থাকলে extraction ইচ্ছাকৃতভাবে block হবে।
3. **AUTO-EXTRACT & PREFILL MEASURABLE VALUES** চাপুন। 2D/3D supported geometry, extents, levels, layers, text labels ও geometry-based evidence বিশ্লেষণ করা হবে। মিলে যাওয়া ফাঁকা Structural/Architectural draft fields prefill হবে।
4. Live Source Monitor ও extracted-value table পরীক্ষা করুন।
5. **GENERATE R2000 DXF** চাপলে নতুন editable DXF তৈরি ও download হবে। **DOWNLOAD DXF** দিয়ে পরে আবার download করা যায়। JSON extraction report-ও পাওয়া যায়।
6. একই source-DXF artifact Design Intelligence integrated CAD pack এবং Complete Field Package-এর v192 folder-এ যোগ হওয়ার integration আছে; Generate/Extract না করা থাকলে source artifact যোগ হবে না।

## Scope ও engineering boundary
- Supported input হলো DXF (ASCII/Binary)। DWG, IFC, STEP, OBJ বা STL এই upload field-এ সমর্থিত নয়।
- 2D linework/polyline/circle/arc/text/dimension এবং supported 3D mesh/polyface/3DFACE geometry পড়া হয়। Parser v120-এর unsupported/proxy/ACIS/solid content পূর্ণভাবে recover নাও হতে পারে; report-এ unsupported information থাকলে তা দেখুন।
- Output হলো AC1015 / AutoCAD 2000 R2000 DXF, millimetre units; source entities editable imported layers-এ রাখা হয়।
- File-এ না থাকা reinforcement, bar spacing/lap/anchorage, material strength, load, member capacity, pile/soil capacity, connection bolt/weld design, code compliance, legal setback, survey datum এবং approval value কল্পনা করে পূরণ করা হয় না। এগুলো blank/HOLD বা review-needed থাকবে।
- Layer name/label থেকে discipline mapping evidence-based heuristic; source layer semantics নিজে যাচাই করতে হবে।
- Auto-prefill কেবল blank field এবং পূর্বে auto-prefilled কিন্তু পরে manual edit না-করা field-এ কাজ করে। saved records ও manual edits overwrite করা হয় না।
- Upload data local browser session-এ process হয়; server-এ পাঠানো বা persistent storage-এ source binary সেভ করা হয় না।
- Generated DXF source-derived preliminary CAD; এটি structural/architectural design approval বা construction-issued drawing নয়। Engineer review আবশ্যক।

## Patch contents
এই ZIP-এ কেবল modified/new runtime files এবং install/QA documentation আছে। সম্পূর্ণ app bundle নেই।
