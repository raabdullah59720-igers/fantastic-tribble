# v154 Deep Technical Review — Panel Replacement

## Scope

Replace the old Engineering Live Output Centre panel shell while preserving its existing feature graph. Source inspected: `fantastic-tribble-main (24).zip`. The old panel was an `<aside id="tvxEngineeringLiveOutputCentre">` with child IDs consumed by `advanced-workbench.js`, `live3d-output-fidelity-v148.js`, the catalogue composition workflow, export controls and site plotting integration.

## Replacement strategy

The old `<aside>` is removed and replaced by a new `<section>` shell carrying `tvx-live-output-centre-v154`. The legacy ID and compatibility classes remain because existing integrations query them. This is a DOM-shell replacement, not a new renderer rewrite. Existing child nodes are retained in-place, so the selected-design state, workflow mounting, canvases, WebGL stage, 2D plan and report/export handlers keep their original IDs.

## Runtime stability

- The package includes the v153 native monitor runtime, with one authoritative WebGL/2.5D renderer.
- The primary renderer coalesces redraw invalidations into its active RAF loop and uses a 60 Hz target cadence.
- Catalogue Three.js auto-rotation is paced to a 60 Hz target using a fractional accumulator and bounded stall recovery.
- The v154 panel controller does not instantiate Three.js/WebGL and does not create a second animation loop.
- ResizeObserver notifications are coalesced to one pending RAF callback and delegated to the existing monitor `requestResize()` API.
- The viewport uses explicit responsive dimensions and CSS containment to reduce layout feedback and monitor size oscillation.

## Preserved feature inventory

- 16 visual modes (legacy Glass plus 15 named modes)
- floor/stage selector, Auto Rotate and Reset View
- native WebGL monitor and 2.5D fallback canvas
- live 2D floor-plan canvas
- style-matched 2D DXF, 3D DXF, SVG and final report controls
- selected design and project/storey context
- catalogue composition basket and Generate Output Pack workflow
- Package 02 report outputs
- plotting studio navigation, expand and minimise controls
- complete report/export buttons

## Verification

- `node --check` for all changed JavaScript files: PASS
- v153 runtime harness (re-run against v154 package runtime): PASS on simulated 60/75/120 Hz display schedules and 2.5D fallback
- v154 panel integration test: 16/16 PASS
- ZIP integrity check: recorded in QA report

## Devil's-advocate findings / unresolved

1. Retaining legacy IDs/classes is intentional. Removing them would break existing consumers even though the visual shell has been replaced.
2. The FPS status is an estimate from the existing renderer; it is not a physical monitor benchmark.
3. The catalogue Three.js preview is a distinct existing preview path, but its auto-rotate is paced at 60 Hz. The v154 shell does not create another renderer.
4. Browser/device visual regression and physical GPU load testing remain deployment acceptance tasks.
5. Conceptual 3D visual modes do not become verified structural, MEP, FEM or BIM analysis through this UI rebuild.
