# Upgrade Manifest — TerraVex v101.1

- Purpose: persistence hotfix for the v101 AI-Assisted Engineering Live 3D Monitor.
- Target page anchor: `page-aecworkbench`.
- Runtime assets: `terravax-ai-live-3d-monitor-v101.js`, `terravax-ai-live-3d-monitor-v101.css`.
- Installer: `Install-TerraVex-v101.ps1`.
- Integration: read-only AEC workbench / engine API observation; no existing v90-v100 module source is overwritten.
- Fix: global document MutationObserver remounts detached monitor UI after host page re-render; timer also checks current target; no duplicate global resize/custom event listeners on remount.
- Cache: installer upgrades asset query strings to `v=101.1`.
- Rollback: backs up and restores index.html and prior runtime assets where available.
- Safety: abort if expected AEC workbench anchor is absent; no forced mount into a guessed page.
- Service worker: not modified.
