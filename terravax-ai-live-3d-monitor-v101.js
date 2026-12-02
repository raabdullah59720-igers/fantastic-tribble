/* TerraVex v101 — AI-Assisted Engineering Live 3D Monitor
 * Read-only integration layer for the existing AEC workbench and v90-v100 engines.
 * No structural calculations are performed by this monitor.
 */
(function (window, document) {
  'use strict';
  if (!window || !document || window.TERRAVEX_AI_LIVE_3D_MONITOR_V101) return;

  var ROOT_ID = 'tvx-ai-live-monitor-v101';
  var REFRESH_MS = 1800;
  var state = {
    page: null, root: null, geometry: [], source: null, engines: [],
    view: '3d', yaw: -0.52, pitch: 0.42, zoom: 1, dragging: false,
    lastPointer: null, lastPayload: null, lastDraw: 0, resizeObserver: null,
    timer: null, mounted: false, error: '', mountObserver: null, globalEventsAttached: false, targetKind: '', targetId: ''
  };

  var ENGINE_SPECS = [
    { id: 'v90', label: '3D Solid Model Sync', globals: ['TERRAVEX_SOLID_MODEL_ENGINE_V90'], methods: ['getSnapshot'] },
    { id: 'v91', label: 'BIM Clash Detection', globals: ['TERRAVEX_BIM_CLASH_ENGINE_V91'], methods: ['getSnapshot'] },
    { id: 'v91_1', label: 'Independent 3D Monitors', globals: ['TERRAVEX_INDEPENDENT_3D_MONITORS_V91_1'], methods: ['getSnapshot'] },
    { id: 'v92', label: 'Structural Analysis Solver', globals: ['TERRAVEX_STRUCTURAL_ANALYSIS_V92'], methods: ['getReport', 'getModel'] },
    { id: 'v93', label: 'BOQ / BBS / Construction Docs', globals: ['TERRAVEX_BOQ_BBS_DOCS_V93'], methods: ['getSnapshot'] },
    { id: 'v94', label: 'AI Engineering Copilot', globals: ['TERRAVEX_AI_ENGINEERING_COPILOT_V94'], methods: ['getSnapshot'] },
    { id: 'v95', label: 'Design Optimization', globals: ['TERRAVEX_DESIGN_OPTIMIZATION_V95'], methods: ['getData'] },
    { id: 'v96', label: 'Material / Section Intelligence', globals: ['TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96'], methods: ['getState'] },
    { id: 'v97', label: 'Steel Code Verification', globals: ['TERRAVEX_STEEL_DESIGN_VERIFICATION_V97'], methods: ['getState'] },
    { id: 'v98', label: 'RCC Code Verification', globals: ['TERRAVEX_RCC_DESIGN_VERIFICATION_V98'], methods: ['getState'] },
    { id: 'v99', label: 'Foundation / Geotechnical Engine', globals: ['TERRAVEX_FOUNDATION_GEOTECHNICAL_V99'], methods: ['getState'] },
    { id: 'v100', label: 'Unified Civil & Structural Intelligence', globals: [
      'TERRAVEX_UNIFIED_CIVIL_STRUCTURAL_ENGINEERING_V100',
      'TERRAVEX_UNIFIED_CIVIL_STRUCTURAL_INTELLIGENCE_V100',
      'TERRAVEX_UNIFIED_ENGINEERING_INTELLIGENCE_V100'
    ], methods: ['getSnapshot', 'getState'] }
  ];

  function byId(id) { return document.getElementById(id); }
  function normalizeTargetText(value) {
    return String(value || '').toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9]+/g, '');
  }
  var TARGET_LABEL = 'aiassistedengineeringdesignconstructionpreparationsystem';
  function targetLabelMatches(value) {
    var text = normalizeTargetText(value);
    return text.indexOf(TARGET_LABEL) >= 0 || text.indexOf('aiassistedengineeringdesignconstructionpreparation') >= 0;
  }
  function isMonitorNode(el) {
    if (!el) return false;
    if (el.id === ROOT_ID) return true;
    try { return !!(el.closest && el.closest('#' + ROOT_ID)); } catch (_) { return false; }
  }
  function attachedToDocument(el) {
    if (!el) return false;
    if (el.isConnected === true) return true;
    var node = el;
    while (node) { if (node === document.documentElement || node === document.body) return true; node = node.parentNode; }
    return false;
  }
  function findTargetPage() {
    // Keep the selected container while it remains attached; this prevents our own
    // monitor heading from being mistaken for the host application's title.
    if (state.page && attachedToDocument(state.page)) return { element: state.page, kind: state.targetKind || 'cached-target', id: state.page.id || '' };

    // Prefer the real heading and its page ancestor before scanning all page text.
    // This avoids mounting into a sidebar/menu that merely contains a navigation label.
    try {
      var headings = document.querySelectorAll ? document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"],[data-title]') : [];
      for (var h = 0; h < headings.length; h++) {
        var heading = headings[h];
        var headingText = heading && (heading.innerText || heading.textContent || (heading.getAttribute && heading.getAttribute('data-title')));
        if (!heading || isMonitorNode(heading) || !targetLabelMatches(headingText)) continue;
        var ancestor = heading.parentElement, fallback = null, depth = 0;
        while (ancestor && depth++ < 8 && ancestor !== document.body && ancestor !== document.documentElement) {
          if (isMonitorNode(ancestor)) break;
          if ((ancestor.id && /^page-/i.test(ancestor.id)) || (ancestor.getAttribute && (ancestor.getAttribute('data-page-id') || ancestor.getAttribute('data-section-id'))))
            return { element: ancestor, kind: 'heading-ancestor-page', id: ancestor.id || '' };
          if (!fallback && (String(ancestor.tagName || '').toLowerCase() === 'section' || String(ancestor.tagName || '').toLowerCase() === 'article' || String(ancestor.tagName || '').toLowerCase() === 'main')) fallback = ancestor;
          ancestor = ancestor.parentElement;
        }
        if (fallback) return { element: fallback, kind: 'heading-ancestor-section', id: fallback.id || '' };
      }
    } catch (_) {}

    // If a custom non-heading title is used, match its containing page/section text.
    // The original ID remains a compatibility fallback, not the only allowed target.
    var selectors = '[id^="page-"], [data-page-id], [data-section-id], section, article, main, [role="main"]';
    var candidates = [];
    try {
      var nodes = document.querySelectorAll ? document.querySelectorAll(selectors) : [];
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (!el || isMonitorNode(el) || el === document.body || el === document.documentElement) continue;
        var txt = el.innerText || el.textContent || '';
        if (!targetLabelMatches(txt)) continue;
        var length = String(txt).length;
        if (length < 20 || length > 160000) continue;
        var visible = true;
        try { if (typeof el.getClientRects === 'function') visible = el.getClientRects().length > 0; } catch (_) {}
        var isPageId = !!(el.id && /^page-/i.test(el.id));
        var hasPageData = !!(el.getAttribute && el.getAttribute('data-page-id'));
        candidates.push({ element: el, length: length, visible: visible, priority: isPageId ? 0 : (hasPageData ? 1 : 2), kind: isPageId ? 'page-id-title-match' : (hasPageData ? 'data-page-title-match' : 'section-title-match') });
      }
    } catch (_) {}
    if (candidates.length) {
      candidates.sort(function (a, b) {
        if (a.visible !== b.visible) return a.visible ? -1 : 1;
        // Prefer an app page container to an inner title wrapper, then choose the
        // smallest matching candidate within that class.
        if (a.priority !== b.priority) return a.priority - b.priority;
        return a.length - b.length;
      });
      var best = candidates[0];
      return { element: best.element, kind: best.kind, id: best.element.id || '' };
    }

    // Legacy compatibility fallback only after title-driven discovery.
    var legacy = byId('page-aecworkbench');
    if (legacy && !isMonitorNode(legacy)) return { element: legacy, kind: 'legacy-page-id-fallback', id: legacy.id };
    return null;
  }
  function safeText(value, max) {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'number') return Number.isFinite(value) ? String(Number(value.toPrecision(6))) : '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'string') return value.slice(0, max || 120);
    return 'Available';
  }
  function safeCall(obj, method) {
    try { return obj && typeof obj[method] === 'function' ? obj[method]() : undefined; }
    catch (e) { return { __tvx_error: String(e && e.message || e).slice(0, 180) }; }
  }
  function findWorkbench() {
    return window.TERRAVEX_AEC_WORKBENCH || window.TERRAVEX_AEC_WORKBENCH_V100 || null;
  }
  function getWorkbenchState() {
    var wb = findWorkbench();
    return safeCall(wb, 'getState') || {};
  }
  function getSource() {
    var wb = findWorkbench();
    var chosen = safeCall(wb, 'getSelectedSource');
    var ws = getWorkbenchState();
    var src = chosen || ws.selectedSource || ws.source || ws.activeFile || null;
    if (typeof src === 'string') return { name: src };
    if (src && typeof src === 'object') return src;
    return null;
  }
  function getGeometryDocument() {
    var wb = findWorkbench();
    var doc = safeCall(wb, 'getGeometryDocument');
    if (doc && typeof doc === 'object') return doc;
    var ws = getWorkbenchState();
    return ws.geometryDocument || ws.geometry || ws.model || ws.document || null;
  }
  function pointFrom(value) {
    if (Array.isArray(value) && value.length >= 2 && Number.isFinite(Number(value[0])) && Number.isFinite(Number(value[1]))) {
      return { x: Number(value[0]), y: Number(value[1]), z: Number.isFinite(Number(value[2])) ? Number(value[2]) : 0 };
    }
    if (value && typeof value === 'object') {
      var x = value.x !== undefined ? value.x : (value.X !== undefined ? value.X : value.cx);
      var y = value.y !== undefined ? value.y : (value.Y !== undefined ? value.Y : value.cy);
      var z = value.z !== undefined ? value.z : (value.Z !== undefined ? value.Z : value.cz);
      if (Number.isFinite(Number(x)) && Number.isFinite(Number(y))) return { x: Number(x), y: Number(y), z: Number.isFinite(Number(z)) ? Number(z) : 0 };
    }
    return null;
  }
  function pointsFrom(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    if (raw.length >= 4 && raw.every(function (v) { return Number.isFinite(Number(v)); })) {
      var stride = raw.length % 3 === 0 ? 3 : 2;
      for (var n = 0; n + 1 < raw.length; n += stride) { var flat = pointFrom([raw[n], raw[n + 1], stride === 3 ? raw[n + 2] : 0]); if (flat) out.push(flat); }
      return out;
    }
    for (var i = 0; i < raw.length; i++) {
      var p = pointFrom(raw[i]);
      if (p) out.push(p);
      else if (Array.isArray(raw[i]) && raw[i].length >= 2 && raw[i].length % 2 === 0) {
        for (var j = 0; j + 1 < raw[i].length; j += 2) {
          var q = pointFrom([raw[i][j], raw[i][j + 1]]); if (q) out.push(q);
        }
      }
    }
    return out;
  }
  function normalizeGeometry(root) {
    var lines = [], seen = new Set(), visited = new Set();
    function add(points, closed, kind) {
      if (!points || points.length < 2) return;
      var key = points.map(function (p) { return p.x.toFixed(4) + ',' + p.y.toFixed(4) + ',' + p.z.toFixed(4); }).join('|') + ':' + !!closed;
      if (seen.has(key)) return; seen.add(key);
      lines.push({ points: points.slice(0, 3000), closed: !!closed, kind: kind || 'polyline' });
    }
    function walk(node, depth) {
      if (!node || depth > 7 || lines.length > 2500) return;
      if (typeof node !== 'object') return;
      if (visited.has(node)) return; visited.add(node);
      if (Array.isArray(node)) { for (var a = 0; a < Math.min(node.length, 5000); a++) walk(node[a], depth + 1); return; }

      var type = String(node.type || node.kind || node.entityType || node.entity || '').toLowerCase();
      var rawPts = node.points || node.vertices || node.coordinates || node.polyline || node.pathPoints;
      var pts = pointsFrom(rawPts);
      var start = pointFrom(node.start || node.from || node.a || node.p1);
      var end = pointFrom(node.end || node.to || node.b || node.p2);
      if ((type.indexOf('line') >= 0 || start || end) && start && end) add([start, end], false, 'line');
      else if (pts.length >= 2) add(pts, !!(node.closed || node.isClosed || /polygon|face|loop/.test(type)), type || 'polyline');
      else if (/circle/.test(type)) {
        var c = pointFrom(node.center || node.origin);
        var r = Number(node.radius || node.r);
        if (c && Number.isFinite(r) && r > 0 && r < 1e9) {
          var cp = []; for (var k = 0; k <= 48; k++) { var t = Math.PI * 2 * k / 48; cp.push({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t), z: c.z }); }
          add(cp, true, 'circle');
        }
      }
      var keys = ['entities', 'objects', 'features', 'primitives', 'children', 'geometry', 'curves', 'edges', 'faces', 'elements', 'nodes', 'segments', 'model', 'scene', 'data'];
      for (var i = 0; i < keys.length; i++) if (node[keys[i]] && typeof node[keys[i]] === 'object') walk(node[keys[i]], depth + 1);
    }
    walk(root, 0);
    return lines;
  }
  function readEngines() {
    return ENGINE_SPECS.map(function (spec) {
      var engine = null;
      for (var i = 0; i < spec.globals.length; i++) if (window[spec.globals[i]]) { engine = window[spec.globals[i]]; break; }
      if (!engine) return { id: spec.id, label: spec.label, status: 'not-loaded', data: null, error: '' };
      var collected = {};
      spec.methods.forEach(function (m) { var value = safeCall(engine, m); if (value !== undefined) collected[m] = value; });
      var failed = Object.keys(collected).some(function (k) { return collected[k] && collected[k].__tvx_error; });
      var has = Object.keys(collected).some(function (k) { var v = collected[k]; return v && typeof v === 'object' && Object.keys(v).length > 0; });
      return { id: spec.id, label: spec.label, status: failed ? 'error' : (has ? 'connected' : 'connected-empty'), data: collected, error: failed ? 'An engine getter returned an error.' : '' };
    });
  }
  function gather() {
    var doc = getGeometryDocument();
    var source = getSource();
    var engines = readEngines();
    var geometry = normalizeGeometry(doc);
    if (!geometry.length) {
      var solid = engines.filter(function (e) { return e.id === 'v90' || e.id === 'v91_1'; });
      solid.forEach(function (e) { if (e.data) geometry = geometry.concat(normalizeGeometry(e.data)); });
    }
    return { geometry: geometry, source: source, engines: engines, doc: doc || null, workbenchFound: !!findWorkbench() };
  }
  function getName(source) {
    if (!source) return 'No selected design';
    return safeText(source.name || source.fileName || source.filename || source.path || source.title || source.id || 'Selected workbench design', 90);
  }
  function summarize(value, depth, out, seen) {
    if (out.length > 40 || depth > 4 || value === null || value === undefined) return;
    if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') { out.push(safeText(value, 80)); return; }
    if (typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) { out.push('[' + value.length + ' items]'); return; }
    Object.keys(value).slice(0, 16).forEach(function (key) {
      if (/password|token|secret|authorization|credential/i.test(key)) return;
      var v = value[key];
      if (v === null || ['string', 'number', 'boolean'].indexOf(typeof v) >= 0) out.push(key + ': ' + safeText(v, 90));
      else if (v && typeof v === 'object') {
        if (Array.isArray(v)) out.push(key + ': [' + v.length + ' items]');
        else summarize(v, depth + 1, out, seen);
      }
    });
  }
  function engineRows() {
    var host = byId('tvx101-engine-list'); if (!host) return;
    host.innerHTML = '';
    state.engines.forEach(function (engine) {
      var row = document.createElement('div'); row.className = 'tvx101-engine-row';
      var dot = document.createElement('span'); dot.className = 'tvx101-dot ' + engine.status;
      var body = document.createElement('div'); body.className = 'tvx101-engine-body';
      var title = document.createElement('strong'); title.textContent = engine.label;
      var desc = document.createElement('small');
      if (engine.status === 'not-loaded') desc.textContent = 'Module not detected in this browser session';
      else if (engine.status === 'error') desc.textContent = engine.error || 'Getter error';
      else {
        var vals = []; summarize(engine.data, 0, vals, new Set());
        desc.textContent = engine.status === 'connected-empty' ? 'API detected · no report payload exposed yet' : ('Connected · ' + (vals.slice(0, 2).join(' · ') || 'report data available'));
      }
      var tag = document.createElement('em'); tag.textContent = engine.status === 'connected' ? 'DATA' : (engine.status === 'connected-empty' ? 'API' : (engine.status === 'error' ? 'ERROR' : 'N/A'));
      body.appendChild(title); body.appendChild(desc); row.appendChild(dot); row.appendChild(body); row.appendChild(tag); host.appendChild(row);
    });
  }
  function fitCanvas(canvas) {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    var width = Math.max(320, Math.round(rect.width || canvas.clientWidth || 640));
    var height = Math.max(220, Math.round(rect.height || canvas.clientHeight || 360));
    var dpr = Math.min(1.75, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) { canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); }
    var ctx = canvas.getContext('2d'); if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: width, h: height };
  }
  function allPoints() {
    var points = []; state.geometry.forEach(function (line) { points = points.concat(line.points); }); return points;
  }
  function drawCanvas() {
    var canvas = byId('tvx101-visual-canvas'); if (!canvas) return;
    var setup = fitCanvas(canvas); if (!setup || !setup.ctx) return;
    var ctx = setup.ctx, w = setup.w, h = setup.h;
    ctx.clearRect(0, 0, w, h);
    var grad = ctx.createLinearGradient(0, 0, w, h); grad.addColorStop(0, '#071421'); grad.addColorStop(1, '#0b1b2b');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    var pts = allPoints();
    if (!pts.length) {
      ctx.strokeStyle = 'rgba(90,140,170,.12)'; ctx.lineWidth = 1;
      for (var gx = 0; gx < w; gx += 28) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      for (var gy = 0; gy < h; gy += 28) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
      ctx.fillStyle = '#a9bfd0'; ctx.textAlign = 'center'; ctx.font = '600 14px system-ui'; ctx.fillText('WAITING FOR WORKBENCH GEOMETRY', w / 2, h / 2 - 8);
      ctx.font = '12px system-ui'; ctx.fillStyle = '#6f8da3'; ctx.fillText('Select / import a supported design in the parent AEC workbench', w / 2, h / 2 + 18);
      return;
    }
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    pts.forEach(function (p) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); });
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
    var span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-6);
    var scale = Math.min(w * 0.72, h * 0.68) / span * state.zoom;
    var hasZ = Math.abs(maxZ - minZ) > 1e-8;
    function project(p) {
      var x = p.x - cx, y = p.y - cy, z = p.z - cz;
      if (state.view === '2d') return { x: w / 2 + x * scale, y: h / 2 - y * scale };
      var ca = Math.cos(state.yaw), sa = Math.sin(state.yaw), cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
      var rx = x * ca - y * sa, ry = x * sa + y * ca;
      return { x: w / 2 + rx * scale * 0.82, y: h / 2 - (ry * cp - z * sp) * scale * 0.82 + (ry * sp + z * cp) * scale * 0.22 };
    }
    // faint engineering grid
    ctx.strokeStyle = 'rgba(104,154,185,.10)'; ctx.lineWidth = 1;
    for (var i = -10; i <= 10; i++) {
      ctx.beginPath(); ctx.moveTo(w / 2 + i * 28, h * .15); ctx.lineTo(w / 2 + i * 28, h * .85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * .12, h / 2 + i * 18); ctx.lineTo(w * .88, h / 2 + i * 18); ctx.stroke();
    }
    state.geometry.forEach(function (line, idx) {
      if (line.points.length < 2) return;
      ctx.beginPath();
      var p0 = project(line.points[0]); ctx.moveTo(p0.x, p0.y);
      for (var j = 1; j < line.points.length; j++) { var p = project(line.points[j]); ctx.lineTo(p.x, p.y); }
      if (line.closed) ctx.closePath();
      ctx.strokeStyle = state.view === '2d' ? '#54c5e8' : (line.kind === 'line' ? '#7ee4ff' : '#61d7c7');
      ctx.lineWidth = line.kind === 'line' ? 1.4 : 1.9; ctx.globalAlpha = 0.86; ctx.stroke(); ctx.globalAlpha = 1;
    });
    ctx.fillStyle = '#8ea9bb'; ctx.font = '11px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(state.view === '2d' ? '2D XY GEOMETRY' : (hasZ ? '3D COORDINATE GEOMETRY' : 'XY GEOMETRY · 3D ORBIT PROJECTION ONLY'), 16, 22);
    ctx.fillText(state.geometry.length + ' geometry entities · ' + pts.length + ' vertices', 16, h - 14);
    if (state.view === '3d' && !hasZ) { ctx.textAlign = 'right'; ctx.fillStyle = '#e3b56e'; ctx.fillText('No Z-depth detected — not a solid model', w - 16, 22); }
  }
  function setView(view) {
    state.view = view;
    var b2 = byId('tvx101-tab-2d'), b3 = byId('tvx101-tab-3d');
    if (b2) b2.classList.toggle('active', view === '2d'); if (b3) b3.classList.toggle('active', view === '3d');
    drawCanvas();
  }
  function download(name, content, mime) {
    try {
      var blob = new Blob([content], { type: mime || 'application/octet-stream' });
      var url = URL.createObjectURL(blob); var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500); return true;
    } catch (e) { setNotice('Export failed: ' + safeText(e.message || e, 140), 'warn'); return false; }
  }
  function makePayload() {
    var p = {
      product: 'TerraVex AI-Assisted Engineering Live Monitor', version: 'v101.2-target-recovery',
      generatedAt: new Date().toISOString(),
      source: { name: getName(state.source), connectedWorkbench: !!(state.payload && state.payload.workbenchFound) },
      geometry: { entityCount: state.geometry.length, vertexCount: allPoints().length, hasNonPlanarZ: allPoints().some(function (pt) { return Math.abs(pt.z) > 1e-8; }), sourceGeometryAvailable: state.geometry.length > 0 },
      engines: state.engines.map(function (e) { var details = []; summarize(e.data, 0, details, new Set()); return { id: e.id, name: e.label, status: e.status, observedSummary: details.slice(0, 16), error: e.error || '' }; }),
      limitations: [
        'Monitor is read-only and aggregates exposed browser APIs; it does not run finite-element analysis or design-code checks.',
        'Engine status indicates API availability, not engineering approval or certification.',
        'A 2D drawing displayed in orbit view remains planar; it is not converted into a physical solid.',
        'Only data exposed by the existing AEC workbench and installed v90-v100 engines is included.'
      ]
    };
    return p;
  }
  function renderState(payload) {
    state.payload = payload; state.geometry = payload.geometry; state.source = payload.source; state.engines = payload.engines;
    var name = byId('tvx101-source-name'); if (name) name.textContent = getName(state.source);
    var entities = byId('tvx101-entity-count'); if (entities) entities.textContent = String(state.geometry.length);
    var vertices = byId('tvx101-vertex-count'); if (vertices) vertices.textContent = String(allPoints().length);
    var loaded = state.engines.filter(function (e) { return e.status === 'connected' || e.status === 'connected-empty'; }).length;
    var engineCount = byId('tvx101-engine-count'); if (engineCount) engineCount.textContent = loaded + ' / ' + state.engines.length;
    var geomStatus = byId('tvx101-geometry-status');
    if (geomStatus) { geomStatus.textContent = state.geometry.length ? 'GEOMETRY SYNCED' : 'WAITING FOR DESIGN'; geomStatus.className = 'tvx101-status ' + (state.geometry.length ? 'good' : 'pending'); }
    var wbStatus = byId('tvx101-workbench-status');
    if (wbStatus) { wbStatus.textContent = payload.workbenchFound ? 'WORKBENCH API DETECTED' : 'WORKBENCH API NOT DETECTED'; wbStatus.className = 'tvx101-status ' + (payload.workbenchFound ? 'good' : 'pending'); }
    var objBtn = byId('tvx101-export-obj');
    var has3d = allPoints().some(function (pt) { return Math.abs(pt.z) > 1e-8; });
    if (objBtn) { objBtn.disabled = !has3d; objBtn.title = has3d ? 'Export observed 3D coordinate wire geometry' : 'No non-planar Z coordinates are exposed; no 3D solid will be fabricated'; }
    engineRows(); drawCanvas();
    var now = byId('tvx101-updated'); if (now) now.textContent = 'Synced ' + new Date().toLocaleTimeString();
  }
  function svgExport() {
    var pts = allPoints(); if (!pts.length) return setNotice('No workbench geometry is available to export.', 'warn');
    var minX = Math.min.apply(null, pts.map(function (p) { return p.x; })), maxX = Math.max.apply(null, pts.map(function (p) { return p.x; }));
    var minY = Math.min.apply(null, pts.map(function (p) { return p.y; })), maxY = Math.max.apply(null, pts.map(function (p) { return p.y; }));
    var pad = Math.max((maxX - minX) * .04, (maxY - minY) * .04, 1);
    var paths = state.geometry.map(function (line) {
      var d = line.points.map(function (p, i) { return (i ? 'L' : 'M') + ' ' + p.x + ' ' + (-p.y); }).join(' ') + (line.closed ? ' Z' : '');
      return '<path d="' + d + '" fill="none" stroke="#111827" stroke-width="' + (line.kind === 'line' ? '.35' : '.6') + '" vector-effect="non-scaling-stroke"/>';
    }).join('\n');
    var svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (minX - pad) + ' ' + (-maxY - pad) + ' ' + Math.max(maxX - minX + 2 * pad, 1) + ' ' + Math.max(maxY - minY + 2 * pad, 1) + '"><title>TerraVex v101 observed 2D geometry — ' + getName(state.source).replace(/[<>&\"]/g, '') + '</title>' + paths + '</svg>';
    download('TerraVex-v101-2D-geometry.svg', svg, 'image/svg+xml;charset=utf-8');
  }
  function objExport() {
    var pts = allPoints();
    if (!pts.some(function (p) { return Math.abs(p.z) > 1e-8; })) return setNotice('No genuine Z-depth is available. A fabricated 3D solid was not generated.', 'warn');
    var lines = ['# TerraVex v101 observed source geometry; wireframe export only; not a solid mesh.']; var idx = 1;
    state.geometry.forEach(function (item) {
      var ids = [];
      item.points.forEach(function (p) { lines.push('v ' + p.x + ' ' + p.z + ' ' + (-p.y)); ids.push(idx++); });
      if (ids.length > 1) lines.push('l ' + ids.join(' '));
    });
    download('TerraVex-v101-3D-wire-geometry.obj', lines.join('\n'), 'text/plain;charset=utf-8');
  }
  function csvExport() {
    var rows = [['Engine ID', 'Module', 'Observed API Status', 'Observed Summary']];
    state.engines.forEach(function (e) { var s = []; summarize(e.data, 0, s, new Set()); rows.push([e.id, e.label, e.status, s.join(' | ')]); });
    var csv = rows.map(function (r) { return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    download('TerraVex-v101-section-wise-engine-report.csv', csv, 'text/csv;charset=utf-8');
  }
  function jsonExport() { download('TerraVex-v101-monitor-data.json', JSON.stringify(makePayload(), null, 2), 'application/json;charset=utf-8'); }
  function reportHTML() {
    var p = makePayload();
    var rows = p.engines.map(function (e) { return '<tr><td>' + e.id + '</td><td>' + escapeHtml(e.name) + '</td><td>' + escapeHtml(e.status) + '</td><td>' + escapeHtml(e.observedSummary.join(' · ') || 'No exposed report values') + '</td></tr>'; }).join('');
    return '<!doctype html><html><head><meta charset="utf-8"><title>TerraVex v101 Engineering Monitor Report</title><style>body{font:14px Arial,sans-serif;color:#17212b;margin:34px}h1{font-size:23px}h2{font-size:17px;margin-top:28px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccd5dd;padding:8px;text-align:left;vertical-align:top}th{background:#edf2f6}.note{background:#f4f6f8;padding:12px;border-left:4px solid #c18b3d}@media print{button{display:none}}</style></head><body><h1>TerraVex — AI-Assisted Engineering Design & Construction Preparation</h1><h2>Unified Live Monitor · v101</h2><p><b>Design:</b> ' + escapeHtml(p.source.name) + '<br><b>Generated:</b> ' + escapeHtml(p.generatedAt) + '<br><b>Geometry entities:</b> ' + p.geometry.entityCount + ' · <b>Vertices:</b> ' + p.geometry.vertexCount + '</p><h2>Engine / Section Status</h2><table><thead><tr><th>Version</th><th>Section</th><th>API Status</th><th>Observed Data Summary</th></tr></thead><tbody>' + rows + '</tbody></table><h2>Engineering scope and limitations</h2><div class="note"><ul>' + p.limitations.map(function (x) { return '<li>' + escapeHtml(x) + '</li>'; }).join('') + '</ul><p>This is a monitoring/export report, not a signed design certificate, code compliance certificate, construction approval, or substitute for independent engineering review.</p></div><p><small>TerraVex v101 · Data is read from the current browser session; missing engines/data are reported as unavailable.</small></p><button onclick="window.print()">Print / Save as PDF</button></body></html>';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>\"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function printReport() {
    var w = null;
    try { w = window.open('', '_blank'); } catch (e) {}
    if (!w) { download('TerraVex-v101-final-report-print-ready.html', reportHTML(), 'text/html;charset=utf-8'); setNotice('Popup blocked. Print-ready HTML report downloaded instead.', 'warn'); return; }
    w.document.open(); w.document.write(reportHTML()); w.document.close();
    w.focus(); setNotice('Report opened. Use Print → Save as PDF in the new tab.', 'good');
  }
  function setNotice(message, type) { var el = byId('tvx101-notice'); if (el) { el.textContent = message; el.className = 'tvx101-notice ' + (type || ''); } }
  function refresh() {
    try { renderState(gather()); setNotice('Live snapshot refreshed from exposed workbench / engine APIs.', 'good'); }
    catch (e) { state.error = String(e && e.message || e); setNotice('Monitor refresh issue: ' + safeText(state.error, 150), 'warn'); }
  }
  function watchCurrentPage() {
    if (state.mutationObserver) { state.mutationObserver.disconnect(); state.mutationObserver = null; }
    if (!window.MutationObserver || !state.page) return;
    var debounce = null;
    var observer = new MutationObserver(function (records) {
      var externalChange = records.some(function (record) {
        var target = record.target && record.target.nodeType === 1 ? record.target : (record.target && record.target.parentElement);
        return !(target && target.closest && target.closest('#' + ROOT_ID));
      });
      if (!externalChange) return;
      if (debounce) window.clearTimeout(debounce);
      debounce = window.setTimeout(function () { refresh(); }, 500);
    });
    observer.observe(state.page, { childList: true, subtree: true, attributes: false });
    state.mutationObserver = observer;
  }
  function attachEvents() {
    var tab2 = byId('tvx101-tab-2d'), tab3 = byId('tvx101-tab-3d');
    if (tab2) tab2.addEventListener('click', function () { setView('2d'); });
    if (tab3) tab3.addEventListener('click', function () { setView('3d'); });
    var refreshBtn = byId('tvx101-refresh'); if (refreshBtn) refreshBtn.addEventListener('click', refresh);
    var svgBtn = byId('tvx101-export-svg'); if (svgBtn) svgBtn.addEventListener('click', svgExport);
    var objBtn = byId('tvx101-export-obj'); if (objBtn) objBtn.addEventListener('click', objExport);
    var csvBtn = byId('tvx101-export-csv'); if (csvBtn) csvBtn.addEventListener('click', csvExport);
    var jsonBtn = byId('tvx101-export-json'); if (jsonBtn) jsonBtn.addEventListener('click', jsonExport);
    var printBtn = byId('tvx101-print'); if (printBtn) printBtn.addEventListener('click', printReport);
    var zoomIn = byId('tvx101-zoom-in'), zoomOut = byId('tvx101-zoom-out'), reset = byId('tvx101-camera-reset');
    if (zoomIn) zoomIn.addEventListener('click', function () { state.zoom = Math.min(4, state.zoom * 1.15); drawCanvas(); });
    if (zoomOut) zoomOut.addEventListener('click', function () { state.zoom = Math.max(.25, state.zoom / 1.15); drawCanvas(); });
    if (reset) reset.addEventListener('click', function () { state.yaw = -.52; state.pitch = .42; state.zoom = 1; drawCanvas(); });
    var canvas = byId('tvx101-visual-canvas');
    if (canvas) {
      canvas.addEventListener('pointerdown', function (e) { if (state.view !== '3d') return; state.dragging = true; state.lastPointer = { x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
      canvas.addEventListener('pointermove', function (e) { if (!state.dragging || !state.lastPointer) return; var dx = e.clientX - state.lastPointer.x, dy = e.clientY - state.lastPointer.y; state.yaw += dx * .008; state.pitch = Math.max(-1.35, Math.min(1.35, state.pitch + dy * .006)); state.lastPointer = { x: e.clientX, y: e.clientY }; drawCanvas(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { canvas.addEventListener(ev, function () { state.dragging = false; state.lastPointer = null; }); });
      canvas.addEventListener('wheel', function (e) { e.preventDefault(); state.zoom = Math.max(.25, Math.min(4, state.zoom * (e.deltaY < 0 ? 1.08 : .92))); drawCanvas(); }, { passive: false });
    }
    if (!state.globalEventsAttached) {
      window.addEventListener('resize', drawCanvas);
      ['tvx:aec-workbench-rendered', 'tvx:v90-rendered', 'tvx:v100-rendered', 'tvx:engineering-state-changed'].forEach(function (name) { window.addEventListener(name, refresh); });
      state.globalEventsAttached = true;
    }
    watchCurrentPage();
  }
  function buildUI() {
    var root = document.createElement('section'); root.id = ROOT_ID; root.className = 'tvx101-shell';
    root.innerHTML = `
      <div class="tvx101-head">
        <div><div class="tvx101-kicker">TERRAVEX · ENGINEERING INTELLIGENCE / v101.2</div><h2>UNIFIED ENGINEERING LIVE 3D MONITOR</h2><p>AI-Assisted Engineering Design &amp; Construction Preparation System</p></div>
        <div class="tvx101-head-right"><span class="tvx101-live"><i></i> LIVE SYNC</span><button type="button" id="tvx101-refresh" class="tvx101-btn primary">↻ Refresh Snapshot</button></div>
      </div>
      <div class="tvx101-banner"><strong>READ-ONLY ENGINEERING MONITOR</strong><span>Import / select the design in the parent AEC workbench. This panel observes exposed model and engine outputs; it does not silently change the source design.</span></div>
      <div class="tvx101-kpis">
        <div><small>ACTIVE DESIGN</small><b id="tvx101-source-name">No selected design</b></div>
        <div><small>GEOMETRY ENTITIES</small><b id="tvx101-entity-count">0</b></div>
        <div><small>VERTICES</small><b id="tvx101-vertex-count">0</b></div>
        <div><small>ENGINE APIs</small><b id="tvx101-engine-count">0 / 12</b></div>
      </div>
      <div class="tvx101-statusline"><span id="tvx101-workbench-status" class="tvx101-status pending">WORKBENCH API NOT DETECTED</span><span id="tvx101-geometry-status" class="tvx101-status pending">WAITING FOR DESIGN</span><small id="tvx101-updated">Waiting for first snapshot</small></div>
      <div class="tvx101-grid">
        <div class="tvx101-viewer-card">
          <div class="tvx101-viewer-head"><div><b>LIVE OUTPUT MONITOR · SIDE PREVIEW</b><small>Orbit: drag · Zoom: wheel / controls</small></div><div class="tvx101-tabs"><button type="button" id="tvx101-tab-2d">2D</button><button type="button" id="tvx101-tab-3d" class="active">3D</button></div></div>
          <div class="tvx101-canvas-wrap"><canvas id="tvx101-visual-canvas" aria-label="Live 2D and 3D geometry preview"></canvas><div class="tvx101-camera"><button type="button" id="tvx101-zoom-in" aria-label="Zoom in">＋</button><button type="button" id="tvx101-zoom-out" aria-label="Zoom out">−</button><button type="button" id="tvx101-camera-reset">RESET</button></div></div>
          <div class="tvx101-viewer-foot"><span>Geometry source: parent workbench / exposed v90-v100 model data</span><span>Planar geometry remains planar</span></div>
        </div>
        <div class="tvx101-engine-card"><div class="tvx101-section-title"><b>ENGINE STATUS MATRIX</b><small>Live API observation · not certification</small></div><div id="tvx101-engine-list" class="tvx101-engine-list"></div></div>
      </div>
      <div class="tvx101-export-card"><div><b>ENGINEERING OUTPUT PACK</b><small>Export current observed data; unavailable outputs are not fabricated.</small></div><div class="tvx101-export-buttons"><button type="button" id="tvx101-export-svg" class="tvx101-btn">Export 2D SVG</button><button type="button" id="tvx101-export-obj" class="tvx101-btn" disabled>Export 3D OBJ</button><button type="button" id="tvx101-export-csv" class="tvx101-btn">Section-wise CSV</button><button type="button" id="tvx101-export-json" class="tvx101-btn">Full Data JSON</button><button type="button" id="tvx101-print" class="tvx101-btn primary">Final Report / PDF</button></div></div>
      <div id="tvx101-notice" class="tvx101-notice">Waiting for workbench geometry and installed engineering modules.</div>
      <div class="tvx101-footnote">Professional review required: module detection and visual synchronization do not constitute code compliance, finite-element verification, construction approval, or a stamped engineering report.</div>`;
    return root;
  }
  function mount() {
    var resolved = findTargetPage();
    var page = resolved && resolved.element;
    if (!page) {
      state.mounted = false;
      state.error = 'Target panel not found. Expected the AI-Assisted Engineering Design & Construction Preparation System title or legacy #page-aecworkbench.';
      return false;
    }
    state.targetKind = resolved.kind || '';
    state.targetId = resolved.id || '';
    var existing = byId(ROOT_ID);
    if (state.mounted && state.root && state.root.parentNode === page && existing === state.root) return true;
    if (existing) {
      // Reuse and move an existing monitor node instead of creating a duplicate.
      if (existing.parentNode !== page) {
        if (state.mutationObserver) { state.mutationObserver.disconnect(); state.mutationObserver = null; }
        if (state.resizeObserver) { state.resizeObserver.disconnect(); state.resizeObserver = null; }
        page.appendChild(existing);
      }
      state.page = page; state.root = existing; state.mounted = true; state.error = '';
      watchCurrentPage();
      if (window.ResizeObserver && !state.resizeObserver) { state.resizeObserver = new ResizeObserver(drawCanvas); state.resizeObserver.observe(state.root); }
      refresh();
      return true;
    }
    // Host page may be replaced during navigation; detach per-page observers before remount.
    if (state.mutationObserver) { state.mutationObserver.disconnect(); state.mutationObserver = null; }
    if (state.resizeObserver) { state.resizeObserver.disconnect(); state.resizeObserver = null; }
    state.page = page; state.root = buildUI(); page.appendChild(state.root); state.mounted = true; state.error = '';
    attachEvents(); refresh();
    if (window.ResizeObserver) { state.resizeObserver = new ResizeObserver(drawCanvas); state.resizeObserver.observe(state.root); }
    return true;
  }
  function startMountWatch() {
    if (!window.MutationObserver || !document.documentElement || state.mountObserver) return;
    var debounce = null;
    state.mountObserver = new MutationObserver(function () {
      if (debounce) window.clearTimeout(debounce);
      debounce = window.setTimeout(function () { mount(); }, 160);
    });
    state.mountObserver.observe(document.documentElement, { childList: true, subtree: true });
  }
  function boot() {
    startMountWatch();
    mount();
    // Keep a low-frequency recovery loop even where MutationObserver exists but the
    // host uses hidden/template panels whose activation does not trigger observed mutations.
    if (!state.timer) state.timer = window.setInterval(function () {
      var current = findTargetPage();
      if (current && (!state.mounted || !state.root || state.root.parentNode !== current.element || state.page !== current.element)) mount();
      else if (!current) state.mounted = false;
      if (!document.hidden && state.mounted) refresh();
    }, REFRESH_MS);
  }
  var api = {
    version: 'v101.2-target-recovery', refresh: refresh, mountNow: mount,
    getMountStatus: function () {
      var resolved = findTargetPage(); var p = resolved && resolved.element;
      return {
        runtimeLoaded: true,
        targetFound: !!p,
        mounted: !!(state.mounted && state.root && state.root.parentNode === p),
        targetId: (p && p.id) || (resolved && resolved.id) || null,
        targetKind: (resolved && resolved.kind) || null,
        monitorId: ROOT_ID,
        monitorInDocument: !!byId(ROOT_ID),
        reason: p ? (state.mounted && state.root && state.root.parentNode === p ? 'mounted' : 'target-found-not-mounted') : 'target-title-or-page-container-not-found',
        lastError: state.error || ''
      };
    },
    getSnapshot: function () { return makePayload(); },
    getGeometry: function () { return state.geometry.slice(); },
    exportSVG: svgExport, exportOBJ: objExport,
    destroy: function () {
      if (state.timer) window.clearInterval(state.timer);
      if (state.resizeObserver) state.resizeObserver.disconnect();
      if (state.mutationObserver) state.mutationObserver.disconnect();
      if (state.mountObserver) state.mountObserver.disconnect();
      if (state.root && state.root.parentNode) state.root.parentNode.removeChild(state.root);
      state.mounted = false; state.root = null; state.page = null; state.targetKind = ''; state.targetId = '';
    }
  };
  window.TERRAVEX_AI_LIVE_3D_MONITOR_V101 = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})(window, document);
