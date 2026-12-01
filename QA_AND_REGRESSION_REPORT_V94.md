# TERRAVEX v94 — QA & Regression Report

## Scope
Code-level verification for the patch-only AI Engineering Copilot and Autonomous Workflow. The Copilot delegates calculations to installed v91/v92/v93 modules; this release does not add a numerical solver.

## Executed tests

| Test | Result | Evidence |
|---|---|---|
| Copilot parser/readiness/manifest/CSV tests | PASS | 10/10 deterministic tests in `test-ai-engineering-copilot-v94.cjs` |
| Orchestrator mock integration | PASS | Structural solver, clash, v93 refresh, monitor refresh and four file downloads verified in `test-v94-orchestrator-harness.cjs` |
| Installer marker/idempotence simulation | PASS | `test-installer-markers-v94.cjs` |
| Copilot JavaScript syntax | PASS | `node --check engineering-ai-copilot-v94.js` |
| CSS brace balance | PASS | Matching opening/closing brace count |
| ZIP integrity | PASS | `ZipFile.testzip()` returned no corrupt entry |
| SHA-256 manifest | PASS | `sha256sum -c SHA256SUMS_V94.txt` |
| PowerShell runtime execution | NOT VERIFIED | PowerShell is not installed in the build environment; installer markers were tested statically and by simulation. |
| Real browser visual interaction | NOT VERIFIED | No Chromium/Playwright browser executable was available in the build environment. |
| GitHub Pages deployment | NOT VERIFIED | No repository deployment was performed. |

## Mock workflow case
A mocked integrated project was supplied with one complete v92 frame, two current v90 solids, a v91 clash result, and v93 construction snapshot. The workflow mock verified:
- v92 solver API called and one result set returned.
- v91 clash API called and one issue candidate returned.
- v93 construction data refreshed.
- Independent 3D monitor refresh API invoked.
- Four downloads created: HTML report, JSON project pack, BOQ CSV and BBS CSV.

This is a mock API integration test. It does not establish the correctness of the installed v91/v92/v93 calculations or real browser behavior.

## Command and safety behavior
- Supported commands in English and Bangla route to explicit local actions.
- Unknown requests are not automatically mapped to an action.
- CAD deletion/modification, approval/certification and construction-release requests are blocked.
- Structural solver requires at least two nodes, one member, positive E/A/I values for all members, a restrained support node and at least one load combination; v92 remains responsible for actual stability/numerical checks.
- Clash screening requires at least two current v90 solids and delegates to v91.
- Missing modules or prerequisites cause a step to be skipped/blocked with a reason, not marked complete.

## Known limitations
1. The Copilot is deterministic and rule-based. No hosted LLM, generative AI service or external API is connected.
2. The command vocabulary is limited. Ambiguous requests require rephrasing or direct use of the existing specialist panel.
3. The full workflow calls the installed first-order 2D v92 solver, bounded v91 clash screen and v93 construction documentation APIs; it does not perform additional engineering calculations itself.
4. It does not modify CAD geometry, delete solids, change supports, alter loads, generate reinforcement design, or issue approvals.
5. Reports/CSV/JSON are separate downloads, not a ZIP archive.
6. Conversation/workflow state is held in browser memory for the current session; no backend persistence is added.
7. Browser visual and real GitHub Pages deployment tests remain pending.

## Release decision
**Code-level unit and mocked integration QA: PASS. Real browser/Windows installer/GitHub Pages acceptance: PENDING.** Install on a backed-up v93 repository and run the first acceptance workflow in `START_HERE_V94.md` before relying on it in a live project.
