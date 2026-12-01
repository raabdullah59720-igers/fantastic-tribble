# TERRAVEX ENGINEERING INTELLIGENCE & DATA VERIFICATION FRAMEWORK — V86

## উদ্দেশ্য

এই আপগ্রেডটি বর্তমান TERRAVEX App-এর ওপর একটি **additive upgrade**। বিদ্যমান Panel, Navigation, Design Catalogue, Live 3D Monitor, Engineering Analysis, Site Assessment ও Workspace-এর HTML element সরানো বা পুনর্বিন্যাস করা হয়নি। নতুন দুটি Workspace section বিদ্যমান `#page-engworkspace`-এর একেবারে শেষে append হয়:

- **08 / Door · Window · Stair Component Schedules** — তিনটি আলাদা source monitor ও dimension schedule
- **09 / Engineering Intelligence & Data Verification Framework** — Master Project Model, data validation, automated workflow ও unified report

নতুন CSS কেবল `.tvx-cps-*` এবং `.tvx-eif-*` namespace ব্যবহার করে। বিদ্যমান Workspace stylesheet বা component-এর positioning rules পরিবর্তন করে না।

## প্যাকেজে কী আছে

- `REPLACE_IN_PROJECT_ROOT/` — ১২টি আপডেট করা/নতুন ফাইল
- `ROLLBACK_TO_V85_1/` — V85.1 + পূর্বে থাকা V82/V84.1 integration-এর rollback baseline
- `QA/` — আগের release regression, site-assessment, numerical benchmark এবং V86 framework tests

## Installation

1. GitHub repository-এর সম্পূর্ণ ZIP/ফোল্ডার backup নাও।
2. এই ZIP Extract করো।
3. `REPLACE_IN_PROJECT_ROOT/`-এর **সব ১২টি ফাইল** repository root-এ কপি করো এবং একই নামের ফাইল Replace করো।
4. নতুন ফাইলগুলোও অবশ্যই যোগ করবে: `engineering-project-component-studio.js`, `engineering-project-component-studio.css`, `engineering-intelligence-framework.js`, `engineering-intelligence-framework.css`।
5. সব পরিবর্তন একই Git commit-এ Push করো। GitHub Pages deployment সম্পন্ন হওয়া পর্যন্ত অপেক্ষা করে App reload করো।
6. App-এর `Source Health & Offline System` থেকে **Refresh cached app shell** চালাও, এরপর `Ctrl + Shift + R` দাও।

**গুরুত্বপূর্ণ:** শুধু নতুন চারটি ফাইল কপি করলে হবে না। আপডেট করা `index.html`, `sw.js`, `advanced-workbench.js`, Workspace এবং Report integration files-ও একই commit-এ দিতে হবে। অন্য কোনো পুরোনো ফাইল Delete করবে না।

## Engineering Project Workspace-এ ব্যবহার

### Door monitor
1. `Engineering Project Workspace` খুলে নতুন `08 / DOOR · WINDOW · STAIR COMPONENT SCHEDULES` অংশে যাও।
2. Door card-এ Upload করে Door drawing/report যোগ করো, অথবা Workspace-এ আগে upload করা ফাইল dropdown থেকে বেছে নাও।
3. Monitor-এ source দেখো; supported ASCII DXF হলে layer ও path বেছে `MEASURE SELECTED EXTENTS` দিয়ে candidate width/height পেতে পারো।
4. Unit না থাকলে `Drawing unit → mm` calibration factor দাও।
5. দরজার width, height, leaf thickness, frame depth, threshold ও quantity যাচাই করে Save করো।

### Window monitor
Window-এর নিজস্ব upload/selection, source monitor এবং fields আছে: overall frame width/height, sill height, frame depth, glazing thickness ও quantity।

### Stair monitor
Stair-এর নিজস্ব upload/selection, source monitor এবং fields আছে: floor-to-floor rise, total run, clear width, riser, tread, landing depth, riser count ও quantity। Riser arithmetic মিলিয়ে দেখা হয়; এটি code-compliance approval নয়।

### Dimension evidence rules
- PDF: browser-এর built-in PDF viewer-এ দেখায়; এই আপগ্রেড PDF OCR বা automatic dimension extraction করে না। Drawing scale যাচাই করে user-কে dimension লিখতে হবে।
- PNG/JPG/WebP/SVG: visual preview; scale/calibration ছাড়া pixel থেকে বাস্তব মাপ নির্ণয় করা হয় না।
- ASCII DXF: বর্তমান Workspace parser যে path geometry পড়ে, তার selected layer/path-এর extents candidate হিসাবে দেখায়। এটি নিজে থেকে Door/Window/Stair-এর clear opening বা code-compliant dimension প্রমাণ করে না।
- IFC: বর্তমান parser entity inventory গুনে (যেমন IFCDOOR/IFCWINDOW/IFCSTAIR); IFC object geometry/property dimension extraction এই আপগ্রেডে যোগ করা হয়নি।
- DWG/RVT/RFA: file Workspace-এ রাখা যায়, কিন্তু এই monitor native DWG/Revit geometry parse করে না। প্রয়োজন হলে trusted CAD/BIM tool থেকে ASCII DXF বা dimension schedule export করে দাও।

