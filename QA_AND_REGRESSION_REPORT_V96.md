# TERRAVEX v96 — QA & Regression Report

## Test scope
The v96 material/section module was checked with deterministic Node tests, a mocked panel-mount integration harness that exercises the actual v92 member-assignment form and solver trigger, and static installer marker/idempotence tests.

## Executed results

| Check | Result | Evidence |
|---|---|---|
| v96 JavaScript syntax | PASS | `node --check engineering-material-section-intelligence-v96.js` |
| v96 CSS brace balance | PASS | Opening/closing brace count checked |
| Material & section calculations / import tests | PASS | 32/32 in `test-material-section-intelligence-v96.cjs` |
| Panel mount / v92 integration | PASS | `test-v96-panel-mount.cjs` |
| Mock v92 member assignment, solver trigger and undo | PASS | Confirmed model properties update, solver button click and prior-value restoration |
| Actual v92 member field assignment in mock DOM | PASS | E, A, I, depth updated and v92 run button clicked |
| Assignment undo in mock DOM | PASS | Previous member values restored; assignment ledger cleared |
| Cost input validation | PASS | Valid rate accepted; negative rate blocked |
| v96 installer markers / idempotence | PASS | `test-installer-markers-v96.cjs` |
| Built-in steel-grade table completeness check | PASS | 12 grade rows, S235–S700 |
| Missing S650/S700 40–80 mm values | PASS | Remain null / unavailable, not guessed |
| AISC W21X44 record warning marker | PASS | `REFERENCE_RECORD_VERIFY_BEFORE_USE` asserted |
| Catalogue/record source provenance links | PASS | Official AISC landing page and separate record cross-check reference asserted |
| Elastic constants provenance on all built-in material rows | PASS | EN 1993-1-1:2022 §5.2.5 note kept separate from density reference |
| PowerShell runtime execution | NOT VERIFIED | PowerShell is not available in this build environment; installer marker simulation was run instead |
| Real-browser visual acceptance | NOT VERIFIED | Mock DOM integration passed; no live browser visual test performed |
| GitHub Pages deployment | NOT VERIFIED | No remote repository deployment performed |

## Data-source and record-quality checks

- AISC's official Shapes Database v16.0 page confirms that the database is an Excel workbook consistent with the AISC Steel Construction Manual, 16th Edition, and contains both U.S. customary and metric units. The complete workbook is not redistributed in this patch.
- Only one AISC section record (`W21X44`) is bundled. Its customary values were cross-checked against public AISC v16.0 record listings and converted to SI using standard inch/foot/pound conversion factors. It is explicitly marked `REFERENCE_RECORD_VERIFY_BEFORE_USE`; verify the record against AISC's official workbook before project use.
- Twelve Table 5.1 grade entries from EN 1993-1-1:2022 are included: S235, S275, S355, S420, S460, S500, S550, S600, S620, S650, S690 and S700. For S650 and S700, the 40–80 mm band is unavailable in Table 5.1 and is stored as null. Values are nominal reference data, not a substitute for product certificates, delivery conditions, National Annex or project specification.
- Reference material constants include E = 210 GPa, G ≈ 81 GPa, ν = 0.3, α = 12×10⁻⁶ K⁻¹ and density = 7,850 kg/m³. The module records the source note for elastic constants separately from the density reference.

## Structural integration boundary

The v96 module assigns only these properties to v92 members:
- `E_GPa`
- `A_mm2`
- selected-axis `I_mm4`
- `depth_mm`

`fy` and `fu` remain in the v96 material library and assignment ledger. The v92 solver does not use those values to perform steel resistance, buckling, lateral-torsional buckling, connection, fatigue, fire or code-compliance checks. The v96 section/property comparison is not a section substitution approval.

## Cost-preview boundary

The mass/cost preview applies the currently selected section mass per metre to the selected member length(s) and a user-supplied BDT/metric-tonne rate. It is a single-section scenario preview. It does not aggregate mixed section assignments and excludes connections, bolts, plates, welds, fabrication, coating, cutting waste, transport, taxes and supplier verification.

## Known limitations

1. Complete AISC catalogue import is not bundled; a metric CSV or JSON catalogue must be prepared from a verified source. Direct XLSX parsing is not implemented.
2. The bundled AISC catalogue has only one record.
3. User-imported records are labelled user-supplied/unverified unless a verification state is included; the app does not certify imported data.
4. Material strengths are thickness-banded references. Missing bands and thicknesses above 80 mm return unavailable.
5. v92 is a 2D linear-elastic frame solver; v96 does not make it a full steel design or code-check solver.
6. The idealized I-section builder omits rolled fillets, residual stresses, manufacturing tolerances and product-specific geometrical effects.
7. Local catalogue/assignment persistence uses browser localStorage; there is no cross-device cloud synchronization.

## Release decision
**Code-level and mocked integration checks: PASS.** Windows PowerShell execution, real browser visual acceptance and GitHub Pages deployment remain pending. Verify the installed patch on a backed-up repository with a non-production test frame before applying section properties to a real project.
