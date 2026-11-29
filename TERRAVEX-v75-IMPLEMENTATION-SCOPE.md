# TERRAVEX v75 — Side-by-Side Design Monitor Layout

## Objective
Move the existing live 3D massing and 2D floor-plan preview cards from the upper Section 03 visual column into the right-side `LIVE OUTPUT MONITOR` beside `SELECT ANY DESIGN → GENERATE OUTPUT PACK`.

## Runtime changes
- `index.html`: cache-busting versions for `advanced-workbench.css` and `advanced-workbench.js` set to v75; monitor label explicitly identifies side preview.
- `advanced-workbench.js`: `dockExistingEngineeringViews()` moves only the existing 03A 3D card and 03B 2D card into `#tvxDesignViewerDockSlot`. The 03C reinforcement monitor remains in its original Section 03 column. On mount and on Engineering navigation, the existing Studio `enter()`/resize flow is used to repaint canvas/WebGL at the new dimensions.
- `advanced-workbench.css`: medium 350–420 px right column, normal document flow (not fixed/sticky above the section), compact viewports, internal scrolling, responsive container breakpoint and a visible stacked fallback on narrow/mobile layouts.
- `sw.js`: shell cache advanced to `terravex-apex-shell-v75`; existing required asset list retained.

## Preserved
- Design catalogue and search/filter.
- Composition basket and Generate Output Pack action.
- Existing 2D/3D renderers and export handlers.
- Selected design report register and output actions.
- Independent 03C reinforcement monitor and its input/calculation workflow.
- Engineering Automation Orchestrator, Solver Core, Workspace and legal centre.

## Non-goals
- No new engineering solver or construction design capability is claimed.
- This is a UI/layout update only. The 3D viewer remains the existing conceptual massing model; 2D remains the existing schematic plan.
- Does not create a new FEM/BIM model or change engineering measurements.
