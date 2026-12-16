/* TERRAVEX APEX v109 — Geotechnical Intelligence Core
 * Evidence registry, traceable project-data import, quality audit, reference library,
 * and guarded access to existing v99 settlement / axial pile-group screening methods.
 * This is not an autonomous geotechnical design or code-compliance solver.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '109.0.0';
  const SCHEMA = 'terravex-geotechnical-project.v109';
  const KB_SCHEMA = 'terravex-geotechnical-knowledge-base.v109';
  const ARRAY_KEYS = ['sourceRegister','boreholes','soilLayers','sptRecords','cptRecords','labTests','loadCombinations','pileDesignEvidence','pileTests','monitoringRecords','consolidationLayers'];
  const NUMERIC_FIELDS = new Set([
    'latitude','longitude','groundRLm','groundwaterDepthM','topDepthM','bottomDepthM','depthM','gammaBulkKNm3','gammaDryKNm3','gammaSatKNm3','phiDeg','suKPa','EsKPa','SPTNraw','SPTN60','Nraw','N60','energyRatioPercent','qcMPa','fsKPa','u2KPa','Cc','Cr','e0','OCR','kMPerS','value','axialCompressionKN','upliftKN','horizontalXKN','horizontalYKN','momentXKNm','momentYKNm','shaftResistanceKN','toeResistanceKN','pileDiameterM','pileLengthM','groupEfficiency','maxLoadKN','settlementMM','pileHeadSettlementMM','pileStrainMicrostrain','pileLoadKN','porePressureKPa','inclinometerDisplacementMM','accelerometerX','accelerometerY','accelerometerZ'
  ]);
  const MAX_TEXT = 3000000;
  const MAX_RECORDS = 5000;
  const clone = x => JSON.parse(JSON.stringify(x));
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $ = (doc, id) => {
    // Support both $(document, id) and the one-argument $(id) calls used by mount().
    if (id === undefined) { id = doc; doc = root && root.document; }
    return doc && typeof doc.getElementById === 'function' ? doc.getElementById(id) : null;
  };
  const text = (doc, id, v) => { const el = $(doc,id); if (el) el.textContent = String(v == null ? '' : v); };
  const parseArray = (raw, label) => {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return [];
    let out; try { out = JSON.parse(s); } catch (e) { throw new Error(label + ' must be valid JSON: ' + e.message); }
    if (!Array.isArray(out)) throw new Error(label + ' must be a JSON array.');
    if (out.length > MAX_RECORDS) throw new Error(label + ' exceeds ' + MAX_RECORDS + ' records.');
    return out;
  };
  const isFiniteNumber = x => x !== null && x !== '' && Number.isFinite(Number(x));
  const has = x => x !== null && x !== undefined && String(x).trim() !== '';
  const count = a => Array.isArray(a) ? a.length : 0;
  const num = x => Number.isFinite(Number(x)) ? Number(x) : null;

  const state = { data: blankData(), knowledgeBase: null, lastAudit: null, calculations: {pileGroup:null,settlement:null}, kbStatus:'LOADING', lastError:null };
  function blankData() {
    const d = { schemaVersion:SCHEMA, generatedBy:'TERRAVEX GEOTECHNICAL INTELLIGENCE CORE v109', project:{projectId:'',name:'',jurisdiction:'',codeBasis:'',codeEdition:'',geotechnicalReportRef:'',datum:'',siteName:''} };
    ARRAY_KEYS.forEach(k => d[k] = []);
    return d;
  }

  function parseCSV(raw) {
    const s = String(raw || '').replace(/^\uFEFF/, '');
    if (s.length > MAX_TEXT) throw new Error('CSV is larger than the 3 MB import limit.');
    const rows=[]; let row=[],cell='',quoted=false;
    for(let i=0;i<s.length;i++){
      const ch=s[i],next=s[i+1];
      if(ch==='"' && quoted && next==='"'){cell+='"';i++;continue;}
      if(ch==='"'){quoted=!quoted;continue;}
      if(ch===',' && !quoted){row.push(cell);cell='';continue;}
      if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(cell);cell='';if(row.some(v=>String(v).trim()!==''))rows.push(row);row=[];continue;}
      cell+=ch;
    }
    if(quoted) throw new Error('CSV has an unterminated quoted field.');
    row.push(cell); if(row.some(v=>String(v).trim()!==''))rows.push(row);
    if(rows.length<2) throw new Error('CSV must contain a header row and at least one data row.');
    const headers=rows[0].map(x=>String(x).trim());
    if(headers.some(x=>!x)) throw new Error('CSV contains an empty header name.');
    if(new Set(headers).size!==headers.length) throw new Error('CSV contains duplicate column headers.');
    return rows.slice(1).map((r,i)=>{
      const o={}; headers.forEach((h,j)=>{const v=(r[j]??'').trim(); if(v==='')return; const key=h.trim().replace(/([_\s-]+)([a-z])/gi,(_,sep,c)=>c.toUpperCase()); o[key]=NUMERIC_FIELDS.has(key)?(Number.isFinite(Number(v))?Number(v):v):v;});
      o.importRow=i+2; return o;
    });
  }

  function normaliseData(input) {
    if(!input||typeof input!=='object'||Array.isArray(input)) throw new Error('Project JSON must be an object.');
    if(input.schemaVersion && input.schemaVersion!==SCHEMA) throw new Error('Unsupported project data schema: '+input.schemaVersion+'. Expected '+SCHEMA+'.');
    const out=blankData();
    out.project={...out.project,...(input.project&&typeof input.project==='object'?input.project:{})};
    for(const k of ARRAY_KEYS){const a=input[k]??[];if(!Array.isArray(a))throw new Error(k+' must be an array.');if(a.length>MAX_RECORDS)throw new Error(k+' exceeds '+MAX_RECORDS+' records.');out[k]=a.map(x=>x&&typeof x==='object'&&!Array.isArray(x)?clone(x):(()=>{throw new Error(k+' contains a non-object record.');})());}
    return out;
  }

  function numericAudit(rows, fields, label, issues) {
    rows.forEach((r,i)=>fields.forEach(k=>{if(has(r[k])&&!isFiniteNumber(r[k]))issues.push({severity:'ERROR',code:'NON_NUMERIC_VALUE',record:label+' '+(i+1),message:k+' must be numeric.'});}));
  }
  function auditProject(data) {
    const d=normaliseData(data), issues=[];
    const projectReady=has(d.project.name)&&has(d.project.projectId)&&has(d.project.jurisdiction)&&has(d.project.codeBasis)&&has(d.project.codeEdition);
    if(!has(d.project.name))issues.push({severity:'WARNING',code:'PROJECT_NAME_MISSING',message:'Project name is missing.'});
    if(!has(d.project.projectId))issues.push({severity:'WARNING',code:'PROJECT_ID_MISSING',message:'Project ID is missing.'});
    if(!has(d.project.jurisdiction)||!has(d.project.codeBasis)||!has(d.project.codeEdition))issues.push({severity:'WARNING',code:'CODE_BASIS_INCOMPLETE',message:'Jurisdiction, governing code and exact edition must be selected and confirmed by the project engineer.'});

    const bhIds=new Set();
    d.boreholes.forEach((b,i)=>{if(!has(b.id))issues.push({severity:'ERROR',code:'BOREHOLE_ID_MISSING',record:'Borehole '+(i+1),message:'Borehole ID is required.'});else if(bhIds.has(String(b.id)))issues.push({severity:'ERROR',code:'DUPLICATE_BOREHOLE',record:String(b.id),message:'Duplicate borehole ID.'});else bhIds.add(String(b.id));if(!has(b.sourceRef))issues.push({severity:'WARNING',code:'BOREHOLE_SOURCE_MISSING',record:String(b.id||i+1),message:'Borehole source report / log reference is missing.'});if(b.groundwater&&has(b.groundwater.depthM)&&!isFiniteNumber(b.groundwater.depthM))issues.push({severity:'ERROR',code:'INVALID_GROUNDWATER',record:String(b.id||i+1),message:'Groundwater depth must be numeric.'});});

    const byBh=new Map();
    d.soilLayers.forEach((l,i)=>{const id=String(l.boreholeId||'UNASSIGNED');if(!byBh.has(id))byBh.set(id,[]);byBh.get(id).push({...l,_row:i+1});if(!isFiniteNumber(l.topDepthM)||!isFiniteNumber(l.bottomDepthM)||Number(l.topDepthM)<0||Number(l.bottomDepthM)<=Number(l.topDepthM))issues.push({severity:'ERROR',code:'INVALID_LAYER_DEPTH',record:'Soil layer row '+(i+1),message:'Layer requires topDepthM ≥ 0 and bottomDepthM > topDepthM.'});if(!has(l.sourceRef))issues.push({severity:'WARNING',code:'LAYER_SOURCE_MISSING',record:'Soil layer row '+(i+1),message:'Layer is not linked to an investigation report / log.'});});
    for(const [bh,arr] of byBh){arr.sort((a,b)=>Number(a.topDepthM)-Number(b.topDepthM));for(let i=1;i<arr.length;i++){const prev=arr[i-1],cur=arr[i];if(isFiniteNumber(prev.bottomDepthM)&&isFiniteNumber(cur.topDepthM)){const delta=Number(cur.topDepthM)-Number(prev.bottomDepthM);if(delta<-.001)issues.push({severity:'ERROR',code:'LAYER_OVERLAP',record:bh,message:'Soil strata overlap between rows '+prev._row+' and '+cur._row+'.'});else if(delta>.05)issues.push({severity:'WARNING',code:'STRATIGRAPHY_GAP',record:bh,message:'Unrepresented depth interval of '+delta.toFixed(2)+' m between soil layers.'});}}}

    numericAudit(d.sptRecords,['depthM','Nraw','N60','energyRatioPercent'],'SPT',issues);
    d.sptRecords.forEach((r,i)=>{if(!has(r.boreholeId)||!has(r.depthM))issues.push({severity:'ERROR',code:'SPT_ID_DEPTH_MISSING',record:'SPT '+(i+1),message:'SPT record requires boreholeId and depthM.'});if(!has(r.N60)&&has(r.Nraw))issues.push({severity:'WARNING',code:'SPT_CORRECTION_NOT_RECORDED',record:'SPT '+(i+1),message:'Raw N is present but N60 is not. The core will not calculate N60 without complete equipment/energy/borehole correction inputs and a selected method.'});if(!has(r.sourceRef))issues.push({severity:'WARNING',code:'SPT_SOURCE_MISSING',record:'SPT '+(i+1),message:'SPT record requires a test-log source reference.'});});
    numericAudit(d.cptRecords,['depthM','qcMPa','fsKPa','u2KPa'],'CPT/CPTu',issues);
    d.cptRecords.forEach((r,i)=>{if(!has(r.boreholeId)||!has(r.depthM)||!has(r.qcMPa))issues.push({severity:'ERROR',code:'CPT_RECORD_INCOMPLETE',record:'CPT '+(i+1),message:'CPT record requires boreholeId, depthM and qcMPa.'});if(!has(r.sourceRef))issues.push({severity:'WARNING',code:'CPT_SOURCE_MISSING',record:'CPT '+(i+1),message:'CPT record requires a test report reference.'});});
    numericAudit(d.labTests,['depthM','value'],'Laboratory tests',issues);
    d.labTests.forEach((r,i)=>{if(!has(r.testType)||!has(r.unit)||!has(r.sourceRef))issues.push({severity:'WARNING',code:'LAB_TRACEABILITY_INCOMPLETE',record:'Lab test '+(i+1),message:'Test type, unit and report reference should be supplied.'});});

    const loadFields=['axialCompressionKN','upliftKN','horizontalXKN','horizontalYKN','momentXKNm','momentYKNm'];
    d.loadCombinations.forEach((r,i)=>{const absent=loadFields.filter(k=>!has(r[k]));if(!has(r.supportId)||!has(r.combinationId)||!has(r.limitState))issues.push({severity:'ERROR',code:'LOAD_ID_MISSING',record:'Load combination '+(i+1),message:'Support ID, combination ID and ULS/SLS limitState are required.'});if(absent.length)issues.push({severity:'WARNING',code:'LOAD_COMPONENTS_MISSING',record:String(r.supportId||i+1),message:'Explicitly enter numeric values (including confirmed zeros) for: '+absent.join(', ')+'.'});if(!has(r.sourceRef))issues.push({severity:'WARNING',code:'LOAD_SOURCE_MISSING',record:String(r.supportId||i+1),message:'Structural analysis report / load combination reference is missing.'});});
    d.pileDesignEvidence.forEach((r,i)=>{['shaftResistanceKN','toeResistanceKN','designMethod','sourceRef','reviewedBy'].forEach(k=>{if(!has(r[k]))issues.push({severity:'WARNING',code:'PILE_RESISTANCE_PROVENANCE',record:'Pile evidence '+(i+1),message:k+' is required before this record can be treated as traceable reviewed design evidence.'});});});
    d.pileTests.forEach((r,i)=>{if(!has(r.testType)||!has(r.pileId)||!has(r.sourceRef))issues.push({severity:'WARNING',code:'PILE_TEST_TRACEABILITY',record:'Pile test '+(i+1),message:'Pile ID, test type and certified test report reference are recommended.'});});
    d.monitoringRecords.forEach((r,i)=>{if(!has(r.timestamp)||!has(r.sensorType)||!has(r.unit))issues.push({severity:'WARNING',code:'MONITORING_METADATA',record:'Monitoring '+(i+1),message:'Timestamp, sensor type and unit are required.'});if(!has(r.calibrationRef))issues.push({severity:'WARNING',code:'SENSOR_CALIBRATION_MISSING',record:'Monitoring '+(i+1),message:'Calibration certificate / verification reference is not recorded.'});});

    const groups=[
      {id:'PROJECT-BASIS',label:'Project identity and code basis',weight:8,present:projectReady,count:projectReady?1:0,requirement:'Project ID, name, jurisdiction, governing code and exact edition.'},
      {id:'SOURCE-REGISTER',label:'Source / document register',weight:8,present:d.sourceRegister.length>0,count:d.sourceRegister.length,requirement:'Geotechnical report, borehole log, lab certificate and structural analysis references.'},
      {id:'BOREHOLE-LAYERS',label:'Boreholes and soil stratigraphy',weight:16,present:d.boreholes.length>0&&d.soilLayers.length>0,count:d.boreholes.length+d.soilLayers.length,requirement:'Borehole IDs, depths, strata and source-linked records.'},
      {id:'SPT',label:'SPT records',weight:10,present:d.sptRecords.length>0,count:d.sptRecords.length,requirement:'Raw N and corrected N60 must remain distinct, with correction provenance.'},
      {id:'CPT',label:'CPT / CPTu records',weight:8,present:d.cptRecords.length>0,count:d.cptRecords.length,requirement:'Depth, qc, fs, u2 where measured, units and test report reference.'},
      {id:'LAB',label:'Laboratory test evidence',weight:10,present:d.labTests.length>0,count:d.labTests.length,requirement:'Test type, sample/depth, result, unit, method and certified report source.'},
      {id:'GROUNDWATER',label:'Groundwater / piezometer history',weight:7,present:d.boreholes.some(b=>b.groundwater&&has(b.groundwater.depthM))||d.monitoringRecords.some(m=>String(m.sensorType||'').toLowerCase().includes('piezometer')),count:d.boreholes.filter(b=>b.groundwater&&has(b.groundwater.depthM)).length,requirement:'Measured date, datum, seasonal range and monitoring source.'},
      {id:'LOADS',label:'Structural support load combinations',weight:12,present:d.loadCombinations.length>0,count:d.loadCombinations.length,requirement:'Support-specific ULS/SLS axial, shear, moment and uplift values with report references.'},
      {id:'PILE-EVIDENCE',label:'Reviewed pile resistance evidence',weight:9,present:d.pileDesignEvidence.length>0,count:d.pileDesignEvidence.length,requirement:'Method-specific shaft/toe resistance or test interpretation with independent review traceability.'},
      {id:'PILE-TESTS',label:'Pile load / integrity test records',weight:6,present:d.pileTests.length>0,count:d.pileTests.length,requirement:'Test type, date, pile ID, report and acceptance basis.'},
      {id:'MONITORING',label:'Calibrated instrumentation records',weight:6,present:d.monitoringRecords.length>0,count:d.monitoringRecords.length,requirement:'Timestamped measurements, units, station, calibration and baseline.'}
    ];
    const coverage=Math.round(groups.reduce((s,g)=>s+(g.present?g.weight:0),0));
    const errors=issues.filter(x=>x.severity==='ERROR').length,warnings=issues.filter(x=>x.severity==='WARNING').length;
    const codeIds=new Set(d.sourceRegister.map(x=>String(x.id||'')));
    d.pileDesignEvidence.forEach((r,i)=>{if(has(r.sourceRef)&&!codeIds.has(String(r.sourceRef))&&!/^https?:\/\//i.test(String(r.sourceRef)))issues.push({severity:'INFO',code:'EXTERNAL_SOURCE_REFERENCE',record:'Pile evidence '+(i+1),message:'Source reference is not a sourceRegister ID or direct URL; confirm the reference resolves to the cited report.'});});
    return {schemaVersion:'terravex-geotechnical-evidence-audit.v109',generatedAt:new Date().toISOString(),evidenceCoveragePercent:coverage,coverageMeaning:'Completeness of entered evidence categories only. Not a safety score, design adequacy score, probability of failure or code-compliance result.',errors,warnings,groups,issues,summary:errors?'BLOCKED — DATA ERRORS REQUIRE CORRECTION':warnings?'REVIEW — EVIDENCE GAPS / WARNINGS':'EVIDENCE REGISTERED — PROFESSIONAL REVIEW STILL REQUIRED'};
  }

  function readDataFromUI(doc) {
    const d=blankData();
    d.project={projectId:$(doc,'tvxGicProjectId')?.value.trim()||'',name:$(doc,'tvxGicProjectName')?.value.trim()||'',jurisdiction:$(doc,'tvxGicJurisdiction')?.value||'',codeBasis:$(doc,'tvxGicCodeBasis')?.value||'',codeEdition:$(doc,'tvxGicCodeEdition')?.value.trim()||'',geotechnicalReportRef:$(doc,'tvxGicReportRef')?.value.trim()||'',datum:$(doc,'tvxGicDatum')?.value.trim()||'',siteName:$(doc,'tvxGicSiteName')?.value.trim()||''};
    const map={sourceRegister:'tvxGicSources',boreholes:'tvxGicBoreholes',soilLayers:'tvxGicSoilLayers',sptRecords:'tvxGicSPT',cptRecords:'tvxGicCPT',labTests:'tvxGicLab',loadCombinations:'tvxGicLoads',pileDesignEvidence:'tvxGicPileEvidence',pileTests:'tvxGicPileTests',monitoringRecords:'tvxGicMonitoring',consolidationLayers:'tvxGicConsolidation'};
    for(const [key,id] of Object.entries(map))d[key]=parseArray($(doc,id)?.value||'[]',key);
    return normaliseData(d);
  }
  function applyDataToUI(doc,data) {
    const d=normaliseData(data);
    for(const [key,id] of Object.entries({sourceRegister:'tvxGicSources',boreholes:'tvxGicBoreholes',soilLayers:'tvxGicSoilLayers',sptRecords:'tvxGicSPT',cptRecords:'tvxGicCPT',labTests:'tvxGicLab',loadCombinations:'tvxGicLoads',pileDesignEvidence:'tvxGicPileEvidence',pileTests:'tvxGicPileTests',monitoringRecords:'tvxGicMonitoring',consolidationLayers:'tvxGicConsolidation'})){const el=$(doc,id);if(el)el.value=JSON.stringify(d[key],null,2);}
    for(const [key,id] of Object.entries({projectId:'tvxGicProjectId',name:'tvxGicProjectName',jurisdiction:'tvxGicJurisdiction',codeBasis:'tvxGicCodeBasis',codeEdition:'tvxGicCodeEdition',geotechnicalReportRef:'tvxGicReportRef',datum:'tvxGicDatum',siteName:'tvxGicSiteName'})){const el=$(doc,id);if(el)el.value=d.project[key]??'';}
    state.data=d;state.lastAudit=null;
  }

  function renderAudit(doc,audit) {
    const host=$(doc,'tvxGicAuditOutput'); if(!host)return;
    const tone=audit.errors?'bad':audit.warnings?'warn':'good';
    host.innerHTML=`<div class="tvx-gic-audit-head"><b>${esc(audit.summary)}</b><span class="tvx-gic-pill ${tone}">${audit.evidenceCoveragePercent}% EVIDENCE COVERAGE</span></div><p class="tvx-gic-small">${esc(audit.coverageMeaning)}</p><div class="tvx-gic-audit-grid">${audit.groups.map(g=>`<div class="tvx-gic-audit-item"><span>${esc(g.label)}</span><b class="${g.present?'good':'warn'}">${g.present?'PRESENT':'MISSING'} · ${g.count}</b><small>${esc(g.requirement)}</small></div>`).join('')}</div>${audit.issues.length?`<table class="tvx-gic-table"><thead><tr><th>Severity</th><th>Record</th><th>Finding</th></tr></thead><tbody>${audit.issues.map(x=>`<tr><td><span class="tvx-gic-pill ${x.severity==='ERROR'?'bad':x.severity==='WARNING'?'warn':'info'}">${esc(x.severity)}</span></td><td>${esc(x.record||'Project')}</td><td>${esc(x.message)}</td></tr>`).join('')}</tbody></table>`:'<p class="tvx-gic-good">No structural data-integrity errors were detected by these basic checks. This does not establish design adequacy.</p>'}`;
    text(doc,'tvxGicStatus',audit.summary);
  }

  function renderKnowledge(doc,kb) {
    const host=$(doc,'tvxGicReferenceList');if(!host)return;
    if(!kb){host.textContent='Knowledge base JSON not loaded. Check that geotechnical-knowledge-base-v109.json is in the repository root and available on the deployed site.';return;}
    const refs=kb.references||[];
    host.innerHTML=refs.map(r=>`<article class="tvx-gic-reference"><div><b>${esc(r.title)}</b><small>${esc(r.authority)} · ${esc(r.edition||'Edition must be checked')} · ${esc(r.status)}</small><p>${esc((r.topics||[]).join(' · '))}</p><small>${esc(r.notes||'')}</small></div><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open source ↗</a></article>`).join('');
    text(doc,'tvxGicKbStatus',refs.length+' REFERENCE METADATA ENTRIES · VERIFY EDITION AT SOURCE');
  }

  function renderCalculation(doc,kind,result) {
    const host=$(doc,kind==='pile'?'tvxGicPileCalcOutput':'tvxGicSettlementOutput');if(!host)return;
    if(kind==='pile')host.innerHTML=`<div class="tvx-gic-audit-head"><b>${esc(result.status)}</b><span class="tvx-gic-pill ${result.status==='PASS'?'good':'warn'}">USER-SUPPLIED INPUT SCREEN</span></div><div class="tvx-gic-kv"><span>Pile count</span><b>${result.pileCount}</b></div><div class="tvx-gic-kv"><span>Allowable geotechnical group capacity</span><b>${Number(result.allowableGeotechnicalGroupCapacitykN).toFixed(2)} kN</b></div><div class="tvx-gic-kv"><span>Structural group limit</span><b>${result.allowableStructuralGroupCapacitykN==null?'NOT SUPPLIED':Number(result.allowableStructuralGroupCapacitykN).toFixed(2)+' kN'}</b></div><div class="tvx-gic-kv"><span>Governing group capacity</span><b>${Number(result.governingAllowableCapacitykN).toFixed(2)} kN</b></div><div class="tvx-gic-kv"><span>Axial demand / utilisation</span><b>${Number(result.axialDemandkN).toFixed(2)} kN / ${(result.utilization*100).toFixed(1)}%</b></div><p class="tvx-gic-small">${esc((result.limitations||[]).join(' '))}</p>`;
    else host.innerHTML=`<div class="tvx-gic-audit-head"><b>${esc(result.status||'CALCULATED')}</b><span class="tvx-gic-pill warn">PARTIAL METHOD ONLY</span></div><div class="tvx-gic-kv"><span>Estimated included-component total</span><b>${result.totalEstimatedSettlementMm==null?'NOT CALCULATED':Number(result.totalEstimatedSettlementMm).toFixed(2)+' mm'}</b></div><div class="tvx-gic-kv"><span>Primary consolidation</span><b>${result.consolidation?.totalSettlementMm==null?'NOT CALCULATED':Number(result.consolidation.totalSettlementMm).toFixed(2)+' mm'}</b></div><p class="tvx-gic-small">${esc((result.limitations||[]).join(' '))}</p>`;
  }

  async function importJSONFile(file,doc) {
    if(!file) return;
    if(file.size>MAX_TEXT) throw new Error('JSON file exceeds the 3 MB import limit.');
    const raw=await file.text(),parsed=JSON.parse(raw);applyDataToUI(doc,parsed);
    text(doc,'tvxGicImportStatus','Imported project JSON: '+file.name+' · '+ARRAY_KEYS.reduce((s,k)=>s+count(parsed[k]),0)+' records. Run the evidence audit.');
  }
  async function importCSVFile(file,doc) {
    if(!file)return;
    const target=$(doc,'tvxGicCsvDataset')?.value;if(!ARRAY_KEYS.includes(target))throw new Error('Select a valid CSV dataset type.');
    const records=parseCSV(await file.text());
    const current=readDataFromUI(doc);current[target]=current[target].concat(records);
    applyDataToUI(doc,current);
    text(doc,'tvxGicImportStatus','Imported '+records.length+' '+target+' records from '+file.name+'. Confirm units, headers and source references, then run the audit.');
  }

  function readCalcValues(doc) {
    const f=id=>$(doc,id)?.value.trim()??'';
    return {pile:{pileCount:f('tvxGicPileCount'),groupEfficiency:f('tvxGicGroupEfficiency'),shaftResistancePerPilekN:f('tvxGicShaftResistance'),toeResistancePerPilekN:f('tvxGicToeResistance'),geotechnicalFS:f('tvxGicGeoFS'),axialDemandkN:f('tvxGicAxialDemand'),structuralAllowablePerPilekN:f('tvxGicStructuralAllowable')||null,sourceReference:f('tvxGicCapacitySource')},settlement:f('tvxGicSettlementInput')};
  }

  function snapshot() {
    let data;
    const doc=root?.document;
    try { data=doc&&$('tvxGeotechnicalCoreMount')?readDataFromUI(doc):clone(state.data); }
    catch(e){return {schemaVersion:'terravex-geotechnical-output-context.v109',generatedAt:new Date().toISOString(),status:'INPUT_BLOCKED',inputError:e.message,designSafetyStatus:'NOT_ASSESSED'};}
    let audit;try{audit=auditProject(data);}catch(e){audit={summary:'AUDIT BLOCKED',issues:[{severity:'ERROR',message:e.message}],groups:[],evidenceCoveragePercent:0,errors:1,warnings:0};}
    const site=root?.TERRAVEX_PILE_SITE_INTELLIGENCE_V108?.getContext?.()||null;
    return {schemaVersion:'terravex-geotechnical-output-context.v109',generatedAt:new Date().toISOString(),status:'EVIDENCE_CONTEXT_ONLY',project:data.project,data,counts:Object.fromEntries(ARRAY_KEYS.map(k=>[k,count(data[k])])),audit,calculations:clone(state.calculations),siteObservations:site?{enabled:!!site.enabled,regionalSeismic:site.regionalSeismic?.interpretation||null,engineeringObservations:site.engineeringObservations||[],groundSensors:site.groundSensors?.interpretation||null}:null,knowledgeBase:{schemaVersion:state.knowledgeBase?.schemaVersion||KB_SCHEMA,verifiedAt:state.knowledgeBase?.verifiedAt||null,referenceCount:count(state.knowledgeBase?.references),domains:state.knowledgeBase?.domains?.map(x=>x.name)||[],references:state.knowledgeBase?.references||[],calculationMethods:state.knowledgeBase?.calculationMethods||[]},designSafetyStatus:'NOT_ASSESSED_BY_THIS_EVIDENCE_LAYER',limitations:['Evidence coverage is completeness of entered data categories only; it is not a safety score or design pass.','Raw SPT/CPT/laboratory measurements are not converted into pile resistance or design soil parameters in this release.','Capacity results, if present, use manually supplied reviewed shaft/toe resistance, group efficiency, geotechnical factor and source reference.','Settlement calculations are partial methods using the existing v99 engine and user-supplied parameters.','GPS, satellite imagery and regional earthquake catalogue context are not subsurface investigation or local design response data.']};
  }

  function buildOutputPackSectionHtml(snap) {
    if(!snap)return '';
    const s=snap, audit=s.audit||{}, groups=audit.groups||[], issues=audit.issues||[], refs=s.knowledgeBase?.references||[];
    return `<section class="tvx-gic-report"><h2>Geotechnical Intelligence &amp; Evidence Register — v109</h2><p><b>Project:</b> ${esc(s.project?.name||'Not supplied')} · <b>ID:</b> ${esc(s.project?.projectId||'Not supplied')} · <b>Jurisdiction / code:</b> ${esc([s.project?.jurisdiction,s.project?.codeBasis,s.project?.codeEdition].filter(Boolean).join(' / ')||'Not confirmed')}</p><p><b>Evidence coverage:</b> ${Number(audit.evidenceCoveragePercent||0)}% — ${esc(audit.summary||s.status||'Not audited')}. This is a completeness indicator only, not a safety or design adequacy rating.</p>${groups.length?`<table><thead><tr><th>Evidence category</th><th>Status</th><th>Records</th><th>Required evidence</th></tr></thead><tbody>${groups.map(g=>`<tr><td>${esc(g.label)}</td><td>${g.present?'PRESENT':'MISSING'}</td><td>${g.count}</td><td>${esc(g.requirement)}</td></tr>`).join('')}</tbody></table>`:''}<h3>Data record counts</h3><p>${Object.entries(s.counts||{}).map(([k,v])=>esc(k)+': '+v).join(' · ')}</p>${issues.length?`<h3>Data audit findings</h3><ul>${issues.slice(0,150).map(x=>`<li><b>${esc(x.severity)}</b> · ${esc(x.record||'Project')} — ${esc(x.message)}</li>`).join('')}</ul>`:'<p>No data audit findings recorded.</p>'}<h3>Verified calculation snapshots</h3><pre>${esc(JSON.stringify(s.calculations||{},null,2))}</pre><h3>Site / sensor context</h3><pre>${esc(JSON.stringify(s.siteObservations||null,null,2))}</pre><h3>Knowledge source register</h3><ul>${refs.map(r=>`<li><b>${esc(r.title)}</b> — ${esc(r.authority)} · ${esc(r.edition||'edition to verify')} · <a href="${esc(r.url)}">Official/source page</a></li>`).join('')}</ul><p><b>Limitations:</b> ${esc((s.limitations||[]).join(' '))}</p><p><b>Design qualification:</b> This evidence layer does not issue foundation approval, pile size/length/count, code compliance or construction release.</p></section>`;
  }

  function buildFullReportHtml(snap) {
    const s=snap||snapshot(),a=s.audit||{},refs=s.knowledgeBase?.references||[],groups=a.groups||[],issues=a.issues||[];
    const table=(rows,heads)=>`<table><thead><tr>${heads.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Geotechnical Evidence &amp; Knowledge Report</title><style>body{font:13px/1.55 Arial,sans-serif;color:#1b3040;max-width:1180px;margin:28px auto;padding:0 22px}h1,h2,h3{color:#174c70}h1{font-size:24px}.warn{padding:12px;border-left:4px solid #c08e37;background:#fff4dc;margin:14px 0}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:11px}td,th{border:1px solid #c8d4dc;padding:7px;text-align:left;vertical-align:top}th{background:#eaf0f5}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f9;padding:10px;border:1px solid #d5dee5}.small{color:#617482;font-size:10px}@media print{body{max-width:none;margin:10mm}}</style></head><body><h1>TERRAVEX — Geotechnical Intelligence &amp; Evidence Report</h1><p><b>Generated:</b> ${esc(s.generatedAt)} · <b>Project:</b> ${esc(s.project?.name||'Not supplied')} · <b>Project ID:</b> ${esc(s.project?.projectId||'Not supplied')}</p><div class="warn"><b>EVIDENCE REGISTER / PRELIMINARY SCREENING — NOT A DESIGN CERTIFICATE.</b><br>Evidence coverage reports the presence of data categories only. It does not demonstrate foundation safety, code compliance, pile capacity, settlement adequacy or construction readiness.</div><h2>1. Project Design Basis</h2>${table(Object.entries(s.project||{}).map(([k,v])=>[k,String(v??'')]),['Field','Value'])}<h2>2. Evidence Completeness</h2><p><b>${Number(a.evidenceCoveragePercent||0)}%</b> evidence coverage · ${esc(a.summary||'Not audited')}.</p>${table(groups.map(g=>[g.label,g.present?'PRESENT':'MISSING',g.count,g.requirement]),['Evidence category','Status','Records','Requirement'])}<h2>3. Data Record Inventory</h2>${table(Object.entries(s.counts||{}).map(([k,v])=>[k,v]),['Dataset','Records'])}<h2>4. Audit Findings</h2>${issues.length?table(issues.map(x=>[x.severity,x.record||'Project',x.message]),['Severity','Record','Finding']):'<p>No audit findings recorded.</p>'}<h2>5. Existing Calculator Results</h2><pre>${esc(JSON.stringify(s.calculations||{},null,2))}</pre><h2>6. Site / Monitoring Context</h2><pre>${esc(JSON.stringify(s.siteObservations||null,null,2))}</pre><h2>7. Knowledge Domains &amp; Methods</h2>${table((s.knowledgeBase?.calculationMethods||[]).map(m=>[m.title,m.implementation,m.expression,(m.requires||[]).join('; '),(m.doesNotCalculate||[]).join('; ')]),['Method','Implementation','Expression / outline','Inputs required','Limitations'])}<h2>8. Reference Register</h2>${table(refs.map(r=>[r.title,r.authority,r.edition||'Confirm edition',r.status,r.url,r.notes||'']),['Reference','Authority','Edition','Status','URL','Use / limitation'])}<h2>9. Engineering Limitations</h2><ul>${(s.limitations||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h2>10. Required Professional Review</h2><ul><li>Confirm governing jurisdiction, code edition, amendments and owner criteria.</li><li>Review borehole logs, field test records, lab data, groundwater range and geotechnical parameter selection.</li><li>Complete axial compression, uplift, lateral, combined action, group/block failure, settlement, downdrag, liquefaction, scour and global stability checks as applicable.</li><li>Complete structural pile and pile-cap design, durability, constructability, installation controls and test acceptance.</li><li>Verify every reference, report revision, calculation method and test result independently.</li></ul><p class="small">TERRAVEX GEOTECHNICAL INTELLIGENCE CORE v109 · ${esc(SCHEMA)}. External standards are represented as bibliographic metadata and must be checked at source before use.</p></body></html>`;
  }

  function download(name,content,mime) {
    if(!root?.document||!root.Blob||!root.URL?.createObjectURL) throw new Error('Browser download API is unavailable in this context.');
    const blob=new root.Blob([content],{type:mime}),url=root.URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=name;root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),2000);
  }

  function renderDomainSummary(doc,kb) {
    const host=$(doc,'tvxGicDomainSummary');if(!host||!kb)return;
    host.innerHTML=(kb.domains||[]).map(d=>`<article class="tvx-gic-domain"><b>${esc(d.name)}</b><p>${esc((d.topics||[]).join(' · '))}</p></article>`).join('');
  }

  function mount(env) {
    const doc=env?.document;if(!doc)return null;
    const host=$(doc,'tvxGeotechnicalCoreMount');if(!host||host.dataset.mounted==='true')return api;
    host.dataset.mounted='true';
    host.innerHTML=markup();
    const runAudit=()=>{try{state.data=readDataFromUI(doc);state.lastAudit=auditProject(state.data);renderAudit(doc,state.lastAudit);text(doc,'tvxGicImportStatus','Evidence audit complete · '+state.lastAudit.errors+' errors · '+state.lastAudit.warnings+' warnings.');}catch(e){text(doc,'tvxGicStatus','AUDIT BLOCKED');text(doc,'tvxGicImportStatus',e.message);}};
    $('tvxGicRunAudit')?.addEventListener('click',runAudit);
    $('tvxGicImportJson')?.addEventListener('change',async e=>{try{await importJSONFile(e.target.files?.[0],doc);}catch(err){text(doc,'tvxGicImportStatus',err.message);}finally{e.target.value='';}});
    $('tvxGicImportCsv')?.addEventListener('change',async e=>{try{await importCSVFile(e.target.files?.[0],doc);}catch(err){text(doc,'tvxGicImportStatus',err.message);}finally{e.target.value='';}});
    $('tvxGicExportJson')?.addEventListener('click',()=>{try{const d=readDataFromUI(doc);download((d.project.projectId||'project')+'-geotechnical-data-v109.json',JSON.stringify(d,null,2),'application/json;charset=utf-8');}catch(e){text(doc,'tvxGicImportStatus',e.message);}});
    $('tvxGicExportReport')?.addEventListener('click',()=>{try{state.data=readDataFromUI(doc);state.lastAudit=auditProject(state.data);const s=snapshot();download((s.project?.projectId||'project')+'-geotechnical-evidence-report-v109.html',buildFullReportHtml(s),'text/html;charset=utf-8');renderAudit(doc,state.lastAudit);}catch(e){text(doc,'tvxGicImportStatus',e.message);}});
    $('tvxGicDownloadTemplate')?.addEventListener('click',()=>download('TERRAVEX-GEOTECHNICAL-PROJECT-TEMPLATE-v109.json',JSON.stringify(templateData(),null,2),'application/json;charset=utf-8'));
    $('tvxGicRunPileCalc')?.addEventListener('click',()=>{try{const g=env.TERRAVEX_FOUNDATION_GEOTECHNICAL_V99;if(!g?.pileGroupScreen)throw new Error('Existing v99 geotechnical calculation module is not loaded.');const v=readCalcValues(doc).pile;if(!has(v.sourceReference))throw new Error('A reviewed geotechnical calculation / load-test report reference is mandatory.');const r=g.pileGroupScreen({...v,pileCount:Number(v.pileCount),groupEfficiency:Number(v.groupEfficiency),shaftResistancePerPilekN:Number(v.shaftResistancePerPilekN),toeResistancePerPilekN:Number(v.toeResistancePerPilekN),geotechnicalFS:Number(v.geotechnicalFS),axialDemandkN:Number(v.axialDemandkN),structuralAllowablePerPilekN:v.structuralAllowablePerPilekN==null?null:Number(v.structuralAllowablePerPilekN)});state.calculations.pileGroup={...r,calculationMethod:'Existing v99 transparent user-supplied axial aggregation',sourceReference:v.sourceReference,runAt:new Date().toISOString()};renderCalculation(doc,'pile',r);text(doc,'tvxGicImportStatus','Axial group aggregation completed from manually reviewed resistance inputs.');}catch(e){text(doc,'tvxGicImportStatus','Pile-group calculation blocked: '+e.message);}});
    $('tvxGicRunSettlement')?.addEventListener('click',()=>{try{const g=env.TERRAVEX_FOUNDATION_GEOTECHNICAL_V99;if(!g?.settlementCheck)throw new Error('Existing v99 geotechnical calculation module is not loaded.');const raw=readCalcValues(doc).settlement;let input;try{input=JSON.parse(raw||'{}');}catch(e){throw new Error('Settlement JSON is invalid: '+e.message);}const r=g.settlementCheck(input);state.calculations.settlement={...r,calculationMethod:'Existing v99 transparent user-parameter settlement screen',runAt:new Date().toISOString()};renderCalculation(doc,'settlement',r);text(doc,'tvxGicImportStatus','Settlement calculation completed using supplied stiffness / consolidation parameters.');}catch(e){text(doc,'tvxGicImportStatus','Settlement calculation blocked: '+e.message);}});

    const inputHandler=()=>{state.lastAudit=null;};
    host.addEventListener('input',e=>{if(e.target.matches('input,textarea,select'))inputHandler();});
    host.addEventListener('change',e=>{if(e.target.matches('input,textarea,select'))inputHandler();});

    const kbUrl=new URL('geotechnical-knowledge-base-v109.json',doc.baseURI).href;
    if(typeof env.fetch==='function')env.fetch(kbUrl,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('Knowledge-base fetch failed: HTTP '+r.status);return r.json();}).then(kb=>{if(kb.schemaVersion!==KB_SCHEMA)throw new Error('Knowledge-base schema mismatch.');state.knowledgeBase=kb;state.kbStatus='READY';renderKnowledge(doc,kb);renderDomainSummary(doc,kb);}).catch(err=>{state.kbStatus='UNAVAILABLE';text(doc,'tvxGicKbStatus','KNOWLEDGE BASE UNAVAILABLE · '+err.message);renderKnowledge(doc,null);});
    else {state.kbStatus='UNAVAILABLE';text(doc,'tvxGicKbStatus','Browser fetch is unavailable; use deployed HTTPS app.');}
    text(doc,'tvxGicImportStatus','Project data are held in this browser session until exported. No automatic upload or cloud storage is configured.');
    return api;
  }

  function templateData() {
    const d=blankData();d.project={projectId:'PROJECT-001',name:'Example project — replace all values',jurisdiction:'Bangladesh',codeBasis:'BNBC',codeEdition:'BNBC 2020 — confirm exact Part / Chapter / clauses',geotechnicalReportRef:'GEO-REPORT-REF-001',datum:'Project survey datum',siteName:'Site name'};
    d.sourceRegister=[{id:'GEO-REPORT-REF-001',type:'GEOTECHNICAL_REPORT',title:'Replace with actual report title',revision:'Rev 0',date:'YYYY-MM-DD',organisation:'Testing / consulting organisation',pageOrSection:'Borehole logs and interpretive report',sourceRef:'Actual file name / document control ID',reviewedBy:'Reviewer name',reviewStatus:'TO_BE_VERIFIED'}];
    d.boreholes=[{id:'BH-01',method:'Rotary wash / selected method',groundRLm:null,completedAt:'YYYY-MM-DD',sourceRef:'GEO-REPORT-REF-001',groundwater:{depthM:null,measuredAt:'YYYY-MM-DD',season:'Record actual seasonal condition',sourceRef:'GEO-REPORT-REF-001'}}];
    d.soilLayers=[{boreholeId:'BH-01',topDepthM:0,bottomDepthM:1,soilType:'Replace with actual soil description',USCS:'',gammaBulkKNm3:null,gammaDryKNm3:null,gammaSatKNm3:null,phiDeg:null,suKPa:null,EsKPa:null,sourceRef:'GEO-REPORT-REF-001',pageOrSection:'Actual page / log interval'}];
    d.sptRecords=[{boreholeId:'BH-01',testId:'SPT-01',depthM:1.5,Nraw:null,N60:null,energyRatioPercent:null,correctionMethod:'Record report method; do not infer',sourceRef:'GEO-REPORT-REF-001',pageOrSection:'Actual SPT table row'}];
    d.cptRecords=[{boreholeId:'CPT-01',testId:'CPT-01-001',depthM:1,qcMPa:null,fsKPa:null,u2KPa:null,sourceRef:'Actual CPT report ID'}];
    d.labTests=[{boreholeId:'BH-01',sampleId:'Sample ID',depthM:null,testType:'Atterberg / triaxial / consolidation / other',value:null,unit:'',testMethod:'',sourceRef:'Actual lab certificate ID'}];
    d.loadCombinations=[{supportId:'C-01',combinationId:'SLS-01',limitState:'SLS',axialCompressionKN:null,upliftKN:null,horizontalXKN:null,horizontalYKN:null,momentXKNm:null,momentYKNm:null,sourceRef:'Actual structural analysis report'}];
    d.pileDesignEvidence=[{pileType:'Selected pile type',pileDiameterM:null,pileLengthM:null,shaftResistanceKN:null,toeResistanceKN:null,groupEfficiency:null,designMethod:'Reference the adopted calculation method',sourceRef:'Reviewed calculation / test reference',reviewedBy:'Geotechnical engineer name'}];
    d.pileTests=[{pileId:'TP-01',testType:'Static compression / tension / lateral / dynamic / integrity',testDate:'YYYY-MM-DD',maxLoadKN:null,settlementMM:null,sourceRef:'Actual signed test report',acceptanceBasis:'Project specification / adopted standard'}];
    d.monitoringRecords=[{stationId:'ST-01',timestamp:'YYYY-MM-DDThh:mm:ssZ',sensorType:'Piezometer / inclinometer / settlement / strain / load / accelerometer',value:null,unit:'',calibrationRef:'Calibration certificate reference',sourceRef:'Instrument log reference'}];
    return d;
  }

  function markup() {
    return `<details class="tvx-gic-shell" id="tvxGicDetails"><summary><span><b>GEOTECHNICAL INTELLIGENCE CORE · v109</b><small>Knowledge base · site investigation · verified evidence · calculation traceability · engineering report</small></span><span class="tvx-gic-status" id="tvxGicStatus">NOT AUDITED</span></summary><div class="tvx-gic-body">
      <div class="tvx-gic-intro"><b>PROJECT-SPECIFIC GEOTECHNICAL KNOWLEDGE &amp; EVIDENCE WORKSPACE</b><p>Register verified code references, boreholes, SPT/CPT, laboratory data, loads, pile test reports and calibrated monitoring. The core audits evidence quality and packages traceable records into the Generate Output Pack report.</p><p class="tvx-gic-boundary">IMPORTANT: evidence completeness is not a design safety score. Raw SPT/CPT data do not become pile capacity automatically. Capacity and settlement calculations remain method-specific and require validated inputs / professional review.</p></div>
      <div class="tvx-gic-project-grid"><label>Project ID<input id="tvxGicProjectId" maxlength="80" placeholder="Project unique ID"></label><label>Project name<input id="tvxGicProjectName" maxlength="140" placeholder="Project name"></label><label>Jurisdiction<select id="tvxGicJurisdiction"><option value="">Select / not confirmed</option><option>Bangladesh</option><option>United States</option><option>United Kingdom</option><option>Eurocode jurisdiction</option><option>Other / confirm</option></select></label><label>Code basis<select id="tvxGicCodeBasis"><option value="">Not confirmed</option><option value="BNBC">BNBC</option><option value="AASHTO LRFD">AASHTO LRFD</option><option value="Eurocode 7">Eurocode 7</option><option value="Other">Other / owner specification</option></select></label><label>Exact edition / amendments<input id="tvxGicCodeEdition" placeholder="Exact edition, amendments and authority criteria"></label><label>Geotechnical report reference<input id="tvxGicReportRef" placeholder="Report ID / revision"></label><label>Site name<input id="tvxGicSiteName" placeholder="Site / plot / bridge reference"></label><label>Survey datum<input id="tvxGicDatum" placeholder="Benchmark / datum reference"></label></div>
      <div class="tvx-gic-actions"><label class="tvx-gic-file">Import project JSON<input id="tvxGicImportJson" type="file" accept=".json,application/json"></label><label>CSV dataset type<select id="tvxGicCsvDataset"><option value="soilLayers">Soil layers</option><option value="sptRecords">SPT records</option><option value="cptRecords">CPT / CPTu records</option><option value="labTests">Laboratory tests</option><option value="loadCombinations">Load combinations</option><option value="pileTests">Pile tests</option><option value="pileDesignEvidence">Pile resistance evidence</option><option value="monitoringRecords">Monitoring records</option><option value="boreholes">Boreholes</option><option value="sourceRegister">Source register</option></select></label><label class="tvx-gic-file">Import selected CSV<input id="tvxGicImportCsv" type="file" accept=".csv,text/csv"></label><button type="button" class="tvx-gic-primary" id="tvxGicRunAudit">RUN EVIDENCE AUDIT</button><button type="button" id="tvxGicExportJson">EXPORT PROJECT JSON</button><button type="button" id="tvxGicExportReport">GENERATE GEOTECHNICAL REPORT</button><button type="button" id="tvxGicDownloadTemplate">DOWNLOAD DATA TEMPLATE</button></div><div class="tvx-gic-small" id="tvxGicImportStatus" role="status" aria-live="polite">No project data imported.</div>
      <div id="tvxGicAuditOutput" class="tvx-gic-audit-output"><div class="tvx-gic-empty">Import or enter project data, then run the evidence audit. No data are inferred from satellite imagery or regional earthquake events.</div></div>
      <details class="tvx-gic-data-details"><summary>01 · ADVANCED PROJECT DATA REGISTERS (JSON arrays)</summary><p class="tvx-gic-small">Use the downloaded v109 template. All records remain in session memory until exported. SI units are required; do not mix kN, N, kPa, MPa or metres without explicit unit conversion and recording the source.</p><div class="tvx-gic-data-grid">
        ${area('Source register','tvxGicSources','[]','Document ID, title, revision, organisation, date, page/section and review status.')}
        ${area('Boreholes and groundwater','tvxGicBoreholes','[]','Borehole ID, method, ground level, completion date, measured groundwater depth/date and sourceRef.')}
        ${area('Soil strata','tvxGicSoilLayers','[]','topDepthM, bottomDepthM, soilType, USCS, gamma, phi, Su, Es, sourceRef and pageOrSection.')}
        ${area('SPT records','tvxGicSPT','[]','Nraw and N60 are separate fields. Include energy ratio, correction method and original report reference.')}
        ${area('CPT / CPTu records','tvxGicCPT','[]','Depth, qcMPa, fsKPa, u2KPa, test ID and sourceRef.')}
        ${area('Laboratory test records','tvxGicLab','[]','Sample/depth, testType, value, unit, testMethod, certificate ID and sourceRef.')}
        ${area('Structural load combinations','tvxGicLoads','[]','Support, ULS/SLS, axial, uplift, two horizontal axes, two moments and analysis report reference.')}
        ${area('Reviewed pile resistance evidence','tvxGicPileEvidence','[]','Reviewed shaft/toe resistance, pile geometry, method, calculation/test source and reviewer.')}
        ${area('Pile load / integrity tests','tvxGicPileTests','[]','Pile ID, test type, date, max load, settlement, test standard/acceptance basis and signed report source.')}
        ${area('Sensor / monitoring records','tvxGicMonitoring','[]','Station, timestamp, sensor, value, unit, calibration certificate and baseline/reference.')}
        ${area('Consolidation layer inputs','tvxGicConsolidation','[]','Normally consolidated inputs: Hm, Cc, e0, sigma0EffKPa, sigmafEffKPa, from a reviewed analysis.')}
      }</div></details>
      <details class="tvx-gic-calcs"><summary>02 · EXISTING TRANSPARENT CALCULATION METHODS (GUARDED INPUTS)</summary><div class="tvx-gic-calc-grid"><section><b>AXIAL PILE-GROUP CAPACITY AGGREGATION</b><p class="tvx-gic-small">Uses the existing v99 function with user-supplied, reviewed shaft/toe resistances. Does not derive these from SPT/CPT.</p><div class="tvx-gic-project-grid"><label>Pile count<input type="number" id="tvxGicPileCount" min="1" step="1" placeholder="Required"></label><label>Group efficiency η<input type="number" id="tvxGicGroupEfficiency" min="0.01" max="1" step="any" placeholder="Reviewed value"></label><label>Shaft resistance per pile (kN)<input type="number" id="tvxGicShaftResistance" min="0" step="any" placeholder="Reviewed value"></label><label>Toe resistance per pile (kN)<input type="number" id="tvxGicToeResistance" min="0" step="any" placeholder="Reviewed value"></label><label>Geotechnical FS<input type="number" id="tvxGicGeoFS" min="0.1" step="any" placeholder="Adopted basis"></label><label>Axial group demand (kN)<input type="number" id="tvxGicAxialDemand" min="0" step="any" placeholder="SLS / adopted method"></label><label>Structural allowable per pile (kN, optional)<input type="number" id="tvxGicStructuralAllowable" min="0.1" step="any" placeholder="Only if separately verified"></label><label>Resistance calculation / test reference<input id="tvxGicCapacitySource" placeholder="Mandatory source ID / URL"></label></div><button type="button" class="tvx-gic-primary" id="tvxGicRunPileCalc">RUN AXIAL GROUP SCREEN</button><div id="tvxGicPileCalcOutput" class="tvx-gic-calc-output">No calculation run. Inputs are blank by default.</div></section><section><b>SETTLEMENT SCREEN</b><p class="tvx-gic-small">JSON must follow existing v99 settlementCheck inputs. Only entered components are summed; missing mechanisms are not zero in reality.</p><textarea id="tvxGicSettlementInput" rows="12" spellcheck="false">{\n  "layers": [],\n  "secondarySettlementMm": 0,\n  "allowableTotalMm": null\n}</textarea><button type="button" class="tvx-gic-primary" id="tvxGicRunSettlement">RUN SETTLEMENT SCREEN</button><div id="tvxGicSettlementOutput" class="tvx-gic-calc-output">No settlement calculation run.</div></section></div></details>
      <details class="tvx-gic-domains"><summary>03 · KNOWLEDGE DOMAINS &amp; ENGINEERING METHOD LIBRARY</summary><div id="tvxGicDomainSummary" class="tvx-gic-domain-grid">Knowledge domains are loading…</div><div class="tvx-gic-method-note"><b>Current engine implementation boundaries</b><p>Existing v99 module: user-supplied pile-group axial aggregation, elastic immediate-settlement screen and normally consolidated one-dimensional consolidation screen. Reference-only in this release: effective stress principle, single-pile resistance methodologies and lateral p-y analysis. These method entries do not assert implementation or code compliance.</p></div></details>
      <details class="tvx-gic-library"><summary>04 · VERIFIED REFERENCE &amp; STANDARD METADATA <span id="tvxGicKbStatus">LOADING</span></summary><div id="tvxGicReferenceList" class="tvx-gic-reference-list">Loading knowledge base…</div><p class="tvx-gic-small">Full code / standard text is not included. Follow source links and verify the edition/status before use. ASTM full text is not copied into the knowledge base.</p></details>
      <div class="tvx-gic-footer">TERRAVEX GEOTECHNICAL INTELLIGENCE CORE v109 · Data stay in this browser session unless you explicitly export them. Output Pack receives an evidence snapshot only; engineering approval remains external.</div>
    </div></details>`;
  }
  function area(label,id,value,note){return `<label class="tvx-gic-json-area">${esc(label)}<textarea id="${id}" rows="5" spellcheck="false">${esc(value)}</textarea><small>${esc(note)}</small></label>`;}

  const api={version:VERSION,schemaVersion:SCHEMA,knowledgeBaseSchema:KB_SCHEMA,parseCSV,normaliseData,auditProject,buildFullReportHtml,buildOutputPackSectionHtml,mount,templateData,getData:()=>clone(state.data),getSnapshot:snapshot,getOutputPackSnapshot:snapshot,getStatus:()=>({version:VERSION,kbStatus:state.kbStatus,hasAudit:!!state.lastAudit,calculationMethods:['user-supplied axial pile-group capacity aggregation','elastic immediate settlement screen','normally consolidated one-dimensional consolidation screen']}),setProjectData:data=>{state.data=normaliseData(data);state.lastAudit=auditProject(state.data);return clone(state.lastAudit);}};
  return api;
});
