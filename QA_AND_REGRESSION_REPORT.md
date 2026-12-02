# v101 QA / Regression Report

## Automated checks

Run from the patch directory:

```bash
node --check terravax-ai-live-3d-monitor-v101.js
node tests/v101-monitor.test.cjs
```

The regression harness verifies:
- v101 public API registration.
- Parent AEC workbench source + geometry synchronization.
- LINE, closed polyline and 3D polyline normalization.
- Genuine non-planar Z-depth detection versus planar-only geometry.
- v90, v91, v92 and v100 API detection; absent modules remain `not-loaded`.
- Getter exceptions surface as `error` rather than being reported as successful analysis.
- Explicit engineering limitations remain present in exported data.

## Static / packaging checks

- JS syntax: run `node --check` before packaging.
- Installer target guard: verifies expected `id="page-aecworkbench"` before any writes.
- Idempotence: CSS/JS tags are inserted only once; repeated install refreshes only the new v101 assets.
- Rollback: pre-v101 `index.html` backup restored and v101 assets removed.
- ZIP integrity and SHA-256 are checked during release packaging.

## Not verified in this execution environment

- This environment does not contain the actual TerraVex source archive / `index.html` for a full real-app integration test. Installer target and runtime API assumptions are explicitly guarded, but the actual repository must pass the installer preflight.
- Native desktop browser rendering and live GitHub Pages deployment are not verified here.
- Real application v90-v100 engine availability depends on the user's deployed code and current page session.
- No independent structural analysis, engineering code verification, design certification, field testing or physical sensor connection is performed by this monitor.

Additional installer static test:

```bash
node tests/installer-static.test.cjs
```

PowerShell execution itself is not available in the build container; the `.ps1` script is supplied for the user's Windows PowerShell environment and has not been represented as executed here.
