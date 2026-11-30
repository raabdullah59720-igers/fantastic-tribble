# TERRAVEX APEX — Optional Location-Based Site Assessment V82

## কী যোগ হয়েছে

Engineering Workspace-এর Location & Remote-Sensing Intelligence অংশে একটি **ঐচ্ছিক** Site Assessment workflow যুক্ত হয়েছে। এটি default-এ বন্ধ থাকে। ব্যবহারকারী checkbox Enable করে `GET LOCATION & GENERATE SITE REPORTS` চাপলেই browser একবারের location permission চায়। অনুমতি না দিলে বা location না পেলে remote API request পাঠানো হয় না।

একটি successful location fix-এর পরে public services থেকে নিচের site-context সংগ্রহের চেষ্টা হয়:

1. **Terrain / elevation:** Open-Meteo Elevation API, Copernicus DEM GLO-90 ভিত্তিক ৯টি নিকটবর্তী elevation sample। আনুমানিক slope/relief; parcel survey নয়।
2. **Rainfall / soil-moisture context:** Open-Meteo Historical Weather API-এর ERA5 reanalysis; প্রায় ৩০ দিনের regional model series। Soil moisture হলো model estimate, soil test নয়।
3. **River hydrology:** Open-Meteo Flood API / GloFAS river discharge series; discharge m³/s, water level নয়।
4. **Sentinel-1 catalogue:** Copernicus Data Space STAC-এ Sentinel-1 GRD scene metadata search।
5. **Sentinel-2 catalogue:** Copernicus Data Space STAC-এ Sentinel-2 L2A scene metadata search।

প্রতিটি source-এর ফল `AVAILABLE`, `NO_MATCHING_SCENES`, `UNAVAILABLE` বা নির্দিষ্ট limitation-সহ report-এ দেখানো হয়। একটি source ব্যর্থ হলে অন্য source-এর ফল report-এ রাখা হয়।

## কোন রিপোর্টে যুক্ত হয়

- Civil Engineering Companion: Final HTML report এবং JSON report-এ `optionalSiteAssessment` evidence ও print section যুক্ত হয়।
- Engineering Studio: Final HTML report এবং JSON design report-এ optional location, terrain, rainfall/soil-moisture, hydrology, satellite catalogue metadata এবং design-coordination notes যুক্ত হয়।
- Composed Catalogue Design: Export HTML technical report-এ একই site-assessment section যুক্ত হয়।

**Design integration মানে স্বয়ংক্রিয় structural redesign নয়।** রিপোর্ট terrain/drainage/flood/soil review-এর জন্য design coordination prompt দেয়। এটি plot geometry, orientation, storey count, structural member, reinforcement, foundation size, load, pile length বা bearing capacity নিজে থেকে বদলায় না। দায়িত্বপ্রাপ্ত engineer অনুমোদন করে আলাদা করে design model update করবেন।

## Location & privacy আচরণ

- Checkbox default-এ unchecked।
- Enable করা যথেষ্ট নয়; Run button চাপলে তবেই একবার `getCurrentPosition()` চালু হয়।
- `watchPosition()` নেই; background tracking নেই।
- `localStorage`, cookie বা persistent browser location save করা হয় না।
- Coordinates public data provider-এর request-এ পাঠানো হয়; panel-এ provider ও privacy notice দেখানো আছে।
- `CLEAR OPTIONAL SITE REPORT` বর্তমান page memory এবং future report-export context থেকে ঐচ্ছিক report সরিয়ে দেয়।
- Browser location accuracy survey accuracy নয়। এটি GPS, Wi-Fi, mobile network বা browser/provider location estimate হতে পারে।

## গুরুত্বপূর্ণ Engineering Limitations

এই workflow-কে preliminary remote-context assessment হিসেবে ধরতে হবে। এটি নিচের কোনো field/lab test তৈরি করে না:

- Borehole log / soil stratigraphy
- SPT N-value / CPT / CPTu
- Grain-size distribution / Atterberg limits
- Natural moisture / density / consolidation / shear / permeability
- Groundwater depth বা seasonal high water table
- Surveyed water-level stage / river gauge datum
- Flood depth / design flood level / return-period design flood
- Allowable bearing pressure / settlement / pile capacity
- Site-specific geological or geotechnical certification

SoilGrids point-query beta REST service-কে `PAUSED` status দেওয়া হয়েছে; কোনো numeric SoilGrids property কল্পনা করে report-এ ঢোকানো হয় না। Official SoilGrids maps/WMS/WCS আলাদা reference হিসেবে রাখা হয়েছে।

ERA5 grid regional / coarse; GloFAS river-discharge cell nearby river-এর হতে পারে, selected property boundary বা একই channel নিশ্চিত নয়। Sentinel STAC result হলো **scene catalogue metadata**—কোনো imagery pixel download, SAR/optical classification, surface-water extraction বা land-cover detection নয়।

## Installation

1. GitHub repository-এর বর্তমান version ZIP/branch backup নাও।
2. Upgrade ZIP extract করো।
3. `REPLACE_IN_PROJECT_ROOT/`-এর চারটি existing file repository root-এ replace করো:
   - `index.html`
   - `advanced-workbench.js`
   - `engineering-depth-system.js`
   - `sw.js`
4. একই folder-এর দুটি নতুন file repository root-এ add করো:
   - `site-assessment-report.js`
   - `site-assessment-report.css`
5. Commit & Push করে GitHub Pages deployment শেষ হতে দাও।
6. Site HTTPS address-এ খুলে Engineering Project Workspace → Location & Remote-Sensing Intelligence section-এ যাও।
7. `ENABLE OPTIONAL SITE ASSESSMENT` checkbox select করে `GET LOCATION & GENERATE SITE REPORTS` চাপো এবং browser permission চাইলে Allow দাও।
8. Report complete হলে Civil Final HTML/JSON অথবা Engineering Studio HTML/JSON export করো। নতুন report-এ optional site section থাকবে।
9. Remove করতে `CLEAR OPTIONAL SITE REPORT` চাপো।

`sw.js` cache name v82-এ bump করা হয়েছে। Update deploy হওয়ার পর hard refresh (`Ctrl+Shift+R`) করো। PWA Health panel-এ `Refresh cached app shell` ব্যবহার করা যায়।

## Rollback

Upgrade ZIP-এর `ROLLBACK_ORIGINAL/` folder-এ মূল uploaded Main ZIP থেকে নেওয়া চারটি original file আছে। Rollback করতে ওই চারটি file root-এ ফিরিয়ে দাও এবং নতুন `site-assessment-report.js` ও `site-assessment-report.css` delete করো; এরপর commit/push ও hard refresh করো।

## Requirements

- HTTPS (GitHub Pages default) বা localhost
- Browser Geolocation API
- Internet connection ও target public provider endpoint access
- Public API CORS/provider availability

যদি browser location permission denied হয়, location unavailable হয়, network/CORS block হয় বা provider outage থাকে, report ওই অংশে `UNAVAILABLE`/error দেখাবে। কোনো fabricated fallback value ব্যবহার করা হয় না।
