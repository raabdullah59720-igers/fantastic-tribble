# TERRAVEX v100 — QA & Regression Report

## Executed test results

| Check | Result | Detail |
|---|---|---|
| v100 JavaScript syntax | PASS | `node --check` |
| Core logic tests | PASS | 19/19 deterministic tests |
| Panel integration harness | PASS | Mock DOM and v90–v99 module APIs; load transfer, stale guard, revision comparison and report schema |
| Installer marker tests | PASS | 18 prerequisite markers; index/SW insertion idempotence simulation |
| CSS structure | PASS | Curly-brace balance and no missing local stylesheet reference in the patch manifest checks |
| ZIP integrity | PASS | `ZipFile.testzip()` |
| SHA-256 manifest | PASS | Recomputed in a clean extracted patch folder |
| PowerShell runtime execution | NOT VERIFIED | PowerShell executable was not available in this environment |
| Real browser visual acceptance | NOT VERIFIED | The v100 integration harness uses a mocked DOM; it is not a full browser interaction test |
| GitHub Pages deployment | NOT VERIFIED | No repository commit/deployment was performed |

## Core test coverage (19/19)

1. Positive v92 vertical reaction maps to positive foundation compression.
2. Horizontal reaction is sign-reversed and explicitly mapped to footing B.
3. Horizontal reaction can instead be mapped to footing L.
4. Negative vertical reaction maps to uplift.
5. Free/unrestrained nodes are rejected.
6. Missing support nodes are rejected.
7. Missing/stale load combinations are rejected.
8. Serviceability suitability requires explicit user confirmation.
9. Traceable load reference is mandatory.
10. Plan-axis mapping must be explicit.
11. Zero vertical reaction cannot be transferred as footing axial input.
12. Non-finite reaction values are rejected.
13. Transfer freshness invalidates after structural model changes.
14. Structural change impact graph identifies downstream modules.
15. Revision comparison detects changed module fingerprints.
16. Revision comparison detects no change when fingerprints match.
17. Fingerprint output is stable across object key ordering.
18. Unified report preserves module status and a non-construction release boundary.
19. CSV export prefixes formula-like cell content to mitigate spreadsheet formula injection.

## Panel integration harness

The harness mounts the v100 panel against mocked v90–v99 APIs and verifies:

- 11 discipline/module records are collected.
- v92 support node and selected combination are read.
- A test reaction maps to v99 `N`, `Uplift`, and selected `Hx` / `Hy` fields.
- The source load reference is propagated.
- Changing the v92 model after preview causes the transfer to be blocked as stale.
- Revision comparison identifies the structural module as changed and lists affected downstream dependencies.
- Unified report schema and stored transfer record are generated.

The mocked harness checks API integration logic; it does not prove live browser behavior or the accuracy of every discipline module.

## Installer marker / idempotence harness

The test checks the required v92–v99 file and marker strings, the v99 Workbench host, the v99 cache/prefetch entries, v100 index and service-worker references, backup marker and write ordering. It simulates installer string transforms twice and confirms the references and cache entries are inserted only once. This is a static transformation simulation, not execution of the PowerShell script in Windows PowerShell.

## Engineering limitations / interpretation

- v100 is a **module evidence aggregator**, not a unified simultaneous FEM/BIM/soil-structure solver.
- Module snapshots and their fingerprints are only as complete as the APIs exposed by their source modules. The fingerprint is a non-cryptographic change indicator, not an immutable audit signature.
- The revision impact graph is advisory. It does not automatically rerun dependent analyses or certify downstream results.
- The v92 solver is a first-order linear-elastic 2D planar frame model. v100 transfers a single restrained support reaction for one selected result combination only.
- v100 requires the user to affirm that the selected combination is appropriate for serviceability/allowable bearing. v92 does not automatically classify load combinations as SLS or ULS.
- v92 positive `Ry` is the upward support reaction; v100 maps it to positive footing compression `N`. Negative `Ry` is mapped to uplift.
- v100 maps `−Rx` to one user-selected footing plan axis. The other horizontal component is not derived.
- v92 planar `Mz` is retained for reference but not mapped into v99 `Mx/My`; the rotational degrees of freedom and axis semantics are not equivalent.
- No multiple-support aggregation, tributary-area interpretation, load-factor reconciliation, soil-data inference, footing design approval or automatic v99 re-analysis is performed.
- Steel v97, RCC v98, Foundation v99, BOQ/BBS v93 and other module checks retain their own limitations. PASS in one module is not approval of the total project.
- Independent engineering review is required before design or construction use.

## Release decision

**Patch-level logic and mocked integration QA: PASS.**
**Windows installer execution, live browser acceptance and GitHub Pages deployment: PENDING / NOT VERIFIED.**
