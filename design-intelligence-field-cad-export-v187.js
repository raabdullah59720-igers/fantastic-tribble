/* TERRAVEX DESIGN INTELLIGENCE FIELD CAD EXPORT v187.1.0
 * Additive package exporter for revision-matched v172 architectural geometry and
 * v185 construction-detail coordination. Existing exporters and engines remain untouched.
 * Missing/unsupported discipline geometry is retained as HOLD or documented as unavailable.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_DESIGN_INTELLIGENCE_FIELD_CAD_V187 = api;
  if (root && root.document) api.mount();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '187.1.0';
  const MAX_PACKAGE_BYTES = 256 * 1024 * 1024;
  const MAX_PACKAGE_FILES = 2000;
  const enc = () => new TextEncoder();
  const str = v => String(v == null ? '' : v);
  const isDxf = a => /\.dxf$/i.test(str(a && (a.name || a.path)));
  const safeName = v => str(v).normalize('NFKD').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'PROJECT';
  const bytesOf = v => typeof v === 'string' ? enc().encode(v) : v instanceof Uint8Array ? v : null;
  const pretty = v => JSON.stringify(v, null, 2) + '\n';
  const htmlEscape = v => str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;');

  function assertDependencies(deps) {
    for (const [key, fields] of Object.entries({
      studio: ['getLatest', 'getUnifiedProjectModel', 'buildPlanDxf', 'buildDxf'],
      geometryApi: ['buildArtifacts', 'getCurrent'],
      detailApi: ['buildArtifacts', 'createTemplate'],
      cadAudit: ['auditDxf', 'auditArtifacts', 'toCsv', 'toHtml'],
      zipCore: ['buildStoreZip']
    })) {
      const obj = deps[key];
      if (!obj) throw new Error('Required TERRAVEX source provider is unavailable: ' + key + '.');
      for (const field of fields) if (typeof obj[field] !== 'function') throw new Error('Required API is missing: ' + key + '.' + field + '.');
    }
    const requiredVersions = { geometryApi: '172.', detailApi: '185.', cadAudit: '186.', zipCore: '113.' };
    for (const [key, prefix] of Object.entries(requiredVersions)) {
      const version = str(deps[key] && deps[key].version);
      if (!version.startsWith(prefix)) throw new Error('Incompatible source engine: ' + key + ' ' + (version || 'VERSION NOT DECLARED') + '. Required ' + prefix.replace(/\.$/, '') + '.x. Keep the matching Terravex source module in the repository.');
    }
  }

  function assertSourceRevision(result, canonical, label, allowHold = false) {
    if (!result || !Array.isArray(result.artifacts)) throw new Error(label + ' returned no artifact register.');
    if (!result.modelRevision || String(result.modelRevision) !== String(canonical.revision)) {
      throw new Error(label + ' output revision does not match the active Section 01 revision. Export blocked to prevent mixed-revision CAD.');
    }
    if (!allowHold && result.validation && result.validation.ok === false) {
      throw new Error(label + ' source validation failed. Correct the source input before exporting.');
    }
  }

  function validatePackagePath(value) {
    const p = str(value).replace(/\\/g, '/');
    if (!p || p.startsWith('/') || /^\\\\/.test(p) || /^[A-Za-z]:/.test(p) || p.split('/').some(x => !x || x === '.' || x === '..')) {
      throw new Error('Unsafe package path rejected: ' + p);
    }
    if (/[\u0000-\u001f<>:\"|?*]/.test(p) || p.split('/').some(x => /[. ]$/.test(x))) {
      throw new Error('Package path contains characters unsupported by common Git/Windows extractors: ' + p);
    }
    return p;
  }

  function readEditorInput(doc, id, api, canonical, current, label) {
    const editor = doc && doc.getElementById(id);
    const raw = str(editor && editor.value).trim();
    if (!raw) return current ? { value: current, status: 'CURRENT_IMPORTED_INPUT', importedNow: false } : { value: null, status: 'INPUT_NOT_IMPORTED', importedNow: false };
    let validation;
    try {
      validation = api.importJSON(raw, canonical);
    } catch (error) {
      throw new Error(label + ' editor contains input that is invalid or stale for the current model. Correct it and validate again. ' + str(error.message));
    }
    const value = api.getCurrent(canonical);
    if (!value) throw new Error(label + ' input import completed but no current revision-matched input was returned.');
    return { value, status: 'EDITOR_INPUT_VALIDATED', importedNow: true, validation };
  }

  function resolveSourceModel(deps) {
    const model = deps.model || deps.studio.getLatest();
    if (!model) throw new Error('No current Section 01 design exists. Calculate the design before exporting Field CAD.');
    const canonical = deps.canonical || deps.studio.getUnifiedProjectModel(model);
    if (!canonical || canonical.valid !== true || canonical.geometry?.unit !== 'm' || (!Array.isArray(canonical.geometry?.buildingFootprint) || canonical.geometry.buildingFootprint.length < 3 || !canonical.geometry.buildingFootprint.every(p => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(v => Number.isFinite(Number(v)))))) {
      throw new Error('The current Section 01 model is not a valid metre-based canonical model. Correct the model before generating Field CAD.');
    }
    if (!canonical.revision) throw new Error('The canonical model has no revision identifier. Field CAD export is blocked to prevent mixed revisions.');
    return { model, canonical };
  }

  function annotateBaseDxf(base, automation, review, model, mode) {
    const content = str(base);
    if (!content.trim()) throw new Error('Section 01 ' + mode + ' DXF builder returned an empty drawing.');
    if (automation && typeof automation.appendDxfNotes === 'function' && review) {
      return str(automation.appendDxfNotes(content, review, model, mode));
    }
    return content;
  }

  function normalizeArtifact(artifact, prefix, sourceTag) {
    const rawName = str(artifact && artifact.name).replace(/\\/g, '/');
    if (!rawName || rawName.startsWith('/') || /^[A-Za-z]:/.test(rawName)) throw new Error('Absolute or empty source artifact path rejected: ' + rawName);
    const original = validatePackagePath(rawName);
    const content = artifact.content;
    if (typeof content !== 'string' && !(content instanceof Uint8Array)) {
      throw new Error('Source artifact has unsupported content: ' + original);
    }
    return {
      path: prefix + original,
      content,
      type: str(artifact.type || (isDxf(artifact) ? 'application/dxf' : 'application/octet-stream')),
      source: str(artifact.source || sourceTag),
      validation: str(artifact.validation || 'SOURCE_STATUS_NOT_DECLARED'),
      disciplinePath: original
    };
  }

  function collectArtifacts(result, prefix, is3DPath, sourceTag) {
    const artifacts = Array.isArray(result && result.artifacts) ? result.artifacts : [];
    return artifacts.filter(a => {
      if (!isDxf(a)) return true;
      const p = str(a.name).replace(/\\/g, '/');
      return is3DPath ? /(?:^|\/)03-3D\//i.test(p) || /(?:^|\/)08-3D\//i.test(p) : !/(?:^|\/)03-3D\//i.test(p) && !/(?:^|\/)08-3D\//i.test(p);
    }).map(a => normalizeArtifact(a, prefix, sourceTag));
  }

  function ensureUniqueAndBounded(files) {
    if (!Array.isArray(files) || !files.length) throw new Error('No CAD artifacts are available for packaging.');
    if (files.length > MAX_PACKAGE_FILES) throw new Error('Field CAD package exceeds the ' + MAX_PACKAGE_FILES + '-file safety limit.');
    const seen = new Set();
    let total = 0;
    for (const file of files) {
      const p = validatePackagePath(file.path);
      if (seen.has(p.toLowerCase())) throw new Error('Duplicate output path detected: ' + p);
      seen.add(p.toLowerCase());
      const bytes = bytesOf(file.content);
      if (!bytes) throw new Error('Unsupported package content for ' + p + '.');
      total += bytes.byteLength;
      if (total > MAX_PACKAGE_BYTES) throw new Error('Field CAD package exceeds the 256 MB safety limit.');
    }
    return { fileCount: files.length, totalBytes: total };
  }

  function auditPackage(files, deps, canonical, title, mode) {
    const dxfFiles = files.filter(f => /\.dxf$/i.test(f.path)).map(f => ({
      name: f.path,
      content: typeof f.content === 'string' ? f.content : new TextDecoder().decode(f.content),
      source: f.source,
      validation: f.validation
    }));
    if (!dxfFiles.length) throw new Error('No DXF drawings were generated for the ' + mode + ' package.');
    const audit = deps.cadAudit.auditArtifacts(dxfFiles, {
      mode: 'design-intelligence-' + mode,
      projectTitle: title,
      modelRevision: canonical.revision
    });
    if (!audit || !Array.isArray(audit.drawings) || !audit.summary) throw new Error('DXF QA engine returned an incomplete audit record. No ZIP was issued.');
    if (audit.drawings.length !== dxfFiles.length || Number(audit.summary.dxfCount) !== dxfFiles.length) {
      throw new Error('DXF QA audit count does not match the source drawing count. No ZIP was issued.');
    }
    const failed = audit.drawings.filter(d => d.status === 'FAIL' || d.status === 'ERROR');
    if (failed.length || (audit.hardFailures || []).length || Number(audit.summary.failedCount || 0) > 0) {
      const first = failed[0] || (audit.hardFailures || [])[0];
      throw new Error('DXF QA blocked the ' + mode + ' package: ' + (first ? first.path + ' · ' + (first.errors || []).slice(0, 2).join('; ') : 'one or more required drawing checks failed') + '. No ZIP was issued.');
    }
    return { audit, dxfFiles };
  }

  function buildReadme({ title, revision, mode, geometryState, detailState, geoResult, detailResult, audit, sourceCounts }) {
    const hold = (geoResult?.gaps || []).concat(detailResult?.gaps || []);
    const rows = (audit.drawings || []).map(d => '<tr><td>' + d.path.replace(/[&<>"']/g, '') + '</td><td>' + d.status + '</td><td>' + d.units + '</td><td>' + d.entityCount + '</td><td>' + d.nativeDimensions + '</td><td>' + d.threeDFaces + '</td></tr>').join('');
    const gapRows = hold.map(g => '<tr><td>' + str(g.discipline).replace(/[&<>"']/g, '') + '</td><td>' + str(g.status).replace(/[&<>"']/g, '') + '</td><td>' + str(g.required).replace(/[&<>"']/g, '') + '</td></tr>').join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Field CAD ${mode}</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1200px;margin:28px auto;padding:0 20px;color:#203342}h1,h2{color:#0c526c}table{border-collapse:collapse;width:100%;font-size:12px;margin:12px 0}td,th{border:1px solid #ccd7df;padding:7px;text-align:left;vertical-align:top}.warn{padding:12px;background:#fff4dc;border-left:4px solid #bd8c37}.metric{display:inline-block;padding:8px 12px;background:#eef4f7;margin:4px;border-radius:4px}</style></head><body><h1>TERRAVEX · DESIGN INTELLIGENCE FIELD CAD</h1><p><b>Project:</b> ${htmlEscape(title)} · <b>Model revision:</b> ${htmlEscape(revision)} · <b>Package:</b> ${mode.toUpperCase()}</p><div class="warn"><b>Engineering issue boundary:</b> Source-derived CAD only. This export is not a professional design certification, code-compliance approval, survey set-out certificate, authority approval, or Approved-for-Construction issue. Missing or unverified disciplines remain HOLD. Do not construct from HOLD, conceptual or schematic sheets.</div><div class="metric">v172 geometry: <b>${str(geometryState)}</b></div><div class="metric">v185 detail input: <b>${str(detailState)}</b></div><div class="metric">DXF drawings: <b>${(audit.drawings || []).length}</b></div><div class="metric">DXF entities: <b>${audit.summary.totalEntities}</b></div><div class="metric">Native dimensions: <b>${audit.summary.totalNativeDimensions}</b></div><div class="metric">3DFACE: <b>${audit.summary.total3DFaces}</b></div><div class="metric">Hold drawings: <b>${audit.summary.holdDrawingCount}</b></div><h2>Source and geometry scope</h2><ul><li>Section 01 base plan/massing is a concept review output; it does not replace discipline drawings.</li><li>v172 drawings use explicit, validated, current-revision architectural geometry in local XY metres, converted by the source engine to millimetres in DXF.</li><li>v185 drawings use explicit current-revision inputs for construction coordination. Structural, reinforcement, steel, site, MEP and fire geometry appears only when supplied and validated.</li><li>All generated layers and dimensions are retained in their individual source drawings. Separate sheets are deliberately not merged into one coordinate-confused DXF.</li><li>3DFACE records are faceted surfaces, not closed solids or semantic BIM. v185 3D coordination output is a wireframe/overlay, not a full BIM model.</li><li>DXF files are model-space outputs. True Paper Space layouts, plot styles and target-CAD print acceptance are not certified by this package.</li><li>Local project coordinates are not survey CRS / legal setting-out control unless separately established by a qualified surveyor.</li><li>Review all drawings in the target CAD application, verify scales, dimensions, source documents and applicable codes, then obtain required professional and authority approvals.</li></ul><h2>DXF structural QA</h2><table><thead><tr><th>Drawing</th><th>Audit status</th><th>Units</th><th>Entities</th><th>Native dimensions</th><th>3DFACE</th></tr></thead><tbody>${rows}</tbody></table><h2>Discipline gaps and HOLD items</h2><table><thead><tr><th>Discipline</th><th>Status</th><th>Required input/action</th></tr></thead><tbody>${gapRows || '<tr><td colspan="3">No gap records returned. This does not itself mean the design is approved.</td></tr>'}</tbody></table><h2>Source counts</h2><p>v172 artifacts: ${sourceCounts.v172}; v185 artifacts: ${sourceCounts.v185}; source revision: ${revision}.</p></body></html>`;
  }

  function buildOnePackage(mode, source, deps) {
    const { model, canonical, geometryState, detailState, geoResult, detailResult, base2D, base3D } = source;
    const title = str(canonical.project?.title || model.projectTitle || 'TERRAVEX PROJECT');
    const project = safeName(title);
    const modelRevision = safeName(canonical.revision);
    let files = [];

    if (mode === '2d' || mode === 'complete') {
      files.push({ path: '01-SECTION01-REVIEW/SECTION01-ANNOTATED-2D-REVIEW.dxf', content: base2D, type: 'application/dxf', source: 'TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf + current project audit', validation: 'CONCEPT_REVIEW_ONLY' });
      // false includes all non-DXF source registers and only non-3D DXFs.
      files = files.concat(collectArtifacts(geoResult, '02-V172-ARCHITECTURE/', false, 'TERRAVEX v172 revision-matched architectural geometry'));
      files = files.concat(collectArtifacts(detailResult, '03-V185-CONSTRUCTION-DETAILS/', false, 'TERRAVEX v185 explicit construction-detail coordination'));
    }

    if (mode === '3d' || mode === 'complete') {
      files.push({ path: '01-SECTION01-REVIEW/SECTION01-ANNOTATED-3D-MASSING.dxf', content: base3D, type: 'application/dxf', source: 'TERRAVEX_ENGINEERING_STUDIO.buildDxf + current project audit', validation: 'CONCEPT_MASSING_ONLY' });
      const geo3d = collectArtifacts(geoResult, mode === 'complete' ? '02-V172-ARCHITECTURE/' : '02-V172-ARCHITECTURAL-3D/', true, 'TERRAVEX v172 explicit architectural 3D geometry').filter(a => /\.dxf$/i.test(a.path));
      const detail3d = collectArtifacts(detailResult, mode === 'complete' ? '03-V185-CONSTRUCTION-DETAILS/' : '03-V185-COORDINATION-3D/', true, 'TERRAVEX v185 3D coordination wireframe').filter(a => /\.dxf$/i.test(a.path));
      files = files.concat(geo3d, detail3d);
    }

    if (mode === '3d') {
      // A 3D-only set still carries its source schedules, validation and gap evidence.
      files = files.concat(collectArtifacts(geoResult, '02-V172-SOURCE-RECORDS/', false, 'TERRAVEX v172 source validation and schedules').filter(a => !/\.dxf$/i.test(a.path)));
      files = files.concat(collectArtifacts(detailResult, '03-V185-SOURCE-RECORDS/', false, 'TERRAVEX v185 source validation and schedules').filter(a => !/\.dxf$/i.test(a.path)));
    }

    const qa = auditPackage(files, deps, canonical, title, mode);
    const gaps = (geoResult?.gaps || []).concat(detailResult?.gaps || []);
    const coverage = {
      schema: 'terravex.design-intelligence-field-cad-coverage.v187',
      version: VERSION,
      projectTitle: title,
      modelRevision: canonical.revision,
      packageMode: mode,
      geometryInput: geometryState,
      detailInput: detailState,
      v172: geoResult?.summary || null,
      v172Gaps: geoResult?.gaps || [],
      v185: detailResult?.summary || null,
      v185Gaps: detailResult?.gaps || [],
      dxfQaSummary: qa.audit.summary,
      limitation: 'Source and DXF-structure audit only; no engineering design approval is asserted.'
    };
    const records = files.map(f => ({ path: f.path, type: f.type, source: f.source, validation: f.validation, bytes: bytesOf(f.content).byteLength }));
    files.push({ path: '00-START-HERE/README-FIELD-CAD.html', content: buildReadme({ title, revision: canonical.revision, mode, geometryState, detailState, geoResult, detailResult, audit: qa.audit, sourceCounts: { v172: geoResult?.artifacts?.length || 0, v185: detailResult?.artifacts?.length || 0 } }), type: 'text/html;charset=utf-8' });
    files.push({ path: '00-START-HERE/SOURCE-AND-SCOPE-MANIFEST.json', content: pretty({ schema: 'terravex.design-intelligence-field-cad-manifest.v187', version: VERSION, generatedAt: new Date().toISOString(), projectTitle: title, modelRevision: canonical.revision, sourceEngines: { section01: 'existing engineering studio', v172: deps.geometryApi.version || '172.0.0', v185: deps.detailApi.version || '185.0.0', dxfAudit: deps.cadAudit.version || '186.0.0' }, geometryInput: geometryState, detailInput: detailState, modelUnit: canonical.geometry.unit, dxfUnit: 'mm where declared by source engines; the Section 01 review drawing retains its source engine unit setting', coordinateBasis: 'Section 01 local project XY unless a drawing specifically declares an external survey datum', artifacts: records, packageQa: qa.audit.summary, packageClassification: 'SOURCE-DERIVED CAD · REVIEW REQUIRED · NOT APPROVED FOR CONSTRUCTION' }), type: 'application/json;charset=utf-8' });
    files.push({ path: '09-DXF-QA/DXF-AUDIT.json', content: pretty(qa.audit), type: 'application/json;charset=utf-8' });
    files.push({ path: '09-DXF-QA/DXF-AUDIT.csv', content: deps.cadAudit.toCsv(qa.audit), type: 'text/csv;charset=utf-8' });
    files.push({ path: '09-DXF-QA/DXF-AUDIT.html', content: deps.cadAudit.toHtml(qa.audit), type: 'text/html;charset=utf-8' });
    files.push({ path: '09-DXF-QA/COVERAGE-AND-HOLD-REGISTER.json', content: pretty(coverage), type: 'application/json;charset=utf-8' });
    const bounds = ensureUniqueAndBounded(files);
    const zipInputs = files.map(f => ({ path: f.path, bytes: bytesOf(f.content) }));
    const zipBytes = deps.zipCore.buildStoreZip(zipInputs);
    if (!(zipBytes instanceof Uint8Array) || zipBytes.length < 22) throw new Error('The ZIP writer returned an invalid archive.');
    return {
      mode, fileCount: bounds.fileCount, totalBytes: bounds.totalBytes,
      zipBytes, zipBytesLength: zipBytes.byteLength,
      dxfCount: qa.audit.summary.dxfCount,
      entityCount: qa.audit.summary.totalEntities,
      holdCount: qa.audit.summary.holdDrawingCount,
      revision: canonical.revision,
      title,
      packageName: 'TERRAVEX-' + project + '-DESIGN-INTELLIGENCE-' + mode.toUpperCase() + '-FIELD-CAD-' + modelRevision + '-v187.1.zip',
      qa: qa.audit.summary,
      coverage
    };
  }

  function buildFieldPackages(deps, requestedMode) {
    deps = deps || {};
    if (requestedMode != null && !['2d', '3d', 'complete'].includes(requestedMode)) throw new Error('Unknown Field CAD package mode: ' + str(requestedMode));
    assertDependencies(deps);
    const { model, canonical } = resolveSourceModel(deps);
    const doc = deps.document || root?.document || null;
    const geometryCurrent = deps.geometryInput || deps.geometryApi.getCurrent(canonical);
    const geometrySource = readEditorInput(doc, 'tvxArchV172Editor', deps.geometryApi, canonical, geometryCurrent, 'Architectural v172 geometry');
    const geometryInput = geometrySource.value;
    let detailSource;
    const detailCurrent = deps.detailInput || (geometryInput ? deps.detailApi.getCurrent(canonical) : null);
    {
      const editor = doc && doc.getElementById('tvxDetailV185Editor');
      const raw = str(editor && editor.value).trim();
      if (raw) {
        try {
          const validation = deps.detailApi.importJSON(raw, canonical);
          const value = deps.detailApi.getCurrent(canonical);
          if (!value) throw new Error('No current revision-matched detail model was returned.');
          detailSource = { value, status: 'EDITOR_INPUT_VALIDATED', importedNow: true, validation };
        } catch (error) {
          throw new Error('Construction-detail v185 editor contains invalid or stale input. Correct it before exporting so entered details are not silently omitted. ' + str(error.message));
        }
      } else if (detailCurrent) {
        detailSource = { value: detailCurrent, status: 'CURRENT_IMPORTED_INPUT', importedNow: false };
      } else if (geometryInput) {
        detailSource = { value: deps.detailApi.createTemplate(canonical, geometryInput), status: 'EMPTY_TEMPLATE · MISSING DISCIPLINES REMAIN HOLD', importedNow: false };
      } else {
        detailSource = { value: null, status: 'UNAVAILABLE · CURRENT ARCHITECTURAL GEOMETRY REQUIRED', importedNow: false };
      }
    }

    const geoResult = deps.geometryApi.buildArtifacts(canonical, { geometryInput });
    let detailResult = null;
    if (geometryInput && detailSource.value) {
      detailResult = deps.detailApi.buildArtifacts(canonical, { geometryInput, detailInput: detailSource.value });
      if (detailResult.validation && detailResult.validation.ok === false) {
        throw new Error('Construction detail validation blocked this export. Correct the revision, units or geometry references before retrying.');
      }
    } else {
      detailResult = { version: deps.detailApi.version || '185.0.0', modelRevision: canonical.revision, artifacts: [{ name: '00-QUALITY/CONSTRUCTION-DETAIL-INPUT-HOLD.json', content: pretty({ status: 'HOLD · CURRENT v172 ARCHITECTURAL GEOMETRY REQUIRED', modelRevision: canonical.revision, required: 'Import and validate revision-matched room polygons, wall lines/thickness/heights and openings in Architectural Geometry Master v172 before construction-detail coordination.' }), type: 'application/json;charset=utf-8', source: 'Field CAD exporter', validation: 'INPUT_HOLD' }], gaps: [{ discipline: 'Construction Detail Coordination', status: 'HOLD · v172 GEOMETRY NOT CURRENT', required: 'Import and validate current revision-matched v172 architectural geometry.' }], validation: { ok: false, errors: [{ code: 'GEOMETRY_INPUT_REQUIRED' }] }, summary: { holdCount: 1, dxfCount: 0, classification: 'INPUT REQUIRED' } };
    }
    assertSourceRevision(geoResult, canonical, 'Architectural Geometry Master v172', !geometryInput);
    assertSourceRevision(detailResult, canonical, 'Construction Detail Coordination v185', !geometryInput);
    if (geometryInput && geoResult.validation && geoResult.validation.ok !== true) throw new Error('Current v172 geometry was present but did not pass source validation. Export blocked.');
    const base2D = annotateBaseDxf(deps.studio.buildPlanDxf(model), deps.automation, deps.review || deps.automation?.getStudioAudit?.(), model, '2D');
    const base3D = annotateBaseDxf(deps.studio.buildDxf(model), deps.automation, deps.review || deps.automation?.getStudioAudit?.(), model, '3D');
    const source = {
      model, canonical,
      geometryState: geometrySource.status,
      detailState: detailSource.status,
      geoResult, detailResult, base2D, base3D,
      review: deps.review || deps.automation?.getStudioAudit?.() || null
    };
    const packages = {};
    const modes = requestedMode ? [requestedMode] : ['2d', '3d', 'complete'];
    for (const mode of modes) packages[mode === '2d' ? 'twoD' : mode === '3d' ? 'threeD' : 'complete'] = buildOnePackage(mode, source, deps);
    return { version: VERSION, modelRevision: canonical.revision, projectTitle: source.canonical.project?.title || model.projectTitle, geometryState: source.geometryState, detailState: source.detailState, sourceCounts: { v172: geoResult.artifacts.length, v185: detailResult.artifacts.length }, packages };
  }

  function downloadPackage(pkg, doc, win) {
    const d = doc || root?.document;
    const w = win || root;
    if (!d || !w || !w.URL || typeof w.URL.createObjectURL !== 'function' || typeof w.Blob !== 'function') throw new Error('Browser Blob download APIs are unavailable.');
    const blob = new w.Blob([pkg.zipBytes], { type: 'application/zip' });
    const url = w.URL.createObjectURL(blob);
    const a = d.createElement('a');
    a.href = url;
    a.download = pkg.packageName;
    a.rel = 'noopener';
    a.style.display = 'none';
    d.body.appendChild(a);
    try { a.click(); }
    finally { a.remove(); w.setTimeout(() => w.URL.revokeObjectURL(url), 30000); }
    return { name: pkg.packageName, bytes: pkg.zipBytesLength };
  }

  function runtimeDependencies() {
    return {
      studio: root?.TERRAVEX_ENGINEERING_STUDIO,
      automation: root?.TERRAVEX_ENGINEERING_AUTOMATION,
      geometryApi: root?.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172,
      detailApi: root?.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185,
      cadAudit: root?.TERRAVEX_DXF_DETAIL_COMPLETENESS_V186,
      zipCore: root?.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113,
      document: root?.document
    };
  }

  let observer = null;
  function mount() {
    const doc = root?.document;
    if (!doc || !doc.documentElement) return false;
    const host = doc.getElementById('tvxStudioAutoReview');
    if (host && host.dataset.tvxFieldCadBound !== '1') {
      host.dataset.tvxFieldCadBound = '1';
      host.addEventListener('click', event => {
        const button = event.target && event.target.closest && event.target.closest('[data-tvx-di-fieldcad]');
        if (!button || !host.contains(button)) return;
        event.preventDefault();
        const mode = button.getAttribute('data-tvx-di-fieldcad');
        const label = mode === '2d' ? '2D FIELD CAD' : mode === '3d' ? '3D FIELD CAD' : 'COMPLETE FIELD CAD';
        const status = doc.getElementById('tvxDiFieldCadStatusV187');
        const original = button.textContent;
        button.disabled = true;
        button.textContent = 'BUILDING ' + label + '…';
        try {
          const deps = runtimeDependencies();
          const built = buildFieldPackages(deps, mode);
          const pkg = mode === '2d' ? built.packages.twoD : mode === '3d' ? built.packages.threeD : built.packages.complete;
          const receipt = downloadPackage(pkg, doc, root);
          if (status) status.textContent = 'DOWNLOAD STARTED · ' + receipt.name + ' · ' + pkg.dxfCount + ' DXF · ' + pkg.fileCount + ' FILES · ' + pkg.qa.classification;
        } catch (error) {
          if (status) status.textContent = 'EXPORT BLOCKED · ' + str(error.message || error);
          if (root?.console?.error) root.console.error('[TERRAVEX Field CAD v187]', error);
          if (typeof root?.alert === 'function') root.alert('Field CAD export blocked:\n' + str(error.message || error));
        } finally {
          button.disabled = false;
          button.textContent = original;
        }
      });
    }
    const actions = host && host.querySelector('.tvx-auto-actions');
    if (actions && !doc.getElementById('tvxDiFieldCadActionsV187')) {
      const group = doc.createElement('div');
      group.className = 'tvx-auto-actions tvx-di-field-cad-actions';
      group.id = 'tvxDiFieldCadActionsV187';
      group.innerHTML = '<button class="btn primary" type="button" data-tvx-di-fieldcad="2d">↓ DOWNLOAD 2D FIELD CAD PACKAGE · ZIP</button><button class="btn" type="button" data-tvx-di-fieldcad="3d">↓ DOWNLOAD 3D DETAIL CAD PACKAGE · ZIP</button><button class="btn" type="button" data-tvx-di-fieldcad="complete">↓ DOWNLOAD COMPLETE FIELD CAD PACKAGE · ZIP</button><small id="tvxDiFieldCadStatusV187" class="tvx-auto-foot">v187 export uses current revision-matched v172 geometry and v185 detail inputs. Missing details remain HOLD; existing annotated DXF buttons are unchanged.</small>';
      actions.insertAdjacentElement('afterend', group);
    }
    return !!(host && actions);
  }

  if (root?.document && typeof root.MutationObserver === 'function') {
    const start = () => {
      mount();
      if (!observer) {
        observer = new root.MutationObserver(() => mount());
        observer.observe(root.document.documentElement, { childList: true, subtree: true });
      }
    };
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }

  return {
    version: VERSION,
    buildFieldPackages,
    downloadPackage,
    mount,
    _test: { ensureUniqueAndBounded, normalizeArtifact, collectArtifacts, readEditorInput, validatePackagePath, assertSourceRevision }
  };
});
