# TerraVex v101.2 QA / Regression Report

## Automated checks

- `node --check terravax-ai-live-3d-monitor-v101.js` — PASS.
- `node tests/v101-monitor.test.cjs` — PASS: workbench sync, line/polyline normalization, genuine Z-depth guard, v90/v91/v92/v100 getter detection, missing-engine and getter-error handling.
- `node tests/installer-static.test.cjs` — PASS: exact-title target guard, legacy fallback, bounded source scan, cache-busting, rollback and service-worker no-touch.
- `node tests/target-detection.test.cjs` — PASS: heading ancestor with alternate ID resolves; non-heading page title match resolves; legacy page ID fallback resolves.
- ZIP archive integrity, extracted file inventory and SHA-256 — checked separately at packaging.

## v101.2 fixes

- Removed runtime dependency on one hard-coded DOM page ID.
- Target resolution is heading-first (to avoid sidebar/menu labels), then page/section title matching, and uses the legacy ID only as fallback.
- API diagnostics distinguish runtime load, target found, mount completed and visibility.
- Recovery timer runs even if initial target detection fails, so later tab/page activation can be detected.
- Existing monitor node is moved/reused rather than duplicated if the host container changes.
- Per-page MutationObserver/ResizeObserver are disconnected and re-bound on target moves.
- Installer validates target evidence in actual repository source and excludes its own files from that search.
- Installer writes only after all preflight checks and creates v101.2 rollback copies.

## Not verified in this environment

- Windows PowerShell execution; PowerShell runtime is unavailable in this Linux container.
- Full user TerraVex browser integration and actual section ID, because the latest source ZIP is not present in this session.
- Chrome/Edge visual rendering, service-worker cache state, GitHub Pages deployment, GPU/WebGL and v90–v100 live module globals.

## Engineering boundary

This is an integration/monitor layer, not an engineering solver. It does not calculate FEM, perform structural code checks, validate design safety, certify construction readiness or generate a signed professional design certificate. Engine API presence does not equal a passed design check.
