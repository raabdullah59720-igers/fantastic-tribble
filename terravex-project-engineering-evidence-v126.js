/*
 * TERRAVEX APEX v126 — Project-Specific Engineering Evidence Engine
 * Additive project evidence registry using the v125 evidence/audit/dependency API.
 * Does not replace or certify discipline solvers. Document references are recorded;
 * the file content, issuer identity and professional credentials are not authenticated.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_PROJECT_ENGINEERING_EVIDENCE_V126 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '126.0.0';
  const REGISTRY_FILE = 'engineering-evidence-schema-v126.json';
  const $ = id => root?.document?.getElementById(id) || null;
  const has = v => v !== null && v !== undefined && String(v).trim() !== '';
  const finite = v => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));
  const clone = v => { try { return v == null ? null : JSON.parse(JSON.stringify(v)); } catch (_) { return null; } };
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => 'TVX-EVD126-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 9).toUpperCase();
  const isoNow = () => new Date().toISOString();
  const PROVENANCE = ['USER_ENTERED','MEASURED','CERTIFIED','OFFICIAL','DERIVED','ASSUMED','SIMULATED'];

  const FALLBACK_CATEGORIES = [
    {id:'survey_topography',title:'Site Survey & Topography',discipline:'Survey',dependency:'geometry',required:['surveyDate','surveyor','horizontalCRS','horizontalDatum','verticalDatum','benchmark','controlPointReference'],template:{surveyDate:'YYYY-MM-DD',surveyor:'Surveyor / organization',horizontalCRS:'EPSG code or approved local grid',horizontalDatum:'Horizontal datum',verticalDatum:'Vertical datum / project level datum',benchmark:'BM ID and reduced level',controlPointReference:'Survey control / traverse report ID',instrument:'Instrument and calibration reference',surfaceModelReference:'Surface / point-cloud / drawing reference'},hint:'Topographic survey, control points, coordinate reference, benchmarks and surface model metadata.',disciplines:['architecture','structural','geotechnical','bim','construction'],evidenceTypes:['Topographic survey','Boundary survey','Setting-out control','As-built survey'],numeric:false},
    {id:'geotechnical_investigation',title:'Geotechnical & Geological Investigation',discipline:'Geotechnical',dependency:'geotechnical',required:['investigationId','boreholeId','depthM','testType','sampleId'],template:{investigationId:'GI report / campaign ID',boreholeId:'BH-01',depthM:10,testType:'SPT / CPT / laboratory / groundwater',sampleId:'Sample ID',soilLayer:'Stratum description',groundwaterLevelM:'Measured groundwater depth in metres or null',testMethod:'Exact test standard / method',labReportReference:'Laboratory report number',coordinates:'Easting, Northing, elevation with CRS'},hint:'Borehole, depth, sample identity, SPT/CPT results, groundwater and laboratory evidence. Do not infer a soil profile from regional maps.',disciplines:['geotechnical','structural','quantity','construction'],evidenceTypes:['Borehole log','SPT record','CPT record','Soil laboratory report','Groundwater observation','Geological map'],numeric:true},
    {id:'building_design_criteria',title:'Building Design Criteria',discipline:'Architecture / Structural',dependency:'projectBasis',required:['buildingUse','designLifeYears','importanceCategory','structuralSystem','designBasisReference'],template:{buildingUse:'Residential / office / institutional etc.',designLifeYears:50,importanceCategory:'Project code-defined importance category',structuralSystem:'RC frame / shear wall / steel / composite etc.',occupancyCategory:'Code-defined occupancy category',authority:'Approving authority / AHJ',designBasisReference:'Approved design-basis document ID',performanceCriteria:'Drift / vibration / durability / robustness criteria'},hint:'Project brief, occupancy, design life, importance, structural system and authority-approved design basis.',disciplines:['architecture','structural','rcc','steel','mep','fire','bim','quantity','construction'],evidenceTypes:['Project design brief','Design criteria report','Authority design-basis approval'],numeric:false},
    {id:'structural_load_register',title:'Structural Load Register',discipline:'Structural',dependency:'loads',required:['loadCase','loadType','loadSource','tributaryBasis','combinationReference','applicationLocation','factored'],template:{loadCase:'DL-01 / LL-01 / WIND-X etc.',loadType:'Dead / live / wind / seismic / rain / equipment etc.',loadSource:'Code clause / equipment schedule / measured source',tributaryBasis:'Area / line / point / mass basis',combinationReference:'Exact combination ID and code clause',applicationLocation:'Member / floor / zone / grid',direction:'Global/local direction and sign convention',eccentricity:'Value and unit or null',factored:'true/false; state whether value is factored'},hint:'Load cases and action values with source clause, spatial application, tributary basis and combinations. Never infer missing loads.',disciplines:['structural','rcc','steel','geotechnical','quantity'],evidenceTypes:['Load schedule','Equipment load certificate','Wind study','Seismic design parameters','Load calculation note'],numeric:true},
    {id:'material_batch_test',title:'Material Batch & Test Certificates',discipline:'Materials / QA',dependency:'materials',required:['materialType','grade','batchLot','testMethod','laboratory','certificateNumber','testDate','specificationReference'],template:{materialType:'Concrete / reinforcement / structural steel / aggregate etc.',grade:'Specified grade',batchLot:'Batch / heat / lot number',testMethod:'Applicable test standard and method',laboratory:'Laboratory name and accreditation reference',certificateNumber:'Certificate / report number',testDate:'YYYY-MM-DD',specificationReference:'Exact project specification / standard',sampleLocation:'Delivery / pour / member / stock location'},hint:'Actual supplied material batch and test report. Generic database properties are not product-batch certification.',disciplines:['rcc','steel','structural','mep','fire','quantity','construction'],evidenceTypes:['Concrete cube/cylinder test','Rebar mill certificate','Steel test certificate','Aggregate test','Pipe/product certificate','Manufacturer datasheet'],numeric:true},
    {id:'climate_hazard',title:'Climate & Natural Hazard Records',discipline:'Climate / Hazard',dependency:'loads',required:['stationId','datasetId','observationPeriod','variable','source','qualityFlag','siteTransferMethod'],template:{stationId:'Station / gauge / hazard dataset ID',datasetId:'Dataset identifier and version',observationPeriod:'Start/end dates or return-period basis',variable:'Wind / rainfall / flood / temperature / seismic etc.',source:'Issuing agency / dataset source',datum:'Vertical datum / reference if applicable',qualityFlag:'Dataset quality flag / missing data notes',siteTransferMethod:'Site-specific transfer / interpolation method or NONE'},hint:'Station, dataset period, datum, quality flags and site-transfer basis. Forecast/current weather is not design hazard data.',disciplines:['structural','geotechnical','mep','fire','construction'],evidenceTypes:['Wind climate dataset','Rainfall IDF data','Flood level record','Seismic hazard report','Temperature / exposure data'],numeric:true},
    {id:'adjacent_structure',title:'Adjacent Building & Structure Survey',discipline:'Survey / Construction',dependency:'geometry',required:['assetId','assetLocation','conditionSurveyDate','conditionClass','foundationInfoStatus','surveyor'],template:{assetId:'Adjacent structure ID',assetLocation:'Address / coordinates / site offset',conditionSurveyDate:'YYYY-MM-DD',conditionClass:'Observed condition classification and basis',foundationInfoStatus:'Known / unknown / investigated',foundationType:'Known type or UNKNOWN',foundationDepthM:'Measured depth or null',monitoringBaseline:'Crack / movement / level baseline reference',surveyor:'Surveyor / engineer / organization'},hint:'Neighbouring structure condition, location, foundation evidence and monitoring baseline before excavation or construction.',disciplines:['structural','geotechnical','construction','survey'],evidenceTypes:['Adjacent structure condition survey','Crack survey','Pre-construction photographic survey','Movement monitoring baseline'],numeric:false},
    {id:'utility_infrastructure',title:'Underground & Above-ground Utility Records',discipline:'MEP / Survey',dependency:'mep',required:['utilityType','operator','locatedDate','horizontalCRS','alignmentReference','depthM','confidenceClass'],template:{utilityType:'Water / sewer / gas / electrical / telecom / drainage etc.',operator:'Utility owner / operator',locatedDate:'YYYY-MM-DD',horizontalCRS:'CRS / local grid',verticalDatum:'Vertical datum / level reference',alignmentReference:'Survey drawing / locator report ID',depthM:'Measured depth or null only if explicitly unknown',confidenceClass:'Exposed / surveyed / records-only / inferred',permitReference:'Permit / clearance reference'},hint:'Service owner, surveyed alignment, depth, confidence class, CRS and permit/clearance record.',disciplines:['mep','fire','geotechnical','construction','survey'],evidenceTypes:['Utility survey','Utility owner record','Cable/pipe locator report','Service clearance / permit'],numeric:false},
    {id:'construction_method',title:'Construction Method & Temporary Works',discipline:'Construction',dependency:'projectBasis',required:['activity','methodStatementId','revision','preparedBy','sequenceReference','holdPointRefs','temporaryWorksReference','riskAssessmentReference'],template:{activity:'Construction activity / work package',methodStatementId:'MS-001',revision:'Revision identifier',preparedBy:'Prepared by / organization',sequenceReference:'Approved sequence / programme reference',holdPointRefs:'Inspection / hold-point IDs',temporaryWorksReference:'Scaffold / formwork / shoring / lifting design reference',plantConstraints:'Plant, access, lifting and exclusion constraints',riskAssessmentReference:'JSA/JHA/risk assessment ID'},hint:'Activity method statement, sequence, temporary works evidence, hold points, plant constraints and risk references.',disciplines:['construction','structural','geotechnical','mep','fire'],evidenceTypes:['Method statement','Temporary works design','Lifting plan','JSA/JHA','Construction sequence plan'],numeric:false},
    {id:'quality_test_inspection',title:'Quality Test & Inspection Evidence',discipline:'QA/QC',dependency:'materials',required:['inspectionTestId','testType','locationOrMember','testMethod','acceptanceCriteria','result','inspectionDate','inspector','ncrReference','witnessStatus'],template:{inspectionTestId:'WIR / MIR / ITP / test ID',testType:'Concrete / rebar / weld / bolt / pile / pressure etc.',locationOrMember:'Member, grid, floor, pour, batch or location',testMethod:'Applicable test method / standard',acceptanceCriteria:'Exact specification / code acceptance criterion',result:'Measured result with unit where applicable',inspectionDate:'YYYY-MM-DD',inspector:'Inspector / laboratory / organization',ncrReference:'NCR ID or NONE',witnessStatus:'Witnessed / reviewed / not witnessed'},hint:'Inspection/test ID, location, method, acceptance criteria, actual measured result, inspector and NCR linkage.',disciplines:['construction','rcc','steel','geotechnical','mep','fire','quantity'],evidenceTypes:['WIR','MIR','Concrete test','Rebar test','Weld inspection','Bolt test','Pile load test','MEP pressure test','Fire commissioning test'],numeric:false}
  ];

  const DISCIPLINE_REQUIREMENTS = {
    architecture:['survey_topography','building_design_criteria'],
    structural:['survey_topography','building_design_criteria','structural_load_register','material_batch_test','climate_hazard','adjacent_structure'],
    rcc:['building_design_criteria','structural_load_register','material_batch_test','climate_hazard'],
    steel:['building_design_criteria','structural_load_register','material_batch_test','climate_hazard'],
    geotechnical:['survey_topography','geotechnical_investigation','climate_hazard','adjacent_structure','utility_infrastructure'],
    mep:['building_design_criteria','utility_infrastructure','climate_hazard','material_batch_test'],
    fire:['building_design_criteria','utility_infrastructure','climate_hazard','material_batch_test'],
    bim:['survey_topography','building_design_criteria'],
    quantity:['building_design_criteria','material_batch_test','construction_method'],
    construction:['building_design_criteria','adjacent_structure','utility_infrastructure','construction_method','quality_test_inspection','material_batch_test']
  };

  const state = {mounted:false, categoryRegistry:FALLBACK_CATEGORIES, registryStatus:'FALLBACK', lastReadiness:null, lastMessage:'', bound:false};
  function v125() { return root?.TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125 || null; }
  function activeProjectId() {
    try { const p=root?.TERRAVEX_APEX_CONSTRUCTION?.getActiveProject?.(); if(p?.id)return String(p.id); } catch (_) {}
    try { return String(v125()?.getStatus?.()?.projectId || $('tvxV125BasisForm')?.elements?.namedItem('projectId')?.value || ''); } catch (_) { return ''; }
  }
  function category(id) { return state.categoryRegistry.find(x=>x.id===id)||null; }
  function parseJson(text) {
    if (!has(text)) return {ok:true,value:{}};
    try { const value=JSON.parse(text); if(!value||Array.isArray(value)||typeof value!=='object')return {ok:false,error:'Structured data must be a JSON object.'}; return {ok:true,value}; }
    catch(e){return {ok:false,error:'Structured data JSON is invalid: '+String(e.message||e)};}
  }
  function validDate(v) { if(!has(v))return false; const d=new Date(String(v)); return Number.isFinite(d.getTime()); }
  function provenanceCheck(input, details) {
    const p=String(input.provenanceClass||'USER_ENTERED').toUpperCase(); const missing=[]; const warnings=[];
    if(!PROVENANCE.includes(p)) return {valid:false,missing:['Unsupported provenance class.'],warnings,status:'BLOCKED'};
    if(p==='CERTIFIED') ['certificateNumber','laboratory'].forEach(k=>{if(!has(details[k]))missing.push(k);});
    if(p==='OFFICIAL') ['datasetId','source'].forEach(k=>{if(!has(details[k]))missing.push(k);});
    if(p==='MEASURED') ['method','location'].forEach(k=>{if(!has(details[k]))missing.push(k);});
    if(p==='DERIVED') ['derivedFrom','derivationMethod'].forEach(k=>{if(!has(details[k]))missing.push(k);});
    if(p==='ASSUMED') { if(!has(details.assumptionRationale))missing.push('assumptionRationale'); warnings.push('ASSUMED evidence is never accepted as measured or certified design input.'); }
    if(p==='SIMULATED') { ['modelName','modelVersion'].forEach(k=>{if(!has(details[k]))missing.push(k);}); warnings.push('SIMULATED evidence remains simulation-only and cannot satisfy physical site evidence.'); }
    if(p==='USER_ENTERED') warnings.push('USER_ENTERED data remains unverified until independently supported and reviewed.');
    if(['MEASURED','CERTIFIED','OFFICIAL'].includes(p) && !validDate(input.recordDate)) missing.push('recordDate');
    return {valid:missing.length===0,missing,warnings,status:missing.length?'PROVISIONAL':'PENDING_REVIEW'};
  }
  function validateEvidence(input) {
    const x=input||{}, errors=[], missing=[], warnings=[]; const cat=category(x.evidenceCategory);
    if(!has(x.projectId))errors.push('Project ID is required.');
    if(!cat)errors.push('A supported evidence category is required.');
    if(!has(x.title))errors.push('Evidence title is required.');
    if(!has(x.reference))errors.push('Document / report / dataset reference is required.');
    if(!has(x.source))errors.push('Issuing source / organization is required.');
    if(!has(x.recordDate))missing.push('recordDate'); else if(!validDate(x.recordDate))errors.push('Record / observation / test date is invalid.');
    if(has(x.structuredDataText) && String(x.structuredDataText).length>20000)errors.push('Structured evidence JSON exceeds the 20,000-character input limit.');
    if(has(x.sourceRegistryId)){const known=v125()?.listSources?.()||[];if(!known.some(s=>s.id===String(x.sourceRegistryId).trim()))errors.push('Source Registry ID is not present in the v125 trusted source registry.');}
    const parsed=parseJson(x.structuredDataText||''); if(!parsed.ok)errors.push(parsed.error);
    const details=parsed.ok?Object.assign({},parsed.value,{method:parsed.value.method||x.testMethod||parsed.value.testMethod||'',location:parsed.value.location||x.location||'',source:parsed.value.source||x.source||''}):{};
    if(cat) (cat.required||[]).forEach(k=>{if(!has(details[k]))missing.push(k);});
    ['surveyDate','testDate','conditionSurveyDate','locatedDate','inspectionDate'].forEach(k=>{if(has(details[k])&&!validDate(details[k]))errors.push(k+' must be a valid ISO-compatible date.');});
    if(cat?.id==='geotechnical_investigation' && has(details.depthM) && (!finite(details.depthM)||Number(details.depthM)<0))errors.push('Geotechnical sample depth must be a finite non-negative value in metres.');
    if(cat?.id==='building_design_criteria' && has(details.designLifeYears) && (!finite(details.designLifeYears)||Number(details.designLifeYears)<=0))errors.push('Design life must be a positive numeric value in years.');
    if(cat?.id==='structural_load_register' && has(details.factored) && !['true','false','yes','no'].includes(String(details.factored).toLowerCase()))errors.push('Load value must explicitly state whether it is factored (true/false).');
    if(cat?.id==='utility_infrastructure' && has(details.depthM) && !finite(details.depthM) && !['unknown','not known','not surveyed'].includes(String(details.depthM||'').toLowerCase()))errors.push('Utility depth must be measured numerically or explicitly declared unknown.');
    if(cat?.id==='utility_infrastructure' && has(details.depthM) && ['unknown','not known','not surveyed'].includes(String(details.depthM||'').toLowerCase()) && !['records-only','inferred','unknown'].includes(String(details.confidenceClass||'').toLowerCase()))errors.push('Unknown utility depth requires a records-only/inferred/unknown confidence class.');
    if(cat?.numeric && has(x.parameter)) { if(!finite(x.value))errors.push('Numeric value must be finite.'); if(!has(x.unit))errors.push('Explicit unit is required when a numeric parameter is recorded.'); }
    if(has(x.value) && !finite(x.value))errors.push('Numeric value must be finite.');
    if(finite(x.value)&&!has(x.unit))errors.push('Unit is required for a numeric value.');
    if(!has(x.parameter)&&cat?.numeric)missing.push('parameter');
    if(!has(x.fileReference))warnings.push('No original file reference is attached; only metadata will be recorded.');
    if(has(x.fileHash)&&!/^[a-f0-9]{64}$/i.test(String(x.fileHash).trim()))errors.push('Source file SHA-256 must contain exactly 64 hexadecimal characters.');
    if(has(x.fileReference)&&!has(x.fileHash))warnings.push('Source file reference has no supplied SHA-256 hash; file integrity is not independently checked here.');
    const prov=provenanceCheck(x,details);missing.push(...prov.missing.map(k=>'Provenance: '+k));warnings.push(...prov.warnings);
    if(!has(x.revision))warnings.push('Revision / issue identifier is not recorded.');
    if(!has(x.location))warnings.push('Site / asset / sample location is not recorded in the common metadata.');
    const status=errors.length?'BLOCKED':missing.length?'PROVISIONAL':warnings.length?'PROVISIONAL':'PENDING_ENGINEER_REVIEW';
    return {valid:errors.length===0,status,errors,missing:Array.from(new Set(missing)),warnings,details,category:cat?.id||null};
  }
  function comparisonIdentity(record) {
    const d=record?.structuredData||{};
    const id=d.comparisonKey
      || (d.sampleId ? 'sample:'+d.sampleId : '')
      || (d.boreholeId ? 'borehole:'+d.boreholeId+'@'+(has(d.depthM)?d.depthM:'depth-unknown') : '')
      || (d.batchLot ? 'batch:'+d.batchLot : '')
      || (d.loadCase ? 'load:'+d.loadCase+'@'+(d.applicationLocation||'location-unknown') : '')
      || (d.stationId ? 'station:'+d.stationId+'@'+(d.datasetId||'dataset-unknown')+'@'+(d.observationPeriod||'period-unknown') : '')
      || (d.assetId ? 'asset:'+d.assetId+'@'+(d.conditionSurveyDate||'date-unknown') : '')
      || (d.alignmentReference ? 'utility:'+d.alignmentReference : '')
      || (d.inspectionTestId ? 'inspection:'+d.inspectionTestId : '')
      || (d.controlPointReference ? 'control:'+d.controlPointReference : '')
      || String(record.location||'');
    return [record.projectId,record.evidenceCategory,String(id).toLowerCase(),String(record.parameter||'').toLowerCase(),String(record.unit||'')].join('|');
  }
  function numericConflict(a,b) {
    if(!finite(a?.value)||!finite(b?.value))return false;
    const av=Number(a.value),bv=Number(b.value); const tolerance=Math.max(1e-9,Math.max(Math.abs(av),Math.abs(bv))*1e-6);
    return Math.abs(av-bv)>tolerance;
  }
  async function list(projectId=activeProjectId()) {
    if(!has(projectId))return [];
    const api=v125(); if(!api?.listEvidence)return [];
    const rows=await api.listEvidence(projectId||undefined);
    return (rows||[]).filter(x=>x.engine==='PROJECT_ENGINEERING_EVIDENCE_V126').sort((a,b)=>String(b.registeredAt||'').localeCompare(String(a.registeredAt||'')));
  }
  async function findConflicts(projectId=activeProjectId()) {
    const records=await list(projectId), buckets=new Map();
    for(const r of records){ if(!has(r.parameter)||!finite(r.value))continue; const k=comparisonIdentity(r); if(!buckets.has(k))buckets.set(k,[]); buckets.get(k).push(r); }
    const conflicts=[];
    for(const [key,rows] of buckets){
      for(let i=0;i<rows.length;i++) for(let j=i+1;j<rows.length;j++) if(numericConflict(rows[i],rows[j])) conflicts.push({key,parameter:rows[i].parameter,unit:rows[i].unit,first:{id:rows[i].id,value:rows[i].value,reference:rows[i].reference,recordDate:rows[i].recordDate},second:{id:rows[j].id,value:rows[j].value,reference:rows[j].reference,recordDate:rows[j].recordDate},status:'CONFLICT_REQUIRES_ENGINEER_REVIEW'});
    }
    return conflicts;
  }
  async function register(input) {
    const api=v125(); if(!api?.registerEvidence)return {saved:false,status:'BLOCKED',errors:['v125 Universal Engineering Core is not available.']};
    const projectId=String(input?.projectId||activeProjectId()).trim();
    const x=Object.assign({},input||{},{projectId}); const check=validateEvidence(x);
    if(check.errors.length)return {saved:false,status:'BLOCKED',validation:check,errors:check.errors};
    const cat=category(x.evidenceCategory); const id=x.id||uid();
    const record={
      id,engine:'PROJECT_ENGINEERING_EVIDENCE_V126',engineVersion:VERSION,projectId,
      discipline:cat.discipline,evidenceType:x.evidenceType||cat.title,evidenceCategory:cat.id,sourceRegistryId:x.sourceRegistryId||'',sourceRegistrySnapshot:has(x.sourceRegistryId)?clone((api.listSources?.()||[]).find(s=>s.id===String(x.sourceRegistryId).trim())||null):null,
      title:String(x.title).trim(),reference:String(x.reference).trim(),source:String(x.source).trim(),
      sourceDate:x.recordDate||null,recordDate:x.recordDate||null,revision:x.revision||'UNSPECIFIED',
      provenance:x.provenanceClass||'USER_ENTERED',provenanceClass:x.provenanceClass||'USER_ENTERED',
      location:x.location||'',fileReference:x.fileReference||'',fileHash:x.fileHash||'',parameter:x.parameter||'',value:has(x.value)?Number(x.value):null,unit:x.unit||'',
      testMethod:x.testMethod||check.details.testMethod||check.details.method||'',acceptanceCriteria:x.acceptanceCriteria||check.details.acceptanceCriteria||'',
      structuredData:check.details,qualityAssessment:{status:check.status,missing:check.missing,warnings:check.warnings,checkedAt:isoNow()},
      conflictStatus:'NOT_CHECKED',notes:x.notes||'',reviewedBy:x.reviewedBy||'',engineerReviewStatus:'NOT_REVIEWED',
      registeredAt:isoNow(),sourceFileContentValidated:false,issuerAuthenticated:false,professionalCredentialAuthenticated:false
    };
    const existing=await list(projectId); const duplicate=existing.find(r=>r.evidenceCategory===record.evidenceCategory&&r.reference===record.reference&&String(r.revision||'')===String(record.revision||''));
    if(duplicate && !x.allowDuplicate) return {saved:false,status:'DUPLICATE_REFERENCE',duplicateId:duplicate.id,message:'The same category, document reference and revision already exist. Use a new revision or explicitly allow duplicate registration.'};
    const same=existing.filter(r=>comparisonIdentity(r)===comparisonIdentity(record)&&has(record.parameter)&&finite(record.value));
    const conflicts=same.filter(r=>numericConflict(r,record));
    if(conflicts.length){record.conflictStatus='CONFLICT_REQUIRES_ENGINEER_REVIEW';record.qualityAssessment.status='BLOCKED_CONFLICT';record.qualityAssessment.conflictingRecords=conflicts.map(r=>({id:r.id,value:r.value,reference:r.reference}));}
    const saved=await api.registerEvidence(record);
    if(!saved?.saved)return {saved:false,status:'NOT_SAVED',error:saved?.error||'Evidence metadata could not be persisted.',validation:check};
    const dependency=cat.dependency||'projectBasis';
    await api.markStale?.(dependency,'Project evidence changed: '+cat.title+' ('+id+')');
    try{root.dispatchEvent(new root.CustomEvent('terravex:project-evidence-updated',{detail:{projectId,recordId:id,category:cat.id,qualityStatus:record.qualityAssessment.status,conflict:conflicts.length>0}}));}catch(_){ }
    const after=await list(projectId); return {saved:true,status:record.qualityAssessment.status,record,validation:check,conflicts:conflicts.length,storageMode:saved.storageMode||'UNKNOWN',count:after.length};
  }
  async function readiness(discipline='structural',projectId=activeProjectId()) {
    const required=DISCIPLINE_REQUIREMENTS[String(discipline||'structural').toLowerCase()]||[];
    const records=await list(projectId), conflicts=await findConflicts(projectId);
    const byCat={}; records.forEach(r=>{(byCat[r.evidenceCategory]||(byCat[r.evidenceCategory]=[])).push(r);});
    const missing=[],provisional=[],covered=[];
    for(const id of required){
      const rows=byCat[id]||[]; const usable=rows.filter(r=>r.qualityAssessment?.status==='PENDING_ENGINEER_REVIEW'&&r.conflictStatus!=='CONFLICT_REQUIRES_ENGINEER_REVIEW');
      if(!rows.length)missing.push(id); else if(!usable.length)provisional.push(id); else covered.push(id);
    }
    const relevantConflicts=conflicts.filter(c=>{const first=records.find(r=>r.id===c.first.id),second=records.find(r=>r.id===c.second.id);return required.includes(first?.evidenceCategory)||required.includes(second?.evidenceCategory);});
    const status=relevantConflicts.length?'BLOCKED_CONFLICT':missing.length||provisional.length?'PROVISIONAL':required.length?'EVIDENCE_RECORDED_PENDING_ENGINEER_REVIEW':'NOT_CONFIGURED';
    return {version:VERSION,projectId:projectId||null,discipline,requiredCategories:required,covered,missing,provisional,conflicts:relevantConflicts.length,conflictRecords:relevantConflicts,status,recordCount:records.length,checkedAt:isoNow(),note:'Evidence readiness checks metadata completeness and conflicts only. It does not authenticate source documents, validate test results, establish code compliance or approve a design.'};
  }
  async function allReadiness(projectId=activeProjectId()) {
    const out={}; for(const d of Object.keys(DISCIPLINE_REQUIREMENTS))out[d]=await readiness(d,projectId); return out;
  }
  async function exportReport(projectId=activeProjectId()) {
    const records=await list(projectId),conflicts=await findConflicts(projectId),disciplineReadiness=await allReadiness(projectId);
    return {schema:'TERRAVEX-PROJECT-ENGINEERING-EVIDENCE-REPORT-v126',version:VERSION,exportedAt:isoNow(),projectId:projectId||null,storage:{inheritedFrom:'v125 Universal Engineering Core',localBrowserOnly:true,serverDatabase:false,encryptedCloudSync:false},records,conflicts,disciplineReadiness,limitations:['This module stores evidence metadata and structured user-entered records; it does not automatically parse or authenticate original documents.','Issuer, laboratory accreditation and professional credentials are not authenticated.','A complete record is PENDING_ENGINEER_REVIEW, never automatically VERIFIED.','Conflicts require human engineering resolution; no conflicting value is selected automatically.','Assumed and simulated records cannot satisfy physical measured/certified evidence.','Browser-local storage is not a cloud database or a secure multi-user record system.']};
  }
  function download(name,content) {
    if(!root?.document||!root.Blob||!root.URL)return false;
    const blob=new root.Blob([content],{type:'application/json;charset=utf-8'}),url=root.URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=name;root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),5000);return true;
  }
  function blankTemplateObject(c) { const blank={}; Object.entries(c?.template||{}).forEach(([k,v])=>{blank[k]=typeof v==='number'?null:(v===null?null:'');}); return blank; }
  function templateText(id) { const c=category(id); return c?JSON.stringify(blankTemplateObject(c),null,2):'{}'; }
  function setMessage(message,kind='info') { state.lastMessage={message,kind}; const el=$('tvxV126Message'); if(el){el.className='tvx-v126-message '+kind;el.textContent=message;} }
  function renderRecords() {
    const host=$('tvxV126Records'); if(!host)return;
    const projectId=activeProjectId();
    list(projectId).then(rows=>{
      host.innerHTML=rows.slice(0,12).map(r=>`<article class="tvx-v126-record"><div><b>${esc(r.title)}</b><small>${esc(r.evidenceCategory)} · ${esc(r.reference)} · ${esc(r.recordDate||'No date')}</small><span class="tvx-v126-status ${r.qualityAssessment?.status==='PENDING_ENGINEER_REVIEW'?'pending':'provisional'}">${esc(r.qualityAssessment?.status||'METADATA RECORDED')}</span>${r.conflictStatus==='CONFLICT_REQUIRES_ENGINEER_REVIEW'?'<strong class="tvx-v126-conflict">CONFLICT REQUIRES REVIEW</strong>':''}</div><div class="tvx-v126-record-meta">${esc(r.provenanceClass||'USER_ENTERED')} · ${esc(r.source||'')} ${r.parameter?`· ${esc(r.parameter)} = ${esc(r.value)} ${esc(r.unit)}`:''}</div></article>`).join('')||'<p class="tvx-v126-empty">No project evidence records registered for the active Project ID.</p>';
    }).catch(e=>{host.textContent='Evidence records unavailable: '+String(e.message||e);});
  }
  function renderSummary() {
    const host=$('tvxV126Summary'); if(!host)return;
    const projectId=activeProjectId();
    Promise.all([list(projectId),findConflicts(projectId)]).then(([rows,conflicts])=>{
      const incomplete=rows.filter(r=>['PROVISIONAL','BLOCKED_CONFLICT'].includes(r.qualityAssessment?.status)).length;
      host.innerHTML=`<div class="tvx-v126-metric"><small>ACTIVE PROJECT</small><b>${esc(projectId||'NOT SELECTED')}</b></div><div class="tvx-v126-metric"><small>EVIDENCE RECORDS</small><b>${rows.length}</b></div><div class="tvx-v126-metric"><small>INCOMPLETE / PROVISIONAL</small><b>${incomplete}</b></div><div class="tvx-v126-metric"><small>DATA CONFLICTS</small><b>${conflicts.length}</b></div>`;
    }).catch(()=>{host.textContent='Evidence summary unavailable.';});
  }
  async function renderReadiness() {
    const host=$('tvxV126Readiness'); if(!host)return;
    const d=$('tvxV126Discipline')?.value||'structural'; const p=await readiness(d);
    state.lastReadiness=p;
    host.innerHTML=`<div class="tvx-v126-gate ${p.status==='BLOCKED_CONFLICT'?'blocked':p.status==='PROVISIONAL'?'provisional':'pending'}"><b>${esc(d.toUpperCase())} · ${esc(p.status)}</b><div>Covered: ${p.covered.length}/${p.requiredCategories.length} · Missing: ${p.missing.map(esc).join(', ')||'None'} · Provisional: ${p.provisional.map(esc).join(', ')||'None'} · Conflicts: ${p.conflicts}</div><small>${esc(p.note)}</small></div>`;
  }
  function mount(env=root) {
    if(state.mounted||!env?.document)return false;
    const page=env.document.getElementById('page-engineering'); const core=env.document.getElementById('tvxUniversalEngineeringCoreV125');
    if(!page||!core)return false;
    state.mounted=true;
    const section=env.document.createElement('section'); section.id='tvxProjectEngineeringEvidenceV126'; section.className='tvx-v126-evidence'; section.setAttribute('aria-label','Project Specific Engineering Evidence Engine');
    section.innerHTML=`<div class="tvx-v126-head"><div><div class="tvx-v126-eyebrow">PROJECT-SPECIFIC DATA / EVIDENCE / QUALITY GATES</div><h3>PROJECT-SPECIFIC ENGINEERING EVIDENCE ENGINE</h3><p>Survey, geotechnical, load, material, hazard, adjacent-structure, utility, construction-method and QC evidence linked to the active Project ID.</p></div><span class="tvx-v126-version">v126</span></div>
      <div id="tvxV126Summary" class="tvx-v126-summary"></div><div id="tvxV126Message" class="tvx-v126-message" aria-live="polite">Evidence engine initialising…</div>
      <details class="tvx-v126-details" open><summary>01 / REGISTER PROJECT EVIDENCE</summary>
        <form id="tvxV126Form" class="tvx-v126-form">
          <label>Project ID<input name="projectId" required maxlength="100" placeholder="Select/register project"></label>
          <label>Evidence category<select name="evidenceCategory" id="tvxV126Category">${FALLBACK_CATEGORIES.map(c=>`<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></label>
          <label>Evidence type / subtype<select name="evidenceType" id="tvxV126EvidenceType"></select></label>
          <label>Record title<input name="title" required maxlength="180" placeholder="e.g. BH-01 SPT at 10 m depth"></label>
          <label>Provenance classification<select name="provenanceClass">${PROVENANCE.map(x=>`<option value="${x}">${x.replace('_',' ')}</option>`).join('')}</select><small>Default: USER_ENTERED. MEASURED needs method/location; CERTIFIED needs certificate/lab; OFFICIAL needs dataset ID; DERIVED needs derivation source/method; ASSUMED needs rationale; SIMULATED needs model name/version.</small></label>
          <label>Document / report / dataset reference<input name="reference" required maxlength="180" placeholder="Report ID / survey drawing / certificate"></label>
          <label>Issuing source / laboratory / surveyor<input name="source" required maxlength="180" placeholder="Organization / responsible issuer"></label>
          <label>Trusted Source Registry ID (optional)<input name="sourceRegistryId" maxlength="100" placeholder="e.g. BMD-CLIMATE / BWDB-HYDROLOGY / BSTI-MATERIALS"></label>
          <label>Record / observation / test date<input name="recordDate" type="date" required></label>
          <label>Revision / issue<input name="revision" maxlength="80" placeholder="Rev 0 / Issue 1"></label>
          <label>Site / asset / sample location<input name="location" maxlength="180" placeholder="Grid / borehole / floor / coordinates"></label>
          <label>Original file reference<input name="fileReference" maxlength="220" placeholder="Design Intake document ID / filename / repository path"></label>
          <label>Source file SHA-256 (optional)<input name="fileHash" maxlength="64" pattern="[A-Fa-f0-9]{64}" placeholder="64-character SHA-256 hash if available"></label>
          <label>Measured parameter (optional)<input name="parameter" maxlength="120" placeholder="e.g. SPT N, f'c, water level"></label>
          <label>Value (optional)<input name="value" type="number" step="any" placeholder="Numeric observation"></label>
          <label>Unit (required for numeric value)<input name="unit" maxlength="24" placeholder="m, kPa, MPa, kN, mm, etc."></label>
          <label>Test / measurement method<input name="testMethod" maxlength="160" placeholder="Exact test method / instrument"></label>
          <label>Acceptance criterion (QC records)<input name="acceptanceCriteria" maxlength="220" placeholder="Exact specification clause / limit"></label>
          <label class="wide">Category-specific structured data (JSON)<textarea name="structuredDataText" id="tvxV126Structured" rows="8" maxlength="20000" spellcheck="false"></textarea><small id="tvxV126Hint">Select a category to see the required data fields and JSON template.</small></label>
          <label class="wide">Notes / limitations<textarea name="notes" rows="2" maxlength="1200" placeholder="Uncertainty, method notes, restrictions, missing documents…"></textarea></label>
          <div class="tvx-v126-form-actions"><button type="submit" class="tvx-v126-button primary">REGISTER EVIDENCE RECORD</button><button type="button" class="tvx-v126-button" data-v126-action="template">LOAD CATEGORY TEMPLATE</button><button type="reset" class="tvx-v126-button">CLEAR FORM</button></div>
          <p class="tvx-v126-note">Saving registers evidence metadata and structured input only. It does not upload, read, authenticate or validate the original file, test certificate, laboratory, surveyor or professional credentials. Original files should remain in the Project Design Intake / Document Control workflow.</p>
        </form>
      </details>
      <details class="tvx-v126-details"><summary>02 / DISCIPLINE EVIDENCE READINESS</summary><div class="tvx-v126-tools"><label>Engineering discipline<select id="tvxV126Discipline">${Object.keys(DISCIPLINE_REQUIREMENTS).map(d=>`<option value="${d}">${d.toUpperCase()}</option>`).join('')}</select></label><button type="button" class="tvx-v126-button primary" data-v126-action="readiness">CHECK EVIDENCE READINESS</button><button type="button" class="tvx-v126-button" data-v126-action="conflicts">SCAN DATA CONFLICTS</button></div><div id="tvxV126Readiness" class="tvx-v126-readiness-result"><small>Select a discipline and run evidence readiness.</small></div><div id="tvxV126Conflicts" class="tvx-v126-conflicts"></div></details>
      <details class="tvx-v126-details"><summary>03 / ACTIVE PROJECT EVIDENCE REGISTER</summary><div id="tvxV126Records" class="tvx-v126-records"></div><div class="tvx-v126-tools"><button type="button" class="tvx-v126-button" data-v126-action="refresh">REFRESH REGISTER</button><button type="button" class="tvx-v126-button" data-v126-action="export">EXPORT EVIDENCE REPORT JSON</button></div></details>
      <div class="tvx-v126-footer">LOCAL BROWSER RECORDS · PROJECT LINKED · REVIEW REQUIRED · NO AUTOMATIC ENGINEERING APPROVAL</div>`;
    core.insertAdjacentElement('afterend',section);
    const categorySelect=$('tvxV126Category'),structured=$('tvxV126Structured');
    if(categorySelect&&structured){const updateTemplate=()=>{const c=category(categorySelect.value);structured.value=templateText(categorySelect.value);const hint=$('tvxV126Hint');if(hint)hint.textContent=(c?.hint||'')+' Required keys: '+(c?.required||[]).join(', ');const typeSelect=$('tvxV126EvidenceType');if(typeSelect)typeSelect.innerHTML=(c?.evidenceTypes||[]).map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');};categorySelect.addEventListener('change',updateTemplate);updateTemplate();}
    const form=$('tvxV126Form'); if(form){const pid=form.elements.namedItem('projectId');if(pid)pid.value=activeProjectId();form.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(form),input={};for(const [k,v] of f.entries())input[k]=String(v).trim();const res=await register(input);if(res.saved){setMessage('Evidence record saved: '+res.status+' · '+res.storageMode+(res.conflicts?' · CONFLICTS: '+res.conflicts:''),res.conflicts?'warning':res.status==='PROVISIONAL'?'warning':'success');renderSummary();renderRecords();renderReadiness().catch(()=>{});const savedProjectId=input.projectId;form.reset();form.elements.namedItem('projectId').value=savedProjectId;}else setMessage((res.errors||[res.message||res.error||res.status]).join(' '),'error');});form.addEventListener('reset',()=>env.setTimeout(()=>{if(pid&&!pid.value)pid.value=activeProjectId();if(categorySelect)categorySelect.dispatchEvent(new env.Event('change'));},0));}
    section.addEventListener('click',async e=>{const b=e.target.closest('[data-v126-action]');if(!b)return;const action=b.dataset.v126Action;
      if(action==='template'){categorySelect?.dispatchEvent(new Event('change'));setMessage('Category JSON template loaded. Fill all required keys before registration.','info');}
      if(action==='readiness'){try{await renderReadiness();setMessage('Evidence readiness analysis updated. This is not solver validation or approval.','info');}catch(err){setMessage(String(err.message||err),'error');}}
      if(action==='conflicts'){try{const rows=await findConflicts();const host=$('tvxV126Conflicts');host.innerHTML=rows.map(c=>`<article class="tvx-v126-conflict-card"><b>${esc(c.parameter)} · ${esc(c.unit)}</b><small>${esc(c.first.reference)}: ${esc(c.first.value)} · ${esc(c.second.reference)}: ${esc(c.second.value)}</small><strong>CONFLICT REQUIRES ENGINEER REVIEW</strong></article>`).join('')||'<small>No numeric conflicts detected among comparable registered records. This does not prove the records are correct.</small>';setMessage(rows.length+' conflicting parameter comparison(s) found. No value was selected automatically.',rows.length?'warning':'info');}catch(err){setMessage(String(err.message||err),'error');}}
      if(action==='refresh'){renderSummary();renderRecords();renderReadiness().catch(()=>{});setMessage('Evidence register refreshed.','info');}
      if(action==='export'){try{const report=await exportReport();download('TERRAVEX-PROJECT-ENGINEERING-EVIDENCE-v126.json',JSON.stringify(report,null,2));setMessage('Project evidence report exported. Original source files are not embedded.','success');}catch(err){setMessage(String(err.message||err),'error');}}
    });
    env.addEventListener('terravex:project-context-changed',()=>{const id=activeProjectId();if(form?.elements?.namedItem('projectId'))form.elements.namedItem('projectId').value=id;renderSummary();renderRecords();renderReadiness().catch(()=>{});});
    env.addEventListener('terravex:engineering-core-v125-updated',()=>{renderSummary();renderRecords();});
    // Advisory gate on existing engineering run buttons. It never intercepts or alters solver execution.
    const buttonDomains={engCalculate:'architecture',engRunScenario:'architecture',tvxArchAnalyze:'architecture',tvxEngCalculate:'structural',tvxMansionFrameRun:'structural',tvxSolverRunEligible:'structural',tvxSolverRunKernel:'structural',tvxFoundationAnalyze:'geotechnical',tvxPileAdvisorRun:'geotechnical',tvxBbsAnalyze:'quantity',tvxEpwRunAudit:'construction',tvxCadAuditRun:'bim'};
    env.document.addEventListener('click',e=>{const b=e.target?.closest?.('button[id]');if(!b||!buttonDomains[b.id])return;readiness(buttonDomains[b.id]).then(r=>{if(r.status!=='EVIDENCE_RECORDED_PENDING_ENGINEER_REVIEW')setMessage('Evidence advisory for '+r.discipline.toUpperCase()+': '+r.status+' · missing '+r.missing.length+' · provisional '+r.provisional.length+' · conflicts '+r.conflicts+'. Existing solver was not blocked or modified.','warning');}).catch(()=>{});},true);
    if(root?.MutationObserver){const observer=new root.MutationObserver(()=>{const id=activeProjectId();const field=$('tvxV126Form')?.elements?.namedItem('projectId');if(field&&id&&field.value!==id)field.value=id;});observer.observe(core,{childList:true,subtree:true});}
    renderSummary();renderRecords();renderReadiness().catch(()=>{});
    return true;
  }
  async function loadRegistry() {
    try { const res=await root.fetch(new URL(REGISTRY_FILE,root.document.baseURI).href,{cache:'no-cache'});if(res.ok){const data=await res.json();if(data.schemaVersion==='terravex-engineering-evidence-schema.v126'&&Array.isArray(data.categories)){state.categoryRegistry=data.categories;state.registryStatus='READY';return state.categoryRegistry;}} } catch (_) {}
    state.categoryRegistry=FALLBACK_CATEGORIES.slice();state.registryStatus='EMBEDDED_FALLBACK';return state.categoryRegistry;
  }
  function getStatus() { return {version:VERSION,mounted:state.mounted,registryStatus:state.registryStatus,categoryCount:state.categoryRegistry.length,projectId:activeProjectId(),storage:'Inherited v125 IndexedDB/localStorage',serverDatabase:false,sourceFileAuthentication:false}; }
  if(root?.document) { loadRegistry().then(()=>{if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>mount(root),{once:true});else mount(root);}); }
  return {version:VERSION,mount,loadRegistry,getStatus,getCategories:()=>state.categoryRegistry.map(c=>Object.assign({},clone(c),{template:blankTemplateObject(c)})),getDisciplineRequirements:()=>clone(DISCIPLINE_REQUIREMENTS),validateEvidence,register,list,findConflicts,readiness,allReadiness,exportReport,templateText,provenanceClasses:()=>PROVENANCE.slice()};
});
