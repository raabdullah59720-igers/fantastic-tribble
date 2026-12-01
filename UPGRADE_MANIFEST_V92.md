# TERRAVEX v92 — Upgrade Manifest

## Delivery type
Patch-only package. This is not the complete TerraVex application ZIP.

## Prerequisites
Install v90, v91 and v91.1 before applying this patch.

## Payload

| File | Action | Purpose |
|---|---|---|
| `engineering-structural-analysis-engine-v92.js` | ADD | 2D linear-elastic planar frame FEM solver, model builder, inputs, result monitors and reports. |
| `engineering-structural-analysis-engine-v92.css` | ADD | Responsive engineering solver panel styling. |
| `Install-TerraVex-v92.ps1` | ADD | Windows PowerShell installer with prerequisite markers, backups, references and service-worker cache update. |
| `test-structural-analysis-engine-v92.cjs` | QA | 16 deterministic numerical/model validation tests. |
| `test-browser-v92.py` | QA | Playwright/Chromium browser module smoke test. |
| `test-installer-markers-v92.cjs` | QA | Installer marker and idempotent-reference simulation. |
| `START_HERE_V92.md` | DOCUMENTATION | Quick acceptance procedure and workflow. |
| `INSTALLATION_AND_ROLLBACK_V92.md` | DOCUMENTATION | Installer/manual install and rollback instructions. |
| `QA_AND_REGRESSION_REPORT_V92.md` | DOCUMENTATION | Numerical/browser test results and explicit solver limits. |
| `UPGRADE_MANIFEST_V92.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V92.txt` | INTEGRITY | Payload file checksums, excluding this checksum file and outer ZIP. |

## Module architecture

The v92 script is loaded with `defer` and mounts a new `STRUCTURAL ANALYSIS & CALCULATION SOLVER` sub-panel into the existing `#page-aecworkbench` container. It does not replace the CAD, BIM, clash or independent v91.1 3D monitor modules.

## Implemented calculation method

- 2D Euler–Bernoulli frame finite element formulation.
- Three global DOFs per node: horizontal displacement, vertical displacement and in-plane rotation.
- Local member stiffness transformed to global coordinates.
- Pin, roller-X, roller-Y, fixed and free restraints.
- User-supplied section/material properties.
- Global nodal forces/moments and member-local UDL/interior point loading.
- User-supplied linear load combinations.
- Dense Gaussian elimination with partial pivoting and singularity detection.
- Four internal FE subdivisions per user member; sampled response diagrams.

## Explicitly not included

No full structural design-code checker, no 3D FEM, no P–Delta/nonlinear analysis, no shear-flexible/Timoshenko formulation, no RCC/steel reinforcement/member/connection design, no foundation/soil solver, and no construction certification.
