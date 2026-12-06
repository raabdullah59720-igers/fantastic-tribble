# Devil's Advocate Review — v143

## কেন আগের export UI ব্যবহারকারীকে বিভ্রান্ত করছিল
- Engineering Section-এ plan, massing, dock, visual-style, catalog ও Mansion multi-sheet export আলাদা বোতাম হিসেবে ছিল। এগুলো সব একই drawing issue নয়; কিছু direct Section 01 export, কিছু specialist output, কিছু আবার redundant/legacy UI।
- `tvxEngExportSheet` A3 sheet export button-এর source tree-তে event handler পাওয়া যায়নি; তাই UI control দৃশ্যমান থাকলেও কাজ করার নিশ্চয়তা ছিল না।
- একই output আলাদা সময় বা আলাদা model revision থেকে export হলে plan, 3D massing ও report-এর মধ্যে revision mismatch হওয়ার ঝুঁকি ছিল।
- AutoCAD Web-এ DXF editing সীমাবদ্ধতা app-এর DXF format error নয়; Autodesk docs DXF view-only এবং edit-এর জন্য DWG বলে।

## v143 design decision
- একটি primary button থেকে single ZIP field package issue করা হয়।
- ZIP-এর ভেতরে one master CAD contains canonical Section 01 2D plan + 3D massing on separated layers.
- Specialist CAD only included in a separate reference folder when valid source artifacts exist. Reinforcement member-detail exports remain specialized because they are not duplicate floor-plan/massing outputs.
- All available existing reports, schedules, selected catalog/room/rebar/solver/workspace/discipline evidence are staged from module APIs. Unavailable results become gap-register entries; solvers are not silently re-run.
- Fingerprint changes during generation cancel the output. Unique file naming and extraction root prevent output replacement. No project data is saved/overwritten by the exporter.

## What this does not solve
- It does not create native DWG; no proprietary file conversion is claimed.
- It does not convert faceted 3DFACE massing into watertight ACIS solids or IFC/Revit BIM.
- It does not fill missing structural FEM, verified geotechnical investigation, MEP/fire sizing, full priced BOQ, clash-free sign-off, or AFC approval.
- Faster parser/open profile does not guarantee fast loading on every Autodesk client/device; desktop GUI/manual round-trip was not available during automated QA.
- Existing project assumptions, units, site data and engineer-entered inputs still require independent verification.
