# TERRAVEX v97 — Start Here

## What this patch adds

**Advanced Steel Design & Structural Code Verification Engine** inside the existing AI Engineering Workbench.

The module reads:
- v92 2D linear-elastic frame member demands and load-combination results;
- v96 assigned catalogue section/material records and user-imported section/material records;
- user-entered project/product-specific design strengths, effective lengths, restraints, section classification and National Annex parameters.

It produces a member-level report for a limited set of explicitly identified steel limit-state branches.

## Implemented profiles

### ANSI/AISC 360-22 — selected branches only
- D2 gross-section tensile yielding.
- D2 effective net-section rupture only where verified effective net area Ae and flange/web Fu are provided.
- E3 flexural buckling about principal X/Y axes for a user-confirmed doubly-symmetric I-shape with no slender elements; E4/E7 are not included.
- F2 major-axis compact I-section yielding branch only where the section is checked compact and Lb ≤ Lp. LTB branches for Lb > Lp are not included.
- G2.1(a) rolled I-shape web shear branch only where the stated h/tw threshold is satisfied.
- H1 compression + major-axis flexure interaction where the component strengths are available; minor-axis interaction and second-order amplification are not included.
- LRFD and ASD resistance factors for the named branches.

### EN 1993-1-1:2005+A1:2014 — first-generation partial profile
- 6.2.3 gross-section tension resistance.
- 6.2.3 net-section fracture only with verified Anet, Fu and user-provided γM2.
- 6.3.1 flexural buckling for non-Class-4 effective gross-section inputs using user-selected buckling curves and National Annex γM1.
- 6.2.5 cross-section bending resistance for user-declared Classes 1–3 using Z or S as appropriate.
- 6.2.6 shear resistance using a user-supplied verified Av and γM0.
- EC3 combined interaction, LTB and Class 4 effective section treatment are not implemented.

## Important input rule

v96's Fy/Fu entries are reference-ledger values only. v97 does **not** silently transfer them into the code calculation. Enter the required flange/web Fy and Fu from the governing product standard, thickness band and material certificate. The general applicability confirmation is required before running a check.

The bundled v96 AISC W21X44 is a reference record to verify before engineering use. Confirm its source/verified level and the actual catalogue dimensions/properties before assigning it to a project member.

## Install

1. Complete v90, v91, v91.1, v92, v93, v94, v95 and v96 first.
2. Extract this patch into a folder.
3. Open PowerShell in that extracted folder and run `Install-TerraVex-v97.ps1 -ProjectRoot "C:\path\to\TerraVex"`.
4. Commit/push the updated `index.html`, `sw.js` and both v97 runtime assets.
5. Hard-refresh the site and open Engineering Sector → AI Engineering Workbench → Advanced Steel Design & Structural Code Verification.
6. Run a v92 analysis, assign a section/material in v96, select the member, enter code-specific properties and restraints, confirm applicability, then run limited checks.

A check status of `ALL_IMPLEMENTED_CHECKS_PASS` means only the applicable implemented branches in that report passed. It is not complete code compliance, a signed design certificate or construction approval.

See `INSTALLATION_AND_ROLLBACK_V97.md` before installing and `QA_AND_REGRESSION_REPORT_V97.md` for test scope and limitations.
