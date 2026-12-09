/* TERRAVEX APEX Geospatial Intelligence v161.0.0
 * DXF upload + georeferencing + satellite/site/terrain context + 5 engineering modules.
 * Provider data are disclosed by source/date/resolution. No server credentials are embedded.
 */
(() => {
  'use strict';
  if (window.TERRAVEX_APEX_GEOSPATIAL) return;

  const VERSION = 'v161.0.0';
  const $ = id => document.getElementById(id);
  const state = {
    entered: false, activeTab: 'site', map: null, mapLayers: {}, baseLayers: {}, marker: null,
    footprintLayer: null, flowLayer: null, mapClickHandler: null, mapReady: false,
    lat: null, lon: null, locationAccuracyM: null, locationSource: null,
    file: null, fileText: null, model: null, units: null, unitScale: null, placement: null,
    transform: null, transformMethod: null, transformReport: null, terrain: null,
    sentinel2: [], sentinel1: [], sceneStatus: {},
    three: null, renderer: null, scene: null, camera: null, buildingGroup: null,
    terrainGroup: null, resizeObserver: null, renderRaf: 0, pointer: null, cameraYaw: -0.65,
    cameraPitch: 0.75, cameraDistance: 180, autoRotate: false, rotateTimer: 0,
    busy: new Set(), lastGeocodeAt: 0, activeSourceHash: null, lastError: '',
    layerMode: 'satellite', mapAttributionOk: true
  };

  const UNIT_FACTORS = { m: 1, mm: 0.001, cm: 0.01, ft: 0.3048, in: 0.0254, km: 1000 };
  const UNIT_NAMES = { 0: null, 1: 'in', 2: 'ft', 4: 'mm', 5: 'cm', 6: 'm', 7: 'km' };
  const WGS84 = { a: 6378137, f: 1 / 298.257223563, k0: 0.9996 };
  const MAX_DXF_BYTES = 40 * 1024 * 1024;
  const MAX_DXF_PAIRS = 1400000;
  const MAX_RENDER_SEGMENTS = 180000;
  const STAC_ENDPOINTS = [
    'https://stac.opensearch.dataspace.copernicus.eu/v1/search',
    'https://stac.dataspace.copernicus.eu/v1/search'
  ];

  function text(id, value) { const n = $(id); if (n) n.textContent = String(value == null ? '' : value); }
  function html(id, value) { const n = $(id); if (n) n.innerHTML = String(value == null ? '' : value); }
  function badge(id, value, kind = 'sim') { const n = $(id); if (n) { n.textContent = value; n.className = 'badge ' + kind; } }
  function setStatus(message, kind = 'info') {
    text('tvxAgGlobalStatus', message);
    const n = $('tvxAgGlobalStatus');
    if (n) n.dataset.state = kind;
    if (kind === 'error') state.lastError = message;
  }
  function setModuleStatus(id, message, kind = 'info') {
    text(id, message);
    const n = $(id); if (n) n.dataset.state = kind;
  }
  function finite(value) { const n = Number(value); return Number.isFinite(n); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function fmt(value, digits = 2) { return Number.isFinite(Number(value)) ? Number(value).toLocaleString(undefined, { maximumFractionDigits: digits }) : '—'; }
  function esc(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }
  function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
  async function fetchJson(url, options = {}, timeout = 18000) {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status + ' from ' + new URL(url).host);
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  function withBusy(key, fn) {
    if (state.busy.has(key)) return Promise.reject(new Error('This operation is already running.'));
    state.busy.add(key); updateBusyUi();
    return Promise.resolve().then(fn).finally(() => { state.busy.delete(key); updateBusyUi(); });
  }
  function updateBusyUi() {
    const any = state.busy.size > 0;
    document.querySelectorAll('[data-tvxa-busy]').forEach(b => { b.disabled = any; });
    text('tvxAgProcessing', any ? 'PROCESSING · ' + Array.from(state.busy).join(', ').toUpperCase() : 'IDLE');
  }

  // WGS84 <-> UTM conversion using the standard Transverse Mercator series.
  function utmZone(lon) { return clamp(Math.floor((lon + 180) / 6) + 1, 1, 60); }
  function latLonToUtm(lat, lon) {
    if (!finite(lat) || !finite(lon) || Math.abs(lat) >= 84 || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('Coordinate is outside the supported UTM latitude/longitude range (UTM: 80°S–84°N).');
    const a = WGS84.a, f = WGS84.f, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    let zone = utmZone(lon);
    if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) zone = 32;
    if (lat >= 72 && lat < 84) {
      if (lon >= 0 && lon < 9) zone = 31; else if (lon < 21 && lon >= 9) zone = 33; else if (lon < 33 && lon >= 21) zone = 35; else if (lon < 42 && lon >= 33) zone = 37;
    }
    const lon0 = ((zone - 1) * 6 - 180 + 3) * Math.PI / 180;
    const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180;
    const sin = Math.sin(phi), cos = Math.cos(phi), tan = Math.tan(phi);
    const N = a / Math.sqrt(1 - e2 * sin * sin), T = tan * tan, C = ep2 * cos * cos, A = cos * (lam - lon0);
    const M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 * e2 * e2 / 256) * phi
      - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 * e2 * e2 / 1024) * Math.sin(2 * phi)
      + (15 * e2 * e2 / 256 + 45 * e2 * e2 * e2 / 1024) * Math.sin(4 * phi)
      - (35 * e2 * e2 * e2 / 3072) * Math.sin(6 * phi));
    const x = 500000 + WGS84.k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120);
    let y = WGS84.k0 * (M + N * tan * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
    const hemisphere = lat >= 0 ? 'N' : 'S'; if (lat < 0) y += 10000000;
    return { easting: x, northing: y, zone, hemisphere, epsg: (hemisphere === 'N' ? 32600 : 32700) + zone };
  }
  function utmToLatLon(easting, northing, zone, hemisphere) {
    if (![easting, northing, zone].every(finite) || zone < 1 || zone > 60) throw new Error('Invalid UTM coordinate.');
    const a = WGS84.a, f = WGS84.f, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    const x = Number(easting) - 500000; let y = Number(northing); if (String(hemisphere).toUpperCase() === 'S') y -= 10000000;
    const M = y / WGS84.k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 * e2 * e2 / 256));
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu)
      + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
      + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
    const sin = Math.sin(phi1), cos = Math.cos(phi1), tan = Math.tan(phi1);
    const N1 = a / Math.sqrt(1 - e2 * sin * sin), R1 = a * (1 - e2) / Math.pow(1 - e2 * sin * sin, 1.5);
    const T1 = tan * tan, C1 = ep2 * cos * cos, D = x / (N1 * WGS84.k0);
    const lat = phi1 - (N1 * tan / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
    const lon0 = ((Number(zone) - 1) * 6 - 180 + 3) * Math.PI / 180;
    const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / cos;
    return { lat: lat * 180 / Math.PI, lon: lon * 180 / Math.PI };
  }

  function getPairs(textValue) {
    if (textValue.length > MAX_DXF_BYTES) throw new Error('DXF exceeds the 40 MB safety limit.');
    if (textValue.includes('\u0000')) throw new Error('Binary DXF is not supported by this importer. Please export an ASCII DXF from AutoCAD.');
    const rows = textValue.replace(/\r/g, '').split('\n');
    if (rows.length > MAX_DXF_PAIRS * 2) throw new Error('DXF contains too many group-code records.');
    const pairs = [];
    for (let i = 0; i + 1 < rows.length; i += 2) {
      const code = Number.parseInt(rows[i].trim(), 10);
      if (!Number.isFinite(code)) continue;
      pairs.push({ code, value: rows[i + 1] == null ? '' : rows[i + 1].trim() });
    }
    return pairs;
  }
  function findHeaderValue(pairs, variable, valueCode) {
    const i = pairs.findIndex(p => p.code === 9 && p.value === variable);
    if (i < 0) return null;
    for (let j = i + 1; j < Math.min(pairs.length, i + 8); j++) if (pairs[j].code === valueCode) return pairs[j].value;
    return null;
  }
  function first(pairs, code, fallback = null) { const p = pairs.find(x => x.code === code); return p ? p.value : fallback; }
  function all(pairs, code) { return pairs.filter(x => x.code === code).map(x => x.value); }
  function coord(pairs, base) {
    const x = Number(first(pairs, base)), y = Number(first(pairs, base + 10)), z = Number(first(pairs, base + 20, 0));
    return [x, y, Number.isFinite(z) ? z : 0];
  }
  function entityStyle(pairs, layers) {
    const layer = first(pairs, 8, '0') || '0';
    const trueColour = Number(first(pairs, 420, NaN));
    const aci = Number(first(pairs, 62, 256));
    const layerMeta = layers.get(layer) || { aci: 7, trueColour: null };
    return { layer, aci: aci === 256 ? layerMeta.aci : aci, trueColour: Number.isFinite(trueColour) ? trueColour : (aci === 256 ? layerMeta.trueColour : null) };
  }
  function aciRgb(index) {
    const fixed = { 1:[255,0,0],2:[255,255,0],3:[0,255,0],4:[0,255,255],5:[0,0,255],6:[255,0,255],7:[255,255,255],8:[128,128,128],9:[192,192,192],30:[255,127,0],140:[63,127,255] };
    if (fixed[index]) return fixed[index];
    const palette = [[255,0,0],[255,127,0],[255,255,0],[127,255,0],[0,255,0],[0,255,127],[0,255,255],[0,127,255],[0,0,255],[127,0,255],[255,0,255],[255,0,127]];
    const n = Math.max(1, Math.min(255, Math.abs(Number(index) || 7)));
    const hue = (n - 10) % 24; return palette[Math.floor(hue / 2) % palette.length].map(v => clamp(Math.round(v * (Math.floor(hue / 2) % 2 ? 0.72 : 1)), 0, 255));
  }
  function styleRgb(style) {
    if (Number.isFinite(style.trueColour)) return [(style.trueColour >> 16) & 255, (style.trueColour >> 8) & 255, style.trueColour & 255];
    return aciRgb(style.aci);
  }
  function tessellateBulgeSegment(a, b, bulge) {
    const dx=b[0]-a[0], dy=b[1]-a[1], chord=Math.hypot(dx,dy);
    if (!Number.isFinite(bulge) || Math.abs(bulge)<1e-10 || chord<1e-10) return [b.slice()];
    const theta=4*Math.atan(bulge), offset=chord*(1-bulge*bulge)/(4*bulge);
    const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
    const cx=mx+(-dy/chord)*offset, cy=my+(dx/chord)*offset;
    const radius=chord*(1+bulge*bulge)/(4*Math.abs(bulge));
    if (!Number.isFinite(radius) || radius>1e9) return [b.slice()];
    const start=Math.atan2(a[1]-cy,a[0]-cx), steps=clamp(Math.ceil(Math.abs(theta)/(Math.PI/36)),2,720), out=[];
    for(let k=1;k<=steps;k++){
      const t=k/steps, ang=start+theta*t;
      out.push(k===steps?b.slice():[cx+radius*Math.cos(ang),cy+radius*Math.sin(ang),a[2]+(b[2]-a[2])*t]);
    }
    return out;
  }

  function parseDxf(textValue) {
    const pairs = getPairs(textValue);
    const version = (() => { const i = pairs.findIndex(p => p.code === 9 && p.value === '$ACADVER'); return i >= 0 ? pairs[i + 1]?.value || 'UNKNOWN' : 'UNKNOWN'; })();
    const insunitsRaw = findHeaderValue(pairs, '$INSUNITS', 70);
    const insunits = insunitsRaw == null ? null : Number(insunitsRaw);
    const layerMap = new Map();
    for (let i = 0; i < pairs.length; i++) {
      if (pairs[i].code !== 0 || pairs[i].value !== 'LAYER') continue;
      const group = []; for (let j = i + 1; j < pairs.length && pairs[j].code !== 0; j++) group.push(pairs[j]);
      const name = first(group, 2, '0');
      const layerTrueColour=Number(first(group,420,NaN));
      layerMap.set(name, { aci: Math.abs(Number(first(group, 62, 7))) || 7, trueColour: Number.isFinite(layerTrueColour)?layerTrueColour:null });
    }
    const start = pairs.findIndex((p, i) => p.code === 2 && p.value === 'ENTITIES' && pairs[i - 1]?.code === 0 && pairs[i - 1]?.value === 'SECTION');
    if (start < 0) throw new Error('No ENTITIES section was found in this DXF.');
    const rawEntities = [];
    for (let i = start + 1; i < pairs.length;) {
      if (pairs[i].code === 0 && pairs[i].value === 'ENDSEC') break;
      if (pairs[i].code !== 0) { i++; continue; }
      const type = pairs[i].value; const group = []; i++;
      while (i < pairs.length && pairs[i].code !== 0) group.push(pairs[i++]);
      rawEntities.push({ type, pairs: group });
    }
    const segments = [], faces = [], closedPolylines = [], labels = [], unsupported = {};
    const pushLine = (a, b, style) => {
      if (![...a, ...b].every(Number.isFinite)) return;
      if (Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) < 1e-9) return;
      segments.push({ a, b, layer: style.layer, aci: style.aci, trueColour: style.trueColour });
    };
    const pushPolyline = (points, closed, style) => {
      if (points.length < 2) return;
      for (let i=0;i<points.length-1;i++) pushLine(points[i], points[i+1], style);
      if (closed && points.length > 2) pushLine(points[points.length-1], points[0], style);
      if (closed && points.length >= 3) closedPolylines.push({ points: points.map(p=>p.slice()), layer: style.layer, aci: style.aci, trueColour: style.trueColour });
    };
    for (let i = 0; i < rawEntities.length; i++) {
      const ent = rawEntities[i], p = ent.pairs, style = entityStyle(p, layerMap);
      if (ent.type === 'POLYLINE') {
        const points = []; let j = i + 1;
        while (j < rawEntities.length && rawEntities[j].type === 'VERTEX') { points.push(coord(rawEntities[j].pairs, 10)); j++; }
        const flags = Number(first(p, 70, 0)); pushPolyline(points, !!(flags & 1), style); i = j - 1; continue;
      }
      if (ent.type === 'VERTEX' || ent.type === 'SEQEND') continue;
      if (ent.type === 'LINE') { pushLine(coord(p,10), coord(p,11), style); continue; }
      if (ent.type === 'LWPOLYLINE') {
        const z=Number(first(p,38,0)), vertices=[]; let current=null;
        for(const pair of p){
          if(pair.code===10){if(current)vertices.push(current);current={x:Number(pair.value),y:NaN,bulge:0};}
          else if(current&&pair.code===20)current.y=Number(pair.value);
          else if(current&&pair.code===42)current.bulge=Number(pair.value);
        }
        if(current)vertices.push(current);
        const closed=!!(Number(first(p,70,0))&1), pts=[];
        if(vertices.length>=2&&vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y))){
          pts.push([vertices[0].x,vertices[0].y,z]);
          const segmentCount=closed?vertices.length:vertices.length-1;
          for(let k=0;k<segmentCount;k++){
            const a=vertices[k],b=vertices[(k+1)%vertices.length];
            const samples=tessellateBulgeSegment([a.x,a.y,z],[b.x,b.y,z],a.bulge);
            if(closed&&k===segmentCount-1)samples.pop();
            pts.push(...samples);
          }
          pushPolyline(pts,closed,style);
        }
        continue;
      }
      if (ent.type === '3DFACE' || ent.type === 'SOLID') {
        const pts = [10,11,12,13].map(code => coord(p,code)).filter(pt=>pt.every(Number.isFinite));
        if (pts.length >= 3) {
          const tri = pts.length >= 4 && Math.hypot(pts[2][0]-pts[3][0],pts[2][1]-pts[3][1],pts[2][2]-pts[3][2]) < 1e-8 ? [pts[0],pts[1],pts[2]] : pts.slice(0,4);
          faces.push({ points: tri.map(v=>v.slice()), layer:style.layer, aci:style.aci, trueColour:style.trueColour });
          pushPolyline(tri, true, style);
        }
        continue;
      }
      if (ent.type === 'CIRCLE' || ent.type === 'ARC') {
        const center=coord(p,10), radius=Number(first(p,40,NaN));
        if (!center.every(Number.isFinite) || !Number.isFinite(radius) || radius <= 0) continue;
        const start=ent.type==='ARC'?Number(first(p,50,0))*Math.PI/180:0;
        let end=ent.type==='ARC'?Number(first(p,51,360))*Math.PI/180:Math.PI*2;
        while (end <= start) end += Math.PI*2;
        const steps=ent.type==='CIRCLE'?48:Math.max(8,Math.ceil((end-start)/(Math.PI/24)));
        const pts=[];for(let k=0;k<=steps;k++){const a=start+(end-start)*k/steps;pts.push([center[0]+radius*Math.cos(a),center[1]+radius*Math.sin(a),center[2]]);}
        pushPolyline(pts, ent.type==='CIRCLE', style);continue;
      }
      if (ent.type === 'POINT') {
        const pt=coord(p,10), r=.12;
        pushLine([pt[0]-r,pt[1],pt[2]],[pt[0]+r,pt[1],pt[2]],style);
        pushLine([pt[0],pt[1]-r,pt[2]],[pt[0],pt[1]+r,pt[2]],style); continue;
      }
      if (ent.type === 'TEXT' || ent.type === 'MTEXT') {
        const pt=coord(p,10), value=all(p,1).join(' ').replace(/\\P/g,' ');
        if (pt.every(Number.isFinite) && value) labels.push({ point:pt, text:value.slice(0,300), layer:style.layer });
        unsupported[ent.type]=(unsupported[ent.type]||0)+1; continue;
      }
      if (['ENDSEC','EOF',''].includes(ent.type)) continue;
      unsupported[ent.type]=(unsupported[ent.type]||0)+1;
    }
    if (!segments.length && !faces.length) throw new Error('No supported visible model geometry was found. This importer currently supports LINE, POLYLINE, LWPOLYLINE, ARC, CIRCLE, POINT, 3DFACE and SOLID entities.');
    if (segments.length > MAX_RENDER_SEGMENTS) throw new Error('DXF geometry exceeds the safe render limit of ' + MAX_RENDER_SEGMENTS + ' line segments.');
    const allPts=[];segments.forEach(s=>allPts.push(s.a,s.b));faces.forEach(f=>f.points.forEach(p=>allPts.push(p)));
    const bounds = { minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity };
    allPts.forEach(p=>{bounds.minX=Math.min(bounds.minX,p[0]);bounds.maxX=Math.max(bounds.maxX,p[0]);bounds.minY=Math.min(bounds.minY,p[1]);bounds.maxY=Math.max(bounds.maxY,p[1]);bounds.minZ=Math.min(bounds.minZ,p[2]);bounds.maxZ=Math.max(bounds.maxZ,p[2]);});
    const footprint = closedPolylines.slice().sort((a,b)=>polylineArea(b.points)-polylineArea(a.points))[0] || null;
    const entityCount = rawEntities.filter(e=>!['VERTEX','SEQEND'].includes(e.type)).length;
    const unitName = UNIT_NAMES[insunits] || null;
    return { version, insunits, unitName, layers:Array.from(layerMap.entries()).map(([name,v])=>({name,...v})), segments, faces, closedPolylines, footprint, labels, unsupported, entityCount, bounds,
      geometryClass: faces.length ? '3D / SURFACED OR MIXED' : (bounds.maxZ-bounds.minZ > 1e-4 ? '3D / LINE MODEL' : '2D PLAN GEOMETRY'),
      importedAt:nowIso(), sourceHash:null };
  }
  function polylineArea(points) { let sum=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];sum+=a[0]*b[1]-b[0]*a[1];}return Math.abs(sum)/2; }
  function getUnitSelection() {
    const declared = state.model && state.model.unitName;
    const selected = $('tvxAgUnits')?.value || 'auto';
    if (declared) return { unit:declared, scale:UNIT_FACTORS[declared], source:'DXF $INSUNITS' };
    if (selected !== 'auto' && UNIT_FACTORS[selected]) return { unit:selected, scale:UNIT_FACTORS[selected], source:'USER CONFIRMED' };
    throw new Error('DXF units are not declared. Choose the correct source drawing unit before placing or exporting the design.');
  }

  function solveSimilarity(points, unitScale) {
    if (!Array.isArray(points) || points.length < 2) throw new Error('At least two control points are required for a fitted transformation.');
    const data = points.map(p => {
      const sx=Number(p.sx)*unitScale, sy=Number(p.sy)*unitScale, lat=Number(p.lat), lon=Number(p.lon);
      if (![sx,sy,lat,lon].every(Number.isFinite) || Math.abs(lat)>90 || Math.abs(lon)>180) throw new Error('Each control point requires finite source X/Y and valid target latitude/longitude.');
      const utm=latLonToUtm(lat,lon); return { sx,sy,tx:utm.easting,ty:utm.northing,zone:utm.zone,hemisphere:utm.hemisphere,lat,lon };
    });
    if (data.some(p=>p.zone!==data[0].zone || p.hemisphere!==data[0].hemisphere)) throw new Error('All control points must fall in the same UTM zone and hemisphere for this local similarity transformation.');
    if(data.length>=3){
      let maxArea2=0;for(let i=1;i<data.length;i++)for(let j=i+1;j<data.length;j++){
        const ax=data[i].sx-data[0].sx,ay=data[i].sy-data[0].sy,bx=data[j].sx-data[0].sx,by=data[j].sy-data[0].sy;
        maxArea2=Math.max(maxArea2,Math.abs(ax*by-ay*bx));
      }
      if(maxArea2<1e-5)throw new Error('Three or more control points must be spatially distributed and non-collinear.');
    }
    const n=data.length, sxm=data.reduce((s,p)=>s+p.sx,0)/n, sym=data.reduce((s,p)=>s+p.sy,0)/n, txm=data.reduce((s,p)=>s+p.tx,0)/n, tym=data.reduce((s,p)=>s+p.ty,0)/n;
    let A=0,B=0,D=0;
    data.forEach(p=>{const x=p.sx-sxm,y=p.sy-sym,X=p.tx-txm,Y=p.ty-tym;A+=x*X+y*Y;B+=x*Y-y*X;D+=x*x+y*y;});
    if (D < 1e-8) throw new Error('Control-point source coordinates are coincident or too close together.');
    const a=A/D,b=B/D,scale=Math.hypot(a,b),rotation=Math.atan2(b,a),tx=txm-a*sxm+b*sym,ty=tym-b*sxm-a*sym;
    const residuals=data.map(p=>{const X=a*p.sx-b*p.sy+tx,Y=b*p.sx+a*p.sy+ty;return Math.hypot(X-p.tx,Y-p.ty);});
    const rms=Math.sqrt(residuals.reduce((s,v)=>s+v*v,0)/n),maxResidual=Math.max(...residuals);
    return { a,b,tx,ty,scale,rotationRad:rotation,rotationDeg:rotation*180/Math.PI,zone:data[0].zone,hemisphere:data[0].hemisphere,epsg:(data[0].hemisphere==='N'?32600:32700)+data[0].zone,controlPointCount:n,residuals,rmsResidualM:rms,maxResidualM:maxResidual,scaleDeviationPct:(scale-1)*100,method:'2D HELMERT SIMILARITY LEAST-SQUARES' };
  }
  function makeSinglePointTransform(model, unitScale, lat, lon, rotationDeg, originX, originY) {
    const anchor=latLonToUtm(Number(lat),Number(lon)), angle=Number(rotationDeg||0)*Math.PI/180;
    const x0=Number(originX||0)*unitScale, y0=Number(originY||0)*unitScale;
    const a=Math.cos(angle), b=Math.sin(angle);
    const tx=anchor.easting-a*x0+b*y0, ty=anchor.northing-b*x0-a*y0;
    return {a,b,tx,ty,scale:1,rotationRad:angle,rotationDeg:Number(rotationDeg||0),zone:anchor.zone,hemisphere:anchor.hemisphere,epsg:anchor.epsg,controlPointCount:1,rmsResidualM:null,maxResidualM:null,scaleDeviationPct:0,method:'SINGLE-POINT VISUAL PLACEMENT',anchorLat:Number(lat),anchorLon:Number(lon)};
  }
  function transformedXY(transform,x,y,unitScale) { const X=Number(x)*unitScale,Y=Number(y)*unitScale;return { easting:transform.a*X-transform.b*Y+transform.tx, northing:transform.b*X+transform.a*Y+transform.ty }; }
  function transformedPoint(transform, p, unitScale, zOffset=0) { const xy=transformedXY(transform,p[0],p[1],unitScale);return [xy.easting,xy.northing,Number(p[2]||0)*unitScale+zOffset]; }
  function getFootprintForMap() {
    if (!state.model) return null;
    if (state.model.footprint) return { points:state.model.footprint.points, accuracy:'DXF CLOSED POLYLINE' };
    const b=state.model.bounds;
    return { points:[[b.minX,b.minY,0],[b.maxX,b.minY,0],[b.maxX,b.maxY,0],[b.minX,b.maxY,0]], accuracy:'DXF EXTENTS ONLY — NOT A VERIFIED BUILDING FOOTPRINT' };
  }

  async function initMap() {
    if (state.mapReady || !$('tvxAgMap')) return state.map;
    if (!window.L?.map) await window.TERRAVEX_LIBRARIES?.loadLeaflet?.();
    if (!window.L?.map) throw new Error('Leaflet map engine is unavailable. Check the library loader and network.');
    const L=window.L;
    const map=L.map('tvxAgMap',{zoomControl:true,preferCanvas:true,scrollWheelZoom:true,worldCopyJump:true}).setView([23.685,90.3563],7);
    state.baseLayers.satellite=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Tiles © Esri — Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community'});
    state.baseLayers.street=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'});
    state.baseLayers.satellite.addTo(map);state.layerMode='satellite';
    state.mapLayers.nasa=L.tileLayer.wms('https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi',{layers:'MODIS_Terra_CorrectedReflectance_TrueColor',styles:'',format:'image/jpeg',transparent:false,version:'1.1.1',time:new Date(Date.now()-2*86400000).toISOString().slice(0,10),attribution:'NASA EOSDIS Global Imagery Browse Services · MODIS Terra · dated imagery'});
    state.map=map;state.mapReady=true;
    map.on('click',event=>{if(!state.entered)return;setLocation(event.latlng.lat,event.latlng.lng,'MAP PIN',null,true);});
    setTimeout(()=>map.invalidateSize({pan:false}),150);
    return map;
  }
  function setLocation(lat,lon,source='MANUAL',accuracy=null,moveMap=true) {
    lat=Number(lat);lon=Number(lon);
    if (!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -80||lat > 84||lon < -180||lon > 180) throw new Error('Enter a valid WGS84 coordinate within the supported UTM latitude range (80°S to 84°N).');
    const changed=state.lat==null||state.lon==null||Math.abs(state.lat-lat)>1e-9||Math.abs(state.lon-lon)>1e-9;
    state.lat=lat;state.lon=lon;state.locationSource=source;state.locationAccuracyM=Number.isFinite(Number(accuracy))?Number(accuracy):null;
    if(changed){
      // Site-dependent data must never survive a location change as if it were current.
      state.terrain=null;state.sentinel1=[];state.sentinel2=[];state.sceneStatus={};
      if(state.flowLayer&&state.mapReady){state.map.removeLayer(state.flowLayer);state.flowLayer=null;}
      if(state.footprintLayer&&state.mapReady){state.map.removeLayer(state.footprintLayer);state.footprintLayer=null;}
      badge('tvxAgDemStatus','SITE CHANGED · RELOAD DEM','warn');
      badge('tvxAgS1Status','SITE CHANGED · RESEARCH AGAIN','warn');
      badge('tvxAgS2Status','SITE CHANGED · RESEARCH AGAIN','warn');
      badge('tvxAgHydroStatus','NOT RUN','sim');
      text('tvxAgElevationValue','—');text('tvxAgElevationRange','—');text('tvxAgSlopeValue','—');text('tvxAgTerrainRelief','—');
      text('tvxAgTerrainMessage','Site changed. Load terrain data again for the selected location.');
      text('tvxAgHydroMessage','Site changed. Reload terrain before running drainage screening.');
      text('tvxAgS1Message','Site changed. Search Sentinel-1 again for the selected location.');
      text('tvxAgS2Message','Site changed. Search Sentinel-2 again for the selected location.');
      $('tvxAgS1Results')?.replaceChildren();$('tvxAgS2Results')?.replaceChildren();
      if(state.model&&state.transformMethod==='single'){
        try{
          const units=getUnitSelection();state.units=units.unit;state.unitScale=units.scale;
          state.transform=makeSinglePointTransform(state.model,units.scale,lat,lon,$('tvxAgRotation')?.value||0,$('tvxAgOriginX')?.value||0,$('tvxAgOriginY')?.value||0);
          state.transformReport={...state.transform,units:units.unit,unitsSource:units.source,verticalOffsetM:Number($('tvxAgVerticalOffset')?.value||0),anchor:{lat,lon},createdAt:nowIso(),classification:'APPROXIMATE VISUAL PLACEMENT'};
          state.placement=true;badge('tvxAgGeoStatus','APPROXIMATE PLACEMENT','warn');text('tvxAgGeoAccuracy','APPROXIMATE VISUAL PLACEMENT');text('tvxAgGeoResidual','Not independently checked');
        }catch(e){state.transform=null;state.placement=false;badge('tvxAgGeoStatus','REAPPLY GEOREFERENCE','warn');text('tvxAgGeoAccuracy','INPUT REQUIRED');}
      }else if(state.model&&state.transformMethod==='control'){
        state.transform=null;state.placement=false;badge('tvxAgGeoStatus','CONTROL FIT INVALIDATED','warn');text('tvxAgGeoAccuracy','REAPPLY CONTROL-POINT FIT');text('tvxAgGeoResidual','Reapply fit after changing the selected location.');
      }
    }
    if ($('tvxAgLatitude')) $('tvxAgLatitude').value=lat.toFixed(8);
    if ($('tvxAgLongitude')) $('tvxAgLongitude').value=lon.toFixed(8);
    text('tvxAgLocationSummary',lat.toFixed(6)+'°, '+lon.toFixed(6)+'° · '+source+(state.locationAccuracyM!=null?' · ±'+fmt(state.locationAccuracyM,1)+' m':'') );
    const utm=latLonToUtm(lat,lon);text('tvxAgCrsSummary','WGS84 → UTM zone '+utm.zone+utm.hemisphere+' · EPSG:'+utm.epsg);
    if (state.mapReady) {
      const L=window.L;
      if (!state.marker) state.marker=L.marker([lat,lon],{draggable:true}).addTo(state.map);
      state.marker.setLatLng([lat,lon]);state.marker.bindPopup('Selected project location<br>'+lat.toFixed(6)+', '+lon.toFixed(6));
      if (!state.marker._tvxAgDragBound) { state.marker.on('dragend',()=>{const p=state.marker.getLatLng();setLocation(p.lat,p.lng,'DRAGGED MAP PIN',null,false);});state.marker._tvxAgDragBound=true; }
      if (moveMap) state.map.setView([lat,lon],Math.max(state.map.getZoom(),15));
    }
    if (state.placement) refreshFootprintOnMap();
    if(changed&&state.model&&state.renderer)render3d();
    window.dispatchEvent(new CustomEvent('terravex:apex-geospatial-location-updated',{detail:{lat,lon,source,accuracyM:state.locationAccuracyM,projectRevision:state.model?.sourceHash||null}}));
    return {lat,lon,source,accuracyM:state.locationAccuracyM};
  }
  function setMapBase(kind) {
    if (!state.mapReady) return;
    Object.values(state.baseLayers).forEach(layer=>{if(state.map.hasLayer(layer))state.map.removeLayer(layer);});
    const base=state.baseLayers[kind]||state.baseLayers.satellite;base.addTo(state.map);state.layerMode=kind;
    if ($('tvxAgMapMode')) $('tvxAgMapMode').value=kind;
  }
  function toggleNasaLayer(on) { if(!state.mapReady)return;if(on)state.mapLayers.nasa.addTo(state.map);else if(state.map.hasLayer(state.mapLayers.nasa))state.map.removeLayer(state.mapLayers.nasa); }
  function refreshFootprintOnMap() {
    if(!state.mapReady||!state.placement||!state.model)return;
    const fp=getFootprintForMap();if(!fp)return;
    const unitScale=state.unitScale,tf=state.transform,zOffset=Number($('tvxAgVerticalOffset')?.value||0);
    const coords=fp.points.map(p=>{const q=transformedPoint(tf,p,unitScale,zOffset);const ll=utmToLatLon(q[0],q[1],tf.zone,tf.hemisphere);return [ll.lat,ll.lon];});
    if(state.footprintLayer)state.map.removeLayer(state.footprintLayer);
    state.footprintLayer=window.L.polygon(coords,{color:'#5de4ff',weight:3,fillColor:'#31bad8',fillOpacity:.16,dashArray:fp.accuracy.includes('EXTENTS')?'7 6':null}).addTo(state.map);
    state.footprintLayer.bindPopup('Uploaded DXF · '+fp.accuracy+'<br>CRS: EPSG:'+tf.epsg);
    state.map.fitBounds(state.footprintLayer.getBounds().pad(.25));
    text('tvxAgFootprintSource',fp.accuracy);
  }

  async function searchPlace() {
    const q=$('tvxAgPlaceSearch')?.value.trim();if(!q)throw new Error('Enter a country, city, address or place name.');
    const wait=Math.max(0,1050-(Date.now()-state.lastGeocodeAt));if(wait)await delay(wait);
    state.lastGeocodeAt=Date.now();
    const params=new URLSearchParams({q,limit:'6',lang:'en'});
    if(state.lat!=null&&state.lon!=null){params.set('lat',String(state.lat));params.set('lon',String(state.lon));}
    const data=await fetchJson('https://photon.komoot.io/api/?'+params.toString(),{},15000);
    const features=Array.isArray(data.features)?data.features:[];
    const host=$('tvxAgSearchResults');if(!host) return features;
    host.replaceChildren();
    if(!features.length){host.textContent='No geocoding matches were returned. Try coordinates or select a map pin.';return features;}
    features.forEach((f,i)=>{
      const p=f.properties||{},xy=f.geometry?.coordinates||[],btn=document.createElement('button');
      btn.type='button';btn.className='tvxag-search-result';
      btn.textContent=[p.name,p.street,p.city||p.locality,p.state,p.country].filter(Boolean).join(', ')||('Result '+(i+1));
      btn.addEventListener('click',()=>{setLocation(xy[1],xy[0],'PHOTON / OSM GEOCODING',null,true);host.replaceChildren();host.textContent=btn.textContent;});
      host.append(btn);
    });
    return features;
  }
  function useDeviceLocation() {
    if(!window.isSecureContext){throw new Error('Device location requires HTTPS or localhost. Use manual coordinates instead.');}
    if(!navigator.geolocation)throw new Error('This browser does not support device geolocation.');
    return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(pos=>{
      try{resolve(setLocation(pos.coords.latitude,pos.coords.longitude,'BROWSER GPS',pos.coords.accuracy,true));}catch(e){reject(e);}
    },err=>reject(new Error(({1:'Location permission denied.',2:'Location position is unavailable.',3:'Location request timed out.'})[err.code]||err.message||'Location request failed.')),{enableHighAccuracy:true,maximumAge:60000,timeout:20000}));
  }
  function syncLocationInputs() {
    const lat=Number($('tvxAgLatitude')?.value),lon=Number($('tvxAgLongitude')?.value);
    if(!Number.isFinite(lat)||!Number.isFinite(lon))throw new Error('Enter both latitude and longitude.');
    return setLocation(lat,lon,'MANUAL COORDINATES',null,true);
  }

  async function searchStac(collection, label) {
    if(state.lat==null||state.lon==null)throw new Error('Select a geographic location first.');
    const dateTo=new Date(Date.now()-86400000).toISOString().slice(0,10);
    const dateFrom=new Date(Date.now()-180*86400000).toISOString().slice(0,10);
    const dLon=.12/Math.max(.15,Math.cos(state.lat*Math.PI/180)),dLat=.12;
    const payload={collections:[collection],bbox:[state.lon-dLon,state.lat-dLat,state.lon+dLon,state.lat+dLat],datetime:dateFrom+'T00:00:00Z/'+dateTo+'T23:59:59Z',limit:12};
    let last;
    for(const endpoint of STAC_ENDPOINTS){
      try{
        const body=await fetchJson(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/geo+json, application/json'},body:JSON.stringify(payload)},22000);
        if(!Array.isArray(body.features))throw new Error('STAC response did not contain a feature array.');
        const rows=body.features.map(item=>({id:item.id,collection:item.collection||collection,date:item.properties?.datetime||item.properties?.start_datetime||null,platform:item.properties?.platform||item.properties?.constellation||'not supplied',cloudCover:item.properties?.['eo:cloud_cover']??null,mode:item.properties?.sar?.instrument_mode||null,orbit:item.properties?.['sat:orbit_state']||null,assets:Object.keys(item.assets||{}),bbox:item.bbox||null,source:endpoint}));
        return {collection,label,count:rows.length,rows,matched:body.numberMatched??null,endpoint,status:rows.length?'CATALOGUE RESULTS':'NO MATCHING SCENES',queriedAt:nowIso()};
      }catch(e){last=e;}
    }
    throw new Error('Copernicus STAC catalogue unavailable: '+String(last?.message||last));
  }
  function renderScenes(id, result) {
    const host=$(id);if(!host)return;host.replaceChildren();
    if(!result.rows.length){host.textContent='No scene metadata returned for this location and date window. No imagery or analysis has been fabricated.';return;}
    result.rows.forEach(row=>{
      const card=document.createElement('div');card.className='tvxag-scene-row';
      const title=document.createElement('b');title.textContent=row.id;
      const meta=document.createElement('span');meta.textContent=[row.date?new Date(row.date).toISOString().replace('T',' ').slice(0,19)+' UTC':'date unavailable',row.platform,row.cloudCover!=null?'cloud '+fmt(row.cloudCover,1)+'%':'cloud not supplied',row.mode?'mode '+row.mode:''].filter(Boolean).join(' · ');
      card.append(title,meta);host.append(card);
    });
  }
  async function runSentinel2() {
    return withBusy('Sentinel-2 catalogue search',async()=>{
      badge('tvxAgS2Status','SEARCHING','sim');setModuleStatus('tvxAgS2Message','Searching Sentinel-2 L2A scene metadata around the selected site…');
      const result=await searchStac('sentinel-2-l2a','Optical satellite catalogue');state.sentinel2=result.rows;state.sceneStatus.sentinel2=result;
      renderScenes('tvxAgS2Results',result);badge('tvxAgS2Status',result.status,result.rows.length?'live':'warn');setModuleStatus('tvxAgS2Message',result.count+' metadata records · '+result.label+' · '+result.endpoint+' · This is catalogue discovery, not pixel classification.','success');return result;
    }).catch(e=>{badge('tvxAgS2Status','UNAVAILABLE','warn');setModuleStatus('tvxAgS2Message',String(e.message||e),'error');throw e;});
  }
  async function runSentinel1() {
    return withBusy('Sentinel-1 catalogue search',async()=>{
      badge('tvxAgS1Status','SEARCHING','sim');setModuleStatus('tvxAgS1Message','Searching Sentinel-1 GRD scene metadata around the selected site…');
      const result=await searchStac('sentinel-1-grd','SAR scene catalogue');state.sentinel1=result.rows;state.sceneStatus.sentinel1=result;
      renderScenes('tvxAgS1Results',result);badge('tvxAgS1Status',result.status,result.rows.length?'live':'warn');setModuleStatus('tvxAgS1Message',result.count+' SAR metadata records · '+result.endpoint+' · GRD catalogue metadata only; no InSAR displacement calculation is performed.','success');
      badge('tvxAgInSARStatus','PROCESSOR NOT CONNECTED','warn');return result;
    }).catch(e=>{badge('tvxAgS1Status','UNAVAILABLE','warn');setModuleStatus('tvxAgS1Message',String(e.message||e),'error');throw e;});
  }

  function buildTerrainRequestGrid(lat,lon) {
    const center=latLonToUtm(lat,lon),n=9,spacing=100,radius=(n-1)*spacing/2,points=[];
    for(let row=0;row<n;row++)for(let col=0;col<n;col++){
      const e=center.easting-radius+col*spacing,north=center.northing+radius-row*spacing;
      const ll=utmToLatLon(e,north,center.zone,center.hemisphere);points.push({row,col,easting:e,northing:north,lat:ll.lat,lon:ll.lon});
    }
    return {center,n,spacing,points};
  }
  async function loadTerrain() {
    if(state.lat==null||state.lon==null)throw new Error('Select a location first.');
    return withBusy('Terrain DEM acquisition',async()=>{
      badge('tvxAgDemStatus','REQUESTING GLO-90','sim');setModuleStatus('tvxAgTerrainMessage','Requesting Open-Meteo elevation context from Copernicus DEM GLO-90 (approximately 90 m).');
      const grid=buildTerrainRequestGrid(state.lat,state.lon);
      const lats=grid.points.map(p=>p.lat.toFixed(6)).join(','),lons=grid.points.map(p=>p.lon.toFixed(6)).join(',');
      const url='https://api.open-meteo.com/v1/elevation?latitude='+encodeURIComponent(lats)+'&longitude='+encodeURIComponent(lons);
      const body=await fetchJson(url,{},22000);const elev=body.elevation;
      if(!Array.isArray(elev)||elev.length!==grid.points.length||elev.some(v=>!Number.isFinite(Number(v))))throw new Error('Elevation API returned incomplete or invalid grid values.');
      grid.points.forEach((p,i)=>p.elevation=Number(elev[i]));
      const vals=grid.points.map(p=>p.elevation),mean=vals.reduce((a,b)=>a+b,0)/vals.length;
      const min=Math.min(...vals),max=Math.max(...vals),centerIndex=Math.floor(grid.n/2)*grid.n+Math.floor(grid.n/2);
      const centerElevation=grid.points[centerIndex].elevation;
      const idx=(r,c)=>r*grid.n+c;let flowSegments=[];let maxSlope=0;
      for(let r=1;r<grid.n-1;r++)for(let c=1;c<grid.n-1;c++){
        const p=grid.points[idx(r,c)];let best=null,bestDrop=0;
        for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
          if(!dr&&!dc)continue;const q=grid.points[idx(r+dr,c+dc)];const dist=grid.spacing*Math.hypot(dr,dc),drop=p.elevation-q.elevation;
          if(drop>bestDrop){bestDrop=drop;best={q,dist};}
        }
        if(best){const slope=bestDrop/best.dist*100;maxSlope=Math.max(maxSlope,slope);flowSegments.push({a:p,b:best.q,slopePct:slope});}
      }
      state.terrain={...grid,meanElevationM:mean,centerElevationM:centerElevation,minElevationM:min,maxElevationM:max,reliefM:max-min,flowSegments,maxSlopePct:maxSlope,resolutionM:90,source:'Open-Meteo Elevation API · Copernicus DEM GLO-90',queriedAt:nowIso(),verticalDatum:'Provider model datum; vertical datum details not independently confirmed'};
      badge('tvxAgDemStatus','DEM CONTEXT LOADED','live');
      text('tvxAgElevationValue',fmt(centerElevation,1)+' m');text('tvxAgElevationRange',fmt(min,1)+'–'+fmt(max,1)+' m');text('tvxAgSlopeValue',fmt(maxSlope,2)+'% max sampled downslope');text('tvxAgTerrainRelief',fmt(state.terrain.reliefM,1)+' m local relief');
      setModuleStatus('tvxAgTerrainMessage','81 point samples received · approximate 90 m DEM · 100 m sample spacing · suitable for regional terrain context only, not parcel contour or construction survey.','success');
      drawTerrainToMap();render3d();return state.terrain;
    }).catch(e=>{badge('tvxAgDemStatus','UNAVAILABLE','warn');setModuleStatus('tvxAgTerrainMessage',String(e.message||e),'error');throw e;});
  }
  function drawTerrainToMap() {
    if(!state.mapReady||!state.terrain)return;
    if(state.flowLayer)state.map.removeLayer(state.flowLayer);
    const lines=state.terrain.flowSegments.filter(s=>s.slopePct>0).slice(0,55).map(s=>[[s.a.lat,s.a.lon],[s.b.lat,s.b.lon]]);
    state.flowLayer=window.L.featureGroup(lines.map(line=>window.L.polyline(line,{color:'#ffd166',weight:2,opacity:.68,dashArray:'4 4'}))).addTo(state.map);
  }
  function runHydrologyScreen() {
    if(!state.terrain)throw new Error('Load terrain elevation context first.');
    const t=state.terrain;
    text('tvxAgFlowCount',t.flowSegments.length+' downslope neighbour vectors');
    text('tvxAgHydroMethod','D8-style local steepest-neighbour screening from coarse GLO-90 elevation samples');
    text('tvxAgHydroWarning','NOT A CALIBRATED WATERSHED OR FLOOD MODEL · no discharge, depth, velocity or drainage capacity is calculated.');
    badge('tvxAgHydroStatus','PRELIMINARY TERRAIN SCREEN','warn');
    setModuleStatus('tvxAgHydroMessage','Computed '+t.flowSegments.length+' local downslope indicators from 81 coarse elevation samples. These vectors are terrain screening only, not verified flow paths or catchment boundaries.','warn');
    drawTerrainToMap();render3d();return {flowVectors:t.flowSegments.length,maxSampledSlopePct:t.maxSlopePct,classification:'PRELIMINARY DEM-BASED SCREENING'};
  }

  function makeTransformFromUi(method) {
    const units=getUnitSelection();state.units=units.unit;state.unitScale=units.scale;
    if(!Number.isFinite(state.lat)||!Number.isFinite(state.lon))throw new Error('Select a site location before georeferencing.');
    let tf;
    if(method==='control'){
      const rows=Array.from(document.querySelectorAll('.tvxag-control-row'));
      const points=rows.map(row=>({sx:row.querySelector('[data-cp="sx"]')?.value,sy:row.querySelector('[data-cp="sy"]')?.value,lat:row.querySelector('[data-cp="lat"]')?.value,lon:row.querySelector('[data-cp="lon"]')?.value})).filter(p=>[p.sx,p.sy,p.lat,p.lon].every(v=>String(v).trim()!==''));
      tf=solveSimilarity(points,units.scale);
      if(tf.scale<0.95||tf.scale>1.05)throw new Error('Fitted scale differs from 1.0 by more than 5%. Check DXF units and control points before applying.');
    } else {
      tf=makeSinglePointTransform(state.model,units.scale,state.lat,state.lon,$('tvxAgRotation')?.value||0,$('tvxAgOriginX')?.value||0,$('tvxAgOriginY')?.value||0);
    }
    state.transform=tf;state.transformMethod=method;state.transformReport={...tf,units:units.unit,unitsSource:units.source,verticalOffsetM:Number($('tvxAgVerticalOffset')?.value||0),anchor:{lat:state.lat,lon:state.lon},createdAt:nowIso(),classification:method==='control'?(tf.controlPointCount>=3?'GEOREFERENCED - FIT RMS RESIDUAL REPORTED; NOT INDEPENDENT VALIDATION':'GEOREFERENCED - TWO POINT FIT; NO INDEPENDENT RESIDUAL CHECK'):'APPROXIMATE VISUAL PLACEMENT'};
    state.placement=true;
    badge('tvxAgGeoStatus',method==='control'?'CONTROL-POINT TRANSFORM':'APPROXIMATE PLACEMENT',method==='control'?'live':'warn');
    text('tvxAgGeoResidual',tf.rmsResidualM==null?'Not independently checked':fmt(tf.rmsResidualM,3)+' m RMS · max '+fmt(tf.maxResidualM,3)+' m');
    text('tvxAgGeoTransform','UTM zone '+tf.zone+tf.hemisphere+' · scale '+fmt(tf.scale,8)+' · rotation '+fmt(tf.rotationDeg,5)+'°');
    text('tvxAgGeoAccuracy',state.transformReport.classification);
    refreshFootprintOnMap();render3d();
    window.dispatchEvent(new CustomEvent('terravex:apex-geospatial-placement-updated',{detail:{projectId:window.TERRAVEX_APEX_GLOBAL_PROJECT?.getCurrent?.()?.projectId||null,latitude:state.lat,longitude:state.lon,epsg:tf.epsg,method:tf.method,residualM:tf.rmsResidualM,sourceHash:state.activeSourceHash}}));
    return state.transformReport;
  }

  function colorHex(style) { const rgb=styleRgb(style);return (rgb[0]<<16)|(rgb[1]<<8)|rgb[2]; }
  function disposeGroup(group) {
    if(!group||!state.scene)return;state.scene.remove(group);
    group.traverse?.(obj=>{if(obj.geometry)obj.geometry.dispose();if(obj.material){if(Array.isArray(obj.material))obj.material.forEach(m=>m.dispose());else obj.material.dispose();}});
  }
  function createThreeScene() {
    if(state.renderer||!$('tvxAg3dStage'))return;
    const T=state.three;if(!T)return;
    const host=$('tvxAg3dStage');
    const renderer=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.2));renderer.setSize(Math.max(1,host.clientWidth),Math.max(1,host.clientHeight),false);
    renderer.setClearColor(0x061421,1);renderer.domElement.className='tvxag-webgl-canvas';host.appendChild(renderer.domElement);
    const scene=new T.Scene();scene.background=new T.Color(0x061421);
    const camera=new T.PerspectiveCamera(46,Math.max(.1,host.clientWidth/Math.max(1,host.clientHeight)),.1,100000);camera.up.set(0,0,1);camera.position.set(95,-135,110);camera.lookAt(0,0,0);
    scene.add(new T.HemisphereLight(0xb9e8ff,0x172331,1.7));const sun=new T.DirectionalLight(0xffffff,1.8);sun.position.set(-140,-90,220);scene.add(sun);const fill=new T.DirectionalLight(0x45b6f2,.5);fill.position.set(100,120,80);scene.add(fill);
    const grid=new T.GridHelper(200,40,0x24536a,0x173144);grid.rotation.x=Math.PI/2;scene.add(grid);
    state.renderer=renderer;state.scene=scene;state.camera=camera;
    const onResize=()=>{if(!state.renderer||!state.camera)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);state.renderer.setSize(w,h,false);state.camera.aspect=w/h;state.camera.updateProjectionMatrix();renderFrame();};
    if(window.ResizeObserver){state.resizeObserver=new ResizeObserver(onResize);state.resizeObserver.observe(host);}else window.addEventListener('resize',onResize);
    renderer.domElement.addEventListener('pointerdown',on3dPointerDown);renderer.domElement.addEventListener('pointermove',on3dPointerMove);renderer.domElement.addEventListener('pointerup',on3dPointerUp);renderer.domElement.addEventListener('pointercancel',on3dPointerUp);renderer.domElement.addEventListener('wheel',on3dWheel,{passive:false});
    renderFrame();
  }
  function on3dPointerDown(e){state.pointer={x:e.clientX,y:e.clientY,button:e.button};e.currentTarget.setPointerCapture?.(e.pointerId);}
  function on3dPointerMove(e){if(!state.pointer)return;const dx=e.clientX-state.pointer.x,dy=e.clientY-state.pointer.y;state.pointer={x:e.clientX,y:e.clientY,button:state.pointer.button};state.cameraYaw+=dx*.006;state.cameraPitch=clamp(state.cameraPitch+dy*.006,.12,1.48);positionCamera();renderFrame();}
  function on3dPointerUp(){state.pointer=null;}
  function on3dWheel(e){e.preventDefault();state.cameraDistance=clamp(state.cameraDistance*Math.exp(e.deltaY*.001),15,2500);positionCamera();renderFrame();}
  function positionCamera(){if(!state.camera)return;const d=state.cameraDistance,yaw=state.cameraYaw,pitch=state.cameraPitch;state.camera.position.set(Math.cos(yaw)*Math.cos(pitch)*d,Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d);state.camera.lookAt(0,0,0);}
  function renderFrame(){if(!state.renderer||!state.scene||!state.camera)return;try{state.renderer.render(state.scene,state.camera);}catch(e){setStatus('3D render failed: '+String(e.message||e),'error');}}
  function render3d() {
    if(!state.three||!state.renderer)return;
    disposeGroup(state.buildingGroup);disposeGroup(state.terrainGroup);state.buildingGroup=null;state.terrainGroup=null;
    const T=state.three,building=new T.Group();state.buildingGroup=building;
    if(state.model){
      const b=state.model.bounds,unitScale=state.unitScale||1,fitScale=state.transform?.scale||1,modelScale=unitScale*fitScale,cx=(b.minX+b.maxX)/2*unitScale,cy=(b.minY+b.maxY)/2*unitScale;
      const angle=state.transform?.rotationRad||0,cos=Math.cos(angle),sin=Math.sin(angle),zOffset=Number($('tvxAgVerticalOffset')?.value||0);
      const localPoint=p=>{const x=p[0]*unitScale-cx,y=p[1]*unitScale-cy;return [(cos*x-sin*y)*fitScale,(sin*x+cos*y)*fitScale,(p[2]||0)*modelScale+zOffset];};
      const byColor=new Map();
      state.model.segments.forEach(s=>{const key=colorHex(s);if(!byColor.has(key))byColor.set(key,[]);byColor.get(key).push(...localPoint(s.a),...localPoint(s.b));});
      byColor.forEach((vertices,key)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));const m=new T.LineBasicMaterial({color:key});building.add(new T.LineSegments(g,m));});
      if(state.model.faces.length){
        const grouped=new Map();state.model.faces.forEach(face=>{const key=colorHex(face);if(!grouped.has(key))grouped.set(key,[]);const pts=face.points.map(localPoint);if(pts.length>=3){grouped.get(key).push(...pts[0],...pts[1],...pts[2]);if(pts[3])grouped.get(key).push(...pts[0],...pts[2],...pts[3]);}});
        grouped.forEach((vertices,key)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();building.add(new T.Mesh(g,new T.MeshStandardMaterial({color:key,side:T.DoubleSide,roughness:.82,metalness:.05,transparent:true,opacity:.88})));});
      }
      state.scene.add(building);
      const span=Math.max(10,(b.maxX-b.minX)*modelScale,(b.maxY-b.minY)*modelScale);state.cameraDistance=clamp(span*2.4,30,2500);positionCamera();
    }
    if(state.terrain){
      const t=state.terrain,grid=t.points,n=t.n,center=latLonToUtm(state.lat,state.lon),verts=[],indices=[],colors=[];
      const vals=grid.map(p=>p.elevation),mn=Math.min(...vals),mx=Math.max(...vals),range=Math.max(0.1,mx-mn);
      grid.forEach(p=>{verts.push(p.easting-center.easting,p.northing-center.northing,(p.elevation-t.centerElevationM)*1.5);const k=(p.elevation-mn)/range;colors.push(.16+.18*k,.32+.34*k,.24+.08*(1-k));});
      for(let r=0;r<n-1;r++)for(let c=0;c<n-1;c++){const a=r*n+c,b=a+1,d=(r+1)*n+c,e=d+1;indices.push(a,b,d,b,e,d);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1,metalness:0,transparent:true,opacity:.78,wireframe:false}));const lines=new T.WireframeGeometry(g);const wire=new T.LineSegments(lines,new T.LineBasicMaterial({color:0x5b9a9e,transparent:true,opacity:.32}));const tg=new T.Group();tg.add(mesh,wire);state.scene.add(tg);state.terrainGroup=tg;
      // D8-style direction vectors are visual screening only, not hydraulic flow.
      const flow=[];t.flowSegments.slice(0,80).forEach(s=>{flow.push(s.a.easting-center.easting,s.a.northing-center.northing,(s.a.elevation-t.centerElevationM)*1.5,s.b.easting-center.easting,s.b.northing-center.northing,(s.b.elevation-t.centerElevationM)*1.5);});
      if(flow.length){const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(flow,3));tg.add(new T.LineSegments(fg,new T.LineBasicMaterial({color:0xffcf70,transparent:true,opacity:.8})));}
    }
    renderFrame();
  }
  function draw2dFallback() {
    const host=$('tvxAg3dStage');if(!host||!state.model)return;
    let canvas=host.querySelector('canvas.tvxag-fallback');if(!canvas){canvas=document.createElement('canvas');canvas.className='tvxag-fallback';host.append(canvas);}
    const dpr=Math.min(window.devicePixelRatio||1,1.25),w=Math.max(420,host.clientWidth||640),h=Math.max(280,host.clientHeight||420);canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.width='100%';canvas.style.height='100%';const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#061421';ctx.fillRect(0,0,w,h);
    const b=state.model.bounds,span=Math.max(1,b.maxX-b.minX,b.maxY-b.minY),s=Math.min(w,h)*.78/span,cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2;
    ctx.lineWidth=1.2;state.model.segments.forEach(seg=>{const c=styleRgb(seg);ctx.strokeStyle='rgb('+c.join(',')+')';ctx.beginPath();ctx.moveTo(w/2+(seg.a[0]-cx)*s,h/2-(seg.a[1]-cy)*s);ctx.lineTo(w/2+(seg.b[0]-cx)*s,h/2-(seg.b[1]-cy)*s);ctx.stroke();});
    ctx.fillStyle='#b5cad8';ctx.font='12px system-ui';ctx.fillText('2D / projected CAD preview · WebGL library unavailable',15,22);
  }
  async function ensure3d() {
    if(state.renderer)return true;
    try{state.three=window.TERRAVEX_LIBRARIES?.loadThree?await window.TERRAVEX_LIBRARIES.loadThree():window.THREE;if(!state.three?.WebGLRenderer)throw new Error('Three.js API unavailable.');createThreeScene();return !!state.renderer;}
    catch(e){text('tvxAg3dEngineStatus','2D FALLBACK · '+String(e.message||e));if(state.model)draw2dFallback();return false;}
  }

  async function uploadDxf(file) {
    if(!file)throw new Error('Select an ASCII DXF file first.');
    if(file.size>MAX_DXF_BYTES)throw new Error('DXF exceeds the 40 MB file limit.');
    if(!/\.dxf$/i.test(file.name))throw new Error('Only .dxf files are accepted by this importer.');
    const txt=await file.text();const model=parseDxf(txt);model.sourceName=file.name;model.sourceSize=file.size;model.sourceHash=await hashText(txt);
    if(state.footprintLayer&&state.mapReady){state.map.removeLayer(state.footprintLayer);state.footprintLayer=null;}
    if(state.flowLayer&&state.mapReady){state.map.removeLayer(state.flowLayer);state.flowLayer=null;}
    state.file=file;state.fileText=txt;state.model=model;state.activeSourceHash=model.sourceHash;state.placement=false;state.transform=null;state.transformMethod=null;state.transformReport=null;state.terrain=null;state.units=model.unitName;
    if($('tvxAgUnits'))$('tvxAgUnits').value=model.unitName||'auto';
    text('tvxAgFileName',file.name);badge('tvxAgFileStatus','PARSED · '+model.geometryClass,'live');
    text('tvxAgDxfStats',model.entityCount+' entities · '+model.segments.length+' line segments · '+model.faces.length+' faces · '+model.layers.length+' layers');
    text('tvxAgDxfExtents',(model.bounds.maxX-model.bounds.minX).toFixed(3)+' × '+(model.bounds.maxY-model.bounds.minY).toFixed(3)+' source units · Z '+(model.bounds.maxZ-model.bounds.minZ).toFixed(3));
    const unsupported=Object.entries(model.unsupported).map(([k,v])=>k+': '+v).join(', ')||'None in ENTITIES section';
    text('tvxAgUnsupported',unsupported);
    text('tvxAgFootprintSource',model.footprint?'Largest closed DXF polyline · candidate footprint':'DXF extents only · not a verified footprint');
    setStatus('DXF parsed. Review drawing units, choose site coordinates and apply georeferencing before export.','success');
    await ensure3d();render3d();if(!state.renderer)draw2dFallback();
    window.dispatchEvent(new CustomEvent('terravex:apex-geospatial-dxf-imported',{detail:{fileName:file.name,sourceHash:model.sourceHash,entityCount:model.entityCount,geometryClass:model.geometryClass,units:model.unitName||'UNDECLARED'}}));
    return model;
  }
  async function hashText(value) {
    try{const bytes=new TextEncoder().encode(value);const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');}
    catch(_){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return 'fnv1a-'+(h>>>0).toString(16);}
  }

  function dxfPair(code,value){return String(code)+'\n'+String(value)+'\n';}
  function awaitableHash(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16).slice(0,6);}
  function dxfLine(layer,a,b,style){let s=dxfPair(0,'LINE')+dxfPair(8,layer);if(Number.isFinite(style?.trueColour))s+=dxfPair(420,style.trueColour);else if(Number.isFinite(style?.aci))s+=dxfPair(62,style.aci);s+=dxfPair(10,a[0])+dxfPair(20,a[1])+dxfPair(30,a[2])+dxfPair(11,b[0])+dxfPair(21,b[1])+dxfPair(31,b[2]);return s;}
  function buildGeoreferencedDxf() {
    if(!state.model||!state.transform||!state.placement)throw new Error('Upload a DXF and apply georeferencing before exporting.');
    const tf=state.transform,scale=state.unitScale,zOffset=Number($('tvxAgVerticalOffset')?.value||0),rawLayerNames=new Set(['0','TVX_GEOREFERENCE','TVX_SITE_FOOTPRINT']);
    state.model.segments.forEach(s=>rawLayerNames.add(s.layer||'0'));state.model.faces.forEach(s=>rawLayerNames.add(s.layer||'0'));
    const safeLayerMap=new Map(),usedNames=new Set();
    for(const raw of rawLayerNames){let name=String(raw||'0').replace(/[<>\\\/\":;?*|,=`]/g,'_').replace(/[\x00-\x1f]/g,'_').slice(0,240)||'0';if(usedNames.has(name)){const suffix='_'+(awaitableHash(raw));name=name.slice(0,240-suffix.length)+suffix;}usedNames.add(name);safeLayerMap.set(raw,name);}
    const names=Array.from(usedNames),styles=new Map(state.model.layers.map(l=>[l.name,l]));
    let entities='';const bbox={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
    const note=(layer,a,b,style)=>{entities+=dxfLine(safeLayerMap.get(layer)||safeLayerMap.get('0')||'0',a,b,style);[a,b].forEach(p=>{bbox.minX=Math.min(bbox.minX,p[0]);bbox.minY=Math.min(bbox.minY,p[1]);bbox.minZ=Math.min(bbox.minZ,p[2]);bbox.maxX=Math.max(bbox.maxX,p[0]);bbox.maxY=Math.max(bbox.maxY,p[1]);bbox.maxZ=Math.max(bbox.maxZ,p[2]);});};
    const transform=p=>transformedPoint(tf,p,scale,zOffset);
    state.model.segments.forEach(s=>note(s.layer||'0',transform(s.a),transform(s.b),s));
    state.model.faces.forEach(face=>{
      const pts=face.points.map(transform);if(pts.length<3)return;
      // Convert supported triangular/quadrilateral source faces into native DXF 3DFACE entities.
      const p=pts.length===3?[pts[0],pts[1],pts[2],pts[2]]:pts.slice(0,4);let ent=dxfPair(0,'3DFACE')+dxfPair(8,safeLayerMap.get(face.layer||'0')||'0');
      if(Number.isFinite(face.trueColour))ent+=dxfPair(420,face.trueColour);else if(Number.isFinite(face.aci))ent+=dxfPair(62,face.aci);
      p.forEach((v,i)=>{const n=10+i;ent+=dxfPair(n,v[0])+dxfPair(n+10,v[1])+dxfPair(n+20,v[2]);});entities+=ent;p.forEach(v=>{bbox.minX=Math.min(bbox.minX,v[0]);bbox.minY=Math.min(bbox.minY,v[1]);bbox.minZ=Math.min(bbox.minZ,v[2]);bbox.maxX=Math.max(bbox.maxX,v[0]);bbox.maxY=Math.max(bbox.maxY,v[1]);bbox.maxZ=Math.max(bbox.maxZ,v[2]);});
    });
    if(state.model.footprint){const fp=state.model.footprint.points.map(transform);for(let i=0;i<fp.length;i++)note('TVX_SITE_FOOTPRINT',fp[i],fp[(i+1)%fp.length],{aci:4});}
    const textZ=bbox.maxZ||0;
    const annotation='GEOREFERENCED '+(tf.method||'')+' · EPSG:'+tf.epsg+' · MODEL '+(state.activeSourceHash||'').slice(0,12);
    const textHeight=Math.max(.35,(bbox.maxX-bbox.minX)*.006),textY=bbox.maxY+Math.max(2,(bbox.maxY-bbox.minY)*.03);
    entities+=dxfPair(0,'TEXT')+dxfPair(8,safeLayerMap.get('TVX_GEOREFERENCE'))+dxfPair(10,bbox.minX)+dxfPair(20,textY)+dxfPair(30,textZ)+dxfPair(40,textHeight)+dxfPair(1,annotation);
    bbox.maxY=Math.max(bbox.maxY,textY+textHeight*1.5);
    const header=dxfPair(0,'SECTION')+dxfPair(2,'HEADER')+dxfPair(9,'$ACADVER')+dxfPair(1,'AC1015')+dxfPair(9,'$INSUNITS')+dxfPair(70,6)+dxfPair(9,'$MEASUREMENT')+dxfPair(70,1)+dxfPair(9,'$EXTMIN')+dxfPair(10,bbox.minX)+dxfPair(20,bbox.minY)+dxfPair(30,bbox.minZ)+dxfPair(9,'$EXTMAX')+dxfPair(10,bbox.maxX)+dxfPair(20,bbox.maxY)+dxfPair(30,bbox.maxZ)+dxfPair(9,'$LUNITS')+dxfPair(70,2)+dxfPair(0,'ENDSEC');
    let tables=dxfPair(0,'SECTION')+dxfPair(2,'TABLES')+dxfPair(0,'TABLE')+dxfPair(2,'LAYER')+dxfPair(70,names.length);
    names.forEach(name=>{const raw=[...safeLayerMap.entries()].find(([,mapped])=>mapped===name)?.[0]||name;const style=styles.get(raw);const aci=style?.aci|| (raw==='TVX_SITE_FOOTPRINT'?4:raw==='TVX_GEOREFERENCE'?7:7);tables+=dxfPair(0,'LAYER')+dxfPair(2,name)+dxfPair(70,0)+dxfPair(62,aci)+dxfPair(6,'CONTINUOUS');});
    tables+=dxfPair(0,'ENDTAB')+dxfPair(0,'ENDSEC');
    return header+tables+dxfPair(0,'SECTION')+dxfPair(2,'ENTITIES')+entities+dxfPair(0,'ENDSEC')+dxfPair(0,'EOF');
  }
  function getGeoJson() {
    if(!state.model?.footprint||!state.transform)throw new Error('A closed DXF polyline is required to export a footprint GeoJSON.');
    const tf=state.transform,scale=state.unitScale,zOffset=Number($('tvxAgVerticalOffset')?.value||0);
    const ring=state.model.footprint.points.map(p=>{const q=transformedPoint(tf,p,scale,zOffset),ll=utmToLatLon(q[0],q[1],tf.zone,tf.hemisphere);return [ll.lon,ll.lat,q[2]];});
    if(ring.length)ring.push(ring[0]);
    return {type:'FeatureCollection',name:state.file?.name||'TERRAVEX georeferenced design',crs:{type:'name',properties:{name:'EPSG:4326'}},features:[{type:'Feature',properties:{projectId:window.TERRAVEX_APEX_GLOBAL_PROJECT?.getCurrent?.()?.projectId||null,sourceHash:state.activeSourceHash,sourceEntity:'largest closed DXF polyline',classification:state.transformReport?.classification||'UNVERIFIED'},geometry:{type:'Polygon',coordinates:[ring]}}]};
  }
  function terrainCsv() {
    if(!state.terrain)return 'status,DATA_NOT_LOADED\n';
    return 'row,col,latitude,longitude,easting,northing,elevation_m,source_resolution_m\n'+state.terrain.points.map(p=>[p.row,p.col,p.lat,p.lon,p.easting,p.northing,p.elevation,90].join(',')).join('\n')+'\n';
  }
  function buildMetadata() {
    return {schema:'TERRAVEX_APEX_GEOSPATIAL_PACKAGE_v161',generatedAt:nowIso(),projectId:window.TERRAVEX_APEX_GLOBAL_PROJECT?.getCurrent?.()?.projectId||null,modelRevision:state.activeSourceHash,sourceDxf:{name:state.file?.name||null,sizeBytes:state.file?.size||null,sha256:state.activeSourceHash,dxfVersion:state.model?.version||null,insunits:state.model?.insunits??null,units:state.units||null,entityCount:state.model?.entityCount||0,segments:state.model?.segments.length||0,faces:state.model?.faces.length||0,unsupportedEntities:state.model?.unsupported||{}},location:{latitude:state.lat,longitude:state.lon,source:state.locationSource,accuracyM:state.locationAccuracyM},georeferencing:state.transformReport,terrain:state.terrain?{source:state.terrain.source,resolutionM:state.terrain.resolutionM,centerElevationM:state.terrain.centerElevationM,minElevationM:state.terrain.minElevationM,maxElevationM:state.terrain.maxElevationM,verticalDatum:state.terrain.verticalDatum,classification:'REGIONAL TERRAIN CONTEXT ONLY'}:null,satelliteCatalogues:state.sceneStatus,limitations:['No cadastral boundary extraction is asserted.','Open-Meteo terrain is Copernicus DEM GLO-90 context at approximately 90 m resolution, not a construction survey.','Sentinel results are catalogue metadata only; no optical pixel classification or InSAR displacement processing is performed.','Site flow vectors are coarse DEM-derived screening only; no calibrated hydrological model is included.','Satellite imagery tiles are viewed from the provider and are not redistributed in this package.','Native RVT/IFC building BIM is not generated by this panel.']};
  }

  // Minimal stored ZIP writer (no compression) for deterministic browser-side packages.
  const crcTable=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0;}return table;})();
  function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
  function concatBytes(parts){let len=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(len),pos=0;parts.forEach(p=>{out.set(p,pos);pos+=p.length;});return out;}
  function zipStore(entries){
    const enc=new TextEncoder(),local=[],central=[];let offset=0;const date=new Date(),dosTime=(date.getHours()<<11)|(date.getMinutes()<<5)|Math.floor(date.getSeconds()/2),dosDate=((Math.max(1980,date.getFullYear())-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate();
    entries.forEach(entry=>{
      const name=enc.encode(entry.name),data=entry.data instanceof Uint8Array?entry.data:enc.encode(String(entry.data)),crc=crc32(data);
      const l=new Uint8Array(30+name.length+data.length),v=new DataView(l.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);v.setUint16(10,dosTime,true);v.setUint16(12,dosDate,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);v.setUint16(28,0,true);l.set(name,30);l.set(data,30+name.length);local.push(l);
      const c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,dosTime,true);cv.setUint16(14,dosDate,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);c.set(name,46);central.push(c);offset+=l.length;
    });
    const centralBytes=concatBytes(central),localBytes=concatBytes(local),end=new Uint8Array(22),dv=new DataView(end.buffer);dv.setUint32(0,0x06054b50,true);dv.setUint16(4,0,true);dv.setUint16(6,0,true);dv.setUint16(8,entries.length,true);dv.setUint16(10,entries.length,true);dv.setUint32(12,centralBytes.length,true);dv.setUint32(16,localBytes.length,true);dv.setUint16(20,0,true);return concatBytes([localBytes,centralBytes,end]);
  }
  async function downloadPackage() {
    if(!state.model||!state.file)throw new Error('Upload a DXF design first.');
    if(!state.transform||!state.placement)throw new Error('Apply georeferencing/visual placement before export.');
    return withBusy('Geospatial package export',async()=>{
      const dxf=buildGeoreferencedDxf(),metadata=buildMetadata(),entries=[];
      entries.push({name:'01-CAD/GEOREFERENCED-MASTER-DESIGN.dxf',data:dxf});
      entries.push({name:'01-CAD/ORIGINAL-UPLOADED-DESIGN.dxf',data:new Uint8Array(await state.file.arrayBuffer())});
      if(state.model.footprint&&state.transform)entries.push({name:'02-GEOSPATIAL/BUILDING-FOOTPRINT.geojson',data:JSON.stringify(getGeoJson(),null,2)});
      entries.push({name:'02-GEOSPATIAL/PROJECT-GEOREFERENCE.json',data:JSON.stringify(metadata,null,2)});
      entries.push({name:'03-TERRAIN/ELEVATION-CONTEXT.csv',data:terrainCsv()});
      entries.push({name:'04-SATELLITE/SENTINEL-1-CATALOGUE.json',data:JSON.stringify(state.sceneStatus.sentinel1||{status:'NOT REQUESTED'},null,2)});
      entries.push({name:'04-SATELLITE/SENTINEL-2-CATALOGUE.json',data:JSON.stringify(state.sceneStatus.sentinel2||{status:'NOT REQUESTED'},null,2)});
      entries.push({name:'README-ACCURACY-AND-LIMITATIONS.txt',data:'TERRAVEX APEX GEOSPATIAL PACKAGE v161.0.0\n\n'+(metadata.georeferencing?.classification||'NOT GEOREFERENCED')+'\nCRS: EPSG:'+metadata.georeferencing?.epsg+'\n\nThis package is not an approved construction survey. DEM is approximately 90 m regional context. Sentinel results are catalogue metadata only. Hydrology output is screening only. Original uploaded DXF is included unchanged. Satellite imagery tiles remain with their providers and are not redistributed.\n'});
      const zip=zipStore(entries),blob=new Blob([zip],{type:'application/zip'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TERRAVEX-APEX-GEOSPATIAL-PACKAGE-v161.zip';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      badge('tvxAgExportStatus','PACKAGE GENERATED','live');setStatus('Geospatial package generated · '+entries.length+' files · original source DXF included unchanged.','success');
      window.dispatchEvent(new CustomEvent('terravex:apex-geospatial-exported',{detail:{fileCount:entries.length,sourceHash:state.activeSourceHash,epsg:state.transform.epsg}}));return {fileCount:entries.length,bytes:zip.length};
    }).catch(e=>{badge('tvxAgExportStatus','EXPORT FAILED','warn');setStatus(String(e.message||e),'error');throw e;});
  }

  function shareWithExistingEngineering() {
    if(!state.model||!state.transform)throw new Error('Upload and georeference a DXF before sharing site context.');
    const report=buildMetadata();
    try{window.TERRAVEX_ENGINEERING_STUDIO?.setSiteAssessmentContext?.({generatedAt:nowIso(),source:'TERRAVEX APEX Geospatial Intelligence',location:{latitude:state.lat,longitude:state.lon},georeferencing:state.transformReport,terrain:state.terrain?{elevationM:state.terrain.centerElevationM,source:state.terrain.source,resolutionM:90}:null,satelliteScenes:state.sceneStatus});}catch(_){}
    let monitorResult={status:'CONTEXT EVENT SENT',overlayApplied:false};
    const monitor=window.TERRAVEX_LIVE_3D_MONITOR,view=monitor?.getViewGeometry?.();
    if(monitor&&typeof monitor.setFieldDesignOverlay==='function'&&view?.footprint?.length>=3&&state.model.footprint){
      const src=state.model.footprint.points,unit=state.unitScale||1,srcMinX=Math.min(...src.map(p=>p[0]*unit)),srcMaxX=Math.max(...src.map(p=>p[0]*unit)),srcMinY=Math.min(...src.map(p=>p[1]*unit)),srcMaxY=Math.max(...src.map(p=>p[1]*unit));
      const v=view.footprint,viewMinX=Math.min(...v.map(p=>p[0])),viewMaxX=Math.max(...v.map(p=>p[0])),viewMinY=Math.min(...v.map(p=>p[1])),viewMaxY=Math.max(...v.map(p=>p[1]));
      const sw=srcMaxX-srcMinX,sh=srcMaxY-srcMinY,vw=viewMaxX-viewMinX,vh=viewMaxY-viewMinY;
      const ratio=Math.max(Math.abs(sw-vw)/Math.max(vw,1),Math.abs(sh-vh)/Math.max(vh,1));
      if(ratio<=.12){
        const scx=(srcMinX+srcMaxX)/2,scy=(srcMinY+srcMaxY)/2,vcx=(viewMinX+viewMaxX)/2,vcy=(viewMinY+viewMaxY)/2,z=0,buffer=[];
        const pts=src.map(p=>[p[0]*unit-scx+vcx,p[1]*unit-scy+vcy,(p[2]||0)*unit+z]);
        for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];buffer.push(a[0],a[1],a[2],.2,.9,1,1,b[0],b[1],b[2],.2,.9,1,1);}
        try{monitorResult=monitor.setFieldDesignOverlay({version:VERSION,inputFingerprint:state.activeSourceHash,allFieldCount:1,enteredFieldCount:1,spatialPlotting:{features:[{type:'Feature',properties:{kind:'GEOREFERENCED_DXF_FOOTPRINT'}}]}},new Float32Array(buffer));monitorResult.overlayApplied=true;monitorResult.status='FOOTPRINT OVERLAY APPLIED · SHAPE EXTENTS MATCH';}catch(e){monitorResult={status:'MONITOR OVERLAY REJECTED · '+e.message,overlayApplied:false};}
      } else monitorResult={status:'NOT APPLIED · uploaded DXF footprint does not match the current Live 3D model extents',overlayApplied:false,relativeExtentDifference:ratio};
    } else monitorResult={status:'SITE CONTEXT SHARED; Live 3D footprint overlay unavailable because a current model/closed footprint is not present.',overlayApplied:false};
    window.dispatchEvent(new CustomEvent('terravex:apex-geospatial-context-shared',{detail:{report,monitorResult}}));
    text('tvxAgShareStatus',monitorResult.status);badge('tvxAgShareBadge',monitorResult.overlayApplied?'LIVE 3D OVERLAY APPLIED':'CONTEXT SHARED',monitorResult.overlayApplied?'live':'warn');
    return monitorResult;
  }

  function setTab(name) {
    state.activeTab=name;
    document.querySelectorAll('[data-tvxa-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tvxaTab===name));
    document.querySelectorAll('[data-tvxa-module]').forEach(p=>p.hidden=p.dataset.tvxaModule!==name);
    if(state.mapReady)setTimeout(()=>state.map.invalidateSize({pan:false}),100);
    if(name==='terrain'&&state.terrain)render3d();
  }
  async function enter() {
    state.entered=true;
    try{await initMap();}catch(e){setStatus('Map unavailable: '+String(e.message||e),'error');}
    if(state.lat==null&&state.lon==null)setLocation(23.685,90.3563,'INITIAL REFERENCE VIEW — NOT USER LOCATION',null,false);
    if(state.mapReady)setTimeout(()=>state.map.invalidateSize({pan:false}),180);
    if(!state.three)await ensure3d();else render3d();
  }
  function leave() { state.entered=false; if(state.map){setTimeout(()=>{try{state.map.invalidateSize({pan:false});}catch(_){}},80);} if(state.rotateTimer){clearInterval(state.rotateTimer);state.rotateTimer=0;} }
  function addControlPointRow(values={}) {
    const host=$('tvxAgControlPoints');if(!host)return;
    const row=document.createElement('div');row.className='tvxag-control-row';
    [['sx','DXF X',values.sx??''],['sy','DXF Y',values.sy??''],['lat','Target Lat',values.lat??''],['lon','Target Lon',values.lon??'']].forEach(([key,label,value])=>{const wrap=document.createElement('label');wrap.textContent=label;const input=document.createElement('input');input.type='number';input.step='any';input.dataset.cp=key;input.value=value;wrap.append(input);row.append(wrap);});
    const del=document.createElement('button');del.type='button';del.className='tvxag-remove-cp';del.textContent='×';del.title='Remove control point';del.addEventListener('click',()=>row.remove());row.append(del);host.append(row);
  }
  function handleError(error) { const msg=String(error?.message||error||'Unknown error');setStatus(msg,'error');if(window.console?.warn)console.warn('[TERRAVEX APEX GEO]',msg); }

  function bind() {
    if(!$('page-apexgeo')||$('page-apexgeo').dataset.tvxaBound==='1')return;
    $('page-apexgeo').dataset.tvxaBound='1';
    document.querySelectorAll('[data-tvxa-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tvxaTab)));
    $('tvxAgSearchPlace')?.addEventListener('click',()=>searchPlace().catch(handleError));
    $('tvxAgPlaceSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchPlace().catch(handleError);}});
    $('tvxAgUseGps')?.addEventListener('click',()=>useDeviceLocation().then(()=>setStatus('Device location selected. Reported GPS accuracy is contextual, not survey control.','success')).catch(handleError));
    $('tvxAgSetCoordinates')?.addEventListener('click',()=>{try{syncLocationInputs();setStatus('Manual WGS84 coordinates selected.','success');}catch(e){handleError(e);}});
    $('tvxAgMapMode')?.addEventListener('change',e=>setMapBase(e.target.value));
    $('tvxAgNasaOverlay')?.addEventListener('change',e=>toggleNasaLayer(e.target.checked));
    $('tvxAgDxfFile')?.addEventListener('change',e=>uploadDxf(e.target.files?.[0]).catch(handleError));
    $('tvxAgApplyVisualPlacement')?.addEventListener('click',()=>{try{makeTransformFromUi('single');setStatus('Approximate visual placement applied. Do not use as construction setting-out without survey control.','warn');}catch(e){handleError(e);}});
    $('tvxAgApplyControlPoints')?.addEventListener('click',()=>{try{const r=makeTransformFromUi('control');setStatus('Control-point similarity transform applied · RMS '+fmt(r.rmsResidualM,3)+' m. Review independent residuals before engineering use.','success');}catch(e){handleError(e);}});
    $('tvxAgAddControlPoint')?.addEventListener('click',()=>addControlPointRow());
    $('tvxAgDownloadPackage')?.addEventListener('click',()=>downloadPackage().catch(handleError));
    $('tvxAgShareLive3d')?.addEventListener('click',()=>{try{shareWithExistingEngineering();}catch(e){handleError(e);}});
    $('tvxAgLoadTerrain')?.addEventListener('click',()=>loadTerrain().catch(handleError));
    $('tvxAgRunHydrology')?.addEventListener('click',()=>{try{runHydrologyScreen();}catch(e){handleError(e);}});
    $('tvxAgSearchS2')?.addEventListener('click',()=>runSentinel2().catch(handleError));
    $('tvxAgSearchS1')?.addEventListener('click',()=>runSentinel1().catch(handleError));
    $('tvxAgReset')?.addEventListener('click',()=>{if(state.footprintLayer&&state.map)state.map.removeLayer(state.footprintLayer);state.footprintLayer=null;state.transform=null;state.placement=false;badge('tvxAgGeoStatus','NOT GEOREFERENCED','warn');setStatus('Placement cleared. Uploaded source geometry remains loaded.','info');});
    const onPlacementParameterChange=()=>{
      if(!state.model||!state.placement)return;
      if(state.transformMethod==='single'){
        try{makeTransformFromUi('single');setStatus('Approximate placement updated. Verify alignment before use.','warn');}catch(e){handleError(e);}
      }else if(state.transformMethod==='control'){
        state.transform=null;state.placement=false;badge('tvxAgGeoStatus','CONTROL FIT INVALIDATED','warn');text('tvxAgGeoAccuracy','REAPPLY CONTROL-POINT FIT');setStatus('Placement parameters changed. Reapply control-point georeferencing.','warn');
      }
    };
    ['tvxAgRotation','tvxAgOriginX','tvxAgOriginY'].forEach(id=>$(id)?.addEventListener('change',onPlacementParameterChange));
    $('tvxAgVerticalOffset')?.addEventListener('change',()=>{if(state.model&&state.transform){state.transformReport={...state.transformReport,verticalOffsetM:Number($('tvxAgVerticalOffset').value||0)};refreshFootprintOnMap();render3d();}});
    setTab('site');addControlPointRow();addControlPointRow();addControlPointRow();
    if($('tvxAgVerticalOffset'))$('tvxAgVerticalOffset').value='0';
    text('tvxAgLive3dStatus','WAITING FOR DXF');text('tvxAgProviderStatus','Provider access is attempted only when you run the relevant module.');
  }

  const api = {
    version:VERSION, enter, leave, parseDxf, latLonToUtm, utmToLatLon, solveSimilarity,
    getStatus:()=>({version:VERSION,entered:state.entered,mapReady:state.mapReady,fileName:state.file?.name||null,geometryClass:state.model?.geometryClass||null,units:state.units,entityCount:state.model?.entityCount||0,segmentCount:state.model?.segments.length||0,faceCount:state.model?.faces.length||0,location:state.lat==null?null:{lat:state.lat,lon:state.lon,source:state.locationSource,accuracyM:state.locationAccuracyM},georeferenced:!!state.transform,transform:state.transformReport,terrainLoaded:!!state.terrain,sentinel1Count:state.sentinel1.length,sentinel2Count:state.sentinel2.length,lastError:state.lastError}),
    getModel:()=>state.model?{version:state.model.version,units:state.units,bounds:{...state.model.bounds},entityCount:state.model.entityCount,segmentCount:state.model.segments.length,faceCount:state.model.faces.length,unsupported:{...state.model.unsupported},sourceHash:state.activeSourceHash}:null,
    __test:{parseDxf,latLonToUtm,utmToLatLon,solveSimilarity,zipStore,crc32,makeSinglePointTransform,buildTerrainRequestGrid,tessellateBulgeSegment}
  };
  window.TERRAVEX_APEX_GEOSPATIAL=api;
  function init(){bind();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  window.addEventListener('pagehide',()=>{leave();if(state.renderer){try{state.renderer.dispose();}catch(_){}}if(state.resizeObserver)state.resizeObserver.disconnect();});
})();
