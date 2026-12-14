/* TERRAVEX GEKDIS v200.0.0
 * Additive global engineering knowledge + design-rule traceability layer.
 * It does not reproduce copyrighted books, invent code clauses, or replace existing solvers.
 * It generates a source-aware drawing-requirement register DXF and matching reports.
 */
(function (root, factory) {
  const api = factory(root);
  if (root) root.TERRAVEX_GEKDIS_V200 = api;
  if (root && root.document) api.mount(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  const VERSION = '200.0.0';
  const HOST_ID = 'tvxGekdisV200';
  const CONFIG_KEY = 'terravex.gekdis.config.v200';
  const PACK_KEY = 'terravex.gekdis.rulepacks.v200';
  const $ = id => root?.document?.getElementById(id) || null;
  const clone = value => { try { return value == null ? null : JSON.parse(JSON.stringify(value)); } catch (_) { return null; } };
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ascii = value => String(value == null ? '' : value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/[×]/g, 'x').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7E]/g, ' ').replace(/[\\{}<>\[\]`]/g, ' ').replace(/\s+/g, ' ').trim();
  const nowIso = () => new Date().toISOString();
  const DEFAULT_CATALOG = root?.TERRAVEX_GEKDIS_REGISTRY_V200 || null;
  const catalog = DEFAULT_CATALOG || { schema:'terravex.global-engineering-knowledge-registry.v200', version:VERSION, jurisdictions:[], codeProfiles:[], sources:[], builtinRulePack:{id:'TVX-GENERIC-DRAWING-QA-BASELINE-v200'} };

  const BUILTIN_RULES = [
    {id:'GEN-DWG-001',discipline:'general',title:'Drawing identity / title / revision trace',description:'A drawing should carry a traceable sheet identity, project identity and current revision metadata.',evidence:'DXF drawing text and title/sheet metadata candidate',check:'title',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Add a controlled title block and revision record from the project document-control source.'},
    {id:'GEN-DWG-002',discipline:'general',title:'Drawing units and scale disclosure',description:'The package should disclose drawing units and the intended plotted scale where relevant.',evidence:'DXF INSUNITS plus units/scale annotation candidate',check:'units',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Confirm units, scale and plotting setup in the target CAD application.'},
    {id:'GEN-DWG-003',discipline:'general',title:'Layer organization and entity inventory',description:'Drawing geometry and annotations should be organized into understandable layers.',evidence:'DXF declared/used layers and entity inventory',check:'layers',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Review layer names, line types, colors, states and discipline separation.'},
    {id:'GEN-DWG-004',discipline:'general',title:'Dimensions and annotation coverage',description:'Relevant dimensions and explanatory annotations should be present where the drawing scope requires them.',evidence:'Native DIMENSION and TEXT/MTEXT entity counts',check:'dimensions',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Verify critical dimensions and notes against approved design geometry; graphic text alone is not associative dimensioning.'},
    {id:'ARCH-001',discipline:'architecture',title:'Floor plan and architectural geometry sheet',description:'A source-derived floor-plan drawing is present in the output package.',evidence:'Floor-plan DXF artifact',check:'artifact:floorplan',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide current architectural plan geometry tied to the active model revision.'},
    {id:'ARCH-002',discipline:'architecture',title:'Room / space labels and area schedule',description:'Room and space identifiers/schedules should be traceable to the current architectural model.',evidence:'Room schedule or room-labelled source drawing candidate',check:'rooms',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide the current room programme and source-derived room geometry; do not infer room coordinates from area-only schedules.'},
    {id:'ARCH-003',discipline:'architecture',title:'Door and window opening / schedule detail',description:'Opening locations, tags and schedules should be linked to approved geometry.',evidence:'Door/window drawing or schedule artifact',check:'openings',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide opening coordinates, tags, dimensions and schedule from the architectural model.'},
    {id:'ARCH-004',discipline:'architecture',title:'Elevations and sections',description:'Relevant elevation and section drawings should be present for the issued design scope.',evidence:'Elevation / section DXF artifacts',check:'sections',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Generate source-derived elevation and section geometry with levels and section references.'},
    {id:'ARCH-005',discipline:'architecture',title:'Stair, lift and vertical-circulation details',description:'Stair / lift plan and section records should be available when these elements occur in the project.',evidence:'Stair / lift detail artifacts',check:'stairlift',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide verified stair/lift geometry, levels and equipment schedule; dimensional compliance requires the selected code rule pack.'},
    {id:'ARCH-006',discipline:'architecture',title:'Accessibility and life-safety design evidence',description:'Accessibility and life-safety source checks should be recorded for the applicable building use.',evidence:'Life-safety / accessibility review record',check:'lifesafety',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide the governing occupancy, egress, accessibility and authority-specific design review. This generic checklist does not calculate compliance.'},
    {id:'SITE-001',discipline:'site_civil',title:'Survey boundary, north, datum and control evidence',description:'Site drawings should identify source survey/control evidence rather than treating local XY as legal survey control.',evidence:'Site set-out DXF and survey evidence register',check:'site',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide signed survey boundary, CRS, datum, benchmarks and control-point evidence.'},
    {id:'SITE-002',discipline:'site_civil',title:'Levels, drainage and external works evidence',description:'Site level and drainage documentation should be linked to site survey and civil design inputs.',evidence:'Levels / drainage drawing or source schedule',check:'drainage',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide spot levels, grading, catchment assumptions and a verified drainage calculation/provider.'},
    {id:'STR-001',discipline:'structural',title:'Structural framing layout and member identification',description:'Structural plans should identify grid/axes and members using a consistent schedule.',evidence:'Structural/frame DXF and member schedule candidates',check:'framing',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide source-linked structural geometry, member IDs, grid/axis data and schedules.'},
    {id:'STR-002',discipline:'structural',title:'Structural design basis and load trace',description:'Loads, combinations, analysis assumptions and governing design basis should be traceable.',evidence:'Design-basis, load-combination and analysis snapshots',check:'loads',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide the authority-approved design basis and current load/combination analysis. Do not treat a drawing presence check as structural verification.'},
    {id:'STR-003',discipline:'structural',title:'Member forces, drift and analysis result schedule',description:'Relevant structural response schedules should be tied to the same model and analysis revision.',evidence:'Structural response snapshot and result schedules',check:'response',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Run an eligible structural solver, verify model/response identity, equilibrium and governing combinations.'},
    {id:'STR-004',discipline:'structural',title:'RCC / steel member detail and connections',description:'Member, connection and reinforcement details should be generated only from a verified discipline design provider.',evidence:'RCC / steel design snapshots and source CAD detail',check:'memberdetails',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Connect verified RCC/steel design and connection/detail providers. Existing partial checks must not be promoted to full code design.'},
    {id:'STR-005',discipline:'structural',title:'Structural construction notes and material schedules',description:'Material grades, member schedule and detail references should be coordinated with issued calculations.',evidence:'Material / member schedule and calculation report',check:'materials',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide verified material grades, member schedule, design report and revision cross-reference.'},
    {id:'GEO-001',discipline:'geotechnical',title:'Borehole / CPT / SPT and soil profile',description:'Foundation design must reference project-specific ground investigation evidence.',evidence:'Geotechnical snapshot, borehole logs and test records',check:'soil',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide site-specific borehole/CPT/SPT and laboratory records with location, depth, date and issuer.'},
    {id:'GEO-002',discipline:'geotechnical',title:'Groundwater and geotechnical design parameters',description:'Groundwater and adopted geotechnical parameters should be traceable to investigations.',evidence:'Groundwater / parameter register',check:'groundwater',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide groundwater observations and engineer-reviewed soil parameters with provenance.'},
    {id:'GEO-003',discipline:'geotechnical',title:'Foundation type, settlement and bearing verification',description:'Foundation detail must be backed by a suitable verified geotechnical / foundation analysis.',evidence:'Foundation design report and source CAD detail',check:'foundation',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Connect bearing, settlement, pile/footing and applicable soil-structure interaction checks; otherwise keep foundation design on HOLD.'},
    {id:'REB-001',discipline:'reinforcement',title:'Reinforcement detail and member linkage',description:'Reinforcement geometry and bar callouts must link to current verified member design data.',evidence:'Reinforcement package and linked member CAD',check:'rebar',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide engineer-reviewed member reinforcement design; user-entered BBS alone is not a design verification.'},
    {id:'REB-002',discipline:'reinforcement',title:'Bar bending schedule and quantity reconciliation',description:'BBS should reconcile bar marks, shape, cut lengths, quantities and member references.',evidence:'BBS CSV and reinforcement report',check:'bbs',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide complete BBS tied to current member IDs and verified bar geometry.'},
    {id:'MEP-001',discipline:'mep',title:'MEP coordinated layouts and equipment schedules',description:'Mechanical/electrical/plumbing drawings should be coordinated with architectural and structural revisions.',evidence:'MEP layout and equipment schedule artifacts',check:'mep',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide discipline-owned MEP design results and coordinated drawing files; route geometry alone is not a completed design.'},
    {id:'FIRE-001',discipline:'fire',title:'Fire protection and egress design evidence',description:'Fire protection and evacuation outputs require code-specific design and authority review.',evidence:'Fire protection / egress drawings and calculations',check:'fire',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide selected authority/code basis, occupancy/egress review and verified fire hydraulic/design provider.'},
    {id:'QTY-001',discipline:'quantity',title:'BOQ quantity traceability to drawing revision',description:'Quantities should identify source model/drawing revision and measurement basis.',evidence:'BOQ CSV, quantity snapshot and revision linkage',check:'boq',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide itemized BOQ, measurement rules, source drawing/model revision and exclusions.'},
    {id:'CON-001',discipline:'construction',title:'Construction details, inspection and hold points',description:'Construction information should distinguish design details, method statements and inspection records.',evidence:'Field sheets, detail packs and QA/QC records',check:'construction',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide approved method statements, ITPs, inspection criteria and signed issue drawings.'},
    {id:'BIM-001',discipline:'bim',title:'Model coordination, clash and revision control',description:'Model coordination records should identify linked discipline revisions and unresolved clashes.',evidence:'BIM/CAD coordination or clash review records',check:'bim',sourceClass:'GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE',requiredAction:'Provide semantic model/coordination evidence; 2D intersections or DXF inventory are not full BIM clash resolution.'}
  ];

  const DISCIPLINES = [
    {id:'general',label:'General Drawing QA',file:'GENERAL'}, {id:'architecture',label:'Architecture',file:'ARCHITECTURE'},
    {id:'site_civil',label:'Site & Civil',file:'SITE-CIVIL'}, {id:'structural',label:'Structural',file:'STRUCTURAL'},
    {id:'geotechnical',label:'Geotechnical & Foundation',file:'GEOTECHNICAL-FOUNDATION'},
    {id:'reinforcement',label:'Reinforcement & BBS',file:'REINFORCEMENT-BBS'}, {id:'mep',label:'MEP',file:'MEP'},
    {id:'fire',label:'Fire & Life Safety',file:'FIRE-LIFE-SAFETY'}, {id:'quantity',label:'Quantity & BOQ',file:'QUANTITY-BOQ'},
    {id:'construction',label:'Construction & QA/QC',file:'CONSTRUCTION-QAQC'}, {id:'bim',label:'BIM & Coordination',file:'BIM-COORDINATION'}
  ];

  const state = {mounted:false,lastEvaluation:null,lastMessage:'Knowledge library ready. Select a project code basis to begin.',lastError:'',config:getDefaultConfig(),customPacks:[]};

  function getDefaultConfig() { return {jurisdiction:'UNSELECTED',primaryProfile:'UNSELECTED',supplementaryProfiles:[],selectedPackIds:[],lastUpdated:nowIso()}; }
  function storageGet(key, fallback) { try { const value=root?.localStorage?.getItem(key); return value ? JSON.parse(value) : fallback; } catch (_) { return fallback; } }
  function storageSet(key,value) { try { root?.localStorage?.setItem(key,JSON.stringify(value)); return true; } catch (_) { return false; } }
  function loadState() {
    const cfg=storageGet(CONFIG_KEY,null); if(cfg && typeof cfg==='object') state.config={...getDefaultConfig(),...cfg};
    if(!Array.isArray(state.config.supplementaryProfiles)) state.config.supplementaryProfiles=[];
    const primary=profileById(state.config.primaryProfile);
    const primaryAllowed=['PRIMARY_CODE_CANDIDATE','PRIMARY_CODE_FAMILY_CANDIDATE','MODEL_CODE_REFERENCE','CUSTOM_PRIMARY_CODE'];
    if(!primary || !primaryAllowed.includes(primary.profileType)) { state.config.primaryProfile='UNSELECTED'; if(!primary) state.config.jurisdiction='UNSELECTED'; }
    else state.config.jurisdiction=primary.jurisdiction;
    state.config.supplementaryProfiles=state.config.supplementaryProfiles.filter(id=>{const p=profileById(id);return p&&['SUPPLEMENTARY_STANDARD','INFORMATION_MANAGEMENT_REFERENCE_NOT_BUILDING_DESIGN_CODE'].includes(p.profileType);});
    const packs=storageGet(PACK_KEY,[]); if(Array.isArray(packs)) state.customPacks=packs.filter(p=>p&&p.schema==='terravex.gekdis.rule-pack.v200'&&validateRulePack(p).valid);
  }
  loadState();

  function stable(value) {
    if (Array.isArray(value)) return '['+value.map(stable).join(',')+']';
    if (value && typeof value==='object') return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  function hash32(value) { const text=typeof value==='string'?value:stable(value); let h=0x811c9dc5; for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);} return 'FNV1A32-'+(h>>>0).toString(16).padStart(8,'0'); }
  function profileById(id) { return (catalog.codeProfiles||[]).find(p=>p.id===id)||null; }
  function sourceById(id) { return (catalog.sources||[]).find(s=>s.id===id)||null; }
  function getConfig() { return clone(state.config); }
  function getProfileFingerprint() { return hash32({config:state.config,customPacks:state.customPacks}); }
  function setConfig(patch) {
    const next={...state.config,...clone(patch||{}),lastUpdated:nowIso()};
    if(!Array.isArray(next.supplementaryProfiles)) next.supplementaryProfiles=[];
    const primary=profileById(next.primaryProfile);
    const primaryAllowed=['PRIMARY_CODE_CANDIDATE','PRIMARY_CODE_FAMILY_CANDIDATE','MODEL_CODE_REFERENCE','CUSTOM_PRIMARY_CODE'];
    if(primary && primaryAllowed.includes(primary.profileType)) next.jurisdiction=primary.jurisdiction;
    else { next.primaryProfile='UNSELECTED'; if(next.jurisdiction==null) next.jurisdiction='UNSELECTED'; }
    next.supplementaryProfiles=next.supplementaryProfiles.filter(id=>{const p=profileById(id);return p&&['SUPPLEMENTARY_STANDARD','INFORMATION_MANAGEMENT_REFERENCE_NOT_BUILDING_DESIGN_CODE'].includes(p.profileType);});
    state.config=next;
    storageSet(CONFIG_KEY,state.config); state.lastEvaluation=null; state.lastMessage='Knowledge profile updated; regenerate the output package to bind new rules to the drawing revision.';
    renderStatus(); dispatchChanged('knowledge-profile'); return getConfig();
  }
  function dispatchChanged(reason) {
    try { root?.dispatchEvent?.(new CustomEvent('terravex:gekdis-profile-changed',{detail:{reason,config:getConfig()}})); } catch (_) {}
    try { root?.TERRAVEX_ENGINEERING_OUTPUT_V143?.invalidate?.('GEKDIS profile / rule-pack changed. Generate a new source-consistent drawing package.'); } catch (_) {}
  }

  function validateRulePack(pack) {
    const errors=[];
    if(!pack || typeof pack!=='object' || Array.isArray(pack)) return {valid:false,errors:['Rule pack must be a JSON object.']};
    if(pack.schema!=='terravex.gekdis.rule-pack.v200') errors.push('Unsupported schema. Expected terravex.gekdis.rule-pack.v200.');
    if(String(pack.version||'')!=='200.0.0') errors.push('Unsupported rule pack version. Expected 200.0.0.');
    if(!/^[A-Z0-9][A-Z0-9._-]{5,79}$/i.test(String(pack.packId||''))) errors.push('packId must be 6–80 safe identifier characters.');
    if(!String(pack.name||'').trim() || String(pack.name).length>160) errors.push('A name of 1–160 characters is required.');
    const mappedProfile=profileById(pack.primaryCodeProfileId);
    if(!mappedProfile) errors.push('primaryCodeProfileId must match a registered Terravex primary code/design-basis profile.');
    else if(!['PRIMARY_CODE_CANDIDATE','PRIMARY_CODE_FAMILY_CANDIDATE','MODEL_CODE_REFERENCE','CUSTOM_PRIMARY_CODE'].includes(mappedProfile.profileType)) errors.push('A supplementary or information-management reference cannot be declared as the primary building code profile.');
    if(!String(pack.jurisdiction||'').trim() || !mappedProfile || String(pack.jurisdiction)!==String(mappedProfile.jurisdiction)) errors.push('Rule-pack jurisdiction must match the registered jurisdiction of primaryCodeProfileId. Cross-jurisdiction use is not silently accepted.');
    if(!pack.source || !String(pack.source.sourceId||'').trim() || !String(pack.source.title||'').trim() || !String(pack.source.edition||'').trim() || !String(pack.source.clause||'').trim()) errors.push('Source ID, exact title, edition and clause reference are required.');
    if(pack.source?.uri && !/^https:\/\//i.test(String(pack.source.uri))) errors.push('Source URI must use HTTPS.');
    const rights=String(pack.source?.rightsStatus||'').toUpperCase();
    if(!['LICENSED_USER_SUPPLIED','PUBLIC_DOMAIN','OPEN_LICENSE','OFFICIAL_SOURCE_PERMISSION_CONFIRMED'].includes(rights)) errors.push('Rights status must be explicitly declared as licensed, public-domain, open-licensed or permission-confirmed.');
    if(!Array.isArray(pack.rules)||!pack.rules.length||pack.rules.length>300) errors.push('Provide 1–300 rules.');
    const ids=new Set();
    (Array.isArray(pack.rules)?pack.rules:[]).forEach((rule,i)=>{
      const prefix='Rule '+(i+1)+': ';
      if(!rule || typeof rule!=='object') {errors.push(prefix+'invalid object.');return;}
      const id=String(rule.id||''); if(!/^[A-Z0-9][A-Z0-9._-]{3,79}$/i.test(id)) errors.push(prefix+'invalid ID.');
      if(ids.has(id)) errors.push(prefix+'duplicate ID '+id+'.'); ids.add(id);
      if(!['architecture','site_civil','structural','geotechnical','reinforcement','mep','fire','quantity','construction','bim','general'].includes(String(rule.discipline||''))) errors.push(prefix+'unsupported discipline.');
      if(!String(rule.title||'').trim()||!String(rule.sourceClause||pack.source?.clause||'').trim()) errors.push(prefix+'title and source clause required.');
      if(!['DOCUMENTATION_ONLY','NUMERIC_DESIGN_CHECK','DETAIL_GENERATION_REQUIREMENT'].includes(String(rule.ruleType||''))) errors.push(prefix+'unsupported ruleType.');
      const type=String(rule.check?.type||'');
      if(!['REQUIRED_ARTIFACT','REQUIRED_DXF_ENTITY','REQUIRED_DXF_LAYER','REQUIRED_TEXT_TOKEN','NUMERIC_RULE_REQUIRES_VERIFIED_SOLVER'].includes(type)) errors.push(prefix+'check type is not in the safe declarative allow-list.');
      if(type==='REQUIRED_ARTIFACT' && (!String(rule.check?.artifactNameContains||'').trim() || String(rule.check.artifactNameContains).length>100)) errors.push(prefix+'artifactNameContains is required.');
      if(type==='REQUIRED_DXF_ENTITY' && (!/^[A-Z0-9_]{2,32}$/.test(String(rule.check?.entityType||'')) || !Number.isInteger(Number(rule.check?.minCount)) || Number(rule.check.minCount)<1 || Number(rule.check.minCount)>100000)) errors.push(prefix+'REQUIRED_DXF_ENTITY requires entityType and minCount 1–100000.');
      if(type==='REQUIRED_DXF_LAYER' && (!String(rule.check?.layerName||'').trim() || String(rule.check.layerName).length>64)) errors.push(prefix+'layerName is required.');
      if(type==='REQUIRED_TEXT_TOKEN' && (!String(rule.check?.token||'').trim() || String(rule.check.token).length>100)) errors.push(prefix+'token is required.');
      if(type==='NUMERIC_RULE_REQUIRES_VERIFIED_SOLVER' && rule.ruleType!=='NUMERIC_DESIGN_CHECK') errors.push(prefix+'numeric solver checks must use NUMERIC_DESIGN_CHECK.');
      // No executable code, arbitrary expressions, eval strings or formula scripts are accepted.
      if(/function|javascript:|eval\s*\(|new Function/i.test(JSON.stringify(rule))) errors.push(prefix+'executable content is not allowed.');
    });
    return {valid:errors.length===0,errors};
  }

  function importRulePackObject(pack) {
    const check=validateRulePack(pack); if(!check.valid) throw new Error(check.errors.join(' '));
    const stored=clone(pack);
    stored.importedAt=nowIso();
    stored.review={...(stored.review||{}),reviewStatus:'PENDING_ENGINEERING_REVIEW',reviewer:'',reviewedAt:null,reviewNote:'Imported metadata is unverified. Review exact licensed source, edition, clause, applicability, units and solver mapping before activation.'};
    const idx=state.customPacks.findIndex(p=>p.packId===stored.packId);
    if(idx>=0) state.customPacks.splice(idx,1,stored); else state.customPacks.push(stored);
    storageSet(PACK_KEY,state.customPacks); state.lastEvaluation=null; state.lastMessage='Rule pack imported as PENDING_ENGINEERING_REVIEW. It is not an activated code rule.'; renderStatus(); dispatchChanged('rule-pack-import'); return {packId:stored.packId,ruleCount:stored.rules.length,status:stored.review.reviewStatus};
  }
  async function importRulePackFile(file) {
    if(!file || file.size>2*1024*1024) throw new Error('Rule pack JSON must be under 2 MB.');
    const text=await file.text(); let parsed;
    try { parsed=JSON.parse(text); } catch (_) { throw new Error('Rule pack is not valid JSON.'); }
    return importRulePackObject(parsed);
  }
  function reviewRulePack(packId, reviewer, reviewNote) {
    const name=String(reviewer||'').trim(); if(name.length<3||name.length>100) throw new Error('Reviewer name / professional identifier is required (3–100 characters).');
    const pack=state.customPacks.find(p=>p.packId===packId); if(!pack) throw new Error('Rule pack not found.');
    pack.review={...(pack.review||{}),reviewStatus:'USER_REVIEWED_SOURCE_MAPPING',reviewer:name,reviewedAt:nowIso(),reviewNote:String(reviewNote||'Source mapping reviewed by user-appointed reviewer. This is not independent certification by Terravex.').slice(0,1000)};
    storageSet(PACK_KEY,state.customPacks); state.lastEvaluation=null; state.lastMessage='Rule pack marked USER_REVIEWED_SOURCE_MAPPING. Numeric design rules remain HOLD until a verified solver adapter is connected.'; renderStatus(); dispatchChanged('rule-pack-reviewed'); return clone(pack);
  }
  function getActivePacks() { return state.customPacks.filter(p=>p?.review?.reviewStatus==='USER_REVIEWED_SOURCE_MAPPING'); }
  function downloadJson(filename, data) {
    const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json;charset=utf-8'}); const url=URL.createObjectURL(blob); const a=root.document.createElement('a'); a.href=url; a.download=filename; a.rel='noopener'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function fileKind(name) {
    const n=String(name||'').toLowerCase();
    if(/floor.?plan|architecture|architectural|elevation|section|stair|lift|roof|room|facade/.test(n)) return 'architecture';
    if(/site|setting.?out|civil|drainage|grading|survey/.test(n)) return 'site_civil';
    if(/structural|frame|beam|column|foundation|footing|pile/.test(n)) return /foundation|footing|pile/.test(n)?'geotechnical':'structural';
    if(/geotechnical|borehole|soil|spt|cpt/.test(n)) return 'geotechnical';
    if(/reinforcement|rebar|bbs|bar.?bending/.test(n)) return 'reinforcement';
    if(/mep|mechanical|electrical|plumbing|hvac|duct/.test(n)) return 'mep';
    if(/fire|egress|sprinkler|hydrant/.test(n)) return 'fire';
    if(/boq|quantity|estimate|cost/.test(n)) return 'quantity';
    if(/field|construction|execution|inspection|qaqc|itp/.test(n)) return 'construction';
    if(/bim|clash|coordination|ifc/.test(n)) return 'bim';
    return 'general';
  }
  function parseDxfStats(source) {
    const text=String(source||'').replace(/\r/g,'');
    const stats={entities:0,entityTypes:{},layers:[],dimensionCount:0,textCount:0,faceCount:0,unitCode:null,valid:false,errors:[]};
    const header=text.slice(0,Math.max(0,text.indexOf('0\nENDSEC')));
    const um=header.match(/\$INSUNITS\n70\n(-?\d+)/); stats.unitCode=um?Number(um[1]):null;
    const lines=text.split('\n'); let inEntities=false,record=null;
    for(let i=0;i<lines.length-1;i+=2){
      const code=Number(lines[i].trim()), value=String(lines[i+1]||'').trim();
      if(!Number.isInteger(code)){stats.errors.push('Invalid group code pair.');break;}
      if(code===0 && value==='SECTION' && lines[i+2]?.trim()==='2' && lines[i+3]?.trim()==='ENTITIES'){inEntities=true;i+=2;continue;}
      if(inEntities && code===0 && value==='ENDSEC'){if(record)finishRecord(record);inEntities=false;record=null;continue;}
      if(inEntities && code===0){if(record)finishRecord(record);record={type:value,layer:'0'};}
      else if(inEntities && record && code===8) record.layer=value||'0';
    }
    function finishRecord(rec){stats.entities++;stats.entityTypes[rec.type]=(stats.entityTypes[rec.type]||0)+1;if(rec.layer&&!stats.layers.includes(rec.layer))stats.layers.push(rec.layer);if(rec.type==='DIMENSION')stats.dimensionCount++;if(rec.type==='TEXT'||rec.type==='MTEXT')stats.textCount++;if(rec.type==='3DFACE')stats.faceCount++;}
    stats.valid=/^0\nSECTION\n2\nHEADER/m.test(text)&&/^0\nSECTION\n2\nENTITIES/m.test(text)&&/^0\nENDSEC\n0\nEOF\s*$/m.test(text)&&stats.entities>0;
    if(!stats.valid) stats.errors.push('DXF entity inventory is incomplete or has no model-space entities.');
    return stats;
  }
  function classifyEvidence(files) {
    const list=(files||[]).map(f=>({name:String(f.name||''),content:typeof f.content==='string'?f.content:'',type:f.type||'',discipline:fileKind(f.name),dxf:/\.dxf$/i.test(f.name||'')}));
    const byDiscipline={}; for(const f of list){(byDiscipline[f.discipline]||(byDiscipline[f.discipline]=[])).push(f); if(f.dxf)f.stats=parseDxfStats(f.content);}
    return {files:list,byDiscipline};
  }
  function fileHas(files, pattern) { return files.some(f=>pattern.test(f.name)); }
  function evalBuiltin(rule, inventory) {
    const files=inventory.files, dxfs=files.filter(f=>f.dxf);
    const allStats=dxfs.reduce((a,f)=>{a.dimensions+=f.stats?.dimensionCount||0;a.text+=f.stats?.textCount||0;a.layers+=f.stats?.layers?.length||0;a.entities+=f.stats?.entities||0;return a;},{dimensions:0,text:0,layers:0,entities:0});
    const find=(re)=>files.filter(f=>re.test(f.name));
    let matches=[], observed='', status='HOLD_SOURCE_REQUIRED';
    switch(rule.check){
      case 'title': matches=dxfs.filter(f=>f.stats?.textCount>0); observed=matches.length?`${matches.length} DXF(s) contain text annotations; project/revision title block still needs visual review.`:'No text-bearing DXF available.'; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'units': matches=dxfs.filter(f=>[4,6].includes(f.stats?.unitCode)); observed=matches.length?`${matches.length} DXF(s) expose supported explicit INSUNITS metadata.`:'No supported explicit INSUNITS metadata found.'; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'layers': matches=dxfs.filter(f=>(f.stats?.layers?.length||0)>1); observed=matches.length?`${matches.length} DXF(s) declare more than one used layer candidate.`:'Layer separation not demonstrated by available DXFs.'; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'dimensions': matches=dxfs.filter(f=>(f.stats?.dimensionCount||0)>0); observed=`${allStats.dimensions} native DIMENSION entities across ${matches.length} drawing(s).`; status=allStats.dimensions?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'artifact:floorplan': matches=find(/floor.?plan|A-101|PLAN-R12/i); observed=`${matches.length} floor-plan candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'rooms': matches=find(/room.*schedule|floor.*schedule|room.?by.?floor|room.?programme|room.?program/i); if(!matches.length)matches=dxfs.filter(f=>/ROOM|BED|KITCHEN|LIVING|OFFICE|TOILET/i.test(f.content)); observed=`${matches.length} room schedule / label candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'openings': matches=find(/door|window|opening/i); observed=`${matches.length} opening detail / schedule candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'sections': matches=find(/section|elevation/i); observed=`${matches.length} section/elevation candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'stairlift': matches=find(/stair|lift|vertical.?circulation/i); observed=`${matches.length} stair/lift candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'lifesafety': matches=find(/life.?safety|egress|accessibility|fire.*report/i); observed=`${matches.length} life-safety/accessibility evidence candidate(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'site': matches=find(/site.*set.?out|survey|control.?point|field.*input.*register/i); observed=`${matches.length} site/survey candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'drainage': matches=find(/drain|grading|stormwater|site.?level/i); observed=`${matches.length} drainage/grading candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'framing': matches=find(/structural|frame|member.*schedule|beam|column/i); observed=`${matches.length} structural framing/schedule candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'loads': matches=find(/design.?basis|load.?combination|load.?envelope|structural.*snapshot/i); observed=`${matches.length} design-basis/load trace candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'response': matches=find(/structural.*response|analysis.*result|node.*response|member.*response/i); observed=`${matches.length} structural response candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'memberdetails': matches=find(/rcc|steel|connection|structural.*detail|member.*detail/i); observed=`${matches.length} member-detail candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'materials': matches=find(/material.*schedule|material.*register|member.*schedule/i); observed=`${matches.length} material/member schedule candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'soil': matches=find(/geotechnical|borehole|soil|spt|cpt|lab.*test/i); observed=`${matches.length} geotechnical evidence candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'groundwater': matches=find(/groundwater|water.?table|geotechnical.*parameter|soil.*parameter/i); observed=`${matches.length} groundwater/parameter candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'foundation': matches=find(/foundation|footing|pile/i); observed=`${matches.length} foundation candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'rebar': matches=find(/reinforcement|rebar|BBS/i); observed=`${matches.length} reinforcement candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'bbs': matches=find(/BBS|bar.?bending|reinforcement.*schedule/i); observed=`${matches.length} BBS candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'mep': matches=find(/MEP|mechanical|electrical|plumbing|HVAC|duct/i); observed=`${matches.length} MEP candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'fire': matches=find(/fire|egress|sprinkler|hydrant/i); observed=`${matches.length} fire / egress candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'boq': matches=find(/BOQ|quantity|estimate|BBS/i); observed=`${matches.length} quantity / BOQ candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'construction': matches=find(/field|construction|execution|inspection|ITP|QA.?QC/i); observed=`${matches.length} construction/QA candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
      case 'bim': matches=find(/BIM|clash|coordination|IFC/i); observed=`${matches.length} BIM/coordination candidate artifact(s).`; status=matches.length?'PRESENT_CANDIDATE':'HOLD_SOURCE_REQUIRED'; break;
    }
    return {ruleId:rule.id,discipline:rule.discipline,title:rule.title,ruleClass:rule.sourceClass,status,observed,matchedArtifacts:matches.map(f=>f.name).slice(0,30),requiredAction:rule.requiredAction,sourceClause:'N/A · generic drafting QA, not a code clause',engineeringCompliance:'NOT_ASSESSED'};
  }
  function evalImportedRule(rule, pack, inventory) {
    const check=rule.check||{}; let matched=[], observed='', status='HOLD_SOURCE_REQUIRED';
    if(pack.review?.reviewStatus!=='USER_REVIEWED_SOURCE_MAPPING') {
      status='HOLD_RULE_PACK_REVIEW_REQUIRED'; observed='Imported rule pack has not been marked user-reviewed.';
    } else if(rule.ruleType==='NUMERIC_DESIGN_CHECK'||check.type==='NUMERIC_RULE_REQUIRES_VERIFIED_SOLVER') {
      status='HOLD_VERIFIED_SOLVER_ADAPTER_REQUIRED'; observed='Numeric design rule registered but not executable by the v200 documentation rule interpreter.';
    } else if(check.type==='REQUIRED_ARTIFACT') {
      matched=inventory.files.filter(f=>f.name.toLowerCase().includes(String(check.artifactNameContains).toLowerCase())); observed=`${matched.length} artifact name match(es).`; status=matched.length?'EVIDENCE_CANDIDATE_PRESENT':'HOLD_SOURCE_REQUIRED';
    } else if(check.type==='REQUIRED_DXF_ENTITY') {
      matched=inventory.files.filter(f=>f.dxf&&(f.stats?.entityTypes?.[check.entityType]||0)>=Number(check.minCount)); observed=`Required ${check.entityType} >= ${check.minCount}; matched in ${matched.length} DXF(s).`; status=matched.length?'EVIDENCE_CANDIDATE_PRESENT':'HOLD_SOURCE_REQUIRED';
    } else if(check.type==='REQUIRED_DXF_LAYER') {
      matched=inventory.files.filter(f=>f.dxf&&f.stats?.layers?.includes(check.layerName)); observed=`Required layer ${check.layerName}; matched in ${matched.length} DXF(s).`; status=matched.length?'EVIDENCE_CANDIDATE_PRESENT':'HOLD_SOURCE_REQUIRED';
    } else if(check.type==='REQUIRED_TEXT_TOKEN') {
      const token=String(check.token||'').toUpperCase(); matched=inventory.files.filter(f=>f.dxf&&f.content.toUpperCase().includes(token)); observed=`Required text token candidate ${token}; matched in ${matched.length} DXF(s).`; status=matched.length?'EVIDENCE_CANDIDATE_PRESENT':'HOLD_SOURCE_REQUIRED';
    }
    return {ruleId:rule.id,discipline:rule.discipline,title:rule.title,ruleClass:'USER_IMPORTED_SOURCE_MAPPED_RULE',status,observed,matchedArtifacts:matched.map(f=>f.name).slice(0,30),requiredAction:status==='HOLD_SOURCE_REQUIRED'?'Supply the specified evidence in the same project revision.': 'Professional review of source, applicability and design context remains required.',source:{sourceId:pack.source?.sourceId,title:pack.source?.title,edition:pack.source?.edition,clause:rule.sourceClause||pack.source?.clause,uri:pack.source?.uri||null,rightsStatus:pack.source?.rightsStatus,packId:pack.packId,reviewStatus:pack.review?.reviewStatus},engineeringCompliance:'NOT_ASSESSED'};
  }
  function evaluate(context={}) {
    const inventory=classifyEvidence(context.files||[]);
    const config=getConfig(); const profile=profileById(config.primaryProfile);
    const builtin=BUILTIN_RULES.map(rule=>evalBuiltin(rule,inventory));
    const imported=[];
    for(const pack of state.customPacks){
      const applicable=pack.primaryCodeProfileId===config.primaryProfile&&pack.jurisdiction===config.jurisdiction;
      for(const rule of pack.rules||[]) {
        if(applicable) imported.push(evalImportedRule(rule,pack,inventory));
        else imported.push({ruleId:rule.id,discipline:rule.discipline,title:rule.title,ruleClass:'USER_IMPORTED_SOURCE_MAPPED_RULE',status:'HOLD_PROFILE_NOT_SELECTED',observed:'Rule pack is registered but its jurisdiction / code profile is not the active project profile. Cross-jurisdiction mixing is blocked.',matchedArtifacts:[],requiredAction:'Select the matching governing jurisdiction and primary code profile, or keep this rule pack informational only. Do not apply it as a local compliance check.',source:{sourceId:pack.source?.sourceId,title:pack.source?.title,edition:pack.source?.edition,clause:rule.sourceClause||pack.source?.clause,uri:pack.source?.uri||null,rightsStatus:pack.source?.rightsStatus,packId:pack.packId,reviewStatus:pack.review?.reviewStatus,primaryCodeProfileId:pack.primaryCodeProfileId,jurisdiction:pack.jurisdiction},engineeringCompliance:'NOT_ASSESSED'});
      }
    }
    const sourceRows=(catalog.sources||[]).map(s=>({id:s.id,title:s.title,publisher:s.publisher,edition:s.edition,url:s.url,rightsStatus:s.rightsStatus,contentBundled:false,lastSourceCheck:s.lastSourceCheck}));
    for(const pack of state.customPacks) sourceRows.push({id:pack.source?.sourceId||pack.packId,title:pack.source?.title||pack.name,publisher:pack.source?.publisher||'User supplied',edition:pack.source?.edition||'Not supplied',url:pack.source?.uri||null,rightsStatus:pack.source?.rightsStatus||'UNKNOWN',contentBundled:false,reviewStatus:pack.review?.reviewStatus||'PENDING_ENGINEERING_REVIEW'});
    const codeState = !profile ? 'JURISDICTION_AND_PRIMARY_CODE_NOT_SELECTED' : profile.state;
    const applicablePacks=state.customPacks.filter(p=>p.primaryCodeProfileId===config.primaryProfile&&p.jurisdiction===config.jurisdiction);
    const profileRulePackState = !profile ? 'NO_CODE_RULES_APPLIED' : (applicablePacks.some(p=>p.review?.reviewStatus==='USER_REVIEWED_SOURCE_MAPPING')?'USER_REVIEWED_MAPPING_PRESENT_NUMERIC_SOLVER_STILL_REQUIRED':'SELECTED_PROFILE_BUT_NO_VERIFIED_EXECUTABLE_CODE_RULES');
    const results=[...builtin,...imported];
    const counts=results.reduce((a,r)=>{a.total++;a[r.status]=(a[r.status]||0)+1;return a;},{total:0});
    const selectedSupplementary=(config.supplementaryProfiles||[]).map(profileById).filter(Boolean).map(p=>({id:p.id,label:p.label,jurisdiction:p.jurisdiction,profileType:p.profileType,applicability:'REFERENCE_ONLY · PROJECT / AUTHORITY ADOPTION MUST BE CONFIRMED'}));
    const codeGate={jurisdiction:config.jurisdiction,primaryProfile:profile?{id:profile.id,label:profile.label,profileType:profile.profileType,state:profile.state}:null,supplementaryProfiles:selectedSupplementary,state:codeState,rulePackState:profileRulePackState,authorityConfirmed:false,clauseMapping:'NOT_VERIFIED_BY_DEFAULT',numericDesignChecks:'NOT_EXECUTABLE_UNLESS_DEDICATED_VERIFIED_SOLVER_ADAPTER_EXISTS'};
    const report={schema:'terravex.gekdis.evaluation.v200',version:VERSION,generatedAt:nowIso(),project:{title:context.project?.projectTitle||context.project?.title||'Current project',revision:context.modelFingerprint||null,mode:context.mode||'preflight'},config,codeGate,sourceRegistry:sourceRows,summary:{...counts,builtinRules:builtin.length,importedRules:imported.length,dxfCount:inventory.files.filter(f=>f.dxf).length,entityCount:inventory.files.reduce((n,f)=>n+(f.stats?.entities||0),0),dimensionCount:inventory.files.reduce((n,f)=>n+(f.stats?.dimensionCount||0),0),textCount:inventory.files.reduce((n,f)=>n+(f.stats?.textCount||0),0)},rules:results,dxfInventory:inventory.files.filter(f=>f.dxf).map(f=>({name:f.name,discipline:f.discipline,stats:f.stats})),notice:'PRESENT_CANDIDATE / EVIDENCE_CANDIDATE_PRESENT means a file or drawing indicator was found; it does not certify the detail content, numerical adequacy, code compliance, constructability or approval. Generic checks are not code clauses. Numeric imported rules remain HOLD until an independently verified solver adapter is connected.'};
    report.fingerprint=hash32({config,project:report.project,files:inventory.files.map(f=>({name:f.name,contentHash:hash32(f.content)}))});
    state.lastEvaluation=report;
    return report;
  }

  function line(layer,x1,y1,x2,y2) { return `0\nLINE\n8\n${layer}\n10\n${x1.toFixed(3)}\n20\n${y1.toFixed(3)}\n30\n0.0\n11\n${x2.toFixed(3)}\n21\n${y2.toFixed(3)}\n31\n0.0\n`; }
  function rect(layer,x,y,w,h) { return line(layer,x,y,x+w,y)+line(layer,x+w,y,x+w,y+h)+line(layer,x+w,y+h,x,y+h)+line(layer,x,y+h,x,y); }
  function dxfText(layer,x,y,height,value) { const v=ascii(value).slice(0,170); return `0\nTEXT\n8\n${layer}\n10\n${x.toFixed(3)}\n20\n${y.toFixed(3)}\n30\n0.0\n40\n${height.toFixed(3)}\n1\n${v||' '}\n`; }
  function r12SheetDxf(rows, meta, disciplineLabel, page, pages) {
    const W=420,H=297, entities=[]; const layers=[['0',7],['GDK_BORDER',7],['GDK_TITLE',5],['GDK_META',4],['GDK_TABLE',7],['GDK_TEXT',7],['GDK_STATUS',3],['GDK_HOLD',1],['GDK_SOURCE',4]];
    entities.push(rect('GDK_BORDER',7,7,W-14,H-14));
    entities.push(dxfText('GDK_TITLE',14,278,5.5,'TERRAVEX / GLOBAL ENGINEERING KNOWLEDGE & DESIGN INTELLIGENCE'));
    entities.push(dxfText('GDK_META',14,268,3.1,'DESIGN DETAIL REQUIREMENT REGISTER - '+ascii(disciplineLabel).toUpperCase()));
    entities.push(dxfText('GDK_META',14,260,2.5,'PROJECT: '+ascii(meta.projectTitle||'CURRENT PROJECT')+'  REV: '+ascii(meta.modelRevision||'NOT RECORDED')));
    entities.push(dxfText('GDK_META',14,253,2.5,'JURISDICTION: '+ascii(meta.jurisdiction||'NOT SELECTED')+'  PRIMARY CODE: '+ascii(meta.codeProfile||'NOT SELECTED')));
    entities.push(dxfText('GDK_HOLD',14,246,2.2,'REFERENCE / COVERAGE SHEET ONLY - NOT A DESIGN OR CODE-COMPLIANCE CERTIFICATE - NOT FOR CONSTRUCTION'));
    const yTop=238, rowH=9, x=[12,49,225,309,408];
    entities.push(rect('GDK_TABLE',x[0],yTop-8,x[4]-x[0],8));
    entities.push(dxfText('GDK_TEXT',x[0]+2,yTop-5.5,2.2,'RULE ID'));
    entities.push(dxfText('GDK_TEXT',x[1]+2,yTop-5.5,2.2,'DESIGN / DRAWING REQUIREMENT'));
    entities.push(dxfText('GDK_TEXT',x[2]+2,yTop-5.5,2.2,'STATUS'));
    entities.push(dxfText('GDK_TEXT',x[3]+2,yTop-5.5,2.2,'SOURCE / EVIDENCE'));
    const maxRows=Math.min(rows.length,22);
    for(let i=0;i<maxRows;i++){
      const r=rows[i], top=yTop-8-i*rowH, bottom=top-rowH;
      entities.push(line('GDK_TABLE',x[0],bottom,x[4],bottom));
      for(let c=1;c<x.length-1;c++) entities.push(line('GDK_TABLE',x[c],bottom,x[c],top));
      const status=String(r.status||'HOLD').replace(/_/g,' ').slice(0,22);
      const id=ascii(r.ruleId).slice(0,28), title=ascii(r.title).slice(0,52);
      const rawSource=String(r.source?.sourceId||r.sourceClause||r.ruleClass||'INTERNAL CHECK');
      const compactSource=/generic.*not code|GENERIC_DRAFTING_QA_NOT_CODE_CLAUSE/i.test(rawSource)?'GENERIC QA / NOT CODE':rawSource;
      const src=ascii(compactSource).slice(0,26);
      const layer=/HOLD|NOT EXECUTABLE|NOT SELECTED/i.test(status)?'GDK_HOLD':'GDK_STATUS';
      entities.push(dxfText('GDK_TEXT',x[0]+2,bottom+3.0,2.0,id));
      entities.push(dxfText('GDK_TEXT',x[1]+2,bottom+3.0,2.0,title));
      entities.push(dxfText(layer,x[2]+2,bottom+3.0,1.9,status));
      entities.push(dxfText('GDK_SOURCE',x[3]+2,bottom+3.0,1.85,src));
    }
    const footY=22;
    entities.push(line('GDK_BORDER',12,footY+8,408,footY+8));
    entities.push(dxfText('GDK_META',14,footY+2,2.0,'SHEET '+page+' / '+pages+'  |  MODEL-SPACE REGISTER  |  A3 PROPORTION  |  SCALE: NTS  |  UNITS: MM  |  '+nowIso().slice(0,10)));
    entities.push(dxfText('GDK_HOLD',14,12,1.9,'CANDIDATE EVIDENCE IS NOT PROOF OF DESIGN ADEQUACY. REVIEW SOURCE CODE, CLAUSE, INPUTS AND DRAWING IN CAD.'));
    const ext=[[-1,-1],[W+1,H+1]];
    const header=`0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n4\n9\n$MEASUREMENT\n70\n1\n9\n$EXTMIN\n10\n${ext[0][0]}\n20\n${ext[0][1]}\n30\n0.0\n9\n$EXTMAX\n10\n${ext[1][0]}\n20\n${ext[1][1]}\n30\n0.0\n0\nENDSEC\n`;
    let table=`0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n${layers.length}\n`;
    for(const [name,color] of layers) table+=`0\nLAYER\n2\n${name}\n70\n0\n62\n${color}\n6\nCONTINUOUS\n`;
    table+='0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD\n70\n0\n40\n0\n41\n1\n50\n0\n71\n0\n42\n2.5\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    const body=header+table+'0\nSECTION\n2\nBLOCKS\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n'+entities.join('')+'0\nENDSEC\n0\nEOF\n';
    if(!/^0\nSECTION\n2\nHEADER/m.test(body)||!/^9\n\$INSUNITS\n70\n4/m.test(body)||!/^0\nENDSEC\n0\nEOF\s*$/m.test(body)||!body.includes('GDK_TITLE')) throw new Error('GEKDIS drawing sheet failed its R12/units/entity preflight.');
    return body;
  }

  function csv(rows) {
    const cols=['ruleId','discipline','title','ruleClass','status','observed','sourceTitle','sourceEdition','sourceClause','matchedArtifacts','requiredAction','engineeringCompliance'];
    const cell=v=>'"'+String(v==null?'':Array.isArray(v)?v.join(' | '):v).replace(/"/g,'""').replace(/[\r\n]+/g,' ')+'"';
    return '\ufeff'+[cols.map(cell).join(','),...(rows||[]).map(r=>cols.map(k=>cell(k==='sourceTitle'?r.source?.title:k==='sourceEdition'?r.source?.edition:k==='sourceClause'?r.source?.clause:r[k])).join(','))].join('\r\n')+'\r\n';
  }
  function htmlReport(report) {
    const rows=(report.rules||[]).map(r=>`<tr><td>${esc(r.ruleId)}</td><td>${esc(r.discipline)}</td><td>${esc(r.title)}</td><td><b>${esc(r.status)}</b></td><td>${esc(r.observed)}</td><td>${esc(r.source?.title||r.sourceClause||'Generic checklist; not a code clause')}</td><td>${esc(r.requiredAction||'')}</td></tr>`).join('');
    const sources=(report.sourceRegistry||[]).map(s=>`<tr><td>${esc(s.title)}</td><td>${esc(s.edition)}</td><td>${esc(s.rightsStatus)}</td><td>${s.url?`<a href="${esc(s.url)}" rel="noopener">Official/source reference</a>`:'Not linked'}</td></tr>`).join('');
    const code=report.codeGate||{};
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX GEKDIS Design Rule Report</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1440px;margin:28px auto;padding:0 22px;color:#1b2d3b}h1,h2{color:#075d83}table{border-collapse:collapse;width:100%;margin:12px 0 24px;font-size:12px}th,td{border:1px solid #cbd8e1;padding:7px;text-align:left;vertical-align:top}th{background:#edf5f9}.warn{padding:14px;background:#fff3d8;border-left:4px solid #c18b2f;margin:16px 0}.metric{display:inline-block;background:#eef4f8;padding:8px 12px;margin:4px;border-radius:7px}.small{color:#526575;font-size:12px}</style></head><body><h1>TERRAVEX GLOBAL ENGINEERING KNOWLEDGE &amp; DESIGN INTELLIGENCE</h1><p>Version ${esc(report.version)} · Generated ${esc(report.generatedAt)} · Project ${esc(report.project?.title)} · Revision ${esc(report.project?.revision||'NOT RECORDED')}</p><div class="warn"><b>Important engineering boundary</b><br>This report is a source/evidence and drawing-documentation coverage register. It does not certify the design, verify every detail, interpret unreviewed clauses, calculate structural adequacy, or approve construction. Generic checklist items are not code clauses. Numeric imported rules remain HOLD unless a dedicated verified solver adapter is connected.</div><div class="metric">Rules: <b>${Number(report.summary?.total||0)}</b></div><div class="metric">DXF drawings inspected: <b>${Number(report.summary?.dxfCount||0)}</b></div><div class="metric">Native dimensions: <b>${Number(report.summary?.dimensionCount||0)}</b></div><div class="metric">Source text annotations: <b>${Number(report.summary?.textCount||0)}</b></div><h2>1. Jurisdiction and primary design basis</h2><p><b>Jurisdiction:</b> ${esc(code.jurisdiction||'NOT SELECTED')} · <b>Profile:</b> ${esc(code.primaryProfile?.label||'NOT SELECTED')} · <b>State:</b> ${esc(code.state)} · <b>Executable code rules:</b> ${esc(code.rulePackState)}</p><h2>2. Rule and drawing coverage</h2><table><thead><tr><th>Rule ID</th><th>Discipline</th><th>Requirement</th><th>Status</th><th>Observed evidence</th><th>Source / clause</th><th>Required action</th></tr></thead><tbody>${rows||'<tr><td colspan="7">No rules available.</td></tr>'}</tbody></table><h2>3. Knowledge source register</h2><table><thead><tr><th>Source</th><th>Edition</th><th>Rights</th><th>Reference</th></tr></thead><tbody>${sources}</tbody></table><h2>4. Interpretation</h2><ul><li>PRESENT_CANDIDATE means a file/metadata indicator was found; it is not proof that the detail is complete or correct.</li><li>Code profile selection does not execute numeric requirements. Clause mapping and authority confirmation are required.</li><li>Imported user rule packs are not activated as reviewed rules until the user records a source review. Such review remains user-attested, not an independent Terravex certification.</li><li>Numeric design rules are not executed in v200. They require discipline-specific verified solver adapters and benchmark tests.</li><li>Drawing register DXFs are additional review sheets, not substitutes for architectural/structural/MEP design drawings.</li><li>Books and standards are not redistributed in this package. Only source metadata and official reference links are included.</li></ul></body></html>`;
  }

  function buildPackageArtifacts(context={}) {
    const files=Array.isArray(context.files)?context.files:[];
    const report=evaluate(context);
    const folder='00-GLOBAL-DESIGN-INTELLIGENCE-v200/';
    const profile=report.codeGate.primaryProfile;
    const meta={projectTitle:report.project.title,modelRevision:report.project.revision||'NOT RECORDED',jurisdiction:report.codeGate.jurisdiction,codeProfile:profile?.id||'NOT SELECTED'};
    const artifacts=[];
    const groups=DISCIPLINES.map(d=>({d,rows:report.rules.filter(r=>r.discipline===d.id)})).filter(g=>g.rows.length);
    let sheetCount=0;
    for(const group of groups){
      const chunks=[]; for(let i=0;i<group.rows.length;i+=22) chunks.push(group.rows.slice(i,i+22));
      chunks.forEach((rows,i)=>{
        const page=i+1, name=`CAD-DETAIL-REGISTERS/GEKDIS-${group.d.file}-DETAIL-REQUIREMENT-REGISTER-${String(page).padStart(2,'0')}-R12-MM.dxf`;
        const content=r12SheetDxf(rows,meta,group.d.label,page,chunks.length);
        artifacts.push({name:folder+name,content,type:'application/dxf',source:'TERRAVEX GEKDIS v200 drawing requirement register; source-backed artifact inventory',validation:'AC1009_R12 · INSUNITS_MM · MODEL_SPACE_ENTITIES · REFERENCE_SHEET_NOT_DESIGN_GEOMETRY'}); sheetCount++;
      });
    }
    const registrySnapshot={...clone(catalog),exportedAt:nowIso(),customSources:report.sourceRegistry.filter(s=>!sourceById(s.id)),note:'No copyrighted book or standards text is included. Source links/metadata are included for traceability only.'};
    artifacts.push({name:folder+'KNOWLEDGE-SOURCE-REGISTER-v200.json',content:JSON.stringify(registrySnapshot,null,2)+'\n',type:'application/json;charset=utf-8',source:'TERRAVEX GEKDIS registry and user source metadata',validation:'JSON_SERIALIZATION_PASS · NO_SOURCE_TEXT_REPRODUCED'});
    artifacts.push({name:folder+'DESIGN-RULE-APPLICATION-REGISTER-v200.csv',content:csv(report.rules),type:'text/csv;charset=utf-8',source:'TERRAVEX GEKDIS v200 rule evaluation',validation:'CSV_SERIALIZATION_PASS · EVIDENCE_CANDIDATES_NOT_COMPLIANCE'});
    artifacts.push({name:folder+'GEKDIS-ENGINEERING-DESIGN-RULE-REPORT-v200.html',content:htmlReport(report),type:'text/html;charset=utf-8',source:'TERRAVEX GEKDIS v200 source-aware HTML report',validation:'HTML_DOCUMENT_PASS · NOT_FOR_CONSTRUCTION'});
    artifacts.push({name:folder+'GEKDIS-RULE-ENGINE-RESULTS-v200.json',content:JSON.stringify(report,null,2)+'\n',type:'application/json;charset=utf-8',source:'TERRAVEX GEKDIS v200 machine-readable rule/evidence results',validation:'JSON_SERIALIZATION_PASS · REVISION_BOUND'});
    artifacts.push({name:folder+'GEKDIS-USER-LICENSED-RULE-PACK-TEMPLATE-v200.json',content:JSON.stringify(rulePackTemplate(),null,2)+'\n',type:'application/json;charset=utf-8',source:'TERRAVEX GEKDIS rule-pack schema template',validation:'JSON_SERIALIZATION_PASS · SAFE_DECLARATIVE_SCHEMA'});
    const gaps=[];
    if(!profile) gaps.push({artifact:'GEKDIS primary jurisdiction/code profile',status:'HOLD · NOT SELECTED',source:'TERRAVEX GEKDIS v200',action:'Select the governing project jurisdiction and primary code basis before requesting code-mapped design output.'});
    else if(report.codeGate.rulePackState==='SELECTED_PROFILE_BUT_NO_VERIFIED_EXECUTABLE_CODE_RULES') gaps.push({artifact:'GEKDIS code-specific executable rule pack',status:'HOLD · CLAUSE MAPPING / SOLVER NOT AVAILABLE',source:profile.label,action:'Map exact licensed/official clauses into a reviewed declarative rule pack and connect each numeric design check to a verified discipline solver adapter.'});
    report.rules.filter(r=>r.status.startsWith('HOLD')||r.status==='HOLD_SOURCE_REQUIRED').forEach(r=>gaps.push({artifact:'GEKDIS '+r.ruleId+' · '+r.title,status:r.status,source:r.ruleClass,action:r.requiredAction}));
    const summary={status:profile?'SOURCE_AWARE_REVIEW_WITH_CODE_GATES':'GENERIC_REVIEW · CODE_PROFILE_NOT_SELECTED',version:VERSION,reportFingerprint:report.fingerprint,ruleCount:report.rules.length,ruleSheetCount:sheetCount,dxfInventoryCount:report.summary.dxfCount,sourceCount:report.sourceRegistry.length,codeProfileId:profile?.id||null,codeRuleState:report.codeGate.rulePackState,numericCodeRulesExecuted:0,engineeringCompliance:'NOT_ASSESSED',constructionRelease:'NOT_FOR_CONSTRUCTION',gapCount:gaps.length,notice:'GEKDIS adds drawing requirement register sheets and code/source traceability. It does not generate unprovided building geometry or execute unconnected numeric design rules.'};
    return {version:VERSION,summary,artifacts,gaps,report,profileFingerprint:hash32({config:report.config,customPacks:state.customPacks})};
  }
  function rulePackTemplate() {
    return {schema:'terravex.gekdis.rule-pack.v200',version:VERSION,packId:'YOUR-UNIQUE-RULE-PACK-ID',name:'Example licensed engineering rule pack',jurisdiction:'BD',primaryCodeProfileId:'BD-BNBC-2020',source:{sourceId:'YOUR-REGISTERED-SOURCE-ID',title:'Exact book / code / standard title',publisher:'Publisher / issuing authority',edition:'Exact edition / publication date',clause:'Exact clause / section / page reference',uri:'https://official-or-licensed-source.example',rightsStatus:'LICENSED_USER_SUPPLIED',licenceNote:'Describe the lawful basis for use; do not upload or redistribute copyrighted text without permission.'},review:{reviewStatus:'PENDING_ENGINEERING_REVIEW',reviewer:'',reviewedAt:null,reviewNote:'Exact clause, edition, applicability, units, interpretation and conflicts must be reviewed.'},rules:[{id:'EXAMPLE-DOC-001',discipline:'architecture',title:'Example drawing documentation check',description:'Example only; replace with source-mapped requirement after review.',ruleType:'DOCUMENTATION_ONLY',sourceClause:'Exact verified clause reference',requiredInputs:['source drawing / project record'],check:{type:'REQUIRED_ARTIFACT',artifactNameContains:'FLOOR-PLAN'},dxfDetail:{sheet:'ARCHITECTURE',requiredAnnotation:'Documentation evidence only; not a design instruction.'},reportText:'Record source, edition, clause and observed evidence.'},{id:'EXAMPLE-NUMERIC-001',discipline:'structural',title:'Example numeric design check (not executable in v200)',description:'Numeric checks remain on HOLD until a verified solver adapter exists.',ruleType:'NUMERIC_DESIGN_CHECK',sourceClause:'Exact verified clause reference',requiredInputs:['verified geometry','material properties','governing design actions'],check:{type:'NUMERIC_RULE_REQUIRES_VERIFIED_SOLVER',property:'parameter-id',unit:'SI',limit:null,formulaReference:'Map to separately verified solver implementation.'},dxfDetail:{sheet:'STRUCTURAL',requiredAnnotation:'HOLD - verified numeric solver not connected'},reportText:'Show source and required evidence; do not report PASS.'}]};
  }

  function renderSources() {
    const host=$('tvxGekdisSources'); if(!host)return;
    host.innerHTML=(catalog.sources||[]).map(s=>`<div class="tvx-gekdis-source"><div><b>${esc(s.title)}</b><small>${esc(s.edition||'Edition not stated')} · ${esc(s.rightsStatus)}</small></div><a href="${esc(s.url)}" target="_blank" rel="noopener">Source ↗</a></div>`).join('');
  }
  function renderPacks() {
    const host=$('tvxGekdisPacks'); if(!host)return;
    if(!state.customPacks.length){host.innerHTML='<div class="tvx-gekdis-empty">No user-supplied rule packs. Import a licensed / public-domain source-mapped JSON pack to extend the rule library.</div>';return;}
    host.innerHTML=state.customPacks.map(p=>`<div class="tvx-gekdis-pack"><div><b>${esc(p.name)}</b><small>${esc(p.packId)} · ${p.rules?.length||0} rules · ${esc(p.review?.reviewStatus||'PENDING_ENGINEERING_REVIEW')}</small><small>${esc(p.source?.title||'Source not identified')} · ${esc(p.source?.edition||'Edition not identified')}</small></div><button type="button" data-gekdis-review="${esc(p.packId)}">MARK SOURCE MAPPING REVIEWED</button></div>`).join('');
    host.querySelectorAll('[data-gekdis-review]').forEach(btn=>btn.addEventListener('click',()=>{
      const id=btn.getAttribute('data-gekdis-review'); const reviewer=$('tvxGekdisReviewer')?.value||'';
      try { reviewRulePack(id,reviewer,'User-appointed reviewer confirmed source metadata and clause mapping. Independent certification not implied.'); renderPacks(); renderStatus(); }
      catch(e){setMessage(e.message,'error');}
    }));
  }
  function renderStatus() {
    const node=$('tvxGekdisStatus'); if(node){node.textContent=state.lastMessage;node.dataset.state=state.lastError?'error':state.lastEvaluation?'ready':'pending';}
    const profile=$('tvxGekdisProfileStatus'); if(profile){const p=profileById(state.config.primaryProfile);profile.textContent=p?`${p.label} · ${p.state}`:'NO GOVERNING CODE PROFILE SELECTED';}
    const m=$('tvxGekdisMetrics'); if(m){const e=state.lastEvaluation;m.innerHTML=[['SOURCE RECORDS',catalog.sources?.length||0],['USER RULE PACKS',state.customPacks.length],['BUILT-IN REVIEW CHECKS',BUILTIN_RULES.length],['NUMERIC CODE RULES EXECUTED',0],['CODE PROFILE',profileById(state.config.primaryProfile)?.id||'NOT SELECTED']].map(([a,b])=>`<div class="tvx-gekdis-metric"><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('');}
    const btn=$('tvxGekdisPreflight'); if(btn)btn.disabled=false;
  }
  function setMessage(message,kind) { state.lastMessage=String(message||'');state.lastError=kind==='error'?state.lastMessage:'';renderStatus(); }
  function updateSelects() {
    const j=$('tvxGekdisJurisdiction'), p=$('tvxGekdisPrimaryProfile'), s=$('tvxGekdisSupplementaryProfiles');
    if(j){j.value=state.config.jurisdiction||'UNSELECTED';}
    if(p){p.value=state.config.primaryProfile||'UNSELECTED';}
    if(s){const selected=new Set(state.config.supplementaryProfiles||[]);Array.from(s.options).forEach(option=>{option.selected=selected.has(option.value);});}
  }
  function renderEvaluationPreview(report) {
    const host=$('tvxGekdisPreview'); if(!host)return;
    const counts=report.summary||{};
    const rows=report.rules.slice(0,14).map(r=>`<tr><td>${esc(r.ruleId)}</td><td>${esc(r.title)}</td><td><b>${esc(r.status)}</b></td></tr>`).join('');
    host.innerHTML=`<div class="tvx-gekdis-preview-metrics"><div><small>RULES</small><b>${counts.total||0}</b></div><div><small>DXF SOURCES</small><b>${counts.dxfCount||0}</b></div><div><small>NATIVE DIMENSIONS</small><b>${counts.dimensionCount||0}</b></div><div><small>CODE CHECKS EXECUTED</small><b>0</b></div></div><div class="tvx-gekdis-table-wrap"><table><thead><tr><th>Rule</th><th>Requirement</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div><p class="tvx-gekdis-note">Preview uses currently available project/source snapshots only. Full drawing-file audit is performed when the Output Command Centre builds the package.</p>`;
  }
  function runPreflight() {
    const project=(()=>{try{return root?.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.()||null;}catch(_){return null;}})();
    const basis=(()=>{try{return root?.TERRAVEX_ADVANCED_ENGINEERING_DESIGN_BASIS_V127?.getStatus?.()||null;}catch(_){return null;}})();
    const solver=(()=>{try{return root?.TERRAVEX_ENGINEERING_SOLVER_CORE?.getState?.()||null;}catch(_){return null;}})();
    const fakeFiles=[];
    if(basis) fakeFiles.push({name:'PROJECT-DESIGN-BASIS-SNAPSHOT.json',content:JSON.stringify(basis),type:'application/json'});
    if(solver) fakeFiles.push({name:'SOLVER-STATE-SNAPSHOT.json',content:JSON.stringify(solver),type:'application/json'});
    const report=evaluate({files:fakeFiles,project,modelFingerprint:null,mode:'preflight'});
    renderEvaluationPreview(report);
    const profile=report.codeGate.primaryProfile;
    setMessage(profile?`Preflight ready · ${profile.label} · code-specific numeric execution remains gated.`:'Preflight complete · choose the governing jurisdiction and primary code basis before code-aware output.');
    return report;
  }
  function panelMarkup() {
    const jOpts=[{id:'UNSELECTED',label:'Select governing jurisdiction'}].concat(catalog.jurisdictions||[]).map(j=>`<option value="${esc(j.id)}">${esc(j.label)}</option>`).join('');
    const primaryAllowed=['PRIMARY_CODE_CANDIDATE','PRIMARY_CODE_FAMILY_CANDIDATE','MODEL_CODE_REFERENCE','CUSTOM_PRIMARY_CODE'];
    const primaryProfiles=(catalog.codeProfiles||[]).filter(p=>primaryAllowed.includes(p.profileType));
    const pOpts=[{id:'UNSELECTED',label:'Select primary code / design basis profile'}].concat(primaryProfiles).map(p=>`<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');
    const supplementaryProfiles=(catalog.codeProfiles||[]).filter(p=>['SUPPLEMENTARY_STANDARD','INFORMATION_MANAGEMENT_REFERENCE_NOT_BUILDING_DESIGN_CODE'].includes(p.profileType));
    const sOpts=supplementaryProfiles.map(p=>`<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');
    return `<section id="${HOST_ID}" class="tvx-gekdis-panel" aria-label="Global Engineering Knowledge and Design Intelligence System"><div class="tvx-gekdis-head"><div><div class="tvx-gekdis-kicker">GLOBAL KNOWLEDGE / SOURCE TRACEABILITY / DRAWING REQUIREMENTS</div><h3>TERRAVEX GLOBAL ENGINEERING KNOWLEDGE &amp; DESIGN INTELLIGENCE</h3><p>Source-aware design requirement checks, jurisdiction profiles, reviewed rule packs and DXF/report detail traceability.</p></div><span class="tvx-gekdis-version">v200</span></div><div class="tvx-gekdis-policy"><b>ENGINEERING GOVERNANCE</b><span>No copyrighted books are bundled. Generic checks are not code clauses. Code-specific numeric rules remain HOLD until the exact source/edition/clause is reviewed and a dedicated verified discipline solver adapter is connected. No geometry or design values are fabricated.</span></div><div class="tvx-gekdis-config"><div><label for="tvxGekdisJurisdiction">Project jurisdiction</label><select id="tvxGekdisJurisdiction">${jOpts}</select></div><div><label for="tvxGekdisPrimaryProfile">Primary code / design basis profile</label><select id="tvxGekdisPrimaryProfile">${pOpts}</select></div><div><label for="tvxGekdisSupplementaryProfiles">Supplementary technical references · optional</label><select id="tvxGekdisSupplementaryProfiles" multiple size="3">${sOpts}</select><small class="tvx-gekdis-small-note">Reference only; do not treat another jurisdiction's standard as locally adopted without authority confirmation.</small></div><div><label for="tvxGekdisReviewer">Reviewer name / professional identifier</label><input id="tvxGekdisReviewer" type="text" maxlength="100" placeholder="Required before marking a rule pack reviewed"></div></div><div id="tvxGekdisProfileStatus" class="tvx-gekdis-profile-status"></div><div class="tvx-gekdis-actions"><button type="button" class="tvx-gekdis-primary" id="tvxGekdisPreflight">RUN KNOWLEDGE &amp; DRAWING PREFLIGHT</button><button type="button" id="tvxGekdisTemplate">DOWNLOAD RULE-PACK JSON TEMPLATE</button><label class="tvx-gekdis-import">IMPORT LICENSED RULE-PACK JSON<input id="tvxGekdisImport" type="file" accept="application/json,.json"></label><span id="tvxGekdisStatus" role="status" aria-live="polite">Knowledge library ready.</span></div><div id="tvxGekdisMetrics" class="tvx-gekdis-metrics"></div><details class="tvx-gekdis-details" open><summary>01 / OFFICIAL KNOWLEDGE SOURCE REGISTER</summary><div id="tvxGekdisSources" class="tvx-gekdis-sources"></div></details><details class="tvx-gekdis-details"><summary>02 / USER-SUPPLIED LICENSED RULE PACKS</summary><div id="tvxGekdisPacks" class="tvx-gekdis-packs"></div></details><details class="tvx-gekdis-details"><summary>03 / LIVE PRE-FLIGHT PREVIEW</summary><div id="tvxGekdisPreview" class="tvx-gekdis-preview"><div class="tvx-gekdis-empty">Run preflight to inspect the current code-basis and source-record state.</div></div></details><div class="tvx-gekdis-footer">OUTPUT: SOURCE REGISTER + RULE REGISTER + HTML REPORT + JSON TRACE + A3 R12-MM DETAIL-REQUIREMENT SHEETS · DESIGN/CONSTRUCTION APPROVAL IS NEVER AUTOMATIC</div></section>`;
  }
  function mount(env=root) {
    if(state.mounted||!env?.document)return false;
    const page=env.document.getElementById('page-engineering'); if(!page)return false;
    if($(HOST_ID)){state.mounted=true;return true;}
    const holder=env.document.createElement('div'); holder.innerHTML=panelMarkup(); const panel=holder.firstElementChild;
    const eivos=env.document.getElementById('tvxEivosV130');
    const output=env.document.getElementById('tvxEngineeringOutputCommandCenter');
    const anchor=eivos||output;
    if(anchor)anchor.insertAdjacentElement('afterend',panel); else page.appendChild(panel);
    state.mounted=true; updateSelects(); renderSources(); renderPacks(); renderStatus();
    $('tvxGekdisJurisdiction')?.addEventListener('change',e=>{const j=e.target.value;const suggested=(catalog.jurisdictions||[]).find(x=>x.id===j)?.defaultCodeProfile||'UNSELECTED';$('tvxGekdisPrimaryProfile').value=suggested;setConfig({jurisdiction:j,primaryProfile:suggested});});
    $('tvxGekdisPrimaryProfile')?.addEventListener('change',e=>{const p=profileById(e.target.value);setConfig({primaryProfile:e.target.value,jurisdiction:p?.jurisdiction||state.config.jurisdiction});const j=$('tvxGekdisJurisdiction');if(j&&p?.jurisdiction)j.value=p.jurisdiction;});
    $('tvxGekdisSupplementaryProfiles')?.addEventListener('change',e=>{setConfig({supplementaryProfiles:Array.from(e.target.selectedOptions||[]).map(option=>option.value)});});
    $('tvxGekdisPreflight')?.addEventListener('click',()=>{try{runPreflight();}catch(e){setMessage(e.message,'error');}});
    $('tvxGekdisTemplate')?.addEventListener('click',()=>downloadJson('GEKDIS-USER-LICENSED-RULE-PACK-TEMPLATE-v200.json',rulePackTemplate()));
    $('tvxGekdisImport')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const result=await importRulePackFile(file);renderPacks();setMessage(`Imported ${result.ruleCount} rule(s) as ${result.status}.`);}catch(err){setMessage(err.message,'error');}finally{e.target.value='';}});
    env.addEventListener('terravex:gekdis-profile-changed',()=>{state.lastEvaluation=null;renderStatus();});
    return true;
  }
  function getStatus() { return {version:VERSION,mounted:state.mounted,config:getConfig(),customRulePackCount:state.customPacks.length,reviewedRulePackCount:getActivePacks().length,lastMessage:state.lastMessage,lastError:state.lastError,hasEvaluation:!!state.lastEvaluation,sourceCount:catalog.sources?.length||0,builtinRuleCount:BUILTIN_RULES.length}; }
  const api={version:VERSION,mount,getStatus,getCatalog:()=>clone(catalog),getConfig,getProfileFingerprint,setConfig,validateRulePack,importRulePackObject,importRulePackFile,reviewRulePack,evaluate,runPreflight,buildPackageArtifacts,rulePackTemplate,BUILTIN_RULES:()=>clone(BUILTIN_RULES),DISCIPLINES:()=>clone(DISCIPLINES),_test:{parseDxfStats,r12SheetDxf,fileKind,hash32,stable}};
  return api;
});
