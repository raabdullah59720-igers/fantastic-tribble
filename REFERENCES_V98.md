# TERRAVEX v98 — Reference Basis & Edition Notes

## Implemented reference profile
The implemented calculations are limited branches referenced to **ACI 318-19, reaffirmed 2022 (ACI 318-19(22))**, with SI inputs in MPa, mm, kN and kN·m. They are not a complete implementation of ACI 318.

Selected reference topics checked during development:

- ACI 318-19 Chapter 21, Table 21.2.2 — strength-reduction factor transition for nonprestressed tied/non-spiral members based on net tensile strain.
- ACI 318-19 §9.6.1.2 — selected minimum longitudinal flexural reinforcement expressions for nonprestressed beams.
- ACI 318-19 §22.5.3 — concrete shear-size-effect strength limitation in the applicable one-way shear branches.
- ACI 318-19 Table 22.5.5.1(a)/(c) — selected SI concrete shear equations, depending on whether qualifying minimum transverse reinforcement is provided.
- ACI 318-19 §22.5.1.2 — selected maximum one-way shear / diagonal-compression section limit.
- ACI 318-19 §9.7.6.2.2 — selected longitudinal stirrup-spacing threshold based on required shear carried by stirrups.
- ACI 318-19 Chapter 10 — selected tied-column longitudinal reinforcement ratio and axial-strength cap context; the implemented P-M curve remains a limited uniaxial strain-compatibility model.
- ACI 318-19 §24.4.3.2–24.4.3.3 — nonprestressed shrinkage/temperature reinforcement ratio and maximum spacing screen for the perpendicular direction of a one-way slab.

The source text used for cross-checking was an accessible copy of the ACI 318-19 standard. It is copyrighted material; this project only records clause identifiers and paraphrased calculation scope, not the code text.

## Edition and jurisdiction warnings

- ACI’s current code catalogue identifies **ACI CODE-318-25** as its current 2025 Building Code Requirements for Structural Concrete. v98 does not implement that edition; it is visible in the interface as `NOT IMPLEMENTED` and blocks calculation under that profile.
- Bangladesh’s **BNBC 2020** is the governing national building code in its jurisdiction. v98 does not implement BNBC clause-by-clause RCC checks; the profile is shown as `NOT IMPLEMENTED` and blocks calculation.
- ACI 318-19(22) must only be selected if it matches the project’s legally adopted/approved design basis. It is not a substitute for BNBC 2020 where BNBC governs.

## Numerical conventions / assumptions

- Normal-weight concrete factor λ = 1.0 is used in the available v98 input set; lightweight concrete is not classified/verified.
- SI formulas and inputs are used. Drawing/model units are not inferred from arbitrary files.
- Concrete/reinforcement strengths, bar layout, factored actions, supports, cover and project applicability are user-supplied and require independent evidence.
- The column interaction assumes a tied rectangular section with two opposing bar layers only.
- Slab checks use a 1 m strip and require factored strip actions entered for that width.
- The BBS is a preliminary geometric take-off, not a fabrication cut list.

## External references for current edition/jurisdiction verification

1. American Concrete Institute — ACI 318 Building Code portal / ACI CODE-318-25 catalogue entry: https://www.concrete.org/store/productdetail.aspx?ItemID=318U25
2. Bangladesh Gazette / BNBC 2020 notification and code text: the official gazette copy should be checked for applicable adoption, amendments and project authority requirements.

Always check current errata and the project’s adopted code edition before engineering use.
