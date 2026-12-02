# TERRAVEX v99 — QA & Regression Report

## Release status
**Code-level patch QA: PASS. Live deployment acceptance: PENDING.**

The v99 calculations and panel workflow were tested in deterministic Node.js tests and a mocked DOM/canvas integration harness. The PowerShell installer was inspected with a static marker/idempotence test; it was not executed in Windows PowerShell in this environment. A real GitHub Pages deployment was not performed.

## Executed tests

| Test | Result | Evidence |
|---|---|---|
| Foundation/geotechnical calculation and validation tests | PASS | 34/34 in `test-foundation-geotechnical-v99.cjs` |
| Panel mount / workflow integration harness | PASS | `test-v99-panel-mount-integration.cjs` |
| 2D plan canvas render call | PASS | Mock canvas surface was resized/drawn in integration harness |
| 3D footing block canvas render call | PASS | Mock canvas surface was resized/drawn in integration harness |
| HTML report download action | PASS | Filename asserted in harness |
| JSON project export action | PASS | Filename asserted in harness |
| BOQ CSV export action | PASS | Filename asserted in harness |
| BBS CSV export action | PASS | Filename asserted in harness |
| Installer prerequisite markers | PASS | `test-installer-markers-v99.cjs` |
| Installer index/service-worker insertion idempotence simulation | PASS | Reapplying simulated transform leaves one reference per asset |
| v99 embedded markup IDs | PASS | 71 IDs parsed; no duplicate IDs detected |
| v99 stylesheet integrity | PASS | CSS curly-brace balance verified |
| JavaScript syntax | PASS | `node --check engineering-foundation-geotechnical-v99.js` |
| CSS delimiter balance | PASS | Curly-brace counts balanced |
| HTML ID collision | PASS | All v99 IDs are prefixed `tvxV99`; no repeated v99 IDs detected in markup |
| ZIP integrity and payload checksums | PASS | Final extracted ZIP passed `zipfile.testzip()` and every entry in `SHA256SUMS_V99.txt` verified |
| Windows PowerShell execution | NOT VERIFIED | PowerShell runtime was not available for an actual installer run |
| Live browser visual/interaction testing | NOT VERIFIED | Integration harness uses mocked DOM/canvas rather than a real browser |
| GitHub Pages deployment | NOT VERIFIED | No repository was deployed from this environment |

## Calculation tests covered

1. Centred rectangular footing uniform pressure.
2. Biaxial eccentricity and linear full-contact corner pressure.
3. Middle-third exceedance blocks a full-contact bearing pass.
4. NET allowable pressure subtracts user-entered effective overburden.
5. Uplift effect on net compression and contact pressure.
6. Simplified base-friction sliding screen.
7. User-target overturning factor-of-safety screen.
8. Rejection of non-compressive net resultant.
9. Gross/net overburden inconsistency guard.
10. Rejection of non-finite applied loads.
11. Immediate settlement screen formula.
12. Normally consolidated layer-by-layer 1D consolidation.
13. Rejection of unloading in the NC-only consolidation function.
14. Incomplete status when settlement components are absent.
15. Settlement sum includes only explicit components.
16. User-supplied pile group resistance aggregation.
17. Pile demand exceeding allowable capacity.
18. Whole-integer pile count validation.
19. Gross concrete and excavation volume calculation.
20. Preliminary straight-bar counts/length/mass.
21. Cost estimation includes only entered rates.
22. Integrated footing review incomplete when settlement inputs are missing.
23. User-supplied pile capacity result included when enabled.
24. Report HTML escapes project text and shows not-for-construction boundary.
25. CSV quoting for commas and quotes.
26. CSV formula-injection prefix protection.
27. Partial BBS direction data rejected.
28. Soil profile layer validation and metadata capture.
29. Reversed soil layer depth rejected.
30. Empty soil profile without report reference not registered.
31. Overall review requires a site-investigation reference.
32. Soil layers without a source reference remain unverified.
33. A numerically passing pile group screen does not make the integrated review complete without resistance source reference.
34. Pile resistance source reference retained in the pile result.

## Integration harness output

The panel mount harness reports:
- panel mounted: `true`
- overall status for its explicit illustrative test inputs: `PASS — SCREENING ONLY`
- immediate-settlement screen: `PASS`
- 2D plan monitor rendered: `true`
- 3D footing-block monitor rendered: `true`
- export actions: HTML, JSON, BOQ CSV, BBS CSV.

This harness validates module wiring and call paths using mock DOM/canvas objects. It is not proof of browser rendering fidelity or geotechnical validity.

## Engineering limitations and deliberate non-scope

- No automated bearing-capacity calculation from SPT/CPT, phi, Su or unit weight.
- No complete BNBC 2020, AASHTO, Eurocode or FHWA clause-by-clause code engine.
- The footing pressure model uses a linear full-contact rectangular pressure plane. Partial contact and no-tension redistribution are not solved; bearing is `NOT CHECKED` if middle-third conditions are not satisfied.
- Sliding uses only `mu × net vertical compression`; passive resistance, adhesion, keys, cyclic degradation and liquefaction effects are excluded.
- Overturning is a simplified user-target screen, not a complete stability analysis.
- Immediate settlement uses a user-supplied `Iq`, qnet, width and Es in one simplified elastic expression; it does not determine Iq/Es or compute a layered strain-influence solution.
- Primary consolidation covers normally consolidated 1D loading only; OC/recompression, rate/time effects, drainage and stress distribution are excluded.
- Pile screen aggregates user-entered shaft/toe resistance and group efficiency; it does not derive capacity or check block failure, group settlement, downdrag, uplift, lateral response, cap distribution or installation effects.
- Concrete/excavation quantities are rectangular gross geometry estimates. Reinforcement is straight-bar geometric take-off, not designed reinforcement/BBS with hooks, bends, laps, anchorage or chairs.
- 3D footing preview is a simple illustrative block, not a solid BIM or finite-element model.

## Release decision
**Suitable for controlled functional evaluation after installation; not for issuing construction design or foundation approval.** Complete the small ASCII/project-input acceptance test in `START_HERE_V99.md` and obtain independent geotechnical/structural engineer review before relying on project results.
