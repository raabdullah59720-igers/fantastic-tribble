# TERRAVEX v92 — Start Here

## What this release adds

**Structural Analysis & Calculation Solver** is a new module mounted inside the existing `AI-Assisted Engineering Design & Construction Preparation System` panel. It adds a bounded 2D linear-elastic planar frame finite-element solver and its own model/results monitors.

### Included capabilities

- Editable model table for nodes, supports, frame members, section properties, loads and combinations.
- Support restraint types: PIN, ROLLER Y, ROLLER X, FIXED and FREE.
- Member properties: elastic modulus `E` (GPa), cross-sectional area `A` (mm²), second moment of area `I` (mm⁴) and overall section depth (mm).
- Nodal load cases D/L/W: global `Fx`, `Fy` (kN) and `Mz` (kN·m).
- Member uniform local-Y loads `qD/qL/qW` (kN/m), plus one interior point load editor per member row (case, force in kN, position ratio `a/L`).
- User-editable load combinations. D/L/W are conventional Dead/Live/Wind labels; the preloaded factors are illustrative only and are not universal code provisions.
- Support reactions, nodal displacements, member end actions, shear-force and bending-moment samples, displacement response and elastic extreme-fibre stress estimate.
- Structural frame monitor with an amplified deformed shape, SFD/BMD monitors, reaction/member result tables, HTML/JSON report and print/save-PDF flow.
- ASCII DXF centreline import with an explicit unit selector. Imported geometry creates a topology starter model only: supports remain FREE and properties remain unset until the user fills them.

## First acceptance check

1. Install v90, v91 and v91.1 first.
2. Install this v92 patch.
3. Open `Engineering Sector → AI Engineering Workbench`.
4. In `STRUCTURAL ANALYSIS & CALCULATION SOLVER`, click **LOAD REFERENCE DEMO**.
5. Click **RUN STRUCTURAL ANALYSIS**.
6. Select combination `1.0D`.
7. Verify the reference response:
   - Reactions: 30 kN at each support.
   - Maximum bending moment: 45 kN·m at midspan.
   - Maximum shear magnitude: 30 kN.
   - Midspan deflection: approximately 105.469 mm.
   - Elastic extreme-fibre stress estimate: 843.750 MPa for the deliberately illustrative demo section inputs.
   - Global force and moment equilibrium residuals should be near zero (floating-point tolerance).
8. Export the HTML report and JSON result.

The reference example validates solver mechanics only. It is not a project design, material recommendation or safe section selection.

## Before solving an imported CAD centreline

- Select the correct source drawing unit in the CAD coordinate units control.
- Import only linework intended as the analytical member centreline.
- Assign real support restraints, connectivity, `E`, `A`, `I`, depth, member loads, nodal loads and combinations.
- Ensure the model is stable and that the support and load conventions match your intended structural system.
- Run the solver and check equilibrium, reactions, diagrams and displacements independently.

See `INSTALLATION_AND_ROLLBACK_V92.md` and `QA_AND_REGRESSION_REPORT_V92.md` before using this on a repository.
