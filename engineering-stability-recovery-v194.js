/* TERRAVEX v194.0.0 · v192 stable rollback + DXF download reliability guard.
 * Additive and deliberately low-impact: does not replace the CAD renderer, DXF generator,
 * structural/architectural studio state, or output-pack orchestrator.
 */
(function (root) {
  'use strict';
  if (!root || !root.document) return;
  const KEY = '__TERRAVEX_STABILITY_RECOVERY_V194__';
  if (root[KEY]) return;

  const state = {
    version: '194.0.0',
    installed: false,
    dxfUrlGuard: false,
    lastDownload: null,
    history: [],
    errors: [],
    restoredV193ExportOverride: false,
    panel: null
  };
  root[KEY] = state;

  const $ = (id) => root.document.getElementById(id);
  const native = { create: null, revoke: null };
  const activeDxfUrls = new Map();
  const RETAIN_DXF_URL_MS = 60000;
  const MAX_HISTORY = 12;

  function safeText(value, limit = 180) {
    return String(value == null ? '' : value).replace(/[\r\n\x00-\x1f]/g, ' ').slice(0, limit);
  }

  function setPanel(message, mode = 'good') {
    const status = $('tvxStabilityRecoveryStatusV194');
    const detail = $('tvxStabilityRecoveryDetailV194');
    const panel = $('tvxStabilityRecoveryPanelV194');
    if (status) status.textContent = safeText(message);
    if (detail) detail.textContent = safeText(mode === 'good'
      ? 'Original v192 CAD exports preserved · DXF Blob URLs retained for 60 seconds · existing model and saved inputs untouched.'
      : mode === 'warn'
        ? 'A compatibility warning was detected. Check the current app shell and required GitHub files before using CAD output.'
        : 'An export/runtime error was recorded. Existing project data has not been modified.');
    if (panel) panel.dataset.state = mode;
  }

  function ensurePanel() {
    const dock = $('tvxEngineeringLiveOutputCentre');
    if (!dock) return null;
    let panel = $('tvxStabilityRecoveryPanelV194');
    if (panel) return panel;
    panel = root.document.createElement('section');
    panel.id = 'tvxStabilityRecoveryPanelV194';
    panel.className = 'tvx-stability-recovery-v194';
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-live', 'polite');
    panel.innerHTML = '<div class="tvx-stability-recovery-main-v194"><b>STABLE CAD / DXF DOWNLOAD GUARD · v192 RESTORED</b><span id="tvxStabilityRecoveryStatusV194">Checking original CAD export services…</span></div><small id="tvxStabilityRecoveryDetailV194">The recovery guard does not replace the drawing engine or modify saved inputs.</small>';
    const brand = dock.querySelector ? dock.querySelector('.tvx-output-centre-brand') : null;
    if (brand && brand.parentNode) brand.insertAdjacentElement('afterend', panel);
    else dock.insertBefore(panel, dock.firstChild || null);
    state.panel = panel;
    return panel;
  }

  function addHistory(entry) {
    state.history.unshift(entry);
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    state.lastDownload = entry;
  }

  function installDxfUrlGuard() {
    const URLCtor = root.URL;
    if (!URLCtor || typeof URLCtor.createObjectURL !== 'function' || typeof URLCtor.revokeObjectURL !== 'function') return false;
    if (URLCtor.__tvxDxfUrlGuardV194 === true) return true;
    native.create = URLCtor.createObjectURL;
    native.revoke = URLCtor.revokeObjectURL;

    function createObjectURL(blob) {
      const url = native.create.call(URLCtor, blob);
      const mime = String(blob && blob.type || '').toLowerCase();
      if (/dxf/.test(mime)) {
        const record = { createdAt: Date.now(), size: Number(blob && blob.size) || 0, mime, timer: null };
        record.timer = root.setTimeout(() => {
          activeDxfUrls.delete(url);
          try { native.revoke.call(URLCtor, url); } catch (_) { /* The browser may already have released it. */ }
        }, RETAIN_DXF_URL_MS);
        activeDxfUrls.set(url, record);
      }
      return url;
    }

    function revokeObjectURL(url) {
      const record = activeDxfUrls.get(String(url));
      if (record) {
        // A number of legacy CAD panels revoke DXF URLs after 1–1.5 seconds.
        // Defer that request to our bounded 60-second cleanup instead.
        record.revokeRequestedAt = Date.now();
        return;
      }
      return native.revoke.call(URLCtor, url);
    }

    try {
      URLCtor.createObjectURL = createObjectURL;
      URLCtor.revokeObjectURL = revokeObjectURL;
      URLCtor.__tvxDxfUrlGuardV194 = true;
      state.dxfUrlGuard = URLCtor.createObjectURL === createObjectURL && URLCtor.revokeObjectURL === revokeObjectURL;
    } catch (_) {
      try { URLCtor.createObjectURL = native.create; URLCtor.revokeObjectURL = native.revoke; } catch (_) {}
      state.dxfUrlGuard = false;
    }
    return state.dxfUrlGuard;
  }

  function restoreV193OverrideOnlyWhenDetected() {
    const studio = root.TERRAVEX_ENGINEERING_STUDIO;
    const floor = root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
    if (!studio || !floor) return false;
    const planSource = typeof studio.exportCatalogPlanDXF === 'function' ? Function.prototype.toString.call(studio.exportCatalogPlanDXF) : '';
    const massSource = typeof studio.exportCatalogMassingDXF === 'function' ? Function.prototype.toString.call(studio.exportCatalogMassingDXF) : '';
    const planOverridden = /generate\s*\(\s*['"]2d['"]\s*\)/i.test(planSource);
    const massOverridden = /generate\s*\(\s*['"]3d['"]\s*\)/i.test(massSource);
    if (planOverridden && typeof floor.exportAllFloorPlansDXF === 'function') {
      studio.exportCatalogPlanDXF = function terravexV111PlanExportRestored() { return floor.exportAllFloorPlansDXF(); };
      state.restoredV193ExportOverride = true;
    }
    if (massOverridden && typeof floor.exportMainBuildingDXF === 'function') {
      studio.exportCatalogMassingDXF = function terravexV111MassingExportRestored() { return floor.exportMainBuildingDXF(); };
      state.restoredV193ExportOverride = true;
    }
    return state.restoredV193ExportOverride;
  }

  function checkRuntime() {
    const studio = root.TERRAVEX_ENGINEERING_STUDIO;
    const floor = root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
    const intake = root.TERRAVEX_DXF_AUTO_INTAKE_V192;
    const hasStudioExports = !!studio && typeof studio.exportCatalogPlanDXF === 'function' && typeof studio.exportCatalogMassingDXF === 'function';
    const hasFloorBuilders = !!floor && typeof floor.buildAllFloorPlansDXF === 'function' && typeof floor.buildMainBuildingDXF === 'function';
    const hasV193Script = !!root.document.querySelector('script[src*="engineering-live-output-autocad2007-v193"]');
    const hasV193Runtime = !!root.TERRAVEX_LIVE_OUTPUT_AUTOCAD2007_V193;
    return { hasStudioExports, hasFloorBuilders, hasV192Intake: !!intake, hasV193Script, hasV193Runtime };
  }

  function onDocumentClick(event) {
    const target = event && event.target;
    const link = target && typeof target.closest === 'function' ? target.closest('a[download]') : (target && target.tagName === 'A' ? target : null);
    if (!link) return;
    const filename = safeText(link.download || (link.getAttribute && link.getAttribute('download')) || '', 200);
    if (!/\.dxf$/i.test(filename)) return;
    const href = String(link.href || '');
    const record = activeDxfUrls.get(href);
    const entry = {
      fileName: filename,
      initiatedAt: new Date().toISOString(),
      blobBytes: record ? record.size : null,
      blobMime: record ? record.mime : null,
      urlRetained: !!record,
      status: 'BROWSER_DOWNLOAD_INITIATED'
    };
    addHistory(entry);
    setPanel('DXF DOWNLOAD INITIATED · ' + filename, 'good');
    try {
      if (typeof root.CustomEvent === 'function') root.dispatchEvent(new root.CustomEvent('terravex:dxf-download-initiated-v194', { detail: entry }));
    } catch (_) {}
  }

  function onRuntimeError(event) {
    const message = safeText(event && (event.message || event.reason || event.type) || 'Runtime error');
    state.errors.unshift({ at: new Date().toISOString(), message });
    if (state.errors.length > 10) state.errors.length = 10;
  }

  function boot() {
    ensurePanel();
    installDxfUrlGuard();
    const restored = restoreV193OverrideOnlyWhenDetected();
    const checks = checkRuntime();
    const staleMonitor = $('tvxCadCompatibilityMonitorV193');
    if (staleMonitor && staleMonitor.parentNode) staleMonitor.parentNode.removeChild(staleMonitor);

    if (!state.clickListenerInstalled) {
      root.document.addEventListener('click', onDocumentClick, true);
      root.addEventListener('error', onRuntimeError, true);
      root.addEventListener('unhandledrejection', onRuntimeError, true);
      state.clickListenerInstalled = true;
    }
    state.installed = true;

    const ready = checks.hasStudioExports && checks.hasFloorBuilders && checks.hasV192Intake && !checks.hasV193Script && !checks.hasV193Runtime && state.dxfUrlGuard;
    if (ready) {
      setPanel(restored
        ? 'STABLE EXPORT ROUTE RESTORED · legacy v193 override removed; original v111 2D / 3D DXF services active.'
        : 'STABLE v192 RESTORED · original 2D / 3D CAD export services active; DXF download retention guard active.', 'good');
    } else {
      const gaps = [];
      if (!checks.hasStudioExports) gaps.push('Engineering Studio export API');
      if (!checks.hasFloorBuilders) gaps.push('v111 floor DXF builder');
      if (!checks.hasV192Intake) gaps.push('v192 DXF auto-intake');
      if (checks.hasV193Script || checks.hasV193Runtime) gaps.push('stale v193 script still loaded');
      if (!state.dxfUrlGuard) gaps.push('DXF download retention guard');
      setPanel('CAD RUNTIME CHECK · ' + (gaps.join(' / ') || 'partial compatibility'), 'warn');
    }
  }

  const api = {
    version: state.version,
    boot,
    inspect: () => ({
      version: state.version,
      installed: state.installed,
      dxfUrlGuard: state.dxfUrlGuard,
      dxfUrlRetentionMs: RETAIN_DXF_URL_MS,
      activeDxfBlobUrls: activeDxfUrls.size,
      restoredV193ExportOverride: state.restoredV193ExportOverride,
      runtime: checkRuntime(),
      lastDownload: state.lastDownload,
      downloadHistory: state.history.slice(),
      runtimeErrors: state.errors.slice()
    })
  };
  root.TERRAVEX_STABILITY_RECOVERY_V194 = api;
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
