/* TERRAVEX APEX v138 — Engineering Output Command Center
 * Model-consistent, staged output assembly with in-memory fingerprint cache.
 * Uses existing Engineering/CAD/discipline APIs. Does not invent unavailable designs.
 */
(function () {
  'use strict';
  const VERSION = '138.0.0';
  const $ = (id) => document.getElementById(id);
  const state = {
    busy: false,
    token: 0,
    worker: null,
    cache: null,
    lastFingerprint: '',
    lastManifest: null,
    lastProgress: 0,
    changeTimer: 0,
  };
  const LIMITS = { artifactBytes: 24 * 1024 * 1024, totalBytes: 80 * 1024 * 1024, workerTimeoutMs: 120000 };

  function text(value) { return String(value == null ? '' : value); }
  function safe(value) { try { return JSON.parse(JSON.stringify(value)); } catch (_) { return null; } }
  function esc(value) { return text(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function csvCell(value) { return '"' + text(value).replace(/"/g, '""') + '"'; }
  function csv(rows) { return '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'; }
  function nowIso() { return new Date().toISOString(); }
  function yieldUi() { return new Promise(resolve => setTimeout(resolve, 0)); }
  function status(message, kind) {
    const node = $('tvxOutStatus');
    if (node) { node.textContent = message; node.dataset.kind = kind || 'info'; }
  }
  function progress(value, label) {
    const p = $('tvxOutProgress');
    const labelNode = $('tvxOutProgressLabel');
    state.lastProgress = Math.max(0, Math.min(100, Number(value) || 0));
    if (p) p.value = state.lastProgress;
    if (labelNode) labelNode.textContent = label || (state.lastProgress + '%');
  }
  function safeName(name) {
    // Preserve intentional ZIP folders, but sanitize each path segment independently.
    const raw = text(name).replace(/\\/g, '/');
    const parts = raw.split('/').filter(part => part && part !== '.' && part !== '..').map(part =>
      part.replace(/[:*?"<>|\u0000-\u001f]/g, '-').replace(/\.\.+/g, '.').replace(/^\.+/, '').slice(0, 120) || 'unnamed-file'
    );
    return (parts.join('/') || 'unnamed-file').slice(0, 240);
  }
  function stable(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stable(value[k])).join(',') + '}';
  }
  function hash32(input) {
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function pickFormState() {
    const ids = [
      'engFloors','engUse','engGeometry','engLayoutStyle','engProjectTitle','engDimA','engDimB','engFloorHeight','engCoverage',
      'tvxMansionLevels','tvxMansionBuildingUse','tvxMansionShape','tvxMansionCodeProfile','tvxMansionJurisdiction',
      'tvxFoundationType','tvxFoundationLoad','tvxFoundationQallow','tvxMFrameBays','tvxMFrameSpan',
      'tvxFacadeStyle','tvxWindowType','tvxMansionStairType','tvxAnalysisMode'
    ];
    const out = {};
    for (const id of ids) { const el = $(id); if (el) out[id] = el.type === 'checkbox' ? !!el.checked : text(el.value); }
    return out;
  }
  function getModel() {
    try { return window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.() || null; } catch (_) { return null; }
  }
  function getActiveDesign() {
    const active = window.TERRAVEX_ACTIVE_CATALOG_DESIGN || null;
    if (active) return active;
    for (const key of ['TERRAVEX_DESIGN_CATALOG_V67','TERRAVEX_DESIGN_CATALOG_V66','TERRAVEX_DESIGN_CATALOG_V61']) {
      try { const rec = window[key]?.getSelected?.(); if (rec) return rec; } catch (_) {}
    }
    return null;
  }
  function fingerprint(model) {
    const m = model || getModel();
    if (!m) return '';
    const active = getActiveDesign();
    const selectedComponents = Array.isArray(active?.components) ? active.components.map(x => x?.id || x?.name || '').sort() : [];
    const basis = {
      projectTitle: m.projectTitle, buildingUse: m.buildingUse, floors: m.floors, floorHeight: m.floorHeight,
      shape: m.shape, sitePoints: m.sitePoints, footprintPoints: m.footprintPoints, dimA: m.dimA, dimB: m.dimB,
      plotArea: m.plotArea, footprint: m.footprint, gfa: m.gfa, height: m.height, coverage: m.coverage,
      far: m.far, perimeter: m.perimeter, layoutStyle: m.layoutStyle, createdAt: m.createdAt,
      assumptions: m.autoAssumptions, form: pickFormState(),
      activeDesign: active ? { id: active.id, name: active.name, group: active.group, components: selectedComponents } : null,
      footprintSelection: window.TERRAVEX_ACTIVE_FOOTPRINT_SELECTION || window.TERRAVEX_FOOTPRINT_SELECTION_STATE || null,
      mansion: (() => { try { const x = window.TERRAVEX_MANSION_STUDIO?.getLatest?.(); return x ? { id:x.projectId, levels:x.levels, shape:x.shape, updatedAt:x.updatedAt || x.createdAt, revision:x.revision || x.modelRevision || null } : null; } catch (_) { return null; } })(),
      solver: (() => { try { const x = window.TERRAVEX_ENGINEERING_SOLVER_CORE?.getState?.(); return x ? { revision:x.revision, stale:x.stale, activeJob:x.activeJob?.id || x.activeJob || null, jobs:(x.jobs||[]).map(j=>({id:j.id,status:j.status,verificationStatus:j.verificationStatus,releaseStatus:j.releaseStatus,completedAt:j.completedAt})) } : null; } catch (_) { return null; } })(),
      savedEngineeringAudit: (() => { try { const x = window.TERRAVEX_ENGINEERING_AUTOMATION?.getStudioAudit?.(); return x ? { fingerprint:x.fingerprint || x.modelFingerprint || null, generatedAt:x.generatedAt || x.updatedAt || x.createdAt || null, status:x.status || x.overallStatus || null, checkCount:Array.isArray(x.checks) ? x.checks.length : null } : null; } catch (_) { return null; } })(),
      reinforcement: (() => { try { const x = window.TERRAVEX_REINFORCEMENT_STUDIO?.status?.(); return x ? { linkedDesignId:x.linkedDesign?.id || null, detailAvailable:!!x.detailAvailable, verifiedMemberSource:!!x.verifiedMemberSource, release:x.release || null, mode:x.mode || null } : null; } catch (_) { return null; } })(),
      floorCoordination: (() => { try { const x = window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111?.getSnapshot?.(); return x ? { revision:x.revision || x.modelRevision || null, updatedAt:x.updatedAt || x.createdAt || null, status:x.status || null } : null; } catch (_) { return null; } })()
    };
    return 'TVX138-' + hash32(stable(basis));
  }
  function bytesOf(value) { return new TextEncoder().encode(text(value)).byteLength; }
  function dxfLooksValid(value) { const s = text(value); return s.length > 40 && /0\s*\nSECTION\s*\n2\s*\nHEADER/i.test(s) && /0\s*\nEOF\s*$/.test(s.trim()); }
  function svgLooksValid(value) { return /<svg\b/i.test(text(value)) && /<\/svg>\s*$/i.test(text(value).trim()); }
  function htmlLooksValid(value) { return /<!doctype html>|<html\b/i.test(text(value)) && /<\/html>\s*$/i.test(text(value).trim()); }
  function csvLooksValid(value) { const s = text(value); return s.includes('\n') && s.length > 3; }
  function jsonText(value) { return JSON.stringify(value, null, 2) + '\n'; }
  function isModelUsable(model) {
    return !!model && Array.isArray(model.sitePoints) && model.sitePoints.length >= 3 && Number.isFinite(Number(model.floors)) && Number(model.floors) >= 1;
  }
  function addArtifact(bucket, name, content, type, source, validation) {
    const filename = safeName(name);
    const value = typeof content === 'string' ? content : (content == null ? '' : jsonText(content));
    if (!value) { bucket.gaps.push({ artifact: filename, status: 'EMPTY_OR_UNAVAILABLE', source: source || 'Existing module API', action: 'Run or configure the relevant discipline module.' }); return false; }
    const size = bytesOf(value);
    if (size > LIMITS.artifactBytes) { bucket.gaps.push({ artifact: filename, status: 'SIZE_LIMIT_EXCEEDED', source: source || 'Existing module API', action: 'Export this item separately or reduce the source payload.' }); return false; }
    bucket.files.push({ name: filename, content: value, type: type || 'text/plain;charset=utf-8' });
    bucket.register.push({ path: filename, bytes: size, type: type || 'text/plain;charset=utf-8', source: source || 'Existing Terravex module', validation: validation || 'SOURCE_RETURNED' });
    return true;
  }
  function noteGap(bucket, artifact, statusText, source, action) {
    bucket.gaps.push({ artifact, status: statusText, source: source || 'TERRAVEX capability register', action: action || 'Supply verified project data and run the relevant design module.' });
  }
  function callString(fn, args) {
    if (typeof fn !== 'function') return null;
    const result = fn.apply(null, args || []);
    if (typeof result === 'string') return result;
    if (result && typeof result.content === 'string') return result.content;
    if (result && typeof result.data === 'string') return result.data;
    return null;
  }
  function dimensionsRows(model, schedule) {
    if (schedule?.available && Array.isArray(schedule.projectRows)) {
      const rows = [['Section','Measurement','Value','Unit','Basis','Status']];
      schedule.projectRows.forEach(x => rows.push(['Project',x.item,x.value,'',x.basis,x.status]));
      (schedule.designRows || []).forEach(x => rows.push(['Design',x.item,x.value,x.unit,x.basis,x.status]));
      (schedule.levels || []).forEach(x => rows.push(['Level',x.level,x.elevationM,'m','Elevation from project datum',x.status || 'MODEL-DERIVED']));
      return rows;
    }
    const m = model;
    const rows = [['Section','Measurement','Value','Unit','Basis','Status']];
    const values = [
      ['Project title',m.projectTitle || 'Untitled','', 'Current model','MODEL'],
      ['Building use',m.buildingUse || 'Not supplied','', 'Current model','INPUT'],
      ['Plot shape',m.shape || 'Not supplied','', 'Section 01','INPUT'],
      ['Plot dimension A',m.dimA,'m','Section 01','MODEL-DERIVED'],
      ['Plot dimension B',m.dimB,'m','Section 01','MODEL-DERIVED'],
      ['Plot area',m.plotArea,'m²','Section 01 geometry','MODEL-DERIVED'],
      ['Footprint area',m.footprint,'m²','Section 01 geometry','MODEL-DERIVED'],
      ['Gross floor area',m.gfa,'m²','Section 01 scenario','MODEL-DERIVED'],
      ['Storeys',m.floors,'count','Section 01','INPUT'],
      ['Floor-to-floor height',m.floorHeight,'m','Section 01','INPUT · VERIFY'],
      ['Total concept height',m.height,'m','Section 01','MODEL-DERIVED'],
      ['Site coverage',m.coverage,'%','Section 01','SCENARIO'],
      ['FAR',m.far,'ratio','Section 01','SCENARIO'],
      ['Perimeter',m.perimeter,'m','Section 01 geometry','MODEL-DERIVED']
    ];
    values.forEach(x => rows.push(['Project',x[0],x[1] == null ? 'NOT AVAILABLE' : x[1],x[2],x[3],x[4]]));
    const floors = Math.max(1, Math.min(100, Number(m.floors) || 1));
    const h = Number(m.floorHeight);
    if (Number.isFinite(h)) for (let i = 0; i <= floors; i++) rows.push(['Level',i === 0 ? 'Ground datum' : 'Level ' + i,(i*h).toFixed(3),'m','Storey × floor-to-floor height','MODEL-DERIVED · VERIFY']);
    return rows;
  }
  function finishRows(model) {
    const rows = [['Item','Basis','Quantity','Unit','Classification']];
    (model.finishes || []).forEach(x => rows.push([x.name,x.basis,Number.isFinite(Number(x.qty)) ? Number(x.qty).toFixed(3) : 'NOT AVAILABLE','m²','Preliminary non-structural allowance']));
    return rows;
  }
  function componentRows(pack) {
    const rows = [['No.','Component ID','Category','Design / component','Source','Status']];
    (pack?.components || []).forEach((x,i) => rows.push([i+1,x.id || '',x.category || x.group || '',x.name || '',x.pdfPage == null ? (x.source || 'CURATED / SOURCE NOT DECLARED') : 'PDF page ' + x.pdfPage,'CONCEPT COMPOSITION']));
    return rows;
  }
  function gapRows(gaps) {
    return [['Deliverable / discipline','Status','Evidence source','Required next action'], ...gaps.map(x => [x.artifact,x.status,x.source,x.action])];
  }
  function progressStep(value, label, token) {
    if (token !== state.token) throw new Error('Generation cancelled.');
    progress(value, label);
  }
  async function doStep(value, label, fn, token) {
    progressStep(value, label, token);
    await yieldUi();
    if (token !== state.token) throw new Error('Generation cancelled.');
    return fn();
  }
  function snapshotApis() {
    return {
      studio: window.TERRAVEX_ENGINEERING_STUDIO || null,
      mansion: window.TERRAVEX_MANSION_STUDIO || null,
      floors: window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111 || null,
      catalog: window.TERRAVEX_DESIGN_CATALOG_V67 || window.TERRAVEX_DESIGN_CATALOG_V66 || window.TERRAVEX_DESIGN_CATALOG_V61 || null,
      reinforcement: window.TERRAVEX_REINFORCEMENT_STUDIO || null,
      automation: window.TERRAVEX_ENGINEERING_AUTOMATION || null,
      solver: window.TERRAVEX_ENGINEERING_SOLVER_CORE || null,
      workspace: window.TERRAVEX_ENGINEERING_WORKSPACE || null,
      mansionApi: window.TERRAVEX_MANSION_STUDIO || null
    };
  }
  function modelReadiness(model) {
    const issues = [];
    if (!model) issues.push('No successful Section 01 calculated model is available.');
    else {
      if (!Array.isArray(model.sitePoints) || model.sitePoints.length < 3) issues.push('Model has no valid plot polygon (minimum three points).');
      if (!Number.isFinite(Number(model.floors)) || Number(model.floors) < 1) issues.push('Storey count is invalid.');
      if (!Number.isFinite(Number(model.floorHeight)) || Number(model.floorHeight) <= 0) issues.push('Floor-to-floor height is missing or invalid.');
    }
    return issues;
  }
  function createCapabilityGaps(bucket, apis, model, pack, mansionReport, reinforcementPackage) {
    const definitions = [
      ['Signed survey / CRS / datum','INPUT REQUIRED','No verified signed survey/control record exposed by the current Section 01 model.','Attach survey control, legal boundary, CRS, vertical datum and benchmarks.'],
      ['Structural FEM / complete member design','NOT CERTIFIED / REVIEW REQUIRED','Section 01 massing and concept frame data are not a full validated FEM result.','Run a validated project-specific structural model with loads, restraints, combinations and member checks.'],
      ['Geotechnical design / foundation capacity','INPUT REQUIRED / NOT VERIFIED','Remote sensing and preliminary foundation screens are not site geotechnical testing.','Attach borehole/CPT/SPT, laboratory data, groundwater and verified foundation loads.'],
      ['MEP / electrical / plumbing / fire design','NOT VERIFIED','A concept model does not prove services sizing or code compliance.','Provide calculations, equipment schedules, coordinated routes and adopted-code review.'],
      ['Full construction BOQ / priced estimate','NOT AVAILABLE unless linked evidence exists','The Section 01 finish allowance excludes structural, MEP, fire and procurement quantities.','Use verified element quantities, specifications, local rates, currency, source and pricing date.'],
      ['BIM / IFC native coordinated model','NOT EXPORTED BY THIS PACK','Available outputs are CAD/DXF and concept geometry, not a certified parametric IFC model.','Create and independently coordinate a native BIM model with exchange/validation checks.'],
      ['Clash-free coordination sign-off','NOT VERIFIED','Schematic overlays and API availability do not establish clash-free installation.','Run discipline-specific clash tests with tolerances, issue ownership and signed closure.'],
      ['Construction issue / AFC approval','BLOCKED PENDING PROFESSIONAL APPROVAL','This package is a model-derived design-output bundle, not an authority-approved construction set.','Obtain checked, signed and approved-for-construction drawings and specifications from responsible professionals.']
    ];
    for (const g of definitions) noteGap(bucket, g[0], g[1], g[2], g[3]);
    if (!pack) noteGap(bucket,'Selected PDF/curated design composition','NOT SELECTED','Design catalogue API','Select a design and commit Generate Output Pack if it is part of this issue.');
    if (!mansionReport) noteGap(bucket,'Automatic Engineering discipline report','NOT AVAILABLE','TERRAVEX_MANSION_STUDIO.getReport()','Run the relevant Automatic Engineering analysis; output pack does not start solvers automatically.');
    if (!reinforcementPackage) noteGap(bucket,'Linked reinforcement package / BBS','NOT AVAILABLE','TERRAVEX_REINFORCEMENT_STUDIO','Create and validate a member-specific reinforcement package linked to this design.');
    if (!apis.solver) noteGap(bucket,'Shared Engineering Solver Core','MODULE UNAVAILABLE','TERRAVEX_ENGINEERING_SOLVER_CORE','Restore the existing solver runtime and rerun its supported analyses.');
  }
  function makeReadme(model, manifest) {
    const rows = manifest.files.map(x => `<tr><td>${esc(x.path)}</td><td>${x.bytes.toLocaleString()} B</td><td>${esc(x.validation)}</td><td>${esc(x.source)}</td></tr>`).join('');
    const gaps = manifest.gaps.map(x => `<tr><td>${esc(x.artifact)}</td><td>${esc(x.status)}</td><td>${esc(x.action)}</td></tr>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Engineering Output Package</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1100px;margin:28px auto;padding:0 20px;color:#172d3c}h1,h2{color:#0f5067}table{width:100%;border-collapse:collapse;font-size:12px;margin:12px 0}th,td{border:1px solid #cbd8df;padding:7px;text-align:left;vertical-align:top}th{background:#edf4f7}.warning{padding:14px;background:#fff4df;border-left:4px solid #cf8a2c}code{overflow-wrap:anywhere}@media print{body{margin:0;max-width:none}}</style></head><body><h1>TERRAVEX APEX · ENGINEERING OUTPUT PACKAGE</h1><p><b>Project:</b> ${esc(model.projectTitle || 'Untitled project')} · <b>Package:</b> ${esc(manifest.packageId)} · <b>Generated:</b> ${esc(manifest.generatedAt)}</p><div class="warning"><b>${esc(manifest.classification)}</b><br>This bundle contains source-derived concept/CAD outputs and available reports. It is not a permit, tender issue, signed construction drawing or approval for construction. Missing/unsupported deliverables are listed explicitly; do not infer that they passed.</div><h2>1. Model basis</h2><p>Building use: ${esc(model.buildingUse || 'Not supplied')} · Shape: ${esc(model.shape || 'Not supplied')} · ${esc(model.floors)} storeys · Floor-to-floor: ${esc(model.floorHeight)} m · Plot: ${esc(model.plotArea)} m² · Footprint: ${esc(model.footprint)} m² · GFA: ${esc(model.gfa)} m² · Concept height: ${esc(model.height)} m.</p><p><b>Fingerprint:</b> <code>${esc(manifest.modelFingerprint)}</code> · <b>Output mode:</b> ${esc(manifest.mode)}</p><h2>2. Included files</h2><table><thead><tr><th>File</th><th>Size</th><th>Validation</th><th>Source</th></tr></thead><tbody>${rows}</tbody></table><h2>3. Missing / gated deliverables</h2><table><thead><tr><th>Deliverable</th><th>Status</th><th>Required action</th></tr></thead><tbody>${gaps}</tbody></table><h2>4. Issue / revision rules</h2><ul><li>All included artifacts are generated from one captured model fingerprint.</li><li>If project inputs change during generation, the package is cancelled as stale.</li><li>DXF syntax checks do not validate dimensions, scale interpretation, topology or engineering adequacy in an external CAD application.</li><li>Assumed and user-entered data must be checked against signed survey and project records.</li><li>Concept geometry, solver screening, calculations and professional approvals are separate states.</li></ul><h2>5. Required approval route</h2><p>Architectural, structural, geotechnical, MEP, fire/life-safety, survey, temporary works, construction and authority requirements must be checked and signed by the responsible qualified professionals before construction.</p><p><b>Final classification:</b> ${esc(manifest.classification)}</p></body></html>`;
  }
  function collectSolverState(apis) {
    try {
      const s = apis.solver?.getState?.();
      if (!s) return null;
      return { version:s.version, workerReady:s.workerReady, workerError:s.workerError, queueLength:s.queueLength, activeJob:s.activeJob, stale:s.stale, revision:s.revision, jobs:(s.jobs||[]).map(j=>({id:j.id,engineId:j.engineId,discipline:j.discipline,status:j.status,verificationStatus:j.verificationStatus,releaseStatus:j.releaseStatus,createdAt:j.createdAt,completedAt:j.completedAt,error:j.error || null})) };
    } catch (_) { return null; }
  }
  async function collectArtifacts(mode, token) {
    const model = getModel();
    const readiness = modelReadiness(model);
    if (readiness.length) throw new Error(readiness.join(' '));
    const modelFingerprint = fingerprint(model);
    const apis = snapshotApis();
    const bucket = { files:[], register:[], gaps:[], warnings:[], startedAt:nowIso() };
    const active = getActiveDesign();
    let catalogPack = null;
    let mansionReport = null;
    let reinforcementPackage = null;
    let review = null;
    const studio = apis.studio;
    if (!studio) throw new Error('Engineering Studio API is not available. Refresh the app and calculate Section 01.');

    await doStep(8,'Capturing the current model and project identity…',() => {
      addArtifact(bucket,'00-START-HERE/SECTION01-MODEL.json',jsonText({schema:'terravex.section01-model.v1',capturedAt:nowIso(),fingerprint:modelFingerprint,model:safe(model)}),'application/json','TERRAVEX_ENGINEERING_STUDIO.getLatest()','JSON_SERIALIZATION_PASS');
      const basis = {packageVersion:VERSION,capturedAt:nowIso(),fingerprint:modelFingerprint,project:pickFormState(),activeDesign:active ? {id:active.id,name:active.name,group:active.group,category:active.category,componentIds:(active.components||[]).map(x=>x.id)} : null};
      addArtifact(bucket,'00-START-HERE/PROJECT-IDENTITY.json',jsonText(basis),'application/json','Current Section 01 inputs + active catalog selection','JSON_SERIALIZATION_PASS');
    },token);

    await doStep(16,'Generating native Section 01 2D plan DXF…',() => {
      try {
        const dxf = callString(studio.buildPlanDxf, [model]);
        if (dxf && dxfLooksValid(dxf)) addArtifact(bucket,'01-DRAWINGS/SECTION01-2D-PLAN-R12-METRES.dxf',dxf,'application/dxf','TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf(model)','DXF_HEADER_AND_EOF_PASS');
        else noteGap(bucket,'Section 01 native 2D plan DXF','BUILDER RETURNED INVALID / EMPTY DRAWING','TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf','Resolve model geometry and verify the CAD builder.');
      } catch (e) { noteGap(bucket,'Section 01 native 2D plan DXF','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf','Inspect the export error and source model.'); }
    },token);

    await doStep(21,'Generating native Section 01 3D concept massing DXF…',() => {
      try {
        const dxf3 = callString(studio.buildDxf, [model]);
        if (dxf3 && dxfLooksValid(dxf3)) addArtifact(bucket,'01-DRAWINGS/SECTION01-3D-CONCEPT-MASSING-R12-METRES.dxf',dxf3,'application/dxf','TERRAVEX_ENGINEERING_STUDIO.buildDxf(model)','DXF_HEADER_AND_EOF_PASS');
        else noteGap(bucket,'Section 01 3D massing DXF','BUILDER RETURNED INVALID / EMPTY DRAWING','TERRAVEX_ENGINEERING_STUDIO.buildDxf','Resolve model geometry and verify the CAD builder.');
      } catch (e) { noteGap(bucket,'Section 01 3D massing DXF','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildDxf','Inspect the export error and source model.'); }
    },token);

    await doStep(25,'Generating model-derived Section 01 SVG plan…',() => {
      try {
        const svg = callString(studio.buildSvg, [model]);
        if (svg && svgLooksValid(svg)) addArtifact(bucket,'02-VISUALS/SECTION01-2D-PLAN.svg',svg,'image/svg+xml','TERRAVEX_ENGINEERING_STUDIO.buildSvg(model)','SVG_ROOT_AND_CLOSING_TAG_PASS');
        else noteGap(bucket,'Section 01 SVG plan','BUILDER RETURNED INVALID / EMPTY SVG','TERRAVEX_ENGINEERING_STUDIO.buildSvg','Check the existing SVG renderer.');
      } catch (e) { noteGap(bucket,'Section 01 SVG plan','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildSvg','Inspect the SVG renderer.'); }
    },token);

    if (mode === 'advanced') {
      const f = apis.floors;
      await doStep(32,'Generating room-aware all-floor plan DXF…',() => {
        if (!f) { noteGap(bucket,'All-floor plan / room coordination DXF','MODULE NOT AVAILABLE','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Load the existing floor-coordination module and its project model.'); return; }
        try {
          const result = f.buildAllFloorPlansDXF?.();
          const content = typeof result === 'string' ? result : result?.content;
          if (content && dxfLooksValid(content)) addArtifact(bucket,'01-DRAWINGS/ROOM-AWARE-ALL-FLOOR-PLANS-R12.dxf',content,'application/dxf','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAllFloorPlansDXF()','DXF_HEADER_AND_EOF_PASS');
          else noteGap(bucket,'Room-aware all-floor plans','NO VALID PROJECT OUTPUT RETURNED','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Open Automatic Engineering / floor coordination, calculate its model, then regenerate.');
        } catch (e) { noteGap(bucket,'Room-aware all-floor plans','NOT GENERATED: '+e.message,'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Check the floor-coordination source model and export status.'); }
      },token);
      await doStep(37,'Generating room-aware 3D floor coordination DXF…',() => {
        if (!f) return;
        try {
          const result = f.buildMainBuildingDXF?.();
          const content = typeof result === 'string' ? result : result?.content;
          if (content && dxfLooksValid(content)) addArtifact(bucket,'01-DRAWINGS/ROOM-AWARE-3D-BUILDING-COORDINATION-R12.dxf',content,'application/dxf','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildMainBuildingDXF()','DXF_HEADER_AND_EOF_PASS');
          else noteGap(bucket,'Room-aware 3D building coordination','NO VALID PROJECT OUTPUT RETURNED','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Open Automatic Engineering / floor coordination, calculate its model, then regenerate.');
        } catch (e) { noteGap(bucket,'Room-aware 3D building coordination','NOT GENERATED: '+e.message,'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Check the floor-coordination source model and export status.'); }
      },token);
      await doStep(40,'Capturing room geometry bundle…',() => {
        if (!f) return;
        try { const b = f.getRoomGeometryBundle?.(); if (b) addArtifact(bucket,'03-SCHEDULES/ROOM-GEOMETRY-BUNDLE.json',jsonText(b),'application/json','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getRoomGeometryBundle()','JSON_SERIALIZATION_PASS'); }
        catch (e) { bucket.warnings.push('Room geometry bundle: '+e.message); }
      },token);
    }

    await doStep(46,'Generating the Section 01 Engineering HTML report…',() => {
      try { const html = callString(studio.buildHtmlReport, [model]); if (html && htmlLooksValid(html)) addArtifact(bucket,'04-REPORTS/SECTION01-ENGINEERING-CONCEPT-REPORT.html',html,'text/html;charset=utf-8','TERRAVEX_ENGINEERING_STUDIO.buildHtmlReport(model)','HTML_DOCUMENT_PASS'); else noteGap(bucket,'Section 01 engineering HTML report','UNAVAILABLE / INVALID','TERRAVEX_ENGINEERING_STUDIO.buildHtmlReport','Check report renderer.'); }
      catch (e) { noteGap(bucket,'Section 01 engineering HTML report','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildHtmlReport','Inspect report renderer.'); }
    },token);

    await doStep(51,'Capturing Section 01 report data snapshot…',() => {
      try { const report = studio.reportData?.(model); if (report) addArtifact(bucket,'04-REPORTS/SECTION01-REPORT-DATA.json',jsonText(report),'application/json','TERRAVEX_ENGINEERING_STUDIO.reportData(model)','JSON_SERIALIZATION_PASS'); }
      catch (e) { bucket.warnings.push('Report data snapshot: '+e.message); }
    },token);

    await doStep(54,'Building dimension, level and finish schedules…',() => {
      const schedule = (() => { try { return active ? studio.getCatalogMeasurementSchedule?.(active,model) : null; } catch (_) { return null; } })();
      addArtifact(bucket,'03-SCHEDULES/PROJECT-DIMENSION-AND-LEVEL-SCHEDULE.csv',csv(dimensionsRows(model,schedule)),'text/csv;charset=utf-8','Section 01 model + optional selected-design measurement schedule','CSV_COLUMNS_PRESENT');
      addArtifact(bucket,'03-SCHEDULES/NON-STRUCTURAL-FINISH-ALLOWANCES.csv',csv(finishRows(model)),'text/csv;charset=utf-8','TERRAVEX Section 01 finish allowance schedule','CSV_COLUMNS_PRESENT · NON-STRUCTURAL ONLY');
    },token);

    await doStep(56,'Capturing the latest automated engineering review snapshot…',() => {
      const auditApi = apis.automation;
      review = auditApi?.getStudioAudit?.() || null;
      if (!review) noteGap(bucket,'Automated Engineering readiness review','NO CURRENT AUDIT SNAPSHOT','TERRAVEX_ENGINEERING_AUTOMATION.getStudioAudit()','Run the relevant review from the Engineering panel first; this export will not rerun the solver.');
    },token);

    await doStep(59,'Exporting the saved automated review report…',() => {
      if (!review) return;
      try {
        const html = apis.automation?.reportHtml?.(review) || '';
        if (html && htmlLooksValid(html)) addArtifact(bucket,'04-REPORTS/AUTOMATED-ENGINEERING-READINESS-REVIEW.html',html,'text/html;charset=utf-8','TERRAVEX_ENGINEERING_AUTOMATION.reportHtml(savedReview)','HTML_DOCUMENT_PASS');
        else noteGap(bucket,'Automated review HTML report','UNAVAILABLE / INVALID','TERRAVEX_ENGINEERING_AUTOMATION.reportHtml()','Open the saved review and regenerate a valid report.');
      } catch (e) { bucket.warnings.push('Automated review HTML report: '+e.message); }
    },token);

    await doStep(62,'Capturing automated review JSON evidence…',() => {
      if (review) addArtifact(bucket,'04-REPORTS/AUTOMATED-ENGINEERING-READINESS-REVIEW.json',jsonText(review),'application/json','TERRAVEX_ENGINEERING_AUTOMATION.getStudioAudit()','JSON_SERIALIZATION_PASS');
    },token);

    await doStep(65,'Generating review 2D evidence view…',() => {
      if (!review) return;
      try { const two = apis.automation?.build2dSvg?.(model,review); if (two && svgLooksValid(two)) addArtifact(bucket,'02-VISUALS/AUTOMATED-REVIEW-2D.svg',two,'image/svg+xml','TERRAVEX_ENGINEERING_AUTOMATION.build2dSvg()','SVG_ROOT_AND_CLOSING_TAG_PASS'); }
      catch (e) { bucket.warnings.push('Automated review 2D SVG: '+e.message); }
    },token);

    await doStep(67,'Generating review 3D evidence view…',() => {
      if (!review) return;
      try { const three = apis.automation?.build3dSvg?.(model,review); if (three && svgLooksValid(three)) addArtifact(bucket,'02-VISUALS/AUTOMATED-REVIEW-3D.svg',three,'image/svg+xml','TERRAVEX_ENGINEERING_AUTOMATION.build3dSvg()','SVG_ROOT_AND_CLOSING_TAG_PASS'); }
      catch (e) { bucket.warnings.push('Automated review 3D SVG: '+e.message); }
    },token);

    if (mode === 'advanced') {
      await doStep(70,'Capturing the committed design catalogue package…',() => {
        try {
          const cat = apis.catalog;
          const rec = cat?.getSelected?.() || active;
          if (cat && rec && typeof cat.selectedPack === 'function') {
            catalogPack = cat.selectedPack();
            addArtifact(bucket,'01-DESIGN-COMPOSITION/SELECTED-CATALOG-DESIGN-PACK.json',jsonText(catalogPack),'application/json','TERRAVEX_DESIGN_CATALOG.selectedPack()','JSON_SERIALIZATION_PASS');
          } else noteGap(bucket,'Selected PDF/curated design pack','NO COMMITTED CATALOG DESIGN','TERRAVEX_DESIGN_CATALOG','Select and commit one or more category concepts before requesting a composition-specific pack.');
        } catch (e) { bucket.warnings.push('Catalog composition snapshot: '+e.message); }
      },token);

      await doStep(72,'Collecting catalog visual and component schedules…',() => {
        if (!catalogPack) return;
        (catalogPack.views || []).forEach((v,i) => { if (v.svg && svgLooksValid(v.svg)) addArtifact(bucket,'02-VISUALS/CATALOG-VIEW-'+String(i+1).padStart(2,'0')+'-'+safeName(v.id||v.title||'view')+'.svg',v.svg,'image/svg+xml','Selected design catalog view: '+text(v.title),'SVG_ROOT_AND_CLOSING_TAG_PASS'); });
        addArtifact(bucket,'03-SCHEDULES/DESIGN-COMPONENT-REGISTER.csv',csv(componentRows(catalogPack)),'text/csv;charset=utf-8','TERRAVEX_DESIGN_CATALOG.selectedPack().components','CSV_COLUMNS_PRESENT');
        if (catalogPack.outputs?.componentSchedule) addArtifact(bucket,'03-SCHEDULES/CATALOG-COMPONENT-QUANTITY-SCHEDULE.json',jsonText(catalogPack.outputs.componentSchedule),'application/json','Selected catalog pack component schedule','JSON_SERIALIZATION_PASS · VERIFY QUANTITY BASIS');
      },token);

      await doStep(74,'Capturing existing Automatic Engineering report and model…',() => {
        try {
          mansionReport = apis.mansionApi?.getReport?.() || null;
          if (mansionReport) addArtifact(bucket,'04-REPORTS/AUTOMATIC-ENGINEERING-STUDIO-REPORT.json',jsonText(mansionReport),'application/json','TERRAVEX_MANSION_STUDIO.getReport()','JSON_SERIALIZATION_PASS');
          const frame = apis.mansionApi?.getLatest?.();
          if (frame) addArtifact(bucket,'01-DESIGN-COMPOSITION/AUTOMATIC-ENGINEERING-MODEL.json',jsonText(frame),'application/json','TERRAVEX_MANSION_STUDIO.getLatest()','JSON_SERIALIZATION_PASS');
        } catch (e) { bucket.warnings.push('Automatic Engineering report/model: '+e.message); }
      },token);

      await doStep(76,'Capturing existing foundation screening evidence…',() => {
        try { const foundation = apis.mansionApi?.getFoundation?.(); if (foundation) addArtifact(bucket,'04-REPORTS/FOUNDATION-SCREENING-SNAPSHOT.json',jsonText(foundation),'application/json','TERRAVEX_MANSION_STUDIO.getFoundation()','JSON_SERIALIZATION_PASS · REVIEW INPUT BASIS'); }
        catch (e) { bucket.warnings.push('Foundation screening snapshot: '+e.message); }
      },token);

      await doStep(78,'Capturing existing Automatic Engineering workflow state…',() => {
        try { const autoWorkflow = apis.mansionApi?.getAutomaticWorkflow?.(); if (autoWorkflow) addArtifact(bucket,'04-REPORTS/AUTOMATIC-ENGINEERING-WORKFLOW.json',jsonText(autoWorkflow),'application/json','TERRAVEX_MANSION_STUDIO.getAutomaticWorkflow()','JSON_SERIALIZATION_PASS · CHECK STALE / BLOCKED JOBS'); }
        catch (e) { bucket.warnings.push('Automatic Engineering workflow snapshot: '+e.message); }
      },token);

      await doStep(80,'Capturing existing reinforcement package and BBS…',() => {
        try {
          const rebar = apis.reinforcement;
          reinforcementPackage = rebar?.getPackage?.() || null;
          if (reinforcementPackage) addArtifact(bucket,'01-DRAWINGS/REINFORCEMENT-DETAIL-PACKAGE.json',jsonText(reinforcementPackage),'application/json','TERRAVEX_REINFORCEMENT_STUDIO.getPackage()','JSON_SERIALIZATION_PASS · MEMBER LINK MUST BE VERIFIED');
          const bbs = rebar?.getBbsCsv?.();
          if (bbs && csvLooksValid(bbs)) addArtifact(bucket,'03-SCHEDULES/REINFORCEMENT-BBS.csv',bbs,'text/csv;charset=utf-8','TERRAVEX_REINFORCEMENT_STUDIO.getBbsCsv()','CSV_COLUMNS_PRESENT · CHECK VERIFIED MEMBER LINK');
        } catch (e) { bucket.warnings.push('Reinforcement package/BBS: '+e.message); }
      },token);

      await doStep(82,'Generating reinforcement report and 2D detail view…',() => {
        try {
          const rebar = apis.reinforcement;
          const rh = rebar?.buildReportHtml?.();
          if (rh && htmlLooksValid(rh)) addArtifact(bucket,'04-REPORTS/REINFORCEMENT-DETAIL-REPORT.html',rh,'text/html;charset=utf-8','TERRAVEX_REINFORCEMENT_STUDIO.buildReportHtml()','HTML_DOCUMENT_PASS');
          const rd = rebar?.get2dSvg?.();
          if (rd && svgLooksValid(rd)) addArtifact(bucket,'02-VISUALS/REINFORCEMENT-DETAIL-2D.svg',rd,'image/svg+xml','TERRAVEX_REINFORCEMENT_STUDIO.get2dSvg()','SVG_ROOT_AND_CLOSING_TAG_PASS');
        } catch (e) { bucket.warnings.push('Reinforcement report/SVG: '+e.message); }
      },token);

      await doStep(84,'Generating linked reinforcement CAD outputs…',() => {
        try {
          const linkedCad = active ? apis.reinforcement?.getCadOutputsForDesign?.(active) : null;
          if (linkedCad?.twoD?.content && dxfLooksValid(linkedCad.twoD.content)) addArtifact(bucket,'01-DRAWINGS/LINKED-REINFORCEMENT-2D-R12-MM.dxf',linkedCad.twoD.content,'application/dxf','TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign(active).twoD','DXF_HEADER_AND_EOF_PASS · VERIFY MEMBER INPUT');
          if (linkedCad?.threeD?.content && dxfLooksValid(linkedCad.threeD.content)) addArtifact(bucket,'01-DRAWINGS/LINKED-REINFORCEMENT-3D-R12-MM.dxf',linkedCad.threeD.content,'application/dxf','TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign(active).threeD','DXF_HEADER_AND_EOF_PASS · VERIFY MEMBER INPUT');
        } catch (e) { bucket.warnings.push('Linked reinforcement CAD: '+e.message); }
      },token);
    }

    if (mode === 'advanced') {
      await doStep(87,'Adding solver, workspace evidence and discipline gap snapshots…',() => {
        const solverState = collectSolverState(apis);
        if (solverState) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/SOLVER-CORE-JOBS-AND-STATUS.json',jsonText(solverState),'application/json','TERRAVEX_ENGINEERING_SOLVER_CORE.getState()','JSON_SERIALIZATION_PASS · JOBS MAY BE STALE / PRELIMINARY');
        try {
          const ws = apis.workspace?.getDisciplineSnapshot?.() || apis.automation?.getWorkspaceSnapshot?.();
          if (ws) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/PROJECT-WORKSPACE-DISCIPLINE-EVIDENCE.json',jsonText(ws),'application/json','Engineering Project Workspace snapshot','JSON_SERIALIZATION_PASS · FILE PRESENCE NOT VERIFICATION');
        } catch (e) { bucket.warnings.push('Workspace evidence: '+e.message); }
        try {
          const defs = apis.automation?.getDisciplineDefinitions?.() || [];
          if (defs.length) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/DISCIPLINE-INPUT-REQUIREMENTS.json',jsonText(defs),'application/json','TERRAVEX_ENGINEERING_AUTOMATION.getDisciplineDefinitions()','JSON_SERIALIZATION_PASS');
        } catch (_) {}
      },token);
    }

    await doStep(91,'Running consistency checks and finalizing the issue register…',() => {
      createCapabilityGaps(bucket,apis,model,catalogPack,mansionReport,reinforcementPackage);
      const initialSize = bucket.files.reduce((n,f)=>n+bytesOf(f.content),0);
      if (initialSize > LIMITS.totalBytes) throw new Error('Generated files exceed the safe package size limit ('+Math.round(initialSize/1048576)+' MB). Export the largest drawing separately.');
      const afterFingerprint = fingerprint(getModel());
      if (afterFingerprint !== modelFingerprint) throw new Error('Project inputs changed while files were being generated. The package was cancelled to prevent mixed revisions. Generate again from the latest model.');
      bucket.files.push({ name:'05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv', content:csv(gapRows(bucket.gaps)), type:'text/csv;charset=utf-8' });
      bucket.register.push({ path:'05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv', bytes:bytesOf(bucket.files[bucket.files.length-1].content), type:'text/csv;charset=utf-8', source:'Automated capability / evidence gap register', validation:'CSV_COLUMNS_PRESENT · MISSING OUTPUTS EXPLICITLY DECLARED' });
    },token);

    const manifest = {
      schema:'terravex.engineering-output-package.v138', packageId:'TVX-ENG-'+modelFingerprint.replace(/[^A-Z0-9-]/gi,'')+'-'+(mode.toUpperCase()), release:VERSION,
      generatedAt:nowIso(), capturedAt:bucket.startedAt, modelFingerprint, mode,
      project: { title:model.projectTitle || 'Untitled project', buildingUse:model.buildingUse || null, shape:model.shape || null, floors:model.floors, floorHeightM:model.floorHeight, plotAreaM2:model.plotArea, footprintM2:model.footprint, grossFloorAreaM2:model.gfa, conceptHeightM:model.height },
      classification: 'MODEL-DERIVED CONCEPT / AVAILABLE EVIDENCE PACKAGE · NOT FOR CONSTRUCTION',
      fileCount:bucket.files.length+2, files:bucket.register.slice(), generatedControlFiles:['00-START-HERE/OUTPUT-MANIFEST.json','00-START-HERE/README-OPEN-FIRST.html'], gaps:bucket.gaps, warnings:bucket.warnings,
      sizeBytes:bucket.files.reduce((n,f)=>n+bytesOf(f.content),0), sourceFingerprintRule:'Section 01 model + selected form inputs + active catalog selection + current linked model identifiers', generationStrategy:'One captured model revision; staged main-thread calls to existing CAD/report APIs with event-loop yields between builders; ZIP and CRC assembly in a dedicated Web Worker when available; asynchronous CRC fallback otherwise; same-fingerprint in-memory ZIP cache.',
      validationBoundary:['Syntax/container checks only. No external AutoCAD/Revit round-trip is certified by this browser package.','DXF text checks do not prove drawing completeness, native DIMENSION entities, scale, design adequacy or compliance.','Solver snapshots retain each source module verification/release status; they are not promoted to approved status.','Missing and unsupported discipline outputs are listed in OUTPUT-GAP-REGISTER.csv.']
    };
    bucket.files.push({name:'00-START-HERE/OUTPUT-MANIFEST.json',content:jsonText(manifest),type:'application/json'});
    bucket.register.push({path:'00-START-HERE/OUTPUT-MANIFEST.json',bytes:bytesOf(bucket.files[bucket.files.length-1].content),type:'application/json',source:'TERRAVEX v138 package orchestrator',validation:'JSON_SERIALIZATION_PASS'});
    const readme = makeReadme(model,manifest);
    bucket.files.push({name:'00-START-HERE/README-OPEN-FIRST.html',content:readme,type:'text/html;charset=utf-8'});
    bucket.register.push({path:'00-START-HERE/README-OPEN-FIRST.html',bytes:bytesOf(readme),type:'text/html;charset=utf-8',source:'TERRAVEX v138 package orchestrator',validation:'HTML_DOCUMENT_PASS'});
    bucket.manifest = manifest;
    return bucket;
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = safeName(filename); a.rel='noopener'; a.style.display='none'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function buildZipWithWorker(files, token) {
    return new Promise((resolve,reject) => {
      if (!('Worker' in window)) { reject(new Error('Web Worker not supported')); return; }
      let worker;
      try { worker = new Worker('./engineering-output-zip-worker-v138.js?v=138.0.0'); } catch (e) { reject(e); return; }
      state.worker = worker;
      const timer = setTimeout(() => { worker.terminate(); if (state.worker===worker) state.worker=null; reject(new Error('ZIP worker timed out')); }, LIMITS.workerTimeoutMs);
      worker.onmessage = (event) => {
        if (token !== state.token) { clearTimeout(timer); worker.terminate(); reject(new Error('Generation cancelled.')); return; }
        const d = event.data || {};
        if (d.type === 'progress') { progress(90 + Math.round(9 * (d.done / Math.max(1,d.total))), 'Assembling ZIP in background… '+d.done+'/'+d.total); return; }
        if (d.type === 'done' && d.blob) { clearTimeout(timer); worker.terminate(); if (state.worker===worker) state.worker=null; resolve(d.blob); }
        if (d.type === 'error') { clearTimeout(timer); worker.terminate(); if (state.worker===worker) state.worker=null; reject(new Error(d.message || 'ZIP worker failed')); }
      };
      worker.onerror = (event) => { clearTimeout(timer); worker.terminate(); if (state.worker===worker) state.worker=null; reject(new Error(event.message || 'ZIP worker execution failed')); };
      worker.postMessage({ type:'BUILD_TVX_ZIP', release:VERSION, files:files.map(f=>({name:f.name,content:f.content})) });
    });
  }
  async function crc32Async(bytes, token) {
    let crc = 0xffffffff;
    for (let base=0; base<bytes.length; base+=1024*1024) {
      const end=Math.min(bytes.length,base+1024*1024);
      for(let i=base;i<end;i++){crc^=bytes[i];for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
      if(token!==state.token) throw new Error('Generation cancelled.');
      await yieldUi();
    }
    return (crc^0xffffffff)>>>0;
  }
  async function buildZipFallback(files, token) {
    const enc = new TextEncoder(), parts=[], central=[]; let offset=0;
    const u16=(n)=>{const a=new Uint8Array(2);new DataView(a.buffer).setUint16(0,n,true);return a;};
    const u32=(n)=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n>>>0,true);return a;};
    const stamp=()=>{const d=new Date(),time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date=((Math.max(1980,d.getFullYear())-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();return{time,date};};
    for(let i=0;i<files.length;i++){
      if(token!==state.token) throw new Error('Generation cancelled.');
      const f=files[i],name=enc.encode(f.name),data=enc.encode(f.content),crc=await crc32Async(data,token),t=stamp();
      if(data.length>0xffffffff||offset>0xffffffff) throw new Error('ZIP64 size threshold exceeded.');
      const local=new Uint8Array(30+name.length),v=new DataView(local.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);v.setUint16(10,t.time,true);v.setUint16(12,t.date,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);v.setUint16(28,0,true);local.set(name,30);parts.push(local,data);
      const c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,t.time,true);cv.setUint16(14,t.date,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);c.set(name,46);central.push(c);offset+=local.length+data.length;progress(90+Math.round(9*(i+1)/files.length),'Assembling ZIP with safe fallback… '+(i+1)+'/'+files.length);await yieldUi();
    }
    const centralSize=central.reduce((n,a)=>n+a.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);ev.setUint16(20,0,true);return new Blob([...parts,...central,end],{type:'application/zip'});
  }
  function setBusy(flag) {
    state.busy = flag;
    ['tvxOutGenerateStandard','tvxOutGenerateAdvanced','tvxOutRunPreflight'].forEach(id => { const b=$(id); if(b)b.disabled=flag; });
    const cancel=$('tvxOutCancel'); if(cancel)cancel.disabled=!flag;
    const card=$('tvxEngineeringOutputCommandCenter'); if(card)card.dataset.busy=flag?'true':'false';
  }
  async function runPreflight() {
    const model=getModel(); const errors=modelReadiness(model); const api=snapshotApis();
    const checks=[
      ['Section 01 calculated model',!errors.length,errors.join(' ') || 'Current model API returned a project model.'],
      ['Native 2D/3D DXF builders',!!(api.studio?.buildPlanDxf&&api.studio?.buildDxf),'Checks that existing model-based CAD builders are exposed.'],
      ['Engineering report builder',!!api.studio?.buildHtmlReport,'Checks existing Engineering Studio report API.'],
      ['Automated review module',!!api.automation,'Review readiness is evidence-based, not a design approval.'],
      ['Room-aware floor coordination',!!api.floors,'Optional separate floor-coordination model; absence will be reported, not fabricated.'],
      ['Reinforcement/BBS module',!!api.reinforcement,'Availability does not mean a linked verified member design exists.'],
      ['Web Worker for ZIP',('Worker' in window),'If unavailable, an asynchronous main-thread ZIP fallback is used.']
    ];
    const host=$('tvxOutPreflight');
    if(host)host.innerHTML=checks.map(x=>`<div class="tvx-out-check ${x[1]?'pass':'warn'}"><b>${x[1]?'PASS':'CHECK'}</b><span>${esc(x[0])}</span><small>${esc(x[2])}</small></div>`).join('');
    const ok=!errors.length;
    status(ok?'Preflight complete. The current model is ready for a source-derived output bundle.':'Preflight blocked: calculate a valid Section 01 model first.',''+(ok?'success':'warn'));
    return {ok,checks,errors};
  }
  async function generate(mode) {
    if(state.busy) return;
    const startFingerprint=fingerprint();
    if(!startFingerprint) { await runPreflight(); status('Output not generated: no current Section 01 model.','error'); return; }
    if(state.cache && state.cache.fingerprint===startFingerprint && state.cache.mode===mode && state.cache.blob) {
      downloadBlob(state.cache.blob,`TERRAVEX-ENGINEERING-${mode.toUpperCase()}-OUTPUT-${startFingerprint}.zip`);
      status('Downloaded cached output bundle for the same model revision. No builders were rerun.','success');
      progress(100,'Cache hit · same project fingerprint'); return;
    }
    setBusy(true); const token=++state.token; const start=performance.now();
    progress(1,'Starting model-consistent output generation…'); status('Capturing one model revision. Existing solvers will not be rerun automatically.','info');
    try {
      const bucket=await collectArtifacts(mode,token);
      if(token!==state.token) throw new Error('Generation cancelled.');
      const endFingerprint=fingerprint(); if(endFingerprint!==bucket.manifest.modelFingerprint) throw new Error('Project changed before ZIP packaging. Output cancelled as stale.');
      progress(90,'Sending output files to ZIP worker…'); await yieldUi();
      let blob;
      try { blob=await buildZipWithWorker(bucket.files,token); }
      catch(workerError) { if(token!==state.token) throw workerError; status('Worker unavailable; using safe asynchronous ZIP fallback.','warn'); blob=await buildZipFallback(bucket.files,token); }
      if(token!==state.token) throw new Error('Generation cancelled.');
      if(blob.size>LIMITS.totalBytes) throw new Error('Final ZIP exceeds the 80 MB resource-safe output limit. Export the large drawing separately.');
      const elapsed=((performance.now()-start)/1000).toFixed(2);
      state.cache={fingerprint:startFingerprint,mode,blob,createdAt:nowIso(),manifest:bucket.manifest}; state.lastManifest=bucket.manifest;
      const summary=$('tvxOutSummary'); if(summary)summary.innerHTML=`<b>${bucket.files.length} files packaged · ${(blob.size/1048576).toFixed(2)} MB · ${elapsed}s</b><span>${bucket.manifest.gaps.length} missing / gated items recorded · ${bucket.warnings.length} warnings · revision ${esc(startFingerprint)}</span><span class="tvx-out-classification">${esc(bucket.manifest.classification)}</span>`;
      progress(100,'Complete · one captured model revision');
      downloadBlob(blob,`TERRAVEX-ENGINEERING-${mode.toUpperCase()}-OUTPUT-${startFingerprint}.zip`);
      status('Output ZIP generated. Open 00-START-HERE/README-OPEN-FIRST.html and review OUTPUT-GAP-REGISTER.csv.','success');
      window.dispatchEvent(new CustomEvent('terravex:engineering-output-generated',{detail:{version:VERSION,fingerprint:startFingerprint,mode,fileCount:bucket.files.length,bytes:blob.size,elapsedSeconds:Number(elapsed),gaps:bucket.manifest.gaps.length}}));
    } catch (error) {
      progress(0,'Not completed'); status(error.message || 'Engineering output generation failed.','error');
      const summary=$('tvxOutSummary'); if(summary)summary.textContent='No ZIP was issued. Correct the reported issue and run again.';
    } finally { if(state.worker){try{state.worker.terminate();}catch(_){}state.worker=null;} setBusy(false); }
  }
  function invalidate(reason) {
    state.cache=null;
    const sum=$('tvxOutSummary'); if(sum)sum.textContent='Project inputs changed. Previous output cache has been invalidated.';
    status(reason || 'Project inputs changed; generate a fresh output bundle.','warn');
  }
  function init() {
    const root=$('tvxEngineeringOutputCommandCenter'); if(!root)return;
    $('tvxOutGenerateStandard')?.addEventListener('click',()=>generate('standard'));
    $('tvxOutGenerateAdvanced')?.addEventListener('click',()=>generate('advanced'));
    $('tvxOutRunPreflight')?.addEventListener('click',runPreflight);
    $('tvxOutCancel')?.addEventListener('click',()=>{state.token++; if(state.worker){state.worker.terminate();state.worker=null;} state.cache=null; setBusy(false); progress(0,'Cancelled'); status('Generation cancelled. No package was issued.','warn');});
    const engineeringPage=$('page-engineering');
    engineeringPage?.addEventListener('input',e=>{if(e.target?.matches?.('input,select,textarea')){clearTimeout(state.changeTimer);state.changeTimer=setTimeout(()=>invalidate('Engineering input changed. Cached output invalidated.'),180);}},true);
    engineeringPage?.addEventListener('change',e=>{if(e.target?.matches?.('input,select,textarea'))invalidate('Engineering selection changed. Cached output invalidated.');},true);
    ['terravex:design-catalog-selected','terravex:reinforcement-package-updated','terravex:engineering-audit-updated','terravex:engineering-workflow-updated','terravex:engineering-solver-job-updated','terravex:engineering-job-completed','terravex:floor-coordination-updated','terravex:footprint-selection-applied'].forEach(name=>window.addEventListener(name,()=>invalidate('A linked design or engineering result changed. Cached output invalidated.')));
    $('engCalculate')?.addEventListener('click',()=>setTimeout(()=>{invalidate('Section 01 calculation completed. Generate a new output package.');runPreflight();},0),true);
    $('tvxPdfCatalogGeneratePack')?.addEventListener('click',()=>setTimeout(()=>invalidate('Design composition committed. Generate a new output package.'),0),true);
    runPreflight();
  }
  const api={version:VERSION,fingerprint,runPreflight,generate,invalidate,getLastManifest:()=>state.lastManifest,getCacheInfo:()=>state.cache?{fingerprint:state.cache.fingerprint,mode:state.cache.mode,createdAt:state.cache.createdAt,bytes:state.cache.blob.size}:null,limits:{...LIMITS}};
  window.TERRAVEX_ENGINEERING_OUTPUT_V138=api;
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
