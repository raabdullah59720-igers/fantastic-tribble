# TERRAVEX v155 — 01B Category Design → Live 3D Synchronization

## Purpose
Connect every selected design composition from `01B / CATEGORY-BASED DESIGN SELECTOR` to `03 / LIVE 3D CONCEPT MASSING`, while preserving the existing 3D renderer, 2D plan, Output Pack workflow, visual modes and exports.

## What changed
- 01B staged selections now pass through a latest-wins synchronization queue.
- Multiple category-selection events in one browser frame collapse into one 3D geometry rebuild.
- The 03 monitor shows an explicit `01B → 03 SYNCED` status and the selected component/category count.
- Selected design names are shown in the 3D HUD (up to three, with a remainder count).
- If Section 01 inputs become stale, the monitor labels the preview as not current instead of implying that it reflects the changed inputs.
- Removing the last staged selection restores the committed design, or the Section 01 base massing if no committed design exists.
- Clearing the Output Pack explicitly restores base Section 01 massing; stale category overlays are not left on screen.
- The existing native WebGL / 2.5D renderer remains the only authoritative massing renderer. No second WebGL renderer or competing animation loop was added.
- Runtime release marker and PWA cache are advanced to v155.

## Existing capabilities preserved
- All original 01B catalogue groups and category selection workflow.
- Existing Section 01 project/storey/footprint model as the governing envelope.
- 16 live 3D visual modes, floor selector, Auto Rotate, Reset View.
- Native WebGL with 2.5D fallback.
- 03B live 2D floor-plan monitor.
- Existing 2D/3D DXF, SVG and report exports.
- Existing Engineering Live Output Centre and v154 monitor controller.
- Existing Package 02 / output pack integration.

## Important scope qualification
The catalogue contains records whose source data is a name and description rather than a complete parametric drawing. Those entries are represented by the existing schematic archetype / category overlays. This patch improves the selection-to-monitor connection; it does not convert schematic records into source-accurate CAD, BIM, FEM or construction-ready engineering designs. Professional review and validated project inputs remain required.

## Validation
- `node --check advanced-workbench.js`: PASS
- `node --check sw.js`: PASS
- Live 3D harness: PASS on simulated 60, 75 and 120 Hz display schedules and 2.5D fallback.
- 01B latest-wins event coalescing and category-clear/base-massing restoration: PASS.
- Panel integration regression: 16/16 PASS.
- Category synchronization integration: 13/13 PASS.
- ZIP integrity: verified.

The frame-rate harness is a controlled mock browser test, not a physical GPU benchmark. 60 Hz is the renderer target/cadence, not a guarantee on every device.
