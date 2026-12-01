# TERRAVEX v95 — Start Here

## Release
**v95 — Advanced Design Intelligence & Automated Engineering Optimization** adds a separate Design Intelligence & Optimization workspace inside the existing `page-aecworkbench` Engineering Workbench.

## Prerequisites
Install the TerraVex upgrade chain through v94 first:
- v90 3D Solid Model Engine
- v91 BIM Clash Engine
- v91.1 Independent 3D Monitors
- v92 Structural Analysis & Calculation Solver
- v93 BOQ/BBS & Construction Documentation
- v94 AI Engineering Copilot & Autonomous Workflow

## What v95 adds
- Design Health Monitor for the active v92 structural model.
- User-entered deflection and allowable elastic-stress screening limits. Both fields are blank until the user enters criteria; the module does not silently select a code limit or material strength.
- Baseline analysis through the installed v92 `normalizeModel()` and `analyze()` API.
- Non-destructive alternative scenario analysis with separate area, second moment of area, depth, elastic modulus and load factors.
- Multi-scenario comparison monitor.
- Bounded, discrete geometric-similarity section-scale optimizer.
- Design Risk Register and evidence-linked recommendations.
- HTML report, JSON report and scenario comparison CSV exports.
- Model fingerprint and criteria-change invalidation so stale analysis results are not presented as current.

## First acceptance workflow
1. Back up or branch the existing v94 repository.
2. Install v95 using `Install-TerraVex-v95.ps1` (see the installation guide).
3. Open **Engineering Sector → AI Engineering Workbench** and scroll to **Advanced Design Intelligence & Automated Engineering Optimization**.
4. In the v92 Structural Analysis module, load or define a valid 2D frame model. Confirm node coordinates, supports, materials, section properties, loads and load combinations.
5. In v95, enter the project-specific deflection ratio and allowable elastic-stress screening threshold. Both are intentionally blank at first use.
6. Run **Design Health Check**, then **Run Baseline Analysis**.
7. Add one or more parameter scenarios. Factors are applied to a cloned model; the v92 baseline model is not modified.
8. Run the bounded optimization. It evaluates up to nine discrete section-scale candidates and yields between candidates so the browser can repaint progress.
9. Review the risk register, scenario comparison and chosen candidate. Export the HTML, JSON and CSV outputs.

## Optimization method
The installed v92 solver is the analysis authority. The v95 sweep changes all member properties using a geometric-similarity assumption:
- Cross-sectional area: `A × s²`
- Second moment of area: `I × s⁴`
- Section depth: `depth × s`
- Elastic modulus and actions remain unchanged in the sweep.

The objective is to minimize the gross section-area × member-length volume proxy (`m³`) while meeting both user-entered criteria:
- Per-member displacement ratio relative to member span.
- Peak elastic stress relative to the user-entered allowable screening threshold.

The optimizer chooses the lowest proxy among the discrete tested candidates that pass both checks and the solver equilibrium residual tolerance. It does not prove a global optimum and does not query a real section catalogue.

## Scenario factors
Alternative scenarios can independently scale:
- Area `A`
- Inertia `I`
- Section depth
- Elastic modulus `E`
- All applied nodal/member actions

These are sensitivity inputs. The user must confirm that any factor combination corresponds to an actual available material and section before making a design decision.

## Engineering boundaries
- v95 is deterministic local parametric analysis; no hosted LLM, generative AI or external inference API is connected.
- v92 remains a first-order, small-displacement, linear-elastic Euler–Bernoulli **2D frame FEM** solver.
- Deflection ratio and allowable stress are user-entered review criteria, not universal code limits.
- The optimization's section-volume proxy is not a cost, carbon, procurement or material BOQ result.
- No section catalogue, code factors, reinforcement design, P-Delta, nonlinear, 3D frame, foundation, connection, local buckling or seismic code design checks are added.
- Results are alternatives for engineering review; v95 does not write them back into the baseline v92 model and does not approve/certify construction.
- v92 model and criteria changes invalidate earlier scenario and optimization results.

## Automated tests
Run from the extracted patch folder with Node.js. Supply the path to the installed v92 engine:

```powershell
$env:TERRAVEX_V92_SOLVER_PATH = "C:\path\to\TerraVex\engineering-structural-analysis-engine-v92.js"
node .\test-design-intelligence-optimization-v95.cjs
node .\test-v95-panel-mount.cjs
node .\test-installer-markers-v95.cjs
```
