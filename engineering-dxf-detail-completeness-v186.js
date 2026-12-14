/* TERRAVEX DXF Detail Completeness & Structural Audit v186.0.0
 * Additive package-level audit for generated DXF artifacts.
 * It never invents geometry, edits source drawings, or claims engineering approval.
 */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_DXF_DETAIL_COMPLETENESS_V186 = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function() {
  'use strict';
  const VERSION = '186.0.0';
  const MAX_DXF_BYTES = 24 * 1024 * 1024;
  const SUPPORTED_VERSIONS = new Set(['AC1009','AC1015']);
  const UNIT_NAMES = {4:'mm',6:'m'};
  const MAIN_ENTITY_TYPES = new Set(['3DFACE','3DSOLID','ARC','ATTDEF','ATTRIB','CIRCLE','DIMENSION','ELLIPSE','HATCH','INSERT','LEADER','LINE','LWPOLYLINE','MLINE','MTEXT','POINT','POLYLINE','RAY','REGION','SPLINE','SOLID','TEXT','TRACE','VIEWPORT','WIPEOUT','XLINE','BODY']);
  const DETAIL_SCOPES = [
    {id:'knowledge-rule-registers',label:'Global engineering knowledge / design-rule requirement registers',rx:/GEKDIS-.*-DETAIL-REQUIREMENT-REGISTER/i,action:'These are source-aware documentation and requirement-coverage sheets only. They do not count as generated architectural, structural, geotechnical, MEP, fire or construction design geometry.'},
    {id:'site-survey',label:'Site survey, control & setting-out',rx:/site|survey|setting.?out|control.?point|georef/i,action:'Provide a revision-matched survey plan, control-point coordinates, datum and CRS. Confirm legal set-out with the surveyor.'},
    {id:'architectural-floor-plans',label:'Architectural floor plans & room geometry',rx:/floor.?plan|room.?geometry|a-10[1-9]|a101|a102|detailed-floor/i,action:'Provide validated per-floor room polygons, wall geometry and exact current model revision. Room-area schedules alone cannot create room coordinates.'},
    {id:'walls-openings',label:'Walls, wall junctions, doors & windows',rx:/wall|opening|door|window|junction|partition/i,action:'Provide wall centre-lines/thickness and door/window opening geometry linked to current walls; verify all elevations and schedules.'},
    {id:'elevations-facades',label:'Elevations & façade details',rx:/elevation|facade|facade|a-30[0-9]|a301|a302/i,action:'Provide current façade edge schedule and verified opening positions/heights. Envelope-only elevation is not a complete façade construction detail.'},
    {id:'sections-slabs',label:'Building, wall & slab sections',rx:/section|slab|a-40[0-9]|a401|a402|a411/i,action:'Provide section cut locations, slab/beam/wall build-ups and verified elevations. Envelope-only sections do not imply structural member depths.'},
    {id:'stairs-lifts',label:'Stair & lift geometry',rx:/stair|lift|vertical.?circulation|a-5[0-9][0-9]|a-6[0-9][0-9]|a511|a512|a601/i,action:'Provide per-floor stair geometry, landings/headroom/egress checks and lift vendor GA, pit, overhead and door information.'},
    {id:'roof-drainage',label:'Roof, rainwater & drainage layout',rx:/roof|drain|rainwater|storm.?water/i,action:'Provide roof outline, slope, levels, outlet locations and separately verified drainage/hydraulic calculations.'},
    {id:'3d-coordination',label:'3D massing, coordination & architectural mesh',rx:/3d|massing|mesh|assembled|exploded|coordination.?overlay|wall.?mesh/i,action:'Confirm all source geometry is current. 3DFACE surfaces/wireframes do not mean watertight solids or semantic BIM.'},
    {id:'structural-frame',label:'Structural grids, framing & member geometry',rx:/structural.?grid|structural.?frame|framing|beam|column|member.?geometry/i,action:'Provide a current structural analytical/model geometry and verified member IDs/sections; distinguish schematic grids from engineered framing.'},
    {id:'structural-analysis',label:'Structural analysis response & diagrams',rx:/analysis|response|shear|moment|deflection|drift|envelope/i,action:'Require a current source/response-reconciled analysis run, load combinations, equilibrium and verification evidence.'},
    {id:'foundation-geotechnical',label:'Geotechnical & foundation details',rx:/foundation|footing|geotechnical|borehole|soil|pile|retaining/i,action:'Provide verified geotechnical investigation, groundwater and foundation design inputs. Preliminary footing screens are not a final foundation design.'},
    {id:'reinforcement-bbs',label:'Reinforcement details & BBS',rx:/reinforcement|rebar|bbs|bar.?bending|bar.?schedule/i,action:'Provide engineer-verified reinforcement design and complete bar schedules; user-entered BBS is not independently designed reinforcement.'},
    {id:'steel-connections',label:'Steel member & connection details',rx:/steel|connection|bolt|weld/i,action:'Provide connection design forces, member properties, bolt/weld specifications and verified connection calculations.'},
    {id:'mep-services',label:'MEP, electrical, plumbing & HVAC routes',rx:/mep|electrical|water.?route|plumbing|hvac|duct|medical.?gas|communication/i,action:'Provide coordinated service geometry and discipline-specific sizing, pressure-drop, capacity and code calculations. Route lines alone are geometry only.'},
    {id:'fire-life-safety',label:'Fire, egress & life-safety details',rx:/fire|egress|sprinkler|alarm|life.?safety|exit.?route/i,action:'Provide approved occupancy, travel-distance, fire strategy, alarm/sprinkler calculations and authority criteria. HOLD sheets are not design drawings.'},
    {id:'bim-clash',label:'BIM, CAD coordination & clash documentation',rx:/bim|clash|model.?coordination|document.?control/i,action:'Provide semantic BIM/IFC entities and a validated clash run with clash IDs, status and resolution evidence. Wireframe overlays are not semantic BIM.'},
    {id:'quantity-boq',label:'Quantity, BOQ & procurement drawing schedules',rx:/quantity|boq|procurement|take.?off|material.?schedule/i,action:'Provide geometry-derived measurement rules, deductions, rate basis and independently reconciled quantities. Schedules may exist without a dedicated DXF drawing.'},
    {id:'paperspace',label:'Paper-space layouts & plotting sheets',rx:/paper.?space|paperspace|plot.?style|layout.?tab|sheet.?layout/i,action:'Add and verify actual Paper Space Layout records, viewport scale, page setup and plot style in the target CAD application. Model-space sheet graphics are not Paper Space.'}
  ];
  const csvCell = value => '"' + String(value == null ? '' : value).replace(/"/g,'""') + '"';
  const csv = rows => '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const text = value => String(value == null ? '' : value);
  const unique = values => Array.from(new Set(values));
  const byteLength = value => typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(value).length : value.length * 2;
  const asFinite = value => value !== '' && Number.isFinite(Number(value));
  const nonFiniteToken = /^(?:nan|[-+]?infinity|[-+]?inf)$/i;

  function parsePairs(source) {
    const normalized = text(source).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    const lines = normalized.split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    if (lines.length < 8 || lines.length % 2 !== 0) throw new Error('DXF group-code/value pair count is incomplete or odd.');
    const pairs = [];
    for (let i = 0; i < lines.length; i += 2) {
      const rawCode = lines[i].trim();
      if (!/^-?\d+$/.test(rawCode)) throw new Error('Invalid DXF group code at line ' + (i + 1) + '.');
      const code = Number(rawCode);
      if (!Number.isInteger(code) || code < 0 || code > 1071) throw new Error('DXF group code is outside the supported ASCII range at line ' + (i + 1) + '.');
      pairs.push({code, value:lines[i + 1], line:i + 1});
    }
    if (pairs[pairs.length - 1].code !== 0 || pairs[pairs.length - 1].value.trim().toUpperCase() !== 'EOF') throw new Error('DXF does not terminate with a final 0 / EOF pair.');
    return pairs;
  }

  function auditDxf(file) {
    const name = text(file.name || file.path || 'unnamed.dxf');
    const content = text(file.content);
    const result = {path:name,bytes:byteLength(content),_handles:new Set(),status:'ERROR',version:null,units:null,unitCode:null,entityCount:0,modelSpaceEntityCount:0,paperSpaceEntityCount:0,entityTypes:{},layers:[],usedLayers:[],nativeDimensions:0,threeDFaces:0,textEntities:0,mtxtEntities:0,paperSpaceLayouts:0,layoutNames:[],issueState:'NOT_DECLARED',statusNotes:[],extents:null,errors:[],warnings:[],hold:/\bHOLD\b|NOT.?READY|INPUT.?REQUIRED|BLOCKED/i.test(name) || /EXPLICIT_HOLD|INPUT REQUIRED|NOT VERIFIED/i.test(text(file.validation)),source:text(file.source || ''),validation:text(file.validation || '')};
    try {
      if (!content) throw new Error('DXF content is empty.');
      if (result.bytes > MAX_DXF_BYTES) throw new Error('DXF exceeds 24 MB per-artifact audit limit.');
      const pairs = parsePairs(content);
      let currentSection = '', hasHeader = false, hasEntities = false, endSections = 0, eofCount = 0;
      let inLayoutObject = false, layoutSubclass = false, currentBlockName = '';
      let layerTable = false, inLayerTable = false, inLayerRecord = false, currentLayer = null;
      let inLayoutTable = false, inLayoutRecord = false;
      const layoutNames = new Set();
      let inEntity = false, entityType = null, entityProps = [], entityRecords = [];
      let headerVariable = '', entityLayer = '0';
      const declaredLayers = new Set();
      const entityCounts = Object.create(null);
      const usedLayers = new Set();
      const finiteValues = [];
      const ext = {minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
      const includeXY = p => { const x = Number(p.x), y = Number(p.y); if (Number.isFinite(x)) {ext.minX=Math.min(ext.minX,x);ext.maxX=Math.max(ext.maxX,x);} if(Number.isFinite(y)){ext.minY=Math.min(ext.minY,y);ext.maxY=Math.max(ext.maxY,y);} if(p.z!=null&&Number.isFinite(Number(p.z))){ext.minZ=Math.min(ext.minZ,Number(p.z));ext.maxZ=Math.max(ext.maxZ,Number(p.z));} };
      const flushEntity = () => {
        if (!inEntity || !entityType) return;
        const type = entityType.toUpperCase();
        const isPaperSpaceBlock = currentSection === 'BLOCKS' && /^\*PAPER_SPACE/i.test(currentBlockName);
        const isInEntitySpace = currentSection === 'ENTITIES' || isPaperSpaceBlock;
        if (MAIN_ENTITY_TYPES.has(type) && isInEntitySpace) {
          entityCounts[type] = (entityCounts[type] || 0) + 1;
          result.entityCount++;
          const isPaperSpace = isPaperSpaceBlock || entityProps.some(p=>p.code===67 && Number(p.value.trim())===1) || entityProps.some(p=>p.code===410 && p.value.trim().toUpperCase()!=='MODEL');
          if(isPaperSpace) result.paperSpaceEntityCount++; else result.modelSpaceEntityCount++;
          if (type === 'DIMENSION') result.nativeDimensions++;
          if (type === '3DFACE') result.threeDFaces++;
          if (type === 'TEXT') result.textEntities++;
          if (type === 'MTEXT') result.mtxtEntities++;
          if (entityLayer) usedLayers.add(entityLayer);
        }
        const handles=entityProps.filter(p=>p.code===5||p.code===105).map(p=>p.value.trim().toUpperCase()).filter(Boolean);
        for(const handle of handles){if(result._handles && result._handles.has(handle)) result.errors.push('Duplicate entity handle '+handle+' in model space.');else if(result._handles) result._handles.add(handle);}
        if(type==='TEXT'||type==='MTEXT'||type==='ATTRIB'||type==='ATTDEF'){
          const content=entityProps.filter(p=>p.code===1||p.code===3).map(p=>p.value.trim()).filter(Boolean).join(' ');
          if(content && /\b(?:STATUS|HOLD|NOT APPROVED|NOT VERIFIED|INPUT REQUIRED|PRELIMINARY|BLOCKED)\b/i.test(content)) result.statusNotes.push(content.slice(0,400));
        }
        entityRecords.push({type, props:entityProps});
        entityProps = []; entityType = null; inEntity = false;
      };
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i], code = pair.code, value = pair.value;
        if (code === 0) {
          const token = value.trim().toUpperCase();
          if (token === 'SECTION') {
            flushEntity();
            const next = pairs[i + 1];
            if (!next || next.code !== 2) throw new Error('SECTION declaration lacks group-code 2 name.');
            currentSection = next.value.trim().toUpperCase();
            if (currentSection === 'HEADER') hasHeader = true;
            if (currentSection === 'ENTITIES') hasEntities = true;
            if (currentSection === 'TABLES') {inLayerTable=false;layerTable=false;inLayoutTable=false;inLayoutRecord=false;}
            if (currentSection === 'OBJECTS') {inLayoutObject=false;layoutSubclass=false;}
            if (currentSection === 'BLOCKS') currentBlockName='';
            continue;
          }
          if (token === 'ENDSEC') {flushEntity();endSections++;currentSection='';inLayerTable=false;inLayerRecord=false;inLayoutObject=false;layoutSubclass=false;currentBlockName='';continue;}
          if (token === 'EOF') {flushEntity();eofCount++;continue;}
          if (currentSection === 'OBJECTS' && token === 'LAYOUT') {inLayoutObject=true;layoutSubclass=false;continue;}
          if (currentSection === 'TABLES') {
            if (token === 'TABLE') {
              const next = pairs[i + 1];
              const tableName = next && next.code === 2 ? next.value.trim().toUpperCase() : '';
              inLayerTable = tableName === 'LAYER';
              if (inLayerTable) layerTable = true;
              inLayoutTable = tableName === 'LAYOUT';
              inLayerRecord = false; inLayoutRecord = false; currentLayer = null;
              continue;
            }
            if (token === 'ENDTAB') {inLayerTable=false;inLayerRecord=false;inLayoutTable=false;inLayoutRecord=false;currentLayer=null;continue;}
            if (inLayoutTable && token === 'LAYOUT') {inLayoutRecord=true;continue;}
            if (inLayerTable && token === 'LAYER') {inLayerRecord=true;currentLayer=null;continue;}
            if (inLayerTable && inLayerRecord) {
              if (code === 2) {currentLayer=value.trim();declaredLayers.add(currentLayer);}
              continue;
            }
          }
          if (currentSection === 'BLOCKS' && token === 'BLOCK') {
            flushEntity();
            let blockName = '';
            for (let j=i+1; j<pairs.length && pairs[j].code!==0; j++) { if (pairs[j].code===2) { blockName=pairs[j].value.trim(); break; } }
            currentBlockName = blockName;
            continue;
          }
          if (currentSection === 'BLOCKS' && token === 'ENDBLK') {
            flushEntity();
            currentBlockName = '';
            continue;
          }
          if (currentSection === 'ENTITIES' || currentSection === 'BLOCKS') {
            flushEntity();
            if (MAIN_ENTITY_TYPES.has(token) || token === 'VERTEX' || token === 'SEQEND' || token === 'ATTRIB') {
              inEntity=true;entityType=token;entityProps=[];entityLayer='0';
            }
            continue;
          }
        }
        if (code !== 0 && currentSection === 'TABLES' && inLayerTable && inLayerRecord && code === 2) {
          currentLayer=value.trim();
          if (currentLayer) declaredLayers.add(currentLayer);
        }
        if (code !== 0 && currentSection === 'TABLES' && inLayoutTable && inLayoutRecord && code === 2) {
          const layoutName=value.trim();
          if(layoutName && layoutName.toUpperCase()!=='MODEL') layoutNames.add(layoutName);
          inLayoutRecord=false;
        }
        if (code !== 0 && currentSection === 'OBJECTS' && inLayoutObject) {
          if (code === 100 && value.trim() === 'AcDbLayout') layoutSubclass=true;
          else if (layoutSubclass && code === 1) {
            const layoutName=value.trim();
            if (layoutName && layoutName.toUpperCase() !== 'MODEL') layoutNames.add(layoutName);
            inLayoutObject=false;
            layoutSubclass=false;
          }
        }
        if (currentSection === 'HEADER') {
          if (code === 9) headerVariable=value.trim().toUpperCase();
          else if (headerVariable === '$ACADVER' && code === 1) result.version=value.trim();
          else if (headerVariable === '$INSUNITS' && (code === 70 || code === 280)) { result.unitCode=Number(value.trim());result.units=UNIT_NAMES[result.unitCode] || 'unknown'; }
        }
        if ((currentSection === 'ENTITIES' || currentSection === 'BLOCKS') && inEntity) {
          entityProps.push(pair);
          if (code === 8) entityLayer=value.trim() || '0';
          if ([10,11,12,13,14,15,16,17,18,20,21,22,23,24,25,26,27,28,30,31,32,33,34,35,36,37,38].includes(code)) {
            if (nonFiniteToken.test(value.trim()) || !asFinite(value.trim())) result.errors.push('Non-finite / non-numeric coordinate value in '+entityType+' group '+code+' at line '+pair.line+'.');
            else finiteValues.push(Number(value.trim()));
            const v=Number(value.trim());
            if (Number.isFinite(v)) {
              if ([10,11,12,13,14,15,16,17,18].includes(code)) ext.minX=Math.min(ext.minX,v),ext.maxX=Math.max(ext.maxX,v);
              if ([20,21,22,23,24,25,26,27,28].includes(code)) ext.minY=Math.min(ext.minY,v),ext.maxY=Math.max(ext.maxY,v);
              if ([30,31,32,33,34,35,36,37,38].includes(code)) ext.minZ=Math.min(ext.minZ,v),ext.maxZ=Math.max(ext.maxZ,v);
            }
          }
          if ((code === 40 || code === 41 || code === 42 || code === 43 || code === 50 || code === 51) && (nonFiniteToken.test(value.trim()) || !asFinite(value.trim()))) result.errors.push('Non-finite / non-numeric scalar in '+entityType+' group '+code+' at line '+pair.line+'.');
        }
        if (nonFiniteToken.test(value.trim())) result.errors.push('Non-finite token '+value.trim()+' at line '+pair.line+'.');
      }
      flushEntity();
      if (!hasHeader) result.errors.push('HEADER section is missing.');
      if (!hasEntities) result.errors.push('ENTITIES section is missing.');
      if (endSections < 2) result.errors.push('Expected at least HEADER and ENTITIES ENDSEC markers.');
      if (eofCount !== 1) result.errors.push('DXF must contain exactly one final EOF marker.');
      if (!SUPPORTED_VERSIONS.has(result.version)) result.errors.push('Unsupported or missing ACADVER: '+(result.version || 'not declared')+'.');
      if (![4,6].includes(result.unitCode)) result.errors.push('Explicit supported $INSUNITS required (4=mm or 6=m); found '+String(result.unitCode)+'.');
      if (result.entityCount < 1) result.errors.push('Model-space ENTITIES section contains no recognized drawable entities.');
      if (layerTable && declaredLayers.size) {
        for (const layer of usedLayers) if (!declaredLayers.has(layer)) result.errors.push('Entity references undeclared layer: '+layer+'.');
      } else result.warnings.push('No explicit LAYER table was found; layer declaration integrity could not be checked.');
      if (result.textEntities + result.mtxtEntities === 0) result.warnings.push('No TEXT/MTEXT annotations found in model space.');
      if (result.nativeDimensions === 0) result.warnings.push('No native DIMENSION entities found; any drawn dimensions may be LINE/TEXT graphics only.');
      if (result.threeDFaces === 0 && /3d|massing|mesh|assembled|exploded/i.test(name)) result.warnings.push('No 3DFACE surfaces found in a 3D-named DXF; inspect entity type scope (wireframe-only may be intentional).');
      if (result.unitCode === 4 && /METRES|R12-M(?:ETRES)?/i.test(name)) result.warnings.push('Filename suggests metres but $INSUNITS declares millimetres.');
      if (result.unitCode === 6 && /(?:^|[-_])MM(?:[-_.]|$)/i.test(name)) result.warnings.push('Filename suggests millimetres but $INSUNITS declares metres.');
      result.layers=Array.from(declaredLayers).sort();
      result.layoutNames=Array.from(layoutNames).sort();
      result.paperSpaceLayouts=result.layoutNames.length;
      if (result.paperSpaceLayouts === 0) result.warnings.push('No non-Model LAYOUT records found; this DXF is model-space-only unless layout metadata is stored in a nonstandard form.');
      const statusText=result.statusNotes.join(' | ');
      if(result.hold || /STATUS\s*:\s*(?:HOLD|NOT VERIFIED|INPUT REQUIRED|BLOCKED)/i.test(statusText)) result.issueState='HOLD / INPUT REQUIRED';
      else if(/STATUS\s*:\s*NOT APPROVED/i.test(statusText)) result.issueState='NOT APPROVED';
      else if(/\bPRELIMINARY\b/i.test(statusText)) result.issueState='PRELIMINARY';
      else if(statusText) result.issueState='STATUS NOTE PRESENT';
      delete result._handles;
      result.usedLayers=Array.from(usedLayers).sort();
      result.entityTypes=entityCounts;
      result.extents = Number.isFinite(ext.minX)&&Number.isFinite(ext.minY) ? {minX:ext.minX,minY:ext.minY,minZ:Number.isFinite(ext.minZ)?ext.minZ:0,maxX:ext.maxX,maxY:ext.maxY,maxZ:Number.isFinite(ext.maxZ)?ext.maxZ:0} : null;
      result.status = result.errors.length ? 'FAIL' : result.hold ? 'HOLD_DRAWING_VALID' : 'VALIDATED';
      if (result.warnings.length && result.status === 'VALIDATED') result.status='VALID_WITH_WARNINGS';
    } catch (error) {
      result.errors.push(text(error && error.message || error));
      delete result._handles;
      result.status='FAIL';
    }
    return result;
  }

  function classifyScopes(files, drawingAudits) {
    const rows=[];
    const isGekdisRegisterName=name=>/^00-GLOBAL-DESIGN-INTELLIGENCE-v\d+\/CAD-DETAIL-REGISTERS\/GEKDIS-.*-DETAIL-REQUIREMENT-REGISTER/i.test(text(name));
    for (const scope of DETAIL_SCOPES) {
      const isRegisterScope=scope.id==='knowledge-rule-registers';
      const matched = files.filter(f=>isRegisterScope?isGekdisRegisterName(f.name):(!isGekdisRegisterName(f.name)&&scope.rx.test(text(f.name))));
      let dxfMatches = drawingAudits.filter(d=>isRegisterScope?isGekdisRegisterName(d.path):(!isGekdisRegisterName(d.path)&&scope.rx.test(d.path)));
      if(scope.id==='paperspace') dxfMatches = drawingAudits.filter(d=>!isGekdisRegisterName(d.path)&&(d.paperSpaceLayouts>0 || scope.rx.test(d.path)));
      const live = dxfMatches.filter(d => !d.hold && d.status !== 'FAIL' && (scope.id!=='paperspace' || d.paperSpaceLayouts>0));
      const held = dxfMatches.filter(d => d.hold || (scope.id==='paperspace' && d.paperSpaceLayouts===0));
      const failed = dxfMatches.filter(d => d.status === 'FAIL');
      const docs = matched.filter(f => !/\.dxf$/i.test(f.name));
      let status = 'MISSING';
      if(isRegisterScope) {
        if(failed.length) status='DXF_QA_FAIL';
        else if(dxfMatches.length) status='DOCUMENTED_ONLY';
      } else if (failed.length) status='DXF_QA_FAIL';
      else if (live.length) status = held.length ? 'PARTIAL_WITH_HOLD' : 'GENERATED';
      else if (held.length) status='HOLD';
      else if (docs.length) status='DOCUMENTED_ONLY';
      rows.push({id:scope.id,label:scope.label,status,dxfCount:dxfMatches.length,generatedCount:isRegisterScope?0:live.length,holdCount:held.length,failedCount:failed.length,documentationCount:docs.length+(isRegisterScope?dxfMatches.length:0),files:matched.map(f=>f.name),requiredAction:scope.action});
    }
    return rows;
  }

  function auditArtifacts(files, options={}) {
    const all = Array.isArray(files) ? files : [];
    const dxfFiles = all.filter(file => /\.dxf$/i.test(text(file && file.name)));
    const drawings = dxfFiles.map(auditDxf);
    const scopeRows = classifyScopes(all, drawings);
    const hardFailures = drawings.filter(d => d.status === 'FAIL');
    const requiredFieldPaths = options.mode === 'field' ? [
      '01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf',
      '02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf'
    ] : [];
    for(const requiredPath of requiredFieldPaths){
      if(!all.some(file=>text(file && file.name)===requiredPath)) hardFailures.push({path:requiredPath,status:'FAIL',errors:['Required primary FIELD drawing was not included in the package.']});
    }
    if(options.mode==='field' && dxfFiles.length===0) hardFailures.push({path:'FIELD_DXF_OUTPUT',status:'FAIL',errors:['FIELD output package contains no DXF drawings.']});
    const summary = {
      version:VERSION, generatedAt:new Date().toISOString(), mode:options.mode || 'unknown', projectTitle:options.projectTitle || null, modelRevision:options.modelRevision || null,
      packageArtifactCount:all.length, dxfCount:drawings.length, validCount:drawings.filter(d=>d.status==='VALIDATED'||d.status==='VALID_WITH_WARNINGS').length,
      holdDrawingCount:drawings.filter(d=>d.status==='HOLD_DRAWING_VALID').length, failedCount:hardFailures.length,
      totalEntities:drawings.reduce((sum,d)=>sum+d.entityCount,0), totalLayers:unique(drawings.flatMap(d=>d.layers)).length,
      totalNativeDimensions:drawings.reduce((sum,d)=>sum+d.nativeDimensions,0), total3DFaces:drawings.reduce((sum,d)=>sum+d.threeDFaces,0),
      totalTextAnnotations:drawings.reduce((sum,d)=>sum+d.textEntities+d.mtxtEntities,0),
      totalPaperSpaceLayouts:drawings.reduce((sum,d)=>sum+d.paperSpaceLayouts,0),
      generatedScopes:scopeRows.filter(s=>s.status==='GENERATED'||s.status==='PARTIAL_WITH_HOLD').length,
      heldScopes:scopeRows.filter(s=>s.status==='HOLD').length, missingScopes:scopeRows.filter(s=>s.status==='MISSING').length,
      documentedOnlyScopes:scopeRows.filter(s=>s.status==='DOCUMENTED_ONLY').length,
      requiredFieldDrawings:requiredFieldPaths, classification:hardFailures.length ? 'DXF QA FAILED · DO NOT ISSUE' : 'SOURCE-DERIVED CAD · COVERAGE AND LIMITATIONS RECORDED · NOT FOR CONSTRUCTION'
    };
    return {version:VERSION,summary,drawings,scopeRows,hardFailures,allDxfPaths:dxfFiles.map(f=>f.name)};
  }

  function toCsv(audit) {
    const rows=[['Drawing file','Audit status','Issue state','Status notes','DXF version','Units','Entities','Model-space entities','Paper-space entities','Layers','Layer names','Entity type inventory','Native dimensions','3DFACE','TEXT','MTEXT','Paper-space layouts','Extent X min','Extent Y min','Extent X max','Extent Y max','Errors','Warnings','Source validation']];
    for(const d of audit.drawings) rows.push([d.path,d.status,d.issueState,d.statusNotes.join(' | '),d.version,d.units,d.entityCount,d.modelSpaceEntityCount,d.paperSpaceEntityCount,d.layers.length,d.layers.join(' | '),Object.entries(d.entityTypes).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>k+'='+v).join(' | '),d.nativeDimensions,d.threeDFaces,d.textEntities,d.mtxtEntities,d.paperSpaceLayouts,d.extents?.minX,d.extents?.minY,d.extents?.maxX,d.extents?.maxY,d.errors.join(' | '),d.warnings.join(' | '),d.validation]);
    rows.push([]);
    rows.push(['DISCIPLINE / DETAIL SCOPE','STATUS','DXF COUNT','GENERATED','HOLD','FAILED','DOCUMENTATION ONLY','FILES','REQUIRED ACTION']);
    for(const s of audit.scopeRows) rows.push([s.label,s.status,s.dxfCount,s.generatedCount,s.holdCount,s.failedCount,s.documentationCount,s.files.join(' | '),s.requiredAction]);
    return csv(rows);
  }
  function toHtml(audit) {
    const esc = value => text(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const scopeRows=audit.scopeRows.map(s=>`<tr><td>${esc(s.label)}</td><td>${esc(s.status)}</td><td>${s.dxfCount}</td><td>${s.generatedCount}</td><td>${s.holdCount}</td><td>${s.documentationCount}</td><td>${esc(s.files.join(' | '))}</td><td>${esc(s.requiredAction)}</td></tr>`).join('');
    const drawingRows=audit.drawings.map(d=>`<tr><td>${esc(d.path)}</td><td>${esc(d.status)}</td><td>${esc(d.issueState)}</td><td>${esc(d.statusNotes.join(' | '))}</td><td>${esc(d.version)}</td><td>${esc(d.units)}</td><td>${d.entityCount}</td><td>${d.modelSpaceEntityCount}</td><td>${d.paperSpaceEntityCount}</td><td>${d.layers.length} · ${esc(d.layers.join(', '))}</td><td>${esc(Object.entries(d.entityTypes).map(([k,v])=>k+'='+v).join(', '))}</td><td>${d.nativeDimensions}</td><td>${d.threeDFaces}</td><td>${d.textEntities+d.mtxtEntities}</td><td>${d.paperSpaceLayouts}</td><td>${esc(d.errors.concat(d.warnings).join(' | '))}</td></tr>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX DXF Detail Completeness v186</title><style>body{font:14px/1.5 Arial,sans-serif;max-width:1400px;margin:24px auto;padding:0 18px;color:#172d3c}h1,h2{color:#0d5068}table{border-collapse:collapse;width:100%;font-size:12px;margin:12px 0}td,th{border:1px solid #ccd8df;padding:6px;text-align:left;vertical-align:top}th{background:#edf4f7}.warning{padding:12px;background:#fff3db;border-left:4px solid #c58b29}.metric{display:inline-block;margin:4px 14px 4px 0;padding:8px 12px;background:#eef4f7;border-radius:6px}.pass{color:#087b47;font-weight:bold}.fail{color:#b42318;font-weight:bold}</style></head><body><h1>TERRAVEX · DXF DETAIL COMPLETENESS &amp; STRUCTURAL AUDIT</h1><p>Version ${esc(audit.version)} · ${esc(audit.summary.generatedAt)} · Project ${esc(audit.summary.projectTitle||'Not supplied')} · Revision ${esc(audit.summary.modelRevision||'Not supplied')}</p><div class="warning"><b>${esc(audit.summary.classification)}</b><br>This is a file-structure and drawing-scope audit. It does not certify design adequacy, code compliance, survey accuracy, drawing scale interpretation, plotting, or construction approval. Missing geometry is never inferred from area schedules or text-only inputs.</div><div class="metric">DXF files: <b>${audit.summary.dxfCount}</b></div><div class="metric">Entities: <b>${audit.summary.totalEntities}</b></div><div class="metric">Layers: <b>${audit.summary.totalLayers}</b></div><div class="metric">Native dimensions: <b>${audit.summary.totalNativeDimensions}</b></div><div class="metric">3DFACE: <b>${audit.summary.total3DFaces}</b></div><div class="metric">Text annotations: <b>${audit.summary.totalTextAnnotations}</b></div><div class="metric">Paper-space layouts: <b>${audit.summary.totalPaperSpaceLayouts}</b></div><h2>1. Detail scope coverage</h2><table><thead><tr><th>Scope</th><th>Status</th><th>DXF</th><th>Generated</th><th>HOLD</th><th>Docs only</th><th>Files</th><th>Required action</th></tr></thead><tbody>${scopeRows}</tbody></table><h2>2. Per-drawing DXF audit</h2><table><thead><tr><th>File</th><th>File QA</th><th>Issue state</th><th>Status notes</th><th>Version</th><th>Units</th><th>Entities</th><th>Model-space</th><th>Paper-space</th><th>Layers / names</th><th>Entity type inventory</th><th>Native DIMENSION</th><th>3DFACE</th><th>Text</th><th>Paper-space layouts</th><th>Errors / warnings</th></tr></thead><tbody>${drawingRows}</tbody></table><h2>3. Interpretation boundaries</h2><ul><li>Native DIMENSION entities are counted separately from dimensions drawn with LINE/TEXT; native entity presence does not guarantee associative parametric dimensions.</li><li>3DFACE records represent faceted surfaces and do not imply closed solids, watertight meshes, BIM solids or structural adequacy.</li><li>MEP/Fire line routes are geometry only unless a connected, validated discipline solver supplies design calculations.</li><li>Paper-space / plotting layouts are only reported as generated if an actual DXF contains them; model-space sheet graphics are not paper-space layouts.</li><li>HOLD drawings are valid status sheets, not completed discipline details.</li><li>Generated geometry is source-derived and revision-bound; verify it in the target CAD application before issue.</li></ul></body></html>`;
  }
  return {version:VERSION,auditDxf,auditArtifacts,toCsv,toHtml,detailScopes:DETAIL_SCOPES.map(({id,label})=>({id,label})),_test:{parsePairs,MAIN_ENTITY_TYPES,UNIT_NAMES}};
});
