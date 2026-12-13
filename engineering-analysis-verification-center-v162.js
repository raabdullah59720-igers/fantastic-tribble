/* TERRAVEX v162.0.0 — Engineering Analysis & Verification Center
 * Additive internal workspace module. Local-first. Never treats a generic drawing as a complete FEM/BIM model.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';
  const VERSION = '162.0.0';
  const SCHEMA = 'TERRAVEX-2D-FRAME-1.0';
  const UNIT_BASIS = 'm-kN';
  const EPS = 1e-9;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const finite = value => Number.isFinite(Number(value));
  const fmt = (value, digits = 3) => finite(value) ? Number(value).toLocaleString('en-US', { maximumFractionDigits: digits }) : '—';
  const dist3 = (a, b) => Math.hypot((a[0] || 0) - (b[0] || 0), (a[1] || 0) - (b[1] || 0), (a[2] || 0) - (b[2] || 0));
  const safeName = value => String(value || 'TERRAVEX').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72) || 'TERRAVEX';

  function analyzeGeometry(dxf) {
    if (!dxf || !Array.isArray(dxf.paths) || !dxf.paths.length) throw new Error('No parsed DXF geometry is available. Upload a readable ASCII DXF with supported geometric entities.');
    const paths = dxf.paths;
    let pointCount = 0, segmentCount = 0, zeroLengthSegments = 0, closedPaths = 0, duplicatePaths = 0, nonFinitePoints = 0;
    let totalLength = 0, closedArea = 0;
    const layerStats = new Map();
    const seen = new Set();
    const geometryIssues = [];
    for (const path of paths) {
      const pts = Array.isArray(path.points) ? path.points : [];
      const layer = String(path.layer || '0');
      const stats = layerStats.get(layer) || { layer, paths:0, points:0, segments:0 };
      stats.paths += 1; stats.points += pts.length;
      pointCount += pts.length;
      for (const p of pts) if (!Array.isArray(p) || p.length < 2 || !p.every(finite)) nonFinitePoints++;
      const usable = pts.filter(p => Array.isArray(p) && p.length >= 2 && p.every(finite)).map(p => [Number(p[0]), Number(p[1]), Number(p[2] || 0)]);
      const key = usable.map(p => p.map(n => Number(n.toFixed(6))).join(',')).join(';') + `|${layer}`;
      if (usable.length > 1) {
        const reversed = usable.slice().reverse().map(p => p.map(n => Number(n.toFixed(6))).join(',')).join(';') + `|${layer}`;
        if (seen.has(key) || seen.has(reversed)) duplicatePaths++;
        seen.add(key);
      }
      for (let i = 1; i < usable.length; i++) {
        const len = dist3(usable[i - 1], usable[i]);
        segmentCount++; stats.segments++; totalLength += len;
        if (len <= EPS) zeroLengthSegments++;
      }
      const isClosed = usable.length >= 4 && dist3(usable[0], usable[usable.length - 1]) <= Math.max(EPS, Number(dxf.tolerance) || 1e-7);
      if (isClosed) {
        closedPaths++;
        let area = 0;
        for (let i = 1; i < usable.length; i++) area += usable[i - 1][0] * usable[i][1] - usable[i][0] * usable[i - 1][1];
        closedArea += Math.abs(area / 2);
      }
      if (usable.length === 0) geometryIssues.push(`Layer ${layer}: path ${path.type || 'UNKNOWN'} has no usable coordinate points.`);
      layerStats.set(layer, stats);
    }
    const bounds = dxf.bounds || { min:[0,0,0], max:[0,0,0], span:[0,0,0] };
    const span = Array.isArray(bounds.span) ? bounds.span.map(Number) : [0,0,0];
    const extentsValid = span.length >= 3 && span.every(v => Number.isFinite(v) && v >= 0) && (span[0] > EPS || span[1] > EPS || span[2] > EPS);
    const unsupported = Number(dxf.unsupportedCount || 0);
    const blocks = Number(dxf.insertCount || 0);
    const annotations = Number(dxf.annotationCount || 0);
    const unitKnown = Number.isInteger(dxf.insUnits) && dxf.insUnits >= 1 && dxf.insUnits <= 20;
    const hasZ = !!dxf.hasZ;
    const checks = [
      { id:'geometry', label:'Supported geometry extracted', status:paths.length ? 'PASS' : 'BLOCKED', detail:`${paths.length} drawable paths and ${segmentCount} line segments were extracted from the source DXF.` },
      { id:'coordinates', label:'Coordinate integrity', status:nonFinitePoints === 0 && extentsValid ? 'PASS' : 'FAIL', detail:`${nonFinitePoints} non-finite points; extents ${extentsValid ? 'non-zero / finite' : 'invalid or degenerate'}.` },
      { id:'units', label:'Declared drawing units', status:unitKnown ? 'PASS' : 'OPEN', detail:unitKnown ? `DXF INSUNITS code ${dxf.insUnits} (${dxf.units || 'declared'}).` : 'Drawing units are unspecified or unsupported. Metric geometry and quantities cannot be assumed.' },
      { id:'z', label:'3D elevation data', status:hasZ ? 'PASS' : 'OPEN', detail:hasZ ? `Non-zero Z range detected: ${fmt(span[2], 4)} drawing units.` : 'No non-zero Z range detected. 3D DXF export will retain planar geometry at Z=0; no building height or floor elevations are inferred.' },
      { id:'degenerate', label:'Degenerate / zero-length geometry', status:zeroLengthSegments === 0 && nonFinitePoints === 0 ? 'PASS' : 'CHECK', detail:`${zeroLengthSegments} zero-length segments and ${nonFinitePoints} invalid coordinate points detected.` },
      { id:'duplicates', label:'Duplicate path screening', status:duplicatePaths === 0 ? 'PASS' : 'CHECK', detail:`${duplicatePaths} repeated path signature(s) found within the same layer. Verify whether these are intentional overlays.` },
      { id:'closed', label:'Closed boundary candidates', status:closedPaths ? 'INFO' : 'OPEN', detail:`${closedPaths} closed path candidate(s) detected. Closure alone does not prove a legal site boundary, room boundary or valid structural section.` },
      { id:'unsupported', label:'Unsupported / omitted DXF objects', status:(unsupported + blocks + annotations) === 0 ? 'PASS' : 'OPEN', detail:`${unsupported} unsupported entities, ${blocks} INSERT blocks not expanded, ${annotations} annotation / complex entities omitted from normalized review exports.` }
    ];
    if (geometryIssues.length) checks.push({ id:'path-errors', label:'Path extraction issues', status:'CHECK', detail:geometryIssues.slice(0, 8).join(' ') });
    return {
      schema:'TERRAVEX-DXF-GEOMETRY-AUDIT-1.0', generatedAt:new Date().toISOString(), sourceName:dxf.name || 'Uploaded DXF',
      entityCount:Number(dxf.entityCount || 0), pathCount:paths.length, pointCount, segmentCount, layerCount:Number(dxf.layerCount || layerStats.size),
      units:dxf.units || 'Unspecified', insUnits:dxf.insUnits ?? null, bounds:{ min:bounds.min || null, max:bounds.max || null, span }, hasZ,
      totalPolylineLength:totalLength, closedPathCount:closedPaths, totalClosedPlanArea:closedArea, zeroLengthSegments, duplicatePaths, nonFinitePoints,
      unsupportedCount:unsupported, insertCount:blocks, annotationCount:annotations,
      layerStats:[...layerStats.values()].sort((a,b)=>b.paths-a.paths), checks,
      status:checks.some(x=>x.status==='FAIL'||x.status==='BLOCKED') ? 'GEOMETRY REVIEW FAILED' : checks.some(x=>['OPEN','CHECK'].includes(x.status)) ? 'GEOMETRY REVIEW · OPEN ITEMS' : 'GEOMETRY REVIEW COMPLETE',
      limitations:[
        'This review analyses only geometric entity types extracted by the existing Engineering Project Workspace ASCII-DXF parser.',
        'Blocks/INSERTs are counted but not expanded; TEXT/MTEXT/DIMENSION and other complex entities are not preserved in normalized review DXF exports.',
        'ARC and CIRCLE source entities may be represented in the parser as sampled polylines; export is a geometry-review copy, not a byte-identical DXF round trip.',
        'Closed polylines and extents are not proof of cadastral, architectural or structural correctness.',
        'A DXF drawing does not provide complete material grades, supports, load cases, section properties or code basis unless supplied separately.'
      ]
    };
  }

  function validateFrameModel(raw, solverApi) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Structural model JSON must be a JSON object.');
    if (raw.schema !== SCHEMA) throw new Error(`Unsupported model schema. Required schema is ${SCHEMA}.`);
    if (raw.units !== UNIT_BASIS) throw new Error(`Unit declaration must be exactly "${UNIT_BASIS}" (node coordinates m; forces kN; moments kN·m; E GPa; A mm²; I mm⁴; depth mm).`);
    const model = raw.model && typeof raw.model === 'object' ? raw.model : raw;
    if (!Array.isArray(model.nodes) || !Array.isArray(model.members)) throw new Error('Model must include nodes[] and members[] arrays.');
    if (!solverApi || typeof solverApi.normalizeModel !== 'function' || typeof solverApi.analyze !== 'function') throw new Error('Existing TERRAVEX v92 structural solver is not available in this app session.');
    const normalized = solverApi.normalizeModel({ title:model.title || raw.title || 'Uploaded 2D Frame Model', nodes:model.nodes, members:model.members, combos:model.combos || [] });
    return { normalized, sourceBasis:raw.sourceBasis || null, notes:Array.isArray(raw.notes) ? raw.notes : [] };
  }

  function equilibriumChecks(report) {
    const rows = [];
    for (const result of report.results || []) {
      const eq = result.equilibrium || {};
      const required = ['residualFxKN','residualFyKN','residualMomentKNm','appliedFxKN','appliedFyKN','reactionFxKN','reactionFyKN','appliedMomentAboutOriginKNm','reactionMomentAboutOriginKNm'];
      const complete = required.every(key => Object.prototype.hasOwnProperty.call(eq, key) && Number.isFinite(Number(eq[key])));
      const fx = complete ? Math.abs(Number(eq.residualFxKN)) : NaN;
      const fy = complete ? Math.abs(Number(eq.residualFyKN)) : NaN;
      const mm = complete ? Math.abs(Number(eq.residualMomentKNm)) : NaN;
      const forceScale = complete ? Math.max(1, Math.abs(Number(eq.appliedFxKN)), Math.abs(Number(eq.appliedFyKN)), Math.abs(Number(eq.reactionFxKN)), Math.abs(Number(eq.reactionFyKN))) : NaN;
      const momentScale = complete ? Math.max(1, Math.abs(Number(eq.appliedMomentAboutOriginKNm)), Math.abs(Number(eq.reactionMomentAboutOriginKNm))) : NaN;
      const forceRel = complete ? Math.max(fx, fy) / forceScale : NaN;
      const momentRel = complete ? mm / momentScale : NaN;
      const passed = complete && Number.isFinite(forceRel) && Number.isFinite(momentRel) && forceRel <= 1e-8 && momentRel <= 1e-8;
      rows.push({ comboId:result.combo?.id || '—', comboName:result.combo?.name || 'Combination', residualFxKN:fx, residualFyKN:fy, residualMomentKNm:mm, relativeForceResidual:forceRel, relativeMomentResidual:momentRel, status:passed ? 'PASS' : 'CHECK', evidenceComplete:complete });
    }
    return rows;
  }

  function serializeReviewDxf(dxf, preserveZ) {
    if (!dxf || !Array.isArray(dxf.paths) || !dxf.paths.length) throw new Error('No parsed DXF geometry is available for export.');
    const paths = dxf.paths.filter(p => Array.isArray(p.points) && p.points.length > 0 && p.points.every(q => Array.isArray(q) && q.length >= 2 && q.every(finite)));
    if (!paths.length) throw new Error('No finite supported geometry was found for export.');
    const layerNames = [...new Set(paths.map(p => safeName(p.layer || '0').toUpperCase()))];
    if (!layerNames.includes('0')) layerNames.unshift('0');
    const unitCode = Number.isInteger(dxf.insUnits) && dxf.insUnits >= 0 ? dxf.insUnits : 0;
    const coords = paths.flatMap(p => p.points.map(q => [Number(q[0]), Number(q[1]), preserveZ ? Number(q[2] || 0) : 0]));
    const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
    for (const point of coords) for (let k=0;k<3;k++) { if(point[k]<min[k])min[k]=point[k]; if(point[k]>max[k])max[k]=point[k]; }
    const n = x => (Number(x) || 0).toFixed(9).replace(/(?:\.0+|(?:(\.\d*?)0+))$/, '$1').replace(/\.$/, '') || '0';
    const pair = (code, value) => `${code}\n${value}\n`;
    let out = pair(0,'SECTION') + pair(2,'HEADER') + pair(9,'$ACADVER') + pair(1,'AC1009') + pair(9,'$INSUNITS') + pair(70,unitCode);
    out += pair(9,'$EXTMIN') + pair(10,n(min[0])) + pair(20,n(min[1])) + pair(30,n(min[2]));
    out += pair(9,'$EXTMAX') + pair(10,n(max[0])) + pair(20,n(max[1])) + pair(30,n(max[2])) + pair(0,'ENDSEC');
    out += pair(0,'SECTION') + pair(2,'TABLES') + pair(0,'TABLE') + pair(2,'LAYER') + pair(70,layerNames.length);
    layerNames.forEach((layer,index) => { out += pair(0,'LAYER') + pair(2,layer) + pair(70,0) + pair(62,index===0?7:((index*3)%7)+1) + pair(6,'CONTINUOUS'); });
    out += pair(0,'ENDTAB') + pair(0,'ENDSEC') + pair(0,'SECTION') + pair(2,'ENTITIES');
    let exportedPaths = 0, exportedVertices = 0;
    for (const path of paths) {
      const points = path.points.map(q => [Number(q[0]), Number(q[1]), preserveZ ? Number(q[2] || 0) : 0]);
      const layer = safeName(path.layer || '0').toUpperCase();
      if (points.length === 1) {
        out += pair(0,'POINT') + pair(8,layer) + pair(10,n(points[0][0])) + pair(20,n(points[0][1])) + pair(30,n(points[0][2]));
        exportedPaths++; exportedVertices++; continue;
      }
      const closed = points.length > 2 && dist3(points[0], points[points.length - 1]) <= 1e-7;
      const flags = (closed ? 1 : 0) | (preserveZ ? 8 : 0);
      out += pair(0,'POLYLINE') + pair(8,layer) + pair(66,1) + pair(70,flags) + pair(10,0) + pair(20,0) + pair(30,0);
      for (const p of points) {
        out += pair(0,'VERTEX') + pair(8,layer) + pair(70,preserveZ ? 32 : 0) + pair(10,n(p[0])) + pair(20,n(p[1])) + pair(30,n(p[2]));
        exportedVertices++;
      }
      out += pair(0,'SEQEND') + pair(8,layer);
      exportedPaths++;
    }
    out += pair(0,'ENDSEC') + pair(0,'EOF');
    return { text:out, exportedPaths, exportedVertices, preserveZ:!!preserveZ, sourceHasZ:!!dxf.hasZ, planar3d:!!preserveZ && !dxf.hasZ, units:dxf.units || 'Unspecified' };
  }

  function buildCsv(audit) {
    const rows = [['Check ID','Check','Status','Detail']];
    for (const group of audit?.groups || []) for (const item of group.checks || []) rows.push([item.id || '',item.label || '',item.status || '',item.detail || '']);
    return rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g,'""')}"`).join(',')).join('\r\n');
  }

  function reportHtml(audit) {
    const g = audit.geometry, s = audit.structural, c = audit.contextAudit;
    const rows = (audit.groups || []).flatMap(group => (group.checks || []).map(item => `<tr><td>${esc(group.title)}</td><td>${esc(item.label)}</td><td class="${esc(String(item.status).toLowerCase())}">${esc(item.status)}</td><td>${esc(item.detail)}</td></tr>`)).join('');
    const structuralSummary = s?.report ? `<p><b>Solver:</b> ${esc(s.report.solver)} · ${s.report.model.nodeCount} nodes · ${s.report.model.memberCount} members · ${s.report.results.length} load combinations.</p><table><thead><tr><th>Combination</th><th>Max |M| (kN·m)</th><th>Max |V| (kN)</th><th>Max deflection (mm)</th><th>Equilibrium</th></tr></thead><tbody>${s.report.results.map((r,i)=>{const eq=(s.equilibrium||[])[i];return `<tr><td>${esc(r.combo.name)}</td><td>${fmt(Math.abs(r.maxMomentKNm.value),4)}</td><td>${fmt(Math.abs(r.maxShearKN.value),4)}</td><td>${fmt(Math.abs(r.maxDeflectionM.value)*1000,4)}</td><td>${esc(eq?.status||'NOT CHECKED')}</td></tr>`;}).join('')}</tbody></table>` : `<p>Structural FEM: ${esc(s?.status || 'NOT RUN')} — ${esc(s?.reason || 'No schema-valid 2D frame model was supplied.')}</p>`;
    const contextSummary = c ? `<h2>Existing Engineering Studio verification supplement</h2><p>${esc(c.overallStatus || 'NOT AVAILABLE')} · ${esc(c.generatedAt || '')}</p><p>This is the existing Section 01 / current-project audit, separate from the uploaded-DXF geometry review. It does not certify the uploaded drawing.</p>` : '';
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(audit.project)} · TERRAVEX Engineering Review</title><style>body{font:14px/1.5 Arial,Helvetica,sans-serif;color:#1c2a37;max-width:1200px;margin:28px auto;padding:0 22px}h1,h2{color:#123f60}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12px}th,td{border:1px solid #ccd6df;padding:7px;text-align:left;vertical-align:top}th{background:#edf3f7}.warn{padding:12px;background:#fff3dd;border-left:4px solid #c18b37}.pass{color:#08744b}.fail,.blocked{color:#a21e24}.open,.check{color:#8a5914}.muted{color:#5b6d7d;font-size:12px}@media print{button{display:none}body{margin:0;max-width:none}}</style></head><body><h1>TERRAVEX — ENGINEERING ANALYSIS &amp; VERIFICATION REPORT</h1><h2>${esc(audit.project)}</h2><p>Generated: ${esc(audit.generatedAt)} · Review ID: ${esc(audit.id)} · Overall: <b>${esc(audit.status)}</b></p><div class="warn"><b>Engineering use boundary:</b> This report is a traceable preliminary review of the uploaded file(s) and the explicitly supplied supported calculation model. It is not a professional engineer's certificate, statutory code-compliance certificate, permit, construction approval or proof of 90%+ accuracy. Do not use for construction without complete project-specific analysis and independent professional review.</div><h2>Source files</h2><ul>${audit.sources.map(f=>`<li>${esc(f.name)} · ${esc(f.ext.toUpperCase())} · ${esc(f.status)} · ${esc(f.detail || '')}</li>`).join('') || '<li>No source files.</li>'}</ul><h2>Verification check register</h2><table><thead><tr><th>Discipline</th><th>Check</th><th>Status</th><th>Evidence / detail</th></tr></thead><tbody>${rows}</tbody></table><h2>Drawing geometry summary</h2>${g ? `<p>${esc(g.status)} · ${g.entityCount} DXF entities · ${g.pathCount} supported paths · ${g.layerCount} layers · ${esc(g.units)} · non-zero Z: ${g.hasZ?'YES':'NO'}.</p><p>Extents: X ${fmt(g.bounds?.min?.[0],4)} to ${fmt(g.bounds?.max?.[0],4)}; Y ${fmt(g.bounds?.min?.[1],4)} to ${fmt(g.bounds?.max?.[1],4)}; Z ${fmt(g.bounds?.min?.[2],4)} to ${fmt(g.bounds?.max?.[2],4)}.</p>` : '<p>No parsed DXF geometry.</p>'}<h2>Structural analysis</h2>${structuralSummary}${contextSummary}<h2>Mandatory limitations</h2><ul>${(audit.limitations || []).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="muted">TERRAVEX APEX v${VERSION} · Local browser review · Uploaded file bytes were processed in the current browser session.</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`;
  }

  function mount(root) {
    const doc = root.document;
    const host = doc.getElementById('tvxEngineeringAnalysisVerification');
    if (!host || host.dataset.mounted === 'true') return false;
    host.dataset.mounted = 'true';
    const $ = id => doc.getElementById(id);
    const state = { records:[], dxfRecord:null, modelRecord:null, dxf:null, geometry:null, structural:null, contextAudit:null, audit:null, stale:false, yaw:-0.7, pitch:0.62, zoom:1, drag:null, observer:null };
    const setText = (id, value) => { const node=$(id); if(node) node.textContent=String(value ?? ''); };
    const setHtml = (id, value) => { const node=$(id); if(node) node.innerHTML=value; };
    const toast = message => { if(typeof root.toast==='function') root.toast(message); else setText('tvxEavStatus',message); };
    const setStatus = (message, tone='partial') => { const node=$('tvxEavStatus'); if(node){node.textContent=message;node.dataset.tone=tone;} };
    const workspace = () => root.TERRAVEX_ENGINEERING_WORKSPACE || null;
    const refreshSnapshot = () => { try { return workspace()?.getDisciplineSnapshot?.() || null; } catch (_) { return null; } };
    const getRecord = id => state.records.find(r=>r.id===id) || null;
    function syncWorkspaceRecords() {
      const snapshot = refreshSnapshot();
      if (!snapshot || !Array.isArray(snapshot.files)) return;
      state.records = snapshot.files.map(record => ({...record}));
      renderFiles();
    }
    function bindTabs() {
      host.querySelectorAll('[data-eav-tab]').forEach(button => button.addEventListener('click', () => {
        const target=button.dataset.eavTab;
        host.querySelectorAll('[data-eav-tab]').forEach(b=>{const active=b===button;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));});
        host.querySelectorAll('[data-eav-panel]').forEach(panel=>{panel.hidden=panel.dataset.eavPanel!==target;});
      }));
    }
    function invalidate(reason) {
      if (!state.audit) return;
      state.stale=true;
      setStatus('RESULTS STALE · RE-RUN REVIEW','warn');
      setText('tvxEavFreshness',`STALE — ${reason || 'Project inputs changed.'}`);
    }
    function renderFiles() {
      const html = state.records.length ? state.records.map(record => {
        const selected = record.id===state.dxfRecord?.id || record.id===state.modelRecord?.id;
        return `<div class="tvx-eav-file ${selected?'selected':''}"><div class="tvx-eav-file-meta"><b>${esc(record.name)}</b><small>${esc(record.ext.toUpperCase())} · ${fmt(record.size/1024,1)} KB · ${esc(record.status || 'SOURCE RECEIVED')}</small><small>${esc(record.detail || '')}</small></div><div class="tvx-eav-file-actions">${record.ext==='dxf'?`<button type="button" class="btn" data-eav-use-dxf="${esc(record.id)}">Use drawing</button>`:''}${record.ext==='json'?`<button type="button" class="btn" data-eav-use-model="${esc(record.id)}">Use FEM model</button>`:''}</div></div>`;
      }).join('') : '<div class="tvx-eav-empty">No design files uploaded yet. Upload an ASCII DXF drawing and, when available, a schema-valid structural model JSON.</div>';
      setHtml('tvxEavFileList',html);
    }
    function selectDxf(record) {
      if(!record || record.ext!=='dxf' || !record.parsed) throw new Error('Select a successfully parsed ASCII DXF drawing first.');
      workspace()?.selectFileForWorkbench?.(record.id);
      state.dxfRecord=record; state.dxf=record.parsed; state.geometry=null; state.audit=null; state.stale=false;
      renderFiles(); drawViews(); renderGeometrySummary(); setStatus('DRAWING SELECTED · READY FOR GEOMETRY REVIEW','good');
    }
    function selectModel(record) {
      if(!record || record.ext!=='json' || !record.file) throw new Error('Select a JSON structural-model source first.');
      state.modelRecord=record; state.structural=null; state.audit=null; state.stale=false;
      renderFiles(); setText('tvxEavModelStatus',`FEM MODEL SELECTED · ${record.name}`); setStatus('STRUCTURAL MODEL SOURCE SELECTED','good');
    }
    function renderGeometrySummary() {
      const d=state.dxf;
      if(!d){setHtml('tvxEavGeometrySummary','<div class="tvx-eav-empty">Upload/select a parsed ASCII DXF to inspect geometry.</div>');return;}
      const b=d.bounds||{min:[0,0,0],max:[0,0,0]};
      setHtml('tvxEavGeometrySummary',`<div class="tvx-eav-metrics"><div><b>${d.entityCount||0}</b><small>DXF ENTITIES</small></div><div><b>${d.pathCount||d.paths?.length||0}</b><small>EXTRACTED PATHS</small></div><div><b>${d.layerCount||0}</b><small>LAYERS</small></div><div><b>${esc(d.units||'Unspecified')}</b><small>DECLARED UNITS</small></div></div><p class="tvx-eav-muted">X ${fmt(b.min?.[0],3)} → ${fmt(b.max?.[0],3)} · Y ${fmt(b.min?.[1],3)} → ${fmt(b.max?.[1],3)} · Z ${fmt(b.min?.[2],3)} → ${fmt(b.max?.[2],3)} · ${d.hasZ?'NON-ZERO Z PRESENT':'PLANAR / ZERO-Z SOURCE'}</p>`);
    }
    function canvasSize(canvas) {
      const rect=canvas.getBoundingClientRect();
      const width=Math.max(280,rect.width||640),height=Math.max(190,rect.height||300),ratio=Math.min(Number(root.devicePixelRatio)||1,1.5);
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
      const ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);return {ctx,width,height};
    }
    function draw2D() {
      const canvas=$('tvxEavPlanCanvas');if(!canvas)return;const {ctx,width,height}=canvasSize(canvas);
      ctx.fillStyle='#061321';ctx.fillRect(0,0,width,height);
      for(let x=0;x<width;x+=32){ctx.strokeStyle='rgba(126,165,197,.07)';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}
      for(let y=0;y<height;y+=32){ctx.strokeStyle='rgba(126,165,197,.07)';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
      const d=state.dxf;if(!d){ctx.fillStyle='#91a8bd';ctx.textAlign='center';ctx.font='12px sans-serif';ctx.fillText('Upload a supported ASCII DXF',width/2,height/2);return;}
      const min=d.bounds.min,max=d.bounds.max,dx=Math.max(max[0]-min[0],EPS),dy=Math.max(max[1]-min[1],EPS),pad=25,scale=Math.min((width-2*pad)/dx,(height-2*pad)/dy),ox=(width-dx*scale)/2,oy=(height-dy*scale)/2;
      d.paths.forEach((path,i)=>{const pts=path.points||[];if(!pts.length)return;const hue=(Array.from(String(path.layer||'0')).reduce((a,ch)=>a+ch.charCodeAt(0),i*31)%360);ctx.strokeStyle=`hsl(${hue} 68% 68%)`;ctx.lineWidth=1.25;ctx.beginPath();pts.forEach((p,j)=>{const x=ox+(p[0]-min[0])*scale,y=height-(oy+(p[1]-min[1])*scale);j?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();});
      ctx.fillStyle='#9ab2c8';ctx.font='10px sans-serif';ctx.textAlign='left';ctx.fillText(`${d.units||'UNSPECIFIED UNITS'} · TOP VIEW · SOURCE GEOMETRY`,12,height-10);
    }
    function draw3D() {
      const canvas=$('tvxEavWireCanvas');if(!canvas)return;const {ctx,width,height}=canvasSize(canvas);ctx.fillStyle='#061321';ctx.fillRect(0,0,width,height);
      const d=state.dxf;if(!d){ctx.fillStyle='#91a8bd';ctx.textAlign='center';ctx.font='12px sans-serif';ctx.fillText('3D wireframe awaits uploaded DXF',width/2,height/2);return;}
      const points=d.paths.flatMap(p=>p.points||[]);if(!points.length)return;
      const min=d.bounds.min,max=d.bounds.max,c=[0,1,2].map(k=>(min[k]+max[k])/2),yaw=state.yaw,pitch=state.pitch;
      const project=p=>{const x=p[0]-c[0],y=p[1]-c[1],z=(p[2]||0)-c[2],rx=x*Math.cos(yaw)-y*Math.sin(yaw),ry=x*Math.sin(yaw)+y*Math.cos(yaw),py=ry*Math.sin(pitch)-z*Math.cos(pitch);return [rx,py];};
      const projected=points.map(project);let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const p of projected){if(p[0]<minX)minX=p[0];if(p[0]>maxX)maxX=p[0];if(p[1]<minY)minY=p[1];if(p[1]>maxY)maxY=p[1];}const dx=Math.max(maxX-minX,EPS),dy=Math.max(maxY-minY,EPS),scale=Math.min((width-60)/dx,(height-55)/dy)*state.zoom,ox=width/2,oy=height/2;
      d.paths.forEach((path,i)=>{const pts=(path.points||[]).map(project);if(pts.length<2)return;const hue=(i*37)%360;ctx.strokeStyle=`hsl(${hue} 68% 70%)`;ctx.lineWidth=1.2;ctx.beginPath();pts.forEach((p,j)=>{const x=ox+p[0]*scale,y=oy-p[1]*scale;j?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();});
      ctx.fillStyle='#9ab2c8';ctx.font='10px sans-serif';ctx.textAlign='left';ctx.fillText(d.hasZ?'3D VIEW · SOURCE Z COORDINATES PRESERVED':'AXONOMETRIC VIEW · PLANAR SOURCE (Z=0)',12,height-10);
    }
    function drawViews(){draw2D();draw3D();}
    function renderChecks(audit) {
      const groups=audit?.groups||[];
      const count=groups.reduce((n,g)=>n+(g.checks||[]).length,0);
      const pass=groups.reduce((n,g)=>n+(g.checks||[]).filter(x=>x.status==='PASS').length,0);
      const open=groups.reduce((n,g)=>n+(g.checks||[]).filter(x=>['OPEN','CHECK','INFO'].includes(x.status)).length,0);
      setText('tvxEavCheckCount',String(count));setText('tvxEavPassCount',String(pass));setText('tvxEavOpenCount',String(open));
      const html=groups.map(g=>`<section class="tvx-eav-check-group"><h4>${esc(g.title)}</h4>${(g.checks||[]).map(c=>`<div class="tvx-eav-check"><span class="tvx-eav-check-dot ${esc(String(c.status).toLowerCase())}">${esc(c.status)}</span><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></div>`).join('')}</section>`).join('') || '<div class="tvx-eav-empty">No review has been run.</div>';
      setHtml('tvxEavCheckResults',html);
    }
    function currentContextAudit() {
      try {
        const accuracy=root.TERRAVEX_ENGINEERING_ACCURACY;
        if (accuracy && typeof accuracy.runFullAudit==='function') return accuracy.runFullAudit();
      } catch (error) { return {overallStatus:'SUPPLEMENT BLOCKED',error:String(error.message||error)}; }
      return null;
    }
    async function runAnalysis() {
      const button=$('tvxEavRun');if(button)button.disabled=true;
      try {
        state.geometry=state.dxf?analyzeGeometry(state.dxf):null;
        state.structural=null;
        const groups=[];
        if(state.geometry) groups.push({title:'CAD / DRAWING GEOMETRY',checks:state.geometry.checks});
        else groups.push({title:'CAD / DRAWING GEOMETRY',checks:[{id:'dxf-missing',label:'Uploaded drawing geometry',status:'OPEN',detail:'No supported ASCII DXF is selected. This does not block a separately supplied structural JSON model.'}]});
        if(state.modelRecord) {
          if(!$('tvxEavInputAck')?.checked) throw new Error('Before running FEM, confirm that model geometry, supports, loads, material and section data come from checked project records.');
          const rawText=await state.modelRecord.file.text();let raw;
          try{raw=JSON.parse(rawText);}catch{throw new Error('Structural model JSON is invalid JSON.');}
          const solver=root.TERRAVEX_STRUCTURAL_ANALYSIS_V92;
          const validated=validateFrameModel(raw,solver);
          const result=solver.analyze(validated.normalized);
          const eq=equilibriumChecks(result);
          state.structural={status:eq.every(x=>x.status==='PASS')?'2D FEM SOLVED · EQUILIBRIUM CHECK PASS':'2D FEM SOLVED · EQUILIBRIUM REVIEW',model:validated.normalized,report:result,equilibrium:eq,sourceName:state.modelRecord.name,scope:'Existing v92 first-order linear-elastic 2D frame FEM only.'};
          groups.push({title:'STRUCTURAL · EXISTING v92 2D FRAME FEM',checks:[
            {id:'fem-run',label:'2D frame analysis',status:'PASS',detail:`Solver completed ${result.results.length} load combination(s) for ${result.model.nodeCount} nodes and ${result.model.memberCount} frame members.`},
            {id:'equilibrium',label:'Global force / moment equilibrium',status:eq.every(x=>x.status==='PASS')?'PASS':'CHECK',detail:eq.map(x=>`${x.comboName}: Fx ${x.residualFxKN.toExponential(2)} kN; Fy ${x.residualFyKN.toExponential(2)} kN; M ${x.residualMomentKNm.toExponential(2)} kN·m (${x.status})`).join(' | ')},
            {id:'fem-scope',label:'Solver applicability boundary',status:'OPEN',detail:'2D first-order linear elastic frame only. P-Delta, 3D frame action, dynamic/seismic modal analysis, material nonlinearity and full code-compliance design are not included.'}
          ]});
        } else {
          groups.push({title:'STRUCTURAL ANALYSIS',checks:[{id:'frame-model-missing',label:'Structural FEM model',status:'BLOCKED',detail:`No ${SCHEMA} JSON model was uploaded. DXF geometry alone does not establish supports, member connectivity, section properties, material grade, actions or load combinations.`}]});
        }
        groups.push({title:'DISCIPLINE SOLVER READINESS',checks:[
          {id:'rcc',label:'RCC member design',status:'BLOCKED',detail:'Complete uploaded-model-driven RCC design is not connected to this subpanel. Existing v98 is a limited interactive member-check module; do not infer a building-wide RCC design from DXF geometry.'},
          {id:'steel',label:'Steel member / connection design',status:'BLOCKED',detail:'Complete project-driven steel member and connection design is not connected. Existing v97 contains selected checks only.'},
          {id:'geotech',label:'Geotechnical / foundation design',status:'BLOCKED',detail:'Requires project borehole / SPT / CPT / laboratory data and the required foundation-specific inputs. A drawing does not supply soil parameters.'},
          {id:'mep-fire',label:'MEP / Fire calculations',status:'BLOCKED',detail:'Complete service network sizing and fire-system calculation engines are not linked to this uploaded model workflow.'},
          {id:'bim',label:'Native BIM / full clash coordination',status:'OPEN',detail:'Current IFC intake is an entity inventory only. This subpanel does not create native RVT/IFC elements or claim full 3D BIM clash detection.'}
        ]});
        state.contextAudit=currentContextAudit();
        if(state.contextAudit) groups.push({title:'EXISTING ENGINEERING STUDIO SUPPLEMENT',checks:[{id:'studio-context',label:'Current Section 01 / project audit',status:state.contextAudit.overallStatus==='CHECKS PASSED'?'PASS':'OPEN',detail:`${state.contextAudit.overallStatus || 'Audit returned'} · This result describes the current Engineering Studio context, not independent validation of the uploaded DXF.`}]});
        const limitations=[
          'No universal 90%+ accuracy score is calculated. Accuracy must be measured separately against independent reference cases for each discipline.',
          'Only supported ASCII DXF geometry is parsed. DWG, RVT, PDF, raster drawings and IFC geometry are not interpreted as full CAD/BIM models by this module.',
          '2D frame FEM is run only when a schema-valid JSON model is explicitly supplied and the input acknowledgement is checked.',
          'The v92 structural solver is limited to small-displacement, first-order, linear-elastic 2D frame analysis (up to 20 input nodes, 24 input members and 12 load combinations) and its documented discretization limits.',
          'No complete RCC, steel, geotechnical, MEP, fire, 3D FEM, seismic dynamic or native BIM design certification is produced by this subpanel.',
          'Review DXF exports contain only supported extracted geometric paths. They do not recreate omitted blocks, dimensions, text or complex entities and are not full-fidelity CAD round trips.',
          'All results remain preliminary and require qualified independent professional review before permit or construction use.'
        ];
        const statuses=groups.flatMap(g=>g.checks||[]).map(c=>c.status);
        const status=statuses.includes('FAIL')?'REVIEW FAILED':statuses.includes('BLOCKED')?'ANALYSIS COMPLETE · BLOCKED DISCIPLINES':statuses.some(x=>['OPEN','CHECK'].includes(x))?'REVIEW COMPLETE · OPEN ITEMS':'REVIEW COMPLETE';
        state.audit={id:`TVX-EAV-${Date.now().toString(36).toUpperCase()}`,schema:'TERRAVEX-ENGINEERING-ANALYSIS-VERIFICATION-1.0',version:VERSION,generatedAt:new Date().toISOString(),project:$('tvxEavProject')?.value.trim()||$('tvxEpwProjectName')?.value.trim()||'Untitled Engineering Project',status,geometry:state.geometry,structural:state.structural,contextAudit:state.contextAudit,sources:state.records.map(r=>({name:r.name,ext:r.ext,size:r.size,status:r.status,detail:r.detail,hash:r.hash})),groups,limitations};
        state.stale=false;
        renderChecks(state.audit);
        setText('tvxEavResultHeadline',status);
        setText('tvxEavResultSub',`${groups.length} review groups · ${statuses.filter(x=>x==='PASS').length} PASS · ${statuses.filter(x=>['OPEN','CHECK','BLOCKED'].includes(x)).length} open / blocked item(s) · ${state.audit.generatedAt}`);
        setText('tvxEavFreshness','CURRENT · source snapshot captured for this review');
        setStatus(status,'good');
        doc.querySelector('[data-eav-tab="analysis"]')?.click();
      } catch (error) {
        state.audit=null;setStatus('ANALYSIS BLOCKED · INPUT / SOLVER REQUIREMENT','warn');setText('tvxEavResultHeadline','ANALYSIS NOT COMPLETED');setText('tvxEavResultSub',error.message||String(error));toast(error.message||String(error));
      } finally { if(button)button.disabled=false; }
    }
    function download(name, content, type) {
      const blob=content instanceof Blob?content:new Blob([content],{type:type||'text/plain;charset=utf-8'});
      const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;doc.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
    }
    function currentAuditForExport() {
      if(!state.audit) throw new Error('Run the analysis and verification review before exporting a report.');
      if(state.stale) throw new Error('Review results are STALE because a linked project input changed. Re-run the analysis before export.');
      return state.audit;
    }
    function bindUpload() {
      const input=$('tvxEavFiles'),drop=$('tvxEavDrop');
      const receive=async files=>{
        const list=[...(files||[])];if(!list.length)return;
        if(list.some(f=>f.size>120*1024*1024)) { toast('A file exceeds the existing Workspace 120 MB per-file limit.');return; }
        if(list.some(f=>f.name.toLowerCase().endsWith('.dxf')&&f.size>35*1024*1024)) { toast('ASCII DXF parsing is limited to 35 MB per file by the existing Workspace parser.');return; }
        if(list.some(f=>f.name.toLowerCase().endsWith('.json')&&f.size>15*1024*1024)) { toast('JSON source is limited to 15 MB by the existing Workspace parser.');return; }
        const api=workspace();if(!api?.addFiles||!api?.getDisciplineSnapshot) { setStatus('WORKSPACE INTAKE API UNAVAILABLE','warn');toast('Existing Engineering Project Workspace file-intake engine is not available.');return; }
        try {
          const before=api.getDisciplineSnapshot()?.files||[];
          const fresh=list.filter(f=>!before.some(x=>x.name===f.name&&x.size===f.size&&x.file?.lastModified===f.lastModified));
          if(fresh.length) await api.addFiles(fresh);
          const snap=api.getDisciplineSnapshot();
          const descriptors=list.map(f=>snap.files.find(x=>x.name===f.name&&x.size===f.size) || before.find(x=>x.name===f.name&&x.size===f.size)).filter(Boolean);
          const known=new Set(state.records.map(x=>x.id));
          state.records=[...state.records,...descriptors.filter(x=>!known.has(x.id))];
          const dxfs=descriptors.filter(x=>x.ext==='dxf'&&x.parsed);
          const models=descriptors.filter(x=>x.ext==='json');
          if(dxfs.length) selectDxf(dxfs[dxfs.length-1]);
          if(models.length) selectModel(models[models.length-1]);
          if(!descriptors.length) toast('No uploaded source was accepted by the Engineering Workspace parser.');
          renderFiles();setText('tvxEavUploadState',`${descriptors.length} file(s) linked to the shared Engineering Project Workspace. Uploaded bytes remain local to this browser session.`);
          setStatus('SOURCE FILES LINKED · READY FOR REVIEW','good');
        } catch(error) { setStatus('UPLOAD / INTAKE FAILED','warn');toast(error.message||String(error)); }
      };
      $('tvxEavChoose')?.addEventListener('click',()=>input?.click());
      input?.addEventListener('change',e=>{receive(e.target.files);e.target.value='';});
      drop?.addEventListener('click',e=>{if(!e.target.closest('button'))input?.click();});
      drop?.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input?.click();}});
      drop?.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over');});
      drop?.addEventListener('dragleave',()=>drop.classList.remove('over'));
      drop?.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('over');receive(e.dataTransfer?.files);});
    }
    function bindControls() {
      host.addEventListener('click',e=>{
        const useDxf=e.target.closest('[data-eav-use-dxf]');if(useDxf){try{const r=getRecord(useDxf.dataset.eavUseDxf);selectDxf(r);}catch(err){toast(err.message);}return;}
        const useModel=e.target.closest('[data-eav-use-model]');if(useModel){try{const r=getRecord(useModel.dataset.eavUseModel);selectModel(r);}catch(err){toast(err.message);}return;}
      });
      $('tvxEavRun')?.addEventListener('click',runAnalysis);
      $('tvxEavTemplate')?.addEventListener('click',()=>download('TERRAVEX-2D-FRAME-MODEL-TEMPLATE-v162.json',JSON.stringify(buildFrameTemplate(),null,2),'application/json'));
      $('tvxEavExport2D')?.addEventListener('click',()=>{try{const out=serializeReviewDxf(state.dxf,false);download(`${safeName(state.dxf.name)}-2D-REVIEW-R12.dxf`,out.text,'application/dxf;charset=utf-8');setText('tvxEavCadExportNote',`${out.exportedPaths} paths exported · unsupported / complex objects omitted. Geometry-review DXF only.`);}catch(e){toast(e.message);}});
      $('tvxEavExport3D')?.addEventListener('click',()=>{try{const out=serializeReviewDxf(state.dxf,true);download(`${safeName(state.dxf.name)}-3D-COORDINATE-REVIEW-R12.dxf`,out.text,'application/dxf;charset=utf-8');setText('tvxEavCadExportNote',out.planar3d?'Source had no non-zero Z. 3D DXF contains planar geometry at Z=0; no building height is inferred.':`${out.exportedPaths} paths exported with source Z coordinates preserved.`);}catch(e){toast(e.message);}});
      $('tvxEavReport')?.addEventListener('click',()=>{try{const a=currentAuditForExport();download(`${safeName(a.project)}-ENGINEERING-VERIFICATION-REPORT.html`,reportHtml(a),'text/html;charset=utf-8');}catch(e){toast(e.message);}});
      $('tvxEavJson')?.addEventListener('click',()=>{try{const a=currentAuditForExport();download(`${safeName(a.project)}-ENGINEERING-VERIFICATION-MANIFEST.json`,JSON.stringify(a,null,2),'application/json');}catch(e){toast(e.message);}});
      $('tvxEavCsv')?.addEventListener('click',()=>{try{const a=currentAuditForExport();download(`${safeName(a.project)}-ENGINEERING-CHECK-REGISTER.csv`,buildCsv(a),'text/csv;charset=utf-8');}catch(e){toast(e.message);}});
      $('tvxEavOpen')?.addEventListener('click',()=>host.scrollIntoView({behavior:'smooth',block:'start'}));
      $('tvxEavClear')?.addEventListener('click',()=>{state.records=[];state.dxfRecord=state.modelRecord=state.dxf=state.geometry=state.structural=state.audit=state.contextAudit=null;state.stale=false;renderFiles();renderGeometrySummary();drawViews();renderChecks(null);setText('tvxEavResultHeadline','AWAITING DESIGN INPUT');setText('tvxEavResultSub','Upload a drawing and/or a schema-valid structural model.');setText('tvxEavUploadState','No files linked yet.');setText('tvxEavModelStatus','NO STRUCTURAL MODEL SELECTED');setStatus('SESSION REVIEW CLEARED','partial');});
      $('tvxEavPlanFit')?.addEventListener('click',drawViews);
      const wire=$('tvxEavWireCanvas');
      wire?.addEventListener('pointerdown',e=>{state.drag={x:e.clientX,y:e.clientY};wire.setPointerCapture?.(e.pointerId);});
      wire?.addEventListener('pointermove',e=>{if(!state.drag)return;const dx=e.clientX-state.drag.x,dy=e.clientY-state.drag.y;state.drag={x:e.clientX,y:e.clientY};state.yaw+=dx*.009;state.pitch=Math.max(-1.2,Math.min(1.2,state.pitch+dy*.007));draw3D();});
      ['pointerup','pointercancel','lostpointercapture'].forEach(name=>wire?.addEventListener(name,()=>{state.drag=null;}));
      wire?.addEventListener('wheel',e=>{e.preventDefault();state.zoom=Math.max(.35,Math.min(4,state.zoom*(e.deltaY>0?.9:1.1)));draw3D();},{passive:false});
    }
    function listenForStale() {
      root.addEventListener('tvx:engineering-workspace-updated',()=>{syncWorkspaceRecords();if(state.audit)invalidate('Workspace source inventory changed.');});
      ['terravex:design-catalog-selected','terravex:engineering-audit-updated','terravex:engineering-workflow-updated','terravex:engineering-solver-job-updated','terravex:engineering-job-completed','terravex:floor-coordination-updated','terravex:footprint-selection-applied','tvx:live-model-sync-updated'].forEach(name=>root.addEventListener(name,()=>{if(state.audit)invalidate(`${name} event received`);}));
      doc.getElementById('page-engineering')?.addEventListener('input',()=>invalidate('Engineering Studio input changed.'),true);
      doc.getElementById('page-engineering')?.addEventListener('change',()=>invalidate('Engineering Studio selection changed.'),true);
    }
    function buildFrameTemplate() {
      const nodes=[{id:'N1',x:0,y:0,support:'pin',loads:[]},{id:'N2',x:6,y:0,support:'rollerY',loads:[]}];
      const members=[{id:'M1',ni:'N1',nj:'N2',E_GPa:200,A_mm2:10000,I_mm4:8000000,depth_mm:300,udl:{D:-10,L:0,W:0},pointLoads:[]}];
      const combos=[{id:'C1',name:'1.0D',D:1,L:0,W:0},{id:'C2',name:'1.2D + 1.6L',D:1.2,L:1.6,W:0},{id:'C3',name:'1.2D + 1.0L + 0.5W',D:1.2,L:1,W:.5}];
      return {schema:SCHEMA,units:UNIT_BASIS,title:'Replace with verified project frame model',sourceBasis:{project:'Enter project reference',drawing:'Enter drawing / revision',preparedBy:'Enter responsible preparer',verifiedInputs:false},nodes,members,combos,notes:['Illustrative schema template only. Replace all coordinates, supports, loads, material properties, section properties and combinations with project-verified data.','This schema drives the existing v92 2D linear-elastic frame solver only. It is not a full building structural model.']};
    }
    bindTabs();bindUpload();bindControls();listenForStale();renderFiles();renderGeometrySummary();drawViews();
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded',syncWorkspaceRecords,{once:true}); else syncWorkspaceRecords();
    const resizeObserver=typeof root.ResizeObserver==='function'?new root.ResizeObserver(()=>drawViews()):null;
    resizeObserver?.observe($('tvxEavPlanCanvas')?.parentElement || host);resizeObserver?.observe($('tvxEavWireCanvas')?.parentElement || host);state.observer=resizeObserver;
    root.addEventListener('pagehide',()=>{try{state.observer?.disconnect();}catch{}},{once:true});
    root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V162={version:VERSION,analyzeGeometry,validateFrameModel,serializeReviewDxf,getState:()=>({version:VERSION,uploadedCount:state.records.length,selectedDxf:state.dxfRecord?.name||null,selectedModel:state.modelRecord?.name||null,reviewStatus:state.audit?.status||'NOT_RUN',stale:state.stale}),runAnalysis,exportReport:()=>{const a=currentAuditForExport();return reportHtml(a);}};
    setStatus('READY · UPLOAD DESIGN TO START','good');
    return true;
  }

  return {version:VERSION,SCHEMA,UNIT_BASIS,analyzeGeometry,validateFrameModel,equilibriumChecks,serializeReviewDxf,buildCsv,reportHtml,mount};
});
