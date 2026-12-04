# TERRAVEX Site Plotting Animation Studio v119 — QA Report

## Delivered scope

- Moved the existing plotting workspace out of the Engineering Studio into a standalone `page-siteplot` page.
- Added a dedicated sidebar entry and updated the existing engineering output-dock shortcut to open the standalone page.
- Added OBJ and ASCII/Binary STL intake, including source grouping/elevation-band display stages and explicit unit/up-axis review.
- Retained the existing ASCII DXF, SVG, GeoJSON/JSON and coordinate CSV workflows.
- Added a native Three.js WebGL monitor layer with orbit/zoom/reset interaction, staged geometry visibility, batched geometry groups, WebGL PNG capture and MediaRecorder video capture where supported.
- Kept the existing isometric canvas monitor as fallback.
- Updated the service-worker cache key and shell assets for v119.

## Automated checks run

| Check | Result |
|---|---:|
| v119 3D intake / stage tests | 9 / 9 PASS |
| v118 parser / workflow regression tests | 24 / 24 PASS |
| JavaScript syntax checks | PASS |
| Service-worker required asset audit | PASS after excluding 3 absent baseline v113 paths |

## Supported intake in this release

- 3D: OBJ, ASCII STL, Binary STL, and supported 3D ASCII DXF entities.
- Existing 2D/vector: ASCII DXF, SVG, GeoJSON, supported JSON entity structures, coordinate CSV.
- Not directly parsed: IFC, STEP, GLB/GLTF, DWG, RVT, PDF.

## Verification boundary

The automated tests exercise parser logic, unit conversions, Y-up to Z-up transform, source grouping/elevation-band staging, explicit HOLD status for missing field observations, unsupported-format rejection, and legacy DXF regression behaviour.

A live Chrome/Edge session, actual GPU/WebGL render, external Three.js CDN availability, browser MediaRecorder codec support, video file playback, AutoCAD/IFC interoperability, and physical field stakeout were not executed in this environment. These remain deployment/browser acceptance checks.

## Engineering limitations

The visual sequence is source-geometry progression, not an inferred or certified construction methodology. Source groups/elevation bands are provisional display order only. Survey controls, project CRS, approved origin, scale factor, real site boundary and field observations must be supplied and independently checked. Missing source information remains flagged rather than fabricated.


## Baseline issue observed

The supplied baseline `index.html` still references three v113 assets that are not present in the supplied ZIP: `engineering-computational-design-accuracy-core-v113.js`, `engineering-computational-design-accuracy-core-v113.css`, and `engineering-computational-engineering-registry-v113.json`. They were not invented or replaced in this plotting-only patch. Their absent paths were removed from the service worker's REQUIRED_SHELL list so they do not prevent the v119 service worker from installing; the pre-existing HTML references may still request those missing files and remain a separate baseline issue.
