# TERRAVEX APEX v133 — Footprint Engineering Analysis Integration

একই footprint definition-কে Engineering Studio calculation, Architecture Form Studio candidate screening, Live 3D model metadata এবং Engineering Concept Report-এর সঙ্গে যুক্ত করা হয়েছে।

- 6টি legacy + 36টি additional shape = 42 geometry options.
- Invalid/self-intersecting geometry হলে `GEOMETRY_BLOCKED`.
- Re-entrant/concave/elongated/narrow plan হলে `GEOMETRY_REVIEW_REQUIRED` হতে পারে.
- Geometry checks pass হলে `GEOMETRY_VALID_ONLY`.
- Structural analysis সব ক্ষেত্রেই `NOT_RUN`—কারণ এই patch পূর্ণ 3D FEM/member design নয়।

Install instructions: `INSTALL-UPGRADE-v133-BN.md`।
Devil's Advocate risks: `DEVILS-ADVOCATE-REPORT-v133-BN.md`।
QA details: `QA-REPORT-v133-BN.md`।
