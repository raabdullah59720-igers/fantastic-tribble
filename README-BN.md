# TERRAVEX APEX — Storm-to-Fusion Research Chamber Ready Runtime v168.0.0

**Upgrade only.** This is a GitHub-uploadable patch for a TerraVex repository already upgraded through v167.0.0. It does not contain the full app.

## What is implemented

- Restores the previously missing Storm-to-Fusion runtime JS/CSS for the existing `page-stormfusion` route.
- Adds a read-only Open-Meteo forecast connection desk with automatic connect on panel entry, manual test/refresh/disconnect, coordinate/timezone inputs, optional explicit geolocation, stale/error states and 15-minute refresh while visible/active.
- Loads the shared Three.js renderer on panel entry and uses a conceptual canvas fallback when WebGL/Three.js is unavailable.
- Adds local simulation controls, pre-check, hold/resume, safe shutdown and software-only fault test.
- Separates direct forecast cache from the Thunderstorm Energy Lab model snapshot.
- Adds a same-origin, source-validated `MODEL` and synthetic `PULSE` iframe bridge.
- Adds JSON/CSV evidence exports and explicit safety/data-source disclaimers.
- Invalidates old connection state after coordinate/timezone edits; pauses render and refresh when panel/tab is not visible.

## Verification

- Node syntax checks passed for modified JavaScript files.
- `QA/test-sfc-v168.cjs`: 49/49 automated unit and static contract checks passed.
- Full `index.html` static ID audit: 2,262 IDs, no duplicates.
- Browser end-to-end deployment/interaction acceptance was not completed in this environment. External API connectivity, CDN availability, GitHub Pages, and on-device geolocation must be confirmed after deployment.

## Non-goals / limits

This is not a fusion reactor interface, validated plasma model, real lightning detector, lightning energy recovery device or plant digital twin. Weather forecast fields are environmental context only. The energy balance is an illustrative arithmetic scenario; temperature is metadata only. No physical hardware or facility-control endpoint exists.

See `DOCS/INSTALL-BN.md` and `DOCS/CONNECTION-AND-SAFETY-BN.md` before deployment.
