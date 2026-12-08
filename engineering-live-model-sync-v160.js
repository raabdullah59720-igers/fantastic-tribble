/* TERRAVEX v160.0.0 — Unified Engineering Model / Live 3D / Master DXF Synchronization
 * Adds source-linked 3D reference overlays to the EXISTING 03 / LIVE 3D CONCEPT MASSING monitor
 * and exports the same source geometry into the existing Master DXF workflow.
 * It deliberately does not fabricate missing structural, foundation, reinforcement, MEP or fire geometry.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_ENGINEERING_LIVE_MODEL_SYNC_V160 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';
  const VERSION = '160.0.0';
  const MAX_MONITOR_SEGMENTS = 750; // Matches the existing monitor's safe setter limit.
  const MAX_DXF_SEGMENTS = 12000;
  const MAX_COORD = 1e7;
  const ALLOWED_CATEGORIES = new Set(['ARCHITECTURAL_ROOM', 'GRID_REFERENCE', 'STRUCTURAL', 'FOUNDATION', 'REINFORCEMENT', 'MEP', 'FIRE', 'GEOTECHNICAL', 'SURVEY', 'OTHER']);
  const COLORS = {
    ARCHITECTURAL_ROOM: [0.12, 0.82, 0.94, 0.96],
    GRID_REFERENCE: [0.98, 0.72, 0.20, 0.82],
    STRUCTURAL: [0.96, 0.48, 0.19, 1],
    FOUNDATION: [0.62, 0.72, 0.88, 1],
    REINFORCEMENT: [0.96, 0.34, 0.68, 1],
    MEP: [0.24, 0.86, 0.52, 1],
    FIRE: [1, 0.28, 0.22, 1],
    GEOTECHNICAL: [0.72, 0.52, 0.30, 1],
    SURVEY: [0.72, 0.66, 1, 1],
    OTHER: [0.84, 0.84, 0.84, 1]
  };
  const state = {
    mounted: false, monitor: null, originalSetter: null, setterWrapped: false,
    v149Snapshot: null, v149Lines: new Float32Array(0), engineeringLines: new Float32Array(0),
    providers: new Map(), visibility: { ARCHITECTURAL_ROOM: true, GRID_REFERENCE: true, PROVIDER: true },
    lastCapture: null, lastAppliedRevision: null, lastError: '', refreshPending: false,
    listeners: [], lastEmitKey: ''
  };
  const $ = id => root && root.document ? root.document.getElementById(id) : null;
  const txt = v => String(v == null ? '' : v);
  const finite = v => Number.isFinite(Number(v));
  const num = (v, d = 0) => finite(v) ? Number(v) : d;
  const clone = value => { try { return JSON.parse(JSON.stringify(value)); } catch (_) { return null; } };
  const esc = value => txt(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = value => txt(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'model';
  const fmt = (v, n = 4) => (Math.abs(Number(v)) < 1e-10 ? 0 : Number(v)).toFixed(n);
  const dispatch = (name, detail) => { try { root.dispatchEvent(new root.CustomEvent(name, { detail })); } catch (_) {} };

  function point3(p) {
    if (!Array.isArray(p) || p.length < 3) return null;
    const out = [Number(p[0]), Number(p[1]), Number(p[2])];
    return out.every(Number.isFinite) && out.every(v => Math.abs(v) <= MAX_COORD) ? out : null;
  }
  function point2(p, z) {
    if (!Array.isArray(p) || p.length < 2 || !finite(p[0]) || !finite(p[1]) || !finite(z)) return null;
    const out = [Number(p[0]), Number(p[1]), Number(z)];
    return out.every(v => Math.abs(v) <= MAX_COORD) ? out : null;
  }
  function distance(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  function addLine(target, category, a, b, meta) {
    const p = point3(a), q = point3(b);
    if (!p || !q || distance(p, q) < 1e-7) return false;
    if (!ALLOWED_CATEGORIES.has(category)) return false;
    target.push({ category, a: p, b: q, componentId: txt(meta && meta.componentId), label: txt(meta && meta.label), source: txt(meta && meta.source), classification: txt(meta && meta.classification) });
    return true;
  }
  function getActiveDesign() {
    // The live renderer prioritizes a staged composition preview before a committed catalog selection.
    // Use that same precedence when building the canonical snapshot, otherwise DXF and monitor revisions diverge.
    if (root && root.TERRAVEX_DESIGN_PREVIEW) return root.TERRAVEX_DESIGN_PREVIEW;
    if (root && root.TERRAVEX_ACTIVE_CATALOG_DESIGN) return root.TERRAVEX_ACTIVE_CATALOG_DESIGN;
    for (const key of ['TERRAVEX_DESIGN_CATALOG_V67','TERRAVEX_DESIGN_CATALOG_V66','TERRAVEX_DESIGN_CATALOG_V61']) {
      try { const selected = root && root[key] && root[key].getSelected ? root[key].getSelected() : null; if (selected) return selected; } catch (_) {}
    }
    // v137's footprint/concept coordinator explicitly renders this known base record
    // when no catalogue composition is selected. Reconstruct only that fixed, public
    // base identity; never infer an arbitrary selected catalogue design from its ID.
    try {
      const monitor = root && root.TERRAVEX_LIVE_3D_MONITOR;
      const selectedId = monitor && monitor.getStatus ? monitor.getStatus().selectedDesignId : null;
      if (selectedId === 'tvx-section01-base-massing') return { id:'tvx-section01-base-massing', name:'SECTION 01 BASE MASSING', group:'building', category:'Base project massing' };
    } catch (_) {}
    return null;
  }
  function getContext(modelOverride) {
    const studio = root && root.TERRAVEX_ENGINEERING_STUDIO;
    const monitor = root && root.TERRAVEX_LIVE_3D_MONITOR;
    let model = modelOverride || null, canonical = null, view = null, errors = [];
    try { if (!model) model = studio && studio.getLatest ? studio.getLatest() : null; } catch (e) { errors.push('CURRENT_MODEL_READ_FAILED: ' + txt(e.message || e)); }
    try { if (studio && typeof studio.getUnifiedProjectModel === 'function' && model) canonical = studio.getUnifiedProjectModel(model, getActiveDesign()); } catch (e) { errors.push('CANONICAL_MODEL_BUILD_FAILED: ' + txt(e.message || e)); }
    try { view = monitor && monitor.getViewGeometry ? monitor.getViewGeometry() : null; } catch (e) { errors.push('LIVE_MONITOR_READ_FAILED: ' + txt(e.message || e)); }
    const revision = canonical && canonical.revision || model && (model.modelRevision || model.geometrySignature) || null;
    const viewRevision = view && (view.unifiedModelRevision || null);
    const validCanonical = !!(canonical && canonical.valid === true && canonical.geometry && canonical.layout);
    const viewMatches = !!(revision && viewRevision && String(revision) === String(viewRevision));
    return { studio, monitor, model, canonical, view, revision: revision ? String(revision) : null, viewRevision: viewRevision ? String(viewRevision) : null, validCanonical, viewMatches, errors };
  }
  function collectRoomLines(ctx, lines, statuses) {
    const v = ctx.view || {}, floors = Array.isArray(v.roomGeometryFloors) ? v.roomGeometryFloors : [];
    let rooms = 0, partitions = 0;
    if (!v.roomGeometryAvailable || !floors.length) {
      statuses.architecture = { status: 'SOURCE GEOMETRY UNAVAILABLE', classification: 'NOT GENERATED', reason: v.roomGeometryStatus || 'No current room/partition geometry was returned by the live 3D model.' };
      return;
    }
    if (v.plotGeometrySpecified === false) {
      statuses.architecture = { status: 'BLOCKED · PROXY GEOMETRY', classification: 'NOT GENERATED', reason: 'The project has no declared plot/footprint geometry. Internal neutral proxy geometry is not exported as field geometry.' };
      return;
    }
    floors.forEach((floor, fi) => {
      const segs = Array.isArray(floor.segments) ? floor.segments : [];
      rooms += Array.isArray(floor.rooms) ? floor.rooms.length : 0;
      segs.forEach((seg, si) => {
        const a = seg.a, b = seg.b, z0 = Number(seg.baseZ), z1 = Number(seg.topZ);
        if (!Array.isArray(a) || !Array.isArray(b) || !finite(z0) || !finite(z1) || z1 <= z0) return;
        const a0 = point2(a, z0), b0 = point2(b, z0), a1 = point2(a, z1), b1 = point2(b, z1);
        if (!a0 || !b0 || !a1 || !b1) return;
        const meta = { componentId: 'ROOM-PARTITION-L' + String(floor.floorIndex ?? fi) + '-' + String(si + 1), label: 'Room partition centreline', source: 'Live 3D room geometry / v129 + Section 01 model', classification: 'SCHEMATIC CENTRELINE · NOT WALL FACE / CONSTRUCTION SET-OUT' };
        if (addLine(lines, 'ARCHITECTURAL_ROOM', a0, b0, meta)) partitions++;
        addLine(lines, 'ARCHITECTURAL_ROOM', a1, b1, meta);
        addLine(lines, 'ARCHITECTURAL_ROOM', a0, a1, meta);
        addLine(lines, 'ARCHITECTURAL_ROOM', b0, b1, meta);
      });
    });
    statuses.architecture = partitions ? { status: 'GENERATED · SCHEMATIC CENTRELINES', classification: 'SCHEMATIC / ENGINEER REVIEW REQUIRED', rooms, partitions, floorCount: floors.length, reason: 'Actual current room/partition coordinate records were received. Wall faces, openings and wall construction thickness are not inferred from centreline data.' } : { status: 'NO VALID PARTITION SEGMENTS', classification: 'INPUT / SOURCE REVIEW REQUIRED', rooms, partitions: 0, reason: 'Room records exist, but no valid 3D partition segments were returned.' };
  }
  function collectGridLines(ctx, lines, statuses) {
    const v = ctx.view || {}, layout = ctx.canonical && ctx.canonical.layout;
    const grid = layout && Array.isArray(layout.gridLines) ? layout.gridLines : [];
    if (!ctx.validCanonical || !ctx.viewMatches) {
      statuses.grid = { status: 'BLOCKED · MODEL REVISION NOT VERIFIED', classification: 'NOT GENERATED', reason: 'A valid canonical model and matching Live 3D revision are required.' };
      return;
    }
    if (v.plotGeometrySpecified === false) {
      statuses.grid = { status: 'BLOCKED · NO SITE GEOMETRY', classification: 'NOT GENERATED', reason: 'No declared plot geometry; a visual proxy cannot be issued as a grid setting-out drawing.' };
      return;
    }
    if (!grid.length) {
      statuses.grid = { status: 'SOURCE GRID UNAVAILABLE', classification: 'NOT GENERATED', reason: 'The canonical plan layout did not return grid-line coordinates.' };
      return;
    }
    const levels = Array.isArray(ctx.canonical.levels) && ctx.canonical.levels.length ? ctx.canonical.levels.map(x => Number(x.elevationM)).filter(Number.isFinite) : [0];
    let count = 0;
    grid.forEach((pair, gi) => {
      if (!Array.isArray(pair) || pair.length < 2) return;
      const a = pair[0], b = pair[1];
      levels.forEach(z => {
        const p = point2(a, z), q = point2(b, z);
        if (p && q && addLine(lines, 'GRID_REFERENCE', p, q, { componentId: 'GRID-REF-' + (gi + 1) + '-Z' + fmt(z, 3), label: 'Canonical plan grid reference', source: 'TERRAVEX_ENGINEERING_STUDIO.getUnifiedProjectModel().layout.gridLines', classification: 'MODEL GRID REFERENCE · NOT SURVEY CONTROL / NOT COLUMN SET-OUT' })) count++;
      });
    });
    statuses.grid = count ? { status: 'GENERATED · MODEL GRID REFERENCES', classification: 'COORDINATION REFERENCE ONLY', lineCount: count, levelCount: levels.length, reason: 'Grid lines are copied from the current canonical parametric plan. They are not survey control points or a legal site setting-out network.' } : { status: 'NO VALID GRID LINES', classification: 'NOT GENERATED', reason: 'No finite, non-zero canonical grid segments were available.' };
  }
  function collectRegisteredProviders(ctx, lines, statuses) {
    const result = [];
    for (const [id, provider] of state.providers.entries()) {
      try {
        const payload = provider({ model: ctx.model, canonical: ctx.canonical, view: ctx.view, modelRevision: ctx.revision });
        if (!payload || payload.modelRevision == null || String(payload.modelRevision) !== String(ctx.revision)) throw new Error('Provider revision does not match the current canonical model revision.');
        if (payload.units !== 'm' || payload.coordinateSystem !== 'PROJECT_LOCAL_XY_METRES') throw new Error('Provider must explicitly declare units="m" and coordinateSystem="PROJECT_LOCAL_XY_METRES".');
        const features = Array.isArray(payload.components) ? payload.components : [];
        if (features.length > 5000) throw new Error('Provider component count exceeds the 5,000 component safety limit.');
        const providerLines = [];
        features.forEach((feature, fi) => {
          const category = String(feature && feature.category || 'OTHER').toUpperCase();
          if (!ALLOWED_CATEGORIES.has(category) || ['ARCHITECTURAL_ROOM', 'GRID_REFERENCE'].includes(category)) throw new Error('Provider returned an unsupported or reserved category.');
          const segs = feature && Array.isArray(feature.segments) ? feature.segments : [];
          if (segs.length > MAX_DXF_SEGMENTS || lines.length + providerLines.length + segs.length > MAX_DXF_SEGMENTS) throw new Error('Provider geometry exceeds the safe DXF segment limit.');
          segs.forEach((seg, si) => {
            if (!Array.isArray(seg) || seg.length !== 2) throw new Error('Provider returned a malformed segment at component ' + (fi + 1) + '.');
            if (!addLine(providerLines, category, seg[0], seg[1], { componentId: feature.id || id + '-' + (fi + 1) + '-' + (si + 1), label: feature.label || feature.name || id, source: id, classification: feature.classification || 'SOURCE-MODULE GEOMETRY · REVIEW STATUS RETAINED' })) throw new Error('Provider returned a non-finite, out-of-range or zero-length segment at component ' + (fi + 1) + '.');
          });
        });
        lines.push(...providerLines);
        const categoryCounts = {};
        providerLines.forEach(line => { categoryCounts[line.category] = (categoryCounts[line.category] || 0) + 1; });
        result.push({ id, status: providerLines.length ? 'GENERATED · SOURCE PROVIDER' : 'NO GEOMETRY RETURNED', componentCount: features.length, segmentCount: providerLines.length, categoryCounts, classification: payload.classification || 'ENGINEER REVIEW REQUIRED', surveyControl: payload.surveyControl ? clone(payload.surveyControl) : null });
      } catch (e) { result.push({ id, status: 'REJECTED · PROVIDER VALIDATION', reason: txt(e.message || e) }); }
    }
    statuses.providers = result;
  }
  function baseDisciplineStatuses(ctx, statuses) {
    const rebar = root && root.TERRAVEX_REINFORCEMENT_STUDIO;
    let rebarStatus = null;
    try { rebarStatus = rebar && rebar.status ? rebar.status() : null; } catch (_) {}
    const providerLines = category => (statuses.providers || []).reduce((sum, item) => sum + Number(item && item.categoryCounts && item.categoryCounts[category] || 0), 0);
    const provided = (category, fallback, extra) => {
      const count = providerLines(category);
      if (!count) return fallback;
      const record = (statuses.providers || []).find(item => item && item.categoryCounts && item.categoryCounts[category]);
      return Object.assign({ status: 'GENERATED · SOURCE PROVIDER', classification: record && record.classification || 'ENGINEER REVIEW REQUIRED', segmentCount: count, reason: 'Revision-matched project-world geometry was received from a registered source module. Review the provider source and engineering approval status before field use.' }, extra || {});
    };
    statuses.structural = provided('STRUCTURAL', { status: '3D WORLD PROVIDER REQUIRED', classification: 'NOT INTEGRATED INTO LIVE BUILDING COORDINATES', reason: 'The current V92 solver is a 2D frame analysis reference. It is not automatically positioned in the Section 01 3D building coordinate system.' });
    statuses.reinforcement = provided('REINFORCEMENT', rebarStatus && rebarStatus.detailAvailable ? { status: 'MEMBER CAD AVAILABLE · GLOBAL PLACEMENT NOT VERIFIED', classification: 'SEPARATE MEMBER DETAIL / NOT AUTOMATICALLY PLACED IN BUILDING', reason: 'The reinforcement module returns a member-specific detail; a validated project-world member transform is required before placement in the building monitor.' } : { status: 'SOURCE MEMBER DETAIL UNAVAILABLE', classification: 'NOT GENERATED', reason: 'No current reinforcement member package was returned.' });
    statuses.foundation = provided('FOUNDATION', { status: '3D WORLD PROVIDER REQUIRED', classification: 'NOT GENERATED', reason: 'No current, revision-matched foundation component geometry with project-world placement was exposed to this adapter.' });
    statuses.mep = provided('MEP', { status: '3D WORLD PROVIDER REQUIRED', classification: 'NOT GENERATED', reason: 'No current, revision-matched MEP route/equipment geometry provider was registered.' });
    statuses.fire = provided('FIRE', { status: '3D WORLD PROVIDER REQUIRED', classification: 'NOT GENERATED', reason: 'No current, revision-matched fire-protection geometry provider was registered.' });
    statuses.geotechnical = provided('GEOTECHNICAL', { status: 'INPUT / MODEL DATA REQUIRED', classification: 'NOT GENERATED', reason: 'Soil/borehole information is not 3D construction geometry unless a validated ground model is supplied.' });
    if (providerLines('SURVEY')) {
      const surveyRecord = (statuses.providers || []).find(item => item && item.categoryCounts && item.categoryCounts.SURVEY);
      statuses.survey = { status: 'GENERATED · SURVEY SOURCE GEOMETRY', classification: 'SURVEY CONTROL / PROFESSIONAL VERIFICATION REQUIRED', segmentCount: providerLines('SURVEY'), reason: 'Survey-category geometry is linked to the current model. A source classification or drawing does not independently prove the CRS, datum, benchmark or licensed survey control.' };
      if (surveyRecord && surveyRecord.surveyControl) statuses.survey.surveyControlMetadata = surveyRecord.surveyControl;
    } else {
      statuses.survey = { status: ctx.view && ctx.view.plotGeometrySpecified === false ? 'BLOCKED · NO SITE GEOMETRY' : 'SURVEY CONTROL NOT PROVIDED', classification: 'NO LEGAL SET-OUT', reason: 'Canonical local XY references are not survey datum, CRS, benchmark or verified site control.' };
    }
  }
  function buildCapture(modelOverride) {
    const ctx = getContext(modelOverride), lines = [], statuses = {};
    const blockers = [...ctx.errors], warnings = [];
    if (!ctx.model) blockers.push('No current Section 01 calculation is available.');
    if (!ctx.view) blockers.push('The existing 03 / LIVE 3D CONCEPT MASSING monitor has no current geometry.');
    if (!ctx.validCanonical) blockers.push('The canonical unified project model is absent or invalid.');
    if (ctx.view && !ctx.viewMatches) blockers.push('Live 3D revision does not match the canonical engineering model revision.');
    if (ctx.view && ctx.view.plotGeometrySpecified === false) warnings.push('Plot/footprint geometry is NONE; no site setting-out or model-grid field geometry is generated from the internal visual proxy.');
    if (ctx.validCanonical && ctx.viewMatches) {
      collectRoomLines(ctx, lines, statuses);
      collectGridLines(ctx, lines, statuses);
      collectRegisteredProviders(ctx, lines, statuses);
    } else {
      statuses.architecture = { status: 'BLOCKED · CURRENT MODEL LINK REQUIRED', classification: 'NOT GENERATED', reason: 'Room overlay is not exported from a stale or invalid model revision.' };
      statuses.grid = { status: 'BLOCKED · CURRENT MODEL LINK REQUIRED', classification: 'NOT GENERATED', reason: 'Grid overlay is not exported from a stale or invalid model revision.' };
      statuses.providers = [];
    }
    baseDisciplineStatuses(ctx, statuses);
    const byCategory = {};
    lines.forEach(line => { byCategory[line.category] = (byCategory[line.category] || 0) + 1; });
    if (lines.length > MAX_DXF_SEGMENTS) {
      blockers.push('Live engineering overlay exceeds the safe DXF limit of ' + MAX_DXF_SEGMENTS + ' segments; no truncated master overlay is issued.');
    }
    const drawingEligible = !!(ctx.validCanonical && ctx.view && ctx.viewMatches && blockers.length === 0 && lines.length > 0);
    return {
      schema: 'terravex.live-engineering-model-sync.v160', version: VERSION, capturedAt: new Date().toISOString(),
      projectId: ctx.canonical && ctx.canonical.project && ctx.canonical.project.id || ctx.model && ctx.model.projectId || null,
      modelRevision: ctx.revision, viewRevision: ctx.viewRevision, drawingEligible,
      classification: drawingEligible ? 'SOURCE-LINKED COORDINATION OVERLAY · NOT CONSTRUCTION APPROVAL' : 'PARTIAL / BLOCKED · SEE GAPS',
      sourceBasis: ctx.canonical && ctx.canonical.sourceBasis || null,
      units: 'm', statuses, byCategory, lines, blockers, warnings,
      stats: { lineCount: lines.length, categoryCount: Object.keys(byCategory).length, monitorSafeLimit: MAX_MONITOR_SEGMENTS, dxfSafeLimit: MAX_DXF_SEGMENTS, monitorSegmentsApplied: 0, monitorTruncated: false },
      limitations: [
        'Room geometry is exported as model-returned partition centrelines at its supplied base/top elevations; it is not a wall-face or approved wall-construction detail.',
        'Plan grid references are source-derived model coordination lines, not survey control or legal setting-out points.',
        'Structural V92 is a 2D frame reference; reinforcement is member-local unless a valid project-world placement is supplied.',
        'Foundation, MEP, fire and geotechnical geometry is not fabricated when a current world-coordinate source provider is absent.',
        'The overlay is for concept/coordination and professional review, not an IFC or approved-for-construction issue.'
      ]
    };
  }
  function toLineBuffer(lines) {
    const out = new Float32Array(lines.length * 14);
    let i = 0;
    lines.forEach(line => {
      const c = COLORS[line.category] || COLORS.OTHER, a = line.a, b = line.b;
      out[i++] = a[0]; out[i++] = a[1]; out[i++] = a[2]; out[i++] = c[0]; out[i++] = c[1]; out[i++] = c[2]; out[i++] = c[3];
      out[i++] = b[0]; out[i++] = b[1]; out[i++] = b[2]; out[i++] = c[0]; out[i++] = c[1]; out[i++] = c[2]; out[i++] = c[3];
    });
    return out;
  }
  function monitorLines(capture) {
    if (!capture || !capture.drawingEligible) return [];
    return capture.lines.filter(line => {
      if (line.category === 'ARCHITECTURAL_ROOM') return state.visibility.ARCHITECTURAL_ROOM;
      if (line.category === 'GRID_REFERENCE') return state.visibility.GRID_REFERENCE;
      return state.visibility.PROVIDER;
    });
  }
  function mergeAndApplyEngineeringLines(lines, snapshot) {
    const available = Math.max(0, MAX_MONITOR_SEGMENTS - Math.floor(state.v149Lines.length / 14));
    const limited = lines.slice(0, available);
    state.engineeringLines = toLineBuffer(limited);
    const field = state.v149Lines, engineering = state.engineeringLines;
    const merged = new Float32Array(field.length + engineering.length);
    merged.set(field, 0); merged.set(engineering, field.length);
    const meta = Object.assign({}, state.v149Snapshot || {}, {
      version: 'v160.0.0-merged-live-engineering-overlay',
      inputFingerprint: snapshot && snapshot.modelRevision || state.v149Snapshot && state.v149Snapshot.inputFingerprint || null,
      allFieldCount: state.v149Snapshot && state.v149Snapshot.allFieldCount || 0,
      enteredFieldCount: state.v149Snapshot && state.v149Snapshot.enteredFieldCount || 0,
      spatialPlotting: state.v149Snapshot && state.v149Snapshot.spatialPlotting || undefined,
      liveEngineeringModelRevision: snapshot && snapshot.modelRevision || null,
      liveEngineeringSegmentCount: limited.length,
      liveEngineeringTruncated: limited.length < lines.length,
      liveEngineeringCategories: snapshot && snapshot.byCategory || {}
    });
    if (state.monitor && state.originalSetter) {
      try { state.originalSetter(meta, merged); } catch (e) { state.lastError = 'Monitor overlay apply failed: ' + txt(e.message || e); }
    }
    return { appliedSegments: limited.length, truncated: limited.length < lines.length, preservedFieldMarkers: field.length / 14 };
  }
  function installSetterBridge(monitor) {
    if (!monitor || typeof monitor.setFieldDesignOverlay !== 'function' || state.setterWrapped) return;
    state.monitor = monitor;
    state.originalSetter = monitor.setFieldDesignOverlay.bind(monitor);
    monitor.setFieldDesignOverlay = function (snapshot, lineVertices) {
      const lines = lineVertices instanceof Float32Array ? new Float32Array(lineVertices) : new Float32Array(lineVertices || []);
      if (lines.length % 14 !== 0 || !Array.from(lines).every(Number.isFinite)) throw new Error('v160 overlay bridge rejected malformed 3D line buffers.');
      const version = txt(snapshot && snapshot.version);
      if (version.startsWith('v160')) {
        state.engineeringLines = lines;
        state.lastAppliedRevision = snapshot && snapshot.modelRevision || null;
      } else {
        state.v149Snapshot = snapshot || null;
        state.v149Lines = lines;
      }
      const engineering = state.engineeringLines.length ? state.engineeringLines : new Float32Array(0);
      const field = state.v149Lines;
      const maxFloatCount = MAX_MONITOR_SEGMENTS * 14;
      const remaining = Math.max(0, maxFloatCount - field.length);
      const merged = new Float32Array(field.length + Math.min(engineering.length, remaining));
      merged.set(field, 0); merged.set(engineering.subarray(0, remaining), field.length);
      const meta = Object.assign({}, state.v149Snapshot || {}, {
        version: 'v160.0.0-merged-live-engineering-overlay',
        inputFingerprint: snapshot && version.startsWith('v160') ? snapshot.modelRevision : state.v149Snapshot && state.v149Snapshot.inputFingerprint || null,
        allFieldCount: state.v149Snapshot && state.v149Snapshot.allFieldCount || 0,
        enteredFieldCount: state.v149Snapshot && state.v149Snapshot.enteredFieldCount || 0,
        spatialPlotting: state.v149Snapshot && state.v149Snapshot.spatialPlotting || undefined,
        liveEngineeringSegmentCount: Math.floor((merged.length - field.length) / 14),
        liveEngineeringTruncated: merged.length - field.length < engineering.length
      });
      return state.originalSetter(meta, merged);
    };
    state.setterWrapped = true;
  }
  function mountStyles(doc) {
    if ($('tvxV160LiveEngineeringStyles')) return;
    const style = doc.createElement('style'); style.id = 'tvxV160LiveEngineeringStyles';
    style.textContent = `
      .tvx-v160-live-sync{margin:12px 0 0;padding:12px;border:1px solid rgba(89,183,210,.28);border-radius:12px;background:rgba(4,20,34,.72);color:#d9eef4;font:12px/1.5 system-ui,sans-serif}
      .tvx-v160-live-sync summary{display:flex;gap:10px;align-items:center;justify-content:space-between;cursor:pointer;font-weight:800;letter-spacing:.04em}
      .tvx-v160-live-sync .tvx-v160-pill{border:1px solid rgba(89,183,210,.3);border-radius:999px;padding:2px 8px;color:#9edbe8;font-size:10px}
      .tvx-v160-live-sync .tvx-v160-controls{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0}
      .tvx-v160-live-sync label{display:inline-flex;gap:6px;align-items:center;color:#c7e1e8}
      .tvx-v160-live-sync input{accent-color:#36bfd0}
      .tvx-v160-live-sync .tvx-v160-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:10px 0}
      .tvx-v160-live-sync .tvx-v160-item{padding:8px;border:1px solid rgba(89,183,210,.18);border-radius:8px;background:rgba(255,255,255,.025)}
      .tvx-v160-live-sync .tvx-v160-item b{display:block;color:#e5f8fb;margin-bottom:2px}
      .tvx-v160-live-sync .tvx-v160-item small{color:#9fc4d2;display:block}
      .tvx-v160-live-sync .tvx-v160-note{color:#a9c9d2;font-size:11px;margin:8px 0 0}
      .tvx-v160-live-sync .tvx-v160-action{border:1px solid rgba(89,183,210,.38);border-radius:7px;padding:6px 10px;background:#12364a;color:#e7f7fb;cursor:pointer}
      .tvx-v160-live-sync .tvx-v160-action:hover{background:#1a4a61}
      .tvx-v160-live-sync table{width:100%;border-collapse:collapse;margin-top:8px;font-size:11px}
      .tvx-v160-live-sync td,.tvx-v160-live-sync th{padding:6px;border-bottom:1px solid rgba(89,183,210,.16);text-align:left;vertical-align:top}
      .tvx-v160-live-sync th{color:#9edbe8}
    `;
    doc.head.appendChild(style);
  }
  function renderUi(capture) {
    const host = $('tvxV160LiveEngineeringBody'), badge = $('tvxV160LiveEngineeringBadge');
    if (!host || !badge) return;
    const c = capture || state.lastCapture;
    if (!c) { badge.textContent = 'WAITING FOR MODEL'; host.textContent = 'Generate the current Section 01 design to link engineering geometry.'; return; }
    const status = !c.viewRevision ? 'WAITING FOR LIVE 3D' : !c.drawingEligible ? 'PARTIAL / BLOCKED' : c.warnings.length ? 'PASS WITH LIMITATIONS' : 'SYNCED';
    badge.textContent = status;
    const rows = Object.entries(c.statuses || {}).filter(([k]) => k !== 'providers').map(([key, val]) => `<div class="tvx-v160-item"><b>${esc(key.replace(/([A-Z])/g, ' $1').toUpperCase())}</b><small>${esc(val.status || 'NOT AVAILABLE')}</small><small>${esc(val.reason || val.classification || '')}</small></div>`);
    (c.statuses.providers || []).forEach(p => rows.push(`<div class="tvx-v160-item"><b>${esc(p.id)}</b><small>${esc(p.status)}</small><small>${esc(p.reason || (p.segmentCount || 0) + ' source segments')}</small></div>`));
    const view = c.view || {};
    const selected = view.selection || (state.monitor && state.monitor.getSelection ? state.monitor.getSelection() : null);
    const selectedText = selected ? JSON.stringify(selected, null, 2) : 'No component selected in the live monitor.';
    host.innerHTML = `<div class="tvx-v160-controls">
      <label><input type="checkbox" id="tvxV160ShowRooms" ${state.visibility.ARCHITECTURAL_ROOM ? 'checked' : ''}> Room partition centrelines</label>
      <label><input type="checkbox" id="tvxV160ShowGrid" ${state.visibility.GRID_REFERENCE ? 'checked' : ''}> Model grid references</label>
      <label><input type="checkbox" id="tvxV160ShowProviders" ${state.visibility.PROVIDER ? 'checked' : ''}> Registered source geometry</label>
      <button type="button" class="tvx-v160-action" id="tvxV160Refresh">Refresh engineering overlay</button>
    </div>
    <div class="tvx-v160-grid">${rows.join('')}</div>
    <div><b>Source / revision</b><div class="tvx-v160-note">Canonical: ${esc(c.modelRevision || 'UNAVAILABLE')} · Live monitor: ${esc(c.viewRevision || 'UNAVAILABLE')} · Units: metres · Lines: ${c.stats.lineCount} · Monitor overlay: ${c.stats.monitorSegmentsApplied || 0}${c.stats.monitorTruncated ? ' (LIMITED)' : ''}</div></div>
    <details style="margin-top:8px"><summary>Selected 3D component / source data</summary><pre style="white-space:pre-wrap;max-height:180px;overflow:auto;color:#b7d5de">${esc(selectedText)}</pre></details>
    ${c.blockers.length ? `<p class="tvx-v160-note"><b>Blockers:</b> ${esc(c.blockers.join(' | '))}</p>` : ''}
    ${c.warnings.length ? `<p class="tvx-v160-note"><b>Limitations:</b> ${esc(c.warnings.join(' | '))}</p>` : ''}
    <p class="tvx-v160-note">Room lines are schematic partition centrelines. Grid lines are model references, not surveyed control. Structural / reinforcement / foundation / MEP / fire / geotechnical / survey-category overlays require a revision-matched provider with global project-local coordinates. Survey geometry still does not establish a verified CRS, datum or legal setting-out control.</p>`;
    $('tvxV160ShowRooms')?.addEventListener('change', e => { state.visibility.ARCHITECTURAL_ROOM = !!e.target.checked; refreshNow(); });
    $('tvxV160ShowGrid')?.addEventListener('change', e => { state.visibility.GRID_REFERENCE = !!e.target.checked; refreshNow(); });
    $('tvxV160ShowProviders')?.addEventListener('change', e => { state.visibility.PROVIDER = !!e.target.checked; refreshNow(); });
    $('tvxV160Refresh')?.addEventListener('click', () => refreshNow());
  }
  function mountUi(doc) {
    const stage = $('engThreeModelStage');
    if (!stage) return false;
    const card = stage.closest('.eng-visual-card') || stage.parentElement;
    if (!card) return false;
    mountStyles(doc);
    let panel = $('tvxV160LiveEngineeringSync');
    if (!panel) {
      panel = doc.createElement('details'); panel.id = 'tvxV160LiveEngineeringSync'; panel.className = 'tvx-v160-live-sync'; panel.open = true;
      panel.innerHTML = '<summary><span>LIVE ENGINEERING DETAIL · 3D MODEL ↔ MASTER DXF</span><b class="tvx-v160-pill" id="tvxV160LiveEngineeringBadge">WAITING FOR MODEL</b></summary><div id="tvxV160LiveEngineeringBody">Waiting for the current model…</div>';
      const existing = $('tvxV148MonitorDetailRegister');
      if (existing && existing.parentElement === card) existing.insertAdjacentElement('afterend', panel);
      else stage.insertAdjacentElement('afterend', panel);
    }
    return true;
  }
  function scheduleRefresh() {
    if (state.refreshPending) return;
    state.refreshPending = true;
    const run = () => { state.refreshPending = false; try { refreshNow(); } catch (e) { state.lastError = txt(e.message || e); } };
    if (root && typeof root.requestAnimationFrame === 'function') root.requestAnimationFrame(run); else root.setTimeout(run, 50);
  }
  function refreshNow(modelOverride) {
    const capture = buildCapture(modelOverride);
    state.lastCapture = capture;
    const filtered = monitorLines(capture);
    const apply = mergeAndApplyEngineeringLines(filtered, capture);
    capture.stats.monitorSegmentsApplied = apply.appliedSegments;
    capture.stats.monitorTruncated = apply.truncated;
    state.lastAppliedRevision = capture.modelRevision;
    renderUi(capture);
    const emitKey = [capture.modelRevision, capture.viewRevision, capture.stats.lineCount, apply.appliedSegments, capture.blockers.length].join('|');
    if (emitKey !== state.lastEmitKey) {
      state.lastEmitKey = emitKey;
      dispatch('terravex:live-engineering-sync-updated', { version: VERSION, modelRevision: capture.modelRevision, viewRevision: capture.viewRevision, lineCount: capture.stats.lineCount, monitorSegments: apply.appliedSegments, status: capture.drawingEligible ? 'SOURCE-LINKED COORDINATION' : 'PARTIAL / BLOCKED' });
    }
    return clone(capture);
  }
  function dxfText(layer, x, y, z, height, value) {
    return `0\nTEXT\n8\n${layer}\n7\nSTANDARD_TXT\n10\n${fmt(x)}\n20\n${fmt(y)}\n30\n${fmt(z)}\n40\n${fmt(height)}\n1\n${txt(value).replace(/[\r\n<>]/g, ' ').slice(0, 160)}\n`;
  }
  function dxfLine(layer, a, b) {
    return `0\nLINE\n8\n${layer}\n10\n${fmt(a[0])}\n20\n${fmt(a[1])}\n30\n${fmt(a[2])}\n11\n${fmt(b[0])}\n21\n${fmt(b[1])}\n31\n${fmt(b[2])}\n`;
  }
  function buildDxf(capture) {
    const c = capture || buildCapture();
    if (!c.drawingEligible) throw new Error('Live engineering overlay export blocked: ' + (c.blockers || []).join(' | '));
    if (c.lines.length > MAX_DXF_SEGMENTS) throw new Error('Live engineering overlay exceeds the safe DXF segment limit.');
    const layerRows = [
      ['0', 7], ['TVX_ROOM_CENTRELINE', 4], ['TVX_MODEL_GRID_REF', 2], ['TVX_STRUCTURAL_PROVIDER', 30],
      ['TVX_FOUNDATION_PROVIDER', 8], ['TVX_REBAR_PROVIDER', 6], ['TVX_MEP_PROVIDER', 3], ['TVX_FIRE_PROVIDER', 1],
      ['TVX_GEOTECHNICAL_PROVIDER', 33], ['TVX_SURVEY_PROVIDER', 140], ['TVX_OTHER_PROVIDER', 7], ['TVX_SYNC_NOTES', 7]
    ];
    let entities = '';
    c.lines.forEach(line => {
      const layer = line.category === 'ARCHITECTURAL_ROOM' ? 'TVX_ROOM_CENTRELINE' : line.category === 'GRID_REFERENCE' ? 'TVX_MODEL_GRID_REF' : line.category === 'STRUCTURAL' ? 'TVX_STRUCTURAL_PROVIDER' : line.category === 'FOUNDATION' ? 'TVX_FOUNDATION_PROVIDER' : line.category === 'REINFORCEMENT' ? 'TVX_REBAR_PROVIDER' : line.category === 'MEP' ? 'TVX_MEP_PROVIDER' : line.category === 'FIRE' ? 'TVX_FIRE_PROVIDER' : line.category === 'GEOTECHNICAL' ? 'TVX_GEOTECHNICAL_PROVIDER' : line.category === 'SURVEY' ? 'TVX_SURVEY_PROVIDER' : 'TVX_OTHER_PROVIDER';
      entities += dxfLine(layer, line.a, line.b);
    });
    const view = getContext().view || {}, bounds = c.lines.length ? c.lines.reduce((b, x) => ({ minX: Math.min(b.minX, x.a[0], x.b[0]), minY: Math.min(b.minY, x.a[1], x.b[1]), maxX: Math.max(b.maxX, x.a[0], x.b[0]), maxY: Math.max(b.maxY, x.a[1], x.b[1]), minZ: Math.min(b.minZ, x.a[2], x.b[2]), maxZ: Math.max(b.maxZ, x.a[2], x.b[2]) }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity }) : null;
    if (bounds) {
      const span = Math.max(1, bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
      entities += dxfText('TVX_SYNC_NOTES', bounds.minX, bounds.maxY + span * 0.035, bounds.minZ, Math.max(.12, Math.min(.5, span * .008)), 'TERRAVEX v160 LIVE ENGINEERING OVERLAY · MODEL REV ' + clean(c.modelRevision));
      Object.entries(c.statuses).forEach(([key, val], i) => {
        if (i < 12) entities += dxfText('TVX_SYNC_NOTES', bounds.minX, bounds.maxY + span * (0.02 - (i + 1) * .014), bounds.minZ, Math.max(.08, Math.min(.24, span * .004)), key.toUpperCase() + ' · ' + txt(val.status || 'NOT AVAILABLE'));
      });
    }
    const header = '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n6\n9\n$MEASUREMENT\n70\n1\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n4\n0\nENDSEC\n';
    let tables = '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n' + layerRows.length + '\n';
    layerRows.forEach(([name, color]) => { tables += '0\nLAYER\n2\n' + name + '\n70\n0\n62\n' + color + '\n6\nCONTINUOUS\n'; });
    tables += '0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD_TXT\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    return header + tables + '0\nSECTION\n2\nENTITIES\n' + entities + '0\nENDSEC\n0\nEOF\n';
  }
  function captureForExport(modelOverride) {
    // Re-apply the exact export revision to the existing 3D monitor before issuing CAD.
    // This prevents the Master DXF and live viewport from drifting between the last UI event and download.
    const capture = refreshNow(modelOverride);
    const exported = Object.assign({}, capture, { dxf: null });
    if (capture.drawingEligible) exported.dxf = buildDxf(capture);
    return exported;
  }
  function registerProvider(id, provider) {
    const key = clean(id).replace(/-/g, '_');
    if (typeof provider !== 'function') throw new TypeError('A geometry provider must be a function.');
    state.providers.set(key, provider);
    scheduleRefresh();
    return { id: key, registered: true };
  }
  function unregisterProvider(id) { const key = clean(id).replace(/-/g, '_'); const removed = state.providers.delete(key); scheduleRefresh(); return removed; }
  function getStatus() {
    const c = state.lastCapture;
    return { version: VERSION, mounted: state.mounted, setterWrapped: state.setterWrapped, modelRevision: c && c.modelRevision || null, viewRevision: c && c.viewRevision || null, synced: !!(c && c.drawingEligible), lineCount: c && c.stats.lineCount || 0, monitorSegmentsApplied: c && c.stats.monitorSegmentsApplied || 0, monitorTruncated: !!(c && c.stats.monitorTruncated), blockers: c && c.blockers || [], statuses: c && c.statuses || {}, lastError: state.lastError };
  }
  function mount(win) {
    if (!win || !win.document || state.mounted) return api;
    state.mounted = true;
    const monitor = win.TERRAVEX_LIVE_3D_MONITOR;
    if (monitor) installSetterBridge(monitor);
    mountUi(win.document);
    const events = ['tvx:live3d-ready', 'tvx:live3d-selection', 'terravex:design-catalog-selected', 'terravex:reinforcement-package-updated', 'terravex:engineering-audit-updated', 'terravex:engineering-workflow-updated', 'terravex:engineering-solver-job-updated', 'terravex:engineering-job-completed', 'terravex:floor-coordination-updated', 'terravex:footprint-selection-applied', 'terravex:field-design-snapshot-updated'];
    events.forEach(name => { const fn = () => { if (name === 'tvx:live3d-ready') { state.monitor = win.TERRAVEX_LIVE_3D_MONITOR || state.monitor; if (state.monitor && !state.setterWrapped) installSetterBridge(state.monitor); mountUi(win.document); } scheduleRefresh(); }; win.addEventListener(name, fn); state.listeners.push([name, fn]); });
    ['engRenderMode', 'engVisualFloor', 'engFloors', 'engGeometry', 'engLayoutStyle', 'engCoverage', 'tvxManualCoverage', 'tvxManualDimA', 'tvxManualDimB'].forEach(id => { const node = $(id); if (node) { const fn = scheduleRefresh; node.addEventListener('change', fn); node.addEventListener('input', fn); } });
    const page = $('page-engineering');
    if (page && typeof win.MutationObserver === 'function') {
      const observer = new win.MutationObserver(() => { if (!state.monitor && win.TERRAVEX_LIVE_3D_MONITOR) { state.monitor = win.TERRAVEX_LIVE_3D_MONITOR; installSetterBridge(state.monitor); } mountUi(win.document); });
      observer.observe(page, { childList: true, subtree: true });
    }
    // On initial page load the live monitor may already contain a model.
    scheduleRefresh();
    return api;
  }
  const api = {
    version: VERSION, mount, buildCapture, captureForExport, buildDxf, refreshNow, scheduleRefresh, registerProvider, unregisterProvider, getStatus,
    getLastCapture: () => clone(state.lastCapture), getProviders: () => Array.from(state.providers.keys()),
    setVisibility: (key, value) => { if (Object.prototype.hasOwnProperty.call(state.visibility, key)) { state.visibility[key] = !!value; refreshNow(); return true; } return false; },
    constants: { MAX_MONITOR_SEGMENTS, MAX_DXF_SEGMENTS }
  };
  return api;
});
