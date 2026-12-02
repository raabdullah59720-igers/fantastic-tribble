# TERRAVEX v99 — Upgrade Manifest

## Release
**v99 — Advanced Foundation, Geotechnical & Soil–Structure Interaction Engine**

## Delivery model
Patch-only add-on for a TerraVex repository with the AI Engineering Workbench and versions v90–v98 installed. This archive is not a full application ZIP.

## Included runtime files

| File | Action | Purpose |
|---|---|---|
| `engineering-foundation-geotechnical-v99.js` | ADD | Foundation/geotechnical calculations, evidence registration, separate workspace, 2D/3D previews, reports and exports. |
| `engineering-foundation-geotechnical-v99.css` | ADD | Responsive professional styling for the foundation workspace and monitors. |
| `Install-TerraVex-v99.ps1` | ADD / RUN | Validates v98 prerequisites, creates a backup, installs assets and updates index/service-worker references. |

## QA and documentation files

| File | Purpose |
|---|---|
| `test-foundation-geotechnical-v99.cjs` | 34 deterministic calculation, boundary and data-validation tests. |
| `test-v99-panel-mount-integration.cjs` | Mock DOM/canvas test for workspace mount, review run, 2D/3D draw calls and exports. |
| `test-installer-markers-v99.cjs` | Installer prerequisite marker and idempotent insertion simulation. |
| `START_HERE_V99.md` | Quick-start, prerequisite chain and acceptance example. |
| `INSTALLATION_AND_ROLLBACK_V99.md` | Installer, GitHub Pages and rollback procedure. |
| `QA_AND_REGRESSION_REPORT_V99.md` | Executed test evidence and release limitations. |
| `REFERENCES_V99.md` | BNBC, USACE and FHWA context references. |
| `UPGRADE_MANIFEST_V99.md` | This manifest. |
| `SHA256SUMS_V99.txt` | SHA-256 per payload file, excluding this checksum list and ZIP container. |

## Functional scope

### Shallow / combined footing screening
- Rectangular footing geometry, service vertical resultant, footing/backfill weight, uplift, horizontal loads and base moments.
- Eccentricity and linear full-contact corner pressure.
- Gross/net allowable pressure comparison using user-entered geotechnical allowable pressure and (for net basis) user-entered effective overburden.
- Middle-third screening and explicit `NOT CHECKED` when partial-contact pressure redistribution would be required.
- Simplified base-friction sliding screen.
- Simplified user-target overturning factor-of-safety screen.

### Site investigation / soil register
- Borehole/test-pit ID, groundwater depth, source reference and user-entered soil profile JSON.
- Layer depths, soil type, unit-weight parameters, friction angle, undrained strength, modulus and SPT N60 fields are stored as evidence only.
- Unreferenced profile data remains explicitly unverified. This module does not infer soil parameters or allowable bearing capacity from SPT/CPT.

### Settlement
- Immediate elastic screening using user-supplied `Iq`, net contact pressure, effective width and Es: `si = Iq qnet B / Es`.
- Normally consolidated one-dimensional primary consolidation using user-supplied layer thickness, Cc, e0 and initial/final effective vertical stress.
- User-entered secondary settlement as a separate component.
- The result sums only explicitly entered/calculated components; omitted settlement mechanisms are not assumed zero.

### Deep-foundation screening
- User-supplied per-pile shaft/toe resistance, pile count, group efficiency, factor of safety, axial demand and optional verified structural capacity.
- Group capacity aggregation and governing user-supplied limit.
- A geotechnical calculation/load-test source reference is required for integrated review completeness.

### QTO / preliminary BBS
- Rectangular gross concrete prism, rectangular excavation envelope with user-supplied working space and depth.
- Straight-bar count/length for two user-entered reinforcement directions.
- Theoretical mass using `d²/162` kg/m and editable BDT unit rates.
- Unpriced items are excluded from the priced subtotal and reported separately.

### Visual and output workspace
- Separate 2D footing plan and interactive simplified 3D footing-block preview (orbit/zoom/reset).
- Geotechnical review register, settlement output, pile screen and quantity/cost monitor.
- HTML report, JSON project data, BOQ CSV and BBS CSV.

## Explicit non-scope
- No automatic bearing capacity from SPT/CPT, φ, Su or unit weight.
- No full BNBC 2020 clause-by-clause, AASHTO, Eurocode or FHWA compliance engine.
- No partial-contact/no-tension soil pressure redistribution.
- No generalized layered elastic settlement, differential settlement, angular distortion, rate of consolidation, OC/recompression, secondary creep model or stress distribution computation.
- No pile capacity inferred from soil strata; no block failure, group settlement, downdrag, uplift, lateral pile response, pile cap distribution, liquefaction or scour checks.
- No footing flexure, one-way/punching shear, column-footing bearing transfer, full footing reinforcement design, hooks/bends/laps/development/anchorage/chairs or structural detailing approval.
- No raft/mat finite-element model, retaining wall/slope/global stability or soil–structure interaction solver.
- The 3D block preview is illustrative geometry only, not a BIM model or finite-element model.

## Service worker integration
The installer increments the app-shell cache name to `terravex-apex-shell-v99-foundation-geotechnical` and precaches the two v99 runtime assets. It does not change the app build system.
