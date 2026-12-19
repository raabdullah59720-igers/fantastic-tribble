# TERRAVEX v189 · Structural Design & CAD Automation Studio

## GitHub installation

1. Extract this ZIP into the root of the existing TERRAVEX repository.
2. Preserve the folder structure. Overwrite the included `index.html`, `sw.js`, `engineering-output-command-center-v143.js` and `field-execution-detail-engine-v159.js` files when GitHub asks.
3. Upload all included files and commit the changes to the branch served by GitHub Pages.
4. Open the app and hard-refresh once. The service-worker cache is bumped to `v208`; the field-execution validator script URL is also cache-busted for the R2000 compatibility fix.
5. Open **Engineering & Architecture Feasibility Studio**. The new panel appears below the Universal Engineering Solver mini-panel.

This is a patch-only package. It does not include the complete app. The v188 structural CAD runtime dependency is included so the merged v188/v189 output path is deployable in one patch against the supplied baseline.

## New panel

**STRUCTURAL DESIGN & CAD AUTOMATION STUDIO**

Seven input tabs are available:

1. Foundation Layout
2. Footing / Pile Details
3. Column Layout & Details
4. Beam Layout & Details
5. Slab Layout & Reinforcement
6. Staircase Structural Details
7. Structural Sections & Connections

Each tab supports multiple saved member records, draft persistence, required-field validation, a live preview monitor beside the input pane, a source/calculation reference, a saved-record list and direct export of the selected sheet. Saved records are added as separate drawing sheets in the existing **Engineering Output Command Center → Download Complete Field Package** workflow. Use **Include all 7 sheets in Field Package** in the new panel to enable package integration.

## Units and drawing outputs

Plan coordinates are local project X/Y in metres. Member dimensions, thicknesses, reinforcement, plate and bolt dimensions are millimetres unless a field explicitly says otherwise. The seven discipline sheets use AC1015 / AutoCAD R2000 and `$INSUNITS = 4` (millimetres). The shared field-package validator now accepts both legacy AC1009/R12 and AC1015/R2000 drawings, preserving old outputs while allowing the new R2000 sheets through to the ZIP. The seven discipline sheets are accompanied by seven CSV input registers, a JSON source report and an in-package README.

## Important engineering limitation

This is an input-driven CAD renderer, not a structural analysis/design solver. It does not calculate footing sizes, pile capacity, reinforcement demand, bar curtailment, anchorage/development/lap lengths, shear/torsion capacity, stair capacity, connection/bolt/plate/weld capacity, or code compliance. Only values entered by the user are drawn. Missing values remain explicit `INPUT HOLD` notes; records bound to a different Section 01 model revision are excluded from geometry and marked stale. The live monitor is a preview, not a structural analysis result. Every drawing needs independent checking and approval by a qualified structural engineer before construction use.
