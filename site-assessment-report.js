/* TERRAVEX v82 · Optional, user-authorized, location-based site assessment.
 * Uses public EO catalogue metadata, Copernicus DEM GLO-90, ERA5 reanalysis and GloFAS.
 * Does NOT fabricate borehole/SPT/CPT/laboratory results, groundwater depth or gauge water level.
 * Coordinates are requested only after the user enables the option and clicks the action button.
 * No watchPosition, localStorage, cookies or background location collection.
 */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  const mean = values => {
    const valid = (values || []).filter(finite).map(Number);
    return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
  };
  const sum = values => {
    const valid = (values || []).filter(finite).map(Number);
    return valid.length ? valid.reduce((a, b) => a + b, 0) : null;
  };
  const max = values => {
    const valid = (values || []).filter(finite).map(Number);
    return valid.length ? Math.max(...valid) : null;
  };
  const median = values => {
    const valid = (values || []).filter(finite).map(Number).sort((a, b) => a - b);
    if (!valid.length) return null;
    const m = Math.floor(valid.length / 2);
    return valid.length % 2 ? valid[m] : (valid[m - 1] + valid[m]) / 2;
  };
  const fmt = (value, digits = 2) => finite(value)
    ? Number(value).toLocaleString(undefined, { maximumFractionDigits: digits })
    : 'Not available';
  const isoDate = date => date.toISOString().slice(0, 10);
  const daysAgo = days => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - days);
    return isoDate(d);
  };
  const nowDate = () => isoDate(new Date());

  const state = {
    enabled: false,
    running: false,
    report: null,
    error: null,
    lastPermissionFix: null
  };

  const SOURCES = {
    dem: 'https://open-meteo.com/en/docs/elevation-api',
    archive: 'https://open-meteo.com/en/docs/historical-weather-api',
    flood: 'https://open-meteo.com/en/docs/flood-api',
    stac: 'https://documentation.dataspace.copernicus.eu/APIs/STAC.html',
    soilgrids: 'https://docs.isric.org/globaldata/soilgrids/',
    soilgridsMap: 'https://soilgrids.org/'
  };

  function setStatus(message, kind = 'info') {
    const node = $('tvxSaStatus');
    if (node) {
      node.textContent = message;
      node.className = 'tvx-sa-status ' + kind;
    }
  }

  function setBusy(busy) {
    state.running = busy;
    const run = $('tvxSaRun');
    const toggle = $('tvxSaEnable');
    if (run) {
      run.disabled = busy || !toggle?.checked;
      run.textContent = busy ? 'REQUESTING SOURCES…' : '⌖ GET LOCATION & GENERATE SITE REPORTS';
    }
    const clear = $('tvxSaClear');
    if (clear) clear.disabled = busy || !state.report;
  }

  async function requestJson(url, options = {}, timeoutMs = 18000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        cache: 'no-store',
        headers: { Accept: 'application/json', ...(options.headers || {}) }
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function requestDeviceLocation() {
    return new Promise((resolve, reject) => {
      if (!window.isSecureContext) {
        reject(new Error('Location access requires HTTPS or localhost. Open the TERRAVEX GitHub Pages HTTPS address.'));
        return;
      }
      if (!navigator.geolocation) {
        reject(new Error('This browser does not provide the Geolocation API.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(position => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyM: position.coords.accuracy,
        altitudeM: finite(position.coords.altitude) ? position.coords.altitude : null,
        timestamp: new Date(position.timestamp).toISOString(),
        source: 'One-time browser/device geolocation permission'
      }), error => {
        const messages = {
          1: 'Location permission was denied. No data-source request was sent.',
          2: 'Device location is unavailable. No data-source request was sent.',
          3: 'Location request timed out. No data-source request was sent.'
        };
        reject(new Error(messages[error.code] || error.message || 'Location unavailable.'));
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: 22000 });
    });
  }

  function buildDemGrid(site) {
    const latStep = 90 / 111320;
    const cosLat = Math.max(0.15, Math.cos(site.latitude * Math.PI / 180));
    const lonStep = 90 / (111320 * cosLat);
    const points = [];
    for (const row of [-1, 0, 1]) {
      for (const col of [-1, 0, 1]) {
        points.push({
          latitude: site.latitude + row * latStep,
          longitude: site.longitude + col * lonStep
        });
      }
    }
    return points;
  }

  async function fetchDem(site) {
    const points = buildDemGrid(site);
    const latitudes = points.map(p => p.latitude.toFixed(6)).join(',');
    const longitudes = points.map(p => p.longitude.toFixed(6)).join(',');
    const url = 'https://api.open-meteo.com/v1/elevation?latitude=' + encodeURIComponent(latitudes)
      + '&longitude=' + encodeURIComponent(longitudes);
    const data = await requestJson(url);
    const elevations = Array.isArray(data.elevation) ? data.elevation.map(Number) : [];
    if (elevations.length !== 9 || elevations.some(x => !Number.isFinite(x))) {
      throw new Error('The DEM provider did not return all nine elevation samples.');
    }
    // Approximate central-difference gradient across a 180 m baseline.
    const dzEast = (elevations[5] - elevations[3]) / 180;
    const dzNorth = (elevations[1] - elevations[7]) / 180;
    const slopePercent = Math.hypot(dzEast, dzNorth) * 100;
    return {
      status: 'AVAILABLE',
      source: 'Open-Meteo Elevation API · Copernicus DEM GLO-90',
      resolutionM: 90,
      centerElevationM: elevations[4],
      sampleMinM: Math.min(...elevations),
      sampleMaxM: Math.max(...elevations),
      sampleReliefM: Math.max(...elevations) - Math.min(...elevations),
      approximateSlopePercent: slopePercent,
      sampleCount: elevations.length,
      retrievedAt: new Date().toISOString(),
      limitation: 'Nine regional DEM samples across an approximately 180 m neighbourhood. Approximate terrain context only; not a parcel contour, level survey, drainage survey or foundation datum.'
    };
  }

  async function fetchSoilMoistureAndRain(site) {
    // ERA5 has a documented several-day publication delay; end six days ago to avoid assuming same-day data.
    const end = daysAgo(6);
    const startDate = new Date(end + 'T00:00:00Z');
    startDate.setUTCDate(startDate.getUTCDate() - 29);
    const start = isoDate(startDate);
    const params = new URLSearchParams({
      latitude: String(site.latitude),
      longitude: String(site.longitude),
      start_date: start,
      end_date: end,
      hourly: 'precipitation,soil_moisture_0_to_7cm,soil_moisture_7_to_28cm,soil_moisture_28_to_100cm',
      models: 'era5',
      timezone: 'auto'
    });
    const data = await requestJson('https://archive-api.open-meteo.com/v1/archive?' + params.toString(), {}, 24000);
    const hourly = data.hourly || {};
    const precipitation = sum(hourly.precipitation);
    const top = mean(hourly.soil_moisture_0_to_7cm);
    const middle = mean(hourly.soil_moisture_7_to_28cm);
    const deep = mean(hourly.soil_moisture_28_to_100cm);
    const availableLayers = [top, middle, deep].filter(finite).length;
    if (precipitation === null && availableLayers === 0) throw new Error('ERA5 returned no usable rainfall or soil-moisture values.');
    return {
      status: 'AVAILABLE',
      source: 'Open-Meteo Historical Weather API · ERA5 reanalysis',
      model: 'ERA5 · approximately 0.25° / 25 km grid',
      periodStart: start,
      periodEnd: end,
      rainfallTotalMm: precipitation,
      soilMoisture: {
        depth0to7cmM3m3: top,
        depth7to28cmM3m3: middle,
        depth28to100cmM3m3: deep
      },
      sampleCount: (hourly.time || []).length,
      retrievedAt: new Date().toISOString(),
      limitation: 'Regional atmospheric/land-surface reanalysis. Soil moisture is a modelled grid-cell estimate, not a field soil test, soil-water table, stratigraphy, bearing capacity or laboratory result.'
    };
  }

  async function fetchFloodModel(site) {
    const params = new URLSearchParams({
      latitude: String(site.latitude),
      longitude: String(site.longitude),
      daily: 'river_discharge',
      past_days: '30',
      forecast_days: '7',
      timezone: 'GMT',
      cell_selection: 'land'
    });
    const data = await requestJson('https://flood-api.open-meteo.com/v1/flood?' + params.toString(), {}, 24000);
    const days = data.daily?.time || [];
    const flows = data.daily?.river_discharge || [];
    const records = days.map((date, index) => ({ date, dischargeM3s: finite(flows[index]) ? Number(flows[index]) : null }))
      .filter(row => row.dischargeM3s !== null);
    if (!records.length) throw new Error('GloFAS did not return a river-discharge series for the selected grid cell.');
    const today = nowDate();
    const historical = records.filter(row => row.date <= today);
    const forecast = records.filter(row => row.date > today);
    const historicalValues = historical.map(row => row.dischargeM3s);
    const forecastValues = forecast.map(row => row.dischargeM3s);
    const recentMedian = median(historicalValues);
    const forecastPeak = max(forecastValues);
    return {
      status: 'AVAILABLE',
      source: 'Open-Meteo Flood API · GloFAS v4 seamless model',
      gridCoordinate: { latitude: data.latitude ?? null, longitude: data.longitude ?? null },
      gridResolutionKm: 5,
      unit: 'm³/s',
      historical: {
        firstDate: historical[0]?.date || null,
        lastDate: historical[historical.length - 1]?.date || null,
        medianDischargeM3s: recentMedian,
        peakDischargeM3s: max(historicalValues),
        sampleCount: historical.length
      },
      forecast: {
        firstDate: forecast[0]?.date || null,
        lastDate: forecast[forecast.length - 1]?.date || null,
        peakDischargeM3s: forecastPeak,
        sampleCount: forecast.length
      },
      recentModelTrend: finite(recentMedian) && finite(forecastPeak)
        ? (forecastPeak > recentMedian ? 'Forecast peak exceeds the recent 30-day model median.' : 'Forecast peak does not exceed the recent 30-day model median.')
        : 'Insufficient model values to compare.',
      retrievedAt: new Date().toISOString(),
      limitation: 'GloFAS supplies modelled river discharge for a nearby approximately 5 km grid cell and may select a different river within the cell. It is NOT a river water-level gauge, flood depth, groundwater depth, site flood level or local warning.'
    };
  }

  async function fetchStacCollection(site, collection, cloudLimit) {
    const around = 0.025;
    const body = {
      collections: [collection],
      bbox: [site.longitude - around, site.latitude - around, site.longitude + around, site.latitude + around],
      datetime: daysAgo(180) + 'T00:00:00Z/' + nowDate() + 'T23:59:59Z',
      limit: 12
    };
    if (finite(cloudLimit)) body.query = { 'eo:cloud_cover': { lt: Number(cloudLimit) } };
    const data = await requestJson('https://stac.dataspace.copernicus.eu/v1/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, 24000);
    const items = (data.features || []).slice().sort((a, b) =>
      Date.parse(b.properties?.datetime || 0) - Date.parse(a.properties?.datetime || 0));
    const latest = items[0];
    return {
      status: items.length ? 'AVAILABLE' : 'NO_MATCHING_SCENES',
      source: 'Copernicus Data Space Ecosystem STAC catalogue',
      collection,
      sceneCountReturned: items.length,
      latestScene: latest ? {
        id: latest.id || null,
        acquiredAt: latest.properties?.datetime || null,
        cloudCoverPercent: finite(latest.properties?.['eo:cloud_cover']) ? Number(latest.properties['eo:cloud_cover']) : null,
        platform: latest.properties?.platform || null,
        instrument: latest.properties?.instruments || null
      } : null,
      retrievedAt: new Date().toISOString(),
      limitation: 'Catalogue metadata only. Scene availability does not mean the raster pixels were downloaded, atmospherically corrected, classified or analysed for water/soil/land-cover. Image interpretation remains a separate GIS workflow.'
    };
  }

  function buildDesignGuidance(report) {
    const notes = [];
    const dem = report.terrain;
    const hydro = report.hydrology;
    const soil = report.soilContext;
    const eo = report.satelliteScenes;
    if (dem?.status === 'AVAILABLE' && finite(dem.approximateSlopePercent)) {
      const slope = dem.approximateSlopePercent;
      if (slope >= 8) notes.push({ priority: 'HIGH', topic: 'Terrain / grading', text: 'Regional DEM suggests a pronounced terrain gradient (' + fmt(slope, 1) + '%). Obtain a site topographic survey and geotechnical slope/cut-fill/retaining assessment before fixing building levels, access or foundation concepts.' });
      else if (slope >= 2) notes.push({ priority: 'REVIEW', topic: 'Terrain / grading', text: 'Regional DEM suggests a measurable terrain gradient (' + fmt(slope, 1) + '%). Coordinate surveyed contours, finished-floor levels, accessible routes and stormwater paths before design development.' });
      else notes.push({ priority: 'CONTEXT', topic: 'Terrain / grading', text: 'The coarse DEM neighbourhood appears relatively level (' + fmt(slope, 1) + '% estimated gradient). This does not prove the plot is level; verify with a topographic survey and drainage inspection.' });
    } else {
      notes.push({ priority: 'BLOCKED', topic: 'Terrain / grading', text: 'No usable DEM result. Do not infer site levels or slope; obtain a topographic survey.' });
    }
    if (soil?.status === 'AVAILABLE' && finite(soil.rainfallTotalMm)) {
      notes.push({ priority: 'REVIEW', topic: 'Stormwater', text: 'ERA5 reports ' + fmt(soil.rainfallTotalMm, 1) + ' mm accumulated rainfall over ' + soil.periodStart + ' to ' + soil.periodEnd + '. Use the applicable local design-rainfall/IDF data and a drainage study; this regional reanalysis total does not size drains or determine design flood level.' });
    } else {
      notes.push({ priority: 'BLOCKED', topic: 'Stormwater', text: 'Historical rainfall context was not retrieved. Use verified local rainfall/IDF records for drainage design.' });
    }
    if (hydro?.status === 'AVAILABLE') {
      const comparison = hydro.recentModelTrend || 'Model series retrieved.';
      notes.push({ priority: 'REVIEW', topic: 'Flood / river context', text: comparison + ' Verify nearby river identity, BWDB gauge records, official flood maps, site flood marks and authority design levels. GloFAS discharge cannot set the building finished-floor level.' });
    } else {
      notes.push({ priority: 'BLOCKED', topic: 'Flood / river context', text: 'No usable GloFAS discharge series. Obtain local authority/BWDB gauge and flood-map evidence where relevant.' });
    }
    if (soil?.status === 'AVAILABLE' && Object.values(soil.soilMoisture || {}).some(finite)) {
      notes.push({ priority: 'CONTEXT', topic: 'Soil / foundation', text: 'ERA5 near-surface soil-moisture layers are regional model context only. Do not alter footing size, pile length, allowable bearing pressure or settlement assumptions from these values. Obtain boreholes, SPT/CPT, groundwater monitoring and laboratory tests.' });
    } else {
      notes.push({ priority: 'BLOCKED', topic: 'Soil / foundation', text: 'No regional soil-moisture series returned, and no geotechnical field/laboratory tests are connected. Keep all foundation design parameters unverified.' });
    }
    if ((eo?.sentinel1?.sceneCountReturned || 0) + (eo?.sentinel2?.sceneCountReturned || 0) > 0) {
      notes.push({ priority: 'CONTEXT', topic: 'Satellite imagery review', text: 'Recent Sentinel catalogue entries are available. A qualified GIS user should inspect suitable image pixels and acquisition conditions before using any land-cover, surface-water or change interpretation.' });
    } else {
      notes.push({ priority: 'BLOCKED', topic: 'Satellite imagery review', text: 'No Sentinel catalogue scenes were returned in the search window. No image-based surface interpretation is included.' });
    }
    notes.push({ priority: 'MANDATORY', topic: 'Design release gate', text: 'This add-on does not automatically change geometry, orientation, storey count, structural member sizes, reinforcement, foundation dimensions or design loads. A responsible engineer must review these site notes and apply any approved changes in the design model.' });
    return notes;
  }

  async function runSourceChecks(site) {
    const tasks = [
      ['terrain', () => fetchDem(site)],
      ['soilContext', () => fetchSoilMoistureAndRain(site)],
      ['hydrology', () => fetchFloodModel(site)],
      ['sentinel1', () => fetchStacCollection(site, 'sentinel-1-grd')],
      ['sentinel2', () => fetchStacCollection(site, 'sentinel-2-l2a', 80)]
    ];
    const output = {};
    const settled = await Promise.allSettled(tasks.map(([, task]) => task()));
    settled.forEach((result, index) => {
      const key = tasks[index][0];
      output[key] = result.status === 'fulfilled'
        ? result.value
        : { status: 'UNAVAILABLE', error: String(result.reason?.message || result.reason || 'Source request failed'), source: key };
    });
    output.soilGrid = {
      status: 'PAUSED',
      source: 'ISRIC SoilGrids',
      note: 'The official SoilGrids documentation currently reports that its beta point-query REST service is temporarily paused. No numeric soil-property profile is fabricated.',
      link: SOURCES.soilgridsMap
    };
    output.satelliteScenes = { sentinel1: output.sentinel1, sentinel2: output.sentinel2 };
    return output;
  }

  function buildReport(site, results) {
    const report = {
      schema: 'TERRAVEX-OPTIONAL-SITE-ASSESSMENT-82',
      title: 'TERRAVEX Location-Based Preliminary Site Assessment',
      status: 'PRELIMINARY_REMOTE_CONTEXT_WITH_OPEN_FIELD_TESTS',
      generatedAt: new Date().toISOString(),
      location: {
        latitude: site.latitude,
        longitude: site.longitude,
        browserAccuracyM: site.accuracyM,
        altitudeFromDeviceM: site.altitudeM,
        positionTimestamp: site.timestamp,
        method: site.source,
        privacy: 'One-time location request after user opt-in. Coordinates are sent to the named public data providers for lookup and retained in this page memory only; no continuous watch or local persistent storage.'
      },
      terrain: results.terrain,
      soilContext: results.soilContext,
      soilEngineeringTests: {
        status: 'NOT_PERFORMED',
        missing: ['Borehole logs and stratigraphy', 'SPT N-values and corrections', 'CPT/CPTu profiles where required', 'Grain-size distribution', 'Atterberg limits', 'Natural moisture content and density', 'Consolidation / shear / permeability tests as required', 'Engineer-approved geotechnical interpretation'],
        note: 'No satellite or reanalysis feed in this workflow produces these site-specific laboratory/field test results.'
      },
      soilGrid: results.soilGrid,
      hydrology: results.hydrology,
      surfaceWaterLevel: {
        status: 'NOT_MEASURED',
        value: null,
        note: 'No local river/waterbody stage gauge was connected. GloFAS river discharge (m³/s) is not water level (m). Verify with BWDB or the responsible water authority and local gauge/benchmark.'
      },
      groundwater: {
        status: 'NOT_MEASURED',
        depthToWaterM: null,
        note: 'Groundwater depth and seasonal high-water level require borehole/piezometer/well observations. They are not inferred from satellite imagery or regional soil moisture.'
      },
      geology: {
        status: 'NOT_CONNECTED',
        note: 'No authoritative site-scale geological map or geotechnical borehole database is connected in this workflow.'
      },
      satelliteScenes: results.satelliteScenes,
      designGuidance: [],
      scope: {
        included: ['Regional DEM elevation and coarse neighbourhood slope indicator', 'ERA5 rainfall and modelled soil-moisture context', 'GloFAS modelled river-discharge series', 'Sentinel-1 and Sentinel-2 catalogue metadata'],
        excluded: ['Raster-pixel classification or verified water extent', 'Soil stratigraphy and geotechnical parameters', 'SPT/CPT and laboratory results', 'Groundwater depth', 'Measured water-level stage', 'Flood depth/return period/design flood level', 'Foundation, structural or code design verification'],
        notForConstruction: true,
        designGuidanceThresholds: 'Approximate slope prompt bands (<2%, 2–8%, ≥8%) are internal review heuristics only; not code thresholds, stability criteria or approved grading limits.'
      },
      sources: SOURCES
    };
    report.designGuidance = buildDesignGuidance(report);
    return report;
  }

  function renderCard(title, status, body, meta = '') {
    return '<article class="tvx-sa-result-card"><div class="tvx-sa-card-head"><b>' + esc(title) + '</b><span>' + esc(status) + '</span></div><div class="tvx-sa-card-body">' + body + '</div>'
      + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</article>';
  }

  function renderResults(report) {
    const host = $('tvxSaResults');
    if (!host) return;
    const dem = report.terrain;
    const soil = report.soilContext;
    const hydro = report.hydrology;
    const s1 = report.satelliteScenes.sentinel1;
    const s2 = report.satelliteScenes.sentinel2;
    const moisture = soil?.soilMoisture || {};
    const cards = [];
    cards.push(renderCard('TERRAIN / ELEVATION', dem?.status || 'UNAVAILABLE', dem?.status === 'AVAILABLE'
      ? '<div class="tvx-sa-metric">' + esc(fmt(dem.centerElevationM, 1)) + ' m</div><p>Regional DEM centre elevation</p><p>Approximate 3×3 neighbourhood slope: <b>' + esc(fmt(dem.approximateSlopePercent, 2)) + '%</b></p><p>Sample relief: ' + esc(fmt(dem.sampleReliefM, 1)) + ' m</p>'
      : '<p>' + esc(dem?.error || 'No DEM result returned.') + '</p>', 'Copernicus GLO-90 · approx. 90 m grid; not a survey.'));
    cards.push(renderCard('SOIL MOISTURE / RAINFALL CONTEXT', soil?.status || 'UNAVAILABLE', soil?.status === 'AVAILABLE'
      ? '<p>ERA5 rainfall total (' + esc(soil.periodStart) + ' to ' + esc(soil.periodEnd) + '): <b>' + esc(fmt(soil.rainfallTotalMm, 1)) + ' mm</b></p><p>0–7 cm: ' + esc(fmt(moisture.depth0to7cmM3m3, 3)) + ' m³/m³</p><p>7–28 cm: ' + esc(fmt(moisture.depth7to28cmM3m3, 3)) + ' m³/m³</p><p>28–100 cm: ' + esc(fmt(moisture.depth28to100cmM3m3, 3)) + ' m³/m³</p>'
      : '<p>' + esc(soil?.error || 'No ERA5 values returned.') + '</p>', 'ERA5 reanalysis · approx. 25 km grid; not a soil test.'));
    cards.push(renderCard('SURFACE HYDROLOGY / RIVER DISCHARGE', hydro?.status || 'UNAVAILABLE', hydro?.status === 'AVAILABLE'
      ? '<p>Recent 30-day model median: <b>' + esc(fmt(hydro.historical.medianDischargeM3s, 2)) + ' m³/s</b></p><p>Recent 30-day peak: ' + esc(fmt(hydro.historical.peakDischargeM3s, 2)) + ' m³/s</p><p>7-day forecast peak: <b>' + esc(fmt(hydro.forecast.peakDischargeM3s, 2)) + ' m³/s</b></p><p>' + esc(hydro.recentModelTrend) + '</p>'
      : '<p>' + esc(hydro?.error || 'No GloFAS model values returned.') + '</p>', 'GloFAS v4 · approx. 5 km model cell; discharge is not water level.'));
    cards.push(renderCard('SENTINEL-1 / RADAR SCENE CATALOGUE', s1?.status || 'UNAVAILABLE', s1?.status === 'AVAILABLE'
      ? '<p>Scene records returned: <b>' + esc(s1.sceneCountReturned) + '</b></p><p>Latest acquisition: ' + esc(s1.latestScene?.acquiredAt || 'Not available') + '</p><p>Scene ID: ' + esc(s1.latestScene?.id || 'No matching scene') + '</p>'
      : '<p>' + esc(s1?.error || (s1?.status === 'NO_MATCHING_SCENES' ? 'No matching Sentinel-1 scene in the requested location/time window.' : 'No catalogue response.')) + '</p>', 'Catalogue metadata only; no SAR pixels classified.'));
    cards.push(renderCard('SENTINEL-2 / OPTICAL SCENE CATALOGUE', s2?.status || 'UNAVAILABLE', s2?.status === 'AVAILABLE'
      ? '<p>Scene records returned: <b>' + esc(s2.sceneCountReturned) + '</b></p><p>Latest acquisition: ' + esc(s2.latestScene?.acquiredAt || 'Not available') + '</p><p>Cloud cover: ' + esc(fmt(s2.latestScene?.cloudCoverPercent, 1)) + (finite(s2.latestScene?.cloudCoverPercent) ? '%' : '') + '</p>'
      : '<p>' + esc(s2?.error || (s2?.status === 'NO_MATCHING_SCENES' ? 'No matching Sentinel-2 scene in the requested location/time window.' : 'No catalogue response.')) + '</p>', 'Catalogue metadata only; no land-cover/water classification.'));
    cards.push(renderCard('GEOTECHNICAL SOIL TEST REPORT', 'NOT PERFORMED', '<p><b>No site borehole or laboratory dataset was supplied.</b></p><p>Outstanding: borehole logs/strata, SPT N-values and corrections, CPT/CPTu where required, grain-size distribution, Atterberg limits, natural moisture/density, consolidation/shear/permeability tests and signed geotechnical interpretation.</p>', 'Satellite/reanalysis cannot produce these site-specific test results.'));
    cards.push(renderCard('SOILGRIDS / SOIL PROPERTY PROFILE', 'PAUSED', '<p>ISRIC SoilGrids point-query REST service is currently reported as paused by its official documentation. No soil texture/value is fabricated.</p><p><a href="' + esc(SOURCES.soilgridsMap) + '" target="_blank" rel="noopener">Open official SoilGrids map</a></p>', 'Global gridded prediction; not geotechnical test data.'));
    cards.push(renderCard('WATER LEVEL / GROUNDWATER TEST REPORT', 'NOT MEASURED', '<p>Surface water stage: <b>Not measured</b></p><p>Groundwater depth: <b>Not measured</b></p><p>Required evidence: BWDB/authority gauge record, surveyed gauge datum, borehole/piezometer and seasonal monitoring.</p>', 'The GloFAS report is a river-discharge model, not a water-level test.'));
    host.innerHTML = '<div class="tvx-sa-results-head"><div><b>LOCATION-BASED PRELIMINARY REPORTS</b><small>Generated ' + esc(new Date(report.generatedAt).toLocaleString()) + ' · ' + esc(report.location.latitude.toFixed(6)) + ', ' + esc(report.location.longitude.toFixed(6)) + '</small></div><span class="tvx-sa-disclaimer">PRELIMINARY / NOT FOR CONSTRUCTION</span></div><div class="tvx-sa-results-grid">' + cards.join('') + '</div><section class="tvx-sa-guidance"><h5>SITE-AWARE DESIGN REVIEW NOTES</h5><p>These are design-coordination prompts only; they do not automatically change the drawing or structural parameters. The approximate slope bands are internal screening prompts, not code or authority limits.</p><ul>' + report.designGuidance.map(note => '<li><b>' + esc(note.priority) + ' · ' + esc(note.topic) + ':</b> ' + esc(note.text) + '</li>').join('') + '</ul></section><div class="tvx-sa-results-actions"><button class="btn" type="button" id="tvxSaExportJson">↓ Export site assessment JSON</button><button class="btn" type="button" id="tvxSaClearResults">Clear in-memory site data</button></div>';
    $('tvxSaExportJson')?.addEventListener('click', exportJson);
    $('tvxSaClearResults')?.addEventListener('click', clearAssessment);
  }

  function renderReportSection() {
    const report = state.report;
    if (!report) return '';
    const table = (rows) => '<table><thead><tr><th>Assessment</th><th>Result / status</th><th>Source / limitation</th></tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(cell => '<td>' + esc(cell) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const terrain = report.terrain?.status === 'AVAILABLE'
      ? fmt(report.terrain.centerElevationM, 1) + ' m; approximate slope ' + fmt(report.terrain.approximateSlopePercent, 2) + '%; local sample relief ' + fmt(report.terrain.sampleReliefM, 1) + ' m'
      : report.terrain?.error || 'Unavailable';
    const soil = report.soilContext?.status === 'AVAILABLE'
      ? 'Rainfall ' + fmt(report.soilContext.rainfallTotalMm, 1) + ' mm (' + report.soilContext.periodStart + ' to ' + report.soilContext.periodEnd + '); ERA5 soil moisture 0–7 cm ' + fmt(report.soilContext.soilMoisture.depth0to7cmM3m3, 3) + ', 7–28 cm ' + fmt(report.soilContext.soilMoisture.depth7to28cmM3m3, 3) + ', 28–100 cm ' + fmt(report.soilContext.soilMoisture.depth28to100cmM3m3, 3) + ' m³/m³'
      : report.soilContext?.error || 'Unavailable';
    const flow = report.hydrology?.status === 'AVAILABLE'
      ? 'GloFAS recent 30-day median ' + fmt(report.hydrology.historical.medianDischargeM3s, 2) + ' m³/s; recent peak ' + fmt(report.hydrology.historical.peakDischargeM3s, 2) + ' m³/s; 7-day forecast peak ' + fmt(report.hydrology.forecast.peakDischargeM3s, 2) + ' m³/s'
      : report.hydrology?.error || 'Unavailable';
    const rows = [
      ['Regional terrain / DEM', terrain, 'Copernicus DEM GLO-90 via Open-Meteo; approx. 90 m grid, not a survey.'],
      ['Soil moisture / rainfall context', soil, 'ERA5 modelled grid values; not soil laboratory / in-situ soil tests.'],
      ['Geotechnical soil test report', 'NOT PERFORMED', 'Borehole, SPT/CPT and laboratory test data are not supplied.'],
      ['ISRIC SoilGrids', report.soilGrid?.status || 'Unavailable', 'Official REST point-query service currently paused; no value inferred.'],
      ['Surface hydrology / river discharge', flow, 'GloFAS model at approx. 5 km; nearby river-cell selection may differ from the site channel.'],
      ['Surface water level', 'NOT MEASURED', 'No local stage-gauge reading or surveyed gauge datum connected.'],
      ['Groundwater depth', 'NOT MEASURED', 'Requires borehole / piezometer / well monitoring and seasonal observations.'],
      ['Geological assessment', 'NOT CONNECTED', 'No authoritative site-scale geology/borehole database available in this workflow.'],
      ['Sentinel-1 catalogue', report.satelliteScenes.sentinel1?.sceneCountReturned ?? report.satelliteScenes.sentinel1?.status, 'Scene catalogue metadata only; no radar pixel analysis.'],
      ['Sentinel-2 catalogue', report.satelliteScenes.sentinel2?.sceneCountReturned ?? report.satelliteScenes.sentinel2?.status, 'Scene catalogue metadata only; no optical pixel classification.']
    ];
    const guidance = report.designGuidance.map(note => '<li><b>' + esc(note.priority + ' · ' + note.topic) + ':</b> ' + esc(note.text) + '</li>').join('');
    return '<section class="tvx-sa-report-print"><h2>OPTIONAL · LOCATION-BASED SITE ASSESSMENT</h2><p><b>Location:</b> ' + esc(report.location.latitude.toFixed(6) + ', ' + report.location.longitude.toFixed(6)) + ' · <b>Browser accuracy:</b> ±' + esc(fmt(report.location.browserAccuracyM, 0)) + ' m · <b>Position time:</b> ' + esc(report.location.positionTimestamp) + '</p><p><b>Generated:</b> ' + esc(report.generatedAt) + '</p>' + table(rows) + '<h3>Geotechnical field / laboratory evidence still required</h3><ul>' + report.soilEngineeringTests.missing.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul><h3>Site-aware design coordination notes</h3><ul>' + guidance + '</ul><p><b>Mandatory limitation:</b> No structural/foundation parameters were automatically changed. No SPT, CPT, laboratory soil property, groundwater depth, measured water-level stage, design flood level, bearing capacity, settlement or pile capacity is derived from this remote-context workflow. All findings require local survey and responsible professional verification.</p><p>Source references: <a href="' + esc(SOURCES.stac) + '">Copernicus STAC</a> · <a href="' + esc(SOURCES.dem) + '">Copernicus DEM / Open-Meteo</a> · <a href="' + esc(SOURCES.archive) + '">ERA5 Historical Weather</a> · <a href="' + esc(SOURCES.flood) + '">GloFAS Flood API</a> · <a href="' + esc(SOURCES.soilgrids) + '">ISRIC SoilGrids</a>.</p></section>';
  }

  function exportJson() {
    if (!state.report) return;
    const blob = new Blob([JSON.stringify(state.report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TERRAVEX-LOCATION-SITE-ASSESSMENT.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clearAssessment() {
    state.report = null;
    state.error = null;
    state.lastPermissionFix = null;
    const host = $('tvxSaResults');
    if (host) host.innerHTML = '<div class="tvx-sa-empty">Site assessment cleared from this page memory. No location watch or persistent location record was created.</div>';
    try { window.dispatchEvent(new CustomEvent('tvx:site-assessment-updated', { detail: { cleared:true, generatedAt:new Date().toISOString() } })); } catch (_) {}
    try { window.TERRAVEX_ENGINEERING_STUDIO?.clearSiteAssessmentContext?.(); } catch (_) { /* Existing design outputs remain usable if the integration is unavailable. */ }
    setStatus('IN-MEMORY SITE ASSESSMENT CLEARED.', 'info');
    setBusy(false);
  }

  async function run() {
    if (!$('tvxSaEnable')?.checked) {
      setStatus('Enable the optional choice first. No location has been requested.', 'warn');
      return;
    }
    if (state.running) return;
    setBusy(true);
    setStatus('REQUESTING ONE-TIME DEVICE LOCATION PERMISSION…', 'info');
    try {
      const site = await requestDeviceLocation();
      state.lastPermissionFix = site;
      setStatus('LOCATION RECEIVED ±' + fmt(site.accuracyM, 0) + ' m. Querying public data sources; coordinates are sent to the providers listed in this panel.', 'info');
      const results = await runSourceChecks(site);
      const report = buildReport(site, results);
      state.report = report;
      state.error = null;
      try { window.dispatchEvent(new CustomEvent('tvx:site-assessment-updated', { detail: { generatedAt:report.generatedAt, providers:report.providerStatus || null } })); } catch (_) {}
      try { window.TERRAVEX_ENGINEERING_STUDIO?.setSiteAssessmentContext?.(report); } catch (_) { /* Site report remains exportable from this module even if the design studio is unavailable. */ }
      renderResults(report);
      const available = [report.terrain, report.soilContext, report.hydrology, report.satelliteScenes.sentinel1, report.satelliteScenes.sentinel2]
        .filter(item => item?.status === 'AVAILABLE').length;
      setStatus('SITE ASSESSMENT COMPLETE · ' + available + '/5 provider checks returned data. The Civil Engineering Full Report and Engineering Design Report now include the available site evidence and design coordination notes.', available === 5 ? 'good' : 'warn');
    } catch (error) {
      state.error = String(error.message || error);
      setStatus(state.error, 'bad');
    } finally {
      setBusy(false);
    }
  }

  function init() {
    const toggle = $('tvxSaEnable');
    const button = $('tvxSaRun');
    if (!toggle || !button) return;
    toggle.addEventListener('change', () => {
      state.enabled = toggle.checked;
      button.disabled = !toggle.checked || state.running;
      if (!toggle.checked) setStatus('OPTION DISABLED · No location request or site-data query will run.', 'info');
      else setStatus('OPTION ENABLED · Click the button to request one location fix and query the listed public sources.', 'info');
    });
    button.disabled = !toggle.checked;
    button.addEventListener('click', run);
    $('tvxSaClear')?.addEventListener('click', clearAssessment);
  }

  window.TERRAVEX_SITE_ASSESSMENT = {
    version: '82.0.0',
    getReportData: () => state.report ? JSON.parse(JSON.stringify(state.report)) : null,
    renderReportSection,
    clear: clearAssessment,
    run,
    getStatus: () => ({ enabled: state.enabled, running: state.running, hasReport: !!state.report, error: state.error }),
    getSources: () => ({ ...SOURCES })
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
