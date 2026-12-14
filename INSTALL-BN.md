# TERRAVEX FIELD PACKAGE DOWNLOAD FIX · v160.0.5

Patch-only release. Replace both matching files in the repository root.

## What this patch changes
- Fingerprint ignores only the volatile Engineering Workspace `generatedAt` timestamp; selected file, file count, names, extensions, hashes, statuses and sizes remain protected.
- Keeps the attached-anchor / delayed Blob URL revocation download hand-off.
- Adds a visible **DOWNLOAD READY FIELD PACKAGE** retry button after ZIP generation. If Chrome blocks the delayed automatic download after the long build process, the user can click the new button for a fresh browser gesture. The Blob is held in memory until a new generation or source-input invalidation.
- Uses lookup-table IEEE CRC32 in both the Web Worker and asynchronous fallback path.
- Raises the ZIP Worker entry-count ceiling to 65,535 to match the main ZIP validator.
- Worker timeout is reduced from 240 seconds to 120 seconds before the safe asynchronous fallback is used.

## Files to replace
- `engineering-output-command-center-v143.js`
- `engineering-output-zip-worker-v138.js`

Replace these two files in the app repository root together. Do not remove or rename other app files. Deploy, then hard-refresh. If the service worker serves old JavaScript, update the existing app-script cache via the normal release process; do not clear Local Storage or IndexedDB.

## Test boundary
- JavaScript syntax, ZIP worker execution, 600-file UTF-8 fixture archive, CRC32 known vector and ZIP CRC/content checks pass.
- Chromium can run the asynchronous worker/download flow in an isolated harness; normal site/local URL navigation is blocked by this environment with `ERR_BLOCKED_BY_ADMINISTRATOR`, so final deployed-origin confirmation must still be made after installation.
- Output remains source-derived coordination material, not construction approval.
