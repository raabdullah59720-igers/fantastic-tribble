# TERRAVEX v165 — Complete Field Delivery & Production Deployment Upgrade

**Release:** `v165.0.0-field-delivery-deployment`  
**Delivery type:** cumulative patch-only upgrade (includes the v164 selected-design output recovery files)  
**Target:** `ENGINEERING WORKBENCH / INTEGRATED OUTPUT SYSTEM` and GitHub Pages / PWA delivery

## What this patch does

- Repairs the Field Package revision fingerprint so volatile camera presentation state and per-read `generatedAt` snapshot timestamps do not falsely cancel an otherwise unchanged project.
- Retains revision protection for actual project/model inputs, project identity, selected files, source counts, file hashes, statuses and sizes. A genuine input change still cancels a mixed-revision package.
- Makes the ZIP worker URL resolve relative to the current app root, including repository subpaths such as `/IGERS-POWERCORE/`.
- Adds worker failure/message-error/timeout handling and an asynchronous fallback path.
- Adds ZIP structure checks before download: local header, end-of-central-directory record, entry count, central-directory bounds and central header signature.
- Hardens ZIP entry handling against duplicate paths, unsafe paths and unsupported ZIP32 sizes.
- Adds a non-blocking production deployment guard for app paths, manifest scope, service worker scope and required output resources.
- Advances the service-worker shell cache to v205 and adds the new deployment guard to the required shell.
- Carries forward the v164 selected-design, 2D/3D DXF and HTML report recovery so this ZIP can be applied as one cumulative package.

## Compatibility

- Existing public output API names and legacy version ownership are retained.
- Existing CAD/report engines and unrelated application panels are not replaced.
- The existing PWA manifest already uses relative `./` start URL and scope; this patch preserves that behavior.

The source-preservation audit found all 980 original archive files still present and no source-file deletions. This is a source-integrity check, not a blanket end-to-end test of every unrelated panel.

See `UPGRADE-INSTRUCTIONS.md` before upload and `QA/` for test evidence and limitations.
