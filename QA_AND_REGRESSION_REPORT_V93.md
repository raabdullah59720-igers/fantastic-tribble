# TERRAVEX v93 — QA & Regression Report

## Release scope
v93 adds a browser-local BOQ/BBS/construction-documentation module that reads the existing v92 structural model/results APIs. It does not replace or modify the v92 solver. The installer adds two v93 assets and updates only `index.html` and `sw.js` after validating v92 markers.

## Executed test results

| Check | Result | Evidence |
|---|---|---|
| v93 JavaScript syntax | PASS | `node --check engineering-boq-bbs-construction-docs-v93.js` |
| BOQ/BBS/Report unit tests | PASS | 15/15 deterministic tests in `test-boq-bbs-construction-docs-v93.cjs` |
| v92 / v93 integration | PASS | `test-v92-integration-v93.cjs` derives take-off from v92 `defaultDemo()` and confirms analysis summary appears in the v93 report. |
| v92 structural solver regression | PASS | 17/17 tests in the v92 `test-structural-analysis-engine-v92.cjs` suite. |
| Installer markers and idempotence simulation | PASS | `test-installer-markers-v93.cjs` verifies prerequisite markers, asset references, service-worker cache transition and duplicate-reference avoidance. |
| Browser module smoke test | PASS | Playwright/Chromium test using a controlled DOM page and the actual v92/v93 JS/CSS modules. |
| Browser console errors | PASS | 0 console errors and 0 page errors in the smoke-test run. |
| BOQ model sync | PASS | v92 6 m member creates 6 m centreline row and 0.06 m³ gross section-envelope proxy for A=10,000 mm². |
| User rate and wastage calculation | PASS | A rate of BDT 125/m on 6 m produced BDT 750.00; other unpriced row remained excluded from subtotal. |
| BBS calculation | PASS | 4 bars × 6,000 mm at 16 mm diameter and 7,850 kg/m³ yielded 24.000 m and 37.880 kg theoretical mass. |
| Document register and method statement | PASS | Browser test added a drawing record and method-statement content; both appeared in HTML report. |
| ITP checklist | PASS | A checked ITP item and its evidence note appeared in JSON export. |
| HTML / JSON / CSV exports | PASS | Browser test downloaded HTML report, project JSON, BOQ CSV and BBS CSV. HTML output included load combination, 45.0000 kN·m benchmark moment, added document and method-statement text. |
| ZIP archive integrity | PASS | Final patch ZIP passed `ZipFile.testzip()`; extracted payload checksums verified after packaging. |
| Windows PowerShell installer execution | NOT VERIFIED | PowerShell is not installed in the build environment. Installer was statically inspected and its markers/reference transition were simulated in Node. |
| GitHub Pages deployment | NOT VERIFIED | No repository commit or live Pages deployment was performed. |

## Deterministic BOQ/BBS tests covered
1. Frame-member centreline lengths from v92 node geometry.
2. Gross section-envelope volume unit conversion from mm² × m to m³.
3. Missing section area does not produce an invented volume.
4. Missing model returns `INSUFFICIENT_DATA`.
5. Wastage and user-entered unit rate formula.
6. Unpriced BOQ rows excluded from priced subtotal.
7. Negative quantity/rate and excessive wastage rejection.
8. Duplicate BOQ ID rejection.
9. BBS bar length and theoretical mass from diameter/quantity/cut length/density.
10. BBS integer quantity and positive cut-length validation.
11. Duplicate BBS mark rejection.
12. CSV formula-injection text escaping.
13. HTML report includes BOQ, BBS, document register, method statement and ITP.
14. Report user text is HTML escaped.
15. Exported data includes geometry/engineering limitations.

## Quantity basis and limitations
- v93 auto-imports v92 member centreline length and gross section-envelope volume only.
- Gross section-envelope volume is a geometric proxy from user-entered `A_mm²` and member centreline length. It is not automatically classified as concrete, steel, masonry, excavation or another material; it has no joint-overlap/cut-out deductions.
- Unit rates and wastage values are user supplied. No current market-rate source is connected.
- Reinforcement BBS entries are manual. The engine does not generate reinforcement design, spacing, hook/bend geometry, lap/anchorage lengths or a code-compliant bar schedule.
- The theoretical mass formula uses a user-editable density (default 7850 kg/m³).
- Method statement fields and ITP states are user-maintained records, not professional approvals, signatures or verified site inspections.
- The module stores active BOQ/BBS/document data in the browser session. Export JSON/CSV/report files to preserve it; no remote database persistence is implemented.
- v92 analysis summaries remain subject to the v92 linear-elastic 2D frame solver limits.

## Release assessment
**Module implementation and controlled browser smoke test: PASS.** **Windows installer execution and GitHub Pages deployment: PENDING.** Apply to a backup/branch after v92 is installed, run the acceptance workflow in `START_HERE_V93.md`, and have quantities, rates, BBS inputs, method statement and ITP evidence independently reviewed before project use.
