# TERRAVEX v124 — QA & Devil's-Advocate Report

## Scope

Baseline: v123 application source + existing v119/v120/v122 Site Plotting modules.

Issue reported: Animation Settings offered only up to 8 seconds per stage; users could not set longer viewing time and the full-design duration was not visible. A second renderer limit silently omitted WebGL entities above 15,000 even though the DXF/model parser accepted up to 25,000 entities.

## Implemented

1. Replaced the fixed 2/3.2/5/8 second dropdown with editable numeric `seconds per stage` input.
2. Added quick presets: 8, 15, 30, 60 and 120 seconds.
3. Added full-sequence duration estimate: `stage count × seconds per stage`.
4. Removed the JavaScript 1.5–12 second event clamp.
5. Added duration validation from 0.7 seconds to 86,400 seconds (24 hours) per stage.
6. Playback still advances sequentially through generated stages and completes only at the final stage; it has no fixed 8-second overall timeout.
7. Added explicit full-design-complete status and animation timing metadata to the report/status API.
8. Removed the WebGL `slice(0, 15000)` truncation; all entities accepted by the existing parser are passed to batched rendering.
9. Bumped service-worker cache revision to v124 and included the new CSS. Also included the small `site-plotting-animation-studio-v120.css` dependency because the v123 shell referenced it as required but it was absent from the prior patch archive.

## Test results

- v124 duration core: **15 assertions PASS**.
- v124 static integration: **19 assertions PASS**.
- JavaScript syntax (`node --check`): **PASS** for v120 animation core, v119 WebGL renderer and service worker.
- HTML parser: **2,076 IDs inspected, 0 duplicate IDs**.
- Combined baseline + v119/v122/v123 + v124 required service-worker shell: **131/131 assets present**.
- v119 Site Plotting regression suite: **9/9 PASS**.
- v122 core, DXF parser, intake storage, Hybrid workflow and large-bounds suites: **5 suites PASS**.

## Browser test limitation

A headless Chromium smoke test was attempted, but the managed browser displayed `Your organization doesn't allow you to view this site` for the local test origin. Therefore interactive browser playback, actual Three.js/WebGL rendering and MediaRecorder video duration were **NOT VERIFIED** in this environment. Do not interpret the Node/static tests as browser acceptance testing.

## Remaining limits

- Per-stage maximum is 24 hours; overall sequence duration is calculated from the generated stage count and per-stage duration, with no separate 8-second cap.
- Existing parser limits remain 25,000 entities, 120,000 vertices and 50 MB file size. Files exceeding parser limits are not guaranteed to render.
- The WebGL amber source-vertex marker overlay remains a bounded sample (up to 2,000 unique plan coordinates); the underlying source geometry is not truncated by that marker limit.
- Very large, dense drawings may require substantial browser memory/GPU resources. Removing the old 15,000 entity cap does not guarantee smooth frame rate on low-end hardware.
- The animation remains a drawing-derived planning visualization, not approved survey set-out or construction authorization.

## Preservation audit

Only these application files are replaced: `index.html`, `sw.js`, `site-plotting-animation-studio-v120.js`, `site-plotting-animation-studio-v119-webgl.js`.

Added: `site-plotting-animation-studio-v120.css` compatibility dependency (if absent) and `site-plotting-animation-studio-v124.css`.

No `app.js`, TABGES, APEX workspace, Thunderstorm, Storm-to-Fusion, Engineering, geotechnical, CAD or other module source was changed by this patch. A full live deployment regression was not possible here.
