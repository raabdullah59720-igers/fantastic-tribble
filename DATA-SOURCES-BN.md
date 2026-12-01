# TERRAVEX V86 — Satellite / Remote-Sensing Data Sources & Interpretation

এই V86 release নতুন করে কোনও background satellite tracker তৈরি করে না। এটি আগের opt-in V82 Site Assessment workflow-কে Master Engineering Model ও Final Report-এর সঙ্গে যুক্ত রাখে। Browser location কেবল ব্যবহারকারী বিদ্যমান consent checkbox চালু করে Run চাপলে একবার চাওয়া হয়।

| Source | V86-এ কীভাবে ব্যবহৃত | Spatial / interpretation limit |
|---|---|---|
| Open-Meteo Elevation API / Copernicus DEM GLO-90 | একটি coordinate-এর elevation context | প্রায় 90 m DEM; parcel boundary বা construction survey নয় |
| Open-Meteo Historical Weather / ERA5 | historical rainfall ও soil-moisture model context | ERA5 0.25° (~25 km); ERA5-Land 0.1° (~11 km); reanalysis/model data, site sampling নয় |
| Open-Meteo Flood API / GloFAS v4 | modelled river discharge | 0.05° (~5 km); closest river selection ভুল হতে পারে; discharge measured water level নয় |
| Copernicus Data Space STAC | Sentinel-1 / Sentinel-2 catalogue scene metadata | catalogue discovery/metadata; এই release satellite raster download, pixel classification বা automated image interpretation করে না |

## কী অনুমান করা হবে না

- SPT N-value, CPT qc, laboratory moisture/Atterberg/grain-size/compaction/shear strength;
- Groundwater depth, measured river stage, site flood depth, design flood level;
- Soil bearing capacity, pile capacity, foundation recommendation from satellite alone;
- Surveyed parcel corners, legal boundary, exact building setback or utility location.

এগুলো report-এ `NOT MEASURED`, `NOT AVAILABLE`, `MODELLED CONTEXT` অথবা `USER / SURVEY INPUT REQUIRED` হিসেবে দেখাতে হবে।

## Official documentation

- Open-Meteo Elevation API: https://open-meteo.com/en/docs/elevation-api
- Open-Meteo Historical Weather API: https://open-meteo.com/en/docs/historical-weather-api
- Open-Meteo Flood API: https://open-meteo.com/en/docs/flood-api
- Copernicus Data Space STAC: https://documentation.dataspace.copernicus.eu/APIs/STAC.html
- Copernicus APIs overview: https://dataspace.copernicus.eu/analyse/apis

Provider results are requested only after the user opts in. Data freshness, location, response time, model, product metadata and limitations must remain attached to exported reports.
