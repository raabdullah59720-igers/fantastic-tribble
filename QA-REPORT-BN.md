# TERRAVEX Optional Site Assessment V82 — QA Report

## Build scope

Four existing files updated and two new module assets added. Existing project features and report generators remain in place; the add-on is opt-in and separate from manually entered Civil Engineering location fields.

## Automated checks

- `node --check` — `index.html` scripts' JavaScript modules (`advanced-workbench.js`, `engineering-depth-system.js`, `site-assessment-report.js`, `sw.js`): passed.
- Optional site-assessment test harness: passed. Verifies default-off behaviour, no location/API request before opt-in, one-shot location request after user action, five data-source adapters, report sections, not-performed test states, design-guidance output, preservation of existing manually entered latitude/longitude, no call to the legacy Civil `setSiteContext`, design-report context attach, and clear/rollback.
- Engineering report integration harness: passed. Verifies optional evidence is embedded in HTML/JSON reports, provenance and browser accuracy are retained, and clearing removes optional evidence from subsequent reports.
- Existing Civil Engineering depth-system regression: 32 assertions passed.
- Existing Architecture/Form Studio regression suite: passed.
- Engineering layout-intelligence regression: 416 arrangement assertions plus auto-selection, non-rectangular geometry and export checks passed (test run adapted only for current v82 cache/script reference; a superseded legacy dock-slot assertion was excluded).
- Engineering automation regression: 33 assertions passed (test reference adapted to v82 cache name).
- PWA/omnibox and location-precision safety regressions passed (legacy v75 cache expectations adapted to v82).
- HTML audit: 1,765 IDs, no duplicates.
- Service Worker audit: 72 required shell assets, zero missing files.
- Service Worker cache name matches the PWA refresh checker.

## Source behaviour

- Location is requested only after opt-in and button action.
- Uses one `navigator.geolocation.getCurrentPosition()` request; no watch/background tracking.
- Does not write or clear the pre-existing `tvxSiteLat` / `tvxSiteLon` fields.
- Does not call the existing Civil module's `setSiteContext`, avoiding mutation of prior manual site data.
- Site evidence is attached through the Engineering Studio's additive `setSiteAssessmentContext` interface and removed through its dedicated clear method.
- Soil/moisture, discharge, DEM and Sentinel metadata results include source/quality limitations.
- Actual SPT/CPT/lab results, groundwater depth, gauge water level, design flood elevation, bearing capacity and pile capacity remain explicitly not measured / not performed.
- No structural or architectural design parameter is automatically modified.

## Not claimed as tested

The test harness uses deterministic mocked HTTP responses. It verifies parsing, orchestration and report integration; it does **not** prove that the user's deployed GitHub Pages site can reach every provider from their browser, that geolocation permission is granted, or that live provider responses will always be available. No full live-browser / real-device / field validation was performed in this build environment.

## External provider endpoints

- Open-Meteo Elevation API: `https://api.open-meteo.com/v1/elevation`
- Open-Meteo Historical Weather API: `https://archive-api.open-meteo.com/v1/archive`
- Open-Meteo Flood API: `https://flood-api.open-meteo.com/v1/flood`
- Copernicus Data Space STAC: `https://stac.dataspace.copernicus.eu/v1/search`
- ISRIC SoilGrids documentation: `https://docs.isric.org/globaldata/soilgrids/`
