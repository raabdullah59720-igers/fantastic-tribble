# TERRAVEX LIVE 3D MONITOR PERFORMANCE QA · v150

## Audit findings

The active renderer in `advanced-workbench.js` had a fixed 50 ms redraw gate in the Auto Rotate loop, limiting continuous redraw to about 20 frames per second. Pointer-driven redraw calls were synchronous, allowing repeated events to trigger repeated paints. `applyViewBuffers()` also reconstructed view arrays and re-uploaded static mesh/line buffers during selection and measurement changes. These operations were the primary source-level performance risks identified in this pass.

## Implemented changes

1. **60 FPS frame pacing:** the 50 ms throttle has been replaced with `requestAnimationFrame` plus fractional frame accumulation, targeting and capping rendered output at 60 FPS.
2. **Mixed-refresh handling:** simulated 60, 75 and 120 Hz display cadences all render at about 60 FPS.
3. **No catch-up burst:** after a long frame stall, one recovery frame is drawn and the renderer resumes normal cadence instead of replaying queued frames.
4. **Redraw coalescing:** multiple interactions in one browser frame are merged into one redraw.
5. **Static geometry cache:** arrays are cached by current model, visual mode and floor index.
6. **Transient interaction buffer:** selection crosshairs and measurement segments are separated from the building's static mesh and line buffers.
7. **Targeted overlay update:** a field-spatial overlay change refreshes the line buffer; unchanged static mesh data is not uploaded again.
8. **GPU workload bounds:** WebGL context requests high-performance mode; canvas DPR is capped at 1.25 and the normal drawing pixel budget at approximately 2.2 million pixels.
9. **Fallback:** the 2.5D Canvas renderer uses `desynchronized:true` where supported and the same display-frame scheduling.
10. **Visibility lifecycle:** hidden/out-of-view continuous animation stops and is restarted when visible again.
11. **Diagnostics:** draw count, draw timing, frame interval, rolling FPS estimate and slow-frame count are available from `getStatus()`.

## Test results

### Performance harness

| Test | Simulated display cadence | Render target result |
|---|---:|---:|
| Native WebGL mock | 60 Hz | 60 FPS |
| Native WebGL mock | 75 Hz | 60 FPS (rolling estimate 59.6) |
| Native WebGL mock | 120 Hz | 60 FPS |
| 2.5D fallback mock | 60 Hz | 60 FPS |

Additional checks: 20 redraw requests coalesced into one draw; clearing selection did not re-upload unchanged static GPU buffers; a field-overlay update uploaded only the changed line buffer; pause canceled animation callbacks; a long simulated stall produced one recovery draw without a catch-up burst.

**Harness type:** controlled JavaScript VM with fake `requestAnimationFrame`, mocked WebGL calls and mocked Canvas2D. These are deterministic algorithm/regression checks, not a real GPU benchmark.

### Compatibility regressions

- Building design input bridge: 14/14 synthetic controls captured; sensitive password/file controls excluded; one valid spatial marker drawn, one out-of-plot marker held; field manifest, CSV, readiness register, trace report and DXF register created in the harness.
- Live3D output fidelity regression: PASS, including a 55,000-face streaming-bounds case.
- Master CAD field summary: PASS; field summary layer, 3D face, plan entities and layer records present.
- JavaScript syntax: `advanced-workbench.js`, `field-design-input-bridge-v149.js`, and `engineering-output-command-center-v143.js` pass `node --check`.
- HTML IDs: 2,092 IDs, no duplicates.
- PWA shell: 159 required assets, none missing when the v150 patch is applied to the supplied 646-file project baseline.
- ZIP integrity: checked after packaging.

## Browser verification limitation

A headless Chromium smoke run was attempted with WebGL/SwiftShader and again in 2D fallback mode. Chromium could not initialize EGL/ANGLE in this execution environment, and did not produce a rendered page result. This is reported as **not verified**, not PASS. No live GitHub Pages deployment or physical GPU benchmark was available in this run.

## Engineering notes / trade-offs

- 60 FPS is a target and cap, not a device-independent guarantee. Complex models or slower hardware can render below 60 FPS.
- WebGL multisample antialiasing is disabled in this performance profile to reduce GPU work; some edges may look less softened. The existing 2.5D fallback remains available.
- The renderer stops continuous Auto Rotate when not visible or when the document is hidden; it still redraws on input and view changes.
- Existing building input and output parity modules are carried forward. No solver output is fabricated by this performance patch.
