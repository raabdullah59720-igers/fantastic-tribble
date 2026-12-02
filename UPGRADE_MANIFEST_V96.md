# TERRAVEX v96 — Upgrade Manifest

## Delivery type
Incremental **PATCH ONLY**. This ZIP contains no complete TerraVex source application and does not replace unrelated existing panels or features.

## Target
Existing TerraVex `AI-Assisted Engineering Design & Construction Preparation System` (`#page-aecworkbench`) with the v90–v95 upgrade chain installed, including the v92 Structural Analysis Engine and v95 Design Optimization assets.

## Patch payload

| File | Action | Purpose |
|---|---|---|
| `engineering-material-section-intelligence-v96.js` | ADD | Section catalogue, material-grade library, comparison, I-section property calculator, v92 assignment integration, weight/cost preview and reports. |
| `engineering-material-section-intelligence-v96.css` | ADD | Professional responsive styling for the v96 material/section workspace. |
| `Install-TerraVex-v96.ps1` | INSTALLER | Validates prerequisites, backs up `index.html` and `sw.js`, adds v96 references/assets and bumps the service-worker cache. |
| `test-material-section-intelligence-v96.cjs` | QA helper | 30 deterministic tests for section/material normalization, engineering equations, table bands, imports and limits. |
| `test-v96-panel-mount.cjs` | QA helper | Mock panel mount, v92 member field application, solver trigger, cost rate validation and undo. |
| `test-installer-markers-v96.cjs` | QA helper | Static marker and idempotence tests for the PowerShell installer. |
| `START_HERE_V96.md` | Documentation | Upgrade summary and boundaries. |
| `INSTALLATION_AND_ROLLBACK_V96.md` | Documentation | Installation, full catalogue import procedure and rollback steps. |
| `QA_AND_REGRESSION_REPORT_V96.md` | Documentation | Executed QA results and known limitations. |
| `UPGRADE_MANIFEST_V96.md` | Documentation | This manifest. |
| `SHA256SUMS_V96.txt` | Integrity | SHA-256 checksums for the patch payload files, excluding this checksum list and ZIP container. |

## Integration actions performed by installer
- Adds v96 CSS reference after the v95 CSS reference in `index.html`.
- Adds v96 script reference after the v95 script reference in `index.html`.
- Advances service-worker cache name to `terravex-apex-shell-v96-material-section-intelligence`.
- Adds v96 JS and CSS to the service-worker shell precache list.
- Backs up `index.html` and `sw.js` before applying those changes.
- Copies only the two v96 runtime assets into the app root.

## Reference data

### AISC section record
The official AISC Shapes Database v16.0 is published as an Excel workbook with U.S. customary and metric data. It is not included in the patch. A single W21X44 reference record is bundled and explicitly marked for verification. Import additional SI records from a verified metric CSV/JSON catalogue.

- Official AISC database: https://www.aisc.org/aisc/publications/steel-construction-manual/shapes-database-v160/
- Public W21X44 cross-check: https://www.steelprojectindex.com/tools/shape-properties/

### Material grades
Twelve structural-steel grade rows use nominal, thickness-banded reference values corresponding to EN 1993-1-1:2022 Table 5.1. S650 and S700 have no 40–80 mm value in that table; v96 keeps those cells unavailable.

- Table 5.1 data reference: https://structolution.com/material-properties/en_1993_1_1_2022_table5_1
- JRC second-generation Eurocode 3 workshop material table: https://eurocodes.jrc.ec.europa.eu/sites/default/files/2025-08/20250603_2G_Eurocode3_JRC%2BWorkshop_final_website_0.pdf
- Steel material constants reference: https://structolution.com/material-properties

## Technical boundaries
- No full AISC catalogue is bundled.
- `.xlsx` is not directly parsed; section/material imports support CSV and JSON.
- v92 receives E, A, I and depth only. Fy/Fu are not used for design resistance or code checks.
- Property comparison is not proof of equivalence or a section substitution approval.
- Cost output is a limited single-section scenario estimate, not a verified BOQ or market quotation.
- No structural approval, design certificate or construction release is produced.
