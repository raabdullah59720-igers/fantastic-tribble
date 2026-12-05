/*
 * TERRAVEX APEX v125 — Universal Engineering Input, Intelligence & Verification Core
 * Additive background service. It complements (does not replace) the existing v112
 * Engineering Intelligence Core, solver APIs, discipline engines, Geotechnical Core,
 * APEX Construction workspace, TABGES and BIM/CAD modules.
 *
 * IMPORTANT: This module manages source metadata, project basis, evidence provenance,
 * input preflight, numerical sanity benchmarks and dependency freshness. It does not
 * contain the full copyrighted text of standards, certify code compliance, upgrade an
 * underlying solver, or approve designs for construction.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125 = api;
  if (root && root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '125.0.0';
  const REGISTRY_FILE = 'engineering-source-registry-v125.json';
  const DB_NAME = 'terravex-universal-engineering-core-v125';
  const DB_VERSION = 1;
  const STORES = ['projectBasis', 'materials', 'evidence', 'analysisRuns', 'sourceRegistry', 'audit', 'dependencyState', 'benchmarks'];
  const FALLBACK_PREFIX = 'TVX_UEC_V125_';
  const $ = id => root?.document?.getElementById(id) || null;
  const has = v => v !== null && v !== undefined && String(v).trim() !== '';
  const finite = v => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));
  const clone = v => { try { return v == null ? null : JSON.parse(JSON.stringify(v)); } catch (_) { return null; } };
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isoNow = () => new Date().toISOString();
  const uid = prefix => prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 9).toUpperCase();

  const FALLBACK_SOURCES = [
    {id:'BD-BNBC-2020', category:'CODE', authority:'Government of Bangladesh · Ministry of Housing and Public Works', title:'Bangladesh National Building Code 2020 · official gazette metadata', edition:'BNBC 2020; project Part/Chapter/clause/amendments must be confirmed', jurisdiction:'Bangladesh', disciplines:['architecture','structural','rcc','steel','geotechnical','fire'], status:'OFFICIAL_GAZETTE_METADATA · PROJECT CLAUSE REVIEW REQUIRED', url:'https://www.dpp.gov.bd/bgpress/index.php/document/get_extraordinary/39201', note:'Use the legally adopted official text. This registry does not reproduce code clauses.'},
    {id:'ACI-318-25', category:'CODE', authority:'American Concrete Institute', title:'ACI CODE-318-25 · Building Code Requirements for Structural Concrete', edition:'2025', jurisdiction:'International · subject to project adoption', disciplines:['rcc','structural'], status:'PUBLISHER_CURRENT_EDITION · LICENSED TEXT REQUIRED', url:'https://www.concrete.org/topicsinconcrete/318buildingcodeportal.aspx', note:'Do not automatically govern a Bangladesh project; confirm AHJ adoption and compatibility.'},
    {id:'AISC-360-22', category:'CODE', authority:'American Institute of Steel Construction', title:'ANSI/AISC 360-22 · Specification for Structural Steel Buildings', edition:'2022; errata issued September 2026 per publisher page', jurisdiction:'United States · subject to project adoption', disciplines:['steel','structural'], status:'PUBLISHER SPECIFICATION + ERRATA TRACKED · PROJECT ADOPTION REQUIRED', url:'https://www.aisc.org/aisc/publications/revisions-and-errata/', note:'Record the applicable errata and project-adopted edition.'},
    {id:'ASCE-7-22', category:'CODE', authority:'American Society of Civil Engineers', title:'ASCE/SEI 7-22 · Minimum Design Loads and Associated Criteria', edition:'2022', jurisdiction:'United States · subject to project adoption', disciplines:['structural','loads'], status:'PUBLISHER CURRENT EDITION · PROJECT ADOPTION REQUIRED', url:'https://www.asce.org/publications-and-news/codes-and-standards/asce-sei-7-22', note:'Loads and combinations; local hazard parameters and code adoption must be separately established.'},
    {id:'EUROCODE-2G', category:'CODE', authority:'European Commission Joint Research Centre / CEN', title:'Second-generation Eurocodes programme', edition:'National standards bodies availability by March 2026; publication deadline 30 September 2027; withdrawal deadline 30 March 2028', jurisdiction:'EU/EEA · National Annex required', disciplines:['structural','rcc','steel','geotechnical','loads'], status:'TRANSITION PERIOD · NATIONAL IMPLEMENTATION MUST BE CHECKED', url:'https://eurocodes.jrc.ec.europa.eu/second-generation-eurocodes', note:'Do not mix first/second generation parts without a documented coherent basis and National Annex.'},
    {id:'NFPA-13-2025', category:'CODE', authority:'National Fire Protection Association', title:'NFPA 13 · Standard for the Installation of Sprinkler Systems', edition:'2025; check issued TIA/errata at design date', jurisdiction:'Subject to local adoption', disciplines:['fire','mep'], status:'PUBLISHER CURRENT EDITION · TIA/ERRATA REVIEW REQUIRED', url:'https://www.nfpa.org/codes-and-standards/nfpa-standard-development-process/13', note:'Licensed text required; confirm local fire authority adoption.'},
    {id:'NFPA-20-2025', category:'CODE', authority:'National Fire Protection Association', title:'NFPA 20 · Standard for the Installation of Stationary Pumps for Fire Protection', edition:'2025; check issued TIA/errata at design date', jurisdiction:'Subject to local adoption', disciplines:['fire','mep'], status:'PUBLISHER CURRENT EDITION · TIA/ERRATA REVIEW REQUIRED', url:'https://www.nfpa.org/codes-and-standards/nfpa-13-standard-development/20', note:'Licensed text required; confirm local fire authority adoption.'},
    {id:'ASHRAE-62.1-2025', category:'CODE', authority:'ASHRAE', title:'ANSI/ASHRAE Standard 62.1 · Ventilation and Acceptable Indoor Air Quality', edition:'2025', jurisdiction:'Subject to local adoption', disciplines:['mep','mechanical'], status:'PUBLISHER EDITION METADATA · LICENSED TEXT REQUIRED', url:'https://www.ashrae.org/technical-resources/bookstore/standards-62-1-62-2', note:'Ventilation standard; select other applicable HVAC/energy standards separately.'},
    {id:'IFC-4.3.2.0', category:'BIM', authority:'buildingSMART International / ISO', title:'Industry Foundation Classes IFC 4.3.2.0 (IFC4X3_ADD2)', edition:'ISO 16739-1:2024', jurisdiction:'International openBIM exchange', disciplines:['bim','cad','architecture','structural','mep'], status:'OFFICIAL FINAL RELEASE', url:'https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/index.html', note:'IFC schema availability does not mean this application fully validates or tessellates every IFC model.'},
    {id:'ISO-19650-1-2018', category:'BIM', authority:'International Organization for Standardization', title:'ISO 19650-1 · Information management using BIM — Concepts and principles', edition:'2018; verify currently adopted parts and amendments', jurisdiction:'International · licensed text may be required', disciplines:['bim','document-control'], status:'STANDARD METADATA · EDITION/AMENDMENT REVIEW REQUIRED', url:'https://www.iso.org/standard/68078.html', note:'Metadata only; confirm the project information protocol and applicable part.'},
    {id:'PWD-SOR-2022-R2', category:'COST', authority:'Public Works Department · Government of Bangladesh', title:'PWD Schedule of Rates 2022 · Sixteenth Edition, Second Revised', edition:'Effective 22 January 2026; check subsequent corrigenda', jurisdiction:'Bangladesh · public works cost basis', disciplines:['quantity','cost','construction'], status:'OFFICIAL PUBLICATION · EFFECTIVE DATE RECORDED', url:'https://ss.pwd.gov.bd/document/sor/Final_SoR_2022%20_2nd_Revised.pdf', note:'Cost reference only; check location, VAT/tax, market quotations and later corrigenda.'},
    {id:'BMD-CLIMATE', category:'DATA', authority:'Bangladesh Meteorological Department', title:'Bangladesh meteorological and climate data portal', edition:'Dataset period and station metadata required per download', jurisdiction:'Bangladesh', disciplines:['climate','loads','environment'], status:'OFFICIAL DATA PROVIDER · DATASET/GAUGE METADATA REQUIRED', url:'https://bmd.gov.bd/', note:'Do not infer site design wind/rain values from generic current weather or forecast feeds.'},
    {id:'BWDB-HYDROLOGY', category:'DATA', authority:'Bangladesh Water Development Board', title:'BWDB hydrology and water data services', edition:'Record station, gauge, period, datum and quality flags per dataset', jurisdiction:'Bangladesh', disciplines:['hydrology','flood','geotechnical'], status:'OFFICIAL DATA PROVIDER · SITE/DATUM VALIDATION REQUIRED', url:'https://www.bwdb.gov.bd/', note:'Regional/station data is not automatically a site-specific flood or groundwater design level.'},
    {id:'GSB-GEOLOGY', category:'DATA', authority:'Geological Survey of Bangladesh', title:'Geological and engineering geological mapping resources', edition:'Map scale, survey date and coverage required per dataset', jurisdiction:'Bangladesh', disciplines:['geotechnical','geology'], status:'OFFICIAL DATA PROVIDER · SITE INVESTIGATION STILL REQUIRED', url:'https://gsb.gov.bd/', note:'Regional geology does not replace boreholes, CPT/SPT and laboratory testing.'},
    {id:'BSTI-MATERIALS', category:'DATA', authority:'Bangladesh Standards and Testing Institution', title:'Bangladesh standards and product testing reference', edition:'Specific BDS standard, edition and test certificate required', jurisdiction:'Bangladesh', disciplines:['materials','rcc','steel','construction'], status:'OFFICIAL STANDARDS BODY · PRODUCT TEST EVIDENCE REQUIRED', url:'https://bsti.gov.bd/', note:'Store exact applicable BDS standard and laboratory certificate reference; do not assume compliance.'},
    {id:'HBRI-BUILDING', category:'DATA', authority:'Housing and Building Research Institute, Bangladesh', title:'Building research and technical publications', edition:'Publication title, version and date required per source', jurisdiction:'Bangladesh', disciplines:['architecture','construction','materials'], status:'OFFICIAL RESEARCH BODY · PUBLICATION-LEVEL CITATION REQUIRED', url:'https://hbri.gov.bd/', note:'Research guidance is not automatically a statutory code provision.'},
    {id:'FHWA-GEC12', category:'GUIDANCE', authority:'Federal Highway Administration / National Highway Institute', title:'Geotechnical Engineering Circular No. 12 · Driven Pile Foundations', edition:'FHWA-NHI-16-009 / 16-010 / 16-064 · 2016', jurisdiction:'United States · technical guidance', disciplines:['geotechnical','foundation'], status:'OFFICIAL TECHNICAL GUIDANCE · NOT A LOCAL CODE SUBSTITUTE', url:'https://www.fhwa.dot.gov/engineering/geotech/', note:'Use as guidance only when adopted/approved in the project design basis.'},
    {id:'PROJECT-SPECIFIED-OTHER', category:'CODE', authority:'Project authority / user-supplied governing document', title:'Project-specified code / standard reference (user-entered metadata)', edition:'Must be entered with exact edition, amendment and jurisdiction', jurisdiction:'Project-specific', disciplines:['architecture','structural','rcc','steel','geotechnical','mep','fire'], status:'USER-SUPPLIED REFERENCE · DOCUMENT REVIEW REQUIRED', url:'', note:'Use only when the authority has adopted another standard; attach the official document reference and written adoption basis.'},
    {id:'NIST-CMS-UQ-2026', category:'VERIFICATION', authority:'National Institute of Standards and Technology', title:'Methods of Uncertainty Quantification in Computational Modeling and Simulation', edition:'Published 5 October 2026', jurisdiction:'International research reference', disciplines:['verification','simulation'], status:'RESEARCH PUBLICATION METADATA', url:'https://www.nist.gov/publications/methods-uncertainty-quantification-computational-modeling-and-simulation-harmonizing', note:'Supports risk-based VVUQ concepts; it is not a building design code.'}
  ];

  const UNIT_TABLE = {
    m:{dim:'length',factor:1}, mm:{dim:'length',factor:0.001}, cm:{dim:'length',factor:0.01}, km:{dim:'length',factor:1000}, ft:{dim:'length',factor:0.3048}, in:{dim:'length',factor:0.0254},
    m2:{dim:'area',factor:1}, mm2:{dim:'area',factor:1e-6}, cm2:{dim:'area',factor:1e-4}, ft2:{dim:'area',factor:0.09290304}, in2:{dim:'area',factor:0.00064516},
    m3:{dim:'volume',factor:1}, mm3:{dim:'volume',factor:1e-9}, ft3:{dim:'volume',factor:0.028316846592}, in3:{dim:'volume',factor:1.6387064e-5}, L:{dim:'volume',factor:0.001},
    N:{dim:'force',factor:1}, kN:{dim:'force',factor:1000}, MN:{dim:'force',factor:1e6}, lbf:{dim:'force',factor:4.4482216153}, kip:{dim:'force',factor:4448.2216153}, kgf:{dim:'force',factor:9.80665}, tf:{dim:'force',factor:9806.65},
    Pa:{dim:'stress',factor:1}, kPa:{dim:'stress',factor:1000}, MPa:{dim:'stress',factor:1e6}, GPa:{dim:'stress',factor:1e9}, Nmm2:{dim:'stress',factor:1e6}, psi:{dim:'stress',factor:6894.757293}, ksi:{dim:'stress',factor:6894757.293},
    Nm:{dim:'moment',factor:1}, kNm:{dim:'moment',factor:1000}, Nmm:{dim:'moment',factor:0.001}, kipft:{dim:'moment',factor:1355.8179483314}, kipin:{dim:'moment',factor:112.9848290276},
    kg:{dim:'mass',factor:1}, tonne:{dim:'mass',factor:1000}, kgm3:{dim:'density',factor:1}, kgm_3:{dim:'density',factor:1}, kNm3:{dim:'unitWeight',factor:1}, kNm_3:{dim:'unitWeight',factor:1},
    s:{dim:'time',factor:1}, min:{dim:'time',factor:60}, h:{dim:'time',factor:3600}, kWh:{dim:'energy',factor:3.6e6}, J:{dim:'energy',factor:1},
    rad:{dim:'angle',factor:1}, deg:{dim:'angle',factor:Math.PI/180},
    degC:{dim:'temperature',factor:1}, percent:{dim:'ratio',factor:0.01}
  };

  const DOMAIN_REQUIREMENTS = {
    architecture:{label:'Architectural / TABGES',required:[['projectBasis','Project code/jurisdiction basis'],['geometry','Dimensioned building geometry'],['units','Explicit model units'],['levels','Floor levels / storey datums'],['survey','Survey/grid datum']],notes:['Concept massing is not a dimensionally coordinated working drawing.']},
    structural:{label:'Structural',required:[['projectBasis','Adopted structural and load code basis'],['geometry','Validated analytical geometry'],['materials','Traceable material properties'],['loads','Documented load cases and combinations'],['supports','Boundary conditions and support assumptions'],['loadPath','Continuous load path review']],notes:['Full 3D FEM, dynamic analysis and nonlinear checks depend on solver capability and validation status.']},
    rcc:{label:'RCC',required:[['projectBasis','Governing concrete code and edition'],['geometry','Member dimensions and actions'],['materials','Concrete and reinforcement grade/test evidence'],['durability','Exposure, cover and durability basis'],['detailing','Anchorage, lap and detailing inputs']],notes:['A partial member check is not complete RCC design or reinforcement approval.']},
    steel:{label:'Steel',required:[['projectBasis','Governing steel code and edition'],['geometry','Section and member geometry'],['materials','Steel grade and test/source evidence'],['stability','Unbraced lengths and restraint conditions'],['connections','Connection and base restraint assumptions']],notes:['Member checks do not prove system stability or connection adequacy.']},
    geotechnical:{label:'Geotechnical / Foundation',required:[['projectBasis','Applicable geotechnical design basis'],['boreholes','Borehole/CPT/SPT source records'],['strata','Interpreted soil layers with depth datum'],['groundwater','Measured groundwater records'],['labTests','Relevant laboratory tests and report references'],['foundationLoads','Structure-derived foundation actions']],notes:['Regional soil maps and correlations do not replace site-specific investigation.']},
    mep:{label:'MEP',required:[['projectBasis','Applicable discipline standards and authority basis'],['occupancy','Occupancy and usage profile'],['designConditions','Indoor/outdoor design conditions'],['equipment','Equipment schedules and manufacturer data'],['distribution','Coordinated distribution routes and system boundaries']],notes:['Preliminary load estimates are not coordinated construction design.']},
    fire:{label:'Fire protection',required:[['projectBasis','Applicable fire code and local authority basis'],['occupancy','Occupancy/hazard classification'],['waterSupply','Verified water supply and pressure basis'],['layout','Coordinated sprinkler/hydrant layout'],['hydraulicData','Hydraulic calculations and equipment data']],notes:['Fire strategy, hydraulic design and authority approval remain specialist-reviewed.']},
    bim:{label:'BIM / CAD coordination',required:[['sourceModel','Original model/source file and revision'],['schema','Supported IFC/DXF schema/entity coverage'],['units','Model length/area units'],['coordinates','Project base point/shared coordinates/CRS'],['disciplineModels','Required discipline models and exclusions']],notes:['A file inventory or partial mesh is not full BIM validation or complete clash detection.']},
    quantity:{label:'Quantity / BOQ',required:[['modelRevision','Approved model/drawing revision'],['measurementRule','Measurement standard/rule and exclusions'],['materials','Material specification mapping'],['rates','Rate source, location and effective date'],['wasteBasis','Explicit wastage/allowance rules']],notes:['Estimated quantities and generic rates must not be represented as tender-ready BOQ.']},
    construction:{label:'Construction documentation',required:[['approvedDesign','Approved coordinated design revision'],['specifications','Material/workmanship specifications'],['methodStatements','Construction method and sequence basis'],['inspectionPlan','ITP/hold points and test acceptance criteria'],['approvals','Authorized review/approval records']],notes:['Construction release requires authorized professional and statutory approval where applicable.']}
  };

  const DEPENDENCIES = {
    geometry:['architecture','structural','rcc','steel','geotechnical','bim','mep','quantity','drawings'],
    loads:['structural','rcc','steel','geotechnical','quantity','drawings'],
    materials:['structural','rcc','steel','mep','quantity','specifications'],
    geotechnical:['geotechnical','foundation','structural','quantity','drawings'],
    mep:['mep','fire','bim','quantity','drawings'],
    fire:['fire','mep','bim','drawings','approvals'],
    bim:['bim','quantity','drawings','construction'],
    projectBasis:['all-engineering','all-drawings','boq','approvals']
  };

  const CALCULATION_METHODS = [
    {id:'MATH-UNIT-CONVERSION',discipline:'shared',name:'Dimensional unit conversion',basis:'Explicit unit dimension and conversion factor',status:'CORE UTILITY BENCHMARKED',limitation:'Only listed units are supported; temperature offsets and coordinate reference transformations are excluded.'},
    {id:'GEOM-RECT-AREA',discipline:'architecture',name:'Rectangular area',basis:'A = b × h',status:'CORE GEOMETRY SANITY ONLY',limitation:'Does not validate irregular or surveyed parcel geometry.'},
    {id:'GEOM-PRISM-VOLUME',discipline:'architecture',name:'Prismatic volume',basis:'V = A × L',status:'CORE GEOMETRY SANITY ONLY',limitation:'Does not infer hidden geometry or material takeoff rules.'},
    {id:'MECH-AXIAL-STRESS',discipline:'structural',name:'Average axial stress',basis:'σ = N / A',status:'BASIC MECHANICS RELATION',limitation:'Not a member resistance, stability, code capacity or design check.'},
    {id:'STATICS-SUPPORT-REACTIONS',discipline:'structural',name:'Symmetric simply-supported point-load reactions',basis:'ΣF = 0 and ΣM = 0 for the stated idealised load case',status:'ANALYTICAL BENCHMARK CASE',limitation:'Not a general structural solver or real frame analysis.'},
    {id:'STATICS-BEAM-MIDSPAN-MOMENT',discipline:'structural',name:'Simply-supported beam with central point load',basis:'Mmax = P × L / 4 for the idealised case',status:'ANALYTICAL BENCHMARK CASE',limitation:'Only the specific idealised case; no continuity, shear design, serviceability or code resistance.'},
    {id:'MASS-VOLUME-DENSITY',discipline:'materials',name:'Mass from density and volume',basis:'m = ρ × V',status:'GENERIC PHYSICAL RELATION',limitation:'Material density must come from a traceable source or test.'},
    {id:'HYDROSTATIC-PRESSURE',discipline:'geotechnical',name:'Hydrostatic pressure',basis:'u = γw × h',status:'GENERIC PHYSICAL RELATION',limitation:'Requires measured/design groundwater datum and applicable hydraulic boundary assumptions.'},
    {id:'HEAT-TRANSFER-RESISTANCE',discipline:'mep',name:'One-dimensional steady thermal resistance network',basis:'q = ΔT / Rtotal',status:'BASIC BUILDING-PHYSICS RELATION',limitation:'Does not replace dynamic HVAC load, moisture or thermal-bridge analysis.'}
  ];

  const state = {
    mounted:false, dbPromise:null, storageMode:'INITIALIZING', registry:[], knowledgeDomains:[], registryStatus:'LOADING',
    projectBasis:null, lastPreflight:null, lastBenchmarks:null, staleNodes:new Set(), lastError:'',
    auditCount:0, mutationTimer:0, observer:null, sourceSearchResults:[]
  };

  function stableStringify(value) {
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
    return JSON.stringify(value);
  }
  function fingerprint(value) {
    const str = stableStringify(value); let hash = 2166136261;
    for (let i=0;i<str.length;i++){hash^=str.charCodeAt(i);hash=Math.imul(hash,16777619);}
    return 'FNV1A32-' + (hash>>>0).toString(16).padStart(8,'0');
  }
  function getIdb() {
    if (!root?.indexedDB) return Promise.reject(new Error('IndexedDB unavailable'));
    if (state.dbPromise) return state.dbPromise;
    state.dbPromise = new Promise((resolve,reject)=>{
      const req = root.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db=req.result;
        STORES.forEach(name=>{if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:'id'});});
      };
      req.onsuccess=()=>{state.storageMode='INDEXEDDB_LOCAL_ONLY';resolve(req.result);};
      req.onerror=()=>reject(req.error||new Error('IndexedDB open failed'));
      req.onblocked=()=>reject(new Error('IndexedDB upgrade blocked by another tab'));
    }).catch(err=>{state.storageMode='LOCALSTORAGE_FALLBACK';state.lastError=String(err.message||err);throw err;});
    return state.dbPromise;
  }
  function fallbackRead(store) {
    try { return JSON.parse(root.localStorage.getItem(FALLBACK_PREFIX+store)||'[]'); }
    catch (_) { return []; }
  }
  function fallbackWrite(store, rows) {
    if (!root?.localStorage) throw new Error('No local persistence available');
    root.localStorage.setItem(FALLBACK_PREFIX+store, JSON.stringify(rows));
    state.storageMode='LOCALSTORAGE_FALLBACK';
    return true;
  }
  async function putRecord(store, record) {
    const item=Object.assign({updatedAt:isoNow()},record||{});
    try {
      const db=await getIdb();
      await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(item);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('Storage transaction failed'));tx.onabort=()=>reject(tx.error||new Error('Storage transaction aborted'));});
      return {saved:true,mode:'INDEXEDDB_LOCAL_ONLY',record:clone(item)};
    } catch (err) {
      try { const rows=fallbackRead(store);const i=rows.findIndex(x=>x.id===item.id);if(i>=0)rows[i]=item;else rows.unshift(item);fallbackWrite(store,rows);return {saved:true,mode:'LOCALSTORAGE_FALLBACK',record:clone(item),warning:String(err.message||err)}; }
      catch (fallbackError) { return {saved:false,mode:'UNAVAILABLE',error:String(fallbackError.message||fallbackError)}; }
    }
  }
  async function getRecord(store,id) {
    try { const db=await getIdb();return await new Promise((resolve,reject)=>{const req=db.transaction(store,'readonly').objectStore(store).get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);}); }
    catch (_) { return fallbackRead(store).find(x=>x.id===id)||null; }
  }
  async function getAllRecords(store) {
    try { const db=await getIdb();return await new Promise((resolve,reject)=>{const req=db.transaction(store,'readonly').objectStore(store).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);}); }
    catch (_) { return fallbackRead(store); }
  }
  async function deleteRecord(store,id) {
    try { const db=await getIdb();await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});return true; }
    catch (_) { const rows=fallbackRead(store).filter(x=>x.id!==id);fallbackWrite(store,rows);return true; }
  }
  function emit(name,detail) { try { root?.dispatchEvent?.(new root.CustomEvent(name,{detail:clone(detail)})); } catch (_) {} }
  async function logAudit(action,detail,projectId=null) {
    const row={id:uid('UEC-AUDIT'),at:isoNow(),projectId:projectId||state.projectBasis?.projectId||null,actor:'LOCAL_BROWSER_SESSION',action,detail:typeof detail==='string'?detail:JSON.stringify(detail||{})};
    const saved=await putRecord('audit',row);state.auditCount++;emit('terravex:engineering-core-v125-updated',{action,projectId,status:saved.saved?'RECORDED':'NOT_SAVED'});return saved;
  }
  function activeProject() {
    try { return root?.TERRAVEX_APEX_CONSTRUCTION?.getActiveProject?.() || null; } catch (_) { return null; }
  }
  function activeProjectId() {
    const p=activeProject(); if (p?.id) return String(p.id);
    const model=(()=>{try{return root?.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.()||null;}catch(_){return null;}})();
    return model?.projectId || model?.id || '';
  }
  function safeApi(fn) { try { return typeof fn==='function'?fn():null; } catch (e) { return {__error:String(e.message||e)}; } }
  function collectCurrentContext() {
    const pages=['page-engineering','page-engworkspace','page-aecworkbench','page-tabges','page-designhub','page-mepfire','page-bimcoord','page-qs','page-handover'];
    const fields=[];
    pages.forEach(pid=>{
      const page=$(pid); if(!page)return;
      page.querySelectorAll('input[id],select[id],textarea[id]').forEach(el=>{
        if(el.closest('#tvxUniversalEngineeringCoreV125')||el.type==='password'||el.type==='file')return;
        if(el.disabled)return;
        const value=el.type==='checkbox'?!!el.checked:el.type==='radio'&&!el.checked?null:String(el.value??'');
        fields.push({page:pid,id:el.id,name:el.name||'',type:el.type||el.tagName,value});
      });
    });
    const studio=safeApi(()=>root.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.());
    const mansion=safeApi(()=>root.TERRAVEX_MANSION_STUDIO?.getReport?.());
    const geotech=safeApi(()=>root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109?.getData?.());
    const workspace=safeApi(()=>root.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.());
    const v112=safeApi(()=>root.TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112?.getSnapshot?.());
    const accuracy=safeApi(()=>root.TERRAVEX_ENGINEERING_ACCURACY?.getLatestAudit?.());
    const solver=safeApi(()=>root.TERRAVEX_ENGINEERING_SOLVER_CORE?.getState?.());
    const apex=activeProject();
    return {
      capturedAt:isoNow(),projectId:activeProjectId(),projectName:apex?.name||studio?.projectTitle||mansion?.project?.name||'Unspecified project',
      fields, model:studio&&!studio.__error?{shape:studio.shape||null,dimA:studio.dimA??null,dimB:studio.dimB??null,footprint:studio.footprint??null,gfa:studio.gfa??null,floors:studio.floors??null,floorHeight:studio.floorHeight??null,height:studio.height??null,modelRevision:studio.revision||studio.updatedAt||null}:null,
      geotechnical:geotech&&!geotech.__error?{project:geotech.project||null,boreholes:Array.isArray(geotech.boreholes)?geotech.boreholes.length:0,soilLayers:Array.isArray(geotech.soilLayers)?geotech.soilLayers.length:0,sptRecords:Array.isArray(geotech.sptRecords)?geotech.sptRecords.length:0,cptRecords:Array.isArray(geotech.cptRecords)?geotech.cptRecords.length:0,labTests:Array.isArray(geotech.labTests)?geotech.labTests.length:0,groundwaterRecords:Array.isArray(geotech.groundwaterRecords)?geotech.groundwaterRecords.length:(Array.isArray(geotech.waterLevels)?geotech.waterLevels.length:0)}:null,
      workspace:workspace&&!workspace.__error?{project:workspace.project||null,fileCount:Array.isArray(workspace.files)?workspace.files.length:0,files:(workspace.files||[]).map(f=>({name:f.name,revision:f.revision,hash:f.hash,discipline:f.discipline,status:f.status}))}:null,
      v112:v112&&!v112.__error?{integrations:v112.integrations||null,accuracy:v112.accuracy||null,solver:v112.solver||null}:null,
      accuracy:accuracy&&!accuracy.__error?{status:accuracy.overallStatus||null,stale:!!accuracy.stale,rows:(accuracy.rows||[]).length}:null,
      solver:solver&&!solver.__error?{workerReady:!!solver.workerReady,queueLength:solver.queueLength||0,stale:!!solver.stale}:null,
      apex:apex?{id:apex.id,name:apex.name,documentCount:(apex.documents||[]).length}:null
    };
  }
  function fieldMapFromContext(context) { const map={};(context?.fields||[]).forEach(f=>{map[f.id]=f.value;if(f.name)map[f.name]=f.value;});return map; }
  function pathValue(obj,path) { return String(path).split('.').reduce((v,k)=>v==null?undefined:v[k],obj); }
  function validateCoordinateBasis(input={}) {
    const x=input||{},errors=[],warnings=[];
    if(!has(x.horizontalCRS))errors.push('Horizontal CRS / local grid reference is missing.');
    if(!has(x.horizontalDatum))errors.push('Horizontal datum is missing.');
    if(x.hasElevations!==false&&!has(x.verticalDatum))warnings.push('Vertical datum / level datum is not recorded.');
    if(!has(x.projectOrigin))warnings.push('Project base point / origin is not recorded.');
    if(!has(x.axisOrder))warnings.push('Coordinate axis order is not explicitly recorded.');
    return {valid:errors.length===0,status:errors.length?'BLOCKED':warnings.length?'PROVISIONAL':'COORDINATE_METADATA_RECORDED',errors,warnings,transformationPerformed:false,note:'This validates coordinate metadata presence only; no datum transformation, georeferencing or survey certification is performed.'};
  }
  function listCalculationMethods(filter={}) {
    const d=String(filter.discipline||'').toLowerCase(),q=String(filter.query||'').toLowerCase();
    return CALCULATION_METHODS.filter(x=>(!d||x.discipline===d||x.discipline==='shared')&&(!q||[x.id,x.name,x.basis,x.limitation].join(' ').toLowerCase().includes(q))).map(clone);
  }
  function getSolverIntegrationSnapshot() {
    const solver=safeApi(()=>root.TERRAVEX_ENGINEERING_SOLVER_CORE?.getState?.());
    const registry=safeApi(()=>root.TERRAVEX_ENGINEERING_SOLVER_CORE?.getRegistry?.());
    const accuracy=safeApi(()=>root.TERRAVEX_ENGINEERING_ACCURACY?.getStatus?.());
    const benchmarks=safeApi(()=>root.TERRAVEX_ENGINEERING_ACCURACY?.getLatestBenchmarks?.());
    const v112=safeApi(()=>root.TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112?.getStatus?.());
    const geo=safeApi(()=>root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109?.getStatus?.());
    return {solverCoreAvailable:!!(solver&&!solver.__error),workerReady:!!solver?.workerReady,workerError:solver?.workerError||null,registeredSolvers:Array.isArray(registry)?registry.map(x=>({id:x.id,name:x.name,discipline:x.discipline,status:x.status,scope:x.scope})):[],accuracyVerifierAvailable:!!root.TERRAVEX_ENGINEERING_ACCURACY,accuracyStatus:accuracy?.overallStatus||accuracy?.status||'NOT REPORTED',accuracyStale:!!accuracy?.stale,solverBenchmarkStatus:benchmarks?.status||'NOT RUN',v112CoreAvailable:!!(v112&&!v112.__error),v112RegistryStatus:v112?.registryStatus||'UNKNOWN',geotechnicalCoreAvailable:!!root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109,geotechnicalStatus:geo?.kbStatus||'NOT REPORTED',externalSolverConnected:!!solver?.remoteConnected};
  }

  function validateProjectBasis(basis) {
    const b=basis||{};const errors=[],warnings=[];
    if(!has(b.projectId))errors.push('Project ID is required.');
    if(!has(b.jurisdiction))errors.push('Project jurisdiction / authority is required.');
    if(!has(b.primaryCode))errors.push('Governing building code is not selected.');
    if(!has(b.unitSystem))errors.push('Project unit system is not selected.');
    const byId=new Map(state.registry.map(s=>[s.id,s]));
    ['primaryCode','loadCode','concreteCode','steelCode','geotechnicalCode','fireCode','bimStandard','costBasis'].forEach(k=>{
      if(!has(b[k]))return;
      if(!byId.has(b[k]))errors.push('Unknown source registry ID for '+k+': '+b[k]);
    });
    if((b.jurisdiction||'').toLowerCase().includes('bangladesh') && b.primaryCode && b.primaryCode!=='BD-BNBC-2020')warnings.push('Bangladesh jurisdiction selected but BNBC 2020 is not the governing code. Confirm the authority-approved alternative and written basis.');
    const codeFamily=id=>id==='BD-BNBC-2020'?'BNBC':id==='ACI-318-25'||id==='AISC-360-22'||id==='ASCE-7-22'?'US-PUBLISHER':id==='EUROCODE-2G'?'EUROCODE':id==='NFPA-13-2025'||id==='NFPA-20-2025'?'NFPA':'OTHER';
    const selectedCodes=['loadCode','concreteCode','steelCode','geotechnicalCode','fireCode'].map(k=>b[k]).filter(has);
    if(b.primaryCode && selectedCodes.some(id=>codeFamily(id)!==codeFamily(b.primaryCode) && codeFamily(id)!=='OTHER'))warnings.push('Multiple code families are selected. Document hierarchy, complementary role and conflict resolution in the approved design basis; no automatic harmonisation is performed.');
    if(b.primaryCode==='PROJECT-SPECIFIED-OTHER'&&!has(b.otherCodeReference))errors.push('Project-specified code requires its exact document title, edition and adoption reference.');
    if(b.primaryCode==='EUROCODE-2G'&&!has(b.nationalAnnex))errors.push('Eurocode selection requires the applicable National Annex and generation/transition record.');
    if(b.primaryCode==='EUROCODE-2G')warnings.push('Second-generation Eurocodes are in national transition; verify the national publication and project adoption date.');
    if(b.concreteCode==='ACI-318-25'&&b.jurisdiction?.toLowerCase().includes('bangladesh'))warnings.push('ACI 318-25 is not automatically governing in Bangladesh; document its supplementary role and conflict resolution against BNBC.');
    if(b.steelCode==='AISC-360-22'&&b.jurisdiction?.toLowerCase().includes('bangladesh'))warnings.push('AISC 360-22 is not automatically governing in Bangladesh; document its supplementary role and conflict resolution against BNBC.');
    if(!has(b.amendments))warnings.push('No local amendments / authority circulars recorded. Confirm before design.');
    const coord=validateCoordinateBasis(b);warnings.push(...coord.warnings);if(coord.errors.length)warnings.push('Coordinate basis incomplete: '+coord.errors.join(' '));
    if(!has(b.reviewedBy))warnings.push('Project code basis has not been acknowledged by a responsible reviewer.');
    return {valid:errors.length===0,status:errors.length?'BLOCKED':warnings.length?'PROVISIONAL':'BASIS_RECORDED_PENDING_ENGINEERING_REVIEW',errors,warnings};
  }
  async function setProjectBasis(input) {
    if(!state.registry.length) await loadRegistry();
    const b=Object.assign({},input||{});
    b.id=String(b.projectId||'').trim();b.projectId=b.id;b.updatedAt=isoNow();b.revision=Number(b.revision||1);
    const validation=validateProjectBasis(b);b.coordinateValidation=validateCoordinateBasis(b);b.validation=validation;b.status=validation.status;
    if(validation.errors.length)return {saved:false,status:'BLOCKED',validation};
    const saved=await putRecord('projectBasis',b);
    if(saved.saved){state.projectBasis=b;state.staleNodes.add('all-engineering');await logAudit('PROJECT_BASIS_SAVED',{status:b.status,code:b.primaryCode,loadCode:b.loadCode},b.projectId);render();}
    return {saved:saved.saved,status:saved.saved?b.status:'NOT_SAVED',validation,storageMode:saved.mode,error:saved.error||null};
  }
  async function getProjectBasis(projectId=activeProjectId()) {
    if(!has(projectId))return null;
    const b=await getRecord('projectBasis',String(projectId));if(b)state.projectBasis=b;return clone(b);
  }
  async function listProjectBases() { return (await getAllRecords('projectBasis')).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))); }
  function listSources(filter={}) {
    const q=String(filter.query||'').toLowerCase(),category=String(filter.category||'').toUpperCase(),discipline=String(filter.discipline||'').toLowerCase();
    return state.registry.filter(s=>(!category||s.category===category)&&(!discipline||(s.disciplines||[]).some(x=>x.toLowerCase()===discipline))&&(!q||[s.id,s.authority,s.title,s.edition,s.jurisdiction,s.status,s.note].join(' ').toLowerCase().includes(q))).map(clone);
  }
  function convertUnit(value,from,to) {
    const a=UNIT_TABLE[from],b=UNIT_TABLE[to];if(!finite(value)||!a||!b||a.dim!==b.dim)throw new Error('Incompatible or unknown units: '+from+' → '+to);
    if(a.dim==='temperature')throw new Error('Temperature conversion requires an offset-aware conversion and is not provided by this linear unit converter.');
    return Number(value)*a.factor/b.factor;
  }
  function validateNumericRecord(row) {
    const errors=[];if(!has(row?.parameter))errors.push('Parameter name is required.');if(!finite(row?.value))errors.push('A finite numeric value is required.');if(!has(row?.unit)||!UNIT_TABLE[row.unit])errors.push('A supported explicit unit is required.');
    return {valid:errors.length===0,errors};
  }
  async function registerEvidence(input) {
    const x=Object.assign({},input||{});const errors=[];
    if(!has(x.projectId))errors.push('Project ID is required.');if(!has(x.discipline))errors.push('Discipline is required.');if(!has(x.evidenceType))errors.push('Evidence type is required.');if(!has(x.reference))errors.push('Document/test/survey reference is required.');if(!has(x.source))errors.push('Issuing source / laboratory / surveyor is required.');
    if(errors.length)return {saved:false,status:'BLOCKED',errors};
    x.id=x.id||uid('UEC-EVIDENCE');x.registeredAt=isoNow();x.provenance=x.provenance||'USER_REGISTERED_DOCUMENT_METADATA';x.status='EVIDENCE_REFERENCE_RECORDED · FILE CONTENT NOT AUTOMATICALLY VERIFIED';
    const saved=await putRecord('evidence',x);if(saved.saved)await logAudit('EVIDENCE_REFERENCE_REGISTERED',{id:x.id,type:x.evidenceType,reference:x.reference},x.projectId);
    return {saved:saved.saved,record:clone(x),storageMode:saved.mode,error:saved.error||null};
  }
  async function upsertMaterial(input) {
    const x=Object.assign({},input||{});const errors=[];
    if(!has(x.projectId))errors.push('Project ID is required.');if(!has(x.materialType))errors.push('Material type is required.');if(!has(x.grade))errors.push('Material grade/specification is required.');
    const numeric=validateNumericRecord(x);errors.push(...numeric.errors);
    if(!has(x.standardRef)&&!has(x.evidenceRef))errors.push('Add a standard/source reference or a test certificate/evidence reference.');
    if(has(x.standardRef)&&!state.registry.some(s=>s.id===x.standardRef))errors.push('Material source reference is not present in the trusted source registry.');
    if(errors.length)return {saved:false,status:'BLOCKED',errors};
    x.id=x.id||uid('UEC-MAT');x.recordedAt=isoNow();x.provenance=has(x.evidenceRef)?'EVIDENCE_LINKED_PENDING_REVIEW':'USER_ENTERED_SOURCE_REFERENCE_PENDING_REVIEW';x.status='PROVISIONAL · NOT A CERTIFIED PRODUCT/BATCH PROPERTY';
    const saved=await putRecord('materials',x);if(saved.saved)await logAudit('MATERIAL_PROPERTY_REGISTERED',{id:x.id,type:x.materialType,grade:x.grade,parameter:x.parameter,value:x.value,unit:x.unit},x.projectId);
    return {saved:saved.saved,record:clone(x),storageMode:saved.mode,error:saved.error||null};
  }
  async function listMaterials(projectId=activeProjectId()) { const all=await getAllRecords('materials');return all.filter(x=>!projectId||x.projectId===projectId); }
  async function listEvidence(projectId=activeProjectId()) { const all=await getAllRecords('evidence');return all.filter(x=>!projectId||x.projectId===projectId); }

  function validateInputs(domain,payload={}) {
    const spec=DOMAIN_REQUIREMENTS[domain];if(!spec)return {domain,status:'BLOCKED',errors:['Unknown engineering domain.'],warnings:[],missing:[]};
    const p=payload||{},missing=[],errors=[],warnings=[];
    const basis=p.projectBasis||state.projectBasis||null;
    if(!basis||!validateProjectBasis(basis).valid)missing.push('Project code / jurisdiction basis');
    const keyMap={geometry:['geometry','model','buildingGeometry'],units:['units','unitSystem','modelUnits'],levels:['levels','storeys','floorLevels'],survey:['survey','surveyEvidence','gridDatum'],materials:['materials','materialEvidence','materialRecords'],loads:['loads','loadCases','loadCombinations'],supports:['supports','boundaryConditions','restraints'],loadPath:['loadPath','loadPathReviewed'],durability:['durability','exposureClass','coverBasis'],detailing:['detailing','detailingBasis'],boreholes:['boreholes','boreholeRecords'],strata:['strata','soilLayers'],groundwater:['groundwater','groundwaterRecords'],labTests:['labTests','laboratoryTests'],foundationLoads:['foundationLoads','supportReactions'],occupancy:['occupancy','buildingUse'],designConditions:['designConditions','outdoorDesignConditions'],equipment:['equipment','equipmentSchedules'],distribution:['distribution','systemRoutes'],waterSupply:['waterSupply','fireWaterSupply'],layout:['layout','fireLayout'],hydraulicData:['hydraulicData','hydraulicCalculation'],sourceModel:['sourceModel','sourceFile'],schema:['schema','ifcSchema','dxfVersion'],coordinates:['coordinates','crs','sharedCoordinates'],disciplineModels:['disciplineModels','federatedModels'],modelRevision:['modelRevision','approvedRevision'],measurementRule:['measurementRule','measurementStandard'],rates:['rates','rateSource'],wasteBasis:['wasteBasis','wastageBasis'],approvedDesign:['approvedDesign','approvedDesignRevision'],specifications:['specifications','materialSpecifications'],methodStatements:['methodStatements','constructionMethod'],inspectionPlan:['inspectionPlan','itp'],approvals:['approvals','approvalRecords']};
    spec.required.forEach(([key,label])=>{
      if(key==='projectBasis')return;
      const candidates=keyMap[key]||[key];const value=candidates.map(k=>pathValue(p,k)).find(v=>v!==undefined&&v!==null&&v!=='');
      if(value===undefined)missing.push(label);
      else if(typeof value==='number'&&!Number.isFinite(value))errors.push(label+' is not finite.');
      else if(Array.isArray(value)&&value.length===0)missing.push(label);
    });
    const basisCheck=basis?validateProjectBasis(basis):{valid:false,errors:['Project basis missing.'],warnings:[]};
    errors.push(...(basisCheck.errors||[]));warnings.push(...(basisCheck.warnings||[]));warnings.push(...spec.notes);
    const disciplineCodeField={structural:['loadCode','Structural load/action code'],rcc:['concreteCode','Concrete design code'],steel:['steelCode','Steel design code'],geotechnical:['geotechnicalCode','Geotechnical design basis'],fire:['fireCode','Fire protection standard'],bim:['bimStandard','BIM exchange/information standard'],quantity:['costBasis','Project cost basis']};
    const requiredCode=disciplineCodeField[domain];
    if(requiredCode&&basis&&!has(basis[requiredCode[0]]))missing.push(requiredCode[1]+' is not selected in the project design basis.');
    if(domain==='mep'&&basis&&!has(basis.mepCodeReference))warnings.push('Electrical, HVAC and plumbing code references are not configured as separate profiles in this v125 registry; add exact project-adopted discipline references before detailed design.');
    if(p.assumptions && Object.keys(p.assumptions).length)warnings.push('Explicit assumptions are present; confirm their source and sensitivity before use.');
    if(p.provenance && Object.values(p.provenance).some(v=>['ASSUMED','SIMULATED','USER_ENTERED'].includes(String(v).toUpperCase())))warnings.push('One or more inputs are assumed, simulated or user-entered and are not independently evidenced.');
    const status=errors.length?'BLOCKED':missing.length?'PROVISIONAL':warnings.length?'PROVISIONAL':'READY_FOR_ENGINEERING_REVIEW';
    return {domain,label:spec.label,status,valid:errors.length===0,errors,missing,warnings,checkedAt:isoNow(),note:'Preflight readiness is not a design calculation, independent verification or construction approval.'};
  }
  async function preflightCurrentProject(domain='structural') {
    const context=collectCurrentContext();const requestedProjectId=context.projectId||activeProjectId()||$('tvxV125BasisForm')?.elements.namedItem('projectId')?.value||'';const basis=await getProjectBasis(requestedProjectId);
    const geo=context.geotechnical||{};
    const payload={
      projectBasis:basis,units:basis?.unitSystem||null,model:context.model,geometry:context.model,
      levels:context.model?.floors?{count:context.model.floors}:null,
      geotechnical:geo,boreholes:Number(geo.boreholes||0)>0?{count:geo.boreholes}:null,
      strata:Number(geo.soilLayers||0)>0?{count:geo.soilLayers}:null,
      groundwater:Number(geo.groundwaterRecords||0)>0?{count:geo.groundwaterRecords}:null,
      labTests:Number(geo.labTests||0)>0?{count:geo.labTests}:null,
      sourceModel:context.workspace?.files?.length?context.workspace.files:null,
      materials:await listMaterials(requestedProjectId),evidence:await listEvidence(requestedProjectId),
      projectId:requestedProjectId,coordinates:basis?validateCoordinateBasis(basis):null,context
    };
    const result=validateInputs(domain,payload);result.projectId=requestedProjectId||null;state.lastPreflight=result;render();return result;
  }

  function closeEnough(a,b,tol=1e-9) { return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)); }
  function solve2x2(A,b) {
    const det=A[0][0]*A[1][1]-A[0][1]*A[1][0];if(!Number.isFinite(det)||Math.abs(det)<1e-14)throw new Error('Singular matrix');
    return [(b[0]*A[1][1]-A[0][1]*b[1])/det,(A[0][0]*b[1]-b[0]*A[1][0])/det];
  }
  function runCoreBenchmarks() {
    const tests=[];const add=(id,actual,expected,unit='—',tol=1e-9)=>tests.push({id,actual,expected,unit,status:closeEnough(Number(actual),Number(expected),tol)?'PASS':'FAIL',tolerance:tol});
    const run=(id,fn,expected,unit,tol)=>{try{add(id,fn(),expected,unit,tol);}catch(e){tests.push({id,status:'ERROR',error:String(e.message||e)});}};
    run('UNIT-LENGTH-001',()=>convertUnit(1000,'mm','m'),1,'m');
    run('UNIT-FORCE-001',()=>convertUnit(1,'kN','N'),1000,'N');
    run('UNIT-STRESS-001',()=>convertUnit(1,'MPa','kPa'),1000,'kPa');
    run('GEOMETRY-AREA-001',()=>40*30,1200,'m²');
    run('GEOMETRY-VOLUME-001',()=>40*30*3,3600,'m³');
    run('MECHANICS-AXIAL-STRESS-001',()=>100000/10000,10,'MPa');
    run('MECHANICS-REACTION-001',()=>20/2,10,'kN');
    run('MECHANICS-BEAM-MOMENT-001',()=>20*6/4,30,'kN·m');
    run('LINEAR-ALGEBRA-2X2-001',()=>solve2x2([[2,1],[1,3]],[5,6])[0],1.8,'—');
    run('LINEAR-ALGEBRA-2X2-002',()=>solve2x2([[2,1],[1,3]],[5,6])[1],1.4,'—');
    run('EQUILIBRIUM-SUM-FORCE-001',()=>20-(20/2)-(20/2),0,'kN');
    run('EQUILIBRIUM-SUM-MOMENT-001',()=>10*6-20*3,0,'kN·m');
    const passed=tests.filter(t=>t.status==='PASS').length,failed=tests.filter(t=>t.status!=='PASS').length;
    const result={id:uid('UEC-BENCH'),suite:'TERRAVEX CORE NUMERICAL SANITY · NOT FULL SOLVER VALIDATION',version:VERSION,executedAt:isoNow(),passed,failed,total:tests.length,status:failed?'FAIL':'PASS',tests,limitation:'These hand-checkable unit/conversion/equilibrium examples test core utilities only. They do not validate the RCC, steel, 3D FEM, geotechnical, MEP, BIM or fire solvers.'};
    state.lastBenchmarks=result;putRecord('benchmarks',Object.assign({},result,{id:'LATEST-CORE-SANITY'})).then(()=>logAudit('CORE_SANITY_BENCHMARKS_RUN',{passed,failed,total:tests.length}));render();return clone(result);
  }
  function calculateSensitivity(fn,baseInputs,parameter,relativeUncertainty=0.05) {
    if(typeof fn!=='function')throw new Error('A calculation function is required.');
    const base=Number(pathValue(baseInputs,parameter));if(!Number.isFinite(base))throw new Error('Sensitivity parameter is missing or non-numeric.');
    const u=Math.abs(Number(relativeUncertainty));if(!Number.isFinite(u)||u<=0||u>1)throw new Error('Relative uncertainty must be greater than zero and no more than 1.');
    const low=clone(baseInputs),high=clone(baseInputs);const assign=(obj,path,value)=>{const parts=path.split('.');let ref=obj;for(let i=0;i<parts.length-1;i++)ref=ref[parts[i]];ref[parts[parts.length-1]]=value;};
    assign(low,parameter,base*(1-u));assign(high,parameter,base*(1+u));
    const y0=Number(fn(clone(baseInputs))),yl=Number(fn(low)),yh=Number(fn(high));
    if(![y0,yl,yh].every(Number.isFinite))throw new Error('Sensitivity function returned non-finite output.');
    return {parameter,relativeUncertainty:u,base:{input:base,output:y0},lower:{input:base*(1-u),output:yl},upper:{input:base*(1+u),output:yh},outputRange:[Math.min(yl,yh),Math.max(yl,yh)],classification:'LOCAL SCENARIO SENSITIVITY · NOT A PROBABILISTIC RELIABILITY ANALYSIS'};
  }
  async function recordAnalysisRun(input) {
    const x=Object.assign({},input||{});const errors=[];
    if(!has(x.projectId))errors.push('Project ID is required.');if(!has(x.domain))errors.push('Engineering domain is required.');if(!has(x.solverId))errors.push('Solver/engine ID is required.');if(!has(x.inputFingerprint))errors.push('Input fingerprint is required.');
    if(errors.length)return {saved:false,status:'BLOCKED',errors};
    x.id=x.id||uid('UEC-RUN');x.recordedAt=isoNow();const requested=String(x.requestedStatus||'').toUpperCase();x.status=requested==='CHECKED_PENDING_REVIEW'&&has(x.independentCheckRef)&&has(x.reviewedBy)?'CHECKED_PENDING_REVIEW · REVIEWER/EVIDENCE REFERENCE RECORDED':'PROVISIONAL · RUN RECORD ONLY';x.approvalStatus='NOT APPROVED';x.verificationLimit='Reviewer identity and evidence validity are not authenticated by this browser-local registry.';x.sourceSnapshot=clone(x.sourceSnapshot||null);x.assumptions=Array.isArray(x.assumptions)?x.assumptions:[];
    const saved=await putRecord('analysisRuns',x);if(saved.saved)await logAudit('ENGINEERING_ANALYSIS_RUN_RECORDED',{runId:x.id,domain:x.domain,solver:x.solverId,inputFingerprint:x.inputFingerprint},x.projectId);
    return {saved:saved.saved,record:clone(x),storageMode:saved.mode,error:saved.error||null};
  }
  async function listAnalysisRuns(projectId=activeProjectId()) { const all=await getAllRecords('analysisRuns');return all.filter(x=>!projectId||x.projectId===projectId).sort((a,b)=>String(b.recordedAt||'').localeCompare(String(a.recordedAt||''))); }
  function dependencyTargets(changed) { const key=String(changed||'projectBasis');return (DEPENDENCIES[key]||DEPENDENCIES.projectBasis).slice(); }
  async function markStale(changed='projectBasis',reason='Engineering input changed') {
    const nodes=dependencyTargets(changed);nodes.forEach(n=>state.staleNodes.add(n));
    const row={id:'ACTIVE-DEPENDENCIES',changed,reason,nodes:Array.from(state.staleNodes),updatedAt:isoNow(),status:'STALE · RE-RUN REQUIRED'};
    await putRecord('dependencyState',row);await logAudit('DEPENDENT_OUTPUTS_MARKED_STALE',{changed,reason,nodes});render();return clone(row);
  }
  async function getDependencyState() { return await getRecord('dependencyState','ACTIVE-DEPENDENCIES')||{nodes:[],status:'NO STALE FLAGS'}; }
  async function clearStale(nodes=[],verification={}) {
    if(!verification?.analysisRunId||!verification?.independentCheckRef||!verification?.reviewedBy){
      return {cleared:false,status:'BLOCKED',message:'Stale flags can only be cleared against a recorded re-analysis run, an independent-check evidence reference and a reviewer record.'};
    }
    const run=await getRecord('analysisRuns',verification.analysisRunId);
    if(!run||run.projectId!== (verification.projectId||run.projectId)||!run.inputFingerprint||run.status==='PROVISIONAL · RUN RECORD ONLY'){
      return {cleared:false,status:'BLOCKED',message:'The referenced run is missing or remains provisional; stale dependencies remain.'};
    }
    if(!Array.isArray(nodes)||!nodes.length)return {cleared:false,status:'BLOCKED',message:'Name the exact dependency nodes rechecked; blanket stale clearing is not allowed.'};
    nodes.forEach(n=>state.staleNodes.delete(n));
    const row={id:'ACTIVE-DEPENDENCIES',nodes:Array.from(state.staleNodes),updatedAt:isoNow(),status:state.staleNodes.size?'PARTIAL · OTHER OUTPUTS REMAIN STALE':'RECHECK EVIDENCE RECORDED · PROFESSIONAL APPROVAL STILL SEPARATE',lastRecheckRun:verification.analysisRunId,independentCheckRef:verification.independentCheckRef,reviewedBy:verification.reviewedBy};
    await putRecord('dependencyState',row);await logAudit('DEPENDENCY_RECHECK_EVIDENCE_RECORDED',row,verification.projectId||run.projectId);render();return {cleared:true,record:clone(row)};
  }
  async function getAuditLog(projectId=activeProjectId(),limit=100) { const all=await getAllRecords('audit');return all.filter(x=>!projectId||x.projectId===projectId).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))).slice(0,Math.min(500,Math.max(1,Number(limit)||100))); }
  async function exportIntegrityReport() {
    const projectId=activeProjectId()||state.projectBasis?.projectId||'';
    const report={schema:'TERRAVEX-ENGINEERING-INTEGRITY-REPORT-v125',version:VERSION,exportedAt:isoNow(),storage:{mode:state.storageMode,localOnly:true,serverDatabase:false,encryptedCloudSync:false},projectBasis:await getProjectBasis(projectId),sources:listSources(),materials:await listMaterials(projectId),evidence:await listEvidence(projectId),analysisRuns:await listAnalysisRuns(projectId),audit:await getAuditLog(projectId,250),dependencies:await getDependencyState(),coreBenchmarks:state.lastBenchmarks||null,latestPreflight:state.lastPreflight||null,calculationMethods:clone(CALCULATION_METHODS),solverIntegration:getSolverIntegrationSnapshot(),knowledgeDomains:clone(state.knowledgeDomains),limitations:['Source registry holds bibliographic metadata only, not full copyrighted code text.','Project basis selection requires project engineer and authority confirmation.','Material records remain provisional until supporting evidence is reviewed.','Core numerical sanity tests do not validate discipline solvers.','Browser storage is local to this browser/profile; no server sync, account security or encrypted cloud backup is provided.','No engineering output is automatically approved for construction.']};
    return report;
  }
  function download(name,content,type='application/json;charset=utf-8') {
    if(!root?.document||!root.Blob||!root.URL)return false;
    const blob=new root.Blob([content],{type}),url=root.URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=name;root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),5000);return true;
  }
  async function exportReport() { const report=await exportIntegrityReport();download('TERRAVEX-ENGINEERING-INTEGRITY-v125.json',JSON.stringify(report,null,2));return report; }

  function getStatus() {
    const basis=state.projectBasis;
    return {version:VERSION,mounted:state.mounted,registryStatus:state.registryStatus,sourceCount:state.registry.length,knowledgeDomainCount:state.knowledgeDomains.length,storageMode:state.storageMode,localOnly:true,serverDatabase:false,encryptedCloudSync:false,projectBasisStatus:basis?.status||'NOT SET',projectId:basis?.projectId||activeProjectId()||null,staleNodes:Array.from(state.staleNodes),lastPreflight:clone(state.lastPreflight),lastBenchmarks:clone(state.lastBenchmarks),solverIntegration:getSolverIntegrationSnapshot(),lastError:state.lastError};
  }
  function statusMarkup() {
    const st=getStatus(),basisText=st.projectBasisStatus||'NOT SET';
    return `<div class="tvx-v125-status-line"><span class="tvx-v125-dot ${st.registryStatus==='READY'?'ready':'warn'}"></span><b>UNIVERSAL ENGINEERING CORE v125</b><span class="tvx-v125-pill">SOURCES ${st.registryStatus==='READY'?'READY':'LOADING / FALLBACK'} · ${st.sourceCount}</span><span class="tvx-v125-pill">BASIS ${esc(basisText)}</span><span class="tvx-v125-pill">${esc(st.storageMode)}</span></div>`;
  }
  function renderSources() {
    const host=$('tvxV125SourceList');if(!host)return;
    const rows=listSources().slice(0,8);
    host.innerHTML=rows.map(s=>`<article class="tvx-v125-source"><div><b>${esc(s.title)}</b><small>${esc(s.authority)} · ${esc(s.edition)}</small><span>${esc(s.status)}</span></div>${s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Official source ↗</a>`:'<span class="tvx-v125-source-meta">User reference required</span>'}</article>`).join('');
  }
  function render() {
    const host=$('tvxUniversalEngineeringCoreV125');if(!host)return;
    const st=getStatus(),b=state.projectBasis||{};
    const status=host.querySelector('#tvxV125StatusLine');if(status)status.innerHTML=statusMarkup();
    const storage=host.querySelector('#tvxV125StorageNote');if(storage)storage.textContent=st.storageMode==='INDEXEDDB_LOCAL_ONLY'?'IndexedDB local browser storage · no server sync or encrypted cloud backup.':st.storageMode==='LOCALSTORAGE_FALLBACK'?'LocalStorage fallback · small metadata only; storage limits apply.':'Storage initialising…';
    const statusBox=host.querySelector('#tvxV125Readiness');if(statusBox){
      const p=state.lastPreflight;const bench=state.lastBenchmarks;
      statusBox.innerHTML=`<div class="tvx-v125-metric"><small>PROJECT BASIS</small><b>${esc(b.status||'NOT SET')}</b><span>${esc(b.projectId||'No project linked')}</span></div><div class="tvx-v125-metric"><small>CORE SANITY</small><b>${bench?esc(bench.passed+'/'+bench.total+' '+bench.status):'NOT RUN'}</b><span>Not full solver validation</span></div><div class="tvx-v125-metric"><small>LAST PREFLIGHT</small><b>${p?esc(p.status):'NOT RUN'}</b><span>${p?esc(p.label):'Choose a discipline and run preflight'}</span></div><div class="tvx-v125-metric"><small>STALE DEPENDENCIES</small><b>${st.staleNodes.length}</b><span>${esc(st.staleNodes.slice(0,4).join(', ')||'No stale flag recorded')}</span></div>`;
    }
    const pre=$('tvxV125PreflightResult');if(pre&&state.lastPreflight){const p=state.lastPreflight;pre.innerHTML=`<b>${esc(p.label||p.domain)} · ${esc(p.status)}</b><div class="tvx-v125-findings">${(p.errors||[]).map(x=>`<div class="bad">BLOCKER · ${esc(x)}</div>`).join('')}${(p.missing||[]).map(x=>`<div class="warn">MISSING · ${esc(x)}</div>`).join('')}${(p.warnings||[]).map(x=>`<div class="note">NOTE · ${esc(x)}</div>`).join('')}</div><small>${esc(p.note||'')}</small>`;}
    const basisForm=$('tvxV125BasisForm');if(basisForm&&!b.projectId&&!basisForm.dataset.projectPrefilled&&activeProjectId()){const idField=basisForm.elements.namedItem('projectId');if(idField)idField.value=activeProjectId();basisForm.dataset.projectPrefilled='true';}if(basisForm&&b.projectId&&!basisForm.dataset.loaded){['projectId','jurisdiction','primaryCode','loadCode','concreteCode','steelCode','geotechnicalCode','fireCode','bimStandard','costBasis','unitSystem','otherCodeReference','nationalAnnex','amendments','reviewedBy','horizontalCRS','horizontalDatum','verticalDatum','projectOrigin','axisOrder'].forEach(k=>{const el=basisForm.elements.namedItem(k);if(el&&b[k]!=null)el.value=b[k];});basisForm.dataset.loaded='true';}
    const search=$('tvxV125SourceSearch');if(search&&!host.dataset.searchBound){search.addEventListener('input',()=>{const results=listSources({query:search.value});const target=$('tvxV125SourceSearchResults');if(target)target.innerHTML=results.slice(0,20).map(s=>`<div class="tvx-v125-source"><div><b>${esc(s.title)}</b><small>${esc(s.authority)} · ${esc(s.edition)}</small></div>${s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>`:'<span class="tvx-v125-source-meta">User reference required</span>'}</div>`).join('')||'<small>No source metadata match.</small>';});host.dataset.searchBound='true';}
    renderSources();
    const methods=$('tvxV125MethodList');if(methods)methods.innerHTML=listCalculationMethods().map(m=>`<article class="tvx-v125-method"><b>${esc(m.name)}</b><small>${esc(m.discipline.toUpperCase())} · ${esc(m.id)}</small><span>${esc(m.basis)}</span><em>${esc(m.limitation)}</em></article>`).join('');
    const solver=$('tvxV125SolverStatus');if(solver){const x=getSolverIntegrationSnapshot();solver.innerHTML=`<div><b>Existing solver core:</b> ${esc(x.solverCoreAvailable?'AVAILABLE':'NOT DETECTED')} · Worker ${esc(x.workerReady?'READY':'NOT READY')} · External service ${esc(x.externalSolverConnected?'CONNECTED':'NOT CONNECTED')}</div><div><b>Accuracy verifier:</b> ${esc(x.accuracyStatus)} · stale=${x.accuracyStale?'YES':'NO'} · benchmarks ${esc(x.solverBenchmarkStatus)}</div><div><b>v112 knowledge core:</b> ${esc(x.v112CoreAvailable?'AVAILABLE':'NOT DETECTED')} / registry ${esc(x.v112RegistryStatus)} · <b>Geotechnical core:</b> ${esc(x.geotechnicalCoreAvailable?x.geotechnicalStatus:'NOT DETECTED')}</div><small>Presence/status integration only. Existing solver models are not independently proven by this display.</small>`;}
  }
  async function loadRegistry() {
    try {
      let data=null;
      if(root?.fetch&&root.document?.baseURI){const res=await root.fetch(new URL(REGISTRY_FILE,root.document.baseURI).href,{cache:'no-cache'});if(res.ok)data=await res.json();}
      if(data&&data.schemaVersion==='terravex-engineering-source-registry.v125'&&Array.isArray(data.sources))state.registry=data.sources.slice();
      else {state.registry=FALLBACK_SOURCES.slice();state.registryStatus='EMBEDDED_FALLBACK';}
      if(state.registryStatus!=='EMBEDDED_FALLBACK')state.registryStatus='READY';
      // Merge the existing v112 knowledge registry rather than replacing or duplicating it.
      try {
        if(root?.fetch&&root.document?.baseURI){
          const legacyResponse=await root.fetch(new URL('engineering-knowledge-registry-v112.json',root.document.baseURI).href,{cache:'no-cache'});
          if(legacyResponse.ok){const legacy=await legacyResponse.json();if(Array.isArray(legacy.domains))state.knowledgeDomains=legacy.domains;
            const seen=new Set(state.registry.map(x=>x.id));(legacy.references||[]).forEach(r=>{if(!seen.has(r.id)){state.registry.push({id:r.id,category:'REFERENCE',authority:r.authority,title:r.title,edition:r.edition,jurisdiction:'See source / project adoption',disciplines:r.topics||[],status:r.status,url:r.url,note:r.notes||r.scope||'Existing v112 source metadata'});seen.add(r.id);}});
          }
        }
      } catch (_) { /* v125 registry remains available if legacy registry fetch fails. */ }
      for(const source of state.registry)await putRecord('sourceRegistry',Object.assign({id:source.id},source));
    } catch (e) { state.registry=FALLBACK_SOURCES.slice();state.registryStatus='EMBEDDED_FALLBACK';state.lastError=String(e.message||e); }
    if(!state.registry.length)state.registryStatus='UNAVAILABLE';
    render();
  }
  function classifyChange(target) {
    const id=((target?.id||'')+' '+(target?.name||'')+' '+(target?.closest?.('[data-discipline]')?.dataset?.discipline||'')).toLowerCase();
    if(/soil|spt|cpt|bore|groundwater|pile|foundation|geotech/.test(id))return 'geotechnical';
    if(/rebar|reinforcement|concrete|steel|beam|column|slab|load|seismic|wind|support|member|structural|rcc/.test(id))return 'loads';
    if(/mep|hvac|duct|pipe|electrical|fire|sprinkler|pump/.test(id))return 'mep';
    if(/bim|ifc|dxf|cad|coordinate|crs|model/.test(id))return 'bim';
    if(/material|grade|strength|density|modulus/.test(id))return 'materials';
    if(/code|edition|jurisdiction|annex|basis/.test(id))return 'projectBasis';
    return 'geometry';
  }
  async function refreshProjectContext(detail={}) {
    const requested=String(detail?.projectId||detail?.project?.id||detail?.id||activeProjectId()||'').trim();
    state.projectBasis=requested?await getRecord('projectBasis',requested):null;
    const form=$('tvxV125BasisForm');
    if(form){
      const names=['projectId','jurisdiction','primaryCode','loadCode','concreteCode','steelCode','geotechnicalCode','fireCode','bimStandard','costBasis','unitSystem','otherCodeReference','nationalAnnex','amendments','reviewedBy','horizontalCRS','horizontalDatum','verticalDatum','projectOrigin','axisOrder'];
      names.forEach(name=>{const field=form.elements.namedItem(name);if(field)field.value='';});
      if(state.projectBasis)names.forEach(name=>{const field=form.elements.namedItem(name);if(field&&state.projectBasis[name]!=null)field.value=state.projectBasis[name];});
      else if(requested){const field=form.elements.namedItem('projectId');if(field)field.value=requested;}
      form.dataset.loaded='true';form.dataset.projectPrefilled='true';
    }
    if(state.lastPreflight && state.lastPreflight.projectId!==requested)state.lastPreflight=null;
    await markStale('projectBasis','Active project context changed'+(requested?' to '+requested:'; no active project')+'.');
    return {projectId:requested||null,projectBasis:clone(state.projectBasis),status:state.projectBasis?.status||'PROJECT BASIS NOT SET'};
  }

  function bindEvents(env) {
    const handler=e=>{
      if(e.target?.closest?.('#tvxUniversalEngineeringCoreV125'))return;
      const page=e.target?.closest?.('#page-engineering,#page-engworkspace,#page-aecworkbench,#page-tabges,#page-designhub,#page-mepfire,#page-bimcoord,#page-qs,#page-handover');
      if(!page)return;
      clearTimeout(state.mutationTimer);state.mutationTimer=env.setTimeout(()=>{markStale(classifyChange(e.target),'Input changed in '+page.id).catch(()=>{});},300);
    };
    ['input','change'].forEach(type=>env.document.addEventListener(type,handler,true));
    const analysisButtons={engCalculate:'architecture',engRunScenario:'architecture',tvxArchAnalyze:'architecture',tvxMansionCommandRun:'architecture',tvxMansionVerticalAnalyze:'architecture',tvxRoofAnalyze:'structural',tvxFacadeAnalyze:'architecture',tvxEngCalculate:'structural',tvxMansionFrameRun:'structural',tvxSolverRunEligible:'structural',tvxSolverRunKernel:'structural',tvxFoundationAnalyze:'geotechnical',tvxPileAdvisorRun:'geotechnical',tvxBbsAnalyze:'quantity',tvxEpwRunAudit:'construction',tvxCadAuditRun:'bim'};
    env.document.addEventListener('click',e=>{
      if(e.target?.closest?.('#tvxUniversalEngineeringCoreV125'))return;
      const button=e.target?.closest?.('button[id]');if(!button||!analysisButtons[button.id])return;
      const domain=analysisButtons[button.id];
      env.setTimeout(()=>preflightCurrentProject(domain).then(r=>{if(r.status==='BLOCKED'||r.status==='PROVISIONAL')alertStatus('Background preflight '+r.status+' for '+r.label+' · '+r.missing.length+' missing input item(s). Existing module calculation was not intercepted.', 'warning');}).catch(err=>{state.lastError=String(err.message||err);render();}),0);
    },true);
    env.document.addEventListener('submit',e=>{
      const form=e.target?.closest?.('form[data-apex-form],[data-apex-engineering-inputs]');if(!form||form.closest('#tvxUniversalEngineeringCoreV125'))return;
      const ws=form.dataset.ws||'';const domain=ws==='mep'?'mep':ws==='bim'?'bim':ws==='qa'||ws==='site'?'construction':'structural';
      env.setTimeout(()=>preflightCurrentProject(domain).catch(err=>{state.lastError=String(err.message||err);render();}),0);
    },true);
    env.addEventListener('terravex:project-context-changed',e=>refreshProjectContext(e?.detail||{}).catch(err=>{state.lastError=String(err.message||err);render();}));
    ['tvx:engineering-workspace-updated','tvx:site-assessment-updated','tvx:engineering-verification-updated','tvx:component-schedule-updated','terravex:design-catalog-selected','terravex:engineering-model-updated','terravex:engineering-analysis-completed'].forEach(name=>env.addEventListener(name,()=>markStale('projectBasis',name+' event received').catch(()=>{})));
    env.addEventListener('online',()=>render());env.addEventListener('offline',()=>render());
  }
  function mount(env=root) {
    if(state.mounted||!env?.document)return false;
    const page=env.document.getElementById('page-engineering');if(!page)return false;
    state.mounted=true;
    const section=env.document.createElement('section');section.id='tvxUniversalEngineeringCoreV125';section.className='tvx-v125-core';section.setAttribute('aria-label','Universal Engineering Input, Intelligence and Verification Core');
    section.innerHTML=`<div class="tvx-v125-head"><div><div class="tvx-v125-eyebrow">SHARED BACKGROUND SERVICE / ALL ENGINEERING WORKSPACES</div><h3>UNIVERSAL ENGINEERING INPUT, INTELLIGENCE &amp; VERIFICATION CORE</h3><p>Project code basis, trusted source metadata, material evidence, input preflight, solver sanity checks and dependent-output freshness.</p></div><span class="tvx-v125-version">v125</span></div>
      <div id="tvxV125StatusLine"></div><div class="tvx-v125-readiness" id="tvxV125Readiness"></div><div id="tvxV125ActionStatus" class="tvx-v125-action-status" aria-live="polite"></div>
      <details class="tvx-v125-details"><summary>01 / PROJECT DESIGN BASIS &amp; CODE PROFILE</summary><form id="tvxV125BasisForm" class="tvx-v125-form">
        <label>Project ID<input name="projectId" required maxlength="100" placeholder="Select/register a project ID"></label>
        <label>Jurisdiction / authority<select name="jurisdiction" required><option value="">Select jurisdiction</option><option>Bangladesh</option><option>United States</option><option>European Union / EEA member state</option><option>Other / project-specific authority</option></select></label>
        <label>Governing building code<select name="primaryCode" required><option value="">Select governing code</option><option value="BD-BNBC-2020">BNBC 2020 · Bangladesh</option><option value="EUROCODE-2G">Second-generation Eurocodes · adoption transition</option><option value="PROJECT-SPECIFIED-OTHER">Other authority-adopted code · attach exact reference</option></select></label>
        <label>Loads / actions standard<select name="loadCode"><option value="">Not selected</option><option value="BD-BNBC-2020">BNBC 2020</option><option value="ASCE-7-22">ASCE/SEI 7-22</option><option value="EUROCODE-2G">Eurocode EN 1991 family · annex required</option></select></label>
        <label>Concrete design standard<select name="concreteCode"><option value="">Not selected</option><option value="BD-BNBC-2020">BNBC 2020 provisions</option><option value="ACI-318-25">ACI CODE-318-25 · adoption required</option><option value="EUROCODE-2G">Eurocode EN 1992 family</option></select></label>
        <label>Steel design standard<select name="steelCode"><option value="">Not selected</option><option value="BD-BNBC-2020">BNBC 2020 provisions</option><option value="AISC-360-22">AISC 360-22 + applicable errata</option><option value="EUROCODE-2G">Eurocode EN 1993 family</option></select></label>
        <label>Geotechnical basis<select name="geotechnicalCode"><option value="">Not selected</option><option value="BD-BNBC-2020">BNBC 2020</option><option value="EUROCODE-2G">Eurocode EN 1997 family</option><option value="FHWA-GEC12">FHWA GEC guidance · not a local code</option></select></label>
        <label>Fire protection standard<select name="fireCode"><option value="">Not selected</option><option value="BD-BNBC-2020">BNBC 2020 / local fire authority basis</option><option value="NFPA-13-2025">NFPA 13-2025</option><option value="NFPA-20-2025">NFPA 20-2025</option></select></label>
        <label>BIM exchange standard<select name="bimStandard"><option value="">Not selected</option><option value="IFC-4.3.2.0">IFC 4.3.2.0 / ISO 16739-1:2024</option><option value="ISO-19650-1-2018">ISO 19650 information management metadata</option></select></label>
        <label>Cost basis<select name="costBasis"><option value="">Not selected</option><option value="PWD-SOR-2022-R2">Bangladesh PWD SoR 2022 · 2nd Revised · effective 22 Jan 2026</option></select></label>
        <label>Project units<select name="unitSystem" required><option value="SI">SI / metric</option><option value="US_CUSTOMARY">US customary</option></select></label>
        <label>Other adopted code reference<input name="otherCodeReference" maxlength="200" placeholder="Required for project-specified code"></label><label>National Annex / local authority reference<input name="nationalAnnex" maxlength="160" placeholder="Required for relevant Eurocode projects"></label><label>Horizontal CRS / local grid<input name="horizontalCRS" maxlength="120" placeholder="e.g. EPSG code / approved local grid"></label><label>Horizontal datum<input name="horizontalDatum" maxlength="100" placeholder="e.g. WGS84 / national datum"></label><label>Vertical datum / level datum<input name="verticalDatum" maxlength="100" placeholder="e.g. project benchmark / MSL datum"></label><label>Project origin / base point<input name="projectOrigin" maxlength="140" placeholder="Easting, northing, elevation / grid origin"></label><label>Coordinate axis order<input name="axisOrder" maxlength="80" placeholder="e.g. E,N,Z · units as recorded"></label>
        <label>Amendments / circulars / project specification<input name="amendments" maxlength="240" placeholder="List verified amendment references"></label>
        <label>Basis reviewed / acknowledged by<input name="reviewedBy" maxlength="100" placeholder="Name / role (not credential verification)"></label>
        <div class="tvx-v125-form-actions"><button class="tvx-v125-button primary" type="submit">SAVE PROJECT BASIS</button><button class="tvx-v125-button" type="button" data-v125-action="active-project">USE ACTIVE PROJECT ID</button></div>
        <p class="tvx-v125-note">Selecting a standard does not verify legal adoption or code compliance. Do not combine provisions from different code families without a documented, coherent, authority-accepted design basis. The reviewer field records an acknowledgement only; it does not authenticate professional credentials.</p>
      </form></details>
      <details class="tvx-v125-details"><summary>02 / ENGINEERING SOURCE REGISTRY &amp; MATERIAL EVIDENCE</summary><div class="tvx-v125-source-tools"><input id="tvxV125SourceSearch" type="search" placeholder="Search code, publisher, discipline or data source"><div id="tvxV125SourceSearchResults"></div></div><div id="tvxV125SourceList" class="tvx-v125-source-list"></div>
        <form id="tvxV125MaterialForm" class="tvx-v125-form compact"><label>Material type<select name="materialType"><option value="concrete">Concrete</option><option value="reinforcement">Reinforcing steel</option><option value="structural-steel">Structural steel</option><option value="masonry">Masonry</option><option value="aggregate">Aggregate</option><option value="soil">Soil / ground parameter</option><option value="pipe">Pipe / MEP material</option><option value="other">Other</option></select></label><label>Grade / specification<input name="grade" required placeholder="Exact grade or product specification"></label><label>Property / parameter<input name="parameter" required placeholder="e.g. f'c, fy, density, phi"></label><label>Value<input name="value" type="number" step="any" required></label><label>Unit<select name="unit" required>${Object.keys(UNIT_TABLE).map(u=>`<option value="${u}">${u}</option>`).join('')}</select></label><label>Source Registry ID<input name="standardRef" placeholder="e.g. BD-BNBC-2020 / BSTI-MATERIALS"></label><label>Test certificate / evidence reference<input name="evidenceRef" placeholder="Lab report / batch certificate / document ID"></label><div class="tvx-v125-form-actions"><button class="tvx-v125-button" type="submit">REGISTER MATERIAL PROPERTY</button></div><p class="tvx-v125-note">Material properties are recorded as provisional until the exact source, test method, batch, report and reviewer are checked. Generic catalog values are not treated as supplied-product evidence.</p></form>
        <form id="tvxV125EvidenceForm" class="tvx-v125-form compact"><label>Evidence discipline<select name="discipline"><option>Architecture</option><option>Structural</option><option>RCC</option><option>Steel</option><option>Geotechnical</option><option>MEP</option><option>Fire</option><option>BIM / CAD</option><option>Survey</option><option>Construction QA</option></select></label><label>Evidence type<select name="evidenceType"><option>Material test certificate</option><option>Concrete laboratory report</option><option>Rebar mill certificate</option><option>Borehole / SPT / CPT report</option><option>Topographic survey</option><option>Approved drawing</option><option>Manufacturer datasheet</option><option>Load schedule</option><option>Authority approval</option><option>Other</option></select></label><label>Document / test reference<input name="reference" required placeholder="Report number / filename / document ID"></label><label>Issuing source / laboratory / surveyor<input name="source" required placeholder="Organization and responsible issuer"></label><label>Document revision<input name="revision" placeholder="Revision / issue number"></label><label>Issue / test date<input name="sourceDate" type="date"></label><div class="tvx-v125-form-actions"><button class="tvx-v125-button" type="submit">REGISTER EVIDENCE METADATA</button></div><p class="tvx-v125-note">This registers a traceable reference only; it does not upload, parse, authenticate or validate the underlying document. Link the original file through the Design Intake / Project Workspace.</p></form>
      </details>
      <details class="tvx-v125-details"><summary>03 / CALCULATION METHOD REGISTRY &amp; EXISTING SOLVER STATUS</summary><div class="tvx-v125-source-tools"><p class="tvx-v125-note">This registry lists general physical/analytical methods and their limits. It does not embed code-protected design equations or upgrade the underlying solver implementation.</p><div id="tvxV125MethodList" class="tvx-v125-method-list"></div><div id="tvxV125SolverStatus" class="tvx-v125-solver-status"></div></div></details>
      <details class="tvx-v125-details"><summary>04 / DISCIPLINE PREFLIGHT &amp; ENGINEERING SANITY TESTS</summary><div class="tvx-v125-tools"><label>Discipline<select id="tvxV125Domain"><option value="structural">Structural</option><option value="architecture">Architecture / TABGES</option><option value="rcc">RCC</option><option value="steel">Steel</option><option value="geotechnical">Geotechnical / Foundation</option><option value="mep">MEP</option><option value="fire">Fire Protection</option><option value="bim">BIM / CAD</option><option value="quantity">Quantity / BOQ</option><option value="construction">Construction documentation</option></select></label><button class="tvx-v125-button primary" type="button" data-v125-action="preflight">RUN INPUT PREFLIGHT</button><button class="tvx-v125-button" type="button" data-v125-action="benchmarks">RUN CORE SANITY TESTS</button><button class="tvx-v125-button" type="button" data-v125-action="report">EXPORT INTEGRITY REPORT</button></div><div id="tvxV125PreflightResult" class="tvx-v125-preflight"><small>No preflight run yet. Core sanity tests are separate from full solver validation.</small></div></details>
      <div id="tvxV125StorageNote" class="tvx-v125-storage">Browser-local storage initialising…</div>`;
    const anchor=$('tvxSolverMini');if(anchor?.parentElement)anchor.insertAdjacentElement('afterend',section);else page.insertBefore(section,page.firstChild);
    bindEvents(env);
    section.addEventListener('submit',e=>{
      if(e.target?.id==='tvxV125BasisForm'){e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());setProjectBasis(data).then(r=>{const msg=r.saved?(r.status+' · '+r.validation.warnings.length+' warning(s)'):'NOT SAVED · '+r.validation.errors.join(' ');alertStatus(msg,r.saved?'success':'warning');});}
      if(e.target?.id==='tvxV125MaterialForm'){e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());data.projectId=data.projectId||activeProjectId()||$('tvxV125BasisForm')?.elements.namedItem('projectId')?.value||'';upsertMaterial(data).then(r=>alertStatus(r.saved?'Material record saved as PROVISIONAL.':r.errors.join(' '),r.saved?'success':'warning'));}
      if(e.target?.id==='tvxV125EvidenceForm'){e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());data.projectId=activeProjectId()||$('tvxV125BasisForm')?.elements.namedItem('projectId')?.value||'';registerEvidence(data).then(r=>alertStatus(r.saved?'Evidence metadata registered; source file content remains unverified.':r.errors.join(' '),r.saved?'success':'warning'));}
    });
    section.addEventListener('click',e=>{
      const btn=e.target.closest('[data-v125-action]');if(!btn)return;
      const action=btn.dataset.v125Action;
      if(action==='active-project'){const p=activeProject();const field=$('tvxV125BasisForm')?.elements.namedItem('projectId');if(field&&p?.id)field.value=p.id;else alertStatus('No active Project Management project is available. Register/select a project first or enter its Project ID.', 'warning');}
      if(action==='preflight'){preflightCurrentProject($('tvxV125Domain')?.value||'structural').then(r=>alertStatus('Preflight: '+r.status+' · missing '+r.missing.length+' · warnings '+r.warnings.length,r.status==='BLOCKED'?'warning':'success'));}
      if(action==='benchmarks'){const r=runCoreBenchmarks();alertStatus('Core sanity tests: '+r.passed+'/'+r.total+' · '+r.status+' (not full solver validation)',r.status==='PASS'?'success':'warning');}
      if(action==='report')exportReport().then(()=>alertStatus('Integrity report generated.','success'));
    });
    init().then(()=>{render();});
    return true;
  }
  function alertStatus(message,kind='info') {
    const host=$('tvxV125ActionStatus')||$('tvxV125PreflightResult');if(host){host.className='tvx-v125-action-status tvx-v125-action-message '+kind;host.textContent=message;}
  }
  async function init() {
    state.storageMode=root?.indexedDB?'INDEXEDDB_LOCAL_ONLY':'LOCALSTORAGE_FALLBACK';
    await loadRegistry();
    const id=activeProjectId();if(id)state.projectBasis=await getProjectBasis(id);
    state.auditCount=(await getAllRecords('audit')).length;
    const dep=await getDependencyState();(dep.nodes||[]).forEach(n=>state.staleNodes.add(n));
    const bench=await getRecord('benchmarks','LATEST-CORE-SANITY');if(bench)state.lastBenchmarks=bench;
    if(!state.lastBenchmarks)state.lastBenchmarks=null;
    return getStatus();
  }

  return {
    version:VERSION,mount,getStatus,loadRegistry,init,refreshProjectContext,getBuiltInSources:()=>clone(FALLBACK_SOURCES),getDomainRequirements:()=>clone(DOMAIN_REQUIREMENTS),getDependencyGraph:()=>clone(DEPENDENCIES),getKnowledgeDomains:()=>clone(state.knowledgeDomains),collectCurrentContext,validateProjectBasis,setProjectBasis,getProjectBasis,listProjectBases,
    listSources,listCalculationMethods,getSolverIntegrationSnapshot,validateCoordinateBasis,convertUnit,validateInputs,preflightCurrentProject,registerEvidence,upsertMaterial,listMaterials,listEvidence,
    runCoreBenchmarks,calculateSensitivity,recordAnalysisRun,listAnalysisRuns,markStale,getDependencyState,clearStale,
    getAuditLog,exportIntegrityReport,exportReport,fingerprint,activeProjectId
  };
});
