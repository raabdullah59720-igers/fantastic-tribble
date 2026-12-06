# TERRAVEX v147 — Engineering Live Output Centre QA Report

## Scope

`LIVE OUTPUT MONITOR · SIDE PREVIEW`-কে `ENGINEERING LIVE OUTPUT CENTRE` দিয়ে প্রতিস্থাপনের patch। Source baseline হিসেবে ব্যবহার করা হয়েছে user-provided `fantastic-tribble-main (22).zip`; previous v146 engineering geometry upgrade changes-ও cumulative source-এ রাখা হয়েছে।

## Implemented migration

- Active panel ID `tvxDesignOutputDock` থেকে `tvxEngineeringLiveOutputCentre` করা হয়েছে।
- Visible heading `ENGINEERING LIVE OUTPUT CENTRE` করা হয়েছে; active HTML/CSS/JS source-এ old visible title এবং old panel ID আর নেই।
- Existing 3D and 2D preview cards একই DOM nodes হিসেবে `tvxDesignViewerDockSlot`-এ থাকে/mount হয়; নতুন parallel renderer বা duplicate canvas তৈরি করা হয়নি।
- Existing composition basket, `Generate Output Pack` row, selection state এবং apply note একই DOM nodes হিসেবে নতুন panel-এর `tvxEngineeringOutputWorkflowSlot`-এ move হয়।
- Selected design, project/storey context, Plotting Studio shortcut, expand/minimise, 3D/2D DXF and complete-report actions অক্ষত।
- Existing reinforcement monitor `03C` নতুন panel-এর ভিতরে টেনে আনা হয়নি; এটি তার existing Section 03 location-এই থাকে।
- New responsive styles, script references, inline bootstrap references, plotting-studio panel references and PWA cache version v147 synchronized.

## Preserved features

### 3D visual modes (16 total)

1. Legacy Glass / Premium
2. Solid Building Model
3. Wireframe Model
4. X-Ray / Open Building
5. Section Cut
6. Exploded Floor Model
7. Structural Grid Model
8. Material & Facade Model
9. Foundation Model
10. Engineering Analysis Model
11. Construction Sequence Model
12. Individual Floor Model
13. Structural Frame Model
14. MEP Coordination Model
15. Reinforcement Detailing Model
16. Full Building Digital Twin Model

Also retained: Native WebGL stage, 2.5D fallback canvas, drag-to-orbit viewport, wheel zoom support through existing renderer, floor/stage selection, auto-rotate, reset view, visual-style exports, model HUD, room-geometry status and canvas footer.

### 2D and project information

- 2D AutoCAD floor-plan preview and plan canvas
- Selected design and project/storey context
- Current building/model status and output selection state
- Plotting Studio shortcut
- Expand/minimise controls

### Outputs and reports

- 2D AutoCAD DXF
- 3D AutoCAD DXF
- 2D SVG
- Final HTML/PDF report action
- Complete reports/output pack action
- Existing dynamically generated report outputs, JSON/CSV actions and linked reinforcement DXF outputs where their source data is available
- Existing 15-section Package 02 report register; statuses remain based on available real output/solver payloads. Unsupported sections are not represented as completed engineering calculations.

### Composition workflow

- Existing composition basket
- Existing category choices and selection state
- Existing Generate Output Pack button and handler
- Existing apply note

These are moved as original nodes, not copied and not re-created with separate handlers.

## Verification results

| Check | Result |
|---|---:|
| New panel / old title / old ID / controls / outputs / report-register acceptance checks | 21/21 PASS |
| Side-by-side layout and integration contract | 22/22 PASS |
| HTML IDs | 2,092 total, 2,092 unique, 0 duplicates |
| Service-worker `REQUIRED_SHELL` files | 155/155 present |
| JavaScript syntax checks | PASS for advanced workbench, plotting studio v118/v119/v120 and service worker |
| ZIP integrity | checked at package build |

## Not verified / limits

- Chromium could launch, but navigation to the local test page was blocked by the execution host with `ERR_BLOCKED_BY_ADMINISTRATOR`; therefore real rendered-browser/WebGL visual smoke test was not completed.
- Live GitHub Pages deployment, remote asset loading and production service-worker activation were not tested from this environment.
- A separate pre-existing v132 footprint visual-event regression harness did not pass all of its synthetic L/U/C-shape checks during the earlier geometry work. This panel-replacement patch does not claim to fix that unrelated renderer/geometry regression. The v147 panel migration tests verify that the preview cards remain connected and mounted, not that every geometry style is engineering-accurate.
- The module remains a conceptual design/visualization tool. No 100% design, survey, code, structural or construction accuracy is asserted.

## Install

Use `README-INSTALL-BN.md`. Replace all eight files in `PATCH/` at the repository root in one commit. Do not delete any other files.
