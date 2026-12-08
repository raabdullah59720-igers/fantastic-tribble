/* TERRAVEX v149 — Building Design Input → Live Monitor → Field Output bridge.
 * Captures current engineering inputs, renders a readable monitor register,
 * plots only explicitly declared MODEL-LOCAL XYZ markers inside the current plot,
 * and packages complete input/evidence/readiness schedules. Presence is not approval.
 */
(function (root) {
  'use strict';
  if (!root || !root.document || root.TERRAVEX_FIELD_DESIGN_BRIDGE_V149) return;
  const doc = root.document;
  const $ = id => doc.getElementById(id);
  const VERSION = '149.0.0';
  const PAGE_IDS = [
    'page-engineering','page-engworkspace','page-aecworkbench','page-tabges','page-designhub',
    'page-mepfire','page-bimcoord','page-qs','page-handover','page-siteops','page-qaqc',
    'page-civil','page-structural','page-geotechnical','page-architecture'
  ];
  const MAX_FIELDS = 2400, MAX_VALUE = 8000, MAX_SPATIAL_MARKERS = 250;
  let cached = null, refreshTimer = 0, refreshSequence = 0, lastUIHash = '';
  let lastCollectionMeta = {totalCandidateFields:0,truncatedFieldCount:0,truncatedValueCount:0};
  // Keep the monitor overlay minimized by default so it never hides the building on first use.
  // User preference persists across bridge refreshes and page reloads when storage is available.
  const PANEL_STATE_KEY = 'terravex-field-design-input-panel-collapsed-v151';
  function readPanelCollapsedState() {
    try {
      const saved = root.localStorage && root.localStorage.getItem(PANEL_STATE_KEY);
      if (saved === 'expanded') return false;
      if (saved === 'collapsed') return true;
    } catch (_) {}
    return true;
  }
  let panelCollapsed = readPanelCollapsedState();
  function applyPanelCollapsedState(panel, button) {
    if (!panel) return;
    panel.classList.toggle('is-collapsed', panelCollapsed);
    if (!button) return;
    button.textContent = panelCollapsed ? 'INPUTS +' : 'MIN −';
    button.setAttribute('aria-expanded', panelCollapsed ? 'false' : 'true');
    button.setAttribute('aria-label', panelCollapsed ? 'Expand building input layers' : 'Minimize building input layers');
    button.title = panelCollapsed ? 'Show building input layers' : 'Minimize building input layers';
  }
  function setPanelCollapsedState(next, panel, button) {
    panelCollapsed = !!next;
    applyPanelCollapsedState(panel, button);
    try { root.localStorage && root.localStorage.setItem(PANEL_STATE_KEY, panelCollapsed ? 'collapsed' : 'expanded'); } catch (_) {}
  }
  const FIELD_INPUT_DRIVER_IDS = new Set([
    'engFloors','engUse','engGeometry','engLayoutStyle','engProjectTitle','engDimA','engDimB',
    'engFloorHeight','engCoverage','engFarLimit','engCoverageLimit','engHeightLimit','engGlazingRatio',
    'tvxManualDimensionsEnabled','tvxManualDimA','tvxManualDimB','tvxManualFloorHeight','tvxManualCoverage',
    'engLatitude','engLongitude','tvxGridX','tvxGridY'
  ]);
  const GROUPS = [
    { id:'project-basis', title:'Project & design basis', patterns:[/project|building use|occupancy|design life|importance|authority|jurisdiction|code|standard|criteria|performance/i], evidence:['building_design_criteria'] },
    { id:'survey-site', title:'Survey, boundary & levels', patterns:[/survey|topograph|boundary|benchmark|datum|crs|coordinate|north|level|contour|elevation|setting out|control point/i], evidence:['survey_topography'] },
    { id:'site-context', title:'Access, adjacent assets & utilities', patterns:[/access|road|setback|easement|adjacent|neighbour|utility|drainage|service|right.of.way|entry|exit/i], evidence:['adjacent_structure','utility_infrastructure'] },
    { id:'geotechnical-foundation', title:'Geotechnical & foundation', patterns:[/soil|borehole|spt|cpt|groundwater|geotech|foundation|pile|bearing|q.?allow|raft|footing|subsoil|strata/i], evidence:['geotechnical_investigation'] },
    { id:'climate-hazard', title:'Climate & hazard basis', patterns:[/wind|seismic|earthquake|flood|rain|temperature|climate|hazard|storm|water level|surge/i], evidence:['climate_hazard'] },
    { id:'architecture-life-safety', title:'Architecture, accessibility & life safety', patterns:[/room|area|corridor|stair|lift|elevator|accessibility|egress|exit|fire separation|occupancy|facade|window|glazing|daylight|balcony|ramp/i], evidence:[] },
    { id:'structural-design', title:'Structural system, grids & loads', patterns:[/structural|load|dead|live|wind load|seismic load|combination|grid|bay|span|beam|column|slab|shear|moment|reinforcement|rebar|steel|concrete|member/i], evidence:['structural_load_register'] },
    { id:'mep-fire', title:'MEP, electrical & fire services', patterns:[/mep|electrical|power|water|plumbing|sanitary|sewer|hvac|ventilation|duct|sprinkler|hydrant|detector|fire alarm|riser|shaft|pump/i], evidence:[] },
    { id:'materials-qaqc', title:'Materials, tests & QA/QC', patterns:[/material|grade|batch|certificate|test|inspection|acceptance|ncr|witness|quality|weld|cube|cylinder|mill certificate/i], evidence:['material_batch_test','quality_test_inspection'] },
    { id:'construction-safety', title:'Construction method, temporary works & safety', patterns:[/construction|method statement|sequence|hold point|temporary works|plant|equipment|risk assessment|safety|permit|scaffold|lifting|excavation|piling method/i], evidence:['construction_method'] },
    { id:'quantity-bim-cad', title:'Quantities, BIM/CAD & coordination', patterns:[/boq|quantity|takeoff|rate|cost|estimate|pricing|bim|ifc|cad|drawing|revision|clash|coordination|schedule|procurement/i], evidence:[] }
  ];
  const REQUIRED_CHECKS = [
    ['Project use / occupancy',/building use|occupancy|engUse|tvxMansionBuildingUse/i],
    ['Authority / adopted code / design basis',/authority|jurisdiction|code|standard|design basis|criteria/i],
    ['Survey boundary / dimensions',/survey|boundary|plot|dimension|engDimA|engDimB|latitude|longitude/i],
    ['Horizontal CRS / datum / project origin',/horizontalcrs|crs|coordinate reference|horizontal datum|project origin|local grid/i],
    ['Vertical datum / benchmark / levels',/vertical datum|benchmark|reduced level|contour|topograph|ground level/i],
    ['Geotechnical investigation / groundwater',/borehole|spt|cpt|soil|groundwater|geotechnical/i],
    ['Structural system / load cases / combinations',/structural system|load case|load type|dead load|live load|combination/i],
    ['Material grades / test evidence',/material|concrete grade|steel grade|rebar grade|batch|certificate|test method/i],
    ['Egress / accessibility / fire strategy',/egress|exit|accessibility|fire|stair|corridor/i],
    ['MEP routes / capacities / equipment basis',/mep|electrical|plumbing|hvac|ventilation|water|sprinkler|hydrant/i],
    ['Adjacent structures / existing utilities',/adjacent|utility|underground|overhead|service alignment/i],
    ['Construction method / temporary works / risk',/method statement|temporary works|sequence|risk assessment|permit|safety/i],
    ['Inspection / test / acceptance / NCR',/inspection|acceptance criteria|test result|ncr|witness/i],
    ['Drawing revision / quantity basis / coordination',/drawing revision|revision|boq|quantity|bim|ifc|clash/i],
    ['Site drainage / stormwater / flood route',/drainage|stormwater|surface water|flood route|outfall|detention|retention/i],
    ['Emergency access / fire appliance access',/fire appliance|emergency access|fire tender|fire truck|ambulance access|access road|turning radius/i],
    ['Environmental / energy / thermal performance',/energy performance|thermal|insulation|solar gain|daylight|air quality|noise|acoustic|environmental constraint/i],
    ['Commissioning / handover / maintenance',/commissioning|handover|operation and maintenance|o\s*&\s*m|asset register|maintenance plan/i]
  ];
  const SENSITIVE_RE = /password|passwd|secret|token|csrf|session.?id|api.?key|auth.?key|credential|private.?key/i;
  const EMPTY_RE = /^(?:\s*|select(?: an)? option|choose\.\.\.|-- select --|not set|n\/a)$/i;
  const text = v => String(v == null ? '' : v);
  const esc = s => text(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stable = value => {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stable(value[k])).join(',') + '}';
  };
  function hash32(input) { let h=0x811c9dc5; for(let i=0;i<input.length;i++){h^=input.charCodeAt(i);h=Math.imul(h,0x01000193);} return ('00000000'+(h>>>0).toString(16)).slice(-8); }
  function clone(value, fallback=null) { try { return JSON.parse(JSON.stringify(value)); } catch (_) { return fallback; } }
  function labelFor(el) {
    const candidates=[];
    try { if(el.labels) Array.from(el.labels).forEach(x=>candidates.push(x.textContent)); } catch (_) {}
    if(el.id) { const escaped=(root.CSS&&root.CSS.escape)?root.CSS.escape(el.id):el.id.replace(/[^A-Za-z0-9_-]/g,'\\$&'); const l=doc.querySelector('label[for="'+escaped+'"]'); if(l)candidates.push(l.textContent); }
    candidates.push(el.getAttribute('aria-label'),el.getAttribute('title'));
    const parent=el.closest('.field,.form-group,.input-group,.control-group,.eng-field,.tvx-field,.form-row');
    if(parent) { const l=parent.querySelector('label,.field-label,.form-label,legend'); if(l)candidates.push(l.textContent); }
    const raw=candidates.find(x=>text(x).trim());
    return text(raw || el.id || el.name || 'Unnamed input').replace(/\s+/g,' ').trim().slice(0,180);
  }
  function pageTitle(pageId) {
    const page=$(pageId); if(!page)return pageId;
    const h=page.querySelector('h1,h2,h3,.page-head h2,.page-head h3');
    return text(h&&h.textContent||pageId).replace(/\s+/g,' ').trim().slice(0,120);
  }
  function groupFor(page,id,label) {
    const probe=(page+' '+id+' '+label).toLowerCase();
    if(/geotech|soil|borehole|spt|cpt|groundwater|foundation|pile/.test(probe))return 'geotechnical-foundation';
    if(/mep|electrical|plumbing|hvac|ventilation|sprinkler|hydrant|fire/.test(probe))return 'mep-fire';
    if(/qaqc|inspection|test|material|batch|certificate|ncr|quality/.test(probe))return 'materials-qaqc';
    if(/siteops|construction|temporary|method|plant|safety|permit|risk/.test(probe))return 'construction-safety';
    if(/survey|site|boundary|coordinate|datum|benchmark|utility|adjacent|access|road|drain/.test(probe))return 'survey-site';
    if(/load|struct|rebar|reinforc|beam|column|slab|grid|span|member|frame/.test(probe))return 'structural-design';
    if(/room|architecture|stair|lift|egress|occupancy|facade|window|glazing|corridor|area/.test(probe))return 'architecture-life-safety';
    if(/boq|quantity|rate|cost|estimate|bim|ifc|cad|drawing|revision|clash/.test(probe))return 'quantity-bim-cad';
    if(/climate|hazard|wind|seismic|flood|rain|storm|earthquake/.test(probe))return 'climate-hazard';
    if(/project|engProject|engUse|engFloors|engGeometry|engDim|tvxMansionCode|authority|jurisdiction|designlife|importance/.test(probe))return 'project-basis';
    return 'project-basis';
  }
  function normalizeField(el,pageId) {
    const contentEditable=!!(el&&el.isContentEditable);
    const type=contentEditable?'contenteditable':text(el.type||el.tagName).toLowerCase();
    const key=text(el.id||el.name||el.getAttribute('data-field-key')||'').trim();
    if(!key||type==='password'||type==='file'||type==='submit'||type==='button'||type==='reset'||type==='hidden')return null;
    if(SENSITIVE_RE.test(key+' '+text(el.name)+' '+text(el.getAttribute('aria-label'))+' '+text(el.getAttribute('placeholder'))))return null;
    if(el.disabled||el.closest('#tvxUniversalEngineeringCoreV125,#tvxFieldDesignInputPanelV149,.tvx-field-input-panel-v149,[data-tvxfip-ui]'))return null;
    let value;
    if(type==='checkbox')value=!!el.checked;
    else if(type==='radio'){if(!el.checked)return null;value=text(el.value);}
    else if(el.tagName==='SELECT'){
      const selected=el.selectedOptions?Array.from(el.selectedOptions):[];
      value=selected.map(opt=>{const v=text(opt.value);const label=text(opt.textContent).trim();return v&&label&&v!==label?v+' · '+label:(v||label);}).join(' | ')||text(el.value);
    } else if(contentEditable)value=text(el.textContent).trim();
    else value=text(el.value);
    const valueTruncated=typeof value==='string'&&value.length>MAX_VALUE;
    if(valueTruncated)value=value.slice(0,MAX_VALUE);
    const label=labelFor(el);
    if(SENSITIVE_RE.test(label))return null;
    const provided=type==='checkbox'?!!value:!EMPTY_RE.test(text(value));
    const groupId=groupFor(pageId,key,label);
    const unit=text(el.getAttribute('data-unit')||el.dataset?.unit||'');
    return {page:pageId,pageTitle:pageTitle(pageId),id:key,name:text(el.name||''),label,type,value,valueTruncated,unit,provided,group:groupId,plotClass:FIELD_INPUT_DRIVER_IDS.has(key)?'MODEL_INPUT_DRIVER':(/coordinate|easting|northing|elevation|level|location|setout|grid/i.test(key+' '+label)?'POTENTIAL_SPATIAL_EVIDENCE':'DESIGN_METADATA')};
  }
  function activeEngineeringPageIds() {
    const ids=new Set(PAGE_IDS);
    const excluded=new Set(['page-igers','page-airquality','page-radiologicalsafety']);
    try{doc.querySelectorAll('[id^="page-"]').forEach(node=>{
      if(excluded.has(node.id))return;
      const title=pageTitle(node.id);
      if(/engineer|building|architect|structur|geotech|civil|mep|site|construct|qaqc|quality|safety|bim|quantity|handover|design|survey|project|utility|planning/i.test(title+' '+node.id))ids.add(node.id);
    });}catch(_){}
    return Array.from(ids);
  }
  function pageForNode(node) {
    let current=node;
    while(current&&current!==doc){if(current.id&&/^page-/.test(current.id))return current.id;current=current.parentElement;}
    return null;
  }
  function collectFields() {
    const fields=[];const seen=new Set();
    const core=root.TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125;
    try{
      const context=core?.collectCurrentContext?.();
      (context?.fields||[]).forEach(f=>{
        const fieldId=String(f.id||f.name||'').trim();
        const page=String(f.page||'engineering');
        const pageId=page.startsWith('page-')?page:'page-'+page;
        const key=pageId+'|'+fieldId;
        if(!fieldId||SENSITIVE_RE.test(fieldId+' '+String(f.name||''))||seen.has(key))return;
        let input=f.id?$(String(f.id)):null;
        if(!input&&f.name){try{input=$(pageId)?.querySelector('[name="'+String(f.name).replace(/["\\]/g,'\\$&')+'"]');}catch(_){}}
        if(input){const normalized=normalizeField(input,pageId);if(normalized){fields.push(normalized);seen.add(key);}return;}
        if(['password','file','hidden'].includes(String(f.type||'').toLowerCase()))return;
        const label=String(f.label||f.id||f.name||'');if(SENSITIVE_RE.test(label))return;
        const raw=f.value;const value=typeof raw==='string'?raw.slice(0,MAX_VALUE):raw;
        const valueTruncated=typeof raw==='string'&&raw.length>MAX_VALUE;
        const provided=typeof value==='boolean'?value:!EMPTY_RE.test(text(value));
        fields.push({page:pageId,pageTitle:pageTitle(pageId),id:fieldId,name:text(f.name),label,value,valueTruncated,type:text(f.type),unit:text(f.unit||''),provided,group:groupFor(pageId,fieldId,label),plotClass:FIELD_INPUT_DRIVER_IDS.has(fieldId)?'MODEL_INPUT_DRIVER':(/coordinate|easting|northing|elevation|level|location|setout|grid/i.test(fieldId+' '+label)?'POTENTIAL_SPATIAL_EVIDENCE':'DESIGN_METADATA')});seen.add(key);
      });
    }catch(_){}
    activeEngineeringPageIds().forEach(pageId=>{
      const page=$(pageId);if(!page)return;
      page.querySelectorAll('input[id],input[name],select[id],select[name],textarea[id],textarea[name],[contenteditable="true"][id],[contenteditable="true"][data-field-key]').forEach(el=>{
        const field=normalizeField(el,pageId);if(!field)return;
        const key=pageId+'|'+field.id;if(seen.has(key))return;
        fields.push(field);seen.add(key);
      });
    });
    const sorted=fields.sort((a,b)=>(a.page+'|'+a.group+'|'+a.label).localeCompare(b.page+'|'+b.group+'|'+b.label));
    lastCollectionMeta={totalCandidateFields:sorted.length,truncatedFieldCount:Math.max(0,sorted.length-MAX_FIELDS),truncatedValueCount:sorted.filter(f=>f.valueTruncated).length};
    return sorted.slice(0,MAX_FIELDS);
  }
  function filledFields(fields) { return (fields||[]).filter(f=>f.provided); }
  function fieldText(f) { return f.value===true?'YES':f.value===false?'NO':text(f.value||'NOT ENTERED'); }
  function groupReadiness(fields,evidence,readiness) {
    const filled=filledFields(fields), recordList=Array.isArray(evidence)?evidence:[];
    return GROUPS.map(group=>{
      const hits=filled.filter(f=>f.group===group.id || group.patterns.some(rx=>rx.test(f.id+' '+f.label+' '+f.pageTitle)));
      const evidenceRows=recordList.filter(r=>group.evidence.includes(r.evidenceCategory));
      const conflicted=evidenceRows.some(r=>r.conflictStatus==='CONFLICT_REQUIRES_ENGINEER_REVIEW'||r.qualityAssessment?.status==='BLOCKED_CONFLICT');
      const evidencePending=evidenceRows.length>0;
      const state=conflicted?'RECORDED · CONFLICT REVIEW REQUIRED':evidencePending?'EVIDENCE RECORDED · ENGINEER REVIEW PENDING':hits.length?'INPUTS CAPTURED · NOT VERIFIED':'MISSING / NOT ENTERED';
      return {id:group.id,title:group.title,status:state,inputCount:hits.length,evidenceCount:evidenceRows.length,evidenceCategories:group.evidence,fields:hits.map(f=>({id:f.id,label:f.label,value:fieldText(f),page:f.page}))};
    });
  }
  function criticalChecklist(fields,evidence) {
    const all=(fields||[]).filter(f=>f.provided).map(f=>f.id+' '+f.label+' '+f.pageTitle).join(' | ');
    const evidenceCats=new Set((evidence||[]).map(x=>x.evidenceCategory));
    return REQUIRED_CHECKS.map(([label,rx])=>{
      const inputMatch=rx.test(all);
      const evidenceMatch=(label.includes('Survey')&&evidenceCats.has('survey_topography'))
        ||(label.includes('Geotechnical')&&evidenceCats.has('geotechnical_investigation'))
        ||(label.includes('Structural')&&evidenceCats.has('structural_load_register'))
        ||(label.includes('Material')&&evidenceCats.has('material_batch_test'))
        ||(label.includes('Adjacent')&&(evidenceCats.has('adjacent_structure')||evidenceCats.has('utility_infrastructure')))
        ||(label.includes('Construction')&&evidenceCats.has('construction_method'))
        ||(label.includes('Inspection')&&evidenceCats.has('quality_test_inspection'));
      return {item:label,status:inputMatch?'INPUT PRESENT · VERIFY':evidenceMatch?'EVIDENCE RECORDED · REVIEW':'NOT RECORDED IN CURRENT INPUTS',inputMatch,evidenceMatch,applicability:'PROJECT / AUTHORITY DEPENDENT · ENGINEER TO CONFIRM'};
    });
  }
  function pointInPolygon(p,poly) {
    if(!Array.isArray(poly)||poly.length<3)return false;
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[i],b=poly[j];
      if(((a[1]>p[1])!==(b[1]>p[1]))&&(p[0]<(b[0]-a[0])*(p[1]-a[1])/((b[1]-a[1])||1e-30)+a[0]))inside=!inside;
    }
    return inside;
  }
  function parseModelLocalXYZ(value) {
    const s=text(value).trim();
    const m=s.match(/^(?:MODEL[- ]LOCAL|MODEL GRID)\s*[:;]?\s*X\s*=\s*(-?\d+(?:\.\d+)?)\s*[,; ]+\s*Y\s*=\s*(-?\d+(?:\.\d+)?)\s*[,; ]+\s*Z\s*=\s*(-?\d+(?:\.\d+)?)\s*$/i);
    return m?{x:Number(m[1]),y:Number(m[2]),z:Number(m[3])}:null;
  }
  function buildSpatialFeatures(fields,view) {
    const features=[],blocked=[]; const poly=Array.isArray(view?.plot)?view.plot:null; const segments=[];
    for(const f of fields||[]){
      const xyz=parseModelLocalXYZ(f.value); if(!xyz)continue;
      const feature={id:f.id,label:f.label,page:f.page,point:xyz,status:'NOT PLOTTED'};
      if(!poly||poly.length<3){feature.status='HOLD · NO VALID MODEL PLOT';blocked.push(feature);continue;}
      if(![xyz.x,xyz.y,xyz.z].every(Number.isFinite)){feature.status='HOLD · INVALID XYZ';blocked.push(feature);continue;}
      if(!pointInPolygon([xyz.x,xyz.y],poly)){feature.status='HOLD · OUTSIDE CURRENT PLOT';blocked.push(feature);continue;}
      let r=Math.max(.2,Math.min(Number(view.plotAreaM2||100),500)*.0018);
      while(r>.01&&(!pointInPolygon([xyz.x-r,xyz.y],poly)||!pointInPolygon([xyz.x+r,xyz.y],poly)||!pointInPolygon([xyz.x,xyz.y-r],poly)||!pointInPolygon([xyz.x,xyz.y+r],poly)))r*=.5;
      if(r<=.01){feature.status='HOLD · MARKER WOULD CROSS PLOT BOUNDARY';blocked.push(feature);continue;}
      const color=f.group==='geotechnical-foundation'?[1,.68,.28,1]:f.group==='site-context'?[.2,.86,.94,1]:f.group==='survey-site'?[.35,1,.68,1]:[.84,.68,1,1];
      function v(x,y,z){segments.push(x,y,z,color[0],color[1],color[2],color[3]);}
      function line(a,b){v(a[0],a[1],a[2]);v(b[0],b[1],b[2]);}
      line([xyz.x-r,xyz.y,xyz.z],[xyz.x+r,xyz.y,xyz.z]);
      line([xyz.x,xyz.y-r,xyz.z],[xyz.x,xyz.y+r,xyz.z]);
      line([xyz.x,xyz.y,xyz.z-r],[xyz.x,xyz.y,xyz.z+r]);
      feature.status='PLOTTED · MODEL-LOCAL XYZ';feature.color=color;feature.markerRadius=r;features.push(feature);
      if(features.length>=MAX_SPATIAL_MARKERS)break;
    }
    return {features,blocked,vertices:segments,segmentCount:segments.length/14,rule:'Only explicit MODEL-LOCAL / MODEL GRID XYZ triples are plotted, and only when the XY point lies inside the current monitor plot polygon. No WGS84/CRS transformation or assumed coordinate origin is performed.'};
  }
  function cloneBounded(value,limits={}) {
    const budget={nodes:0,maxNodes:limits.maxNodes||1400,maxDepth:limits.maxDepth||8,maxArray:limits.maxArray||240,maxKeys:limits.maxKeys||180,maxString:limits.maxString||3000,truncated:false};
    function walk(v,depth){
      budget.nodes++;
      if(budget.nodes>budget.maxNodes||depth>budget.maxDepth){budget.truncated=true;return '[TRUNCATED: SNAPSHOT SIZE LIMIT]';}
      if(v===null||typeof v==='boolean'||typeof v==='number')return v;
      if(typeof v==='string')return v.length>budget.maxString?(budget.truncated=true,v.slice(0,budget.maxString)+' [TRUNCATED]'):v;
      if(Array.isArray(v))return v.slice(0,budget.maxArray).map(x=>walk(x,depth+1)).concat(v.length>budget.maxArray?(budget.truncated=true,['[TRUNCATED '+(v.length-budget.maxArray)+' ITEMS]']):[]);
      if(typeof v==='object'){
        const out={};const keys=Object.keys(v).slice(0,budget.maxKeys);
        keys.forEach(k=>{try{const x=v[k];if(typeof x!=='function')out[k]=walk(x,depth+1);}catch(_){out[k]='[UNAVAILABLE]';}});
        if(Object.keys(v).length>keys.length){budget.truncated=true;out.__truncatedKeys=Object.keys(v).length-keys.length;}
        return out;
      }
      return text(v);
    }
    const result=walk(value,0);
    return {value:result,truncated:budget.truncated,nodeCount:Math.min(budget.nodes,budget.maxNodes)};
  }
  function summarizeModule(api,methodNames) {
    if(!api)return null; const out={available:true};
    methodNames.forEach(name=>{try{if(typeof api[name]==='function'){const raw=api[name]();const bounded=cloneBounded(raw);out[name]=bounded.value;if(bounded.truncated)out[name+'SnapshotTruncated']=true;}}catch(e){out[name+'Error']=text(e.message||e);}});
    return out;
  }
  function captureMonitor() {
    const monitor=root.TERRAVEX_LIVE_3D_MONITOR;
    let view=null,status=null;
    try{view=monitor?.getViewGeometry?.()||null;}catch(_){}
    try{status=monitor?.getStatus?.()||null;}catch(_){}
    const summary=view?{
      style:view.style,floorIndex:view.floorIndex,units:view.units,floors:view.floors,floorHeightM:view.floorHeightM,totalHeightM:view.totalHeightM,
      inputDimensionA:view.inputDimensionA,inputDimensionB:view.inputDimensionB,dimensionUnits:view.dimensionUnits,
      plotAreaM2:view.plotAreaM2,plotPerimeterM:view.plotPerimeterM,footprintAreaM2:view.footprintAreaM2,grossFloorAreaM2:view.grossFloorAreaM2,far:view.far,
      footprintShape:view.footprintShape,footprintGeometryValidation:view.footprintGeometryValidation,modelRevision:view.modelRevision,sourceCreatedAt:view.sourceCreatedAt,
      meshTriangles:Array.isArray(view.meshVertices)?view.meshVertices.length/21:0,displayedLineSegments:Array.isArray(view.displayLineVertices)?view.displayLineVertices.length/14:0,
      roomGeometryStatus:view.roomGeometryStatus,selection:view.selection||null,measurement:view.measurement||null,availability:view.availability||null,engine:view.engine
    }:null;
    return {view,summary,status};
  }
  function safeModuleSnapshots() {
    return {
      geotechnical:summarizeModule(root.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109,['getStatus']),
      workspace:summarizeModule(root.TERRAVEX_ENGINEERING_WORKSPACE,['getDisciplineSnapshot']),
      mansion:summarizeModule(root.TERRAVEX_MANSION_STUDIO,['status']),
      floors:summarizeModule(root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111,['getSnapshot']),
      reinforcement:summarizeModule(root.TERRAVEX_REINFORCEMENT_STUDIO,['status']),
      pileSite:summarizeModule(root.TERRAVEX_PILE_SITE_INTELLIGENCE_V108,['getContext']),
      automation:summarizeModule(root.TERRAVEX_ENGINEERING_AUTOMATION,['getStudioAudit']),
      solver:summarizeModule(root.TERRAVEX_ENGINEERING_SOLVER_CORE,['getState'])
    };
  }
  async function captureSnapshot(options={}) {
    const seq=++refreshSequence;
    const core=root.TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125;
    const evidenceApi=root.TERRAVEX_PROJECT_ENGINEERING_EVIDENCE_V126;
    let currentContext=null; try{currentContext=core?.collectCurrentContext?.()||null;}catch(_){}
    const fields=collectFields();
    const model=options.model||root.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.()||null;
    const projectId=currentContext?.projectId||model?.projectId||model?.id||'';
    let projectBasis=null,materials=[],evidence=[],disciplineReadiness={};
    const jobs=[];
    if(core?.getProjectBasis)jobs.push(Promise.resolve(core.getProjectBasis(projectId||undefined)).then(x=>{projectBasis=x;}).catch(()=>{}));
    if(core?.listMaterials)jobs.push(Promise.resolve(core.listMaterials(projectId||undefined)).then(x=>{materials=x||[];}).catch(()=>{}));
    if(evidenceApi?.list)jobs.push(Promise.resolve(evidenceApi.list(projectId||undefined)).then(x=>{evidence=x||[];}).catch(()=>{}));
    else if(core?.listEvidence)jobs.push(Promise.resolve(core.listEvidence(projectId||undefined)).then(x=>{evidence=x||[];}).catch(()=>{}));
    if(evidenceApi?.allReadiness)jobs.push(Promise.resolve(evidenceApi.allReadiness(projectId||undefined)).then(x=>{disciplineReadiness=x||{};}).catch(()=>{}));
    await Promise.all(jobs);
    if(seq!==refreshSequence) return cached;
    const monitor=captureMonitor();
    const spatial=buildSpatialFeatures(fields,monitor.view);
    const readiness=groupReadiness(fields,evidence,disciplineReadiness);
    const checklist=criticalChecklist(fields,evidence);
    const entered=filledFields(fields);
    const snapshots=safeModuleSnapshots();
    const modelSummary=model?{
      projectTitle:model.projectTitle||model.buildingName||currentContext?.projectName||'Unspecified project',
      buildingUse:model.buildingUse||model.use||null,shape:model.shape||model.footprintShape||null,
      floors:model.floors??null,floorHeightM:model.floorHeight??null,totalHeightM:model.height??null,
      dimensionA:model.dimA??model.inputDimensionA??null,dimensionB:model.dimB??model.inputDimensionB??null,
      plotAreaM2:model.plotArea??model.plotAreaM2??null,footprintAreaM2:model.footprint??model.footprintAreaM2??null,
      grossFloorAreaM2:model.gfa??model.grossFloorAreaM2??null,coveragePercent:model.coverage??null,far:model.far??null,
      modelRevision:model.modelRevision||model.revision||null,createdAt:model.createdAt||null
    }:null;
    const evidenceSummary={recordCount:evidence.length,byCategory:evidence.reduce((o,r)=>{o[r.evidenceCategory]=(o[r.evidenceCategory]||0)+1;return o;},{}),pendingReview:evidence.filter(r=>r.engineerReviewStatus!=='REVIEWED').length,conflicts:evidence.filter(r=>r.conflictStatus==='CONFLICT_REQUIRES_ENGINEER_REVIEW').length,sourceFileContentValidated:evidence.filter(r=>r.sourceFileContentValidated===true).length};
    const payloadForFingerprint={projectId,fields:fields.map(f=>({page:f.page,id:f.id,value:f.value,provided:f.provided})),basis:projectBasis,materials:materials.map(x=>({id:x.id,materialType:x.materialType,grade:x.grade,batchLot:x.batchLot,updatedAt:x.updatedAt||x.registeredAt})),evidence:evidence.map(x=>({id:x.id,category:x.evidenceCategory,revision:x.revision,updatedAt:x.registeredAt,status:x.qualityAssessment?.status,conflict:x.conflictStatus})),model:modelSummary,monitor:monitor.summary};
    const inputFingerprint='TVX-FIELD149-'+hash32(stable(payloadForFingerprint));
    const snapshot={schema:'terravex.building-design-field-input-bridge.v149',version:VERSION,capturedAt:new Date().toISOString(),projectId:projectId||null,projectName:currentContext?.projectName||modelSummary?.projectTitle||'Unspecified project',inputFingerprint,fields,enteredFieldCount:entered.length,allFieldCount:fields.length,captureLimits:{maxFields:MAX_FIELDS,maxValueCharacters:MAX_VALUE,totalCandidateFields:lastCollectionMeta.totalCandidateFields,truncatedFieldCount:lastCollectionMeta.truncatedFieldCount,truncatedValueCount:lastCollectionMeta.truncatedValueCount},projectBasis:clone(projectBasis),materials:clone(materials)||[],evidence:clone(evidence)||[],evidenceSummary,disciplineReadiness:clone(disciplineReadiness)||{},fieldReadiness:readiness,criticalChecklist:checklist,model:modelSummary,monitor:monitor.summary,monitorStatus:clone(monitor.status),spatialPlotting:{features:spatial.features,blocked:spatial.blocked,segmentCount:spatial.segmentCount,rule:spatial.rule},moduleSnapshots:snapshots,notes:[
      'Every captured field is a source input snapshot; a populated field is not verified design data.',
      'Only geometry-driving inputs affect the current Section 01 model. Other values are shown as monitor annotations and exported input/evidence schedules.',
      'Only explicit MODEL-LOCAL / MODEL GRID XYZ triples inside the current plot are plotted as spatial markers. No coordinate transformation is performed.',
      'Evidence registry entries are metadata and remain pending professional review unless their source workflow states otherwise.',
      'Readiness categories are a screening checklist; project-specific applicability and adopted authority requirements must be confirmed by the responsible design team.'
    ]};
    if(seq===refreshSequence){cached=snapshot;}
    return snapshot;
  }
  function getFingerprintContext() {
    const live=collectFields().map(f=>({page:f.page,id:f.id,value:f.value,provided:f.provided}));
    return {version:VERSION,inputFingerprint:cached?.inputFingerprint||null,liveInputFingerprint:'TVX-LIVE-FIELD149-'+hash32(stable(live)),enteredFieldCount:filledFields(live.map(f=>({provided:f.provided}))).length,allFieldCount:live.length,captureLimits:clone(lastCollectionMeta),evidenceCount:cached?.evidenceSummary?.recordCount||0,monitorRevision:cached?.monitor?.modelRevision||null,spatialMarkerCount:cached?.spatialPlotting?.features?.length||0};
  }
  function groupFields(fields) {
    const groups=new Map();
    (fields||[]).forEach(f=>{if(!groups.has(f.group))groups.set(f.group,[]);groups.get(f.group).push(f);});
    return Array.from(groups.entries()).map(([id,items])=>({group:GROUPS.find(g=>g.id===id)||{id,title:id},items}));
  }
  function renderMonitorPanel(snapshot) {
    const host=$('tvxLive3dViewport'); if(!host)return false;
    let panel=$('tvxFieldDesignInputPanelV149');
    if(!panel){
      panel=doc.createElement('aside');panel.id='tvxFieldDesignInputPanelV149';panel.className='tvx-field-input-panel-v149';panel.setAttribute('aria-label','Live building design input register');
      host.appendChild(panel);
    }
    const groups=groupFields(snapshot.fields); const entered=filledFields(snapshot.fields);
    const summary=snapshot.fieldReadiness.reduce((o,g)=>{o[g.status]=(o[g.status]||0)+1;return o;},{});
    const statusText=snapshot.monitor?'MODEL LINKED':'WAITING FOR LIVE MODEL';
    const header=doc.createElement('div');header.className='tvx-fip-head';
    const heading=doc.createElement('div');heading.className='tvx-fip-title';heading.textContent='BUILDING INPUT LAYERS · v149';
    const stat=doc.createElement('div');stat.className='tvx-fip-stat';stat.textContent=entered.length+' inputs · '+snapshot.spatialPlotting.features.length+' spatial markers · '+statusText+(snapshot.captureLimits.truncatedFieldCount?' · '+snapshot.captureLimits.truncatedFieldCount+' fields not captured due to limit':'')+(snapshot.captureLimits.truncatedValueCount?' · '+snapshot.captureLimits.truncatedValueCount+' long values truncated':'');
    const toggle=doc.createElement('button');
    toggle.type='button';toggle.className='tvx-fip-toggle';toggle.setAttribute('data-tvxfip-toggle','true');
    toggle.addEventListener('click',event=>{
      if(event&&event.preventDefault)event.preventDefault();
      if(event&&event.stopPropagation)event.stopPropagation();
      setPanelCollapsedState(!panelCollapsed,panel,toggle);
    });
    header.append(heading,stat,toggle);
    const body=doc.createElement('div');body.className='tvx-fip-body';body.id='tvxFieldDesignInputPanelBodyV151';
    const quick=doc.createElement('div');quick.className='tvx-fip-quick';
    const priority=entered.filter(f=>FIELD_INPUT_DRIVER_IDS.has(f.id)).slice(0,8);
    const remaining=entered.filter(f=>!FIELD_INPUT_DRIVER_IDS.has(f.id)).slice(0,6);
    [...priority,...remaining].slice(0,10).forEach(f=>{const row=doc.createElement('div');row.className='tvx-fip-row';const k=doc.createElement('b');k.textContent=f.label;const v=doc.createElement('span');v.textContent=fieldText(f).slice(0,130);row.append(k,v);quick.appendChild(row);});
    const detail=doc.createElement('details');detail.className='tvx-fip-details';
    const sum=doc.createElement('summary');sum.textContent='ALL INPUTS & FIELD CHECKS · '+snapshot.allFieldCount+' captured / '+snapshot.criticalChecklist.filter(x=>x.status.startsWith('NOT RECORDED')).length+' checklist gaps';detail.appendChild(sum);
    groups.forEach(group=>{
      const section=doc.createElement('details');section.className='tvx-fip-group';
      const s=doc.createElement('summary');s.textContent=group.group.title+' · '+group.items.filter(f=>f.provided).length+'/'+group.items.length+' filled';section.appendChild(s);
      group.items.forEach(f=>{const row=doc.createElement('div');row.className='tvx-fip-detail-row';const label=doc.createElement('span');label.textContent=f.label+' ('+f.id+')';const value=doc.createElement('b');value.textContent=fieldText(f).slice(0,200)+(f.valueTruncated?' [VALUE TRUNCATED IN REGISTER]':'');row.append(label,value);section.appendChild(row);});
      detail.appendChild(section);
    });
    const readiness=doc.createElement('div');readiness.className='tvx-fip-checks';
    snapshot.criticalChecklist.forEach(item=>{const r=doc.createElement('div');r.className='tvx-fip-check '+(item.status.startsWith('NOT RECORDED')?'is-missing':'is-recorded');r.textContent=item.item+' · '+item.status;readiness.appendChild(r);});
    detail.appendChild(readiness);
    body.append(quick,detail);
    panel.replaceChildren(header,body);
    applyPanelCollapsedState(panel,toggle);
    panel.dataset.inputFingerprint=snapshot.inputFingerprint;
    panel.dataset.evidenceCount=text(snapshot.evidenceSummary.recordCount);
    panel.dataset.panelState=panelCollapsed?'collapsed':'expanded';
    return true;
  }
  function dxfText(layer,x,y,height,value) {
    const ascii=text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[²]/g,'2').replace(/[³]/g,'3').replace(/[×]/g,'x').replace(/[–—]/g,'-').replace(/[^\x20-\x7E]/g,' ').replace(/[\r\n]+/g,' ').replace(/[^A-Za-z0-9 _.,()/%:+#@=-]/g,'').slice(0,150);
    return '0\nTEXT\n8\n'+layer+'\n7\nSTANDARD\n10\n'+Number(x).toFixed(3)+'\n20\n'+Number(y).toFixed(3)+'\n30\n0.000\n40\n'+Number(height).toFixed(3)+'\n1\n'+ascii+'\n';
  }
  function buildRegisterDxf(snapshot) {
    const lines=[]; const rows=[
      'TERRAVEX BUILDING DESIGN INPUT REGISTER v149',
      'PROJECT: '+snapshot.projectName+' | REVISION: '+snapshot.inputFingerprint,
      'ALL VALUES ARE SOURCE INPUTS / NOT ENGINEERING APPROVAL',
      'FIELD STATUS: '+snapshot.criticalChecklist.filter(x=>x.status.startsWith('NOT RECORDED')).length+' CHECKLIST ITEMS NOT RECORDED',
      'CAPTURE LIMITS: '+snapshot.captureLimits.totalCandidateFields+' candidates | '+snapshot.captureLimits.truncatedFieldCount+' fields omitted | '+snapshot.captureLimits.truncatedValueCount+' long values truncated',
      'MODEL: '+(snapshot.model?.buildingUse||'USE NOT ENTERED')+' | '+(snapshot.model?.floors??'—')+' STOREYS | '+(snapshot.model?.totalHeightM??'—')+' m HEIGHT',
      'MONITOR: '+(snapshot.monitor?.style||'NOT AVAILABLE')+' | FLOOR '+(snapshot.monitor?.floorIndex??'—')+' | REV '+(snapshot.monitor?.modelRevision||'—'),
      'SPATIAL MARKERS PLOTTED: '+snapshot.spatialPlotting.features.length+' | HELD: '+snapshot.spatialPlotting.blocked.length,
      '--- CAPTURED INPUTS ---'
    ];
    snapshot.fields.forEach((f,i)=>{rows.push(String(i+1).padStart(3,'0')+' | '+f.page+' | '+f.label+' ['+f.id+'] = '+fieldText(f)+(f.unit?' '+f.unit:'')+' | '+(f.provided?'ENTERED':'NOT ENTERED'));});
    rows.push('--- FIELD / DISCIPLINE READINESS ---');
    snapshot.fieldReadiness.forEach(x=>rows.push(x.title+' | '+x.status+' | inputs '+x.inputCount+' | evidence '+x.evidenceCount));
    rows.push('--- REQUIRED PROJECT CHECKS ---');
    snapshot.criticalChecklist.forEach(x=>rows.push(x.item+' | '+x.status+' | '+x.applicability));
    const spacing=.72, startY=0, maxRows=Math.min(rows.length,MAX_FIELDS+80);
    rows.slice(0,maxRows).forEach((row,i)=>lines.push(dxfText('FIELD_INPUT_REGISTER',0,startY-i*spacing,.38,row)));
    const extY=Math.max(1,rows.length*spacing+5);
    const header='0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n6\n9\n$EXTMIN\n10\n0\n20\n-'+extY.toFixed(3)+'\n30\n0\n9\n$EXTMAX\n10\n220\n20\n5\n30\n0\n0\nENDSEC\n';
    const tables='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n2\n0\nLAYER\n2\n0\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nLAYER\n2\nFIELD_INPUT_REGISTER\n70\n0\n62\n4\n6\nCONTINUOUS\n0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD\n70\n0\n40\n0\n41\n1\n50\n0\n71\n0\n42\n0.38\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    const blocks='0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n';
    return header+tables+blocks+'0\nSECTION\n2\nENTITIES\n'+lines.join('')+'0\nENDSEC\n0\nEOF\n';
  }
  function csvCell(v){return '"'+text(v).replace(/"/g,'""').replace(/[\r\n]+/g,' ')+'"';}
  function csv(rows){return '\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';}
  function validateFieldSnapshot(snapshot) {
    if(!snapshot || !Array.isArray(snapshot.fields) || !snapshot.model) throw new Error('Field output requires a current captured snapshot with fields[] and model summary.');
  }
  function buildCorePackageArtifacts(snapshot) {
    validateFieldSnapshot(snapshot);
    const inputRows=[['Page','Page title','Group','Field ID','Field name','Label','Type','Value','Unit','Provided','Plot class','Value truncated']];
    snapshot.fields.forEach(f=>inputRows.push([f.page,f.pageTitle,f.group,f.id,f.name,f.label,f.type,fieldText(f),f.unit,f.provided?'YES':'NO',f.plotClass,f.valueTruncated?'YES':'NO']));
    const readinessRows=[['Discipline / field area','Status','Captured inputs','Evidence records','Evidence categories','Applicability']];
    (snapshot.fieldReadiness||[]).forEach(x=>readinessRows.push([x.title,x.status,x.inputCount,x.evidenceCount,(x.evidenceCategories||[]).join('; '),'Project / authority dependent']));
    const checkRows=[['Required check','Current status','Applicability']];(snapshot.criticalChecklist||[]).forEach(x=>checkRows.push([x.item,x.status,x.applicability]));
    const traceRows=[['Field ID','Field','Captured value','Monitor plot type','Current monitor mode','Export status']];
    snapshot.fields.forEach(f=>traceRows.push([f.id,f.label,fieldText(f),f.plotClass,snapshot.monitor?.style||'NO MODEL VIEW',f.plotClass==='MODEL_INPUT_DRIVER'?'USED BY SECTION 01 INPUT WORKFLOW':'INCLUDED IN INPUT REGISTER / NOT ASSUMED AS GEOMETRY']));
    const fieldHtml='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Building Design Input Trace v149</title><style>body{font:14px/1.5 Arial,sans-serif;max-width:1250px;margin:24px auto;padding:0 18px;color:#192f3d}h1,h2{color:#125b6c}table{width:100%;border-collapse:collapse;font-size:11px;margin:12px 0}th,td{border:1px solid #ccd8df;padding:6px;text-align:left;vertical-align:top}th{background:#edf4f7;position:sticky;top:0}.warning{padding:13px;background:#fff3dc;border-left:4px solid #c78a32}.missing{color:#9a3d2d;font-weight:bold}.ok{color:#17694e;font-weight:bold}</style></head><body><h1>TERRAVEX · BUILDING DESIGN INPUT → MONITOR → OUTPUT TRACE</h1><p><b>Project:</b> '+esc(snapshot.projectName)+' · <b>Revision:</b> '+esc(snapshot.inputFingerprint)+' · <b>Captured:</b> '+esc(snapshot.capturedAt)+'</p><div class="warning"><b>Scope:</b> All accessible non-sensitive engineering form inputs are captured in the attached registers. Only Section 01 geometry drivers affect the current massing model; non-spatial values are visible as monitor annotations and delivered in the schedules. Only explicit MODEL-LOCAL XYZ values inside the current plot can become 3D spatial markers. Presence does not mean verification or code compliance.</div><h2>Capture limits</h2><p>'+esc(JSON.stringify(snapshot.captureLimits||{}))+'</p><h2>Model snapshot</h2><p>'+esc(JSON.stringify(snapshot.model||{}))+'</p><h2>Monitor snapshot</h2><p>'+esc(JSON.stringify(snapshot.monitor||{}))+'</p><h2>Discipline / field-readiness screen</h2><table><thead><tr><th>Area</th><th>Status</th><th>Inputs</th><th>Evidence</th></tr></thead><tbody>'+(snapshot.fieldReadiness||[]).map(x=>'<tr><td>'+esc(x.title)+'</td><td>'+esc(x.status)+'</td><td>'+x.inputCount+'</td><td>'+x.evidenceCount+'</td></tr>').join('')+'</tbody></table><h2>Project-essential information checklist</h2><table><thead><tr><th>Check</th><th>Status</th><th>Applicability</th></tr></thead><tbody>'+(snapshot.criticalChecklist||[]).map(x=>'<tr><td>'+esc(x.item)+'</td><td class="'+(String(x.status||'').startsWith('NOT RECORDED')?'missing':'ok')+'">'+esc(x.status)+'</td><td>'+esc(x.applicability)+'</td></tr>').join('')+'</tbody></table><h2>All captured input fields</h2><table><thead><tr><th>Page / group</th><th>Input ID</th><th>Field</th><th>Value</th><th>Plot / output treatment</th></tr></thead><tbody>'+snapshot.fields.map(f=>'<tr><td>'+esc(f.pageTitle)+' / '+esc(f.group)+'</td><td>'+esc(f.id)+'</td><td>'+esc(f.label)+'</td><td>'+esc(fieldText(f))+'</td><td>'+esc(f.plotClass==='MODEL_INPUT_DRIVER'?'SECTION 01 MODEL INPUT':f.plotClass==='POTENTIAL_SPATIAL_EVIDENCE'?'COORDINATE STRING NOT AUTO-PLOTTED UNLESS EXPLICIT MODEL-LOCAL XYZ':'ANNOTATION / INPUT REGISTER')+'</td></tr>').join('')+'</tbody></table><h2>Evidence and module context</h2><p>'+esc(JSON.stringify(snapshot.evidenceSummary||{}))+'</p><p>Evidence records remain subject to source-file validation, issuer authentication and independent engineering review. This report is not an approval for construction.</p></body></html>';
    const manifest={schema:snapshot.schema,version:VERSION,capturedAt:snapshot.capturedAt,projectId:snapshot.projectId,projectName:snapshot.projectName,inputFingerprint:snapshot.inputFingerprint,fieldCount:snapshot.allFieldCount,enteredFieldCount:snapshot.enteredFieldCount,captureLimits:snapshot.captureLimits,model:snapshot.model,monitor:snapshot.monitor,spatialPlotting:snapshot.spatialPlotting,fields:snapshot.fields,fieldReadiness:snapshot.fieldReadiness,criticalChecklist:snapshot.criticalChecklist,projectBasis:snapshot.projectBasis,materials:snapshot.materials,evidence:snapshot.evidence,evidenceSummary:snapshot.evidenceSummary,disciplineReadiness:snapshot.disciplineReadiness,moduleSnapshots:snapshot.moduleSnapshots,notes:snapshot.notes};
    return [
      {name:'05-ENGINEERING-EVIDENCE/BUILDING-DESIGN-INPUT-MANIFEST-v149.json',content:JSON.stringify(manifest,null,2)+'\n',type:'application/json',source:'v149 bridge + V125/V126 source registries',validation:'JSON_SERIALIZATION · ALL CAPTURED NON-SENSITIVE INPUTS'},
      {name:'03-SCHEDULES/ALL-BUILDING-DESIGN-INPUTS-v149.csv',content:csv(inputRows),type:'text/csv;charset=utf-8',source:'Current accessible engineering input controls',validation:'CSV_FIELDS_AND_VALUES_INCLUDED'},
      {name:'03-SCHEDULES/FIELD-DESIGN-READINESS-REGISTER-v149.csv',content:csv(readinessRows.concat([['--- REQUIRED CHECKS ---','','','','','']]).concat(checkRows.slice(1))),type:'text/csv;charset=utf-8',source:'Input presence + V126 evidence category metadata',validation:'MISSING_AND_PENDING_REVIEW_STATES_EXPLICIT'},
      {name:'03-SCHEDULES/INPUT-TO-MONITOR-OUTPUT-TRACE-v149.csv',content:csv(traceRows),type:'text/csv;charset=utf-8',source:'Current input values + current Live 3D monitor snapshot',validation:'TRACE_ROWS_INCLUDED'},
      {name:'04-REPORTS/BUILDING-DESIGN-INPUT-TO-MONITOR-OUTPUT-TRACE-v149.html',content:fieldHtml,type:'text/html;charset=utf-8',source:'v149 input bridge + Section 01 model + Live 3D monitor',validation:'HTML_DOCUMENT_WITH_ALL_INPUT_ROWS'},
      {name:'01-DRAWINGS/FIELD-DESIGN-INPUT-REGISTER-R12-METRES-v149.dxf',content:buildRegisterDxf(snapshot),type:'application/dxf',source:'All accessible input controls + field-readiness checklist',validation:'AC1009_R12_TEXT_REGISTER_NOT_GEOMETRIC_DRAWING'}
    ];
  }
  function buildFieldSheetArtifacts(snapshot) {
    validateFieldSnapshot(snapshot);
    const fieldSheetEngine=root.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158;
    if(!fieldSheetEngine||typeof fieldSheetEngine.build!=='function'||fieldSheetEngine.version!=='158.1.0') throw new Error('Field Engineering Sheet Engine unavailable or incompatible (expected 158.1.0).');
    const fieldSheets=fieldSheetEngine.build(snapshot);
    if(!fieldSheets || typeof fieldSheets.content!=='string' || !fieldSheets.content.includes('0\nEOF') || !fieldSheets.index || !Array.isArray(fieldSheets.disciplineFiles) || typeof fieldSheets.levelsCsv!=='string') throw new Error('Field Engineering Sheet Engine returned an incomplete result (combined DXF/index/levels/discipline files are required).');
    const artifacts=[
      {name:'02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf',content:fieldSheets.content,type:'application/dxf',source:'v158 field-sheet engine + current v149 field snapshot + exposed BBS/BOQ module outputs',validation:'AC1009_R12_MM · MULTI_PAGE_FULL_DETAIL_SET · ALL_CAPTURED_SOURCE_ROWS · NO_INFERRED_DESIGN_VALUES'},
      {name:'02-FIELD-SHEETS/FIELD-ENGINEERING-SHEETS-INDEX-v158.1.json',content:JSON.stringify(fieldSheets.index,null,2)+'\n',type:'application/json',source:'v158.1 full multi-sheet field-detail engine',validation:'JSON_SERIALIZATION · ALL_DISCIPLINE_FILE_INDEX · SOURCE_COUNTS'},
      {name:'03-SCHEDULES/RELATIVE-FLOOR-LEVEL-SCHEDULE-v158.1.csv',content:fieldSheets.levelsCsv,type:'text/csv;charset=utf-8',source:'Section 01 storey count and floor-to-floor input',validation:'ALL_MODEL_RELATIVE_LEVELS · SURVEY_RL_NOT_ASSIGNED'},
      ...fieldSheets.disciplineFiles.map(file=>({name:file.name,content:file.content,type:'application/dxf',source:'v158.1 full discipline detail sheet: '+file.title,validation:'AC1009_R12_MM · '+file.stats.pages+' PAGE(S) · ALL_CAPTURED_MATCHING_ROWS'}))
    ];
    return artifacts;
  }
  function buildFieldExecutionArtifacts(snapshot) {
    validateFieldSnapshot(snapshot);
    const engine=root.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159;
    if(!engine||typeof engine.build!=='function'||engine.version!=='159.1.0') throw new Error('Field Execution Detail Engine unavailable or incompatible (expected 159.1.0).');
    const result=engine.build(snapshot);
    if(!result||!Array.isArray(result.artifacts)||!result.artifacts.length) throw new Error('Field Execution Detail Engine returned no artifacts.');
    return result.artifacts;
  }
  function buildPackageArtifacts(snapshot, options={}) {
    const out=[];
    if(options.includeCore !== false) out.push(...buildCorePackageArtifacts(snapshot));
    if(options.includeFieldSheets !== false) out.push(...buildFieldSheetArtifacts(snapshot));
    if(options.includeFieldExecution !== false) out.push(...buildFieldExecutionArtifacts(snapshot));
    return out;
  }
  function buildMasterCadSummary(snapshot) {
    const pick=(rx)=>{const f=filledFields(snapshot.fields).find(x=>rx.test(x.id+' '+x.label));return f?fieldText(f):'NOT ENTERED';};
    const e=snapshot.evidenceSummary.byCategory||{};
    return [
      'PROJECT / USE: '+(snapshot.model?.buildingUse||pick(/building use|occupancy|engUse/i)),
      'PLOT: '+[snapshot.model?.dimensionA??'—',snapshot.model?.dimensionB??'—'].join(' x ')+' m | '+(snapshot.model?.floors??'—')+' floors | floor height '+(snapshot.model?.floorHeightM??'—')+' m',
      'SURVEY: '+(e.survey_topography||0)+' survey evidence record(s) | CRS / datum / benchmark must be checked in the input register',
      'GEOTECH: '+(e.geotechnical_investigation||0)+' geotechnical evidence record(s) | no soil value inferred',
      'STRUCTURAL: '+(e.structural_load_register||0)+' load evidence record(s) | member design remains separate',
      'SITE CONTEXT: '+(e.adjacent_structure||0)+' adjacent asset(s) | '+(e.utility_infrastructure||0)+' utility record(s)',
      'MATERIAL / QA: '+(e.material_batch_test||0)+' material record(s) | '+(e.quality_test_inspection||0)+' QA/QC record(s)',
      'CONSTRUCTION: '+(e.construction_method||0)+' method record(s) | verify permits / temporary works / safety',
      'INPUT TRACE: '+snapshot.enteredFieldCount+'/'+snapshot.allFieldCount+' inputs captured | '+snapshot.criticalChecklist.filter(x=>x.status.startsWith('NOT RECORDED')).length+' checklist items not recorded',
      'FIELD SHEETS: OPEN 02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf',
      'FIELD STATUS: CONCEPT / COORDINATION ONLY - NOT FOR CONSTRUCTION'
    ].map(s=>text(s).slice(0,150));
  }
  async function refreshSnapshot(options={}) {
    const snapshot=await captureSnapshot(options);
    if(!snapshot)return null;
    renderMonitorPanel(snapshot);
    const monitor=root.TERRAVEX_LIVE_3D_MONITOR;
    try{
      monitor?.setFieldDesignOverlay?.(snapshot,snapshot.spatialPlotting?.features?.length?buildMarkerLines(snapshot.spatialPlotting.features):[]);
      const postView=monitor?.getViewGeometry?.();
      if(postView&&snapshot.monitor){
        snapshot.monitor.displayedLineSegments=Array.isArray(postView.displayLineVertices)?postView.displayLineVertices.length/14:snapshot.monitor.displayedLineSegments;
        snapshot.monitor.sourceLineSegments=Array.isArray(postView.lineVertices)?postView.lineVertices.length/14:snapshot.monitor.sourceLineSegments;
        snapshot.monitor.fieldSpatialMarkerSegments=Number(postView.fieldSpatialMarkerSegments)||0;
        snapshot.monitor.fieldDesignOverlay=postView.fieldDesignOverlay||null;
      }
      if(cached&&cached.inputFingerprint===snapshot.inputFingerprint)cached=snapshot;
    }catch(e){snapshot.notes.push('Monitor spatial overlay update failed: '+text(e.message||e));}
    return snapshot;
  }
  function buildMarkerLines(features) {
    // Build the same cross-marker line buffer as buildSpatialFeatures; this is repeated
    // from validated feature points only, so rejected coordinates can never be rendered.
    const values=[];
    (features||[]).forEach(f=>{const p=f.point;const r=Number(f.markerRadius)||.2;const color=Array.isArray(f.color)?f.color:[.35,1,.68,1];
      const v=(x,y,z)=>values.push(x,y,z,color[0],color[1],color[2],color[3]);
      v(p.x-r,p.y,p.z);v(p.x+r,p.y,p.z);v(p.x,p.y-r,p.z);v(p.x,p.y+r,p.z);v(p.x,p.y,p.z-r);v(p.x,p.y,p.z+r);
    });
    return values;
  }
  function queueRefresh(delay=320) {
    if(refreshTimer)root.clearTimeout(refreshTimer);
    refreshTimer=root.setTimeout(()=>{refreshTimer=0;refreshSnapshot({reason:'engineering-input-change'}).catch(()=>{});},Math.max(100,Number(delay)||320));
  }
  function init() {
    doc.addEventListener('input',e=>{if(pageForNode(e.target))queueRefresh();},true);
    doc.addEventListener('change',e=>{if(pageForNode(e.target))queueRefresh();},true);
    doc.addEventListener('click',e=>{if(e.target?.closest?.('#engCalculate,#engRunScenario,#engReset,#tvxOutGenerateField,#tvxOutGenerateDesign'))queueRefresh(850);},true);
    ['terravex:project-evidence-updated','terravex:engineering-model-updated','terravex:design-inputs-changed'].forEach(name=>root.addEventListener(name,queueRefresh));
    root.addEventListener('terravex:engineering-output-generated',()=>{queueRefresh();});
    root.addEventListener('load',()=>{refreshSnapshot({reason:'load'}).catch(()=>{});},{once:true});
    if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>refreshSnapshot({reason:'dom-ready'}).catch(()=>{}),{once:true});
    else root.setTimeout(()=>refreshSnapshot({reason:'init'}).catch(()=>{}),250);
  }
  const API={version:VERSION,collectFields,captureSnapshot,refreshSnapshot,getSnapshot:()=>cached,getFingerprintContext,buildPackageArtifacts,buildCorePackageArtifacts,buildFieldSheetArtifacts,buildFieldExecutionArtifacts,buildMasterCadSummary,buildRegisterDxf,buildMarkerLines,queueRefresh,getReadinessDefinitions:()=>clone(GROUPS),getRequiredChecks:()=>clone(REQUIRED_CHECKS)};
  root.TERRAVEX_FIELD_DESIGN_BRIDGE_V149=API;
  init();
})(window);
