/* TERRAVEX v161 — Selected Design Persistence & Output Centre Repair
 * Reuses the existing Design Catalog, Section 01 CAD exporters and v143 Field Package engine.
 * Stores only selection IDs and an opaque project-input key; no project model is copied to storage.
 */
(function (root) {
  'use strict';
  if (!root || !root.document || root.TERRAVEX_SELECTED_DESIGN_PERSISTENT_OUTPUT_V161) return;

  const VERSION = '161.0.0';
  const STORAGE_KEY = 'terravex.selected-design-persistent-output.v161';
  const MAX_PROJECT_RECORDS = 24;
  const doc = root.document;
  const $ = id => doc.getElementById(id);
  let restoring = false;
  let restoreTimer = 0;
  let restoreAttempts = 0;
  let packageBusy = false;
  let activeSelectionProjectKey = null;
  let suppressNextClearPersistence = false;
  let lastStatus = '';
  let inventoryTimer = 0;

  function getCatalog() {
    return root.TERRAVEX_DESIGN_CATALOG_V67 || root.TERRAVEX_DESIGN_CATALOG_V66 ||
      root.TERRAVEX_DESIGN_CATALOG_V65 || root.TERRAVEX_DESIGN_CATALOG_V61 || null;
  }

  function sectionStatus() {
    try { return getCatalog()?.getSection01Status?.() || { ready: false, model: null, reason: 'Design Catalog / Section 01 API unavailable.' }; }
    catch (error) { return { ready: false, model: null, reason: String(error?.message || error) }; }
  }

  function stableValue(value) {
    if (Array.isArray(value)) return value.map(stableValue);
    if (value && typeof value === 'object') {
      const out = {};
      Object.keys(value).sort().forEach(key => {
        const v = value[key];
        if (v !== undefined && typeof v !== 'function') out[key] = stableValue(v);
      });
      return out;
    }
    if (typeof value === 'number') return Number.isFinite(value) ? Number(value.toFixed(7)) : null;
    if (typeof value === 'string' || typeof value === 'boolean' || value === null) return value;
    return null;
  }

  function fingerprint32(value) {
    const input = typeof value === 'string' ? value : JSON.stringify(stableValue(value));
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return 'TVX-PROJECT-' + (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
  }

  function currentProjectContext() {
    const state = sectionStatus();
    const model = state.model || root.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.() || null;
    if (!model) return { ready: false, key: null, model: null, reason: state.reason || 'Section 01 has no calculated model.' };
    const value = id => $(id)?.value ?? '';
    const basis = {
      projectTitle: String(model.projectTitle || value('engProjectTitle') || '').trim(),
      buildingUse: String(value('engUse') || model.buildingUse || ''),
      storeys: Number(value('engFloors') || model.floors || 0),
      calculatedStoreys: Number(model.floors || 0),
      calculatedBuildingUse: String(model.buildingUse || ''),
      calculatedGeometry: String(model.shape || ''),
      calculatedLayout: String(model.layoutStyle || 'auto'),
      geometry: String(value('engGeometry') || model.shape || ''),
      layout: String(value('engLayoutStyle') || model.layoutStyle || 'auto'),
      plotGeometrySpecified: model.plotGeometrySpecified !== false,
      dimA: model.dimA,
      dimB: model.dimB,
      floorHeight: model.floorHeight,
      plotArea: model.plotArea,
      footprint: model.footprint,
      gfa: model.gfa,
      height: model.height,
      coverage: model.coverage,
      perimeter: model.perimeter,
      sitePoints: Array.isArray(model.sitePoints) ? model.sitePoints : [],
      manualDimensions: !!$('tvxManualDimensionsEnabled')?.checked,
      manualDimA: $('tvxManualDimensionsEnabled')?.checked ? value('tvxManualDimA') : '',
      manualDimB: $('tvxManualDimensionsEnabled')?.checked ? value('tvxManualDimB') : '',
      manualFloorHeight: $('tvxManualDimensionsEnabled')?.checked ? value('tvxManualFloorHeight') : '',
      manualCoverage: $('tvxManualDimensionsEnabled')?.checked ? value('tvxManualCoverage') : ''
    };
    return { ready: !!state.ready, key: fingerprint32(basis), model, reason: state.reason || '' };
  }

  function readStore() {
    try {
      const raw = root.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return { schema: 'terravex.selected-design-persistence.v161', projects: {}, lastProjectKey: null };
      const data = JSON.parse(raw);
      if (!data || data.schema !== 'terravex.selected-design-persistence.v161' || !data.projects || typeof data.projects !== 'object') {
        return { schema: 'terravex.selected-design-persistence.v161', projects: {}, lastProjectKey: null };
      }
      return data;
    } catch (_) {
      return { schema: 'terravex.selected-design-persistence.v161', projects: {}, lastProjectKey: null, storageUnavailable: true };
    }
  }

  function writeStore(store) {
    try {
      const records = Object.entries(store.projects || {}).sort((a, b) => Number(b[1]?.updatedAt || 0) - Number(a[1]?.updatedAt || 0));
      store.projects = Object.fromEntries(records.slice(0, MAX_PROJECT_RECORDS));
      root.localStorage?.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch (_) { return false; }
  }

  function selectedIdsFrom(detail) {
    const components = Array.isArray(detail?.components) ? detail.components : [];
    const ids = components.map(item => String(item?.id || '')).filter(Boolean);
    if (ids.length) return [...new Set(ids)];
    const selected = getCatalog()?.getSelected?.();
    const selectedComponents = Array.isArray(selected?.components) && selected.components.length ? selected.components : (selected ? [selected] : []);
    return [...new Set(selectedComponents.map(item => String(item?.id || '')).filter(Boolean))];
  }

  function saveCommittedSelection(detail) {
    if (restoring) return false;
    const context = currentProjectContext();
    if (!context.ready || !context.key) return false;
    const ids = selectedIdsFrom(detail);
    if (!ids.length) return false;
    const api = getCatalog();
    const selected = api?.getSelected?.();
    const pack = detail?.selectedPack || null;
    if (!selected || !pack) return false;
    const store = readStore();
    const prior = store.projects[context.key] || {};
    store.projects[context.key] = {
      schema: 'terravex.selected-design-record.v161',
      projectKey: context.key,
      projectLabel: String(context.model.projectTitle || $('engProjectTitle')?.value || 'Current project').slice(0, 120),
      selectedDesignId: String(detail.id || selected.id || ''),
      selectedDesignName: String(detail.name || selected.name || 'Selected design').slice(0, 180),
      componentIds: ids,
      savedModelRevision: String(pack?.unifiedEngineeringModelSnapshot?.revision || context.model.revision || ''),
      savedAt: new Date().toISOString(),
      updatedAt: Date.now(),
      source: 'DESIGN_COMPOSER_COMMIT',
      // Preserve a separately staged basket only as IDs; it never becomes an active design by itself.
      stagedComponentIds: Array.isArray(prior.stagedComponentIds) ? prior.stagedComponentIds : []
    };
    store.lastProjectKey = context.key;
    const ok = writeStore(store);
    activeSelectionProjectKey = context.key;
    setOutputState(ok ? 'DESIGN COMMITTED · SELECTED DESIGN PERSISTED FOR THIS PROJECT' : 'DESIGN COMMITTED · BROWSER PERSISTENCE UNAVAILABLE', ok ? 'ready' : 'warn');
    return ok;
  }

  function clearCurrentProjectRecord() {
    const context = currentProjectContext();
    if (!context.key) return false;
    const store = readStore();
    delete store.projects[context.key];
    if (store.lastProjectKey === context.key) store.lastProjectKey = null;
    if (activeSelectionProjectKey === context.key) activeSelectionProjectKey = null;
    return writeStore(store);
  }

  function setOutputState(message, state) {
    const status = $('tvxPersistentOutputStatusV161');
    if (!status) return;
    const next = String(message || '');
    if (status.textContent !== next) status.textContent = next;
    status.dataset.state = state || 'info';
    lastStatus = next;
  }

  function selectedDesign() {
    const context = currentProjectContext();
    if (!context.key || !activeSelectionProjectKey || activeSelectionProjectKey !== context.key) return null;
    const api = getCatalog();
    return api?.getSelected?.() || root.TERRAVEX_ACTIVE_CATALOG_DESIGN || null;
  }

  function renderInventory() {
    const inventory = $('tvxPersistentOutputInventoryV161');
    const fieldButton = $('tvxDockExportFieldPackage');
    if (!inventory) return;
    const context = currentProjectContext();
    const selected = selectedDesign();
    const ready = !!selected && context.ready;
    const fieldApi = root.TERRAVEX_ENGINEERING_OUTPUT_V160 || root.TERRAVEX_ENGINEERING_OUTPUT_V158 || root.TERRAVEX_ENGINEERING_OUTPUT_V143;
    const entries = [
      ['2D DXF CAD', ready ? 'AVAILABLE' : 'WAITING FOR DESIGN / SECTION 01'],
      ['3D DXF CAD', ready ? 'AVAILABLE' : 'WAITING FOR DESIGN / SECTION 01'],
      ['Complete Engineering Report · HTML', ready ? 'AVAILABLE' : 'WAITING FOR DESIGN / SECTION 01'],
      ['Complete Field Package · ZIP', ready && typeof fieldApi?.generateFieldDelivery === 'function' ? 'AVAILABLE' : 'DEPENDENCY / MODEL HOLD']
    ];
    inventory.innerHTML = entries.map(([name, status]) => `<div class="tvx-v161-output-item"><b>${name}</b><span data-status="${status === 'AVAILABLE' ? 'ready' : 'hold'}">${status}</span></div>`).join('');
    ['tvxDockExportPlanDxf', 'tvxDockExportMassingDxf', 'tvxDockExportFullReport'].forEach(id => {
      const button = $(id);
      if (button) button.disabled = !ready;
    });
    if (fieldButton) fieldButton.disabled = !ready || packageBusy || typeof fieldApi?.generateFieldDelivery !== 'function';
  }

  function savedRecordFor(context) {
    if (!context?.key) return null;
    const store = readStore();
    return store.projects?.[context.key] || null;
  }

  function restoreSavedSelection() {
    if (restoring) return { status: 'RESTORING' };
    const api = getCatalog();
    if (!api || typeof api.addToComposition !== 'function' || typeof api.generateComposition !== 'function') return { status: 'API_PENDING' };
    const context = currentProjectContext();
    const store = readStore();
    if (!context.model || !context.key) return { status: 'MODEL_PENDING' };
    const current = api.getSelected?.();
    if (current && activeSelectionProjectKey !== context.key) {
      // Clear a design bound to another material-input fingerprint before looking up the next project's record.
      if (typeof api.clearComposition === 'function') {
        suppressNextClearPersistence = true;
        try { api.clearComposition({ restore: false }); }
        finally { if (suppressNextClearPersistence) suppressNextClearPersistence = false; }
      } else {
        setOutputState('ANOTHER PROJECT DESIGN IS STILL ACTIVE · CLEAR THE PREVIOUS COMPOSITION BEFORE RESTORING THIS PROJECT', 'hold');
        renderInventory();
        return { status: 'FOREIGN_SELECTION_BLOCKED' };
      }
    }
    const record = store.projects?.[context.key];
    if (!record) {
      const other = store.lastProjectKey && store.projects?.[store.lastProjectKey];
      if (other) setOutputState('A SAVED DESIGN EXISTS FOR A DIFFERENT PROJECT INPUT FINGERPRINT · IT WAS NOT ATTACHED TO THIS PROJECT', 'warn');
      else setOutputState('AWAITING COMPOSED DESIGN · COMPOSE AND SELECT A DESIGN TO ENABLE OUTPUTS', 'empty');
      renderInventory();
      return { status: other ? 'OTHER_PROJECT' : 'EMPTY' };
    }
    if (!context.ready) {
      setOutputState('SAVED DESIGN FOUND · WAITING FOR A VALID CURRENT SECTION 01 MODEL · ' + (context.reason || 'CALCULATION REQUIRED'), 'pending');
      renderInventory();
      return { status: 'MODEL_NOT_READY' };
    }
    const ids = Array.isArray(record.componentIds) ? record.componentIds.filter(Boolean) : [];
    if (!ids.length) {
      setOutputState('SAVED DESIGN RECORD HAS NO COMPONENT IDS · SELECT A DESIGN AGAIN', 'error');
      return { status: 'INVALID_RECORD' };
    }
    const currentAfterProjectGuard = api.getSelected?.();
    if (currentAfterProjectGuard && activeSelectionProjectKey === context.key) {
      if (String(currentAfterProjectGuard.id) === String(record.selectedDesignId)) {
        setOutputState('SELECTED DESIGN RESTORED IN CURRENT SESSION · OUTPUTS READY', 'ready');
        renderInventory();
        return { status: 'ALREADY_SELECTED' };
      }
      setOutputState('ANOTHER DESIGN IS ALREADY SELECTED · THE SAVED DESIGN WAS NOT ALLOWED TO OVERWRITE IT', 'warn');
      renderInventory();
      return { status: 'CURRENT_SELECTION_PRESERVED' };
    }
    const missing = ids.filter(id => !api.find?.(id));
    if (missing.length) {
      setOutputState('SAVED DESIGN CANNOT BE RESTORED · ' + missing.length + ' CATALOG COMPONENT(S) NO LONGER EXIST', 'error');
      return { status: 'MISSING_COMPONENTS', missing };
    }
    restoring = true;
    const added = [];
    try {
      for (const id of ids) {
        if (!api.addToComposition(id)) throw new Error('Could not restore catalog component ' + id);
        added.push(id);
      }
      const ok = api.generateComposition({ generatedFromDock: true, restoredFromPersistentStore: true });
      if (!ok || !api.getSelected?.()) throw new Error('Saved composition could not pass the current Section 01 composition preflight.');
      activeSelectionProjectKey = context.key;
      setOutputState('SELECTED DESIGN RESTORED · ' + ids.length + ' COMPONENT(S) · REVISION CHECK PASSED · DOWNLOADS AVAILABLE', 'ready');
      renderInventory();
      return { status: 'RESTORED', designId: record.selectedDesignId, componentIds: ids };
    } catch (error) {
      // Undo only the basket changes made by this restore attempt; never clear a user's project.
      for (const id of added.reverse()) { try { api.addToComposition(id); } catch (_) {} }
      setOutputState('SAVED DESIGN RESTORE BLOCKED · ' + String(error?.message || error), 'error');
      renderInventory();
      return { status: 'RESTORE_BLOCKED', error: String(error?.message || error) };
    } finally { restoring = false; }
  }

  function scheduleRestore(reason) {
    if (restoreTimer) root.clearTimeout(restoreTimer);
    restoreTimer = root.setTimeout(() => {
      restoreTimer = 0;
      const result = restoreSavedSelection();
      if (['MODEL_PENDING', 'API_PENDING', 'MODEL_NOT_READY'].includes(result.status) && restoreAttempts < 18) {
        restoreAttempts++;
        scheduleRestore(reason || 'retry');
      } else if (result.status === 'RESTORED' || result.status === 'ALREADY_SELECTED') {
        restoreAttempts = 0;
      }
    }, 280);
  }

  function bindExistingExportFallbacks() {
    const bind = (id, fn) => {
      const button = $(id);
      if (!button || button.dataset.tvxBound === '1' || button.dataset.tvxV161FallbackBound === '1') return;
      button.dataset.tvxV161FallbackBound = '1';
      button.addEventListener('click', () => {
        const api = getCatalog();
        const context = currentProjectContext();
        if (!selectedDesign() || !api?.getSelected?.() || !context.ready) {
          setOutputState('EXPORT BLOCKED · SELECTED DESIGN OR CURRENT SECTION 01 MODEL IS NOT READY', 'hold');
          return;
        }
        try {
          const result = fn(api);
          if (result === false) setOutputState('EXPORT BLOCKED · THE EXISTING ENGINEERING EXPORTER REJECTED THE CURRENT MODEL', 'error');
        } catch (error) { setOutputState('EXPORT FAILED · ' + String(error?.message || error), 'error'); }
      });
    };
    bind('tvxDockExportPlanDxf', () => root.TERRAVEX_ENGINEERING_STUDIO?.exportCatalogPlanDXF?.());
    bind('tvxDockExportMassingDxf', () => root.TERRAVEX_ENGINEERING_STUDIO?.exportCatalogMassingDXF?.());
    bind('tvxDockExportFullReport', api => api.exportHtmlReport?.());
  }

  function bindFieldPackageButton() {
    const button = $('tvxDockExportFieldPackage');
    if (!button || button.dataset.tvxV161Bound === '1') return;
    button.dataset.tvxV161Bound = '1';
    button.addEventListener('click', async () => {
      if (packageBusy) return;
      const catalog = getCatalog();
      const context = currentProjectContext();
      if (!selectedDesign() || !catalog?.getSelected?.() || !context.ready) {
        setOutputState('FIELD PACKAGE BLOCKED · SELECT A COMPOSED DESIGN AND CALCULATE CURRENT SECTION 01 FIRST', 'hold');
        renderInventory();
        return;
      }
      const fieldApi = root.TERRAVEX_ENGINEERING_OUTPUT_V160 || root.TERRAVEX_ENGINEERING_OUTPUT_V158 || root.TERRAVEX_ENGINEERING_OUTPUT_V143;
      if (typeof fieldApi?.generateFieldDelivery !== 'function') {
        setOutputState('FIELD PACKAGE ENGINE NOT AVAILABLE · CHECK OUTPUT COMMAND CENTER DEPENDENCIES', 'error');
        return;
      }
      packageBusy = true;
      button.disabled = true;
      button.textContent = 'BUILDING COMPLETE FIELD PACKAGE…';
      setOutputState('BUILDING COMPLETE FIELD PACKAGE · CAPTURING THE SELECTED DESIGN REVISION…', 'pending');
      try {
        await fieldApi.generateFieldDelivery();
        const outputStatus = $('tvxOutStatus')?.textContent || '';
        if (/Complete Field Package downloaded/i.test(outputStatus)) setOutputState('COMPLETE FIELD PACKAGE GENERATED · BROWSER DOWNLOAD REQUESTED', 'ready');
        else if (/not generated|blocked|failed|cancelled|not issued|error/i.test(outputStatus)) setOutputState('FIELD PACKAGE NOT COMPLETED · ' + outputStatus, 'error');
        else setOutputState('FIELD PACKAGE GENERATION FINISHED · CHECK THE ENGINEERING OUTPUT COMMAND CENTER STATUS', 'info');
      } catch (error) {
        setOutputState('FIELD PACKAGE FAILED · ' + String(error?.message || error), 'error');
      } finally {
        packageBusy = false;
        button.textContent = '↓ COMPLETE FIELD PACKAGE · ZIP';
        renderInventory();
      }
    });
  }

  function bindOutputEvents() {
    root.addEventListener('terravex:design-catalog-selected', event => {
      const detail = event.detail || {};
      if (restoring) return;
      if (detail.clearPreview && detail.source === '01B_CLEAR_COMPOSITION') {
        if (suppressNextClearPersistence) {
          suppressNextClearPersistence = false;
          activeSelectionProjectKey = null;
          setOutputState('PREVIOUS PROJECT COMPOSITION CLEARED · CURRENT PROJECT SELECTION RECORD PRESERVED', 'pending');
        } else {
          clearCurrentProjectRecord();
          setOutputState('COMPOSITION CLEARED · SELECT A DESIGN TO ENABLE DOWNLOADS', 'empty');
        }
      } else if (detail.selectedPack && !detail.previewOnly) {
        saveCommittedSelection(detail);
      } else if (detail.previewPending || detail.previewOnly) {
        const count = Number(detail.stagedCount || detail.components?.length || getCatalog()?.getComposition?.().length || 0);
        setOutputState(count ? 'DESIGN COMPONENTS STAGED · PRESS GENERATE OUTPUT PACK TO COMMIT AND ENABLE DOWNLOADS' : 'AWAITING COMPOSED DESIGN', 'pending');
      }
      renderInventory();
    });
    root.addEventListener('terravex:engineering-output-generated', event => {
      if (event.detail?.mode === 'field') setOutputState('COMPLETE FIELD PACKAGE GENERATED · ' + Number(event.detail.fileCount || 0) + ' FILES · REVISION ' + String(event.detail.fingerprint || '').slice(0, 18), 'ready');
    });
    ['terravex:engineering-workflow-updated','terravex:live-engineering-sync-updated','terravex:project-loaded'].forEach(name => root.addEventListener(name, () => scheduleRestore(name)));
    root.addEventListener('storage', event => { if (event.key === STORAGE_KEY) scheduleRestore('cross-tab-storage'); });
    ['engCalculate','engRunScenario'].forEach(id => $(id)?.addEventListener('click', () => scheduleRestore('section-01-recalculation')));
    $('engReset')?.addEventListener('click', () => setOutputState('SECTION 01 WAS RESET · SELECT OR RESTORE A DESIGN AFTER RECALCULATION', 'warn'));
  }

  function init() {
    const panel = $('tvxEngineeringLiveOutputCentre');
    if (!panel || panel.dataset.tvxV161Mounted === '1') return;
    panel.dataset.tvxV161Mounted = '1';
    bindExistingExportFallbacks();
    bindFieldPackageButton();
    bindOutputEvents();
    const current = currentProjectContext();
    if (current.ready && current.key && (getCatalog()?.getSelected?.() || root.TERRAVEX_ACTIVE_CATALOG_DESIGN)) activeSelectionProjectKey = current.key;
    const store = readStore();
    if (!store.storageUnavailable && store.lastProjectKey && store.projects?.[store.lastProjectKey]) {
      setOutputState('CHECKING SAVED DESIGN · VERIFYING CURRENT PROJECT / REVISION BEFORE RESTORE…', 'pending');
    } else if (store.storageUnavailable) {
      setOutputState('BROWSER PERSISTENCE UNAVAILABLE · CURRENT SESSION OUTPUTS REMAIN AVAILABLE', 'warn');
    } else {
      setOutputState('AWAITING COMPOSED DESIGN · COMPOSE AND SELECT A DESIGN TO ENABLE OUTPUTS', 'empty');
    }
    renderInventory();
    scheduleRestore('initial');
    if (inventoryTimer) root.clearInterval(inventoryTimer);
    inventoryTimer = root.setInterval(() => {
      if (doc.hidden) return;
      renderInventory();
    }, 1800);
  }

  const api = {
    version: VERSION,
    storageKey: STORAGE_KEY,
    init,
    restoreSavedSelection,
    renderInventory,
    getStatus: () => ({ version: VERSION, storageAvailable: !readStore().storageUnavailable, selected: !!selectedDesign(), project: currentProjectContext().key, selectedProject: activeSelectionProjectKey, outputState: $('tvxPersistentOutputStatusV161')?.textContent || lastStatus }),
    _test: { fingerprint32, stableValue, validateStoredRecord: record => !!record && Array.isArray(record.componentIds) && record.componentIds.length > 0 && typeof record.projectKey === 'string' }
  };
  root.TERRAVEX_SELECTED_DESIGN_PERSISTENT_OUTPUT_V161 = api;

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(window);
