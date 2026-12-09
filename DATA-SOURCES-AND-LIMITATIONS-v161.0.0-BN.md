# Data Sources & Limitations — v161.0.0

| Function | Source used by current code | What it provides | Important limit |
|---|---|---|---|
| Satellite base map | Esri World Imagery tile service | Online satellite/orthophoto map tiles | Provider coverage, date, resolution, licence and network vary |
| Street/context map | OpenStreetMap tile service | Context streets and labels | Not a cadastral or surveyed base |
| Dated optical overlay | NASA GIBS MODIS Terra Corrected Reflectance True Color WMS | Dated broad-scale MODIS layer | Not live imagery; coarse resolution |
| Place search | Photon / OpenStreetMap geocoding | Candidate place/address coordinates | Result quality/coverage varies; verify chosen pin |
| Terrain elevation | Open-Meteo Elevation API using Copernicus DEM GLO-90 | Regional elevation context | Approx. 90 m; not parcel or construction survey |
| Optical scene discovery | Copernicus Data Space STAC Sentinel-2 L2A | Scene metadata/catalogue | No pixel classification or raster processing |
| SAR scene discovery | Copernicus Data Space STAC Sentinel-1 | Scene metadata/catalogue | No InSAR processing or deformation output |
| Global placement | WGS84 to UTM calculations in panel | Projected placement and reported transform | Not a substitute for survey control |

Satellite imagery, map tiles and catalogue records are requested from their providers at runtime. They are not embedded or redistributed in the patch ZIP. Provider availability, CORS, rate limits and terms apply.
