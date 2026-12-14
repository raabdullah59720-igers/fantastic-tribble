/* TERRAVEX EIVOS v130.0.0
 * Additive Engineering Intelligence & Verified Output System.
 * Aggregates existing v112/v125/v126/v127 services into a detailed, traceable
 * project dossier. It does not replace or modify engineering solvers, project
 * models, source documents, CAD exporters, BOQ/BBS engines or approval records.
 * It never labels a project construction-approved or fully verified automatically.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_EIVOS_V130 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '130.0.0';
  const SCHEMA = 'TERRAVEX-EIVOS-ENGINEERING-DOSSIER-v130';
  const HOST_ID = 'tvxEivosV130';
  const $ = id => root?.document?.getElementById(id) || null;
  const has = v => v !== null && v !== undefined && String(v).trim() !== '';
  const clone = v => { try { return v == null ? null : JSON.parse(JSON.stringify(v)); } catch (_) { return null; } };
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isoNow = () => new Date().toISOString();

  const DOMAINS = [
    ['architecture','Architectural / TABGES'], ['structural','Structural'], ['rcc','RCC'], ['steel','Steel'],
    ['geotechnical','Geotechnical / Foundation'], ['mep','MEP'], ['fire','Fire Protection'],
    ['bim','BIM / CAD'], ['quantity','Quantity / BOQ'], ['construction','Construction Documentation']
  ];

  // These capability boundaries are grounded in the baseline's v185 Feature Coverage
  // and v170 Detail Coverage documentation. They are surfaced as HOLD items, not built claims.
  const CAPABILITY_LIMITS = [
    { id:'FULL_3D_BUILDING_FEM', discipline:'Structural', status:'HOLD_NOT_IMPLEMENTED_IN_BASELINE', detail:'Full 3D building frame/shell FEM, nonlinear response, P-Delta, modal/response-spectrum and complete wind/seismic design are not provided by the current baseline.' },
    { id:'FULL_CODE_DESIGN_RCC_STEEL', discipline:'RCC / Steel', status:'HOLD_NOT_IMPLEMENTED_IN_BASELINE', detail:'Complete BNBC/ACI/AISC member, connection and project-wide design compliance is not provided by the current baseline. Existing partial checks retain their own scope and limits.' },
    { id:'DESIGN_DERIVED_REINFORCEMENT', discipline:'Reinforcement', status:'HOLD_NOT_IMPLEMENTED_IN_BASELINE', detail:'Design-derived reinforcement and automatically approved BBS are not provided. Existing BBS uses user/engineer-entered schedules and quantity take-off.' },
    { id:'COMPLETE_GEOTECHNICAL_FOUNDATION', discipline:'Geotechnical', status:'HOLD_NOT_IMPLEMENTED_IN_BASELINE', detail:'Complete bearing, settlement, pile-group, soil-structure interaction and all foundation-type design checks are not available as one complete solver.' },
    { id:'FULL_MEP_SOLVERS', discipline:'MEP', status:'HOLD_NOT_IMPLEMENTED_IN_BASELINE', detail:'Whole-building HVAC load/duct pressure, electrical short-circuit/voltage-drop and complete plumbing network solvers are not provided by the baseline.' },
    { id:'FIRE_HYDRAULIC_EGRESS', discipline:'Fire Protection', status:'HOLD_NOT_IMPLEMENTED_IN_BASELINE', detail:'Full sprinkler/hydrant hydraulic design, code-compliant egress, accessibility and occupancy verification are not provided as a complete discipline solution.' },
    { id:'SEMANTIC_BIM_IFC', discipline:'BIM / CAD', status:'LIMITED_BASELINE_CAPABILITY', detail:'The baseline has geometry and CAD coordination tools, but not full semantic BIM/IFC authoring, complete discipline clash resolution or universal IFC round-trip acceptance.' },
    { id:'CERTIFIED_QUANTITY_AND_COST', discipline:'Quantity / BOQ', status:'LIMITED_BASELINE_CAPABILITY', detail:'Geometry-derived quantities and entered BBS are available within declared limits; certified take-off, labour/market pricing and tender-ready BOQ are not established automatically.' },
    { id:'CONSTRUCTION_RELEASE_APPROVAL', discipline:'Construction', status:'EXTERNAL_AUTHORITY_AND_REVIEW_REQUIRED', detail:'A browser-generated dossier cannot issue statutory approval, professional sign-off or construction release.' }
  ];

  const state = {
    mounted:false, running:false, dirty:true, lastReport:null, lastError:'', lastRunAt:null,
    lastInputFingerprint:null, observer:null, dirtyTimer:null, lastMessage:'Not yet run.'
  };

  function stableStringify(value) {
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
    }
    return JSON.stringify(value);
  }

  function fingerprint(value) {
    const text = stableStringify(value);
    let hash = 2166136261;
    for (let i=0;i<text.length;i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return 'FNV1A32-' + (hash >>> 0).toString(16).padStart(8,'0');
  }

  async function sha256(text) {
    try {
      if (!root?.crypto?.subtle || !root?.TextEncoder) return null;
      const bytes = new root.TextEncoder().encode(text);
      const digest = await root.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
    } catch (_) { return null; }
  }

  function safeCall(fn, fallback=null) {
    try { return typeof fn === 'function' ? fn() : fallback; }
    catch (error) { return { __error:String(error?.message || error) }; }
  }

  async function safeAsync(fn, fallback=null) {
    try { return typeof fn === 'function' ? await fn() : fallback; }
    catch (error) { return { __error:String(error?.message || error) }; }
  }

  function apis() {
    return {
      core:root?.TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125 || null,
      evidence:root?.TERRAVEX_PROJECT_ENGINEERING_EVIDENCE_V126 || null,
      basis:root?.TERRAVEX_ADVANCED_ENGINEERING_DESIGN_BASIS_V127 || null,
      integrated:root?.TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112 || null,
      solver:root?.TERRAVEX_ENGINEERING_SOLVER_CORE || null,
      accuracy:root?.TERRAVEX_ENGINEERING_ACCURACY || null,
      studio:root?.TERRAVEX_ENGINEERING_STUDIO || null,
      mansion:root?.TERRAVEX_MANSION_STUDIO || null,
      geotech:root?.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109 || null,
      output:root?.TERRAVEX_ENGINEERING_OUTPUT_COMMAND_CENTER_V143 || root?.TERRAVEX_OUTPUT_COMMAND_CENTER_V143 || null
    };
  }

  function activeProjectId(api=apis()) {
    return String(safeCall(()=>api.core?.activeProjectId?.(), '') || safeCall(()=>api.evidence?.getStatus?.()?.projectId, '') || '').trim();
  }

  function safeStatus(api, fn) {
    const value = safeCall(()=>api?.[fn]?.(), null);
    return value && !value.__error ? value : (value?.__error ? { status:'ERROR', error:value.__error } : null);
  }

  function summarizeReadiness(readiness) {
    const rows = Array.isArray(readiness?.rows) ? readiness.rows : [];
    const domains = rows.map(row => {
      const input = row.inputCheck || {};
      const evidence = row.evidenceCheck || {};
      const inputMissing = Array.isArray(input.missing) ? input.missing.length : 0;
      const inputStatusText = String(input.status || '').toUpperCase();
      const inputErrorsList = Array.isArray(input.errors) ? input.errors : [];
      const inputErrors = inputErrorsList.length || (/\b(ERROR|FAILED|BLOCKED|INVALID|REJECTED)\b/.test(inputStatusText) ? 1 : 0);
      const inputWarnings = Array.isArray(input.warnings) ? input.warnings.length : 0;
      const evidenceMissing = Array.isArray(evidence.missing) ? evidence.missing.length : 0;
      const evidenceProvisional = Array.isArray(evidence.provisional) ? evidence.provisional.length : 0;
      const evidenceStatusText = String(evidence.status || '').toUpperCase();
      const evidenceErrors = /\b(ERROR|FAILED|BLOCKED|INVALID|REJECTED)\b/.test(evidenceStatusText) || !!evidence.error ? 1 : 0;
      const provisional = evidenceProvisional;
      const conflicts = Number(evidence.conflicts || 0);
      let status = String(input.status || 'UNKNOWN');
      if (inputErrors || inputMissing || evidenceErrors || evidenceMissing || provisional || conflicts) status = 'INPUTS_OR_EVIDENCE_OPEN';
      return {
        domain:row.domain || '', label:row.label || row.domain || '', status,
        inputStatus:input.status || 'NOT_REPORTED', evidenceStatus:evidence.status || 'NOT_REPORTED',
        inputMissing, inputErrors, inputWarnings, evidenceMissing, evidenceErrors, provisional, conflicts,
        inputMissingItems:(input.missing || []).slice(0,80), inputErrorsList:(input.errors || []).slice(0,80),
        inputWarningsList:(input.warnings || []).slice(0,80), evidenceMissingItems:(evidence.missing || []).slice(0,80), evidenceErrorDetail:evidence.error || evidence.note || '',
        evidenceProvisionalItems:(evidence.provisional || []).slice(0,80),
        note:evidence.note || input.note || ''
      };
    });
    const totals = domains.reduce((a,d)=>{
      a.inputMissing += d.inputMissing; a.inputErrors += d.inputErrors; a.inputWarnings += d.inputWarnings;
      a.evidenceMissing += d.evidenceMissing; a.evidenceErrors += d.evidenceErrors; a.provisional += d.provisional; a.conflicts += d.conflicts;
      return a;
    },{inputMissing:0,inputErrors:0,inputWarnings:0,evidenceMissing:0,evidenceErrors:0,provisional:0,conflicts:0});
    return { projectId:readiness?.projectId || null, checkedAt:readiness?.checkedAt || null, domainCount:domains.length, domains, totals };
  }

  function dependencyStatusIsStale(status) {
    const text = String(status || '').toUpperCase();
    if (/\bNO STALE\b|\bSTALE FLAGS? CLEARED\b|\bNO DEPENDENC(?:Y|IES) STALE\b/.test(text)) return false;
    return /\bSTALE\b/.test(text);
  }

  function deriveReleaseState(input) {
    const x = input || {};
    if (!has(x.projectId)) return {status:'BLOCKED_NO_ACTIVE_PROJECT', release:'NOT_FOR_CONSTRUCTION', reason:'No active Project ID is available.'};
    if (x.projectBasisPresent === false) return {status:'PROJECT_BASIS_REQUIRED', release:'NOT_FOR_CONSTRUCTION', reason:'A reviewed project design basis is required before this dossier can be classified as ready for independent engineering review.'};
    if (x.projectBasisPresent === true && x.projectBasisStatus === 'BLOCKED') return {status:'REVIEW_REQUIRED_WITH_ERRORS', release:'NOT_FOR_CONSTRUCTION', reason:'The existing project-basis validator reported blocking errors.'};
    if (x.stale || (x.staleNodes || []).length || x.solverStale || x.integrationStale) {
      return {status:'STALE_RECALCULATION_OR_REVIEW_REQUIRED', release:'NOT_FOR_CONSTRUCTION', reason:'A project input, dependency, solver job or integrated review is marked stale.'};
    }
    if (x.projectBasisPresent === true && x.projectBasisStatus === 'PROVISIONAL') return {status:'PROJECT_BASIS_REVIEW_REQUIRED', release:'NOT_FOR_CONSTRUCTION', reason:'The project basis has warnings or provisional fields that require engineer/authority review.'};
    if (x.projectBasisPresent === true && !['BASIS_RECORDED_PENDING_ENGINEERING_REVIEW'].includes(String(x.projectBasisStatus || ''))) return {status:'PROJECT_BASIS_VALIDATION_NOT_RECORDED', release:'NOT_FOR_CONSTRUCTION', reason:'The project basis is present but its accepted validation state is not recorded.'};
    if (x.executionErrors > 0 || x.readinessTotals?.inputErrors > 0 || x.readinessTotals?.evidenceErrors > 0) {
      return {status:'REVIEW_REQUIRED_WITH_ERRORS', release:'NOT_FOR_CONSTRUCTION', reason:'One or more preflight or integrated verification checks reported errors.'};
    }
    if ((x.readinessTotals?.inputMissing || 0) + (x.readinessTotals?.evidenceMissing || 0) + (x.readinessTotals?.provisional || 0) + (x.readinessTotals?.conflicts || 0) > 0) {
      return {status:'INPUT_OR_EVIDENCE_GAPS', release:'NOT_FOR_CONSTRUCTION', reason:'Required input/evidence is missing, provisional or conflicting.'};
    }
    return {status:'READY_FOR_INDEPENDENT_ENGINEERING_REVIEW', release:'NOT_FOR_CONSTRUCTION', reason:'Configured preflight checks reported no open input gaps; this is not calculation approval or construction release.'};
  }

  function capabilityRows(solverRegistry) {
    const registered = Array.isArray(solverRegistry) ? solverRegistry : [];
    const byId = new Map(registered.map(x=>[x.id,x]));
    return CAPABILITY_LIMITS.map(item=>({
      ...item,
      matchingSolver: item.id==='FULL_3D_BUILDING_FEM' ? ['opensees','pynite','calculix'].map(id=>byId.get(id)).filter(Boolean) : [],
      note:item.id==='FULL_3D_BUILDING_FEM' && ['opensees','pynite','calculix'].some(id=>byId.get(id)?.status==='CONNECTED')
        ? 'A solver adapter reports connected; the target workflow still requires model mapping, independent benchmarks and scope validation.'
        : item.detail
    }));
  }

  function buildDossier(bundle) {
    const b = bundle || {};
    const readiness = summarizeReadiness(b.readiness || null);
    const solver = b.solver || {};
    const integration = b.integration || {};
    const coreBenchmarks = b.coreBenchmarks || null;
    const integratedReview = b.integratedReview || null;
    const executionResults = Array.isArray(integratedReview?.results) ? integratedReview.results : [];
    const failedFindings = Array.isArray(integratedReview?.findings) ? integratedReview.findings.filter(x=>x.severity==='error' || /FAILED|STALE|INPUT ERRORS/i.test(String(x.status||''))).length : 0;
    const benchmarkFailures = Number(coreBenchmarks?.failed || 0) + Number(b.coreBenchmarks?.blocked || 0);
    const executionErrors = executionResults.filter(x=>/ERROR|FAILED/i.test(String(x.status || ''))).length + failedFindings + (benchmarkFailures > 0 ? 1 : 0) + Number(b.executionErrors || 0);
    const staleNodes = Array.isArray(b.dependencies?.nodes) ? b.dependencies.nodes : [];
    const stale = !!(b.dirty || dependencyStatusIsStale(b.dependencies?.status) || staleNodes.length || solver.stale || integratedReview?.stale || b.integrationStatus?.stale);
    const release = deriveReleaseState({
      projectId:b.projectId, projectBasisPresent:!!b.projectBasis, projectBasisStatus:b.projectBasis?.validation?.status || b.projectBasis?.status || '',
      stale, staleNodes, solverStale:!!solver.stale, integrationStale:!!b.integrationStatus?.stale,
      executionErrors, readinessTotals:readiness.totals
    });
    const selectedBasis = b.projectBasis || null;
    const selectedSourceIds = selectedBasis ? ['primaryCode','loadCode','concreteCode','steelCode','geotechnicalCode','fireCode','bimStandard','costBasis'].map(k=>selectedBasis[k]).filter(has) : [];
    const sourceRecords = (Array.isArray(b.sourceRegistry) ? b.sourceRegistry : []).filter(s=>selectedSourceIds.includes(s.id));
    const jobs = Array.isArray(solver.jobs) ? solver.jobs.slice(0,30) : [];
    const assumptionsAndUncertainty = {
      projectBasisWarnings:Array.isArray(selectedBasis?.validation?.warnings) ? selectedBasis.validation.warnings : [],
      disciplineWarnings:readiness.domains.flatMap(d=>(d.inputWarningsList || []).map(note=>({discipline:d.label,note}))),
      solverAssumptions:jobs.flatMap(j=>(j.assumptions || []).map(note=>({jobId:j.id,note}))),
      solverLimitations:jobs.flatMap(j=>(j.limitations || []).map(note=>({jobId:j.id,note}))),
      sensitivityAnalysisRecords:(b.analysisRuns || []).filter(run=>/sensitivity/i.test(String(run.method||run.type||run.solverId||''))),
      status:'RECORDED_ASSUMPTIONS_ONLY · PROBABILISTIC UNCERTAINTY NOT ESTABLISHED UNLESS EXPLICITLY RECORDED'
    };
    const openCapabilityItems = capabilityRows(solver.registry).filter(x=>x.status!=='IMPLEMENTED_AND_VERIFIED');
    const report = {
      schema:SCHEMA, version:VERSION, generatedAt:b.generatedAt || isoNow(),
      metadata:{
        projectId:b.projectId || null, reportClassification:'ENGINEERING_DECISION_SUPPORT_DOSSIER',
        storage:{mode:b.storageMode || 'UNKNOWN',localBrowserOnly:true,serverDatabase:false,encryptedCloudSync:false},
        inputFingerprint:b.inputFingerprint || null, inputFingerprintAlgorithm:'FNV-1a 32-bit non-cryptographic change detector',
        originalProjectDataModified:false, solverAlgorithmsModified:false, sourceFilesAuthenticated:false
      },
      releaseAssessment:release,
      executiveSummary:{
        projectName:b.projectContext?.projectName || b.projectBasis?.projectName || b.projectBasis?.name || 'Unspecified project',
        projectId:b.projectId || null,
        governingCode:b.projectBasis?.primaryCode || 'NOT SET',
        jurisdiction:b.projectBasis?.jurisdiction || 'NOT SET',
        unitSystem:b.projectBasis?.unitSystem || 'NOT SET',
        disciplineCount:readiness.domainCount,
        inputMissing:readiness.totals.inputMissing,
        inputErrors:readiness.totals.inputErrors,
        evidenceMissing:readiness.totals.evidenceMissing,
        evidenceErrors:readiness.totals.evidenceErrors,
        provisionalEvidence:readiness.totals.provisional,
        evidenceConflicts:readiness.totals.conflicts,
        solverJobs:jobs.length,
        recordedAnalysisRuns:(b.analysisRuns || []).length,
        staleDependencyCount:staleNodes.length,
        coreBenchmarkStatus:coreBenchmarks?.status || 'NOT RUN',
        integratedReviewStatus:integratedReview?.status || 'NOT RUN'
      },
      projectContext:b.projectContext || null,
      projectBasis:selectedBasis,
      selectedReferenceMetadata:sourceRecords,
      inputPreflight:readiness,
      evidence:{records:b.evidenceRecords || [], disciplineReadiness:b.evidenceReadiness || null, conflicts:b.evidenceConflicts || []},
      materialRecords:b.materials || [],
      assumptionsAndUncertainty,
      calculationAndAnalysis:{
        coreUtilityBenchmarks:coreBenchmarks,
        integratedEngineeringReview:integratedReview,
        accuracyAudit:b.accuracyAudit || null,
        accuracyBenchmarks:b.accuracyBenchmarks || null,
        analysisRunRegister:b.analysisRuns || [],
        solverRuntime:{
          version:solver.version || null, workerReady:!!solver.workerReady, workerError:solver.workerError || null,
          remoteConnected:!!solver.remoteConnected, stale:!!solver.stale,
          registry:Array.isArray(solver.registry) ? solver.registry : [],
          jobs
        }
      },
      dependencyAndRevision:{state:b.dependencies || null, integrationStatus:b.integrationStatus || null, stale},
      modelAndDisciplineSnapshots:{integratedSnapshot:b.integratedSnapshot || null, engineeringModel:b.engineeringModel || null, mansionReport:b.mansionReport || null, geotechnicalStatus:b.geotechnicalStatus || null},
      capabilityBoundaries:openCapabilityItems,
      auditTrail:b.auditTrail || [],
      executionLog:executionResults,
      recommendations:[],
      limitations:[
        'This dossier aggregates current browser-local Terravex records and the existing calculation/verification APIs. It does not create a new full 3D FEM, nonlinear, dynamic, complete geotechnical, full MEP or fire-protection solver.',
        'Evidence records are metadata and user-entered structured data. Original files, laboratories, surveyors, professional credentials and issuer signatures are not authenticated by this browser module.',
        'Numerical benchmark success validates only the listed benchmark cases and tolerances, not every solver, project model, design code or engineering discipline.',
        'A connected external solver is not automatically a validated solver. Model mapping, software version, method, mesh, boundary conditions, convergence and independent benchmark evidence remain necessary.',
        'A generated report, CAD file, BOQ or BBS is not statutory approval, professional sign-off or construction release.',
        'Local browser storage is not a server database, encrypted cloud backup or multi-device synchronization service.'
      ]
    };
    report.recommendations = makeRecommendations(report);
    return report;
  }

  function makeRecommendations(report) {
    const rec = [];
    const s = report.executiveSummary || {};
    if (!report.metadata.projectId) rec.push({priority:'P0',action:'Select or register an active Project ID before preparing a project dossier.'});
    if (!report.projectBasis) rec.push({priority:'P0',action:'Complete and review the project design basis: jurisdiction, governing code, code editions, units and coordinate reference.'});
    if (s.inputMissing || s.evidenceMissing || s.provisionalEvidence || s.evidenceConflicts) rec.push({priority:'P0',action:'Resolve discipline preflight gaps and evidence conflicts; record accepted source documents and reviewer decisions.'});
    if (report.dependencyAndRevision?.stale) rec.push({priority:'P0',action:'Re-run affected analyses after input changes and retain the new input fingerprint; do not clear stale flags without independent-check evidence.'});
    const external = (report.calculationAndAnalysis?.solverRuntime?.registry || []).filter(x=>x.state==='EXTERNAL_ADAPTER' && !/CONNECTED/i.test(String(x.status||'')));
    if (external.length) rec.push({priority:'P1',action:'Connect and validate the required specialist solver adapters only where the project scope requires them. Current unconnected adapters: '+external.map(x=>x.id).join(', ')+'.'});
    if ((report.capabilityBoundaries || []).some(x=>x.id==='FULL_3D_BUILDING_FEM')) rec.push({priority:'P1',action:'For full-building structural design, provide a validated 3D FEM workflow with model mapping, load combinations, dynamic/nonlinear scope as required, benchmark cases and independent review.'});
    if ((report.capabilityBoundaries || []).some(x=>x.id==='DESIGN_DERIVED_REINFORCEMENT')) rec.push({priority:'P1',action:'Keep reinforcement outputs marked as entered schedule/quantity until design-derived member checks and detailing validation are implemented.'});
    if (!report.calculationAndAnalysis?.coreUtilityBenchmarks) rec.push({priority:'P2',action:'No stored v125 core sanity benchmark was found. Run the original CORE SANITY TESTS control separately if this diagnostic is required; EIVOS does not run it automatically.'});
    if (!rec.length) rec.push({priority:'P2',action:'Maintain revision control and obtain discipline-specific independent review before issuing design deliverables.'});
    return rec;
  }

  function currentFingerprint(api=apis()) {
    const context = safeCall(()=>api.core?.collectCurrentContext?.(), null);
    const input = safeCall(()=>api.integrated?.collectInputSnapshot?.(), null);
    const projectId = activeProjectId(api);
    return fingerprint({projectId,context,input});
  }

  async function collectBundle(options={}) {
    const a = apis();
    const projectId = activeProjectId(a);
    const generatedAt = isoNow();
    const before = currentFingerprint(a);
    const projectBasis = await safeAsync(()=>a.core?.getProjectBasis?.(projectId), null);
    const projectContext = safeCall(()=>a.core?.collectCurrentContext?.(), null);
    const [materials,evidenceRecords,analysisRuns,auditTrail,dependencies,evidenceReadiness,evidenceConflicts] = await Promise.all([
      safeAsync(()=>a.core?.listMaterials?.(projectId), []),
      safeAsync(()=>a.evidence?.list?.(projectId), []),
      safeAsync(()=>a.core?.listAnalysisRuns?.(projectId), []),
      safeAsync(()=>a.core?.getAuditLog?.(projectId,250), []),
      safeAsync(()=>a.core?.getDependencyState?.(), {nodes:[],status:'NOT AVAILABLE'}),
      safeAsync(()=>a.evidence?.allReadiness?.(projectId), null),
      safeAsync(()=>a.evidence?.findConflicts?.(projectId), [])
    ]);
    const sourceRegistry = safeCall(()=>a.core?.listSources?.(), []);
    const solver = safeStatus(a.solver,'getState') || {};
    const solverRegistry = safeCall(()=>a.solver?.getRegistry?.(), solver.registry || []);
    if (Array.isArray(solverRegistry)) solver.registry = solverRegistry;
    const accuracyAudit = safeCall(()=>a.accuracy?.getLatestAudit?.(), null);
    const accuracyBenchmarks = safeCall(()=>a.accuracy?.getLatestBenchmarks?.(), null);
    const integratedSnapshot = safeCall(()=>a.integrated?.getSnapshot?.(), null);
    const integratedStatus = safeStatus(a.integrated,'getStatus');
    const engineeringModel = safeCall(()=>a.studio?.getLatest?.(), null);
    const mansionReport = safeCall(()=>a.mansion?.getReport?.(), null);
    const geotechnicalStatus = safeStatus(a.geotech,'getStatus');
    const after = currentFingerprint(a);
    const dirtyDuringCollection = before !== after;
    return {
      generatedAt, projectId, projectBasis, projectContext, materials:Array.isArray(materials)?materials:[],
      evidenceRecords:Array.isArray(evidenceRecords)?evidenceRecords:[], analysisRuns:Array.isArray(analysisRuns)?analysisRuns:[],
      auditTrail:Array.isArray(auditTrail)?auditTrail:[], dependencies:dependencies || {nodes:[],status:'NOT AVAILABLE'},
      evidenceReadiness, evidenceConflicts:Array.isArray(evidenceConflicts)?evidenceConflicts:[], sourceRegistry:Array.isArray(sourceRegistry)?sourceRegistry:[],
      solver, accuracyAudit, accuracyBenchmarks, integratedSnapshot, integrationStatus:integratedStatus,
      engineeringModel:engineeringModel && !engineeringModel.__error ? engineeringModel : null,
      mansionReport:mansionReport && !mansionReport.__error ? mansionReport : null,
      geotechnicalStatus, inputFingerprint:after, dirtyDuringCollection,
      storageMode:safeStatus(a.core,'getStatus')?.storageMode || 'UNKNOWN'
    };
  }

  async function runFullReview(options={}) {
    if (state.running) return state.lastReport;
    state.running = true; state.dirty = false; state.lastError = ''; state.lastMessage = 'Running non-destructive project preflight and integrated QA…';
    renderStatus();
    const a = apis();
    const projectId = activeProjectId(a);
    let readiness = null, integratedReview = null, coreBenchmarks = null;
    const executionErrors = [];
    try {
      if (!a.core || !a.evidence || !a.basis || !a.integrated) {
        throw new Error('Required existing services are missing. Expected v112, v125, v126 and v127 APIs; no replacement fallback was attempted.');
      }
      if (!projectId) throw new Error('No active Project ID. Select/register the project, then run EIVOS again.');

      // Read the latest stored core sanity benchmark only. Do not invoke runCoreBenchmarks here
      // because the existing v125 API writes a benchmark record and audit entry.
      coreBenchmarks = safeStatus(a.core,'getStatus')?.lastBenchmarks || null;
      try { readiness = await a.basis.runReadiness(); }
      catch (error) { executionErrors.push({module:'v127 multi-discipline readiness',status:'ERROR',detail:String(error?.message||error)}); }
      try { integratedReview = await a.integrated.runIntegratedReview(); }
      catch (error) { executionErrors.push({module:'v112 integrated engineering QA',status:'ERROR',detail:String(error?.message||error)}); }

      const bundle = await collectBundle();
      const dirtyDuringRun = state.dirty || bundle.dirtyDuringCollection;
      const report = buildDossier({
        ...bundle, readiness, integratedReview, coreBenchmarks,
        dirty:dirtyDuringRun, executionErrors:executionErrors.length + (!readiness ? 1 : 0) + (!integratedReview ? 1 : 0),
        integrationStatus:{...(bundle.integrationStatus || {}), stale:!!bundle.integrationStatus?.stale || !!dirtyDuringRun}
      });
      if (executionErrors.length) report.executionLog = [...report.executionLog, ...executionErrors];
      report.qualityGates = {
        v125ProjectBasis:bundle.projectBasis?.validation?.status || bundle.projectBasis?.status || 'NOT SET',
        v125CoreBenchmarks:coreBenchmarks?.status || 'NOT RUN',
        v127DisciplinePreflight:readiness ? 'COMPLETED' : 'NOT COMPLETED',
        v112IntegratedReview:integratedReview?.status || 'NOT COMPLETED',
        evidenceConflictCount:bundle.evidenceConflicts.length,
        staleDependencyCount:(bundle.dependencies?.nodes || []).length,
        independentProfessionalApproval:'NOT PROVIDED BY EIVOS'
      };
      const jsonForHash = stableStringify(report);
      const reportHash = await sha256(jsonForHash);
      report.integrity = {algorithm:reportHash ? 'SHA-256' : 'UNAVAILABLE',reportHash,fallbackFingerprint:fingerprint(jsonForHash),note:'Hash identifies this exported dossier content; it does not verify source document authenticity or engineering correctness.'};
      state.lastReport = report;
      state.lastInputFingerprint = bundle.inputFingerprint;
      state.dirty = !!dirtyDuringRun;
      state.lastRunAt = isoNow();
      state.lastMessage = `Dossier built · ${report.releaseAssessment.status} · ${readiness?.rows?.length || 0} disciplines checked.`;
      renderReport(report);
      return clone(report);
    } catch (error) {
      state.lastError = String(error?.message || error);
      state.lastMessage = 'EIVOS could not complete the dossier: ' + state.lastError;
      renderStatus();
      throw error;
    } finally {
      state.running = false;
      renderStatus();
    }
  }

  async function buildCurrentDossier() {
    if (!state.lastReport) throw new Error('Run the full EIVOS review before exporting a dossier.');
    const live = currentFingerprint();
    const report = clone(state.lastReport);
    const stale = state.dirty || (state.lastInputFingerprint && live !== state.lastInputFingerprint) || !!report.dependencyAndRevision?.stale;
    report.dependencyAndRevision = {...(report.dependencyAndRevision || {}), stale:!!stale, checkedAt:isoNow()};
    if (stale) {
      report.releaseAssessment = {status:'STALE_RECALCULATION_OR_REVIEW_REQUIRED',release:'NOT_FOR_CONSTRUCTION',reason:'Inputs or dependencies changed after this dossier was built.'};
      report.metadata = {...report.metadata, exportedAsStale:true};
    }
    return report;
  }

  function htmlReport(report) {
    const r = report || {};
    const rows = r.inputPreflight?.domains || [];
    const summary = r.executiveSummary || {};
    const findings = (r.executionLog || []).map(x=>`<tr><td>${esc(x.module)}</td><td>${esc(x.status)}</td><td>${esc(x.detail||'')}</td></tr>`).join('');
    const domains = rows.map(x=>`<tr><td>${esc(x.label)}</td><td>${esc(x.inputStatus)}</td><td>${x.inputMissing}</td><td>${x.inputErrors}</td><td>${x.evidenceMissing}</td><td>${x.evidenceErrors}</td><td>${x.provisional}</td><td>${x.conflicts}</td></tr>`).join('');
    const caps = (r.capabilityBoundaries || []).map(x=>`<li><b>${esc(x.discipline)} · ${esc(x.status)}</b><br>${esc(x.detail)}</li>`).join('');
    const recs = (r.recommendations || []).map(x=>`<li><b>${esc(x.priority)}</b> ${esc(x.action)}</li>`).join('');
    const limits = (r.limitations || []).map(x=>`<li>${esc(x)}</li>`).join('');
    const table = (items, cols, empty) => {
      const data = Array.isArray(items) ? items : [];
      if (!data.length) return `<p class="small">${esc(empty || 'No records available.')}</p>`;
      return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${data.slice(0,250).map(item=>`<tr>${cols.map(c=>`<td>${esc(typeof c.value==='function'?c.value(item):item?.[c.key] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    };
    const kv = obj => `<table><tbody>${Object.entries(obj || {}).map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(typeof v==='object' ? JSON.stringify(v) : v)}</td></tr>`).join('')}</tbody></table>`;
    const jsonAppendix = esc(JSON.stringify(r,null,2));
    const solver = r.calculationAndAnalysis?.solverRuntime || {};
    const jobs = (solver.jobs || []).map(j=>({id:j.id,engineId:j.engineId,status:j.status,result:j.result,assumptions:j.assumptions,limitations:j.limitations}));
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX EIVOS Engineering Dossier</title><style>body{font:14px/1.55 system-ui,Arial,sans-serif;color:#172033;margin:28px auto;padding:0 18px;max-width:1280px}h1,h2,h3{color:#102d53}h1{font-size:25px}h2{font-size:18px;border-bottom:1px solid #cbd5e1;padding-bottom:6px;margin-top:28px}h3{font-size:14px}.meta{color:#526174}.status{display:inline-block;border:1px solid #64748b;border-radius:6px;padding:6px 10px;font-weight:700}.warn{background:#fff7db;padding:12px;border-left:4px solid #bd8514}.small{font-size:12px;color:#64748b}.table-wrap{max-width:100%;overflow:auto}table{border-collapse:collapse;width:100%;margin:12px 0;font-size:12px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#e9f0f8}li{margin:7px 0}.metric-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}.metric{border:1px solid #cbd5e1;border-radius:8px;padding:10px}.metric b{display:block;font-size:17px;color:#102d53}.metric small{color:#64748b}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6f9;padding:12px;max-height:none;font-size:11px}details{margin:18px 0;border:1px solid #cbd5e1;border-radius:8px;padding:10px}summary{font-weight:700;cursor:pointer}.tag{font-size:11px;color:#526174}</style></head><body>
      <h1>TERRAVEX · ENGINEERING INTELLIGENCE &amp; VERIFIED OUTPUT SYSTEM</h1>
      <p class="meta">${esc(r.schema)} · v${esc(r.version)} · Generated ${esc(r.generatedAt)} · Project ${esc(r.metadata?.projectId)}</p>
      <p class="status">${esc(r.releaseAssessment?.status)} · ${esc(r.releaseAssessment?.release)}</p>
      <p class="warn">${esc(r.releaseAssessment?.reason)}<br><b>This dossier is engineering decision support, not a construction approval or professional design certificate.</b></p>
      <h2>01 / Executive Summary</h2><div class="metric-grid">
      ${Object.entries({Disciplines:summary.disciplineCount,'Input gaps':summary.inputMissing,'Input errors':summary.inputErrors,'Evidence gaps':summary.evidenceMissing,'Evidence errors':summary.evidenceErrors,'Provisional records':summary.provisionalEvidence,'Evidence conflicts':summary.evidenceConflicts,'Analysis runs':summary.recordedAnalysisRuns,'Solver jobs':summary.solverJobs,'Stale dependencies':summary.staleDependencyCount}).map(([k,v])=>`<div class="metric"><small>${esc(k)}</small><b>${esc(v ?? 'NOT REPORTED')}</b></div>`).join('')}</div>${kv({Project:summary.projectName,'Project ID':summary.projectId,'Jurisdiction':summary.jurisdiction,'Governing code':summary.governingCode,'Unit system':summary.unitSystem,'Project basis validation':r.projectBasis?.validation?.status || r.projectBasis?.status || 'NOT RECORDED','Core benchmark status':summary.coreBenchmarkStatus,'Integrated review status':summary.integratedReviewStatus})}
      <h2>02 / Project Design Basis</h2>${kv(r.projectBasis || {})}
      <h2>03 / Selected Source Registry Metadata</h2>${table(r.selectedReferenceMetadata,[{label:'Source ID',key:'id'},{label:'Title',key:'title'},{label:'Authority',key:'authority'},{label:'Edition',key:'edition'},{label:'Status',key:'status'}])}
      <h2>04 / Discipline Input &amp; Evidence Readiness</h2><div class="table-wrap"><table><thead><tr><th>Discipline</th><th>Input status</th><th>Input gaps</th><th>Input errors</th><th>Evidence gaps</th><th>Evidence errors</th><th>Provisional</th><th>Conflicts</th></tr></thead><tbody>${domains || '<tr><td colspan="8">No readiness rows available.</td></tr>'}</tbody></table></div>
      <h2>05 / Material Records</h2>${table(r.materialRecords,[{label:'ID',key:'id'},{label:'Material',key:'materialType'},{label:'Grade',key:'grade'},{label:'Parameter',key:'parameter'},{label:'Value',key:'value'},{label:'Unit',key:'unit'},{label:'Status',key:'status'}])}
      <h2>06 / Evidence Register &amp; Conflicts</h2>${table(r.evidence?.records,[{label:'Reference',key:'reference'},{label:'Title',key:'title'},{label:'Discipline',key:'discipline'},{label:'Evidence type',key:'evidenceType'},{label:'Provenance',key:'provenanceClass'},{label:'Review status',key:'engineerReviewStatus'}])}${table(r.evidence?.conflicts,[{label:'Parameter',key:'parameter'},{label:'Unit',key:'unit'},{label:'First record',value:x=>`${x.first?.reference||x.first?.id||''}: ${x.first?.value ?? ''}`},{label:'Second record',value:x=>`${x.second?.reference||x.second?.id||''}: ${x.second?.value ?? ''}`},{label:'Status',key:'status'}])}
      <h2>07 / Calculation &amp; Analysis Trace</h2><h3>Existing integrated verification</h3>${table(r.calculationAndAnalysis?.integratedEngineeringReview?.results,[{label:'Module',key:'module'},{label:'Status',key:'status'},{label:'Detail',key:'detail'}])}<h3>Integrated findings</h3>${table(r.calculationAndAnalysis?.integratedEngineeringReview?.findings,[{label:'ID',key:'id'},{label:'Module',key:'module'},{label:'Severity',key:'severity'},{label:'Status',key:'status'},{label:'Detail',value:x=>x.detail||x.message||x.description||''}])}<h3>Existing accuracy audit</h3>${kv(r.calculationAndAnalysis?.accuracyAudit || {status:'NOT AVAILABLE'})}<h3>Existing accuracy benchmarks</h3>${kv(r.calculationAndAnalysis?.accuracyBenchmarks || {status:'NOT AVAILABLE'})}<h3>Core utility benchmark</h3>${kv(r.calculationAndAnalysis?.coreUtilityBenchmarks || {status:'NOT RUN / NO STORED RESULT'})}<h3>Recorded analysis runs</h3>${table(r.calculationAndAnalysis?.analysisRunRegister,[{label:'Run ID',key:'id'},{label:'Solver',key:'solverId'},{label:'Status',key:'status'},{label:'Created',key:'createdAt'}])}<h3>Solver runtime status</h3>${kv({version:solver.version,workerReady:solver.workerReady,workerError:solver.workerError,remoteConnected:solver.remoteConnected,stale:solver.stale})}<h3>Solver registry</h3>${table(solver.registry,[{label:'Engine',key:'id'},{label:'State',key:'state'},{label:'Connection / status',key:'status'}])}<h3>Solver jobs</h3>${table(jobs,[{label:'Job ID',key:'id'},{label:'Engine',key:'engineId'},{label:'Status',key:'status'},{label:'Result',value:x=>JSON.stringify(x.result||{})},{label:'Assumptions',value:x=>(x.assumptions||[]).join('; ')},{label:'Limitations',value:x=>(x.limitations||[]).join('; ')}])}
      <h2>08 / Assumptions &amp; Uncertainty Register</h2>${kv({status:r.assumptionsAndUncertainty?.status || 'NOT REPORTED'})}<h3>Project basis warnings</h3><ul>${(r.assumptionsAndUncertainty?.projectBasisWarnings || []).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Discipline input warnings</h3>${table(r.assumptionsAndUncertainty?.disciplineWarnings,[{label:'Discipline',key:'discipline'},{label:'Warning',key:'note'}])}<h3>Solver assumptions</h3>${table(r.assumptionsAndUncertainty?.solverAssumptions,[{label:'Job',key:'jobId'},{label:'Assumption',key:'note'}])}<h3>Solver limitations</h3>${table(r.assumptionsAndUncertainty?.solverLimitations,[{label:'Job',key:'jobId'},{label:'Limitation',key:'note'}])}
      <h2>09 / Model &amp; Discipline Snapshots</h2>${kv(r.modelAndDisciplineSnapshots || {})}
      <h2>10 / Dependency &amp; Revision Status</h2>${kv(r.dependencyAndRevision || {})}
      <h2>11 / Quality Gates</h2>${kv(r.qualityGates || {})}
      <h2>12 / Integrated Execution Log</h2><div class="table-wrap"><table><thead><tr><th>Module</th><th>Status</th><th>Detail</th></tr></thead><tbody>${findings || '<tr><td colspan="3">No execution result supplied.</td></tr>'}</tbody></table></div>
      <h2>13 / Capability Boundaries &amp; HOLD Items</h2><ul>${caps}</ul>
      <h2>14 / Recommended Next Actions</h2><ul>${recs}</ul>
      <h2>15 / Audit Trail</h2>${table(r.auditTrail,[{label:'Time',key:'at'},{label:'Action',key:'action'},{label:'Actor',key:'actor'},{label:'Detail',key:'detail'}])}
      <h2>16 / Limitations &amp; Release Boundary</h2><ul>${limits}</ul><p class="small">Report hash identifies the dossier content only. It does not authenticate source documents, professional credentials or engineering correctness.</p>
      <details><summary>Full structured JSON appendix (${esc(r.schema)})</summary><pre>${jsonAppendix}</pre></details>
      <p class="tag">TERRAVEX EIVOS v${esc(r.version)} · LOCAL PROJECT DOSSIER · NOT FOR CONSTRUCTION</p></body></html>`;
  }

  function download(name, content, type) {
    if (!root?.document || !root.Blob || !root.URL?.createObjectURL) return false;
    const blob = new root.Blob([content], {type:type || 'application/json;charset=utf-8'});
    const url = root.URL.createObjectURL(blob);
    const a = root.document.createElement('a'); a.href=url; a.download=name; a.style.display='none';
    root.document.body.appendChild(a); a.click(); a.remove();
    root.setTimeout(()=>root.URL.revokeObjectURL(url),5000);
    return true;
  }

  async function exportReport(format='json') {
    const report = await buildCurrentDossier();
    if (format === 'html') {
      const content = htmlReport(report);
      const ok = download('TERRAVEX-EIVOS-ENGINEERING-DOSSIER-v130.html', content, 'text/html;charset=utf-8');
      return {downloaded:ok, report};
    }
    const content = JSON.stringify(report,null,2);
    const ok = download('TERRAVEX-EIVOS-ENGINEERING-DOSSIER-v130.json', content, 'application/json;charset=utf-8');
    return {downloaded:ok, report};
  }

  async function runAvailableLocalSolver() {
    const a = apis();
    if (!a.integrated?.runSolverWorkflow) throw new Error('Existing v112 solver workflow is unavailable.');
    // Explicitly user-triggered. No solver is started automatically by page load or report generation.
    const result = await a.integrated.runSolverWorkflow();
    state.dirty = true;
    state.lastMessage = result ? 'Existing local solver workflow returned. Rebuild the EIVOS dossier to capture the new run.' : 'Existing local solver workflow did not return a result.';
    renderStatus();
    return result;
  }

  function metric(label,value,note) {
    return `<article class="tvx-eivos-metric"><span>${esc(label)}</span><b>${esc(value)}</b><small>${esc(note||'')}</small></article>`;
  }

  function renderReport(report) {
    const host = $(HOST_ID); if (!host || !report) return;
    const s = report.executiveSummary || {};
    const readiness = report.inputPreflight?.domains || [];
    const domainRows = readiness.map(d=>`<tr><th>${esc(d.label)}</th><td>${esc(d.inputStatus)}</td><td>${d.inputMissing}</td><td>${d.inputErrors}</td><td>${d.evidenceMissing}</td><td>${d.evidenceErrors}</td><td>${d.provisional}</td><td>${d.conflicts}</td></tr>`).join('');
    const capabilityRows = (report.capabilityBoundaries || []).map(c=>`<li><b>${esc(c.discipline)} · ${esc(c.status)}</b><span>${esc(c.detail)}</span></li>`).join('');
    const recommendationRows = (report.recommendations || []).map(r=>`<li><b>${esc(r.priority)}</b> ${esc(r.action)}</li>`).join('');
    const jsonButton = $('tvxEivosJson'); if (jsonButton) jsonButton.disabled = false;
    const htmlButton = $('tvxEivosHtml'); if (htmlButton) htmlButton.disabled = false;
    const metrics = $('tvxEivosMetrics');
    if (metrics) metrics.innerHTML = [
      metric('RELEASE ASSESSMENT',report.releaseAssessment?.status || 'UNKNOWN','Never auto-approves construction'),
      metric('DISCIPLINES CHECKED',readiness.length,'Existing v127 preflight'),
      metric('INPUT / EVIDENCE GAPS',Number(s.inputMissing||0)+Number(s.evidenceMissing||0),'Missing required records'),
      metric('PREFLIGHT ERRORS',Number(s.inputErrors||0)+Number(s.evidenceErrors||0),'Errors reported by existing readiness APIs'),
      metric('CONFLICTS / STALE',Number(s.evidenceConflicts||0)+' / '+Number(s.staleDependencyCount||0),'Evidence conflicts / stale dependencies')
    ].join('');
    const release = $('tvxEivosRelease');
    if (release) release.textContent = `${report.releaseAssessment?.status || 'UNKNOWN'} · ${report.releaseAssessment?.reason || ''}`;
    const table = $('tvxEivosDomainRows'); if (table) table.innerHTML = domainRows || '<tr><td colspan="8">No readiness rows available.</td></tr>';
    const caps = $('tvxEivosCapabilities'); if (caps) caps.innerHTML = capabilityRows || '<li>No capability register available.</li>';
    const recs = $('tvxEivosRecommendations'); if (recs) recs.innerHTML = recommendationRows || '<li>No recommendations returned.</li>';
    const quality = $('tvxEivosQualityGates');
    if (quality) quality.innerHTML = Object.entries(report.qualityGates || {}).map(([k,v])=>`<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join('');
    state.lastMessage = `Dossier ready · ${report.releaseAssessment?.status || 'UNKNOWN'} · ${readiness.length} discipline preflights.`;
    renderStatus();
  }

  function renderStatus() {
    const host = $('tvxEivosStatus');
    if (host) {
      host.textContent = state.running ? 'RUNNING NON-DESTRUCTIVE REVIEW…' : state.lastMessage;
      host.dataset.state = state.running ? 'running' : state.lastError ? 'error' : state.lastReport && !state.dirty ? 'ready' : 'pending';
    }
    const stale = $('tvxEivosStale');
    if (stale) stale.textContent = state.dirty ? 'INPUTS MAY HAVE CHANGED · REBUILD DOSSIER' : 'CURRENT DOSSIER';
    ['tvxEivosRun','tvxEivosSolver'].forEach(id=>{const b=$(id);if(b)b.disabled=state.running;});
  }

  function markDirty(reason) {
    state.dirty = true;
    if (state.lastReport) state.lastMessage = 'Existing dossier marked stale: ' + (reason || 'project input changed');
    renderStatus();
  }

  function onProjectInput(event) {
    const el = event.target;
    if (!el || !el.matches?.('input,select,textarea')) return;
    if (el.type === 'file' || el.type === 'password' || el.closest?.('#'+HOST_ID+' , #tvxV125BasisForm, #tvxV126Form, #tvxV127BenchmarkForm')) return;
    const scope = el.closest?.('#page-engineering,#page-engworkspace,#page-aecworkbench,#page-tabges,#page-designhub,#page-mepfire,#page-bimcoord,#page-qs,#page-siteops,#page-qaqc,#page-handover');
    if (!scope) return;
    if (state.dirtyTimer) root.clearTimeout(state.dirtyTimer);
    state.dirtyTimer = root.setTimeout(()=>markDirty('form input changed'),250);
  }

  function panelMarkup() {
    return `<section id="${HOST_ID}" class="tvx-eivos-panel" aria-label="Engineering Intelligence and Verified Output System">
      <div class="tvx-eivos-head"><div><div class="tvx-eivos-kicker">ADDITIVE BACKGROUND INTELLIGENCE / EXISTING ENGINE ENGINES PRESERVED</div><h3>TERRAVEX ENGINEERING INTELLIGENCE &amp; VERIFIED OUTPUT SYSTEM</h3><p>One detailed, traceable dossier from existing project basis, evidence, preflight, solver runs, benchmarks, audit records and capability boundaries.</p></div><span class="tvx-eivos-version">v130</span></div>
      <div class="tvx-eivos-policy"><b>NON-DESTRUCTIVE MODE</b><span>No existing calculation module is replaced. The dossier reads existing records and runs the existing preflight/QA APIs. It does not modify design inputs or solver algorithms. Core sanity benchmarks and local solver workflows remain separate explicit actions.</span></div>
      <div class="tvx-eivos-actions"><button type="button" id="tvxEivosRun" class="tvx-eivos-primary">RUN FULL ENGINEERING OUTPUT REVIEW</button><button type="button" id="tvxEivosSolver">RUN EXISTING ELIGIBLE LOCAL SOLVER WORKFLOW</button><button type="button" id="tvxEivosJson" disabled>EXPORT DETAILED JSON DOSSIER</button><button type="button" id="tvxEivosHtml" disabled>EXPORT SUMMARY HTML REPORT</button><span id="tvxEivosStatus" aria-live="polite" data-state="pending">Not yet run.</span></div>
      <div id="tvxEivosStale" class="tvx-eivos-stale">NO CURRENT DOSSIER</div>
      <div id="tvxEivosMetrics" class="tvx-eivos-metrics">${metric('RELEASE ASSESSMENT','NOT RUN','No approval implied')}${metric('DISCIPLINES CHECKED','0','Run full review')}${metric('INPUT / EVIDENCE GAPS','—','Awaiting preflight')}${metric('CONFLICTS / STALE','—','Awaiting review')}</div>
      <details class="tvx-eivos-details"><summary>01 / MULTI-DISCIPLINE INPUT &amp; EVIDENCE READINESS</summary><div class="tvx-eivos-table-wrap"><table><thead><tr><th>Discipline</th><th>Input status</th><th>Input gaps</th><th>Input errors</th><th>Evidence gaps</th><th>Evidence errors</th><th>Provisional</th><th>Conflicts</th></tr></thead><tbody id="tvxEivosDomainRows"><tr><td colspan="8">Run the review to populate the readiness matrix.</td></tr></tbody></table></div></details>
      <details class="tvx-eivos-details"><summary>02 / ENGINEERING CAPABILITY BOUNDARIES &amp; HOLD ITEMS</summary><ul id="tvxEivosCapabilities" class="tvx-eivos-list"><li>Baseline capability limitations are reported after review.</li></ul></details>
      <details class="tvx-eivos-details"><summary>03 / QUALITY GATES &amp; RELEASE CONDITIONS</summary><ul id="tvxEivosQualityGates" class="tvx-eivos-list"><li>Run the review to see each quality gate.</li></ul></details>
      <details class="tvx-eivos-details"><summary>04 / RECOMMENDED NEXT ACTIONS</summary><ul id="tvxEivosRecommendations" class="tvx-eivos-list"><li>Run the review to generate project-specific actions.</li></ul></details>
      <div class="tvx-eivos-footer">LOCAL PROJECT DOSSIER · SOURCE METADATA IS NOT FILE AUTHENTICATION · ENGINEERING REVIEW REQUIRED · NOT FOR CONSTRUCTION</div>
    </section>`;
  }

  function mount(env=root) {
    if (state.mounted || !env?.document) return false;
    const page = env.document.getElementById('page-engineering');
    if (!page) return false;
    if ($(HOST_ID)) { state.mounted = true; return true; }
    const holder = env.document.createElement('div'); holder.innerHTML = panelMarkup();
    const panel = holder.firstElementChild;
    const anchor = env.document.getElementById('tvxV127ReadinessDashboard') || env.document.getElementById('tvxEngineeringIntelligenceCoreV112') || env.document.getElementById('tvxUniversalEngineeringCoreV125');
    if (anchor) anchor.insertAdjacentElement('afterend',panel); else page.appendChild(panel);
    state.mounted = true;
    panel.querySelector('#tvxEivosRun')?.addEventListener('click',()=>runFullReview().catch(err=>{state.lastError=String(err.message||err);state.lastMessage=state.lastError;renderStatus();}));
    panel.querySelector('#tvxEivosSolver')?.addEventListener('click',async()=>{try{const b=$('tvxEivosSolver');if(b)b.disabled=true;await runAvailableLocalSolver();}catch(err){state.lastError=String(err.message||err);state.lastMessage=state.lastError;}finally{renderStatus();}});
    panel.querySelector('#tvxEivosJson')?.addEventListener('click',()=>exportReport('json').catch(err=>{state.lastError=String(err.message||err);renderStatus();}));
    panel.querySelector('#tvxEivosHtml')?.addEventListener('click',()=>exportReport('html').catch(err=>{state.lastError=String(err.message||err);renderStatus();}));
    env.document.addEventListener('input',onProjectInput,true);
    env.document.addEventListener('change',onProjectInput,true);
    ['terravex:project-context-changed','terravex:project-evidence-updated','terravex:engineering-core-v125-updated','terravex:engineering-model-updated','terravex:engineering-analysis-completed','tvx:engineering-verification-updated'].forEach(name=>env.addEventListener(name,()=>markDirty(name)));
    return true;
  }

  function getStatus() {
    return {version:VERSION,mounted:state.mounted,running:state.running,dirty:state.dirty,lastRunAt:state.lastRunAt,lastMessage:state.lastMessage,lastError:state.lastError,hasReport:!!state.lastReport,projectId:activeProjectId()};
  }

  return {
    version:VERSION, mount, getStatus, runFullReview, runAvailableLocalSolver,
    buildCurrentDossier, exportReport, buildDossier, summarizeReadiness, deriveReleaseState,
    fingerprint, stableStringify, htmlReport, capabilityLimits:()=>clone(CAPABILITY_LIMITS), dependencyStatusIsStale
  };
});
