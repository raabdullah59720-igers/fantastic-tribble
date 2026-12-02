# Sources, Cross-Validation Rules and Engineering Limits — v102.1

A green source badge means the browser received a response from the named service; it does not mean that the source has complete regional coverage or that an alert is operationally verified.

## 1. Earthquake catalogues

| Source | Integration | What it provides | What this panel does |
|---|---|---|---|
| USGS ComCat GeoJSON | Automatic all-day feed, refreshed about once per minute | Published event solutions and provider metadata | Primary event list and post-event significant-event notification |
| EMSC FDSN Event | Automatic regional JSON/GeoJSON query for the previous 24 h, M≥3, 0–40°N and 60–120°E | Additional event-origin and magnitude catalogue solutions | Cross-matches with USGS when origin time differs by no more than 90 s and epicentral distance no more than 75 km |
| EarthScope FDSN Station | Station metadata query | Network/station location and site details | Bounded station inventory, not proof of continuous stream availability |
| EarthScope SeedLink v4 over WSS | Manual user connection; one shared connection; up to 12 selected stations and vertical channels | Real-time miniSEED packets available through the export service | Counts packets and inspects MiniSEED-2 fixed headers/record metadata; does not decode sample arrays |

### Catalogue reconciliation

- `TWO_CATALOGUES_MATCH` means the EMSC and USGS event reports meet the configured origin-time and epicentral-distance tolerances.
- Magnitude difference greater than 1.0 is labelled `REVIEW_DISAGREEMENT`.
- No match is `USGS_ONLY` and may mean coverage/timing differences, not that the earthquake did not occur.
- The two catalogues may contain the same contributing network observations. Agreement is not an independent instrument confirmation, not a location inversion, and not an event probability.
- The tolerances (90 s / 75 km / 1.0 magnitude unit) are monitor screening settings, not universal seismological acceptance criteria.
- USGS `nst`, `gap`, `rms`, `magError`, `horizontalError`, `timeError` are shown only where available. Unknown values remain unknown; no synthetic confidence percent or quality grade is generated.

### MiniSEED quality scope

For MiniSEED-2 data records the monitor reads the fixed header and Blockette 1000 when present: year/day-of-year, clock fields, activity/I/O/data-quality flags, signed time correction, sample count/rate, station/network/channel, data offset, encoding, byte order and record length. The signed time correction is applied only when the fixed-header activity flag does not say it has already been applied (correction units: 0.0001 s). D/R/Q/M are valid quality/publication indicators with different meanings; Q is quality-controlled data and is not rejected simply for being Q. Data-quality flags such as missing/padded samples, telemetry sync error and questionable time tag are surfaced as record-review issues. Other checks include malformed header/date, invalid offsets, station mismatch, implausible rate/time, and record-length mismatch. It also tracks SeedLink sequence movement per station/channel where the header permits that mapping.

A SeedLink sequence discontinuity is not automatically treated as data loss; the protocol specification explicitly cautions that a sequence gap does not necessarily imply missing packets. The MiniSEED fixed-header time correction is applied for timestamp assessment; this is not a substitute for station clock correction metadata or full waveform quality control. The monitor does not decode waveform samples, calibrate sensor response, remove instrument response, compute ground acceleration/velocity, run a certified detector, or produce a seismogram. MiniSEED-3 headers are not decoded by this module and are shown as unsupported for record-level QC.

## 2. Tsunami bulletins

