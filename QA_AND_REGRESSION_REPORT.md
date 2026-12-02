# v101.1 Hotfix QA / Regression Report

## Checks performed in this environment
- `node --check terravax-ai-live-3d-monitor-v101.js`
- `node tests/v101-monitor.test.cjs`
- `node tests/installer-static.test.cjs`
- ZIP extraction and archive integrity check
- SHA-256 generation and independent archive listing

## Regression coverage
- Workbench source and geometry normalization.
- Line, closed polyline and 3D polyline handling.
- Genuine non-planar Z-depth guard; planar-only geometry is not treated as a solid.
- v90, v91, v92, v100 API detection; absent engines remain `not-loaded`.
- Getter exceptions remain visible as `error`.
- Mount-lifecycle fix: `mount()` rechecks the actual target/root attachment even when an earlier mount flag is set.
- Document-level MutationObserver and periodic recovery detect AEC page replacement / monitor detachment and remount the monitor.
- Existing window-level event listeners are not duplicated during remount.
- Installer static checks cover expected anchor guard, index+asset backups, cache-busting link refresh, rollback, and service-worker no-touch.

## Not verified
- The actual user TerraVex source `index.html` was not available in this build session, so a full app integration test could not be run.
- Windows PowerShell runtime, actual Chrome rendering, GitHub Pages deployment, and browser engine globals v90-v100 are not verified here.
- The monitor reads exposed APIs; it does not calculate FEM, certify code compliance, approve construction, or create a signed engineering design report.
