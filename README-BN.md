# TERRAVEX — Consolidated Engineering & Architectural CAD Master Upgrade v183.0.0

এই ZIP হলো v172 Consolidated Upgrade-এর ওপর ভিত্তি করে v183 Unified Engineering Development layer-সহ cumulative GitHub patch। আলাদা v162–v172 ZIP ধারাবাহিকভাবে আপলোড করতে হবে না; এই প্যাকেজে তাদের প্রয়োজনীয় runtime dependency ও integration files আছে।

## কী যুক্ত হয়েছে

- Existing Engineering & Architecture Feasibility Studio / Mansion Studio-তে `02B / UNIFIED DESIGN DEVELOPMENT · v183` internal subpanel।
- Current Section 01 canonical model এবং v172 revision-matched geometry-এর ওপর area-program schematic room layout (শুধু axis-aligned rectangular footprint)।
- ASCII DXF geometry import: closed ROOM/SPACE/ZONE `LWPOLYLINE`, AutoCAD R12 `POLYLINE/VERTEX/SEQEND`, এবং WALL-layer `LINE`; units ও local coordinate confirmation বাধ্যতামূলক।
- Existing v172 geometry default হিসেবে preserve করা; নির্দিষ্ট floor overwrite করতে explicit checkbox/option লাগে। অন্য floor-এর geometry অক্ষত থাকে।
- Limited 3D pin-jointed axial-truss solver (3 translational DOF/node); building frame FEM নয়।
- Unified readiness register, room/wall schedule, report, hold drawings, truss response DXF/CSV/JSON এবং Output Command Center-এ পৃথক additive output folder।
- Service Worker cache v183-এ bump; পুরোনো output path overwrite/delete করা হয় না।

## Output folder

`13-UNIFIED-ENGINEERING-DEVELOPMENT-v183/`

এর মধ্যে readiness, schedule, validation, evidence এবং applicable 3D axial-truss artifacts থাকবে। Existing `12-ARCHITECTURAL-GEOMETRY-v172/`, v169/v170/v171 outputs এবং আগের BOQ/BBS/field/structural outputs অক্ষত থাকে।

## গুরুত্বপূর্ণ সীমাবদ্ধতা

এই package পূর্ণ 3D building-frame FEM, complete RCC/Steel design, full geotechnical solver, design-derived reinforcement, MEP/HVAC, Electrical, Plumbing, Fire, semantic IFC/BIM, paper-space plot configuration বা construction approval implement করে না। এসব capability readiness register-এ LIMITED/HOLD হিসেবে প্রকাশ করা হয়। 90%+ overall engineering accuracy অর্জিত হয়েছে—এমন দাবি করা হচ্ছে না।

## Installation

`DOCS/INSTALL-BN.md` অনুসরণ করো। আগে repository backup রাখবে। `PATCH`-এর 27টি file একই relative path-এ add/replace করে একটি commit-এ push করতে হবে। ZIP-টি repository-তে archive হিসেবে রেখে দিলে app নিজে থেকে update হবে না।

## QA

`QA/run-qa-v183.sh` চালালে পূর্ববর্তী v170/v171/v172 regression, নতুন v183 logic, static integration এবং synthetic DXF round-trip tests চলবে। Python অংশে `ezdxf 1.4.x` প্রয়োজন। QA pass মানে software/fixture verification; AutoCAD Desktop, GitHub Pages live deployment বা engineering approval নয়।
