# v183.0.0 Cumulative Upgrade — বাংলা Installation Guide

## 1. Backup

GitHub repository-এর বর্তমান branch/tag তৈরি করো বা পুরো working tree-এর backup রাখো। বিশেষ করে নিচের integration file-গুলোতে নিজের local customization থাকলে আগে আলাদা করে সংরক্ষণ করো।

## 2. Patch বসানো

1. ZIP Extract করো।
2. Extract করা `PATCH/` folder-এর ভিতরের সব file repository root-এ একই relative path-এ বসাও।
3. Manifest-এ `ADD` লেখা 21টি file নতুনভাবে যোগ করো (আগে একই file থাকলে SHA-256 মিলিয়ে দেখো)।
4. `REPLACE` লেখা 6টি integration file নতুন cumulative version দিয়ে replace করো।
5. কোনো file delete করবে না।
6. সব change এক commit-এ push করো।

### Replace হওয়া 6টি file

- `advanced-workbench.js`
- `app.js`
- `engineering-output-command-center-v143.js`
- `index.html`
- `sw.js`
- `thunderstorm-energy-lab.js`

এগুলোতে v162–v183-এর cumulative integration আছে। নিজের custom পরিবর্তন থাকলে merge না করে সরাসরি replace কোরো না।

## 3. Deploy ও cache refresh

GitHub Pages deploy complete হলে browser-এ Hard Refresh (Ctrl+F5) করো। পুরোনো Service Worker cache v183 cache name দিয়ে update হবে। Browser DevTools > Application > Service Workers-এ নতুন active worker দেখা যাচ্ছে কি না যাচাই করো।

## 4. Feature ব্যবহার

1. Section 01-এ project inputs দিয়ে valid model Calculate করো।
2. Engineering Studio / Mansion Studio খুলে `02B / UNIFIED DESIGN DEVELOPMENT · v183` দেখো।
3. `Create current-model JSON template` (v172 panel) দিয়ে current model-revision-matched template নাও।
4. Mansion Studio-র fresh room-area programme থাকলে wall thickness, height ও aspect ratio দিয়ে `Generate schematic rooms from area programme` চালাতে পারো। এটি schematic planning zoning; construction-ready room plan নয়।
5. DXF import করলে drawing-এ `$INSUNITS` থাকতে হবে। Supported units: inches, feet, millimetres, centimetres, metres। `ROOM`, `SPACE` বা `ZONE` layer-এ closed 2D LWPOLYLINE অথবা R12 POLYLINE/VERTEX/SEQEND ব্যবহার করো। ঐচ্ছিক WALL-layer LINE import করা যায়।
6. DXF-এর XY origin/orientation Section 01-এর local XY-এর সঙ্গে মেলে—এটি নিশ্চিত করে checkbox tick করো। Survey CRS/UTM/latitude-longitude drawing সরাসরি import কোরো না; আগে coordinate transform ও survey control আলাদাভাবে সম্পন্ন করো।
7. Imported/Generated geometry-এর JSON backup নাও। Existing floor geometry replace করতে explicit replace checkbox tick করতে হবে। অন্য floor-এর geometry preserve হয়।
8. Output Command Center-এ `GENERATE COMPLETE OUTPUT + DETAILING` চালাও। নতুন supplement পাওয়া যাবে `13-UNIFIED-ENGINEERING-DEVELOPMENT-v183/` folder-এ।

## 5. 3D Truss Solver

`Load 3D truss example JSON` কেবল solver demonstration। এটি axial-only pin-jointed 3D truss, full building-frame FEM নয়। Real project analysis হিসেবে ব্যবহার করার আগে engineer-authored node/member/support/material/load model এবং independent benchmark প্রয়োজন।

## 6. QA পুনরায় চালানো

Node.js এবং Python 3 প্রয়োজন। Python-এ `pip install ezdxf==1.4.4` করে repository root থেকে চালাও:

```bash
bash QA/run-qa-v183.sh
```

অন্য path-এ patch থাকলে:

```bash
bash QA/run-qa-v183.sh /path/to/repository
```

## 7. Rollback

GitHub commit revert করাই সবচেয়ে নিরাপদ। Manual rollback করলে এই package-এ `REPLACE` হিসেবে ঘোষিত 6টি file backup থেকে ফেরত দাও এবং নতুন `ADD` file remove করো। তবে কোনো নতুন file অন্য commit-এ ব্যবহৃত হচ্ছে কি না আগে যাচাই করবে। Generated output folder নিজে থেকে delete হয় না।

## 8. Engineering warning

Schematic room zoning, local-coordinate DXF import এবং axial truss solver সীমিত scope-এর tools। Full building-frame FEM, complete code-compliant RCC/Steel, foundation approval, MEP/Fire, semantic BIM বা construction certification এই package-এ নেই। HOLD/INPUT REQUIRED status-কে bypass করে construction issue কোরো না।
