# TERRAVEX v93 — Upgrade Manifest

## Package
**TERRAVEX v93 — Automatic BOQ, BBS & Construction Documentation**

Patch-only upgrade for a repository already upgraded through v92. It is not a full application archive.

## Included files

| File | Action | Purpose |
|---|---|---|
| `engineering-boq-bbs-construction-docs-v93.js` | ADD | v92 model take-off, BOQ calculations, BBS calculations, document register, ITP/method statement, HTML/JSON/CSV exports and dynamic workbench panel. |
| `engineering-boq-bbs-construction-docs-v93.css` | ADD | Responsive layout, BOQ/BBS/document tables and controls. |
| `Install-TerraVex-v93.ps1` | INSTALLER | Validates v92 prerequisite markers, backs up `index.html`/`sw.js`, adds v93 script/style references and updates the service-worker cache. |
| `test-boq-bbs-construction-docs-v93.cjs` | QA | 15 deterministic tests for frame take-off, BOQ, BBS, report output and input validation. |
| `test-v92-integration-v93.cjs` | QA | Confirms v92 model/result integration with v93 take-off and report. |
| `test-installer-markers-v93.cjs` | QA | Static installer marker checks and reference/cache idempotence simulation. |
| `test-browser-v93.py` | QA | Playwright/Chromium smoke test for panel mount, BOQ, BBS, document register, ITP, report and CSV/JSON downloads. |
| `START_HERE_V93.md` | DOCUMENTATION | Quick-start and input basis. |
| `INSTALLATION_AND_ROLLBACK_V93.md` | DOCUMENTATION | Automated/manual installation and rollback. |
| `QA_AND_REGRESSION_REPORT_V93.md` | DOCUMENTATION | Results and engineering limitations. |
| `UPGRADE_MANIFEST_V93.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V93.txt` | INTEGRITY | File checksums excluding this checksum list and the outer ZIP. |

## BOQ quantity provenance
v93 reads the existing v92 `getModel()` API. It derives:
- Member centreline length from member endpoint node coordinates.
- Gross section-envelope volume from `A_mm² × L_m / 1,000,000` only when a positive section area is present.

These quantities are not automatically mapped to concrete, structural steel, formwork, excavation, reinforcement or another material. The user supplies descriptions, units, wastage allowances and unit rates. No live market-rate database is connected.

The built-in v92 reference demo is intentionally not auto-imported into project BOQ. The user must explicitly confirm a demonstration take-off or load an actual project model.

## BBS basis
BBS rows are manually entered by the user. Each row requires bar mark, shape code, diameter, whole-number quantity and cut length. The density is editable per row and defaults to 7850 kg/m³. The calculated theoretical mass is `π × (d/1000)² / 4 × density × total length`.

v93 does not design reinforcement, determine bar spacing or automatically generate code-compliant hooks, bends, laps or anchorage lengths. Cut length must be supplied on the approved detailing basis.

## Document controls and exports
- Source file register (when the existing workspace snapshot API is available).
- User-entered drawing/document register with revision/status/date.
- Work-package/method-statement notes.
- User-recorded inspection and test checklist (ITP).
- HTML report, browser Print/Save as PDF, JSON project pack, BOQ CSV and BBS CSV.

## Data retention
BOQ, BBS, manual document records, method-statement notes and ITP states are session data in the current browser. Export JSON/CSV/report files to preserve records. This release does not write to a backend database or modify source CAD files.

## Engineering boundary
No code-compliance approval, signed BOQ, live price verification, reinforcement design, construction method approval, electronic signature, site inspection or construction release is generated.
