# TERRAVEX v98 — START HERE

## Upgrade
**Advanced RCC Design & Structural Code Verification Engine**

This is a **patch-only** update, not a complete TerraVex application archive. It adds one independent RCC Design workspace inside the existing `AI Engineering Workbench`.

## Prerequisites
Install the previous Engineering Workbench chain through **v97** first:

- AI Engineering Workbench / `page-aecworkbench`
- v92 2D linear-elastic frame solver
- v97 Steel Design Verification module

The installer verifies the v97 host, script, stylesheet and service-worker markers before it writes any application file.

## What v98 actually checks

1. Rectangular, singly-reinforced nonprestressed beam: strain-compatible flexure, minimum longitudinal steel, selected one-way shear, minimum shear reinforcement status, longitudinal stirrup spacing and maximum shear-dimension screen.
2. Rectangular tied column: two opposite reinforcement layers, uniaxial first-order P-M strain-compatibility interaction, pure axial compression/tension screens and longitudinal steel ratio.
3. One-way slab: 1 m strip flexure and one-way shear, separate perpendicular shrinkage/temperature steel area and spacing checks.

Demand input can be manually entered as factored values. Beam/column can also use member result envelopes from v92. Slab strips require manual factored demand per 1 m strip; v92 frame actions are not silently converted to slab-strip actions.

## Code profile
Only selected branches of **ACI 318-19(22)** are implemented. ACI 318-25 and BNBC 2020 appear as visible but blocked `NOT IMPLEMENTED` profiles. Do not select ACI 318-19(22) unless it is the project's adopted/approved basis.

## Install
From PowerShell in this extracted patch directory:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v98.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer creates a timestamped backup, adds the v98 JavaScript/CSS, references them after v97 in `index.html`, and advances the Service Worker shell cache.

## First acceptance test
1. Open AI Engineering Workbench.
2. Find the new `ADVANCED RCC DESIGN & STRUCTURAL CODE VERIFICATION ENGINE` workspace.
3. Leave the default beam selection, verify example material/section inputs, enter factored actions, tick the design-basis acknowledgement and run.
4. Switch to column mode and inspect the uniaxial P-M curve.
5. Switch to one-way slab strip and verify the separate temperature-bar area/spacing inputs.
6. Select ACI 318-25 or BNBC 2020 and confirm the run is blocked rather than returning an unimplemented calculation.
7. Export HTML/JSON report and preliminary BBS CSV.

All default inputs are examples only; replace them with verified project data. The acknowledgement does not certify the inputs.

See `INSTALLATION_AND_ROLLBACK_V98.md`, `QA_AND_REGRESSION_REPORT_V98.md`, `UPGRADE_MANIFEST_V98.md` and `REFERENCES_V98.md`.
