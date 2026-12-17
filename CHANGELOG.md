# Changelog — v165.0.0

## Field Package generation

- Removed `live3dMonitor.cameraState` and `autoRotate` from the model revision fingerprint. These are presentation controls and do not define CAD or engineering-model identity.
- Removed the volatile Project Workspace `getSolverSnapshot().generatedAt` value from the fingerprint. That API generates a new timestamp every read, so including it caused false stale-project cancellation.
- Kept substantive workspace identity and source revision fields in the fingerprint: project, selected file, source count, file names/extensions/hashes/statuses/sizes, plus the other canonical model, selected-design and engineering input basis.
- Added field-level fingerprint-change diagnostics to make genuine revision mismatch easier to identify.
- Increased the worker timeout for large field packages and retained explicit size/entry limits.
- Added a repository-root-relative ZIP worker URL, worker error/message-error handling, and fallback generation.
- Added ZIP blob validation before download, including central-directory and entry-count checks.
- Added duplicate-path and unsafe-path checks and efficient table-based CRC32 handling in the worker/fallback.
- Added package manifest provenance fields for delivery patch and ZIP worker version `165.0.0`.

## GitHub Pages / PWA

- Added `terravex-production-deployment-guard-v165.js` as a non-blocking path/resource diagnostic.
- Added the deployment guard to `index.html` and the required service-worker shell.
- Advanced the service-worker cache to `terravex-apex-shell-v205-0-0-field-delivery-deployment`.
- Preserved relative manifest start URL and scope behavior for project/repository subpaths.

## Cumulative v164 recovery retained

- Selected-design persistence recovery.
- Existing 2D and 3D DXF export paths.
- Complete HTML report export and fallback.
- Existing export status/error handling.

## Explicit non-changes

- No existing application panel, language, CAD engine, report engine, or PWA manifest was removed.
- No engineering HOLD, missing-input or code-compliance state was silently converted to PASS.
