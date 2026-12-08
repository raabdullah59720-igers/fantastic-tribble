'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = process.env.TVX_ROOT || path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'engineering-field-construction-sheets-v158.js'), 'utf8');
const window = {
  TERRAVEX_REINFORCEMENT_STUDIO: {
    getBbsCsv: () => 'mark,memberRef,shapeCode,diameterMm,quantity,cutLengthMm,totalLengthM,totalMassKg\nB1,Beam B1,STRAIGHT,16,4,6200,24.8,39.2',
    status: () => ({ classification: 'USER-SPECIFIED BAR GEOMETRY - CAPACITY NOT CALCULATED' })
  },
  TERRAVEX_BOQ_BBS_DOCS_V93: {
    getSnapshot: () => ({ project: { currency: 'BDT' }, boq: { totalItems: 2, pricedCount: 1, unpricedCount: 1, subtotal: 2500, rows: [{ description: 'Concrete formwork', quantity: 12, unit: 'm2', rate: 100 }] } })
  }
};
const context = { window, globalThis: window, module: { exports: {} }, TextEncoder, Number, String, Object, Array, Map, Math, RegExp, Error, JSON };
vm.runInNewContext(source, context, { filename: 'engineering-field-construction-sheets-v158.js' });
const api = window.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158;
assert(api, 'v158 sheet engine registers');

const snapshot = {
  projectName: 'QA Sample Office',
  projectId: 'QA-001',
  inputFingerprint: 'TVX-FIELD-TEST-01',
  capturedAt: '2026-12-08T00:00:00.000Z',
  fields: [
    { id: 'engUse', label: 'Building use', value: 'Commercial Office', unit: '', provided: true, group: 'project-basis', page: 'page-engineering' },
    { id: 'engDimA', label: 'Plot dimension A', value: '52', unit: 'm', provided: true, group: 'survey-site', page: 'page-engineering' },
    { id: 'engDimB', label: 'Plot dimension B', value: '29', unit: 'm', provided: true, group: 'survey-site', page: 'page-engineering' },
    { id: 'tvxConcreteGrade', label: 'Concrete grade', value: 'C30', unit: '', provided: true, group: 'structural-design', page: 'page-structural' },
    { id: 'tvxSoilType', label: 'Soil classification', value: 'Silty sand', unit: '', provided: true, group: 'geotechnical-foundation', page: 'page-geotechnical' }
  ],
  allFieldCount: 5,
  model: { projectTitle: 'QA Sample Office', buildingUse: 'Commercial Office', shape: 'rectangle', floors: 10, floorHeightM: 3.2, totalHeightM: 32, dimensionA: 52, dimensionB: 29, plotAreaM2: 1508, footprintAreaM2: 527.8, grossFloorAreaM2: 5278, coveragePercent: 35, far: 3.5 },
  fieldReadiness: [
    { id: 'project-basis', title: 'Project & design basis', status: 'INPUTS CAPTURED - NOT VERIFIED', inputCount: 1, evidenceCount: 0 },
    { id: 'survey-site', title: 'Survey, boundary & levels', status: 'MISSING / NOT ENTERED', inputCount: 2, evidenceCount: 0 },
    { id: 'structural-design', title: 'Structural system, grids & loads', status: 'INPUTS CAPTURED - NOT VERIFIED', inputCount: 1, evidenceCount: 0 },
    { id: 'geotechnical-foundation', title: 'Geotechnical & foundation', status: 'INPUTS CAPTURED - NOT VERIFIED', inputCount: 1, evidenceCount: 0 },
    { id: 'mep-fire', title: 'MEP, electrical & fire services', status: 'MISSING / NOT ENTERED', inputCount: 0, evidenceCount: 0 },
    { id: 'quantity-bim-cad', title: 'Quantities, BIM/CAD & coordination', status: 'MISSING / NOT ENTERED', inputCount: 0, evidenceCount: 0 },
    { id: 'construction-safety', title: 'Construction method, temporary works & safety', status: 'MISSING / NOT ENTERED', inputCount: 0, evidenceCount: 0 },
    { id: 'materials-qaqc', title: 'Materials, tests & QA/QC', status: 'MISSING / NOT ENTERED', inputCount: 0, evidenceCount: 0 }
  ],
  criticalChecklist: [{ item: 'Vertical datum / benchmark / levels', status: 'NOT RECORDED IN CURRENT INPUTS' }],
  evidenceSummary: { recordCount: 0, byCategory: {} },
  spatialPlotting: { features: [], blocked: [] },
  materials: [],
  moduleSnapshots: {},
  captureLimits: { totalCandidateFields: 5, truncatedFieldCount: 0, truncatedValueCount: 0 }
};
const result = api.build(snapshot);
assert(result.content.startsWith('0\nSECTION\n2\nHEADER\n'), 'valid DXF header');
assert(result.content.endsWith('0\nEOF\n'), 'valid DXF terminator');
assert(result.content.includes('AC1009'), 'R12/AC1009 version set');
assert(result.content.includes('9\n$INSUNITS\n70\n4'), 'sheet drawing is in millimetres');
for (const title of ['PROJECT & DESIGN BASIS','SITE, SURVEY & SETTING OUT','ARCHITECTURE & LIFE SAFETY','STRUCTURAL SYSTEM & MEMBER DATA','GEOTECHNICAL & FOUNDATION','REINFORCEMENT & BBS','MEP, ELECTRICAL & FIRE','QUANTITY, BOQ & PROCUREMENT','SITE EXECUTION & TEMPORARY WORKS','QA/QC, TESTING & H&S','BIM/CAD, CLASH & DOCUMENT CONTROL','COMMISSIONING, HANDOVER & FM']) {
  assert(result.content.includes(title), 'sheet panel included: ' + title);
}
assert(result.content.includes('Commercial Office'), 'model use included');
assert(result.content.includes('C30'), 'source-entered concrete grade included');
assert(result.content.includes('B1'), 'linked BBS row included');
assert(result.content.includes('Concrete formwork'), 'linked BOQ row included');
assert(result.content.includes('NOT RECORDED / REVIEW REQUIRED') || result.content.includes('MISSING / NOT ENTERED'), 'missing status displayed');
assert(result.content.includes('MODEL ORIGIN') || result.index.levels[0].level.includes('MODEL ORIGIN'), 'relative floor level basis included');
assert(!/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(result.content), 'no invalid numeric tokens');
assert.equal(result.index.sections.length, 12, 'all twelve disciplines indexed');
assert.equal(result.index.version, '158.1.0', 'multi-sheet release version');
assert(result.stats.pages >= 14, 'project basis, 12 disciplines and full input register are separate A0 pages or page groups');
assert(result.disciplineFiles.length >= 14, 'separate DXF output is created for each discipline plus overview/input register');
assert(result.index.levels.length === 11, 'all model-relative levels are included in JSON index');
assert.equal(result.stats.textEntities, (result.content.match(/^0\nTEXT\n/gm) || []).length, 'text entity count reconciles');
assert.equal(result.index.levels[1].relativeElevationM, 3.2, 'relative level schedule calculation');
assert(result.index.limitations.some(x => /not a signed IFC/.test(x)), 'approval boundary disclosed');
assert(result.disciplineFiles.some(x => x.name.includes('COMPLETE-INPUT-REGISTER')), 'complete input appendix DXF exists');

