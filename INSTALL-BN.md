# TERRAVEX FIELD PACKAGE CONSISTENCY FIX · v160.0.6

Patch-only release. Replaces one JavaScript file only.

## Installation
1. Back up `engineering-output-command-center-v143.js` in the repository root.
2. Extract this ZIP and replace only that same root-level file with `PATCH/engineering-output-command-center-v143.js`.
3. Keep every other Terravex file unchanged, including `engineering-output-zip-worker-v138.js` from v160.0.5.
4. Commit and deploy, then hard-refresh (Ctrl+Shift+R). If the service worker serves an older script, update its existing application-script cache through the normal deployment process. Do not clear Local Storage or IndexedDB.

## Fix
- Excludes generated/update/capture/review/check timestamps (including `checkedAt`) and Live 3D camera/auto-rotate from the project-input fingerprint.
- Retains Section 01 geometry/dimensions, form values, selected design/components, selected monitor style/floor/revision, selection/measurement, footprint selection, solver/reinforcement/floor/architecture state, and Engineering Workspace file hashes/status/sizes.
- Adds an independent stable snapshot comparison for field values, project basis, materials, evidence, model, monitor selection and spatial markers. Volatile timestamps are ignored; actual content/status changes still cancel generation.
- Preserves v160.0.5 ZIP Worker, fallback, CRC32 and browser download/retry behaviour.

This patch does not remove or rename any existing Terravex panel, CAD builder, solver, field-sheet engine, evidence module, HTML or CSS.

## QA
JavaScript syntax, Chromium package generation/download, volatile timestamp/camera mutation, real input mutation cancellation, and ZIP CRC/content checks should be run. Live deployed-origin testing remains dependent on the deployed repository serving this exact replacement file.
