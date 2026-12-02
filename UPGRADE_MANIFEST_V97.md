# TERRAVEX v97 — Upgrade Manifest

## Delivery

Patch-only archive. It does **not** contain the complete TerraVex application.

| File | Action | Purpose |
|---|---|---|
| `engineering-steel-design-verification-v97.js` | ADD | Steel code verification runtime, solver demand extraction, selected AISC/EC3 branch calculations, results, HTML/JSON/PDF-print reports. |
| `engineering-steel-design-verification-v97.css` | ADD | Professional responsive styling for the v97 steel design workspace section. |
| `Install-TerraVex-v97.ps1` | ADD | Checks v92/v96 prerequisites, adds v97 asset references, advances/pre-caches service-worker shell, backs up target files and installs the runtime assets. |
| `test-steel-design-verification-v97.cjs` | QA | Deterministic formula, limit-state gating and report tests. |
| `test-v97-panel-mount.cjs` | QA | Mock panel mount, v92/v96 integration, run checks and code-profile storage isolation. |
| `test-installer-markers-v97.cjs` | QA | Static marker and idempotence simulation for installer integration. |
| `test-v92-v96-v97-integration.cjs` | QA | Reproducible integration test against the v92/v96 runtime files present in the target project root. |
| `START_HERE_V97.md` | DOCUMENTATION | Feature scope, inputs and first-run workflow. |
| `INSTALLATION_AND_ROLLBACK_V97.md` | DOCUMENTATION | Installation, acceptance and rollback steps. |
| `QA_AND_REGRESSION_REPORT_V97.md` | DOCUMENTATION | Tests performed, integration output and limitations. |
| `UPGRADE_MANIFEST_V97.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V97.txt` | INTEGRITY | SHA-256 values for the patch files, excluding this checksum list and ZIP container. |

## Integration points

- v92 API: `TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel()` / `.getReport()`.
- v96 API: `TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96` base/custom section and material records plus member assignments.
- Host: existing `#page-aecworkbench` in the AI Engineering Workbench.
- v97 state: browser `localStorage` key `terravex.steel-design-verification.v97`, separated by code profile and member ID.

## Implemented code branches

### AISC 360-22 selected branches
- D2 gross-section tensile yielding (and optional effective-net rupture with verified Ae/Fu).
- E3 flexural buckling about X/Y for the declared doubly-symmetric, non-slender I-section scope.
- F2 compact major-axis yielding branch only for Lb ≤ Lp.
- G2.1(a) rolled I-web shear branch where h/tw satisfies the branch threshold.
- H1 compression + major-axis bending interaction where both E3 and F2 component capacities exist.
- LRFD and ASD factors for the listed branches.

### EN 1993-1-1:2005+A1:2014 selected branches
- 6.2.3 gross tension and conditional net-section fracture.
- 6.3.1 flexural buckling with user-selected curve/National Annex parameters (Class 4 excluded).
- 6.2.5 section bending for Classes 1–3.
- 6.2.6 shear with user-supplied Av.

## Explicit exclusions

No full AISC/EC3 certification. Not implemented: torsional/flexural-torsional buckling, AISC E4/E7, LTB beyond the narrow compact/braced F2 branch, connections, block shear, fatigue, fire, seismic, second-order effects, minor-axis AISC H1 interaction, EC3 combined interaction 6.2.9 / member interaction 6.3.3, Class 4 effective sections, shear buckling, high-shear bending reduction, local cross-section classification engine, 3D frame FEM, and BNBC-specific member checks.

The solver demand extraction uses v92's member force/response envelopes by load combination. The v92 engine is 2D linear-elastic Euler–Bernoulli frame FEM; v97 does not upgrade or replace that solver.
