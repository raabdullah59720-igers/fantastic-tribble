/* TERRAVEX FINAL RELEASE ASSURANCE CORE v117
 * Consolidated project governance, module health, evidence, revision, QA, backup and handover diagnostics.
 * Read-only by design: does not recalculate structural models, alter project inputs, call remote services,
 * certify code compliance, or mark any model as approved for construction.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_FINAL_RELEASE_ASSURANCE_V117 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '117.0.0';
  const RELEASE_LABEL = 'FINAL CONSOLIDATED RELEASE · CURRENT APPLICATION BRANCH';
  const RELEASE_BOUNDARY = 'NOT FOR CONSTRUCTION · NOT A PERMIT / CODE-COMPLIANCE / PROFESSIONAL CERTIFICATION';
  const $ = id => root?.document?.getElementById?.(id) || null;
  const state = { mounted:false, running:false, checkingAssets:false, stale:true, lastAudit:null, assetAudit:null, errors:[], lastInputFingerprint:null, lastRunAt:null, eventCount:0 };
  const SECRET_KEY = /(password|passwd|secret|api.?key|access.?token|refresh.?token|authorization|cookie|credential|private.?key)/i;
  const REQUIRED_MODULES = [
    {id:'Section 01 Project Studio', key:'TERRAVEX_ENGINEERING_STUDIO', critical:true, methods:['getLatest','getPlanLayout'], scope:'Canonical concept project model and 2D plan layout.'},
    {id:'Native Live 3D Monitor', key:'TERRAVEX_LIVE_3D_MONITOR', critical:true, methods:['getViewGeometry','getStatus','refresh'], scope:'Current interactive concept view and geometry buffers.'},
    {id:'Visual Style Export API', key:'TERRAVEX_LIVE3D_VISUAL_STYLE_API', critical:true, methods:['styleDefinition','makePlanDxf','make3dDxf','makeSvg','buildReport'], scope:'Style-specific concept drawing and report export.'},
    {id:'Model-to-Output Assurance v116', key:'TERRAVEX_MODEL_OUTPUT_ACCURACY_V116', critical:true, methods:['runAudit','getLastAudit','exportEvidence'], scope:'Model revision, 2D/3D consistency and output freshness checks.'},
    {id:'Computational Design Core v113', key:'TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113', critical:true, methods:['runReview','getStatus','auditCodeBasis','currentInputFingerprint'], scope:'Read-only design pre-flight, model geometry and code-basis declaration audit.'},
    {id:'Engineering Intelligence Core v112', key:'TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112', critical:true, methods:['runIntegratedReview','getStatus','getSnapshot'], scope:'Integrated read-only engineering evidence and module review.'},
    {id:'Structural Plane-Frame v92', key:'TERRAVEX_STRUCTURAL_ANALYSIS_V92', critical:false, methods:['getModel','getReport','analyze'], scope:'Existing representative 2D plane-frame solver; not a 3D building FEM.'},
    {id:'Material & Section v96', key:'TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96', critical:false, methods:[], scope:'Existing material and section property library / checks within declared scope.'},
    {id:'Steel Design v97', key:'TERRAVEX_STEEL_DESIGN_VERIFICATION_V97', critical:false, methods:[], scope:'Existing steel verification module within its supported calculations.'},
    {id:'RCC Design v98', key:'TERRAVEX_RCC_DESIGN_VERIFICATION_V98', critical:false, methods:[], scope:'Existing RCC verification module within its supported calculations.'},
    {id:'Unified Civil / Structural v100', key:'TERRAVEX_UNIFIED_CIVIL_STRUCTURAL_INTELLIGENCE_V100', critical:false, methods:[], scope:'Existing integrated civil/structural assistance module.'},
    {id:'Geotechnical Foundation v99', key:'TERRAVEX_FOUNDATION_GEOTECHNICAL_V99', critical:false, methods:[], scope:'Existing bounded geotechnical calculations.'},
    {id:'Geotechnical Evidence Core v109', key:'TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109', critical:false, methods:['getData','auditProject'], scope:'Soil investigation data ingestion and evidence audit; not an automatic SPT/CPT-to-capacity solver.'},
    {id:'Floor / Autodesk Coordination v111', key:'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111', critical:false, methods:['getSnapshot','floorAudit'], scope:'Floor programme, elevations and CAD coordination audit.'},
    {id:'Engineering Solver Core v71', key:'TERRAVEX_ENGINEERING_SOLVER_CORE', critical:false, methods:['getState','getRegistry','runEligibleAnalyses'], scope:'Existing local bounded solver workflow; no automatic remote solver is assumed.'},
    {id:'Pile Foundation Drawing v106', key:'TERRAVEX_AUTO_PILE_FOUNDATION_V106', critical:false, methods:[], scope:'Existing preliminary pile drawing integration.'},
    {id:'Pile Catalog v107', key:'TERRAVEX_PILE_FOUNDATION_CATALOG_V107', critical:false, methods:[], scope:'Existing pile type selection catalogue.'},
    {id:'Pile Site Intelligence v108', key:'TERRAVEX_PILE_SITE_INTELLIGENCE_V108', critical:false, methods:[], scope:'Existing site-context and monitoring integration.'},
    {id:'Field Plotting Animation Studio v118', key:'TERRAVEX_FIELD_PLOTTING_ANIMATION_V118', critical:false, methods:['getStatus','getModelSnapshot','parseFileContent','buildStages'], scope:'Uploaded vector drawing to staged field plotting animation and browser video; drawing-derived visualization only, not survey control.'}
  ];
  const REQUIRED_ASSETS = [
    'index.html','sw.js','advanced-workbench.js','advanced-workbench.css',
    'live3d-visual-style-studio-v114.js','live3d-visual-style-studio-v114.css',
    'live3d-cursor-selection-v115.js','live3d-cursor-selection-v115.css',
    'live3d-model-output-accuracy-v116.js','live3d-model-output-accuracy-v116.css',
    'terravex-final-release-assurance-v117.js','terravex-final-release-assurance-v117.css','terravex-final-release-policy-v117.json',
    'engineering-intelligence-verification-core-v112.js','engineering-computational-design-accuracy-core-v113.js',
    'geotechnical-intelligence-core-v109.js','building-floor-coordination-v111.js',
    'site-plotting-animation-studio-v118.js','site-plotting-animation-studio-v118.css'
  ];

  function safeCall(fn, fallback=null) { try { return typeof fn === 'function' ? fn() : fallback; } catch (error) { return {__error:String(error?.message || error)}; } }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function stableStringify(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    return '{' + Object.keys(value).sort().filter(k => !SECRET_KEY.test(k)).map(k => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
  }
  function fingerprint(value) {
    const source = stableStringify(value);
    let h = 2166136261;
    for (let i = 0; i < source.length; i++) { h ^= source.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'TVX117-' + (h >>> 0).toString(16).padStart(8, '0');
  }
  function safeClone(value, depth=0) {
    if (depth > 24 || value === undefined) return null;
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (Array.isArray(value)) return value.slice(0, 50000).map(v => safeClone(v, depth + 1));
    if (typeof value === 'object') {
      const out = {};
      Object.keys(value).slice(0, 2000).forEach(key => { if (!SECRET_KEY.test(key)) { const v = safeClone(value[key], depth + 1); if (v !== null || value[key] === null) out[key] = v; } });
      return out;
    }
    return null;
  }
  function moduleInventory() {
    return REQUIRED_MODULES.map(spec => {
      const api = root?.[spec.key] || null;
      const missingMethods = spec.methods.filter(name => typeof api?.[name] !== 'function');
      const loaded = !!api;
      const complete = loaded && missingMethods.length === 0;
      return {id:spec.id,key:spec.key,critical:spec.critical,loaded,complete,missingMethods,scope:spec.scope,status:!loaded?'MISSING':complete?'AVAILABLE':'PARTIAL'};
    });
  }
  function environmentSnapshot() {
    const doc = root?.document;
    let webgl = 'NOT TESTED';
    try {
      const canvas = doc?.createElement?.('canvas');
      const gl = canvas?.getContext?.('webgl2') || canvas?.getContext?.('webgl') || null;
      webgl = gl ? (gl instanceof Object && gl.constructor?.name === 'WebGL2RenderingContext' ? 'WEBGL2 AVAILABLE' : 'WEBGL AVAILABLE') : 'WEBGL UNAVAILABLE';
      if (gl) { const lose = gl.getExtension?.('WEBGL_lose_context'); lose?.loseContext?.(); }
    } catch (_) { webgl = 'WEBGL UNAVAILABLE'; }
    const nav = root?.navigator || {};
    return {
      secureContext:root?.isSecureContext === true,
      webWorker:typeof root?.Worker === 'function',
      webgl,
      serviceWorkerSupported:!!nav.serviceWorker,
      serviceWorkerController:!!nav.serviceWorker?.controller,
      deviceMemoryGB:Number.isFinite(Number(nav.deviceMemory)) ? Number(nav.deviceMemory) : null,
      hardwareConcurrency:Number.isFinite(Number(nav.hardwareConcurrency)) ? Number(nav.hardwareConcurrency) : null,
      online:nav.onLine !== false,
      userAgent:String(nav.userAgent || 'Unavailable').slice(0,180)
    };
  }
  function currentInputFingerprint() {
    const api = root?.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
    const fromCore = safeCall(() => api?.currentInputFingerprint?.());
    if (typeof fromCore === 'string' && fromCore) return fromCore;
    const studio = root?.TERRAVEX_ENGINEERING_STUDIO;
    const model = safeCall(() => studio?.getLatest?.());
    const layout = safeCall(() => studio?.getPlanLayout?.(model));
    const floor = safeCall(() => root?.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111?.getSnapshot?.());
    return fingerprint({model,layout,floor});
  }
  function collectProjectSnapshot() {
    const studio = root?.TERRAVEX_ENGINEERING_STUDIO;
    const model = safeCall(() => studio?.getLatest?.());
    const layout = safeCall(() => studio?.getPlanLayout?.(model));
    const floorApi = root?.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
    const floor = safeCall(() => floorApi?.getSnapshot?.());
    const geotechApi = root?.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109;
    const geotech = safeCall(() => geotechApi?.getData?.());
    const codeApi = root?.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
    const codeBasis = safeCall(() => codeApi?.collectBasisFromUI?.());
    const style = $('engRenderMode')?.value || 'glass';
    const floorIndex = Number($('engVisualFloor')?.value || 0);
    return {
      schema:'TERRAVEX-PROJECT-SNAPSHOT-v117',
      exportedAt:new Date().toISOString(),
      release:{version:VERSION,label:RELEASE_LABEL,boundary:RELEASE_BOUNDARY},
      modelRevision:root?.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116?.getLastAudit?.()?.revision || null,
      inputFingerprint:currentInputFingerprint(),
      project:{section01Model:safeClone(model),planLayout:safeClone(layout),floorCoordination:safeClone(floor),geotechnicalEvidence:safeClone(geotech),declaredCodeBasis:safeClone(codeBasis)},
      currentView:{style,floorIndex},
      security:{credentialLikeKeysExcluded:true,automaticRestore:false,networkUpload:false},
      note:'This is a local project-data backup snapshot. Import validation does not restore or overwrite application data; restoration must be reviewed and performed through the appropriate project editor.'
    };
  }
  function getInputHealth() {
    const page = $('page-engineering');
    const invalid = [];
    if (page?.querySelectorAll) {
      page.querySelectorAll('input[required],select[required],textarea[required]').forEach(el => {
        if (el.disabled) return;
        if (typeof el.checkValidity === 'function' && !el.checkValidity()) invalid.push({id:el.id || el.name || el.tagName,reason:el.validationMessage || 'Required field is invalid.'});
      });
    }
    const duplicateIds = [];
    if (root?.document?.querySelectorAll) {
      const ids = new Map();
      root.document.querySelectorAll('[id]').forEach(el => { const id=el.id; if(!id)return; ids.set(id,(ids.get(id)||0)+1); });
      ids.forEach((count,id)=>{if(count>1)duplicateIds.push({id,count});});
    }
    return {invalidRequiredFields:invalid,duplicateIds,invalidCount:invalid.length,duplicateIdCount:duplicateIds.length};
  }
  function statusRow(id, label, status, detail, severity='info') { return {id,label,status,detail:String(detail || ''),severity}; }
  function statusIsProblem(status) { return /BLOCK|HOLD|ERROR|FAILED|STALE|MISSING|INVALID|REVIEW REQUIRED/i.test(String(status || '')); }
  function buildAuditRows(data) {
    const rows=[];
    const modules=data.modules || [];
    const criticalMissing=modules.filter(m=>m.critical && !m.complete);
    rows.push(statusRow('modules','Core module integrity',criticalMissing.length?'HOLD':'AVAILABLE',criticalMissing.length?criticalMissing.map(m=>m.id+': '+(m.missingMethods.join(', ')||'module missing')).join('; '):'All release-critical APIs are present.',criticalMissing.length?'block':'pass'));
    rows.push(statusRow('project','Current project model',data.modelAvailable?'LOADED':'NOT RUN',data.modelAvailable?`${data.projectName || 'Unnamed project'} · ${data.storeys ?? '—'} storey record(s).`:'Calculate Section 01 before a project-specific release review.',data.modelAvailable?'pass':'review'));
    const v116=data.modelOutputAudit;
    const v116Status=v116?.status || 'NOT RUN';
    rows.push(statusRow('model-output','Model ↔ 2D ↔ 3D consistency',v116Status,v116?`${v116.checks?.filter(x=>x.status==='PASS').length || 0} pass check(s), ${v116.blockers?.length || 0} blocker(s), ${v116.warnings?.length || 0} limitation(s). Revision ${v116.revision || '—'}.`:'Run the model-to-output audit after calculating a project.',v116Status==='BLOCKED'?'block':v116Status==='PASS'?'pass':v116?'review':'review'));
    const v113=data.computationalReview;
    const v113Status=v113?.evaluation?.status || v113?.status || data.v113Status?.lastReviewStatus || 'NOT RUN';
    rows.push(statusRow('computational','Computational design pre-flight',v113Status,v113?`${v113.evaluation?.findings?.length || 0} finding(s). Review is read-only and does not create a missing FEM solver.`:'Run the read-only computational pre-flight.',/ERROR|REVIEW REQUIRED/i.test(v113Status)?'review':/PRELIMINARY|OPEN|INCOMPLETE/i.test(v113Status)?'review':v113?'pass':'review'));
    const v112=data.integratedReview;
    const v112Status=v112?.status || v112?.evaluation?.overallStatus || data.v112Status?.lastStatus || 'NOT RUN';
    rows.push(statusRow('integrated','Integrated engineering evidence review',v112Status,v112?`${v112.findings?.length || v112.evaluation?.findings?.length || 0} finding(s); report release boundary remains NOT FOR CONSTRUCTION.`:'Run the integrated read-only evidence review.',/ERROR|REVIEW REQUIRED/i.test(v112Status)?'review':/OPEN|PRELIMINARY|OUTSTANDING/i.test(v112Status)?'review':v112?'pass':'review'));
    const geo=data.geotechnicalAudit;
    const geoStatus=!geo?'NOT RUN':geo.errors?'INPUT ERRORS':geo.warnings?'OPEN EVIDENCE ITEMS':'AUDIT EXECUTED';
    rows.push(statusRow('geotechnical','Geotechnical data evidence',geoStatus,geo?`${geo.errors||0} error(s), ${geo.warnings||0} warning(s). Evidence completeness does not prove pile capacity or settlement adequacy.`:'No geotechnical audit is available; site investigation records are project-specific.',geo?.errors?'review':geo?.warnings?'review':geo?'pass':'review'));
    const floor=data.floorAudit;
    const floorStatus=floor?.overallStatus || floor?.status || (floor?'AUDIT EXECUTED':'NOT RUN');
    rows.push(statusRow('floor','Floor / CAD coordination',floorStatus,floor?`${floor.storeys || floor.levels?.length || 0} floor level(s). Reference axes must not be treated as surveyed setting-out unless source evidence confirms them.`:'Floor/CAD coordination module or current snapshot is unavailable.',/HOLD|FAIL|BLOCK/i.test(floorStatus)?'block':/PASS|COMPLETE/i.test(floorStatus)?'pass':'review'));
    const basis=data.codeBasisAudit;
    rows.push(statusRow('code','Project code-basis declaration',basis?.status || 'NOT DECLARED',basis?`${basis.missing?.length || 0} required declaration field(s) missing. Clause-by-clause compliance is not automated.`:'Declare jurisdiction, governing code editions, amendments, authority and source clauses.',basis?.issues?.length?'review':basis?'pass':'review'));
    const input=data.inputHealth;
    rows.push(statusRow('inputs','Required form input validation',input.invalidCount?'INVALID REQUIRED INPUTS':'HTML REQUIRED-FIELD CHECK',`${input.invalidCount} invalid required field(s); ${input.duplicateIdCount} duplicate DOM ID(s) detected. Duplicate IDs are a UI-integrity warning, not a design result.`,input.invalidCount?'block':input.duplicateIdCount?'review':'pass'));
    const runtimeErrors=data.runtimeErrors || [];
    rows.push(statusRow('runtime','Browser runtime diagnostics',runtimeErrors.length?'RUNTIME ERRORS OBSERVED':'NO CAPTURED RUNTIME ERRORS',`${runtimeErrors.length} runtime error/rejection event(s) captured since the panel loaded. This is not a complete browser console audit.`,runtimeErrors.length?'review':'pass'));
    const environment=data.environment || {};
    const envWarnings=[];
    if(!environment.secureContext)envWarnings.push('Not running in a secure context; some browser APIs may be unavailable.');
    if(environment.webgl==='WEBGL UNAVAILABLE')envWarnings.push('WebGL unavailable; 3D monitor may not render.');
    if(environment.serviceWorkerSupported&&!environment.serviceWorkerController)envWarnings.push('Service Worker is not currently controlling this page; update/offline state may not yet be active.');
    rows.push(statusRow('environment','Browser / PWA capability',envWarnings.length?'CAPABILITY WARNINGS':'CAPABILITIES CHECKED',envWarnings.join(' ') || `${environment.webgl}; worker ${environment.webWorker?'available':'not available'}; service worker ${environment.serviceWorkerSupported?'supported':'unsupported'}.`,envWarnings.length?'review':'pass'));
    if(data.assetAudit){
      rows.push(statusRow('assets','Installed app asset integrity',data.assetAudit.failed?'MISSING / UNAVAILABLE ASSETS':'ASSET REQUESTS OK',`${data.assetAudit.checked} required asset(s) checked; ${data.assetAudit.failed} unavailable.`,data.assetAudit.failed?'block':'pass'));
    } else rows.push(statusRow('assets','Installed app asset integrity','NOT CHECKED','Run the optional same-origin asset check to verify the critical v117 release files and linked engineering modules.','review'));
    rows.push(statusRow('boundary','Engineering approval boundary','NOT FOR CONSTRUCTION',RELEASE_BOUNDARY+' A qualified engineer must perform project-specific independent review and approval.','info'));
    return rows;
  }
  function classify(rows, data) {
    const criticalMissing=(data.modules||[]).some(m=>m.critical&&!m.complete);
    if(criticalMissing || rows.some(r=>r.severity==='block')) return 'HOLD · FIX BLOCKERS';
    if(!data.modelAvailable) return 'NOT RUN · CALCULATE SECTION 01';
    if(data.inputChangedDuringReview) return 'STALE · RERUN FINAL REVIEW';
    if(rows.some(r=>r.severity==='review')) return 'PRELIMINARY · OPEN ITEMS';
    return 'READY FOR PROFESSIONAL REVIEW';
  }
  function collectEnvironment() { return environmentSnapshot(); }
  function captureRuntimeError(kind, value) {
    const message=String(value?.message || value?.reason?.message || value?.reason || value || 'Unknown runtime error').slice(0,300);
    state.errors.push({at:new Date().toISOString(),kind,message});
    if(state.errors.length>30)state.errors.shift();
    state.stale=true;
  }
  function render() {
    const host=$('tvxV117ReleaseAssurance'); if(!host)return;
    const audit=state.lastAudit;
    const inventory=moduleInventory();
    const critical=inventory.filter(x=>x.critical);
    const loaded=inventory.filter(x=>x.loaded).length;
    const criticalOK=critical.filter(x=>x.complete).length;
    const status=audit?.status || 'NOT RUN';
    const cls=/HOLD|BLOCK|STALE/i.test(status)?'block':/READY/i.test(status)?'pass':/NOT RUN/i.test(status)?'neutral':'warn';
    const rows=(audit?.rows||[]).map(r=>`<tr><td><b>${esc(r.label)}</b><small>${esc(r.id)}</small></td><td><span class="tvx-v117-status ${esc(r.severity)}">${esc(r.status)}</span></td><td>${esc(r.detail)}</td></tr>`).join('');
    const mods=inventory.map(m=>`<div class="tvx-v117-module"><div><b>${esc(m.id)}</b><small>${esc(m.scope)}</small></div><span class="tvx-v117-status ${m.complete?'pass':m.critical?'block':'warn'}">${m.complete?'AVAILABLE':m.status}</span></div>`).join('');
    const rev=audit?.modelRevision || 'NO MODEL REVISION';
    host.innerHTML=`
      <div class="tvx-v117-head">
        <div><span class="tvx-v117-eyebrow">TERRAVEX / FINAL CONSOLIDATED RELEASE / v${VERSION}</span><h3>Engineering Release Assurance &amp; Project Governance</h3><p>${esc(RELEASE_LABEL)}. This is the current consolidated release for this application branch; future defect fixes may still be issued as patches.</p></div>
        <span class="tvx-v117-main-status ${cls}" id="tvxV117MainStatus">${esc(status)}</span>
      </div>
      <div class="tvx-v117-kpis">
        <div><small>CORE MODULES</small><b>${criticalOK}/${critical.length}</b><span>critical APIs available</span></div>
        <div><small>MODULE INVENTORY</small><b>${loaded}/${inventory.length}</b><span>modules detected</span></div>
        <div><small>MODEL REVISION</small><b class="tvx-v117-rev">${esc(rev)}</b><span>${audit?esc(audit.generatedAt):'Final review not run'}</span></div>
        <div><small>RELEASE BOUNDARY</small><b>REVIEW ONLY</b><span>not construction approval</span></div>
      </div>
      <div class="tvx-v117-actions">
        <button class="btn primary" type="button" data-v117-action="audit" ${state.running?'disabled':''}>${state.running?'RUNNING READ-ONLY REVIEW…':'RUN FINAL ENGINEERING REVIEW'}</button>
        <button class="btn" type="button" data-v117-action="assets" ${state.checkingAssets?'disabled':''}>${state.checkingAssets?'CHECKING ASSETS…':'VERIFY APP ASSETS'}</button>
        <button class="btn" type="button" data-v117-action="backup">EXPORT PROJECT BACKUP JSON</button>
        <button class="btn" type="button" data-v117-action="manifest">EXPORT RELEASE MANIFEST</button>
        <button class="btn" type="button" data-v117-action="report" ${!audit?'disabled':''}>DOWNLOAD FINAL QA REPORT</button>
      </div>
      <div class="tvx-v117-live-note" role="status" aria-live="polite" id="tvxV117LiveNote">${esc(state.lastAudit?.status || 'Run the final review to inspect model freshness, installed modules, engineering evidence and release blockers. No solver calculation or external network request is started automatically.')}</div>
      <div class="tvx-v117-grid">
        <section class="tvx-v117-table-wrap"><div class="tvx-v117-section-title"><b>FINAL RELEASE CHECKLIST</b><span>${audit?audit.rows.length+' checks':'Not run'}</span></div><table class="tvx-v117-table"><thead><tr><th>CONTROL</th><th>STATUS</th><th>EVIDENCE / LIMITATION</th></tr></thead><tbody>${rows || '<tr><td colspan="3">No review results yet. Run the final engineering review.</td></tr>'}</tbody></table></section>
        <section class="tvx-v117-modules"><div class="tvx-v117-section-title"><b>MODULE &amp; DEPENDENCY HEALTH</b><span>${loaded}/${inventory.length} detected</span></div>${mods}</section>
      </div>
      <details class="tvx-v117-details"><summary>Backup validation &amp; recovery notes</summary><div class="tvx-v117-backup-row"><label for="tvxV117BackupFile">Select a previously exported TERRAVEX v117 project backup JSON</label><input id="tvxV117BackupFile" type="file" accept="application/json,.json"><button class="btn small-button" type="button" data-v117-action="validate-backup">VALIDATE BACKUP FILE</button><span id="tvxV117BackupStatus" role="status">No backup file selected. Validation never applies or overwrites project data.</span></div></details>
      <details class="tvx-v117-details"><summary>Release scope, non-goals &amp; engineering limitations</summary><ul><li>v117 coordinates and audits existing project modules; it does not add a universal 3D FEM solver, automatic BNBC clause compliance, MEP routing solver, reinforcement design engine or certified geotechnical capacity model.</li><li>Model consistency and parser tests do not prove that source dimensions are surveyed or that a building is structurally safe.</li><li>External solver, satellite, seismic, sensor and AI services are not contacted by this read-only final review.</li><li>Project backup is a browser download. It does not automatically upload, synchronize, encrypt or restore project data.</li><li>Release status is limited to readiness for a qualified professional review. ${esc(RELEASE_BOUNDARY)}.</li></ul></details>
      <div class="tvx-v117-foot">FINAL CONSOLIDATED UPDATE · v117.0.0 · Existing project calculations and exports remain owned by their original modules · No automatic construction release.</div>`;
  }
  async function runAssetAudit() {
    if(state.checkingAssets)return state.assetAudit;
    state.checkingAssets=true;render();
    const base=root?.document?.baseURI || root?.location?.href || 'http://localhost/';
    const fetcher=root?.fetch || (typeof fetch==='function'?fetch:null);
    if(!fetcher){state.assetAudit={checked:0,failed:REQUIRED_ASSETS.length,items:[],error:'Fetch API unavailable.'};state.checkingAssets=false;render();return state.assetAudit;}
    const items=[];let next=0;const concurrency=5;
    async function worker(){while(next<REQUIRED_ASSETS.length){const path=REQUIRED_ASSETS[next++];try{const url=new URL(path,base);if(root?.location?.origin&&url.origin!==root.location.origin){items.push({path,status:'BLOCKED_EXTERNAL_ORIGIN'});continue;}let response=await fetcher(url.href,{method:'HEAD',cache:'no-store',credentials:'same-origin'});if(response.status===405||response.status===501){response=await fetcher(url.href,{method:'GET',cache:'no-store',credentials:'same-origin'});response.body?.cancel?.()?.catch?.(()=>{});}items.push({path,status:response.ok?'OK':'HTTP_'+response.status});}catch(error){items.push({path,status:'FETCH_ERROR',detail:String(error?.message||error)});}}}
    await Promise.all(Array.from({length:concurrency},worker));
    const failed=items.filter(x=>x.status!=='OK').length;
    state.assetAudit={checked:items.length,failed,items,generatedAt:new Date().toISOString()};
    state.checkingAssets=false;
    if(state.lastAudit){state.lastAudit.rows=buildAuditRows({...state.lastAudit.data,assetAudit:state.assetAudit});state.lastAudit.status=classify(state.lastAudit.rows,state.lastAudit.data);}
    render();
    const note=$('tvxV117LiveNote');if(note)note.textContent=failed?`ASSET AUDIT: ${failed} of ${items.length} critical same-origin assets unavailable. Check GitHub paths and Service Worker shell list.`:`ASSET AUDIT: ${items.length}/${items.length} critical same-origin assets responded successfully.`;
    return state.assetAudit;
  }
  async function runFinalAudit(options={}) {
    if(state.running)return state.lastAudit;
    state.running=true;render();
    const startedAt=new Date().toISOString();
    const startFingerprint=currentInputFingerprint();
    let review113=null,review112=null,modelOutputAudit=null,geotechnicalAudit=null,floorAudit=null;
    try {
      const v113=root?.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
      const v112=root?.TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112;
      const v116=root?.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116;
      // These are existing read-only pre-flight/evidence workflows. No solver analysis is started.
      if(typeof v113?.runReview==='function') review113=await v113.runReview();
      if(typeof v112?.runIntegratedReview==='function') review112=await v112.runIntegratedReview();
      if(typeof v116?.runAudit==='function') modelOutputAudit=v116.runAudit();
      const geo=root?.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109;
      if(typeof geo?.getData==='function'&&typeof geo?.auditProject==='function')geotechnicalAudit=geo.auditProject(geo.getData());
      const floor=root?.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
      if(typeof floor?.floorAudit==='function')floorAudit=floor.floorAudit();
      const studio=root?.TERRAVEX_ENGINEERING_STUDIO;
      const model=safeCall(()=>studio?.getLatest?.());
      const v113Status=safeCall(()=>v113?.getStatus?.());
      const v112Status=safeCall(()=>v112?.getStatus?.());
      const codeBasis=safeCall(()=>v113?.auditCodeBasis?.(v113?.collectBasisFromUI?.()||{}));
      const inputHealth=getInputHealth();
      const env=environmentSnapshot();
      const modules=moduleInventory();
      const endFingerprint=currentInputFingerprint();
      const changed=startFingerprint!==endFingerprint;
      const data={
        generatedAt:new Date().toISOString(),startedAt,
        modelAvailable:!!(model&&!model.__error),projectName:model?.projectTitle||model?.project?.name||'Unnamed project',storeys:model?.floors ?? model?.levels ?? null,
        modelRevision:modelOutputAudit?.revision || v113Status?.lastFingerprint || fingerprint({model}),
        inputFingerprint:endFingerprint,inputChangedDuringReview:changed,
        modelOutputAudit,computationalReview:review113,integratedReview:review112,v113Status,v112Status,
        geotechnicalAudit,floorAudit,codeBasisAudit:codeBasis,inputHealth,environment:env,modules,runtimeErrors:state.errors.slice(),assetAudit:state.assetAudit
      };
      const rows=buildAuditRows(data);
      if(changed)rows.push(statusRow('concurrency','Input revision during review','STALE','Project inputs changed while background review ran. Run the final review again after recalculation.','block'));
      const status=classify(rows,data);
      const audit={schema:'TERRAVEX-FINAL-RELEASE-AUDIT-v117',version:VERSION,generatedAt:data.generatedAt,status,modelRevision:data.modelRevision,inputFingerprint:endFingerprint,rows,data,releaseBoundary:RELEASE_BOUNDARY,releaseDisposition:'PROFESSIONAL_REVIEW_ONLY'};
      state.lastAudit=audit;state.lastInputFingerprint=endFingerprint;state.lastRunAt=audit.generatedAt;state.stale=false;
      render();
      const note=$('tvxV117LiveNote');if(note)note.textContent=`FINAL REVIEW COMPLETE · ${status} · ${rows.length} control(s) · ${data.modelAvailable?'project model detected':'no project model'} · no solver calculation or remote service was started.`;
      return audit;
    } catch(error) {
      const audit={schema:'TERRAVEX-FINAL-RELEASE-AUDIT-v117',version:VERSION,generatedAt:new Date().toISOString(),status:'HOLD · FINAL REVIEW ERROR',error:String(error?.message||error),rows:[statusRow('workflow','Final review workflow','ERROR',String(error?.message||error),'block')],releaseBoundary:RELEASE_BOUNDARY,releaseDisposition:'PROFESSIONAL_REVIEW_ONLY'};
      state.lastAudit=audit;state.stale=true;render();return audit;
    } finally {state.running=false;render();}
  }
  function download(name,content,type) {
    const blob=new root.Blob([content],{type:type||'application/octet-stream'});
    const url=root.URL.createObjectURL(blob);const a=root.document.createElement('a');a.href=url;a.download=name;a.style.display='none';a.rel='noopener';root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),6000);
  }
  function buildManifest() {
    const audit=state.lastAudit;
    const backup=collectProjectSnapshot();
    return {
      schema:'TERRAVEX-FINAL-RELEASE-MANIFEST-v117',releaseVersion:VERSION,releaseLabel:RELEASE_LABEL,generatedAt:new Date().toISOString(),
      releaseBoundary:RELEASE_BOUNDARY,readiness:audit?.status||'NOT RUN',projectRevision:backup.modelRevision,inputFingerprint:backup.inputFingerprint,
      moduleInventory:moduleInventory(),auditSummary:audit?{status:audit.status,rows:audit.rows,modelRevision:audit.modelRevision,generatedAt:audit.generatedAt}:null,
      assetAudit:state.assetAudit,environment:environmentSnapshot(),runtimeErrors:state.errors.slice(),
      packageIntegrity:{method:'Browser-generated runtime inventory; this manifest does not attest GitHub repository commit integrity or server-side files.'},
      statements:['This is a release-readiness and evidence manifest only.','No professional engineering approval or construction release is granted.','Future hotfixes may be published if defects or security issues are discovered.']
    };
  }
  function buildHtmlReport() {
    const manifest=buildManifest();
    const rows=(state.lastAudit?.rows||[]).map(r=>`<tr><td>${esc(r.label)}</td><td>${esc(r.status)}</td><td>${esc(r.detail)}</td></tr>`).join('');
    const mods=moduleInventory().map(m=>`<tr><td>${esc(m.id)}</td><td>${esc(m.status)}</td><td>${esc(m.scope)}</td></tr>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Final Release Assurance v117</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1180px;margin:28px auto;padding:0 22px;color:#1d2d3b}h1,h2{color:#174f6c}.notice{padding:13px;border-left:4px solid #bd8a36;background:#fff4dc;margin:16px 0}table{border-collapse:collapse;width:100%;margin:14px 0}th,td{border:1px solid #d1dbe2;text-align:left;padding:8px;vertical-align:top}th{background:#eaf1f5}.meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.meta div{border:1px solid #d1dbe2;padding:9px;border-radius:5px;overflow-wrap:anywhere}@media print{body{max-width:none;margin:8mm}.no-print{display:none}}</style></head><body><h1>TERRAVEX · Final Engineering Release Assurance v117</h1><p>${esc(manifest.generatedAt)} · ${esc(RELEASE_LABEL)}</p><div class="notice"><b>${esc(manifest.readiness)}</b><br>${esc(RELEASE_BOUNDARY)}. This review is read-only and checks installed module availability, declared evidence, model freshness and output consistency; it does not independently certify design adequacy.</div><div class="meta"><div><b>Release</b><br>${esc(VERSION)}</div><div><b>Model revision</b><br>${esc(manifest.projectRevision||'Not available')}</div><div><b>Input fingerprint</b><br>${esc(manifest.inputFingerprint||'Not available')}</div></div><h2>Final release checklist</h2><table><thead><tr><th>Control</th><th>Status</th><th>Evidence / limitation</th></tr></thead><tbody>${rows||'<tr><td colspan="3">Final review has not been run.</td></tr>'}</tbody></table><h2>Module inventory</h2><table><thead><tr><th>Module</th><th>Status</th><th>Declared scope</th></tr></thead><tbody>${mods}</tbody></table><h2>Environment & asset checks</h2><pre>${esc(JSON.stringify({environment:manifest.environment,assetAudit:manifest.assetAudit,runtimeErrors:manifest.runtimeErrors},null,2))}</pre><h2>Project snapshot summary</h2><pre>${esc(JSON.stringify({projectRevision:manifest.projectRevision,inputFingerprint:manifest.inputFingerprint},null,2))}</pre><p><b>Professional boundary:</b> ${esc(RELEASE_BOUNDARY)}. Independently verify actual source data, adopted code provisions, structural and geotechnical calculations, drawings, material certificates, construction detailing and authority requirements.</p><button class="no-print" onclick="window.print()">Print / Save PDF</button></body></html>`;
  }
  function exportProjectBackup() { const data=collectProjectSnapshot();download('TERRAVEX-PROJECT-BACKUP-v117-'+(data.modelRevision||data.inputFingerprint||'no-model')+'.json',JSON.stringify(data,null,2),'application/json;charset=utf-8');return data; }
  function exportManifest() { const data=buildManifest();download('TERRAVEX-FINAL-RELEASE-MANIFEST-v117.json',JSON.stringify(data,null,2),'application/json;charset=utf-8');return data; }
  function exportReport() { const html=buildHtmlReport();download('TERRAVEX-FINAL-ENGINEERING-RELEASE-REPORT-v117.html',html,'text/html;charset=utf-8');return html; }
  async function validateBackupFile(file) {
    const out=$('tvxV117BackupStatus');if(!file){if(out)out.textContent='Select a JSON backup file first.';return {valid:false,reason:'No file selected.'};}
    try {
      const text=await file.text();if(text.length>30*1024*1024)throw new Error('Backup exceeds the 30 MB validation limit.');
      const data=JSON.parse(text);const valid=data?.schema==='TERRAVEX-PROJECT-SNAPSHOT-v117'&&!!data?.release?.version&&!!data?.security;
      const result={valid,schema:data?.schema||'UNKNOWN',projectTitle:data?.project?.section01Model?.projectTitle||'Unnamed project',modelRevision:data?.modelRevision||null,applied:false,reason:valid?'Recognized v117 project snapshot. No data has been restored or changed.':'Unsupported schema. Expected TERRAVEX-PROJECT-SNAPSHOT-v117.'};
      if(out)out.textContent=valid?`VALID BACKUP · ${result.projectTitle} · ${result.modelRevision||'no model revision'} · validation only; no restore performed.`:`INVALID BACKUP · ${result.reason}`;
      return result;
    } catch(error) { const result={valid:false,reason:String(error?.message||error),applied:false};if(out)out.textContent='BACKUP VALIDATION FAILED · '+result.reason;return result; }
  }
  function markStale(reason) {
    if(!state.lastAudit)return;
    state.stale=true;
    state.lastAudit.status='STALE · RERUN FINAL REVIEW';
    state.lastAudit.staleReason=String(reason||'Project changed after the last review.');
    const status=$('tvxV117LiveNote');if(status)status.textContent='STALE · '+state.lastAudit.staleReason+' Run final engineering review again.';
    render();
  }
  function mount(env=root) {
    if(state.mounted||!env?.document)return false;
    const page=env.document.getElementById('page-engineering');if(!page)return false;
    const host=env.document.createElement('section');host.id='tvxV117ReleaseAssurance';host.className='tvx-v117-release';host.setAttribute('aria-label','Final engineering release assurance and project governance');
    const anchor=env.document.getElementById('tvxAdvancedComputationalDesignAccuracyV113')||env.document.getElementById('tvxEngineeringIntelligenceCoreV112')||env.document.getElementById('tvxStudioAutoReview')||page.querySelector('.eng-safety-banner');
    if(anchor?.insertAdjacentElement)anchor.insertAdjacentElement('afterend',host);else page.prepend(host);
    state.mounted=true;render();
    host.addEventListener('click',async event=>{
      const button=event.target?.closest?.('[data-v117-action]');if(!button)return;
      const action=button.dataset.v117Action;
      if(action==='audit')await runFinalAudit();
      else if(action==='assets')await runAssetAudit();
      else if(action==='backup')exportProjectBackup();
      else if(action==='manifest')exportManifest();
      else if(action==='report')exportReport();
      else if(action==='validate-backup')await validateBackupFile($('tvxV117BackupFile')?.files?.[0]);
    });
    const pageListener=event=>{if(event.target?.closest?.('#tvxV117ReleaseAssurance'))return;markStale(`Engineering project input changed (${event.target?.id||event.type}).`);};
    page.addEventListener('input',pageListener,true);page.addEventListener('change',pageListener,true);
    ['tvx:live3d-ready','tvx:engineering-workspace-updated','tvx:engineering-verification-updated','tvx:component-schedule-updated','terravex:design-catalog-selected','tvx:site-assessment-updated'].forEach(name=>env.addEventListener(name,()=>markStale(name+' event received.')));
    env.addEventListener('error',event=>captureRuntimeError('window.error',event?.message||event?.error));
    env.addEventListener('unhandledrejection',event=>captureRuntimeError('unhandledrejection',event?.reason));
    return true;
  }
  function getStatus() { return {version:VERSION,releaseLabel:RELEASE_LABEL,mounted:state.mounted,running:state.running,stale:state.stale,lastRunAt:state.lastRunAt,lastStatus:state.lastAudit?.status||'NOT RUN',assetAudit:state.assetAudit,runtimeErrors:state.errors.slice()}; }
  return {
    version:VERSION,releaseLabel:RELEASE_LABEL,releaseBoundary:RELEASE_BOUNDARY,mount,getStatus,moduleInventory,environmentSnapshot,
    fingerprint,stableStringify,safeClone,collectProjectSnapshot,buildAuditRows,classify,runFinalAudit,runAssetAudit,
    buildManifest,buildHtmlReport,exportProjectBackup,exportManifest,exportReport,validateBackupFile,markStale,
    getLastAudit:()=>state.lastAudit,getState:()=>({status:getStatus(),audit:state.lastAudit,errors:state.errors.slice()})
  };
});
