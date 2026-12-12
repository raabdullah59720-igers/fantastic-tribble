/* TERRAVEX Computational Design & CAD Detail Core v113.2 / integrated v166.0.0
 * Source/response integrity, A3 sheet-wise R12 DXF and cryptographic delivery evidence.
 * Uses existing v92 planar frame + v164 response envelope; NOT a new FEM or code-design solver.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113 = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const VERSION = '113.2.0';
  const RELEASE = '166.0.0';
  const EPS = 1e-9;
  const SHEET_W = 420;
  const SHEET_H = 297;
  const SHEET_GAP_X = 10;
  const SHEET_GAP_Y = 10;
  const MAX_NODES = 20;
  const MAX_MEMBERS = 24;
  const SUPPORTS = new Set(['fixed','pin','rollerY','rollerX','free']);
  const LAYERS = [
    ['TVX-BORDER',7,'CONTINUOUS'],['TVX-TITLE',7,'CONTINUOUS'],['TVX-TEXT',7,'CONTINUOUS'],
    ['TVX-GRID',8,'DASHED'],['TVX-MEMBER',4,'CONTINUOUS'],['TVX-NODE',3,'CONTINUOUS'],
    ['TVX-SUPPORT',6,'CONTINUOUS'],['TVX-DIMENSION',2,'CONTINUOUS'],['TVX-LOAD',1,'CONTINUOUS'],
    ['TVX-REACTION',5,'CONTINUOUS'],['TVX-RESULT',3,'CONTINUOUS'],['TVX-DIAGRAM',4,'CONTINUOUS'],
    ['TVX-SCHEDULE',7,'CONTINUOUS'],['TVX-CHECK',1,'CONTINUOUS'],['TVX-AXIS',8,'CONTINUOUS'],
    ['TVX-LEADER',6,'CONTINUOUS'],['TVX-POINT',2,'CONTINUOUS'],['TVX-NOTE',7,'CONTINUOUS']
  ];

  const clone = value => JSON.parse(JSON.stringify(value));
  const isFiniteNumber = value => Number.isFinite(Number(value));
  const nval = (value, label) => {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(`${label} is missing or non-finite.`);
    return n;
  };
  const fmt = (value, dp = 3) => Number.isFinite(Number(value)) ? Number(value).toFixed(dp) : 'N/A';
  const ascii = value => String(value == null ? '' : value)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[²]/g,'2').replace(/[³]/g,'3').replace(/[×]/g,'x')
    .replace(/[–—]/g,'-').replace(/[“”]/g,'"').replace(/[‘’]/g,"'")
    .replace(/[^\x20-\x7E]/g,' ').replace(/[\\{}<>\[\]`]/g,' ')
    .replace(/\s+/g,' ').trim().slice(0,240);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const cleanName = value => ascii(value).replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60) || 'TERRAVEX';
  const modelNodeMap = model => new Map((model.nodes || []).map(n => [String(n.id),n]));

  function auditModel(model, analysis) {
    const checks = [];
    const add = (id,label,status,detail) => checks.push({id,label,status,detail});
    const nearNumber = (a,b,tol=1e-8) => Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Math.abs(Number(a)-Number(b)) <= tol*Math.max(1,Math.abs(Number(a)),Math.abs(Number(b)));
    if (!model || typeof model !== 'object' || Array.isArray(model)) throw new Error('A source structural model is required.');
    const nodes = Array.isArray(model.nodes) ? model.nodes : [];
    const members = Array.isArray(model.members) ? model.members : [];
    if (nodes.length < 2 || nodes.length > MAX_NODES) add('NODE-COUNT','Node count','BLOCKED',`${nodes.length} nodes; supported v92 range is 2-${MAX_NODES}.`);
    else add('NODE-COUNT','Node count','PASS',`${nodes.length} nodes.`);
    if (members.length < 1 || members.length > MAX_MEMBERS) add('MEMBER-COUNT','Member count','BLOCKED',`${members.length} members; supported v92 range is 1-${MAX_MEMBERS}.`);
    else add('MEMBER-COUNT','Member count','PASS',`${members.length} members.`);
    const ids = new Set(); let invalidNode = 0, duplicateNode = 0;
    nodes.forEach(node => {
      const id = String(node && node.id != null ? node.id : '');
      if (!id || ids.has(id)) duplicateNode++;
      ids.add(id);
      if (!isFiniteNumber(node && node.x) || !isFiniteNumber(node && node.y)) invalidNode++;
      if (!SUPPORTS.has(String(node && node.support || 'free'))) invalidNode++;
    });
    add('NODE-DATA','Unique node IDs, finite coordinates and recognized supports',duplicateNode === 0 && invalidNode === 0 ? 'PASS' : 'BLOCKED',`${duplicateNode} duplicate/blank IDs; ${invalidNode} invalid coordinate/support values.`);
    const nodeMap = modelNodeMap(model), memberIds = new Set(); let duplicateMember = 0, badReference = 0, badProperties = 0, zeroLength = 0;
    members.forEach(member => {
      const id = String(member && member.id != null ? member.id : '');
      if (!id || memberIds.has(id)) duplicateMember++;
      memberIds.add(id);
      const a = nodeMap.get(String(member && member.ni)), b = nodeMap.get(String(member && member.nj));
      if (!a || !b || String(member.ni) === String(member.nj)) { badReference++; return; }
      const length = Math.hypot(Number(b.x)-Number(a.x), Number(b.y)-Number(a.y));
      if (!(length > EPS)) zeroLength++;
      for (const key of ['E_GPa','A_mm2','I_mm4','depth_mm']) if (!(Number(member[key]) > 0) || !Number.isFinite(Number(member[key]))) badProperties++;
    });
    add('MEMBER-DATA','Unique member IDs and valid node references',duplicateMember === 0 && badReference === 0 && zeroLength === 0 ? 'PASS' : 'BLOCKED',`${duplicateMember} duplicate IDs; ${badReference} invalid references; ${zeroLength} zero-length members.`);
    add('SECTION-PROPERTIES','Finite positive E, A, I and section depth',badProperties === 0 ? 'PASS' : 'BLOCKED',`${badProperties} invalid section-property values.`);
    const units = String(model.units || '');
    const normalizedUnits = units.toLowerCase().replace(/\s+/g,'').replace(/[–—]/g,'-');
    const supportedUnits = new Set(['m-kn','m/kn','metre-kn','meter-kn','metres-kn','meters-kn']);
    const unitsValid = supportedUnits.has(normalizedUnits);
    add('UNITS','Source model unit declaration',unitsValid ? 'PASS' : 'BLOCKED',unitsValid ? `Source declares ${units}; source geometry is metres and actions are kN / kN-m. DXF geometry is converted to millimetres.` : `Unsupported or missing source units (${units || 'NOT DECLARED'}). The drawing engine requires an explicit metre-kN model because it must not guess a conversion.`);
    const resultRows = analysis && analysis.report && Array.isArray(analysis.report.results) ? analysis.report.results : [];
    const finiteKeys = (obj,keys) => !!obj && keys.every(key => Number.isFinite(Number(obj[key])));
    const memberResultsValid = resultRows.length > 0 && resultRows.every(result =>
      Array.isArray(result.memberResults) && result.memberResults.length === members.length &&
      result.memberResults.every(member => finiteKeys(member,['maxAbsShearKN','maxAbsMomentKNm','maxDeflectionM','maxElasticExtremeFibreStressMPa']) &&
        finiteKeys(member.localEndForces,['Ni','Vi','Mi','Nj','Vj','Mj']) &&
        Array.isArray(member.diagram) && member.diagram.length >= 2 && member.diagram.every(point=>finiteKeys(point,['x','N','V','M','localDeflection']))) &&
      Array.isArray(result.nodeResults) && result.nodeResults.length === nodes.length &&
      result.nodeResults.every(node=>finiteKeys(node,['rx','ry','rm','ux','uy','rz']))
    );
    add('ANALYSIS-RESULTS','Complete finite solver response data',memberResultsValid ? 'PASS' : 'BLOCKED',`${resultRows.length} combination result(s); every source member must have six finite local end actions and finite N/V/M/deflection samples, and every source node must have finite reaction/displacement values.`);
    const responseMappingValid = resultRows.length === (Array.isArray(model.combos) ? model.combos.length : 0) && resultRows.every((result, comboIndex) => {
      const expectedCombo = model.combos[comboIndex];
      if (!expectedCombo || !result.combo || String(result.combo.name) !== String(expectedCombo.name) ||
          !['D','L','W'].every(k => nearNumber(result.combo[k] ?? 0, expectedCombo[k] ?? 0))) return false;
      const nodeRows = Array.isArray(result.nodeResults) ? result.nodeResults : [];
      const memberRows = Array.isArray(result.memberResults) ? result.memberResults : [];
      const nodeIds = nodeRows.map(row => String(row && row.id != null ? row.id : ''));
      const memberIds = memberRows.map(row => String(row && row.id != null ? row.id : ''));
      if (new Set(nodeIds).size !== nodeIds.length || new Set(memberIds).size !== memberIds.length) return false;
      if (nodeIds.length !== nodes.length || !nodes.every(node => nodeIds.includes(String(node.id)))) return false;
      if (memberIds.length !== members.length || !members.every(member => memberIds.includes(String(member.id)))) return false;
      return members.every(sourceMember => {
        const response = memberRows.find(row => String(row.id) === String(sourceMember.id));
        const ni = nodeMap.get(String(sourceMember.ni)), nj = nodeMap.get(String(sourceMember.nj));
        if (!response || !ni || !nj || String(response.ni) !== String(sourceMember.ni) || String(response.nj) !== String(sourceMember.nj)) return false;
        const expectedLength = Math.hypot(Number(nj.x)-Number(ni.x), Number(nj.y)-Number(ni.y));
        if (!nearNumber(response.L, expectedLength)) return false;
        const samples = Array.isArray(response.diagram) ? response.diagram : [];
        if (samples.length < 2) return false;
        let previousX = -Infinity;
        for (const point of samples) {
          const x = Number(point.x);
          if (!Number.isFinite(x) || x < -1e-8 || x > expectedLength + 1e-8 || x <= previousX + 1e-12) return false;
          if (point.ratio != null && (!Number.isFinite(Number(point.ratio)) || Number(point.ratio) < -1e-8 || Number(point.ratio) > 1+1e-8)) return false;
          previousX = x;
        }
        return Math.abs(Number(samples[0].x)) <= 1e-8 && Math.abs(Number(samples[samples.length-1].x)-expectedLength) <= 1e-8;
      });
    });
    add('RESPONSE-MAPPING','Combination / node / member response identity and diagram station coverage',responseMappingValid ? 'PASS' : 'BLOCKED',responseMappingValid ? 'Every ordered combination maps to its exact source name/factors; every node/member response ID is unique and complete; member endpoints, length and ordered diagram stations match source geometry.' : 'A combination, node ID, member ID, end-node reference, member length or diagram station sequence is missing, duplicated or inconsistent with the analyzed source model.');
    const envelopes = analysis && Array.isArray(analysis.memberEnvelopes) ? analysis.memberEnvelopes : [];
    const envelopeValid = envelopes.length===members.length && members.every(member=>{
      const env=envelopes.find(row=>String(row.id)===String(member.id));
      return !!env && finiteKeys(env.axialKN,['value']) && finiteKeys(env.shearKN,['value']) && finiteKeys(env.momentKNm,['value']) && finiteKeys(env.displacementM,['value']) && finiteKeys(env.elasticStressMPa,['value']);
    });
    add('DEMAND-ENVELOPES','Member response demand envelope coverage',envelopeValid?'PASS':'BLOCKED',`${envelopes.length}/${members.length} source members have finite axial, shear, moment, displacement and elastic stress envelope values.`);
    const resultModel = analysis && analysis.report && analysis.report.model;
    const resultUnits = String(resultModel?.units||'').toLowerCase().replace(/\s+/g,'').replace(/[–—]/g,'-');
    const resultUnitsValid = supportedUnits.has(resultUnits);
    const near = (a,b) => Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Math.abs(Number(a)-Number(b)) <= 1e-9*Math.max(1,Math.abs(Number(a)),Math.abs(Number(b)));
    const sameLoads = (a,b) => {
      const aa=Array.isArray(a)?a:[],bb=Array.isArray(b)?b:[];
      return aa.length===bb.length && aa.every((x,i)=>String(x.case)===String(bb[i].case) && ['fx','fy','mz'].every(k=>near(x[k]??0,bb[i][k]??0)));
    };
    const samePoints = (a,b) => {
      const aa=Array.isArray(a)?a:[],bb=Array.isArray(b)?b:[];
      return aa.length===bb.length && aa.every((x,i)=>String(x.case)===String(bb[i].case) && near(x.P,bb[i].P) && near(x.ratio,bb[i].ratio));
    };
    const suppliedCombos = Array.isArray(model.combos) ? model.combos : [];
    const solvedCombos = Array.isArray(resultModel?.combos) ? resultModel.combos : [];
    const combosMatch = suppliedCombos.length === solvedCombos.length && suppliedCombos.every((c,i)=>{
      const r=solvedCombos[i];return !!r && String(c.name)===String(r.name) && ['D','L','W'].every(k=>near(c[k]??0,r[k]??0));
    }) && resultRows.length === solvedCombos.length;
    const modelMatches = !!resultModel && resultUnitsValid && resultModel.nodeCount === nodes.length && resultModel.memberCount === members.length && combosMatch &&
      nodes.every(n => {const r=(resultModel.nodes||[]).find(x=>String(x.id)===String(n.id));return !!r && near(n.x,r.x) && near(n.y,r.y) && String(n.support||'free')===String(r.support||'free') && sameLoads(n.loads,r.loads);}) &&
      members.every(m => {const r=(resultModel.members||[]).find(x=>String(x.id)===String(m.id));return !!r && String(m.ni)===String(r.ni) && String(m.nj)===String(r.nj) && ['E_GPa','A_mm2','I_mm4','depth_mm'].every(k=>near(m[k],r[k])) && ['D','L','W'].every(k=>near(m.udl?.[k]??0,r.udl?.[k]??0)) && samePoints(m.pointLoads,r.pointLoads);});
    add('MODEL-REVISION','Analysis result / source model identity',modelMatches ? 'PASS' : 'BLOCKED',modelMatches ? 'Coordinates, units, supports, nodal actions, member connectivity, section properties, member actions and ordered load-combination factors match the analyzed solver model.' : 'The analyzed solver model differs from the CAD source in one or more coordinates, supports, loads, connections, section properties, member actions or combination factors. Refresh analysis before producing detail drawings.');
    const eq = Array.isArray(analysis && analysis.equilibrium) ? analysis.equilibrium : [];
    const eqPass = eq.length === resultRows.length && eq.length > 0 && eq.every(row => row.evidenceComplete === true && row.status === 'PASS');
    add('EQUILIBRIUM','Global equilibrium evidence',eqPass ? 'PASS' : 'CHECK',`${eq.filter(x=>x.status==='PASS').length}/${eq.length} combination(s) pass stored force/moment residual checks. This is not a stability or code-compliance proof.`);
    const equilibriumRecalculated = eq.length === resultRows.length && eq.length > 0 && eq.every((row,i) => {
      const result = resultRows[i], raw = result && result.equilibrium;
      if (!raw || !row || String(row.combo) !== String(result.combo?.name)) return false;
      const required = ['appliedFxKN','appliedFyKN','appliedMomentAboutOriginKNm','reactionFxKN','reactionFyKN','reactionMomentAboutOriginKNm','residualFxKN','residualFyKN','residualMomentKNm'];
      if (!required.every(k => Number.isFinite(Number(raw[k])))) return false;
      const rf = Number(raw.appliedFxKN)+Number(raw.reactionFxKN);
      const ry = Number(raw.appliedFyKN)+Number(raw.reactionFyKN);
      const rm = Number(raw.appliedMomentAboutOriginKNm)+Number(raw.reactionMomentAboutOriginKNm);
      const forceScale=Math.max(1,Math.abs(raw.appliedFxKN),Math.abs(raw.appliedFyKN),Math.abs(raw.reactionFxKN),Math.abs(raw.reactionFyKN));
      const momentScale=Math.max(1,Math.abs(raw.appliedMomentAboutOriginKNm),Math.abs(raw.reactionMomentAboutOriginKNm));
      const f=Math.max(Math.abs(rf),Math.abs(ry))/forceScale, m=Math.abs(rm)/momentScale;
      return nearNumber(raw.residualFxKN,rf,1e-7) && nearNumber(raw.residualFyKN,ry,1e-7) && nearNumber(raw.residualMomentKNm,rm,1e-7) &&
        Number(row.forceResidual) === f && Number(row.momentResidual) === m && row.evidenceComplete === true && row.status === (f<=1e-8 && m<=1e-8 ? 'PASS' : 'CHECK');
    });
    add('EQUILIBRIUM-RECALC','Independent equilibrium residual recomputation',equilibriumRecalculated ? 'PASS' : 'BLOCKED',equilibriumRecalculated ? 'Recomputed global force and moment residuals agree with raw solver records and the v164 audit summary for each named combination.' : 'The equilibrium summary does not reconcile to raw solver applied-load and reaction totals.');
    const recomputedEnvelopes = new Map();
    for (const result of resultRows) for (const member of (result.memberResults||[])) {
      const rec = recomputedEnvelopes.get(String(member.id)) || { id:String(member.id), ni:String(member.ni), nj:String(member.nj), lengthM:Number(member.L) };
      const metrics = [
        ['shearKN',Math.abs(Number(member.maxAbsShearKN)||0)],
        ['momentKNm',Math.abs(Number(member.maxAbsMomentKNm)||0)],
        ['displacementM',Math.abs(Number(member.maxDeflectionM)||0)],
        ['elasticStressMPa',Math.abs(Number(member.maxElasticExtremeFibreStressMPa)||0)],
        ['axialKN',Math.max(0,...(member.diagram||[]).map(point=>Math.abs(Number(point.N)||0)))]
      ];
      metrics.forEach(([key,value])=>{if(!rec[key]||value>rec[key].value)rec[key]={value,combination:String(result.combo?.name||'Combination')};});
      recomputedEnvelopes.set(String(member.id),rec);
    }
    const envelopeReconciled = envelopes.length === members.length && members.every(member => {
      const supplied=envelopes.find(row=>String(row.id)===String(member.id)), expected=recomputedEnvelopes.get(String(member.id));
      if(!supplied||!expected||String(supplied.ni)!==String(expected.ni)||String(supplied.nj)!==String(expected.nj)||!nearNumber(supplied.lengthM,expected.lengthM))return false;
      return ['axialKN','shearKN','momentKNm','displacementM','elasticStressMPa'].every(key=>
        !!supplied[key] && !!expected[key] && nearNumber(supplied[key].value,expected[key].value) && String(supplied[key].combination)===String(expected[key].combination));
    });
    add('ENVELOPE-RECALC','Demand envelope reconciliation against raw combination results',envelopeReconciled ? 'PASS' : 'BLOCKED',envelopeReconciled ? 'Axial, shear, moment, displacement and elastic-stress envelope values and governing combination names agree with recomputed source response maxima.' : 'One or more member demand envelope values, endpoints, lengths or governing combination names do not reconcile with the raw response results.');
    const recomputedDrift=[];
    const levels=[...new Set(nodes.map(node=>Number(node.y)))].filter(Number.isFinite).sort((a,b)=>a-b);
    for(let i=0;i<levels.length-1;i++){
      const y0=levels[i],y1=levels[i+1],height=y1-y0;if(!(height>EPS))continue;
      const lower=nodes.filter(node=>Math.abs(Number(node.y)-y0)<=EPS);
      for(const low of lower){
        const high=nodes.find(node=>Math.abs(Number(node.y)-y1)<=EPS&&Math.abs(Number(node.x)-Number(low.x))<=EPS);if(!high)continue;
        let governing={driftM:0,driftRatio:0,combination:'—'};
        for(const result of resultRows){const n0=(result.nodeResults||[]).find(node=>String(node.id)===String(low.id)),n1=(result.nodeResults||[]).find(node=>String(node.id)===String(high.id));if(!n0||!n1)continue;const drift=Math.abs(Number(n1.ux)-Number(n0.ux));if(drift>governing.driftM)governing={driftM:drift,driftRatio:drift/height,combination:String(result.combo?.name||'Combination')};}
        recomputedDrift.push({storey:i+1,xM:Number(low.x),lowerNode:String(low.id),upperNode:String(high.id),heightM:height,...governing});
      }
    }
    const suppliedDrift=Array.isArray(analysis?.storeyDrift)?analysis.storeyDrift:[];
    const driftReconciled=suppliedDrift.length===recomputedDrift.length&&suppliedDrift.every((row,i)=>{const exp=recomputedDrift[i];return !!exp&&Number(row.storey)===exp.storey&&String(row.lowerNode)===exp.lowerNode&&String(row.upperNode)===exp.upperNode&&String(row.combination)===exp.combination&&nearNumber(row.xM,exp.xM)&&nearNumber(row.heightM,exp.heightM)&&nearNumber(row.driftM,exp.driftM)&&nearNumber(row.driftRatio,exp.driftRatio);});
    add('DRIFT-RECALC','Inter-storey drift reconciliation against node displacements',driftReconciled ? 'PASS' : 'BLOCKED',driftReconciled ? 'Reported drift rows reconcile to the source node coordinates and combination node displacements.' : 'Storey drift schedule does not reconcile to matching source node pairs and node response displacements.');
    const diagnosticStatus=String(analysis?.modelAudit?.status||analysis?.modelAudit?.overallStatus||'');
    add('MODEL-DIAGNOSTICS','Upstream model diagnostics',diagnosticStatus==='BLOCKED'?'BLOCKED':diagnosticStatus==='CHECK'?'CHECK':'PASS',`Upstream v164 model diagnostic status: ${diagnosticStatus||'not reported'}. A CHECK state is retained as a review warning and is not promoted to approval.`);
    const blocked = checks.some(x => x.status === 'BLOCKED');
    return { version:VERSION, release:RELEASE, status:blocked ? 'BLOCKED' : checks.some(x=>x.status==='CHECK') ? 'CHECK' : 'SOURCE / RESPONSE CHECKS PASS', checks, nodeCount:nodes.length, memberCount:members.length, combinationCount:resultRows.length, units, outputUnits:'mm' };
  }

  function makeDxfWriter() {
    const entities = [];
    let minX = Infinity, minY = Infinity, minZ = 0, maxX = -Infinity, maxY = -Infinity, maxZ = 0;
    let count = 0;
    const num = v => {
      const n = Number(v);
      if (!Number.isFinite(n)) throw new Error('DXF generation encountered a non-finite coordinate/value.');
      return String(Number(n.toFixed(6)));
    };
    const touch = (x,y,z=0) => { minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z); };
    const pair = (c,v) => entities.push(String(c),String(v));
    function line(x1,y1,x2,y2,layer='TVX-MEMBER',z1=0,z2=z1) {
      [x1,y1,x2,y2,z1,z2].forEach(v=>{if(!Number.isFinite(Number(v)))throw new Error('Non-finite DXF LINE coordinate.');});
      pair(0,'LINE');pair(8,layer);pair(10,num(x1));pair(20,num(y1));pair(30,num(z1));pair(11,num(x2));pair(21,num(y2));pair(31,num(z2));touch(x1,y1,z1);touch(x2,y2,z2);count++;
    }
    function circle(x,y,r,layer='TVX-NODE',z=0) {
      if (!(r>0)) return;
      pair(0,'CIRCLE');pair(8,layer);pair(10,num(x));pair(20,num(y));pair(30,num(z));pair(40,num(r));touch(x-r,y-r,z);touch(x+r,y+r,z);count++;
    }
    function text(value,x,y,height=2,layer='TVX-TEXT',rotation=0,z=0) {
      const t=ascii(value); if(!t)return;
      pair(0,'TEXT');pair(8,layer);pair(10,num(x));pair(20,num(y));pair(30,num(z));pair(40,num(Math.max(.8,height)));pair(1,t);pair(50,num(rotation));touch(x,y,z);touch(x+Math.max(2,t.length*height*.62),y+height,z);count++;
    }
    function polyline(points,layer='TVX-DIAGRAM',z=0) {
      for(let i=1;i<points.length;i++)line(points[i-1][0],points[i-1][1],points[i][0],points[i][1],layer,z,z);
    }
    function arrow(x1,y1,x2,y2,layer='TVX-LOAD',size=2,z=0) {
      line(x1,y1,x2,y2,layer,z,z);
      const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,px=-uy,py=ux;
      line(x2,y2,x2-ux*size+px*size*.42,y2-uy*size+py*size*.42,layer,z,z);
      line(x2,y2,x2-ux*size-px*size*.42,y2-uy*size-py*size*.42,layer,z,z);
    }
    function dashedLine(x1,y1,x2,y2,layer='TVX-GRID',dash=3,gap=1.8) {
      const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy);if(L<=EPS)return;
      const ux=dx/L,uy=dy/L;let s=0;
      while(s<L){const e=Math.min(L,s+dash);line(x1+ux*s,y1+uy*s,x1+ux*e,y1+uy*e,layer);s=e+gap;}
    }
    function dimensionH(x1,x2,y,base,label) {
      const tick=1.8;
      line(x1,base,x1,y+3,'TVX-DIMENSION');line(x2,base,x2,y+3,'TVX-DIMENSION');
      line(x1,y,x2,y,'TVX-DIMENSION');
      arrow(x1+4,y,x1,y,'TVX-DIMENSION',1.8);arrow(x2-4,y,x2,y,'TVX-DIMENSION',1.8);
      line(x1-tick,y-tick,x1+tick,y+tick,'TVX-DIMENSION');line(x2-tick,y-tick,x2+tick,y+tick,'TVX-DIMENSION');
      const str=ascii(label);text(str,(x1+x2)/2-str.length*1.0,y+2.2,2,'TVX-DIMENSION');
    }
    function dimensionV(y1,y2,x,base,label) {
      line(base,y1,x-3,y1,'TVX-DIMENSION');line(base,y2,x-3,y2,'TVX-DIMENSION');line(x,y1,x,y2,'TVX-DIMENSION');
      arrow(x,y1+4,x,y1,'TVX-DIMENSION',1.8);arrow(x,y2-4,x,y2,'TVX-DIMENSION',1.8);
      const str=ascii(label);text(str,x-2,(y1+y2)/2-str.length*.55,2,'TVX-DIMENSION',90);
    }
    function finish(boundsOverride) {
      const ex = boundsOverride || (Number.isFinite(minX) ? {minX,minY,minZ,maxX,maxY,maxZ} : {minX:0,minY:0,minZ:0,maxX:1,maxY:1,maxZ:0});
      const header=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1009','9','$INSUNITS','70','4','9','$MEASUREMENT','70','1','9','$EXTMIN','10',num(ex.minX),'20',num(ex.minY),'30',num(ex.minZ),'9','$EXTMAX','10',num(ex.maxX),'20',num(ex.maxY),'30',num(ex.maxZ),'0','ENDSEC'];
      const tables=['0','SECTION','2','TABLES','0','TABLE','2','LTYPE','70','2','0','LTYPE','2','CONTINUOUS','70','0','3','Solid line','72','65','73','0','40','0','0','LTYPE','2','DASHED','70','0','3','Dashed __ __','72','65','73','2','40','6','49','4','74','0','49','-2','74','0','0','ENDTAB','0','TABLE','2','LAYER','70',String(LAYERS.length)];
      LAYERS.forEach(([name,color,lt])=>tables.push('0','LAYER','2',name,'70','0','62',String(color),'6',lt));
      tables.push('0','ENDTAB','0','ENDSEC');
      return {text:[...header,...tables,'0','SECTION','2','ENTITIES',...entities,'0','ENDSEC','0','EOF'].join('\r\n')+'\r\n',entityCount:count,extents:ex,layerCount:LAYERS.length,acadVersion:'AC1009',insUnits:4};
    }
    return {line,circle,text,polyline,arrow,dashedLine,dimensionH,dimensionV,finish};
  }

  function addSheetFrame(w, originX, originY, meta) {
    const x=originX+5,y=originY+5;
    w.line(x,y,x+410,y,'TVX-BORDER');w.line(x+410,y,x+410,y+287,'TVX-BORDER');w.line(x+410,y+287,x,y+287,'TVX-BORDER');w.line(x,y+287,x,y,'TVX-BORDER');
    w.line(x,y+25,x+410,y+25,'TVX-TITLE');w.line(x+290,y,x+290,y+25,'TVX-TITLE');w.line(x+350,y,x+350,y+25,'TVX-TITLE');
    w.text('TERRAVEX APEX / COMPUTATIONAL DESIGN & ENGINEERING DETAIL',x+4,y+17,3.1,'TVX-TITLE');
    w.text(`PROJECT: ${meta.project}`,x+4,y+9,1.9,'TVX-TITLE');
    w.text(`MODEL: ${meta.title.slice(0,44)}`,x+4,y+3.2,1.45,'TVX-TITLE');
    w.text(`MADE BY: ${meta.author.slice(0,32)}`,x+148,y+3.2,1.45,'TVX-TITLE');
    w.text(`SHEET ${meta.index} / ${meta.total}`,x+294,y+15,2.4,'TVX-TITLE');
    w.text(meta.sheetId,x+294,y+7,1.9,'TVX-TITLE');
    w.text(`UNITS: mm | SOURCE: ${meta.sourceVersion}`,x+354,y+15,1.6,'TVX-TITLE');
    w.text('PRELIMINARY - ENGINEER REVIEW REQUIRED',x+354,y+7,1.35,'TVX-CHECK');
    w.text('A3 LANDSCAPE / MODEL-SPACE SHEET COORDINATES',x+210,y+15,1.05,'TVX-NOTE');
    return {x:x+5,y:y+30,w:400,h:250,originX,originY};
  }
  function drawSheetTitle(w, area, title, subtitle) {
    w.text(title,area.x,area.y+area.h-5,4,'TVX-TITLE');
    if(subtitle)w.text(subtitle,area.x,area.y+area.h-13,1.8,'TVX-NOTE');
    w.text('SCALE: NTS UNLESS GRAPHIC SCALE IS SHOWN',area.x+260,area.y+area.h-23,1.05,'TVX-CHECK');
    w.line(area.x,area.y+area.h-17,area.x+area.w,area.y+area.h-17,'TVX-TITLE');
  }
  function drawSupport(w,x,y,type) {
    const t=String(type||'free');
    if(t==='free')return;
    if(t==='fixed'){
      w.line(x-4,y-2,x+4,y-2,'TVX-SUPPORT');w.line(x-4,y-2,x,y+3,'TVX-SUPPORT');w.line(x,y+3,x+4,y-2,'TVX-SUPPORT');
      for(let k=-3;k<=3;k+=2)w.line(x+k,y-4,x+k-1.8,y-2,'TVX-SUPPORT');
    } else {
      w.line(x-4,y-2,x,y+3,'TVX-SUPPORT');w.line(x,y+3,x+4,y-2,'TVX-SUPPORT');
      w.line(x-5,y-2,x+5,y-2,'TVX-SUPPORT');
      if(t==='rollerY'||t==='rollerX'){w.circle(x-2,y-4,1,'TVX-SUPPORT');w.circle(x+2,y-4,1,'TVX-SUPPORT');}
      w.line(x-5,y-6,x+5,y-6,'TVX-SUPPORT');
    }
    w.text(t.toUpperCase(),x+5,y-5,1.4,'TVX-SUPPORT');
  }
  function nodeLoads(model) {
    const rows=[];
    (model.nodes||[]).forEach(node=>(node.loads||[]).forEach(load=>rows.push({node:String(node.id),case:String(load.case||'?'),fx:Number(load.fx||0),fy:Number(load.fy||0),mz:Number(load.mz||0)})));
    return rows;
  }
  function memberLoads(model) {
    const rows=[];
    (model.members||[]).forEach(member=>{
      for(const lc of ['D','L','W']){const q=Number(member.udl && member.udl[lc] || 0);if(q!==0)rows.push({member:String(member.id),type:'UDL local +Y',case:lc,value:q,unit:'kN/m',position:'FULL LENGTH'});}
      (member.pointLoads||[]).forEach((load,i)=>rows.push({member:String(member.id),type:'POINT local +Y',case:String(load.case||'?'),value:Number(load.P||0),unit:'kN',position:`${fmt(Number(load.ratio||0)*100,2)}%`,ratio:Number(load.ratio||0),index:i+1}));
    });
    return rows;
  }
  function comboRows(analysis) {
    return (analysis.model && analysis.model.combos) || (analysis.report && analysis.report.results || []).map(r=>r.combo) || [];
  }
  function resultsByCombo(analysis) { return (analysis.report && analysis.report.results) || []; }
  function findMemberResult(result,id) { return (result && result.memberResults || []).find(m=>String(m.id)===String(id)) || null; }
  function resultComboName(result) { return String(result && result.combo && result.combo.name || 'UNNAMED'); }

  function buildDrawingPack(model, analysis, options={}) {
    const audit=auditModel(model,analysis);
    const blocking=audit.checks.filter(x=>x.status==='BLOCKED');
    if(blocking.length)throw new Error('Detailed DXF issue blocked: '+blocking.map(x=>x.label).join(', ')+'. Re-run current structural analysis and inspect source model identity.');
    if(!analysis || analysis.finiteResponses===false || audit.combinationCount<1)throw new Error('Detailed DXF requires a current finite v164 response analysis.');
    const rows=resultsByCombo(analysis),combos=comboRows(analysis),nodes=model.nodes||[],members=model.members||[],map=modelNodeMap(model);
    const now=new Date().toISOString();
    const meta={project:ascii(model.project||model.sourceBasis?.project||model.title||'Untitled project'),title:ascii(model.title||'2D Structural Frame'),author:ascii(model.preparedBy||model.sourceBasis?.preparedBy||model.modelGenerator?.configuration?.preparedBy||'ABDULLAH AL RAFI'),sourceVersion:`v92 FEM / v164 envelope`,status:ascii(analysis.status||'REVIEW REQUIRED')};
    const pages=[];
    pages.push({id:'S01',title:'GENERAL ARRANGEMENT / FRAME ELEVATION',draw:(w,a)=>{
      drawSheetTitle(w,a,'S01 - GENERAL ARRANGEMENT / FRAME ELEVATION','Source structural model geometry only. All coordinates are converted from metres to millimetres; no member width/solid shape is inferred.');
      const usable={x:a.x+28,y:a.y+30,w:245,h:185};
      const xs=[...new Set(nodes.map(n=>Number(n.x)))].sort((x,y)=>x-y),ys=[...new Set(nodes.map(n=>Number(n.y)))].sort((x,y)=>x-y);
      const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),spanX=Math.max(1e-6,maxX-minX),spanY=Math.max(1e-6,maxY-minY);
      const scale=Math.min(usable.w/(spanX*1000),usable.h/(spanY*1000));
      const plottedScale=scale<=1?`1:${fmt(1/scale,1)}`:`${fmt(scale,2)}:1`;
      w.text(`GRAPHIC SCALE ${plottedScale} AT A3 1:1 PAPER OUTPUT`,usable.x,usable.y+usable.h+18,1.45,'TVX-CHECK');
      const px=x=>usable.x+(x-minX)*1000*scale,py=y=>usable.y+(y-minY)*1000*scale;
      xs.forEach((x,i)=>{const sx=px(x);w.dashedLine(sx,usable.y-4,sx,usable.y+usable.h+6,'TVX-GRID',3,2);w.circle(sx,usable.y+usable.h+10,3,'TVX-AXIS');w.text(`G${i+1}`,sx-2,usable.y+usable.h+9,1.5,'TVX-AXIS');});
      ys.forEach((y,i)=>{const sy=py(y);w.dashedLine(usable.x-6,sy,usable.x+usable.w+6,sy,'TVX-GRID',3,2);w.circle(usable.x-13,sy,3,'TVX-AXIS');w.text(`L${i}`,usable.x-14,sy-.7,1.3,'TVX-AXIS');});
      members.forEach(member=>{const n1=map.get(String(member.ni)),n2=map.get(String(member.nj));if(!n1||!n2)return;const x1=px(n1.x),y1=py(n1.y),x2=px(n2.x),y2=py(n2.y);w.line(x1,y1,x2,y2,'TVX-MEMBER');const mx=(x1+x2)/2,my=(y1+y2)/2;w.text(String(member.id),mx+1.5,my+2,1.55,'TVX-RESULT');});
      nodes.forEach(node=>{const x=px(node.x),y=py(node.y);w.circle(x,y,1.6,'TVX-NODE');w.text(String(node.id),x+2.2,y+2.2,1.35,'TVX-NODE');drawSupport(w,x,y,node.support);});
      const maxNodeLoad=Math.max(1,...nodeLoads(model).map(r=>Math.hypot(r.fx,r.fy)));
      nodeLoads(model).forEach(load=>{const node=map.get(load.node);if(!node)return;const x=px(node.x),y=py(node.y),len=7+Math.hypot(load.fx,load.fy)/maxNodeLoad*9;if(load.fx!==0)w.arrow(x-Math.sign(load.fx)*len,y,x,y,'TVX-LOAD',2);if(load.fy!==0)w.arrow(x,y-Math.sign(load.fy)*len,x,y,'TVX-LOAD',2);if(load.mz!==0)w.circle(x+5,y+5,3,'TVX-LOAD');w.text(`${load.case}: Fx ${fmt(load.fx,2)} Fy ${fmt(load.fy,2)} Mz ${fmt(load.mz,2)}`,x+7,y+7,1.25,'TVX-LOAD');});
      members.forEach(member=>{
        const p1=map.get(String(member.ni)),p2=map.get(String(member.nj));if(!p1||!p2)return;
        const x1=px(p1.x),y1=py(p1.y),x2=px(p2.x),y2=py(p2.y),dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
        const q=member.udl||{},values=['D','L','W'].filter(k=>Number(q[k]||0)!==0);
        values.forEach((lc,idx)=>{
          const sign=Math.sign(Number(q[lc]));
          for(let j=1;j<=3;j++){const r=j/4,baseX=x1+dx*r,baseY=y1+dy*r,off=7+idx*3,side=-sign;w.arrow(baseX+nx*off*side,baseY+ny*off*side,baseX+nx*1.5*side,baseY+ny*1.5*side,'TVX-LOAD',1.7);}
          w.text(`q${lc}=${fmt(q[lc],2)} kN/m`,(x1+x2)/2+nx*(10+idx*3)*( -sign),(y1+y2)/2+ny*(10+idx*3)*( -sign),1.35,'TVX-LOAD');
        });
        (member.pointLoads||[]).forEach((load,i)=>{
          const ratio=Math.max(0,Math.min(1,Number(load.ratio)||0)),baseX=x1+dx*ratio,baseY=y1+dy*ratio,sign=Math.sign(Number(load.P)||0)||1,side=-sign;
          w.arrow(baseX+nx*12*side,baseY+ny*12*side,baseX+nx*1.5*side,baseY+ny*1.5*side,'TVX-LOAD',2.2);
          w.text(`P${load.case||'?'} ${fmt(load.P,2)} kN @ ${fmt(ratio*100,1)}%`,baseX+nx*14*side+2,baseY+ny*14*side+2,1.25,'TVX-LOAD');
        });
      });
      for(let i=1;i<xs.length;i++)w.dimensionH(px(xs[i-1]),px(xs[i]),usable.y-13,usable.y,`${fmt((xs[i]-xs[i-1])*1000,0)} mm`);
      for(let i=1;i<ys.length;i++)w.dimensionV(py(ys[i-1]),py(ys[i]),usable.x-23,usable.x,`${fmt((ys[i]-ys[i-1])*1000,0)} mm`);
      const sx=a.x+291,sy=a.y+a.h-31;
      w.text('MODEL / DRAWING REGISTER',sx,sy,2.5,'TVX-TITLE');
      const lines=[`Nodes: ${nodes.length}`,`Members: ${members.length}`,`Load combinations: ${rows.length}`,`Input units: ${ascii(model.units||'NOT DECLARED')}`,`DXF units: millimetres`,`Analysis: ${meta.status}`,`Model plane: global XY`, 'Vertical axis: global +Y', 'Members: centreline only', 'Section solids: NOT GENERATED'];
      lines.forEach((t,i)=>w.text(t,sx,sy-9-i*6,1.8,'TVX-SCHEDULE'));
      w.text('SYMBOLS',sx,sy-77,2,'TVX-TITLE');
      w.line(sx,sy-86,sx+15,sy-86,'TVX-MEMBER');w.text('Frame member centreline',sx+19,sy-87,1.6,'TVX-TEXT');
      w.circle(sx+7,sy-98,1.6,'TVX-NODE');w.text('Model node',sx+19,sy-99,1.6,'TVX-TEXT');
      w.arrow(sx+1,sy-112,sx+15,sy-112,'TVX-LOAD',2);w.text('Applied nodal/member action',sx+19,sy-113,1.6,'TVX-TEXT');
      w.text('MODEL LIMITATIONS',sx,sy-129,2,'TVX-CHECK');
      ['2D planar frame only','Not a full 3D building model','No RCC/steel capacity detailing','Verify units and dimensions'].forEach((t,i)=>w.text(t,sx,sy-138-i*6,1.55,'TVX-CHECK'));
    }});

    pages.push({id:'S02',title:'MEMBER / SECTION PROPERTY SCHEDULE',draw:(w,a)=>{
      drawSheetTitle(w,a,'S02 - MEMBER / SECTION PROPERTY SCHEDULE','Values below are copied from the analyzed source frame model. A, I and depth are analysis properties; shape width/profile geometry is not available unless supplied separately.');
      const cols=[a.x,a.x+20,a.x+55,a.x+84,a.x+111,a.x+132,a.x+157,a.x+183,a.x+205,a.x+231,a.x+257,a.x+284,a.x+312,a.x+340,a.x+370,a.x+398];
      const headers=['ID','NI-NJ','TYPE','L m','E GPa','A mm2','I mm4','d mm','qD','qL','qW','POINT LOADS','LOCAL AXIS'];
      const positions=[a.x,a.x+18,a.x+52,a.x+81,a.x+107,a.x+130,a.x+155,a.x+180,a.x+202,a.x+223,a.x+244,a.x+265,a.x+348];
      headers.forEach((h,i)=>w.text(h,positions[i],a.y+a.h-29,1.55,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      members.forEach((m,i)=>{
        const n1=map.get(String(m.ni)),n2=map.get(String(m.nj));const L=Math.hypot(Number(n2.x)-Number(n1.x),Number(n2.y)-Number(n1.y));
        const type=ascii(m.role|| (Math.abs(n2.y-n1.y)<1e-8?'HORIZONTAL':Math.abs(n2.x-n1.x)<1e-8?'VERTICAL':'INCLINED'));
        const pts=(m.pointLoads||[]).map(p=>`${p.case}:${fmt(p.P,2)}@${fmt(Number(p.ratio)*100,0)}%`).join(';')||'-';
        const local=type==='HORIZONTAL'?'local +Y upward (frame axis convention)':`local +Y = member normal`;
        const y=a.y+a.h-39-i*8;
        const vals=[m.id,`${m.ni}-${m.nj}`,type,fmt(L,3),fmt(m.E_GPa,2),fmt(m.A_mm2,1),fmt(m.I_mm4,1),fmt(m.depth_mm,1),fmt(m.udl?.D||0,2),fmt(m.udl?.L||0,2),fmt(m.udl?.W||0,2),pts,local];
        vals.forEach((v,j)=>w.text(String(v).slice(0,[14,20,14,10,10,10,13,9,8,8,8,48,25][j]),positions[j],y,1.35,'TVX-SCHEDULE'));
        w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');
      });
      w.text('PROPERTY DEFINITIONS',a.x,a.y+10,2,'TVX-TITLE');
      w.text('E = elastic modulus; A = cross-sectional area; I = second moment of area; d = source section depth. Values do not define a complete section profile.',a.x,a.y+4,1.45,'TVX-NOTE');
      w.text('No shape solids, reinforcement bars, connection plates, welds or bolt groups are inferred from A / I / depth alone.',a.x,a.y-2,1.45,'TVX-CHECK');
    }});

    const nodeActionRows=nodeLoads(model);
    const paginate = (list,size) => { const source=list.length?list:[null]; const out=[]; for(let i=0;i<source.length;i+=size)out.push(source.slice(i,i+size)); return out; };
    paginate(nodeActionRows,34).forEach((chunk,chunkIndex)=>pages.push({id:`S${String(pages.length+1).padStart(2,'0')}`,title:'NODAL ACTION SCHEDULE',draw:(w,a)=>{
      drawSheetTitle(w,a,`NODAL ACTION SCHEDULE - PART ${chunkIndex+1}`,`Source node.loads[] actions. Positive Fy is global +Y; input signs and units are retained without reinterpretation.`);
      const x=[a.x,a.x+45,a.x+105,a.x+155,a.x+205,a.x+255,a.x+310];
      ['NODE','CASE','FX kN','FY kN','MZ kNm','SUPPORT','COORD X/Y m'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.9,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      chunk.forEach((r,i)=>{const node=r?map.get(String(r.node)):null,y=a.y+a.h-41-i*6.1;const vals=r?[r.node,r.case,fmt(r.fx,3),fmt(r.fy,3),fmt(r.mz,3),node?.support||'-',node?`${fmt(node.x,3)} / ${fmt(node.y,3)}`:'-']:[ 'NO NODAL ACTIONS','-', '0','0','0','-', '-' ];vals.forEach((v,j)=>w.text(String(v),x[j],y,1.55,'TVX-SCHEDULE'));w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');});
      w.text(`Showing ${chunkIndex*34+1}-${Math.min((chunkIndex+1)*34,nodeActionRows.length)} of ${nodeActionRows.length} nodal action row(s); source node count ${nodes.length}.`,a.x,a.y+7,1.45,'TVX-NOTE');
    }}));

    const memberActionRows=memberLoads(model);
    paginate(memberActionRows,34).forEach((chunk,chunkIndex)=>pages.push({id:`S${String(pages.length+1).padStart(2,'0')}`,title:'MEMBER ACTION SCHEDULE',draw:(w,a)=>{
      drawSheetTitle(w,a,`MEMBER ACTION SCHEDULE - PART ${chunkIndex+1}`,`Member UDL / point actions. Sign and case labels are copied exactly; member local +Y convention is used by the source solver.`);
      const x=[a.x,a.x+45,a.x+125,a.x+205,a.x+270,a.x+325];
      ['MEMBER','TYPE','CASE','VALUE','UNIT','POSITION'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.9,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      chunk.forEach((r,i)=>{const y=a.y+a.h-41-i*6.1;const vals=r?[r.member,r.type,r.case,fmt(r.value,4),r.unit,r.position]:['NO MEMBER ACTIONS','-','-','0','-','-'];vals.forEach((v,j)=>w.text(String(v),x[j],y,1.55,'TVX-SCHEDULE'));w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');});
      w.text(`Showing ${chunkIndex*34+1}-${Math.min((chunkIndex+1)*34,memberActionRows.length)} of ${memberActionRows.length} member action row(s).`,a.x,a.y+7,1.45,'TVX-NOTE');
    }}));

    pages.push({id:'S05',title:'LOAD COMBINATION / EQUILIBRIUM REGISTER',draw:(w,a)=>{
      drawSheetTitle(w,a,'LOAD COMBINATION / GLOBAL EQUILIBRIUM','Combination factors are user-defined source data. They are not automatically generated from BNBC / ACI / ASCE / AISC / EN prescriptions.');
      const x=[a.x,a.x+95,a.x+135,a.x+175,a.x+215,a.x+270,a.x+330];
      ['COMBINATION','D FACTOR','L FACTOR','W FACTOR','EQ STATUS','FORCE RESIDUAL','MOMENT RESIDUAL'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.75,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      const eq=analysis.equilibrium||[];
      combos.forEach((c,i)=>{const e=eq[i]||{},y=a.y+a.h-42-i*8;[c.name,fmt(c.D,3),fmt(c.L,3),fmt(c.W,3),e.status||'CHECK',e.evidenceComplete?Number(e.forceResidual).toExponential(2):'N/A',e.evidenceComplete?Number(e.momentResidual).toExponential(2):'N/A'].forEach((v,j)=>w.text(String(v),x[j],y,1.6,j===4&&e.status!=='PASS'?'TVX-CHECK':'TVX-SCHEDULE'));w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');});
      const noteY=a.y+20;w.text(`Overall analysis status: ${meta.status}`,a.x,noteY,2.1,'TVX-RESULT');
      w.text('Equilibrium residual PASS is a numerical global balance screen only; it does not prove stability, adequacy, code compliance or safe design.',a.x,noteY-7,1.5,'TVX-CHECK');
      const method=analysis.report?.solver||'Solver not named';w.text(`Solver method: ${method}`,a.x,noteY-14,1.45,'TVX-NOTE');
      w.text(`Source combinations: ${combos.length}; analysis result sets: ${rows.length}.`,a.x,noteY-21,1.45,'TVX-NOTE');
    }});

    pages.push({id:'S06',title:'MEMBER DEMAND ENVELOPE REGISTER',draw:(w,a)=>{
      drawSheetTitle(w,a,'MEMBER DEMAND ENVELOPE REGISTER','Governing absolute response demands across the user-defined combinations. Stress and displacement are response quantities, not code capacity checks.');
      const x=[a.x,a.x+24,a.x+70,a.x+103,a.x+137,a.x+173,a.x+218,a.x+264,a.x+310,a.x+355];
      ['MEMBER','NI-NJ','L m','MAX |N| kN','MAX |V| kN','MAX |M| kNm','DISP mm','ELASTIC STRESS MPa','GOV V','GOV M'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.35,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      const env=analysis.memberEnvelopes||[];
      env.forEach((m,i)=>{const y=a.y+a.h-41-i*6.5;const vals=[m.id,`${m.ni}-${m.nj}`,fmt(m.lengthM,3),fmt(m.axialKN?.value,3),fmt(m.shearKN?.value,3),fmt(m.momentKNm?.value,3),fmt((m.displacementM?.value||0)*1000,3),fmt(m.elasticStressMPa?.value,3),m.shearKN?.combination||'-',m.momentKNm?.combination||'-'];vals.forEach((v,j)=>w.text(String(v).slice(0,32),x[j],y,1.35,'TVX-SCHEDULE'));w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');});
      w.text(`Complete inter-storey drift schedule is issued on the following drift sheet(s).`,a.x,a.y+12,1.5,'TVX-NOTE');
    }});

    const driftRows=analysis.storeyDrift||[];
    paginate(driftRows,34).forEach((chunk,chunkIndex)=>pages.push({id:`S${String(pages.length+1).padStart(2,'0')}`,title:'INTER-STOREY DRIFT DEMAND',draw:(w,a)=>{
      drawSheetTitle(w,a,`INTER-STOREY DRIFT DEMAND - PART ${chunkIndex+1}`,'Kinematic demand extracted from adjacent source levels / common frame X coordinates. No design-code limit or pass/fail check is applied.');
      const x=[a.x,a.x+35,a.x+85,a.x+145,a.x+205,a.x+270,a.x+335];
      ['STOREY','X m','HEIGHT m','DRIFT mm','DRIFT RATIO','GOVERNING COMBO','NODE PAIR'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.55,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      chunk.forEach((d,i)=>{const y=a.y+a.h-42-i*6.1;[d?d.storey:'NO MATCHING STOREY PAIRS',d?fmt(d.xM,3):'-',d?fmt(d.heightM,3):'-',d?fmt(d.driftM*1000,4):'-',d?(d.driftRatio>0?'1 / '+fmt(1/d.driftRatio,2):'0'):'-',d?.combination||'-',d?`${d.lowerNode}-${d.upperNode}`:'-'].forEach((v,j)=>w.text(String(v),x[j],y,1.5,'TVX-SCHEDULE'));w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');});
    }}));

    // One full reaction / displacement schedule sheet per analyzed load combination.
    rows.forEach((result,index)=>pages.push({id:`S${String(7+index).padStart(2,'0')}`,title:`NODE RESPONSE / SUPPORT REACTIONS - ${resultComboName(result)}`,draw:(w,a)=>{
      drawSheetTitle(w,a,'NODE RESPONSE / SUPPORT REACTIONS',`${resultComboName(result)}. Reactions are solver results at restrained DOFs; displacement columns remain global Ux / Uy / Rz.`);
      const x=[a.x,a.x+36,a.x+85,a.x+132,a.x+179,a.x+226,a.x+276,a.x+326];
      ['NODE','SUPPORT','RX kN','RY kN','RM kNm','UX mm','UY mm','RZ mrad'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.7,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      (result.nodeResults||[]).forEach((n,i)=>{const y=a.y+a.h-42-i*8;[n.id,n.support||'-',fmt(n.rx,3),fmt(n.ry,3),fmt(n.rm,3),fmt(n.ux*1000,4),fmt(n.uy*1000,4),fmt(n.rz*1000,4)].forEach((v,j)=>w.text(String(v),x[j],y,1.65,'TVX-SCHEDULE'));w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');});
      w.text(`Free DOF: ${result.freeDofCount??'N/A'} | Internal subdivisions: ${result.internalNodeCount??'N/A'} | Mesh subdivisions/member: ${result.meshSubdivisions??'N/A'}`,a.x,a.y+9,1.45,'TVX-NOTE');
      w.text('Rz is a rotation (radians); plotted RZ is milliradians. Support reactions are displayed as zero at free DOFs.',a.x,a.y+3,1.3,'TVX-NOTE');
    }}));

    // Member local end action register per load combination; all six solver end actions are retained.
    rows.forEach((result,index)=>pages.push({id:`S${String(pages.length+1).padStart(2,'0')}`,title:`MEMBER LOCAL END ACTIONS - ${resultComboName(result)}`,draw:(w,a)=>{
      drawSheetTitle(w,a,'MEMBER LOCAL END ACTION REGISTER',`${resultComboName(result)}. Forces and moments are copied from solver localEndForces; local sign convention follows the v92 solver.`);
      const x=[a.x,a.x+35,a.x+75,a.x+115,a.x+163,a.x+211,a.x+259,a.x+307,a.x+355];
      ['MEMBER','NI-NJ','N-I kN','V-I kN','M-I kNm','N-J kN','V-J kN','M-J kNm','L m'].forEach((h,i)=>w.text(h,x[i],a.y+a.h-29,1.65,'TVX-TITLE'));
      w.line(a.x,a.y+a.h-32,a.x+a.w,a.y+a.h-32,'TVX-TITLE');
      (result.memberResults||[]).forEach((member,i)=>{
        const f=member.localEndForces||{},y=a.y+a.h-42-i*7.2;
        [member.id,`${member.ni}-${member.nj}`,fmt(f.Ni,3),fmt(f.Vi,3),fmt(f.Mi,3),fmt(f.Nj,3),fmt(f.Vj,3),fmt(f.Mj,3),fmt(member.L,3)].forEach((v,j)=>w.text(String(v),x[j],y,1.55,'TVX-SCHEDULE'));
        w.line(a.x,y-2,a.x+a.w,y-2,'TVX-GRID');
      });
      w.text('Local end actions are analysis outputs only. They are not automatically checked against connection, anchorage, member or code resistance.',a.x,a.y+8,1.45,'TVX-CHECK');
    }}));

    // Full member NFD / SFD / BMD / deflection response sheets; every source member is included once.
    const memberEnvelope=analysis.memberEnvelopes||[];
    const perPage=4;
    for(let start=0;start<memberEnvelope.length;start+=perPage){
      const group=memberEnvelope.slice(start,start+perPage),pageIndex=pages.length+1;
      pages.push({id:`S${String(pageIndex).padStart(2,'0')}`,title:'MEMBER DETAIL / NFD / SFD / BMD / DEFLECTION RESPONSE DIAGRAMS',draw:(w,a)=>{
        drawSheetTitle(w,a,'MEMBER DETAIL / NFD / SFD / BMD / DEFLECTION',`Response diagrams use the sampled v92 member diagram data from each governing combination. Diagrams are scaled for presentation; numeric extrema remain in the schedule.`);
        const rowH=51,top=a.y+a.h-33;
        group.forEach((env,i)=>{
          const yTop=top-i*rowH,yBase=yTop-35;
          w.line(a.x,yTop-43,a.x+a.w,yTop-43,'TVX-GRID');
          w.text(`${env.id}  ${env.ni}-${env.nj}  L=${fmt(env.lengthM,3)} m`,a.x,yTop-5,2.0,'TVX-TITLE');
          w.text(`N=${fmt(env.axialKN?.value,2)} kN | V=${fmt(env.shearKN?.value,2)} kN (${env.shearKN?.combination||'-'}) | M=${fmt(env.momentKNm?.value,2)} kNm (${env.momentKNm?.combination||'-'})`,a.x,yTop-12,1.35,'TVX-SCHEDULE');
          const vResult=rows.find(r=>resultComboName(r)===String(env.shearKN?.combination))||rows[0];
          const mResult=rows.find(r=>resultComboName(r)===String(env.momentKNm?.combination))||rows[0];
          const vMember=findMemberResult(vResult,env.id),mMember=findMemberResult(mResult,env.id);
          const x0=a.x+104,x1=a.x+174,x2=a.x+180,x3=a.x+250,x4=a.x+256,x5=a.x+326,x6=a.x+332,x7=a.x+398;
          const plot=(series,xL,xR,key,label,layer,scaleFactor=1,unit='')=>{
            w.text(label,xL,yTop-5,1.25,'TVX-TITLE');w.line(xL,yBase,xR,yBase,'TVX-AXIS');
            const data=Array.isArray(series?.diagram)?series.diagram:[];
            if(!data.length){w.text('NO SAMPLES',xL+3,yBase+3,1.15,'TVX-CHECK');return;}
            const vals=data.map(p=>Number(p[key])).filter(Number.isFinite);const maxAbs=Math.max(EPS,...vals.map(Math.abs));
            const width=xR-xL-3,amp=12;
            const pts=data.map(p=>[xL+1.5+(Number(p.x)/Math.max(EPS,Number(series.L||env.lengthM)))*width,yBase+(Number(p[key])/maxAbs)*amp]);
            w.polyline(pts,layer);w.text(`MAX ${fmt(maxAbs*scaleFactor,3)} ${unit}`,xL+1,yBase-17,1.15,'TVX-NOTE');
          };
          plot(vMember,x0,x1,'N',`NFD / ${resultComboName(vResult)}`,'TVX-DIAGRAM',1,'kN');
          plot(vMember,x2,x3,'V','SFD','TVX-DIAGRAM',1,'kN');
          plot(mMember,x4,x5,'M','BMD','TVX-DIAGRAM',1,'kNm');
          plot(mMember,x6,x7,'localDeflection','LOCAL DEFLECTION','TVX-DIAGRAM',1000,'mm');
        });
        w.text('SFD = local shear response; BMD = local bending response. Positive/negative ordinates follow the existing solver convention.',a.x,a.y+6,1.35,'TVX-NOTE');
      }});
    }

    pages.push({id:`S${String(pages.length+1).padStart(2,'0')}`,title:'DESIGN VERIFICATION / DETAIL HOLD REGISTER',draw:(w,a)=>{
      const pageNo=pages.length+1;
      drawSheetTitle(w,a,`${String(pageNo).padStart(2,'0')} - DESIGN VERIFICATION / DETAIL HOLD REGISTER`,'This sheet explicitly separates response analysis from member design, reinforcement detailing and construction release.');
      const x=a.x, y=a.y+a.h-30;
      w.text(`MODEL / ANALYSIS STATUS: ${meta.status}`,x,y,2.5,'TVX-RESULT');
      audit.checks.forEach((c,i)=>{const yy=y-12-i*7;w.text(`${c.status} | ${c.label} | ${c.detail}`,x,yy,1.5,c.status==='PASS'?'TVX-RESULT':'TVX-CHECK');});
      const start=y-12-audit.checks.length*7-12;
      w.text('DISCIPLINE / DESIGN DETAIL RELEASE GATES',x,start,2.1,'TVX-TITLE');
      const gates=[
        'RCC flexural / shear / torsion capacity and code checks: NOT GENERATED by this 2D frame response workflow.',
        'Steel member capacity / local buckling / connection / bolt / weld design: NOT GENERATED.',
        'Reinforcement bar placement, bends, anchorage, lap, cover and BBS: NOT GENERATED unless a separately verified source package is linked.',
        'Foundation bearing, settlement, pile and soil-structure interaction: NOT GENERATED.',
        'Slab, diaphragm, shear-wall, 3D building, P-Delta and dynamic/seismic model: NOT INCLUDED in this planar solver.',
        'MEP / Fire sizing and native BIM coordination: NOT GENERATED by this workflow.',
        'Member profile outlines / section solids: NOT INFERRED from E, A, I and depth-only analysis properties.'
      ];
      gates.forEach((t,i)=>w.text(`${i+1}. ${t}`,x,start-10-i*7,1.45,'TVX-CHECK'));
      w.text('CONSTRUCTION RELEASE: HOLD. Require applicable code design, independent calculation, signed review and approved discipline drawings.',x,a.y+12,1.7,'TVX-CHECK');
    }});

    const total=pages.length;
    pages.forEach((page,i)=>{page.id=`S${String(i+1).padStart(2,'0')}`;});
    const selectedId=options && options.sheetId ? String(options.sheetId) : '';
    const selectedPages=selectedId ? pages.filter(page=>page.id===selectedId) : pages;
    if(selectedId && !selectedPages.length)throw new Error(`Unknown drawing sheet ID: ${selectedId}`);
    const w=makeDxfWriter();
    selectedPages.forEach((page,renderIndex)=>{
      const originalIndex=pages.indexOf(page);
      const col=selectedId?0:renderIndex%2,row=selectedId?0:Math.floor(renderIndex/2),ox=col*(SHEET_W+SHEET_GAP_X),oy=-row*(SHEET_H+SHEET_GAP_Y);
      const area=addSheetFrame(w,ox,oy,{...meta,index:originalIndex+1,total,sheetId:page.id});
      page.draw(w,area);
    });
    const out=w.finish(selectedId?{minX:0,minY:0,minZ:0,maxX:SHEET_W,maxY:SHEET_H,maxZ:0}:undefined);
    return {...out,version:RELEASE,schema:'TERRAVEX-ENGINEERING-DETAIL-DXF-1.1',sheetCount:selectedPages.length,totalSheetCount:total,singleSheet:!!selectedId,sheetId:selectedId||null,sheets:selectedPages.map(p=>({index:pages.indexOf(p)+1,id:p.id,title:p.title})),status:meta.status,layoutType:selectedId?'SINGLE_A3_SHEET_MODEL_SPACE':'MULTI_SHEET_MODEL_SPACE_MATRIX',warnings:[
      'This is an R12/AC1009 multi-sheet model-space detail drawing. Each A3 sheet is arranged in a two-column sheet matrix; use ZOOM EXTENTS then zoom to the required sheet.',
      'Only source model geometry, source inputs and computed v164 response values are drawn. No missing section profile, reinforcement, connection, foundation or MEP design is fabricated.',
      'This workflow uses the existing first-order linear-elastic planar 2D v92 frame solver. It is not a 3D building FEM or construction issue drawing.',
      'The v164 load combination factors are user-defined. Numerical equilibrium checks are not design code checks or engineering approval.'
    ]};
  }

  function build3DFrameDxf(model) {
    const nodes=Array.isArray(model?.nodes)?model.nodes:[],members=Array.isArray(model?.members)?model.members:[];
    const combos=Array.isArray(model?.combos)?model.combos:[];
    const syntheticResults=combos.length?combos:[{name:'GEOMETRY-ONLY',D:0,L:0,W:0}];
    const geometryAnalysis={finiteResponses:true,report:{model:{nodeCount:nodes.length,memberCount:members.length,units:'m / kN',nodes,members,combos:syntheticResults},results:syntheticResults.map(combo=>({combo,memberResults:members.map(m=>({id:m.id,ni:m.ni,nj:m.nj,L:Math.hypot(Number(nodes.find(n=>String(n.id)===String(m.ni))?.x)-Number(nodes.find(n=>String(n.id)===String(m.nj))?.x),Number(nodes.find(n=>String(n.id)===String(m.nj))?.y)-Number(nodes.find(n=>String(n.id)===String(m.ni))?.y)),maxAbsShearKN:0,maxAbsMomentKNm:0,maxDeflectionM:0,maxElasticExtremeFibreStressMPa:0,localEndForces:{Ni:0,Vi:0,Mi:0,Nj:0,Vj:0,Mj:0},diagram:[{x:0,N:0,V:0,M:0,localDeflection:0},{x:1,N:0,V:0,M:0,localDeflection:0}]})),nodeResults:nodes.map(n=>({id:n.id,rx:0,ry:0,rm:0,ux:0,uy:0,rz:0}))}))},memberEnvelopes:members.map(m=>({id:m.id,axialKN:{value:0},shearKN:{value:0},momentKNm:{value:0},displacementM:{value:0},elasticStressMPa:{value:0}})),equilibrium:syntheticResults.map(combo=>({combo:combo.name,status:'PASS',evidenceComplete:true}))};
    const basic=auditModel(model,geometryAnalysis);
    const geometryCheckIds=new Set(['NODE-COUNT','MEMBER-COUNT','NODE-DATA','MEMBER-DATA','SECTION-PROPERTIES','UNITS']);
    if(basic.checks.some(c=>geometryCheckIds.has(c.id)&&c.status==='BLOCKED'))throw new Error('3D coordinate DXF blocked by invalid model geometry, unit declaration or properties.');
    const w=makeDxfWriter(),map=modelNodeMap(model);
    const x0=20,y0=20;
    w.text(`TERRAVEX / ${ascii(model.title||'2D FRAME')} / 3D COORDINATE WIRE MODEL`,x0,y0+30,3,'TVX-TITLE');
    w.text('Planar source frame mapped to global X-Z plane. Y=0; vertical source Y is mapped to Z.',x0,y0+22,1.8,'TVX-NOTE');
    w.text('Centreline wire only: no member section solids, slabs, walls or 3D building depth are inferred.',x0,y0+15,1.6,'TVX-CHECK');
    members.forEach(m=>{const a=map.get(String(m.ni)),b=map.get(String(m.nj));w.line(Number(a.x)*1000,0,Number(b.x)*1000,0,'TVX-MEMBER',Number(a.y)*1000,Number(b.y)*1000);const mx=(Number(a.x)+Number(b.x))*500,mz=(Number(a.y)+Number(b.y))*500;w.text(String(m.id),mx,0,m.depth_mm?1.8:1.5,'TVX-RESULT',0,mz);});
    nodes.forEach(n=>{const x=Number(n.x)*1000,z=Number(n.y)*1000;w.circle(x,0,2,'TVX-NODE',z);w.text(String(n.id),x+3,0,1.6,'TVX-NODE',0,z+2);});
    return {...w.finish(),version:RELEASE,schema:'TERRAVEX-PLANAR-FRAME-XZ-DXF-1.0',warnings:['This is a planar frame centerline represented in X-Z with Y=0, not a spatial 3D structural building model.','Section solid geometry is not available from the source analysis properties and is not fabricated.']};
  }

  function buildDetailCsv(model,analysis) {
    const rows=[['RECORD','ID','NODE_I','NODE_J','LENGTH_M','CASE/COMBINATION','PROPERTY','VALUE','UNIT','SOURCE']];
    const map=modelNodeMap(model);
    (model.members||[]).forEach(m=>{
      const a=map.get(String(m.ni)),b=map.get(String(m.nj)),L=Math.hypot(Number(b.x)-Number(a.x),Number(b.y)-Number(a.y));
      [['E',m.E_GPa,'GPa'],['A',m.A_mm2,'mm2'],['I',m.I_mm4,'mm4'],['DEPTH',m.depth_mm,'mm'],['UDL-D',m.udl?.D||0,'kN/m'],['UDL-L',m.udl?.L||0,'kN/m'],['UDL-W',m.udl?.W||0,'kN/m']].forEach(([k,v,u])=>rows.push(['MEMBER',m.id,m.ni,m.nj,L,'SOURCE INPUT',k,v,u,'model.members[]']));
      (m.pointLoads||[]).forEach(p=>rows.push(['MEMBER-POINT-LOAD',m.id,m.ni,m.nj,L,p.case,'POINT LOAD @ RATIO',p.P,'kN',`model.members[].pointLoads ratio=${p.ratio}`]));
    });
    (model.nodes||[]).forEach(n=>(n.loads||[]).forEach(l=>[['FX',l.fx,'kN'],['FY',l.fy,'kN'],['MZ',l.mz,'kN-m']].forEach(([k,v,u])=>{if(Number(v||0)!==0)rows.push(['NODE-ACTION',n.id,'','', '',l.case,k,v,u,'model.nodes[].loads[]']);})));
    (analysis.report.results||[]).forEach(result=>{
      (result.nodeResults||[]).forEach(n=>[['RX',n.rx,'kN'],['RY',n.ry,'kN'],['RM',n.rm,'kN-m'],['UX',n.ux,'m'],['UY',n.uy,'m'],['RZ',n.rz,'rad']].forEach(([k,v,u])=>rows.push(['NODE-RESPONSE',n.id,'','', '',result.combo.name,k,v,u,'v92 solver report.nodeResults'])));
      (result.memberResults||[]).forEach(m=>{
        const maxAbsN=Math.max(0,...(m.diagram||[]).map(point=>Math.abs(Number(point.N)||0)));
        rows.push(['MEMBER-RESPONSE',m.id,m.ni,m.nj,m.L,result.combo.name,'MAX ABS AXIAL FROM SAMPLES',maxAbsN,'kN','max(abs(v92 memberResults.diagram[].N))']);
        rows.push(['MEMBER-RESPONSE',m.id,m.ni,m.nj,m.L,result.combo.name,'MAX ABS SHEAR',m.maxAbsShearKN,'kN','v92 memberResults']);
        rows.push(['MEMBER-RESPONSE',m.id,m.ni,m.nj,m.L,result.combo.name,'MAX ABS MOMENT',m.maxAbsMomentKNm,'kN-m','v92 memberResults']);
        rows.push(['MEMBER-RESPONSE',m.id,m.ni,m.nj,m.L,result.combo.name,'MAX DEFLECTION',m.maxDeflectionM,'m','v92 memberResults']);
        rows.push(['MEMBER-RESPONSE',m.id,m.ni,m.nj,m.L,result.combo.name,'ELASTIC EXTREME FIBRE STRESS',m.maxElasticExtremeFibreStressMPa,'MPa','v92 memberResults']);
        const end=m.localEndForces||{};
        [['NI',end.Ni,'kN'],['VI',end.Vi,'kN'],['MI',end.Mi,'kN-m'],['NJ',end.Nj,'kN'],['VJ',end.Vj,'kN'],['MJ',end.Mj,'kN-m']].forEach(([k,v,u])=>rows.push(['MEMBER-END-ACTION',m.id,m.ni,m.nj,m.L,result.combo.name,k,v,u,'v92 memberResults.localEndForces']));
        (m.diagram||[]).forEach((p,i)=>rows.push(['DIAGRAM-SAMPLE',m.id,m.ni,m.nj,m.L,result.combo.name,`X=${p.x}; RATIO=${p.ratio}; N=${p.N}; V=${p.V}; M=${p.M}; LOCAL_DEFLECTION=${p.localDeflection}; TOTAL_DISPLACEMENT=${p.totalDisplacement}; GLOBAL_X=${p.globalX}; GLOBAL_Y=${p.globalY}`,'','mixed','v92 memberResults.diagram sample '+(i+1)]));
      });
    });
    return rows.map(row=>row.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n')+'\r\n';
  }

  function buildDetailReportHtml(model,analysis,audit) {
    const a=audit||auditModel(model,analysis);
    const checkRows=a.checks.map(c=>`<tr><td>${esc(c.label)}</td><td>${esc(c.status)}</td><td>${esc(c.detail)}</td></tr>`).join('');
    const comboRows=(analysis.report.results||[]).map((r,i)=>{const e=analysis.equilibrium?.[i]||{};return `<tr><td>${esc(r.combo.name)}</td><td>${esc(r.combo.D)}</td><td>${esc(r.combo.L)}</td><td>${esc(r.combo.W)}</td><td>${esc(e.status||'CHECK')}</td><td>${esc(e.forceResidual==null?'N/A':Number(e.forceResidual).toExponential(3))}</td><td>${esc(e.momentResidual==null?'N/A':Number(e.momentResidual).toExponential(3))}</td></tr>`;}).join('');
    const memberRows=(model.members||[]).map(m=>{
      const n1=modelNodeMap(model).get(String(m.ni)),n2=modelNodeMap(model).get(String(m.nj));
      const L=n1&&n2?Math.hypot(Number(n2.x)-Number(n1.x),Number(n2.y)-Number(n1.y)):NaN;
      const points=(m.pointLoads||[]).map(p=>`${p.case}: ${fmt(p.P,3)} kN @ ${fmt(Number(p.ratio)*100,2)}%`).join('; ')||'—';
      return `<tr><td>${esc(m.id)}</td><td>${esc(m.role||'—')}</td><td>${esc(m.ni)}-${esc(m.nj)}</td><td>${fmt(L,4)}</td><td>${fmt(m.E_GPa,4)}</td><td>${fmt(m.A_mm2,3)}</td><td>${fmt(m.I_mm4,3)}</td><td>${fmt(m.depth_mm,3)}</td><td>${fmt(m.udl?.D||0,3)}</td><td>${fmt(m.udl?.L||0,3)}</td><td>${fmt(m.udl?.W||0,3)}</td><td>${esc(points)}</td></tr>`;
    }).join('');
    const nodeActionRows=(model.nodes||[]).flatMap(n=>(n.loads||[]).map(l=>`<tr><td>${esc(n.id)}</td><td>${esc(l.case)}</td><td>${fmt(l.fx,4)}</td><td>${fmt(l.fy,4)}</td><td>${fmt(l.mz,4)}</td><td>${fmt(n.x,4)}</td><td>${fmt(n.y,4)}</td></tr>`)).join('') || '<tr><td colspan="7">No nodal actions were recorded in the source model.</td></tr>';
    const memberEnvelopeRows=(analysis.memberEnvelopes||[]).map(m=>`<tr><td>${esc(m.id)}</td><td>${esc(m.ni)}-${esc(m.nj)}</td><td>${fmt(m.lengthM,4)}</td><td>${fmt(m.axialKN?.value,4)}</td><td>${esc(m.axialKN?.combination||'—')}</td><td>${fmt(m.shearKN?.value,4)}</td><td>${esc(m.shearKN?.combination||'—')}</td><td>${fmt(m.momentKNm?.value,4)}</td><td>${esc(m.momentKNm?.combination||'—')}</td><td>${fmt((m.displacementM?.value||0)*1000,4)}</td><td>${fmt(m.elasticStressMPa?.value,4)}</td></tr>`).join('');
    const localEndRows=(analysis.report.results||[]).flatMap(result=>(result.memberResults||[]).map(m=>{const f=m.localEndForces||{};return `<tr><td>${esc(result.combo.name)}</td><td>${esc(m.id)}</td><td>${fmt(f.Ni,4)}</td><td>${fmt(f.Vi,4)}</td><td>${fmt(f.Mi,4)}</td><td>${fmt(f.Nj,4)}</td><td>${fmt(f.Vj,4)}</td><td>${fmt(f.Mj,4)}</td></tr>`;})).join('');
    const nodeResponseRows=(analysis.report.results||[]).flatMap(result=>(result.nodeResults||[]).map(n=>`<tr><td>${esc(result.combo.name)}</td><td>${esc(n.id)}</td><td>${esc(n.support||'—')}</td><td>${fmt(n.rx,4)}</td><td>${fmt(n.ry,4)}</td><td>${fmt(n.rm,4)}</td><td>${fmt(n.ux*1000,5)}</td><td>${fmt(n.uy*1000,5)}</td><td>${fmt(n.rz*1000,5)}</td></tr>`)).join('');
    const driftRows=(analysis.storeyDrift||[]).map(d=>`<tr><td>${d.storey}</td><td>${fmt(d.xM,4)}</td><td>${fmt(d.heightM,4)}</td><td>${fmt(d.driftM*1000,5)}</td><td>${d.driftRatio>0?`1 / ${fmt(1/d.driftRatio,3)}`:'0'}</td><td>${esc(d.combination)}</td><td>${esc(d.lowerNode)}-${esc(d.upperNode)}</td></tr>`).join('');
    const limits=(analysis.report.limits?.notIncluded||[]).map(s=>`<li>${esc(s)}</li>`).join('');
    const project=model.project||model.sourceBasis?.project||'Not named';
    const preparedBy=model.preparedBy||model.sourceBasis?.preparedBy||model.modelGenerator?.configuration?.preparedBy||'Not provided';
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX v166 Detailed Engineering Report</title><style>body{font:13px/1.5 Arial,sans-serif;color:#1d2d3b;max-width:1400px;margin:24px auto;padding:0 18px}h1,h2{color:#174c70}table{width:100%;border-collapse:collapse;margin:12px 0 20px;font-size:10px}th,td{border:1px solid #cbd5de;padding:5px;text-align:left;vertical-align:top}th{background:#edf3f7}.warn{padding:12px;background:#fff2dc;border-left:4px solid #b77a28}.muted{color:#617383;font-size:11px}.scroll{overflow-x:auto}@media print{body{max-width:none;margin:0}.no-print{display:none}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}}</style></head><body><h1>TERRAVEX v166 - COMPUTATIONAL DESIGN / TRACEABLE ENGINEERING DETAIL REPORT</h1><div class="warn"><b>${esc(analysis.status||'REVIEW REQUIRED')} - PRELIMINARY RESPONSE OUTPUT / NOT FOR CONSTRUCTION.</b><p>This report is based on the source planar 2D frame, existing v92 first-order linear-elastic solver and user-defined v164 load factors. It is not a professional engineering certificate, code-compliance approval or construction authorization.</p></div><h2>1. Project and model record</h2><p><b>Project:</b> ${esc(project)} · <b>Model:</b> ${esc(model.title||'Not named')} · <b>Prepared by:</b> ${esc(preparedBy)} · <b>Generated:</b> ${esc(new Date().toISOString())}</p><p>${model.nodes.length} nodes · ${model.members.length} members · ${analysis.report.results.length} load combination(s) · Source units: ${esc(model.units||'not declared')}.</p><h2>2. Source model diagnostics</h2><table><tr><th>Check</th><th>Status</th><th>Evidence</th></tr>${checkRows}</table><h2>3. Source member / section properties and actions</h2><div class="scroll"><table><tr><th>Member</th><th>Role</th><th>Nodes</th><th>L m</th><th>E GPa</th><th>A mm2</th><th>I mm4</th><th>Depth mm</th><th>qD kN/m</th><th>qL kN/m</th><th>qW kN/m</th><th>Point actions</th></tr>${memberRows}</table></div><h2>4. Source nodal actions</h2><div class="scroll"><table><tr><th>Node</th><th>Case</th><th>Fx kN</th><th>Fy kN</th><th>Mz kNm</th><th>X m</th><th>Y m</th></tr>${nodeActionRows}</table></div><h2>5. User-defined load combinations / global equilibrium</h2><div class="scroll"><table><tr><th>Combination</th><th>D</th><th>L</th><th>W</th><th>Equilibrium</th><th>Force residual</th><th>Moment residual</th></tr>${comboRows}</table></div><p class="muted">Combination factors are user-defined inputs, not automatically certified BNBC / ACI / ASCE / AISC / EN combinations. Equilibrium residual checks are numerical balance checks only.</p><h2>6. Node reactions and displacements by combination</h2><div class="scroll"><table><tr><th>Combination</th><th>Node</th><th>Support</th><th>Rx kN</th><th>Ry kN</th><th>Rm kNm</th><th>Ux mm</th><th>Uy mm</th><th>Rz mrad</th></tr>${nodeResponseRows}</table></div><h2>7. Member local end actions by combination</h2><div class="scroll"><table><tr><th>Combination</th><th>Member</th><th>Ni kN</th><th>Vi kN</th><th>Mi kNm</th><th>Nj kN</th><th>Vj kN</th><th>Mj kNm</th></tr>${localEndRows}</table></div><h2>8. Member response demand envelopes</h2><div class="scroll"><table><tr><th>Member</th><th>Nodes</th><th>L m</th><th>Max |N| kN</th><th>Governing</th><th>Max |V| kN</th><th>Governing</th><th>Max |M| kNm</th><th>Governing</th><th>Disp mm</th><th>Elastic stress MPa</th></tr>${memberEnvelopeRows}</table></div><p class="muted">Elastic extreme-fibre stress is a solver response estimate, not a code-based material capacity or member utilization check. Member diagrams in the DXF are presentation-scaled; the detailed CSV retains the numeric sample array records and source data.</p><h2>9. Inter-storey drift demand</h2><div class="scroll"><table><tr><th>Storey</th><th>Frame X m</th><th>Height m</th><th>Drift mm</th><th>Drift ratio</th><th>Combination</th><th>Node pair</th></tr>${driftRows||'<tr><td colspan="7">No matching adjacent storey node pairs found.</td></tr>'}</table></div><p class="muted">Drift is a kinematic demand derived from the planar frame model. No code limit is selected or certified here.</p><h2>10. Output detailing boundaries and hold points</h2><ul><li>Source geometry, dimension values, supports, nodal/member actions, section analysis properties, local end actions, node responses, member demand envelopes and sampled diagrams are included only where available in the analyzed source model.</li><li>DXF dimensions are non-associative R12 line/text graphics for broad CAD compatibility; native associative DIMENSION entities are not emitted. Individual A3 files use 420 x 297 mm model-space sheet coordinates for plotting, not preconfigured paper-space Layouts or plot styles. They must be previewed and reviewed against approved dimensions before issue.</li><li>Section widths/profile outlines, reinforcement bars, bends, anchorage, laps, cover, connection hardware, welds, foundations, slabs/walls and MEP/Fire routes are not inferred from E/A/I/depth-only analysis inputs.</li><li>RCC / steel code capacity and detailing, spatial 3D FEM, P-Delta, dynamic/seismic analysis, soil/foundation, MEP/Fire and native BIM are not produced by this workflow.</li><li>The separate XZ-coordinate DXF is a planar centreline wire mapping with Y=0, not a spatial 3D building model.</li></ul><h2>11. Existing solver exclusions</h2><ul>${limits}</ul><p class="muted">Have the responsible qualified engineer verify source records, dimensions, loads, combinations, model stability, code applicability, member capacities, serviceability, connection/foundation design and discipline detailing before any real-world use.</p><button class="no-print" onclick="window.print()">Print / Save PDF</button></body></html>`;
  }

  function canonicalJson(value, inArray=false) {
    if (value === null) return 'null';
    const kind=typeof value;
    if (kind==='undefined' || kind==='function' || kind==='symbol') return inArray?'null':undefined;
    if (kind==='number' && !Number.isFinite(value)) return 'null';
    if (kind!=='object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(item=>canonicalJson(item,true)??'null').join(',') + ']';
    const pairs=[];
    for (const key of Object.keys(value).sort()) {
      const encoded=canonicalJson(value[key],false);
      if (encoded!==undefined) pairs.push(JSON.stringify(key)+':'+encoded);
    }
    return '{' + pairs.join(',') + '}';
  }
  async function sha256Hex(value) {
    const cryptoApi = (typeof globalThis !== 'undefined' && globalThis.crypto) || (typeof window !== 'undefined' && window.crypto);
    if (!cryptoApi || !cryptoApi.subtle || typeof TextEncoder === 'undefined') throw new Error('SHA-256 evidence hashing is unavailable. Use HTTPS / a secure browser context; evidence package issuance is blocked.');
    const bytes = new TextEncoder().encode(String(value));
    const digest = await cryptoApi.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
  }
  async function buildEvidenceManifest(model, analysis, artifacts, auditOverride) {
    const audit = auditOverride || auditModel(model,analysis);
    if (audit.checks.some(check=>check.status==='BLOCKED')) throw new Error('Evidence manifest blocked because one or more source / response integrity checks are BLOCKED.');
    const sourceJson = JSON.stringify(model,null,2) + '\n';
    const analysisPayload = {
      version:analysis.version, status:analysis.status, finiteResponses:analysis.finiteResponses,
      report:analysis.report, equilibrium:analysis.equilibrium, memberEnvelopes:analysis.memberEnvelopes,
      storeyDrift:analysis.storeyDrift, modelAudit:analysis.modelAudit
    };
    const analysisJson = JSON.stringify(analysisPayload,null,2) + '\n';
    const artifactRows=[];
    for (const item of (Array.isArray(artifacts)?artifacts:[])) {
      if (!item || !item.path || typeof item.content !== 'string') throw new Error('Each evidence artifact requires a path and text content.');
      artifactRows.push({path:String(item.path),mediaType:String(item.mediaType||'application/octet-stream'),bytes:new TextEncoder().encode(item.content).byteLength,sha256:await sha256Hex(item.content)});
    }
    const sourceSha=await sha256Hex(canonicalJson(model));
    const analysisSha=await sha256Hex(canonicalJson(analysisPayload));
    const manifest={
      schema:'TERRAVEX-ENGINEERING-EVIDENCE-MANIFEST-1.0',release:'166.0.0',generatedAt:new Date().toISOString(),
      classification:'PRELIMINARY_ENGINEERING_REVIEW_PACKAGE — NOT FOR CONSTRUCTION',
      engine:{computationalDesignCore:VERSION,release:RELEASE,structuralSolver:'Existing v92 first-order small-displacement linear-elastic planar 2D Euler–Bernoulli frame FEM',loadEnvelope:'Existing v164 user-defined D/L/W combination analysis'},
      model:{title:String(model.title||''),project:String(model.project||''),units:String(model.units||''),nodeCount:(model.nodes||[]).length,memberCount:(model.members||[]).length,combinationCount:(model.combos||[]).length,sha256CanonicalJson:sourceSha},
      analysis:{status:String(analysis.status||'NOT_REPORTED'),finiteResponses:analysis.finiteResponses===true,solver:String(analysis.report?.solver||'Not reported'),sha256CanonicalJson:analysisSha},
      integrityChecks:audit.checks.map(check=>({id:check.id,label:check.label,status:check.status,detail:check.detail})),
      artifacts:artifactRows,
      limitations:[
        'This package records source and response evidence; SHA-256 proves byte identity after generation, not engineering correctness.',
        'The solver is planar 2D first-order linear elastic only; no full 3D FEM, P-Delta, modal/dynamic/seismic analysis is asserted.',
        'RCC/steel code capacity, reinforcement/connection detailing, foundation/geotechnical, MEP/Fire and native BIM are not generated unless separately verified providers supply those results.',
        'User-defined load factors are not automatically certified code combinations. Equilibrium and envelope checks are not structural approval.',
        'A qualified responsible engineer must independently review assumptions, loads, restraints, code applicability, capacity, serviceability and construction documents.'
      ]
    };
    return {manifest,sourceJson,analysisJson,sourceSha256:sourceSha,analysisSha256:analysisSha,artifacts:artifactRows};
  }
  function buildSheetDxfFiles(model,analysis) {
    const index=buildDrawingPack(model,analysis);
    return index.sheets.map(sheet=>{
      const pack=buildDrawingPack(model,analysis,{sheetId:sheet.id});
      return {id:sheet.id,index:sheet.index,title:sheet.title,fileName:`${sheet.id}-${cleanName(sheet.title)}-A3-R12-MM.dxf`,text:pack.text,entityCount:pack.entityCount,extents:pack.extents,acadVersion:pack.acadVersion,insUnits:pack.insUnits};
    });
  }
  const ZIP_CRC_TABLE=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}return table;})();
  function zipCrc32(bytes){let crc=0xffffffff;for(let i=0;i<bytes.length;i++)crc=ZIP_CRC_TABLE[(crc^bytes[i])&0xff]^(crc>>>8);return (crc^0xffffffff)>>>0;}
  function buildStoreZip(files) {
    if(!Array.isArray(files)||!files.length)throw new Error('No files were supplied to the ZIP writer.');
    if(typeof TextEncoder==='undefined')throw new Error('UTF-8 ZIP encoding is unavailable in this browser.');
    const encoder=new TextEncoder(),local=[],central=[];let offset=0;
    const dt=()=>{const d=new Date(),time=(d.getHours()<<11)|(d.getMinutes()<<5)|Math.floor(d.getSeconds()/2),date=((Math.max(1980,d.getFullYear())-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();return {time,date};};
    for(const file of files){
      const name=String(file.path||'').replace(/\\/g,'/').replace(/^\/+/, '');
      if(!name||name.split('/').some(x=>x==='..'))throw new Error('Unsafe ZIP entry path.');
      const nameBytes=encoder.encode(name),content=file.bytes!==undefined?file.bytes:file.content;
      const data=typeof content==='string'?encoder.encode(content):content;
      if(!(data instanceof Uint8Array))throw new Error(`Invalid ZIP content for ${name}.`);
      if(nameBytes.length>65535||data.length>0xffffffff)throw new Error(`ZIP entry exceeds classic ZIP limits: ${name}.`);
      const crc=zipCrc32(data),stamp=dt(),lh=new Uint8Array(30+nameBytes.length),lv=new DataView(lh.buffer);
      lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint16(10,stamp.time,true);lv.setUint16(12,stamp.date,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nameBytes.length,true);lv.setUint16(28,0,true);lh.set(nameBytes,30);
      local.push(lh,data);
      const ch=new Uint8Array(46+nameBytes.length),cv=new DataView(ch.buffer);
      cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,stamp.time,true);cv.setUint16(14,stamp.date,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nameBytes.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);ch.set(nameBytes,46);central.push(ch);offset+=lh.length+data.length;
    }
    const centralOffset=offset,centralSize=central.reduce((sum,row)=>sum+row.length,0),count=central.length;
    if(count>65535||centralOffset>0xffffffff||centralSize>0xffffffff)throw new Error('Deliverable set exceeds classic ZIP capacity.');
    const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,count,true);ev.setUint16(10,count,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,centralOffset,true);ev.setUint16(20,0,true);
    const total=local.reduce((sum,row)=>sum+row.length,0)+centralSize+end.length,out=new Uint8Array(total);let cursor=0;
    for(const chunk of [...local,...central,end]){out.set(chunk,cursor);cursor+=chunk.length;}
    return out;
  }

  return {
    version:VERSION,release:RELEASE,
    auditModel,
    buildDrawingPack,
    buildSheetDxfFiles,
    buildEvidenceManifest,
    buildStoreZip,
    sha256Hex,
    canonicalJson,
    build3DFrameDxf,
    buildDetailCsv,
    buildDetailReportHtml,
    layers:LAYERS.map(x=>x[0]),
    drawingUnits:'mm',acadVersion:'AC1009',
    limits:{maxNodes:MAX_NODES,maxMembers:MAX_MEMBERS,sheetWidthMM:SHEET_W,sheetHeightMM:SHEET_H,output:'R12 A3 multi-sheet model-space matrix plus individual single-sheet DXF exports',integrity:'SHA-256 evidence manifest and source/analysis snapshot export'}
  };
});
