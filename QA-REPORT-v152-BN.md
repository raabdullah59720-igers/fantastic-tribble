# v152 QA REPORT — ENGINEERING LIVE OUTPUT CENTRE

## Source-level changes
- Moved resize-triggered paints from synchronous drawing to the shared RAF redraw path.
- Coalesced UI/resize invalidations into the next continuous 60 Hz presentation frame.
- Added a pending-draw latch so a coalesced user change is not lost if Auto Rotate is stopped before the next frame.
- Prevented a separate RAF paint from racing the continuous loop.
- Retained the existing static geometry cache, transient interaction buffer, GPU pixel budget, visibility lifecycle, 2.5D fallback, and context-loss fallback.
- Updated runtime identifier, HTML release marker, renderer cache-buster, and service-worker cache namespace to v152.

## Regression results
- Engineering Live Output Centre structural regression: 21/21 PASS (16 visualization modes, native WebGL + 2.5D fallback, 2D plan, floor selector, auto-rotate, exports, panel integration, and v152 cache references).
- Deterministic performance harness: PASS at simulated 60 Hz, 75 Hz, and 120 Hz display cadence, plus 2.5D fallback.
- Shared-frame interaction/resize coalescing: PASS (one presentation for multiple invalidations).
- Stall recovery: PASS (single recovery draw; no catch-up burst).
- Existing v150 performance regression: PASS after v152 changes.
- JavaScript syntax check: PASS.

## Verification boundary
Tests use a controlled JavaScript VM with mocked WebGL and Canvas APIs. They verify scheduling logic, not real GPU throughput. Browser/EGL/WebGL deployment and physical-device FPS are not certified by this package. 60 FPS remains a target and cap subject to device and model complexity.
