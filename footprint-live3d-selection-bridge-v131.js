/* TERRAVEX APEX v131 · Footprint selector -> live 3D monitor synchronization bridge.
 * Repairs the actual UI event path: visible shape selector -> project assumptions ->
 * engineering calculation -> native live monitor render -> camera fit/status verification.
 * Additive only. Does not replace the geometry library, tessellator, solver or room model.
 */
(function (root) {
  'use strict';
  if (root.TERRAVEX_FOOTPRINT_MONITOR_BRIDGE_V131) return;

  var VERSION = 'v131.0.0';
  var timer = 0;
  var sequence = 0;
  var last = {
    version: VERSION,
    state: 'WAITING',
    selectedShape: null,
    calculatedShape: null,
    renderedShape: null,
    renderCount: 0,
    vertexCount: 0,
    message: 'Waiting for the engineering footprint selector.'
  };

  function byId(id) { return document.getElementById(id); }
  function selectedShape() {
    var el = byId('engGeometry');
    return String(el && el.value || byId('engShape') && byId('engShape').value || 'rectangle').trim();
  }
  function activeRecord() {
    return root.TERRAVEX_DESIGN_PREVIEW || root.TERRAVEX_ACTIVE_CATALOG_DESIGN || {
      id: 'tvx-section01-base-massing',
      name: 'SECTION 01 BASE MASSING',
      group: 'building',
      category: 'Base project massing'
    };
  }
  function setStatus(message, state) {
    var el = byId('engThreeModelStatus');
    if (el) el.textContent = message;
    var stage = byId('engThreeModelStage');
    if (stage) {
      stage.dataset.tvxFootprintBridge = VERSION;
      stage.dataset.tvxFootprintSyncState = state || 'UNKNOWN';
      stage.dataset.tvxSelectedFootprint = selectedShape();
    }
  }
  function statusSnapshot() {
    var runtime = root.TERRAVEX_LIVE_3D_MONITOR;
    var s = null;
    try { s = runtime && runtime.getStatus ? runtime.getStatus() : null; } catch (_) {}
    return s || {};
  }
  function failClosed(message, result, selected) {
    var runtime = root.TERRAVEX_LIVE_3D_MONITOR;
    var stage = byId('engThreeModelStage');
    var canvas = byId('engMassCanvas');
    try {
      if (result && root.TERRAVEX_ENGINEERING_STUDIO && root.TERRAVEX_ENGINEERING_STUDIO.drawMassing) {
        root.TERRAVEX_ENGINEERING_STUDIO.drawMassing(result, false);
      }
    } catch (_) {}
    // Do not leave a previous shape labelled as the newly selected one.
    var current = statusSnapshot();
    if (stage) {
      stage.dataset.tvxSelectedFootprint = selected;
      stage.dataset.tvxRenderedFootprint = String(current.footprintShape || '');
      stage.dataset.tvxFootprintSyncState = 'MISMATCH';
    }
    if (canvas) canvas.hidden = false;
    setStatus('FOOTPRINT PREVIEW NOT SYNCHRONIZED · SELECTED ' + selected.toUpperCase() + ' · ' + String(message || 'RENDER NOT CONFIRMED'), 'MISMATCH');
    last = {
      version: VERSION,
      state: 'MISMATCH',
      selectedShape: selected,
      calculatedShape: result && result.shape || null,
      renderedShape: current.footprintShape || null,
      renderCount: Number(current.renderCount || 0),
      vertexCount: Number(current.footprintVertexCount || 0),
      message: String(message || 'The monitor did not confirm the selected footprint.')
    };
    return false;
  }
  function renderNow(reason, fitCamera, attempt) {
    var selected = selectedShape();
    var studio = root.TERRAVEX_ENGINEERING_STUDIO;
    var runtime = root.TERRAVEX_LIVE_3D_MONITOR;
    var stage = byId('engThreeModelStage');
    if (!studio || typeof studio.calculate !== 'function' || !runtime || typeof runtime.render !== 'function' || !stage) {
      return failClosed('Engineering Studio, live 3D runtime or monitor stage is unavailable.', null, selected);
    }

    var result = null;
    try {
      // The visible selector is authoritative. The existing studio's collect() then
      // refreshes its hidden engShape/dimensions from this selection before calculating.
      var visible = byId('engGeometry');
      var hidden = byId('engShape');
      if (visible && hidden) hidden.value = visible.value;
      result = studio.calculate();
    } catch (error) {
      return failClosed(error && error.message || error, null, selected);
    }
    if (!result) return failClosed('Engineering calculation returned no model.', null, selected);

    var calculated = String(result.shape || result.modelGeometry || '');
    if (calculated !== selected) {
      // One controlled retry after force-syncing the hidden shape field.
      var hiddenShape = byId('engShape');
      if (hiddenShape) hiddenShape.value = selected;
      try { result = studio.calculate(); } catch (_) {}
      calculated = String(result && (result.shape || result.modelGeometry) || '');
      if (!result || calculated !== selected) return failClosed('Selected and calculated footprint IDs do not match.', result, selected);
    }

    var rendered = false;
    try { rendered = runtime.render(result, activeRecord()) === true; }
    catch (error) { return failClosed(error && error.message || error, result, selected); }
    if (!rendered) return failClosed('The live 3D renderer did not accept the current model.', result, selected);

    if (fitCamera && typeof runtime.reset === 'function') {
      try { runtime.reset(); } catch (_) {}
    }

    var current = statusSnapshot();
    if ((!current.rendered || String(current.footprintShape || '') !== selected) && (attempt || 0) < 1) {
      // A single retry handles late stage/canvas attachment without masking persistent failures.
      try { rendered = runtime.render(result, activeRecord()) === true; } catch (_) { rendered = false; }
      if (fitCamera && typeof runtime.reset === 'function') { try { runtime.reset(); } catch (_) {} }
      current = statusSnapshot();
    }
    if (!rendered || !current.rendered || String(current.footprintShape || '') !== selected) {
      return failClosed('Monitor render verification failed; previous geometry was not accepted as the new shape.', result, selected);
    }

    if (stage) {
      stage.hidden = false;
      stage.removeAttribute('hidden');
      stage.removeAttribute('aria-hidden');
      stage.style.display = 'block';
      stage.style.visibility = 'visible';
      stage.dataset.tvxSelectedFootprint = selected;
      stage.dataset.tvxRenderedFootprint = String(current.footprintShape || '');
      stage.dataset.tvxFootprintSyncState = 'SYNCED';
      stage.dataset.tvxFootprintRenderCount = String(current.renderCount || 0);
    }
    var canvas = byId('engMassCanvas');
    if (canvas) canvas.hidden = true;

    var tess = String(current.footprintTessellationStatus || 'NOT REPORTED');
    var roof = String(current.roofTessellationStatus || 'NOT REPORTED');
    var msg = 'LIVE 3D FOOTPRINT SYNCED · ' + selected.toUpperCase() + ' · ' + (current.footprintVertexCount || 0) + ' VERTICES · ' + tess + ' · ROOF ' + roof;
    setStatus(msg, 'SYNCED');
    last = {
      version: VERSION,
      state: 'SYNCED',
      reason: String(reason || 'manual-refresh'),
      selectedShape: selected,
      calculatedShape: calculated,
      renderedShape: current.footprintShape,
      renderCount: Number(current.renderCount || 0),
      vertexCount: Number(current.footprintVertexCount || 0),
      footprintTessellationStatus: tess,
      roofTessellationStatus: roof,
      cameraFitReset: !!fitCamera,
      message: msg
    };
    try {
      root.dispatchEvent(new CustomEvent('tvx:footprint-monitor-synced', { detail: Object.assign({}, last) }));
    } catch (_) {}
    return true;
  }
  function schedule(reason, fitCamera) {
    sequence += 1;
    var ticket = sequence;
    if (timer) clearTimeout(timer);
    last.state = 'QUEUED';
    last.selectedShape = selectedShape();
    last.message = 'Updating live 3D monitor for ' + last.selectedShape + '…';
    setStatus('UPDATING LIVE 3D FOOTPRINT · ' + last.selectedShape.toUpperCase() + '…', 'QUEUED');
    timer = setTimeout(function () {
      timer = 0;
      if (ticket !== sequence) return;
      renderNow(reason, !!fitCamera, 0);
    }, 420);
  }
  function isRelevantInput(target) {
    if (!target || !target.id) return false;
    return [
      'engGeometry', 'engFloors', 'engUse', 'engLayoutStyle',
      'tvxManualDimensionsEnabled', 'tvxManualDimA', 'tvxManualDimB',
      'tvxManualFloorHeight', 'tvxManualCoverage'
    ].indexOf(target.id) >= 0;
  }
  function onInput(event) {
    if (!isRelevantInput(event && event.target)) return;
    schedule('input:' + event.target.id, event.target.id === 'engGeometry' || event.target.id.indexOf('Dim') >= 0 || event.target.id === 'tvxManualDimensionsEnabled');
  }
  function onClick(event) {
    var target = event && event.target;
    if (!target) return;
    var id = target.id || (target.closest && target.closest('#engCalculate,#engRunScenario,#engReset') && target.closest('#engCalculate,#engRunScenario,#engReset').id);
    if (['engCalculate', 'engRunScenario', 'engReset'].indexOf(id) >= 0) schedule('action:' + id, true);
  }
  function init() {
    if (!byId('page-engineering') || !byId('engGeometry') || !byId('engThreeModelStage')) return;
    // Capture phase plus a 420 ms debounce lets all existing handlers and the original
    // 180 ms engineering calculation queue finish before the bridge reconciles the monitor.
    document.addEventListener('input', onInput, true);
    document.addEventListener('change', onInput, true);
    document.addEventListener('click', onClick, true);
    schedule('initial-monitor-reconcile', true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  root.TERRAVEX_FOOTPRINT_MONITOR_BRIDGE_V131 = {
    version: VERSION,
    refresh: function () { return renderNow('api-refresh', true, 0); },
    getStatus: function () { return Object.assign({}, last); }
  };
})(window);
