# TERRAVEX v120 — DXF Auto Intake QA

## Fixed
- DXF file intake now reads bytes rather than forcing DXF bytes through UTF-8 text decoding.
- ASCII and binary DXF parsing paths added.
- Common 3D entities and BLOCK/INSERT expansion added.
- Missing `$INSUNITS` no longer blocks preview; native drawing units are retained and labelled as unresolved. Global Easting/Northing output remains disabled until unit scale is known.
- Successful import automatically starts the plotting animation.
- Drag-and-drop and repeat same-file selection supported.
- Service-worker cache version bumped for v120 assets.

## Automated tests
8 scenario groups pass, covering the following:
- ASCII DXF / units metadata.
- 3DFACE and 3D POLYLINE Z coordinates.
- BLOCK + INSERT transform / inherited layer.
- Binary DXF header + group-code decoding.
- Missing units native-coordinate parse.
- Invalid/renamed non-DXF rejection.
- HTML asset references and service-worker cache wiring.

## Scope and limitations
ACIS `3DSOLID`, `REGION`, `BODY`, proxy entities and unsupported HATCH/SURFACE/MESH variants are not fully tessellated by this client-side parser. The parser reports unsupported objects rather than creating substitute geometry. DXF-only data cannot supply approved site survey control, CRS, benchmark, tolerances or a verified construction method.

## Regression verification
- Original v118 plotting regression suite: 24/24 pass.
- Existing v119 model-intake suite: 9/9 pass.
- v120 DXF auto-intake suite: 8/8 scenario groups pass.
- Service-worker required shell: 126/126 assets present in the merged baseline + v119 + v120 view.

Local Node test: `QA/test-site-plotting-animation-studio-v120.cjs`. Browser rendering, the user's specific DXF file, AutoCAD round-trip and field trials have not been performed.
