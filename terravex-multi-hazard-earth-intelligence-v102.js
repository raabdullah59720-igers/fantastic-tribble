(function () {
  'use strict';
  const VERSION = '102.1.0';
  const CORE = window.TERRAVEX_MULTI_HAZARD_CORE_V102;
  if (!CORE || window.TERRAVEX_MULTI_HAZARD_V102) return;

  const SOURCES = {
    usgs: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
    emsc: 'https://www.seismicportal.eu/fdsnws/event/1/query',
    station: 'https://service.earthscope.org/fdsnws/station/1/query?format=text&level=station&minlatitude=5&maxlatitude=35&minlongitude=70&maxlongitude=110',
    seedlink: 'wss://rtserve.earthscope.org/seedlink',
    tsunamiPt: 'https://www.tsunami.gov/events/xml/PHEBAtom.xml',
    tsunamiNt: 'https://www.tsunami.gov/events/xml/PAAQAtom.xml',
    incois: 'https://tsunami.incois.gov.in/',
    bmd: 'https://www.bmd.gov.bd/web/p/Tsunami-Warning',
    ffwc: 'https://ffwc.gov.bd/',
    ffwcApi: 'https://api.ffwc.gov.bd/',
    aware: 'https://rapid.ddm.gov.bd/home/weather/',
    glofas: 'https://global-flood.emergency.copernicus.eu/',
    worldview: 'https://worldview.earthdata.nasa.gov/?l=IMERG_Precipitation_Rate_30min,Coastlines_15m,Reference_Labels&v=88,20,95,28'
  };
  const state = {
    open: false,
    activeTab: 'overview',
    events: [],
    emscEvents: [],
    stations: [],
    tsunamiItems: [],
    feeds: { usgs: 'loading', emsc: 'loading', stations: 'loading', tsunamiPt: 'loading', tsunamiNt: 'loading', nasa: 'linked', ffwc: 'linked', aware: 'linked', incois: 'linked' },
    last: {},
    seen: new Set(),
    quakesInitialized: false,
    alerts: [],
    notificationPermission: (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'),
    soundEnabled: false,
    audio: null,
    socket: null,
    socketUrl: 'wss://rtserve.earthscope.org/seedlink',
    seedlinkPhase: 'disconnected',
    seedlinkQueue: [],
    seedlinkPending: null,
    seedlinkStats: {},
    seedlinkPackets: 0,
    seedlinkRecordReviews: 0,
    sensorSamples: [],
    refreshTimer: null,
    stationTimer: null,
    uiTimer: null,
    busy: false
  };
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTime = (v) => Number.isFinite(Number(v)) ? new Date(Number(v)).toLocaleString() : '—';
  const age = (v) => CORE.ageLabel(v, Date.now());

  function setFeed(key, status, detail) {
    state.feeds[key] = status;
    state.last[key] = { at: Date.now(), detail: detail || '' };
    renderFeedBadges();
  }
  function statusText(s) {
    return ({ connected: 'CONNECTED', linked: 'OFFICIAL PORTAL LINKED', inventory: 'INVENTORY ONLY', warning: 'WARNING BULLETIN', error: 'UNAVAILABLE', loading: 'CONNECTING', 'not-configured': 'GATEWAY REQUIRED', 'no-recent': 'NO RECENT BULLETIN', stale: 'STALE DATA' })[s] || String(s).toUpperCase();
  }
  function addAlert(kind, title, detail, source, url, key) {
    const id = key || `${kind}:${title}:${Math.floor(Date.now() / 60000)}`;
    if (state.alerts.some(a => a.id === id)) return;
    const item = { id, kind, title, detail, source, url: url || '', at: Date.now() };
    state.alerts.unshift(item);
    state.alerts = state.alerts.slice(0, 100);
    if (state.open) renderAlerts();
    notify(item);
  }
  function notify(item) {
    if (state.notificationPermission === 'granted' && typeof Notification !== 'undefined') {
      try { new Notification(`TerraVex · ${item.title}`, { body: `${item.detail}\nSource: ${item.source}`, tag: item.id }); } catch (_) { /* permission may be revoked */ }
    }
    if (state.soundEnabled) playAlertTone();
  }
  function playAlertTone() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!state.audio) state.audio = new AC();
      const ctx = state.audio;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(740, ctx.currentTime);
      osc.frequency.setValueAtTime(520, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.48);
    } catch (_) { /* audio requires user gesture and browser support */ }
  }
  async function fetchJSON(url, timeoutMs) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs || 12000);
    try {
      const r = await fetch(url, { cache: 'no-store', signal: ctl.signal, headers: { 'Accept': 'application/geo+json, application/json, text/plain, application/atom+xml, application/xml, text/xml, */*' } });
      if (r.status === 204) return { features: [] };
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  async function fetchText(url, timeoutMs) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs || 15000);
    try {
      const r = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } finally { clearTimeout(t); }
  }
  async function refreshQuakes() {
    try {
      const data = await fetchJSON(SOURCES.usgs, 15000);
      if (!data || !Array.isArray(data.features)) throw new Error('Unexpected USGS GeoJSON response');
      const events = data.features.map(CORE.normalizeUSGSEvent).filter(Boolean).sort((a, b) => b.time - a.time);
      state.events = events;
      setFeed('usgs', 'connected', `${events.length} events; USGS feed refreshed`);
      const firstCatalogueLoad = !state.quakesInitialized;
      for (const e of events) {
        const kind = CORE.eventNotificationKind(e);
        if (kind === 'none') continue;
        const notificationKey = `${e.id}:${kind}`;
        if (state.seen.has(notificationKey)) continue;
        state.seen.add(notificationKey);
        const ageMs = Date.now() - e.time;
        if (CORE.shouldNotifyEarthquakeEvent(kind, ageMs, firstCatalogueLoad)) {
          const title = kind === 'official-usgs-alert-level' ? `USGS ${CORE.officialAlertLabel(e.alert)} ALERT LEVEL` : 'SIGNIFICANT EARTHQUAKE EVENT';
          const detail = `${e.place} · M${CORE.safeNumber(e.magnitude, 1)} · ${fmtTime(e.time)}. Fresh event-catalogue notification after detection; not a prediction or local warning.`;
          addAlert('earthquake', title, detail, 'USGS ComCat', e.url, `usgs:${e.id}`);
        }
      }
      state.quakesInitialized = true;
    } catch (e) {
      setFeed('usgs', 'error', e && e.message ? e.message : 'USGS feed request failed');
    }
    await refreshEMSC();
    renderAll();
  }
  async function refreshEMSC() {
    try {
      const end = new Date(), start = new Date(end.getTime() - 24 * 3600000);
      const q = new URLSearchParams({
        format: 'json', starttime: start.toISOString(), endtime: end.toISOString(),
        minlatitude: '0', maxlatitude: '40', minlongitude: '60', maxlongitude: '120',
        minmagnitude: '3', orderby: 'time', limit: '500', nodata: '204'
      });
      const data = await fetchJSON(`${SOURCES.emsc}?${q.toString()}`, 15000);
      if (!data || !Array.isArray(data.features)) throw new Error('Unexpected EMSC FDSN GeoJSON response');
      state.emscEvents = data.features.map(CORE.normalizeEMSCEvent).filter(Boolean).sort((a, b) => b.time - a.time);
      setFeed('emsc', 'connected', `${state.emscEvents.length} EMSC catalogue records · 24 h regional window`);
    } catch (e) {
      state.emscEvents = [];
      setFeed('emsc', 'error', e && e.message ? e.message : 'EMSC catalogue unavailable; USGS feed remains independently visible');
    }
  }
  async function discoverStations() {
    try {
      const txt = await fetchText(SOURCES.station, 18000);
      const stations = CORE.parseStationText(txt);
      state.stations = stations;
      setFeed('stations', 'inventory', `${stations.length} station metadata records in South Asia query window; not a live waveform stream`);
    } catch (e) {
      state.stations = [];
      setFeed('stations', 'error', e && e.message ? e.message : 'EarthScope station inventory not reachable; browser CORS/network may block it');
    }
    renderAll();
  }
  function parseAtom(xmlText, label) {
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error(`${label} Atom XML parse failed`);
    const entries = Array.from(doc.getElementsByTagNameNS('*', 'entry'));
    return entries.map(entry => {
      const get = (name) => {
        const el = entry.getElementsByTagNameNS('*', name)[0];
        return el ? el.textContent.trim() : '';
      };
      const title = get('title');
      const summary = get('summary') || get('content') || '';
      const updated = Date.parse(get('updated') || get('published'));
      const linkEl = entry.getElementsByTagNameNS('*', 'link')[0];
      const link = linkEl ? linkEl.getAttribute('href') : '';
      const regionalText = `${title} ${summary}`.replace(/<[^>]*>/g, ' ');
      const localRegionMatch = /\b(bangladesh|bay of bengal|andaman|nicobar|myanmar|cox.?s bazar|chattogram|chittagong)\b/i.test(regionalText);
      return { title, summary: regionalText.slice(0, 1200), updated: Number.isFinite(updated) ? updated : null, link, classification: CORE.classifyTsunamiHeadline(title), localRegionMatch, source: label };
    }).filter(x => x.title).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  }
  async function refreshTsunamiFeed(key, url, label) {
    try {
      const xml = await fetchText(url, 12000);
      const items = parseAtom(xml, label);
      const recent = items.filter(x => x.updated && Date.now() - x.updated < 48 * 3600000);
      for (const item of recent) {
        const ageMs = item.updated == null ? Infinity : Date.now() - item.updated;
        if (CORE.shouldNotifyTsunamiBulletin(item.classification, item.localRegionMatch, ageMs) && !state.seen.has(`tsunami:${key}:${item.title}:${item.updated}`)) {
          state.seen.add(`tsunami:${key}:${item.title}:${item.updated}`);
          addAlert('tsunami', `TSUNAMI ${item.classification.toUpperCase()} · REGIONAL TEXT MATCH`, `${item.title} · ${age(item.updated)}. The bulletin text matches a Bangladesh/Bay of Bengal regional name; this is not a Bangladesh national warning. Confirm with BMD/INCOIS.`, label, item.link, `${key}:${item.title}:${item.updated}`);
        }
      }
      const merged = new Map(state.tsunamiItems.concat(recent).map(x => [`${x.source}|${x.title}|${x.updated}`, x]));
      state.tsunamiItems = Array.from(merged.values()).sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 20);
      setFeed(key, recent.some(x => ['warning', 'watch', 'advisory'].includes(x.classification)) ? 'warning' : 'connected', `${items.length} feed entries; ${recent.length} within 48 h; ${recent.filter(x => x.localRegionMatch).length} regional-name matches. Bulletin title alone does not trigger a local alert.`);
    } catch (e) {
      setFeed(key, 'error', e && e.message ? e.message : 'Feed unavailable or browser CORS blocked');
    }
    renderAll();
  }
  function refreshTsunami() {
    state.tsunamiItems = [];
    return Promise.all([
      refreshTsunamiFeed('tsunamiPt', SOURCES.tsunamiPt, 'NOAA/PTWC — Pacific & Caribbean service'),
      refreshTsunamiFeed('tsunamiNt', SOURCES.tsunamiNt, 'NOAA/NTWC — US, Alaska & Canada service')
    ]);
  }

  function mount() {
    if (document.getElementById('tvx-mh-launcher-v102')) return;
    const launcher = document.createElement('button');
    launcher.id = 'tvx-mh-launcher-v102'; launcher.type = 'button';
    launcher.innerHTML = '<span class="tvx-mh-launch-pulse"></span><span class="tvx-mh-launch-copy"><b>EARTH INTELLIGENCE</b><small>Multi-Hazard Monitor</small></span><span class="tvx-mh-launch-chevron">↗</span>';
    launcher.addEventListener('click', openPanel);
    document.body.appendChild(launcher);

    const root = document.createElement('section');
    root.id = 'tvx-mh-panel-v102'; root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `
      <div class="tvx-mh-shell" role="dialog" aria-modal="true" aria-label="TerraVex Multi-Hazard Earth Intelligence Monitor">
        <header class="tvx-mh-header">
          <div class="tvx-mh-brand"><div class="tvx-mh-brand-mark">TVX<span>◉</span></div><div><div class="tvx-mh-eyebrow">TERRAVEX · EARTH INTELLIGENCE DIVISION</div><h1>MULTI-HAZARD PERCEPTION & WARNING MONITOR</h1><p>Seismic · Tsunami · Flood · Satellite Earth Observation</p></div></div>
          <div class="tvx-mh-head-actions"><span class="tvx-mh-live"><i></i> LIVE DATA SESSION</span><button type="button" id="tvx-mh-refresh" class="tvx-mh-icon-btn" title="Refresh data">↻</button><button type="button" id="tvx-mh-close" class="tvx-mh-icon-btn" title="Close monitor">×</button></div>
        </header>
        <div class="tvx-mh-ribbon"><span id="tvx-mh-clock">LOCAL TIME —</span><span>DATA INTEGRITY: SOURCE-VERIFIED ONLY</span><span id="tvx-mh-last-update">LAST SYNC —</span></div>
        <nav class="tvx-mh-tabs" aria-label="Multi-hazard panels">
          <button type="button" data-tab="overview" class="active">COMMAND OVERVIEW</button><button type="button" data-tab="seismic">SEISMIC NETWORK</button><button type="button" data-tab="tsunami">TSUNAMI MONITOR</button><button type="button" data-tab="flood">FLOOD INTELLIGENCE</button><button type="button" data-tab="satellite">SATELLITE & EARTH OBSERVATION</button><button type="button" data-tab="alerts">ALERT LOG <em id="tvx-mh-alert-count">0</em></button><button type="button" data-tab="settings">CONNECTIONS</button>
        </nav>
        <main class="tvx-mh-content">
          <section class="tvx-mh-view active" data-view="overview">
            <div class="tvx-mh-hero-row"><div><div class="tvx-mh-eyebrow">MULTI-SOURCE SITUATIONAL AWARENESS</div><h2>EARTH SYSTEM STATUS</h2><p>Live observations and official bulletins. No unsupported earthquake prediction.</p></div><div class="tvx-mh-clock-card"><small>LOCAL SYSTEM CLOCK</small><b id="tvx-mh-bigclock">—</b><span>Asia/Dhaka reference</span></div></div>
            <div class="tvx-mh-hazard-grid">
              <article class="tvx-mh-hazard-card quake"><div class="tvx-mh-card-top"><span>01 / SEISMIC ACTIVITY</span><b id="tvx-mh-quake-status" class="tvx-mh-status">CONNECTING</b></div><strong id="tvx-mh-quake-count">—</strong><small>USGS earthquake events · past 24 h</small><div class="tvx-mh-card-foot"><span id="tvx-mh-bd-quake-count">— Bangladesh bounds</span><span>REFRESH 60 SEC</span></div></article>
              <article class="tvx-mh-hazard-card tsunami"><div class="tvx-mh-card-top"><span>02 / TSUNAMI BULLETINS</span><b id="tvx-mh-tsunami-status" class="tvx-mh-status">CONNECTING</b></div><strong id="tvx-mh-tsunami-state">FEED CHECK</strong><small>NOAA bulletin feeds; Indian Ocean authority links</small><div class="tvx-mh-card-foot"><span id="tvx-mh-tsunami-count">— recent bulletins</span><span>NO PREDICTIVE CLAIM</span></div></article>
              <article class="tvx-mh-hazard-card flood"><div class="tvx-mh-card-top"><span>03 / FLOOD INTELLIGENCE</span><b class="tvx-mh-status linked">OFFICIAL PORTALS</b></div><strong>FORECAST INPUTS</strong><small>FFWC water levels & 24/48 h forecast API access is registration-dependent</small><div class="tvx-mh-card-foot"><span>NASA IMERG precipitation layer</span><span>STALE / LIVE CHECK REQUIRED</span></div></article>
            </div>
            <div class="tvx-mh-grid-main">
              <article class="tvx-mh-panel-card tvx-mh-map-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">GEOSPATIAL EVENT PLOT</span><h3>GLOBAL SEISMIC EVENT TRACKER</h3></div><span class="tvx-mh-map-legend"><i class="quake-dot"></i> USGS event <i class="station-dot"></i> station</span></div><canvas id="tvx-mh-earth-map" width="1200" height="520" aria-label="Equirectangular global event locator"></canvas><div class="tvx-mh-map-foot"><span>Geographic positions are taken from event/station metadata.</span><span>Not a navigation or inundation map.</span></div></article>
              <article class="tvx-mh-panel-card tvx-mh-feed-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">LIVE EVENT STREAM</span><h3>RECENT EARTHQUAKES</h3></div><button type="button" class="tvx-mh-text-btn" data-go="seismic">FULL FEED ↗</button></div><div id="tvx-mh-recent-events" class="tvx-mh-event-list"><div class="tvx-mh-empty">Waiting for USGS GeoJSON…</div></div></article>
            </div>
            <div class="tvx-mh-notice"><b>SAFETY / SCIENCE BOUNDARY</b><span>Earthquakes cannot currently be predicted reliably as to exact time, location and magnitude. This monitor reports detected events, network metadata and official warnings. It does not replace BMD, DDM, FFWC, INCOIS or local emergency instructions.</span></div>
          </section>
          <section class="tvx-mh-view" data-view="seismic">
            <div class="tvx-mh-section-head"><div><span class="tvx-mh-eyebrow">GROUND-BASED OBSERVATION</span><h2>SEISMIC SENSOR NETWORK & EVENT CATALOG</h2><p>Station discovery and event catalogue are separate from continuous raw waveform telemetry.</p></div><a class="tvx-mh-outline-link" href="https://service.earthscope.org/" target="_blank" rel="noopener">EARTHSCOPE SERVICES ↗</a></div>
            <div class="tvx-mh-metric-row"><div class="tvx-mh-metric"><small>USGS EVENT FEED</small><b id="tvx-mh-seis-feed-status">CONNECTING</b><span>catalog events · 24 hours</span></div><div class="tvx-mh-metric"><small>EARTHSCOPE STATION INVENTORY</small><b id="tvx-mh-station-count">—</b><span>metadata records in regional query</span></div><div class="tvx-mh-metric"><small>LIVE WAVEFORM SOCKET</small><b id="tvx-mh-stream-status">NOT CONNECTED</b><span>Direct EarthScope SeedLink over WSS</span></div></div>
            <div class="tvx-mh-grid-main"><article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">STATION METADATA</span><h3>DISCOVERED GROUND STATIONS</h3></div><span id="tvx-mh-station-meta" class="tvx-mh-small-status">QUERYING SOUTH ASIA WINDOW</span></div><div id="tvx-mh-station-list" class="tvx-mh-station-list"><div class="tvx-mh-empty">Querying EarthScope FDSN Station service. Next step: subscribe to the matching live SeedLink streams.</div></div></article><article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">SENSOR TELEMETRY INPUT</span><h3>LIVE EARTHSCOPE SEEDLINK STREAM</h3></div><span class="tvx-mh-small-status">OPTIONAL / USER-PROVIDED</span></div><p class="tvx-mh-copy">Direct EarthScope SeedLink v4 over WSS is enabled. Station metadata is discovered first; the monitor then requests only a bounded regional set of available station IDs and vertical broadband/high-rate streams. One shared connection is used, with no frequent keepalive polling.</p><label class="tvx-mh-field-label" for="tvx-mh-ws-url">EarthScope SeedLink WSS endpoint</label><div class="tvx-mh-input-row"><input id="tvx-mh-ws-url" type="url" value="wss://rtserve.earthscope.org/seedlink" autocomplete="off"><button type="button" id="tvx-mh-ws-connect" class="tvx-mh-primary-btn">CONNECT LIVE SEEDLINK</button><button type="button" id="tvx-mh-ws-disconnect" class="tvx-mh-quiet-btn">DISCONNECT</button></div><div id="tvx-mh-sensor-output" class="tvx-mh-sensor-output">SEEDLINK NOT CONNECTED · WAITING FOR STATION INVENTORY</div><div class="tvx-mh-wave-wrap"><canvas id="tvx-mh-wave" width="900" height="120"></canvas></div><small class="tvx-mh-microcopy">The chart shows received MiniSEED packet arrival activity only. Raw MiniSEED samples are not decoded into calibrated acceleration/velocity here; it is not a seismogram, PGA/PGV estimate or automatic evacuation threshold.</small></article></div>
            <article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">EVENT CATALOG</span><h3>DETECTED EARTHQUAKES · PAST 24 HOURS</h3></div><span id="tvx-mh-event-feed-meta" class="tvx-mh-small-status">USGS COMCAT</span></div><div id="tvx-mh-all-events" class="tvx-mh-table-wrap"></div></article>
          </section>
          <section class="tvx-mh-view" data-view="tsunami">
            <div class="tvx-mh-section-head"><div><span class="tvx-mh-eyebrow">SEISMIC + SEA-LEVEL WARNING SYSTEMS</span><h2>TSUNAMI THREAT MONITOR</h2><p>Official bulletins are surfaced with issuing centre and coverage; a seismic event alone is not a tsunami warning.</p></div><a class="tvx-mh-outline-link" href="https://tsunami.incois.gov.in/" target="_blank" rel="noopener">INDIAN OCEAN / INCOIS ↗</a></div>
            <div class="tvx-mh-warning-state" id="tvx-mh-tsunami-warning-state"><span class="state-orb"></span><div><small>OFFICIAL FEED STATE</small><b>CHECKING WARNING CENTRE BULLETINS</b><span>Do not interpret a missing feed as “no tsunami risk”.</span></div></div>
            <div class="tvx-mh-grid-main"><article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">OFFICIAL BULLETIN SOURCES</span><h3>RECENT TSUNAMI MESSAGES</h3></div></div><div id="tvx-mh-tsunami-items" class="tvx-mh-event-list"><div class="tvx-mh-empty">Querying NOAA PTWC/NTWC Atom feeds…</div></div></article><article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">INDIAN OCEAN REGIONAL PROVIDER</span><h3>INCOIS / ITEWC</h3></div><span class="tvx-mh-small-status">OFFICIAL WEB STATUS</span></div><p class="tvx-mh-copy">INCOIS is an Indian Ocean Tsunami Service Provider. Its operational system uses real-time seismic stations, bottom-pressure recorders and tide gauges. TerraVex does not receive its internal sensor telemetry unless a formal data interface is provided.</p><a class="tvx-mh-source-card" href="https://tsunami.incois.gov.in/" target="_blank" rel="noopener"><b>OPEN INCOIS LIVE TSUNAMI UPDATES ↗</b><span>Official Indian Tsunami Early Warning System portal</span></a><a class="tvx-mh-source-card" href="https://www.bmd.gov.bd/web/p/Tsunami-Warning" target="_blank" rel="noopener"><b>OPEN BANGLADESH BMD TSUNAMI WARNING ↗</b><span>National meteorological warning page</span></a><a class="tvx-mh-source-card" href="https://www.tsunami.gov/" target="_blank" rel="noopener"><b>OPEN NOAA TSUNAMI WARNING CENTERS ↗</b><span>PTWC and NTWC bulletin coverage differs by region</span></a><div class="tvx-mh-official-live"><iframe title="INCOIS Indian Tsunami Early Warning System status" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" src="https://tsunami.incois.gov.in/"></iframe><small>INCOIS page may deny embedding; use the official link above if unavailable.</small></div></article></div>
            <div class="tvx-mh-notice"><b>TSUNAMI WARNING POLICY</b><span>Only issuing-centre bulletins are presented as official warning/watch/advisory. USGS “tsunami” event flag is treated as an event attribute, never as a locally applicable tsunami warning. Verify Bangladesh instructions with BMD/DDM and the relevant Indian Ocean provider.</span></div>
          </section>
          <section class="tvx-mh-view" data-view="flood">
            <div class="tvx-mh-section-head"><div><span class="tvx-mh-eyebrow">HYDROLOGY + SATELLITE PRECIPITATION</span><h2>FLOOD FORECAST & INUNDATION INTELLIGENCE</h2><p>National river gauge/forecast bulletins take priority; satellite rainfall and flood maps are complementary observations.</p></div><a class="tvx-mh-outline-link" href="https://ffwc.gov.bd/" target="_blank" rel="noopener">BANGLADESH FFWC ↗</a></div>
            <div class="tvx-mh-metric-row"><div class="tvx-mh-metric"><small>FFWC API</small><b>REGISTRATION / SCHEMA REQUIRED</b><span>Official API service portal reachable by link; no undocumented endpoint guessed</span></div><div class="tvx-mh-metric"><small>NASA GPM IMERG</small><b>NEAR-REAL-TIME RAINFALL</b><span>Early estimates have processing latency (about 4 h typical)</span></div><div class="tvx-mh-metric"><small>GloFAS</small><b>DAILY FORECAST / NRT FLOOD MAP</b><span>Account access may be required; not a flash-flood nowcast</span></div></div>
            <article class="tvx-mh-panel-card tvx-mh-flood-check"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">FFWC DANGER-LEVEL CROSS-CHECK</span><h3>RIVER GAUGE STAGE CLASSIFIER</h3></div><span class="tvx-mh-small-status">MANUAL INPUT · NOT A LIVE FFWC API</span></div><p class="tvx-mh-copy">Enter a published station reading and that same station's official danger level, using the same datum and metres. The stage bands follow FFWC's published threshold convention; this tool does not replace the official forecast.</p><div class="tvx-mh-flood-inputs"><label>Station / river<input id="tvx-mh-flood-station" type="text" maxlength="90" placeholder="e.g. Brahmaputra · Bahadurabad"></label><label>Observed level (m)<input id="tvx-mh-flood-level" type="number" step="0.01" placeholder="e.g. 19.85"></label><label>Danger level (m)<input id="tvx-mh-flood-danger" type="number" step="0.01" placeholder="official station value"></label><label>Observation time (local)<input id="tvx-mh-flood-time" type="datetime-local"></label></div><div class="tvx-mh-button-row"><button type="button" id="tvx-mh-flood-check" class="tvx-mh-primary-btn">CHECK OFFICIAL STAGE BAND</button><span id="tvx-mh-flood-result" class="tvx-mh-flood-result">NO READING ENTERED · NO STAGE CLAIM</span></div><small class="tvx-mh-microcopy">Input older than 6 hours or future-dated is marked stale/invalid and cannot be treated as a current stage. Same datum, units and station identity are mandatory.</small></article>
            <div class="tvx-mh-grid-main"><article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">BANGLADESH OFFICIAL SOURCES</span><h3>WATER LEVEL & FLOOD BULLETINS</h3></div></div><a class="tvx-mh-source-card" href="https://api.ffwc.gov.bd/" target="_blank" rel="noopener"><b>FFWC / BWDB API SERVICE ↗</b><span>Documented data types: live river levels, flood warnings, 24 h/48 h forecast and station geospatial details. Developer routes are provided upon registration.</span></a><a class="tvx-mh-source-card" href="https://ffwc.gov.bd/" target="_blank" rel="noopener"><b>FFWC FLOOD FORECAST & WARNING CENTRE ↗</b><span>Official Bangladesh river hydrographs, warning bulletins and forecast portal</span></a><a class="tvx-mh-source-card" href="https://rapid.ddm.gov.bd/home/weather/" target="_blank" rel="noopener"><b>DDM AWARE MULTI-HAZARD ALERT MAP ↗</b><span>Department of Disaster Management ongoing alerts and bulletins</span></a><a class="tvx-mh-source-card" href="https://global-flood.emergency.copernicus.eu/" target="_blank" rel="noopener"><b>COPERNICUS GLOBAL FLOOD AWARENESS SYSTEM ↗</b><span>Global river flood forecast and satellite-based monitoring services</span></a></article><article class="tvx-mh-panel-card"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">SATELLITE RAINFALL CONTEXT</span><h3>NASA IMERG OBSERVATION NOTES</h3></div></div><div class="tvx-mh-rain-visual"><div class="rain-radar"><span></span><i></i><b></b></div><div><strong>0.1° GRID · 30-MIN PRODUCT</strong><p>IMERG combines satellite microwave/infrared observations and gauge calibration. Its Early Run is near-real-time but delayed; it does not equal a river-level forecast.</p><a href="https://worldview.earthdata.nasa.gov/?l=IMERG_Precipitation_Rate_30min,Coastlines_15m,Reference_Labels&v=88,20,95,28" target="_blank" rel="noopener">OPEN NASA WORLDVIEW RAINFALL LAYER ↗</a></div></div><p class="tvx-mh-microcopy">Automatic flood severity is deliberately withheld until station thresholds, forecast format, datum, basin routing and official alert codes are configured from BWDB/FFWC documentation.</p></article></div>
            <article class="tvx-mh-panel-card tvx-mh-official-portal"><div class="tvx-mh-panel-heading"><div><span class="tvx-mh-eyebrow">BANGLADESH GOVERNMENT LIVE PORTAL</span><h3>DDM AWARE · ONGOING MULTI-HAZARD ALERT MAP</h3></div><a href="https://rapid.ddm.gov.bd/home/weather/" target="_blank" rel="noopener" class="tvx-mh-text-btn">OPEN FULL PORTAL ↗</a></div><iframe title="Bangladesh Department of Disaster Management AWARE live alert portal" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" src="https://rapid.ddm.gov.bd/home/weather/"></iframe><small class="tvx-mh-microcopy">If the government site blocks embedding, use Open Full Portal above. TerraVex does not scrape or re-label DDM alert levels.</small></article>
          </section>
          <section class="tvx-mh-view" data-view="satellite">
            <div class="tvx-mh-section-head"><div><span class="tvx-mh-eyebrow">ORBITAL EARTH OBSERVATION</span><h2>SATELLITE RECONNAISSANCE & IMPACT CONTEXT</h2><p>Satellite imagery supports situational awareness and impact mapping; acquisition/processing latency must remain visible.</p></div><a class="tvx-mh-outline-link" href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA WORLDVIEW ↗</a></div>
            <div class="tvx-mh-satellite-frame"><div class="tvx-mh-satellite-frame-head"><span><i></i> NASA WORLDVIEW / GIBS</span><small>REMOTE SENSING VISUALIZATION · NOT LIVE VIDEO</small><a href="https://worldview.earthdata.nasa.gov/?l=IMERG_Precipitation_Rate_30min,Coastlines_15m,Reference_Labels&v=88,20,95,28" target="_blank" rel="noopener">OPEN FULL VIEW ↗</a></div><iframe title="NASA Worldview satellite and precipitation visualization" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" src="https://worldview.earthdata.nasa.gov/?l=IMERG_Precipitation_Rate_30min,Coastlines_15m,Reference_Labels&v=88,20,95,28"></iframe></div>
            <div class="tvx-mh-grid-main"><article class="tvx-mh-panel-card"><span class="tvx-mh-eyebrow">EARTHQUAKE / CRUSTAL DEFORMATION</span><h3>INSAR & OPTICAL IMAGERY</h3><p class="tvx-mh-copy">Sentinel-1 radar and other satellite products can support post-event ground-deformation and damage assessment. Repeat-pass acquisition, processing time, coherence, atmosphere and reference geometry limit immediacy. No pre-earthquake prediction is inferred from imagery.</p><a class="tvx-mh-source-card" href="https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Sentinel-1" target="_blank" rel="noopener"><b>ESA SENTINEL-1 MISSION ↗</b><span>Radar Earth observation and change detection</span></a></article><article class="tvx-mh-panel-card"><span class="tvx-mh-eyebrow">FLOOD EXTENT / RAINFALL</span><h3>SAR + IMERG + RIVER GAUGES</h3><p class="tvx-mh-copy">Combine Sentinel-1 flood extent when new scenes are available, NASA GPM rainfall estimates, FFWC station levels/forecasts and local gauge observations. Keep observed, forecast and modelled fields separate.</p><a class="tvx-mh-source-card" href="https://emergency.copernicus.eu/data/" target="_blank" rel="noopener"><b>COPERNICUS EMERGENCY MAPPING DATA ↗</b><span>GloFAS and Global Flood Monitoring data access</span></a></article></div>
          </section>
          <section class="tvx-mh-view" data-view="alerts"><div class="tvx-mh-section-head"><div><span class="tvx-mh-eyebrow">EVENT & BULLETIN HISTORY</span><h2>LIVE ALERT LOG</h2><p>Alerts are generated only from supported event/bulletin conditions and remain attributed to the source.</p></div><button type="button" id="tvx-mh-export-alerts" class="tvx-mh-outline-link">EXPORT ALERT LOG ↓</button></div><div id="tvx-mh-alert-log" class="tvx-mh-alert-log"><div class="tvx-mh-empty">No new alert in this session.</div></div></section>
          <section class="tvx-mh-view" data-view="settings"><div class="tvx-mh-section-head"><div><span class="tvx-mh-eyebrow">SOURCE CONNECTION CONTROL</span><h2>DATA SOURCE HEALTH & ALERT DELIVERY</h2><p>Connection states describe real fetch/metadata status; a portal link is not represented as a live API connection.</p></div></div><div id="tvx-mh-source-health" class="tvx-mh-source-health"></div><div class="tvx-mh-grid-main"><article class="tvx-mh-panel-card"><span class="tvx-mh-eyebrow">BROWSER ALERT DELIVERY</span><h3>LOCAL NOTIFICATIONS</h3><p class="tvx-mh-copy">Notifications are delivered only while this app is running and the browser has granted permission. Browser delivery is not a guaranteed emergency broadcast channel.</p><div class="tvx-mh-button-row"><button type="button" id="tvx-mh-notify-enable" class="tvx-mh-primary-btn">ENABLE NOTIFICATIONS</button><button type="button" id="tvx-mh-sound-toggle" class="tvx-mh-quiet-btn">ENABLE ALERT SOUND</button></div><small id="tvx-mh-notify-status" class="tvx-mh-microcopy">Permission: ${esc(state.notificationPermission)} · sound off</small></article><article class="tvx-mh-panel-card"><span class="tvx-mh-eyebrow">SOURCE AND DATA GOVERNANCE</span><h3>UNVERIFIED SOURCES STAY UNVERIFIED</h3><p class="tvx-mh-copy">No private agency credentials are bundled. EarthScope public SeedLink WSS is available for manual connection; any additional national sensor feed or FFWC developer API must be enabled only after the data owner grants access. The application does not send alerts to public authorities.</p><button type="button" id="tvx-mh-refresh-all" class="tvx-mh-primary-btn">RECHECK ALL AVAILABLE FEEDS</button></article></div></section>
        </main>
        <footer class="tvx-mh-footer"><span>TERRAVEX MULTI-HAZARD EARTH INTELLIGENCE · ${VERSION}</span><span>INFORMATION / DECISION SUPPORT ONLY · FOLLOW OFFICIAL WARNINGS</span></footer>
      </div>`;
    document.body.appendChild(root);
    bindUI();
    renderAll();
    startFeeds();
    window.TERRAVEX_MULTI_HAZARD_V102 = {
      version: VERSION,
      open: openPanel,
      close: closePanel,
      refresh: refreshAll,
      getStatus: () => ({ version: VERSION, open: state.open, feeds: Object.assign({}, state.feeds), eventCount: state.events.length, emscEventCount: state.emscEvents.length, catalogueMatches: CORE.clusterCatalogEvents(state.events, state.emscEvents).filter(e => !!e.matchingCatalogueEventId).length, catalogueDisagreements: CORE.clusterCatalogEvents(state.events, state.emscEvents).filter(e => e.requiresReview).length, stationInventoryCount: state.stations.length, tsunamiBulletins: state.tsunamiItems.length, tsunamiRegionalMatches: state.tsunamiItems.filter(x => x.localRegionMatch).length, seedlinkTransferPhase: state.seedlinkPhase === 'streaming', livePacketsReceived: state.seedlinkPackets > 0, seedlinkPhase: state.seedlinkPhase, seedlinkPackets: state.seedlinkPackets, seedlinkRecordReviews: state.seedlinkRecordReviews, quakeCatalogueInitialised: state.quakesInitialized, streamStations: Object.keys(state.seedlinkStats).length, last: Object.assign({}, state.last) })
    };
  }
  function bindUI() {
    $('tvx-mh-close').addEventListener('click', closePanel);
    $('tvx-mh-refresh').addEventListener('click', refreshAll);
    $('tvx-mh-refresh-all').addEventListener('click', refreshAll);
    document.querySelectorAll('#tvx-mh-panel-v102 [data-tab]').forEach(b => b.addEventListener('click', () => activateTab(b.dataset.tab)));
    document.querySelectorAll('#tvx-mh-panel-v102 [data-go]').forEach(b => b.addEventListener('click', () => activateTab(b.dataset.go)));
    $('tvx-mh-notify-enable').addEventListener('click', async () => {
      if (typeof Notification === 'undefined') { $('tvx-mh-notify-status').textContent = 'Notifications are not supported in this browser.'; return; }
      state.notificationPermission = await Notification.requestPermission();
      $('tvx-mh-notify-status').textContent = `Permission: ${state.notificationPermission} · sound ${state.soundEnabled ? 'on' : 'off'}`;
    });
    $('tvx-mh-sound-toggle').addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      if (state.soundEnabled) playAlertTone();
      $('tvx-mh-sound-toggle').textContent = state.soundEnabled ? 'DISABLE ALERT SOUND' : 'ENABLE ALERT SOUND';
      $('tvx-mh-notify-status').textContent = `Permission: ${state.notificationPermission} · sound ${state.soundEnabled ? 'on' : 'off'}`;
    });
    $('tvx-mh-export-alerts').addEventListener('click', exportAlerts);
    $('tvx-mh-flood-check').addEventListener('click', checkFloodStage);
    $('tvx-mh-ws-connect').addEventListener('click', connectSensorGateway);
    $('tvx-mh-ws-disconnect').addEventListener('click', disconnectSensorGateway);
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && state.open) closePanel(); });
    $('tvx-mh-panel-v102').addEventListener('click', e => { if (e.target.id === 'tvx-mh-panel-v102') closePanel(); });
  }
  function checkFloodStage() {
    const level = $('tvx-mh-flood-level').value;
    const danger = $('tvx-mh-flood-danger').value;
    const timeText = $('tvx-mh-flood-time').value;
    const out = $('tvx-mh-flood-result');
    if (!out) return;
    const stationName = $('tvx-mh-flood-station').value.trim();
    if (!stationName || !timeText) { out.textContent = 'STATION NAME + OBSERVATION TIME REQUIRED'; out.dataset.stage = 'INVALID'; return; }
    const observedAt = new Date(timeText).getTime(), ageMs = Date.now() - observedAt;
    if (!Number.isFinite(observedAt) || ageMs < -5 * 60000 || ageMs > 6 * 3600000) {
      out.textContent = ageMs > 6 * 3600000 ? 'STALE INPUT · OLDER THAN 6 HOURS · NO CURRENT STAGE CLAIM' : 'INVALID / FUTURE OBSERVATION TIME · NO STAGE CLAIM';
      out.dataset.stage = 'STALE'; return;
    }
    const result = CORE.classifyFloodStage(level, danger);
    out.textContent = `${result.stage.replaceAll('_', ' ')} · Δ ${result.deltaM == null ? '—' : result.deltaM.toFixed(2) + ' m'} · ${result.explanation} · MANUAL ${$('tvx-mh-flood-station').value.trim() || 'UNNAMED STATION'}`;
    out.dataset.stage = result.stage;
    out.dataset.alertEligible = String(result.alertEligible);
  }

  function openPanel() {
    state.open = true;
    const root = $('tvx-mh-panel-v102');
    if (root) { root.classList.add('is-open'); root.setAttribute('aria-hidden', 'false'); document.body.classList.add('tvx-mh-lock'); }
    renderAll();
  }
  function closePanel() {
    state.open = false;
    const root = $('tvx-mh-panel-v102');
    if (root) { root.classList.remove('is-open'); root.setAttribute('aria-hidden', 'true'); document.body.classList.remove('tvx-mh-lock'); }
  }
  function activateTab(name) {
    state.activeTab = name;
    document.querySelectorAll('#tvx-mh-panel-v102 [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('#tvx-mh-panel-v102 [data-view]').forEach(v => v.classList.toggle('active', v.dataset.view === name));
    if (name === 'overview') drawEventMap();
    if (name === 'seismic') drawWave();
  }
  function startFeeds() {
    refreshAll();
    state.refreshTimer = setInterval(() => { refreshQuakes(); refreshTsunami(); }, 60000);
    state.stationTimer = setInterval(discoverStations, 12 * 3600000);
    state.uiTimer = setInterval(() => { updateClock(); drawEventMap(); }, 1000);
  }
  function refreshAll() { refreshQuakes(); refreshTsunami(); discoverStations(); }

  function renderFeedBadges() {
    const map = { 'tvx-mh-quake-status': 'usgs', 'tvx-mh-tsunami-status': null };
    Object.entries(map).forEach(([id, key]) => {
      const el = $(id); if (!el) return;
      const status = key ? state.feeds[key] : (['warning'].includes(state.feeds.tsunamiPt) || ['warning'].includes(state.feeds.tsunamiNt) ? 'warning' : (state.feeds.tsunamiPt === 'connected' || state.feeds.tsunamiNt === 'connected' ? 'connected' : 'error'));
      el.textContent = statusText(status); el.className = `tvx-mh-status ${status}`;
    });
  }
  function renderAll() {
    renderFeedBadges(); renderEvents(); renderTsunami(); renderStations(); renderAlerts(); renderSourceHealth(); updateClock(); drawEventMap(); drawWave();
  }
  function renderEvents() {
    const local = state.events.filter(e => CORE.isInBounds(e));
    const count = $('tvx-mh-quake-count'); if (count) count.textContent = String(state.events.length);
    const localCount = $('tvx-mh-bd-quake-count'); if (localCount) localCount.textContent = `${local.length} within Bangladesh bounds`;
    const feedStatus = $('tvx-mh-seis-feed-status'); if (feedStatus) feedStatus.textContent = statusText(state.feeds.usgs);
    const recent = $('tvx-mh-recent-events');
    if (recent) recent.innerHTML = state.events.slice(0, 7).map(eventCard).join('') || '<div class="tvx-mh-empty">No events returned by the current USGS feed.</div>';
    const all = $('tvx-mh-all-events');
    const reconciled = CORE.clusterCatalogEvents(state.events, state.emscEvents);
    if (all) all.innerHTML = `<div class="tvx-mh-catalogue-note">USGS + EMSC catalogue matching by origin time ≤90 s and epicentre distance ≤75 km. Agreement means catalogue reports are geographically/time-consistent; it is not independent sensor confirmation and not a probability score.</div><table class="tvx-mh-table"><thead><tr><th>UTC TIME</th><th>MAG</th><th>DEPTH</th><th>LOCATION</th><th>USGS ALERT</th><th>USGS / EMSC NST · GAP · RMS</th><th>CATALOGUE MATCH</th><th>SOURCE</th></tr></thead><tbody>${reconciled.slice(0, 100).map(e => `<tr><td>${esc(new Date(e.time).toISOString().replace('T',' ').replace('.000Z','Z'))}</td><td><b>${e.magnitude == null ? '—' : esc(e.magnitude.toFixed(1))}</b></td><td>${e.depthKm == null ? '—' : esc(e.depthKm.toFixed(1)) + ' km'}</td><td>${esc(e.place)}</td><td><span class="tvx-mh-pill ${esc(e.alert || 'none')}">${esc(CORE.officialAlertLabel(e.alert))}</span></td><td>USGS ${e.stationCount == null ? '—' : e.stationCount} / ${e.azimuthalGap == null ? '—' : e.azimuthalGap.toFixed(0) + '°'} / ${e.rms == null ? '—' : e.rms.toFixed(2)}<br>EMSC ${!e.matchingCatalogueMetadata ? '—' : `${e.matchingCatalogueMetadata.stationCount == null ? '—' : e.matchingCatalogueMetadata.stationCount} / ${e.matchingCatalogueMetadata.azimuthalGap == null ? '—' : e.matchingCatalogueMetadata.azimuthalGap.toFixed(0) + '°'} / ${e.matchingCatalogueMetadata.rms == null ? '—' : e.matchingCatalogueMetadata.rms.toFixed(2)}`}</td><td><span class="tvx-mh-pill ${e.requiresReview ? 'orange' : e.matchingCatalogueEventId ? 'green' : 'none'}">${esc(e.corroborationLevel.replaceAll('_',' '))}</span>${e.corroboration.centroidSeparationKm == null ? '' : `<small> · ${e.corroboration.centroidSeparationKm} km / ${e.corroboration.timeDeltaSeconds}s / ΔM ${e.corroboration.magnitudeDelta == null ? '—' : e.corroboration.magnitudeDelta}</small>`}</td><td>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">USGS ↗</a>` : 'USGS'}</td></tr>`).join('')}</tbody></table>`;
    const meta = $('tvx-mh-event-feed-meta'); if (meta) meta.textContent = `${state.events.length} USGS · ${state.emscEvents.length} EMSC · ${state.feeds.emsc === 'connected' ? 'CROSS-CHECK READY' : 'EMSC UNAVAILABLE'}`;
    $('tvx-mh-alert-count').textContent = String(state.alerts.length);
  }
  function eventCard(e) {
    const tag = e.magnitude == null ? 'M —' : `M ${e.magnitude.toFixed(1)}`;
    const match = CORE.clusterCatalogEvents([e], state.emscEvents)[0];
    const check = match && match.matchingCatalogueEventId ? ' · EMSC CATALOGUE MATCH' : ' · USGS ONLY';
    return `<article class="tvx-mh-event-item"><span class="tvx-mh-mag">${esc(tag)}</span><div><b>${esc(e.place)}</b><small>${esc(age(e.time))} · depth ${e.depthKm == null ? '—' : e.depthKm.toFixed(1) + ' km'}${esc(check)}</small></div><span class="tvx-mh-event-alert ${esc(e.alert || '')}">${esc(CORE.officialAlertLabel(e.alert))}</span></article>`;
  }
  function renderTsunami() {
    const warn = state.tsunamiItems.filter(x => ['warning', 'watch', 'advisory'].includes(x.classification));
    const stateEl = $('tvx-mh-tsunami-state');
    const badge = $('tvx-mh-tsunami-status');
    if (stateEl) stateEl.textContent = warn.length ? `${warn.length} RECENT MESSAGE(S)` : 'NO RECENT WARNING BULLETIN FOUND';
    if ($('tvx-mh-tsunami-count')) $('tvx-mh-tsunami-count').textContent = `${state.tsunamiItems.length} recent bulletins`;
    if ($('tvx-mh-tsunami-warning-state')) {
      const p = $('tvx-mh-tsunami-warning-state');
      p.classList.toggle('is-warning', warn.length > 0);
      p.querySelector('b').textContent = warn.length ? `${warn.length} RECENT WARNING / WATCH / ADVISORY ITEM(S) — VALIDITY + REGION NOT VERIFIED` : 'NO RECENT WARNING ITEM IN FETCHED NOAA FEEDS';
      p.querySelector('span:not(.state-orb)').textContent = 'Feed entries may have expired or cover other basins. This does not certify no tsunami threat; verify current validity and Bangladesh coverage with BMD/INCOIS.';
    }
    const list = $('tvx-mh-tsunami-items');
    if (list) list.innerHTML = state.tsunamiItems.length ? state.tsunamiItems.slice(0, 12).map(x => `<article class="tvx-mh-event-item"><span class="tvx-mh-mag">${esc(x.classification.toUpperCase())}</span><div><b>${esc(x.title)}</b><small>${esc(x.source)} · ${esc(age(x.updated))} · ${x.localRegionMatch ? 'REGIONAL TEXT MATCH — VERIFY LOCALLY' : 'NO BANGLADESH/BAY OF BENGAL TEXT MATCH'}</small></div>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">OPEN ↗</a>` : ''}</article>`).join('') : '<div class="tvx-mh-empty">No recent items parsed, or public feed access was blocked. Check official INCOIS and BMD pages directly.</div>';
  }
  function renderStations() {
    if ($('tvx-mh-station-count')) $('tvx-mh-station-count').textContent = String(state.stations.length);
    if ($('tvx-mh-stream-status') && state.seedlinkPhase === 'disconnected') $('tvx-mh-stream-status').textContent = 'NOT CONNECTED';
    if ($('tvx-mh-station-meta')) $('tvx-mh-station-meta').textContent = state.feeds.stations === 'inventory' ? `${state.stations.length} METADATA RECORDS · NOT STREAMING` : statusText(state.feeds.stations);
    const list = $('tvx-mh-station-list');
    if (list) {
      const preferred = CORE.makeSeedLinkStationCommands(state.stations, 12);
      const preferredIds = new Set(preferred.map(s => s.id));
      const displayStations = preferred.concat(state.stations.filter(s => !preferredIds.has(`${s.network}_${s.station}`))).slice(0, 40);
      list.innerHTML = state.stations.length ? displayStations.map(s => {
        const stream = state.seedlinkStats[`${s.network}_${s.station}`];
        return `<div class="tvx-mh-station-item"><b>${esc(s.network || '—')}.${esc(s.station || '—')}</b><span>${esc(s.site || 'Station name not supplied')}</span><small>${s.latitude.toFixed(3)}, ${s.longitude.toFixed(3)}${s.elevationM == null ? '' : ` · ${s.elevationM.toFixed(0)} m`} · ${stream ? `LIVE PACKETS ${stream.packets} · ${stream.assessment ? stream.assessment.grade : 'HEADER PENDING'} · ${stream.header ? `${stream.header.sampleCount} SAMPLES @ ${stream.header.sampleRate || 'RATE ?'} Hz · ${new Date(stream.header.timestamp).toISOString()}` : 'MINISEED2 HEADER UNAVAILABLE'} · SEQ JUMPS ${stream.sequenceJumps || 0} · OUT OF ORDER ${stream.sequenceOutOfOrder || 0}` : 'METADATA ONLY'}</small></div>`;
      }).join('') : `<div class="tvx-mh-empty">${state.last.stations ? esc(state.last.stations.detail) : 'Querying station metadata…'}<br>Station inventory is limited to networks indexed by this data centre. It is not a complete national/global sensor map.</div>`;
    }
  }
  function renderAlerts() {
    const box = $('tvx-mh-alert-log'); if (!box) return;
    box.innerHTML = state.alerts.length ? state.alerts.map(a => `<article class="tvx-mh-alert-item ${esc(a.kind)}"><span class="tvx-mh-alert-dot"></span><div><b>${esc(a.title)}</b><p>${esc(a.detail)}</p><small>${esc(a.source)} · ${esc(fmtTime(a.at))}</small></div>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">SOURCE ↗</a>` : ''}</article>`).join('') : '<div class="tvx-mh-empty">No new supported bulletin/event alert detected in this browser session.</div>';
    if ($('tvx-mh-alert-count')) $('tvx-mh-alert-count').textContent = String(state.alerts.length);
  }
  function renderSourceHealth() {
    const box = $('tvx-mh-source-health'); if (!box) return;
    const sources = [
      ['USGS ComCat / GeoJSON', 'usgs', SOURCES.usgs, 'Primary fast event catalogue; post-event detection, not a prediction or raw waveform stream.'],
      ['EMSC FDSN Event Catalogue', 'emsc', SOURCES.emsc, 'Second event catalogue used for time/epicentre agreement; catalogues may share contributing stations and are not independent physical sensors.'],
      ['EarthScope FDSN Station + SeedLink WSS', 'stations', SOURCES.station, 'Regional station metadata inventory; direct live SeedLink v4 WSS data begins only after manual Connect.'] ,
      ['NOAA PTWC Atom', 'tsunamiPt', SOURCES.tsunamiPt, 'Pacific & Caribbean service coverage; not Bangladesh national authority.'],
      ['NOAA NTWC Atom', 'tsunamiNt', SOURCES.tsunamiNt, 'US, Alaska and Canada service coverage.'],
      ['INCOIS / ITEWC', 'incois', SOURCES.incois, 'Indian Ocean regional provider portal; internal sensor telemetry not connected.'],
      ['Bangladesh BMD Tsunami Warning', 'linked', SOURCES.bmd, 'National warning page link; no public machine-readable API verified.'],
      ['Bangladesh FFWC / BWDB', 'ffwc', SOURCES.ffwcApi, 'API advertises live levels and 24/48 h forecasts; developer routes require registration.'],
      ['DDM AWARE', 'aware', SOURCES.aware, 'Government multi-hazard portal; connected as official portal link, not a scraped data feed.'],
      ['NASA GIBS / Worldview', 'nasa', SOURCES.worldview, 'Public Earth-observation imagery service; image acquisition and processing latency applies.'],
      ['Copernicus GloFAS', 'glofas', SOURCES.glofas, 'Daily river forecast / near-real-time flood monitoring; account or data access may be required.']
    ];
    box.innerHTML = sources.map(([name, key, url, detail]) => {
      const status = key === 'linked' ? 'linked' : key === 'glofas' ? 'linked' : state.feeds[key] || 'linked';
      const last = state.last[key];
      return `<article class="tvx-mh-source-health-item"><div><b>${esc(name)}</b><small>${esc(detail)}</small>${last && last.detail ? `<small class="tvx-mh-source-detail">${esc(last.detail)}</small>` : ''}</div><span class="tvx-mh-status ${esc(status)}">${esc(statusText(status))}</span><a href="${esc(url)}" target="_blank" rel="noopener">OPEN ↗</a></article>`;
    }).join('');
  }
  function updateClock() {
    const now = new Date();
    const local = now.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', hour12: false });
    if ($('tvx-mh-clock')) $('tvx-mh-clock').textContent = `LOCAL / DHAKA · ${local}`;
    if ($('tvx-mh-bigclock')) $('tvx-mh-bigclock').textContent = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka', hour12: false });
    const lastTimes = Object.values(state.last).map(x => x.at).filter(Boolean);
    if ($('tvx-mh-last-update')) $('tvx-mh-last-update').textContent = lastTimes.length ? `LAST CHECK · ${age(Math.max(...lastTimes))}` : 'LAST CHECK —';
  }
  function drawEventMap() {
    const canvas = $('tvx-mh-earth-map'); if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#06172a'); bg.addColorStop(1, '#081f35'); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(83,180,209,.20)'; ctx.lineWidth = 1;
    for (let lon = -180; lon <= 180; lon += 30) { const x = (lon + 180) / 360 * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let lat = -60; lat <= 60; lat += 30) { const y = (90 - lat) / 180 * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(53,211,255,.32)';
    const bx = (90.4 + 180) / 360 * w, by = (90 - 23.8) / 180 * h;
    ctx.strokeRect((88 + 180) / 360 * w, (90 - 26.8) / 180 * h, (4.8 / 360) * w, (6.3 / 180) * h); ctx.setLineDash([]);
    ctx.fillStyle = '#6adcfb'; ctx.font = 'bold 16px sans-serif'; ctx.fillText('BANGLADESH', bx + 10, by - 12);
    ctx.fillStyle = '#f7b94b'; ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
    const mapStations = state.stations.slice().sort((a, b) => {
      const activeA = state.seedlinkStats[`${a.network}_${a.station}`] ? 0 : 1;
      const activeB = state.seedlinkStats[`${b.network}_${b.station}`] ? 0 : 1;
      return activeA - activeB;
    }).slice(0, 300);
    mapStations.forEach((station) => {
      const x = (station.longitude + 180) / 360 * w, y = (90 - station.latitude) / 180 * h;
      const stationId = `${station.network}_${station.station}`;
      const hasPacket = !!state.seedlinkStats[stationId];
      ctx.beginPath(); ctx.lineWidth = hasPacket ? 2 : 1;
      ctx.strokeStyle = hasPacket ? 'rgba(93,255,170,.95)' : 'rgba(94,202,246,.65)';
      ctx.fillStyle = hasPacket ? 'rgba(93,255,170,.95)' : 'rgba(0,0,0,0)';
      ctx.arc(x, y, hasPacket ? 4 : 2.5, 0, Math.PI * 2);
      if (hasPacket) ctx.fill(); else ctx.stroke();
    });
    state.events.slice(0, 140).forEach((e) => {
      const x = (e.longitude + 180) / 360 * w, y = (90 - e.latitude) / 180 * h;
      const r = Math.max(3, Math.min(12, (e.magnitude || 1) * 1.35));
      ctx.beginPath(); ctx.fillStyle = e.magnitude >= 5.5 ? 'rgba(255,94,94,.9)' : 'rgba(58,210,255,.85)'; ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.strokeStyle = e.magnitude >= 5.5 ? 'rgba(255,94,94,.25)' : 'rgba(58,210,255,.22)'; ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(188,222,238,.8)'; ctx.font = '12px sans-serif'; ctx.fillText('SCHEMATIC EQUIRECTANGULAR LOCATOR · SOURCE COORDINATES · BLUE=INVENTORY / GREEN=PACKET', 18, h - 18);
  }
  function drawWave() {
    const c = $('tvx-mh-wave'); if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    const w = c.width, h = c.height; ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#061524'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(65,173,203,.2)'; ctx.lineWidth = 1;
    for (let y = 20; y < h; y += 20) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(69,216,232,.75)';
    const vals = state.sensorSamples.slice(-180);
    const bw = w / 180;
    vals.forEach((v, i) => { const x = i * bw; const bh = v ? h * .72 : 2; ctx.fillRect(x, h - bh, Math.max(1,bw-1), bh); });
    ctx.fillStyle = '#81aeba'; ctx.font = '11px sans-serif';
    ctx.fillText(`MINISEED PACKET ARRIVALS · ${state.seedlinkPackets} TOTAL`, 12, 14);
  }
  function connectSensorGateway() {
    const input = $('tvx-mh-ws-url');
    const url = (input.value.trim() || SOURCES.seedlink);
    if (!/^wss:\/\//i.test(url)) { $('tvx-mh-sensor-output').textContent = 'Use a secure wss:// endpoint for HTTPS-hosted TerraVex.'; return; }
    if (!state.stations.length) { $('tvx-mh-sensor-output').textContent = 'Station inventory is not available yet. Refresh the EarthScope FDSN station metadata first; no broad wildcard stream will be opened.'; return; }
    disconnectSensorGateway();
    state.socketUrl = url;
    // Keep one connection and a bounded station set nearest to Bangladesh.
    const selected = CORE.makeSeedLinkStationCommands(state.stations, 12);
    if (!selected.length) { $('tvx-mh-sensor-output').textContent = 'No valid station IDs in discovered FDSN metadata. Stream subscription stopped safely.'; return; }
    try {
      const ws = new WebSocket(url); state.socket = ws; ws.binaryType = 'arraybuffer';
      state.seedlinkPhase = 'connecting'; state.seedlinkPackets = 0; state.sensorSamples = []; state.seedlinkStats = {};
      $('tvx-mh-stream-status').textContent = 'CONNECTING';
      $('tvx-mh-sensor-output').textContent = `Opening EarthScope SeedLink v4 · one connection · ${selected.length} candidate regional stations…`;
      ws.onopen = () => { state.seedlinkPhase = 'await-hello'; ws.send('HELLO\r\n'); };
      ws.onmessage = (evt) => {
        if (typeof evt.data === 'string') handleSeedlinkText(evt.data, selected);
        else handleSeedlinkBinary(evt.data);
      };
      ws.onerror = () => {
        state.seedlinkPhase = 'error'; $('tvx-mh-stream-status').textContent = 'CONNECTION ERROR';
        $('tvx-mh-sensor-output').textContent = 'SeedLink WSS connection failed. Check network/WebSocket support, service status and station access.';
      };
      ws.onclose = (evt) => {
        if (state.socket === ws) {
          state.socket = null; state.seedlinkPhase = 'disconnected';
          $('tvx-mh-stream-status').textContent = `DISCONNECTED (${evt.code || 'closed'})`;
          if (!state.seedlinkPackets) $('tvx-mh-sensor-output').textContent = 'Connection closed before a seismic data packet was received. No live sensor stream is claimed.';
        }
      };
      state.seedlinkTargets = selected;
    } catch (e) {
      state.seedlinkPhase = 'error'; $('tvx-mh-stream-status').textContent = 'CONNECTION FAILED';
      $('tvx-mh-sensor-output').textContent = e.message || 'WebSocket could not be created.';
    }
  }
  function seedlinkSend(command) {
    if (!state.socket || state.socket.readyState !== WebSocket.OPEN) throw new Error('SeedLink socket is not open');
    state.socket.send(command + '\r\n');
  }
  function handleSeedlinkText(message, selected) {
    const text = String(message || '').trim();
    if (!text) return;
    if (/^SeedLink\s+v/i.test(text)) {
      state.seedlinkPhase = 'await-proto';
      seedlinkSend('SLPROTO 4.0');
      return;
    }
    if (/^ERROR\b/i.test(text)) {
      const failed = state.seedlinkPending;
      if (failed && failed.kind === 'station') {
        // Protocol v4: SELECT and DATA commands following a rejected STATION
        // are ignored until the next STATION; remove that complete station group.
        while (state.seedlinkQueue.length && state.seedlinkQueue[0].kind !== 'station' && state.seedlinkQueue[0].kind !== 'end') state.seedlinkQueue.shift();
      }
      state.seedlinkPending = null;
      if (state.seedlinkPhase === 'await-proto' || state.seedlinkPhase === 'await-agent') {
        state.seedlinkPhase = 'error';
        $('tvx-mh-stream-status').textContent = 'SEEDLINK HANDSHAKE ERROR';
        $('tvx-mh-sensor-output').textContent = text;
        return;
      }
      if (state.seedlinkPhase === 'await-command') sendNextSeedlinkCommand();
      return;
    }
    if (!/^OK\b/i.test(text)) return;
    if (state.seedlinkPhase === 'await-proto') {
      state.seedlinkPhase = 'await-agent'; seedlinkSend('USERAGENT TerraVex/102.1.0'); return;
    }
    if (state.seedlinkPhase === 'await-agent') {
      state.seedlinkPhase = 'await-command';
      state.seedlinkQueue = CORE.makeSeedLinkHandshakeQueue(selected);
      sendNextSeedlinkCommand(); return;
    }
    if (state.seedlinkPhase === 'await-command') {
      const done = state.seedlinkPending;
      state.seedlinkPending = null;
      if (done && done.kind === 'end') {
        state.seedlinkPhase = 'streaming';
        $('tvx-mh-stream-status').textContent = 'STREAMING · WAITING PACKETS';
        $('tvx-mh-sensor-output').textContent = 'SeedLink v4 handshake complete. Waiting for selected live MiniSEED packets…';
        return;
      }
      sendNextSeedlinkCommand();
    }
  }
  function sendNextSeedlinkCommand() {
    if (!state.seedlinkQueue.length) return;
    const next = state.seedlinkQueue.shift();
    state.seedlinkPending = next;
    try {
      seedlinkSend(next.command);
      // SeedLink v4 END has no textual OK reply; it immediately begins real-time transfer.
      if (next.kind === 'end') {
        state.seedlinkPending = null;
        state.seedlinkPhase = 'streaming';
        $('tvx-mh-stream-status').textContent = 'STREAMING · WAITING PACKETS';
        $('tvx-mh-sensor-output').textContent = 'SeedLink v4 handshake complete. Waiting for selected live MiniSEED packets…';
      }
    } catch (e) { state.seedlinkPhase = 'error'; $('tvx-mh-stream-status').textContent = 'COMMAND SEND ERROR'; $('tvx-mh-sensor-output').textContent = e.message; }
  }
  function handleSeedlinkBinary(buffer) {
    const packet = CORE.parseSeedLinkPacket(buffer);
    if (!packet) return;
    const format = packet.format, subformat = packet.subformat, payloadLen = packet.payloadLength, stationId = packet.station;
    if (format === 'J' && subformat === 'I') {
      try {
        const info = JSON.parse(new TextDecoder().decode(packet.payload));
        $('tvx-mh-sensor-output').textContent = `SeedLink INFO packet received · ${info.organization || info.software || 'EarthScope'}`;
      } catch (_) { /* optional informational packet */ }
      return;
    }
    if (!['2','3'].includes(format) || subformat !== 'D') return;
    state.seedlinkPackets++;
    const stat = state.seedlinkStats[stationId] || { packets: 0, last: 0, format: '', sequenceByStream: {}, sequenceJumps: 0, sequenceOutOfOrder: 0, mseedReviews: 0 };
    stat.packets++; stat.last = Date.now(); stat.format = `miniSEED ${format}`;
    if (format === '2') {
      stat.header = CORE.parseMiniSeed2Header(packet.payload);
      stat.assessment = CORE.assessMiniSeed2Record(stat.header, stationId);
      if (!stat.header || stat.assessment.grade !== 'HEADER_VALID') { stat.mseedReviews++; state.seedlinkRecordReviews++; }
      const streamKey = stat.header ? `${stat.header.location}_${stat.header.channel}` : 'MINISEED2_UNKNOWN_STREAM';
      if (packet.sequence != null && stat.header) {
        const previous = stat.sequenceByStream[streamKey];
        if (previous != null) {
          try { const delta = BigInt(packet.sequence) - BigInt(previous); if (delta <= 0n) stat.sequenceOutOfOrder++; else if (delta > 1n) stat.sequenceJumps++; } catch (_) { stat.sequenceOutOfOrder++; }
        }
        stat.sequenceByStream[streamKey] = packet.sequence;
      }
    } else {
      stat.header = null;
      stat.assessment = { grade: 'FORMAT_3_NOT_DECODED', issues: ['MINISEED3_HEADER_NOT_DECODED_BY_THIS_MODULE'] };
      stat.mseedReviews++; state.seedlinkRecordReviews++;
    }
    state.seedlinkStats[stationId] = stat;
    state.sensorSamples.push(1); state.sensorSamples = state.sensorSamples.slice(-180);
    $('tvx-mh-stream-status').textContent = `STREAMING · ${state.seedlinkPackets} PACKETS`;
    const headerSummary = stat.header ? `quality ${stat.header.qualityIndicator}/${stat.header.qualityMeaning} · ${stat.header.clockLocked ? 'clock-locked flag set' : 'clock-lock flag not set'} · time correction ${stat.header.timeCorrectionApplied ? 'already applied in record' : 'applied during timestamp assessment'}` : 'MiniSEED-3 header not decoded';
    $('tvx-mh-sensor-output').textContent = `${stationId} · ${stat.format} · ${stat.packets} packets · ${stat.assessment ? stat.assessment.grade : 'HEADER NOT AVAILABLE'} · ${headerSummary} · ${stat.assessment && stat.assessment.issues.length ? stat.assessment.issues.join(', ') : 'HEADER CHECKS PASSED'} · sequence jumps ${stat.sequenceJumps || 0}, out-of-order ${stat.sequenceOutOfOrder || 0} (sequence discontinuity is not proof of missing data) · last ${new Date(stat.last).toLocaleTimeString()} · ${payloadLen} bytes. Raw waveform samples remain undecoded; no PGA/PGV inferred.`;
    renderStations(); drawEventMap(); drawWave();
  }
  function disconnectSensorGateway() {
    const ws = state.socket; state.socket = null;
    if (ws) {
      try { if (ws.readyState === WebSocket.OPEN) ws.send('BYE\r\n'); ws.close(); } catch (_) { }
    }
    state.seedlinkPhase = 'disconnected'; state.seedlinkQueue = []; state.seedlinkPending = null;
    const s = $('tvx-mh-stream-status'); if (s) s.textContent = 'NOT CONNECTED';
    const o = $('tvx-mh-sensor-output'); if (o) o.textContent = 'SEEDLINK NOT CONNECTED · NO LIVE SENSOR STREAM';
  }
  function exportAlerts() {
    const rows = [['time_utc','hazard','title','detail','source','url']].concat(state.alerts.map(a => [new Date(a.at).toISOString(),a.kind,a.title,a.detail,a.source,a.url]));
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
    downloadBlob(csv, 'terravax-multi-hazard-alert-log-v102.csv', 'text/csv;charset=utf-8');
  }
  function downloadBlob(data, name, type) {
    const blob = new Blob([data], { type }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
})();
