# TERRAVEX APEX v121 – QA ও সীমাবদ্ধতা প্রতিবেদন

## 1. Release scope

একটি consolidated patch হিসেবে ১টি Building Design Intake & Processing Hub এবং ৯টি independent construction workspace যুক্ত হয়েছে। Shared Project ID, local project record store, local file version register, local audit/task queue এবং UI-level review routing-ও সংযুক্ত। Existing TABGES, existing engineering solvers, Earth/operations panels এবং previous v119/v120 plotting assets সরানো হয়নি।

## 2. Workspace status

| Workspace / system | v121 status | Verified boundary |
|---|---|---|
| Design Intake & Processing Hub | PARTIAL / usable local intake | File versioning, alternatives, SHA-256 where WebCrypto available, supported DXF/IFC/CSV limited extraction; no general-purpose CAD/BIM/PDF parser |
| 01 Project Management & Planning | PARTIAL | Project registration, WBS, planned/actual progress, EVM arithmetic, one-predecessor indicative CPM, basic delay/recovery fields; no resource-loaded contract schedule |
| 02 Commercial & Quantity Surveying | PARTIAL | BOQ line arithmetic and manually entered material/labour/equipment rate build-up; no automated quantity takeoff, tender certification, tax/contract clause engine or live rate library |
| 03 Procurement & Inventory | PARTIAL | MR/RFQ/quotation/PO/GRN/issue/return/certificate records, batch refs and threshold-based indicative stock alerts from manually entered movements; no supplier portal or live ERP/warehouse integration |
| 04 Construction Site Operations | PARTIAL | Daily report/progress/workforce/equipment/delay and local photo evidence; no mobile device management, automatic verification or photogrammetry |
| 05 QA/QC & Inspection | PARTIAL | ITP/WIR/MIR/NCR/CAPA/test/checklist/snags and local review records; no laboratory LIMS or calibrated test instrument integration |
| 06 HSE & Safety | PARTIAL | Hazard/risk/JSA/JHA/permit/incident/near-miss/stop-work registers and 5×5 indicative score; not a statutory permit-to-work or emergency response system |
| 07 MEP & Fire | PARTIAL / PROVISIONAL / BLOCKED | Basic connected load, balanced 3-phase current estimate, HVAC area-load estimate, water demand/tank arithmetic; voltage drop and unimplemented detailed MEP/fire analyses remain BLOCKED or PARTIAL |
| 08 BIM & Coordination | PARTIAL | IFC text entity count / storey-space counts and manual clash/RFI/BCF issue register; no IFC geometry federation, true clash detection, BCF import/export or clearance checking |
| 09 Handover & Facility Management | PARTIAL | Asset, as-built, warranty, O&M, commissioning, defect and maintenance records; no CMMS/IoT integration or automated DLP engine |
| Cross-workspace Project ID | IMPLEMENTED LOCALLY | Shared local Project ID selector/context event across new workspaces; not a server identity |
| Local workflow/audit monitor | PARTIAL | Local queue transitions and audit trail; not a background server, tamper-proof audit or real notifications |
| Role selector / approvals | DEMONSTRATION ONLY | UI-level local role and review buttons; not authentication, authorization or enforceable electronic signature |

## 3. Central intake file-format boundaries

| Format | v121 processing |
|---|---|
| DXF | Uses prior v120 parser; supported ASCII/Binary DXF entity subset only. ACIS `3DSOLID`, some proxy/custom entities and unsupported geometry are not guaranteed. |
| IFC | Text entity inventory only (including limited project/storey/space counts); no schema validation, geometry federation or clash detection. |
| CSV | Header/column and row counting; semantic mapping remains manual. |
| PDF | File metadata / identity only; no drawing text, dimensions or vector geometry extraction. |
| DWG | Stored as a source version; conversion to a supported DXF/IFC workflow is required. |
| RVT | Stored as a source version; compatible IFC/DWG/PDF export or connector is required. |
| XLSX | Stored as a source version; spreadsheet parser is not installed; mapped CSV export is required. |
| PNG/JPG | Image dimensions/metadata and local evidence only; no OCR, drawing scale calibration or photogrammetry. |
| ZIP | Stored but not expanded or scanned. |

