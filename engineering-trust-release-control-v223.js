/* TERRAVEX ENGINEERING TRUST & RELEASE CONTROL v223.0.0
 * Additive foundational governance layer. It inventories existing APIs, captures
 * deterministic project-input fingerprints and records evidence metadata locally.
 * It does not run structural design, certify compliance, or approve construction.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_ENGINEERING_TRUST_RELEASE_V223 = api;
  if (root && root.document) api.mount();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '223.0.0';
  const STORAGE_KEY = 'terravex.engineering.trust-release.v223';
  const MAX_RECORDS = 20;
  const MAX_FINGERPRINT_BYTES = 12 * 1024 * 1024;
  const VOLATILE_KEYS = new Set([
    'generatedat', 'updatedat', 'checkedat', 'reviewedat', 'lastviewedat',
    'capturedat', 'createdat', 'timestamp', 'timestamps', 'lastmodifiedat',
    'cameraposition', 'camerastate', 'camera', 'autorotate', 'animationstate',
    'renderstate', 'uistate', 'selectedtab', 'scrollposition', 'lastopenedat'
  ]);

  const MODULES = Object.freeze([
    { id: 'section01', label: 'Section 01 Engineering Studio', global: 'TERRAVEX_ENGINEERING_STUDIO', required: true, methods: ['getLatest', 'getUnifiedProjectModel'] },
    { id: 'structural92', label: 'Structural Analysis v92', global: 'TERRAVEX_STRUCTURAL_ANALYSIS_V92', required: true, methods: ['analyze', 'defaultDemo'] },
    { id: 'rcc98', label: 'RCC Design v98', global: 'TERRAVEX_RCC_DESIGN_VERIFICATION_V98', required: true, methods: ['designBeam', 'buildReport'] },
    { id: 'steel97', label: 'Steel Design v97', global: 'TERRAVEX_STEEL_DESIGN_VERIFICATION_V97', required: true, methods: ['runMember', 'buildReportHTML'] },
    { id: 'foundation99', label: 'Foundation & Geotechnical v99', global: 'TERRAVEX_FOUNDATION_GEOTECHNICAL_V99', required: true, methods: ['runFoundationReview', 'reportHTML'] },
    { id: 'analysis163', label: 'Analysis & Verification v163', global: 'TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V163', required: false, methods: ['runSolverBenchmarks', 'getState'] },
    { id: 'load164', label: 'Load Combination v164', global: 'TERRAVEX_ENGINEERING_LOAD_COMBINATION_ENVELOPE_V164', required: false, methods: ['analyzeCombinationMatrix', 'getModelSnapshot'] },
    { id: 'cad171', label: 'CAD Master v171', global: 'TERRAVEX_ENGINEERING_CAD_MASTER_V171', required: true, methods: ['Dxf2000'] },
    { id: 'geometry172', label: 'Architectural Geometry v172', global: 'TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172', required: true, methods: ['validate', 'buildArtifacts', 'getCurrent'] },
    { id: 'detail185', label: 'Construction Detail Coordination v185', global: 'TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185', required: true, methods: ['validate', 'buildArtifacts', 'getCurrent'] },
    { id: 'dxf186', label: 'DXF Completeness v186', global: 'TERRAVEX_DXF_DETAIL_COMPLETENESS_V186', required: true, methods: ['auditDxf', 'auditArtifacts'] },
    { id: 'output143', label: 'Engineering Output Command Center v143', global: 'TERRAVEX_ENGINEERING_OUTPUT_V143', required: true, methods: ['runPreflight', 'generateFieldDelivery', 'getLastManifest'] },
    { id: 'fieldcad187', label: 'Design Intelligence Field CAD v187', global: 'TERRAVEX_DESIGN_INTELLIGENCE_FIELD_CAD_V187', required: false, methods: ['buildFieldPackages', 'downloadPackage'] },
    { id: 'gekdis200', label: 'Global Engineering Knowledge v200', global: 'TERRAVEX_GEKDIS_V200', required: false, methods: ['evaluate', 'getStatus'] }
  ]);

  const state = {
    mounted: false,
    lastAudit: null,
    lastSnapshot: null,
    stale: false,
    lastError: null,
    observer: null
  };

  function text(value) { return String(value == null ? '' : value); }
  function cloneJson(value) {
    if (value == null) return value;
    return JSON.parse(JSON.stringify(value));
  }
  function escapeHtml(value) {
    return text(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function getApi(name) { try { return root && root[name] && typeof root[name] === 'object' ? root[name] : null; } catch (_) { return null; } }
  function safeCall(fn, fallback = null) { try { return typeof fn === 'function' ? fn() : fallback; } catch (_) { return fallback; } }
  function normalizeValue(value, seen, depth, path) {
    if (depth > 80) throw new Error('Project input is too deeply nested to fingerprint safely at ' + path + '.');
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new Error('Non-finite number found in project inputs at ' + path + '.');
      return Object.is(value, -0) ? 0 : value;
    }
    if (typeof value === 'undefined' || typeof value === 'function' || typeof value === 'symbol') return undefined;
    if (typeof value !== 'object') return String(value);
    if (seen.has(value)) throw new Error('Circular project input reference found at ' + path + '.');
    seen.add(value);
    let result;
    if (Array.isArray(value)) {
      result = value.map((item, index) => {
        const clean = normalizeValue(item, seen, depth + 1, path + '[' + index + ']');
        return clean === undefined ? null : clean;
      });
    } else if (value instanceof Date) {
      result = value.toISOString();
    } else if (ArrayBuffer.isView(value)) {
      result = Array.from(value);
    } else {
      result = {};
      for (const key of Object.keys(value).sort()) {
        if (VOLATILE_KEYS.has(key.toLowerCase())) continue;
        const clean = normalizeValue(value[key], seen, depth + 1, path + '.' + key);
        if (clean !== undefined) result[key] = clean;
      }
    }
    seen.delete(value);
    return result;
  }
  function canonicalize(value) {
    const clean = normalizeValue(value, new WeakSet(), 0, '$');
    return JSON.stringify(clean);
  }
  function getSubtleCrypto() {
    if (root && root.crypto && root.crypto.subtle) return root.crypto.subtle;
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) return globalThis.crypto.subtle;
    if (typeof require === 'function') {
      try { return require('node:crypto').webcrypto.subtle; } catch (_) { /* no Node crypto in browser */ }
    }
    return null;
  }
  async function sha256(value) {
    const serialized = typeof value === 'string' ? value : canonicalize(value);
    const bytes = new TextEncoder().encode(serialized);
    if (bytes.byteLength > MAX_FINGERPRINT_BYTES) throw new Error('Fingerprint input exceeds the 12 MB safety limit.');
    const subtle = getSubtleCrypto();
    if (!subtle || typeof subtle.digest !== 'function') throw new Error('SHA-256 is unavailable in this browser context. Use HTTPS or a supported secure context.');
    const digest = await subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function inspectModules() {
    return MODULES.map(def => {
      const api = getApi(def.global);
      if (!api) return { ...def, status: 'NOT_LOADED', version: null, missingMethods: def.methods.slice() };
      const missingMethods = def.methods.filter(method => typeof api[method] !== 'function');
      return {
        ...def,
        version: text(api.version || 'VERSION_NOT_DECLARED'),
        status: missingMethods.length ? 'API_INCOMPLETE' : 'AVAILABLE',
        missingMethods
      };
    });
  }

  function currentProjectContext() {
    const studio = getApi('TERRAVEX_ENGINEERING_STUDIO');
    const model = safeCall(() => studio && studio.getLatest && studio.getLatest());
    if (!model) return { valid: false, status: 'INPUT_REQUIRED', message: 'No current Section 01 project model is available. Calculate the project before capturing a design fingerprint.' };
    const canonical = safeCall(() => studio.getUnifiedProjectModel(model));
    if (!canonical || canonical.valid !== true || !canonical.revision) {
      return { valid: false, status: 'HOLD', message: 'Section 01 did not return a valid canonical model with a revision identifier.', modelAvailable: true };
    }
    const geometryApi = getApi('TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172');
    const detailApi = getApi('TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185');
    const geometry = safeCall(() => geometryApi && geometryApi.getCurrent && geometryApi.getCurrent(canonical));
    const geometryStatus = safeCall(() => geometryApi && geometryApi.status && geometryApi.status());
    const detail = safeCall(() => detailApi && detailApi.getCurrent && detailApi.getCurrent(canonical));
    const structural = getApi('TERRAVEX_STRUCTURAL_ANALYSIS_V92');
    const loadCombination = getApi('TERRAVEX_ENGINEERING_LOAD_COMBINATION_ENVELOPE_V164');
    const rcc = getApi('TERRAVEX_RCC_DESIGN_VERIFICATION_V98');
    const steel = getApi('TERRAVEX_STEEL_DESIGN_VERIFICATION_V97');
    const foundation = getApi('TERRAVEX_FOUNDATION_GEOTECHNICAL_V99');
    const analysis = getApi('TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V163');
    const evidence = {
      model,
      canonical,
      geometry: geometry || null,
      detail: detail || null,
      structuralModel: safeCall(() => structural && structural.getModel && structural.getModel()),
      structuralReport: safeCall(() => structural && structural.getReport && structural.getReport()),
      loadCombinationModel: safeCall(() => loadCombination && loadCombination.getModelSnapshot && loadCombination.getModelSnapshot()),
      loadCombinationAnalysis: safeCall(() => loadCombination && loadCombination.getAnalysisSnapshot && loadCombination.getAnalysisSnapshot()),
      rccState: safeCall(() => rcc && rcc.getState && rcc.getState()),
      steelState: safeCall(() => steel && steel.getState && steel.getState()),
      foundationState: safeCall(() => foundation && foundation.getState && foundation.getState()),
      analysisState: safeCall(() => analysis && analysis.getState && analysis.getState())
    };
    const missing = [];
    if (!geometry) missing.push('Current revision-matched v172 architectural geometry is not available.');
    if (!detail) missing.push('Current revision-matched v185 construction-detail input is not available.');
    if (geometry && geometry.project && geometry.project.modelRevision !== canonical.revision) missing.push('Geometry revision does not match the current canonical model.');
    if (detail && detail.project && detail.project.modelRevision !== canonical.revision) missing.push('Construction-detail revision does not match the current canonical model.');
    return {
      valid: true,
      status: missing.length ? 'PARTIAL_INPUTS' : 'CURRENT_INPUTS_AVAILABLE',
      projectTitle: text(canonical.project && (canonical.project.title || canonical.project.projectTitle) || model.projectTitle || model.title || 'Unspecified project'),
      projectRevision: text(canonical.revision),
      model,
      canonical,
      geometry,
      geometryStatus,
      detail,
      missing,
      evidence
    };
  }

  async function captureProjectSnapshot() {
    const project = currentProjectContext();
    if (!project.valid) return { ok: false, status: project.status, message: project.message, project };
    const modules = inspectModules();
    const missingRequiredModules = modules
      .filter(item => item.required && item.status !== 'AVAILABLE')
      .map(item => ({ id: item.id, status: item.status, missingMethods: item.missingMethods }));
    const material = {
      project: {
        title: project.projectTitle,
        revision: project.projectRevision,
        model: project.model,
        canonical: project.canonical
      },
      sourceEvidence: {
        geometry: project.geometry,
        detail: project.detail,
        structuralModel: project.evidence.structuralModel,
        loadCombinationModel: project.evidence.loadCombinationModel,
        rccState: project.evidence.rccState,
        steelState: project.evidence.steelState,
        foundationState: project.evidence.foundationState
      }
    };
    const fingerprint = await sha256(material);
    const snapshot = {
      schema: 'terravex.engineering-project-fingerprint.v223',
      version: VERSION,
      projectTitle: project.projectTitle,
      projectRevision: project.projectRevision,
      fingerprint,
      fingerprintAlgorithm: 'SHA-256',
      capturedAt: new Date().toISOString(),
      inputStatus: project.status,
      missingInputs: project.missing.slice(),
      missingRequiredModules,
      moduleVersions: modules.filter(m => m.status === 'AVAILABLE').map(m => ({ id: m.id, version: m.version })),
      releaseStatus: (project.missing.length || missingRequiredModules.length) ? 'HOLD' : 'PRELIMINARY'
    };
    state.lastSnapshot = snapshot;
    state.stale = false;
    state.lastError = null;
    persistSnapshot(snapshot);
    return { ok: true, status: snapshot.releaseStatus, snapshot, project };
  }

  function persistSnapshot(snapshot) {
    try {
      if (!root || !root.localStorage) return false;
      const previous = safeCall(() => JSON.parse(root.localStorage.getItem(STORAGE_KEY) || '[]'), []);
      const records = Array.isArray(previous) ? previous : [];
      records.unshift({
        projectTitle: snapshot.projectTitle,
        projectRevision: snapshot.projectRevision,
        fingerprint: snapshot.fingerprint,
        fingerprintAlgorithm: snapshot.fingerprintAlgorithm,
        capturedAt: snapshot.capturedAt,
        inputStatus: snapshot.inputStatus,
        releaseStatus: snapshot.releaseStatus,
        missingInputs: snapshot.missingInputs,
        missingRequiredModules: snapshot.missingRequiredModules
      });
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
      return true;
    } catch (_) { return false; }
  }

  function readHistory() {
    try {
      const value = root && root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      const parsed = value ? JSON.parse(value) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_RECORDS) : [];
    } catch (_) { return []; }
  }

  function buildAuditReport() {
    const modules = inspectModules();
    const required = modules.filter(item => item.required);
    const missingRequired = required.filter(item => item.status !== 'AVAILABLE');
    const project = currentProjectContext();
    const gekdis = getApi('TERRAVEX_GEKDIS_V200');
    const gekdisStatus = safeCall(() => gekdis && gekdis.getStatus && gekdis.getStatus());
    const fieldCad = getApi('TERRAVEX_DESIGN_INTELLIGENCE_FIELD_CAD_V187');
    const output = getApi('TERRAVEX_ENGINEERING_OUTPUT_V143');
    const report = {
      schema: 'terravex.engineering-trust-audit.v223',
      version: VERSION,
      generatedAt: new Date().toISOString(),
      applicationRelease: root && root.document ? text(root.document.querySelector('meta[name="tvx-release"]')?.content || 'RELEASE_NOT_DECLARED') : 'NODE_TEST_CONTEXT',
      moduleInventory: modules.map(item => ({ id: item.id, label: item.label, global: item.global, required: item.required, status: item.status, version: item.version, missingMethods: item.missingMethods })),
      summary: {
        moduleCount: modules.length,
        availableModuleCount: modules.filter(item => item.status === 'AVAILABLE').length,
        requiredModuleCount: required.length,
        missingRequiredCount: missingRequired.length,
        optionalMissingCount: modules.filter(item => !item.required && item.status !== 'AVAILABLE').length,
        fieldCadAvailable: !!fieldCad,
        outputCommandCenterAvailable: !!output
      },
      project: project.valid ? {
        title: project.projectTitle,
        revision: project.projectRevision,
        status: project.status,
        geometryAvailable: !!project.geometry,
        detailInputAvailable: !!project.detail,
        missingInputs: project.missing
      } : { status: project.status, message: project.message },
      codeRegistry: gekdisStatus ? {
        status: 'REGISTRY_PRESENT · NOT EQUIVALENT TO COMPLETE NUMERICAL CODE COMPLIANCE',
        version: gekdisStatus.version || null,
        sourceCount: gekdisStatus.sourceCount ?? null,
        builtinRuleCount: gekdisStatus.builtinRuleCount ?? null,
        configuredProfile: gekdisStatus.config?.primaryCodeProfileId || null
      } : { status: 'NOT_LOADED' },
      lastFingerprint: state.lastSnapshot ? {
        fingerprint: state.lastSnapshot.fingerprint,
        algorithm: state.lastSnapshot.fingerprintAlgorithm,
        projectRevision: state.lastSnapshot.projectRevision,
        capturedAt: state.lastSnapshot.capturedAt,
        stale: state.stale
      } : null,
      releaseAssessment: {
        status: missingRequired.length ? 'BLOCKED · REQUIRED SOURCE MODULES MISSING' : project.valid ? (project.missing.length ? 'HOLD · PROJECT INPUTS INCOMPLETE' : 'PRELIMINARY · PROFESSIONAL REVIEW REQUIRED') : 'INPUT REQUIRED · NO VALID CURRENT PROJECT MODEL',
        approvedForConstruction: false,
        note: 'This software audit checks runtime API availability and source-input readiness only. It is not a numerical design certification, code-compliance approval, independent engineering check or authority approval.'
      },
      history: readHistory()
    };
    state.lastAudit = report;
    return report;
  }

  function markStale(reason) {
    if (!state.lastSnapshot) return false;
    state.stale = true;
    state.lastStaleReason = text(reason || 'Project input change event received.');
    renderStatus('STALE · PROJECT INPUT OR ENGINEERING EVENT CHANGED. CAPTURE A NEW FINGERPRINT.', 'warn');
    return true;
  }

  function downloadReport(doc) {
    const report = state.lastAudit || buildAuditReport();
    const payload = JSON.stringify(report, null, 2) + '\n';
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const urlApi = root && root.URL;
    if (!urlApi || typeof urlApi.createObjectURL !== 'function') throw new Error('Browser Blob download is unavailable.');
    const url = urlApi.createObjectURL(blob);
    const link = (doc || root.document).createElement('a');
    link.href = url;
    link.download = 'TERRAVEX-ENGINEERING-TRUST-AUDIT-v223.json';
    link.style.display = 'none';
    (doc || root.document).body.appendChild(link);
    link.click();
    link.remove();
    root.setTimeout(() => urlApi.revokeObjectURL(url), 15000);
    return { fileName: link.download, bytes: blob.size };
  }

  function renderStatus(message, status) {
    const doc = root && root.document;
    const node = doc && doc.getElementById('tvxTrustV223Status');
    if (node) {
      node.textContent = text(message);
      node.dataset.state = status || 'info';
    }
  }
  function renderReport(report) {
    const doc = root && root.document;
    const host = doc && doc.getElementById('tvxTrustV223Modules');
    const metrics = doc && doc.getElementById('tvxTrustV223Metrics');
    const project = doc && doc.getElementById('tvxTrustV223Project');
    if (metrics) {
      metrics.innerHTML = [
        ['RUNTIME MODULES', report.summary.availableModuleCount + ' / ' + report.summary.moduleCount],
        ['REQUIRED SOURCE GAPS', String(report.summary.missingRequiredCount)],
        ['FIELD CAD EXPORTER', report.summary.fieldCadAvailable ? 'AVAILABLE' : 'NOT LOADED'],
        ['PROJECT REVISION', report.project.revision || 'NOT AVAILABLE']
      ].map(([label, value]) => '<div class="tvx-trust-metric"><small>' + escapeHtml(label) + '</small><b>' + escapeHtml(value) + '</b></div>').join('');
    }
    if (project) {
      const p = report.project;
      project.textContent = p.title ? p.title + ' · ' + p.revision + ' · ' + p.status : (p.message || p.status || 'Project information unavailable.');
    }
    if (host) {
      host.innerHTML = report.moduleInventory.map(item => {
        const badge = item.status === 'AVAILABLE' ? 'available' : item.required ? 'missing' : 'optional';
        const detail = item.version + (item.missingMethods.length ? ' · Missing API: ' + item.missingMethods.join(', ') : '');
        return '<div class="tvx-trust-module"><div><b>' + escapeHtml(item.label) + '</b><small>' + escapeHtml(item.global + ' · ' + detail) + '</small></div><span class="tvx-trust-badge ' + badge + '">' + escapeHtml(item.status) + '</span></div>';
      }).join('');
    }
    const release = doc && doc.getElementById('tvxTrustV223Release');
    if (release) {
      release.textContent = report.releaseAssessment.status;
      release.dataset.state = report.releaseAssessment.approvedForConstruction ? 'approved' : 'hold';
    }
  }

  function runAudit() {
    const report = buildAuditReport();
    renderReport(report);
    const missing = report.summary.missingRequiredCount;
    renderStatus(missing ? 'AUDIT COMPLETE · ' + missing + ' REQUIRED RUNTIME MODULE(S) NOT AVAILABLE.' : 'AUDIT COMPLETE · RUNTIME MODULE API AVAILABILITY CHECKED. ENGINEERING APPROVAL NOT IMPLIED.', missing ? 'warn' : 'ready');
    return report;
  }

  function bindUi(doc) {
    const panel = doc.getElementById('tvxEngineeringTrustReleaseV223');
    if (!panel || panel.dataset.bound === '1') return !!panel;
    panel.dataset.bound = '1';
    panel.addEventListener('click', async event => {
      const button = event.target && event.target.closest && event.target.closest('[data-tvx-trust-action]');
      if (!button || !panel.contains(button)) return;
      const action = button.getAttribute('data-tvx-trust-action');
      const original = button.textContent;
      button.disabled = true;
      try {
        if (action === 'audit') {
          runAudit();
        } else if (action === 'capture') {
          renderStatus('CAPTURING CURRENT MATERIAL PROJECT INPUTS AND CALCULATING SHA-256…', 'working');
          const result = await captureProjectSnapshot();
          if (!result.ok) {
            renderStatus(result.status + ' · ' + result.message, 'warn');
          } else {
            const inputGaps = result.snapshot.missingInputs.length;
            const moduleGaps = (result.snapshot.missingRequiredModules || []).length;
            renderStatus('FINGERPRINT CAPTURED · ' + result.snapshot.fingerprint.slice(0, 20) + '… · ' + result.snapshot.releaseStatus + (inputGaps ? ' · INPUT GAPS: ' + inputGaps : '') + (moduleGaps ? ' · REQUIRED MODULE GAPS: ' + moduleGaps : ''), (inputGaps || moduleGaps) ? 'warn' : 'ready');
            runAudit();
          }
        } else if (action === 'export') {
          runAudit();
          const receipt = downloadReport(doc);
          renderStatus('AUDIT JSON DOWNLOAD STARTED · ' + receipt.fileName + ' · ' + receipt.bytes + ' BYTES', 'ready');
        }
      } catch (error) {
        state.lastError = text(error && error.message || error);
        renderStatus('ACTION BLOCKED · ' + state.lastError, 'error');
      } finally {
        button.disabled = false;
        button.textContent = original;
      }
    });
    return true;
  }

  function mount() {
    const doc = root && root.document;
    if (!doc) return false;
    const start = () => {
      const panel = doc.getElementById('tvxEngineeringTrustReleaseV223');
      if (!panel) return false;
      bindUi(doc);
      if (!state.mounted) {
        state.mounted = true;
        const inputRoot = doc.getElementById('page-engineering');
        inputRoot && inputRoot.addEventListener('input', event => {
          if (event.target && event.target.matches && event.target.matches('input,select,textarea')) markStale('Engineering design input changed.');
        }, true);
        inputRoot && inputRoot.addEventListener('change', event => {
          if (event.target && event.target.matches && event.target.matches('input,select,textarea')) markStale('Engineering design selection changed.');
        }, true);
        [
          'terravex:design-catalog-selected', 'terravex:reinforcement-package-updated',
          'terravex:engineering-audit-updated', 'terravex:engineering-workflow-updated',
          'terravex:engineering-solver-job-updated', 'terravex:engineering-job-completed',
          'terravex:floor-coordination-updated', 'terravex:footprint-selection-applied',
          'terravex:live-engineering-sync-updated'
        ].forEach(name => root.addEventListener(name, () => markStale(name)));
      }
      runAudit();
      return true;
    };
    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', start, { once: true });
      return true;
    }
    return start();
  }

  function getStatus() {
    return {
      version: VERSION,
      mounted: state.mounted,
      stale: state.stale,
      lastError: state.lastError,
      lastSnapshot: state.lastSnapshot ? cloneJson(state.lastSnapshot) : null,
      requiredMissing: inspectModules().filter(m => m.required && m.status !== 'AVAILABLE').map(m => m.id)
    };
  }

  return {
    version: VERSION,
    MODULES,
    canonicalize,
    sha256,
    inspectModules,
    currentProjectContext,
    captureProjectSnapshot,
    buildAuditReport,
    runAudit,
    markStale,
    readHistory,
    downloadReport,
    mount,
    getStatus,
    _test: { normalizeValue, VOLATILE_KEYS, MAX_FINGERPRINT_BYTES }
  };
});
