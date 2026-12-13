# TERRAVEX v185.0.0 — Consolidated Construction Detail Coordination Upgrade

**একটি additive GitHub patch package; full app ZIP নয়।**

এই package v184 পর্যন্ত cumulative PATCH-সহ v185 Construction Detail Coordination যুক্ত করে। Existing top-level panels বাড়ানো হয়নি; Mansion Studio-তে `02D / CONSTRUCTION DETAIL COORDINATION` internal subpanel যোগ হয়েছে।

## Download contents

- `PATCH/` — 31 repository files: 25 ADD, 6 REPLACE, 0 DELETE.
- `DOCS/` — বাংলা Installation, Coverage, Engineering Warnings, Devil's Advocate Review, Changelog ও QA Report.
- `QA/` — cumulative regression runner, v185 tests ও historical QA assets.
- `PATCH-MANIFEST-v185.json` — source/base hash, file operations ও per-file SHA-256.
- `SHA256SUMS.txt` — package file checksums.

## কী যোগ হয়েছে

- Per-floor architectural plan, wall junction/assembly, opening-frame schedule, façade/elevation, building section, stair/lift/roof.
- Structural grid, beam/column, slab/shear wall, foundation, reinforcement/BBS, steel connection ও source-referenced analysis outputs.
- HVAC, electrical, water, drainage, sprinkler, fire alarm, medical gas, communication ও explicit egress route sheets.
- Survey control, setback, parking, landscape, site drainage, geometry BOQ, CAD validation ও evidence.
- Live 3D Concept Massing-এ আলাদা colour-coded engineering detail wireframe overlay; existing Field Design Overlay সংরক্ষিত।

## Important

সব geometry ও discipline inputs explicit এবং current Section 01 revision-linked হতে হবে। Missing inputs `HOLD` হবে। v185 full 3D FEM, complete RCC/Steel/MEP/Fire solver, semantic BIM, true Paper Space বা construction approval তৈরি করে না।

Install: `DOCS/INSTALL-BN.md` পড়ো।
