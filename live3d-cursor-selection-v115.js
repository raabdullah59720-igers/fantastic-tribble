/* TERRAVEX LIVE 3D CURSOR SELECTION & MODEL ACTIONS v115
 * Binds to the existing native monitor API. No new geometry is fabricated.
 */
(function (root) {
  'use strict';
  if (!root || !root.document) return;
  const doc = root.document;
  const $ = id => doc.getElementById(id);
  let panel = null;
  let note = 'Click a visible model surface to select it. Drag rotates; scroll zooms.';

  function ensurePanel() {
    const viewport = $('tvxLive3dViewport');
    if (!viewport) return null;
    if (panel && panel.isConnected) return panel;
    panel = $('tvxLive3dSelectionPanel');
    if (panel) return panel;
    panel = doc.createElement('section');
    panel.id = 'tvxLive3dSelectionPanel';
    panel.className = 'tvx-v115-selection-panel';
    panel.setAttribute('aria-label', 'Live 3D model cursor selection and inspection actions');
    panel.innerHTML = `
      <div class="tvx-v115-selection-head">
        <div><strong>CURSOR PICKING & MODEL INSPECTION</strong><small>Click to select · drag / arrows to orbit · wheel to zoom · Enter select center · F focus · I isolate · M measure · Esc clear</small></div>
        <span class="tvx-v115-pick-state" id="tvxV115PickState">PICKING READY</span>
      </div>
      <div class="tvx-v115-selection-body">
        <div class="tvx-v115-selection-readout" id="tvxV115SelectionReadout" role="status" aria-live="polite">No model element selected. Select a visible surface in the 3D monitor.</div>
        <div class="tvx-v115-selection-actions">
          <button type="button" class="btn small-button" id="tvxV115Focus" disabled>Focus selected</button>
          <button type="button" class="btn small-button" id="tvxV115Isolate" disabled>Isolate floor</button>
          <button type="button" class="btn small-button" id="tvxV115Measure">Measure distance</button>
          <button type="button" class="btn small-button" id="tvxV115Clear" disabled>Clear selection</button>
          <button type="button" class="btn small-button" id="tvxV115Reset">Reset camera</button>
        </div>
      </div>
      <small class="tvx-v115-selection-foot" id="tvxV115SelectionNote">Selection identifies the nearest rendered concept surface or line. It does not imply BIM object semantics or engineering approval.</small>`;
    viewport.insertAdjacentElement('afterend', panel);
    bindPanel();
    return panel;
  }

  function runtime() { return root.TERRAVEX_LIVE_3D_MONITOR || null; }
  function formatPoint(p) {
    if (!Array.isArray(p) || p.length < 3) return '—';
    return `X ${Number(p[0]).toFixed(3)} m · Y ${Number(p[1]).toFixed(3)} m · Z ${Number(p[2]).toFixed(3)} m`;
  }
  function update() {
    ensurePanel();
    if (!panel) return;
    const rt = runtime(), selection = rt?.getSelection?.() || null, status = rt?.getStatus?.() || {};
    const readout = $('tvxV115SelectionReadout'), pickState = $('tvxV115PickState');
    const focus = $('tvxV115Focus'), isolate = $('tvxV115Isolate'), clear = $('tvxV115Clear'), measure = $('tvxV115Measure'), reset = $('tvxV115Reset');
    [focus, isolate, clear].forEach(b => { if (b) b.disabled = !selection; });
    if (measure) measure.textContent = status.measureArmed ? 'Cancel / Restart Measure' : 'Measure distance';
    if (pickState) pickState.textContent = status.measureArmed ? 'MEASURE · PICK TWO POINTS' : (selection ? 'ELEMENT SELECTED' : 'PICKING READY');
    let content = selection
      ? `<strong>${escapeHtml(selection.kind || 'Selected geometry')}</strong><br>${escapeHtml(selection.floorLabel || 'Level not assigned')} · ${escapeHtml(selection.mode || 'view')}<br><code>${escapeHtml(formatPoint(selection.point))}</code><br><span>Geometry: ${escapeHtml(selection.geometryBasis || 'Current concept model')}</span>`
      : 'No model element selected. Select a visible surface in the 3D monitor.';
    if (status.measureArmed) content += '<br><span class="tvx-v115-measure-hint">Select the first point, then select the second point in the 3D monitor.</span>';
    if (status.measurement) content += `<br><strong class="tvx-v115-distance">3D distance: ${Number(status.measurement.distanceM).toFixed(3)} m</strong><br><span>${escapeHtml(status.measurement.basis || 'Concept geometry point-to-point distance')}</span>`;
    if (readout) readout.innerHTML = content;
    const noteNode = $('tvxV115SelectionNote');
    if (noteNode) noteNode.textContent = note;
    const activeMode = status.mode || $('engRenderMode')?.value || 'glass';
    const floorLabel = $('engVisualFloorLabel');
    if (floorLabel) floorLabel.hidden = !['individual-floor', 'construction-sequence'].includes(activeMode);
    const styleStatus = $('engVisualStyleStatus');
    if (styleStatus && rt?.getModeAvailability) {
      const style = $('engRenderMode')?.selectedOptions?.[0]?.textContent || status.mode || 'Visual style';
      styleStatus.textContent = `${style.toUpperCase()} · ${rt.getModeAvailability()} · ${status.engine || 'RENDERER'}${selection ? ' · ELEMENT SELECTED' : ''}`;
    }
  }
  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function act(action) {
    const rt = runtime();
    if (!rt?.performSelectionAction) { note = 'Live 3D cursor-selection API is unavailable. Refresh the application shell and confirm v115 is loaded.'; update(); return; }
    const ok = rt.performSelectionAction(action);
    if (action === 'focus') note = ok ? 'Camera focused on the selected geometry point.' : 'Select a model element first.';
    else if (action === 'isolate-floor') note = ok ? 'Selected level isolated using the existing floor-plate proxy.' : 'Select a model element first.';
    else if (action === 'measure') note = 'Measurement armed. Click two visible points on the rendered model.';
    else if (action === 'clear') note = 'Selection and temporary measurement cleared.';
    else if (action === 'reset') note = 'Camera reset to the default model view.';
    update();
  }
  function bindPanel() {
    $('tvxV115Focus')?.addEventListener('click', () => act('focus'));
    $('tvxV115Isolate')?.addEventListener('click', () => act('isolate-floor'));
    $('tvxV115Measure')?.addEventListener('click', () => act('measure'));
    $('tvxV115Clear')?.addEventListener('click', () => act('clear'));
    $('tvxV115Reset')?.addEventListener('click', () => act('reset'));
  }

  function boot() {
    ensurePanel(); update();
    root.addEventListener('tvx:live3d-selection', update);
    root.addEventListener('tvx:live3d-ready', update);
    root.addEventListener('tvx:live3d-mode-changed', event => {
      const select = $('engRenderMode'), floor = $('engVisualFloor');
      if (event?.detail?.mode && select) { select.value = event.detail.mode; }
      if (event?.detail?.floorIndex != null && floor) floor.value = String(event.detail.floorIndex);
      update();
    });
    $('engRenderMode')?.addEventListener('change', () => { note = 'View changed. Select a visible surface to inspect the active view.'; root.setTimeout(update, 0); });
    $('engVisualFloor')?.addEventListener('change', () => { note = 'Floor view changed. Select a visible surface to inspect the active floor.'; root.setTimeout(update, 0); });
    const monitor = $('engThreeModelStage');
    if (monitor && typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(() => update());
      observer.observe(monitor, {childList:true, subtree:true});
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, {once:true}); else boot();
})(typeof window !== 'undefined' ? window : null);
