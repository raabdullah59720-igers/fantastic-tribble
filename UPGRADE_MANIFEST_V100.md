# TERRAVEX v100 — Upgrade Manifest

## Package type

Patch-only upgrade. It does not include the full TerraVex application or copies of the v90–v99 runtime modules.

## Included files

| File | Action | Purpose |
|---|---|---|
| `engineering-unified-civil-structural-intelligence-v100.js` | ADD | Cross-module registry, v92-to-v99 load-transfer wizard, revision comparison, impact mapping and report/export API. |
| `engineering-unified-civil-structural-intelligence-v100.css` | ADD | Professional responsive UI for v100 integration panel. |
| `Install-TerraVex-v100.ps1` | RUN LOCALLY | Checks the v99 prerequisite chain, backs up the project, adds v100 assets, inserts index references and updates service-worker cache/precache entries. |
| `test-unified-civil-structural-intelligence-v100.cjs` | QA ONLY | 19 core logic tests. |
| `test-unified-v100-panel-integration.cjs` | QA ONLY | Mocked integration test for module registry, support-reaction transfer, stale guard and report. |
| `test-installer-markers-v100.cjs` | QA ONLY | Installer marker and idempotence simulation. |
| `START_HERE_V100.md` | DOCUMENTATION | Feature overview and transfer assumptions. |
| `INSTALLATION_AND_ROLLBACK_V100.md` | DOCUMENTATION | Prerequisite, install, acceptance and rollback steps. |
| `QA_AND_REGRESSION_REPORT_V100.md` | DOCUMENTATION | Test results and limitations. |
| `UPGRADE_MANIFEST_V100.md` | DOCUMENTATION | This manifest. |
| `REFERENCES_V100.md` | DOCUMENTATION | Module API contract, reaction sign convention and safety interpretation. |
| `SHA256SUMS_V100.txt` | INTEGRITY | SHA-256 checksums for all payload files except this checksum list. |

## Modified project files during installation

The installer modifies only:
- `index.html` — adds the v100 stylesheet and deferred script references after v99.
- `sw.js` — changes the v99 cache name to v100 and adds the two v100 files to the shell precache list.

It adds:
- `engineering-unified-civil-structural-intelligence-v100.js`
- `engineering-unified-civil-structural-intelligence-v100.css`

A timestamped backup of affected project files is created before writes.

## Runtime module APIs consumed

- v90: `TERRAVEX_SOLID_MODEL_ENGINE_V90.getSnapshot()`
- v91: `TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot()`
- v91.1: `TERRAVEX_INDEPENDENT_3D_MONITORS_V91_1.getSnapshot()`
- v92: `TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel()`, `getReport()`
- v93: `TERRAVEX_BOQ_BBS_DOCS_V93.getSnapshot()`
- v94: `TERRAVEX_AI_ENGINEERING_COPILOT_V94.getSnapshot()`
- v95: `TERRAVEX_DESIGN_OPTIMIZATION_V95.getData()`
- v96: `TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96.getState()`
- v97: `TERRAVEX_STEEL_DESIGN_VERIFICATION_V97.getState()`
- v98: `TERRAVEX_RCC_DESIGN_VERIFICATION_V98.getState()`
- v99: `TERRAVEX_FOUNDATION_GEOTECHNICAL_V99.getState()`
- AI Engineering Workbench: `TERRAVEX_AEC_WORKBENCH.getState()`, `getSelectedSource()`, `getGeometryDocument()`

If an API is not present or returns no current snapshot, the module displays an unavailable/not-run status rather than fabricating data.

## Safety boundaries

No v90–v99 calculation method is modified by this release. v100 only reads and aggregates outputs and, after explicit user confirmation, populates a limited set of v99 footing input fields with one v92 support reaction. It does not create a global solver, automatically rerun foundation checks or approve construction.
