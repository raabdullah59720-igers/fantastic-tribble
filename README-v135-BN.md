# TERRAVEX APEX v135 — Field Construction Documentation & Coordination Pack

**Source baseline:** `fantastic-tribble-main (20).zip`  
**Cumulative dependency:** v128–v133 geometry stack + v134 36-Shape Design Studio  
**Release:** v135.0.0  
**Package type:** upgrade-only overlay; not a standalone application

## উদ্দেশ্য

Engineering Studio-তে catalog design-এর `Generate Output Pack` সম্পন্ন হলে একই `01 / PROJECT TYPE & STOREY INPUT` পেজে **FIELD CONSTRUCTION DOCUMENTATION & COORDINATION PACK** দেখা যাবে। এটি বিদ্যমান category composition, Section 01 calculation, v134 footprint monitor এবং available reinforcement/geotechnical snapshots থেকে যা সত্যিই পাওয়া যায় তা একত্র করে; অনুপস্থিত discipline data নিজে থেকে তৈরি করে না।

## v135-তে যুক্ত হয়েছে

- Project particulars, client/site/plot identity, drawing number, revision ও issue-purpose register.
- Survey datum, benchmark, local coordinate origin, axis azimuth ও control reference capture.
- Survey review reference ছাড়া absolute setting-out coordinate schedule export বন্ধ থাকে.
- Governing jurisdiction, code edition, design basis ও material specifications register.
- 20-entry drawing / deliverable register; প্রতিটি sheet-এ source availability / blocked status.
- Selected catalog concept views, current model geometry snapshot এবং available dimension / floor-level schedules.
- Structural / reinforcement / geotechnical / pile / MEP / electrical / plumbing / fire evidence register.
- User-entered BOQ line items, procurement notes ও simple quantity × rate arithmetic.
- Construction method / sequence, temporary works, site logistics, constraints ও permits fields.
- ITP, quality, testing, task risk, HSE, emergency ও environmental control registers.
- Clash/interface register, RFI register, revision history এবং handover / as-built requirements.
- Evidence readiness gates; external reference status user-entered, independently authenticated নয়.
- A–Z Field Pack ZIP generator: HTML print set, project JSON, drawing register CSV, setting-out CSV, BOQ CSV, discipline status CSV, clash/RFI CSV, concept footprint DXF (local XY only) এবং available SVG concept views.
- Print CSS: separate flow-based sheets, fixed table layout, repeated table headers and wrapping; document pagination is designed to avoid text block overlap.

## গুরুত্বপূর্ণ সীমা

v135 **approved-for-construction (AFC/IFC) drawing set তৈরি করে না**। Catalog views schematic; 2D outline DXF কেবল model-local XY footprint. Structural/FEM/member design, reinforcement demand, full geotechnical/foundation design, coordinated MEP/fire drawings, temporary works, code compliance, authority permit ও construction tolerances স্বয়ংক্রিয়ভাবে অনুমোদিত হয় না।

No open row in the user-maintained clash register does not prove clash-free BIM. Full discipline model coordination and physical clearance checks are separate acceptance tasks. Report text/table layout uses flow-based pagination, but this is not a CAD annotation-overlap or 3D spatial-clash certification.

একটি report readiness score কেবল package-এ প্রয়োজনীয় তথ্য/রেফারেন্স রেকর্ড হয়েছে কি না তা দেখায়। Application signature, engineer registration, permit, submitted file বা third-party approval authenticate করে না। প্রতিটি প্রকল্পের দায়িত্বপ্রাপ্ত যোগ্য প্রকৌশলী, surveyor, authority এবং construction team-এর review/approval ছাড়া নির্মাণ শুরু করা যাবে না।

## QA

- v133 geometry suite: 222 assertions PASS.
- v132 monitor fidelity: 43/43 PASS; event-path: 6/6 PASS (2.5D fallback harness).
- v134 geometry-to-design suite: 278 assertions PASS.
- v135 documentation assembler: 24/24 controlled Node assertions PASS.
- Generated mock Field Pack ZIP: `unzip -t` PASS.
- Native GPU pixels, browser print metrics, live GitHub Pages deployment, AutoCAD/Revit open/save, full BIM clash, structural/geotechnical calculations and professional construction approval: NOT VERIFIED.

See `QA-REPORT-v135-BN.md`, `DEVILS-ADVOCATE-REPORT-v135-BN.md` and `INSTALL-UPGRADE-v135-BN.md`.