// Regression: the app supports up to 100 storeys, so its CSV/JSON level schedule
// must contain every floor and not collapse floors 13-100 into one placeholder.
const highRise = api.build({
  ...snapshot,
  fields: [...snapshot.fields, { id: 'tvxAssetRegister', label: 'Asset register', value: 'ASSET-001', unit: '', provided: true, group: 'project-basis', page: 'page-handover' }],
  fieldReadiness: [...snapshot.fieldReadiness, { id: 'site-context', title: 'Access, adjacent assets & utilities', status: 'MISSING / NOT ENTERED', inputCount: 0, evidenceCount: 0 }],
  model: { ...snapshot.model, floors: 100, floorHeightM: 3.6, totalHeightM: 360 }
});
assert.equal(highRise.index.levels.length, 101, '100-storey model exports ground plus all 100 floor levels');
assert.equal(highRise.index.levels[100].level, 'L100', 'highest floor label is retained');
assert.equal(highRise.index.levels[100].relativeElevationM, 360, 'highest level elevation is derived from storeys x floor-to-floor');
assert(!highRise.levelsCsv.includes('REMAINING LEVELS'), 'no floors are silently omitted from the level schedule');
const handover = highRise.index.sections.find(x => x.id === 'TVX-FE-11');
assert(handover && /INPUTS CAPTURED/.test(handover.status), 'handover readiness reflects an actual captured asset-register input');
assert(highRise.content.includes('INPUTS CAPTURED - NOT VERIFIED'), 'handover panel prints the same captured-input readiness');

// Regression: a site-context title containing the words 'adjacent assets' must never
// be mistaken for a handover/FM readiness record. Without a handover input, it stays missing.
const noHandover = api.build({
  ...snapshot,
  fieldReadiness: [...snapshot.fieldReadiness, { id: 'site-context', title: 'Access, adjacent assets & utilities', status: 'INPUTS CAPTURED - NOT VERIFIED', inputCount: 2, evidenceCount: 0 }]
});
assert.equal(noHandover.index.sections.find(x => x.id === 'TVX-FE-11').status, 'NOT RECORDED / REVIEW REQUIRED', 'site-context asset readiness is not treated as handover readiness');
console.log(JSON.stringify({ ok: true, version: result.stats.version, bytes: result.stats.bytes, entities: result.stats.entities, textEntities: result.stats.textEntities, lineEntities: result.stats.lineEntities, layers: result.stats.layers, sections: result.stats.sections, levels: result.stats.levels, highRiseLevels: highRise.index.levels.length, highRiseTopElevationM: highRise.index.levels.at(-1).relativeElevationM, handoverStatus: handover.status }, null, 2));
