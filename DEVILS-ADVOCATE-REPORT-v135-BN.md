# Devil's Advocate Review — TERRAVEX v135

## প্রধান ঝুঁকি ও প্রতিরোধ

1. **Concept drawing-কে construction drawing ভেবে ফেলা:** cover ও প্রতিটি sheet-এ NOT FOR CONSTRUCTION stamp; discipline sheets আলাদা status-এ; readiness gate কখনো software-কে IFC/AFC issuer বানায় না.
2. **ভুল survey coordinates:** local model XY-কে সরাসরি Easting/Northing বলা হয় না। Coordinate system, survey control ref, benchmark/RL, origin, axis rotation এবং external survey approval reference না থাকলে coordinate export BLOCKED.
3. **Missing structural / geotechnical / MEP / fire data:** missing output স্পষ্টভাবে NOT LINKED / INPUT REQUIRED. Footprint area বা catalog option থেকে member capacity, pile capacity, reinforcement, cable, pipe or fire sizing infer করা হয় না.
4. **False clash-free claim:** empty manual clash register clash-free BIM proof নয়. The package requires a traceable coordination clearance reference and still calls for full coordinated discipline model review.
5. **BOQ overclaim:** manual quantity × rate arithmetic only. Existing finish allowance is not rebranded as a full tender BOQ.
6. **Text / drawing overlap:** document uses normal flow, fixed table layout, wrapping, table header repetition and separate print sheets. Real CAD dimension text collision, leader overlap and 3D service/structure clashes are not algorithmically certified.
7. **Approval spoofing:** `approved externally` is a user-reported status plus reference; the app cannot validate professional registration, signature, authority permit or document authenticity.
8. **Persistence / privacy:** input register uses browser localStorage. Browser/site storage can be cleared, is local to that browser and is not a server project database. Export JSON/ZIP backups.
9. **Offline / deployment failures:** service-worker required assets are audited, but a live hosted deployment and browser-specific cache lifecycle still need a user's target-browser test.
10. **Print-device variation:** A3 landscape flow layout is authored to avoid overlap, but actual printer margins, page breaks and PDF output must be inspected in print preview.

## Release position

v135 is suitable as a **documentation assembly, evidence-gap and field coordination preparation tool**. It is not a construction permit, IFC/AFC drawing generator, professional design checker, full BIM clash system, cost-certification system or site safety approval. Construction may only proceed from the separate, signed/stamped, project-approved construction issue set and current site instructions.
