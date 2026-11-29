# TERRAVEX v74.0 — Engineering Automation Orchestrator

## Release scope
Additive shared automation for Engineering Studio and Engineering Project Workspace, targeting the v73.1 cumulative baseline.

### Engineering Studio automation
- Runs after Section 01 Calculate & Render and after the design-catalog selection/generation event.
- Checks site polygon vertex count/self-intersection, polygon-area arithmetic, storey count, floor-height input bounds, total-height arithmetic, footprint/plot relationship, coverage range, GFA arithmetic, FAR arithmetic and perimeter availability.
- Flags auto-assumed or merely user-entered (not survey-certified) dimensions, missing/unverified site coordinates and datum, incomplete code basis, geotechnical, structural, reinforcement, MEP/fire, BOQ, fire/egress/accessibility and energy analysis requirements.
- Adds layout warnings and selected-catalog schematic disclaimers.
- Produces an annotated 2D review plan and a conceptual 3D massing review, plus separate DXF/SVG/HTML/JSON outputs.
- Automatically launches only the pre-existing eligible Solver Core workflow after calculation/design selection, with duplicate-run suppression per model fingerprint.

### Engineering Project Workspace automation
- Tracks source-file evidence against seven discipline work packages.
- Displays required inputs and evidence-presence status without treating filenames/category matches as validation.
- Exports a delivery-gap HTML report and readiness JSON.
- Provides actions to run existing Workspace audit and available Solver Core workflow.

## QA results
- New orchestrator unit/static assertions: **33/33 PASS**.
- Existing regression programs: **13 PASS** (Architecture/Mansion; Engineering Companion; Layout Intelligence; Styled DXF; Earth Traffic; PWA; Relay server; RF; Space Comms; Space Environment; Voice Mail; Connectivity; VPN bridge).
- Engineering Companion arithmetic regression: 32 assertions PASS.
- Floor-plan/layout suite: 416 assertions PASS.
- Styled R12 DXF suite: 20 assertions PASS.
- Earth Traffic suite: 25 assertions PASS.
- PWA suite: 9 core + 9 satellite integration/bootstrap checks PASS.
- Relay server: 14 groups PASS.
- RF: 5/5 PASS.
- Space Comms: 21 assertions PASS.
- Space Environment: 11 assertions PASS.
- Connectivity: 6 assertions PASS.
- VPN bridge: 11/11 PASS.
- JavaScript/CJS syntax: all project JS/CJS files passed `node --check` (see release audit for count).
- CSS parse: 28 files, zero parse errors.
- HTML: 1,756 IDs, zero duplicates; zero missing local references.
- Service worker: 77 required assets, zero missing.
- New assets included in SW required shell and Advanced Workbench's PWA refresh/cache-health list.
- ZIP integrity/CRC checked after packaging.

## Devil's Advocate findings and mitigations
1. **No semantic members in a concept massing:** flags stay project-level and explicitly not member-localized.
2. **Assumed vs surveyed dimensions:** flagged; no survey claim is made.
3. **Units / geospatial reference:** model uses internal metre geometry, but source CRS/datum and survey control remain external evidence requirements.
4. **No full 3D FEM / RCC / steel / MEP / geotechnical solvers:** these remain BLOCKED; no fabricated member forces, rebar sizes, soil capacities, MEP sizes or structural safety factors are supplied.
5. **PWA cache compatibility:** cache bumped to v74; both new orchestrator assets added to service-worker cache and PWA refresh verification; three version-sensitive test expectations updated.
6. **DXF compatibility:** review annotations are ASCII-safe R12 TEXT entities on the NOTES layer and are appended to a separate review-copy.
7. **Original source preservation:** original DXF/design files are not modified; annotations are generated as separate derivatives.
8. **Stale data:** audit fingerprint includes geometry, model parameters, layout, geolocation values, assumptions and selected design identifiers; solver results remain subject to the existing Solver Core's stale/revision controls.

## Limitations
- No full structural, geotechnical, RCC/steel, MEP/fire, survey certification, complete BOQ or energy solver is introduced.
- The 3D preview is concept massing/extrusion from the existing model, not a structural BIM solid.
- Issues are not located on individual members unless the source model contains verified semantic member coordinates (not present in the current conceptual Section 01 model).
- Native AutoCAD/BricsCAD manual open/save/print, real hosted GitHub deployment and target-device PWA checks were not performed in this container. Browser launch attempt did not complete within the available environment timeout.
- Automated test success is not a zero-bug guarantee or construction approval.

## File impact
- Modified existing runtime files: `index.html`, `advanced-workbench.js`, `sw.js`.
- Added runtime files: `engineering-automation-orchestrator.js`, `engineering-automation-orchestrator.css`.
- Updated three regression test scripts for intentional v74 SW cache-name change.
- Added one focused QA test script.
- No existing project file was intentionally deleted.
