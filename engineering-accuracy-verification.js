/* TERRAVEX APEX · Engineering Accuracy & Verification Layer v84
 * Additive, read-only verification module. Existing calculation/design APIs are not replaced.
 * Benchmarks exercise the shipped v71 solver worker against independent closed-form reference values.
 */
(() => {
  'use strict';
  if (window.TERRAVEX_ENGINEERING_ACCURACY?.version === 'v84.1') return;

  const VERSION = 'v84.1';
  const $ = id => document.getElementById(id);
  const finite = x => x !== null && x !== undefined && x !== '' && Number.isFinite(Number(x));
  const num = x => finite(x) ? Number(x) : null;
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const clone = x => { try { return JSON.parse(JSON.stringify(x)); } catch (_) { return null; } };
  const state = { audit: null, benchmarks: null, runningAudit: false, runningBenchmarks: false, stale: false, initialized: false };

  function stableInputSnapshot() {
    const root = $('page-engineering');
    const mansion = $('tvxMansionStudio');
    const fields = node => node ? Array.from(node.querySelectorAll('input[id],select[id],textarea[id]')).map(el => ({
      id: el.id,
      value: el.type === 'checkbox' ? !!el.checked : String(el.value ?? ''),
      type: el.type || el.tagName
    })) : [];
    const model = window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.() || null;
    const mansionReport = window.TERRAVEX_MANSION_STUDIO?.getReport?.() || null;
    const selection = window.TERRAVEX_MANSION_STUDIO?.getSelection?.() || null;
    return {
      engineeringInputs: fields(root),
      mansionInputs: fields(mansion),
      model: model ? {
        shape:model.shape, dimA:model.dimA, dimB:model.dimB, plotArea:model.plotArea,
        coverage:model.coverage, footprint:model.footprint, floors:model.floors,
        floorHeight:model.floorHeight, height:model.height, gfa:model.gfa, far:model.far,
        autoSource:model.autoAssumptions?.source || null
      } : null,
      selection: selection ? { presetId:selection.presetId, selectedShape:selection.selectedShape, storeys:selection.storeys, configurationFingerprint:selection.configurationFingerprint } : null,
      mansionFresh: mansionReport?.analysisFreshAgainstCurrentInputs ?? null,
      siteAssessmentAt: window.TERRAVEX_SITE_ASSESSMENT?.getReportData?.()?.generatedAt || null
    };
  }
  function fingerprint(value) {
    const s = JSON.stringify(value);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function polygonArea(points) {
    if (!Array.isArray(points) || points.length < 3) return null;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if (!Array.isArray(a) || !Array.isArray(b) || !finite(a[0]) || !finite(a[1]) || !finite(b[0]) || !finite(b[1])) return null;
      sum += Number(a[0]) * Number(b[1]) - Number(b[0]) * Number(a[1]);
    }
    return Math.abs(sum) / 2;
  }
  function row(label, status, detail, level = 'info') { return { label, status, detail, level }; }
  function checkEqual(label, actual, expected, tolerance, detail) {
    if (!finite(actual) || !finite(expected)) return row(label, 'NOT AVAILABLE', detail || 'Required value is missing or non-finite.', 'warn');
    const delta = Math.abs(Number(actual) - Number(expected));
    const allowed = Math.max(tolerance || 1e-8, Math.abs(Number(expected)) * 1e-8);
    return delta <= allowed
      ? row(label, 'PASS', `${Number(actual).toPrecision(8)} matches independent arithmetic within ±${allowed.toExponential(2)}.`, 'good')
      : row(label, 'REVIEW', `Actual ${actual}; expected ${expected}; absolute difference ${delta}.`, 'bad');
  }

  function auditProjectEnvelope() {
    const api = window.TERRAVEX_ENGINEERING_STUDIO;
    const m = api?.getLatest?.() || null;
    if (!m) return { status: 'NOT RUN', rows: [row('Section 01 project model', 'NOT RUN', 'Calculate the existing Engineering Studio project first.', 'warn')], metrics: null, assumptions: ['No current Section 01 calculation was available.'] };
    const rows = [];
    const required = ['plotArea','footprint','gfa','floors','floorHeight','height','coverage','far'];
    const missing = required.filter(k => !finite(m[k]));
    rows.push(row('Required model values', missing.length ? 'REVIEW' : 'PASS', missing.length ? `Missing/non-finite: ${missing.join(', ')}.` : 'All eight envelope values are finite.', missing.length ? 'bad' : 'good'));
    if (!missing.length) {
      rows.push(checkEqual('Footprint arithmetic', m.footprint, m.plotArea * m.coverage / 100, 1e-7, 'Footprint = plot area × coverage / 100.'));
      rows.push(checkEqual('Gross floor area arithmetic', m.gfa, m.footprint * m.floors, 1e-6, 'GFA = footprint × storeys; does not deduct voids, cores or non-typical floors.'));
      rows.push(checkEqual('Concept height arithmetic', m.height, m.floors * m.floorHeight, 1e-7, 'Height = storeys × floor-to-floor height; parapet/plant levels may be excluded.'));
      rows.push(checkEqual('FAR arithmetic', m.far, m.gfa / m.plotArea, 1e-8, 'FAR = gross floor area / plot area.'));
      rows.push(row('Parameter ranges', m.plotArea > 0 && m.footprint > 0 && m.footprint <= m.plotArea * 1.000001 && m.floors >= 1 && Number.isInteger(m.floors) && m.floorHeight >= 2 && m.floorHeight <= 8 && m.coverage >= 1 && m.coverage <= 100 ? 'PASS' : 'REVIEW', 'Checks positive area, footprint not greater than plot, integer storeys and Section 01 accepted floor-height/coverage range.', m.plotArea > 0 && m.footprint > 0 && m.footprint <= m.plotArea * 1.000001 && m.floors >= 1 && Number.isInteger(m.floors) && m.floorHeight >= 2 && m.floorHeight <= 8 && m.coverage >= 1 && m.coverage <= 100 ? 'good' : 'bad'));
    }
    const pArea = polygonArea(m.sitePoints);
    if (finite(pArea) && finite(m.plotArea)) {
      const relative = Math.abs(pArea - m.plotArea) / Math.max(Math.abs(m.plotArea), 1e-12);
      const allowed = String(m.shape).toLowerCase() === 'circle' ? 0.001 : 1e-7;
      rows.push(row('Site polygon / reported area', relative <= allowed ? 'PASS' : 'REVIEW', `Shoelace polygon area ${pArea.toFixed(6)} m² versus reported ${Number(m.plotArea).toFixed(6)} m²; relative difference ${(relative * 100).toFixed(5)}%. ${m.shape === 'circle' ? 'Circular polygon uses a 96-vertex approximation.' : ''}`, relative <= allowed ? 'good' : 'bad'));
    } else rows.push(row('Site polygon / reported area', 'NOT AVAILABLE', 'No valid site polygon was returned by the current model.', 'warn'));
    const source = String(m.autoAssumptions?.source || 'SOURCE NOT RECORDED');
    const userEntered = source.toUpperCase().startsWith('USER-ENTERED');
    rows.push(row('Input provenance', userEntered ? 'USER-ENTERED · NOT SURVEY VERIFIED' : 'AUTO-ASSUMED / HEURISTIC', userEntered ? 'Section 01 marks dimensions as user-entered; cadastral/survey verification is still outstanding.' : 'Current envelope uses Terravex typology/geometry assumptions. It is not a site survey or authority-approved geometry.', 'warn'));
    let layout = null;
    try { layout = api.getFloorPlanArrangementSummary?.(m) || null; } catch (_) {}
    if (layout) rows.push(row('Floor-plan arrangement', (layout.warnings || []).length ? 'OPEN ITEMS' : 'SCHEMATIC', `${layout.label || layout.effectivePattern || 'Layout'} · ${layout.zoneCount || 0} schematic zones · ${(layout.warnings || []).length} warning(s). Zone geometry is not a room fit / egress / construction plan.`, 'warn'));
    const active = window.TERRAVEX_ACTIVE_CATALOG_DESIGN || null;
    rows.push(row('Selected catalogue design', active ? 'SCHEMATIC COMPOSITION' : 'NO CATALOGUE SELECTION', active ? `${active.name || active.id || 'Selected design'} is a coordinated concept overlay; not FEM, member design or clash-certified BIM.` : 'Section 01 envelope can still be checked without a catalogue design.', active ? 'warn' : 'info'));
    const report = window.TERRAVEX_MANSION_STUDIO?.getReport?.() || null;
    if (report) {
      const mc = report.modelConsistency || {};
      rows.push(row('Mansion design configuration', mc.configurationMatches ? 'PASS' : 'REVIEW', `Shape match: ${!!mc.shapeMatches}; storey match: ${!!mc.storeyMatches}; floor count match: ${!!mc.floorCountMatches}; previous pipeline freshness: ${report.analysisFreshAgainstCurrentInputs ? 'CURRENT' : 'STALE / NOT RUN'}.`, mc.configurationMatches ? 'good' : 'warn'));
      const code = report.codeBasis || {};
      rows.push(row('Code basis declaration', code.structural?.label || code.editionEntered || 'NOT DECLARED', `Jurisdiction: ${code.jurisdiction || 'not supplied'}; authority: ${code.authority || 'not supplied'}. Selected code profile does not execute clause-by-clause code compliance.`, 'warn'));
    } else rows.push(row('Mansion design configuration', 'NOT RUN', 'No current design workbench report is available.', 'warn'));
    const failed = rows.some(x => x.level === 'bad');
    const open = rows.some(x => x.level === 'warn');
    return {
      status: failed ? 'REVIEW REQUIRED' : open ? 'CHECKS PASSED · OPEN ITEMS' : 'CHECKS PASSED',
      rows,
      metrics: { plotAreaM2:num(m.plotArea), footprintM2:num(m.footprint), gfaM2:num(m.gfa), floors:num(m.floors), heightM:num(m.height), far:num(m.far), geometry:m.shape || null, inputSource:source },
      assumptions: [
        'Arithmetic verification re-computes the current Section 01 reported envelope; it does not validate legal parcel dimensions or architectural usability.',
        'The conceptual plan repeats a representative floor arrangement; room-by-room fit, egress, structure and MEP remain outside this check.',
        'Catalogue models are schematic overlays, not construction-ready BIM or structural analysis.'
      ]
    };
  }

  function collectBackgroundAudit() {
    let sa = null, civilState = null, context = null;
    try { sa = window.TERRAVEX_SITE_ASSESSMENT?.getReportData?.() || null; } catch (_) {}
    try { civilState = window.TERRAVEX_CIVIL_ENGINEERING?.getState?.() || null; } catch (_) {}
    try { context = window.TERRAVEX_ENGINEERING_STUDIO?.getSatelliteContext?.() || null; } catch (_) {}
    const rows = [];
    if (sa) {
      const status = sa.status || 'PRELIMINARY';
      rows.push(row('Location-based Site Assessment', status, `Generated ${sa.generatedAt || 'time not supplied'}; coordinates are optional user-authorized context, not survey control.`, 'info'));
      const terrain = sa.terrain || {};
      rows.push(row('Regional terrain / DEM', terrain.status || 'UNAVAILABLE', terrain.status === 'AVAILABLE' ? `Centre elevation ${finite(terrain.centerElevationM) ? Number(terrain.centerElevationM).toFixed(2) + ' m' : '—'}; approximate slope ${finite(terrain.approximateSlopePercent) ? Number(terrain.approximateSlopePercent).toFixed(2) + '%' : '—'}; ${terrain.source || 'source not recorded'}.` : (terrain.error || 'No terrain response.'), terrain.status === 'AVAILABLE' ? 'info' : 'warn'));
      const soil = sa.soilContext || {};
      rows.push(row('Soil moisture / rainfall context', soil.status || 'UNAVAILABLE', soil.status === 'AVAILABLE' ? `${soil.model || soil.source || 'Regional reanalysis'}; period ${soil.periodStart || '—'} to ${soil.periodEnd || '—'}. Modelled moisture is not a geotechnical soil test.` : (soil.error || 'No modelled soil context.'), soil.status === 'AVAILABLE' ? 'info' : 'warn'));
      rows.push(row('Geotechnical Soil Test', sa.soilEngineeringTests?.status || 'NOT SUPPLIED', 'Borehole, SPT/CPT, grain-size, Atterberg, consolidation and shear/laboratory evidence must come from actual field/laboratory records. Remote sensing cannot replace them.', 'warn'));
      rows.push(row('Surface water level', sa.surfaceWaterLevel?.status || 'NOT MEASURED', 'GloFAS discharge in m³/s is not a gauge water level in metres. A local gauge/datum is required.', 'warn'));
      rows.push(row('Groundwater depth', sa.groundwater?.status || 'NOT MEASURED', 'Requires borehole/piezometer/well observations and seasonal high-water readings.', 'warn'));
      rows.push(row('Geology', sa.geology?.status || 'NOT CONNECTED', 'A site-scale authoritative geological/geotechnical source is not connected in the current workflow.', 'warn'));
      for (const k of ['sentinel1','sentinel2']) {
        const item = sa.satelliteScenes?.[k] || {};
        rows.push(row(k.toUpperCase() + ' catalogue', item.status || 'UNAVAILABLE', `Scene catalogue metadata only; ${item.sceneCountReturned ?? 0} scene(s) returned. Image pixels are not classified by this workflow.`, item.status === 'AVAILABLE' ? 'info' : 'warn'));
      }
    } else {
      rows.push(row('Location-based Site Assessment', 'NOT RUN', 'The optional location-based report has not been generated. No location is requested by this verification module.', 'info'));
      rows.push(row('Geotechnical / groundwater evidence', 'NOT SUPPLIED', 'No borehole, groundwater, SPT/CPT or laboratory result is automatically inferred.', 'warn'));
    }
    const remote = civilState?.remote || null;
    rows.push(row('Civil Engineering remote context', remote ? 'AVAILABLE IN MEMORY' : (context ? 'AVAILABLE IN ENGINEERING STUDIO' : 'NOT CONNECTED'), remote || context ? 'Remote context is retained as observation/provenance only; it is not promoted to measured geotechnical or gauge data.' : 'No remote context object is currently available.', remote || context ? 'info' : 'warn'));
    const bearing = $('tvxFoundationQallow')?.value ?? '';
    rows.push(row('Entered allowable bearing pressure', bearing !== '' && finite(bearing) ? 'USER-ENTERED · SOURCE NOT VERIFIED' : 'NOT ENTERED', bearing !== '' && finite(bearing) ? `${bearing} kPa was supplied in the UI. The value is not treated as verified unless supported by an approved geotechnical report.` : 'A geotechnical report value is required before site-specific bearing screening.', 'warn'));
    const available = rows.filter(x => x.level === 'info').length;
    return {
      status: sa ? 'REMOTE CONTEXT FOUND · FIELD EVIDENCE OPEN' : 'BACKGROUND EVIDENCE INCOMPLETE',
      rows,
      metrics: { siteAssessment:!!sa, sourceCount:available, soilTestStatus:sa?.soilEngineeringTests?.status || 'NOT SUPPLIED', waterLevelStatus:sa?.surfaceWaterLevel?.status || 'NOT MEASURED', groundwaterStatus:sa?.groundwater?.status || 'NOT MEASURED' },
      sources: sa?.sources || null,
      generatedAt: sa?.generatedAt || null,
      assumptions: ['Remote DEM / ERA5 / GloFAS / Sentinel catalogue outputs are contextual observations with provider resolution, timestamp and limitations.', 'No SPT/CPT/laboratory soil property, measured surface-water stage, groundwater depth or allowable bearing capacity is inferred from imagery/reanalysis.']
    };
  }

  function collectFrameInput() {
    const api = window.TERRAVEX_MANSION_STUDIO;
    const latest = api?.getLatest?.();
    if (!latest || !api?.solveFrame) return { blocked:'No current Architecture Form model or representative 2D frame solver is available.' };
    if (Number(latest.levels) > 8) return { blocked:'The existing representative 2D frame solver is limited to 1–8 storeys. A full 3D structural solver is not installed.' };
    const ids = ['tvxMFrameBays','tvxMFrameSpan','tvxMFrameTrib','tvxMFrameBeamW','tvxMFrameBeamD','tvxMFrameColW','tvxMFrameColD','tvxMFrameE','tvxMFrameDead','tvxMFrameLive','tvxMFrameGammaG','tvxMFrameGammaQ'];
    const values = {};
    const missing = [];
    for (const id of ids) { const el = $(id); const v = el && el.value !== '' ? Number(el.value) : null; if (!Number.isFinite(v)) missing.push(id); else values[id] = v; }
    if (missing.length) return { blocked:'Required frame inputs are blank or invalid: ' + missing.join(', ') };
    const lateral = Array.from(document.querySelectorAll('[data-mansion-lateral]')).map(el => Number(el.value || 0));
    if (!lateral.length) return { blocked:'Story lateral-force rows are unavailable. Run explicit gravity-only mode or enter code-derived lateral actions.' };
    const gravityOnly = !!$('tvxMansionGravityOnly')?.checked;
    if (lateral.every(x => !Number.isFinite(x) || x === 0) && !gravityOnly) return { blocked:'All story lateral forces are zero. Select gravity-only explicitly; zero lateral action is not a stability assessment.' };
    return { input: {
      levels:Number(latest.levels), bays:values.tvxMFrameBays, span:values.tvxMFrameSpan,
      floorHeight:Number(latest.floorHeight), trib:values.tvxMFrameTrib,
      bw:values.tvxMFrameBeamW, bd:values.tvxMFrameBeamD, cw:values.tvxMFrameColW, cd:values.tvxMFrameColD,
      E:values.tvxMFrameE, dead:values.tvxMFrameDead, live:values.tvxMFrameLive,
      gammaG:values.tvxMFrameGammaG, gammaQ:values.tvxMFrameGammaQ,
      gammaH:finite($('tvxMFrameGammaH')?.value) ? Number($('tvxMFrameGammaH').value) : 1,
      density:finite($('tvxMFrameDensity')?.value) ? Number($('tvxMFrameDensity').value) : 24,
      lateral
    }, gravityOnly };
  }
  function auditStructuralScreen() {
    const api = window.TERRAVEX_MANSION_STUDIO;
    if (!api?.solveFrame) return { status:'BLOCKED', rows:[row('Representative 2D frame', 'BLOCKED', 'Existing structural form API is not available.', 'warn')], result:null };
    const data = collectFrameInput();
    if (data.blocked) {
      const previous = api.getReport?.()?.representativeFrame || null;
      return { status: previous ? 'PREVIOUS RESULT · NOT RE-RUN' : 'BLOCKED / NOT RUN', rows:[row('Representative 2D frame', previous ? 'PREVIOUS RESULT / FRESHNESS UNKNOWN' : 'BLOCKED', data.blocked, 'warn')], result:previous ? clone(previous) : null, limitations:['2D plane frame only; not a complete 3D building model.'] };
    }
    try {
      const r = api.solveFrame(data.input);
      const checks = [];
      const finiteCore = ['maxHorizontalDisplacementM','maxInterstoreyDriftRatio','maxFreeDOFResidual','horizontalAppliedKN','horizontalReactionKN','horizontalEquilibriumResidualKN'].every(k => finite(r[k]));
      checks.push(row('2D frame numerical output', finiteCore ? 'PASS' : 'FAILED', finiteCore ? `Method: ${r.method}; ${r.storeys} storey(s); ${r.memberCount} members; first-order linear elastic.` : 'One or more required response terms are non-finite.', finiteCore ? 'good' : 'bad'));
      const forceTol = Math.max(1e-5, Math.abs(Number(r.horizontalAppliedKN || 0)) * 1e-6);
      checks.push(row('Horizontal equilibrium residual', finite(r.horizontalEquilibriumResidualKN) && Number(r.horizontalEquilibriumResidualKN) <= forceTol ? 'PASS' : 'REVIEW', `Residual ${r.horizontalEquilibriumResidualKN} kN; comparison tolerance ${forceTol} kN. This checks global horizontal force balance only.`, finite(r.horizontalEquilibriumResidualKN) && Number(r.horizontalEquilibriumResidualKN) <= forceTol ? 'good' : 'bad'));
      checks.push(row('Free-DOF residual', finite(r.maxFreeDOFResidual) ? 'RECORDED' : 'FAILED', `Maximum free-DOF residual: ${r.maxFreeDOFResidual}. Residual is reported, not translated into code adequacy.`, finite(r.maxFreeDOFResidual) ? 'info' : 'bad'));
      checks.push(row('Model scope', 'OPEN', (r.limitations || []).join(' '), 'warn'));
      return { status: finiteCore && Number(r.horizontalEquilibriumResidualKN) <= forceTol ? '2D FRAME SOLVED · OPEN STRUCTURAL CHECKS' : 'REVIEW REQUIRED', rows:checks, result: {
        method:r.method, storeys:r.storeys, bays:r.bays, memberCount:r.memberCount,
        maxHorizontalDisplacementMM:Number(r.maxHorizontalDisplacementM) * 1000,
        maxInterstoreyDriftRatio:r.maxInterstoreyDriftRatio,
        maxFreeDOFResidual:r.maxFreeDOFResidual,
        horizontalAppliedKN:r.horizontalAppliedKN,
        horizontalReactionKN:r.horizontalReactionKN,
        horizontalEquilibriumResidualKN:r.horizontalEquilibriumResidualKN,
        gravityOnly:data.gravityOnly
      }, limitations:r.limitations || [] };
    } catch (error) {
      return { status:'SOLVER ERROR', rows:[row('Representative 2D frame', 'FAILED', String(error.message || error), 'bad')], result:null };
    }
  }

  function fullAudit() {
    const snapshot = stableInputSnapshot();
    const envelope = auditProjectEnvelope();
    const background = collectBackgroundAudit();
    const structural = auditStructuralScreen();
    const mansion = window.TERRAVEX_MANSION_STUDIO?.getReport?.() || null;
    const designRows = [];
    if (mansion) {
      const ledger = mansion.analysisLedger || {};
      for (const [key, value] of Object.entries(ledger)) designRows.push(row('Design / ' + key, String(value), 'Existing design ledger status. V84 reports the existing state; it does not overwrite design outputs.', /NOT|BLOCKED|STALE|REQUIRED/i.test(String(value)) ? 'warn' : 'info'));
      const caps = window.TERRAVEX_MANSION_STUDIO?.getWorkflowCapabilityLedger?.() || [];
      const blocked = Array.isArray(caps) ? caps.filter(x => /NOT_IMPLEMENTED|BLOCKED|NOT_CONNECTED|PARTIAL/i.test(JSON.stringify(x))).length : null;
      designRows.push(row('Workflow capability ledger', blocked === null ? 'NOT AVAILABLE' : `${blocked} capability item(s) need attention`, 'External solvers are not assumed connected. Existing schematic design output remains unchanged.', 'warn'));
    } else designRows.push(row('Design workflow', 'NOT RUN', 'No current Mansion Engineering Design report is available.', 'warn'));
    const all = [...envelope.rows, ...background.rows, ...structural.rows, ...designRows];
    const failed = all.some(x => x.level === 'bad' || x.status === 'FAILED');
    const review = all.some(x => x.level === 'warn' || x.status === 'REVIEW');
    const report = {
      schema:'TERRAVEX-ENGINEERING-ACCURACY-AUDIT-v84', version:VERSION,
      generatedAt:new Date().toISOString(), inputFingerprint:fingerprint(snapshot),
      classification:'ENGINEERING VERIFICATION SUPPLEMENT · NOT A DESIGN CERTIFICATE',
      overallStatus:failed ? 'REVIEW REQUIRED' : review ? 'CHECKS COMPLETED · OPEN ITEMS' : 'CHECKS PASSED',
      projectEnvelope:envelope, backgroundEvidence:background, structuralScreen:structural,
      designWorkflow:{ rows:designRows, codeBasis:mansion?.codeBasis || null, modelConsistency:mansion?.modelConsistency || null },
      benchmarks:state.benchmarks ? clone(state.benchmarks) : { status:'NOT RUN', note:'Run numerical benchmarks separately.' },
      scopeAndLimitations:[
        'This module is additive and read-only: it does not replace or mutate existing engineering formulas, solver methods, project inputs, design presets, geometry, report generators or satellite workflows.',
        'Section 01 checks arithmetic consistency of the existing concept envelope; it does not verify survey boundaries, local planning rules or building usability.',
        'The built-in structural analysis remains one representative 2D plane frame (1–8 storeys) using first-order linear elastic Euler–Bernoulli elements. It is not 3D FEM, modal/dynamic seismic analysis, nonlinear analysis or complete member design.',
        'No external high-end solver (OpenSees, PyNite, CalculiX, OpenFOAM) is represented as connected unless the app independently reports that connection.',
        'Satellite/reanalysis outputs are contextual only. No SPT/CPT/laboratory soil properties, groundwater depth, measured water level or allowable bearing pressure is inferred.',
        'All design and report outputs remain preliminary. Independent checking and licensed professional approval are required before construction or permit use.'
      ]
    };
    state.audit = report;
    state.stale = false;
    return report;
  }

  const BENCHMARKS = [
    { name:'Rectangular section properties', id:'section-properties', input:{shape:'rectangle',widthM:0.3,depthM:0.5}, expected:{areaM2:0.15,IxM4:0.003125,IyM4:0.001125,SxM3:0.0125,SyM3:0.0075,rxM:0.1443375673,ryM:0.08660254038} },
    { name:'Simply supported beam · full-span UDL', id:'beam-uniform-load', input:{support:'simply-supported',spanM:6,uniformLoadKNPerM:10,elasticModulusGPa:25,I_m4:0.003125,S_m3:0.0125}, expected:{reactionEachKN:30,maxAbsoluteShearKN:30,maxSaggingOrFixedMomentKNm:45,maxMomentPositionFromLeftM:3,maxDeflectionM:0.00216,maxDeflectionMM:2.16,elasticExtremeFiberStressMPa:3.6} },
    { name:'Cantilever beam · full-span UDL', id:'beam-uniform-load', input:{support:'cantilever',spanM:6,uniformLoadKNPerM:10,elasticModulusGPa:25,I_m4:0.003125,S_m3:0.0125}, expected:{fixedEndReactionKN:60,maxAbsoluteShearKN:60,maxSaggingOrFixedMomentKNm:180,maxMomentPositionFromLeftM:0,maxDeflectionM:0.020736,maxDeflectionMM:20.736,elasticExtremeFiberStressMPa:14.4} },
    { name:'Darcy–Weisbach single-pipe loss', id:'hydraulic-pipe', input:{flowM3PerS:0.01,diameterM:0.1,lengthM:100,absoluteRoughnessM:0.000045,kinematicViscosityM2PerS:0.000001,minorLossK:2,densityKgPerM3:998.2,elevationRiseM:0}, expected:{areaM2:0.007853981633974483,velocityMPerS:1.2732395447351625,reynoldsNumber:127323.95447351628,darcyFrictionFactor:0.019501922294520514,majorHeadLossM:1.611933004793045,minorHeadLossM:0.1653101658851294,totalFrictionHeadLossM:1.7772431706781744,frictionPressureDropKPa:17.3974298965996} },
    { name:'Layered wall · steady 1D conduction', id:'thermal-wall', input:{layers:[{thicknessM:0.2,conductivityWPerMK:0.8},{thicknessM:0.05,conductivityWPerMK:0.04}],insideSurfaceResistanceM2KPerW:0.13,outsideSurfaceResistanceM2KPerW:0.04,insideTemperatureC:24,outsideTemperatureC:35}, expected:{totalResistanceM2KPerW:1.67,UValueWPerM2K:0.5988023952095809,temperatureDifferenceK:-11,heatFluxWPerM2:-6.58682634730539} },
    { name:'Approved bar schedule · theoretical take-off', id:'rebar-takeoff', input:{bars:[{mark:'B1',diameterMM:16,count:4,cutLengthM:6,approvedSchedule:true}]}, expected:{totalBarLengthM:24,totalTheoreticalMassKG:37.925925925925924}, nested:[['bars',0,'theoreticalUnitMassKgPerM',1.5802469135802468],['bars',0,'theoreticalMassKG',37.925925925925924]] },
    { name:'Negative guard · hollow section dimensions', id:'section-properties', input:{shape:'hollow-rectangle',outerWidthM:0.3,outerDepthM:0.5,innerWidthM:0.31,innerDepthM:0.4}, expectError:/Inner hollow dimensions/ },
    { name:'Negative guard · transitional Reynolds range', id:'hydraulic-pipe', input:{flowM3PerS:0.00023561944901923448,diameterM:0.1,lengthM:10,kinematicViscosityM2PerS:0.000001}, expectError:/transitional Reynolds-number range/ },
    { name:'Negative guard · missing beam stiffness data', id:'beam-uniform-load', input:{support:'simply-supported',spanM:6,uniformLoadKNPerM:10}, expectError:/elasticModulusGPa|I_m4/ }
  ];

  function getNested(obj, path) { return path.reduce((v, k) => v == null ? undefined : v[k], obj); }
  function compareExpected(actual, expected, tolerance = 1e-7) {
    const comparisons = [];
    for (const [key, value] of Object.entries(expected)) {
      const got = actual?.[key];
      const allowed = Math.max(1e-9, Math.abs(value) * tolerance);
      const ok = finite(got) && Math.abs(Number(got) - value) <= allowed;
      comparisons.push({ field:key, expected:value, actual:finite(got) ? Number(got) : null, tolerance:allowed, passed:ok });
    }
    return comparisons;
  }
  function workerRun(worker, engineId, input, jobId) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { cleanup(); reject(new Error('Worker response timeout for ' + engineId)); }, 12000);
      const onMessage = event => {
        const msg = event.data || {};
        if (msg.jobId !== jobId) return;
        cleanup();
        if (msg.type === 'SOLVER_RESULT') resolve(msg.result);
        else reject(new Error(msg.error || 'Solver worker returned an error.'));
      };
      const onError = event => { cleanup(); reject(new Error(event.message || 'Solver worker error.')); };
      function cleanup() { clearTimeout(timer); worker.removeEventListener('message', onMessage); worker.removeEventListener('error', onError); }
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError, { once:true });
      worker.postMessage({ type:'RUN_SOLVER', jobId, engineId, input });
    });
  }
  async function runBenchmarks() {
    if (state.runningBenchmarks) return state.benchmarks;
    state.runningBenchmarks = true; render();
    let worker = null;
    const results = [];
    try {
      if (typeof Worker !== 'function') throw new Error('This browser does not support Web Workers. Benchmark execution was not run.');
      worker = new Worker(new URL('./engineering-solver-worker.js', document.baseURI), { name:'TERRAVEX-v84-numerical-benchmarks' });
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { worker.removeEventListener('message', onReady); reject(new Error('Solver worker did not report ready within 8 seconds.')); }, 8000);
        const onReady = event => { if (event.data?.type === 'SOLVER_WORKER_READY') { clearTimeout(timer); worker.removeEventListener('message', onReady); resolve(); } };
        worker.addEventListener('message', onReady);
        worker.addEventListener('error', event => { clearTimeout(timer); reject(new Error(event.message || 'Worker initialization failed.')); }, { once:true });
      });
      for (let i = 0; i < BENCHMARKS.length; i++) {
        const test = BENCHMARKS[i], jobId = `v84-${Date.now()}-${i}`;
        try {
          const output = await workerRun(worker, test.id, test.input, jobId);
          if (test.expectError) {
            results.push({ name:test.name, status:'FAILED', detail:'Invalid input was accepted; expected controlled rejection.' });
          } else {
            const comparisons = compareExpected(output?.result, test.expected);
            for (const [path, expected] of (test.nested || [])) {
              const got = getNested(output?.result, path);
              const allowed = Math.max(1e-9, Math.abs(expected) * 1e-7);
              comparisons.push({ field:path.join('.'), expected, actual:finite(got) ? Number(got) : null, tolerance:allowed, passed:finite(got) && Math.abs(Number(got) - expected) <= allowed });
            }
            results.push({ name:test.name, status:comparisons.every(x => x.passed) ? 'PASS' : 'FAILED', details:comparisons, engineVersion:output?.version || null, verificationStatus:output?.verificationStatus || null, limitations:output?.limitations || [] });
          }
        } catch (error) {
          const passed = !!test.expectError && test.expectError.test(String(error.message || error));
          results.push({ name:test.name, status:passed ? 'PASS · CONTROLLED REJECTION' : 'FAILED / BLOCKED', detail:String(error.message || error) });
        }
      }
    } catch (error) {
      results.push({ name:'Benchmark runtime', status:'BLOCKED', detail:String(error.message || error) });
    } finally {
      try { worker?.terminate(); } catch (_) {}
      state.runningBenchmarks = false;
    }
    const pass = results.filter(x => x.status.startsWith('PASS')).length;
    const failed = results.filter(x => x.status === 'FAILED').length;
    const blocked = results.filter(x => /BLOCKED/.test(x.status)).length;
    state.benchmarks = { schema:'TERRAVEX-NUMERICAL-BENCHMARKS-v84', generatedAt:new Date().toISOString(), status:failed ? 'FAILED' : blocked ? 'PARTIAL / BLOCKED' : 'PASSED', passed:pass, failed, blocked, total:results.length, referenceBasis:'Independent closed-form reference equations computed separately from the worker implementation; tolerance = max(1e-9, |reference| × 1e-7) for numeric values.', results, scope:'Tests only the six shipped deterministic local kernels and their negative-input guards. It does not certify a building design or validate code resistance.' };
    if (state.audit) state.audit.benchmarks = clone(state.benchmarks);
    render();
    return state.benchmarks;
  }

  function htmlForReport(report) {
    const rows = [];
    for (const [group, obj] of [['Project envelope',report.projectEnvelope],['Background evidence',report.backgroundEvidence],['Structural screen',report.structuralScreen],['Design workflow',report.designWorkflow]]) {
      for (const r of obj?.rows || []) rows.push(`<tr><td>${esc(group)}</td><td>${esc(r.label)}</td><td>${esc(r.status)}</td><td>${esc(r.detail)}</td></tr>`);
    }
    const bench = report.benchmarks?.results || [];
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Engineering Accuracy Verification V84</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1200px;margin:28px auto;padding:0 20px;color:#172c3b}h1,h2{color:#0c526c}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #cbd7df;padding:8px;text-align:left;vertical-align:top}th{background:#edf4f7}.warn{background:#fff2d9;border:1px solid #d3a24d;padding:12px}.muted{color:#546d7b}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f6f8;padding:12px}</style></head><body><h1>TERRAVEX APEX · Engineering Accuracy & Verification V84</h1><p><b>${esc(report.overallStatus)}</b> · Generated ${esc(report.generatedAt)} · Input fingerprint ${esc(report.inputFingerprint)}</p><div class="warn"><b>ENGINEERING VERIFICATION SUPPLEMENT — NOT A DESIGN CERTIFICATE.</b> This report verifies selected arithmetic and deterministic solver kernels within declared scopes. It is not a professional seal, permit, safety certificate or construction release.</div><h2>Verification findings</h2><table><thead><tr><th>Group</th><th>Check</th><th>Status</th><th>Detail</th></tr></thead><tbody>${rows.join('')}</tbody></table><h2>Numerical benchmark results</h2><table><thead><tr><th>Benchmark</th><th>Status</th><th>Detail</th></tr></thead><tbody>${bench.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.status)}</td><td>${esc(x.detail || (x.details || []).map(d=>`${d.field}: ${d.passed?'PASS':'FAIL'} (actual ${d.actual}, expected ${d.expected})`).join('; '))}</td></tr>`).join('')}</tbody></table><h2>Audit data (JSON)</h2><pre>${esc(JSON.stringify(report,null,2))}</pre><h2>Mandatory limitations</h2><ul>${(report.scopeAndLimitations||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="muted">V84 is an additive, read-only verification layer. Existing app calculations, design generators, live 3D monitor and site-assessment workflow are not replaced.</p></body></html>`;
  }
  function exportReport(format) {
    if (!state.audit) fullAudit();
    const report = { ...clone(state.audit), benchmarks:clone(state.benchmarks || state.audit.benchmarks), exportedAt:new Date().toISOString(), currentInputFingerprint:fingerprint(stableInputSnapshot()), reportFresh:!state.stale && state.audit.inputFingerprint === fingerprint(stableInputSnapshot()) };
    const body = format === 'html' ? htmlForReport(report) : JSON.stringify(report, null, 2);
    const blob = new Blob([body], { type: format === 'html' ? 'text/html;charset=utf-8' : 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = `TERRAVEX-ENGINEERING-ACCURACY-V84.${format === 'html' ? 'html' : 'json'}`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    return report;
  }

  function stylePanel() {
    if ($('tvxEngineeringAccuracyStyles')) return;
    const style = document.createElement('style'); style.id = 'tvxEngineeringAccuracyStyles';
    style.textContent = `
      #tvxEngineeringAccuracyV84{margin:18px 0 22px;padding:18px;border:1px solid rgba(81,173,206,.28);border-radius:16px;background:linear-gradient(145deg,rgba(8,28,44,.96),rgba(8,20,34,.96));color:#dcecf5;box-shadow:0 14px 42px rgba(0,0,0,.18)}
      #tvxEngineeringAccuracyV84 .tvx-v84-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap}
      #tvxEngineeringAccuracyV84 h3{margin:3px 0 6px;font-size:17px;letter-spacing:.02em;color:#f0fbff}
      #tvxEngineeringAccuracyV84 p{margin:5px 0;color:#9fb7c7;font-size:12px;line-height:1.55}
      #tvxEngineeringAccuracyV84 .tvx-v84-eyebrow{font:700 10px/1.4 ui-monospace,monospace;letter-spacing:.12em;color:#64c6e1}
      #tvxEngineeringAccuracyV84 .tvx-v84-actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
      #tvxEngineeringAccuracyV84 .tvx-v84-actions button{border:1px solid rgba(111,187,213,.32);border-radius:8px;padding:9px 12px;background:#102d43;color:#e8f7ff;font-size:11px;font-weight:800;cursor:pointer}
      #tvxEngineeringAccuracyV84 .tvx-v84-actions button.primary{background:linear-gradient(120deg,#12657e,#174966);border-color:#54bdd3}
      #tvxEngineeringAccuracyV84 .tvx-v84-actions button:disabled{opacity:.45;cursor:wait}
      #tvxEngineeringAccuracyV84 .tvx-v84-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:12px 0}
      #tvxEngineeringAccuracyV84 .tvx-v84-kpi{padding:11px;border:1px solid rgba(100,160,190,.2);border-radius:10px;background:rgba(12,43,63,.68);min-width:0}
      #tvxEngineeringAccuracyV84 .tvx-v84-kpi b{display:block;font-size:12px;color:#f3fbff;overflow-wrap:anywhere}
      #tvxEngineeringAccuracyV84 .tvx-v84-kpi small{display:block;margin-bottom:5px;font:700 9px/1.3 ui-monospace,monospace;letter-spacing:.08em;color:#83a9bd}
      #tvxEngineeringAccuracyV84 .tvx-v84-kpi span{display:block;margin-top:4px;font-size:10px;color:#9eb6c7}
      #tvxEngineeringAccuracyV84 .tvx-v84-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:10px}
      #tvxEngineeringAccuracyV84 .tvx-v84-group{border:1px solid rgba(100,160,190,.18);border-radius:10px;overflow:hidden;background:rgba(5,21,34,.42)}
      #tvxEngineeringAccuracyV84 .tvx-v84-group h4{margin:0;padding:10px 12px;background:rgba(28,72,96,.34);color:#dff6ff;font:800 10px/1.4 ui-monospace,monospace;letter-spacing:.08em}
      #tvxEngineeringAccuracyV84 .tvx-v84-row{padding:9px 12px;border-top:1px solid rgba(100,160,190,.12)}
      #tvxEngineeringAccuracyV84 .tvx-v84-row strong{display:block;font-size:11px;color:#e7f5fc}
      #tvxEngineeringAccuracyV84 .tvx-v84-row small{display:block;margin-top:3px;color:#9eb4c2;font-size:10px;line-height:1.5}
      #tvxEngineeringAccuracyV84 .tvx-v84-status{float:right;margin-left:8px;font:800 9px/1.4 ui-monospace,monospace;color:#8bd6a9;text-align:right;max-width:55%}
      #tvxEngineeringAccuracyV84 .tvx-v84-status.warn{color:#f1c67b}#tvxEngineeringAccuracyV84 .tvx-v84-status.bad{color:#ff9b91}
      #tvxEngineeringAccuracyV84 .tvx-v84-foot{margin-top:12px;padding:10px 12px;border-left:3px solid #c18b47;background:rgba(104,70,25,.15);color:#e7cda0;font-size:10px;line-height:1.55}
      #tvxEngineeringAccuracyV84 .tvx-v84-detail{margin-top:10px;color:#a8c1d0;font-size:11px}
      @media(max-width:900px){#tvxEngineeringAccuracyV84 .tvx-v84-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#tvxEngineeringAccuracyV84 .tvx-v84-grid{grid-template-columns:1fr}}
      /* V84.1 NO-LAYOUT-SHIFT: launcher and dialog are fixed overlays, never in page flow. */
      #tvxEngineeringAccuracyLauncherV84{position:fixed;right:18px;bottom:82px;z-index:10040;border:1px solid rgba(94,204,225,.55);border-radius:999px;padding:10px 14px;background:linear-gradient(120deg,#10344b,#0c2235);color:#e9faff;font:800 10px/1.2 ui-monospace,monospace;letter-spacing:.06em;box-shadow:0 8px 28px rgba(0,0,0,.35);cursor:pointer}
      #tvxEngineeringAccuracyLauncherV84:hover{border-color:#69d8ec;background:linear-gradient(120deg,#14506a,#10334c)}
      #tvxEngineeringAccuracyModalV84{position:fixed;inset:0;z-index:10035;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(2,8,16,.82);backdrop-filter:blur(7px)}
      #tvxEngineeringAccuracyModalV84.is-open{display:flex}
      #tvxEngineeringAccuracyModalV84 .tvx-v84-dialog{width:min(1160px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow:auto;border:1px solid rgba(81,173,206,.38);border-radius:18px;background:#071522;box-shadow:0 24px 90px rgba(0,0,0,.55);outline:none}
      #tvxEngineeringAccuracyModalV84 .tvx-v84-modalbar{position:sticky;top:0;z-index:3;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 16px;background:rgba(7,21,34,.97);border-bottom:1px solid rgba(127,185,207,.18);color:#9fc8da;font:800 10px/1.3 ui-monospace,monospace;letter-spacing:.1em}
      #tvxEngineeringAccuracyModalV84 .tvx-v84-close{border:1px solid rgba(111,187,213,.35);border-radius:8px;padding:7px 11px;background:#102d43;color:#e8f7ff;font-size:11px;font-weight:800;cursor:pointer}
      #tvxEngineeringAccuracyModalV84 #tvxEngineeringAccuracyV84{margin:0;border:0;border-radius:0;box-shadow:none}
      @media(max-width:620px){#tvxEngineeringAccuracyLauncherV84{right:10px;bottom:76px;padding:9px 11px;font-size:9px}#tvxEngineeringAccuracyModalV84{padding:6px}#tvxEngineeringAccuracyModalV84 .tvx-v84-dialog{width:calc(100vw - 12px);max-height:calc(100vh - 12px);border-radius:12px}}
    `;
    document.head.appendChild(style);
  }
  function groupMarkup(title, rows) {
    return `<section class="tvx-v84-group"><h4>${esc(title)}</h4>${(rows || []).map(r=>`<div class="tvx-v84-row"><span class="tvx-v84-status ${r.level==='bad'?'bad':r.level==='warn'?'warn':''}">${esc(r.status)}</span><strong>${esc(r.label)}</strong><small>${esc(r.detail)}</small></div>`).join('') || '<div class="tvx-v84-row"><small>Not available.</small></div>'}</section>`;
  }
  function render() {
    const host = $('tvxEngineeringAccuracyV84'); if (!host) return;
    const audit = state.audit;
    const current = fingerprint(stableInputSnapshot());
    const stale = state.stale || (audit && audit.inputFingerprint !== current);
    const env = audit?.projectEnvelope, bg = audit?.backgroundEvidence, structural = audit?.structuralScreen, design = audit?.designWorkflow;
    const bench = state.benchmarks;
    const kpis = [
      ['PROJECT CONSISTENCY', env?.status || 'NOT AUDITED', env?.metrics ? `${env.metrics.floors} storeys · ${Number(env.metrics.gfaM2).toFixed(1)} m² GFA` : 'Run full accuracy check'],
      ['BACKGROUND EVIDENCE', bg?.status || 'NOT AUDITED', bg?.metrics?.siteAssessment ? 'Location evidence available' : 'Survey / geotechnical evidence outstanding'],
      ['NUMERICAL BENCHMARKS', bench?.status || 'NOT RUN', bench ? `${bench.passed}/${bench.total} pass · ${bench.failed} failed · ${bench.blocked} blocked` : 'Run numerical benchmark set'],
      ['STRUCTURAL SCREEN', structural?.status || 'NOT AUDITED', structural?.result ? `${structural.result.storeys} storey 2D frame · residual recorded` : 'No frame solution from current entered inputs']
    ];
    host.innerHTML = `<div class="tvx-v84-head"><div><div class="tvx-v84-eyebrow">ENGINEERING INTELLIGENCE / ACCURACY LAYER / V84</div><h3 id="tvxV84Title">ENGINEERING ACCURACY & VERIFICATION</h3><p>Read-only validation of existing calculations, evidence provenance, numerical solver benchmarks and design workflow readiness. Existing design and analysis engines are not replaced.</p></div><span class="badge ${stale?'warn':audit?'sim':'neutral'}">${stale?'RESULTS STALE · RE-RUN REQUIRED':audit?esc(audit.overallStatus):'NOT YET AUDITED'}</span></div>
      <div class="tvx-v84-actions"><button class="primary" id="tvxV84RunAudit" ${state.runningAudit?'disabled':''}>${state.runningAudit?'RUNNING FULL AUDIT…':'RUN FULL ACCURACY CHECK'}</button><button id="tvxV84RunBench" ${state.runningBenchmarks?'disabled':''}>${state.runningBenchmarks?'RUNNING BENCHMARKS…':'RUN NUMERICAL BENCHMARKS'}</button><button id="tvxV84ExportJson" ${!audit?'disabled':''}>EXPORT JSON ANNEX</button><button id="tvxV84ExportHtml" ${!audit?'disabled':''}>EXPORT HTML ANNEX</button></div>
      <div class="tvx-v84-kpis">${kpis.map(x=>`<div class="tvx-v84-kpi"><small>${esc(x[0])}</small><b>${esc(x[1])}</b><span>${esc(x[2])}</span></div>`).join('')}</div>
      ${audit ? `<div class="tvx-v84-grid">${groupMarkup('01 / SECTION 01 · MODEL & GEOMETRY',env?.rows)}${groupMarkup('02 / BACKGROUND · DATA EVIDENCE',bg?.rows)}${groupMarkup('03 / STRUCTURAL · NUMERICAL RESPONSE',structural?.rows)}${groupMarkup('04 / DESIGN · WORKFLOW & CODE BASIS',design?.rows)}${bench ? groupMarkup('05 / SOLVER · INDEPENDENT BENCHMARKS',bench.results.map(x=>({label:x.name,status:x.status,detail:x.detail || (x.details||[]).map(d=>`${d.field}: ${d.passed?'PASS':'FAIL'} · actual ${d.actual} · reference ${d.expected}`).join('; '),level:x.status==='FAILED'?'bad':x.status.includes('BLOCKED')?'warn':'good'}))) : ''}</div>` : '<div class="tvx-v84-detail">No V84 audit has been run. Existing TERRAVEX calculations continue to work exactly as before.</div>'}
      <div class="tvx-v84-foot"><b>DEVIL’S ADVOCATE / SCOPE CONTROL:</b> A benchmark pass verifies only a known-answer calculation in its declared mathematical scope. It does not verify the actual building design. The existing frame solver is a 2D first-order linear-elastic representative frame, not a full 3D FEM building model. Remote soil moisture is not SPT/CPT; modelled discharge is not measured water level; design outputs remain preliminary and require qualified professional review.</div>`;
    $('tvxV84RunAudit')?.addEventListener('click', () => { state.runningAudit = true; render(); setTimeout(() => { try { fullAudit(); } catch (e) { state.audit = { overallStatus:'AUDIT ERROR', generatedAt:new Date().toISOString(), rows:[row('Audit runtime','FAILED',String(e.message||e),'bad')] }; } finally { state.runningAudit = false; render(); } }, 0); });
    $('tvxV84RunBench')?.addEventListener('click', () => runBenchmarks());
    $('tvxV84ExportJson')?.addEventListener('click', () => exportReport('json'));
    $('tvxV84ExportHtml')?.addEventListener('click', () => exportReport('html'));
  }
  function markStale() {
    if (!state.audit) return;
    state.stale = true;
    const badge = $('tvxEngineeringAccuracyV84')?.querySelector('.badge');
    if (badge) { badge.textContent = 'RESULTS STALE · RE-RUN REQUIRED'; badge.className = 'badge warn'; }
    const detail = $('tvxEngineeringAccuracyV84')?.querySelector('.tvx-v84-detail');
    if (detail) detail.textContent = 'Engineering inputs changed since the last verification run. Re-run the audit before exporting a current annex.';
  }
  function setDialogOpen(open) {
    const modal = $('tvxEngineeringAccuracyModalV84');
    const dialog = modal?.querySelector('.tvx-v84-dialog');
    const launcher = $('tvxEngineeringAccuracyLauncherV84');
    if (!modal) return;
    if (open) {
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden','false');
      document.documentElement.dataset.tvxV84PreviousOverflow = document.documentElement.style.overflow || '';
      document.documentElement.style.overflow = 'hidden';
      $('tvxV84Close')?.focus();
    } else {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden','true');
      document.documentElement.style.overflow = document.documentElement.dataset.tvxV84PreviousOverflow || '';
      delete document.documentElement.dataset.tvxV84PreviousOverflow;
      launcher?.focus();
    }
  }
  function syncLauncherVisibility() {
    const root = $('page-engineering');
    const launcher = $('tvxEngineeringAccuracyLauncherV84');
    if (launcher) launcher.hidden = !root?.classList.contains('active');
    if (root?.classList.contains('active')) render();
  }
  function mount() {
    if (state.initialized || !$('page-engineering')) return;
    state.initialized = true;
    stylePanel();
    /* Fixed-position portal: adds no block to #page-engineering and cannot shift existing sections. */
    const html = `<button id="tvxEngineeringAccuracyLauncherV84" type="button" aria-haspopup="dialog" aria-controls="tvxEngineeringAccuracyModalV84" hidden>ENGINEERING ACCURACY · V84.1</button>
      <div id="tvxEngineeringAccuracyModalV84" aria-hidden="true">
        <div class="tvx-v84-dialog" role="dialog" aria-modal="true" aria-labelledby="tvxV84ModalTitle" tabindex="-1">
          <div class="tvx-v84-modalbar"><span id="tvxV84ModalTitle">TERRAVEX / ENGINEERING VERIFICATION</span><button class="tvx-v84-close" id="tvxV84Close" type="button">CLOSE ×</button></div>
          <section id="tvxEngineeringAccuracyV84" aria-live="polite" aria-labelledby="tvxV84Title"></section>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    render();
    $('tvxEngineeringAccuracyLauncherV84')?.addEventListener('click', () => setDialogOpen(true));
    $('tvxV84Close')?.addEventListener('click', () => setDialogOpen(false));
    $('tvxEngineeringAccuracyModalV84')?.addEventListener('click', e => { if (e.target?.id === 'tvxEngineeringAccuracyModalV84') setDialogOpen(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('tvxEngineeringAccuracyModalV84')?.classList.contains('is-open')) setDialogOpen(false); });
    const root = $('page-engineering');
    if (root && typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(syncLauncherVisibility);
      observer.observe(root, { attributes:true, attributeFilter:['class'] });
    }
    syncLauncherVisibility();
    root?.addEventListener('input', markStale, true);
    root?.addEventListener('change', markStale, true);
    ['engCalculate','engRunScenario','tvxMansionRunAll','tvxMansionFrameRun','tvxFoundationAnalyze','tvxBbsAnalyze'].forEach(id => $(id)?.addEventListener('click', markStale));
  }
  function getLatestAudit() {
    if (!state.audit) return null;
    return { ...clone(state.audit), stale: state.stale || state.audit.inputFingerprint !== fingerprint(stableInputSnapshot()) };
  }
  window.TERRAVEX_ENGINEERING_ACCURACY = {
    version: VERSION,
    runFullAudit: () => { const report = fullAudit(); render(); return clone(report); },
    runBenchmarks,
    getLatestAudit,
    getLatestBenchmarks: () => clone(state.benchmarks),
    exportReport,
    auditProjectEnvelope,
    collectBackgroundAudit,
    getStatus: () => ({ version:VERSION, mounted:!!$('tvxEngineeringAccuracyV84'), stale:state.stale, auditAvailable:!!state.audit, benchmarkStatus:state.benchmarks?.status || 'NOT_RUN' })
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once:true });
  else mount();
})();