**প্রতিটি dimension user-কে source monitor দেখে নিশ্চিত করে `SAVE` করতে হবে।** `UNSAVED EDITS` থাকলে পুরোনো saved dimensions report-এ থাকবে এবং নতুন draft report-এ যাবে না—পুনরায় Save করতে হবে। Component schedule sessionStorage-এ এই browser tab/session-এ থাকে; প্রয়োজন হলে HTML/JSON schedule export করে রাখো।

## Engineering Intelligence Automation

নতুন Framework-এ `RUN AUTOMATED PROJECT WORKFLOW` চাপলে উপলভ্য existing modules-ই চালানো হয়:

1. Workspace source audit
2. V84.1 numerical benchmark suite
3. V84.1 engineering input/design verification audit
4. Solver Core Worker প্রস্তুত থাকলে eligible local analyses
5. বর্তমান user-authorized Site Assessment report এবং saved Door/Window/Stair schedules Master Model-এ অন্তর্ভুক্ত করা

একটি unified HTML report ও Master Project JSON তৈরি করা যায়। পুরোনো Civil Engineering Final HTML report-এ Site Assessment এবং saved component schedules যুক্ত হয়। Workspace Project Intake Review HTML/JSON-এও এগুলো যুক্ত হয়।

### Optional satellite/site assessment
Framework নিজে থেকে browser location নেয় না এবং GPS tracking করে না। `OPEN OPTIONAL SATELLITE SITE ASSESSMENT` শুধু বিদ্যমান Site Assessment control-এ scroll করে। সেখানে user-কে existing optional checkbox enable করে `GET LOCATION & GENERATE SITE REPORTS` button চাপতে হবে। তখন browser একবার location permission চাইবে এবং সেই coordinates named public providers-এ পাঠাবে। কোনো location request বা provider query silent/background-এ হয় না।

বর্তমান V82 source workflow-এর evidence:

- Open-Meteo Elevation API / Copernicus DEM GLO-90: প্রায় 90 m terrain context; parcel/topographic survey নয়।
- Open-Meteo Historical Weather API / ERA5: প্রায় 0.25° (~25 km) reanalysis rainfall ও modelled soil-moisture context; field soil sample বা laboratory test নয়।
- Open-Meteo Flood API / GloFAS v4: প্রায় 0.05° (~5 km) modelled river discharge; gauge water level বা site flood depth নয়।
- Copernicus Data Space STAC: Sentinel-1 ও Sentinel-2 scene catalogue metadata; এই release raw raster pixel download/classification বা automated land-cover/water classification করে না।

তাই Report কখনো Satellite/Model data-কে SPT, CPT, laboratory soil test, groundwater depth, measured water level, bearing capacity বা surveyed plot level হিসেবে দেখায় না। Source status, generated time, resolution ও limitations আলাদা রাখে।

## আগের Feature/Layout সংরক্ষণ

- Existing V85.1 index-এর 1,772 static HTML IDs এবং তাদের order অক্ষত রাখা হয়েছে।
- নতুন দুইটি section runtime-এ `#page-engworkspace`-এর শেষে append হয়; মাঝখানে insert হয় না।
- বিদ্যমান Panel markup, CSS ও Navigation reorder করা হয়নি।
- V85 Building Concept/Stair/Window geometry, Live 3D Monitor এবং Plot Geometry `None` behaviour-এর regression আবার পরীক্ষা করা হয়েছে।
- V82 Site Assessment ও V84.1 Accuracy Verification পুনরায় regression-tested।
- Service Worker cache namespace এবং PWA Health checker উভয়ই V86-এর সাথে sync করা হয়েছে।

## Rollback

যদি সমস্যা দেখা দেয়:

1. GitHub repository backup থেকে ফিরতে পারো; অথবা
2. `ROLLBACK_TO_V85_1/`-এর ফাইলগুলো repository root-এ copy/replace করো;
3. V86-এর চারটি নতুন file (`engineering-project-component-studio.js/.css`, `engineering-intelligence-framework.js/.css`) repository থেকে সরিয়ে দাও;
4. commit/push এবং app-shell refresh করো।

Rollback folder হলো পূর্বের V85.1 baseline-এর সঙ্গে V82 Site Assessment ও V84.1 verification integration। এটি তোমার আলাদা repository backup-এর বিকল্প নয়।

## Engineering সীমাবদ্ধতা

এই upgrade evidence coordination, component scheduling ও automation orchestration যোগ করে; এটি নতুন পূর্ণ 3D FEM/structural solver, geotechnical solver, MEP/fire/CFD solver, PDF OCR engine বা BIM geometry extractor নয়। Existing 2D representative-frame ও অন্যান্য local solver-এর সীমা একই থাকে। External solver connected বলে দেখায় না। Construction-ready drawing, permit, code certificate বা professional sign-off তৈরি করে না। Qualified architect/engineer-এর independent review প্রয়োজন।
