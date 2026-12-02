# TERRAVEX v100 — Module References & Data Contract

This document describes the installed-module APIs and data mapping used by v100. It is not a new design-code calculation standard.

## Module APIs read by v100

| Module | API | Evidence used |
|---|---|---|
| v90 3D Solid Model | `TERRAVEX_SOLID_MODEL_ENGINE_V90.getSnapshot()` | Current/stale solid counts, objects and units |
| v91 BIM Clash | `TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot()` | Clash issue register |
| v91.1 Independent 3D Monitors | `TERRAVEX_INDEPENDENT_3D_MONITORS_V91_1.getSnapshot()` | Independent monitor/camera/selection state |
| v92 Structural Solver | `TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel()`, `getReport()` | Node supports, load combinations and support reactions |
| v93 BOQ/BBS | `TERRAVEX_BOQ_BBS_DOCS_V93.getSnapshot()` | BOQ/BBS/document register |
| v94 Copilot | `TERRAVEX_AI_ENGINEERING_COPILOT_V94.getSnapshot()` | Workflow steps and readiness snapshot |
| v95 Optimization | `TERRAVEX_DESIGN_OPTIMIZATION_V95.getData()` | Scenario/optimization summary |
| v96 Material/Section | `TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96.getState()` | Section/material assignments |
| v97 Steel Verification | `TERRAVEX_STEEL_DESIGN_VERIFICATION_V97.getState()` | Current steel report/check records |
| v98 RCC Verification | `TERRAVEX_RCC_DESIGN_VERIFICATION_V98.getState()` | Current RCC result/report/check records |
| v99 Foundation | `TERRAVEX_FOUNDATION_GEOTECHNICAL_V99.getState()` | Current foundation review and check records |
| Workbench | `TERRAVEX_AEC_WORKBENCH` | Selected source, parsed geometry and project state |

## v92 reaction sign and units

The v92 source solver assembles the global stiffness matrix `K`, displacement vector `u` and applied nodal force vector `F`. Support reactions are recovered as:

`reactions = K · u − F`

Its analysis report exposes support reaction components in kN and kN·m for each selected load combination:

- `rx`: global X support reaction (kN)
- `ry`: global Y support reaction (kN)
- `rm`: global Z-axis rotational reaction in the planar frame (kN·m)

The v92 coordinate system is a planar frame with global X/Y translations and Rz rotation. This v100 transfer assumes global +Y is vertical and the user maps global X onto one footing plan axis.

## v92 to v99 footing field mapping

| v92 value | v99 input | Mapping |
|---|---|---|
| `Ry > 0` | `tvxV99N` | Positive compression `N = Ry` |
| `Ry < 0` | `tvxV99Uplift` | Positive uplift `U = −Ry` |
| `Rx` | `tvxV99Hx` OR `tvxV99Hy` | `H = −Rx`, assigned only to the selected footing B or L plan direction |
| `rm` | None | Retained as evidence only; not mapped to `tvxV99Mx` or `tvxV99My` |

Only one node and one combination are transferred at a time. v100 requires a user-entered load reference and explicit checkbox confirmation that the selected combination is appropriate for the intended serviceability/allowable-bearing check. v92 does not assign SLS/ULS labels automatically.

## Freshness and revision fingerprints

- v100 fingerprints module snapshots with a small deterministic non-cryptographic hash.
- These fingerprints help indicate whether exposed module state has changed within the session; they are not tamper-proof, cryptographically secure or an immutable project audit trail.
- The support-transfer preview stores a fingerprint of v92 model nodes/members/combinations and the selected node-result combination.
- If that model or selected result changes before Apply, the transfer is blocked and must be previewed again.
- The downstream dependency graph is advisory only. It does not automatically recalculate modules.

## Data not inferred

v100 does not infer:
- SLS or ULS classification;
- project vertical direction or footing plan orientation;
- tributary area or which footing receives a support reaction;
- the compatible footing moment components Mx/My from v92 planar Mz;
- other horizontal direction or multi-node combination;
- soil bearing, groundwater, settlement, footing weight, or reinforcement inputs.

The project engineer must resolve these from the approved structural/geotechnical basis and enter/review them within the discipline modules.
