/* TERRAVEX APEX v160.0.0 — Live Engineering Model / Master DXF Synchronization
 * Preserves the v143 one-click package while adding source-traceable field engineering drawing sheets.
 * Preserves project state; does not invent unavailable designs or overwrite source data.
 */
(function () {
  'use strict';
  const VERSION = '160.0.1';
  const $ = (id) => document.getElementById(id);
  const state = {
    busy: false,
    token: 0,
    worker: null,
    workerToken: 0,
    cache: null,
    lastFingerprint: '',
    lastManifest: null,
    lastProgress: 0,
    changeTimer: 0,
    downloadSequence: 0,
    dependencyLoads: Object.create(null),
  };
  const LIMITS = { artifactBytes: 24 * 1024 * 1024, totalBytes: 80 * 1024 * 1024, workerTimeoutMs: 240000 };
  // Table-driven CRC32 keeps the no-Worker fallback responsive for larger field packages.
  const CRC32_TABLE = (() => { const table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); table[n] = c >>> 0; } return table; })();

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
  function dependencyApi(key) { return window[key] || null; }
  function dependencyReady(key, version, requiredMethods) {
    const api=dependencyApi(key);
    return !!api && api.version===version && requiredMethods.every(name=>typeof api[name]==='function');
  }
  function loadDependencyScript(globalKey, fileName, version, methods) {
    if(dependencyReady(globalKey,version,methods)) return Promise.resolve(dependencyApi(globalKey));
    const existing=dependencyApi(globalKey);
    if(existing) return Promise.reject(new Error(globalKey+' is already registered as version '+text(existing.version||'unknown')+'; expected '+version+'. Reload the deployed app after replacing the dependency file.'));
    if(state.dependencyLoads[globalKey]) return state.dependencyLoads[globalKey];
    const promise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const base=(fileName||'').replace(/^\.\//,'');
      script.async=true;
      script.src='./'+base+'?v='+encodeURIComponent(version)+'&tvx-retry='+Date.now();
      script.setAttribute?.('data-tvx-dependency',globalKey);
      let settled=false;
      const timer=setTimeout(()=>finish(new Error('Timed out loading '+base+'. Confirm that the file exists in the deployed repository root and that the service-worker cache is updated.')),15000);
      function finish(error){
        if(settled)return; settled=true; clearTimeout(timer);
        script.onload=null; script.onerror=null;
        if(error){try{script.remove?.();}catch(_){} reject(error);return;}
        const api=dependencyApi(globalKey);
        if(!api || api.version!==version || !methods.every(name=>typeof api[name]==='function')){
          reject(new Error(base+' loaded but did not register the expected API '+globalKey+' v'+version+'.'));
          return;
        }
        resolve(api);
      }
      script.onload=()=>finish(null);
      script.onerror=()=>finish(new Error('Failed to load '+base+'. Upload this support file to the same repository root as index.html, then redeploy.'));
      const host=document.head||document.body||document.documentElement;
      if(!host||typeof host.appendChild!=='function'){finish(new Error('Cannot load '+base+': document script host is unavailable.'));return;}
      host.appendChild(script);
    }).finally(()=>{delete state.dependencyLoads[globalKey];});
    state.dependencyLoads[globalKey]=promise;
    return promise;
  }
  async function ensureFieldPackageDependencies() {
    const results={};
    results.fieldSheets=await loadDependencyScript('TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158','engineering-field-construction-sheets-v158.js','158.1.0',['build']);
    results.fieldExecution=await loadDependencyScript('TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159','field-execution-detail-engine-v159.js','159.1.0',['build','validateDxf','withExpectedDxfUnits']);
    results.fieldBridge=await loadDependencyScript('TERRAVEX_FIELD_DESIGN_BRIDGE_V149','field-design-input-bridge-v149.js','149.0.0',['captureSnapshot','refreshSnapshot','buildCorePackageArtifacts','buildFieldSheetArtifacts','buildFieldExecutionArtifacts']);
    return results;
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
    try { out.__fieldDesignInputContext = window.TERRAVEX_FIELD_DESIGN_BRIDGE_V149?.getFingerprintContext?.() || null; } catch (_) { out.__fieldDesignInputContext = null; }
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
  function fingerprintBasis(model) {
    const m = model || getModel();
    if (!m) return null;
    const active = getActiveDesign();
    const selectedComponents = Array.isArray(active?.components) ? active.components.map(x => x?.id || x?.name || '').sort() : [];
    const basis = {
      projectTitle: m.projectTitle, buildingUse: m.buildingUse, floors: m.floors, floorHeight: m.floorHeight,
      shape: m.shape, sitePoints: m.sitePoints, footprintPoints: m.footprintPoints, dimA: m.dimA, dimB: m.dimB,
      plotArea: m.plotArea, footprint: m.footprint, gfa: m.gfa, height: m.height, coverage: m.coverage,
      far: m.far, perimeter: m.perimeter, layoutStyle: m.layoutStyle, createdAt: m.createdAt,
      assumptions: m.autoAssumptions, form: pickFormState(), fieldDesignBridge: (() => { try { return window.TERRAVEX_FIELD_DESIGN_BRIDGE_V149?.getFingerprintContext?.() || null; } catch (_) { return null; } })(),
      activeDesign: active ? { id: active.id, name: active.name, group: active.group, components: selectedComponents } : null,
      live3dMonitor: (() => { try { const v=window.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.(); return { selectedStyle:$('engRenderMode')?.value || v?.style || 'glass', selectedFloor:Number($('engVisualFloor')?.value ?? v?.floorIndex ?? 0), viewStyle:v?.style || null, viewFloor:v?.floorIndex ?? null, modelRevision:v?.modelRevision || null, sourceCreatedAt:v?.sourceCreatedAt || null, selection:v?.selection || null, measurement:v?.measurement || null, displayLineCount:Array.isArray(v?.displayLineVertices) ? v.displayLineVertices.length : null }; } catch (_) { return null; } })(), // Camera pose / auto-rotation are presentation-only and must not cancel a model-consistent export.
      footprintSelection: window.TERRAVEX_ACTIVE_FOOTPRINT_SELECTION || window.TERRAVEX_FOOTPRINT_SELECTION_STATE || null,
      mansion: (() => { try { const x = window.TERRAVEX_MANSION_STUDIO?.getLatest?.(); return x ? { id:x.projectId, levels:x.levels, shape:x.shape, updatedAt:x.updatedAt || x.createdAt, revision:x.revision || x.modelRevision || null } : null; } catch (_) { return null; } })(),
      solver: (() => { try { const x = window.TERRAVEX_ENGINEERING_SOLVER_CORE?.getState?.(); return x ? { revision:x.revision, stale:x.stale, activeJob:x.activeJob?.id || x.activeJob || null, jobs:(x.jobs||[]).map(j=>({id:j.id,status:j.status,verificationStatus:j.verificationStatus,releaseStatus:j.releaseStatus,completedAt:j.completedAt})) } : null; } catch (_) { return null; } })(),
      savedEngineeringAudit: (() => { try { const x = window.TERRAVEX_ENGINEERING_AUTOMATION?.getStudioAudit?.(); return x ? { fingerprint:x.fingerprint || x.modelFingerprint || null, generatedAt:x.generatedAt || x.updatedAt || x.createdAt || null, status:x.status || x.overallStatus || null, checkCount:Array.isArray(x.checks) ? x.checks.length : null } : null; } catch (_) { return null; } })(),
      reinforcement: (() => { try { const x = window.TERRAVEX_REINFORCEMENT_STUDIO?.status?.(); return x ? { linkedDesignId:x.linkedDesign?.id || null, detailAvailable:!!x.detailAvailable, verifiedMemberSource:!!x.verifiedMemberSource, release:x.release || null, mode:x.mode || null } : null; } catch (_) { return null; } })(),
      floorCoordination: (() => { try { const x = window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111?.getSnapshot?.(); return x ? { revision:x.revision || x.modelRevision || null, updatedAt:x.updatedAt || x.createdAt || null, status:x.status || null } : null; } catch (_) { return null; } })(),
      architectureForm: (() => { try { const x = window.TERRAVEX_ARCHITECTURE_FORM?.getLatest?.(); return x ? { updatedAt:x.updatedAt || x.generatedAt || x.createdAt || null, revision:x.revision || x.modelRevision || null, selectedShape:x.selectedShape || x.shape || null, status:x.status || null } : null; } catch (_) { return null; } })(),
      civilEngineering: (() => { try { const x = window.TERRAVEX_CIVIL_ENGINEERING?.getState?.(); return x ? { calcAt:x.calcAt || x.updatedAt || null, status:x.status || x.result?.classification || null, projectId:x.projectId || null } : null; } catch (_) { return null; } })(),
      workspaceInputs: (() => { try { const x = window.TERRAVEX_ENGINEERING_WORKSPACE?.getSolverSnapshot?.(); return x ? { project:x.project || null, selectedFile:x.selectedFile || null, sourceCount:x.sourceCount || 0, files:(x.files||[]).map(f=>({name:f.name,ext:f.ext,hash:f.hash,status:f.status,size:f.size})) } : null; } catch (_) { return null; } })(), // Exclude generatedAt: getSolverSnapshot() creates a fresh timestamp on every read.
      structuralCadStudioV189: (() => { try { return window.TERRAVEX_STRUCTURAL_CAD_STUDIO_V189?.getFingerprintContext?.() || null; } catch (_) { return null; } })(), // Saved structural drawing inputs are part of the output revision fingerprint.
      architecturalCadStudioV190: (() => { try { return window.TERRAVEX_ARCHITECTURAL_CAD_STUDIO_V190?.getFingerprintContext?.() || null; } catch (_) { return null; } })() // Architectural records + committed catalogue design binding invalidate stale packages.
    };
    return basis;
  }
  function fingerprint(model) {
    const basis = fingerprintBasis(model);
    return basis ? 'TVX143-' + hash32(stable(basis)) : '';
  }
  function fingerprintChangedFields(before, after) {
    if (!before || !after) return ['model-availability'];
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].filter(key => stable(before[key]) !== stable(after[key])).sort();
  }
  function bytesOf(value) { return new TextEncoder().encode(text(value)).byteLength; }
  function dxfLooksValid(value) { const s = text(value); return s.length > 40 && /0\s*\nSECTION\s*\n2\s*\nHEADER/i.test(s) && /0\s*\nEOF\s*$/.test(s.trim()); }
  function dxfReadExtents(source) {
    const h = text(source).slice(0, text(source).indexOf('0\nENDSEC'));
    const read = (name, axis, fallback) => {
      const rx = new RegExp('9\\n\\$' + name + '\\n10\\n([^\\n]+)\\n20\\n([^\\n]+)\\n30\\n([^\\n]+)');
      const m = h.match(rx);
      if (!m) return fallback;
      const v = Number(m[axis]);
      return Number.isFinite(v) ? v : fallback;
    };
    return {
      minX: read('EXTMIN', 1, 0), minY: read('EXTMIN', 2, 0), minZ: read('EXTMIN', 3, 0),
      maxX: read('EXTMAX', 1, 0), maxY: read('EXTMAX', 2, 0), maxZ: read('EXTMAX', 3, 0)
    };
  }
  function dxfReadEntityRecords(source) {
    const lines = text(source).replace(/\r/g, '').split('\n');
    let start = -1, end = -1;
    for (let i = 0; i < lines.length - 3; i++) {
      if (lines[i].trim() === '0' && lines[i + 1].trim() === 'SECTION' && lines[i + 2].trim() === '2' && lines[i + 3].trim() === 'ENTITIES') { start = i + 4; break; }
    }
    if (start < 0) throw new Error('DXF ENTITIES section is missing.');
    for (let i = start; i < lines.length - 1; i++) {
      if (lines[i].trim() === '0' && lines[i + 1].trim() === 'ENDSEC') { end = i; break; }
    }
    if (end < 0) throw new Error('DXF ENTITIES section is not terminated.');
    const pairs = [];
    for (let i = start; i < end; i += 2) {
      if (i + 1 >= end) throw new Error('DXF group-code/value pair is incomplete.');
      const code = Number(lines[i].trim());
      if (!Number.isInteger(code)) throw new Error('Invalid DXF group code in ENTITIES section.');
      pairs.push([code, lines[i + 1]]);
    }
    const records = []; let record = null;
    for (const pair of pairs) {
      if (pair[0] === 0) {
        if (record) records.push(record);
        record = [pair];
      } else {
        if (!record) throw new Error('DXF entity data starts without an entity record.');
        record.push(pair);
      }
    }
    if (record) records.push(record);
    return records;
  }
  function dxfLayerName(name, prefix) {
    const raw = String(name || '0').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 24) || '0';
    return raw === '0' ? '0' : (prefix + raw).slice(0, 31);
  }
  function dxfMasterEntityText(type, layer, x, y, z, height, content) {
    const safe = String(content || '').normalize('NFKD').replace(/[^\x20-\x7E]/g, ' ').replace(/[\r\n]+/g, ' ').replace(/[^A-Za-z0-9 _.,()/%:+-]/g, '').slice(0, 150);
    return '0\nTEXT\n8\n' + layer + '\n7\nSTANDARD_TXT\n10\n' + Number(x).toFixed(4) + '\n20\n' + Number(y).toFixed(4) + '\n30\n' + Number(z || 0).toFixed(4) + '\n40\n' + Number(height).toFixed(4) + '\n1\n' + safe + '\n';
  }
  function dxfEntityBounds(records) {
    const points = [];
    for (const record of records || []) {
      const values = new Map(record.map(([code, value]) => [code, Number(value)]));
      [[10,20,30],[11,21,31],[12,22,32],[13,23,33],[14,24,34],[15,25,35]].forEach(([x,y,z]) => {
        if (values.has(x) && values.has(y)) {
          const point = [values.get(x), values.get(y), values.has(z) ? values.get(z) : 0];
          if (point.every(Number.isFinite)) points.push(point);
        }
      });
    }
    if (!points.length) return null;
    return {
      minX: Math.min(...points.map(p=>p[0])), minY: Math.min(...points.map(p=>p[1])), minZ: Math.min(...points.map(p=>p[2])),
      maxX: Math.max(...points.map(p=>p[0])), maxY: Math.max(...points.map(p=>p[1])), maxZ: Math.max(...points.map(p=>p[2]))
    };
  }
  function updateDxfHeaderExtents(source, ext) {
    const s = text(source), n = value => (Math.abs(value) < 1e-9 ? 0 : value).toFixed(4);
    const headerEnd = s.indexOf('0\nENDSEC\n');
    if (headerEnd < 0) throw new Error('DXF header ENDSEC is missing while updating merged overlay extents.');
    let header = s.slice(0, headerEnd), rest = s.slice(headerEnd);
    const update = (name, x, y, z) => {
      const block = '9\n\\$' + name + '\n10\n[^\n]+\n20\n[^\n]+\n30\n[^\n]+';
      const replacement = '9\n$' + name + '\n10\n' + n(x) + '\n20\n' + n(y) + '\n30\n' + n(z);
      const re = new RegExp(block);
      if (re.test(header)) header = header.replace(re, replacement);
      else header += replacement + '\n';
    };
    update('EXTMIN', ext.minX, ext.minY, ext.minZ);
    update('EXTMAX', ext.maxX, ext.maxY, ext.maxZ);
    return header + rest;
  }
  function appendDxfEntitySection(baseDxf, overlayDxf) {
    if (!dxfLooksValid(baseDxf) || !dxfLooksValid(overlayDxf)) throw new Error('Cannot merge a non-R12 or incomplete engineering overlay DXF.');
    const baseRecords = dxfReadEntityRecords(baseDxf);
    const overlayRecords = dxfReadEntityRecords(overlayDxf);
    if (!overlayRecords.length) throw new Error('Engineering overlay DXF contains no entities.');
    if (overlayRecords.some(record => !['LINE','TEXT'].includes(String(record[0]?.[1] || '').trim()))) throw new Error('Engineering overlay contains an entity type outside the safe R12 LINE/TEXT contract.');
    const overlayBounds = dxfEntityBounds(overlayRecords);
    if (!overlayBounds) throw new Error('Engineering overlay has no finite coordinate bounds.');
    const baseBounds = dxfReadExtents(baseDxf);
    const mergedBounds = {
      minX: Math.min(baseBounds.minX, overlayBounds.minX), minY: Math.min(baseBounds.minY, overlayBounds.minY), minZ: Math.min(baseBounds.minZ, overlayBounds.minZ),
      maxX: Math.max(baseBounds.maxX, overlayBounds.maxX), maxY: Math.max(baseBounds.maxY, overlayBounds.maxY), maxZ: Math.max(baseBounds.maxZ, overlayBounds.maxZ)
    };
    const lines = text(baseDxf).replace(/\r/g, '').split('\n');
    let entityStart = -1, entityEnd = -1;
    for (let i=0; i<lines.length-3; i++) {
      if (lines[i].trim()==='0' && lines[i+1].trim()==='SECTION' && lines[i+2].trim()==='2' && lines[i+3].trim()==='ENTITIES') { entityStart=i+4; break; }
    }
    if (entityStart < 0) throw new Error('Base DXF ENTITIES section is missing.');
    for (let i=entityStart; i<lines.length-1; i++) if (lines[i].trim()==='0' && lines[i+1].trim()==='ENDSEC') { entityEnd=i; break; }
    if (entityEnd < 0) throw new Error('Base DXF ENTITIES section terminator is missing.');
    const extra = overlayRecords.map(record => record.map(([code,value]) => String(code)+'\n'+String(value)+'\n').join('')).join('');
    let merged = lines.slice(0,entityEnd).join('\n') + '\n' + extra + lines.slice(entityEnd).join('\n');
    merged = updateDxfHeaderExtents(merged, mergedBounds);
    if (!dxfLooksValid(merged) || dxfReadEntityRecords(merged).length !== baseRecords.length + overlayRecords.length) throw new Error('Merged DXF entity count or structure validation failed.');
    return { content: merged, baseEntityCount: baseRecords.length, overlayEntityCount: overlayRecords.length, mergedEntityCount: baseRecords.length + overlayRecords.length, extents: mergedBounds };
  }
  function buildMasterCadDxf(planDxf, massDxf, modelFingerprint, fieldSummaryRows, liveEngineeringSync) {
    if (!dxfLooksValid(planDxf) || !dxfLooksValid(massDxf)) throw new Error('Both canonical Section 01 DXF builders must return valid drawings.');
    const pe = dxfReadExtents(planDxf), me = dxfReadExtents(massDxf);
    const planSpan = Math.max(1, pe.maxX - pe.minX);
    const gap = Math.max(12, Math.min(40, planSpan * 0.18));
    const massOffsetX = pe.maxX + gap - me.minX;
    const layers = new Map([['0', 7], ['TVX_MASTER_GUIDE', 2], ['TVX_FIELD_INPUT_SUMMARY', 3]]);
    const types = new Map();
    let removedRepeatedGrid = 0;
    const collect = (source, prefix, shiftX, isMass) => {
      const records = dxfReadEntityRecords(source), output = [];
      for (const record of records) {
        const type = record[0]?.[1]?.trim() || '';
        const sourceLayer = record.find(p => p[0] === 8)?.[1]?.trim() || '0';
        if (isMass && sourceLayer === 'LAYOUT_GRID_3D') { removedRepeatedGrid++; continue; }
        const layer = dxfLayerName(sourceLayer, prefix);
        if (!layers.has(layer)) layers.set(layer, prefix === 'M3D_' ? 5 : 4);
        types.set(type, (types.get(type) || 0) + 1);
        const transformed = record.map(([code, value]) => {
          if (code === 8) return [code, layer];
          if (code === 7) return [code, 'STANDARD_TXT'];
          // R12 coordinate groups used by LINE / POLYLINE / VERTEX / 3DFACE / TEXT.
          if (shiftX && ((code >= 10 && code <= 18) || (code >= 110 && code <= 118))) {
            const numeric = Number(value);
            if (Number.isFinite(numeric)) return [code, (numeric + shiftX).toFixed(4)];
          }
          return [code, value];
        });
        output.push(transformed.map(([c, v]) => String(c) + '\n' + String(v) + '\n').join(''));
      }
      return output.join('');
    };
    const planEntities = collect(planDxf, 'P2D_', 0, false);
    const massEntities = collect(massDxf, 'M3D_', massOffsetX, true);
    if (!/(?:^|\n)0\n(?:LINE|POLYLINE|TEXT)\n/.test(planEntities)) throw new Error('Master CAD has no usable 2D plan entities.');
    if (!/(?:^|\n)0\n3DFACE\n/.test(massEntities)) throw new Error('Master CAD has no 3D face geometry.');
    const minX = Math.min(pe.minX, me.minX + massOffsetX), baseMinY = Math.min(pe.minY, me.minY);
    const fieldRows = Array.isArray(fieldSummaryRows) ? fieldSummaryRows.slice(0,14) : [];
    if (liveEngineeringSync) fieldRows.push('LIVE ENGINEERING OVERLAY | ' + (liveEngineeringSync.drawingEligible ? 'INTEGRATED' : 'NOT AVAILABLE') + ' | MODEL REV ' + (liveEngineeringSync.modelRevision || 'UNAVAILABLE') + ' | ' + (liveEngineeringSync.stats?.lineCount || 0) + ' SOURCE SEGMENTS');
    const minY = baseMinY - (fieldRows.length ? fieldRows.length * 1.0 + 3.0 : 0);
    const maxX = Math.max(pe.maxX, me.maxX + massOffsetX), maxY = Math.max(pe.maxY, me.maxY);
    const minZ = Math.min(0, pe.minZ, me.minZ), maxZ = Math.max(pe.maxZ, me.maxZ);
    const titleY = maxY + 5.0;
    const guide = dxfMasterEntityText('TEXT', 'TVX_MASTER_GUIDE', minX, titleY, 0, 1.15,
      'TERRAVEX MASTER CAD | LEFT: 2D PLAN | RIGHT: 3D MASSING + LIVE ENGINEERING OVERLAY | UNITS: METRES | REV ' + (modelFingerprint || 'CURRENT'))
      + dxfMasterEntityText('TEXT', 'TVX_MASTER_GUIDE', minX, titleY - 1.8, 0, 0.75,
      'OPEN IN DESKTOP AUTOCAD OR AUTODESK VIEWER | TOP VIEW DEFAULT | USE SW ISOMETRIC TO INSPECT 3D | LAYERS P2D_ AND M3D_')
      + dxfMasterEntityText('TEXT', 'TVX_MASTER_GUIDE', minX, titleY - 3.0, 0, 0.62,
      'LIVE OVERLAY: ' + (liveEngineeringSync?.drawingEligible ? 'SOURCE-LINKED' : 'NOT AVAILABLE / SEE GAP REGISTER') + ' | CONCEPT / COORDINATION ONLY | PROFESSIONAL REVIEW REQUIRED');
    const fieldSummary = fieldRows.map((row,i)=>dxfMasterEntityText('TEXT','TVX_FIELD_INPUT_SUMMARY',minX,baseMinY-2.2-i*1.0,0,.48,'FIELD INPUT / DESIGN BASIS | '+row)).join('');
    if(fieldRows.length)types.set('TEXT',(types.get('TEXT')||0)+fieldRows.length);
    const viewCx = (minX + maxX) / 2, viewCy = (minY + maxY) / 2;
    const viewH = Math.max(1, maxX - minX, maxY - minY, (maxZ - minZ) * 1.35) * 1.22;
    const n = v => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(4);
    const header = '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n6\n9\n$MEASUREMENT\n70\n1\n9\n$INSBASE\n10\n0\n20\n0\n30\n0\n9\n$EXTMIN\n10\n' + n(minX) + '\n20\n' + n(minY) + '\n30\n' + n(minZ) + '\n9\n$EXTMAX\n10\n' + n(maxX) + '\n20\n' + n(maxY + 5.5) + '\n30\n' + n(maxZ) + '\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n4\n9\n$TEXTSTYLE\n7\nSTANDARD_TXT\n9\n$CLAYER\n8\n0\n9\n$CELTYPE\n6\nCONTINUOUS\n0\nENDSEC\n';
    let tables = '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nVPORT\n70\n1\n0\nVPORT\n2\n*Active\n70\n0\n10\n0\n20\n0\n11\n1\n21\n1\n12\n' + n(viewCx) + '\n22\n' + n(viewCy) + '\n13\n0\n23\n0\n14\n0.5\n24\n0.5\n15\n0.5\n25\n0.5\n16\n0\n26\n0\n36\n1\n17\n' + n(viewCx) + '\n27\n' + n(viewCy) + '\n37\n0\n40\n' + n(viewH) + '\n41\n1.3333\n42\n50\n43\n0\n44\n0\n50\n0\n51\n0\n71\n0\n72\n1000\n73\n1\n74\n3\n75\n0\n76\n0\n77\n0\n78\n0\n0\nENDTAB\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n' + String(layers.size) + '\n';
    for (const [name, color] of layers) tables += '0\nLAYER\n2\n' + name + '\n70\n0\n62\n' + color + '\n6\nCONTINUOUS\n';
    tables += '0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD_TXT\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    const blocks = '0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nBLOCK\n8\n0\n2\n$Paper_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Paper_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n';
    const entities = '0\nSECTION\n2\nENTITIES\n' + planEntities + massEntities + guide + fieldSummary + '0\nENDSEC\n0\nEOF\n';
    const master = header + tables + blocks + entities;
    const faceCount = (master.match(/^0\n3DFACE\n/gm) || []).length;
    const planCount = (master.match(/^0\n(?:LINE|POLYLINE|TEXT)\n/gm) || []).length;
    if (master.length < 500 || !master.startsWith('0\nSECTION\n2\nHEADER') || !master.endsWith('0\nEOF\n') || faceCount < 1 || planCount < 1 || /(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(master)) throw new Error('Unified master CAD preflight failed.');
    return { content: master, stats: { bytes: bytesOf(master), entityRecords: Object.values(Object.fromEntries(types)).reduce((a,b)=>a+b,0) + 3, modelSpaceEntities: Object.values(Object.fromEntries(types)).reduce((a,b)=>a+b,0) - (types.get('VERTEX') || 0) - (types.get('SEQEND') || 0) + 3, layers: layers.size, threeDFaces: faceCount, planEntities: planCount, removedRepeated3dGridLines: removedRepeatedGrid, fieldSummaryRows: fieldRows.length, liveEngineeringOverlay: liveEngineeringSync ? { drawingEligible: !!liveEngineeringSync.drawingEligible, modelRevision: liveEngineeringSync.modelRevision || null, lineCount: liveEngineeringSync.stats?.lineCount || 0, byCategory: liveEngineeringSync.byCategory || {}, classification: liveEngineeringSync.classification || null } : null, massingOffsetX: massOffsetX, extents: { minX, minY, minZ, maxX, maxY:maxY+5.5, maxZ }, sourceFingerprint: modelFingerprint || null } };
  }
  function makeCadOpeningGuide(model, stats) {
    const p = model || {};
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX v160 Master CAD - Open First</title><style>body{font:15px/1.6 Arial,sans-serif;max-width:880px;margin:28px auto;padding:0 20px;color:#173042}h1,h2{color:#0c566b}.warn{padding:14px;background:#fff2dc;border-left:4px solid #bf7b27}code{background:#eff4f6;padding:2px 5px}li{margin:7px 0}</style><h1>TERRAVEX MASTER CAD — OPEN THIS DRAWING FIRST</h1><p><b>Project:</b> ${esc(p.projectTitle || 'Current Section 01 project')} · <b>Storeys:</b> ${esc(p.floors || '—')} · <b>Height:</b> ${esc(p.height || '—')} m · <b>Units:</b> metres</p><div class="warn"><b>Important Autodesk compatibility note</b><p>This file is a standards-based ASCII DXF (AC1009/R12), not a native DWG. Autodesk Viewer lists DXF as supported. AutoCAD Web can open DXF in view-only mode; DXF cannot be edited there. For an editable AutoCAD Web workflow, open this DXF in desktop AutoCAD and run SAVEAS, choose DWG, then upload the DWG. Autodesk Viewer supports DXF for browser viewing.</p></div><h2>Primary model drawing</h2><p>Open <code>01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf</code>. The 2D plan is at the left and 3D concept massing at the right, in one model-space file. The first view is Top so the plan remains readable. The master drawing includes a field-sheet file reference on its summary layer.</p><h2>Field engineering information sheets</h2><p>Open <code>02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf</code> for the combined multi-page A0 source-information register. Separate full-detail drawings for every discipline are in <code>02-FIELD-SHEETS/DISCIPLINE/</code>; open the relevant discipline DXF to view it alone. All captured source-input rows, every returned BBS/BOQ row, all captured material/evidence records and all model-relative level rows are carried onto sheets without the previous short preview limits. Missing values remain flagged instead of being guessed. In the combined DXF use <code>ZOOM</code> → <code>EXTENTS</code>, then zoom into one page; separate discipline files open as compact sheet sets.</p><ol><li>In desktop AutoCAD: use <code>OPEN</code> and select the required DXF, then run <code>ZOOM</code> → <code>EXTENTS</code>.</li><li>To inspect the 3D massing: choose <b>SW Isometric</b> from ViewCube / View controls, then run <code>3DORBIT</code> if needed.</li><li>Layers beginning <code>P2D_</code> belong to the 2D plan. Layers beginning <code>M3D_</code> belong to the 3D massing. Field-sheet layers use <code>TVX_</code> names.</li><li>Use <code>03-SCHEDULES/ALL-BUILDING-DESIGN-INPUTS-v149.csv</code> and <code>FIELD-DESIGN-READINESS-REGISTER-v149.csv</code> for full machine-readable input and readiness detail; the separate input-register DXF is a long-form text register.</li><li>For AutoCAD Web: DXF is view-only and cannot be edited. Open it in desktop AutoCAD, run <code>SAVEAS</code>, select DWG, then upload the DWG. For browser-only DXF viewing, use Autodesk Viewer.</li></ol><h2>Field execution CAD &amp; specialist details</h2><p>Open <code>06-FIELD-EXECUTION/</code> for the source-module execution drawings: site/building local-XY reference, all-floor 2D coordination plans, exploded and assembled 3D floor models, and (only when current and linked) member-specific reinforcement and user-defined structural frame references. The site reference uses metres and is not a survey control drawing. The V111 room/partition geometry is schematic coordination, not approved wall or opening set-out. Reinforcement 2D/3D output is limited to the linked current member; the 3D is a centreline wireframe.</p><p>Open <code>03-SCHEDULES/</code> for room-by-floor, window geometry, structural node/member, BOQ/BBS, quantity and input registers. Open <code>06-FIELD-EXECUTION/FIELD-INSPECTION-TEST-PLAN-HOLDPOINT-TEMPLATE-v159.csv</code> and <code>CONSTRUCTION-SEQUENCE-AND-DEPENDENCY-TEMPLATE-v159.csv</code> as blank project-tailored templates. Check <code>02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json</code> and the HTML completeness report before field use.</p><ol><li>Do not use local XY or auto-assumed geometry for legal site set-out; confirm survey datum, CRS, benchmarks and control points with the surveyor.</li><li>Do not use schematic room partitions, concept openings or a preliminary analysis frame as approved construction geometry.</li><li>Only approved and signed discipline drawings, ITP criteria and method statements can be used as execution instructions.</li></ol><h2>Fast-open preparation</h2><p>The drawing uses R12-compatible LINE, POLYLINE, TEXT and 3DFACE entities, one text style, metres, bounded extents and a clean initial viewport. The current-revision v160 live engineering coordination overlay is merged into the 3D massing on its own M3D_TVX_* layers when eligible; it may include model grid references, returned room-partition centrelines and validated source-provider geometry. Grid references are coordination lines only, not survey control or legal column set-out. The exact overlay count, source categories and model revision are recorded in 06-FIELD-EXECUTION/09-LIVE-ENGINEERING-MODEL-SYNC-v160.json. Unsupported disciplines remain listed as required inputs/providers rather than being drawn from guesses.</p><p><b>Master CAD statistics:</b> ${esc(stats?.bytes || 0)} bytes · ${esc(stats?.threeDFaces || 0)} 3DFACE entities · ${esc(stats?.layers || 0)} layers · revision ${esc(stats?.sourceFingerprint || '—')}.</p><div class="warn"><b>Engineering issue status:</b> Concept / coordination drawing, not an approved IFC/BIM, signed construction drawing or professional certification. See the Engineering Report, OUTPUT-GAP-REGISTER and discipline evidence before field use.</div></html>`;
  }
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
  function validatePackageFiles(files) {
    if(!Array.isArray(files) || !files.length) throw new Error('Output package is empty.');
    if(files.length>65535) throw new Error('Output package exceeds the supported ZIP entry count.');
    const seen=new Set(); let total=0;
    for(const file of files) {
      if(!file || typeof file.name!=='string' || typeof file.content!=='string' || !file.content.length) throw new Error('Output package contains an empty or invalid artifact record.');
      const normalized=file.name.replace(/\\/g,'/');
      if(normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized) || normalized.split('/').some(part=>!part || part==='.' || part==='..')) throw new Error('Unsafe ZIP path rejected: '+file.name);
      if(safeName(normalized)!==normalized) throw new Error('Non-canonical ZIP path rejected: '+file.name);
      if(seen.has(normalized)) throw new Error('Duplicate ZIP path rejected: '+normalized);
      seen.add(normalized);
      const size=bytesOf(file.content);
      if(size>LIMITS.artifactBytes) throw new Error('Artifact exceeds the 24 MB safety limit: '+normalized);
      total+=size;
      if(total>LIMITS.totalBytes) throw new Error('Output package exceeds the 80 MB total safety limit.');
    }
    return {fileCount:files.length,totalBytes:total};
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
      architectureForm: window.TERRAVEX_ARCHITECTURE_FORM || null,
      civil: window.TERRAVEX_CIVIL_ENGINEERING || null,
      disciplineMonitor: window.TERRAVEX_DISCIPLINE_MONITOR_ENGINE || null,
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
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Engineering Output Package</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1100px;margin:28px auto;padding:0 20px;color:#172d3c}h1,h2{color:#0f5067}table{width:100%;border-collapse:collapse;font-size:12px;margin:12px 0}th,td{border:1px solid #cbd8df;padding:7px;text-align:left;vertical-align:top}th{background:#edf4f7}.warning{padding:14px;background:#fff4df;border-left:4px solid #cf8a2c}code{overflow-wrap:anywhere}@media print{body{margin:0;max-width:none}}</style></head><body><h1>TERRAVEX APEX · ENGINEERING OUTPUT PACKAGE</h1><p><b>Project:</b> ${esc(model.projectTitle || 'Untitled project')} · <b>Package:</b> ${esc(manifest.packageId)} · <b>Generated:</b> ${esc(manifest.generatedAt)}</p><div class="warning"><b>${esc(manifest.classification)}</b><br>This bundle contains source-derived concept/CAD outputs and available reports. It is not a permit, tender issue, signed construction drawing or approval for construction. Missing/unsupported deliverables are listed explicitly; do not infer that they passed.</div><h2>1. Model basis</h2><p>Building use: ${esc(model.buildingUse || 'Not supplied')} · Shape: ${esc(model.shape || 'Not supplied')} · ${esc(model.floors)} storeys · Floor-to-floor: ${esc(model.floorHeight)} m · Plot: ${esc(model.plotArea)} m² · Footprint: ${esc(model.footprint)} m² · GFA: ${esc(model.gfa)} m² · Concept height: ${esc(model.height)} m.</p><p><b>Fingerprint:</b> <code>${esc(manifest.modelFingerprint)}</code> · <b>Output mode:</b> ${esc(manifest.mode)}</p><h2>2. Included files</h2><table><thead><tr><th>File</th><th>Size</th><th>Validation</th><th>Source</th></tr></thead><tbody>${rows}</tbody></table><h2>3. Missing / gated deliverables</h2><table><thead><tr><th>Deliverable</th><th>Status</th><th>Required action</th></tr></thead><tbody>${gaps}</tbody></table><h2>4. Field engineering CAD sheets</h2><p>Open <code>02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf</code> for a single multi-discipline sheet containing captured values and readiness flags. It is an information/schedule drawing, not a substitute for signed architectural, structural, geotechnical, MEP or approved IFC details. Level elevations in the sheet are relative to the Section 01 model origin only; they are not survey reduced levels.</p><h2>5. Field execution detail pack</h2><p>Open <code>06-FIELD-EXECUTION/</code> for all-floor CAD, local set-out reference and current linked specialist member drawings where available. Open <code>03-SCHEDULES/</code> for room-by-floor, opening and member schedules. The ITP / hold-point and construction-sequence CSV files are templates requiring project-specific applicability, acceptance criteria, responsible persons and approval. Review <code>02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json</code> before site use.</p><h2>7. DXF detail completeness &amp; structural QA</h2><p>Review <code>13-DXF-QUALITY-ASSURANCE-v186/DXF-DETAIL-COMPLETENESS-REPORT-v186.html</code>, the CSV register and JSON audit. These list every retained DXF drawing, DXF version, declared units, model-space entity count, layers, native DIMENSION entities, 3DFACE and text annotations, plus site, architecture, structural, foundation, reinforcement, MEP, fire, BIM, BOQ and Paper Space scope status. A valid HOLD sheet is not a completed design detail. Missing geometry is not fabricated. Check the reported required action and verify each drawing in desktop CAD before any controlled issue.</p><h2>8. Global Engineering Knowledge &amp; Design Intelligence (GEKDIS v200)</h2><p>Open <code>00-GLOBAL-DESIGN-INTELLIGENCE-v200/GEKDIS-ENGINEERING-DESIGN-RULE-REPORT-v200.html</code>, <code>DESIGN-RULE-APPLICATION-REGISTER-v200.csv</code> and <code>GEKDIS-RULE-ENGINE-RESULTS-v200.json</code> for the selected jurisdiction/profile, source registry, rule coverage, evidence candidates, required inputs and limitations. The <code>CAD-DETAIL-REGISTERS/</code> DXFs are additional source-aware requirement/coverage sheets only; they are not architectural, structural, MEP or code-compliance design geometry. User rule packs require exact source, edition, clause, rights declaration and review. Numeric design rules remain HOLD until a verified discipline solver adapter is connected. Supplementary standards are reference-only until project authority/applicability is confirmed.</p><h2>9. Issue / revision rules</h2><ul><li>All included artifacts are generated from one captured model fingerprint.</li><li>If project inputs change during generation, the package is cancelled as stale.</li><li>DXF syntax checks do not validate dimensions, scale interpretation, topology or engineering adequacy in an external CAD application.</li><li>Assumed and user-entered data must be checked against signed survey and project records.</li><li>Concept geometry, solver screening, calculations and professional approvals are separate states.</li></ul><h2>10. Required approval route</h2><p>Architectural, structural, geotechnical, MEP, fire/life-safety, survey, temporary works, construction and authority requirements must be checked and signed by the responsible qualified professionals before construction.</p><p><b>Final classification:</b> ${esc(manifest.classification)}</p></body></html>`;
  }
  function collectSolverState(apis) {
    try {
      const s = apis.solver?.getState?.();
      if (!s) return null;
      return { version:s.version, workerReady:s.workerReady, workerError:s.workerError, queueLength:s.queueLength, activeJob:s.activeJob, stale:s.stale, revision:s.revision, jobs:(s.jobs||[]).map(j=>({id:j.id,engineId:j.engineId,discipline:j.discipline,status:j.status,verificationStatus:j.verificationStatus,releaseStatus:j.releaseStatus,createdAt:j.createdAt,completedAt:j.completedAt,error:j.error || null})) };
    } catch (_) { return null; }
  }
  function validateAndNormalizeDxfArtifacts(bucket, mode) {
    const engine=window.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159;
    if(!engine || typeof engine.validateDxf!=='function' || typeof engine.withExpectedDxfUnits!=='function') {
      bucket.warnings.push('Package-wide DXF unit validation was unavailable; v159.1 field execution engine is not loaded.');
      return {checked:0,normalized:0,omitted:0};
    }
    let checked=0,normalized=0,omitted=0;
    for(let i=bucket.files.length-1;i>=0;i--) {
      const file=bucket.files[i];
      if(!file || !/\.dxf$/i.test(file.name)) continue;
      const expected=/-R12-METRES\.dxf$/i.test(file.name)?'m':/-R12-MM\.dxf$/i.test(file.name)?'mm':null;
      let content=file.content, unitWasAdded=false;
      try {
        if(expected) {
          const before=content;
          content=engine.withExpectedDxfUnits(content,expected);
          unitWasAdded=content!==before;
          if(unitWasAdded) normalized++;
        }
        const audit=engine.validateDxf(content);
        if(!audit.unitsCode || !['m','mm'].includes(audit.units)) throw new Error('Explicit supported DXF units were not declared and the file name provides no trusted unit metadata.');
        file.content=content;
        const record=bucket.register.find(r=>r.path===file.name);
        if(record) {
          record.bytes=bytesOf(content);
          record.validation=(record.validation||'')+' · '+(audit.acadver==='AC1015'?'AC1015_R2000_DXF_VALIDATED':'AC1009_R12_DXF_VALIDATED')+' · INSUNITS_'+String(audit.units).toUpperCase();
          if(unitWasAdded) record.validation+=' · UNIT_METADATA_NORMALIZED_FROM_FILENAME_METADATA';
        }
        checked++;
      } catch(error) {
        const critical=mode==='field' && (file.name==='01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf'||file.name==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf');
        if(critical) throw new Error('Critical DXF failed package validation: '+file.name+' · '+text(error.message||error));
        bucket.gaps.push({artifact:file.name,status:'DXF_OMITTED_VALIDATION_FAILED',source:'v159.1 package-wide DXF validation',action:text(error.message||error)+' · Regenerate this source drawing with explicit supported AC1009/R12 or AC1015/R2000 structure and unit metadata.'});
        bucket.files.splice(i,1);
        bucket.register=bucket.register.filter(r=>r.path!==file.name);
        omitted++;
      }
    }
    return {checked,normalized,omitted};
  }
  async function collectArtifacts(mode, token, fieldSnapshot) {
    const model = getModel();
    const readiness = modelReadiness(model);
    if (readiness.length) throw new Error(readiness.join(' '));
    const modelFingerprint = fingerprint(model);
    const modelFingerprintBasis = fingerprintBasis(model);
    const apis = snapshotApis();
    const bucket = { files:[], register:[], gaps:[], warnings:[], startedAt:nowIso() };
    const active = getActiveDesign();
    let catalogPack = null;
    let mansionReport = null;
    let reinforcementPackage = null;
    let review = null;
    let canonicalPlanDxf = null;
    let canonicalMassingDxf = null;
    const studio = apis.studio;
    if (!studio) throw new Error('Engineering Studio API is not available. Refresh the app and calculate Section 01.');

    await doStep(8,'Capturing the current model and project identity…',() => {
      addArtifact(bucket,'00-START-HERE/SECTION01-MODEL.json',jsonText({schema:'terravex.section01-model.v1',capturedAt:nowIso(),fingerprint:modelFingerprint,model:safe(model)}),'application/json','TERRAVEX_ENGINEERING_STUDIO.getLatest()','JSON_SERIALIZATION_PASS');
      const basis = {packageVersion:VERSION,capturedAt:nowIso(),fingerprint:modelFingerprint,project:pickFormState(),activeDesign:active ? {id:active.id,name:active.name,group:active.group,category:active.category,componentIds:(active.components||[]).map(x=>x.id)} : null};
      addArtifact(bucket,'00-START-HERE/PROJECT-IDENTITY.json',jsonText(basis),'application/json','Current Section 01 inputs + active catalog selection','JSON_SERIALIZATION_PASS');
    },token);

    await doStep(12,'Capturing inputs, then independently building field sheets and execution files…',async () => {
      const bridge=window.TERRAVEX_FIELD_DESIGN_BRIDGE_V149;
      if(!bridge || typeof bridge.captureSnapshot!=='function') throw new Error('Field input bridge is unavailable. Reload the updated application and confirm field-design-input-bridge-v149.js is deployed.');
      const captured=fieldSnapshot || await bridge.captureSnapshot({model,reason:'field-delivery-package'});
      if(!captured) throw new Error('The field input bridge did not return a current snapshot.');
      bucket.fieldDesignSnapshot=captured;
      bucket.fieldDesign={version:captured.version,inputFingerprint:captured.inputFingerprint,projectId:captured.projectId,fieldCount:captured.allFieldCount,enteredFieldCount:captured.enteredFieldCount,evidenceCount:captured.evidenceSummary?.recordCount||0,spatialMarkers:captured.spatialPlotting?.features?.length||0,heldSpatialMarkers:captured.spatialPlotting?.blocked?.length||0,readiness:captured.fieldReadiness?.map(x=>({id:x.id,status:x.status,inputCount:x.inputCount,evidenceCount:x.evidenceCount}))||[],checklistGaps:(captured.criticalChecklist||[]).filter(x=>String(x.status||'').startsWith('NOT RECORDED')).length};

      // Core input/evidence registers are independent from the CAD sheet builder.
      try {
        if(typeof bridge.buildCorePackageArtifacts!=='function') throw new Error('Updated field bridge is missing buildCorePackageArtifacts(). Replace field-design-input-bridge-v149.js using this hotfix.');
        const coreArtifacts=bridge.buildCorePackageArtifacts(captured);
        if(!Array.isArray(coreArtifacts)) throw new Error('Core field-input artifact builder returned a non-array result.');
        coreArtifacts.forEach(item=>addArtifact(bucket,item.name,item.content,item.type,item.source,item.validation));
      } catch(coreError) {
        bucket.warnings.push('Field input-register build failed independently of Field Engineering sheets: '+text(coreError.message||coreError));
        noteGap(bucket,'Building design input / field readiness core registers','CORE REGISTER BUILD FAILED: '+text(coreError.message||coreError),'TERRAVEX_FIELD_DESIGN_BRIDGE_V149.buildCorePackageArtifacts','Repair the core input-register builder; the field sheet engine will still be run independently.');
      }

      // Required full-detail field DXF sheets are built explicitly and are never hidden inside the bridge's all-or-nothing builder.
      const sheetEngine=window.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158;
      if(!sheetEngine||typeof sheetEngine.build!=='function'||sheetEngine.version!=='158.1.0') throw new Error('Field Engineering Sheet Engine is still unavailable after dependency recovery. Confirm engineering-field-construction-sheets-v158.js is in the deployed repository root.');
      let sheetArtifacts;
      try {
        sheetArtifacts=typeof bridge.buildFieldSheetArtifacts==='function'
          ? bridge.buildFieldSheetArtifacts(captured)
          : null;
        if(!Array.isArray(sheetArtifacts)||!sheetArtifacts.length) {
          const sheets=sheetEngine.build(captured);
          if(!sheets||typeof sheets.content!=='string'||!sheets.index||!Array.isArray(sheets.disciplineFiles)||typeof sheets.levelsCsv!=='string') throw new Error('The field sheet engine returned an incomplete result.');
          sheetArtifacts=[
            {name:'02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf',content:sheets.content,type:'application/dxf',source:'v158.1 Field Engineering Sheet Engine + captured v149 snapshot',validation:'AC1009_R12_MM · MULTI_PAGE_SOURCE_DETAIL_SET'},
            {name:'02-FIELD-SHEETS/FIELD-ENGINEERING-SHEETS-INDEX-v158.1.json',content:jsonText(sheets.index),type:'application/json',source:'v158.1 Field Engineering Sheet Engine',validation:'JSON_INDEX_PASS'},
            {name:'03-SCHEDULES/RELATIVE-FLOOR-LEVEL-SCHEDULE-v158.1.csv',content:sheets.levelsCsv,type:'text/csv;charset=utf-8',source:'Section 01 model-relative levels',validation:'ALL_GENERATED_LEVELS_INCLUDED'},
            ...sheets.disciplineFiles.map(file=>({name:file.name,content:file.content,type:'application/dxf',source:'v158.1 discipline sheet: '+file.title,validation:'AC1009_R12_MM · '+file.stats.pages+' PAGE(S)'}))
          ];
        }
        const hasCombined=sheetArtifacts.some(x=>x.name==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf'&&typeof x.content==='string'&&x.content.includes('0\nEOF'));
        const hasIndex=sheetArtifacts.some(x=>/FIELD-ENGINEERING-SHEETS-INDEX-v158\.1\.json$/.test(x.name));
        const hasLevel=sheetArtifacts.some(x=>/RELATIVE-FLOOR-LEVEL-SCHEDULE-v158\.1\.csv$/.test(x.name));
        const hasDiscipline=sheetArtifacts.some(x=>/^02-FIELD-SHEETS\/DISCIPLINE\/.+\.dxf$/i.test(x.name));
        if(!hasCombined||!hasIndex||!hasLevel||!hasDiscipline) throw new Error('Field sheet builder returned an incomplete set: combined DXF='+hasCombined+', index='+hasIndex+', level schedule='+hasLevel+', discipline DXF='+hasDiscipline+'.');
        sheetArtifacts.forEach(item=>addArtifact(bucket,item.name,item.content,item.type,item.source,item.validation));
        bucket.fieldSheetEngine={version:sheetEngine.version,artifactCount:sheetArtifacts.length,dxfCount:sheetArtifacts.filter(x=>/\.dxf$/i.test(x.name)).length,combinedDxf:hasCombined,disciplineDxf:hasDiscipline,index:hasIndex,levelSchedule:hasLevel};
      } catch(sheetError) {
        noteGap(bucket,'Field Engineering multi-discipline DXF sheet set','BUILD FAILED: '+text(sheetError.message||sheetError),'TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158.build / TERRAVEX_FIELD_DESIGN_BRIDGE_V149.buildFieldSheetArtifacts','Resolve this exact engine error before issuing a Field Package.');
        throw new Error('Field Engineering sheets could not be generated: '+text(sheetError.message||sheetError));
      }

      // Field-execution extras are optional add-ons; their failure must not erase a valid full field-sheet set.
      try {
        if(typeof bridge.buildFieldExecutionArtifacts!=='function') throw new Error('Updated bridge does not expose buildFieldExecutionArtifacts().');
        const executionArtifacts=bridge.buildFieldExecutionArtifacts(captured);
        if(!Array.isArray(executionArtifacts)||!executionArtifacts.length) throw new Error('Field execution engine returned no artifacts.');
        executionArtifacts.forEach(item=>addArtifact(bucket,item.name,item.content,item.type,item.source,item.validation));
      } catch(executionError) {
        bucket.warnings.push('Field execution add-ons unavailable; base field sheets were retained: '+text(executionError.message||executionError));
        noteGap(bucket,'Additional Field Execution Detail add-ons','NOT GENERATED: '+text(executionError.message||executionError),'TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159.build','The required multi-discipline Field Engineering DXF sheet set is already generated; repair this optional add-on separately.');
      }

      (captured.fieldReadiness||[]).filter(x=>String(x.status||'').startsWith('MISSING')||String(x.status||'').includes('CONFLICT REVIEW')).forEach(x=>noteGap(bucket,'Field design information · '+x.title,x.status,'v149 input / evidence readiness screen','Enter applicable project information and attach primary evidence; confirm applicability with the responsible discipline engineer.'));
      (captured.criticalChecklist||[]).filter(x=>String(x.status||'').startsWith('NOT RECORDED')).forEach(x=>noteGap(bucket,'Project field check · '+x.item,x.status,'v149 project-essential information checklist','Confirm project applicability, then record the current verified value or mark not applicable with a reason.'));
    },token);

    await doStep(16,'Generating native Section 01 2D plan DXF…',() => {
      try {
        const dxf = callString(studio.buildPlanDxf, [model]);
        if (dxf && dxfLooksValid(dxf)) {
          if (mode === 'field') canonicalPlanDxf = dxf;
          else addArtifact(bucket,'01-DRAWINGS/SECTION01-2D-PLAN-R12-METRES.dxf',dxf,'application/dxf','TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf(model)','DXF_HEADER_AND_EOF_PASS');
        } else noteGap(bucket,'Section 01 native 2D plan DXF','BUILDER RETURNED INVALID / EMPTY DRAWING','TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf','Resolve model geometry and verify the CAD builder.');
      } catch (e) { noteGap(bucket,'Section 01 native 2D plan DXF','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildPlanDxf','Inspect the export error and source model.'); }
    },token);

    await doStep(21,'Generating native Section 01 3D concept massing DXF…',() => {
      try {
        const dxf3 = callString(studio.buildDxf, [model]);
        if (dxf3 && dxfLooksValid(dxf3)) {
          if (mode === 'field') canonicalMassingDxf = dxf3;
          else addArtifact(bucket,'01-DRAWINGS/SECTION01-3D-CONCEPT-MASSING-R12-METRES.dxf',dxf3,'application/dxf','TERRAVEX_ENGINEERING_STUDIO.buildDxf(model)','DXF_HEADER_AND_EOF_PASS');
        } else noteGap(bucket,'Section 01 3D massing DXF','BUILDER RETURNED INVALID / EMPTY DRAWING','TERRAVEX_ENGINEERING_STUDIO.buildDxf','Resolve model geometry and verify the CAD builder.');
      } catch (e) { noteGap(bucket,'Section 01 3D massing DXF','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildDxf','Inspect the export error and source model.'); }
    },token);


    await doStep(22,'Generating Computational Design Core structural detail CAD and integrity evidence…',async () => {
      const core=window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
      const envelope=window.TERRAVEX_ENGINEERING_LOAD_COMBINATION_ENVELOPE_V164;
      const snapshot=envelope?.getAnalysisSnapshot?.();
      if(!core?.buildDrawingPack||!snapshot){
        noteGap(bucket,'Structural analysis multi-sheet detailed CAD pack','NOT GENERATED · A current v164 analysis snapshot is not available','TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113 + v164 analysis snapshot','Open Engineering Project Workspace → Engineering Analysis & Verification Center, load the current structural model, run the load-combination analysis, then regenerate the Output Command Center package.');
        return;
      }
      try {
        const audit=core.auditModel(snapshot.model,snapshot);
        const pack=core.buildDrawingPack(snapshot.model,snapshot);
        if(dxfLooksValid(pack.text)&&Number(pack.entityCount)>0){
          addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/STRUCTURAL-ANALYSIS-DETAILED-MULTISHEET-R12-MM.dxf',pack.text,'application/dxf','v113.2 Computational Design Core + current v164 source model / response envelope','AC1009_R12 · INSUNITS_MM · '+pack.sheetCount+' A3 SHEETS · '+pack.entityCount+' ENTITIES · SOURCE-TRACEABLE · '+audit.status);
          const frame3d=core.build3DFrameDxf(snapshot.model);
          if(dxfLooksValid(frame3d.text)&&Number(frame3d.entityCount)>0)addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/STRUCTURAL-FRAME-XZ-COORDINATE-WIRE-R12-MM.dxf',frame3d.text,'application/dxf','v113.2 Computational Design Core · source planar frame mapped to X-Z coordinates','AC1009_R12 · INSUNITS_MM · PLANAR_XZ_WIRE_ONLY · '+frame3d.entityCount+' ENTITIES');
          const detailCsv=core.buildDetailCsv(snapshot.model,snapshot);
          const detailHtml=core.buildDetailReportHtml(snapshot.model,snapshot,audit);
          const sourceJson=jsonText(snapshot.model);
          const analysisPayload={version:snapshot.version,status:snapshot.status,finiteResponses:snapshot.finiteResponses,report:snapshot.report,equilibrium:snapshot.equilibrium,memberEnvelopes:snapshot.memberEnvelopes,storeyDrift:snapshot.storeyDrift,modelAudit:snapshot.modelAudit};
          const analysisJson=jsonText(analysisPayload);
          const sheetFiles=typeof core.buildSheetDxfFiles==='function'?core.buildSheetDxfFiles(snapshot.model,snapshot):[];
          const sheetIndexRows=[['Sheet','Title','File','Entities','DXF Version','Units'],...sheetFiles.map(x=>[x.id,x.title,x.fileName,x.entityCount,x.acadVersion,x.insUnits])];
          const sheetIndexCsv=sheetIndexRows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
          addArtifact(bucket,'03-SCHEDULES/STRUCTURAL-ANALYSIS-ALL-COMBINATION-DETAILS-v166.csv',detailCsv,'text/csv;charset=utf-8','v113.2 Computational Design Core · every returned node/member response and sampled diagram value','CSV_SERIALIZATION_PASS · SOURCE_AND_SOLVER_DATA');
          addArtifact(bucket,'04-REPORTS/STRUCTURAL-ANALYSIS-DETAILED-ENGINEERING-REPORT-v166.html',detailHtml,'text/html;charset=utf-8','v113.2 Computational Design Core · current v164 analysis snapshot','HTML_DOCUMENT_PASS · LIMITATIONS_AND_HOLD_POINTS_INCLUDED');
          addArtifact(bucket,'05-EVIDENCE/STRUCTURAL-ANALYSIS-SOURCE-MODEL-v166.json',sourceJson,'application/json;charset=utf-8','Exact current analyzed v164 model source','SOURCE_MODEL_JSON_EXPORT');
          addArtifact(bucket,'05-EVIDENCE/STRUCTURAL-ANALYSIS-SNAPSHOT-v166.json',analysisJson,'application/json;charset=utf-8','Current v164 solver responses, equilibrium, envelopes and drift evidence','ANALYSIS_SNAPSHOT_JSON_EXPORT');
          addArtifact(bucket,'05-EVIDENCE/STRUCTURAL-ANALYSIS-SHEET-INDEX-v166.csv',sheetIndexCsv,'text/csv;charset=utf-8','v113.2 individual A3 structural sheet catalogue','SHEET_INDEX_PASS');
          sheetFiles.forEach(sheet=>addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/STRUCTURAL-SHEETS/'+sheet.fileName,sheet.text,'application/dxf','v113.2 Computational Design Core · one A3 model-space sheet per DXF','AC1009_R12 · INSUNITS_MM · SINGLE_SHEET · '+sheet.entityCount+' ENTITIES'));
          const evidenceArtifacts=[
            {path:'08-SPECIALIST-REFERENCE-CAD/STRUCTURAL-ANALYSIS-DETAILED-MULTISHEET-R12-MM.dxf',content:pack.text,mediaType:'application/dxf'},
            {path:'08-SPECIALIST-REFERENCE-CAD/STRUCTURAL-FRAME-XZ-COORDINATE-WIRE-R12-MM.dxf',content:frame3d.text,mediaType:'application/dxf'},
            {path:'03-SCHEDULES/STRUCTURAL-ANALYSIS-ALL-COMBINATION-DETAILS-v166.csv',content:detailCsv,mediaType:'text/csv'},
            {path:'04-REPORTS/STRUCTURAL-ANALYSIS-DETAILED-ENGINEERING-REPORT-v166.html',content:detailHtml,mediaType:'text/html'},
            {path:'05-EVIDENCE/STRUCTURAL-ANALYSIS-SOURCE-MODEL-v166.json',content:sourceJson,mediaType:'application/json'},
            {path:'05-EVIDENCE/STRUCTURAL-ANALYSIS-SNAPSHOT-v166.json',content:analysisJson,mediaType:'application/json'},
            {path:'05-EVIDENCE/STRUCTURAL-ANALYSIS-SHEET-INDEX-v166.csv',content:sheetIndexCsv,mediaType:'text/csv'},
            ...sheetFiles.map(sheet=>({path:'08-SPECIALIST-REFERENCE-CAD/STRUCTURAL-SHEETS/'+sheet.fileName,content:sheet.text,mediaType:'application/dxf'}))
          ];
          if(typeof core.buildEvidenceManifest==='function'&&typeof core.sha256Hex==='function'){
            const evidence=await core.buildEvidenceManifest(snapshot.model,snapshot,evidenceArtifacts,audit);
            const evidenceText=jsonText(evidence.manifest);
            const evidenceHash=await core.sha256Hex(evidenceText);
            const sums=[...evidence.artifacts.map(item=>item.sha256+'  '+item.path),evidenceHash+'  05-EVIDENCE/STRUCTURAL-ANALYSIS-EVIDENCE-MANIFEST-v166.json'].join('\r\n')+'\r\n';
            addArtifact(bucket,'05-EVIDENCE/STRUCTURAL-ANALYSIS-EVIDENCE-MANIFEST-v166.json',evidenceText,'application/json;charset=utf-8','v113.2 SHA-256 source, analysis and artifact evidence manifest','SHA256_SHA256SUBTLE_PASS · '+evidenceHash);
            addArtifact(bucket,'05-EVIDENCE/STRUCTURAL-ANALYSIS-SHA256SUMS-v166.txt',sums,'text/plain;charset=utf-8','SHA-256 list for source model, analysis snapshot, master CAD, sheet DXFs, CSV and HTML','HASH_LIST_PASS · MANIFEST_SHA256 '+evidenceHash);
          } else noteGap(bucket,'Structural analysis integrity manifest','NOT GENERATED · SHA-256 evidence API unavailable','v113.2 Computational Design Core','Ensure the latest Core JS is deployed over HTTPS / secure context, then regenerate the package.');
          bucket.warnings.push('The structural detail CAD pack is source-traceable and contains per-sheet DXFs plus SHA-256 evidence. Hashes verify file identity, not engineering correctness. It remains a planar v92 response package, not a full 3D building, RCC/steel design, reinforcement, connection, foundation or MEP/Fire construction drawing.');
        } else noteGap(bucket,'Structural analysis multi-sheet detailed CAD pack','GENERATOR RETURNED INVALID OR EMPTY DXF','TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113.buildDrawingPack','Inspect the current model, analysis audit and DXF detail generator QA.');
      } catch(error) {
        noteGap(bucket,'Structural analysis multi-sheet detailed CAD pack','BUILD BLOCKED: '+text(error&&error.message||error),'TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113.buildDrawingPack','Correct the recorded model / analysis identity or numeric response issue. Existing Section 01 drawings remain available.');
      }
    },token);

    await doStep(22.5,'Adding source-derived unified architectural / engineering CAD detail sheets without replacing existing outputs…',async () => {
      const detailing = window.TERRAVEX_UNIFIED_CAD_DETAILING_V169;
      if (!detailing || typeof detailing.buildArtifacts !== 'function') {
        bucket.unifiedCadDetailing = { status:'BLOCKED', version:'169.0.0', artifactCount:0, reason:'DETAILING MODULE UNAVAILABLE' };
        noteGap(bucket,'Unified architectural / engineering CAD detail supplement','MODULE UNAVAILABLE · EXISTING OUTPUTS RETAINED','TERRAVEX_UNIFIED_CAD_DETAILING_V169','Upload engineering-unified-cad-detailing-v169.js and its CSS support file, refresh the app, then regenerate.');
        return;
      }
      try {
        const canonical = studio.getUnifiedProjectModel?.(model);
        if (!canonical || canonical.valid !== true) {
          const reason = (canonical?.errors || ['Current Section 01 canonical model is unavailable or invalid.']).join(' ');
          bucket.unifiedCadDetailing = { status:'BLOCKED', version:detailing.version, artifactCount:0, modelRevision:canonical?.revision || null, reason };
          noteGap(bucket,'Unified architectural / engineering CAD detail supplement','BLOCKED · '+reason,'TERRAVEX_ENGINEERING_STUDIO.getUnifiedProjectModel(model)','Correct the Section 01 model errors and recalculate. Existing plan, massing, field and structural outputs are kept.');
          return;
        }
        const result = detailing.buildArtifacts(canonical,{existingArtifactPaths:bucket.files.map(file=>file.name)});
        const folder = '09-UNIFIED-DESIGN-DETAILS-v169/';
        let added = 0, collisions = 0, addFailures = 0;
        for (const artifact of (result.artifacts || [])) {
          const path = folder + artifact.name;
          if (bucket.files.some(file => file.name === path)) {
            collisions++;
            noteGap(bucket,path,'PATH COLLISION · FILE NOT REPLACED','v169 additive CAD detail supplement','The existing artifact was retained unchanged. Rename the new supplement path in a future release before issuing.');
            continue;
          }
          if (addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)) added++;
          else addFailures++;
        }
        (result.gaps || []).forEach(gap => noteGap(bucket,'v169 detail coverage · '+gap.artifact,gap.status,gap.source,gap.action));
        bucket.unifiedCadDetailing = {
          status: added > 0 ? ((collisions || addFailures) ? 'ADDED_WITH_HOLDS' : 'ADDED') : 'BLOCKED',
          version: result.version || detailing.version, modelRevision: result.modelRevision || canonical.revision,
          artifactCount: added, drawingCount: (result.artifacts || []).filter(item => /\.dxf$/i.test(item.name)).length,
          gapCount: (result.gaps || []).length, collisions, addFailures, folder, additiveOnly:true,
          scope:'Site/set-out reference, typical schematic zoning, envelope edge elevations/sections, level/footprint/zone/component schedules, CAD detail coverage register and source model evidence.'
        };
        if (added) {
          const core = window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
          if (typeof core?.sha256Hex === 'function') {
            try {
              const detailFiles = bucket.files.filter(file => file.name.startsWith(folder) && !/DETAILING-ARTIFACT-MANIFEST-v169\.json$|DETAILING-SHA256SUMS-v169\.txt$/i.test(file.name));
              const records = [];
              for (const file of detailFiles) records.push({path:file.name,bytes:bytesOf(file.content),sha256:await core.sha256Hex(file.content),type:file.type||'text/plain'});
              const evidenceManifest = {schema:'terravex.unified-cad-detailing-evidence.v169',version:'169.0.0',generatedAt:nowIso(),modelRevision:bucket.unifiedCadDetailing.modelRevision,artifactCount:records.length,additiveOnly:true,artifacts:records,scope:bucket.unifiedCadDetailing.scope,notice:'SHA-256 verifies file identity, not engineering correctness or approval.'};
              const evidenceText = jsonText(evidenceManifest);
              const manifestPath = folder+'00-EVIDENCE/DETAILING-ARTIFACT-MANIFEST-v169.json';
              const checksumPath = folder+'00-EVIDENCE/DETAILING-SHA256SUMS-v169.txt';
              let manifestHash = null, evidenceAdded = 0;
              if (bucket.files.some(file => file.name === manifestPath)) noteGap(bucket,manifestPath,'PATH COLLISION · MANIFEST NOT REPLACED','v169 detail evidence','The existing manifest was retained unchanged.');
              else if (addArtifact(bucket,manifestPath,evidenceText,'application/json;charset=utf-8','v169 SHA-256 manifest for the unified CAD detail supplement','JSON_SHA256_EVIDENCE_MANIFEST')) { evidenceAdded++; manifestHash = await core.sha256Hex(evidenceText); }
              if (manifestHash) {
                const sumText = records.map(item=>item.sha256+'  '+item.path).concat([manifestHash+'  '+manifestPath]).join('\r\n')+'\r\n';
                if (bucket.files.some(file => file.name === checksumPath)) noteGap(bucket,checksumPath,'PATH COLLISION · CHECKSUM FILE NOT REPLACED','v169 detail evidence','The existing checksum file was retained unchanged.');
                else if (addArtifact(bucket,checksumPath,sumText,'text/plain;charset=utf-8','v169 SHA-256 checksum list for the unified CAD detail supplement','SHA256_CHECKSUM_LIST')) evidenceAdded++;
              }
              bucket.unifiedCadDetailing.evidence = manifestHash ? 'SHA256_MANIFEST_AND_CHECKSUMS_ADDED' : 'PARTIAL_OR_COLLISION_HOLD';
              bucket.unifiedCadDetailing.artifactCount += evidenceAdded;
              bucket.unifiedCadDetailing.evidenceArtifactCount = evidenceAdded;
            } catch (hashError) {
              bucket.unifiedCadDetailing.evidence = 'NOT_GENERATED · '+text(hashError && hashError.message || hashError);
              noteGap(bucket,'v169 unified CAD detail SHA-256 evidence','NOT GENERATED','Existing Computational Design Core SHA-256 API','Retain the generated CAD and review the v169 source/coverage register; regenerate in a secure browser context with the SHA-256 API available.');
            }
          } else {
            bucket.unifiedCadDetailing.evidence = 'UNAVAILABLE · SHA256 API MISSING';
            noteGap(bucket,'v169 unified CAD detail SHA-256 evidence','UNAVAILABLE','TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113.sha256Hex','Keep the existing outputs; deploy the v166 Computational Design Core to enable the integrity manifest.');
          }
          bucket.warnings.push('v169 unified CAD detailing was added under '+folder+' as a separate supplement. Existing master CAD, field sheets, v166 structural DXF, BBS/BOQ and other source artifacts were not replaced. Unsupported details remain in the coverage / gap registers.');
        }
      } catch (error) {
        bucket.unifiedCadDetailing = { status:'BLOCKED', version:detailing.version || '169.0.0', artifactCount:0, reason:text(error && error.message || error) };
        noteGap(bucket,'Unified architectural / engineering CAD detail supplement','BUILD BLOCKED · '+text(error && error.message || error),'TERRAVEX_UNIFIED_CAD_DETAILING_V169.buildArtifacts','Review the canonical model and the v169 CAD supplement test report. Existing artifacts remain unchanged.');
      }
    },token);

    await doStep(22.6,'Adding source-traceable discipline detail DXF sheets without replacing any prior output…',async () => {
      const detailEngine = window.TERRAVEX_ENGINEERING_DISCIPLINE_DETAILING_V170;
      const folder = '10-DISCIPLINE-DETAILS-v170/';
      if (!detailEngine || typeof detailEngine.buildArtifacts !== 'function') {
        bucket.disciplineDetailingV170 = { status:'BLOCKED', version:'170.0.0', artifactCount:0, folder, reason:'DETAILING ENGINE NOT LOADED' };
        noteGap(bucket,'Consolidated discipline detailing v170','MODULE UNAVAILABLE · EXISTING OUTPUTS RETAINED','TERRAVEX_ENGINEERING_DISCIPLINE_DETAILING_V170','Deploy engineering-discipline-detailing-v170.js and refresh the application.');
        return;
      }
      try {
        const sectionModel = studio.getLatest?.() || model;
        if (fingerprint(sectionModel) !== modelFingerprint) throw new Error('Section 01 model identity changed during output generation; v170 detail issuance is stopped to avoid mixing drawing revisions.');
        const canonical = studio.getUnifiedProjectModel?.(sectionModel);
        if (!canonical || canonical.valid !== true) {
          const reason = (canonical?.errors || ['Current canonical building model is invalid.']).join(' ');
          bucket.disciplineDetailingV170 = { status:'BLOCKED', version:detailEngine.version, artifactCount:0, folder, reason };
          noteGap(bucket,'Consolidated discipline detailing v170','BLOCKED · '+reason,'TERRAVEX_ENGINEERING_STUDIO.getUnifiedProjectModel(getLatest())','Recalculate and correct the current Section 01 model. Existing output artifacts remain unchanged.');
          return;
        }
        if (bucket.unifiedCadDetailing?.modelRevision && canonical.revision !== bucket.unifiedCadDetailing.modelRevision) throw new Error('v169 and v170 canonical model revisions differ; regenerate from one unchanged Section 01 model.');
        let currentMansionReport = null, currentRoomBundle = null, currentLive3DView = null, currentReinforcementPackage = null, reinforcementStatus = null;
        try { currentMansionReport = apis.mansionApi?.getReport?.() || null; } catch (e) { bucket.warnings.push('v170 Mansion report unavailable: '+text(e.message||e)); }
        try { currentRoomBundle = apis.floors?.getRoomGeometryBundle?.() || null; } catch (e) { bucket.warnings.push('v170 room programme unavailable: '+text(e.message||e)); }
        try { currentLive3DView = window.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.() || null; } catch (e) { bucket.warnings.push('v170 Live 3D geometry unavailable: '+text(e.message||e)); }
        try { currentReinforcementPackage = apis.reinforcement?.getPackage?.() || null; } catch (e) { bucket.warnings.push('v170 reinforcement package unavailable: '+text(e.message||e)); }
        try { reinforcementStatus = apis.reinforcement?.status?.() || null; } catch (_) { reinforcementStatus = null; }
        const result = detailEngine.buildArtifacts(canonical, {
          sectionModel,
          mansionReport:currentMansionReport,
          roomBundle:currentRoomBundle,
          live3dView:currentLive3DView,
          reinforcementPackage:currentReinforcementPackage,
          reinforcementStatus
        });
        const existing = new Set(bucket.files.map(file=>file.name));
        let added=0,collisions=0,addFailures=0;
        const issued=[];
        for (const artifact of (result.artifacts||[])) {
          const path = folder + artifact.name;
          if (existing.has(path)) {
            collisions++;
            noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v170 additive discipline detail supplement','The existing artifact was retained unchanged. Review the collision register; this package never replaces an existing path.');
            continue;
          }
          if (addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)) {
            existing.add(path); added++; issued.push({path,bytes:bytesOf(artifact.content),type:artifact.type||'text/plain',validation:artifact.validation||'SOURCE_DERIVED'});
          } else addFailures++;
        }
        (result.gaps||[]).forEach(gap=>noteGap(bucket,'v170 discipline detail · '+gap.discipline,gap.status,gap.source,gap.action));
        bucket.disciplineDetailingV170 = {
          status: added>0 ? ((collisions||addFailures||result.gaps?.length) ? 'ADDED_WITH_EXPLICIT_HOLDS' : 'ADDED') : 'BLOCKED',
          version:result.version||detailEngine.version, modelRevision:result.modelRevision||canonical.revision,
          folder, additiveOnly:true, artifactCount:added, dxfCount:issued.filter(x=>/\.dxf$/i.test(x.path)).length,
          gapCount:(result.gaps||[]).length, collisions, addFailures,
          summary:result.summary||null,
          sourceGate:'CURRENT SECTION 01 MODEL + FRESH MANSION REPORT + FRESH FLOOR BUNDLE + LIVE 3D OPENING RECONCILIATION'
        };
        if (added) {
          const core = window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
          if (typeof core?.sha256Hex === 'function') {
            try {
              const records=[];
              for (const item of issued) {
                const file=bucket.files.find(x=>x.name===item.path);
                if (file) records.push({path:item.path,bytes:bytesOf(file.content),sha256:await core.sha256Hex(file.content),type:file.type||item.type,validation:item.validation});
              }
              const manifest={schema:'terravex.discipline-detail-evidence.v170',version:'170.0.0',generatedAt:nowIso(),modelRevision:bucket.disciplineDetailingV170.modelRevision,additiveOnly:true,artifactCount:records.length,artifacts:records,summary:result.summary||null,gaps:result.gaps||[],notice:'SHA-256 verifies artifact identity, not engineering correctness, design-code compliance or construction approval.'};
              const manifestPath=folder+'00-EVIDENCE/DISCIPLINE-DETAIL-MANIFEST-v170.json';
              const checksumPath=folder+'00-EVIDENCE/DISCIPLINE-DETAIL-SHA256SUMS-v170.txt';
              let manifestHash=null;
              if (!existing.has(manifestPath)) {
                const manifestText=jsonText(manifest);
                if (addArtifact(bucket,manifestPath,manifestText,'application/json;charset=utf-8','v170 source-traceable discipline detail evidence manifest','JSON_SHA256_EVIDENCE_MANIFEST')) { existing.add(manifestPath); manifestHash=await core.sha256Hex(manifestText); bucket.disciplineDetailingV170.artifactCount++; }
              } else noteGap(bucket,manifestPath,'PATH COLLISION · MANIFEST NOT OVERWRITTEN','v170 evidence manifest','Existing manifest retained unchanged.');
              if (manifestHash && !existing.has(checksumPath)) {
                const sums=records.map(r=>r.sha256+'  '+r.path).concat([manifestHash+'  '+manifestPath]).join('\r\n')+'\r\n';
                if (addArtifact(bucket,checksumPath,sums,'text/plain;charset=utf-8','v170 SHA-256 checksum list','SHA256_CHECKSUM_LIST')) { existing.add(checksumPath); bucket.disciplineDetailingV170.artifactCount++; }
              } else if (existing.has(checksumPath)) noteGap(bucket,checksumPath,'PATH COLLISION · CHECKSUM NOT OVERWRITTEN','v170 checksum list','Existing checksum file retained unchanged.');
              bucket.disciplineDetailingV170.evidence=manifestHash?'SHA256_MANIFEST_AND_CHECKSUMS_ADDED':'PARTIAL_OR_COLLISION_HOLD';
            } catch (hashError) {
              bucket.disciplineDetailingV170.evidence='NOT GENERATED · '+text(hashError.message||hashError);
              noteGap(bucket,'v170 discipline detail integrity evidence','NOT GENERATED','TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113.sha256Hex','Deploy the existing SHA-256 core over a secure browser context and regenerate; CAD outputs are retained.');
            }
          } else {
            bucket.disciplineDetailingV170.evidence='UNAVAILABLE · SHA256 API MISSING';
            noteGap(bucket,'v170 discipline detail integrity evidence','UNAVAILABLE','TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113.sha256Hex','Deploy the existing Computational Design Core SHA-256 API; no existing output is modified.');
          }
          bucket.warnings.push('v170 added a separate 10-DISCIPLINE-DETAILS-v170 supplement. Existing master CAD, v169 details, v166 structural CAD, BBS/BOQ and all prior artifacts were retained. Schematic, preliminary and HOLD drawings are classified individually.');
        }
      } catch (error) {
        bucket.disciplineDetailingV170 = {status:'BLOCKED',version:detailEngine.version||'170.0.0',artifactCount:0,folder,reason:text(error&&error.message||error),additiveOnly:true};
        noteGap(bucket,'Consolidated discipline detailing v170','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_ENGINEERING_DISCIPLINE_DETAILING_V170.buildArtifacts','Inspect the source-derived evidence and current model. Existing output files remain untouched.');
      }
    },token);

    await doStep(22.8,'Generating the additive R2000 CAD master-detail supplement and discipline evidence…',async () => {
      const cadMaster = window.TERRAVEX_ENGINEERING_CAD_MASTER_V171;
      const folder = cadMaster?.FOLDER || '11-CAD-MASTER-DETAILING-v171/';
      if (!cadMaster || typeof cadMaster.buildArtifacts !== 'function') {
        bucket.engineeringCadMasterV171 = { status:'BLOCKED', version:'171.0.0', folder, artifactCount:0, additiveOnly:true, reason:'CAD MASTER ENGINE NOT LOADED' };
        noteGap(bucket,'Consolidated R2000 CAD master-detail supplement','MODULE UNAVAILABLE · EXISTING OUTPUTS RETAINED','TERRAVEX_ENGINEERING_CAD_MASTER_V171','Deploy engineering-cad-master-engine-v171.js and refresh the application.');
        return;
      }
      try {
        const sectionModel = studio.getLatest?.() || model;
        if (fingerprint(sectionModel) !== modelFingerprint) throw new Error('Section 01 model identity changed during CAD master generation; new supplement issuance is stopped.');
        const canonical = studio.getUnifiedProjectModel?.(sectionModel);
        if (!canonical || canonical.valid !== true) {
          const reason = (canonical?.errors || ['Current canonical building model is invalid.']).join(' ');
          bucket.engineeringCadMasterV171 = { status:'BLOCKED', version:cadMaster.version, folder, artifactCount:0, additiveOnly:true, reason };
          noteGap(bucket,'Consolidated R2000 CAD master-detail supplement','BLOCKED · '+reason,'TERRAVEX_ENGINEERING_STUDIO.getUnifiedProjectModel(getLatest())','Correct the current Section 01 model and regenerate. All existing CAD artifacts remain unchanged.');
          return;
        }
        if (bucket.unifiedCadDetailing?.modelRevision && canonical.revision !== bucket.unifiedCadDetailing.modelRevision) throw new Error('v169 and v171 model revisions do not match; mixed-revision CAD output is prohibited.');
        if (bucket.disciplineDetailingV170?.modelRevision && canonical.revision !== bucket.disciplineDetailingV170.modelRevision) throw new Error('v170 and v171 model revisions do not match; mixed-revision CAD output is prohibited.');

        let mansion = null, roomBundle = null, live3dView = null, reinforcement = null, reinforcementStatus = null;
        let structuralSnapshot = null, rccState = null, steelState = null, foundationState = null, clashSnapshot = null;
        try { mansion = apis.mansionApi?.getReport?.() || null; } catch (e) { bucket.warnings.push('v171 Mansion report unavailable: '+text(e.message||e)); }
        try { roomBundle = apis.floors?.getRoomGeometryBundle?.() || null; } catch (e) { bucket.warnings.push('v171 room bundle unavailable: '+text(e.message||e)); }
        try { live3dView = window.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.() || null; } catch (e) { bucket.warnings.push('v171 Live 3D schedule unavailable: '+text(e.message||e)); }
        try { reinforcement = apis.reinforcement?.getPackage?.() || null; } catch (e) { bucket.warnings.push('v171 reinforcement input unavailable: '+text(e.message||e)); }
        try { reinforcementStatus = apis.reinforcement?.status?.() || null; } catch (_) { reinforcementStatus = null; }
        try { structuralSnapshot = window.TERRAVEX_ENGINEERING_LOAD_COMBINATION_ENVELOPE_V164?.getAnalysisSnapshot?.() || null; } catch (e) { bucket.warnings.push('v171 structural snapshot unavailable: '+text(e.message||e)); }
        try { rccState = window.TERRAVEX_RCC_DESIGN_VERIFICATION_V98?.getState?.() || null; } catch (e) { bucket.warnings.push('v171 RCC state unavailable: '+text(e.message||e)); }
        try { steelState = window.TERRAVEX_STEEL_DESIGN_VERIFICATION_V97?.getState?.() || null; } catch (e) { bucket.warnings.push('v171 steel state unavailable: '+text(e.message||e)); }
        try { foundationState = window.TERRAVEX_FOUNDATION_GEOTECHNICAL_V99?.getState?.() || null; } catch (e) { bucket.warnings.push('v171 foundation state unavailable: '+text(e.message||e)); }
        try { clashSnapshot = window.TERRAVEX_BIM_CLASH_ENGINE_V91?.getSnapshot?.() || null; } catch (e) { bucket.warnings.push('v171 BIM clash snapshot unavailable: '+text(e.message||e)); }

        const result = cadMaster.buildArtifacts(canonical, {
          sectionModel, mansionReport:mansion, roomBundle, live3dView, reinforcementPackage:reinforcement,
          reinforcementStatus, core:window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113,
          structuralSnapshot, rccState, steelState, foundationState, clashSnapshot,
          v170Api:window.TERRAVEX_ENGINEERING_DISCIPLINE_DETAILING_V170,
          sourceFingerprint:modelFingerprint, catalogPack
        });
        const existing = new Set(bucket.files.map(file => file.name));
        let added=0, collisions=0, addFailures=0;
        const issued=[];
        for (const artifact of (result.artifacts || [])) {
          const path = folder + artifact.name;
          if (existing.has(path)) {
            collisions++;
            noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v171 additive CAD master supplement','The existing artifact was retained unchanged. Review the gap register; v171 never replaces an existing output path.');
            continue;
          }
          if (addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)) {
            existing.add(path); added++; issued.push({path,content:artifact.content,type:artifact.type||'text/plain',validation:artifact.validation||'SOURCE_DERIVED'});
          } else addFailures++;
        }
        (result.gaps || []).forEach(g => noteGap(bucket,'v171 CAD master · '+g.discipline,g.status,g.required,'Provide current verified source geometry / discipline calculation before issuing construction detail.'));

        let evidence='UNAVAILABLE · SHA256 API MISSING', evidenceAdded=0;
        const core = window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
        if (added && typeof core?.sha256Hex === 'function') {
          try {
            const records=[];
            for (const item of issued) records.push({path:item.path,bytes:bytesOf(item.content),sha256:await core.sha256Hex(item.content),type:item.type,validation:item.validation});
            const manifest={schema:'terravex.cad-master-evidence.v171',version:'171.0.0',generatedAt:nowIso(),modelRevision:result.modelRevision,additiveOnly:true,artifactCount:records.length,artifacts:records,summary:result.summary||null,gaps:result.gaps||[],notice:'SHA-256 proves artifact identity only; it does not prove engineering correctness, code compliance, survey accuracy or construction approval.'};
            const manifestPath=folder+'00-EVIDENCE/CAD-MASTER-ARTIFACT-MANIFEST-v171.json';
            const checksumPath=folder+'00-EVIDENCE/CAD-MASTER-SHA256SUMS-v171.txt';
            let manifestHash=null;
            if (!existing.has(manifestPath)) {
              const manifestText=jsonText(manifest);
              if (addArtifact(bucket,manifestPath,manifestText,'application/json;charset=utf-8','v171 CAD master SHA-256 evidence manifest','JSON_SHA256_EVIDENCE_MANIFEST')) { existing.add(manifestPath); evidenceAdded++; manifestHash=await core.sha256Hex(manifestText); }
            } else noteGap(bucket,manifestPath,'PATH COLLISION · MANIFEST NOT OVERWRITTEN','v171 evidence manifest','Existing manifest retained unchanged.');
            if (manifestHash && !existing.has(checksumPath)) {
              const sums=records.map(r=>r.sha256+'  '+r.path).concat([manifestHash+'  '+manifestPath]).join('\r\n')+'\r\n';
              if (addArtifact(bucket,checksumPath,sums,'text/plain;charset=utf-8','v171 CAD master SHA-256 checksum list','SHA256_CHECKSUM_LIST')) { existing.add(checksumPath); evidenceAdded++; }
            } else if (existing.has(checksumPath)) noteGap(bucket,checksumPath,'PATH COLLISION · CHECKSUM NOT OVERWRITTEN','v171 evidence checksums','Existing checksum list retained unchanged.');
            evidence = manifestHash ? 'SHA256_MANIFEST_AND_CHECKSUMS_ADDED' : 'PARTIAL_OR_COLLISION_HOLD';
          } catch (e) { evidence='NOT GENERATED · '+text(e.message||e); noteGap(bucket,'v171 CAD master integrity evidence',evidence,'Computational Design Core SHA256 API','Review the manifest and regenerate in a secure browser context; CAD artifacts remain unchanged.'); }
        }
        bucket.engineeringCadMasterV171 = {
          status:added>0 ? ((collisions||addFailures||(result.gaps||[]).length) ? 'ADDED_WITH_EXPLICIT_HOLDS' : 'ADDED') : 'BLOCKED',
          version:result.version||cadMaster.version,modelRevision:result.modelRevision||canonical.revision,folder,additiveOnly:true,
          artifactCount:added+evidenceAdded,dxfCount:issued.filter(x=>/\.dxf$/i.test(x.path)).length,gapCount:(result.gaps||[]).length,
          collisions,addFailures,evidence,summary:result.summary||null,sourceGate:'ONE CURRENT SECTION 01 CANONICAL MODEL + MATCHED SOURCE BUNDLES + V113 STRUCTURAL AUDIT'
        };
        bucket.warnings.push('v171 added a separate '+folder+' R2000/mm CAD master-detail supplement. Existing master CAD, v169/v170 details, v166 structural CAD, field sheets, BBS/BOQ and all prior artifact paths were retained. Unsupported disciplines produce explicit HOLD sheets; no missing construction geometry or design capacity is inferred.');
      } catch (error) {
        bucket.engineeringCadMasterV171={status:'BLOCKED',version:cadMaster.version||'171.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};
        noteGap(bucket,'Consolidated R2000 CAD master-detail supplement','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_ENGINEERING_CAD_MASTER_V171.buildArtifacts','Review the canonical model, provider revision and source evidence. All existing output artifacts remain unchanged.');
      }
    },token);

    await doStep(22.9,'Generating the revision-matched Architectural Geometry Master CAD supplement…',async () => {
      const geometryApi=window.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172;
      const folder=geometryApi?.FOLDER||'12-ARCHITECTURAL-GEOMETRY-v172/';
      if(!geometryApi||typeof geometryApi.buildArtifacts!=='function'){
        bucket.architecturalGeometryV172={status:'BLOCKED',version:'172.0.0',folder,artifactCount:0,additiveOnly:true,reason:'ARCHITECTURAL GEOMETRY MASTER NOT LOADED'};
        noteGap(bucket,'Architectural Geometry Master v172','MODULE UNAVAILABLE · EXISTING OUTPUTS RETAINED','TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172','Deploy engineering-architectural-geometry-master-v172.js and its CSS, then refresh.');
        return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Section 01 model changed during architectural CAD capture; mixed revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid; architectural CAD supplement is blocked.');
        if(bucket.engineeringCadMasterV171?.modelRevision&&bucket.engineeringCadMasterV171.modelRevision!==canonical.revision)throw new Error('v171 CAD master and v172 architectural geometry model revisions do not match.');
        let mansionReport=null;
        try{mansionReport=window.TERRAVEX_MANSION_STUDIO?.getReport?.()||null;}catch(e){bucket.warnings.push('v172 Mansion report unavailable: '+text(e.message||e));}
        const geometryInput=geometryApi.getCurrent?.(canonical)||null;
        const result=geometryApi.buildArtifacts(canonical,{geometryInput,mansionReport});
        const existing=new Set(bucket.files.map(file=>file.name));
        let added=0,collisions=0,addFailures=0;
        const issued=[];
        for(const artifact of (result.artifacts||[])){
          const path=folder+artifact.name;
          if(existing.has(path)){
            collisions++;
            noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v172 additive architectural geometry supplement','Existing artifact retained unchanged; inspect the gap register and use a new revision path if required.');
            continue;
          }
          if(addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)){
            existing.add(path);added++;issued.push({path,content:artifact.content,type:artifact.type||'text/plain',validation:artifact.validation||'SOURCE_GATED'});
          }else addFailures++;
        }
        (result.gaps||[]).forEach(g=>noteGap(bucket,'v172 architectural detail · '+g.discipline,g.status,'TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172',g.required));
        let evidence='UNAVAILABLE · SHA256 API MISSING';
        const core=window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
        if(added&&typeof core?.sha256Hex==='function'){
          try{
            const records=[];
            for(const item of issued)records.push({path:item.path,bytes:bytesOf(item.content),sha256:await core.sha256Hex(item.content),type:item.type,validation:item.validation});
            const manifest={schema:'terravex.architectural-geometry-evidence.v172',version:'172.0.0',generatedAt:nowIso(),modelRevision:canonical.revision,sourceFingerprint:modelFingerprint,additiveOnly:true,artifactCount:records.length,artifacts:records,summary:result.summary||null,gaps:result.gaps||[],notice:'SHA-256 proves file identity, not engineering correctness, code compliance, survey accuracy or construction approval.'};
            const manifestPath=folder+'00-EVIDENCE/ARCHITECTURAL-GEOMETRY-ARTIFACT-MANIFEST-v172.json';
            const checksumPath=folder+'00-EVIDENCE/ARCHITECTURAL-GEOMETRY-SHA256SUMS-v172.txt';
            let manifestHash=null;
            if(!existing.has(manifestPath)){
              const body=jsonText(manifest);
              if(addArtifact(bucket,manifestPath,body,'application/json;charset=utf-8','v172 artifact identity manifest','SHA256_EVIDENCE_MANIFEST')){existing.add(manifestPath);manifestHash=await core.sha256Hex(body);added++;}
            }else noteGap(bucket,manifestPath,'PATH COLLISION · MANIFEST RETAINED','v172 evidence','Existing manifest was not overwritten.');
            if(manifestHash&&!existing.has(checksumPath)){
              const sums=records.map(r=>r.sha256+'  '+r.path).concat([manifestHash+'  '+manifestPath]).join('\r\n')+'\r\n';
              if(addArtifact(bucket,checksumPath,sums,'text/plain;charset=utf-8','v172 SHA-256 checksum list','SHA256_CHECKSUM_LIST')){existing.add(checksumPath);added++;}
            }else if(existing.has(checksumPath))noteGap(bucket,checksumPath,'PATH COLLISION · CHECKSUM RETAINED','v172 evidence','Existing checksum file was not overwritten.');
            evidence=manifestHash?'SHA256_MANIFEST_AND_CHECKSUMS_ADDED':'PARTIAL_OR_COLLISION_HOLD';
          }catch(e){evidence='NOT GENERATED · '+text(e.message||e);noteGap(bucket,'v172 architectural geometry integrity evidence',evidence,'TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113.sha256Hex','Review the evidence manifest generation; all CAD artifacts remain additive.');}
        }
        bucket.architecturalGeometryV172={
          status:added>0?((collisions||addFailures||(result.gaps||[]).length)?'ADDED_WITH_INPUT_OR_DISCIPLINE_HOLDS':'ADDED'):'BLOCKED',
          version:result.version||geometryApi.version,modelRevision:result.modelRevision||canonical.revision,folder,additiveOnly:true,
          artifactCount:added,dxfCount:(result.artifacts||[]).filter(a=>/\.dxf$/i.test(a.name)).length,
          gapCount:(result.gaps||[]).length,collisions,addFailures,evidence,
          inputStatus:result.summary?.validInput?'GEOMETRY CHECKS PASS · REVIEW REQUIRED':'INPUT REQUIRED / INVALID · HOLD DRAWINGS ONLY',
          summary:result.summary||null,
          sourceGate:'CURRENT SECTION 01 CANONICAL REVISION + MATCHED IMPORTED V172 GEOMETRY JSON; MANSION AREA PROGRAMME IS NEVER PROMOTED TO ROOM COORDINATES'
        };
        bucket.warnings.push('v172 added a separate 12-ARCHITECTURAL-GEOMETRY-v172 folder. Room/wall/opening/stair/lift/roof CAD is generated only from explicit revision-matched geometry input. Area-only room programmes remain schedules, and missing input produces HOLD drawings. No previous output path is replaced.');
      }catch(error){
        bucket.architecturalGeometryV172={status:'BLOCKED',version:geometryApi.version||'172.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error.message||error)};
        noteGap(bucket,'Architectural Geometry Master v172','BUILD BLOCKED · '+text(error.message||error),'TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172.buildArtifacts','Correct the current model revision or geometry input; all existing outputs remain unchanged.');
      }
    },token);

    await doStep(22.91,'Generating the v188 source-gated structural construction-detail CAD sheets…',async () => {
      const detailCadApi=window.TERRAVEX_STRUCTURAL_CONSTRUCTION_DETAILS_V188;
      const folder=detailCadApi?.FOLDER||'16-STRUCTURAL-CONSTRUCTION-DETAILS-v188/';
      if(!detailCadApi||typeof detailCadApi.buildArtifacts!=='function'){
        bucket.structuralConstructionDetailsV188={status:'BLOCKED',version:'188.0.0',folder,artifactCount:0,additiveOnly:true,reason:'V188 STRUCTURAL CAD DETAIL MODULE NOT LOADED'};
        noteGap(bucket,'Structural Construction Detail CAD v188','MODULE UNAVAILABLE · ALL PRIOR OUTPUTS RETAINED','TERRAVEX_STRUCTURAL_CONSTRUCTION_DETAILS_V188','Deploy engineering-structural-construction-details-v188.js and hard-refresh the application.');
        return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Section 01 model changed during v188 structural CAD capture; mixed-revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid.');
        const geometryApi=window.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172;
        const detailApi=window.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185;
        const geometryInput=geometryApi?.getCurrent?.(canonical)||null;
        const detailInput=detailApi?.getCurrent?.(canonical)||null;
        const result=detailCadApi.buildArtifacts(canonical,{geometryInput,detailInput});
        const existing=new Set(bucket.files.map(file=>file.name));let added=0,collisions=0,failures=0,dxfCount=0;
        for(const artifact of result.artifacts||[]){
          const path=folder+artifact.name;
          if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v188 additive structural construction-detail CAD','Existing output retained; new revision path required for any replacement.');continue;}
          if(addArtifact(bucket,path,artifact.content,artifact.type||'text/plain;charset=utf-8',artifact.source||'v188 structural detail engine',artifact.validation||'SOURCE_GATED')){existing.add(path);added++;if(/\.dxf$/i.test(path))dxfCount++;}
          else failures++;
        }
        (result.gaps||[]).forEach(g=>noteGap(bucket,'v188 · '+g.discipline,g.status,'TERRAVEX_STRUCTURAL_CONSTRUCTION_DETAILS_V188',g.required));
        bucket.structuralConstructionDetailsV188={status:added>0?((collisions||failures||(result.gaps||[]).length)?'ADDED_WITH_EXPLICIT_INPUT_HOLDS':'ADDED'):'BLOCKED',version:result.version||'188.0.0',modelRevision:result.modelRevision||canonical.revision,folder,artifactCount:added,dxfCount,gapCount:(result.gaps||[]).length,collisions,failures,sourceGates:result.sourceGates||null,summary:result.summary||null,additiveOnly:true};
        bucket.warnings.push('v188 adds seven separate AC1015/R2000 mm structural CAD sheets in 16-STRUCTURAL-CONSTRUCTION-DETAILS-v188. Foundation/member geometry is emitted only from revision-matched v185 inputs; staircase geometry only from current v172 inputs. Reinforcement placement, piles and connection plates/bolts require explicit source fields. Missing data remain HOLD. This renderer is not a structural design solver or construction approval. All earlier CAD and app features are retained.');
      }catch(error){
        bucket.structuralConstructionDetailsV188={status:'BLOCKED',version:'188.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};
        noteGap(bucket,'Structural Construction Detail CAD v188','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_STRUCTURAL_CONSTRUCTION_DETAILS_V188.buildArtifacts','Correct the current revision-linked geometry/detail source; all existing outputs remain unchanged.');
      }
    },token);

    await doStep(22.92,'Integrating saved Structural Design & CAD Automation Studio v189 drawings…',async () => {
      const studioCad=window.TERRAVEX_STRUCTURAL_CAD_STUDIO_V189;
      if(!studioCad||typeof studioCad.buildArtifacts!=='function'){
        bucket.structuralCadStudioV189={status:'BLOCKED',version:'189.0.0',artifactCount:0,reason:'V189 STRUCTURAL CAD STUDIO MODULE NOT LOADED'};
        noteGap(bucket,'Structural Design & CAD Automation Studio v189','MODULE UNAVAILABLE','TERRAVEX_STRUCTURAL_CAD_STUDIO_V189','Deploy engineering-structural-cad-studio-v189.js and its CSS, then hard-refresh the application.');
        return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Section 01 model changed during v189 CAD capture; mixed-revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid.');
        const result=studioCad.buildArtifacts(canonical);
        if(!result.artifacts?.length){
          bucket.structuralCadStudioV189={status:result.summary?.status||'NO_SAVED_INPUT',version:result.version||'189.0.0',artifactCount:0,summary:result.summary||null,additiveOnly:true};
          return;
        }
        const folder=result.folder||'17-STRUCTURAL-CAD-AUTOMATION-v189/';
        const existing=new Set(bucket.files.map(file=>file.name));let added=0,collisions=0,failures=0,dxfCount=0;
        for(const artifact of result.artifacts||[]){
          const path=folder+artifact.name;
          if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v189 additive structural CAD studio','Existing output retained; new revision path required for any replacement.');continue;}
          if(addArtifact(bucket,path,artifact.content,artifact.type||'text/plain;charset=utf-8',artifact.source||'v189 structural CAD studio',artifact.validation||'SOURCE_INPUT_GATED')){existing.add(path);added++;if(/\.dxf$/i.test(path))dxfCount++;}
          else failures++;
        }
        bucket.structuralCadStudioV189={status:added>0?((collisions||failures||result.summary?.staleInputs)?'ADDED_WITH_INPUT_HOLDS':'ADDED'):'BLOCKED',version:result.version||'189.0.0',modelRevision:result.modelRevision||canonical.revision,folder,artifactCount:added,dxfCount,collisions,failures,summary:result.summary||null,additiveOnly:true};
        bucket.warnings.push('v189 adds a new Structural Design & CAD Automation Studio with seven discipline-specific R2000/mm DXF sheets, input schedules and a source report. Only saved user-entered geometry/detail values are drawn; optional reinforcement and connection layouts require explicit dimensions. Records bound to another Section 01 revision are excluded from geometry and marked HOLD. This is a CAD renderer, not a structural design solver or construction approval. Existing app panels and output paths remain unchanged.');
      }catch(error){
        bucket.structuralCadStudioV189={status:'BLOCKED',version:'189.0.0',artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};
        noteGap(bucket,'Structural Design & CAD Automation Studio v189','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_STRUCTURAL_CAD_STUDIO_V189.buildArtifacts','Correct the current Section 01 revision or structural input records; all existing outputs remain unchanged.');
      }
    },token);

    await doStep(22.93,'Integrating saved Architectural Drawing Inputs v190 into the selected-design CAD package…',async () => {
      const archCad=window.TERRAVEX_ARCHITECTURAL_CAD_STUDIO_V190;
      const folder=archCad?.FOLDER||'18-ARCHITECTURAL-CAD-AUTOMATION-v190/';
      if(!archCad||typeof archCad.buildArtifacts!=='function'){
        bucket.architecturalCadStudioV190={status:'BLOCKED',version:'190.0.0',folder,artifactCount:0,additiveOnly:true,reason:'ARCHITECTURAL CAD STUDIO MODULE NOT LOADED'};
        noteGap(bucket,'Architectural Drawing Input CAD Studio v190','MODULE UNAVAILABLE','TERRAVEX_ARCHITECTURAL_CAD_STUDIO_V190','Deploy engineering-architectural-cad-studio-v190.js and its stylesheet, then refresh.');
        return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Selected Section 01 design or CAD inputs changed during architectural capture; mixed-revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid.');
        const result=archCad.buildArtifacts(canonical);
        if(!result.artifacts?.length){
          bucket.architecturalCadStudioV190={status:result.summary?.status||'NO_SAVED_INPUT',version:result.version||'190.0.0',folder,artifactCount:0,summary:result.summary||null,selectedDesign:result.selectedDesign||null,additiveOnly:true};
          return;
        }
        const existing=new Set(bucket.files.map(file=>file.name));let added=0,collisions=0,failures=0,dxfCount=0;
        for(const artifact of result.artifacts||[]){
          const path=folder+artifact.name;
          if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v190 additive architectural CAD studio','Existing artifact retained; new output uses a unique path only.');continue;}
          if(addArtifact(bucket,path,artifact.content,artifact.type||'text/plain;charset=utf-8',artifact.source||'v190 architectural CAD studio',artifact.validation||'SOURCE_INPUT_GATED')){existing.add(path);added++;if(/\.dxf$/i.test(path))dxfCount++;}
          else failures++;
        }
        bucket.architecturalCadStudioV190={status:added>0?((collisions||failures||result.summary?.staleInputs)?'ADDED_WITH_INPUT_HOLDS':'ADDED'):'BLOCKED',version:result.version||'190.0.0',modelRevision:result.modelRevision||canonical.revision,selectedDesign:result.selectedDesign||null,folder,artifactCount:added,dxfCount,collisions,failures,summary:result.summary||null,additiveOnly:true};
        bucket.warnings.push('v190 adds 13 separate AC1015/R2000 mm architectural drawing sheets plus input registers. Saved records are tied to the committed SELECT ANY DESIGN output pack and current Section 01 revision when available; stale or design-mismatched records are excluded and marked HOLD. Room/opening, elevation/section and foundation geometry is source-input only; this renderer is not an architectural solver or construction approval.');
      }catch(error){
        bucket.architecturalCadStudioV190={status:'BLOCKED',version:'190.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};
        noteGap(bucket,'Architectural Drawing Input CAD Studio v190','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_ARCHITECTURAL_CAD_STUDIO_V190.buildArtifacts','Recheck the committed catalogue design and Section 01 revision; all existing drawing outputs are retained.');
      }
    },token);

    await doStep(22.94,'Adding uploaded 2D / 3D DXF Auto-Intake source geometry and extraction registers…',async () => {
      const intake=window.TERRAVEX_DXF_AUTO_INTAKE_V192;
      const folder=intake?.FOLDER||'19-DXF-AUTO-INTAKE-v192/';
      if(!intake||typeof intake.buildArtifacts!=='function'){
        bucket.dxfAutoIntakeV192={status:'MODULE_UNAVAILABLE',version:'192.0.0',folder,artifactCount:0,additiveOnly:true};
        noteGap(bucket,'2D / 3D DXF Auto-Intake v192','MODULE UNAVAILABLE','TERRAVEX_DXF_AUTO_INTAKE_V192','Deploy engineering-dxf-auto-intake-v192.js and CSS, then refresh. Existing output files are preserved.');
        return;
      }
      try{
        const result=intake.buildArtifacts(canonical);
        if(!result.artifacts?.length){bucket.dxfAutoIntakeV192={status:result.summary?.status||'NO_GENERATED_SOURCE_DXF',version:result.version||'192.0.0',folder,artifactCount:0,summary:result.summary||null,additiveOnly:true};return;}
        const existing=new Set(bucket.files.map(file=>file.name));let added=0,collisions=0,failures=0,dxfCount=0;
        for(const artifact of result.artifacts){const path=folder+artifact.name;if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v192 DXF auto-intake','Existing artifact retained; imported source output was skipped to prevent replacement.');continue;}if(addArtifact(bucket,path,artifact.content,artifact.type||'text/plain;charset=utf-8',artifact.source||'v192 uploaded DXF auto-intake',artifact.validation||'SOURCE_GEOMETRY_REVIEW_REQUIRED')){existing.add(path);added++;if(/\.dxf$/i.test(path))dxfCount++;}else failures++;}
        bucket.dxfAutoIntakeV192={status:added>0?((collisions||failures)?'ADDED_WITH_WARNINGS':'ADDED'):'BLOCKED',version:result.version||'192.0.0',folder,artifactCount:added,dxfCount,collisions,failures,summary:result.summary||null,additiveOnly:true};
        bucket.warnings.push('v192 uploaded source DXF is included only after AUTO-EXTRACT and GENERATE complete. Imported entities are converted into editable R2000/mm geometry; unsupported entities and non-derivable design values remain disclosed or HOLD. Imported geometry is not a validated structural / architectural design.');
      }catch(error){bucket.dxfAutoIntakeV192={status:'BLOCKED',version:'192.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};noteGap(bucket,'2D / 3D DXF Auto-Intake v192','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_DXF_AUTO_INTAKE_V192.buildArtifacts','Review the source DXF and generated-source audit; existing package outputs remain unchanged.');}
    },token);

    await doStep(22.95,'Generating the v183 unified design development and discipline readiness supplement…',async () => {
      const roadmapApi=window.TERRAVEX_UNIFIED_ENGINEERING_DEVELOPMENT_V183;
      const folder=roadmapApi?.FOLDER||'13-UNIFIED-ENGINEERING-DEVELOPMENT-v183/';
      if(!roadmapApi||typeof roadmapApi.buildArtifacts!=='function'){
        bucket.unifiedEngineeringDevelopmentV183={status:'BLOCKED',version:'183.0.0',folder,artifactCount:0,additiveOnly:true,reason:'V183 ROADMAP MODULE NOT LOADED'};
        noteGap(bucket,'Unified Engineering Development v183','MODULE UNAVAILABLE · ALL PRIOR OUTPUTS RETAINED','TERRAVEX_UNIFIED_ENGINEERING_DEVELOPMENT_V183','Deploy engineering-unified-design-development-v183.js and CSS, then refresh.');
        return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Section 01 model changed during v183 capture; mixed-revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid.');
        const geometryApi=window.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172;
        const geometryInput=geometryApi?.getCurrent?.(canonical)||null;
        const result=roadmapApi.buildArtifacts(canonical,{geometryInput});
        const existing=new Set(bucket.files.map(file=>file.name));
        let added=0,collisions=0,addFailures=0;const issued=[];
        for(const artifact of (result.artifacts||[])){
          const path=folder+artifact.name;
          if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v183 additive development supplement','Existing output retained; use a new revision path for a new issue.');continue;}
          if(addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)){
            existing.add(path);added++;issued.push({path,content:artifact.content,type:artifact.type||'text/plain',validation:artifact.validation||'SOURCE_GATED'});
          }else addFailures++;
        }
        (result.gaps||[]).forEach(g=>noteGap(bucket,'v183 · '+(g.path||'development output'),g.status,'TERRAVEX_UNIFIED_ENGINEERING_DEVELOPMENT_V183',g.required));
        let evidence='UNAVAILABLE · SHA256 API MISSING';
        const core=window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
        if(added&&typeof core?.sha256Hex==='function'){
          try{
            const records=[];
            for(const item of issued)records.push({path:item.path,bytes:bytesOf(item.content),sha256:await core.sha256Hex(item.content),type:item.type,validation:item.validation});
            const manifest={schema:'terravex.unified-engineering-development-evidence.v183',version:'183.0.0',generatedAt:nowIso(),modelRevision:canonical.revision,sourceFingerprint:modelFingerprint,additiveOnly:true,artifacts:records,summary:result.summary||null,notice:'SHA-256 proves artifact identity, not engineering correctness, code compliance, survey accuracy or construction approval.'};
            const manifestPath=folder+'00-EVIDENCE/ARTIFACT-MANIFEST-v183.json';
            const checksumPath=folder+'00-EVIDENCE/SHA256SUMS-v183.txt';
            let hash=null;
            if(!existing.has(manifestPath)){const body=jsonText(manifest);if(addArtifact(bucket,manifestPath,body,'application/json;charset=utf-8','v183 artifact integrity manifest','SHA256_EVIDENCE_MANIFEST')){existing.add(manifestPath);hash=await core.sha256Hex(body);added++;}}
            else noteGap(bucket,manifestPath,'PATH COLLISION · MANIFEST NOT OVERWRITTEN','v183 evidence','Existing manifest retained unchanged.');
            if(hash&&!existing.has(checksumPath)){const sums=records.map(r=>r.sha256+'  '+r.path).concat([hash+'  '+manifestPath]).join('\r\n')+'\r\n';if(addArtifact(bucket,checksumPath,sums,'text/plain;charset=utf-8','v183 SHA-256 checksum list','SHA256_CHECKSUM_LIST')){existing.add(checksumPath);added++;}}
            else if(existing.has(checksumPath))noteGap(bucket,checksumPath,'PATH COLLISION · CHECKSUM NOT OVERWRITTEN','v183 evidence','Existing checksum retained unchanged.');
            evidence=hash?'SHA256_MANIFEST_AND_CHECKSUMS_ADDED':'PARTIAL_OR_COLLISION_HOLD';
          }catch(e){evidence='NOT GENERATED · '+text(e.message||e);noteGap(bucket,'v183 integrity evidence',evidence,'V113 SHA256 API','All generated CAD artifacts remain unchanged.');}
        }
        bucket.unifiedEngineeringDevelopmentV183={status:added>0?((collisions||addFailures||(result.gaps||[]).length)?'ADDED_WITH_EXPLICIT_HOLDS':'ADDED'):'BLOCKED',version:result.version||roadmapApi.version,modelRevision:result.modelRevision||canonical.revision,folder,additiveOnly:true,artifactCount:added,dxfCount:(result.artifacts||[]).filter(a=>/\.dxf$/i.test(a.name)).length,gapCount:(result.gaps||[]).length,collisions,addFailures,evidence,summary:result.summary||null};
        bucket.warnings.push('v183 adds a separate unified design development/readiness folder. Area-program room layout is schematic and currently restricted to axis-aligned rectangular footprints; imported ASCII DXF requires declared INSUNITS and confirmed Section 01 local XY basis. Full 3D frame FEM, complete RCC/Steel/Geotechnical, MEP/Fire and semantic BIM solvers remain explicit LIMITED/HOLD states. All prior output files and paths are retained.');
      }catch(error){
        bucket.unifiedEngineeringDevelopmentV183={status:'BLOCKED',version:roadmapApi.version||'183.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};
        noteGap(bucket,'Unified Engineering Development v183','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_UNIFIED_ENGINEERING_DEVELOPMENT_V183.buildArtifacts','Correct the canonical model; all previous artifacts remain unchanged.');
      }
    },token);

    await doStep(22.96,'Generating the v184 intelligent room-layout and adjacency CAD supplement…',async () => {
      const roomApi=window.TERRAVEX_INTELLIGENT_ROOM_LAYOUT_V184;
      const folder=roomApi?.FOLDER||'14-INTELLIGENT-ROOM-LAYOUT-v184/';
      if(!roomApi||typeof roomApi.buildArtifacts!=='function'){
        bucket.intelligentRoomLayoutV184={status:'BLOCKED',version:'184.0.0',folder,artifactCount:0,additiveOnly:true,reason:'V184 INTELLIGENT ROOM LAYOUT MODULE NOT LOADED'};
        noteGap(bucket,'Intelligent Room Layout v184','MODULE UNAVAILABLE · ALL PRIOR OUTPUTS RETAINED','TERRAVEX_INTELLIGENT_ROOM_LAYOUT_V184','Deploy engineering-intelligent-room-layout-v184.js and CSS, then refresh.');
        return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Section 01 model changed during v184 capture; mixed-revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid.');
        const geometryApi=window.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172;
        const geometryInput=geometryApi?.getCurrent?.(canonical)||null;
        const result=roomApi.buildArtifacts(canonical,{geometryInput,layoutResult:roomApi.getLastResult?.()||null});
        const existing=new Set(bucket.files.map(file=>file.name));
        let added=0,collisions=0,addFailures=0;const issued=[];
        for(const artifact of (result.artifacts||[])){
          const path=folder+artifact.name;
          if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v184 intelligent room-layout supplement','Existing artifact retained unchanged; issue to a new revision folder to preserve prior output.');continue;}
          if(addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)){
            existing.add(path);added++;issued.push({path,content:artifact.content,type:artifact.type||'text/plain',validation:artifact.validation||'SOURCE_GATED'});
          }else addFailures++;
        }
        (result.gaps||[]).forEach(g=>noteGap(bucket,'v184 · '+(g.discipline||'room layout'),g.status,'TERRAVEX_INTELLIGENT_ROOM_LAYOUT_V184',g.required));
        let evidence='UNAVAILABLE · SHA256 API MISSING';
        const core=window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
        if(added&&typeof core?.sha256Hex==='function'){
          try{
            const records=[];
            for(const item of issued)records.push({path:item.path,bytes:bytesOf(item.content),sha256:await core.sha256Hex(item.content),type:item.type,validation:item.validation});
            const manifest={schema:'terravex.intelligent-room-layout-evidence.v184',version:'184.0.0',generatedAt:nowIso(),modelRevision:canonical.revision,sourceFingerprint:modelFingerprint,geometryFingerprint:result.summary?.geometryFingerprint||null,additiveOnly:true,artifacts:records,summary:result.summary||null,notice:'SHA-256 proves artifact identity, not room-layout suitability, access, egress, code compliance, survey accuracy or construction approval.'};
            const manifestPath=folder+'05-EVIDENCE/ARTIFACT-MANIFEST-v184.json';
            const checksumPath=folder+'05-EVIDENCE/SHA256SUMS-v184.txt';
            let hash=null;
            if(!existing.has(manifestPath)){const body=jsonText(manifest);if(addArtifact(bucket,manifestPath,body,'application/json;charset=utf-8','v184 artifact integrity manifest','SHA256_EVIDENCE_MANIFEST')){existing.add(manifestPath);hash=await core.sha256Hex(body);added++;}}
            else noteGap(bucket,manifestPath,'PATH COLLISION · MANIFEST NOT OVERWRITTEN','v184 evidence','Existing manifest retained unchanged.');
            if(hash&&!existing.has(checksumPath)){const sums=records.map(r=>r.sha256+'  '+r.path).concat([hash+'  '+manifestPath]).join('\r\n')+'\r\n';if(addArtifact(bucket,checksumPath,sums,'text/plain;charset=utf-8','v184 SHA-256 checksum list','SHA256_CHECKSUM_LIST')){existing.add(checksumPath);added++;}}
            else if(existing.has(checksumPath))noteGap(bucket,checksumPath,'PATH COLLISION · CHECKSUM NOT OVERWRITTEN','v184 evidence','Existing checksum retained unchanged.');
            evidence=hash?'SHA256_MANIFEST_AND_CHECKSUMS_ADDED':'PARTIAL_OR_COLLISION_HOLD';
          }catch(e){evidence='NOT GENERATED · '+text(e.message||e);noteGap(bucket,'v184 integrity evidence',evidence,'V113 SHA256 API','All generated CAD artifacts remain unchanged.');}
        }
        bucket.intelligentRoomLayoutV184={status:added>0?((collisions||addFailures||(result.gaps||[]).length||result.summary?.holdCount)?'ADDED_WITH_EXPLICIT_HOLDS':'ADDED'):'BLOCKED',version:result.version||roomApi.version,modelRevision:result.modelRevision||canonical.revision,folder,additiveOnly:true,artifactCount:added,dxfCount:(result.artifacts||[]).filter(a=>/\.dxf$/i.test(a.name)).length,gapCount:(result.gaps||[]).length,collisions,addFailures,evidence,summary:result.summary||null};
        bucket.warnings.push('v184 adds a separate intelligent room-layout and spatial-adjacency supplement. Automatic optimization is limited to axis-aligned rectangular footprints and rectangular room packing. Shared-boundary adjacency is not door access or fire egress; explicit doors are required for geometric door-graph checks. All prior output paths are retained.');
      }catch(error){
        bucket.intelligentRoomLayoutV184={status:'BLOCKED',version:roomApi.version||'184.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};
        noteGap(bucket,'Intelligent Room Layout v184','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_INTELLIGENT_ROOM_LAYOUT_V184.buildArtifacts','Correct the current model/geometry source; all existing output artifacts remain unchanged.');
      }
    },token);

    await doStep(22.97,'Generating v185 coordinated architectural, structural, MEP/fire, site and 3D detail outputs…',async () => {
      const detailApi=window.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185;
      const folder=detailApi?.FOLDER||'15-CONSTRUCTION-DETAIL-COORDINATION-v185/';
      if(!detailApi||typeof detailApi.buildArtifacts!=='function'){
        bucket.constructionDetailCoordinationV185={status:'BLOCKED',version:'185.0.0',folder,artifactCount:0,reason:'V185 DETAIL COORDINATION MODULE NOT LOADED'};
        noteGap(bucket,'Construction Detail Coordination v185','MODULE UNAVAILABLE · ALL PRIOR OUTPUTS RETAINED','TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185','Deploy v185 JS/CSS and refresh.');return;
      }
      try{
        const currentModel=studio.getLatest?.()||model;
        if(fingerprint(currentModel)!==modelFingerprint)throw new Error('Section 01 model changed during v185 capture; mixed-revision output is blocked.');
        const canonical=studio.getUnifiedProjectModel?.(currentModel);
        if(!canonical||canonical.valid!==true)throw new Error('Current Section 01 canonical model is invalid.');
        const geometryInput=window.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172?.getCurrent?.(canonical)||null;
        const detailInput=detailApi.getCurrent?.(canonical)||null;
        const result=detailApi.buildArtifacts(canonical,{geometryInput,detailInput});
        const existing=new Set(bucket.files.map(file=>file.name));let added=0,collisions=0,failures=0;
        for(const artifact of result.artifacts||[]){const path=folder+artifact.name;if(existing.has(path)){collisions++;noteGap(bucket,path,'PATH COLLISION · EXISTING FILE NOT OVERWRITTEN','v185 additive detail coordination','Existing output retained. Issue a new revision folder to preserve it.');continue;}if(addArtifact(bucket,path,artifact.content,artifact.type,artifact.source,artifact.validation)){existing.add(path);added++;}else failures++;}
        (result.gaps||[]).forEach(g=>noteGap(bucket,'v185 · '+g.discipline,g.status,'TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185',g.required));
        if(result.monitorOverlay&&typeof window.TERRAVEX_LIVE_3D_MONITOR?.setEngineeringDetailOverlay==='function'){
          try{window.TERRAVEX_LIVE_3D_MONITOR.setEngineeringDetailOverlay({version:'185.0.0',modelRevision:canonical.revision,source:'v172 geometry + v185 explicit discipline inputs'},result.monitorOverlay);}
          catch(e){noteGap(bucket,'v185 Live 3D detail overlay','NOT APPLIED · '+text(e.message||e),'TERRAVEX_LIVE_3D_MONITOR.setEngineeringDetailOverlay','Use the v185 subpanel to validate and apply the detail overlay.');}
        } else noteGap(bucket,'v185 Live 3D detail overlay','NOT APPLIED · CURRENT DETAIL INPUT OR MONITOR API UNAVAILABLE','v185 monitor overlay bridge','Import current v172 geometry and valid v185 detail JSON; refresh the monitor.');
        let evidence='UNAVAILABLE · SHA256 API MISSING';
        const hashCore=window.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
        if(added&&typeof hashCore?.sha256Hex==='function'){
          try{
            const records=[];for(const a of result.artifacts||[])records.push({path:folder+a.name,bytes:bytesOf(a.content),sha256:await hashCore.sha256Hex(a.content),type:a.type||'text/plain',validation:a.validation||'SOURCE_GATED'});
            const manifest={schema:'terravex.construction-detail-coordination-evidence.v185',version:'185.0.0',generatedAt:nowIso(),modelRevision:canonical.revision,sourceFingerprint:modelFingerprint,additiveOnly:true,artifacts:records,summary:result.summary||null,notice:'SHA-256 proves artifact identity only; it does not certify design adequacy, survey accuracy, code compliance or construction approval.'};
            const mp=folder+'00-EVIDENCE/ARTIFACT-MANIFEST-v185.json',sp=folder+'00-EVIDENCE/SHA256SUMS-v185.txt';
            if(!existing.has(mp)){const body=jsonText(manifest);if(addArtifact(bucket,mp,body,'application/json;charset=utf-8','v185 artifact SHA-256 manifest','SHA256_EVIDENCE_MANIFEST')){existing.add(mp);added++;const mh=await hashCore.sha256Hex(body);if(!existing.has(sp)){const sums=records.map(r=>r.sha256+'  '+r.path).concat([mh+'  '+mp]).join('\r\n')+'\r\n';if(addArtifact(bucket,sp,sums,'text/plain;charset=utf-8','v185 SHA-256 checksums','SHA256_CHECKSUM_LIST')){existing.add(sp);added++;}}}}else noteGap(bucket,mp,'PATH COLLISION · EXISTING EVIDENCE NOT OVERWRITTEN','v185 SHA256 evidence','Existing manifest retained unchanged.');
            evidence='SHA256_MANIFEST_AND_CHECKSUMS_ADDED';
          }catch(e){evidence='PARTIAL · '+text(e.message||e);noteGap(bucket,'v185 SHA256 evidence','NOT GENERATED · '+evidence,'V113 SHA256 API','DXF artifacts remain available; verify hashes independently.');}
        }
        bucket.constructionDetailCoordinationV185={status:added>0?((collisions||failures||(result.gaps||[]).length)?'ADDED_WITH_EXPLICIT_HOLDS':'ADDED'):'BLOCKED',version:result.version||'185.0.0',modelRevision:result.modelRevision||canonical.revision,folder,artifactCount:added,dxfCount:(result.artifacts||[]).filter(a=>/\.dxf$/i.test(a.name)).length,gapCount:(result.gaps||[]).length,collisions,failures,evidence,summary:result.summary||null,validation:result.validation||null,additiveOnly:true};
        bucket.warnings.push('v185 outputs use explicit v172 architectural geometry and user-supplied v185 discipline details only. Structural member schedules, rebar, steel connections and MEP/fire/medical-gas routes are not design-verified by this module. Survey controls are not independently certified. 3D overlay is a wireframe, not semantic BIM/closed solids. Model-space title blocks are not true Paper Space layouts. All existing outputs are retained.');
      }catch(error){bucket.constructionDetailCoordinationV185={status:'BLOCKED',version:'185.0.0',folder,artifactCount:0,additiveOnly:true,reason:text(error&&error.message||error)};noteGap(bucket,'Construction Detail Coordination v185','BUILD BLOCKED · '+text(error&&error.message||error),'TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185.buildArtifacts','Correct current model / geometry / detail JSON; all prior outputs retained.');}
    },token);

    if (mode === 'field') {
      await doStep(23,'Combining the canonical 2D plan and 3D massing into one master CAD drawing…',() => {
        if (!canonicalPlanDxf || !canonicalMassingDxf) {
          noteGap(bucket,'Unified master CAD drawing','BLOCKED: CANONICAL 2D OR 3D SOURCE DRAWING MISSING','Section 01 CAD builders','Correct the Section 01 CAD builder error before issuing the field package.');
          throw new Error('A single master CAD file cannot be issued because both the 2D plan and 3D massing must pass validation.');
        }
        const fieldSummaryRows = bucket.fieldDesignSnapshot && window.TERRAVEX_FIELD_DESIGN_BRIDGE_V149?.buildMasterCadSummary ? window.TERRAVEX_FIELD_DESIGN_BRIDGE_V149.buildMasterCadSummary(bucket.fieldDesignSnapshot) : [];
        let liveEngineeringSync = null;
        let massingWithEngineeringOverlay = canonicalMassingDxf;
        const liveSyncApi = window.TERRAVEX_ENGINEERING_LIVE_MODEL_SYNC_V160;
        if (!liveSyncApi || typeof liveSyncApi.captureForExport !== 'function') {
          noteGap(bucket,'Live Engineering Model ↔ 3D Monitor ↔ Master DXF Synchronization','MODULE UNAVAILABLE','TERRAVEX_ENGINEERING_LIVE_MODEL_SYNC_V160','Install engineering-live-model-sync-v160.js and hard-refresh the application.');
        } else {
          try {
            liveEngineeringSync = liveSyncApi.captureForExport(model);
            const syncSummary = {
              schema: liveEngineeringSync.schema, version: liveEngineeringSync.version, capturedAt: liveEngineeringSync.capturedAt,
              projectId: liveEngineeringSync.projectId, modelRevision: liveEngineeringSync.modelRevision, viewRevision: liveEngineeringSync.viewRevision,
              drawingEligible: liveEngineeringSync.drawingEligible, classification: liveEngineeringSync.classification,
              units: liveEngineeringSync.units, statuses: liveEngineeringSync.statuses, byCategory: liveEngineeringSync.byCategory,
              blockers: liveEngineeringSync.blockers, warnings: liveEngineeringSync.warnings, stats: liveEngineeringSync.stats,
              limitations: liveEngineeringSync.limitations
            };
            addArtifact(bucket,'06-FIELD-EXECUTION/09-LIVE-ENGINEERING-MODEL-SYNC-v160.json',jsonText(syncSummary),'application/json','Canonical Section 01 model revision + existing 03 Live 3D monitor + source-registered discipline providers','JSON_SYNC_DIAGNOSTIC_PASS');
            if (liveEngineeringSync.drawingEligible && typeof liveEngineeringSync.dxf === 'string' && dxfLooksValid(liveEngineeringSync.dxf)) {
              const merge = appendDxfEntitySection(canonicalMassingDxf, liveEngineeringSync.dxf);
              massingWithEngineeringOverlay = merge.content;
              addArtifact(bucket,'06-FIELD-EXECUTION/08-LIVE-ENGINEERING-MODEL-OVERLAY-R12-METRES.dxf',liveEngineeringSync.dxf,'application/dxf','Current canonical room partition centre-lines + model grid references + revision-matched registered world-coordinate providers','R12_AC1009_METRES · SOURCE_REVISION_MATCH · LINE/TEXT_ENTITY_PREFLIGHT · '+merge.overlayEntityCount+' ENTITIES');
              liveEngineeringSync.mergeAudit = { baseMassingEntityCount: merge.baseEntityCount, overlayEntityCount: merge.overlayEntityCount, mergedMassingEntityCount: merge.mergedEntityCount, extents: merge.extents };
              bucket.warnings.push('Live Engineering overlay integrated into the Master DXF. It contains only source-linked coordination geometry; room lines are schematic centrelines and grid references are not surveyed site control.');
            } else {
              noteGap(bucket,'Live Engineering Model Overlay in Master DXF','NOT INTEGRATED · '+(liveEngineeringSync.blockers||[]).concat(Object.values(liveEngineeringSync.statuses||{}).map(x=>x.status||'')).filter(Boolean).slice(0,8).join(' | '),'Live 3D monitor + canonical model revision + discipline geometry providers','Resolve model/live revision mismatch or provide the required source geometry. Unsupported disciplines remain explicitly unavailable; do not infer construction geometry.');
            }
          } catch (liveSyncError) {
            noteGap(bucket,'Live Engineering Model Overlay in Master DXF','CAPTURE / MERGE FAILED: '+text(liveSyncError.message||liveSyncError),'TERRAVEX_ENGINEERING_LIVE_MODEL_SYNC_V160.captureForExport / appendDxfEntitySection','Inspect the source model, monitor revision and overlay entity validation. Original 2D/3D master drawings remain available without the failed overlay.');
          }
        }
        const master = buildMasterCadDxf(canonicalPlanDxf, massingWithEngineeringOverlay, modelFingerprint, fieldSummaryRows, liveEngineeringSync);
        addArtifact(bucket,'01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf',master.content,'application/dxf','Canonical Section 01 2D plan + 3D massing + revision-matched live engineering overlay when validated','R12_AC1009_METRES · 2D_AND_3D_ENTITIES · LIVE_ENGINEERING_OVERLAY_IF_VALID · FIELD_INPUT_SUMMARY_LAYER · 3DFACE_PRESENT · VIEWPORT_AND_EXTENTS_PASS');
        addArtifact(bucket,'00-START-HERE/CAD-MASTER-OPENING-GUIDE.html',makeCadOpeningGuide(model,master.stats),'text/html;charset=utf-8','TERRAVEX v160 CAD opening guide','HTML_DOCUMENT_PASS');
        addArtifact(bucket,'00-START-HERE/MASTER-CAD-STATISTICS.json',jsonText(master.stats),'application/json','TERRAVEX v143 master CAD entity audit','JSON_SERIALIZATION_PASS');
        bucket.warnings.push('Master CAD is a single R12 DXF containing the 2D plan and 3D massing side-by-side. Repeated 3D floor-grid overlay lines are omitted for faster opening; 2D grid and full model / analysis records remain in this field package.');
      },token);
    }

    await doStep(24,'Capturing the exact selected Live 3D monitor view, room details and colour-aware CAD…',() => {
      const fidelity = window.TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148;
      if (!fidelity) { noteGap(bucket,'Live 3D monitor-to-output fidelity bundle','MODULE UNAVAILABLE','TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148','Load the v148 monitor fidelity module and regenerate the package.'); return; }
      let capture = null;
      try { capture = fidelity.captureCurrent(model); }
      catch (e) { noteGap(bucket,'Live 3D monitor-to-output fidelity bundle','CAPTURE FAILED: '+e.message,'TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148.captureCurrent','Correct monitor/model synchronization and regenerate.'); return; }
      if (!capture || !capture.view || !capture.style) {
        noteGap(bucket,'Live 3D monitor-to-output fidelity bundle','NO CURRENT MONITOR VIEW','Live 3D monitor / Section 01 model','Open Engineering, calculate Section 01 and wait for the current 3D monitor view before packaging.');
        if (capture) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/LIVE-3D-MONITOR-BLOCKER-REPORT.json',jsonText({blockers:capture.blockers||[],warnings:capture.warnings||[],capturedAt:capture.capturedAt||nowIso()}),'application/json','TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148.captureCurrent()','BLOCKED_CAPTURE_DIAGNOSTIC');
        return;
      }
      const styleSlug=safeName(String(capture.style.id||capture.view.style||'selected').toUpperCase()).replace(/[^A-Za-z0-9_-]/g,'-');
      const floorTag='LEVEL-'+String(capture.floorIndex).padStart(2,'0');
      const revision=String(capture.view.modelRevision||'NO-REVISION');
      try {
        addArtifact(bucket,'05-ENGINEERING-EVIDENCE/LIVE-3D-MONITOR-DETAIL-EVIDENCE.json',fidelity.makeEvidenceJson(capture),'application/json','Live monitor getViewGeometry() + Section 01 current revision','JSON_SERIALIZATION_PASS · ROOM / SELECTION / MEASUREMENT / GEOMETRY INVENTORY');
      } catch (e) { noteGap(bucket,'Live 3D monitor detail evidence JSON','EXPORT FAILED: '+e.message,'TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148','Inspect the current monitor evidence payload.'); }
      try {
        const report=fidelity.makeReport(capture);
        if (htmlLooksValid(report)) addArtifact(bucket,'04-REPORTS/LIVE-3D-MONITOR-DETAIL-AND-OUTPUT-PARITY.html',report,'text/html;charset=utf-8','Live monitor + current Section 01 + v114 style report','HTML_DOCUMENT_PASS · DETAIL REGISTER APPENDED');
        else noteGap(bucket,'Live 3D monitor detail report','INVALID / EMPTY HTML','TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148.makeReport','Inspect the monitor detail report builder.');
      } catch (e) { noteGap(bucket,'Live 3D monitor detail report','REPORT FAILED: '+e.message,'TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148','Inspect the visual-style report builder.'); }
      bucket.warnings.push(...(capture.warnings||[]).map(x=>'Live 3D monitor: '+x));
      if (!capture.drawingEligible) {
        noteGap(bucket,'Style-matched Live 3D monitor DXF','BLOCKED · '+(capture.blockers||[]).join(' | '),'Live monitor / Section 01 consistency preflight','Resolve all blockers before issuing style-matched 3D CAD. See LIVE-3D-MONITOR-DETAIL-EVIDENCE.json.');
        noteGap(bucket,'Live monitor selected-floor plan DXF / SVG','BLOCKED · monitor-to-plan consistency failed','Live monitor / Section 01 consistency preflight','Recalculate Section 01 and correct monitor/plan mismatch before drawing export.');
        return;
      }
      const styleApi=window.TERRAVEX_LIVE3D_VISUAL_STYLE_API;
      try {
        const dxf=fidelity.make3dDxf(capture);
        if (dxfLooksValid(dxf) && (dxf.match(/^0\n3DFACE\n/gm)||[]).length===capture.geometryCounts.triangles && (dxf.match(/^0\nLINE\n/gm)||[]).length===capture.geometryCounts.lineSegments) {
          addArtifact(bucket,'01-DRAWINGS/LIVE-MONITOR-STYLE-MATCHED-3D-'+styleSlug+'-'+floorTag+'-R12-METRES.dxf',dxf,'application/dxf','Exact current monitor meshVertices + lineVertices + nearest-ACI material layers','R12_DXF_VALID · TRIANGLE_COUNT_EXACT · LINE_COUNT_EXACT · MONITOR REV '+revision);
        } else noteGap(bucket,'Style-matched Live 3D monitor DXF','ENTITY COUNT / R12 VALIDATION FAILED','TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148.make3dDxf','Inspect the monitor mesh buffer and generated CAD entity counts.');
      } catch (e) { noteGap(bucket,'Style-matched Live 3D monitor DXF','EXPORT FAILED: '+e.message,'TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148.make3dDxf','Inspect the selected style geometry and R12 entity limits.'); }
      try {
        const plan=styleApi.makePlanDxf(model,capture.layout,capture.style,capture.floorIndex,capture.view);
        if (dxfLooksValid(plan)) addArtifact(bucket,'01-DRAWINGS/LIVE-MONITOR-SELECTED-FLOOR-PLAN-'+styleSlug+'-'+floorTag+'-R12-METRES.dxf',plan,'application/dxf','Section 01 plan + current selected-floor room partition centreline projection','R12_DXF_HEADER_AND_EOF_PASS · ROOM SEGMENTS INCLUDED WHERE AVAILABLE');
        else noteGap(bucket,'Live monitor selected-floor plan DXF','INVALID / EMPTY DXF','TERRAVEX_LIVE3D_VISUAL_STYLE_API.makePlanDxf','Inspect the current plan layout and room geometry.');
      } catch (e) { noteGap(bucket,'Live monitor selected-floor plan DXF','EXPORT FAILED: '+e.message,'TERRAVEX_LIVE3D_VISUAL_STYLE_API.makePlanDxf','Check plan geometry and room segment availability.'); }
      try {
        const svg=styleApi.makeSvg(model,capture.layout,capture.style,capture.floorIndex,capture.view);
        if (svgLooksValid(svg)) addArtifact(bucket,'02-VISUALS/LIVE-MONITOR-SELECTED-FLOOR-PLAN-'+styleSlug+'-'+floorTag+'.svg',svg,'image/svg+xml','Current selected-style floor plan + monitor room partition overlay','SVG_ROOT_AND_CLOSING_TAG_PASS · ROOM SEGMENTS INCLUDED WHERE AVAILABLE');
        else noteGap(bucket,'Live monitor selected-floor SVG','INVALID / EMPTY SVG','TERRAVEX_LIVE3D_VISUAL_STYLE_API.makeSvg','Inspect the current plan SVG builder.');
      } catch (e) { noteGap(bucket,'Live monitor selected-floor SVG','EXPORT FAILED: '+e.message,'TERRAVEX_LIVE3D_VISUAL_STYLE_API.makeSvg','Check plan geometry and SVG renderer.'); }
    },token);

    await doStep(25,'Generating model-derived Section 01 SVG plan…',() => {
      try {
        const svg = callString(studio.buildSvg, [model]);
        if (svg && svgLooksValid(svg)) addArtifact(bucket,'02-VISUALS/SECTION01-2D-PLAN.svg',svg,'image/svg+xml','TERRAVEX_ENGINEERING_STUDIO.buildSvg(model)','SVG_ROOT_AND_CLOSING_TAG_PASS');
        else noteGap(bucket,'Section 01 SVG plan','BUILDER RETURNED INVALID / EMPTY SVG','TERRAVEX_ENGINEERING_STUDIO.buildSvg','Check the existing SVG renderer.');
      } catch (e) { noteGap(bucket,'Section 01 SVG plan','EXPORT FAILED: '+e.message,'TERRAVEX_ENGINEERING_STUDIO.buildSvg','Inspect the SVG renderer.'); }
    },token);

    if (mode === 'advanced' || mode === 'field') {
      const f = apis.floors;
      await doStep(32,'Generating room-aware all-floor plan DXF…',() => {
        if (!f) { noteGap(bucket,'All-floor plan / room coordination DXF','MODULE NOT AVAILABLE','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Load the existing floor-coordination module and its project model.'); return; }
        try {
          const result = f.buildAllFloorPlansDXF?.();
          const content = typeof result === 'string' ? result : result?.content;
          if (content && dxfLooksValid(content)) addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/ROOM-AWARE-ALL-FLOOR-PLANS-R12.dxf',content,'application/dxf','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAllFloorPlansDXF()','DXF_HEADER_AND_EOF_PASS');
          else noteGap(bucket,'Room-aware all-floor plans','NO VALID PROJECT OUTPUT RETURNED','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Open Automatic Engineering / floor coordination, calculate its model, then regenerate.');
        } catch (e) { noteGap(bucket,'Room-aware all-floor plans','NOT GENERATED: '+e.message,'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111','Check the floor-coordination source model and export status.'); }
      },token);
      await doStep(37,'Generating room-aware 3D floor coordination DXF…',() => {
        if (!f) return;
        try {
          const result = f.buildMainBuildingDXF?.();
          const content = typeof result === 'string' ? result : result?.content;
          if (content && dxfLooksValid(content)) addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/ROOM-AWARE-3D-BUILDING-COORDINATION-R12.dxf',content,'application/dxf','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildMainBuildingDXF()','DXF_HEADER_AND_EOF_PASS');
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

    if (mode === 'advanced' || mode === 'field') {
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
          if (linkedCad?.twoD?.content && dxfLooksValid(linkedCad.twoD.content)) addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/LINKED-REINFORCEMENT-2D-R12-MM.dxf',linkedCad.twoD.content,'application/dxf','TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign(active).twoD','DXF_HEADER_AND_EOF_PASS · VERIFY MEMBER INPUT');
          if (linkedCad?.threeD?.content && dxfLooksValid(linkedCad.threeD.content)) addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/LINKED-REINFORCEMENT-3D-R12-MM.dxf',linkedCad.threeD.content,'application/dxf','TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign(active).threeD','DXF_HEADER_AND_EOF_PASS · VERIFY MEMBER INPUT');
        } catch (e) { bucket.warnings.push('Linked reinforcement CAD: '+e.message); }
      },token);
    }

    if (mode === 'advanced' || mode === 'field') {
      await doStep(87,'Adding all available engineering evidence, discipline snapshots and specialist CAD…',() => {
        const solverState = collectSolverState(apis);
        if (solverState) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/SOLVER-CORE-JOBS-AND-STATUS.json',jsonText(solverState),'application/json','TERRAVEX_ENGINEERING_SOLVER_CORE.getState()','JSON_SERIALIZATION_PASS · JOBS MAY BE STALE / PRELIMINARY');
        try {
          const ws = apis.workspace?.getDisciplineSnapshot?.() || apis.automation?.getWorkspaceSnapshot?.();
          if (ws) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/PROJECT-WORKSPACE-DISCIPLINE-EVIDENCE.json',jsonText(ws),'application/json','Engineering Project Workspace snapshot','JSON_SERIALIZATION_PASS · FILE PRESENCE NOT VERIFICATION');
          const wss = apis.workspace?.getSolverSnapshot?.();
          if (wss) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/PROJECT-WORKSPACE-SOURCE-REGISTER.json',jsonText(wss),'application/json','TERRAVEX_ENGINEERING_WORKSPACE.getSolverSnapshot()','JSON_SERIALIZATION_PASS · UPLOADED SOURCES ARE NOT AUTOMATICALLY APPROVED');
        } catch (e) { bucket.warnings.push('Workspace evidence: '+e.message); }
        try {
          const defs = apis.automation?.getDisciplineDefinitions?.() || [];
          if (defs.length) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/DISCIPLINE-INPUT-REQUIREMENTS.json',jsonText(defs),'application/json','TERRAVEX_ENGINEERING_AUTOMATION.getDisciplineDefinitions()','JSON_SERIALIZATION_PASS');
        } catch (_) {}
        try {
          const form = apis.architectureForm?.getLatest?.();
          if (form) addArtifact(bucket,'01-DESIGN-COMPOSITION/ARCHITECTURE-FORM-OPTIMIZATION-SNAPSHOT.json',jsonText(form),'application/json','TERRAVEX_ARCHITECTURE_FORM.getLatest()','JSON_SERIALIZATION_PASS · CANDIDATE RANKING IS NOT ENGINEERING APPROVAL');
          else noteGap(bucket,'Architecture form optimization snapshot','NO CURRENT RESULT','TERRAVEX_ARCHITECTURE_FORM.getLatest()','Run the architecture form analysis if it is part of this project issue.');
        } catch (e) { bucket.warnings.push('Architecture form snapshot: '+e.message); }
        try {
          const civil = apis.civil?.getState?.();
          if (civil && (civil.calcAt || civil.result)) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/CIVIL-LOAD-AND-QUANTITY-SNAPSHOT.json',jsonText(civil),'application/json','TERRAVEX_CIVIL_ENGINEERING.getState()','JSON_SERIALIZATION_PASS · USER INPUT / ASSUMPTIONS MUST BE VERIFIED');
          else noteGap(bucket,'Civil load / quantity calculation snapshot','NO CURRENT RESULT','TERRAVEX_CIVIL_ENGINEERING.getState()','Complete the existing civil load/quantity inputs and calculate them before issuing.');
        } catch (e) { bucket.warnings.push('Civil engineering snapshot: '+e.message); }
        try {
          const records = apis.disciplineMonitor?.getRecords?.();
          if (records && Object.keys(records).length) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/DISCIPLINE-MONITOR-RECORDS.json',jsonText(records),'application/json','TERRAVEX_DISCIPLINE_MONITOR_ENGINE.getRecords()','JSON_SERIALIZATION_PASS · SOURCE EVIDENCE REVIEW ONLY');
          else noteGap(bucket,'Discipline monitor records','NO CURRENT REVIEW RECORDS','TERRAVEX_DISCIPLINE_MONITOR_ENGINE.getRecords()','Upload / parse source evidence and run the relevant discipline review.');
        } catch (e) { bucket.warnings.push('Discipline monitor snapshot: '+e.message); }
        try {
          const geo = window.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109?.getOutputPackSnapshot?.();
          if (geo) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/GEOTECHNICAL-INTELLIGENCE-SNAPSHOT.json',jsonText(geo),'application/json','TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109.getOutputPackSnapshot()','JSON_SERIALIZATION_PASS · SITE INVESTIGATION BASIS REQUIRED');
        } catch (e) { bucket.warnings.push('Geotechnical intelligence snapshot: '+e.message); }
        try {
          const pile = window.TERRAVEX_PILE_SITE_INTELLIGENCE_V108?.getContext?.();
          if (pile) addArtifact(bucket,'05-ENGINEERING-EVIDENCE/PILE-SITE-INTELLIGENCE-CONTEXT.json',jsonText(pile),'application/json','TERRAVEX_PILE_SITE_INTELLIGENCE_V108.getContext()','JSON_SERIALIZATION_PASS · REMOTE / SCREENING CONTEXT NOT A SOIL REPORT');
        } catch (e) { bucket.warnings.push('Pile site intelligence context: '+e.message); }
        try {
          const reviewDxf = apis.mansionApi?.exportDXF?.();
          if (typeof reviewDxf === 'string' && dxfLooksValid(reviewDxf)) addArtifact(bucket,'08-SPECIALIST-REFERENCE-CAD/AUTOMATIC-ENGINEERING-ALL-SHEETS-R12-MM.dxf',reviewDxf,'application/dxf','TERRAVEX_MANSION_STUDIO.exportDXF()','R12_DXF_HEADER_AND_EOF_PASS · MILLIMETRE UNITS · REVIEW SHEETS ONLY');
        } catch (e) { bucket.warnings.push('Automatic Engineering multi-sheet CAD: '+e.message); }
      },token);
    }

    await doStep(91,'Running consistency checks and finalizing the issue register…',() => {
      createCapabilityGaps(bucket,apis,model,catalogPack,mansionReport,reinforcementPackage);
      // GEKDIS v200: additive, source-aware design-rule coverage and companion DXF register sheets.
      // This layer never edits existing source drawings or executes unverified numeric code rules.
      const gekdisApi=window.TERRAVEX_GEKDIS_V200;
      if(gekdisApi && typeof gekdisApi.buildPackageArtifacts==='function') {
        const gekdisProfileFingerprint=typeof gekdisApi.getProfileFingerprint==='function'?gekdisApi.getProfileFingerprint():null;
        try {
          const gekdisBundle=gekdisApi.buildPackageArtifacts({
            files:bucket.files.map(file=>({name:file.name,content:file.content,type:file.type})),
            project:model,
            modelFingerprint,
            mode
          });
          const existingPaths=new Set(bucket.files.map(file=>file.name));
          let gekdisAdded=0,gekdisDxfAdded=0,gekdisDxfRejected=0,gekdisCollisions=0;
          for(const artifact of (gekdisBundle.artifacts||[])) {
            if(!artifact || typeof artifact.name!=='string' || typeof artifact.content!=='string' || !artifact.content.length) {
              noteGap(bucket,'GEKDIS artifact','HOLD · INVALID ARTIFACT RECORD','TERRAVEX_GEKDIS_V200','Regenerate the GEKDIS review package and inspect the runtime error.');
              continue;
            }
            if(existingPaths.has(artifact.name)) {
              gekdisCollisions++;
              noteGap(bucket,artifact.name,'PATH COLLISION · ORIGINAL ARTIFACT RETAINED','TERRAVEX_GEKDIS_V200','Resolve the naming collision in a new revision. Existing output was not overwritten.');
              continue;
            }
            if(/\.dxf$/i.test(artifact.name)) {
              const stats=gekdisApi._test?.parseDxfStats?.(artifact.content);
              if(!stats?.valid || stats.unitCode!==4 || !stats.textCount || !stats.layers?.length || !/\$ACADVER\n1\nAC1009/.test(artifact.content)) {
                gekdisDxfRejected++;
                noteGap(bucket,artifact.name,'HOLD · GEKDIS DXF PRE-FLIGHT FAILED','TERRAVEX_GEKDIS_V200 · R12 preflight','Require AC1009/R12, explicit millimetre INSUNITS (4), non-empty model-space entities, text annotations and declared layers.');
                continue;
              }
              gekdisDxfAdded++;
            }
            if(addArtifact(bucket,artifact.name,artifact.content,artifact.type,artifact.source,artifact.validation)) {
              existingPaths.add(artifact.name); gekdisAdded++;
            } else {
              noteGap(bucket,artifact.name,'HOLD · ARTIFACT COULD NOT BE ADDED','TERRAVEX_GEKDIS_V200','Review the package size and artifact register, then regenerate.');
            }
          }
          (gekdisBundle.gaps||[]).forEach(gap=>noteGap(bucket,gap.artifact,gap.status,gap.source,gap.action));
          bucket.gekdisGlobalKnowledgeV200={
            status:gekdisBundle.summary?.status||'PARTIAL',
            version:gekdisBundle.version||'200.0.0',
            summary:gekdisBundle.summary||{},
            profileFingerprint:gekdisBundle.profileFingerprint||gekdisProfileFingerprint,
            artifactCount:gekdisAdded,
            dxfRegisterCount:gekdisDxfAdded,
            rejectedDxfCount:gekdisDxfRejected,
            pathCollisionCount:gekdisCollisions,
            engineeringCompliance:'NOT_ASSESSED',
            constructionRelease:'NOT_FOR_CONSTRUCTION',
            additiveOnly:true
          };
          bucket.warnings.push('GEKDIS v200: '+gekdisAdded+' companion artifacts added, including '+gekdisDxfAdded+' AC1009/R12 millimetre drawing-register DXFs; '+gekdisDxfRejected+' DXF pre-flight rejection(s), '+gekdisCollisions+' collision(s). These are source-aware requirement/register sheets, not generated building design geometry or code-compliance certificates.');
        } catch(gekdisError) {
          bucket.gekdisGlobalKnowledgeV200={status:'BUILD_BLOCKED',version:'200.0.0',profileFingerprint:gekdisProfileFingerprint,artifactCount:0,engineeringCompliance:'NOT_ASSESSED',constructionRelease:'NOT_FOR_CONSTRUCTION',additiveOnly:true,error:text(gekdisError?.message||gekdisError)};
          noteGap(bucket,'GEKDIS v200 companion design intelligence package','BUILD_BLOCKED','TERRAVEX_GEKDIS_V200',text(gekdisError?.message||gekdisError)+' · Existing engineering outputs are retained; investigate GEKDIS separately.');
          bucket.warnings.push('GEKDIS v200 could not complete; existing output generation continues without replacing original artifacts. '+text(gekdisError?.message||gekdisError));
        }
      } else {
        bucket.gekdisGlobalKnowledgeV200={status:'MODULE_UNAVAILABLE',version:'200.0.0',artifactCount:0,engineeringCompliance:'NOT_ASSESSED',constructionRelease:'NOT_FOR_CONSTRUCTION',additiveOnly:true};
        noteGap(bucket,'GEKDIS v200 companion design intelligence package','MODULE_UNAVAILABLE','TERRAVEX_OUTPUT_COMMAND_CENTER_V143','Verify that the GEKDIS registry and engine scripts are deployed and loaded before generating a new package.');
      }
      const dxfAudit=validateAndNormalizeDxfArtifacts(bucket,mode);
      bucket.warnings.push('DXF package gate: '+dxfAudit.checked+' files validated, '+dxfAudit.normalized+' unit headers normalized from trusted filename metadata, '+dxfAudit.omitted+' invalid / unit-unknown files omitted and recorded.');
      const dxfDetailApi=window.TERRAVEX_DXF_DETAIL_COMPLETENESS_V186;
      if(!dxfDetailApi || typeof dxfDetailApi.auditArtifacts!=='function') throw new Error('DXF Detail Completeness v186 is unavailable. Refresh the app; an unaudited DXF package will not be issued.');
      const dxfDetailReview=dxfDetailApi.auditArtifacts(bucket.files,{mode,projectTitle:model.projectTitle||'Untitled project',modelRevision:modelFingerprint});
      if(dxfDetailReview.hardFailures.length){
        const detailErrors=dxfDetailReview.hardFailures.slice(0,5).map(item=>item.path+': '+item.errors.slice(0,2).join('; ')).join(' | ');
        throw new Error('DXF structural audit failed for '+dxfDetailReview.hardFailures.length+' drawing(s). Package blocked: '+detailErrors);
      }
      bucket.dxfDetailCompleteness=dxfDetailReview.summary;
      dxfDetailReview.scopeRows.filter(scope=>scope.status!=='GENERATED').forEach(scope=>{
        const label='DXF detail coverage · '+scope.label;
        if(!bucket.gaps.some(gap=>gap.artifact===label)) noteGap(bucket,label,scope.status,'TERRAVEX_DXF_DETAIL_COMPLETENESS_V186 · source artifact filename audit',scope.requiredAction);
      });
      const dxfQaReports=[
        ['13-DXF-QUALITY-ASSURANCE-v186/DXF-DETAIL-COMPLETENESS-REGISTER-v186.csv',dxfDetailApi.toCsv(dxfDetailReview),'text/csv;charset=utf-8','v186 per-drawing entity, layer, unit and discipline-scope audit','CSV_DXF_DETAIL_AUDIT'],
        ['13-DXF-QUALITY-ASSURANCE-v186/DXF-DETAIL-COMPLETENESS-REPORT-v186.html',dxfDetailApi.toHtml(dxfDetailReview),'text/html;charset=utf-8','v186 readable DXF detail coverage and limitations report','HTML_DXF_DETAIL_AUDIT'],
        ['13-DXF-QUALITY-ASSURANCE-v186/DXF-STRUCTURAL-AUDIT-v186.json',jsonText(dxfDetailReview),'application/json;charset=utf-8','v186 machine-readable per-drawing DXF structural audit','JSON_DXF_DETAIL_AUDIT']
      ];
      for(const report of dxfQaReports){if(!addArtifact(bucket,report[0],report[1],report[2],report[3],report[4])) throw new Error('DXF QA report could not be added: '+report[0]);}
      bucket.warnings.push('DXF Detail QA v186: '+dxfDetailReview.summary.dxfCount+' drawings inspected; '+dxfDetailReview.summary.validCount+' valid, '+dxfDetailReview.summary.holdDrawingCount+' explicit HOLD sheets, '+dxfDetailReview.summary.failedCount+' structural failures; native dimensions '+dxfDetailReview.summary.totalNativeDimensions+', 3DFACE '+dxfDetailReview.summary.total3DFaces+'. Missing scope is recorded, not fabricated.');
      const initialSize = bucket.files.reduce((n,f)=>n+bytesOf(f.content),0);
      if (initialSize > LIMITS.totalBytes) throw new Error('Generated files exceed the safe package size limit ('+Math.round(initialSize/1048576)+' MB). Export the largest drawing separately.');
      const afterModel = getModel();
      const afterBasis = fingerprintBasis(afterModel);
      const afterFingerprint = afterBasis ? 'TVX143-' + hash32(stable(afterBasis)) : '';
      if (afterFingerprint !== modelFingerprint) {
        const changedFields = fingerprintChangedFields(modelFingerprintBasis, afterBasis);
        throw new Error('Project inputs changed while files were being generated. The package was cancelled to prevent mixed revisions. Changed revision fields: ' + changedFields.join(', ') + '. Generate again from the latest model.');
      }
      bucket.files.push({ name:'05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv', content:csv(gapRows(bucket.gaps)), type:'text/csv;charset=utf-8' });
      bucket.register.push({ path:'05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv', bytes:bytesOf(bucket.files[bucket.files.length-1].content), type:'text/csv;charset=utf-8', source:'Automated capability / evidence gap register', validation:'CSV_COLUMNS_PRESENT · MISSING OUTPUTS EXPLICITLY DECLARED' });
    },token);

    const manifest = {
      deliveryPatchVersion:'165.0.0', zipWorkerVersion:'165.0.0', fingerprintPolicy:'MODEL_AND_SOURCE_INPUTS_ONLY · excludes presentation camera pose and per-read snapshot timestamps',
      schema:'terravex.engineering-field-delivery-package.v159', monitorDetailFidelity:'148.0.0', buildingDesignInputBridge:'149.0.0', fieldConstructionSheets:'158.1.0', packageId:'TVX-ENG-'+modelFingerprint.replace(/[^A-Z0-9-]/gi,'')+'-'+(mode.toUpperCase()), release:VERSION,
      generatedAt:nowIso(), capturedAt:bucket.startedAt, modelFingerprint, mode, fieldDesign:bucket.fieldDesign||{status:'UNAVAILABLE'}, unifiedCadDetailing:bucket.unifiedCadDetailing||{status:'NOT_GENERATED',version:'169.0.0',artifactCount:0}, disciplineDetailingV170:bucket.disciplineDetailingV170||{status:'NOT_GENERATED',version:'170.0.0',artifactCount:0}, engineeringCadMasterV171:bucket.engineeringCadMasterV171||{status:'NOT_GENERATED',version:'171.0.0',artifactCount:0}, architecturalGeometryV172:bucket.architecturalGeometryV172||{status:'NOT_GENERATED',version:'172.0.0',artifactCount:0}, dxfDetailCompletenessV186:bucket.dxfDetailCompleteness||{status:'NOT_GENERATED',version:'186.0.0'}, globalEngineeringKnowledgeV200:bucket.gekdisGlobalKnowledgeV200||{status:'NOT_GENERATED',version:'200.0.0',engineeringCompliance:'NOT_ASSESSED',constructionRelease:'NOT_FOR_CONSTRUCTION'},
      project: { title:model.projectTitle || 'Untitled project', buildingUse:model.buildingUse || null, shape:model.shape || null, floors:model.floors, floorHeightM:model.floorHeight, plotAreaM2:model.plotArea, footprintM2:model.footprint, grossFloorAreaM2:model.gfa, conceptHeightM:model.height },
      classification: mode==='field' ? 'FIELD COORDINATION ISSUE · SOURCE-DERIVED CAD + AVAILABLE ENGINEERING EVIDENCE · NOT FOR CONSTRUCTION' : 'MODEL-DERIVED CONCEPT / AVAILABLE EVIDENCE PACKAGE · NOT FOR CONSTRUCTION',
      fileCount:bucket.files.length+2, files:bucket.register.slice(), generatedControlFiles:['00-START-HERE/OUTPUT-MANIFEST.json','00-START-HERE/README-OPEN-FIRST.html'], gaps:bucket.gaps, warnings:bucket.warnings,
      sizeBytes:bucket.files.reduce((n,f)=>n+bytesOf(f.content),0), sourceFingerprintRule:'Section 01 model + all accessible non-sensitive engineering input controls + v125/v126 basis/evidence registry + active catalog selection + current linked model identifiers + GEKDIS jurisdiction/code profile and user rule-pack fingerprint', generationStrategy:'One captured model fingerprint including selected Live 3D style/floor/revision; includes colour-aware monitor mesh/line R12 DXF, selected-floor plan with room partition projections, room/selection/measurement evidence and monitor detail report when monitor-to-Section-01 parity passes; FIELD mode combines canonical 2D plan + 3D massing into one master CAD and adds a multi-page A0 full field-detail DXF set plus independent discipline DXFs; all captured matching inputs, all returned BBS/BOQ rows, all material/evidence records and all model-relative levels are rendered without the prior per-card preview limits; missing or unsupported values remain explicitly missing and are not fabricated as design geometry; model-relative levels are not survey RLs; When a current v164 structural response snapshot exists, the v113.2 Computational Design Core adds a source/response-reconciled multi-sheet A3 structural detail DXF, a separate model-space A3 DXF per sheet, planar XZ wire DXF, complete combination/member/node response schedules, source model and analysis snapshots, SHA-256 evidence manifest and checksum list; when unavailable or mismatched, the exact blocker is recorded. ZIP assembly v165 uses a repository-subpath-resolved same-origin Web Worker, ZIP32 entry/size/path guards, duplicate-path rejection and central-directory archive validation; an optimized yielding main-thread fallback remains available if the Worker cannot start. The revision fingerprint includes model geometry, Section 01 inputs, selected design, source file hashes/statuses and GEKDIS rule profile; presentation-only camera pose and Project Workspace per-read snapshot timestamps are excluded. v169 adds a separate 09-UNIFIED-DESIGN-DETAILS-v169 folder containing source-derived site/set-out, typical schematic zoning, envelope edge elevations/sections, level/footprint/zone/component schedules, coverage/gap register and canonical-model evidence; it is additive and collision-checked, so existing drawing/artifact paths are never overwritten. v170 adds 10-DISCIPLINE-DETAILS-v170 and v171 adds 11-CAD-MASTER-DETAILING-v171 as separate additive folders. v171 writes modern AC1015/R2000 DXF in millimetres with native model-space DIMENSION entities for source-derived geometry, exports current RCC/Steel/Foundation source result snapshots and (only after v113 audit) planar 2D structural response evidence, adds current Mansion stair/lift/isolated footing dimensional studies and user-entered BBS schedules, and emits explicit HOLD sheets for unavailable MEP/Fire/semantic BIM/construction solvers. v172 adds a separate 12-ARCHITECTURAL-GEOMETRY-v172 folder. It creates detailed room/wall/opening/stair/lift/roof geometry only from an imported metre-based JSON tied to the exact current Section 01 revision and footprint; without valid imported geometry it emits HOLD drawings and area-only programme schedules, never fabricated room coordinates. Wall solids are explicit 3DFACE surface meshes, not closed solids; slab thickness sheets are geometric references, not structural design; stairs/lifts are preliminary studies; roof drains are location schedules, not hydraulic design. Every new artifact path is collision-checked; no existing output is replaced. v186 audits every retained DXF after the v159 unit gate, blocks malformed/unsupported-unit/model-space files, and adds a per-drawing detail register, HTML coverage report and JSON audit. Missing disciplines remain HOLD/MISSING with required source inputs rather than invented geometry. GEKDIS v200 adds jurisdiction-aware source metadata, declarative licensed rule-pack traceability, 11 discipline requirement-register DXF sheets and matching HTML/CSV/JSON reports. These are documentation/coverage sheets only; numeric code rules remain HOLD without verified solver adapters and no actual design geometry is invented.',
      validationBoundary:['The primary field CAD is one master R12 DXF with the 2D plan and 3D massing on separate prefixed layers; optional specialist DXFs are grouped under 08-SPECIALIST-REFERENCE-CAD.','Syntax/container checks only. No external AutoCAD/Revit round-trip is certified by this browser package.','DXF text checks do not prove drawing completeness, native DIMENSION entities, scale, design adequacy or compliance.','Solver snapshots retain each source module verification/release status; they are not promoted to approved status.','Missing and unsupported discipline outputs are listed in OUTPUT-GAP-REGISTER.csv. v158.1 adds a multi-page A0 field engineering detail set, separate full-detail DXFs for each discipline, a complete captured-input appendix, BBS/BOQ/material/evidence rows without the prior preview limits, a sheet index JSON and a full model-relative floor-level CSV. These remain source-derived information sheets, not approved construction drawings.','The monitor-specific CAD/metadata bundle is issued only when monitor and Section 01 timestamps, selected style/floor, footprint and geometry buffers pass the v148 consistency gate. v159 adds source-module all-floor 2D / exploded / assembled 3D CAD, survey-unverified local XY set-out reference, current linked reinforcement / user structural-frame references, schedules, ITP and field log templates, and explicit blocked-detail reporting. Floor geometry is limited by the source V111 module to 60 storeys; it is never claimed as 100-storey complete.','R12 colour mapping approximates monitor RGBA to nearest AutoCAD indexed colour; browser shader lighting/camera pose is not exactly reproduced in CAD. v166 structural detail sheets require source/response ID, geometry, equilibrium, demand envelope and drift reconciliation; every A3 sheet is a separate R12 model-space DXF, not a preconfigured paper-space Layout. A/I/depth do not create a section profile, and reinforcement / connections / foundation / MEP / Fire details remain blocked unless their own verified providers supply them.','v169 unified architectural / engineering CAD detailing is an additive source-derived supplement in 09-UNIFIED-DESIGN-DETAILS-v169. Site coordinates are local XY, the floor zoning is schematic, elevations/sections are envelope datums, and dimensions are LINE/TEXT graphics. No rooms, openings, slab depths, structural members, reinforcement, foundation, MEP or Fire design is invented; unsupported deliverables are listed as gaps. Filename collisions are blocked rather than overwritten. v172 adds exact-revision, metre-unit architectural geometry authoring for room polygons, wall centre-lines/thickness, door/window openings, slab thickness references, stair/lift geometry and roof outline/drain positions; missing/invalid geometry produces HOLD sheets, not guessed construction details. It does not infer room coordinates from area programmes or certify code compliance.', 'v171 adds a separate 11-CAD-MASTER-DETAILING-v171 supplement using AC1015/R2000 and millimetre coordinates. Native DIMENSION entities are model-space dimensions with fixed overrides, not associative parametric dimensions; drawings remain model-space and AutoCAD desktop plot/reopen acceptance is not certified. Room programmes remain schematic; facade geometry requires exact generator schedule match; stair/lift and isolated footing sheets are preliminary; structural response remains planar 2D first-order and requires v113 source/response audit; RCC/Steel are limited source status/check snapshots, rebar is user-entered only, and MEP/Fire/BIM/construction remain HOLD without validated providers. Site XY is not survey CRS/control. Missing details are never fabricated; collisions are skipped.', 'v186 audits each retained DXF after the v159 unit gate: ASCII group-code pairs, ACADVER, explicit mm/metre units, HEADER/ENTITIES/EOF structure, recognized model-space and Paper Space entity inventory (including Paper Space block definitions and actual non-Model LAYOUT objects), declared/used layers, finite coordinate/scalar values, extents, native DIMENSION, 3DFACE and text annotations. It reports discipline coverage as generated, partial, HOLD, documented-only or missing. This is file-level QA only, not proof of engineering completeness, associative dimensions, page setup or plotted-sheet correctness, code compliance or construction approval.','v200 Global Engineering Knowledge & Design Intelligence (GEKDIS) adds source-registry, jurisdiction/profile selection, user-licensed declarative rule-pack mapping, drawing requirement coverage sheets and matching HTML/CSV/JSON reports. GEKDIS-generated register DXFs are AC1009/R12 millimetre documentation sheets, not architectural/structural design geometry. Generic documentation checks are not code clauses; user-imported rules require source/edition/clause and rights metadata plus user review; numeric design rules remain HOLD until linked to an independently verified discipline solver. The GEKDIS profile/rule-pack fingerprint is captured and rechecked before ZIP delivery.']
    };
    bucket.files.push({name:'00-START-HERE/OUTPUT-MANIFEST.json',content:jsonText(manifest),type:'application/json'});
    bucket.register.push({path:'00-START-HERE/OUTPUT-MANIFEST.json',bytes:bytesOf(bucket.files[bucket.files.length-1].content),type:'application/json',source:'TERRAVEX v159 field-delivery orchestrator',validation:'JSON_SERIALIZATION_PASS'});
    const readme = makeReadme(model,manifest);
    bucket.files.push({name:'00-START-HERE/README-OPEN-FIRST.html',content:readme,type:'text/html;charset=utf-8'});
    bucket.register.push({path:'00-START-HERE/README-OPEN-FIRST.html',bytes:bytesOf(readme),type:'text/html;charset=utf-8',source:'TERRAVEX v159 field-delivery orchestrator',validation:'HTML_DOCUMENT_PASS'});
    bucket.manifest = manifest;
    return bucket;
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = safeName(filename); a.rel='noopener'; a.style.display='none'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function buildZipWithWorker(files, token) {
    return new Promise((resolve, reject) => {
      if (!('Worker' in window)) { reject(new Error('Web Worker not supported')); return; }
      let worker;
      try {
        const appBase = new URL('./', document.baseURI);
        const workerUrl = new URL('engineering-output-zip-worker-v138.js?v=165.0.0', appBase);
        if (workerUrl.origin !== appBase.origin || !workerUrl.pathname.startsWith(appBase.pathname)) throw new Error('ZIP worker URL escaped the current application root.');
        worker = new Worker(workerUrl.href, { name: 'TERRAVEX-field-package-zip-v165' });
      } catch (error) { reject(error); return; }
      state.worker = worker;
      state.workerToken = token;
      let settled = false;
      const clearOwnedWorker = () => { if (state.worker === worker && state.workerToken === token) { state.worker = null; state.workerToken = 0; } };
      const stopWorker = () => { try { worker.terminate(); } catch (_) {} clearOwnedWorker(); };
      const finish = (error, value) => {
        if (settled) return;
        settled = true; clearTimeout(timer); stopWorker();
        if (error) reject(error); else resolve(value);
      };
      const timer = setTimeout(() => finish(new Error('ZIP worker timed out after ' + Math.round(LIMITS.workerTimeoutMs / 1000) + ' seconds.')),
        LIMITS.workerTimeoutMs);
      worker.onmessage = event => {
        if (token !== state.token) { finish(new Error('Generation cancelled.')); return; }
        const data = event.data || {};
        if (data.type === 'progress') {
          const detail = data.bytesTotal ? ' · ' + Math.round(data.bytesDone / data.bytesTotal * 100) + '% bytes' : '';
          progress(90 + Math.round(9 * (data.done / Math.max(1, data.total))), 'Assembling ZIP in background… ' + data.done + '/' + data.total + detail);
          return;
        }
        if (data.type === 'done' && data.blob) { finish(null, { blob: data.blob, meta: data.meta || null, builder: 'WEB_WORKER' }); return; }
        if (data.type === 'error') finish(new Error(data.message || 'ZIP worker failed.'));
      };
      worker.onerror = event => finish(new Error(event.message || 'ZIP worker execution failed.'));
      worker.onmessageerror = () => finish(new Error('ZIP worker response could not be decoded.'));
      try { worker.postMessage({ type: 'BUILD_TVX_ZIP', release: '165.0.0', files: files.map(file => ({ name: file.name, content: file.content })) }); }
      catch (error) { finish(error); }
    });
  }
  async function crc32Async(bytes, token) {
    let crc = 0xffffffff;
    for (let base = 0; base < bytes.length; base += 1024 * 1024) {
      const end = Math.min(bytes.length, base + 1024 * 1024);
      for (let i = base; i < end; i++) crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ bytes[i]) & 0xff];
      if (token !== state.token) throw new Error('Generation cancelled.');
      await yieldUi();
    }
    return (crc ^ 0xffffffff) >>> 0;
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
    const centralSize=central.reduce((n,a)=>n+a.length,0); if(centralSize>0xffffffff||offset>0xffffffff)throw new Error('ZIP32 central-directory size threshold exceeded.'); const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);ev.setUint16(20,0,true);return new Blob(parts.concat(central,[end]),{type:'application/zip'});
  }
  async function validateZipBlob(blob, expectedEntries) {
    if (!(blob instanceof Blob) || blob.size < 22) throw new Error('ZIP archive validation failed: no complete Blob was returned.');
    if (blob.size > LIMITS.totalBytes + Math.max(1024 * 1024, expectedEntries * 256)) throw new Error('ZIP archive exceeded the configured archive-size safety envelope.');
    const first = new DataView(await blob.slice(0, 4).arrayBuffer());
    const tail = new DataView(await blob.slice(blob.size - 22, blob.size).arrayBuffer());
    if (first.getUint32(0, true) !== 0x04034b50) throw new Error('ZIP archive validation failed: local-file header signature is missing.');
    if (tail.getUint32(0, true) !== 0x06054b50) throw new Error('ZIP archive validation failed: end-of-central-directory record is missing.');
    const entries = tail.getUint16(10, true);
    const centralSize = tail.getUint32(12, true);
    const centralOffset = tail.getUint32(16, true);
    if (entries !== expectedEntries || entries < 1) throw new Error('ZIP archive validation failed: expected ' + expectedEntries + ' entries but found ' + entries + '.');
    if (centralOffset + centralSize + 22 !== blob.size || centralSize < entries * 46) throw new Error('ZIP archive validation failed: central-directory bounds do not match archive size.');
    const centralHeader = new DataView(await blob.slice(centralOffset, centralOffset + 4).arrayBuffer());
    if (centralHeader.getUint32(0, true) !== 0x02014b50) throw new Error('ZIP archive validation failed: central-directory signature is missing.');
    return { valid: true, fileCount: entries, bytes: blob.size, centralDirectoryBytes: centralSize, format: 'ZIP32', builder: 'UNKNOWN' };
  }
  function setBusy(flag, ownerToken) {
    if(ownerToken != null && ownerToken !== state.token) return false;
    state.busy = flag;
    ['tvxOutGenerateFieldDelivery','tvxOutRunPreflight'].forEach(id => { const b=$(id); if(b)b.disabled=flag; });
    const cancel=$('tvxOutCancel'); if(cancel)cancel.disabled=!flag;
    const card=$('tvxEngineeringOutputCommandCenter'); if(card)card.dataset.busy=flag?'true':'false';
    return true;
  }
  async function runPreflight() {
    const model=getModel(); const errors=modelReadiness(model); const api=snapshotApis();
    const dependencyResults={fieldSheets:false,fieldExecution:false,fieldBridge:false};
    const dependencyErrors=[];
    try {
      await ensureFieldPackageDependencies();
      dependencyResults.fieldSheets=dependencyReady('TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158','158.1.0',['build']);
      dependencyResults.fieldExecution=dependencyReady('TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159','159.1.0',['build','validateDxf','withExpectedDxfUnits']);
      dependencyResults.fieldBridge=dependencyReady('TERRAVEX_FIELD_DESIGN_BRIDGE_V149','149.0.0',['captureSnapshot','refreshSnapshot','buildCorePackageArtifacts','buildFieldSheetArtifacts','buildFieldExecutionArtifacts']);
    } catch(e) { dependencyErrors.push(text(e&&e.message||e)); }
    let deploymentPaths={ok:false,message:'Deployment path guard is unavailable.'};
    try { deploymentPaths=window.TERRAVEX_PRODUCTION_DEPLOYMENT_GUARD_V165?.checkPaths?.() || deploymentPaths; } catch (e) { deploymentPaths={ok:false,message:text(e?.message||e)}; }
    const checks=[
      ['GitHub Pages / repository subpath resolution',!!deploymentPaths.ok,deploymentPaths.message || 'Application root, manifest, worker and service worker resolve inside the current repository path.'],
      ['Section 01 calculated model',!errors.length,errors.join(' ') || 'Current model API returned a project model.'],
      ['Native 2D/3D DXF builders',!!(api.studio?.buildPlanDxf&&api.studio?.buildDxf),'Checks that existing model-based CAD builders are exposed.'],
      ['Engineering report builder',!!api.studio?.buildHtmlReport,'Checks existing Engineering Studio report API.'],
      ['Automated review module',!!api.automation,'Review readiness is evidence-based, not a design approval.'],
      ['Room-aware floor coordination',!!api.floors,'Optional separate floor-coordination model; absence will be reported, not fabricated.'],
      ['Reinforcement/BBS module',!!api.reinforcement,'Availability does not mean a linked verified member design exists.'],
      ['Field engineering sheet engine',dependencyResults.fieldSheets,'Expected v158.1.0; the output centre will try a cache-busted same-origin load if the API is missing.'],
      ['Field Execution Detail Engine',dependencyResults.fieldExecution,'Expected v159.1.0; current field execution outputs are generated separately from the sheet set.'],
      ['Field input bridge',dependencyResults.fieldBridge,'Expected v149 bridge with separate core-input, field-sheet and field-execution builders.'],
      ['Web Worker for ZIP',('Worker' in window),'If unavailable, an asynchronous main-thread ZIP fallback is used.']
    ];
    const host=$('tvxOutPreflight');
    if(host)host.innerHTML=checks.map(x=>`<div class="tvx-out-check ${x[1]?'pass':'warn'}"><b>${x[1]?'PASS':'CHECK'}</b><span>${esc(x[0])}</span><small>${esc(x[2])}</small></div>`).join('');
    const dependencyOk=dependencyResults.fieldSheets&&dependencyResults.fieldExecution&&dependencyResults.fieldBridge;
    const ok=!errors.length&&dependencyOk;
    const errorText=[...errors,...dependencyErrors].filter(Boolean).join(' ');
    status(ok?'Preflight complete. Section 01 and all mandatory field-output engines are ready.':(!dependencyOk?'Preflight blocked: a required field-output dependency is unavailable. '+(errorText||'See the CHECK row for the exact dependency status.'):'Preflight blocked: calculate a valid Section 01 model first. '+errorText),ok?'success':'warn');
    return {ok,checks,errors,dependencyErrors,dependencies:dependencyResults};
  }
  function uniqueDownloadStamp() { const iso=new Date().toISOString().replace(/[-:]/g,'').replace(/\.(\d{3})Z$/,'-$1Z'); state.downloadSequence++; return iso+'-'+String(state.downloadSequence).padStart(4,'0'); }
  async function generate(mode) {
    if(state.busy) return;
    const token=++state.token;
    setBusy(true,token);
    const start=performance.now();
    let startFingerprint='';
    try {
      if(mode==='field') {
        status('Checking and recovering the Field Engineering output dependencies…','info');
        await ensureFieldPackageDependencies();
        if(!window.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158?.build || window.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158?.version !== '158.1.0') throw new Error('Field package blocked: Field Engineering Sheet Engine v158.1.0 is not registered after dependency recovery. Check the support-file path and deployment response.');
        if(!window.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159?.build || window.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159?.version !== '159.1.0') throw new Error('Field package blocked: Field Execution Detail Engine v159.1.0 is not registered after dependency recovery.');
        status('Refreshing Section 01 from the current form inputs before packaging…','info');
        const studio=window.TERRAVEX_ENGINEERING_STUDIO;
        const refreshed=studio?.calculate?.();
        if(!refreshed) throw new Error('Field package blocked: Section 01 recalculation failed. Correct the current input errors first.');
        await yieldUi();
        if(token!==state.token) throw new Error('Generation cancelled.');
      }
      let fieldSnapshot = null;
      try {
        const bridge = window.TERRAVEX_FIELD_DESIGN_BRIDGE_V149;
        if (bridge?.refreshSnapshot) fieldSnapshot = await bridge.refreshSnapshot({model:getModel(),reason:'pre-output-fingerprint'});
      } catch (e) { if(token===state.token) status('Field input capture warning: '+text(e.message||e)+' · legacy outputs remain available with a recorded gap.','warn'); }
      if(token!==state.token) throw new Error('Generation cancelled.');
      startFingerprint=fingerprint();
      if(!startFingerprint) { await runPreflight(); throw new Error('Output not generated: no current Section 01 model.'); }
      if(mode !== 'field' && state.cache && state.cache.fingerprint===startFingerprint && state.cache.mode===mode && state.cache.blob) {
        const prefix=mode==='field'?'TERRAVEX-FIELD-DELIVERY':'TERRAVEX-ENGINEERING-'+mode.toUpperCase()+'-OUTPUT';
        downloadBlob(state.cache.blob,`${prefix}-${startFingerprint}-${uniqueDownloadStamp()}.zip`);
        status('Downloaded the cached package for the same model revision. No design data was overwritten.','success');
        progress(100,'Cache hit · same project fingerprint'); return;
      }
      progress(1,'Starting model-consistent output generation…');
      status(mode==='field'?'Capturing master CAD, discipline sheets, source-module floor drawings, linked member details and field execution records…':'Capturing one model revision. Existing solvers will not be rerun automatically.','info');
      const bucket=await collectArtifacts(mode,token,fieldSnapshot);
      if(token!==state.token) throw new Error('Generation cancelled.');
      if(mode==='field'&&!bucket.files.some(file=>file.name==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf')) throw new Error('Field package blocked: the multi-discipline Field Engineering DXF sheet set was not generated. Review the bridge/sheet-engine status and retry.');
      if(token!==state.token) throw new Error('Generation cancelled.');
      const endFingerprint=fingerprint(); if(endFingerprint!==bucket.manifest.modelFingerprint) throw new Error('Project inputs changed during generation. Package cancelled to prevent mixed revisions.'); const endGekdisFingerprint=window.TERRAVEX_GEKDIS_V200?.getProfileFingerprint?.(); if(bucket.gekdisGlobalKnowledgeV200?.profileFingerprint && endGekdisFingerprint!==bucket.gekdisGlobalKnowledgeV200.profileFingerprint) throw new Error('GEKDIS jurisdiction, source mapping or rule-pack changed during output generation. Package cancelled to prevent mixed knowledge revisions. Generate again.');
      const prefix=mode==='field'?'TERRAVEX-FIELD-DELIVERY':'TERRAVEX-ENGINEERING-'+mode.toUpperCase()+'-OUTPUT';
      const issueStamp=uniqueDownloadStamp();
      const packageFolder=mode==='field' ? prefix+'-'+startFingerprint+'-'+issueStamp : '';
      if(mode==='field') {
        bucket.manifest.packageFolder=packageFolder;
        const manifestFile=bucket.files.find(f=>f.name==='00-START-HERE/OUTPUT-MANIFEST.json');
        if(manifestFile) manifestFile.content=jsonText(bucket.manifest);
        const readmeFile=bucket.files.find(f=>f.name==='00-START-HERE/README-OPEN-FIRST.html');
        if(readmeFile) readmeFile.content=makeReadme(getModel(),bucket.manifest);
      }
      const zipFiles=mode==='field' ? bucket.files.map(f=>({...f,name:packageFolder+'/'+f.name})) : bucket.files;
      validatePackageFiles(zipFiles);
      progress(90,'Sending output files to ZIP worker…'); await yieldUi();
      if(token!==state.token) throw new Error('Generation cancelled.');
      let archiveResult;
      try { archiveResult=await buildZipWithWorker(zipFiles,token); }
      catch(workerError) {
        if(token!==state.token) throw workerError;
        status('ZIP worker unavailable ('+text(workerError.message||workerError)+'); using optimized, yielding fallback.','warn');
        const fallbackBlob=await buildZipFallback(zipFiles,token);
        archiveResult={blob:fallbackBlob,meta:null,builder:'ASYNC_MAIN_THREAD_FALLBACK'};
      }
      if(token!==state.token) throw new Error('Generation cancelled.');
      const blob=archiveResult.blob;
      if(!blob || blob.size>LIMITS.totalBytes+Math.max(1024*1024,zipFiles.length*256)) throw new Error('Final ZIP exceeds the configured archive safety envelope. No partial package was issued; review the largest optional evidence artifacts.');
      const archiveValidation=await validateZipBlob(blob,zipFiles.length);
      archiveValidation.builder=archiveResult.builder;
      archiveValidation.workerMeta=archiveResult.meta;
      if(!archiveValidation.valid) throw new Error('Final ZIP archive validation failed. No download was initiated.');
      const elapsed=((performance.now()-start)/1000).toFixed(2);
      if(mode!=='field') state.cache={fingerprint:startFingerprint,mode,blob,createdAt:nowIso(),manifest:bucket.manifest}; else state.cache=null;
      state.lastManifest=bucket.manifest;
      const summary=$('tvxOutSummary'); if(summary)summary.innerHTML=`<b>${bucket.files.length} files packaged · ${(blob.size/1048576).toFixed(2)} MB · ${elapsed}s</b><span>${bucket.manifest.gaps.length} missing / gated items recorded · ${bucket.warnings.length} warnings · revision ${esc(startFingerprint)}</span><span>ZIP ${archiveValidation.fileCount} entries · ${(archiveValidation.bytes/1048576).toFixed(2)} MB · ${esc(archiveValidation.builder)} · CRC/central-directory envelope checked</span><span class="tvx-out-classification">${esc(bucket.manifest.classification)}</span>`;
      progress(100,'Complete · one captured model revision');
      downloadBlob(blob,mode==='field'?`${prefix}-${startFingerprint}-${issueStamp}.zip`:`${prefix}-${startFingerprint}-${issueStamp}.zip`);
      status(mode==='field'?'Complete Field Package ZIP generated and download initiated ('+archiveValidation.fileCount+' files, '+(archiveValidation.bytes/1048576).toFixed(2)+' MB). Open '+packageFolder+'/01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf for the model, '+packageFolder+'/06-FIELD-EXECUTION/ for field CAD details and '+packageFolder+'/02-FIELD-SHEETS/ for discipline sheets. Review FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json and 13-DXF-QUALITY-ASSURANCE-v186/DXF-DETAIL-COMPLETENESS-REPORT-v186.html before any drawing issue.':'Output ZIP generated and download initiated. Open 00-START-HERE/README-OPEN-FIRST.html and review OUTPUT-GAP-REGISTER.csv.','success');
      window.dispatchEvent(new CustomEvent('terravex:engineering-output-generated',{detail:{version:VERSION,fingerprint:startFingerprint,mode,fileCount:bucket.files.length,archiveEntries:archiveValidation.fileCount,bytes:blob.size,archiveValidation,elapsedSeconds:Number(elapsed),gaps:bucket.manifest.gaps.length}}));
    } catch (error) {
      if(token===state.token) {
        progress(0,'Not completed'); status(error.message || 'Engineering output generation failed.','error');
        const summary=$('tvxOutSummary'); if(summary)summary.textContent='No ZIP was issued. Existing model files and project state were not changed.';
      }
    } finally {
      if(token===state.token) {
        if(state.worker && state.workerToken===token) { try{state.worker.terminate();}catch(_){} state.worker=null; state.workerToken=0; }
        setBusy(false,token);
      }
    }
  }
  function invalidate(reason) {
    state.cache=null;
    const sum=$('tvxOutSummary'); if(sum)sum.textContent='Project inputs changed. Previous output cache has been invalidated.';
    status(reason || 'Project inputs changed; generate a fresh output bundle.','warn');
  }
  function suppressDuplicateCadDownloads(scope) {
    const ids = ['engQuickExportPlanDxf','engQuickExportDxf','engStyleExport2D','engStyleExport3D','engExportPlanDxf','engExportDxf','tvxMansionDxf','tvxEngExportSheet'];
    const host = scope || document;
    for (const id of ids) {
      const button = host.getElementById ? host.getElementById(id) : host.querySelector?.('#'+id);
      if (!button) continue;
      button.disabled = true;
      button.hidden = true;
      button.setAttribute('aria-hidden','true');
      button.title = 'Use the dedicated Selected Design Persistent Output Centre or the primary Output Command Center package action.';
      if (id === 'engExportPlanDxf' || id === 'engExportDxf') {
        const card = button.closest('.eng-export-grid > div');
        if (card) card.hidden = true;
      }
    }
  }
  function init() {
    const root=$('tvxEngineeringOutputCommandCenter'); if(!root)return;
    suppressDuplicateCadDownloads(document);
    const dynamicHost=$('tvxPdfCatalogOutputs');
    if(dynamicHost && 'MutationObserver' in window) {
      const observer=new MutationObserver(records=>{ if(records.some(r=>r.addedNodes?.length)) suppressDuplicateCadDownloads(dynamicHost); });
      observer.observe(dynamicHost,{childList:true,subtree:true});
    }
    $('tvxOutGenerateFieldDelivery')?.addEventListener('click',()=>generate('field'));
    $('tvxOutRunPreflight')?.addEventListener('click',runPreflight);
    $('tvxOutCancel')?.addEventListener('click',()=>{state.token++; if(state.worker){try{state.worker.terminate();}catch(_){} state.worker=null; state.workerToken=0;} state.cache=null; setBusy(false); progress(0,'Cancelled'); status('Generation cancelled. No package was issued.','warn');});
    const engineeringPage=$('page-engineering');
    engineeringPage?.addEventListener('input',e=>{if(e.target?.matches?.('input,select,textarea')){clearTimeout(state.changeTimer);state.changeTimer=setTimeout(()=>invalidate('Engineering input changed. Cached output invalidated.'),180);}},true);
    engineeringPage?.addEventListener('change',e=>{if(e.target?.matches?.('input,select,textarea'))invalidate('Engineering selection changed. Cached output invalidated.');},true);
    ['terravex:design-catalog-selected','terravex:reinforcement-package-updated','terravex:engineering-audit-updated','terravex:engineering-workflow-updated','terravex:engineering-solver-job-updated','terravex:engineering-job-completed','terravex:floor-coordination-updated','terravex:footprint-selection-applied','terravex:live-engineering-sync-updated'].forEach(name=>window.addEventListener(name,()=>invalidate('A linked design or engineering result changed. Cached output invalidated.')));
    $('engCalculate')?.addEventListener('click',()=>setTimeout(()=>{invalidate('Section 01 calculation completed. Generate a new output package.');runPreflight();},0),true);
    $('tvxPdfCatalogGeneratePack')?.addEventListener('click',()=>setTimeout(()=>invalidate('Design composition committed. Generate a new output package.'),0),true);
    runPreflight().catch(e=>status('Preflight dependency recovery failed: '+text(e&&e.message||e),'warn'));
  }
  const api={version:VERSION,fingerprint,fingerprintBasis:(model)=>fingerprintBasis(model),runPreflight,generate,generateFieldDelivery:()=>generate('field'),buildMasterCadDxf,makeCadOpeningGuide,invalidate,getLastManifest:()=>state.lastManifest,getCacheInfo:()=>state.cache?{fingerprint:state.cache.fingerprint,mode:state.cache.mode,createdAt:state.cache.createdAt,bytes:state.cache.blob.size}:null,limits:{...LIMITS},validatePackageFiles,validateZipBlob};
  window.TERRAVEX_ENGINEERING_OUTPUT_V143=api;
  window.TERRAVEX_ENGINEERING_OUTPUT_V148=api;
  window.TERRAVEX_ENGINEERING_OUTPUT_V149=api;
  window.TERRAVEX_ENGINEERING_OUTPUT_V158=api;
  window.TERRAVEX_ENGINEERING_OUTPUT_V160=api;
  window.TERRAVEX_ENGINEERING_OUTPUT_V138=api;
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
