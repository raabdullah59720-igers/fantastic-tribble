# Devil's Advocate Review — TERRAVEX v161.0.0

## Release judgement

**Conditionally suitable as a first geospatial/DXF visualization release. Not a complete APEX digital-twin or survey-grade engineering platform.**

## Key risks and mitigations

1. **DXF entity coverage:** The parser normalizes supported geometric entities (LINE, POLYLINE/LWPOLYLINE, ARC, CIRCLE, POINT, 3DFACE and SOLID). Some text/dimension/block/mesh/complex objects are reported as unsupported or omitted from the normalized georeferenced copy. The original DXF is retained in the downloaded package.
2. **Footprint identification:** The largest closed polyline is a candidate footprint only. If no closed polyline exists, the extents rectangle is only a visual proxy. It is not a cadastral boundary or surveyed footprint.
3. **Georeferencing:** One-point placement is approximate and assumes correct known scale/orientation. Multi-point fit reports an RMS residual but does not itself prove control-point survey accuracy. Independent checkpoints are recommended.
4. **Coordinate systems:** UTM transformation is used within the standard UTM latitude range (80°S to 84°N). High-latitude/polar CRS workflows are not provided. Vertical datum details from the DEM provider are not independently confirmed.
5. **Terrain:** GLO-90 is approximately 90 m regional terrain context. It is not suitable for parcel contours, building benchmarks, footing levels or construction setting-out.
6. **Hydrology:** Current flow vectors are a coarse local DEM-based screening. No calibrated runoff, hydraulic depth, velocity, capacity or drainage design is generated.
7. **Sentinel data:** Sentinel-1/2 search returns scene catalogue metadata only. It does not process Sentinel raster pixels, classify land cover or calculate InSAR displacement.
8. **Satellite display:** The map uses online provider tiles. Availability, resolution, licensing, date and CORS are external dependencies. The imagery is not a live video feed and is not redistributed in the ZIP.
9. **3D rendering:** The panel previews supported DXF geometry and terrain context. DXF 2D geometry remains planar unless the source contains Z geometry. It does not infer complete building walls/materials/BIM objects from a floor plan.
10. **Revit:** DXF is not native editable Revit BIM. RVT/IFC generation is not part of this release.
11. **Existing 3D monitor integration:** Site context can be shared; geometry overlay is only applied if a safe current model/footprint match is available. Otherwise the panel reports the reason.
12. **Browser/runtime:** Syntax, parser, export fixture and static integration tests passed, but hosted production browser and AutoCAD Desktop acceptance remain pending.

## Mandatory next acceptance gates

- Run this patch on the deployed GitHub Pages app over HTTPS.
- Upload representative DXF files from the user's own projects (2D, 3D, mixed layers, colours, blocks and dimensions).
- Confirm browser provider requests and location permissions.
- Open exported DXF in AutoCAD Desktop and verify geometry, units, layers, colour and plotting.
- Validate location alignment against independent RTK/Total Station control before construction use.

Do not label this release as 100% accurate or construction-ready.
