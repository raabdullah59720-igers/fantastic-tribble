# TERRAVEX v95 — Upgrade Manifest

## Package
**TERRAVEX v95 — Advanced Design Intelligence & Automated Engineering Optimization**

Patch-only module for a TerraVex repository installed through v94. This is not a complete application archive.

## Included files

| File | Action | Purpose |
|---|---|---|
| `engineering-design-optimization-v95.js` | ADD | Design health checks, scenario scaling, v92 solver delegation, bounded discrete optimization, multi-scenario comparison, risk register, recommendations and exports. |
| `engineering-design-optimization-v95.css` | ADD | Responsive professional Design Intelligence & Optimization workspace styling. |
| `Install-TerraVex-v95.ps1` | INSTALLER | Validates v90–v94 prerequisites, backs up `index.html`/`sw.js`, references v95 assets and advances service-worker cache/precache. |
| `test-design-intelligence-optimization-v95.cjs` | QA | 19 deterministic tests against the actual installed v92 solver API. |
| `test-v95-panel-mount.cjs` | QA | Mount/integration harness for baseline analysis, asynchronous sweep, result rendering and criteria-change invalidation. |
| `test-installer-markers-v95.cjs` | QA | Installer prerequisite, insertion-marker and idempotence simulation. |
| `START_HERE_V95.md` | DOCUMENTATION | Quick start, acceptance workflow and optimizer method/boundaries. |
| `INSTALLATION_AND_ROLLBACK_V95.md` | DOCUMENTATION | Windows install, manual install and rollback. |
| `QA_AND_REGRESSION_REPORT_V95.md` | DOCUMENTATION | Test results and verification limitations. |
| `UPGRADE_MANIFEST_V95.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V95.txt` | INTEGRITY | SHA-256 for patch payload files, excluding this checksum list and outer ZIP. |

## Integration behavior
- Adds one independent v95 section to the existing `#page-aecworkbench` Workbench host.
- Uses `window.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel()`, `normalizeModel()` and `analyze()` as the calculation authority.
- Does not replace or alter the v92 solver implementation.
- Does not modify the baseline v92 model; all scenarios use cloned inputs.
- Inserts the v95 stylesheet after the v94 stylesheet and the deferred v95 script after the v94 script.
- Advances the service-worker cache from `terravex-apex-shell-v94-ai-engineering-copilot-workflow` to `terravex-apex-shell-v95-design-intelligence-optimization` and precaches the two v95 assets.

## Optimization method
The bounded search uses a geometrically similar section scaling assumption. For geometric scale `s`:
- `A_new = A_base × s²`
- `I_new = I_base × s⁴`
- `depth_new = depth_base × s`
- Elastic modulus and the actions remain unchanged in the optimizer sweep.

The objective is the minimum gross section-area × member-length volume proxy (`m³`) among the tested candidates that satisfy both user-entered screening checks and the solver's global equilibrium residual tolerance.

The optimizer is discrete, capped at 9 candidates, and limited to 12 frame nodes / 12 frame members for browser runtime control. It caps geometric scale at 4.0. The UI yields between candidates and displays progress.

## Alternative scenarios
Manual scenarios independently apply positive factors to cross-sectional area, second moment of area, section depth, elastic modulus and all applied nodal/member actions. The baseline model is not mutated. Scenario results are sensitivity studies and do not claim that the resulting property combination matches a real catalogue section.

## Safety and engineering boundaries
- The v95 module is deterministic and local. It does not connect to a hosted LLM or generative AI API.
- v92 remains a first-order linear-elastic Euler–Bernoulli 2D frame FEM solver.
- Deflection ratio and allowable elastic-stress limits are required user inputs; no default code limit or material capacity is silently assumed.
- Stress and deflection checks are screening criteria only, not a design-code verification.
- The objective is a section-volume proxy, not cost, embodied carbon, material BOQ or procurement optimization.
- No section catalog, automatic material selection, RCC reinforcement design, steel code check, P-Delta, nonlinear, 3D frame, foundation, connection or seismic code solver is added.
- A feasible candidate is the least proxy among the discrete tested scales only; no global optimum is proven.
- Results are not written back to v92 and cannot approve/certify construction.