Every upload is kept as a separate version record. The UI does not overwrite the source file when another revision is uploaded. File binaries are kept in the current browser's IndexedDB; project text records are kept in localStorage.

## 4. Advanced intelligence scopes

- 4D: WBS-driven time bars only; not linked to BIM element geometry or a validated CPM programme.
- 5D: QS lines can use manually entered element references; no automated model-based quantity takeoff/cost coding.
- Digital Twin: site observations include provenance fields (measured/imported/reported/simulation/forecast); no sensor gateway or live SHM.
- Drone/survey: image evidence and survey references only; no orthomosaic or point-cloud processing.
- Sustainability: operational electricity estimate from user-entered kWh × user-entered emission factor; not a full LCA or green-building certification engine.

## 5. Existing engineering system preservation

The patch does not replace or recalculate existing TABGES, RCC/steel, geotechnical, CAD or AI workbench solvers. The existing workbenches remain available and are linked from project workflows. v120 Site Plotting API exposes its import method for DXF hand-off from Design Intake. This patch does not independently validate existing solver correctness or upgrade their engineering algorithms. Existing calculations must continue to be checked under their own verification workflow.

## 6. Technical architecture and data security boundary

- Static/GitHub Pages architecture: project metadata in localStorage; uploaded file binary in IndexedDB.
- No server project database, central API gateway, identity provider, organization service, server-side RBAC, cloud backup, cross-device sync, encryption-at-rest service or multi-user conflict resolution is implemented.
- Service worker caches static application assets; this is not project data synchronisation.
- Local project metadata export excludes uploaded binary documents. Protect the browser profile and arrange a separate source-file backup.
- Local roles are selectable UI personas only and must not be used to protect confidential or safety-critical data.

## 7. Automated checks performed

- `node --check app.js` — PASS
- `node --check sw.js` — PASS
- `node --check site-plotting-animation-studio-v120.js` — PASS
- `node --check terravex-apex-construction-platform-v121.js` — PASS
- `node QA/test-v121-core.cjs` — PASS: registration, unique Project ID among local records, active project, shared record persistence, QS arithmetic, HSE risk score, MEP provisional classification and server-capability disclosures.
- `node QA/test-v121-static.cjs` — PASS: all 10 nav/page mounts, routes, scripts/styles, service-worker references, honest server capability boundary and unique v121 IDs.
- Service-worker required shell asset audit — 128/128 paths exist in the prepared working source tree.
- Full HTML source-reference audit found two pre-existing missing legacy files (`engineering-computational-design-accuracy-core-v113.js` and `.css`); both are absent from the original `fantastic-tribble-main (17).zip` baseline. v121 did not remove or rename these references, so they are recorded as baseline issues and were not silently fabricated or deleted. All v121 JS/CSS assets referenced by the new panels exist.
- `node QA/test-site-plotting-animation-studio-v119.cjs` — PASS, 9/9.
- `node QA/test-site-plotting-animation-studio-v120.cjs` — PASS, 8/8.
- Package ZIP integrity and exact file list are checked before delivery.

## 8. Tests not completed

A real Chromium UI smoke test, GitHub Pages deployment test, real-user multi-device workflow, real CAD authoring application interoperability, IFC reference-model geometry test, field-site measurement test, production load test and professional engineering review were not completed. The Chromium test environment blocked the local page navigation; therefore no claim of browser-rendered visual pass is made. Node/static regression tests do not prove real browser UI behavior.

## 9. Release decision

**PARTIAL ENGINEERING WORKSPACE RELEASE – NOT A CONSTRUCTION-APPROVAL SYSTEM.**

The v121 package is suitable for controlled GitHub integration and local workflow evaluation after v119/v120. It is not suitable as the sole source of engineering design approval, statutory HSE permits, procurement ERP, certified BIM clash detection, project accounting, or construction release. Critical engineering outputs remain subject to qualified professional review, independent verification and applicable regulatory approval.
