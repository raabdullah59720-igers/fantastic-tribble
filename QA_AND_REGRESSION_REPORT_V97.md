# TERRAVEX v97 — QA & Regression Report

## Test summary

| Test | Result |
|---|---|
| Steel design formula / scope tests | PASS — 21/21 |
| v97 panel mount + v92/v96 integration harness | PASS |
| Per-code/per-member settings isolation | PASS |
| Installer marker + idempotence simulation | PASS |
| Actual v92 → v96 → v97 module integration | PASS |
| JavaScript syntax checks | PASS |
| Patch archive integrity and checksums | PASS (recorded at packaging) |
| Windows PowerShell runtime execution | NOT VERIFIED — PowerShell is not available in this execution environment |
| Live GitHub Pages deployment | NOT VERIFIED |
| Real project design acceptance by licensed engineer | NOT PERFORMED |

## Actual v92 → v96 → v97 integration fixture

An actual integration script loaded the v92 solver and v96 material/section module, assigned a test W-section record to a member, ran the v92 frame solver and passed the resulting demand data through v97.

Illustrative model output:
- Axial compression demand: approximately 100 kN.
- Maximum bending demand: approximately 300 kN·m.
- Maximum shear demand: approximately 50 kN.

AISC limited branch outputs in this fixture:
- E3 compression utilization: approximately 0.2554 — PASS.
- F2 major-axis flexure utilization: approximately 0.6006 — PASS.
- G2.1(a) web shear utilization: approximately 0.0502 — PASS.
- H1 compression + major-axis flexure interaction utilization: approximately 0.7893 — PASS.

The fixture's AISC summary was `ALL_IMPLEMENTED_CHECKS_PASS`. This means only those four branches passed for the synthetic test inputs and confirmations. It is not a full code check, project design recommendation or construction certificate.

The corresponding EC3 fixture produced PASS on the selected buckling, bending and supplied-area shear branches, while the combined axial-force/bending interaction remained `NOT_CHECKED`; the overall result was therefore `INCOMPLETE_NOT_ALL_CHECKS_VERIFIED`.

## Deterministic tests covered

1. v92 load-combination member demand extraction and axial sign convention.
2. AISC D2 gross-section yielding, LRFD.
3. AISC D2 effective net-section rupture using Ae and Fu.
4. AISC E3 flexural buckling about both principal axes.
5. E3 prerequisite gate for non-slender doubly-symmetric I-shaped members.
6. AISC F2 compact braced major-axis yielding branch for Lb ≤ Lp.
7. F2 refusal to calculate unsupported LTB branch when Lb > Lp.
8. AISC G2.1(a) rolled I-web shear.
9. G2 branch refusal outside the specified h/tw limit.
10. AISC H1 interaction calculation.
11. AISC ASD Ω factors.
12. Required flange/web Fy input blocking.
13. EC3 gross/net tension and section-class bending.
14. EC3 buckling reduction factor χ about both axes.
15. Required National Annex partial factors / curve inputs.
16. Class 4 refusal without effective-area implementation.
17. EC3 shear using user-supplied Av only.
18. Overall PASS withheld where an applicable check is not implemented.
19. HTML report includes scope/release limitations.
20. AISC missing Ae/Fu creates an explicit INPUT_REQUIRED net-rupture check and prevents overall PASS.
21. EC3 missing Anet/Fu creates an explicit INPUT_REQUIRED net-fracture check and prevents overall PASS.

## Important engineering boundaries

- v92 is a 2D linear-elastic Euler–Bernoulli frame solver. v97 checks only extracted member demands and does not add 3D FEM, geometric nonlinearity, second-order analysis or solver imperfection modelling.
- v92 reports member-level maximum moment and shear envelopes per combination. H1 uses per-combination axial force and that member's moment envelope; it is not a section-by-section concurrent force interaction extraction.
- User must enter design Fy/Fu from the applicable product standard, thickness range and material certificate. v96 material Fy is displayed as reference only, not auto-applied.
- The selected section's catalogue properties must be verified by the user. The included W21X44 record in v96 is a reference record requiring verification before engineering use.
- AISC branches are deliberately restricted. In particular, E3 omits torsional/flexural-torsional buckling and slender element provisions; F2 only calculates the compact, braced yielding branch where Lb ≤ Lp; G2.1(a) only applies to the named rolled I-shape web slenderness branch; H1 is only compression + major-axis bending.
- EC3 uses the first-generation EN 1993-1-1:2005+A1:2014 profile and user-supplied National Annex parameters. The European Commission JRC reports the second-generation Eurocodes were made available to National Standards Bodies by March 2026, with publication date 30 September 2027 and withdrawal date 30 March 2028. National transition/adoption and the applicable National Annex must be checked before use. The first-generation profile in v97 must not be assumed to be the current legally adopted standard in every country.
- No BNBC-specific steel member verification is implemented.
- The module is not an AI/LLM service and does not certify or approve a design.

## Standards and reference basis checked on 2 December 2026

- AISC official revisions and errata page lists ANSI/AISC 360-22 errata issued January 2025 and September 2026: https://www.aisc.org/aisc/publications/revisions-and-errata/
- AISC announced a new AISC 360 draft for public review on 11 September 2026 and expected the next edition to be finalized/available in the first half of 2027. Thus v97 identifies its profile as AISC 360-22 and requires confirmation of applicable current errata; it does not claim to implement an unpublished future edition: https://www.aisc.org/news/drafts-of-aisc-360-and-aisc-341-now-available-for-public-review/
- JRC second-generation Eurocode transition timeline: https://eurocodes.jrc.ec.europa.eu/second-generation-eurocodes
- AISC D2/E3/F2/G2/H1 formula branches are scoped to AISC 360-22. Verify the full specification, current errata and project requirements before use.
- EC3 clause references in this implementation: EN 1993-1-1:2005+A1:2014 clauses 6.2.3, 6.2.5, 6.2.6 and 6.3.1. The exact National Annex and applicable national implementation must be selected by the engineer.

## Release decision

**Code-level and synthetic module integration QA: PASS.**

**Windows PowerShell installer execution, live browser deployment, GitHub Pages acceptance, and real-project engineering review: NOT VERIFIED / NOT PERFORMED.**
