/* TERRAVEX v158.1.0 — Full multi-sheet Field Engineering detail register.
 * Renders ALL captured/source-returned values across A0 DXF sheets.
 * Does not invent missing structural, geotechnical, MEP or code-compliance design data.
 */
(function (root) {
  'use strict';
  if (!root || root.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158) return;

  const VERSION = '158.1.0';
  const SHEET_W = 1189, SHEET_H = 841, SAFE_INPUT_LIMIT = 2400;
  const COL_LINES = 54, LINE_PITCH = 12.0, TEXT_HEIGHT = 4.0, COL_CHARS = 112;
  const esc = value => String(value == null ? '' : value);
  const num = value => value === null || value === undefined || String(value).trim() === '' ? null : (Number.isFinite(Number(value)) ? Number(value) : null);
  const round = (value, places = 3) => { const n = num(value); return n == null ? 'NOT RECORDED' : n.toFixed(places); };

  function ascii(value) {
    return esc(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/[×]/g, 'x')
      .replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
      .replace(/[^\x20-\x7E]/g, ' ').replace(/[\\{}<>\[\]`]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function wrapText(value, maxChars = COL_CHARS) {
    const source = ascii(value);
    if (!source) return [' '];
    const lines = [];
    for (const rawLine of source.split(/\s*\n\s*/)) {
      const words = rawLine.split(/\s+/).filter(Boolean);
      let line = '';
      for (let word of words) {
        while (word.length > maxChars) {
          if (line) { lines.push(line); line = ''; }
          lines.push(word.slice(0, maxChars)); word = word.slice(maxChars);
        }
        if (!word) continue;
        if (!line) line = word;
        else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
        else { lines.push(line); line = word; }
      }
      if (line) lines.push(line);
    }
    return lines.length ? lines : [' '];
  }
  function cleanFieldValue(field) {
    let value = field && field.value;
    if (value === true) value = 'YES'; else if (value === false) value = 'NO';
    else if (value == null || value === '') value = 'NOT ENTERED';
    return esc(value) + (field && field.unit ? ' ' + esc(field.unit) : '') + (field && field.valueTruncated ? ' [SOURCE VALUE TRUNCATED]' : '');
  }
  function fieldHaystack(field) {
    return [field && field.id, field && field.name, field && field.label, field && field.pageTitle, field && field.page, field && field.group].map(esc).join(' ').toLowerCase();
  }
  function readinessFor(snapshot, ids, titlePattern) {
    const rows = Array.isArray(snapshot && snapshot.fieldReadiness) ? snapshot.fieldReadiness : [];
    return rows.find(row => ids.includes(row.id)) || rows.find(row => titlePattern && titlePattern.test(esc(row.title))) || null;
  }
  function pickFields(snapshot, patterns) {
    const fields = (Array.isArray(snapshot && snapshot.fields) ? snapshot.fields : []).filter(field => {
      if (!field || field.provided !== true) return false;
      const haystack = fieldHaystack(field);
      return patterns.some(pattern => pattern.test(haystack));
    });
    const seen = new Set();
    return fields.filter(field => {
      const key = String(field.page || '') + '|' + String(field.id || '') + '|' + String(field.value);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }
  function readinessStatus(snapshot, definition) {
    const status = readinessFor(snapshot, definition.ids, definition.titlePattern);
    if (status) return status.status;
    return pickFields(snapshot, definition.patterns).length ? 'INPUTS CAPTURED - NOT VERIFIED' : 'NOT RECORDED / REVIEW REQUIRED';
  }
  function parseCsv(source) {
    const text = esc(source).replace(/^\uFEFF/, '');
    const rows = []; let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
      else if (ch === ',' && !quoted) { row.push(cell); cell = ''; }
      else if ((ch === '\n' || ch === '\r') && !quoted) { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => String(x).trim())) rows.push(row); row = []; }
      else cell += ch;
    }
    if (cell.length || row.length) { row.push(cell); if (row.some(x => String(x).trim())) rows.push(row); }
    return rows;
  }
  function csvRecords(source) {
    const rows = parseCsv(source); if (!rows.length) return [];
    const headers = rows[0].map((x, i) => String(x || ('COLUMN_' + (i + 1))).trim());
    return rows.slice(1).filter(row => row.some(x => String(x).trim())).map(row => {
      const record = {}; headers.forEach((header, i) => { record[header] = row[i] == null ? '' : row[i]; }); return record;
    });
  }
  function safeApiSnapshot(api, method) { try { return api && typeof api[method] === 'function' ? api[method]() : null; } catch (_) { return null; } }
  function reinforcementData() {
    const api = root.TERRAVEX_REINFORCEMENT_STUDIO;
    const csv = safeApiSnapshot(api, 'getBbsCsv');
    return { available: !!api, rows: typeof csv === 'string' ? csvRecords(csv) : [], status: safeApiSnapshot(api, 'status'), package: safeApiSnapshot(api, 'getPackage') };
  }
  function boqData() {
    const api = root.TERRAVEX_BOQ_BBS_DOCS_V93;
    const report = safeApiSnapshot(api, 'getSnapshot');
    const boq = report && report.boq;
    return { available: !!api, connected: !!report, rows: Array.isArray(boq && boq.rows) ? boq.rows : [], totalItems: Number(boq && boq.totalItems) || 0, pricedCount: Number(boq && boq.pricedCount) || 0, unpricedCount: Number(boq && boq.unpricedCount) || 0, subtotal: num(boq && boq.subtotal), currency: report && report.project && report.project.currency || 'NOT RECORDED' };
  }
  function flattenObject(value, prefix = '', out = [], depth = 0) {
    if (value == null || depth > 4) return out;
    if (Array.isArray(value)) {
      if (!value.length) out.push(prefix + ': []');
      value.forEach((item, i) => flattenObject(item, prefix + '[' + i + ']', out, depth + 1));
    } else if (typeof value === 'object') {
      const entries = Object.entries(value).filter(([key]) => !/password|secret|token|credential|private.?key|api.?key/i.test(key));
      if (!entries.length && prefix) out.push(prefix + ': {}');
      entries.forEach(([key, child]) => flattenObject(child, prefix ? prefix + '.' + key : key, out, depth + 1));
    } else out.push((prefix ? prefix + ': ' : '') + String(value));
    return out;
  }
  function recordLines(label, record) {
    const fields = Object.entries(record || {}).filter(([key]) => !/password|secret|token|credential|private.?key|api.?key/i.test(key));
    if (!fields.length) return [label + ': NO SOURCE FIELDS'];
    const out = [];
    fields.forEach(([key, value]) => {
      if (value && typeof value === 'object') flattenObject(value, label + ' | ' + key, out, 0);
      else out.push(label + ' | ' + key + ' = ' + (value == null || value === '' ? 'NOT RECORDED' : String(value)));
    });
    return out;
  }
  function modelLines(snapshot) {
    const m = snapshot && snapshot.model || {};
    return [
      'PROJECT: ' + (snapshot && snapshot.projectName || m.projectTitle || 'NOT ENTERED'),
      'PROJECT ID: ' + (snapshot && snapshot.projectId || 'NOT RECORDED'),
      'BUILDING USE: ' + (m.buildingUse || 'NOT ENTERED'), 'FOOTPRINT SHAPE: ' + (m.shape || 'NOT ENTERED'),
      'STOREYS: ' + (m.floors == null ? 'NOT ENTERED' : m.floors),
      'DIMENSION A: ' + (m.dimensionA == null ? 'NOT ENTERED' : m.dimensionA + ' m'),
      'DIMENSION B: ' + (m.dimensionB == null ? 'NOT ENTERED' : m.dimensionB + ' m'),
      'FLOOR-TO-FLOOR: ' + (m.floorHeightM == null ? 'NOT ENTERED' : m.floorHeightM + ' m'),
      'TOTAL MODEL HEIGHT: ' + (m.totalHeightM == null ? 'NOT RECORDED' : m.totalHeightM + ' m'),
      'PLOT AREA: ' + (m.plotAreaM2 == null ? 'NOT RECORDED' : m.plotAreaM2 + ' m2'),
      'FOOTPRINT AREA: ' + (m.footprintAreaM2 == null ? 'NOT RECORDED' : m.footprintAreaM2 + ' m2'),
      'GROSS FLOOR AREA: ' + (m.grossFloorAreaM2 == null ? 'NOT RECORDED' : m.grossFloorAreaM2 + ' m2'),
      'COVERAGE: ' + (m.coveragePercent == null ? 'NOT RECORDED' : m.coveragePercent + ' %'),
      'FAR: ' + (m.far == null ? 'NOT RECORDED' : m.far)
    ];
  }
  function makeLevelSchedule(model) {
    const floors = Math.max(0, Math.min(100, Math.floor(num(model && model.floors) || 0)));
    const floorHeight = num(model && model.floorHeightM), out = [];
    if (floorHeight == null || floorHeight <= 0) return out;
    for (let level = 0; level <= floors; level++) out.push({ level: level === 0 ? 'L00 / MODEL ORIGIN' : 'L' + String(level).padStart(2, '0'), relativeElevationM: Number((level * floorHeight).toFixed(3)), basis: 'MODEL-RELATIVE ONLY; SURVEY RL NOT ASSIGNED' });
    return out;
  }

  const SECTION_DEFS = [
    { id:'TVX-FE-00', slug:'PROJECT-DESIGN-BASIS', title:'PROJECT & DESIGN BASIS', ids:['project-basis'], titlePattern:/project|design basis/i, patterns:[/project|building use|occupancy|design life|importance|authority|jurisdiction|code|standard|criteria|performance|floor|storey|dimension|coverage|far|project id/i], notes:['Use the adopted project code edition and signed design basis.','Model dimensions are source inputs, not survey-certified dimensions.'] },
    { id:'TVX-FE-01', slug:'SITE-SURVEY-SETTING-OUT', title:'SITE, SURVEY & SETTING OUT', ids:['survey-site','site-context'], titlePattern:/survey|site|boundary|level/i, patterns:[/survey|topograph|boundary|benchmark|datum|crs|coordinate|north|level|contour|elevation|setting out|control point|latitude|longitude|setback|access|road|drainage|utility|adjacent|easement|entry|exit/i], notes:['Do not use device location as a legal survey control.','Coordinate origin, CRS, horizontal datum and vertical benchmark require survey confirmation.'] },
    { id:'TVX-FE-02', slug:'ARCHITECTURE-LIFE-SAFETY', title:'ARCHITECTURE & LIFE SAFETY', ids:['architecture-life-safety'], titlePattern:/architecture|life safety/i, patterns:[/room|area|corridor|stair|lift|elevator|accessibility|egress|exit|fire separation|occupancy|facade|window|glazing|daylight|balcony|ramp|door|ceiling|floor finish|roof|elevation|section/i], notes:['Room, door and window schedules appear only when corresponding source inputs exist.','Egress and accessibility require adopted-code review.'] },
    { id:'TVX-FE-03', slug:'STRUCTURAL-MEMBER-DATA', title:'STRUCTURAL SYSTEM & MEMBER DATA', ids:['structural-design'], titlePattern:/structural|load/i, patterns:[/structural|load|dead|live|wind load|seismic load|combination|grid|bay|span|beam|column|slab|shear|moment|reinforcement|rebar|steel|concrete|member|stiffness|support|restraint/i], notes:['Member sizes, loads, materials and reinforcement must link to a checked structural model.','Concept massing or solver availability is not structural design approval.'] },
    { id:'TVX-FE-04', slug:'GEOTECHNICAL-FOUNDATION', title:'GEOTECHNICAL & FOUNDATION', ids:['geotechnical-foundation'], titlePattern:/geotechnical|foundation|soil/i, patterns:[/soil|borehole|spt|cpt|groundwater|geotech|foundation|pile|bearing|q.?allow|raft|footing|subsoil|strata|settlement|liquefaction|ground improvement/i], notes:['No soil profile, bearing capacity or pile length is inferred from building geometry.','Attach project-specific investigation logs and geotechnical recommendations.'] },
    { id:'TVX-FE-05', slug:'REINFORCEMENT-BBS', title:'REINFORCEMENT & BBS', ids:['structural-design'], titlePattern:/reinforcement|structural/i, patterns:[/rebar|reinfor|bar diameter|bar mark|bar spacing|cover|development length|lap length|anchorage|stirrup|tie spacing|cut length|bending schedule/i], notes:['BBS values remain source/user-specified; confirm member link and approved detailing rules.','No bar spacing, lap, hook or anchorage length is generated unless supplied by a linked design.'] },
    { id:'TVX-FE-06', slug:'MEP-ELECTRICAL-FIRE', title:'MEP, ELECTRICAL & FIRE', ids:['mep-fire'], titlePattern:/mep|fire|electrical/i, patterns:[/mep|electrical|power|water|plumbing|sanitary|sewer|hvac|ventilation|duct|sprinkler|hydrant|detector|fire alarm|riser|shaft|pump|cable|earthing/i], notes:['Pipe/duct sizes, cable schedules and equipment capacities require discipline design inputs.','Fire/life-safety layouts require adopted-code and authority review.'] },
    { id:'TVX-FE-07', slug:'QUANTITY-BOQ-PROCUREMENT', title:'QUANTITY, BOQ & PROCUREMENT', ids:['quantity-bim-cad'], titlePattern:/quantity|bim|cad/i, patterns:[/boq|quantity|takeoff|unit rate|rate|cost|estimate|procurement|material schedule|wastage|supplier|lead time|purchase/i], notes:['Geometry-only take-off is not a material-specific BOQ.','Rates, currency, source and pricing date require an approved commercial basis.'] },
    { id:'TVX-FE-08', slug:'SITE-EXECUTION-TEMPORARY-WORKS', title:'SITE EXECUTION & TEMPORARY WORKS', ids:['construction-safety'], titlePattern:/construction|safety|method/i, patterns:[/construction|method statement|sequence|hold point|temporary works|plant|equipment|risk assessment|safety|permit|scaffold|lifting|excavation|piling method|formwork|falsework|backfill|compaction|curing/i], notes:['Construction sequence and temporary works require project-specific method statements.','Verify permits, lifting plans, excavation support and safe access before execution.'] },
    { id:'TVX-FE-09', slug:'QAQC-MATERIALS-TESTING', title:'QA/QC, TESTING & H&S', ids:['materials-qaqc','construction-safety'], titlePattern:/quality|material|safety|construction/i, patterns:[/material|grade|batch|certificate|test|inspection|acceptance|ncr|witness|quality|weld|cube|cylinder|mill certificate|health|safety|permit|risk assessment/i], notes:['Inspection/test records must identify acceptance criteria, lot/member and responsible sign-off.','Checklist presence is not proof that an inspection or test passed.'] },
    { id:'TVX-FE-10', slug:'BIM-CAD-CLASH-DOCUMENT-CONTROL', title:'BIM/CAD, CLASH & DOCUMENT CONTROL', ids:['quantity-bim-cad'], titlePattern:/quantity|bim|cad|coordination/i, patterns:[/bim|ifc|cad|drawing|revision|clash|coordination|schedule|document|issued|approved|revision cloud|as built|as-built|dwg|dxf|rvt/i], notes:['Maintain one controlled drawing register and latest approved revision on site.','DXF export is not a native Revit/IFC model or external CAD round-trip certification.'] },
    { id:'TVX-FE-11', slug:'COMMISSIONING-HANDOVER-FM', title:'COMMISSIONING, HANDOVER & FM', ids:[], titlePattern:/\b(?:handover|commissioning|operations and maintenance|facility management)\b/i, patterns:[/commissioning|handover|operation and maintenance|o\s*&\s*m|asset register|maintenance plan|training|warranty|spare parts|testing and commissioning|facility management/i], notes:['Record test certificates, asset tags, O&M manuals, training and warranties.','Handover requirements remain project/contract dependent.'] }
  ];

  function sectionRows(def, snapshot, bbs, boq, levels) {
    const rows = [];
    const readiness = readinessStatus(snapshot, def);
    rows.push('READINESS STATUS: ' + readiness);
    const status = readinessFor(snapshot, def.ids, def.titlePattern);
    if (status) rows.push('READINESS COUNTS: INPUTS=' + (Number(status.inputCount) || 0) + ' | EVIDENCE=' + (Number(status.evidenceCount) || 0));
    const picked = pickFields(snapshot, def.patterns);
    rows.push('SOURCE INPUT RECORDS: ' + picked.length);
    if (picked.length) picked.forEach((field, index) => rows.push('INPUT ' + String(index + 1).padStart(3, '0') + ' | ' + (field.pageTitle || field.page || 'PAGE') + ' | ' + field.label + ' [' + (field.id || field.name || 'NO-ID') + '] = ' + cleanFieldValue(field)));
    else rows.push('NO MATCHING PROJECT INPUT RECORDED. REQUIRED DETAIL IS NOT GENERATED FROM THIS SOURCE.');

    if (def.id === 'TVX-FE-00') {
      modelLines(snapshot).forEach(x => rows.push('MODEL BASIS | ' + x));
      rows.push('ALL MODEL LEVELS: ' + levels.length);
      levels.forEach(x => rows.push('LEVEL | ' + x.level + ' | RELATIVE ELEVATION ' + x.relativeElevationM.toFixed(3) + ' m | ' + x.basis));
      if (snapshot.projectBasis) flattenObject(snapshot.projectBasis, 'PROJECT BASIS').forEach(x => rows.push(x));
    }
    if (def.id === 'TVX-FE-01') {
      const markers = snapshot && snapshot.spatialPlotting && Array.isArray(snapshot.spatialPlotting.features) ? snapshot.spatialPlotting.features : [];
      const blocked = snapshot && snapshot.spatialPlotting && snapshot.spatialPlotting.blocked || [];
      rows.push('VALIDATED MODEL-LOCAL MARKERS: ' + markers.length + ' | BLOCKED MARKERS: ' + blocked.length);
      markers.forEach((marker, i) => { const p = marker.point || {}; rows.push('MARKER ' + (i + 1) + ' | ' + (marker.label || marker.name || marker.id || 'MARKER') + ' | X=' + round(p.x) + ' m | Y=' + round(p.y) + ' m | Z=' + round(p.z) + ' m'); });
      blocked.forEach((marker, i) => rows.push('BLOCKED MARKER ' + (i + 1) + ' | ' + JSON.stringify(marker)));
      rows.push('COORDINATE RULE: MODEL-LOCAL XYZ ONLY; NO CRS TRANSFORM ASSUMED.');
    }
    if (def.id === 'TVX-FE-02') {
      ['mansion','floors'].forEach(key => { const value = snapshot.moduleSnapshots && snapshot.moduleSnapshots[key]; if (value) flattenObject(value, key.toUpperCase() + ' MODULE').forEach(x => rows.push(x)); });
    }
    if (def.id === 'TVX-FE-03') {
      ['solver','workspace','automation'].forEach(key => { const value = snapshot.moduleSnapshots && snapshot.moduleSnapshots[key]; if (value) flattenObject(value, key.toUpperCase() + ' MODULE').forEach(x => rows.push(x)); });
    }
    if (def.id === 'TVX-FE-04') {
      ['geotechnical','pileSite'].forEach(key => { const value = snapshot.moduleSnapshots && snapshot.moduleSnapshots[key]; if (value) flattenObject(value, key.toUpperCase() + ' MODULE').forEach(x => rows.push(x)); });
    }
    if (def.id === 'TVX-FE-05') {
      rows.push('LINKED BBS SOURCE ROWS: ' + bbs.rows.length + ' | MODULE AVAILABLE: ' + (bbs.available ? 'YES' : 'NO'));
      if (bbs.rows.length) bbs.rows.forEach((record, i) => rows.push(...recordLines('BBS ROW ' + String(i + 1).padStart(4, '0'), record)));
      else rows.push('NO MEMBER-SPECIFIC BBS ROWS RETURNED BY THE CURRENT REINFORCEMENT MODULE.');
      if (bbs.package) flattenObject(bbs.package, 'REINFORCEMENT DETAIL PACKAGE').forEach(x => rows.push(x));
      if (bbs.status) flattenObject(bbs.status, 'REINFORCEMENT MODULE STATUS').forEach(x => rows.push(x));
    }
    if (def.id === 'TVX-FE-06') {
      ['workspace','automation'].forEach(key => { const value = snapshot.moduleSnapshots && snapshot.moduleSnapshots[key]; if (value) flattenObject(value, key.toUpperCase() + ' MODULE').forEach(x => rows.push(x)); });
    }
    if (def.id === 'TVX-FE-07') {
      rows.push('BOQ MODULE CONNECTED: ' + (boq.connected ? 'YES' : 'NO'));
      rows.push('BOQ ITEM COUNT: ' + boq.totalItems + ' | PRICED: ' + boq.pricedCount + ' | UNPRICED: ' + boq.unpricedCount);
      rows.push('BOQ SUBTOTAL: ' + (boq.subtotal == null ? 'NOT AVAILABLE' : boq.currency + ' ' + boq.subtotal.toFixed(2)));
      if (boq.rows.length) boq.rows.forEach((record, i) => rows.push(...recordLines('BOQ ROW ' + String(i + 1).padStart(4, '0'), record)));
      else rows.push('NO BOQ ROWS RETURNED BY THE CURRENT QUANTITY MODULE.');
    }
    if (def.id === 'TVX-FE-09') {
      const materials = Array.isArray(snapshot && snapshot.materials) ? snapshot.materials : [];
      const evidence = Array.isArray(snapshot && snapshot.evidence) ? snapshot.evidence : [];
      rows.push('MATERIAL REGISTER ROWS: ' + materials.length);
      materials.forEach((record, i) => rows.push(...recordLines('MATERIAL ' + String(i + 1).padStart(4, '0'), record)));
      rows.push('EVIDENCE REGISTER ROWS: ' + evidence.length);
      evidence.forEach((record, i) => rows.push(...recordLines('EVIDENCE ' + String(i + 1).padStart(4, '0'), record)));
      rows.push('EVIDENCE SUMMARY: ' + JSON.stringify(snapshot.evidenceSummary || {}));
    }
    if (def.id === 'TVX-FE-08') {
      ['automation','workspace'].forEach(key => { const value = snapshot.moduleSnapshots && snapshot.moduleSnapshots[key]; if (value) flattenObject(value, key.toUpperCase() + ' MODULE').forEach(x => rows.push(x)); });
    }
    if (def.id === 'TVX-FE-11') {
      const module = snapshot && snapshot.moduleSnapshots && snapshot.moduleSnapshots.workspace;
      if (module) flattenObject(module, 'WORKSPACE SOURCE').forEach(x => rows.push(x));
      rows.push('HANDOVER INPUTS: ' + (picked.length ? 'RECORDED - REVIEW REQUIRED' : 'NOT RECORDED'));
    }
    def.notes.forEach(note => rows.push('ENGINEERING LIMITATION / CHECK: ' + note));
    rows.push('ISSUE CLASSIFICATION: SOURCE-DERIVED INFORMATION ONLY; NOT IFC / NOT APPROVED FOR CONSTRUCTION.');
    return rows;
  }

  function completeInputRows(snapshot) {
    const rows = [];
    const fields = Array.isArray(snapshot && snapshot.fields) ? snapshot.fields : [];
    rows.push('TOTAL DISCOVERED INPUT CONTROLS: ' + fields.length);
    rows.push('ENTERED INPUT CONTROLS: ' + (Number(snapshot && snapshot.enteredFieldCount) || fields.filter(f => f && f.provided).length));
    rows.push('CAPTURE LIMITS: ' + JSON.stringify(snapshot && snapshot.captureLimits || {}));
    const entered = fields.filter(f => f && f.provided);
    rows.push('ALL ENTERED INPUT VALUES FOLLOW; NO 8-ROW DISCIPLINE LIMIT IS APPLIED.');
    entered.forEach((field, i) => rows.push('INPUT ' + String(i + 1).padStart(4, '0') + ' | PAGE=' + (field.pageTitle || field.page || 'NOT RECORDED') + ' | GROUP=' + (field.group || 'UNASSIGNED') + ' | LABEL=' + field.label + ' | ID=' + (field.id || '') + ' | VALUE=' + cleanFieldValue(field)));
    const checks = Array.isArray(snapshot && snapshot.criticalChecklist) ? snapshot.criticalChecklist : [];
    rows.push('REQUIRED PROJECT CHECKS: ' + checks.length);
    checks.forEach((item, i) => rows.push('CHECK ' + String(i + 1).padStart(3, '0') + ' | ' + item.item + ' | ' + item.status + ' | ' + (item.applicability || 'PROJECT DEPENDENT')));
    return rows;
  }

  function entityLine(layer, x1, y1, x2, y2) {
    return '0\nLINE\n8\n' + layer + '\n10\n' + Number(x1).toFixed(3) + '\n20\n' + Number(y1).toFixed(3) + '\n30\n0.000\n11\n' + Number(x2).toFixed(3) + '\n21\n' + Number(y2).toFixed(3) + '\n31\n0.000\n';
  }
  function entityText(layer, x, y, height, value) {
    return '0\nTEXT\n8\n' + layer + '\n7\nTVX_FIELD\n10\n' + Number(x).toFixed(3) + '\n20\n' + Number(y).toFixed(3) + '\n30\n0.000\n40\n' + Number(height).toFixed(3) + '\n1\n' + (ascii(value) || ' ') + '\n';
  }
  function rect(layer, x, y, w, h) {
    return entityLine(layer, x, y, x + w, y) + entityLine(layer, x + w, y, x + w, y + h) + entityLine(layer, x + w, y + h, x, y + h) + entityLine(layer, x, y + h, x, y);
  }
  function chunkLines(rows) {
    const lines = [];
    rows.forEach((row, index) => {
      const wrapped = wrapText(String(index + 1).padStart(4, '0') + ' | ' + row, COL_CHARS);
      wrapped.forEach((line, part) => lines.push(part ? '       ' + line : line));
    });
    if (!lines.length) lines.push('NO RECORDED SOURCE VALUES.');
    const pages = [];
    for (let i = 0; i < lines.length; i += COL_LINES * 2) pages.push(lines.slice(i, i + COL_LINES * 2));
    return pages;
  }
  function pageEntities(page, snapshot, location, pageNumber, totalPages) {
    const x = location.x, y = location.y, parts = [];
    parts.push(rect('TVX_BORDER', x + 8, y + 8, SHEET_W - 16, SHEET_H - 16));
    parts.push(entityText('TVX_TITLE', x + 20, y + 814, 9.0, 'TERRAVEX FIELD ENGINEERING | ' + page.title));
    parts.push(entityText('TVX_SUBTITLE', x + 20, y + 797, 4.8, 'PROJECT: ' + (snapshot.projectName || 'UNNAMED PROJECT') + ' | PROJECT ID: ' + (snapshot.projectId || 'NOT RECORDED')));
    parts.push(entityText('TVX_SUBTITLE', x + 20, y + 786, 4.4, 'SHEET: ' + page.id + ' | PAGE ' + pageNumber + ' OF ' + totalPages + ' | REVISION: ' + (snapshot.inputFingerprint || 'NOT RECORDED')));
    parts.push(entityText('TVX_WARNING', x + 20, y + 774, 4.4, 'SOURCE-DERIVED INPUT / SCHEDULE REGISTER. NOT A SIGNED DESIGN, IFC ISSUE OR APPROVED-FOR-CONSTRUCTION DRAWING.'));
    parts.push(entityLine('TVX_BORDER', x + 18, y + 767, x + SHEET_W - 18, y + 767));
    parts.push(entityLine('TVX_SUBTITLE', x + 594, y + 755, x + 594, y + 47));
    const startY = y + 751;
    page.lines.slice(0, COL_LINES).forEach((line, i) => parts.push(entityText('TVX_CONTENT', x + 20, startY - i * LINE_PITCH, TEXT_HEIGHT, line)));
    page.lines.slice(COL_LINES, COL_LINES * 2).forEach((line, i) => parts.push(entityText('TVX_CONTENT', x + 610, startY - i * LINE_PITCH, TEXT_HEIGHT, line)));
    parts.push(entityLine('TVX_BORDER', x + 18, y + 42, x + SHEET_W - 18, y + 42));
    parts.push(entityText('TVX_FOOTER', x + 20, y + 29, 3.6, 'VERIFY APPROVED REVISION, SOURCE RECORDS, SURVEY CONTROL AND DISCIPLINE SIGN-OFF BEFORE SITE EXECUTION.'));
    parts.push(entityText('TVX_FOOTER', x + 20, y + 17, 3.4, 'A0 LANDSCAPE | UNITS: mm | TERRAVEX v' + VERSION + ' | PAGE FINGERPRINT ' + (snapshot.inputFingerprint || 'N/A')));
    return parts.join('');
  }
  function dxfForPages(pages, snapshot, fileTag) {
    const layerMap = new Map([['0',7],['TVX_BORDER',7],['TVX_TITLE',5],['TVX_SUBTITLE',4],['TVX_CONTENT',7],['TVX_WARNING',1],['TVX_FOOTER',8]]);
    const positioned = pages.map((page, i) => ({page, x:(i % 2) * (SHEET_W + 40), y:-Math.floor(i / 2) * (SHEET_H + 40)}));
    const maxX = positioned.length ? Math.max(...positioned.map(p => p.x + SHEET_W)) : SHEET_W;
    const minY = positioned.length ? Math.min(...positioned.map(p => p.y)) : 0;
    const maxY = SHEET_H;
    const n = value => Number(value).toFixed(3);
    const header = '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n4\n9\n$MEASUREMENT\n70\n1\n9\n$EXTMIN\n10\n0.000\n20\n' + n(minY) + '\n30\n0.000\n9\n$EXTMAX\n10\n' + n(maxX) + '\n20\n' + n(maxY) + '\n30\n0.000\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n2\n9\n$TEXTSTYLE\n7\nTVX_FIELD\n9\n$CLAYER\n8\n0\n0\nENDSEC\n';
    let tables = '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nVPORT\n70\n1\n0\nVPORT\n2\n*Active\n70\n0\n10\n0\n20\n0\n11\n1\n21\n1\n12\n594.500\n22\n420.500\n13\n0\n23\n0\n14\n0.5\n24\n0.5\n15\n0.5\n25\n0.5\n16\n0\n26\n0\n36\n1\n17\n594.500\n27\n420.500\n37\n0\n40\n900.000\n41\n1.3333\n42\n50\n43\n0\n44\n0\n50\n0\n51\n0\n71\n0\n72\n1000\n73\n1\n74\n3\n75\n0\n76\n0\n77\n0\n78\n0\n0\nENDTAB\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n' + layerMap.size + '\n';
    for (const [name, color] of layerMap) tables += '0\nLAYER\n2\n' + name + '\n70\n0\n62\n' + color + '\n6\nCONTINUOUS\n';
    tables += '0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nTVX_FIELD\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n4.0\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    const blocks = '0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n';
    const entities = positioned.map((p, i) => pageEntities(p.page, snapshot, p, i + 1, pages.length)).join('');
    const content = header + tables + blocks + '0\nSECTION\n2\nENTITIES\n' + entities + '0\nENDSEC\n0\nEOF\n';
    if (!content.startsWith('0\nSECTION\n2\nHEADER') || !content.endsWith('0\nEOF\n') || !content.includes('TVX_TITLE') || /(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(content)) throw new Error('Multi-sheet Field Engineering DXF failed internal structural preflight.');
    return {content, stats:{pages:pages.length,bytes:new TextEncoder().encode(content).byteLength,entities:(content.match(/^0\n(?:LINE|TEXT)\n/gm)||[]).length,textEntities:(content.match(/^0\nTEXT\n/gm)||[]).length,lineEntities:(content.match(/^0\nLINE\n/gm)||[]).length}};
  }
  function makePagesForSection(def, snapshot, bbs, boq, levels) {
    const rows = sectionRows(def, snapshot, bbs, boq, levels);
    return chunkLines(rows).map((lines, i) => ({id:def.id, slug:def.slug, title:def.title + (i ? ' - CONTINUED ' + (i + 1) : ''), lines, rowCount:lines.length}));
  }
  function build(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.fields) || !snapshot.model) throw new Error('A current field-design snapshot and Section 01 model summary are required.');
    if (snapshot.fields.length > SAFE_INPUT_LIMIT) throw new Error('Field snapshot exceeds the approved input bound.');
    const levels = makeLevelSchedule(snapshot.model), bbs = reinforcementData(), boq = boqData();
    const discipline = SECTION_DEFS.map(def => ({def, pages:makePagesForSection(def, snapshot, bbs, boq, levels)}));
    const allInputDef = {id:'TVX-FE-12',slug:'COMPLETE-INPUT-REGISTER',title:'COMPLETE CAPTURED INPUT REGISTER',patterns:[]};
    const allInputPages = chunkLines(completeInputRows(snapshot)).map((lines, i) => ({id:allInputDef.id,slug:allInputDef.slug,title:allInputDef.title + (i ? ' - CONTINUED ' + (i + 1) : ''),lines,rowCount:lines.length}));
    const projectPages = chunkLines([
      ...modelLines(snapshot),
      'MODEL RELATIVE FLOOR LEVELS: ' + levels.length,
      ...levels.map(x => 'LEVEL ' + x.level + ' | ' + x.relativeElevationM.toFixed(3) + ' m | ' + x.basis),
      'MATERIAL RECORDS: ' + ((snapshot.materials || []).length),
      'EVIDENCE RECORDS: ' + ((snapshot.evidence || []).length),
      'BBS RECORDS: ' + bbs.rows.length,
      'BOQ RECORDS: ' + boq.rows.length,
      'ENTERED PROJECT INPUTS: ' + (snapshot.enteredFieldCount || 0) + ' / ' + snapshot.fields.length,
      'LEVEL DATUM: MODEL ORIGIN ONLY; NOT SURVEY REDUCED LEVEL.'
    ]).map((lines, i) => ({id:'TVX-FE-OVERVIEW',slug:'PROJECT-OVERVIEW',title:'PROJECT BASIS & LEVEL SCHEDULE' + (i ? ' - CONTINUED ' + (i + 1) : ''),lines,rowCount:lines.length}));

    const groups = [{id:'TVX-FE-OVERVIEW',slug:'PROJECT-OVERVIEW',title:'PROJECT BASIS & LEVEL SCHEDULE',pages:projectPages}, ...discipline.map(x => ({id:x.def.id,slug:x.def.slug,title:x.def.title,pages:x.pages})), {id:allInputDef.id,slug:allInputDef.slug,title:allInputDef.title,pages:allInputPages}];
    const allPages = groups.flatMap(group => group.pages);
    const combined = dxfForPages(allPages, snapshot, 'ALL');
    const disciplineFiles = groups.flatMap(group => group.pages.map((page, pageIndex) => {
      const result = dxfForPages([page], snapshot, group.slug + '-PAGE-' + (pageIndex + 1));
      return {name:'02-FIELD-SHEETS/DISCIPLINE/' + group.id + '-' + group.slug + '-PAGE-' + String(pageIndex + 1).padStart(3, '0') + '-R12-MM.dxf', content:result.content, stats:result.stats, title:group.title + ' / PAGE ' + (pageIndex + 1), id:group.id, pageIndex:pageIndex + 1};
    }));
    const sectionStats = SECTION_DEFS.map(def => {
      const selected = pickFields(snapshot, def.patterns);
      const group = groups.find(x => x.id === def.id);
      return {id:def.id,title:def.title,status:readinessStatus(snapshot,def),sourceFieldCount:selected.length,pages:group ? group.pages.length : 0};
    });
    const csvEscape = value => '"' + esc(value).replace(/"/g,'""') + '"';
    const levelsCsv = '\uFEFF' + ['Level,Relative elevation (m),Basis', ...levels.map(level => [level.level,level.relativeElevationM,level.basis].map(csvEscape).join(','))].join('\r\n') + '\r\n';
    const fileIndex = disciplineFiles.map(file => ({id:file.id,title:file.title,file:file.name,pages:file.stats.pages}));
    const index = {
      schema:'terravex.field-construction-detail-set.v158.1.0', version:VERSION,
      projectName:snapshot.projectName || null, projectId:snapshot.projectId || null,
      inputFingerprint:snapshot.inputFingerprint || null, capturedAt:snapshot.capturedAt || null,
      combinedDrawing:{file:'02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf',format:'ASCII DXF AC1009/R12',units:'mm',pages:allPages.length,layout:'A0 landscape sheets tiled in model space; use ZOOM EXTENTS then zoom to a single sheet'},
      disciplineDrawings:fileIndex,
      dataCounts:{discoveredInputs:snapshot.fields.length,enteredInputs:Number(snapshot.enteredFieldCount)||0,bbsRows:bbs.rows.length,boqRows:boq.rows.length,materials:(snapshot.materials||[]).length,evidence:(snapshot.evidence||[]).length,levels:levels.length},
      sections:sectionStats, levels, limitations:[
        'All captured non-empty source input fields, BBS rows, BOQ rows, material records, evidence records and model-relative floor levels are printed across multi-page DXF sheets; no previous per-card eight-field, four-BBS-row, five-BOQ-row or five-level preview cap is used.',
        'Source input presence is not design verification. Blank/missing values remain explicitly missing.',
        'The app does not fabricate structural member sizing/reinforcement, geotechnical parameters, MEP routes/capacities or code compliance where a checked source module has not generated them.',
        'Model-relative floor elevations are not survey reduced levels. The DXF is an information/coordination register, not a signed IFC or approved-for-construction drawing.'
      ], captureLimits:snapshot.captureLimits || null
    };
    return {content:combined.content,index,levelsCsv,disciplineFiles,stats:{version:VERSION,bytes:combined.stats.bytes,entities:combined.stats.entities,textEntities:combined.stats.textEntities,lineEntities:combined.stats.lineEntities,pages:allPages.length,disciplineFiles:disciplineFiles.length,sections:sectionStats.length,levels:levels.length,sourceFields:snapshot.fields.length,enteredFields:Number(snapshot.enteredFieldCount)||0,bbsRows:bbs.rows.length,boqRows:boq.rows.length,sheetWidthMm:SHEET_W,sheetHeightMm:SHEET_H}};
  }
  const api = {version:VERSION,build,buildLevelSchedule:makeLevelSchedule,getSections:()=>SECTION_DEFS.map(section=>({id:section.id,title:section.title,slug:section.slug}))};
  root.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
