# QA Report — TERRAVEX v161.0.0

## Test summary

| Test | Result | Evidence |
|---|---|---|
| JavaScript syntax: new panel | PASS | `node --check` |
| JavaScript syntax: app shell | PASS | `node --check app.js` |
| JavaScript syntax: service worker | PASS | `node --check sw.js` |
| DXF core parser / arc tessellation | PASS | `QA/results/core-test.json` |
| WGS84 ↔ UTM round-trip | PASS | `QA/results/core-test.json` |
| Zero latitude/longitude handling | PASS | `QA/results/core-test.json` |
| Multi-point similarity transform | PASS | RMS ≈ 7.60e-8 m on synthetic test fixture |
| Collinear control-point rejection | PASS | `QA/results/core-test.json` |
| Terrain request grid generation | PASS | 81 sample locations generated |
| Integrated page/nav/module registration | PASS | `QA/results/integration-test.json` |
| Existing HTML ID preservation | PASS | `QA/results/id-audit-v161.json` |
| Georeferenced DXF generation | PASS | `QA/results/export-test.json` |
| Independent DXF parser (`ezdxf 1.4.4`) | PASS | `QA/results/ezdxf-validation.json` |
| ZIP store integrity | PASS | Core fixture ZIP generated |

## Preservation audit

- Original baseline HTML IDs: 2,095.
- IDs retained: 2,095 / 2,095.
- New IDs introduced by the panel: 73.
- Duplicate IDs: 0.
- Original IDs removed: 0.
- Main panel navigation entry: exactly 1.
- Main panel page root: exactly 1.
- Submodule tabs: 5 (`site`, `terrain`, `hydro`, `sar`, `design`).

## DXF export fixture

The synthetic 2D/3D DXF fixture produced a georeferenced DXF with:

- 83 model-space entities.
- 5 layers.
- `$INSUNITS = 6` (metres).
- 84 parsed line segments and 1 3DFACE.
- A transformed geometry bounding box with finite coordinates.
- Independent `ezdxf 1.4.4` parser: 0 errors.

The fixture is a deterministic software test, not a real project or a survey accuracy certification.

## Functionality present in this first release

- One new APEX Satellite Engineering main panel with five module tabs.
- DXF ASCII parser, source file preservation, geometry preview and unsupported-entity reporting.
- Location search/manual coordinate/map-pin/GPS workflows.
- UTM-based approximate visual placement and multi-control-point similarity transform with residual reporting.
- Leaflet map using Esri World Imagery and OpenStreetMap context, plus dated NASA MODIS WMS overlay option.
- Approx. 90 m Copernicus DEM GLO-90 regional elevation sampling via Open-Meteo.
- Coarse D8-style local terrain drainage screening.
- Sentinel-1/2 Copernicus STAC catalogue metadata search.
- Original-colour-aware DXF line/face 3D preview via existing Three.js loader, with 2D fallback.
- Georeferenced DXF + GeoJSON footprint when available + metadata/CSV/source DXF package.
- Existing Live 3D context-share bridge where safe matching is available.

## Not tested / not implemented in this release

- Hosted production browser end-to-end test.
- Actual AutoCAD Desktop opening/printing test.
- Autodesk Revit CAD-link or native RVT test.
- Satellite provider uptime, CORS, global coverage and licensed commercial imagery.
- Full optical image classification or building extraction.
- Pixel-level Sentinel-2 raster processing.
- InSAR displacement/time-series processing.
- Calibrated hydrological/hydraulic flood model, discharge or flood depth.
- Survey-grade RTK/Total Station control.
- Native IFC/RVT building BIM generation.
- Satellite imagery texture-draped into the 3D terrain renderer.

Those limitations are intentionally disclosed and must not be represented as completed functionality.
