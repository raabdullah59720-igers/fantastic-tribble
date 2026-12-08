/* TERRAVEX v158 — Field Engineering Construction Sheets.
 * Builds a readable, source-traceable A0-style R12 DXF schedule sheet set.
 * Only captured project values and exposed module outputs are displayed; missing design data is never inferred.
 */
(function (root) {
  'use strict';
  if (!root || root.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158) return;

  const VERSION = '158.0.2';
  const SHEET_W = 1189;
  const SHEET_H = 841;
  const SAFE_INPUT_LIMIT = 2400;
  const esc = value => String(value == null ? '' : value);
  const num = value => value === null || value === undefined || String(value).trim() === '' ? null : (Number.isFinite(Number(value)) ? Number(value) : null);
  const round = (value, places = 3) => {
    const n = num(value);
    return n == null ? 'NOT RECORDED' : n.toFixed(places);
  };

  function ascii(value, max = 112) {
    return esc(value)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/[×]/g, 'x')
      .replace(/[–—]/g, '-')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/[\\{}<>\[\]`]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);
  }

  function cleanFieldValue(field) {
    let value = field && field.value;
    if (value === true) value = 'YES';
    else if (value === false) value = 'NO';
    else if (value == null || value === '') value = 'NOT ENTERED';
    let out = esc(value);
    if (field && field.unit) out += ' ' + esc(field.unit);
    if (field && field.valueTruncated) out += ' [SOURCE VALUE TRUNCATED]';
    return out;
  }

  function fieldHaystack(field) {
    return [field && field.id, field && field.name, field && field.label, field && field.pageTitle, field && field.page, field && field.group].map(esc).join(' ').toLowerCase();
  }

  function splitLine(value, maxChars = 84) {
    const source = ascii(value, 1600);
    if (!source) return ['NOT RECORDED'];
    const words = source.split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
      if (!current) current = word.slice(0, maxChars);
      else if ((current + ' ' + word).length <= maxChars) current += ' ' + word;
      else { lines.push(current); current = word.slice(0, maxChars); }
    }
    if (current) lines.push(current);
    return lines.length ? lines : ['NOT RECORDED'];
  }

  function readinessFor(snapshot, ids, titlePattern) {
    const rows = Array.isArray(snapshot && snapshot.fieldReadiness) ? snapshot.fieldReadiness : [];
    return rows.find(row => ids.includes(row.id)) || rows.find(row => titlePattern && titlePattern.test(esc(row.title))) || null;
  }

  function readinessStatus(snapshot, definition) {
    const sourceStatus = readinessFor(snapshot, definition.ids, definition.titlePattern);
    if (sourceStatus) return sourceStatus.status;
    // Handover/FM has no dedicated readiness bucket in the upstream v149 bridge.
    // Show captured inputs as unverified instead of marking populated data missing.
    const matched = pickFields(snapshot, definition.patterns, 1000);
    return matched.total ? 'INPUTS CAPTURED - NOT VERIFIED' : 'NOT RECORDED / REVIEW REQUIRED';
  }

  function pickFields(snapshot, patterns, limit = 9) {
    const fields = (Array.isArray(snapshot && snapshot.fields) ? snapshot.fields : []).filter(field => {
      if (!field || field.provided !== true) return false;
      const haystack = fieldHaystack(field);
      return patterns.some(pattern => pattern.test(haystack));
    });
    const seen = new Set();
    const unique = fields.filter(field => {
      const key = String(field.page || '') + '|' + String(field.id || '') + '|' + String(field.value);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { rows: unique.slice(0, limit), total: unique.length, omitted: Math.max(0, unique.length - limit) };
  }

  function evidenceCount(snapshot, categories) {
    const by = snapshot && snapshot.evidenceSummary && snapshot.evidenceSummary.byCategory || {};
    return categories.reduce((sum, key) => sum + (Number(by[key]) || 0), 0);
  }

  function parseCsv(source) {
    const text = esc(source).replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (ch === ',' && !quoted) { row.push(cell); cell = ''; }
      else if ((ch === '\n' || ch === '\r') && !quoted) {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(x => String(x).trim())) rows.push(row);
        row = [];
      } else cell += ch;
    }
    if (cell.length || row.length) { row.push(cell); if (row.some(x => String(x).trim())) rows.push(row); }
    return rows;
  }

  function safeApiSnapshot(api, method) {
    try { return api && typeof api[method] === 'function' ? api[method]() : null; }
    catch (_) { return null; }
  }

  function reinforcementSummary(snapshot) {
    const api = root.TERRAVEX_REINFORCEMENT_STUDIO;
    const csv = safeApiSnapshot(api, 'getBbsCsv');
    const rows = typeof csv === 'string' ? parseCsv(csv) : [];
    const dataRows = rows.length > 1 ? rows.slice(1) : [];
    const headers = rows[0] || [];
    const sample = dataRows.slice(0, 4).map(row => {
      const item = {};
      headers.forEach((key, index) => { item[String(key || '').trim()] = row[index] == null ? '' : row[index]; });
      return item;
    });
    const status = safeApiSnapshot(api, 'status');
    return {
      available: !!api,
      hasSchedule: dataRows.length > 0,
      rowCount: dataRows.length,
      headers,
      sample,
      status: status || null,
      fields: pickFields(snapshot, [/rebar|reinfor|bar diameter|bar mark|bar spacing|cover|development length|lap length|anchorage|stirrup|tie spacing|cut length|bending schedule/i], 8)
    };
  }

  function boqSummary(snapshot) {
    const api = root.TERRAVEX_BOQ_BBS_DOCS_V93;
    const report = safeApiSnapshot(api, 'getSnapshot');
    const boq = report && report.boq;
    const rows = Array.isArray(boq && boq.rows) ? boq.rows : [];
    return {
      available: !!api,
      connected: !!report,
      totalItems: Number(boq && boq.totalItems) || rows.length,
      pricedCount: Number(boq && boq.pricedCount) || 0,
      unpricedCount: Number(boq && boq.unpricedCount) || 0,
      subtotal: num(boq && boq.subtotal),
      currency: report && report.project && report.project.currency || 'NOT RECORDED',
      rows: rows.slice(0, 5),
      fields: pickFields(snapshot, [/boq|quantity|takeoff|unit rate|rate|cost|estimate|procurement|material schedule|wastage/i], 7)
    };
  }

  function materialRows(snapshot) {
    const materials = Array.isArray(snapshot && snapshot.materials) ? snapshot.materials : [];
    return materials.slice(0, 5).map(item => [item.materialType || item.type || 'MATERIAL', item.grade || 'GRADE NOT RECORDED', item.batchLot || item.batch || 'BATCH NOT RECORDED'].join(' / '));
  }

  function makeLevelSchedule(model) {
    const floors = Math.max(0, Math.min(100, Math.floor(num(model && model.floors) || 0)));
    const floorHeight = num(model && model.floorHeightM);
    const out = [];
    if (!floors || floorHeight == null || floorHeight <= 0) return out;
    // Export every level (up to the supported 100-storey limit) to JSON/CSV.
    // The A0 panel intentionally displays only a concise first-five-level preview.
    for (let level = 0; level <= floors; level++) {
      out.push({ level: level === 0 ? 'L00 / MODEL ORIGIN' : 'L' + String(level).padStart(2, '0'), relativeElevationM: Number((level * floorHeight).toFixed(3)), basis: 'MODEL-RELATIVE ONLY; SURVEY RL NOT ASSIGNED' });
    }
    return out;
  }

  function modelLines(snapshot) {
    const m = snapshot && snapshot.model || {};
    const lines = [];
    const entries = [
      ['PROJECT', snapshot && snapshot.projectName || m.projectTitle || 'NOT ENTERED'],
      ['PROJECT ID', snapshot && snapshot.projectId || 'NOT RECORDED'],
      ['BUILDING USE', m.buildingUse || 'NOT ENTERED'],
      ['FOOTPRINT SHAPE', m.shape || 'NOT ENTERED'],
      ['STOREYS', m.floors == null ? 'NOT ENTERED' : m.floors],
      ['DIMENSION A', m.dimensionA == null ? 'NOT ENTERED' : m.dimensionA + ' m'],
      ['DIMENSION B', m.dimensionB == null ? 'NOT ENTERED' : m.dimensionB + ' m'],
      ['FLOOR-TO-FLOOR', m.floorHeightM == null ? 'NOT ENTERED' : m.floorHeightM + ' m'],
      ['TOTAL MODEL HEIGHT', m.totalHeightM == null ? 'NOT RECORDED' : m.totalHeightM + ' m'],
      ['PLOT AREA', m.plotAreaM2 == null ? 'NOT RECORDED' : m.plotAreaM2 + ' m2'],
      ['FOOTPRINT AREA', m.footprintAreaM2 == null ? 'NOT RECORDED' : m.footprintAreaM2 + ' m2'],
      ['GROSS FLOOR AREA', m.grossFloorAreaM2 == null ? 'NOT RECORDED' : m.grossFloorAreaM2 + ' m2'],
      ['COVERAGE', m.coveragePercent == null ? 'NOT RECORDED' : m.coveragePercent + ' %'],
      ['FAR', m.far == null ? 'NOT RECORDED' : m.far]
    ];
    entries.forEach(([label, value]) => lines.push(label + ': ' + value));
    return lines;
  }

  const SECTION_DEFS = [
    {
      id: 'TVX-FE-00', title: 'PROJECT & DESIGN BASIS', ids: ['project-basis'], titlePattern: /project|design basis/i,
      patterns: [/project|building use|occupancy|design life|importance|authority|jurisdiction|code|standard|criteria|performance|floor|storey|dimension|coverage|far|project id/i],
      notes: ['Use the adopted project code edition and signed design basis.', 'Model dimensions are source inputs, not survey-certified dimensions.']
    },
    {
      id: 'TVX-FE-01', title: 'SITE, SURVEY & SETTING OUT', ids: ['survey-site', 'site-context'], titlePattern: /survey|site|boundary|level/i,
      patterns: [/survey|topograph|boundary|benchmark|datum|crs|coordinate|north|level|contour|elevation|setting out|control point|latitude|longitude|setback|access|road|drainage|utility|adjacent|easement|entry|exit/i],
      notes: ['Do not use device location as a legal survey control.', 'Coordinate origin, CRS, horizontal datum and vertical benchmark require survey confirmation.']
    },
    {
      id: 'TVX-FE-02', title: 'ARCHITECTURE & LIFE SAFETY', ids: ['architecture-life-safety'], titlePattern: /architecture|life safety/i,
      patterns: [/room|area|corridor|stair|lift|elevator|accessibility|egress|exit|fire separation|occupancy|facade|window|glazing|daylight|balcony|ramp|door|ceiling|floor finish|roof|elevation|section/i],
      notes: ['Room, door and window schedules appear only when corresponding source inputs exist.', 'Egress and accessibility require adopted-code review.']
    },
    {
      id: 'TVX-FE-03', title: 'STRUCTURAL SYSTEM & MEMBER DATA', ids: ['structural-design'], titlePattern: /structural|load/i,
      patterns: [/structural|load|dead|live|wind load|seismic load|combination|grid|bay|span|beam|column|slab|shear|moment|reinforcement|rebar|steel|concrete|member|stiffness|support|restraint/i],
      notes: ['Member sizes, loads, materials and reinforcement must link to a checked structural model.', 'Concept massing or solver availability is not a structural design approval.']
    },
    {
      id: 'TVX-FE-04', title: 'GEOTECHNICAL & FOUNDATION', ids: ['geotechnical-foundation'], titlePattern: /geotechnical|foundation|soil/i,
      patterns: [/soil|borehole|spt|cpt|groundwater|geotech|foundation|pile|bearing|q.?allow|raft|footing|subsoil|strata|settlement|liquefaction|ground improvement/i],
      notes: ['No soil profile, bearing capacity or pile length is inferred from building geometry.', 'Attach project-specific investigation logs and geotechnical recommendations.']
    },
    {
      id: 'TVX-FE-05', title: 'REINFORCEMENT & BBS', ids: ['structural-design'], titlePattern: /reinforcement|structural/i,
      patterns: [/rebar|reinfor|bar diameter|bar mark|bar spacing|cover|development length|lap length|anchorage|stirrup|tie spacing|cut length|bending schedule/i],
      notes: ['BBS values remain source/user-specified; confirm member link and approved detailing rules.', 'No bar spacing, lap, hook or anchorage length is generated unless supplied by a linked design.']
    },
    {
      id: 'TVX-FE-06', title: 'MEP, ELECTRICAL & FIRE', ids: ['mep-fire'], titlePattern: /mep|fire|electrical/i,
      patterns: [/mep|electrical|power|water|plumbing|sanitary|sewer|hvac|ventilation|duct|sprinkler|hydrant|detector|fire alarm|riser|shaft|pump|cable|earthing/i],
      notes: ['Pipe/duct sizes, cable schedules and equipment capacities require discipline design inputs.', 'Fire/life-safety layouts require adopted-code and authority review.']
    },
    {
      id: 'TVX-FE-07', title: 'QUANTITY, BOQ & PROCUREMENT', ids: ['quantity-bim-cad'], titlePattern: /quantity|bim|cad/i,
      patterns: [/boq|quantity|takeoff|rate|cost|estimate|procurement|material schedule|wastage|supplier|lead time|purchase/i],
      notes: ['Geometry-only take-off is not a material-specific BOQ.', 'Rates, currency, source and pricing date require an approved commercial basis.']
    },
    {
      id: 'TVX-FE-08', title: 'SITE EXECUTION & TEMPORARY WORKS', ids: ['construction-safety'], titlePattern: /construction|safety|method/i,
      patterns: [/construction|method statement|sequence|hold point|temporary works|plant|equipment|risk assessment|safety|permit|scaffold|lifting|excavation|piling method|formwork|falsework|backfill|compaction|curing/i],
      notes: ['Construction sequence and temporary works require project-specific method statements.', 'Verify permits, lifting plans, excavation support and safe access before execution.']
    },
    {
      id: 'TVX-FE-09', title: 'QA/QC, TESTING & H&S', ids: ['materials-qaqc', 'construction-safety'], titlePattern: /quality|material|safety|construction/i,
      patterns: [/material|grade|batch|certificate|test|inspection|acceptance|ncr|witness|quality|weld|cube|cylinder|mill certificate|health|safety|permit|risk assessment/i],
      notes: ['Inspection/test records must identify acceptance criteria, lot/member and responsible sign-off.', 'Checklist presence is not proof that an inspection or test passed.']
    },
    {
      id: 'TVX-FE-10', title: 'BIM/CAD, CLASH & DOCUMENT CONTROL', ids: ['quantity-bim-cad'], titlePattern: /quantity|bim|cad|coordination/i,
      patterns: [/bim|ifc|cad|drawing|revision|clash|coordination|schedule|document|issued|approved|revision cloud|as built|as-built|dwg|dxf|rvt/i],
      notes: ['Maintain one controlled drawing register and latest approved revision on site.', 'DXF export is not a native Revit/IFC model or external CAD round-trip certification.']
    },
    {
      id: 'TVX-FE-11', title: 'COMMISSIONING, HANDOVER & FM', ids: [], titlePattern: /\b(?:handover|commissioning|operations and maintenance|facility management)\b/i,
      patterns: [/commissioning|handover|operation and maintenance|o\s*&\s*m|asset register|maintenance plan|training|warranty|spare parts|testing and commissioning|facility management/i],
      notes: ['Record test certificates, asset tags, O&M manuals, training and warranties.', 'Handover requirements remain project/contract dependent.']
    }
  ];

  function enrichCardRows(def, snapshot, bbs, boq, levels) {
    const rows = [];
    const status = readinessFor(snapshot, def.ids, def.titlePattern);
    rows.push('READINESS: ' + readinessStatus(snapshot, def));
    if (status) rows.push('INPUTS: ' + (Number(status.inputCount) || 0) + ' | EVIDENCE: ' + (Number(status.evidenceCount) || 0));

    const picked = pickFields(snapshot, def.patterns, 8);
    if (picked.rows.length) {
      picked.rows.forEach(field => rows.push('INPUT: ' + field.label + ' = ' + cleanFieldValue(field)));
      if (picked.omitted) rows.push('ADDITIONAL MATCHING INPUTS: ' + picked.omitted + ' | SEE FULL INPUT REGISTER');
    } else {
      rows.push('NO MATCHING PROJECT INPUT RECORDED.');
    }

    if (def.id === 'TVX-FE-00') {
      modelLines(snapshot).forEach(line => rows.push('MODEL: ' + line));
      if (levels.length) rows.push('LEVELS: ' + levels.slice(0, 5).map(x => x.level + ' ' + (x.relativeElevationM == null ? 'SEE SCHEDULE' : x.relativeElevationM.toFixed(3) + ' m')).join(' | '));
      rows.push('LEVEL DATUM: PROJECT MODEL ORIGIN ONLY; NOT SURVEY RL.');
    }
    if (def.id === 'TVX-FE-01') {
      const markers = snapshot && snapshot.spatialPlotting && Array.isArray(snapshot.spatialPlotting.features) ? snapshot.spatialPlotting.features : [];
      rows.push('EXPLICIT MODEL-LOCAL MARKERS: ' + markers.length + ' PLOTTED');
      markers.slice(0, 4).forEach(marker => {
        const p = marker.point || {};
        rows.push('XYZ: ' + [p.x, p.y, p.z].map(v => round(v, 3)).join(', ') + ' m | ' + (marker.label || marker.name || marker.id || 'MARKER'));
      });
      rows.push('SPATIAL RULE: MODEL-LOCAL XYZ ONLY; NO CRS TRANSFORM ASSUMED.');
      const blocked = snapshot && snapshot.spatialPlotting && snapshot.spatialPlotting.blocked || [];
      if (blocked.length) rows.push('HELD SPATIAL MARKERS: ' + blocked.length + ' | SEE INPUT TRACE.');
    }
    if (def.id === 'TVX-FE-05') {
      rows.push('LINKED BBS ROWS: ' + bbs.rowCount + (bbs.hasSchedule ? ' | SOURCE SCHEDULE PRESENT' : ' | NOT GENERATED / NOT LINKED'));
      if (bbs.sample.length) bbs.sample.forEach(item => {
        const keys = Object.keys(item);
        const selected = keys.slice(0, 5).map(key => key + '=' + item[key]).join(' | ');
        rows.push('BBS: ' + selected);
      });
      else rows.push('BBS DETAIL: NO CURRENT MEMBER-SPECIFIC SCHEDULE.');
      if (bbs.status && bbs.status.classification) rows.push('REBAR MODULE: ' + bbs.status.classification);
    }
    if (def.id === 'TVX-FE-07') {
      rows.push('BOQ MODULE: ' + (boq.connected ? 'CONNECTED' : 'NOT CONNECTED'));
      rows.push('BOQ ITEMS: ' + (boq.connected ? boq.totalItems : 'NOT AVAILABLE') + ' | UNPRICED: ' + (boq.connected ? boq.unpricedCount : 'NOT AVAILABLE'));
      if (boq.connected) rows.push('BOQ SUBTOTAL: ' + (boq.subtotal == null ? 'NOT AVAILABLE' : boq.currency + ' ' + boq.subtotal.toFixed(2)));
      boq.rows.forEach(item => rows.push('BOQ: ' + [item.description, item.quantity, item.unit, item.rate == null ? 'UNPRICED' : item.rate].join(' | ')));
      if (!boq.connected) rows.push('NO COMPLETE QUANTITY / COST BASIS IS AVAILABLE IN THIS SESSION.');
    }
    if (def.id === 'TVX-FE-09') {
      const materials = materialRows(snapshot);
      rows.push('MATERIAL REGISTER RECORDS: ' + (Array.isArray(snapshot && snapshot.materials) ? snapshot.materials.length : 0));
      materials.forEach(item => rows.push('MATERIAL: ' + item));
      rows.push('EVIDENCE RECORDS: ' + (Number(snapshot && snapshot.evidenceSummary && snapshot.evidenceSummary.recordCount) || 0));
    }
    if (def.id === 'TVX-FE-11') {
      const module = snapshot && snapshot.moduleSnapshots && snapshot.moduleSnapshots.workspace;
      const files = module && Array.isArray(module.getDisciplineSnapshot?.files) ? module.getDisciplineSnapshot.files : [];
      rows.push('DOCUMENT / WORKSPACE SOURCE FILES: ' + files.length);
      rows.push('HANDOVER RECORD: ' + (picked.total ? 'INPUTS RECORDED - REVIEW REQUIRED' : 'NOT RECORDED'));
    }

    def.notes.forEach(note => rows.push('NOTE: ' + note));
    return rows;
  }

  function entityLine(layer, x1, y1, x2, y2) {
    return '0\nLINE\n8\n' + layer + '\n10\n' + Number(x1).toFixed(3) + '\n20\n' + Number(y1).toFixed(3) + '\n30\n0.000\n11\n' + Number(x2).toFixed(3) + '\n21\n' + Number(y2).toFixed(3) + '\n31\n0.000\n';
  }

  function entityText(layer, x, y, height, value, maxChars = 128) {
    const content = ascii(value, maxChars);
    return '0\nTEXT\n8\n' + layer + '\n7\nTVX_FIELD\n10\n' + Number(x).toFixed(3) + '\n20\n' + Number(y).toFixed(3) + '\n30\n0.000\n40\n' + Number(height).toFixed(3) + '\n1\n' + (content || ' ') + '\n';
  }

  function rect(layer, x, y, w, h) {
    return entityLine(layer, x, y, x + w, y)
      + entityLine(layer, x + w, y, x + w, y + h)
      + entityLine(layer, x + w, y + h, x, y + h)
      + entityLine(layer, x, y + h, x, y);
  }

  function addWrappedText(parts, layer, x, y, height, lineGap, value, maxChars = 92) {
    const lines = splitLine(value, maxChars);
    lines.forEach(line => { parts.push(entityText(layer, x, y, height, line, maxChars)); y -= lineGap; });
    return y;
  }

  function build(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.fields) || !snapshot.model) throw new Error('A current field-design snapshot and Section 01 model summary are required.');
    if (snapshot.fields.length > SAFE_INPUT_LIMIT) throw new Error('Field snapshot exceeds the approved input bound.');

    const levels = makeLevelSchedule(snapshot.model);
    const bbs = reinforcementSummary(snapshot);
    const boq = boqSummary(snapshot);
    const entities = [];
    const layerMap = new Map([
      ['0', 7], ['TVX_BORDER', 7], ['TVX_HEADING', 5], ['TVX_SUBHEAD', 5],
      ['TVX_CONTENT', 7], ['TVX_STATUS', 3], ['TVX_WARNING', 1], ['TVX_FOOTER', 8]
    ]);

    // Outer border and controlled title area.
    entities.push(rect('TVX_BORDER', 8, 8, SHEET_W - 16, SHEET_H - 16));
    entities.push(entityText('TVX_HEADING', 18, 817, 11, 'TERRAVEX FIELD ENGINEERING - CONSTRUCTION COORDINATION DATA SHEETS', 110));
    entities.push(entityText('TVX_SUBHEAD', 18, 802, 5.5, 'PROJECT: ' + (snapshot.projectName || 'UNNAMED PROJECT') + ' | PROJECT ID: ' + (snapshot.projectId || 'NOT RECORDED'), 150));
    entities.push(entityText('TVX_SUBHEAD', 18, 791, 5, 'MODEL REVISION: ' + (snapshot.inputFingerprint || 'NOT RECORDED') + ' | CAPTURED: ' + (snapshot.capturedAt || 'NOT RECORDED'), 150));
    entities.push(entityText('TVX_WARNING', 18, 780, 4.8, 'SOURCE-DERIVED FIELD REGISTER ONLY - NOT A SIGNED DESIGN / IFC ISSUE / APPROVED-FOR-CONSTRUCTION DRAWING', 150));
    entities.push(entityLine('TVX_BORDER', 18, 773, SHEET_W - 18, 773));

    const cols = 4, rows = 3, marginX = 14, marginY = 16, gapX = 8, gapY = 7;
    const topY = 765, gridBottom = 16;
    const cardW = (SHEET_W - 2 * marginX - (cols - 1) * gapX) / cols;
    const cardH = (topY - gridBottom - (rows - 1) * gapY) / rows;
    const cardStats = [];

    SECTION_DEFS.forEach((definition, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const x = marginX + col * (cardW + gapX);
      const y = gridBottom + (rows - 1 - row) * (cardH + gapY);
      entities.push(rect('TVX_BORDER', x, y, cardW, cardH));
      entities.push(entityText('TVX_HEADING', x + 6, y + cardH - 13, 6.0, definition.id + ' / ' + definition.title, 96));
      const status = readinessFor(snapshot, definition.ids, definition.titlePattern);
      const readiness = readinessStatus(snapshot, definition);
      entities.push(entityText('TVX_STATUS', x + 6, y + cardH - 23, 4.2, 'STATUS: ' + readiness, 106));
      entities.push(entityLine('TVX_SUBHEAD', x + 6, y + cardH - 28, x + cardW - 6, y + cardH - 28));

      const contentRows = enrichCardRows(definition, snapshot, bbs, boq, levels);
      let cursorY = y + cardH - 38;
      const minY = y + 7;
      let renderedRows = 0;
      for (const rowText of contentRows) {
        const wrapped = splitLine(rowText, 83);
        for (const line of wrapped) {
          if (cursorY < minY) break;
          const layer = /^NOTE:|^NO MATCHING|^BBS DETAIL:|^BOQ MODULE: NOT|^HANDOVER RECORD: NOT|^LEVEL DATUM:/.test(line) ? 'TVX_WARNING' : 'TVX_CONTENT';
          entities.push(entityText(layer, x + 6, cursorY, 4.05, line, 84));
          cursorY -= 7.15;
          renderedRows++;
        }
        if (cursorY < minY) break;
      }
      if (cursorY < minY && contentRows.length > renderedRows) {
        entities.push(entityText('TVX_WARNING', x + 6, minY - 1, 3.8, 'CONTENT CONTINUES IN FULL INPUT / EVIDENCE REGISTERS.', 80));
      }
      cardStats.push({ id: definition.id, title: definition.title, status: readiness, sourceFieldCount: pickFields(snapshot, definition.patterns, 10000).total, renderedTextRows: renderedRows });
    });

    // Footer carries mandatory issue-control instructions across the complete sheet.
    entities.push(entityText('TVX_FOOTER', 18, 9.5, 3.8, 'UNITS: SHEET GEOMETRY IN mm; SOURCE MODEL VALUES RETAIN THEIR DECLARED UNITS. VERIFY APPROVED REVISION, SURVEY CONTROL, SITE CONDITIONS AND DISCIPLINE SIGN-OFF BEFORE WORK.', 200));
    entities.push(entityText('TVX_FOOTER', 18, 3.5, 3.4, 'A0 LANDSCAPE SCHEDULE SHEET | MODEL FINGERPRINT ' + (snapshot.inputFingerprint || 'N/A') + ' | TERRAVEX v' + VERSION, 180));

    const minX = 0, minY = 0, maxX = SHEET_W, maxY = SHEET_H;
    const n = value => Number(value).toFixed(3);
    const header = '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n4\n9\n$MEASUREMENT\n70\n1\n9\n$EXTMIN\n10\n' + n(minX) + '\n20\n' + n(minY) + '\n30\n0.000\n9\n$EXTMAX\n10\n' + n(maxX) + '\n20\n' + n(maxY) + '\n30\n0.000\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n2\n9\n$TEXTSTYLE\n7\nTVX_FIELD\n9\n$CLAYER\n8\n0\n0\nENDSEC\n';
    let tables = '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nVPORT\n70\n1\n0\nVPORT\n2\n*Active\n70\n0\n10\n0\n20\n0\n11\n1\n21\n1\n12\n594.500\n22\n420.500\n13\n0\n23\n0\n14\n0.5\n24\n0.5\n15\n0.5\n25\n0.5\n16\n0\n26\n0\n36\n1\n17\n594.500\n27\n420.500\n37\n0\n40\n900.000\n41\n1.3333\n42\n50\n43\n0\n44\n0\n50\n0\n51\n0\n71\n0\n72\n1000\n73\n1\n74\n3\n75\n0\n76\n0\n77\n0\n78\n0\n0\nENDTAB\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n' + layerMap.size + '\n';
    for (const [name, color] of layerMap) tables += '0\nLAYER\n2\n' + name + '\n70\n0\n62\n' + color + '\n6\nCONTINUOUS\n';
    tables += '0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nTVX_FIELD\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n4.0\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    const blocks = '0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n';
    const content = header + tables + blocks + '0\nSECTION\n2\nENTITIES\n' + entities.join('') + '0\nENDSEC\n0\nEOF\n';
    const entityCount = (content.match(/^0\n(?:LINE|TEXT)\n/gm) || []).length;
    const textCount = (content.match(/^0\nTEXT\n/gm) || []).length;
    const lineCount = (content.match(/^0\nLINE\n/gm) || []).length;
    if (!content.startsWith('0\nSECTION\n2\nHEADER') || !content.endsWith('0\nEOF\n') || entityCount < 100 || !content.includes('TVX-FE-11') || /(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(content)) {
      throw new Error('Field construction sheet DXF failed internal structural preflight.');
    }
    const levelsCsv = '\uFEFF' + ['Level,Relative elevation (m),Basis', ...levels.map(level => [level.level, level.relativeElevationM == null ? '' : level.relativeElevationM, level.basis].map(value => '"' + esc(value).replace(/"/g, '""') + '"').join(','))].join('\r\n') + '\r\n';
    const index = {
      schema: 'terravex.field-construction-sheet-set.v158.0.2',
      version: VERSION,
      projectName: snapshot.projectName || null,
      projectId: snapshot.projectId || null,
      inputFingerprint: snapshot.inputFingerprint || null,
      capturedAt: snapshot.capturedAt || null,
      drawing: { file: '02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf', format: 'ASCII DXF AC1009/R12', sheet: 'A0-style multi-discipline schedule sheet', drawingUnits: 'mm', modelSourceUnits: 'source-declared; Section 01 values are shown in metres where applicable' },
      model: snapshot.model,
      levels,
      sections: cardStats,
      evidenceSummary: snapshot.evidenceSummary || null,
      limitations: [
        'This sheet set is automatically assembled from current accessible inputs and module outputs; a missing value is displayed as missing, not guessed.',
        'Model-relative level elevations are referenced to the Section 01 model origin and are not survey reduced levels.',
        'The sheet set is a field information register, not a signed IFC drawing, full editable BIM model, structural certification or approval for construction.',
        'Only source-returned BBS/BOQ data is shown. The software does not infer reinforcement design, geotechnical parameters, MEP capacities or local code compliance.'
      ],
      captureLimits: snapshot.captureLimits || null
    };
    return {
      content,
      index,
      levelsCsv,
      stats: { version: VERSION, bytes: new TextEncoder().encode(content).byteLength, entities: entityCount, textEntities: textCount, lineEntities: lineCount, layers: layerMap.size, sections: cardStats.length, levels: levels.length, sourceFields: Array.isArray(snapshot.fields) ? snapshot.fields.length : 0, sheetWidthMm: SHEET_W, sheetHeightMm: SHEET_H }
    };
  }

  const api = { version: VERSION, build, buildLevelSchedule: makeLevelSchedule, getSections: () => SECTION_DEFS.map(section => ({ id: section.id, title: section.title })) };
  root.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
