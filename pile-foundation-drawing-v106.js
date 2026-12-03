/* TERRAVEX AUTO PILE FOUNDATION DRAWING v106
 * Produces a representative, preliminary axial pile-group concept sheet only.
 * It is deliberately gated by explicit user-entered project data. It does not
 * select a safe foundation system or replace structural/geotechnical design.
 */
(function (root) {
  'use strict';

  const LIMITS = Object.freeze({ maxPiles: 36, minPileDiameterM: 0.10, maxPileDiameterM: 3.0,
    minPileLengthM: 1, maxPileLengthM: 150, minCapThicknessM: 0.20, maxCapThicknessM: 10,
    maxSpacingM: 30, maxEdgeM: 15 });

  function num(value) {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  function txt(value) { return String(value ?? '').replace(/[\x00-\x1f]/g, ' ').trim().slice(0, 180); }
  function unique(values) { return Array.from(new Set(values)); }

  function buildLayout(input) {
    const i = input || {};
    const missing = [];
    const positive = (key, label, min, max) => {
      const v = num(i[key]);
      if (v === null || v < min || v > max) missing.push(`${label} (${min}–${max})`);
      return v;
    };
    const d = positive('pileDiameterM', 'Pile diameter m', LIMITS.minPileDiameterM, LIMITS.maxPileDiameterM);
    const L = positive('pileLengthM', 'Pile design length m', LIMITS.minPileLengthM, LIMITS.maxPileLengthM);
    const s = positive('pileSpacingM', 'Pile centre-to-centre spacing m', 0.01, LIMITS.maxSpacingM);
    const edge = positive('edgeDistanceM', 'Pile-cap edge distance m', 0.01, LIMITS.maxEdgeM);
    const capT = positive('pileCapThicknessM', 'Pile-cap thickness m', LIMITS.minCapThicknessM, LIMITS.maxCapThicknessM);
    const colB = positive('columnWidthM', 'Column width m', 0.15, 3);
    const colD = positive('columnDepthM', 'Column depth m', 0.15, 3);
    const structuralCap = positive('structuralPileCapacityKN', 'Structural allowable axial capacity per pile kN', 0.001, 1e7);
    const load = positive('serviceColumnLoadKN', 'User-entered governing service column load kN', 0.001, 1e8);
    const geoQ = positive('geotechnicalPileCapacityKN', 'Geotechnical allowable axial capacity per pile kN', 0.001, 1e7);
    const efficiency = positive('groupEfficiency', 'Project-specific pile group efficiency', 0.1, 1);
    const count = num(i.pileCount);
    if (!Number.isInteger(count) || count < 1 || count > LIMITS.maxPiles) missing.push(`Calculated pile count must be a whole number from 1 to ${LIMITS.maxPiles}`);
    const weightRatio = num(i.weightRatio);
    if (weightRatio === null || weightRatio < 0 || weightRatio > 0.5) missing.push('Self-weight allowance ratio (0–0.5)');

    const geoRef = txt(i.geotechnicalReference);
    const structRef = txt(i.structuralReference);
    if (!geoRef) missing.push('Geotechnical capacity source / report reference');
    if (!structRef) missing.push('Structural pile capacity source / design reference');
    if (!i.userEnteredLoad) missing.push('Explicit user-entered governing service column load (representative 2D frame fallback is not accepted)');
    const mx = num(i.mxKNM), my = num(i.myKNM);
    if (mx === null || my === null) missing.push('Enter and review both service moments Mx and My explicitly; enter 0 only when the axial-only condition is confirmed');
    else if (Math.abs(mx) > 1e-6 || Math.abs(my) > 1e-6) missing.push('Axial-only detail is blocked while Mx or My is non-zero; provide a full moment-distributed pile-group design');

    if (d !== null && s !== null && s <= d) missing.push('Pile spacing must exceed pile diameter to avoid geometric overlap');
    if (d !== null && edge !== null && edge < d / 2) missing.push('Pile-cap edge distance must be at least half the pile diameter for this drawing geometry');
    if (missing.length) return { ready: false, missing: unique(missing), status: 'PILE DETAIL ON HOLD · INPUTS / DESIGN CHECKS REQUIRED' };

    const governingPerPile = Math.min(geoQ * efficiency, structuralCap);
    const requiredCount = Math.ceil(load * (1 + weightRatio) / governingPerPile);
    if (count !== requiredCount) {
      return { ready: false, missing: [`Pile count mismatch: current calculated count ${count}; required by the entered axial screening values ${requiredCount}. Re-run the foundation screen.`], status: 'PILE DETAIL ON HOLD · STALE / MISMATCHED CAPACITY COUNT' };
    }

    const layoutMode = String(i.layoutMode || 'balanced-grid');
    if (!['balanced-grid', 'single-row', 'circular'].includes(layoutMode)) {
      missing.push(`Unsupported pile-group layout for this drawing engine: ${layoutMode}`);
      return { ready: false, missing: unique(missing), status: 'PILE DETAIL ON HOLD · SPECIALIST GROUP MODEL REQUIRED' };
    }
    if (layoutMode === 'circular' && count < 3) {
      return { ready: false, missing: ['Circular / radial arrangement requires at least 3 piles in this schematic generator.'], status: 'PILE DETAIL ON HOLD · INSUFFICIENT PILE COUNT FOR RADIAL LAYOUT' };
    }
    const columns = layoutMode === 'single-row' ? count : Math.ceil(Math.sqrt(count));
    const rows = layoutMode === 'single-row' ? 1 : Math.ceil(count / columns);
    const positions = [];
    if (layoutMode === 'circular') {
      const radius = s / (2 * Math.sin(Math.PI / count));
      for (let k = 0; k < count; k++) {
        const angle = -Math.PI / 2 + (2 * Math.PI * k / count);
        positions.push({ id: `P${k + 1}`, xM: radius * Math.cos(angle), yM: radius * Math.sin(angle), row: 1, column: k + 1 });
      }
    } else {
      let remaining = count;
      for (let row = 0; row < rows; row++) {
        const inRow = Math.min(columns, remaining);
        const y = (row - (rows - 1) / 2) * s;
        for (let column = 0; column < inRow; column++) {
          const x = (column - (inRow - 1) / 2) * s;
          positions.push({ id: `P${positions.length + 1}`, xM: x, yM: y, row: row + 1, column: column + 1 });
        }
        remaining -= inRow;
      }
    }
    const radialRadius = layoutMode === 'circular' ? s / (2 * Math.sin(Math.PI / count)) : 0;
    const capWidth = layoutMode === 'circular'
      ? Math.max(2 * (radialRadius + edge), colB + 2 * edge)
      : Math.max((columns - 1) * s + 2 * edge, colB + 2 * edge);
    const capDepth = layoutMode === 'circular'
      ? Math.max(2 * (radialRadius + edge), colD + 2 * edge)
      : Math.max((rows - 1) * s + 2 * edge, colD + 2 * edge);
    const utilization = load * (1 + weightRatio) / (count * governingPerPile);
    return {
      ready: true, status: 'PRELIMINARY AXIAL PILE-GROUP CONCEPT · NOT FOR CONSTRUCTION',
      pileCount: count, rows, columns, positions, pileDiameterM: d, pileLengthM: L,
      pileSpacingM: s, edgeDistanceM: edge, pileCapThicknessM: capT,
      capWidthM: capWidth, capDepthM: capDepth, columnWidthM: colB, columnDepthM: colD,
      layoutMode,
      serviceColumnLoadKN: load, weightRatio, geotechnicalPileCapacityKN: geoQ,
      structuralPileCapacityKN: structuralCap, groupEfficiency: efficiency,
      governingAllowablePerPileKN: governingPerPile,
      groupWorkingCapacityKN: count * governingPerPile, utilization,
      geotechnicalReference: geoRef, structuralReference: structRef,
      warnings: [
        'Representative single-column pile group only; no complete building column / wall reaction schedule is generated.',
        'Axial capacity arithmetic only. No pile lateral resistance, uplift/tension, moment distribution, group settlement, downdrag, liquefaction, negative skin friction or seismic kinematic effects are checked.',
        'Pile structural capacity and geotechnical allowable capacity are accepted as user-entered values; no shaft/base resistance derivation or load-test interpretation is performed.',
        'Pile-cap bending, one-way shear, punching, strut-and-tie, reinforcement, anchorage, crack control and column-to-cap connection are not designed.',
        'Spacing and edge distance are geometric drawing inputs, not confirmation of code compliance or constructability.'
      ]
    };
  }

  function buildDrawingModel(foundation, inputs) {
    const f = foundation || {};
    const i = inputs || {};
    if (f.type !== 'piles') return { ready: false, skip: true, status: 'PILE FOUNDATION NOT SELECTED', missing: [] };
    const selection = i.catalogSelection || root.TERRAVEX_ACTIVE_PILE_FOUNDATION_SELECTION || null;
    const support = selection?.drawingSupport || selection?.arrangement?.engineering?.drawingSupport || 'SUPPORTED_CONCEPT';
    const system = selection?.system || null;
    const loadTransfer = selection?.loadTransfer || null;
    const arrangement = selection?.arrangement || null;
    const selectionMeta = {
      pileSystemId: system?.pileOptionId || null,
      screeningLoadCase: selection?.screeningContext?.loadCase || null,
      pileSystemName: system?.name || 'Pile construction system not selected',
      pileMaterial: system?.engineering?.pileMaterial || 'Not specified',
      installationMethod: system?.engineering?.installationMethod || 'Not specified',
      sectionStyle: system?.engineering?.sectionStyle || 'round',
      loadTransferName: loadTransfer?.name || 'Not specified',
      loadTransferMode: loadTransfer?.engineering?.loadTransferMode || 'NOT_SPECIFIED',
      layoutName: arrangement?.name || 'Balanced rectangular pile group · legacy default',
      layoutMode: arrangement?.engineering?.layoutMode || 'balanced-grid',
      catalogSelectionStatus: system ? 'USER_SELECTED_CURATED_OPTION' : 'NO_CATALOG_TYPE_SELECTED'
    };
    const screenedLoadCase = String(selection?.screeningContext?.loadCase || 'compression').toLowerCase();
    if (['tension', 'lateral'].includes(screenedLoadCase)) {
      return { ready: false, type: 'piles', ...selectionMeta, status: 'PILE DRAWING ON HOLD · SCREENED LOAD CASE OUTSIDE AXIAL-COMPRESSION SCOPE',
        missing: [screenedLoadCase === 'tension'
          ? 'The selected screening case includes tension / uplift. The current drawing routine only supports an explicitly verified axial-compression concept; a tension-capacity and anchorage model is required.'
          : 'The selected screening case includes lateral action. A pile-soil lateral response, pile-head fixity, moment distribution and group analysis are required before geometry can be released.'],
        warnings: ['No pile geometry was generated for this non-compression screening case. The shortlist is not a final pile selection.'] };
    }
    if (support && support.startsWith('BLOCKED_')) {
      return { ready: false, type: 'piles', ...selectionMeta, status: 'PILE DRAWING ON HOLD · SELECTED SYSTEM NEEDS A SPECIALIST MODEL',
        missing: [arrangement?.description || 'The selected arrangement is outside the current axial single-column pile-cap drawing scope.'],
        warnings: ['No pile geometry was invented. Use a dedicated lateral-pile or piled-raft analysis and drawing workflow.'] };
    }
    const loadSource = String(f.loadSource || '').toLowerCase();
    const model = buildLayout({
      pileDiameterM: i.pileDiameterM, pileLengthM: i.pileLengthM,
      pileSpacingM: i.pileSpacingM, edgeDistanceM: i.edgeDistanceM,
      pileCapThicknessM: i.pileCapThicknessM,
      columnWidthM: i.columnWidthM, columnDepthM: i.columnDepthM,
      structuralPileCapacityKN: i.structuralPileCapacityKN,
      serviceColumnLoadKN: f.serviceColumnLoadKN,
      geotechnicalPileCapacityKN: f.allowableSinglePileKN,
      groupEfficiency: f.groupEfficiency, pileCount: f.estimatedPileCount,
      weightRatio: f.footingSelfWeightAllowanceRatio,
      geotechnicalReference: i.geotechnicalReference,
      structuralReference: i.structuralReference,
      userEnteredLoad: loadSource.includes('user-entered') && !loadSource.includes('representative'),
      mxKNM: i.mxKNM, myKNM: i.myKNM,
      layoutMode: selectionMeta.layoutMode
    });
    return { ...model, type: 'piles', ...selectionMeta, loadSource: f.loadSource || null, projectLevels: Number(i.projectLevels) || 1 };
  }

  function previewSVG(model) {
    if (!model || !model.ready) return '';
    const span = Math.max(model.capWidthM, model.capDepthM, 0.1);
    const scale = Math.min(150 / span, 150 / span);
    const cx = 210, cy = 115;
    const capW = model.capWidthM * scale, capD = model.capDepthM * scale;
    const r = Math.max(3, model.pileDiameterM * scale / 2);
    const pileMarks = model.positions.map(p => `<circle cx="${(cx + p.xM * scale).toFixed(2)}" cy="${(cy - p.yM * scale).toFixed(2)}" r="${r.toFixed(2)}" fill="#234a5b" stroke="#9bdde6" stroke-width="1.5"/><text x="${(cx + p.xM * scale).toFixed(2)}" y="${(cy - p.yM * scale + 2).toFixed(2)}" text-anchor="middle" fill="#e2f4f5" font-size="6">${p.id}</text>`).join('');
    return `<svg viewBox="0 0 420 240" role="img" aria-label="PILE GROUP PLAN · preliminary schematic"><rect width="420" height="240" fill="#071927"/><rect x="${cx - capW / 2}" y="${cy - capD / 2}" width="${capW}" height="${capD}" fill="#15384b" stroke="#9bdde6" stroke-width="2"/>${pileMarks}<rect x="${cx - model.columnWidthM * scale / 2}" y="${cy - model.columnDepthM * scale / 2}" width="${model.columnWidthM * scale}" height="${model.columnDepthM * scale}" fill="#9a7652" stroke="#f1d5a0" stroke-width="1.5"/><text x="210" y="20" text-anchor="middle" fill="#d3edf0" font-size="11">PILE GROUP PLAN · ${txt(model.pileSystemName || 'SYSTEM NOT SELECTED')}</text><text x="210" y="222" text-anchor="middle" fill="#d3edf0" font-size="10">${model.pileCount} PILES · ${txt(model.layoutName || model.layoutMode)} · NOT FOR CONSTRUCTION</text></svg>`;
  }

  function appendDXF(base, foundation, drawing) {
    if (!base || typeof base !== 'string') throw new Error('Base DXF string is required.');
    if (!foundation || foundation.type !== 'piles') return base;
    const model = drawing || foundation.pileDrawing || { ready: false, missing: ['Pile detail model was not created.'] };
    const end = base.lastIndexOf('0\nENDSEC\n0\nEOF');
    if (end < 0) throw new Error('Could not locate the R12 DXF ENTITIES section terminator.');
    const entities = [];
    const styleMatch = base.match(/0\nSTYLE\n2\n([A-Z0-9_]{1,32})\n70\n0/);
    const cadStyle = styleMatch ? styleMatch[1] : 'STANDARD_TXT';
    const pair = (code, value) => `${code}\n${value}\n`;
    const line = (x1, y1, x2, y2, layer = 'A-FOUNDATION') => entities.push(pair(0, 'LINE') + pair(8, layer) + pair(10, x1.toFixed(3)) + pair(20, y1.toFixed(3)) + pair(30, 0) + pair(11, x2.toFixed(3)) + pair(21, y2.toFixed(3)) + pair(31, 0));
    const rect = (x, y, w, h, layer) => { line(x, y, x + w, y, layer); line(x + w, y, x + w, y + h, layer); line(x + w, y + h, x, y + h, layer); line(x, y + h, x, y, layer); };
    const circle = (x, y, r, layer = 'A-FOUNDATION') => entities.push(pair(0, 'CIRCLE') + pair(8, layer) + pair(10, x.toFixed(3)) + pair(20, y.toFixed(3)) + pair(30, 0) + pair(40, r.toFixed(3)));
    const text = (x, y, h, value, layer = 'A-ANNOTATION') => entities.push(pair(0, 'TEXT') + pair(8, layer) + pair(10, x.toFixed(3)) + pair(20, y.toFixed(3)) + pair(30, 0) + pair(40, h) + pair(1, txt(value).replace(/[\u0080-\uffff]/g, ' ').slice(0, 240)) + pair(50, 0) + pair(7, cadStyle));

    const sheetIndex = Number(model.projectLevels || foundation.projectLevels || foundation.levels || 1) + 9;
    const sx = (sheetIndex % 2) * 450, sy = -Math.floor(sheetIndex / 2) * 320;
    rect(sx, sy, 420, 297, 'A-SHEET'); rect(sx + 10, sy + 10, 400, 277, 'A-SHEET');
    line(sx + 10, sy + 35, sx + 410, sy + 35, 'A-SHEET');
    text(sx + 15, sy + 278, 4, 'TERRAVEX APEX - PILE FOUNDATION TYPICAL DETAIL', 'A-TEXT');
    text(sx + 15, sy + 265, 2.1, `SELECTED SYSTEM: ${model.pileSystemName || 'NOT SPECIFIED'}`, 'A-ANNOTATION');
    text(sx + 15, sy + 22, 2.4, 'PRELIMINARY AXIAL GROUP CONCEPT ONLY - NOT FOR CONSTRUCTION', 'A-ANNOTATION');

    if (!model.ready) {
      text(sx + 24, sy + 238, 3, 'PILE FOUNDATION DRAWING ON HOLD - NO GEOMETRY GENERATED', 'A-ANNOTATION');
      text(sx + 24, sy + 220, 2.3, 'REQUIRED INPUTS / BLOCKING ITEMS:', 'A-ANNOTATION');
      const missing = (model.missing || ['Pile detail inputs missing']).slice(0, 14);
      missing.forEach((item, idx) => text(sx + 28, sy + 204 - idx * 10, 2.1, `${idx + 1}. ${item}`, 'A-ANNOTATION'));
      text(sx + 24, sy + 50, 2.1, 'The existing building / floor sheets remain available; this foundation sheet is intentionally blank.', 'A-ANNOTATION');
      return base.slice(0, end) + entities.join('') + base.slice(end);
    }

    const planCenterX = sx + 112, planCenterY = sy + 170;
    const planScale = Math.min(135 / model.capWidthM, 125 / model.capDepthM, 24);
    const capW = model.capWidthM * planScale, capD = model.capDepthM * planScale;
    const px = x => planCenterX + x * planScale;
    const py = y => planCenterY + y * planScale;
    rect(planCenterX - capW / 2, planCenterY - capD / 2, capW, capD, 'A-FOUNDATION');
    model.positions.forEach(p => {
      circle(px(p.xM), py(p.yM), model.pileDiameterM * planScale / 2, 'A-FOUNDATION');
      text(px(p.xM) + 2, py(p.yM) + 2, 1.8, p.id, 'A-ANNOTATION');
    });
    rect(planCenterX - model.columnWidthM * planScale / 2, planCenterY - model.columnDepthM * planScale / 2,
      model.columnWidthM * planScale, model.columnDepthM * planScale, 'A-COLUMN-GRID');
    text(sx + 24, sy + 252, 2.8, 'PILE GROUP PLAN - REPRESENTATIVE COLUMN', 'A-ANNOTATION');
    text(sx + 24, sy + 88, 2.0, `SYSTEM: ${model.pileMaterial || 'NOT SPECIFIED'} · ${model.installationMethod || 'METHOD NOT SPECIFIED'}`, 'A-ANNOTATION');
    text(sx + 24, sy + 78, 2.0, `N=${model.pileCount}  DIA=${model.pileDiameterM.toFixed(2)}m  SPACING=${model.pileSpacingM.toFixed(2)}m C/C`, 'A-ANNOTATION');
    text(sx + 24, sy + 68, 2.0, `CAP=${model.capWidthM.toFixed(2)} x ${model.capDepthM.toFixed(2)}m  EDGE=${model.edgeDistanceM.toFixed(2)}m`, 'A-ANNOTATION');
    text(sx + 24, sy + 58, 2.0, `PILE LENGTH=${model.pileLengthM.toFixed(2)}m  CAP THK=${model.pileCapThicknessM.toFixed(2)}m`, 'A-ANNOTATION');

    const sectionScale = Math.min(5, 125 / model.capWidthM, 115 / (model.pileLengthM + model.pileCapThicknessM + 2));
    const sectionX = sx + 230, soilY = sy + 150;
    const capSecW = model.capWidthM * sectionScale;
    const capSecH = model.pileCapThicknessM * sectionScale;
    const colW = model.columnWidthM * sectionScale;
    text(sx + 228, sy + 252, 2.8, 'TYPICAL SECTION THROUGH PILE GROUP', 'A-ANNOTATION');
    line(sectionX - 8, soilY, sectionX + 166, soilY, 'A-SITE');
    text(sectionX - 5, soilY - 10, 1.8, 'ASSUMED GROUND LINE - LEVEL TO BE VERIFIED', 'A-ANNOTATION');
    rect(sectionX, soilY + 2, capSecW, Math.max(5, capSecH), 'A-FOUNDATION');
    rect(sectionX + (capSecW - colW) / 2, soilY + 2 + Math.max(5, capSecH), colW, 18, 'A-COLUMN-GRID');
    const uniqueX = Array.from(new Set(model.positions.map(p => Number(p.xM.toFixed(4))))).sort((a, b) => a - b);
    const shaftScale = sectionScale;
    const shaftWidth = Math.max(1.5, model.pileDiameterM * shaftScale);
    uniqueX.forEach(x => {
      const center = sectionX + capSecW / 2 + x * sectionScale;
      line(center - shaftWidth / 2, soilY + 2, center - shaftWidth / 2, soilY - model.pileLengthM * shaftScale, 'A-FOUNDATION');
      line(center + shaftWidth / 2, soilY + 2, center + shaftWidth / 2, soilY - model.pileLengthM * shaftScale, 'A-FOUNDATION');
      line(center - shaftWidth / 2, soilY - model.pileLengthM * shaftScale, center + shaftWidth / 2, soilY - model.pileLengthM * shaftScale, 'A-FOUNDATION');
    });
    text(sectionX, sy + 78, 2.0, `SECTION: ${uniqueX.length} PROJECTED PILE POSITIONS; SEE PLAN FOR ROWS`, 'A-ANNOTATION');
    text(sectionX, sy + 68, 2.0, `AXIAL LOAD=${model.serviceColumnLoadKN.toFixed(1)}kN  GROUP EFF=${model.groupEfficiency.toFixed(2)}`, 'A-ANNOTATION');
    text(sectionX, sy + 58, 2.0, `GOVERNING ALLOWABLE / PILE=${model.governingAllowablePerPileKN.toFixed(1)}kN  UTIL=${(model.utilization * 100).toFixed(1)}%`, 'A-ANNOTATION');

    const warnings = [
      'NOT CHECKED: LATERAL / UPLIFT / MOMENT DISTRIBUTION / GROUP SETTLEMENT / DOWNDRAG / LIQUEFACTION / SEISMIC.',
      'NOT CHECKED: PILE CAP FLEXURE / ONE-WAY SHEAR / PUNCHING / STRUT-AND-TIE / REINFORCEMENT / ANCHORAGE.',
      `GEOTECH SOURCE: ${model.geotechnicalReference}. STRUCTURAL CAPACITY SOURCE: ${model.structuralReference}.`,
      `LOAD TRANSFER: ${model.loadTransferName || 'NOT SPECIFIED'}; profile is descriptive only and is not capacity analysis.`,
      `GROUP LAYOUT: ${model.layoutName || model.layoutMode}; schematic arrangement only.`,
      'Typical single support group only. Do not replicate to every column without a full column reaction schedule.'
    ];
    warnings.forEach((w, idx) => text(sx + 20, sy + 45 - idx * 7, 1.45, w, 'A-ANNOTATION'));
    return base.slice(0, end) + entities.join('') + base.slice(end);
  }

  const api = { buildLayout, buildDrawingModel, previewSVG, appendDXF, limits: LIMITS, version: 'v107-pile-catalog-integration' };
  root.TERRAVEX_AUTO_PILE_FOUNDATION_V106 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
