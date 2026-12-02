# QA and Regression Report — v102.1.0

## Automated results

Six Node.js test scripts were run locally:

1. `accuracy-cross-validation.test.cjs` — EMSC property normalization; USGS/EMSC time-distance matching; magnitude disagreement flag; MiniSEED-2 fixed-header parsing; D/R/Q/M quality indicator semantics; timestamp correction application/non-application; data-quality flag handling; station identity match/mismatch; invalid day-of-year rejection; all four FFWC water-level bands; invalid numeric input.
2. `core.test.cjs` — prior v102 USGS normalization, alert classification, station inventory parsing, SeedLink packet framing and v4 station handshake queue.
3. `installer-v1021-static.test.cjs` — v102 baseline requirement, root/anchor guard, backup/rollback markers, exact asset references and prior module/service-worker isolation.
4. `mount-smoke.test.cjs` — mocked DOM mount, launcher/panel creation, event listener wiring, public status API and truthful empty startup state.
5. `panel-markup.test.cjs` — all panel tabs, isolated CSS namespace, 41 unique DOM IDs.
6. `runtime-static.test.cjs` — source coverage, protocol handshake, data-provenance wording, non-prediction guard, regional tsunami notification filter, flood interface and no-seismogram guard.

**Result: all test scripts passed.** JavaScript syntax checks passed for both runtime files. CSS parser and ZIP extraction/integrity checks are performed in the packaging verification step. MiniSEED-2 time correction uses the 0.0001-second fixed-header unit and respects the activity flag indicating whether correction was already applied.

## What this does not prove

- PowerShell installer execution on Windows was not performed in this Linux build environment unless `pwsh` is available; static installer checks do not replace execution in the user's repository.
- The actual GitHub Pages deployment, Chrome/Edge rendering, CORS availability, live EMSC/USGS/NOAA data, EarthScope WSS connection, real MiniSEED record stream and FFWC portal access were not tested against the user's app.
- No live seismic waveform decoding, instrument response calibration, PGA/PGV computation, earthquake early-warning algorithm or tsunami/flood evacuation certification is included.
- A source link or iframe does not constitute an authenticated data connection.

## Regression boundary

The patch updates three named v102 runtime assets and cache query strings in `index.html` only. It does not modify `sw.js`, v90–v101 modules, other app panels or project data. The installer keeps an external local backup and rollback path.
