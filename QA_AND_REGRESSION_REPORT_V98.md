# TERRAVEX v98 — QA & Regression Report

## Release decision
**Code-level unit and mount-integration QA: PASS.** This patch has not been installed into the user's live repository. Windows PowerShell execution and GitHub Pages deployment remain **NOT VERIFIED**.

## Executed tests

| Test suite | Result | Scope |
|---|---:|---|
| `test-rcc-design-verification-v98.cjs` | **29/29 PASS** | Beam, shear, slab, temperature steel, tied-column P-M, v92 demand mapping, BBS, report and invalid-input tests. |
| `test-v98-panel-mount-integration.cjs` | **PASS** | Mocked `page-aecworkbench` mount; executes beam, column and slab UI API paths; confirms unimplemented BNBC profile blocks. |
| `test-installer-markers-v98.cjs` | **PASS** | Checks v97 prerequisite markers, v98 insertion, service-worker cache entry, idempotence and missing-prerequisite refusal. |
| JavaScript syntax | **PASS** | v98 calculation module and test scripts pass `node --check`. |
| CSS structural checks | **PASS** | Delimiter and reference validation. |
| ZIP integrity / checksums | **PASS** | Final patch archive checked after creation. |

## Calculation checks covered

- ACI tied/non-spiral φ strain transition.
- Beam strain-compatibility neutral-axis equilibrium; reinforcement is not assumed to yield automatically.
- Minimum longitudinal steel expressions.
- Selected one-way beam shear branch and size-effect factor.
- Minimum stirrup status; low-demand exemption remains `NOT CHECKED` rather than automatically approved.
- Tighter stirrup spacing screen and maximum shear-dimension screen.
- One-way slab main bar count and actual spacing; separate perpendicular shrinkage/temperature steel area ratio and maximum spacing screen.
- Separate shrinkage/temperature steel area ratio (0.0018 Ag) and maximum spacing `min(5h, 457.2 mm)`.
- Column two-layer uniaxial P-M strain-compatibility interaction curve, axial compression cap, pure tension screen and 1%-8% reinforcement ratio.
- v92 result sample extraction; axial sign convention check (compression positive / tension negative); beam demand envelope mapping and explicit non-concurrent-extrema warning.
- No silent conversion of v92 member force to a 1 m slab strip.
- Preliminary BBS and report scope/limitation fields.
- NaN/invalid input rejection.

## Important engineering limitations

- ACI 318-19(22) selected branches only; no full ACI code-compliance verification.
- ACI 318-25 and BNBC 2020 are not implemented; the UI blocks them.
- Beam: rectangular singly reinforced; no compression reinforcement, T-beam/flanged section, torsion, full support-region shear/critical-section logic, detailing or serviceability.
- Column: tied rectangular, two opposing bars layers, first-order uniaxial P-M. No slenderness, P-Delta, second order, biaxial action, full bar layout, tie/confinement, joint or seismic checks.
- Slab: one-way strip only. No two-way slab, punching, main flexural bar spacing/detailing, full distribution reinforcement, support continuity, crack/deflection or seismic checks.
- The 2D/3D reinforcement drawings are parametric schematics only, not construction detailing.
- Preliminary BBS omits hooks, bend allowances, anchorage, lap lengths, seismic hoops/crossties and wastage.
- No code approval or construction release is issued.

## Environment limitations

- The PowerShell installer was statically checked and its marker transformation simulated, but `pwsh`/Windows PowerShell was not available for real script execution in this environment.
- A real Chromium browser UI smoke test was attempted, but navigation was blocked by the execution environment (`ERR_BLOCKED_BY_ADMINISTRATOR`). A deterministic mocked panel mount test was run instead.
- GitHub Pages deployment was not performed.

## Recommended acceptance sequence after install

1. Select ACI 318-19(22) only if it is the approved design basis.
2. Run a known rectangular beam benchmark and compare against an independently prepared calculation.
3. Run a tied-column P-M benchmark and inspect the demand point against the interaction curve.
4. Run a 1 m slab strip with separately entered perpendicular temperature bars; test both area and spacing.
5. Select BNBC 2020 and verify that the module blocks calculation rather than showing a false result.
6. Export the calculation report and confirm all inputs, assumptions, statuses and omitted checks are listed.
