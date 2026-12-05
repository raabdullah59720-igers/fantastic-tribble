/*
 * TERRAVEX APEX v127 — Advanced Engineering Design Basis & Solver Calibration Bridge
 * Additive background workflow and inline input capture. No navigation item is added.
 * Uses the existing v125 Universal Engineering Core and v126 Project Evidence Engine.
 * It does not modify solver algorithms, authenticate documents, certify code compliance,
 * or approve designs for construction.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_ADVANCED_ENGINEERING_DESIGN_BASIS_V127 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '127.0.0';
  const $ = id => root?.document?.getElementById(id) || null;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const has = v => v !== null && v !== undefined && String(v).trim() !== '';
  const finite = v => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));
  const uid = prefix => prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 9).toUpperCase();
  const isoNow = () => new Date().toISOString();
  const state = { mounted:false, observer:null, groups:new Set(), lastReadiness:null, lastMessage:'', dirtyTimer:null, comparisonCount:0 };

  const GROUPS = [
    {id:'project-structural', anchor:'tvxMansionStudio', placement:'append', title:'01 / PROJECT DESIGN CRITERIA & STRUCTURAL ACTIONS', note:'Capture project occupancy/design criteria and traceable load cases in the existing Engineering Studio. Structural support assumptions are recorded separately below.', categories:['building_design_criteria','structural_load_register']},
    {id:'foundation-survey', anchor:'tvxFoundationPanel', placement:'append', title:'02 / SITE SURVEY & GEOTECHNICAL EVIDENCE', note:'Use actual survey/borehole/CPT/SPT/laboratory records. Regional maps and generic soil correlations do not replace site investigation.', categories:['survey_topography','geotechnical_investigation']},
    {id:'material-qaqc', anchor:'tvxRebarPanel', placement:'append', title:'03 / MATERIAL BATCH, TEST & QUALITY EVIDENCE', note:'Register actual batch/lot certificates and inspection/test results. Generic material catalogue values are not product-batch test evidence.', categories:['material_batch_test','quality_test_inspection']},
    {id:'site-context', anchor:'tvxSiteAssessmentPanel', placement:'append', title:'04 / CLIMATE, ADJACENT STRUCTURES & UTILITIES', note:'Record station/dataset, datum, site-transfer method, neighbouring asset condition and located utility confidence. Current weather is not a design hazard dataset.', categories:['climate_hazard','adjacent_structure','utility_infrastructure']},
    {id:'construction-qc', anchor:'tvxApexRoot-site', placement:'append', title:'05 / CONSTRUCTION METHOD & TEMPORARY WORKS EVIDENCE', note:'Record method statement, sequence, temporary works, risk assessment and hold-point references. This is evidence intake, not temporary-works design.', categories:['construction_method']},
    {id:'mep-evidence', anchor:'tvxApexRoot-mep', placement:'append', title:'06 / MEP & FIRE DESIGN INPUT EVIDENCE', note:'Register occupancy/design-condition, utility-supply and equipment/technical references using the existing MEP workspace context. Detailed electrical, HVAC, plumbing and fire calculations remain discipline-specific.', categories:['building_design_criteria','climate_hazard','utility_infrastructure']},
    {id:'bim-evidence', anchor:'tvxApexRoot-bim', placement:'append', title:'07 / BIM MODEL, COORDINATES & REVISION EVIDENCE', note:'Register model schema, revision, source model, CRS, shared coordinates and discipline-model references. Registration does not parse or validate IFC geometry.', categories:['survey_topography','building_design_criteria']},
    {id:'qaqc-evidence', anchor:'tvxApexRoot-qa', placement:'append', title:'08 / QA/QC TEST & INSPECTION EVIDENCE', note:'Record test method, acceptance criteria, location/member, witness status and NCR reference. Uploaded document content and laboratory credentials are not authenticated here.', categories:['material_batch_test','quality_test_inspection']}
  ];

  const DOMAIN_LABELS = [
    ['architecture','Architectural / TABGES'],['structural','Structural'],['rcc','RCC'],['steel','Steel'],
    ['geotechnical','Geotechnical / Foundation'],['mep','MEP'],['fire','Fire Protection'],['bim','BIM / CAD'],
    ['quantity','Quantity / BOQ'],['construction','Construction Documentation']
  ];

  const CUSTOM_INPUTS = [
    {
      id:'structural-model-assumptions', anchor:'tvxMansionStudio', title:'STRUCTURAL MODEL ASSUMPTIONS & LOAD-PATH REVIEW', discipline:'Structural',
      fields:[
        ['modelRevision','Analytical model revision','text'],['structuralSystem','Structural system','text'],['supportConditionsRef','Support / restraint conditions reference','text'],
        ['connectionReleaseRef','Member connection releases / rigidity reference','text'],['diaphragmAssumption','Floor diaphragm assumption and reference','text'],
        ['massSourceRef','Mass source and seismic weight reference','text'],['loadPathReviewRef','Continuous load-path review reference','text'],
        ['constructionStageLoadRef','Construction-stage load / temporary state reference','text'],['analysisModelFileRef','Analysis model file reference','text']
      ]
    },
    {
      id:'mep-design-conditions', anchor:'tvxApexRoot-mep', title:'MEP DESIGN CONDITIONS & EQUIPMENT INPUTS', discipline:'MEP / Fire',
      fields:[
        ['systemType','System type (Electrical / HVAC / Plumbing / Fire)','text'],['occupancyProfile','Occupancy / operating schedule reference','text'],
        ['utilitySupplyReference','Utility supply / available pressure / fault-level reference','text'],['outdoorDesignConditionRef','Outdoor design condition reference','text'],
        ['indoorDesignCriteriaRef','Indoor temperature / humidity / ventilation criteria reference','text'],['equipmentScheduleRef','Manufacturer equipment schedule / datasheet reference','text'],
        ['distributionModelRef','Coordinated distribution / route model reference','text'],['fireWaterBasisRef','Fire water supply / storage / pressure reference','text'],
        ['hydraulicCalculationRef','Hydraulic calculation / pump curve reference','text']
      ]
    },
    {
      id:'bim-model-basis', anchor:'tvxApexRoot-bim', title:'BIM / CAD MODEL EXCHANGE & COORDINATION BASIS', discipline:'BIM / CAD',
      fields:[
        ['modelDiscipline','Model discipline','text'],['modelSchema','IFC/DXF schema or file version','text'],['modelRevision','Model revision / issue','text'],
        ['modelUnits','Model length / coordinate units','text'],['sharedCoordinateReference','Shared coordinate / CRS reference','text'],
        ['projectBasePoint','Project base point / survey benchmark reference','text'],['modelAuthoringSource','Authoring application / export version','text'],
        ['knownExclusions','Known model exclusions / unsupported entity list','text'],['coordinationIssueRegister','BCF / issue register reference','text']
      ]
    },
    {
      id:'quantity-measurement-basis', anchor:'tvxApexRoot-qs', title:'QUANTITY, MEASUREMENT & RATE BASIS INPUTS', discipline:'Quantity / BOQ',
      fields:[
        ['measurementStandard','Adopted measurement standard / rule','text'],['drawingRevision','Approved measurement drawing / model revision','text'],
        ['quantityScope','Included / excluded work scope reference','text'],['rateScheduleReference','PWD / LGED / project rate schedule reference','text'],
        ['rateEffectiveDate','Rate schedule effective date (YYYY-MM-DD)','date'],['rateLocation','District / zone / project location basis','text'],
        ['quotationReference','Current supplier quotation / market survey reference','text'],['wastageBasis','Wastage / allowance basis reference','text'],
        ['taxTransportBasis','Tax, VAT, transport and overhead basis reference','text']
      ]
    }
  ];

  function core() { return root?.TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125 || null; }
  function evidenceApi() { return root?.TERRAVEX_PROJECT_ENGINEERING_EVIDENCE_V126 || null; }
  function activeProjectId() {
    try { const id=core()?.activeProjectId?.(); if(id)return String(id); } catch (_) {}
    try { const p=root?.TERRAVEX_APEX_CONSTRUCTION?.getActiveProject?.(); if(p?.id)return String(p.id); } catch (_) {}
    const p=$('tvxV125BasisForm')?.elements?.namedItem('projectId');
    return p?.value ? String(p.value).trim() : '';
  }
  function currentCategories() {
    try { return evidenceApi()?.getCategories?.() || []; } catch (_) { return []; }
  }
  function categoryById(id) { return currentCategories().find(c=>c.id===id) || null; }
  function humanize(key) { return String(key||'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' ').replace(/^./,x=>x.toUpperCase()); }
  function isNumericKey(k) { return /(^depthM$|Years$|DepthM$|^value$|^elevation$|^level$|^thickness$|^diameter$|^pressure$|^capacity$)/i.test(k); }
  function fieldType(k) { return /date/i.test(k) ? 'date' : isNumericKey(k) ? 'number' : 'text'; }
  function makeCategoryFields(cat) {
    const keys=Object.keys(cat?.template||{}), required=new Set(cat?.required||[]);
    if(!keys.length)return '<p class="tvx-v127-empty">v126 category schema is not available. Install v125 and v126 first.</p>';
    return keys.map(k=>{
      const type=fieldType(k), req=required.has(k);
      return `<label class="tvx-v127-field"><span>${esc(humanize(k))}${req?' <b class="req">required by schema</b>':''}</span><input data-v127-detail="${esc(k)}" type="${type}" ${type==='number'?'step="any"':''} autocomplete="off" placeholder="${req?'Required field':'Optional · enter only when supported by evidence'}"></label>`;
    }).join('');
  }
  function provenanceFields() {
    return `<div class="tvx-v127-provenance-extra">
      <label><span>Derived from (DERIVED)</span><input data-v127-extra="derivedFrom" placeholder="Source record IDs / reference"></label>
      <label><span>Derivation method (DERIVED)</span><input data-v127-extra="derivationMethod" placeholder="Documented calculation / transformation"></label>
      <label class="wide"><span>Assumption rationale (ASSUMED)</span><input data-v127-extra="assumptionRationale" placeholder="Why is this assumption necessary and how will it be checked?"></label>
      <label><span>Simulation model name (SIMULATED)</span><input data-v127-extra="modelName" placeholder="Model name"></label>
      <label><span>Simulation model version (SIMULATED)</span><input data-v127-extra="modelVersion" placeholder="Version / build"></label>
      <label><span>Certificate number (CERTIFIED)</span><input data-v127-extra="certificateNumber" placeholder="Certificate ID"></label>
      <label><span>Laboratory (CERTIFIED)</span><input data-v127-extra="laboratory" placeholder="Laboratory / accreditation reference"></label>
      <label><span>Dataset ID (OFFICIAL)</span><input data-v127-extra="datasetId" placeholder="Official dataset identifier"></label>
    </div>`;
  }
  function groupMarkup(def) {
    const cats=def.categories.map(id=>categoryById(id)).filter(Boolean);
    const options=cats.map(c=>`<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('');
    return `<details class="tvx-v127-panel" id="tvxV127Group-${esc(def.id)}" data-v127-group="${esc(def.id)}">
      <summary><span>${esc(def.title)}</span><small>PROJECT INPUT · EVIDENCE LINKED</small></summary>
      <div class="tvx-v127-body"><p class="tvx-v127-note">${esc(def.note)}</p>
        <form class="tvx-v127-evidence-form" data-v127-evidence-form="${esc(def.id)}">
          <div class="tvx-v127-grid">
            <label><span>Project ID</span><input name="projectId" required maxlength="100" value="${esc(activeProjectId())}" placeholder="Select/register the active project"></label>
            <label><span>Evidence category</span><select name="evidenceCategory" data-v127-category>${options}</select></label>
            <label><span>Record title</span><input name="title" required maxlength="180" placeholder="Descriptive record title"></label>
            <label><span>Document / dataset reference</span><input name="reference" required maxlength="180" placeholder="Report number / drawing ID / dataset ID"></label>
            <label><span>Issuing source / organization</span><input name="source" required maxlength="180" placeholder="Authority / laboratory / surveyor / issuer"></label>
            <label><span>Record / test / survey date</span><input name="recordDate" type="date"></label>
            <label><span>Revision / issue</span><input name="revision" maxlength="80" placeholder="Revision / version / issue"></label>
            <label><span>Provenance classification</span><select name="provenanceClass"><option>USER_ENTERED</option><option>MEASURED</option><option>CERTIFIED</option><option>OFFICIAL</option><option>DERIVED</option><option>ASSUMED</option><option>SIMULATED</option></select></label>
            <label><span>Site / sample / member location</span><input name="location" maxlength="180" placeholder="Grid / floor / BH ID / coordinates / asset"></label>
            <label><span>v125 Source Registry ID (optional)</span><input name="sourceRegistryId" list="tvxV127SourceIds" maxlength="100" placeholder="Exact registered source ID"></label>
            <label><span>Original file reference (upload in existing workspace)</span><input name="fileReference" maxlength="240" placeholder="Exact existing filename / document ID"></label>
            <label><span>Optional supplied SHA-256</span><input name="fileHash" maxlength="64" placeholder="64 hex characters; not calculated here"></label>
            <label><span>Test method / instrument</span><input name="testMethod" maxlength="180" placeholder="Exact test method / instrument reference"></label>
            <label><span>Acceptance criteria / clause</span><input name="acceptanceCriteria" maxlength="220" placeholder="Exact project specification / clause"></label>
            <label><span>Optional numeric parameter</span><input name="parameter" maxlength="100" placeholder="Parameter name"></label>
            <label><span>Optional numeric value</span><input name="value" type="number" step="any" placeholder="No default value"></label>
            <label><span>Numeric unit</span><input name="unit" maxlength="30" placeholder="Explicit unit if value is entered"></label>
          </div>
          <div class="tvx-v127-subhead">CATEGORY-SPECIFIC INPUTS</div>
          <div class="tvx-v127-detail-grid" data-v127-detail-host>${makeCategoryFields(cats[0])}</div>
          <details class="tvx-v127-optional"><summary>Additional provenance details (only complete the selected class)</summary>${provenanceFields()}</details>
          <label class="tvx-v127-notes"><span>Notes / uncertainty / missing evidence</span><textarea name="notes" rows="2" maxlength="1200" placeholder="Record unresolved assumptions, limitations, conflicts and required follow-up."></textarea></label>
          <div class="tvx-v127-actions"><button type="submit" class="tvx-v127-button primary">REGISTER INPUT EVIDENCE</button><button type="button" class="tvx-v127-button" data-v127-use-project>USE ACTIVE PROJECT ID</button><span class="tvx-v127-result" aria-live="polite">Not registered.</span></div>
          <p class="tvx-v127-disclaimer">This form stores structured user-entered evidence metadata in the v126/v125 browser-local registry. It does not upload, parse, authenticate or verify the original file, source issuer, laboratory accreditation, surveyor or professional credentials. Missing required data remains PROVISIONAL; conflicts require engineer review.</p>
        </form>
      </div>
    </details>`;
  }
  function renderGroup(def) {
    const host=$(def.anchor); if(!host)return false;
    const id='tvxV127Group-'+def.id; if($(id))return false;
    const box=root.document.createElement('div'); box.innerHTML=groupMarkup(def);
    const node=box.firstElementChild; if(!node)return false;
    host.appendChild(node); state.groups.add(def.id); bindGroup(node,def); return true;
  }
  function fillProjectId(form) {
    const el=form?.elements?.namedItem('projectId'); if(el && !el.value)el.value=activeProjectId();
  }
  function bindGroup(node,def) {
    const form=node.querySelector('form'); if(!form)return;
    fillProjectId(form);
    const categorySelect=form.querySelector('[data-v127-category]');
    categorySelect?.addEventListener('change',()=>{
      const cat=categoryById(categorySelect.value);const host=form.querySelector('[data-v127-detail-host]');if(host)host.innerHTML=makeCategoryFields(cat);
      const title=form.elements.namedItem('title');if(title&&!title.value&&cat)title.placeholder=cat.title+' — record title';
    });
    form.querySelector('[data-v127-use-project]')?.addEventListener('click',()=>{
      const id=activeProjectId();const el=form.elements.namedItem('projectId');
      if(el&&id){el.value=id;resultMessage(form,'Active Project ID loaded.','info');}
      else resultMessage(form,'No active project detected. Register/select a project or enter its ID.','warning');
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const api=evidenceApi();if(!api?.register){resultMessage(form,'v126 Evidence Engine is not available. Install v125/v126 first.','error');return;}
      const data=Object.fromEntries(new FormData(form).entries());
      const details={};
      form.querySelectorAll('[data-v127-detail]').forEach(el=>{const value=String(el.value??'').trim();if(value!=='')details[el.dataset.v127Detail]=el.type==='number'?Number(value):value;});
      form.querySelectorAll('[data-v127-extra]').forEach(el=>{const value=String(el.value??'').trim();if(value!=='')details[el.dataset.v127Extra]=value;});
      const selectedCategory=categoryById(data.evidenceCategory);
      const firstEvidenceType=selectedCategory?.evidenceTypes?.[0]||selectedCategory?.title||'Project engineering input';
      const input={
        projectId:data.projectId,evidenceCategory:data.evidenceCategory,evidenceType:firstEvidenceType,
        title:data.title,reference:data.reference,source:data.source,recordDate:data.recordDate,revision:data.revision,
        provenanceClass:data.provenanceClass,location:data.location,sourceRegistryId:data.sourceRegistryId,
        fileReference:data.fileReference,fileHash:data.fileHash,testMethod:data.testMethod,acceptanceCriteria:data.acceptanceCriteria,
        parameter:data.parameter,value:data.value,unit:data.unit,structuredDataText:JSON.stringify(details),notes:data.notes
      };
      const button=form.querySelector('button[type="submit"]'); if(button){button.disabled=true;button.textContent='REGISTERING…';}
      try {
        const out=await api.register(input);
        if(out.saved){
          const v=out.validation||{};
          resultMessage(form,`${out.status||'SAVED'} · ${out.storageMode||'LOCAL STORAGE'} · missing ${v.missing?.length||0} · warnings ${v.warnings?.length||0} · conflicts ${out.conflicts||0}`,out.conflicts?'warning':out.status==='PROVISIONAL'?'warning':'success');
          root.dispatchEvent(new root.CustomEvent('terravex:v127-input-evidence-updated',{detail:{projectId:data.projectId,category:data.evidenceCategory,status:out.status,recordId:out.record?.id||null}}));
          refreshDashboard().catch(()=>{});
        } else resultMessage(form,`${out.status||'NOT SAVED'} · ${(out.errors||[out.message||'Evidence could not be saved.']).join(' ')}`,'error');
      } catch(err) { resultMessage(form,'NOT SAVED · '+String(err.message||err),'error'); }
      finally { if(button){button.disabled=false;button.textContent='REGISTER INPUT EVIDENCE';} }
    });
  }
  function resultMessage(form,message,kind) { const el=form?.querySelector('.tvx-v127-result');if(el){el.textContent=message;el.className='tvx-v127-result '+(kind||'info');} }

  function customRecordMarkup(def) {
    const fields=def.fields.map(([name,label,type])=>`<label><span>${esc(label)}</span><input name="${esc(name)}" type="${type}" ${type==='date'?'':'maxlength="240"'}></label>`).join('');
    return `<details class="tvx-v127-panel tvx-v127-custom" id="tvxV127Custom-${esc(def.id)}"><summary><span>${esc(def.title)}</span><small>EXISTING WORKSPACE INPUT · REVIEW REQUIRED</small></summary><div class="tvx-v127-body"><p class="tvx-v127-note">Record references and assumptions; only provide values supported by project documents. This is not a design calculation or model validation.</p><form data-v127-custom-form="${esc(def.id)}"><div class="tvx-v127-grid"><label><span>Project ID</span><input name="projectId" required maxlength="100" value="${esc(activeProjectId())}"></label><label><span>Record / drawing / report reference</span><input name="reference" required maxlength="180"></label><label><span>Issuing source / responsible organization</span><input name="source" required maxlength="180"></label><label><span>Record date</span><input name="sourceDate" type="date"></label><label><span>Revision</span><input name="revision" maxlength="80"></label><label><span>Provenance</span><select name="provenance"><option>USER_ENTERED</option><option>MEASURED</option><option>CERTIFIED</option><option>OFFICIAL</option><option>DERIVED</option><option>ASSUMED</option><option>SIMULATED</option></select></label>${fields}<label><span>Observation / member location (MEASURED)</span><input name="provenanceLocation" maxlength="180"></label><label><span>Measurement method (MEASURED)</span><input name="provenanceMethod" maxlength="180"></label><label><span>Certificate number (CERTIFIED)</span><input name="certificateNumber" maxlength="120"></label><label><span>Laboratory / accreditation reference (CERTIFIED)</span><input name="laboratory" maxlength="180"></label><label><span>Official dataset ID (OFFICIAL)</span><input name="datasetId" maxlength="120"></label><label><span>Derived from (DERIVED)</span><input name="derivedFrom" maxlength="180"></label><label><span>Derivation method (DERIVED)</span><input name="derivationMethod" maxlength="180"></label><label><span>Assumption rationale (ASSUMED)</span><input name="assumptionRationale" maxlength="240"></label><label><span>Simulation model name (SIMULATED)</span><input name="modelName" maxlength="120"></label><label><span>Simulation model version (SIMULATED)</span><input name="modelVersion" maxlength="80"></label></div><label class="tvx-v127-notes"><span>Limitations / review notes</span><textarea name="notes" rows="2" maxlength="1200"></textarea></label><div class="tvx-v127-actions"><button type="submit" class="tvx-v127-button primary">REGISTER ${esc(def.discipline.toUpperCase())} INPUT</button><span class="tvx-v127-result" aria-live="polite">Not registered.</span></div><p class="tvx-v127-disclaimer">Stored as user-entered evidence reference in v125 local registry. Issuer, source files and credentials are not authenticated. No solver input is automatically populated from this record.</p></form></div></details>`;
  }
  function renderCustom(def) {
    const host=$(def.anchor);if(!host)return false;
    const id='tvxV127Custom-'+def.id;if($(id))return false;
    const box=root.document.createElement('div');box.innerHTML=customRecordMarkup(def);const node=box.firstElementChild;if(!node)return false;host.appendChild(node);
    const form=node.querySelector('form');
    form?.addEventListener('submit',async e=>{
      e.preventDefault();const api=core();if(!api?.registerEvidence){resultMessage(form,'v125 Core unavailable.','error');return;}
      const f=new FormData(form),data={};for(const [k,v] of f.entries())data[k]=String(v).trim();
      const projectId=data.projectId||activeProjectId();const structuredData={};def.fields.forEach(([name])=>{if(has(data[name]))structuredData[name]=data[name];});
      const provenance=String(data.provenance||'USER_ENTERED').toUpperCase();
      if(provenance==='MEASURED'&&(!has(data.provenanceMethod)||!has(data.provenanceLocation)||!has(data.sourceDate))){resultMessage(form,'PROVISIONAL · MEASURED needs method, location and date.','warning');return;}
      if(provenance==='CERTIFIED'&&(!has(data.certificateNumber)||!has(data.laboratory)||!has(data.sourceDate))){resultMessage(form,'PROVISIONAL · CERTIFIED needs certificate number, laboratory and date.','warning');return;}
      if(provenance==='OFFICIAL'&&(!has(data.datasetId)||!has(data.sourceDate))){resultMessage(form,'PROVISIONAL · OFFICIAL needs dataset ID and date.','warning');return;}
      if(provenance==='DERIVED'&&(!has(data.derivedFrom)||!has(data.derivationMethod))){resultMessage(form,'PROVISIONAL · DERIVED needs source record and derivation method.','warning');return;}
      if(provenance==='ASSUMED'&&!has(data.assumptionRationale)){resultMessage(form,'PROVISIONAL · ASSUMED needs an explicit rationale.','warning');return;}
      if(provenance==='SIMULATED'&&(!has(data.modelName)||!has(data.modelVersion))){resultMessage(form,'PROVISIONAL · SIMULATED needs model name and version.','warning');return;}
      Object.entries(data).forEach(([k,v])=>{if(['provenanceLocation','provenanceMethod','certificateNumber','laboratory','datasetId','derivedFrom','derivationMethod','assumptionRationale','modelName','modelVersion'].includes(k)&&has(v))structuredData[k]=v;});
      const out=await api.registerEvidence({projectId,discipline:def.discipline,evidenceType:def.title,reference:data.reference,source:data.source,revision:data.revision||'UNSPECIFIED',sourceDate:data.sourceDate||null,provenance,structuredData,notes:data.notes||'',engine:'ENGINEERING_INPUT_BRIDGE_V127',qualityStatus:'PENDING_ENGINEER_REVIEW'});
      if(out.saved){resultMessage(form,`${out.record?.status||'EVIDENCE REFERENCE RECORDED'} · ${out.storageMode||'LOCAL'}`,'warning');await api.markStale?.(def.id==='structural-model-assumptions'?'loads':def.id==='mep-design-conditions'?'mep':def.id==='bim-model-basis'?'bim':'projectBasis','v127 '+def.title+' updated');refreshDashboard().catch(()=>{});}
      else resultMessage(form,`NOT SAVED · ${(out.errors||[out.error||'Persistence failed']).join(' ')}`,'error');
    });
    return true;
  }

  function benchmarkMarkup() {
    return `<details class="tvx-v127-panel tvx-v127-benchmark" id="tvxV127Benchmark"><summary><span>09 / SOLVER BENCHMARK COMPARISON & CALIBRATION EVIDENCE</span><small>NO AUTOMATIC SOLVER COEFFICIENT CHANGES</small></summary><div class="tvx-v127-body"><p class="tvx-v127-note">Compare a solver result against a traceable independent reference in the same unit. This records a numerical comparison only; it does not calibrate, tune or modify an underlying solver, prove model validity, or approve a design.</p><form id="tvxV127BenchmarkForm"><div class="tvx-v127-grid"><label><span>Project ID</span><input name="projectId" required maxlength="100" value="${esc(activeProjectId())}"></label><label><span>Discipline</span><select name="domain">${DOMAIN_LABELS.map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join('')}</select></label><label><span>Solver / engine ID and version</span><input name="solverId" required maxlength="120" placeholder="Exact registered solver identifier + version"></label><label><span>Benchmark source class</span><select name="benchmarkType"><option value="ANALYTICAL_KNOWN_ANSWER">Analytical known-answer calculation</option><option value="INDEPENDENT_SOFTWARE">Independent software comparison</option><option value="PUBLISHED_EXPERIMENT">Published experimental result</option><option value="LABORATORY_TEST">Laboratory / physical test</option><option value="CODE_EXAMPLE">Code / standard example</option><option value="PROJECT_REFERENCE">Project-specific verified reference</option></select></label><label><span>Benchmark / test case ID</span><input name="benchmarkId" required maxlength="120" placeholder="Unique case ID"></label><label><span>Reference document / independent check</span><input name="reference" required maxlength="180" placeholder="Exact source, report, clause or model ID"></label><label><span>Expected / reference value</span><input name="expected" type="number" step="any" required></label><label><span>Actual solver value</span><input name="actual" type="number" step="any" required></label><label><span>Same unit for both values</span><input name="unit" required maxlength="30" placeholder="e.g. kN, mm, MPa"></label><label><span>Absolute tolerance (same unit)</span><input name="tolerance" type="number" step="any" min="0" required></label><label><span>Independent checker reference (optional until checked)</span><input name="independentCheckRef" maxlength="180"></label><label><span>Reviewer record (optional until checked)</span><input name="reviewedBy" maxlength="120"></label></div><label class="tvx-v127-notes"><span>Comparison notes / assumptions</span><textarea name="notes" rows="2" maxlength="1200"></textarea></label><div class="tvx-v127-actions"><button type="submit" class="tvx-v127-button primary">COMPARE & RECORD BENCHMARK</button><button type="button" class="tvx-v127-button" data-v127-export-runs>EXPORT COMPARISON LOG</button><span class="tvx-v127-result" aria-live="polite">No comparison recorded.</span></div></form><div id="tvxV127BenchmarkHistory" class="tvx-v127-history">No v127 benchmark comparisons recorded.</div><p class="tvx-v127-disclaimer">Tolerance is user-specified and must be justified by the benchmark/source. Both values must use the same unit and sign convention. A match within tolerance is only a comparison result pending independent engineering review.</p></div></details>`;
  }
  function mountBenchmark() {
    const anchor=$('tvxSolverCorePanel');if(!anchor||$('tvxV127Benchmark'))return false;
    const box=root.document.createElement('div');box.innerHTML=benchmarkMarkup();const node=box.firstElementChild;anchor.appendChild(node);
    const form=$('tvxV127BenchmarkForm');
    form?.addEventListener('submit',async e=>{
      e.preventDefault();const api=core();if(!api?.recordAnalysisRun){resultMessage(form,'v125 analysis-run registry unavailable.','error');return;}
      const d=Object.fromEntries(new FormData(form).entries());const expected=Number(d.expected),actual=Number(d.actual),tolerance=Number(d.tolerance);
      if(![expected,actual,tolerance].every(Number.isFinite)||tolerance<0){resultMessage(form,'BLOCKED · expected, actual and non-negative tolerance must be finite.','error');return;}
      const difference=actual-expected,absoluteError=Math.abs(difference),epsilon=Number.EPSILON*Math.max(1,Math.abs(expected),Math.abs(actual),Math.abs(tolerance))*8,within=absoluteError<=tolerance+epsilon;
      const comparison={benchmarkId:d.benchmarkId,benchmarkType:d.benchmarkType,reference:d.reference,expected,actual,unit:d.unit,absoluteDifference:difference,absoluteError,tolerance,withinTolerance:within,status:within?'MATCHES_REFERENCE_WITHIN_USER_TOLERANCE':'OUT_OF_TOLERANCE',reviewStatus:'PENDING_INDEPENDENT_ENGINEER_REVIEW',notes:d.notes||''};
      const snapshot={projectId:d.projectId,domain:d.domain,solverId:d.solverId,comparison};
      const out=await api.recordAnalysisRun({projectId:d.projectId,domain:d.domain,solverId:d.solverId,inputFingerprint:api.fingerprint(snapshot),requestedStatus:has(d.independentCheckRef)&&has(d.reviewedBy)?'CHECKED_PENDING_REVIEW':'PROVISIONAL',independentCheckRef:d.independentCheckRef,reviewedBy:d.reviewedBy,benchmarkComparison:comparison,sourceSnapshot:{benchmarkType:d.benchmarkType,benchmarkId:d.benchmarkId,reference:d.reference},assumptions:[...(d.notes?[d.notes]:[]),'User-entered expected/actual values are not authenticated by this application.']});
      if(out.saved){state.comparisonCount++;resultMessage(form,`${comparison.status} · |Δ| ${absoluteError} ${d.unit} · tolerance ${tolerance} ${d.unit} · ${out.record.status}` ,within?'warning':'error');renderBenchmarkHistory();}
      else resultMessage(form,`NOT SAVED · ${(out.errors||[out.error||'Save failed']).join(' ')}`,'error');
    });
    node.addEventListener('click',async e=>{if(!e.target.closest('[data-v127-export-runs]'))return;const rows=await core()?.listAnalysisRuns?.(activeProjectId());download('TERRAVEX-v127-solver-benchmark-comparison.json',JSON.stringify({version:VERSION,projectId:activeProjectId(),records:(rows||[]).filter(r=>r.engine!=='PROJECT_ENGINEERING_EVIDENCE_V126'&&r.benchmarkComparison),limitations:['Comparison values and references are user-entered and not authenticated.','A match within tolerance does not prove solver validity or code compliance.','No solver coefficients or algorithms are modified.']},null,2));});
    renderBenchmarkHistory();return true;
  }
  async function renderBenchmarkHistory() {
    const host=$('tvxV127BenchmarkHistory');if(!host)return;
    const rows=await core()?.listAnalysisRuns?.(activeProjectId())||[];const list=rows.filter(r=>r.benchmarkComparison).slice(0,8);
    host.innerHTML=list.map(r=>{const c=r.benchmarkComparison;return `<article><b>${esc(c.benchmarkId||r.solverId)}</b><span>${esc(c.status)} · ${esc(c.absoluteError)} ${esc(c.unit)} / tol ${esc(c.tolerance)} ${esc(c.unit)}</span><small>${esc(r.solverId)} · ${esc(r.recordedAt||'')}</small></article>`;}).join('')||'No v127 benchmark comparisons recorded.';
  }
  function dashboardMarkup() {
    return `<details class="tvx-v127-panel tvx-v127-dashboard" id="tvxV127ReadinessDashboard"><summary><span>10 / PROJECT INPUT READINESS & ENGINEERING PREFLIGHT</span><small>SHARED BACKGROUND STATUS</small></summary><div class="tvx-v127-body"><p class="tvx-v127-note">Runs the existing v125 input preflight and v126 evidence metadata readiness for the active project. These are separate checks; neither proves solver validity or construction approval.</p><div class="tvx-v127-actions"><button type="button" class="tvx-v127-button primary" data-v127-run-readiness>RUN ALL DISCIPLINE PREFLIGHTS</button><button type="button" class="tvx-v127-button" data-v127-export-manifest>EXPORT PROJECT INPUT MANIFEST</button><span class="tvx-v127-result" id="tvxV127DashboardStatus" aria-live="polite">Not run.</span></div><div id="tvxV127ReadinessRows" class="tvx-v127-readiness"><p class="tvx-v127-empty">Select an active Project ID and run preflight.</p></div><p class="tvx-v127-disclaimer">The v125 preflight checks configured input presence/consistency. The v126 evidence readiness checks metadata completeness/conflicts. Neither automatically validates the content of survey, laboratory, material or source documents. Full engineering verification remains solver- and discipline-specific.</p></div></details>`;
  }
  function mountDashboard() {
    const anchor=$('tvxProjectEngineeringEvidenceV126')||$('tvxUniversalEngineeringCoreV125');if(!anchor||$('tvxV127ReadinessDashboard'))return false;
    const box=root.document.createElement('div');box.innerHTML=dashboardMarkup();const node=box.firstElementChild;
    anchor.insertAdjacentElement('afterend',node);
    node.addEventListener('click',async e=>{
      if(e.target.closest('[data-v127-run-readiness]')){const out=$('tvxV127DashboardStatus');if(out)out.textContent='Running project-linked input preflights…';try{const r=await runReadiness();renderReadiness(r);if(out)out.textContent=`Completed · ${r.projectId} · ${r.rows.length} discipline checks`; }catch(err){if(out)out.textContent='FAILED · '+String(err.message||err);}}
      if(e.target.closest('[data-v127-export-manifest]')){try{const report=await exportManifest();download('TERRAVEX-v127-project-engineering-input-manifest.json',JSON.stringify(report,null,2));const out=$('tvxV127DashboardStatus');if(out)out.textContent='Project input manifest exported.';}catch(err){const out=$('tvxV127DashboardStatus');if(out)out.textContent='EXPORT FAILED · '+String(err.message||err);}}
    });
    return true;
  }
  async function runReadiness() {
    const c=core(),ev=evidenceApi(),projectId=activeProjectId();if(!projectId)throw new Error('No active Project ID. Register/select the project first.');if(!c||!ev)throw new Error('Install v125 and v126 before running v127.');
    const rows=[];
    for(const [domain,label] of DOMAIN_LABELS){
      let inputCheck;try{inputCheck=await c.preflightCurrentProject(domain);}catch(err){inputCheck={status:'ERROR',missing:[],warnings:[String(err.message||err)]};}
      let evidenceCheck;try{evidenceCheck=await ev.readiness(domain,projectId);}catch(err){evidenceCheck={status:'ERROR',missing:[],provisional:[],conflicts:0,note:String(err.message||err)};}
      rows.push({domain,label,inputCheck,evidenceCheck});
    }
    const report={version:VERSION,projectId,checkedAt:isoNow(),rows};state.lastReadiness=report;return report;
  }
  function renderReadiness(report) {
    const host=$('tvxV127ReadinessRows');if(!host||!report)return;
    host.innerHTML=report.rows.map(r=>`<article class="tvx-v127-ready-row"><div><b>${esc(r.label)}</b><small>Input preflight: ${esc(r.inputCheck.status||'UNKNOWN')} · Evidence metadata: ${esc(r.evidenceCheck.status||'UNKNOWN')}</small></div><div class="tvx-v127-ready-detail"><span>Input gaps: ${(r.inputCheck.missing||[]).length}</span><span>Evidence missing: ${(r.evidenceCheck.missing||[]).length}</span><span>Provisional: ${(r.evidenceCheck.provisional||[]).length}</span><span>Conflicts: ${Number(r.evidenceCheck.conflicts||0)}</span></div><small>${esc((r.inputCheck.missing||[]).slice(0,5).join(' · ')||'No configured preflight gaps reported')} </small></article>`).join('');
  }
  async function exportManifest() {
    const c=core(),ev=evidenceApi(),projectId=activeProjectId();if(!projectId)throw new Error('No active Project ID.');
    const [basis,context,materials,evidence,evReadiness,runs,audit,dependency]=await Promise.all([
      c.getProjectBasis(projectId),Promise.resolve(c.collectCurrentContext()),c.listMaterials(projectId),ev.list(projectId),ev.allReadiness(projectId),c.listAnalysisRuns(projectId),c.getAuditLog(projectId,200),c.getDependencyState()
    ]);
    return {schema:'TERRAVEX-ADVANCED-ENGINEERING-INPUT-MANIFEST-v127',version:VERSION,exportedAt:isoNow(),projectId,projectBasis:basis,currentFormContext:context,materialRecords:materials,evidenceRecords:evidence,disciplineEvidenceReadiness:evReadiness,analysisRunRecords:runs,dependencyState:dependency,auditLog:audit,limitations:['Browser-local records only; no encrypted cloud database or multi-device sync.','Form values and evidence metadata are not independently authenticated.','Original files are referenced, not parsed or authenticated by v127.','Readiness is not calculation validation, code compliance or construction approval.','Solver benchmark comparison records do not change solver algorithms or calibrate solver coefficients.']};
  }
  function download(name,content) {
    if(!root?.document||!root.Blob||!root.URL)return false;
    const blob=new root.Blob([content],{type:'application/json;charset=utf-8'}),url=root.URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=name;root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),5000);return true;
  }
  function refreshDashboard() { if(state.lastReadiness)return runReadiness().then(r=>renderReadiness(r));return Promise.resolve(null); }
  function mountInputChangeMonitor() {
    if(root.document.documentElement.dataset.tvxV127ChangeMonitor==='1')return;
    root.document.documentElement.dataset.tvxV127ChangeMonitor='1';
    root.document.addEventListener('change',e=>{
      const el=e.target;if(!el||!el.matches?.('input,select,textarea'))return;
      if(el.type==='file'||el.type==='password'||el.closest('.tvx-v127-panel,#tvxUniversalEngineeringCoreV125,#tvxProjectEngineeringEvidenceV126'))return;
      const page=el.closest('#page-engineering,#page-engworkspace,#page-aecworkbench,#page-tabges,#page-designhub,#page-mepfire,#page-bimcoord,#page-qs,#page-siteops,#page-qaqc,#page-handover');if(!page)return;
      const c=core();if(!c?.markStale)return;
      let dependency='projectBasis';
      if(el.closest('#tvxFoundationPanel,#tvxGeotechnicalCoreMount,#tvxPileSiteIntelligenceV108'))dependency='geotechnical';
      else if(el.closest('#tvxRebarPanel'))dependency='materials';
      else if(el.closest('#tvxMansionStudio'))dependency='geometry';
      else if(page.id==='page-mepfire')dependency='mep';
      else if(page.id==='page-bimcoord')dependency='bim';
      else if(page.id==='page-qs')dependency='materials';
      if(state.dirtyTimer)root.clearTimeout(state.dirtyTimer);
      state.dirtyTimer=root.setTimeout(()=>c.markStale(dependency,'Existing Engineering panel input changed: '+(el.id||el.name||page.id)).catch(()=>{}),500);
    },true);
  }
  function mount(env=root) {
    if(state.mounted||!env?.document)return false;
    state.mounted=true;
    const mountAll=()=>{
      GROUPS.forEach(renderGroup);
      CUSTOM_INPUTS.forEach(renderCustom);
      mountBenchmark();mountDashboard();
      mountInputChangeMonitor();
      const sourceList=$('tvxV127SourceIds');
      if(!sourceList){const dl=env.document.createElement('datalist');dl.id='tvxV127SourceIds';(core()?.listSources?.()||[]).forEach(s=>{const o=env.document.createElement('option');o.value=s.id;dl.appendChild(o);});env.document.body.appendChild(dl);}
    };
    mountAll();
    if(env.MutationObserver){state.observer=new env.MutationObserver(()=>mountAll());state.observer.observe(env.document.documentElement,{childList:true,subtree:true});}
    env.addEventListener('terravex:project-context-changed',()=>{
      env.document.querySelectorAll('.tvx-v127-panel form [name="projectId"]').forEach(el=>{const id=activeProjectId();if(id)el.value=id;});
      refreshDashboard().catch(()=>{});
    });
    env.addEventListener('terravex:project-evidence-updated',()=>refreshDashboard().catch(()=>{}));
    env.addEventListener('terravex:engineering-core-v125-updated',()=>refreshDashboard().catch(()=>{}));
    return true;
  }

  function compareBenchmark(expected,actual,tolerance) {
    const e=Number(expected),a=Number(actual),t=Number(tolerance);
    if(![e,a,t].every(Number.isFinite)||t<0)return {valid:false,status:'BLOCKED',error:'Expected, actual and non-negative tolerance must be finite.'};
    const difference=a-e,error=Math.abs(difference),epsilon=Number.EPSILON*Math.max(1,Math.abs(e),Math.abs(a),Math.abs(t))*8,within=error<=t+epsilon;
    return {valid:true,expected:e,actual:a,absoluteDifference:difference,absoluteError:error,tolerance:t,withinTolerance:within,status:within?'MATCHES_REFERENCE_WITHIN_USER_TOLERANCE':'OUT_OF_TOLERANCE',classification:'USER_ENTERED_NUMERICAL_COMPARISON_PENDING_INDEPENDENT_REVIEW'};
  }
  function getStatus() {
    return {version:VERSION,mounted:state.mounted,projectId:activeProjectId(),groupsMounted:Array.from(state.groups),coreAvailable:!!core(),evidenceEngineAvailable:!!evidenceApi(),newNavigationItem:false,storage:'v125/v126 browser-local storage',solverAlgorithmsModified:false,sourceFilesAuthenticated:false};
  }
  if(root?.document) {
    if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>mount(root),{once:true});
    else mount(root);
  }
  return {version:VERSION,mount,getStatus,compareBenchmark,groupDefinitions:()=>GROUPS.map(x=>({...x})),customInputDefinitions:()=>CUSTOM_INPUTS.map(x=>({...x,fields:x.fields.map(y=>y.slice())})),runReadiness,exportManifest};
});
