# v101 Upgrade Manifest

Release: `TERRAVEX_V101_AI_ASSISTED_ENGINEERING_LIVE_3D_MONITOR_PATCH_ONLY`
Target: TerraVex AEC workbench page `#page-aecworkbench`.

## Added files
- `terravax-ai-live-3d-monitor-v101.js` — monitor UI, API adapters, geometry normalization, canvas visualizer, report/export actions.
- `terravax-ai-live-3d-monitor-v101.css` — responsive dark engineering monitor styling.
- `Install-TerraVex-v101.ps1` — guarded install / rollback script.
- `START_HERE_BN_EN.md` — bilingual installation and capability guide.
- `QA_AND_REGRESSION_REPORT.md` — checks and limits.
- `tests/v101-monitor.test.cjs` — Node VM integration test.

## Existing file modified at install
- `index.html` — unique CSS link in `<head>` and JS link before `</body>`.

## No-touch guarantees
- Does not overwrite v90-v100 files.
- Does not edit existing structural calculations, geometry source or workbench upload logic.
- Does not modify `sw.js`, app manifest, passwords, permissions, or service worker cache rules.
- Installer refuses to run unless the expected `page-aecworkbench` anchor exists.
- Keeps a pre-v101 index backup for one-command rollback.

## Integration sources
- Parent workbench: `TERRAVEX_AEC_WORKBENCH.getState()`, `.getSelectedSource()`, `.getGeometryDocument()`.
- v90: `TERRAVEX_SOLID_MODEL_ENGINE_V90.getSnapshot()`.
- v91: `TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot()`.
- v91.1: `TERRAVEX_INDEPENDENT_3D_MONITORS_V91_1.getSnapshot()`.
- v92: `TERRAVEX_STRUCTURAL_ANALYSIS_V92.getReport()` / `.getModel()`.
- v93: `TERRAVEX_BOQ_BBS_DOCS_V93.getSnapshot()`.
- v94: `TERRAVEX_AI_ENGINEERING_COPILOT_V94.getSnapshot()`.
- v95: `TERRAVEX_DESIGN_OPTIMIZATION_V95.getData()`.
- v96: `TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96.getState()`.
- v97: `TERRAVEX_STEEL_DESIGN_VERIFICATION_V97.getState()`.
- v98: `TERRAVEX_RCC_DESIGN_VERIFICATION_V98.getState()`.
- v99: `TERRAVEX_FOUNDATION_GEOTECHNICAL_V99.getState()`.
- v100: supported global-name candidates are probed defensively; actual API presence is displayed, never assumed.
