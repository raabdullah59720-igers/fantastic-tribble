'use strict';
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'live3d-output-fidelity-v148.js'), 'utf8');
const controls = {
  engRenderMode: { value: 'glass' },
  engVisualFloor: { value: '0' }
};
const doc = {
  readyState: 'loading',
  getElementById(id) { return controls[id] || null; },
  addEventListener() {},
  createElement() { return { addEventListener() {}, setAttribute() {}, remove() {} }; },
  body: { appendChild() {} }
};
const footprint = [[0,0],[12,0],[12,8],[0,8]];
const sourceLineVertices = [0,0,0,1,1,1,1, 12,0,0,1,1,1,1];
const displayLineVertices = sourceLineVertices.concat([2,2,0,1,.7,.2,1, 2.5,2.5,0,1,.7,.2,1]);
const meshVertices = [0,0,0,.2,.7,.8,1, 12,0,0,.2,.7,.8,1, 12,8,0,.2,.7,.8,1];
const snapshot = { createdAt: '2026-12-06T00:00:00.000Z', floors: 2, projectTitle: 'Parity test', dimA:12, dimB:8, unit:'m', sitePoints:footprint, plotArea:96, perimeter:40, gfa:192, far:2, glazingRatio:30 };
const view = {
  style: 'glass', floorIndex: 0, units: 'm', floors: 2, floorHeightM: 3.2, totalHeightM: 6.4, inputDimensionA:12, inputDimensionB:8, dimensionUnits:'m', plotAreaM2:96, plotPerimeterM:40, grossFloorAreaM2:192, far:2, glazingRatioPercent:30, plot:footprint,
  footprint, footprintShape: 'rectangle', footprintVertexCount: 4,
  meshVertices, lineVertices: sourceLineVertices, sourceLineVertices, displayLineVertices,
  modelRevision: 'REV-148-TEST', geometrySignature: 'REV-148-TEST', sourceCreatedAt: snapshot.createdAt,
  engine: 'native-webgl', availability: 'AVAILABLE', buildingName: 'Parity Test Building',
  buildingProfile: 'test-profile', appliedBuildingProfile: 'test-profile', componentKinds: ['frame','envelope'],
  footprintGeometryValidation: 'PASS', footprintTessellationStatus: 'PASS',
  footprintCoverageTarget: 50, footprintCoverageActual: 48, footprintAreaM2: 46.08,
  selection: { id: 'element-1', label: 'Selected beam', floorIndex: 0, point: [2,2,3.2], componentKinds: ['frame'] },
  measurement: { from: [1,1,0], to: [5,1,0], distanceM: 4, basis: 'CONCEPT POINT-TO-POINT' },
  cameraState: { yaw: -.5, pitch: .6, zoom: 1.2, target: [0,0,3] }, autoRotate: false,
  roomGeometryAvailable: true, roomGeometryStatus: 'SCHEMATIC INTERIOR ROOM GEOMETRY LOADED',
  roomGeometryFloors: [{
    floorIndex: 0, label: 'GROUND FLOOR', role: 'ground', rooms: [{name:'Lobby',areaM2:20,targetAreaM2:21,centroid:[3,3],fragmentCount:1}],
    partitionCount: 1, segments: [{a:[1,1],b:[1,5],baseZ:0,topZ:2.8,thicknessM:.15}], wallHeightM:2.8, wallThicknessM:.15, areaClosureErrorM2:.01, status:'SCHEMATIC'
  }]
};
const events = [];
const api = {
  styleDefinition(id) { return { id, title: 'Legacy Glass', availability: 'CONCEPT' }; },
  makePlanDxf() { return '0\nSECTION\n2\nTABLES\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n'; },
  make3dDxf() { return 'BASE'; },
  makeSvg() { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>'; },
  buildReport() { return '<html><body><h1>Base report</h1></body></html>'; }
};
let setModeCalls = 0, setFloorCalls = 0, runAuditCalls = 0;
const monitor = {
  getViewGeometry() { return view; },
  setMode() { setModeCalls++; },
  setFloorIndex() { setFloorCalls++; }
};
const root = {
  document: doc,
  TERRAVEX_LIVE3D_VISUAL_STYLE_API: api,
  TERRAVEX_ENGINEERING_STUDIO: { getLatest() { return snapshot; }, getPlanLayout() { return { footprintPoints: footprint }; } },
  TERRAVEX_LIVE_3D_MONITOR: monitor,
  TERRAVEX_MODEL_OUTPUT_ACCURACY_V116: {
    getLastAudit() { return { revision: 'STALE-REVISION', style: 'glass', floorIndex: 0, snapshotCreatedAt: snapshot.createdAt, blockers: ['old-blocker'] }; },
    runAudit() { runAuditCalls++; throw new Error('runAudit must not be invoked by read-only capture'); },
    getPendingInputs() { return []; }
  },
  TERRAVEX_ACTIVE_CATALOG_DESIGN: { id:'catalog-test', name:'Catalog Test', group:'residential', components:[{id:'frame'}] },
  addEventListener(name, callback) { events.push(name); },
  setTimeout() {},
  Blob,
  URL,
  Date,
  Math,
  Number,
  String,
  Array,
  Set,
  Map,
  Object,
  JSON,
  console
};
vm.runInNewContext(source, { window: root, console, Date, Math, Number, String, Array, Set, Map, Object, JSON });
const fidelity = root.TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148;
assert(fidelity, 'v148 API should install');

const capture = fidelity.captureCurrent(snapshot);
assert.strictEqual(capture.drawingEligible, true, 'valid current model should be export-eligible');
assert.strictEqual(capture.geometryCounts.triangles, 1);
assert.strictEqual(capture.geometryCounts.lineSegments, 2, 'active display-line buffer, including selection overlays, should be captured');
assert.strictEqual(capture.geometryCounts.sourceLineSegments, 1, 'source line count should remain available');
assert.strictEqual(capture.view.lineVertices.length, displayLineVertices.length, 'export view should carry actual active display lines');
assert.strictEqual(capture.view.selection.label, 'Selected beam');
assert.strictEqual(capture.view.measurement.distanceM, 4);
assert.strictEqual(setModeCalls, 0, 'capture must not change style and clear selection');
assert.strictEqual(setFloorCalls, 0, 'capture must not change floor and clear selection');
assert.strictEqual(runAuditCalls, 0, 'capture must not run side-effectful v116 update');
assert(capture.warnings.some(x => /previous v116 audit belongs to a different/.test(x)), 'stale audit must be ignored and surfaced');

const evidence = JSON.parse(fidelity.makeEvidenceJson(capture));
assert.strictEqual(evidence.outputParity.selectedStyleMatches, true);
assert.strictEqual(evidence.view.selection.label, 'Selected beam');
assert.strictEqual(evidence.view.measurement.distanceM, 4);
assert.strictEqual(evidence.floorSchedule[0].segments.length, 1, 'floor partition segment coordinates should be retained');
assert.strictEqual(evidence.geometryPayload.displayLineSegments, 2);
assert.strictEqual(evidence.view.cameraState.yaw, -.5);
assert.deepStrictEqual(evidence.project.dimensionsM, {inputA:12,inputB:8,units:'m',plotExtentsX:12,plotExtentsY:8});
assert.strictEqual(evidence.project.grossFloorAreaM2,192);

const dxf = fidelity.make3dDxf(capture);
assert.strictEqual((dxf.match(/^0\n3DFACE\n/gm)||[]).length, 1, 'one triangle should export as one 3DFACE');
assert.strictEqual((dxf.match(/^0\nLINE\n/gm)||[]).length, 2, 'all visible display line segments should export');
assert(dxf.includes('TVX_MAT_'), 'material colour layers should be declared');
assert(dxf.includes('SELECTED Selected beam'), 'selection label should be recorded');
assert(dxf.includes('MEASURE 4 m'), 'measurement should be recorded');
assert(dxf.includes('CAMERA YAW'), 'camera state should be recorded as metadata');
assert(dxf.includes('INPUT DIMENSIONS A x B 12 x 8 m'), 'input dimensions should be written to the drawing register');
assert(dxf.includes('GFA 192 m2 - FAR 2 - GLAZING 30%'), 'project quantities should be written to the drawing register');

const plan = api.makePlanDxf(snapshot, { footprintPoints: footprint }, api.styleDefinition('glass'), 0, capture.view);
assert((plan.match(/^0\nLINE\n/gm)||[]).length >= 1, 'floor room segment should be appended to plan DXF');
assert(plan.includes('TVX_CORRIDOR'), 'room line should use existing R12-compatible corridor layer');
const svg = api.makeSvg(snapshot, {}, api.styleDefinition('glass'), 0, capture.view);
assert(svg.includes('tvx-v148-room-partition-overlay'), 'selected-floor room overlay should be appended to plan SVG');
const report = fidelity.makeReport(capture);
assert.strictEqual((report.match(/v148 · LIVE MONITOR DETAIL \/ OUTPUT PARITY REGISTER/g)||[]).length, 1, 'field report should include v148 detail exactly once');
const directReport = api.buildReport(snapshot, {}, capture.view, api.styleDefinition('glass'), 0);
assert.strictEqual((directReport.match(/v148 · LIVE MONITOR DETAIL \/ OUTPUT PARITY REGISTER/g)||[]).length, 1, 'visual API report should include v148 detail exactly once');
assert(report.includes('Input dimensions A × B'), 'report should include entered dimensions');
assert(report.includes('Plot extents X × Y'), 'report should include polygon extents');
assert(/<\/html>\s*$/i.test(report), 'appended report must remain a complete HTML document');

// Large geometry test: 55,000 faces exceed typical spread-argument limits.
const bigView = { ...capture.view, meshVertices: [], lineVertices: [], sourceLineVertices: [], displayLineVertices: [], footprint: [[0,0],[1,0],[1,1],[0,1]] };
for (let i=0;i<55000;i++) bigView.meshVertices.push(i,0,0,.2,.7,.8,1, i+1,0,0,.2,.7,.8,1, i+1,1,0,.2,.7,.8,1);
const bigDxf = fidelity.make3dDxf({ view: bigView, style: api.styleDefinition('glass') });
assert.strictEqual((bigDxf.match(/^0\n3DFACE\n/gm)||[]).length, 55000, 'large DXF should finish with exact face count');

console.log('LIVE3D OUTPUT FIDELITY v148: PASS');
console.log('capture, read-only interaction state, stale-audit guard, evidence JSON, display overlays, colour-aware DXF, floor plan DXF/SVG, single report register, and 55,000-face streaming-bounds test: PASS');
