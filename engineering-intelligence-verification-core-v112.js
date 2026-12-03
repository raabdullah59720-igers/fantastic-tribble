/* TERRAVEX APEX · Engineering Intelligence & Verification Core v112
 * Additive orchestration, provenance/status aggregation and reporting.
 * It reuses existing v84 accuracy, v86 intelligence, v71 solver, v99 geotechnical,
 * v109 evidence and v111.2 floor-coordination APIs. It does not replace their methods.
 * No automatic site requests, remote solver submissions, or design mutations occur.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '112.0.0';
  const REGISTRY_FILE = 'engineering-knowledge-registry-v112.json';
  const $ = id => root?.document?.getElementById(id) || null;
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone = value => { try { return value == null ? null : JSON.parse(JSON.stringify(value)); } catch (_) { return null; } };
  const finite = value => value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));
  const has = value => value !== null && value !== undefined && String(value).trim() !== '';
  const safeCall = fn => { try { return typeof fn === 'function' ? fn() : null; } catch (error) { return { __error:String(error?.message || error) }; } };
  const state = {
    mounted:false, registry:null, registryStatus:'LOADING', registryError:'', running:false,
    stale:true, lastRun:null, lastInputFingerprint:null, lastSolverRun:null, searchResults:[],
    includeBenchmarks:true, mutationTimer:0, lastError:'', events:[]
  };

  function stableStringify(value) {
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
    return JSON.stringify(value);
  }
  function fingerprint(value) {
    const input = stableStringify(value);
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) { hash ^= input.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
  function compactGeotechnical(data) {
    const d = data || {};
    const keys = ['sourceRegister','boreholes','soilLayers','sptRecords','cptRecords','labTests','loadCombinations','pileDesignEvidence','pileTests','monitoringRecords','consolidationLayers'];
    const counts = Object.fromEntries(keys.map(k => [k, Array.isArray(d[k]) ? d[k].length : 0]));
    const project = d.project || {};
    return { schemaVersion:d.schemaVersion || null, project:{projectId:project.projectId || '',name:project.name || '',jurisdiction:project.jurisdiction || '',codeBasis:project.codeBasis || '',codeEdition:project.codeEdition || '',geotechnicalReportRef:project.geotechnicalReportRef || '',datum:project.datum || ''}, counts, totalRecords:Object.values(counts).reduce((a,b)=>a+b,0) };
  }
  function collectInputSnapshot() {
    const page = $('page-engineering');
    const workspace = $('page-engworkspace');
    const readFields = node => node ? Array.from(node.querySelectorAll('input[id],select[id],textarea[id]')).filter(el => !el.closest('#tvxEngineeringIntelligenceCoreV112')).map(el => ({
      id:el.id, type:el.type || el.tagName, value:el.type === 'checkbox' ? !!el.checked : String(el.value ?? '')
    })) : [];
    const model = safeCall(() => root.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.());
    const mansion = safeCall(() => root.TERRAVEX_MANSION_STUDIO?.getReport?.());
    const geo = safeCall(() => root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109?.getData?.());
    const workspaceSnap = safeCall(() => root.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.());
    const site = safeCall(() => root.TERRAVEX_SITE_ASSESSMENT?.getReportData?.());
    return {
      engineeringFields:readFields(page), workspaceFields:readFields(workspace),
      model:model && !model.__error ? {shape:model.shape,dimA:model.dimA,dimB:model.dimB,plotArea:model.plotArea,footprint:model.footprint,gfa:model.gfa,floors:model.floors,floorHeight:model.floorHeight,height:model.height,coverage:model.coverage,far:model.far,source:model.autoAssumptions?.source || null} : model,
      mansion:mansion && !mansion.__error ? {analysisFreshAgainstCurrentInputs:mansion.analysisFreshAgainstCurrentInputs,modelConsistency:mansion.modelConsistency,codeBasis:mansion.codeBasis,generatedAt:mansion.generatedAt || null} : mansion,
      geotechnical:geo && !geo.__error ? compactGeotechnical(geo) : geo,
      workspace:workspaceSnap && !workspaceSnap.__error ? {project:workspaceSnap.project,files:(workspaceSnap.files || []).map(f=>({name:f.name,ext:f.ext,category:f.category,status:f.status,hash:f.hash,size:f.size}))} : workspaceSnap,
      siteAssessmentGeneratedAt:site?.generatedAt || null
    };
  }
  function scanNativeConstraints() {
    const rootNode = $('page-engineering');
    if (!rootNode) return {checked:0,invalid:0,items:[]};
    const fields = Array.from(rootNode.querySelectorAll('input,select,textarea')).filter(el => el.willValidate && el.type !== 'hidden' && !el.closest('#tvxEngineeringIntelligenceCoreV112'));
    const invalid = fields.filter(el => !el.checkValidity());
    return {checked:fields.length,invalid:invalid.length,items:invalid.slice(0,30).map(el=>({id:el.id || el.name || el.tagName,message:el.validationMessage || 'Constraint validation failed'}))};
  }
  function readApis() {
    const acc = root.TERRAVEX_ENGINEERING_ACCURACY || null;
    const solver = root.TERRAVEX_ENGINEERING_SOLVER_CORE || null;
    const geotech = root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109 || null;
    const intelligence = root.TERRAVEX_ENGINEERING_INTELLIGENCE || null;
    const studio = root.TERRAVEX_ENGINEERING_STUDIO || null;
    const mansion = root.TERRAVEX_MANSION_STUDIO || null;
    const workspace = root.TERRAVEX_ENGINEERING_WORKSPACE || null;
    const floor = root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111 || null;
    return {acc,solver,geotech,intelligence,studio,mansion,workspace,floor};
  }
  function makeSnapshot() {
    const apis = readApis();
    const model = safeCall(() => apis.studio?.getLatest?.());
    const mansionReport = safeCall(() => apis.mansion?.getReport?.());
    const geoData = safeCall(() => apis.geotech?.getData?.());
    const geoAudit = geoData && !geoData.__error ? safeCall(() => apis.geotech?.auditProject?.(geoData)) : null;
    const geoStatus = safeCall(() => apis.geotech?.getStatus?.());
    const accuracy = safeCall(() => apis.acc?.getLatestAudit?.());
    const benchmarks = safeCall(() => apis.acc?.getLatestBenchmarks?.());
    const accuracyStatus = safeCall(() => apis.acc?.getStatus?.());
    const solverState = safeCall(() => apis.solver?.getState?.());
    const solverRegistry = safeCall(() => apis.solver?.getRegistry?.());
    const workspace = safeCall(() => apis.workspace?.getDisciplineSnapshot?.());
    const floorAudit = safeCall(() => apis.floor?.floorAudit?.());
    const intelligenceStatus = safeCall(() => apis.intelligence?.getStatus?.());
    const masterModel = safeCall(() => apis.intelligence?.getMasterModel?.());
    const nativeConstraints = scanNativeConstraints();
    const modelValid = model && !model.__error && typeof model === 'object' && finite(model.floors) && finite(model.footprint);
    const geoDataValid = geoData && !geoData.__error ? compactGeotechnical(geoData) : null;
    return {
      schema:'TERRAVEX-ENGINEERING-INTELLIGENCE-SNAPSHOT-v112', release:VERSION, generatedAt:new Date().toISOString(),
      integrations:{
        engineeringStudio:!!apis.studio, mansionStudio:!!apis.mansion, accuracyVerifier:!!apis.acc,
        geotechnicalCore:!!apis.geotech, solverCore:!!apis.solver, intelligenceFramework:!!apis.intelligence,
        projectWorkspace:!!apis.workspace, floorCoordination:!!apis.floor
      },
      project:{name:model?.projectTitle || mansionReport?.project?.name || workspace?.project || 'Untitled project',modelAvailable:!!modelValid,model:modelValid?{geometry:model.shape || null,plotAreaM2:model.plotArea ?? null,footprintM2:model.footprint ?? null,gfaM2:model.gfa ?? null,floors:model.floors ?? null,floorHeightM:model.floorHeight ?? null,totalHeightM:model.height ?? null,coveragePercent:model.coverage ?? null,far:model.far ?? null,inputSource:model.autoAssumptions?.source || null}:null},
      nativeConstraints,
      accuracy:{status:accuracy?.overallStatus || 'NOT RUN',stale:!!accuracy?.stale || !!accuracyStatus?.stale,auditAvailable:!!accuracy,benchmarkStatus:benchmarks?.status || accuracyStatus?.benchmarkStatus || 'NOT RUN',benchmarks:benchmarks?{passed:benchmarks.passed ?? null,total:benchmarks.total ?? null,failed:benchmarks.failed ?? null,blocked:benchmarks.blocked ?? null}:null,rows:(accuracy?.rows || []).length},
      geotechnical:{status:geoStatus?.kbStatus || 'NOT AVAILABLE',project:geoDataValid?.project || null,counts:geoDataValid?.counts || {},totalRecords:geoDataValid?.totalRecords || 0,audit:geoAudit && !geoAudit.__error ? {errors:geoAudit.errors ?? null,warnings:geoAudit.warnings ?? null,issues:(geoAudit.issues || []).slice(0,80)} : null,calculationMethods:geoStatus?.calculationMethods || []},
      solver:{workerReady:!!solverState?.workerReady,workerError:solverState?.workerError || '',queueLength:solverState?.queueLength || 0,activeJob:solverState?.activeJob || null,stale:!!solverState?.stale,remoteConnected:!!solverState?.remoteConnected,registry:(solverRegistry || []).map(x=>({id:x.id,name:x.name,discipline:x.discipline,state:x.state,status:x.status,scope:x.scope})),jobs:(solverState?.jobs || []).slice(0,8).map(j=>({id:j.id,engineId:j.engineId,status:j.status,verificationStatus:j.verificationStatus,releaseStatus:j.releaseStatus,createdAt:j.createdAt}))},
      design:{analysisFresh:mansionReport?.analysisFreshAgainstCurrentInputs ?? null,configurationMatches:mansionReport?.modelConsistency?.configurationMatches ?? null,codeBasis:mansionReport?.codeBasis || null},
      workspace:{project:workspace?.project || null,fileCount:(workspace?.files || []).length,files:(workspace?.files || []).slice(0,40).map(f=>({name:f.name,ext:f.ext,category:f.category,status:f.status,hash:f.hash})),generatedAt:workspace?.generatedAt || null},
      floorCoordination:floorAudit && !floorAudit.__error ? {status:floorAudit.overallStatus || 'AVAILABLE',storeys:floorAudit.storeys || (floorAudit.levels || []).length,geometrySource:floorAudit.geometrySource || null,scheduleFresh:floorAudit.floorScheduleFresh ?? null,gridSource:floorAudit.gridSource || null,levels:(floorAudit.levels || []).map(l=>({floor:l.floor,elevationM:l.elevationM,programmeGeometry:l.programmeGeometry,zoneCount:l.zoneCount,areaClosureErrorM2:l.areaClosureErrorM2})),limitations:floorAudit.limitations || []} : {status:floorAudit?.__error || (apis.floor ? 'NOT RUN' : 'NOT CONNECTED')},
      intelligence:{status:intelligenceStatus?.running?'RUNNING':intelligenceStatus?.stale?'STALE':intelligenceStatus?'AVAILABLE':'NOT CONNECTED',lastWorkflow:intelligenceStatus?.lastWorkflow || null,masterModelAvailable:!!masterModel && !masterModel.__error},
      currentInputFingerprint:fingerprint(collectInputSnapshot())
    };
  }
  function evaluateSnapshot(snapshot) {
    const s = snapshot || {};
    const findings = [];
    const add = (id, label, status, detail, severity='info') => findings.push({id,label,status,detail,severity});
    const i = s.integrations || {};
    add('APIS', 'Existing engineering modules', Object.values(i).filter(Boolean).length === Object.keys(i).length ? 'AVAILABLE' : 'PARTIAL', `${Object.entries(i).filter(([,v])=>v).map(([k])=>k).join(', ') || 'No existing module APIs detected'}; missing ${Object.entries(i).filter(([,v])=>!v).map(([k])=>k).join(', ') || 'none'}.`, Object.values(i).every(Boolean)?'info':'warning');
    add('MODEL', 'Section 01 calculated model', s.project?.modelAvailable ? 'PRESENT · CONCEPT MODEL' : 'NOT AVAILABLE', s.project?.modelAvailable ? `${s.project.model?.floors} storeys · ${s.project.model?.footprintM2} m² footprint · ${s.project.model?.gfaM2} m² GFA. These are concept model values.` : 'Calculate the existing Engineering Studio model first.', s.project?.modelAvailable?'info':'warning');
    add('FORM', 'Native input constraint scan', s.nativeConstraints?.invalid ? 'REVIEW REQUIRED' : 'NO HTML CONSTRAINT ERRORS', `${s.nativeConstraints?.checked || 0} applicable inputs checked; ${s.nativeConstraints?.invalid || 0} currently fail browser-declared required/range/type rules. This is not a complete engineering unit audit.`, s.nativeConstraints?.invalid?'error':'info');
    const benchFailed=(s.accuracy?.benchmarks?.failed||0)>0;
    const benchBlocked=(s.accuracy?.benchmarks?.blocked||0)>0;
    const accStatus=s.accuracy?.stale?'STALE · RE-RUN REQUIRED':benchFailed?'BENCHMARK FAILURE':benchBlocked?'BENCHMARK PARTIAL / BLOCKED':s.accuracy?.auditAvailable?s.accuracy.status:'NOT RUN';
    const accSeverity=s.accuracy?.stale||benchFailed||/FAILED|ERROR|REVIEW REQUIRED/i.test(String(s.accuracy?.status||''))?'error':'warning';
    add('ACCURACY', 'Engineering Accuracy Verifier', accStatus, s.accuracy?.auditAvailable ? `${s.accuracy.rows} existing audit finding(s); ${s.accuracy.benchmarkStatus} benchmark suite · ${s.accuracy.benchmarks?.passed ?? 'n/a'}/${s.accuracy.benchmarks?.total ?? 'n/a'} passed.` : 'Existing v84 verification module is available; run the integrated verification workflow.', accSeverity);
    const ga = s.geotechnical?.audit;
    add('GEOTECH', 'Geotechnical evidence audit', ga ? (ga.errors ? 'INPUT ERRORS' : ga.warnings ? 'OPEN EVIDENCE ITEMS' : 'EVIDENCE STRUCTURE AUDITED') : 'NOT RUN', ga ? `${ga.errors || 0} error(s), ${ga.warnings || 0} warning(s), ${s.geotechnical.totalRecords || 0} total data record(s). Evidence quality is not soil-design adequacy.` : `${s.geotechnical?.totalRecords || 0} geotechnical records available; use the v109 workspace to import source data and run its audit.`, ga?.errors?'error':ga?.warnings?'warning':'info');
    add('KNOWLEDGE', 'Engineering reference registry', state.registryStatus, state.registryStatus==='READY' ? `${state.registry?.references?.length || 0} reference metadata records · ${state.registry?.domains?.length || 0} discipline domains. Full code/manual text is not embedded.` : state.registryError || 'Reference registry is loading.', state.registryStatus==='READY'?'info':'warning');
    add('SOLVER', 'Local solver runtime', s.solver?.stale?'SOLVER RESULTS STALE':s.solver?.workerReady ? 'LOCAL WORKER READY' : 'LOCAL WORKER NOT READY', `${s.solver?.registry?.filter(x=>x.state==='BUILT_IN').length || 0} built-in kernels registered; ${s.solver?.registry?.filter(x=>x.state==='EXTERNAL_ADAPTER').length || 0} external adapters listed; external service ${s.solver?.remoteConnected?'connected':'not connected'}.`, s.solver?.stale?'warning':s.solver?.workerReady?'info':'warning');
    add('DESIGN', 'Design analysis freshness', s.design?.analysisFresh === true ? 'CURRENT' : s.design?.analysisFresh === false ? 'STALE / NOT RUN' : 'NOT AVAILABLE', `Configuration consistency: ${s.design?.configurationMatches == null ? 'not available' : s.design.configurationMatches?'matches':'mismatch'}. Code basis is a declaration, not automated clause compliance.`, s.design?.analysisFresh===false?'warning':'info');
    const codeBasis=s.design?.codeBasis||{};
    const codeDeclared=has(codeBasis.editionEntered)||has(codeBasis.structural?.label)||has(codeBasis.jurisdiction)||has(codeBasis.authority);
    add('CODE-BASIS','Project code and jurisdiction declaration',codeDeclared?'DECLARED · CLAUSE REVIEW REQUIRED':'NOT DECLARED',codeDeclared?`Jurisdiction: ${codeBasis.jurisdiction||'not supplied'} · edition: ${codeBasis.editionEntered||codeBasis.structural?.label||'not supplied'}. Verify governing edition, amendments, load basis and clauses from the official adopted text.`:'Select and document the governing jurisdiction, code edition, amendments and owner requirements before project-specific design review.',codeDeclared?'warning':'warning');
    add('CAD', 'Floor / CAD coordination audit', s.floorCoordination?.status || 'NOT CONNECTED', `${s.floorCoordination?.storeys || 0} storey record(s). Reference grid is not a surveyed or structural set-out unless the source model states otherwise.`, /HOLD|FAILED|PARTIAL/i.test(s.floorCoordination?.status || '')?'warning':'info');
    add('WORKSPACE', 'Uploaded engineering evidence', s.workspace?.fileCount ? `${s.workspace.fileCount} SOURCE FILE(S) DETECTED` : 'NO SOURCE FILES DETECTED', 'File presence and file-name/category detection do not prove technical validity or completeness.', s.workspace?.fileCount?'info':'warning');
    add('REMOTE', 'External high-end solver services', s.solver?.remoteConnected ? 'CONNECTED · AUTHORIZED SERVICE' : 'NOT CONNECTED', s.solver?.remoteConnected ? 'A separately hosted solver service reports connected; every result still needs independent review.' : 'Open the existing Solver Core to configure and explicitly connect a separately hosted solver service. No external solver was simulated.', 'info');
    return {findings, overallStatus:classifyOverall(findings, s)};
  }
  function classifyOverall(findings, snapshot) {
    const rows = Array.isArray(findings) ? findings : [];
    if (rows.some(x => x.severity === 'error')) return 'REVIEW REQUIRED';
    if (snapshot?.accuracy?.stale || rows.some(x => /STALE|REVIEW REQUIRED|INPUT ERRORS|HOLD|FAILED/i.test(x.status || ''))) return 'REVIEW REQUIRED';
    if (!snapshot?.project?.modelAvailable || !snapshot?.accuracy?.auditAvailable || !snapshot?.geotechnical?.totalRecords) return 'PRELIMINARY · INPUTS / CHECKS OUTSTANDING';
    if (rows.some(x => x.severity === 'warning')) return 'CHECKS COMPLETE · OPEN ITEMS';
    return 'CHECKS COMPLETE WITHIN DECLARED SCOPE';
  }
  function buildReport(snapshot, runMetadata) {
    const evaluation = evaluateSnapshot(snapshot);
    return {
      schema:'TERRAVEX-ENGINEERING-INTELLIGENCE-VERIFICATION-REPORT-v112', release:VERSION,
      generatedAt:new Date().toISOString(), status:evaluation.overallStatus,
      inputFingerprint:snapshot?.currentInputFingerprint || null,
      stale:!!state.stale,
      runMetadata:clone(runMetadata || state.lastRun || {workflow:'STATUS SNAPSHOT ONLY',note:'Full integrated verification has not been run.'}),
      project:clone(snapshot?.project || {}), integrations:clone(snapshot?.integrations || {}),
      findings:evaluation.findings, accuracy:clone(snapshot?.accuracy || {}), geotechnical:clone(snapshot?.geotechnical || {}),
      solver:clone(snapshot?.solver || {}), design:clone(snapshot?.design || {}),
      workspace:clone(snapshot?.workspace || {}), floorCoordination:clone(snapshot?.floorCoordination || {}),
      knowledgeRegistry:{status:state.registryStatus,domains:state.registry?.domains?.length || 0,references:state.registry?.references?.length || 0},
      limitations:[
        'This core orchestrates existing modules and verifies availability, freshness, declared input constraints, traceability and selected deterministic checks. It does not independently redesign or certify a project.',
        'A knowledge registry is bibliographic metadata and method mapping, not full code/manual text. Confirm exact edition, amendments, licensing and jurisdiction for every project.',
        'Native browser field validation is not a complete dimensional-unit or engineering-code audit.',
        'The existing v84 numerical benchmark suite validates known-answer solver kernels only within each stated scope; it does not validate the submitted building model.',
        'SPT/CPT observations are not automatically converted into pile resistance. Existing v99 geotechnical methods require reviewed user-supplied parameters and remain limited to their documented scopes.',
        'External solvers, 3D FEM, nonlinear seismic analysis, advanced geotechnical analysis and MEP/fire solvers are not implied to be installed or connected.',
        'No permit approval, construction release, professional seal or safety certification is generated.'
      ]
    };
  }
  function searchKnowledge(query, registry=state.registry) {
    const q = String(query || '').trim().toLowerCase();
    if (!registry) return [];
    const all = [ ...(registry.domains || []).map(x=>({...x,_kind:'DOMAIN'})), ...(registry.references || []).map(x=>({...x,_kind:'REFERENCE'})), ...(registry.workflows || []).map(x=>({...x,_kind:'WORKFLOW'})) ];
    if (!q) return all.slice(0,20);
    return all.filter(x => [x.id,x.name,x.title,x.authority,x.scope,x.summary,x.edition,...(x.topics||[]),...(x.keywords||[])].filter(Boolean).join(' ').toLowerCase().includes(q)).slice(0,30);
  }
  function htmlReport(report) {
    const r = report || buildReport(makeSnapshot());
    const rows = (r.findings || []).map(x=>`<tr><td>${esc(x.id)}</td><td>${esc(x.label)}</td><td>${esc(x.status)}</td><td>${esc(x.detail)}</td></tr>`).join('');
    const sources = (state.registry?.references || []).map(x=>`<tr><td>${esc(x.title)}</td><td>${esc(x.authority)}</td><td>${esc(x.edition || 'Confirm project edition')}</td><td>${x.url?`<a href="${esc(x.url)}">Open reference</a>`:'No URL listed'}</td><td>${esc(x.status || 'REFERENCE METADATA')}</td></tr>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Engineering Verification v112</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1300px;margin:28px auto;padding:0 20px;color:#1b3140}h1,h2{color:#075775}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #ccd7df;padding:8px;text-align:left;vertical-align:top;font-size:12px}th{background:#edf4f8}.notice{background:#fff3dc;border-left:4px solid #c18b30;padding:14px}.muted{color:#536b79}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f9;padding:12px}</style></head><body><h1>TERRAVEX ENGINEERING INTELLIGENCE & VERIFICATION CORE v112</h1><p><b>Project:</b> ${esc(r.project?.name || 'Untitled project')} · <b>Generated:</b> ${esc(r.generatedAt)} · <b>Status:</b> ${esc(r.status)} · <b>Fingerprint:</b> ${esc(r.inputFingerprint)}</p><div class="notice"><b>ENGINEERING SCOPE NOTICE.</b> This report is an evidence/readiness and bounded verification summary. It is not a design certificate, code-compliance certificate, permit, construction drawing or approval. A passed check only applies to the exact method and input scope documented.</div><h2>1. Verification Findings</h2><table><thead><tr><th>ID</th><th>Check</th><th>Status</th><th>Detail</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No findings available.</td></tr>'}</tbody></table><h2>2. Project Snapshot</h2><pre>${esc(JSON.stringify({project:r.project,integrations:r.integrations,design:r.design,geotechnical:r.geotechnical,solver:r.solver,workspace:r.workspace,floorCoordination:r.floorCoordination},null,2))}</pre><h2>3. Reference Registry (metadata only)</h2><table><thead><tr><th>Reference</th><th>Authority</th><th>Edition</th><th>Link</th><th>Status</th></tr></thead><tbody>${sources || '<tr><td colspan="5">Reference registry unavailable.</td></tr>'}</tbody></table><h2>4. Limitations & Required Review</h2><ul>${(r.limitations || []).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="muted">TERRAVEX APEX · Core v112 · Report fingerprint is not a digital signature.</p></body></html>`;
  }
  function download(name, content, type) {
    if (!root?.Blob || !root.URL?.createObjectURL || !root.document) throw new Error('Browser download API is unavailable.');
    const blob = new root.Blob([content], {type}), url = root.URL.createObjectURL(blob), a = root.document.createElement('a');
    a.href=url; a.download=name; a.style.display='none'; root.document.body.appendChild(a); a.click(); a.remove(); root.setTimeout(()=>root.URL.revokeObjectURL(url),5000);
  }
  function addEvent(message) { state.events.unshift({at:new Date().toISOString(),message:String(message)}); state.events=state.events.slice(0,25); }
  function markStale(reason) {
    if (state.running) return;
    state.stale = true; addEvent(reason || 'Engineering inputs or project evidence changed.');
    updateStatus();
  }
  function updateStatus(message) {
    const badge = $('tvxV112Status');
    if (badge) { badge.textContent = message || (state.running ? 'RUNNING' : state.stale ? 'STALE · RE-RUN REQUIRED' : state.lastRun ? state.lastRun.status : 'NOT YET VERIFIED'); badge.dataset.state = state.running ? 'running' : state.stale ? 'stale' : state.lastRun ? 'complete' : 'idle'; }
  }
  function metric(label, value, note) { return `<article class="tvx-v112-metric"><small>${esc(label)}</small><b>${esc(value)}</b><span>${esc(note)}</span></article>`; }
  function render() {
    const host = $('tvxEngineeringIntelligenceCoreV112'); if (!host) return;
    const s = makeSnapshot(), evaluated = evaluateSnapshot(s), last = state.lastRun;
    const findingRows = (last?.findings || evaluated.findings).map(x=>`<div class="tvx-v112-finding ${esc(x.severity)}"><div><b>${esc(x.label)}</b><small>${esc(x.id)}</small></div><strong>${esc(x.status)}</strong><p>${esc(x.detail)}</p></div>`).join('');
    const domains = (state.registry?.domains || []).map(x=>`<span class="tvx-v112-tag">${esc(x.name)}</span>`).join('');
    host.innerHTML = `<details class="tvx-v112-shell" id="tvxV112Details" ${host.dataset.open==='true'?'open':''}><summary><span><b>TERRAVEX ENGINEERING INTELLIGENCE &amp; VERIFICATION CORE · v112</b><small>Evidence provenance · integrated QA · calculation orchestration · model consistency · engineering audit trail</small></span><span class="tvx-v112-status" id="tvxV112Status"></span></summary><div class="tvx-v112-body">
      <div class="tvx-v112-intro"><div><b>ONE READ-ONLY ORCHESTRATOR · EXISTING ENGINEERING MODULES RETAINED</b><p>Coordinates the current Engineering Accuracy, Solver Core, Geotechnical Intelligence, Engineering Workspace, Mansion Studio, site-assessment and Autodesk floor-coordination modules. It does not replace their calculations or mutate project geometry.</p></div><span class="tvx-v112-scope">NOT A DESIGN CERTIFICATE</span></div>
      <div class="tvx-v112-metrics">${metric('SECTION 01 MODEL',s.project.modelAvailable?'AVAILABLE':'NOT RUN',s.project.modelAvailable?`${s.project.model?.floors} storeys · ${s.project.model?.gfaM2} m² GFA`:'Calculate current building model')}${metric('GEOTECHNICAL RECORDS',s.geotechnical.totalRecords,`${Object.values(s.geotechnical.counts||{}).filter(Boolean).length} data classes populated`)}${metric('WORKSPACE SOURCES',s.workspace.fileCount, 'Detected files · not validity-certified')}${metric('LOCAL SOLVER',s.solver.workerReady?'READY':'NOT READY',s.solver.remoteConnected?'External endpoint connected':'External solver not connected')}</div>
      <div class="tvx-v112-controls"><button type="button" class="btn primary" data-v112-action="review" ${state.running?'disabled':''}>${state.running?'RUNNING INTEGRATED QA…':'RUN INTEGRATED ENGINEERING QA'}</button><button type="button" class="btn" data-v112-action="solver" ${state.running?'disabled':''}>RUN AVAILABLE LOCAL WORKFLOW</button><button type="button" class="btn" data-v112-action="json">EXPORT QA SNAPSHOT JSON</button><button type="button" class="btn" data-v112-action="html">EXPORT ENGINEERING REPORT HTML</button><label class="tvx-v112-check"><input type="checkbox" id="tvxV112BenchToggle" ${state.includeBenchmarks?'checked':''}> Run existing numerical benchmark suite during integrated QA</label></div>
      <div class="tvx-v112-stages"><article><b>01 · INPUT &amp; PROVENANCE</b><span>Model fields, evidence source register, upload hashes and project revisions</span></article><article><b>02 · KNOWLEDGE &amp; CODE BASIS</b><span>Reference metadata, project-selected jurisdiction and edition confirmation</span></article><article><b>03 · EXISTING CALCULATORS</b><span>Reuse v84, v99, v71 and existing discipline-specific methods</span></article><article><b>04 · INDEPENDENT QA</b><span>Known-answer benchmarks, constraint checks, stale-state and data-quality review</span></article><article><b>05 · CAD / BIM CONSISTENCY</b><span>Floor schedule, geometry source, output readiness and declared limitations</span></article><article><b>06 · REPORT &amp; AUDIT</b><span>Fingerprint, evidence gaps, source metadata and reproducible report snapshot</span></article></div>
      <div class="tvx-v112-findings-head"><h4>INTEGRATED READINESS &amp; VERIFICATION FINDINGS</h4><span>${esc(last?.status || evaluated.overallStatus)}</span></div><div class="tvx-v112-findings" id="tvxV112Findings">${findingRows}</div>
      <div class="tvx-v112-runlog"><b>WORKFLOW EXECUTION LOG</b>${(last?.results || []).length ? `<ul>${last.results.map(x=>`<li><strong>${esc(x.module)}</strong><span>${esc(x.status)}</span><small>${esc(x.detail || '')}</small></li>`).join('')}</ul>` : '<p>No integrated workflow run has been recorded in this page session.</p>'}</div>
      <div class="tvx-v112-quicklinks"><b>OPEN EXISTING ENGINEERING MODULES</b><div><button type="button" class="btn" data-v112-action="geotech">OPEN GEOTECHNICAL DATA</button><button type="button" class="btn" data-v112-action="solver-panel">OPEN SOLVER CORE</button><button type="button" class="btn" data-v112-action="accuracy-panel">OPEN ACCURACY VERIFIER</button><button type="button" class="btn" data-v112-action="floor-panel">OPEN FLOOR COORDINATION</button></div></div>
      <div class="tvx-v112-library"><div><h4>ENGINEERING KNOWLEDGE / REFERENCE INDEX</h4><p>${esc(state.registryStatus)} · ${state.registry?.domains?.length || 0} domains · ${state.registry?.references?.length || 0} reference records. Bibliographic metadata and method mapping only; full standards/manual text is not embedded.</p><div class="tvx-v112-domain-tags">${domains}</div></div><div class="tvx-v112-search"><label for="tvxV112KnowledgeSearch">Search discipline, method or reference</label><div><input id="tvxV112KnowledgeSearch" type="search" placeholder="e.g. load path, BNBC, settlement, wind, pile lateral"><button class="btn" type="button" data-v112-action="search">SEARCH</button></div><div id="tvxV112SearchResults" aria-live="polite"></div></div></div>
      <div class="tvx-v112-source-note"><b>BACKGROUND AUTOMATION RULES:</b> Input changes mark prior results STALE; no recalculation is silently run on stale data. Location, satellite, sensor and external solver requests are never started by this core. Local solver workflows require an explicit button click. The browser tab must remain open for browser-worker calculations.</div>
      <div class="tvx-v112-boundary">A report may show PRELIMINARY, REVIEW REQUIRED, STALE or CHECKS COMPLETE WITH OPEN ITEMS. No percentage “accuracy score” or automatic project-wide VERIFIED / SAFE label is issued. Approval, code compliance and construction release require complete inputs and independent review by qualified professionals.</div>
    </div></details>`;
    updateStatus();
    $('tvxV112Details')?.addEventListener('toggle',e=>{host.dataset.open=e.target.open?'true':'false';});
    host.querySelector('[data-v112-action="review"]')?.addEventListener('click',runIntegratedReview);
    host.querySelector('[data-v112-action="solver"]')?.addEventListener('click',runSolverWorkflow);
    host.querySelector('[data-v112-action="json"]')?.addEventListener('click',()=>exportReport('json'));
    host.querySelector('[data-v112-action="html"]')?.addEventListener('click',()=>exportReport('html'));
    host.querySelector('[data-v112-action="search"]')?.addEventListener('click',runSearch);
    host.querySelector('[data-v112-action="geotech"]')?.addEventListener('click',()=>openExistingModule('tvxGicDetails'));
    host.querySelector('[data-v112-action="solver-panel"]')?.addEventListener('click',()=>openExistingModule('tvxSolverCorePanel'));
    host.querySelector('[data-v112-action="accuracy-panel"]')?.addEventListener('click',()=>{const launcher=$('tvxEngineeringAccuracyLauncherV84');if(launcher)launcher.click();else openExistingModule('tvxEngineeringAccuracyV84');});
    host.querySelector('[data-v112-action="floor-panel"]')?.addEventListener('click',()=>openExistingModule('tvxBuildingFloorCoordinationV110'));
    $('tvxV112KnowledgeSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runSearch();}});
    $('tvxV112BenchToggle')?.addEventListener('change',e=>{state.includeBenchmarks=!!e.target.checked;});
  }
  async function runIntegratedReview() {
    if (state.running) return null;
    state.running=true; state.lastError=''; updateStatus('RUNNING INTEGRATED QA…'); render();
    const startFingerprint=fingerprint(collectInputSnapshot()), results=[];
    try {
      const acc = root.TERRAVEX_ENGINEERING_ACCURACY;
      if (acc?.runFullAudit) { try { const x=acc.runFullAudit(); results.push({module:'Existing Engineering Accuracy V84',status:x?.overallStatus || 'COMPLETED',detail:`${x?.rows?.length || 0} audit finding(s)`}); } catch(e) { results.push({module:'Existing Engineering Accuracy V84',status:'ERROR',detail:String(e.message||e)}); } }
      else results.push({module:'Existing Engineering Accuracy V84',status:'NOT AVAILABLE',detail:'The existing accuracy verifier is not mounted.'});
      if (state.includeBenchmarks && acc?.runBenchmarks) { try { const x=await acc.runBenchmarks(); results.push({module:'Existing numerical benchmark suite',status:x?.status || 'COMPLETED_WITH_OPEN_ITEMS',detail:`${x?.passed ?? 0}/${x?.total ?? 0} pass · ${x?.failed ?? 0} failed · ${x?.blocked ?? 0} blocked`}); } catch(e) { results.push({module:'Existing numerical benchmark suite',status:'ERROR',detail:String(e.message||e)}); } }
      const geo=root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109;
      if (geo?.getData && geo?.auditProject) { try { const a=geo.auditProject(geo.getData()); results.push({module:'Existing Geotechnical Evidence Audit V109',status:a?.errors?'ERRORS_PRESENT':a?.warnings?'OPEN_EVIDENCE_ITEMS':'AUDITED',detail:`${a?.errors||0} error(s) · ${a?.warnings||0} warning(s)`}); } catch(e) { results.push({module:'Existing Geotechnical Evidence Audit V109',status:'ERROR',detail:String(e.message||e)}); } }
      const floor=root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
      if (floor?.floorAudit) { try { const a=floor.floorAudit(); results.push({module:'Existing Autodesk floor coordination V111.2',status:a?.overallStatus||'AUDITED',detail:`${a?.storeys||a?.levels?.length||0} levels · ${a?.geometrySource||'geometry source recorded'}`}); } catch(e) { results.push({module:'Existing floor/CAD audit',status:'ERROR',detail:String(e.message||e)}); } }
      const changed=startFingerprint!==fingerprint(collectInputSnapshot());
      const snapshot=makeSnapshot();
      const evaluation=evaluateSnapshot(snapshot);
      if (changed) { state.stale=true; results.push({module:'Input revision guard',status:'STALE',detail:'Inputs changed while integrated review was running. Re-run after edits.'}); }
      else state.stale=false;
      const finalStatus=changed?'REVIEW REQUIRED':evaluation.overallStatus;
      state.lastInputFingerprint=fingerprint(collectInputSnapshot());
      state.lastRun={status:finalStatus,generatedAt:new Date().toISOString(),workflow:'INTEGRATED READ-ONLY ENGINEERING QA',results,findings:evaluation.findings,fingerprint:state.lastInputFingerprint,stale:changed,releaseStatus:'NOT_FOR_CONSTRUCTION'};
      addEvent(`Integrated engineering QA completed: ${finalStatus}`);
      return buildReport(snapshot,state.lastRun);
    } catch(error) {
      state.lastError=String(error.message||error); state.stale=true;
      state.lastRun={status:'WORKFLOW ERROR',generatedAt:new Date().toISOString(),results,detail:state.lastError,releaseStatus:'BLOCKED'};
      return null;
    } finally { state.running=false; render(); }
  }
  async function runSolverWorkflow() {
    const api=root.TERRAVEX_ENGINEERING_SOLVER_CORE;
    if (!api?.runEligibleAnalyses) { state.lastError='Existing local solver core is unavailable.'; render(); return null; }
    const b=$('tvxEngineeringIntelligenceCoreV112')?.querySelector('[data-v112-action="solver"]');
    if(b){b.disabled=true;b.textContent='RUNNING LOCAL WORKFLOW…';}
    try {
      const result=await api.runEligibleAnalyses();
      state.lastSolverRun=clone(result); state.stale=/STALE/i.test(String(result?.status||'')) || !!safeCall(()=>api.getState?.())?.stale; addEvent(state.stale?'Local solver workflow returned stale inputs.':'Existing eligible local solver workflow completed.');
      state.lastRun={...(state.lastRun||{}),solverWorkflow:{status:result?.status||'COMPLETED_WITH_OPEN_ITEMS',itemsSummary:result?.itemsSummary||null,releaseStatus:result?.releaseStatus||'RELEASE_BLOCKED_PENDING_ENGINEER_REVIEW'},status:state.stale?'SOLVER WORKFLOW STALE · RE-RUN REQUIRED':'SOLVER WORKFLOW COMPLETED · ENGINEER REVIEW REQUIRED'};
      return result;
    } catch(error) { state.lastError=String(error.message||error); state.stale=true; return null; }
    finally { render(); }
  }
  function exportReport(format) {
    const snapshot=makeSnapshot();
    const report=buildReport(snapshot,state.lastRun);
    report.reportFresh=!state.stale && report.inputFingerprint===fingerprint(collectInputSnapshot()) && state.lastRun?.workflow==='INTEGRATED READ-ONLY ENGINEERING QA' && state.lastRun?.fingerprint===report.inputFingerprint;
    report.stale=state.stale || !report.reportFresh;
    if (format==='html') download('TERRAVEX-ENGINEERING-INTELLIGENCE-VERIFICATION-v112.html',htmlReport(report),'text/html;charset=utf-8');
    else download('TERRAVEX-ENGINEERING-INTELLIGENCE-VERIFICATION-v112.json',JSON.stringify(report,null,2),'application/json;charset=utf-8');
    return report;
  }
  function runSearch() {
    const q=$('tvxV112KnowledgeSearch')?.value || '';
    const matches=searchKnowledge(q); const host=$('tvxV112SearchResults'); if(!host)return matches;
    host.innerHTML=matches.length?matches.map(x=>`<article class="tvx-v112-result"><b>${esc(x.title||x.name||x.id)}</b><small>${esc(x.authority||x._kind||x.id)} · ${esc(x.edition||x.scope||'Reference metadata')}</small><p>${esc(x.scope||x.summary||(x.topics||[]).join(' · '))}</p>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open source reference ↗</a>`:''}</article>`).join(''):'<p class="tvx-v112-empty">No matching reference metadata. Try another discipline or method term.</p>';
    return matches;
  }
  function openExistingModule(id) {
    const target=$(id); if(!target)return false;
    if(target.tagName==='DETAILS')target.open=true;
    target.scrollIntoView?.({behavior:'smooth',block:'start'});
    return true;
  }
  async function loadRegistry() {
    if (!root?.fetch) { state.registryStatus='UNAVAILABLE';state.registryError='Fetch is unavailable; deploy through HTTPS.';render();return; }
    try {
      const response=await root.fetch(new URL(REGISTRY_FILE,root.document.baseURI).href,{cache:'no-cache'});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const data=await response.json();
      if(data.schemaVersion!=='terravex-engineering-knowledge-registry.v112'||!Array.isArray(data.domains)||!Array.isArray(data.references))throw new Error('Registry schema validation failed.');
      state.registry=data;state.registryStatus='READY';state.registryError='';
    } catch(error) { state.registryStatus='UNAVAILABLE';state.registryError=String(error.message||error); }
    render();
  }
  function mount(env=root) {
    if(state.mounted||!env?.document)return false;
    const page=env.document.getElementById('page-engineering');
    if(!page)return false;
    state.mounted=true;
    const anchor=env.document.getElementById('tvxStudioAutoReview');
    const section=env.document.createElement('section');section.id='tvxEngineeringIntelligenceCoreV112';section.className='tvx-v112-host';section.setAttribute('aria-label','Engineering Intelligence and Verification Core');
    if(anchor?.parentElement)anchor.insertAdjacentElement('afterend',section);else page.prepend(section);
    render();
    page.addEventListener('input',e=>{if(!e.target?.closest('#tvxEngineeringIntelligenceCoreV112')){clearTimeout(state.mutationTimer);state.mutationTimer=setTimeout(()=>markStale('Engineering form input changed.'),220);}},true);
    page.addEventListener('change',e=>{if(!e.target?.closest('#tvxEngineeringIntelligenceCoreV112'))markStale('Engineering form selection changed.');},true);
    env.document.getElementById('page-engworkspace')?.addEventListener('input',()=>markStale('Workspace project input changed.'),true);
    env.document.getElementById('page-engworkspace')?.addEventListener('change',()=>markStale('Workspace evidence selection changed.'),true);
    ['tvx:engineering-workspace-updated','tvx:site-assessment-updated','tvx:engineering-verification-updated','tvx:component-schedule-updated','terravex:design-catalog-selected'].forEach(name=>env.addEventListener(name,()=>markStale(name+' event received.')));
    if(env.MutationObserver){const observer=new env.MutationObserver(()=>{if(!state.running&&state.lastRun){const current=fingerprint(collectInputSnapshot());if(current!==state.lastInputFingerprint)markStale('Project model or evidence snapshot changed.');}});const out=env.document.getElementById('tvxPdfCatalogOutputs');if(out)observer.observe(out,{childList:true,subtree:true,characterData:true});}
    loadRegistry();
    return true;
  }
  function getStatus(){return {version:VERSION,mounted:state.mounted,registryStatus:state.registryStatus,running:state.running,stale:state.stale,lastStatus:state.lastRun?.status||'NOT RUN',lastRun:clone(state.lastRun),lastError:state.lastError};}
  return {version:VERSION,mount,getStatus,getSnapshot:makeSnapshot,collectInputSnapshot,fingerprint,evaluateSnapshot,classifyOverall,searchKnowledge,buildReport,runIntegratedReview,runSolverWorkflow,exportReport,markStale};
});
