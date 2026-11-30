# v77 Implementation Scope

## User-facing change
The original live 3D and 2D monitors now reside directly inside the `LIVE OUTPUT MONITOR · SIDE PREVIEW` dock adjacent to `SELECT ANY DESIGN → GENERATE OUTPUT PACK`.

## Files updated
- `index.html`: physically relocates original 03A/03B source cards into the preview slot; marks the dock visible and updates asset cache query versions.
- `advanced-workbench.css`: defines medium desktop side column, monitor dimensions, visible state and narrow-screen stack.
- `advanced-workbench.js`: updates PWA cache validation to v77 and preserves idempotent runtime placement.
- `sw.js`: increments the app-shell cache to v77.

## Preserved
- Original Three.js live viewer and its controls.
- Original 2.5D fallback massing canvas.
- Original 2D floor-plan canvas.
- Existing catalogue and Generate Output Pack workflow.
- 03C Reinforcement monitor in original Section 03 column.
- Existing solver, workspace and other modules.

## Not included
No additional structural/FEM/RCC/geotechnical/MEP solver; no engineering result is fabricated by a layout-only release.
