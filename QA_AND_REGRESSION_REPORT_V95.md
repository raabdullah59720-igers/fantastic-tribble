# TERRAVEX v95 — QA & Regression Report

## Scope
Code-level verification of the patch-only v95 Design Intelligence & Automated Engineering Optimization module. Numerical analysis delegates to the actual installed v92 `analyze()` function. The patch does not add or replace the v92 numerical solver.

## Executed tests

| Test | Result | Evidence |
|---|---|---|
| Design intelligence / optimization unit tests | PASS | 19/19 deterministic tests in `test-design-intelligence-optimization-v95.cjs`, using the actual v92 solver module. |
| Panel mount / baseline / sweep integration | PASS | Fake-DOM mount harness called the actual v92 solver, rendered baseline and seven sweep candidates, and checked criteria-change invalidation. |
| Installer marker / idempotence simulation | PASS | `test-installer-markers-v95.cjs` verified v94 prerequisites, cache transition and no duplicate v95 references after a second simulated install. |
| v95 JavaScript syntax | PASS | `node --check engineering-design-optimization-v95.js`. |
| CSS delimiter balance | PASS | Matching opening/closing braces in the v95 stylesheet. |
| HTML template IDs | PASS | Panel markup IDs checked for uniqueness within the template. |
| HTML escaping / CSV formula safety | PASS | Unit tests cover user-controlled project text escaping and spreadsheet formula prefix neutralization. |
| PowerShell runtime execution | NOT VERIFIED | PowerShell is not available in this build runtime. Installer logic was checked statically and with marker/idempotence simulation. |
| Real browser visual interaction | NOT VERIFIED | The integration harness uses a mocked document/canvas host; it is not a real Chrome/Firefox visual acceptance test. |
| GitHub Pages deployment | NOT VERIFIED | No repository deployment was performed. |

## Actual v92 solver reference case
The v95 tests use the v92 bundled simply supported beam reference model (6 m span, 10 kN/m D-case UDL, E = 200 GPa, A = 10,000 mm², I = 8,000,000 mm⁴, depth = 300 mm). The user-screening values in this test are L/360 and 250 MPa; these are **test inputs only**, not universal design requirements.

- Baseline worst combination: peak member deflection about 126.563 mm; elastic stress about 1,012.500 MPa; 6 m / 360 = 16.667 mm deflection screen.
- Seven discrete geometric section scales were evaluated between 0.75 and 2.50.
- The lowest tested candidate meeting both user criteria and solver equilibrium tolerance was scale 1.9167 (A × 3.6736, I × 13.4954, depth × 1.9167).
- At that candidate, governing member deflection was about 9.378 mm (utilization 0.563), peak elastic stress about 143.799 MPa (utilization 0.575), and gross section-volume proxy about 0.22042 m³.
- Three of the seven candidates met the two user-entered criteria; four did not.

This is a reproducible software test on an illustrative reference model. It is not a recommended beam section or real project design result.

## Functional checks covered
- v92 model health/readiness validation and missing input detection.
- Independent clone of source model; baseline model remains unchanged during scenarios.
- Independent A, I, section depth, E and load multiplier factors in alternative scenarios.
- Governing member deflection utilization evaluated per member span, not against one unrelated global span.
- Peak elastic stress, moment, shear and separate dimensional equilibrium residuals.
- Bounded discrete optimizer with a maximum of 9 candidates and model size limit of 12 nodes / 12 members.
- Lowest-volume-proxy selection among feasible tested candidates only.
- No feasible candidate reporting when the tested search interval does not satisfy both criteria.
- Model fingerprint change invalidation and criteria-change invalidation.
- Risk register, recommendations, HTML report generation and CSV formula-injection mitigation.
- Asynchronous candidate loop yields between solver runs and reports progress.

## Known limitations / Devil's Advocate review
1. **Not open-ended AI.** v95 is deterministic local analysis/optimization. No ChatGPT/LLM or hosted inference API is connected.
2. **v92 solver boundary.** Results use v92's first-order, small-displacement, linear-elastic Euler–Bernoulli 2D frame FEM. It is not a 3D, nonlinear, P-Delta or code-compliance design engine.
3. **Geometric similarity assumption.** The optimizer scales A × s², I × s⁴ and depth × s. This may not correspond to any actual rolled/formed/built-up section, and does not update a section catalogue identifier.
4. **User criteria.** The user must enter allowable elastic stress and a deflection ratio. These thresholds are screens, not a substitute for applicable code provisions, load factors, material strengths or serviceability criteria.
5. **Objective.** The objective is gross section-area × member length volume proxy. It is not material-specific BOQ, cost, embodied carbon, supply availability or lifecycle optimization.
6. **Discrete search.** The optimizer evaluates only the candidate scales in the selected interval. The selected candidate is the lowest proxy among the feasible tested candidates, not a proven global optimum.
7. **Model size cap.** The automated sweep is restricted to 12 nodes, 12 members and at most 9 candidates to bound browser calculation cost. Individual v92 analysis keeps its existing larger limits.
8. **No automatic application.** Scenarios are analyzed on cloned models; no candidate is written back to the v92 baseline model. The user must independently update and verify the selected section properties if proceeding.
9. **No reinforcement design.** v93 BBS remains user-entered and is not automatically regenerated from v95 scenario sections.
10. **No approval.** The report and candidate status do not approve/certify construction or replace an independent qualified engineering review.

## Release decision
**Unit, real-v92 numerical, mocked panel integration and installer-marker QA: PASS. Real browser visual acceptance, Windows PowerShell execution and GitHub Pages deployment: PENDING.** Install on a backed-up v94 repository and perform the acceptance steps in `START_HERE_V95.md` before relying on the module in a project workflow.