- NOAA/PTWC and NOAA/NTWC Atom bulletin feeds are displayed with source attribution. Their warning-centre coverage is not equivalent to a Bangladesh national warning.
- The panel still displays recent bulletin items for awareness. Atom entry age alone does not prove an item is currently valid, and this patch does not comprehensively parse CAP expiry/status/area polygons.
- A browser notification now requires a new item within the last 60 minutes, a warning/watch/advisory classification, and an explicit regional-name match in title/summary (Bangladesh, Bay of Bengal, Andaman, Nicobar, Myanmar, Cox's Bazar, Chattogram/Chittagong). This is a text filter, not authoritative geospatial impact analysis.
- Such a notification is explicitly a regional text match, not a Bangladesh warning. Verify current warning level, scope, expiry and local instructions with BMD/INCOIS/DDM.
- INCOIS/ITEWC is the regional Indian Ocean tsunami provider; its internal seismic, bottom-pressure recorder and tide-gauge telemetry is not connected to this public panel unless an official API feed is provided. BMD remains Bangladesh's national source.

## 3. Flood stage cross-check

The manual input checker follows the FFWC/BWDB published station danger-level categories:

| Difference `observed level - danger level` | FFWC band |
|---|---|
| Less than −0.50 m | Normal |
| −0.50 m up to but below 0 m | Warning |
| 0 m through +1.00 m | Flood |
| More than +1.00 m | Severe Flood |

Inputs must refer to the same gauge station, datum and metres. The user must provide station name and observation time. This panel marks values older than six hours or future-dated as stale/invalid. The six-hour freshness rule is a TerraVex display safeguard, not an official FFWC data-validity standard. The tool does not fetch an FFWC API, authenticate a station, verify datum, route a forecast along a river network or create an evacuation instruction. FFWC danger levels themselves require ongoing station-specific verification and may not capture every local inundation condition.

## 4. Satellite / rainfall sources

| Product | Correct role | Critical limit |
|---|---|---|
| NASA GPM IMERG | Satellite-derived precipitation observation context | Early Run has hours of processing latency (typically about 4 h); it is not a real-time ground rain gauge or river flood forecast |
| Copernicus GloFAS | Large-river flood outlook and forecast context | Forecast products and access conditions vary; daily river outlook does not provide a universal flash-flood/urban-drainage nowcast |
| Sentinel-1 SAR / Copernicus | Post-event flood extent and ground deformation support | Satellite acquisition is intermittent; repeat-pass geometry, coherence, atmosphere and processing delay matter; it cannot provide a continuous live warning signal |
| NASA Worldview/GIBS | Earth-observation visualization | Not live video, not automatically calibrated local sensor data |

## 5. Alert behaviour and known exclusions

- Initial panel load only notifies on qualifying USGS catalogue events within the last 5 minutes. Subsequent refreshes notify only on newly observed qualifying events within the last 15 minutes. This prevents a backlog of old events from appearing as a new alert after opening the panel.
- Tsunami browser notifications are restricted to new, recent, regional-name matched entries; non-matched entries remain visible without local popup notifications.
- Flood manual assessment is display-only and does not notify or broadcast.
- Browser notifications require permission and the app to be running. They are not a guaranteed emergency broadcast service.
- No exact earthquake date/time/location/magnitude prediction is implemented. Earthquake early warning, where available, detects rupture after it begins and may provide only seconds before strong shaking reaches selected sites.

## Primary official references

- USGS GeoJSON feeds: https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php
- USGS earthquake prediction FAQ: https://www.usgs.gov/faqs/can-you-predict-earthquakes
- EMSC FDSN event API documentation: https://www.seismicportal.eu/fdsnws/event/1/redoc
- EMSC FDSN web service notes: https://www.seismicportal.eu/fdsn-wsevent.html
- EarthScope FDSN Station: https://service.earthscope.org/fdsnws/station/1/
- EarthScope SeedLink service: https://docs.earthscope.org/service/seedlink
- FDSN MiniSEED 3 appendix (MiniSEED 2 fixed-header field mapping and quality flags): https://docs.fdsn.org/projects/miniseed3/en/latest/appendix.html
- EarthScope libmseed porting guide (MiniSEED 2 activity/I/O/data-quality flags): https://earthscope.github.io/libmseed/porting-guide.html
- SeedLink v4 protocol: https://docs.fdsn.org/projects/seedlink/en/latest/protocol.html
- NOAA Tsunami Warning Centers: https://www.tsunami.gov/
- INCOIS Indian Tsunami Early Warning System: https://tsunami.incois.gov.in/
- Bangladesh Meteorological Department tsunami warning page: https://www.bmd.gov.bd/web/p/Tsunami-Warning
- FFWC/BWDB current portal: https://ffwc.gov.bd/
- FFWC flood-condition definitions: https://ffwc.gov.bd/app/other-definations
- FFWC API service (developer access): https://api.ffwc.gov.bd/
- DDM AWARE: https://rapid.ddm.gov.bd/home/weather/
- Copernicus GloFAS: https://global-flood.emergency.copernicus.eu/
- NASA GPM IMERG: https://gpm.nasa.gov/data/imerg
- NASA Worldview: https://worldview.earthdata.nasa.gov/
- ESA Sentinel-1: https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Sentinel-1
