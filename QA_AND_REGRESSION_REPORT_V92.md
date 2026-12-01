# TERRAVEX v92 — QA & Regression Report

## Release scope

A bounded 2D, first-order, small-displacement, linear-elastic planar frame solver using Euler–Bernoulli frame elements. The implementation uses 3 degrees of freedom per node (`Ux`, `Uy`, `Rz`), transformed member stiffness matrices, consistent member UDL/interior point-load vectors, support restraints, user-defined D/L/W combinations, support reactions, member end actions, sampled SFD/BMD/displacements and an elastic extreme-fibre stress estimate.

## Executed tests

| Check | Result | Detail |
|---|---|---|
| Solver JavaScript syntax | PASS | `node --check engineering-structural-analysis-engine-v92.js` |
| Unit/regression tests | PASS | 17/17 deterministic tests |
| Browser UI smoke test | PASS | Playwright + Chromium; panel mount/activation, model run, results, edited loads, point loads, HTML/JSON download and mobile layout |
| Browser page errors | PASS | 0 page errors in the smoke test |
| Reference beam reactions | PASS | 30 kN / 30 kN for 10 kN/m UDL on 6 m simply supported beam |
| Reference beam maximum moment | PASS | 45 kN·m at midspan |
| Reference beam deflection | PASS | 105.46875 mm, matching the analytical Euler–Bernoulli reference used by the test |
| Cantilever benchmark | PASS | 10 kN tip load; 10 kN reaction, 60 kN·m fixed-end moment, 0.45 m tip displacement |
| Central point load benchmark | PASS | 5 kN reactions, 15 kN·m maximum moment, 28.125 mm midspan deflection |
| Load-combination scaling | PASS | Linear scaling checked |
| Inclined member transformation | PASS | Global vertical reaction equilibrium checked |
| Global equilibrium residual | PASS | Summed applied loads + reactions in X/Y and global-origin moment are checked against near-zero residual for UDL, member point-load and nodal-load examples |
| Instability handling | PASS | Singular free-free frame rejected with stability message |
| Input validation | PASS | Missing/zero properties, duplicate node IDs, missing connectivity and solver size limits rejected |
| Installer marker/simulation test | PASS | 14 prerequisite/payload/rollback markers checked; idempotent HTML/SW insertion simulated |
| PowerShell installer execution | NOT VERIFIED | PowerShell is not installed in the build environment; installer was not executed on Windows |
| GitHub Pages deployment | NOT VERIFIED | No deployment was performed from this environment |
| Full source-app end-to-end regression | NOT VERIFIED | The browser smoke test ran the new module in a controlled host page, not a deployed full TerraVex instance |

## Reference example (solver verification only)

Preloaded simply supported beam:

- Span: 6 m
- Supports: pin at N1, roller-Y at N2
- UDL: -10 kN/m in member-local Y for case D
- Reference section inputs: `E = 200 GPa`, `A = 10,000 mm²`, `I = 8,000,000 mm⁴`, depth `= 300 mm`
- Combination: `1.0D`

Computed values:

- Reactions: 30 kN at each support
- Maximum bending moment: 45 kN·m at midspan
- Maximum shear magnitude: 30 kN
- Maximum displacement: 0.10546875 m (105.46875 mm)
- Elastic extreme-fibre stress estimate: 843.75 MPa

The demo section properties are deliberately illustrative and the calculated stress is not a design approval or allowable-stress comparison.

## Critical limitations

- Planar 2D frame only; not a 3D frame solver.
- First-order, small-displacement, linear elastic response only.
- Euler–Bernoulli elements; shear deformation is not modeled.
- Four internal FE subdivisions per user member; SFD/BMD/displacement extrema are sampled. The reported maximum may be approximate for arbitrary load locations and member geometry.
- Dense direct solver guardrails: maximum 20 user nodes and 24 members in one run.
- No P–Delta/second-order analysis, material nonlinearity/plasticity, member end releases, springs, thermal loads, support settlement, moving loads, buckling, dynamic response or staged construction.
- No code compliance calculations for BNBC/AISC/ACI/Eurocode or other standards.
- No RCC reinforcement design, steel member/connection checks, foundation/soil design or detailing.
- CAD centreline import requires an explicit unit choice and only supports planar XY path geometry. It creates FREE nodes and zero/unassigned section properties; the user must supply verified supports and properties.
- D/L/W are conventional Dead/Live/W labels; the user must assign each case according to the project. Load combinations are user-defined. The prefilled examples are illustrative, not universal code prescriptions.
- Member UDL and interior point loads are in member-local +Y; nodal actions are in global axes. For a member directed +X, downward member loads use negative values.
- Elastic extreme-fibre stress is a simple axial-plus-bending estimate from user-entered A, I and overall depth; it is not a code design check, interaction equation or resistance check.
- A successful solver run does not mean the model is stable under unmodeled effects, code-compliant, safe or ready for construction.

## Release decision

**Numerical unit tests: PASS. Browser module smoke test: PASS. Installer static/simulated checks: PASS. Windows installer execution, full application regression and GitHub Pages deployment: PENDING.** Use the module for controlled preliminary analysis only after independent input verification and qualified structural-engineer review.
