# TERRAVEX APEX v71 — Devil's Advocate QA Report

**Release:** Shared Engineering Solver Core v71.0.0  
**Baseline:** Cumulative v70 Engineering Project Workspace project (which already incorporates the prior v69.5 reinforcement workflow)  
**Release type:** Additive upgrade patch; not a complete application package.

## Summary

The release introduces an event-driven shared solver orchestrator and a dedicated local calculation Worker. It adds bounded calculation kernels, connects the existing representative 2D frame solver and existing Engineering Studio workflow, records recent job metadata/results locally, marks results stale when inputs change, and defines an optional separately hosted JSON solver-service adapter.

It does **not** add or install a complete 3D structural FEM suite, automatic RCC/steel design engine, geotechnical solver, MEP/Fire solver, BIM clash engine, CFD solver or 24/7 background server.

## Verification results

| Check | Result |
|---|---:|
| Local Worker test assertions | 36 PASS |
| Solver Core integration assertions | 14 PASS |
| Existing project regression suites | 11/11 PASS |
| JavaScript syntax checks (project static QA) | 32 files, 0 errors |
| CSS parsing (project static QA) | 25 stylesheets, 0 parse errors |
| HTML IDs | 1,738; 0 duplicates |
| Local HTML asset references | 0 missing |
| Service Worker shell list | 64 local assets; 0 missing |
| PWA cache / runtime diagnostics parity | PASS |
| ZIP CRC / archive integrity | PASS |

The 11 existing regression suites run were: Architecture Form Studio, Engineering Depth System, Engineering Layout Intelligence, Engineering Project Workspace, Styled DXF Export, PWA Omnibox, RF Interference Intelligence, Space Communications Relay, Space Environment, Earth Traffic Monitor and Voice Mail service.

Three existing root regression scripts were updated only to expect the deliberate v71 cache/version bump: `test-engineering-layout-intelligence.cjs`, `test-pwa-omnibox.cjs` and `test-earth-traffic-monitor.cjs`.

## Devil's Advocate tests added

- Known-result checks for rectangular/circular/hollow section properties.
- Closed-form simply-supported and cantilever beam/UDL responses.
- Laminar and turbulent pipe friction; transitional Reynolds regime is blocked.
- Layered 1D heat conduction.
- Reinforcement mass take-off is blocked unless each schedule row is marked engineer-approved.
- DXF metadata audit rejects missing/invalid extents and reports missing units / unsupported entity conditions.
- Worker output is marked STALE if project inputs change during a job.
- Orchestrated project analysis remains STALE if inputs change during its run.
- Previous-session results are marked `HISTORICAL_REQUIRES_REVALIDATION` after reload.
- The orchestration in-flight lock is released when no asynchronous solver task is available.
- Local job records are stored in browser localStorage, and every result remains release-blocked pending independent engineer review.

## Legacy audit-script note

The repository's older `run-static-qa.py` includes historical assertions hard-coded for several earlier v45/v46/v50 cache versions, old page/module names and pre-v70 capabilities. On the v70 baseline it reported 19 historical expectation errors; after this v71 release and cache parity correction it reports 18. Its PWA cache/runtime parity check now passes, and the targeted current regression suites above pass. The remaining historical assertions are not represented as v71 test failures or as new v71 regressions.

## Not performed / not claimed

- No live GitHub Pages deployment was performed.
- A full real-browser visual acceptance test could not be completed in this build session.
- No native AutoCAD/BricsCAD/DWG interoperability test was performed.
- No external solver endpoint was connected or executed.
- No engineering benchmark suite against an independently validated production solver was run.
- No project-specific code compliance or construction release was produced.

## Engineering release rule

The local kernels return bounded mathematical results only. Existing app-integrated results remain scoped by their existing documented limitations. All records use `RELEASE_BLOCKED_PENDING_ENGINEER_REVIEW`. A completed kernel calculation is not equivalent to a code-compliant member design, independent checking or `ISSUED FOR CONSTRUCTION` approval.
