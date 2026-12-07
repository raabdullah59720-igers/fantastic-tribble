# TERRAVEX Engineering Panel Stability Patch v1.0

## What the source inspection found
- The supplied project already contains a 3D preview loop in `advanced-workbench.js` that uses `requestAnimationFrame` and a `1000/60` ms frame accumulator. Its render cadence is already capped at approximately 60 rendered frames per second. A second competing animation loop would make stability worse, so this patch does not replace that renderer.
- The engineering output dock has viewport-relative maximum height and auto height rules, while its preview canvases are dynamically resized. That combination can cause visible vertical movement when content, viewport measurements, or resize callbacks change.

## Patch contents
- `engineering-panel-stability.css`: stabilizes the output centre's vertical placement and scrolling, constrains preview-stage dimensions, and disables layout-affecting transitions.
- `engineering-panel-stability.js`: coalesces resize notifications into one animation frame, ignores sub-2px width noise, and safely reattaches if the engineering panel is remounted.
- Additive only. No existing project files are deleted, renamed, or replaced.

## Install
1. Extract this ZIP.
2. Copy both patch files into the same directory as the project's `index.html`.
3. In `index.html`, add the stylesheet after the existing workbench styles:
   `<link rel="stylesheet" href="engineering-panel-stability.css">`
4. Add the script just before `</body>`, after the existing `advanced-workbench.js` and other application scripts:
   `<script src="engineering-panel-stability.js" defer></script>`
5. Commit/upload the two new files and the two `index.html` additions to GitHub Pages. Keep a backup of the original `index.html`.

## Verification notes
- Static source inspection completed against the uploaded ZIP.
- JavaScript syntax is intended for modern Chromium browsers.
- This environment did not run the project in a live Chromium browser, so visual 60 FPS measurement and the reported up/down movement cannot be claimed as runtime-verified.
- 60 FPS is a target/upper render cadence, not a guarantee: actual FPS depends on GPU, browser load, display refresh rate, and model complexity.
