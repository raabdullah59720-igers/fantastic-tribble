# Upgrade Manifest — v102.1.0

**Product:** TerraVex Multi-Hazard Earth Intelligence Panel  
**Patch type:** Additive accuracy / cross-validation overlay over v102.0.0  
**Patch artifact:** `TERRAVEX_V102_1_ACCURACY_CROSS_VALIDATION_PATCH_ONLY.zip`

## Included

- `terravex-multi-hazard-core-v102.js` — added EMSC event normalization, geodesic time/distance catalogue matching, MiniSEED-2 fixed-header parser, time-correction handling and data-quality flag assessment, FFWC stage classifier.
- `terravex-multi-hazard-earth-intelligence-v102.js` — EMSC catalogue fetch, USGS/EMSC event reconciliation, USGS solution metadata display, regional-text/freshness-filtered tsunami notifications, MiniSEED-2 record integrity and per-channel sequence tracking, FFWC manual stage interface, expanded status API, reduced historical notification bursts.
- `terravex-multi-hazard-earth-intelligence-v102.css` — namespaced styles for new cross-check and flood input UI only.
- `Install-TerraVex-v102.1.ps1` — verifies v102 baseline, backs up exact original index and three v102 assets, replaces only those assets and updates version query strings; supports rollback.
- `tests/` — seven automated Node.js test scripts.
- `START_HERE_BN_EN.md`, `SOURCES_AND_ENGINEERING_LIMITS.md`, `QA_AND_REGRESSION_REPORT.md`, `VERSION.txt`, `SHA256SUMS.txt`.

## Deliberately not changed

- `sw.js` / service worker
- Existing v90–v101 modules
- Existing application page navigation and unrelated panels
- Any private agency credentials or user data

## Runtime source boundaries

- USGS ComCat fast GeoJSON remains the primary automatic earthquake event feed.
- EMSC FDSN is an additional event catalogue for time/epicentre agreement. It is not a second ground-sensor array and catalogues may share contributing waveforms/stations.
- EarthScope FDSN station service is station metadata; SeedLink WSS is the optional live data stream. MiniSEED-2 fixed header is inspected, sample waveform values are not decoded or calibrated.
- NOAA Atom warnings are retained as source bulletins; notifications are freshness and regional-name filtered but their area/scope/expiry is not comprehensively decoded in this patch.
- INCOIS and BMD remain official links/portal; their internal instrument feeds are not directly ingested.
- FFWC stage checker is manual; API remains registration/schema dependent.
- NASA IMERG and GloFAS remain source context; latency and product coverage limits are disclosed.

See `SOURCES_AND_ENGINEERING_LIMITS.md` for sources, threshold details and limitations.
