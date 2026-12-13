/* TERRAVEX v164.0.0 — User load-combination matrix, model diagnostics and response envelopes.
 * Additive extension for the existing v162/v163 Engineering Analysis & Verification Center.
 * This module reuses the existing bounded v92 2D linear-elastic frame solver; it does not add 3D FEM or code design checks.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const VERSION = '164.0.0';
  const MAX_COMBINATIONS = 12;
  const EPS = 1e-9;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const finite = (value, label) => {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number.`);
    return n;
  };
  const fmt = (value, digits = 4) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-US', { maximumFractionDigits: digits }) : '—';
  const clone = value => JSON.parse(JSON.stringify(value));

  function caseLoadPresence(model) {
    const has = { D:false, L:false, W:false };
    for (const node of model.nodes || []) for (const load of node.loads || []) {
      if (Object.prototype.hasOwnProperty.call(has, load.case) && ['fx','fy','mz'].some(k => Math.abs(Number(load[k] || 0)) > 0)) has[load.case] = true;
    }
    for (const member of model.members || []) {
      for (const key of ['D','L','W']) if (Math.abs(Number(member.udl?.[key] || 0)) > 0) has[key] = true;
      for (const load of member.pointLoads || []) if (Object.prototype.hasOwnProperty.call(has, load.case) && Math.abs(Number(load.P || 0)) > 0) has[load.case] = true;
    }
    return has;
  }

  function auditModel(model) {
    const checks = [];
    const add = (id, label, status, detail) => checks.push({ id, label, status, detail });
    if (!model || typeof model !== 'object' || Array.isArray(model)) throw new Error('A structural model object is required.');
    const nodes = Array.isArray(model.nodes) ? model.nodes : [];
    const members = Array.isArray(model.members) ? model.members : [];
    if (nodes.length < 2) add('MODEL-NODES', 'Minimum node count', 'BLOCKED', 'At least two nodes are required.');
    else add('MODEL-NODES', 'Node count', nodes.length <= 20 ? 'PASS' : 'BLOCKED', `${nodes.length} nodes; v92 limit is 20.`);
    if (members.length < 1) add('MODEL-MEMBERS', 'Minimum member count', 'BLOCKED', 'At least one frame member is required.');
    else add('MODEL-MEMBERS', 'Member count', members.length <= 24 ? 'PASS' : 'BLOCKED', `${members.length} members; v92 limit is 24.`);

    const nodeIds = new Set();
    let duplicateNodes = 0, invalidCoordinates = 0;
    for (const node of nodes) {
      const id = String(node?.id ?? '');
      if (!id || nodeIds.has(id)) duplicateNodes++;
      nodeIds.add(id);
      if (!Number.isFinite(Number(node?.x)) || !Number.isFinite(Number(node?.y))) invalidCoordinates++;
    }
    add('MODEL-NODE-IDS', 'Unique node IDs and finite coordinates', duplicateNodes === 0 && invalidCoordinates === 0 ? 'PASS' : 'BLOCKED', `${duplicateNodes} duplicate/blank node IDs; ${invalidCoordinates} nodes with invalid coordinates.`);

    const memberIds = new Set(), nodeMap = new Map(nodes.map(n => [String(n?.id ?? ''), n]));
    let duplicateMembers = 0, missingReferences = 0, zeroLength = 0, invalidProperties = 0;
    const parent = new Map(nodes.map(n => [String(n?.id ?? ''), String(n?.id ?? '')]));
    const find = x => { let p = parent.get(x); while (p !== undefined && p !== parent.get(p)) p = parent.get(p); return p; };
    const union = (a,b) => { const ra=find(a), rb=find(b); if (ra !== undefined && rb !== undefined && ra !== rb) parent.set(ra,rb); };
    for (const member of members) {
      const id = String(member?.id ?? ''), ni = String(member?.ni ?? ''), nj = String(member?.nj ?? '');
      if (!id || memberIds.has(id)) duplicateMembers++;
      memberIds.add(id);
      const a = nodeMap.get(ni), b = nodeMap.get(nj);
      if (!a || !b || ni === nj) { missingReferences++; continue; }
      const length = Math.hypot(Number(b.x)-Number(a.x), Number(b.y)-Number(a.y));
      if (!Number.isFinite(length) || length <= EPS) zeroLength++;
      else union(ni,nj);
      if (['E_GPa','A_mm2','I_mm4','depth_mm'].some(k => !Number.isFinite(Number(member[k])) || Number(member[k]) <= 0)) invalidProperties++;
    }
    add('MODEL-MEMBER-IDS', 'Unique member IDs', duplicateMembers === 0 ? 'PASS' : 'BLOCKED', `${duplicateMembers} duplicate/blank member IDs.`);
    add('MODEL-REFERENCES', 'Member node references', missingReferences === 0 ? 'PASS' : 'BLOCKED', `${missingReferences} members have invalid or identical end-node references.`);
    add('MODEL-LENGTHS', 'Non-zero member lengths', zeroLength === 0 ? 'PASS' : 'BLOCKED', `${zeroLength} members have zero or invalid length.`);
    add('MODEL-PROPERTIES', 'Positive member analysis properties', invalidProperties === 0 ? 'PASS' : 'BLOCKED', `${invalidProperties} members have non-positive or non-finite E, A, I or depth.`);

    const roots = new Set();
    for (const node of nodes) {
      const id = String(node?.id ?? '');
      if (parent.has(id)) roots.add(find(id));
    }
    const orphanIds = nodes.filter(n => !members.some(m => String(m?.ni) === String(n?.id) || String(m?.nj) === String(n?.id))).map(n => String(n?.id));
    const componentCount = roots.size;
    add('MODEL-CONNECTIVITY', 'Frame connectivity', componentCount <= 1 && orphanIds.length === 0 ? 'PASS' : 'CHECK', `${componentCount} connected component(s); isolated nodes: ${orphanIds.join(', ') || 'none'}. Disconnected systems need separate review.`);

    const supportTypes = { fixed:[1,1,1], pin:[1,1,0], rollerY:[0,1,0], rollerX:[1,0,0], free:[0,0,0] };
    let unknownSupports = 0, restrainedX = 0, restrainedY = 0, restrainedR = 0, supportCount = 0;
    for (const node of nodes) {
      const type = String(node?.support || 'free');
      const dofs = supportTypes[type];
      if (!dofs) { unknownSupports++; continue; }
      if (dofs.some(Boolean)) supportCount++;
      restrainedX += dofs[0]; restrainedY += dofs[1]; restrainedR += dofs[2];
    }
    const supportDetail = `${supportCount} restrained node(s); restrained DOFs: X=${restrainedX}, Y=${restrainedY}, Rz=${restrainedR}. This is a screening count, not a complete stability proof.`;
    add('MODEL-SUPPORTS', 'Recognized support definitions', unknownSupports === 0 && supportCount > 0 ? 'PASS' : 'BLOCKED', `${unknownSupports} unknown support type(s); ${supportDetail}`);
    add('MODEL-RESTRAINTS', 'Global restraint screening', restrainedX > 0 && restrainedY > 0 && restrainedX + restrainedY + restrainedR >= 3 ? 'PASS' : 'CHECK', supportDetail);

    const cases = caseLoadPresence(model);
    const activeCases = Object.keys(cases).filter(k => cases[k]);
    add('MODEL-LOAD-CASES', 'Applied load-case coverage', activeCases.length > 0 ? 'PASS' : 'CHECK', `Applied cases detected: ${activeCases.join(', ') || 'none'}. A no-load model can still be analysed but provides no demand evidence.`);
    const blocked = checks.some(c => c.status === 'BLOCKED');
    const review = checks.some(c => c.status === 'CHECK');
    return { version:VERSION, status:blocked ? 'BLOCKED' : review ? 'CHECK' : 'PASS', nodeCount:nodes.length, memberCount:members.length, componentCount, orphanNodeIds:orphanIds, supportRestraints:{x:restrainedX,y:restrainedY,rz:restrainedR}, loadCases:cases, checks };
  }

  function validateCombinationRows(rows, model) {
    if (!Array.isArray(rows) || rows.length < 1) throw new Error('Enter at least one user-defined load combination.');
    if (rows.length > MAX_COMBINATIONS) throw new Error(`Maximum ${MAX_COMBINATIONS} load combinations are supported by the existing v92 solver.`);
    const loadCases = caseLoadPresence(model);
    const seenNames = new Set();
    return rows.map((row, index) => {
      const name = String(row?.name ?? '').trim().slice(0,80);
      if (!name) throw new Error(`Combination ${index+1}: name is required.`);
      const normalizedName = name.toLowerCase();
      if (seenNames.has(normalizedName)) throw new Error(`Combination name "${name}" is duplicated.`);
      seenNames.add(normalizedName);
      const D = finite(row.D ?? 0, `Combination ${index+1} dead factor D`);
      const L = finite(row.L ?? 0, `Combination ${index+1} live factor L`);
      const W = finite(row.W ?? 0, `Combination ${index+1} wind factor W`);
      if (D < 0 || L < 0) throw new Error(`Combination ${index+1}: D and L factors must be non-negative. Wind W may be positive or negative to represent the sign of the entered wind load.`);
      if (Math.abs(D)+Math.abs(L)+Math.abs(W) <= 0) throw new Error(`Combination ${index+1}: at least one factor must be non-zero.`);
      const hasEffectiveLoad = (Math.abs(D)>0 && loadCases.D) || (Math.abs(L)>0 && loadCases.L) || (Math.abs(W)>0 && loadCases.W);
      if (!hasEffectiveLoad) throw new Error(`Combination ${index+1} (${name}) activates no load case that is present in this model.`);
      return { id:`V164-C${index+1}`, name, D, L, W };
    });
  }

  function modelWithCombinations(model, rows) {
    const combos = validateCombinationRows(rows, model);
    const next = clone(model);
    next.combos = combos;
    next.combinationMatrix = { version:VERSION, status:'USER_DEFINED_FACTORS — NOT AUTOMATICALLY CODE PRESCRIBED', count:combos.length, createdAt:new Date().toISOString() };
    next.notes = [...(Array.isArray(next.notes) ? next.notes : []), 'v164 combination matrix contains user-entered D/L/W factors only. It is not automatically derived from BNBC, ACI, ASCE, AISC, EN or any other standard. Governing standard, concurrent actions, directional cases, accidental torsion and all required combinations must be independently established by the responsible engineer.'];
    return next;
  }

  function equilibriumAudit(report) {
    const results = report?.results || [];
    return results.map(result => {
      const eq = result.equilibrium || {};
      const required = ['appliedFxKN','appliedFyKN','appliedMomentAboutOriginKNm','reactionFxKN','reactionFyKN','reactionMomentAboutOriginKNm','residualFxKN','residualFyKN','residualMomentKNm'];
      const complete = required.every(k => Object.prototype.hasOwnProperty.call(eq,k) && Number.isFinite(Number(eq[k])));
      if (!complete) return { combo:result.combo?.name || 'Combination', status:'CHECK', evidenceComplete:false, forceResidual:null, momentResidual:null };
      const forceScale = Math.max(1,Math.abs(eq.appliedFxKN),Math.abs(eq.appliedFyKN),Math.abs(eq.reactionFxKN),Math.abs(eq.reactionFyKN));
      const momentScale = Math.max(1,Math.abs(eq.appliedMomentAboutOriginKNm),Math.abs(eq.reactionMomentAboutOriginKNm));
      const forceResidual = Math.max(Math.abs(eq.residualFxKN),Math.abs(eq.residualFyKN)) / forceScale;
      const momentResidual = Math.abs(eq.residualMomentKNm) / momentScale;
      return { combo:result.combo?.name || 'Combination', status:forceResidual <= 1e-8 && momentResidual <= 1e-8 ? 'PASS' : 'CHECK', evidenceComplete:true, forceResidual, momentResidual };
    });
  }

  function buildMemberEnvelopes(report) {
    const members = new Map();
    for (const result of report?.results || []) {
      for (const member of result.memberResults || []) {
        const record = members.get(member.id) || { id:member.id, ni:member.ni, nj:member.nj, lengthM:member.L };
        const metrics = [
          ['shearKN',Math.abs(Number(member.maxAbsShearKN)||0)],
          ['momentKNm',Math.abs(Number(member.maxAbsMomentKNm)||0)],
          ['displacementM',Math.abs(Number(member.maxDeflectionM)||0)],
          ['elasticStressMPa',Math.abs(Number(member.maxElasticExtremeFibreStressMPa)||0)],
          ['axialKN',Math.max(0,...(member.diagram||[]).map(p=>Math.abs(Number(p.N)||0)))]
        ];
        for (const [key,value] of metrics) {
          if (!record[key] || value > record[key].value) record[key] = { value, combination:result.combo?.name || 'Combination' };
        }
        members.set(member.id,record);
      }
    }
    return [...members.values()];
  }

  function buildStoreyDriftDemand(model, report) {
    const levels = [...new Set((model.nodes||[]).map(n=>Number(n.y)))].filter(Number.isFinite).sort((a,b)=>a-b);
    const rows = [];
    for (let i=0;i<levels.length-1;i++) {
      const y0=levels[i], y1=levels[i+1], h=y1-y0;
      if (!(h>EPS)) continue;
      const lower=(model.nodes||[]).filter(n=>Math.abs(Number(n.y)-y0)<=EPS);
      const upper=(model.nodes||[]).filter(n=>Math.abs(Number(n.y)-y1)<=EPS);
      for (const low of lower) {
        const high=upper.find(n=>Math.abs(Number(n.x)-Number(low.x))<=EPS);
        if (!high) continue;
        let governing={driftM:0,driftRatio:0,combination:'—'};
        for (const result of report.results||[]) {
          const n0=result.nodeResults?.find(n=>String(n.id)===String(low.id));
          const n1=result.nodeResults?.find(n=>String(n.id)===String(high.id));
          if (!n0 || !n1 || !Number.isFinite(Number(n0.ux)) || !Number.isFinite(Number(n1.ux))) continue;
          const drift=Math.abs(Number(n1.ux)-Number(n0.ux));
          if (drift>governing.driftM) governing={driftM:drift,driftRatio:drift/h,combination:result.combo?.name || 'Combination'};
        }
        rows.push({storey:i+1,xM:Number(low.x),lowerNode:String(low.id),upperNode:String(high.id),heightM:h,...governing});
      }
    }
    return rows;
  }

  function analyzeCombinationMatrix(model, rows, solverApi, verificationCore) {
    if (!solverApi || typeof solverApi.analyze !== 'function' || typeof solverApi.normalizeModel !== 'function') throw new Error('Existing v92 structural solver is unavailable.');
    const audit = auditModel(model);
    if (audit.status === 'BLOCKED') throw new Error(`Model diagnostics blocked the analysis: ${audit.checks.filter(c=>c.status==='BLOCKED').map(c=>c.label).join(', ')}.`);
    const modelWithCombos = modelWithCombinations(model, rows);
    const validated = verificationCore?.validateFrameModel ? verificationCore.validateFrameModel(modelWithCombos,solverApi) : { normalized:solverApi.normalizeModel(modelWithCombos) };
    const report = solverApi.analyze(validated.normalized);
    if (!Array.isArray(report.results) || report.results.length !== rows.length) throw new Error('Solver result count does not match the requested load-combination count.');
    const equilibrium = equilibriumAudit(report);
    const memberEnvelopes = buildMemberEnvelopes(report);
    const storeyDrift = buildStoreyDriftDemand(modelWithCombos,report);
    const finiteResponses = report.results.every(r =>
      (r.nodeResults||[]).every(n=>['ux','uy','rz','rx','ry','rm'].every(k=>Number.isFinite(Number(n[k])))) &&
      (r.memberResults||[]).every(m=>['maxAbsShearKN','maxAbsMomentKNm','maxDeflectionM','maxElasticExtremeFibreStressMPa'].every(k=>Number.isFinite(Number(m[k]))))
    );
    const status = !finiteResponses ? 'NUMERICAL FAIL' : equilibrium.some(e=>e.status!=='PASS') ? 'REVIEW REQUIRED' : audit.status==='CHECK' ? 'REVIEW REQUIRED' : 'RESPONSE CHECKS PASS';
    return { version:VERSION, status, model:modelWithCombos, modelAudit:audit, report, equilibrium, memberEnvelopes, storeyDrift, finiteResponses };
  }

  function envelopeCsv(analysis) {
    if (!analysis || !Array.isArray(analysis.memberEnvelopes)) throw new Error('Run the v164 combination-envelope analysis first.');
    const rows = [
      ['Record','ID','Start Node','End Node','Length (m)','Demand','Value','Unit','Governing Combination'],
      ...analysis.memberEnvelopes.flatMap(m=>[
        ['MEMBER',m.id,m.ni,m.nj,m.lengthM,'Max absolute shear',m.shearKN?.value,'kN',m.shearKN?.combination],
        ['MEMBER',m.id,m.ni,m.nj,m.lengthM,'Max absolute moment',m.momentKNm?.value,'kN·m',m.momentKNm?.combination],
        ['MEMBER',m.id,m.ni,m.nj,m.lengthM,'Max resultant displacement',m.displacementM?.value,'m',m.displacementM?.combination],
        ['MEMBER',m.id,m.ni,m.nj,m.lengthM,'Max elastic extreme-fibre stress',m.elasticStressMPa?.value,'MPa',m.elasticStressMPa?.combination],
        ['MEMBER',m.id,m.ni,m.nj,m.lengthM,'Max absolute axial force',m.axialKN?.value,'kN',m.axialKN?.combination]
      ]),
      ...analysis.storeyDrift.map(d=>['STOREY-DRIFT',`S${d.storey}-X${d.xM}`,d.lowerNode,d.upperNode,d.heightM,'Horizontal drift ratio',d.driftRatio,'ratio',d.combination])
    ];
    return rows.map(row=>row.map(value=>`"${String(value??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
  }

  function combinationReportHtml(analysis) {
    if (!analysis) throw new Error('Run the v164 combination-envelope analysis first.');
    const comboRows=(analysis.report.results||[]).map((r,i)=>{
      const eq=analysis.equilibrium[i]||{};
      return `<tr><td>${esc(r.combo.name)}</td><td>${fmt(r.combo.D,4)}</td><td>${fmt(r.combo.L,4)}</td><td>${fmt(r.combo.W,4)}</td><td>${fmt(Math.abs(r.maxShearKN.value),6)}</td><td>${fmt(Math.abs(r.maxMomentKNm.value),6)}</td><td>${fmt(Math.abs(r.maxDeflectionM.value)*1000,6)}</td><td>${esc(eq.status||'CHECK')}</td></tr>`;
    }).join('');
    const envelopeRows=analysis.memberEnvelopes.map(m=>`<tr><td>${esc(m.id)}</td><td>${esc(m.ni)}–${esc(m.nj)}</td><td>${fmt(m.shearKN?.value,6)}<br>${esc(m.shearKN?.combination||'—')}</td><td>${fmt(m.momentKNm?.value,6)}<br>${esc(m.momentKNm?.combination||'—')}</td><td>${fmt((m.displacementM?.value||0)*1000,6)}</td><td>${fmt(m.elasticStressMPa?.value,6)}</td><td>${fmt(m.axialKN?.value,6)}</td></tr>`).join('');
    const auditRows=analysis.modelAudit.checks.map(c=>`<tr><td>${esc(c.label)}</td><td>${esc(c.status)}</td><td>${esc(c.detail)}</td></tr>`).join('');
    const driftRows=analysis.storeyDrift.map(d=>`<tr><td>${d.storey}</td><td>${fmt(d.xM,4)}</td><td>${fmt(d.heightM,4)}</td><td>${fmt(d.driftM*1000,5)}</td><td>1 / ${d.driftRatio>0?fmt(1/d.driftRatio,2):'∞'}</td><td>${esc(d.combination)}</td></tr>`).join('');
    const eqRows=analysis.equilibrium.map(e=>`<tr><td>${esc(e.combo)}</td><td>${esc(e.status)}</td><td>${e.evidenceComplete?Number(e.forceResidual).toExponential(3):'N/A'}</td><td>${e.evidenceComplete?Number(e.momentResidual).toExponential(3):'N/A'}</td></tr>`).join('');
    const limitations=(analysis.report.limits?.notIncluded||[]).map(x=>`<li>${esc(x)}</li>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(analysis.model.title||'TERRAVEX')} · v164 Combination Envelope</title><style>body{font:13px/1.5 Arial,sans-serif;color:#1d2d3b;max-width:1320px;margin:24px auto;padding:0 20px}h1,h2{color:#174c70}table{width:100%;border-collapse:collapse;margin:10px 0 18px;font-size:11px}th,td{border:1px solid #cbd5de;padding:6px;text-align:left;vertical-align:top}th{background:#edf3f7}.warn{padding:12px;background:#fff3df;border-left:4px solid #c08029}.muted{color:#5f7180;font-size:11px}@media print{button{display:none}body{max-width:none;margin:0}}</style></head><body><h1>TERRAVEX v164 · LOAD COMBINATION &amp; RESPONSE ENVELOPE REPORT</h1><h2>${esc(analysis.model.title||'2D Frame')}</h2><p>Generated: ${new Date().toISOString()} · Response status: <b>${esc(analysis.status)}</b> · ${analysis.model.nodes.length} nodes · ${analysis.model.members.length} members · ${analysis.report.results.length} user-defined combinations.</p><div class="warn"><b>PRELIMINARY 2D ANALYSIS — NOT FOR CONSTRUCTION.</b> This report reuses the existing v92 first-order, small-displacement, linear-elastic 2D Euler–Bernoulli frame solver. Load factors are user-entered; they are not an automatically generated code combination set. Demand envelopes and inter-storey drift demands are reported, not checked against code acceptance limits. This is not a complete 3D building analysis, RCC/steel capacity design, geotechnical design, MEP/fire design, BIM model, engineering certificate or construction approval.</div><h2>1. Model diagnostics</h2><p>Model audit status: <b>${esc(analysis.modelAudit.status)}</b></p><table><tr><th>Check</th><th>Status</th><th>Evidence</th></tr>${auditRows}</table><h2>2. User-defined combination matrix</h2><table><tr><th>Name</th><th>D</th><th>L</th><th>W</th><th>Max |V| (kN)</th><th>Max |M| (kN·m)</th><th>Max displacement (mm)</th><th>Equilibrium</th></tr>${comboRows}</table><h2>3. Global equilibrium evidence</h2><table><tr><th>Combination</th><th>Status</th><th>Relative force residual</th><th>Relative moment residual</th></tr>${eqRows}</table><h2>4. Member demand envelopes</h2><table><tr><th>Member</th><th>Nodes</th><th>Max |V| kN / combo</th><th>Max |M| kN·m / combo</th><th>Max displacement mm</th><th>Elastic stress MPa</th><th>Max |N| kN</th></tr>${envelopeRows}</table><p class="muted">Elastic extreme-fibre stress is a solver response estimate, not a code-based material capacity or member utilization check. Axial and bending envelopes are response demands only.</p><h2>5. Inter-storey drift demand</h2><table><tr><th>Storey</th><th>Frame X (m)</th><th>Height (m)</th><th>Relative horizontal displacement (mm)</th><th>Drift ratio</th><th>Governing combo</th></tr>${driftRows||'<tr><td colspan="6">No adjacent storey node pairs on common X coordinates were available for the drift summary.</td></tr>'}</table><p class="muted">Drift values are kinematic demands derived from the planar frame model. No code limit is selected or certified here.</p><h2>6. Solver applicability and exclusions</h2><p>${esc(analysis.report.solver)}. The existing solver does not include:</p><ul>${limitations}</ul><h2>7. Mandatory review items</h2><ul><li>Confirm geometry, member connectivity, support restraint, properties, units and load application against approved project records.</li><li>Establish all governing load combinations and directional cases under the applicable project code, including any required seismic, accidental torsion, uplift, temperature or other actions that are not present in this model.</li><li>Independently verify stability, P-Delta effects, member capacity, detailing, connections, foundations and serviceability limits using appropriate validated methods.</li><li>Obtain review by a qualified and locally authorized engineer before real-world use.</li></ul><button onclick="window.print()">Print / Save PDF</button></body></html>`;
  }

  function mount(root) {
    const doc=root.document;
    const host=doc.getElementById('tvxEngineeringAnalysisVerification');
    if (!host || host.dataset.v164Mounted==='true') return false;
    const solver=root.TERRAVEX_STRUCTURAL_ANALYSIS_V92;
    if (!root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V163) {
      console.warn('[TERRAVEX v164] v163 frame builder not found; envelope manager was not mounted.');
      return false;
    }
    host.dataset.v164Mounted='true';
    const builderPanel=host.querySelector('[data-eav-panel="builder"]');
    const anchor=builderPanel?.querySelector('.tvx-eav-v163-preview-card');
    if (!builderPanel || !anchor) return false;
    const card=doc.createElement('article');
    card.className='tvx-eav-card tvx-eav-v164-card';
    card.id='tvxEavV164EnvelopeManager';
    card.innerHTML=`
      <div class="tvx-eav-v164-head"><div><div class="tvx-eav-kicker">TERRAVEX / v164 ENGINEERING EXTENSION</div><h4>06 · LOAD COMBINATION MATRIX &amp; RESPONSE ENVELOPES</h4><p class="tvx-eav-muted">Reuse a generated or uploaded schema-valid 2D frame model, define up to 12 custom D/L/W combinations, and generate member demand envelopes, equilibrium evidence and inter-storey drift demand.</p></div><span id="tvxEavV164Status" class="tvx-eav-status" data-tone="partial">MODEL NOT LOADED</span></div>
      <div class="tvx-eav-v164-loadrow"><button class="btn" type="button" id="tvxEavV164LoadBuilder">LOAD CURRENT v163 FRAME BUILDER MODEL</button><label class="tvx-eav-v164-file">IMPORT STRUCTURAL JSON<input id="tvxEavV164File" type="file" accept=".json,application/json"></label><select id="tvxEavV164WorkspaceFile" aria-label="Workspace structural JSON"><option value="">Workspace JSON files — refresh/select</option></select><button class="btn" type="button" id="tvxEavV164LoadWorkspace">LOAD SELECTED WORKSPACE JSON</button></div>
      <div id="tvxEavV164ModelAudit" class="tvx-eav-v164-audit"><div class="tvx-eav-empty">Load a frame model to inspect connectivity, support definitions, geometry references and solver limits.</div></div>
      <div class="tvx-eav-v164-combo-head"><div><b>USER-DEFINED D / L / W FACTORS</b><small>Negative W reverses the sign of the wind load already present in the model. D and L factors must be non-negative. No automatic code combinations are supplied.</small></div><button class="btn" type="button" id="tvxEavV164AddCombo">+ ADD COMBINATION</button></div>
      <div class="tvx-eav-v164-tablewrap"><table class="tvx-eav-table tvx-eav-v164-combos"><thead><tr><th>Combination name</th><th>D factor</th><th>L factor</th><th>W factor ±</th><th>Action</th></tr></thead><tbody id="tvxEavV164ComboRows"><tr><td colspan="5">Load a model first.</td></tr></tbody></table></div>
      <div class="tvx-eav-v164-actions"><button class="btn primary" type="button" id="tvxEavV164Run">RUN COMBINATION ANALYSIS &amp; ENVELOPES</button><button class="btn" type="button" id="tvxEavV164Csv" disabled>DOWNLOAD ENVELOPE CSV</button><button class="btn" type="button" id="tvxEavV164Report" disabled>DOWNLOAD ENGINEERING REPORT HTML / PDF</button></div>
      <div id="tvxEavV164Results" class="tvx-eav-v164-results"><div class="tvx-eav-empty">No combination envelope has been calculated.</div></div>
      <p class="tvx-eav-safety"><b>LIMITATION:</b> This extension does not add 3D FEM, BNBC/ACI/ASCE/AISC/EN code-combination automation, RCC/steel capacity design or certification. It only analyses the supplied planar 2D frame using the existing v92 solver.</p>`;
    anchor.insertAdjacentElement('afterend',card);

    const state={model:null,source:'',analysis:null,rows:[],stale:false};
    const $=id=>doc.getElementById(id);
    const setText=(id,value)=>{const el=$(id);if(el)el.textContent=String(value??'');};
    const setHtml=(id,value)=>{const el=$(id);if(el)el.innerHTML=value;};
    const setStatus=(value,tone='partial')=>{const el=$('tvxEavV164Status');if(el){el.textContent=value;el.dataset.tone=tone;}};
    const toast=message=>{if(typeof root.toast==='function')root.toast(message);else setStatus(message,'warn');};
    function updateButtons() {
      const has=!!state.analysis&&!state.stale;
      if($('tvxEavV164Csv'))$('tvxEavV164Csv').disabled=!has;
      if($('tvxEavV164Report'))$('tvxEavV164Report').disabled=!has;
    }
    function renderRows() {
      const target=$('tvxEavV164ComboRows');
      if(!target)return;
      target.innerHTML=state.rows.map((r,i)=>`<tr data-v164-row="${i}"><td><input type="text" data-v164-field="name" value="${esc(r.name)}" maxlength="80" aria-label="Combination ${i+1} name"></td><td><input type="number" data-v164-field="D" value="${esc(r.D)}" step="any" min="0" aria-label="D factor"></td><td><input type="number" data-v164-field="L" value="${esc(r.L)}" step="any" min="0" aria-label="L factor"></td><td><input type="number" data-v164-field="W" value="${esc(r.W)}" step="any" aria-label="Signed W factor"></td><td><button class="tvx-eav-mini-danger" type="button" data-v164-remove="${i}" ${state.rows.length<=1?'disabled':''}>REMOVE</button></td></tr>`).join('');
    }
    function readRows() {
      const rows=[...card.querySelectorAll('#tvxEavV164ComboRows tr[data-v164-row]')];
      return rows.map(row=>({name:row.querySelector('[data-v164-field="name"]')?.value,D:row.querySelector('[data-v164-field="D"]')?.value,L:row.querySelector('[data-v164-field="L"]')?.value,W:row.querySelector('[data-v164-field="W"]')?.value}));
    }
    function showAudit() {
      if(!state.model){setHtml('tvxEavV164ModelAudit','<div class="tvx-eav-empty">Load a structural frame model first.</div>');return;}
      const audit=auditModel(state.model);
      const chips=audit.checks.map(c=>`<div class="tvx-eav-v164-check"><span class="tvx-eav-v164-pill ${c.status.toLowerCase()}">${esc(c.status)}</span><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></div>`).join('');
      setHtml('tvxEavV164ModelAudit',`<div class="tvx-eav-v164-audit-summary"><b>${esc(audit.status)} · ${audit.nodeCount} NODES · ${audit.memberCount} MEMBERS · ${audit.componentCount} CONNECTED COMPONENT(S)</b><small>Source: ${esc(state.source)}</small></div>${chips}`);
      setStatus(`MODEL LOADED · DIAGNOSTICS ${audit.status}`,audit.status==='BLOCKED'?'warn':audit.status==='PASS'?'good':'partial');
    }
    function acceptModel(model,source) {
      if(!model||typeof model!=='object'||Array.isArray(model))throw new Error('Structural JSON must contain a model object.');
      const unwrapped=model.model&&typeof model.model==='object'&&Array.isArray(model.model.nodes)?{...model,...model.model,schema:model.schema||model.model.schema,units:model.units||model.model.units}:model;
      if(!Array.isArray(unwrapped.nodes)||!Array.isArray(unwrapped.members))throw new Error('JSON does not contain nodes[] and members[] for a 2D frame model.');
      const core=root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V162;
      if(core?.validateFrameModel)core.validateFrameModel(unwrapped,solver);
      else solver.normalizeModel(unwrapped);
      state.model=clone(unwrapped);state.source=String(source||'Imported frame JSON');state.analysis=null;state.stale=false;
      state.rows=(Array.isArray(unwrapped.combos)&&unwrapped.combos.length?unwrapped.combos:[{name:'USER FACTOR SET 1',D:1,L:0,W:0}]).map((c,i)=>({name:String(c.name||`USER FACTOR SET ${i+1}`),D:Number(c.D??0),L:Number(c.L??0),W:Number(c.W??0)}));
      renderRows();showAudit();setHtml('tvxEavV164Results','<div class="tvx-eav-empty">Model loaded. Review the factors, then run the combination analysis.</div>');updateButtons();
    }
    function loadWorkspaceChoices() {
      const select=$('tvxEavV164WorkspaceFile');
      const files=root.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.()?.files||[];
      const jsons=files.filter(f=>String(f.ext||'').toLowerCase()==='json');
      if(select)select.innerHTML='<option value="">Select a Workspace JSON file</option>'+jsons.map(f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('');
      return jsons;
    }
    function markStale(reason) {
      if(!state.model)return;
      state.stale=true;state.analysis=null;
      setStatus(`SOURCE MODEL STALE · ${reason||'reload the model before analysis'}`,'warn');
      setHtml('tvxEavV164Results','<div class="tvx-eav-empty">The source Builder / Workspace changed after this model was loaded. Reload the current model before running or exporting a combination envelope.</div>');
      updateButtons();
    }
    function loadBuilder() {
      const current=root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V163?.getModel?.();
      if(!current)throw new Error('No current v163 frame model found. Generate a frame first in 02 · FRAME MODEL BUILDER.');
      acceptModel(current,'Current v163 Frame Model Builder');
    }
    async function importFile(file) {
      if(!file)throw new Error('Choose a JSON model file first.');
      if(file.size>5*1024*1024)throw new Error('Model JSON exceeds the 5 MB safety limit.');
      const raw=JSON.parse(await file.text());
      acceptModel(raw,file.name);
    }
    async function loadWorkspace() {
      const id=$('tvxEavV164WorkspaceFile')?.value;
      if(!id)throw new Error('Select a JSON file from the Project Workspace first.');
      const record=(root.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.()?.files||[]).find(f=>String(f.id)===String(id));
      if(!record?.file?.text)throw new Error('The selected Workspace file does not expose readable browser File bytes; use the direct JSON import control.');
      await importFile(record.file);
    }
    function run() {
      if(!state.model)throw new Error('Load a generated or uploaded structural model first.');
      if(state.stale)throw new Error('The source model is stale. Reload the current Builder or Workspace JSON before analysis.');
      const rows=readRows();
      const result=analyzeCombinationMatrix(state.model,rows,solver,root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V162);
      state.analysis=result;
      root.dispatchEvent?.(new CustomEvent('tvx:engineering-analysis-envelope-updated',{detail:{version:VERSION,status:result.status,combinationCount:result.report.results.length,memberCount:result.memberEnvelopes.length}}));
      const eqRows=result.equilibrium.map(e=>`<tr><td>${esc(e.combo)}</td><td><span class="tvx-eav-v164-pill ${e.status.toLowerCase()}">${esc(e.status)}</span></td><td>${e.evidenceComplete?Number(e.forceResidual).toExponential(3):'N/A'}</td><td>${e.evidenceComplete?Number(e.momentResidual).toExponential(3):'N/A'}</td></tr>`).join('');
      const envRows=result.memberEnvelopes.map(m=>`<tr><td>${esc(m.id)}</td><td>${esc(m.ni)}–${esc(m.nj)}</td><td>${fmt(m.shearKN?.value,5)}<small>${esc(m.shearKN?.combination||'')}</small></td><td>${fmt(m.momentKNm?.value,5)}<small>${esc(m.momentKNm?.combination||'')}</small></td><td>${fmt((m.displacementM?.value||0)*1000,5)}</td><td>${fmt(m.elasticStressMPa?.value,5)}</td><td>${fmt(m.axialKN?.value,5)}</td></tr>`).join('');
      const driftRows=result.storeyDrift.map(d=>`<tr><td>${d.storey}</td><td>${fmt(d.xM,3)}</td><td>${fmt(d.driftM*1000,5)}</td><td>${d.driftRatio>0?`1 / ${fmt(1/d.driftRatio,2)}`:'0'}</td><td>${esc(d.combination)}</td></tr>`).join('');
      setHtml('tvxEavV164Results',`<div class="tvx-eav-v164-audit-summary"><b>ANALYSIS ${esc(result.status)} · ${result.report.results.length} COMBINATIONS · ${result.memberEnvelopes.length} MEMBER ENVELOPES</b><small>${esc(result.report.solver)} · Benchmark and equilibrium checks do not prove code compliance.</small></div><h5>GLOBAL EQUILIBRIUM BY COMBINATION</h5><div class="tvx-eav-v164-tablewrap"><table class="tvx-eav-table"><thead><tr><th>Combination</th><th>Status</th><th>Relative force residual</th><th>Relative moment residual</th></tr></thead><tbody>${eqRows}</tbody></table></div><h5>MEMBER DEMAND ENVELOPES</h5><div class="tvx-eav-v164-tablewrap"><table class="tvx-eav-table"><thead><tr><th>Member</th><th>Nodes</th><th>Max |V| kN</th><th>Max |M| kN·m</th><th>Max disp. mm</th><th>Elastic stress MPa</th><th>Max |N| kN</th></tr></thead><tbody>${envRows}</tbody></table></div><h5>INTER-STOREY DRIFT DEMAND · NOT A CODE PASS/FAIL</h5><div class="tvx-eav-v164-tablewrap"><table class="tvx-eav-table"><thead><tr><th>Storey</th><th>Frame X m</th><th>Drift mm</th><th>Drift ratio</th><th>Governing combination</th></tr></thead><tbody>${driftRows||'<tr><td colspan="5">No matching adjacent storey node pairs found.</td></tr>'}</tbody></table></div><p class="tvx-eav-muted">Elastic stress is a solver response estimate, not material capacity. Member envelopes are demand envelopes only. The drift ratio is not compared to a selected design-code limit.</p>`);
      setStatus(`${result.status} · ${result.report.results.length} CASES`,result.status==='RESPONSE CHECKS PASS'?'good':'warn');
      updateButtons();
      return result;
    }
    function download(name,body,type) {
      const blob=new root.Blob([body],{type}),url=root.URL.createObjectURL(blob),a=doc.createElement('a');
      a.href=url;a.download=name;doc.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),10000);
    }
    card.addEventListener('click',async event=>{
      const button=event.target.closest('button');
      if(!button)return;
      try {
        if(button.id==='tvxEavV164LoadBuilder')loadBuilder();
        else if(button.id==='tvxEavV164LoadWorkspace'){button.disabled=true;await loadWorkspace();button.disabled=false;}
        else if(button.id==='tvxEavV164AddCombo'){
          state.rows=readRows();if(state.rows.length>=MAX_COMBINATIONS)throw new Error(`Maximum ${MAX_COMBINATIONS} combinations supported.`);
          state.rows.push({name:`USER FACTOR SET ${state.rows.length+1}`,D:1,L:0,W:0});renderRows();state.analysis=null;updateButtons();
        } else if(button.dataset.v164Remove!==undefined){
          state.rows=readRows();if(state.rows.length<=1)throw new Error('At least one combination row is required.');state.rows.splice(Number(button.dataset.v164Remove),1);renderRows();state.analysis=null;updateButtons();
        } else if(button.id==='tvxEavV164Run'){button.disabled=true;try{run();}finally{button.disabled=false;}}
        else if(button.id==='tvxEavV164Csv')download('TERRAVEX-v164-MEMBER-DEMAND-ENVELOPES.csv',envelopeCsv(state.analysis),'text/csv;charset=utf-8');
        else if(button.id==='tvxEavV164Report')download('TERRAVEX-v164-COMBINATION-ENVELOPE-REPORT.html',combinationReportHtml(state.analysis),'text/html;charset=utf-8');
      } catch(error) { setStatus(`BLOCKED · ${error.message||error}`,'warn');toast(error.message||String(error));const csv=$('tvxEavV164Csv');if(csv)csv.disabled=true;const report=$('tvxEavV164Report');if(report)report.disabled=true; }
    });
    builderPanel.addEventListener('input',event=>{
      if(event.target?.matches?.('[data-eav-builder-input]'))markStale('builder input changed');
    });
    builderPanel.addEventListener('click',event=>{
      const id=event.target?.closest?.('button')?.id;
      if(['tvxEavBGenerate','tvxEavBGenerateAdd','tvxEavBClear'].includes(id))markStale('builder model regenerated or cleared');
    });
    root.addEventListener?.('tvx:engineering-workspace-updated',()=>markStale('Project Workspace updated'));
    card.querySelector('#tvxEavV164File')?.addEventListener('change',async event=>{
      try{await importFile(event.target.files?.[0]);}catch(error){setStatus(`IMPORT BLOCKED · ${error.message}`,'warn');toast(error.message);}
      event.target.value='';
    });
    card.querySelector('#tvxEavV164WorkspaceFile')?.addEventListener('focus',loadWorkspaceChoices);
    card.querySelector('#tvxEavV164WorkspaceFile')?.addEventListener('click',loadWorkspaceChoices);
    card.querySelector('#tvxEavV164ComboRows')?.addEventListener('input',()=>{state.analysis=null;updateButtons();setStatus('COMBINATION INPUT CHANGED · RE-RUN REQUIRED','partial');});
    root.TERRAVEX_ENGINEERING_LOAD_COMBINATION_ENVELOPE_V164={version:VERSION,auditModel,validateCombinationRows,modelWithCombinations,equilibriumAudit,buildMemberEnvelopes,buildStoreyDriftDemand,analyzeCombinationMatrix,envelopeCsv,combinationReportHtml,getState:()=>({version:VERSION,modelLoaded:!!state.model,source:state.source,combinationCount:state.rows.length,stale:state.stale,analysisStatus:state.analysis?.status||'NOT_RUN'}),getAnalysisSnapshot:()=>state.analysis&&!state.stale?clone(state.analysis):null,getModelSnapshot:()=>state.model?clone(state.model):null};
    return true;
  }

  return {version:VERSION,MAX_COMBINATIONS,auditModel,validateCombinationRows,modelWithCombinations,equilibriumAudit,buildMemberEnvelopes,buildStoreyDriftDemand,analyzeCombinationMatrix,envelopeCsv,combinationReportHtml,mount};
});
