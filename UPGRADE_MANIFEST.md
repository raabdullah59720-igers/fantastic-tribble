# TerraVex v101.2 Upgrade Manifest

- Version: `v101.2-target-recovery`
- Goal: resolve the actual AI-Assisted Engineering Design & Construction Preparation System host container without assuming a single DOM ID.
- Runtime: `terravax-ai-live-3d-monitor-v101.js`, `terravax-ai-live-3d-monitor-v101.css`.
- Installer: `Install-TerraVex-v101.ps1`.
- Target resolution order: exact AEC heading ancestor first; then title-matched page/section containers; legacy `#page-aecworkbench` fallback.
- Lifecycle: document-level MutationObserver plus periodic 1.8 s recovery; safe existing-node reuse; no duplicate monitor root.
- Diagnostics: `getMountStatus()` returns runtimeLoaded, targetFound, mounted, targetId, targetKind, reason, monitorId, monitorInDocument, lastError.
- Engine behaviour: read-only snapshots from exposed v90–v100 APIs; no new structural solver or fake results.
- Geometry safety: planar 2D remains planar; OBJ available only with actual non-planar Z coordinates and represents wire geometry, not a solid mesh.
- Exports: SVG, OBJ wire geometry, section-wise CSV, JSON, print-ready HTML/PDF workflow.
- Installer safeguards: source evidence search excludes this patch's own runtime/docs/tests; bounded to 600 source candidates; validates head/body and duplicate-free final tags before writing; backups are `.pre-v101.2.bak`.
- Cache-busting: JS/CSS link query `v=101.2`.
- Service worker: not modified to avoid unknown cache-strategy regressions.
- Rollback: restore `index.html`, JS and CSS pre-v101.2 backups.
- Deployment caveat: no current user app source archive was supplied in this turn; actual integration on their full app and GitHub Pages must be verified after install.
