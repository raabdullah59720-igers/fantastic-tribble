/* TERRAVEX v163.0.0 — Parametric 2D Frame Builder + Solver Benchmark + Traceable Outputs
 * Additive extension for the v162 Engineering Analysis & Verification Center.
 * This module generates one explicitly defined 2D frame plane; it does not infer a building model from DXF.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const VERSION = '163.0.0';
  const SCHEMA = 'TERRAVEX-2D-FRAME-1.0';
  const MAX_NODES = 20;
  const MAX_MEMBERS = 24;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const number = (value, label) => {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number.`);
    return n;
  };
  const positive = (value, label) => {
    const n = number(value, label);
    if (n <= 0) throw new Error(`${label} must be greater than zero.`);
    return n;
  };
  const integer = (value, label, min = 1, max = 12) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${label} must be an integer from ${min} to ${max}.`);
    return n;
  };
  const fmt = (value, digits = 4) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-US', {maximumFractionDigits:digits}) : '—';

  function validateBuilderConfig(config) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Frame builder configuration is required.');
    const bays = integer(config.bays, 'Number of bays', 1, 8);
    const storeys = integer(config.storeys, 'Number of storeys', 1, 8);
    const nodesCount = (bays + 1) * (storeys + 1);
    const membersCount = storeys * (bays + 1) + storeys * bays;
    if (nodesCount > MAX_NODES || membersCount > MAX_MEMBERS) {
      throw new Error(`This v92 solver build supports at most ${MAX_NODES} frame nodes and ${MAX_MEMBERS} frame members. Your configuration creates ${nodesCount} nodes and ${membersCount} members. Reduce bays or storeys.`);
    }
    const bayWidthM = positive(config.bayWidthM, 'Typical bay width');
    const storeyHeightM = positive(config.storeyHeightM, 'Typical storey height');
    if (bayWidthM > 100 || storeyHeightM > 20) throw new Error('Typical bay width must not exceed 100 m and storey height must not exceed 20 m in this builder.');
    const baseSupport = String(config.baseSupport || 'fixed');
    if (!['fixed','pin'].includes(baseSupport)) throw new Error('Base support must be FIXED or PIN.');

    const readSection = (source, label) => ({
      E_GPa: positive(source?.E_GPa, `${label} elastic modulus E (GPa)`),
      A_mm2: positive(source?.A_mm2, `${label} area A (mm²)`),
      I_mm4: positive(source?.I_mm4, `${label} second moment I (mm⁴)`),
      depth_mm: positive(source?.depth_mm, `${label} section depth (mm)`)
    });
    const columns = readSection(config.columns, 'Column');
    const beams = readSection(config.beams, 'Beam');
    const qD = number(config.qDkNm, 'Dead UDL magnitude');
    const qL = number(config.qLkNm, 'Live UDL magnitude');
    const windFx = number(config.windFxKN, 'Wind lateral load per elevated joint');
    if (qD < 0 || qL < 0) throw new Error('Dead and live UDL magnitudes must be zero or positive; they are applied downward by the builder.');
    const factors = {
      D: number(config.factorD, 'Dead load factor'),
      L: number(config.factorL, 'Live load factor'),
      W: number(config.factorW, 'Wind load factor')
    };
    if (Object.values(factors).some(v => v < 0)) throw new Error('This builder accepts non-negative user-defined load factors only.');
    if (Object.values(factors).every(v => v === 0)) throw new Error('At least one user-defined load factor must be greater than zero.');
    const activeLoad = qD * factors.D + qL * factors.L + Math.abs(windFx) * factors.W;
    if (activeLoad <= 0) throw new Error('The selected factor set produces no non-zero applied load. Enter a load and a corresponding non-zero factor.');
    const title = String(config.title || 'TERRAVEX Generated 2D Frame').trim().slice(0, 120);
    const project = String(config.project || 'Untitled Engineering Project').trim().slice(0, 120);
    const preparedBy = String(config.preparedBy || '').trim().slice(0, 120);
    if (!title) throw new Error('Model title is required.');
    if (!project) throw new Error('Project reference is required.');
    if (!preparedBy) throw new Error('Prepared by is required so the generated input record has an accountable source.');
    return { bays, storeys, nodesCount, membersCount, bayWidthM, storeyHeightM, baseSupport, columns, beams, qD, qL, windFx, factors, title, project, preparedBy };
  }

  function buildPortalFrameModel(config) {
    const c = validateBuilderConfig(config);
    const nodes = [];
    for (let level = 0; level <= c.storeys; level++) {
      for (let bay = 0; bay <= c.bays; bay++) {
        const id = `N${level * (c.bays + 1) + bay + 1}`;
        const isBase = level === 0;
        const loads = !isBase && c.windFx !== 0 ? [{case:'W', fx:c.windFx, fy:0, mz:0}] : [];
        nodes.push({id, x:bay*c.bayWidthM, y:level*c.storeyHeightM, support:isBase?c.baseSupport:'free', loads});
      }
    }
    const nodeId = (level, bay) => `N${level * (c.bays + 1) + bay + 1}`;
    const members = [];
    for (let level = 0; level < c.storeys; level++) {
      for (let bay = 0; bay <= c.bays; bay++) {
        members.push({
          id:`C-L${level+1}-B${bay+1}`, ni:nodeId(level,bay), nj:nodeId(level+1,bay),
          ...c.columns, udl:{D:0,L:0,W:0}, pointLoads:[], role:'COLUMN'
        });
      }
    }
    for (let level = 1; level <= c.storeys; level++) {
      for (let bay = 0; bay < c.bays; bay++) {
        members.push({
          id:`B-L${level}-S${bay+1}`, ni:nodeId(level,bay), nj:nodeId(level,bay+1),
          ...c.beams, udl:{D:-c.qD,L:-c.qL,W:0}, pointLoads:[], role:'BEAM'
        });
      }
    }
    const model = {
      schema:SCHEMA,
      units:'m-kN',
      title:c.title,
      sourceBasis:{
        project:c.project,
        drawing:'Parametric 2D frame generated from manually entered dimensions; not extracted from uploaded DXF.',
        preparedBy:c.preparedBy || 'Not supplied',
        verifiedInputs:false,
        inputStatus:'UNVERIFIED — USER ACKNOWLEDGEMENT REQUIRED BEFORE ANALYSIS',
        geometryBasis:'Single planar rigid-jointed frame; X = frame span; Y = elevation; not a 3D building model.'
      },
      modelGenerator:{version:VERSION,method:'PARAMETRIC_SINGLE_PLANE_FRAME',generatedAt:new Date().toISOString(),configuration:c},
      nodes,
      members,
      combos:[{id:'U1',name:'USER-DEFINED FACTOR SET — NOT A CODE COMBINATION',D:c.factors.D,L:c.factors.L,W:c.factors.W}],
      notes:[
        'Generated model is one two-dimensional rigid-jointed frame plane only. It does not represent the complete building, floor diaphragm, slab, torsion, 3D load sharing or foundation system.',
        'Beam UDL magnitudes are applied downward in member local +Y convention by entering negative values. Wind lateral input is applied as global +X nodal load at every elevated frame joint; sign is user-controlled.',
        'The one load combination is user-defined and is not claimed to satisfy BNBC, ACI, ASCE, AISC, EN or any other design standard.',
        'Material and section values are user-entered, remain unverified until checked against project records, and do not constitute member design or code compliance.',
        'Existing v92 solver is first-order, small-displacement, linear-elastic 2D Euler-Bernoulli frame FEM only.'
      ]
    };
    return model;
  }

  function csvEscape(value) { return `"${String(value ?? '').replace(/"/g,'""')}"`; }
  function structuralResultsCsv(model, report) {
    if (!model || !report || !Array.isArray(report.results)) throw new Error('A completed structural analysis result is required for CSV export.');
    const rows = [['Record Type','Combination','ID','Start Node','End Node','X (m)','Y (m)','Length (m)','Support','Rx (kN)','Ry (kN)','Mz (kN·m)','Max |V| (kN)','Max |M| (kN·m)','Max Displacement (mm)','Elastic Extreme Fibre Stress (MPa)','Equilibrium Status']];
    for (const result of report.results) {
      const eq = result.equilibrium || {};
      const equilibriumStatus = Math.max(Math.abs(Number(eq.residualFxKN)||0),Math.abs(Number(eq.residualFyKN)||0),Math.abs(Number(eq.residualMomentKNm)||0)) < 1e-7 ? 'RESIDUAL WITHIN 1e-7 ABSOLUTE' : 'REVIEW';
      for (const node of result.nodeResults || []) rows.push(['NODE',result.combo?.name,node.id,'','',node.x,node.y,'',node.support,node.rx,node.ry,node.rm,'','','','',equilibriumStatus]);
      for (const member of result.memberResults || []) rows.push(['MEMBER',result.combo?.name,member.id,member.ni,member.nj,'','',member.L,'','','','',member.maxAbsShearKN,member.maxAbsMomentKNm,member.maxDeflectionM*1000,member.maxElasticExtremeFibreStressMPa,equilibriumStatus]);
    }
    return rows.map(row => row.map(csvEscape).join(',')).join('\r\n');
  }

  function modelToDxf(model, threeD = false) {
    if (!model || !Array.isArray(model.nodes) || !Array.isArray(model.members)) throw new Error('Generate a frame model before exporting its DXF.');
    const nodes = new Map(model.nodes.map(n=>[n.id,n]));
    const pairs = (code,value) => `${code}\n${value}\n`;
    const f = value => {
      const n = Number(value);
      if (!Number.isFinite(n)) throw new Error('Non-finite coordinate prevented DXF export.');
      return n.toFixed(6).replace(/(?:\.0+|(?:(\.\d*?)0+))$/,'$1').replace(/\.$/,'') || '0';
    };
    const map = p => threeD ? [p.x,0,p.y] : [p.x,p.y,0];
    const layers = ['0','TVX-COLUMNS','TVX-BEAMS','TVX-NODES','TVX-SUPPORTS','TVX-LABELS'];
    const all = model.nodes.map(map);
    const mins = [0,1,2].map(k=>Math.min(...all.map(p=>p[k])));
    const maxs = [0,1,2].map(k=>Math.max(...all.map(p=>p[k])));
    const height = Math.max(0.10,Math.min(model.modelGenerator.configuration.bayWidthM,model.modelGenerator.configuration.storeyHeightM)*0.035);
    let out = pairs(0,'SECTION')+pairs(2,'HEADER')+pairs(9,'$ACADVER')+pairs(1,'AC1009')+pairs(9,'$INSUNITS')+pairs(70,6);
    out += pairs(9,'$EXTMIN')+pairs(10,f(mins[0]))+pairs(20,f(mins[1]))+pairs(30,f(mins[2]));
    out += pairs(9,'$EXTMAX')+pairs(10,f(maxs[0]))+pairs(20,f(maxs[1]))+pairs(30,f(maxs[2]))+pairs(0,'ENDSEC');
    out += pairs(0,'SECTION')+pairs(2,'TABLES')+pairs(0,'TABLE')+pairs(2,'LAYER')+pairs(70,layers.length);
    layers.forEach((layer,i)=>{out+=pairs(0,'LAYER')+pairs(2,layer)+pairs(70,0)+pairs(62,i===0?7:([7,1,3,2,4][(i-1)%5]))+pairs(6,'CONTINUOUS');});
    out += pairs(0,'ENDTAB')+pairs(0,'ENDSEC')+pairs(0,'SECTION')+pairs(2,'ENTITIES');
    out += pairs(999,threeD?'TERRAVEX v163: single planar frame mapped to XZ coordinates. NOT A FULL 3D BUILDING MODEL.':'TERRAVEX v163: single 2D frame elevation. NOT A CONSTRUCTION-APPROVED DESIGN.');
    let lineCount = 0;
    for (const member of model.members) {
      const a=nodes.get(member.ni),b=nodes.get(member.nj);if(!a||!b)throw new Error(`Member ${member.id} references a missing node.`);
      const p=map(a),q=map(b),layer=String(member.id).startsWith('C-')?'TVX-COLUMNS':'TVX-BEAMS';
      out += pairs(0,'LINE')+pairs(8,layer)+pairs(10,f(p[0]))+pairs(20,f(p[1]))+pairs(30,f(p[2]))+pairs(11,f(q[0]))+pairs(21,f(q[1]))+pairs(31,f(q[2]));
      lineCount++;
      if (!threeD) {
        const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
        out += pairs(0,'TEXT')+pairs(8,'TVX-LABELS')+pairs(10,f(mx))+pairs(20,f(my+height*0.65))+pairs(30,'0')+pairs(40,f(height))+pairs(1,member.id)+pairs(50,0);
      }
    }
    for (const node of model.nodes) {
      const p=map(node);
      out += pairs(0,'POINT')+pairs(8,'TVX-NODES')+pairs(10,f(p[0]))+pairs(20,f(p[1]))+pairs(30,f(p[2]));
      if (!threeD) out += pairs(0,'TEXT')+pairs(8,'TVX-LABELS')+pairs(10,f(p[0]+height*.2))+pairs(20,f(p[1]+height*.2))+pairs(30,'0')+pairs(40,f(height*.75))+pairs(1,node.id)+pairs(50,0);
    }
    out += pairs(0,'ENDSEC')+pairs(0,'EOF');
    return {text:out,entityCount:lineCount+model.nodes.length,coordinatePlane:threeD?'X-Z (global Y = 0)':'X-Y (global Z = 0)',isFullBuildingModel:false,units:'metres'};
  }

  function relativeError(actual, expected) {
    return Math.abs(Number(actual)-expected)/Math.max(1,Math.abs(expected));
  }

  function runSolverBenchmarks(solver) {
    if (!solver || typeof solver.analyze !== 'function') return {version:VERSION,status:'BLOCKED',reason:'Existing v92 structural solver is not available.',cases:[]};
    const common = {E_GPa:200,A_mm2:10000,I_mm4:8000000,depth_mm:300,udl:{D:0,L:0,W:0},pointLoads:[]};
    const cases = [];
    try {
      const ssModel = {
        title:'Independent benchmark — simply supported beam under uniform load',
        nodes:[{id:'A',x:0,y:0,support:'pin',loads:[]},{id:'B',x:6,y:0,support:'rollerY',loads:[]}],
        members:[{id:'SS1',ni:'A',nj:'B',...common,udl:{D:-10,L:0,W:0}}],
        combos:[{id:'D1',name:'D only reference',D:1,L:0,W:0}]
      };
      const ss=solver.analyze(ssModel).results[0];
      const ssChecks=[
        {name:'Left support reaction',actual:ss.nodeResults.find(n=>n.id==='A')?.ry,expected:30,unit:'kN'},
        {name:'Right support reaction',actual:ss.nodeResults.find(n=>n.id==='B')?.ry,expected:30,unit:'kN'},
        {name:'Maximum bending moment',actual:Math.abs(ss.maxMomentKNm.value),expected:45,unit:'kN·m'},
        {name:'Maximum shear',actual:Math.abs(ss.maxShearKN.value),expected:30,unit:'kN'},
        {name:'Maximum displacement',actual:Math.abs(ss.maxDeflectionM.value),expected:0.10546875,unit:'m'}
      ].map(x=>({...x,relativeError:relativeError(x.actual,x.expected),status:Number.isFinite(x.actual)&&relativeError(x.actual,x.expected)<=1e-6?'PASS':'FAIL'}));
      const ssEq=ss.equilibrium||{};
      const ssEqResidual=Math.max(Math.abs(Number(ssEq.residualFxKN)),Math.abs(Number(ssEq.residualFyKN)),Math.abs(Number(ssEq.residualMomentKNm)));
      ssChecks.push({name:'Global equilibrium residual',actual:ssEqResidual,expected:0,unit:'kN / kN·m mixed residual absolute maximum',relativeError:ssEqResidual,status:Number.isFinite(ssEqResidual)&&ssEqResidual<=1e-7?'PASS':'FAIL'});
      cases.push({id:'SS-UDL-06M',name:'Simply supported 6 m beam · 10 kN/m UDL',status:ssChecks.every(x=>x.status==='PASS')?'PASS':'FAIL',checks:ssChecks,reference:'R = wL/2; Mmax = wL²/8; δmax = 5wL⁴/(384EI).'});

      const cantileverModel = {
        title:'Independent benchmark — cantilever with tip load',
        nodes:[{id:'A',x:0,y:0,support:'fixed',loads:[]},{id:'B',x:3,y:0,support:'free',loads:[{case:'D',fx:0,fy:-10,mz:0}]}],
        members:[{id:'CANT1',ni:'A',nj:'B',...common}],
        combos:[{id:'D1',name:'D only reference',D:1,L:0,W:0}]
      };
      const cant=solver.analyze(cantileverModel).results[0];
      const base=cant.nodeResults.find(n=>n.id==='A'),tip=cant.nodeResults.find(n=>n.id==='B');
      const cantChecks=[
        {name:'Fixed support vertical reaction',actual:base?.ry,expected:10,unit:'kN'},
        {name:'Fixed support moment reaction',actual:base?.rm,expected:30,unit:'kN·m'},
        {name:'Maximum bending moment',actual:Math.abs(cant.maxMomentKNm.value),expected:30,unit:'kN·m'},
        {name:'Tip vertical displacement',actual:Math.abs(tip?.uy),expected:0.05625,unit:'m'}
      ].map(x=>({...x,relativeError:relativeError(x.actual,x.expected),status:Number.isFinite(x.actual)&&relativeError(x.actual,x.expected)<=1e-6?'PASS':'FAIL'}));
      const cEq=cant.equilibrium||{};
      const cEqResidual=Math.max(Math.abs(Number(cEq.residualFxKN)),Math.abs(Number(cEq.residualFyKN)),Math.abs(Number(cEq.residualMomentKNm)));
      cantChecks.push({name:'Global equilibrium residual',actual:cEqResidual,expected:0,unit:'kN / kN·m mixed residual absolute maximum',relativeError:cEqResidual,status:Number.isFinite(cEqResidual)&&cEqResidual<=1e-7?'PASS':'FAIL'});
      cases.push({id:'CANT-TIP-03M',name:'3 m cantilever · 10 kN downward tip load',status:cantChecks.every(x=>x.status==='PASS')?'PASS':'FAIL',checks:cantChecks,reference:'R = P; Mbase = PL; δtip = PL³/(3EI).'});
    } catch (error) {
      return {version:VERSION,status:'FAIL',reason:String(error.message||error),cases};
    }
    return {version:VERSION,status:cases.every(x=>x.status==='PASS')?'PASS':'FAIL',scope:'Two independent analytical benchmark cases only; not a universal accuracy score, code-compliance validation or full solver certification.',tolerance:'Relative error <= 1e-6 for scalar reference responses; absolute equilibrium residual <= 1e-7 in the solver output units.',cases};
  }

  function benchmarkHtml(bench) {
    if (!bench) return '<p>Benchmark suite not run.</p>';
    const items=(bench.cases||[]).map(c=>`<h3>${esc(c.name)} — ${esc(c.status)}</h3><p>${esc(c.reference||'')}</p><table><thead><tr><th>Check</th><th>Actual</th><th>Reference</th><th>Relative error</th><th>Status</th></tr></thead><tbody>${(c.checks||[]).map(x=>`<tr><td>${esc(x.name)}</td><td>${fmt(x.actual,8)} ${esc(x.unit)}</td><td>${fmt(x.expected,8)}</td><td>${fmt(x.relativeError,10)}</td><td>${esc(x.status)}</td></tr>`).join('')}</tbody></table>`).join('');
    return `<h2>v92 solver analytical benchmark</h2><p><b>Suite status:</b> ${esc(bench.status)}. ${esc(bench.scope||bench.reason||'')}</p>${items}<p class="muted">These two canonical beam cases verify a limited set of solver responses against closed-form equations. They do not establish accuracy for arbitrary structures or design-code compliance.</p>`;
  }

  function mount(root) {
    const doc=root.document;
    const host=doc.getElementById('tvxEngineeringAnalysisVerification');
    if (!host || host.dataset.v163Mounted==='true') return false;
    const core=root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V162;
    const solver=root.TERRAVEX_STRUCTURAL_ANALYSIS_V92;
    if (!core) { console.warn('[TERRAVEX v163] v162 Engineering Analysis Center is not present; v163 extension was not mounted.'); return false; }
    host.dataset.v163Mounted='true';
    const state={model:null,modelFileName:null,modelFileId:null,analysis:null,benchmarks:null,generatedAt:null};
    const $=id=>doc.getElementById(id);
    const text=(id,value)=>{const el=$(id);if(el)el.textContent=String(value??'');};
    const html=(id,value)=>{const el=$(id);if(el)el.innerHTML=value;};
    const toast=message=>{if(typeof root.toast==='function')root.toast(message);else text('tvxEavV163Status',message);};
    const download=(name,content,type='text/plain;charset=utf-8')=>{
      const blob=content instanceof Blob?content:new Blob([content],{type});
      const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;doc.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);
    };
    function activateTab(target) {
      host.querySelectorAll('[data-eav-tab]').forEach(button=>{const active=button.dataset.eavTab===target;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
      host.querySelectorAll('[data-eav-panel]').forEach(panel=>{panel.hidden=panel.dataset.eavPanel!==target;});
    }
    function readConfig() {
      const get=id=>$(id)?.value;
      return {
        title:get('tvxEavBTitle'),project:get('tvxEavBProject'),preparedBy:get('tvxEavBPreparedBy'),
        bays:get('tvxEavBBays'),storeys:get('tvxEavBStoreys'),bayWidthM:get('tvxEavBBayWidth'),storeyHeightM:get('tvxEavBStoreyHeight'),baseSupport:get('tvxEavBSupport'),
        columns:{E_GPa:get('tvxEavColE'),A_mm2:get('tvxEavColA'),I_mm4:get('tvxEavColI'),depth_mm:get('tvxEavColDepth')},
        beams:{E_GPa:get('tvxEavBeamE'),A_mm2:get('tvxEavBeamA'),I_mm4:get('tvxEavBeamI'),depth_mm:get('tvxEavBeamDepth')},
        qDkNm:get('tvxEavBQd'),qLkNm:get('tvxEavBQl'),windFxKN:get('tvxEavBWind'),
        factorD:get('tvxEavBFactorD'),factorL:get('tvxEavBFactorL'),factorW:get('tvxEavBFactorW')
      };
    }
    function renderPreview(model) {
      const conf=model.modelGenerator.configuration;
      const width=720,height=340,pad=48;
      const span=conf.bays*conf.bayWidthM,rise=conf.storeys*conf.storeyHeightM;
      const scale=Math.min((width-2*pad)/span,(height-2*pad)/rise);
      const ox=(width-span*scale)/2,oy=height-pad;
      const x=n=>ox+n*scale,y=n=>oy-n*scale;
      const lines=model.members.map(m=>{const a=model.nodes.find(n=>n.id===m.ni),b=model.nodes.find(n=>n.id===m.nj);const isCol=m.id.startsWith('C-');return `<line x1="${x(a.x)}" y1="${y(a.y)}" x2="${x(b.x)}" y2="${y(b.y)}" class="${isCol?'column':'beam'}"/><text x="${(x(a.x)+x(b.x))/2+4}" y="${(y(a.y)+y(b.y))/2-5}" class="member-label">${esc(m.id)}</text>`;}).join('');
      const nodes=model.nodes.map(n=>`<circle cx="${x(n.x)}" cy="${y(n.y)}" r="4"/><text x="${x(n.x)+6}" y="${y(n.y)-6}" class="node-label">${esc(n.id)}</text>`).join('');
      const widthDim=`<text x="${width/2}" y="${height-8}" text-anchor="middle" class="dimension">FRAME SPAN ${fmt(span,3)} m · ${conf.bays} BAY(S)</text>`;
      const heightDim=`<text x="8" y="${height/2}" class="dimension" transform="rotate(-90 8 ${height/2})">HEIGHT ${fmt(rise,3)} m · ${conf.storeys} STOREY(S)</text>`;
      html('tvxEavBPreview',`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Parametric 2D frame elevation preview"><defs><pattern id="tvxEavBGrid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" class="grid" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#tvxEavBGrid)"/>${lines}${nodes}${widthDim}${heightDim}</svg>`);
      const cols=model.members.filter(m=>m.id.startsWith('C-')).length,beams=model.members.length-cols;
      html('tvxEavBPreviewSummary',`<div class="tvx-eav-metrics"><div><b>${model.nodes.length}</b><small>JOINTS</small></div><div><b>${cols}</b><small>COLUMN MEMBERS</small></div><div><b>${beams}</b><small>BEAM MEMBERS</small></div><div><b>${model.combos.length}</b><small>USER FACTOR SET</small></div></div><p class="tvx-eav-muted">Frame: ${conf.bays} bay(s) × ${conf.storeys} storey(s) · span ${fmt(span,3)} m · height ${fmt(rise,3)} m · base ${esc(conf.baseSupport.toUpperCase())}. One planar frame only.</p>`);
    }
    function renderStatus(message,tone='partial') {const el=$('tvxEavV163Status');if(el){el.textContent=message;el.dataset.tone=tone;}}
    function clearGenerated(reason) {
      if (!state.model) return;
      state.model=null;state.modelFileName=null;state.modelFileId=null;state.analysis=null;state.generatedAt=null;
      const ack=$('tvxEavInputAck');if(ack)ack.checked=false;
      root.dispatchEvent(new CustomEvent('tvx:engineering-workspace-updated',{detail:{reason:'v163 frame builder inputs changed'}}));
      html('tvxEavBPreview','<div class="tvx-eav-empty">Builder inputs changed. Generate a new frame model before exporting or analysing.</div>');
      html('tvxEavBPreviewSummary','<div class="tvx-eav-empty">No current generated model.</div>');
      html('tvxEavV163Results','<div class="tvx-eav-empty">No current model analysis.</div>');
      renderStatus(`MODEL INVALIDATED · ${reason}`,'warn');
    }
    async function addModelToWorkspace() {
      if (!state.model) throw new Error('Generate a frame model first.');
      const workspace=root.TERRAVEX_ENGINEERING_WORKSPACE;
      if (!workspace?.addFiles || !workspace?.getDisciplineSnapshot) throw new Error('The existing Engineering Project Workspace intake API is unavailable.');
      if (typeof root.File!=='function') throw new Error('This browser does not support the File API required by the Workspace upload bridge.');
      const timestamp=String(Date.now());
      const filename=`TERRAVEX-GENERATED-2D-FRAME-${timestamp}.json`;
      const file=new root.File([JSON.stringify(state.model,null,2)],filename,{type:'application/json',lastModified:Date.now()});
      await workspace.addFiles([file]);
      const snapshot=workspace.getDisciplineSnapshot();
      const record=(snapshot?.files||[]).find(item=>item.name===filename && item.ext==='json');
      if (!record) throw new Error('The generated model could not be found in the shared Project Workspace after upload.');
      state.modelFileName=filename;state.modelFileId=record.id;
      const selectButton=[...host.querySelectorAll('[data-eav-use-model]')].find(button=>button.dataset.eavUseModel===record.id);
      if (selectButton) selectButton.click();
      else {
        root.dispatchEvent(new CustomEvent('tvx:engineering-workspace-updated',{detail:snapshot}));
        throw new Error('The model was added to the Project Workspace, but the Engineering Analysis Center selection control did not refresh. Select it from Design Intake.');
      }
      renderStatus('MODEL ADDED TO WORKSPACE · SELECTED FOR FEM','good');
      return record;
    }
    async function generateModel(addToWorkspace=false) {
      const model=buildPortalFrameModel(readConfig());
      const ack=$('tvxEavInputAck');if(ack)ack.checked=false;
      state.model=model;state.analysis=null;state.generatedAt=new Date().toISOString();
      renderPreview(model);
      renderStatus('PARAMETRIC FRAME GENERATED · INPUTS STILL UNVERIFIED','good');
      text('tvxEavBModelMeta',`${model.nodes.length} nodes · ${model.members.length} members · ${model.title}`);
      if (addToWorkspace) await addModelToWorkspace();
      return model;
    }
    function renderBenchmarks(bench) {
      state.benchmarks=bench;
      const cards=(bench.cases||[]).map(test=>`<section class="tvx-eav-check-group"><h4>${esc(test.name)} <span class="tvx-eav-check-dot ${test.status.toLowerCase()}">${esc(test.status)}</span></h4><small>${esc(test.reference)}</small>${(test.checks||[]).map(item=>`<div class="tvx-eav-check"><span class="tvx-eav-check-dot ${item.status.toLowerCase()}">${esc(item.status)}</span><div><b>${esc(item.name)}</b><small>Actual ${fmt(item.actual,9)} · Reference ${fmt(item.expected,9)} · Relative error ${fmt(item.relativeError,10)}</small></div></div>`).join('')}</section>`).join('');
      html('tvxEavV163BenchResults',`<div class="tvx-eav-result"><h4>ANALYTICAL BENCHMARK SUITE · ${esc(bench.status)}</h4><p>${esc(bench.scope||bench.reason||'')}</p></div>${cards}`);
    }
    function runBenchmarks() {
      const result=runSolverBenchmarks(root.TERRAVEX_STRUCTURAL_ANALYSIS_V92);
      renderBenchmarks(result);
      renderStatus(`SOLVER BENCHMARK ${result.status}` ,result.status==='PASS'?'good':'warn');
      return result;
    }
    async function runGeneratedAnalysis() {
      const button=$('tvxEavV163RunFrame');if(button)button.disabled=true;
      try {
        if (!state.model) throw new Error('Generate a parametric frame model first.');
        if (!$('tvxEavInputAck')?.checked) { activateTab('analysis'); throw new Error('Confirm in Analysis & Checks that the generated geometry, support, section, material, loads and user factors were checked against project records, then run again.'); }
        const workspace=root.TERRAVEX_ENGINEERING_WORKSPACE;
        const currentRecord=(workspace?.getDisciplineSnapshot?.()?.files||[]).find(item=>item.name===state.modelFileName && item.ext==='json');
        if (!currentRecord) await addModelToWorkspace();
        else {
          state.modelFileId=currentRecord.id;
          const selectButton=[...host.querySelectorAll('[data-eav-use-model]')].find(button=>button.dataset.eavUseModel===currentRecord.id);
          if (selectButton) selectButton.click();
          else throw new Error('The generated model is not selectable in the Engineering Analysis Center file list.');
        }
        activateTab('analysis');
        const headline=$('tvxEavResultHeadline');
        await core.runAnalysis();
        if ((headline?.textContent||'').includes('NOT COMPLETED')) throw new Error($('tvxEavResultSub')?.textContent||'The core Engineering Analysis Center did not complete the review.');
        const validated=core.validateFrameModel(state.model,root.TERRAVEX_STRUCTURAL_ANALYSIS_V92);
        const report=root.TERRAVEX_STRUCTURAL_ANALYSIS_V92.analyze(validated.normalized);
        const bench=runBenchmarks();
        state.analysis={model:validated.normalized,report,benchmarks:bench,sourceBasis:state.model.sourceBasis,acknowledgedAt:new Date().toISOString(),acknowledgement:'User checked the Engineering Analysis Center input provenance acknowledgement.'};
        const comboRows=report.results.map(result=>`<tr><td>${esc(result.combo.name)}</td><td>${fmt(Math.abs(result.maxMomentKNm.value),5)}</td><td>${fmt(Math.abs(result.maxShearKN.value),5)}</td><td>${fmt(Math.abs(result.maxDeflectionM.value)*1000,5)}</td><td>${fmt(result.maxElasticStressMPa?.value ?? result.maxElasticStressMPa?.value,5)}</td></tr>`).join('');
        const memberRows=report.results[0].memberResults.map(member=>`<tr><td>${esc(member.id)}</td><td>${esc(member.ni)}–${esc(member.nj)}</td><td>${fmt(member.L,4)}</td><td>${fmt(member.maxAbsShearKN,4)}</td><td>${fmt(member.maxAbsMomentKNm,4)}</td><td>${fmt(member.maxDeflectionM*1000,4)}</td><td>${fmt(member.maxElasticExtremeFibreStressMPa,4)}</td></tr>`).join('');
        html('tvxEavV163Results',`<div class="tvx-eav-result"><h4>FRAME FEM COMPLETED · ${esc(bench.status)} BENCHMARK SUITE</h4><p>${report.model.nodeCount} nodes · ${report.model.memberCount} members · ${report.results.length} user-defined factor set(s). Results remain preliminary.</p></div><h4>Combination response summary</h4><table class="tvx-eav-table"><thead><tr><th>Factor set</th><th>Max |M| kN·m</th><th>Max |V| kN</th><th>Max disp. mm</th><th>Stress MPa</th></tr></thead><tbody>${comboRows}</tbody></table><h4>Member response · first factor set</h4><table class="tvx-eav-table"><thead><tr><th>Member</th><th>Nodes</th><th>L m</th><th>V kN</th><th>M kN·m</th><th>Disp. mm</th><th>Stress MPa</th></tr></thead><tbody>${memberRows}</tbody></table><p class="tvx-eav-muted">Stress is the v92 elastic extreme-fibre estimate, not an RCC/steel code capacity check. Deflection and member actions are solver responses, not acceptance checks.</p>`);
        renderStatus('FRAME ANALYSIS COMPLETE · PRELIMINARY / NOT CODE VERIFIED','good');
        $('tvxEavV163Results')?.scrollIntoView({behavior:'smooth',block:'nearest'});
      } catch (error) {
        renderStatus(`FRAME ANALYSIS BLOCKED · ${error.message||error}`,'warn');
        toast(error.message||String(error));
      } finally {if(button)button.disabled=false;}
    }
    function frameDxf(threeD) {
      if (!state.model) throw new Error('Generate a frame model before exporting the frame DXF.');
      const out=modelToDxf(state.model,threeD);
      const filename=`${(state.model.title||'TERRAVEX-FRAME').replace(/[^A-Za-z0-9_-]+/g,'-')}-${threeD?'3D-XZ-COORDINATE':'2D-ELEVATION'}-R12.dxf`;
      download(filename,out.text,'application/dxf;charset=utf-8');
      text('tvxEavCadExportNote',`${out.entityCount} entities · ${out.coordinatePlane} · units: metres · single frame plane only; not a full 3D building or construction-approved drawing.`);
    }
    function exportGeneratedReport() {
      if (!state.analysis) throw new Error('Run the generated-frame analysis and verification first.');
      if (!$('tvxEavInputAck')?.checked) throw new Error('Input acknowledgement is no longer checked. Re-run the analysis before report export.');
      const a=state.analysis,m=state.model,first=a.report.results[0];
      const nodeRows=first.nodeResults.map(n=>`<tr><td>${esc(n.id)}</td><td>${fmt(n.x,5)}</td><td>${fmt(n.y,5)}</td><td>${esc(n.support)}</td><td>${fmt(n.rx,6)}</td><td>${fmt(n.ry,6)}</td><td>${fmt(n.rm,6)}</td><td>${fmt(n.ux*1000,6)}</td><td>${fmt(n.uy*1000,6)}</td><td>${fmt(n.rz,8)}</td></tr>`).join('');
      const memberRows=a.report.results.flatMap(r=>r.memberResults.map(member=>`<tr><td>${esc(r.combo.name)}</td><td>${esc(member.id)}</td><td>${esc(member.ni)}–${esc(member.nj)}</td><td>${fmt(member.L,5)}</td><td>${fmt(member.maxAbsShearKN,6)}</td><td>${fmt(member.maxAbsMomentKNm,6)}</td><td>${fmt(member.maxDeflectionM*1000,6)}</td><td>${fmt(member.maxElasticExtremeFibreStressMPa,6)}</td></tr>`)).join('');
      const warnings=(a.report.warnings||[]).map(x=>`<li>${esc(x)}</li>`).join('');
      const htmlDoc=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)} · TERRAVEX v163 Frame Report</title><style>body{font:13px/1.5 Arial,sans-serif;color:#203040;max-width:1200px;margin:24px auto;padding:0 22px}h1,h2,h3{color:#164566}table{border-collapse:collapse;width:100%;margin:12px 0;font-size:11px}th,td{border:1px solid #c9d4de;padding:6px;text-align:left}th{background:#edf3f8}.warn{padding:12px;border-left:4px solid #b98025;background:#fff5e3}.ok{color:#08764d}.muted{font-size:11px;color:#607588}@media print{button{display:none}body{max-width:none;margin:0}}</style></head><body><h1>TERRAVEX v163 · 2D FRAME ANALYSIS &amp; VERIFICATION REPORT</h1><h2>${esc(m.title)}</h2><p>Project: ${esc(m.sourceBasis.project)} · Generated: ${esc(state.generatedAt)} · Analysis acknowledgement: ${esc(a.acknowledgedAt)}</p><div class="warn"><b>PRELIMINARY ENGINEERING ANALYSIS — NOT FOR CONSTRUCTION.</b> This report covers one user-defined 2D rigid-jointed frame plane analysed by the existing v92 first-order, small-displacement, linear-elastic Euler–Bernoulli FEM solver. It is not a full building analysis, design-code check, engineering certificate, permit or construction approval. All geometry, supports, material/section data, loads and user factors require independent project-record verification.</div><h2>Input provenance</h2><table><tr><th>Project / Drawing basis</th><td>${esc(m.sourceBasis.drawing)}</td></tr><tr><th>Prepared by</th><td>${esc(m.sourceBasis.preparedBy)}</td></tr><tr><th>Input acknowledgement</th><td>Checkbox confirmed in user interface at ${esc(a.acknowledgedAt)}. User acknowledgement is not independent verification or design approval.</td></tr><tr><th>Units</th><td>Coordinates: m · Forces: kN · Moments: kN·m · E: GPa · A: mm² · I: mm⁴ · Depth: mm</td></tr></table><h2>Model summary</h2><p>${m.nodes.length} nodes · ${m.members.length} members · ${m.members.filter(x=>x.id.startsWith('C-')).length} columns · ${m.members.filter(x=>x.id.startsWith('B-')).length} beams · ${a.report.results.length} user-defined factor set(s).</p><h2>Node coordinates and reactions</h2><table><thead><tr><th>Node</th><th>X m</th><th>Y m</th><th>Support</th><th>Rx kN</th><th>Ry kN</th><th>Mz kN·m</th><th>Ux mm</th><th>Uy mm</th><th>Rz rad</th></tr></thead><tbody>${nodeRows}</tbody></table><h2>Member response results</h2><table><thead><tr><th>Factor set</th><th>Member</th><th>Nodes</th><th>L m</th><th>Max V kN</th><th>Max M kN·m</th><th>Max displacement mm</th><th>Elastic stress MPa</th></tr></thead><tbody>${memberRows}</tbody></table><h2>Solver applicability</h2><p>${esc(a.report.solver)}. The connected v92 engine is a bounded planar solver and does not include: ${esc((a.report.limits?.notIncluded||[]).join('; '))}.</p><h2>Independent analytical benchmark suite</h2>${benchmarkHtml(a.benchmarks)}<h2>Solver warnings</h2><ul>${warnings}</ul><h2>Model-specific assumptions and exclusions</h2><ul>${(m.notes||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="muted">TERRAVEX v${VERSION} · Generated from user-entered model data in the current browser session. The displayed numerical outputs are solver responses only and are not member-capacity or code-compliance checks. Obtain independent review by a qualified structural engineer before any real-world use.</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`;
      const safe=(m.title||'TERRAVEX-FRAME').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,70);
      download(`${safe}-TERRAVEX-v163-STRUCTURAL-ANALYSIS-REPORT.html`,htmlDoc,'text/html;charset=utf-8');
    }
    function exportStructuralCsv() {
      if (!state.analysis) throw new Error('Run the generated-frame analysis before exporting structural results.');
      const csv=structuralResultsCsv(state.model,state.analysis.report);
      download('TERRAVEX-v163-STRUCTURAL-FRAME-RESULTS.csv',csv,'text/csv;charset=utf-8');
    }
    function clearBuilder() {
      state.model=null;state.modelFileName=null;state.modelFileId=null;state.analysis=null;
      const ack=$('tvxEavInputAck');if(ack)ack.checked=false;
      html('tvxEavBPreview','<div class="tvx-eav-empty">No model generated.</div>');html('tvxEavBPreviewSummary','<div class="tvx-eav-empty">No current generated model.</div>');html('tvxEavV163Results','<div class="tvx-eav-empty">No current model analysis.</div>');
      renderStatus('BUILDER SESSION CLEARED','partial');
    }
    function bind() {
      host.querySelector('[data-eav-tab="builder"]')?.addEventListener('click',()=>activateTab('builder'));
      host.querySelectorAll('[data-eav-tab]:not([data-eav-tab="builder"])').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.eavTab)));
      $('tvxEavBGenerate')?.addEventListener('click',()=>{try{const model=buildPortalFrameModel(readConfig());state.model=model;state.analysis=null;state.generatedAt=new Date().toISOString();renderPreview(model);text('tvxEavBModelMeta',`${model.nodes.length} nodes · ${model.members.length} members · ${model.title}`);renderStatus('MODEL GENERATED · UNVERIFIED INPUTS','good');}catch(error){renderStatus(`MODEL GENERATION BLOCKED · ${error.message}`,'warn');toast(error.message);}});
      $('tvxEavBGenerateAdd')?.addEventListener('click',async()=>{const button=$('tvxEavBGenerateAdd');if(button)button.disabled=true;try{await generateModel(true);toast('Parametric frame model created and linked to Engineering Workspace. Check input values, then acknowledge before analysis.');}catch(error){renderStatus(`WORKSPACE ADD FAILED · ${error.message}`,'warn');toast(error.message||String(error));}finally{if(button)button.disabled=false;}});
      $('tvxEavBDownloadJson')?.addEventListener('click',()=>{try{if(!state.model)generateModel(false);download('TERRAVEX-GENERATED-2D-FRAME-v163.json',JSON.stringify(state.model,null,2),'application/json');}catch(error){toast(error.message);}});
      $('tvxEavV163RunFrame')?.addEventListener('click',runGeneratedAnalysis);
      $('tvxEavV163Bench')?.addEventListener('click',runBenchmarks);
      $('tvxEavV163Frame2D')?.addEventListener('click',()=>{try{frameDxf(false);}catch(error){toast(error.message);}});
      $('tvxEavV163Frame3D')?.addEventListener('click',()=>{try{frameDxf(true);}catch(error){toast(error.message);}});
      $('tvxEavV163Report')?.addEventListener('click',()=>{try{exportGeneratedReport();}catch(error){toast(error.message);}});
      $('tvxEavV163Csv')?.addEventListener('click',()=>{try{exportStructuralCsv();}catch(error){toast(error.message);}});
      $('tvxEavBClear')?.addEventListener('click',clearBuilder);
      host.querySelectorAll('[data-eav-builder-input]').forEach(input=>{
        input.addEventListener('input',()=>clearGenerated('builder input changed'));
        input.addEventListener('change',()=>clearGenerated('builder input changed'));
      });
      const initialBench=runSolverBenchmarks(solver);renderBenchmarks(initialBench);
    }
    bind();
    root.TERRAVEX_ENGINEERING_ANALYSIS_VERIFICATION_V163={
      version:VERSION,
      buildPortalFrameModel,
      validateBuilderConfig,
      modelToDxf,
      structuralResultsCsv,
      runSolverBenchmarks,
      getState:()=>({version:VERSION,hasModel:!!state.model,modelFileName:state.modelFileName,hasAnalysis:!!state.analysis,benchmarkStatus:state.benchmarks?.status||'NOT_RUN'}),
      getModel:()=>state.model?JSON.parse(JSON.stringify(state.model)):null
    };
    return true;
  }

  return {version:VERSION,SCHEMA,MAX_NODES,MAX_MEMBERS,validateBuilderConfig,buildPortalFrameModel,modelToDxf,structuralResultsCsv,runSolverBenchmarks,benchmarkHtml,mount};
});
