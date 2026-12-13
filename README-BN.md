# TERRAVEX — Consolidated Engineering CAD Detailing Upgrade v171.0.0

**একটি cumulative GitHub upgrade package — v162 থেকে v171 পর্যন্ত প্রয়োজনীয় dependencies একসঙ্গে।**

## কী যোগ হয়েছে

- Existing Engineering Output Command Center-এ `11-CAD-MASTER-DETAILING-v171/` নামে একটি পৃথক additive output folder।
- Canonical Section 01 Building Model থেকে source-gated site/footprint, floor-zone, façade opening, building envelope section এবং open 3D shell drawing।
- Fresh Mansion Studio report থাকলে preliminary stair/lift dimensional study এবং isolated footing screening drawing।
- Current v164 structural response snapshot থাকলে v113 source/response audit পাসের পর planar 2D frame response DXF এবং response evidence schedule।
- RCC, Steel ও Geotechnical source-state-এর JSON/CSV snapshot; এগুলোকে current building revision-এর সঙ্গে matched বলা হয় না।
- User-entered reinforcement takeoff schedule; automatic reinforcement design নয়।
- MEP, Plumbing, Electrical, Fire, semantic BIM/IFC ও Construction issue-এর explicit HOLD DXF sheet।
- R2000/AC1015 DXF, `$INSUNITS=4` millimetres, model-space native `DIMENSION` entities, source-provenance, coverage/gap registers এবং SHA-256 artifact evidence।

## প্যাকেজের আকার

- `PATCH/`-এ ২৩টি repository file: ১৭টি ADD + ৬টি REPLACE।
- ০টি DELETE operation।
- আগের `09-UNIFIED-DESIGN-DETAILS-v169/` এবং `10-DISCIPLINE-DETAILS-v170/` output folder অপরিবর্তিত থাকবে। v171 কেবল নতুন `11-CAD-MASTER-DETAILING-v171/` folder যোগ করে।
- ৯৯ repository-file সীমার মধ্যে।

## Install করার আগে

`DOCS/INSTALL-BN.md` পড়ো। Replace হওয়া ৬টি source file-এর backup রাখবে। ZIP নিজে GitHub Pages source হিসেবে চালু হবে না; Extract করে `PATCH/`-এর path-preserving file-গুলো repository root-এ বসাতে হবে।

## Engineering issue boundary

এই Upgrade সম্পূর্ণ 3D FEM, পূর্ণ BNBC/ACI/AISC compliance, automatic RCC reinforcement design, সম্পূর্ণ foundation/geotechnical solver, MEP/Fire solver, semantic IFC/BIM বা construction approval তৈরি করে না। যেসব source geometry / calculation নেই সেগুলো HOLD হিসেবে দেখানো হয়। কোনো ৯০%+ overall engineering accuracy অর্জিত হয়েছে বলে দাবি করা হচ্ছে না।

## QA

`QA/run-qa-v171.sh` দিয়ে Node regression tests, v171 CAD Master tests এবং Python `ezdxf` R2000 parser/round-trip test চালানো যায়। Python parser test-এর জন্য `ezdxf==1.4.4` প্রয়োজন। পরীক্ষার ফল `QA/QA-RESULTS-v171.md`-এ আছে।
