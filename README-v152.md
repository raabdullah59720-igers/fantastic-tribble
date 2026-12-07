# TERRAVEX LIVE 3D STABILITY UPGRADE v152

Target: `ENGINEERING WORKBENCH / INTEGRATED OUTPUT SYSTEM` → `ENGINEERING LIVE OUTPUT CENTRE`.

This is an upgrade-only patch for the supplied v151 project ZIP. It does not replace the application or alter other panels.

## Files
- `advanced-workbench.js` — shared-frame redraw coalescing, pending redraw preservation, resize redraw scheduling, v152 runtime identifier.
- `index.html` — v152 release marker and cache-busting URL for the updated renderer.
- `sw.js` — v152 service-worker cache namespace so the browser does not keep serving the older renderer.
- `QA/test-live3d-stability-v152.cjs` — deterministic renderer regression harness; run both tests from the installed project root with `node QA/test-engineering-live-output-centre-v152.cjs` and `node QA/test-live3d-stability-v152.cjs`.

## Performance expectation
The renderer targets and caps continuous presentation at 60 FPS, using requestAnimationFrame and fractional cadence accumulation. The patch prevents a second queued paint from racing the continuous animation frame. If an interaction is coalesced and Auto Rotate is stopped before that frame, the pending redraw is preserved.

60 FPS is a target, not a guarantee on every browser/GPU or for every model size. The included tests use mocked WebGL/Canvas and simulated display cadences; they are not a physical-GPU benchmark.
