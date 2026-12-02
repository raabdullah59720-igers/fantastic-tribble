# TERRAVEX v98 — Upgrade Manifest

## Release
**v98 — Advanced RCC Design & Structural Code Verification Engine**

## Delivery model
Patch-only add-on for an existing TerraVex repository with the AI Engineering Workbench and upgrades v90–v97 installed. It is not a complete application archive and does not include a second copy of the v92 solver.

## Files in the patch

| File | Action | Purpose |
|---|---|---|
| `engineering-rcc-design-verification-v98.js` | ADD | RCC design calculations, bounded code checks, 2D/3D reinforcement schematics, v92 integration, reports and exports. |
| `engineering-rcc-design-verification-v98.css` | ADD | RCC workspace layout and styling. |
| `Install-TerraVex-v98.ps1` | ADD / RUN | Validates v97 prerequisites, creates a backup, installs v98 assets and updates index/service-worker references. |
| `test-rcc-design-verification-v98.cjs` | QA | 27 deterministic formula/integration unit tests; run beside the existing v92 solver file. |
| `test-v98-panel-mount-integration.cjs` | QA | Mocked panel mount and beam/column/slab run integration test. |
| `test-installer-markers-v98.cjs` | QA | v97 prerequisite, asset reference, cache-name, idempotence and refusal marker simulation. |
| `START_HERE_V98.md` | DOCUMENTATION | Release scope and first acceptance test. |
| `INSTALLATION_AND_ROLLBACK_V98.md` | DOCUMENTATION | Installation, deployment and rollback instructions. |
| `QA_AND_REGRESSION_REPORT_V98.md` | DOCUMENTATION | Executed test outcomes and limitations. |
| `REFERENCES_V98.md` | DOCUMENTATION | Code basis, reference edition and source notes. |
| `UPGRADE_MANIFEST_V98.md` | DOCUMENTATION | This file. |
| `SHA256SUMS_V98.txt` | INTEGRITY | SHA-256 per payload file (excluding this checksum list and ZIP container). |

## Functional scope

### ACI 318-19(22) selected branches
- Rectangular singly-reinforced nonprestressed beam: strain-compatible flexural strength, minimum longitudinal steel, selected one-way shear, minimum stirrup status, longitudinal stirrup spacing screen and maximum shear-dimension limit.
- Rectangular tied column: two opposing reinforcement layers, first-order uniaxial strain-compatibility P-M interaction, pure axial compression/tension screens and longitudinal reinforcement ratio.
- One-way slab strip, 1 m wide: flexural capacity, selected one-way shear without stirrups, separate perpendicular shrinkage/temperature steel ratio and spacing.
- v92 2D frame solver demands for beam/column; slab actions remain user-entered per 1 m strip.
- Preliminary geometric BBS, 2D section/3D cage schematic, HTML/JSON report, BBS CSV and Print/Save PDF.

## Deliberate non-scope
- ACI 318-25 implementation.
- BNBC 2020 clause-by-clause implementation.
- Two-way slabs and punching shear.
- Slab main flexural reinforcement spacing/detailing limits, full distribution reinforcement and direction-specific design.
- Beam torsion, deep beams/strut-and-tie, support-region special critical sections and transverse-leg distribution across the beam width.
- Column slenderness, moment magnification, second-order/P-Delta, biaxial P-M-M, sway classification and detailed ties/confinement.
- Development length, lap splices, anchorage, joints, seismic detailing/ductility, deflection, crack width, vibration, durability and fire checks.
- Footings, walls, stairs, retaining walls, prestressed/composite members, full structural system analysis and construction approval.

## Code-profile safety
The UI blocks calculation when ACI 318-25 or BNBC 2020 is selected. ACI 318-19(22) is a limited historical/reference profile and must only be used where that edition is the approved project design basis. In Bangladesh, verify the governing BNBC 2020 provisions and project authority requirements; BNBC is not implemented by this module.

## Dependencies
- Existing v92 module: `engineering-structural-analysis-engine-v92.js`.
- Existing v97 upgrade and AI Engineering Workbench host: `page-aecworkbench`.
- A modern browser supporting Canvas and standard JavaScript APIs.

No network AI/LLM service or external structural solver is called by v98.
