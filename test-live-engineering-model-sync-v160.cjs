'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const appRoot = process.env.TVX_ROOT || path.resolve(__dirname, '../../PATCH');
const modulePath = path.join(appRoot, 'engineering-live-model-sync-v160.js');
const model = { projectId: 'TVX-QA-001', modelRevision: 'TVX157-qa-rev-01', projectTitle: 'QA TEST BUILDING' };
const canonical = {
  valid: true,
  revision: 'TVX157-qa-rev-01',
  project: { id: 'TVX-QA-001' },
  geometry: { unit: 'm' },
  layout: { gridLines: [[[0,0],[10,0]]] },
  levels: [{ elevationM: 0 }, { elevationM: 3.2 }],
  sourceBasis: 'QA FIXTURE'
};
const view = {
  unifiedModelRevision: 'TVX157-qa-rev-01',
  modelRevision: 'MONITOR-R1',
  plotGeometrySpecified: true,
  roomGeometryAvailable: true,
  roomGeometryFloors: [{ floorIndex: 0, rooms: [{ name:'Room A' }], segments: [{ a:[1,1], b:[4,1], baseZ:0, topZ:3.2, thicknessM:0.15 }] }],
  selection: null
};
const setterCalls = [];
const monitor = {
  getViewGeometry: () => view,
  getSelection: () => null,
  setFieldDesignOverlay(snapshot, buffer) {
    setterCalls.push({ snapshot, buffer: new Float32Array(buffer) });
    return { ok: true, segmentCount: buffer.length / 14 };
  }
};
const listeners = {};
const windowMock = {
  document: { getElementById: () => null },
  TERRAVEX_ENGINEERING_STUDIO: {
    getLatest: () => model,
    getUnifiedProjectModel: (m) => m === model ? canonical : null
  },
  TERRAVEX_LIVE_3D_MONITOR: monitor,
  addEventListener: (name, fn) => { (listeners[name] ||= []).push(fn); },
  dispatchEvent: (event) => { (listeners[event.type] || []).forEach(fn => fn(event)); return true; },
  requestAnimationFrame: () => 1,
  setTimeout: () => 1,
  CustomEvent: function(name, options) { this.type = name; this.detail = options && options.detail; }
};
global.window = windowMock;
const api = require(modulePath);

const initial = api.buildCapture(model);
assert.equal(initial.modelRevision, canonical.revision);
assert.equal(initial.viewRevision, canonical.revision);
assert.equal(initial.drawingEligible, true);
assert.equal(initial.stats.lineCount, 6, '1 partition generates 4 centrelines + 1 grid on 2 levels');
assert.equal(initial.statuses.architecture.status, 'GENERATED · SCHEMATIC CENTRELINES');
assert.equal(initial.statuses.grid.status, 'GENERATED · MODEL GRID REFERENCES');

const dxf = api.buildDxf(initial);
assert.match(dxf, /\$ACADVER\n1\nAC1009/);
assert.match(dxf, /\$INSUNITS\n70\n6/);
assert.equal((dxf.match(/^0\nLINE\n/gm) || []).length, 6);
assert.ok((dxf.match(/^0\nTEXT\n/gm) || []).length >= 1);
assert.match(dxf, /TVX_ROOM_CENTRELINE/);
assert.match(dxf, /TVX_MODEL_GRID_REF/);

// Preserve the existing v149 field-marker buffer and append source-linked live engineering lines.
const marker = new Float32Array([0,0,0,0.1,0.2,0.3,1, 1,1,0,0.1,0.2,0.3,1]);
monitor.setFieldDesignOverlay({ version: 'v149', inputFingerprint: 'field-test', allFieldCount: 2, enteredFieldCount: 1 }, marker);
api.refreshNow(model);
const lastSet = setterCalls.at(-1);
assert.equal(lastSet.buffer.length / 14, 7, 'v149 marker + 6 engineering segments are merged');
assert.equal(lastSet.snapshot.version, 'v160.0.0-merged-live-engineering-overlay');
assert.equal(lastSet.snapshot.inputFingerprint, canonical.revision);
assert.equal(lastSet.snapshot.enteredFieldCount, 1, 'v149 metadata is preserved');

// Strict source-provider contract.
api.registerProvider('Structural-QA', () => ({
  modelRevision: canonical.revision,
  units: 'm', coordinateSystem: 'PROJECT_LOCAL_XY_METRES', classification: 'ENGINEER REVIEW REQUIRED',
  components: [{ id: 'B1', category: 'STRUCTURAL', segments: [[[1,1,3.2],[4,1,3.2]]] }]
}));
const withProvider = api.buildCapture(model);
assert.equal(withProvider.stats.lineCount, 7);
assert.equal(withProvider.statuses.providers[0].status, 'GENERATED · SOURCE PROVIDER');
assert.equal(withProvider.byCategory.STRUCTURAL, 1);
assert.equal(withProvider.statuses.structural.status, 'GENERATED · SOURCE PROVIDER', 'discipline status must reflect validated registered source geometry');
assert.equal(withProvider.statuses.structural.segmentCount, 1);

api.unregisterProvider('Structural-QA');
api.registerProvider('Geotechnical-QA', () => ({
  modelRevision: canonical.revision, units: 'm', coordinateSystem: 'PROJECT_LOCAL_XY_METRES', classification: 'SOURCE GROUND PROFILE · GEOTECHNICAL REVIEW REQUIRED',
  components: [{ id: 'BH-01-PROFILE', category: 'GEOTECHNICAL', segments: [[[6,2,-1],[6,2,-8]]] }]
}));
const withGeotechnical = api.buildCapture(model);
assert.equal(withGeotechnical.byCategory.GEOTECHNICAL, 1);
assert.equal(withGeotechnical.statuses.geotechnical.status, 'GENERATED · SOURCE PROVIDER');
assert.match(api.buildDxf(withGeotechnical), /TVX_GEOTECHNICAL_PROVIDER/);
api.unregisterProvider('Geotechnical-QA');
api.registerProvider('Stale-QA', () => ({ modelRevision: 'OLD-REV', units: 'm', coordinateSystem: 'PROJECT_LOCAL_XY_METRES', components: [{ category:'STRUCTURAL', segments:[[[1,1,3],[4,1,3]]] }] }));
const stale = api.buildCapture(model);
assert.equal(stale.stats.lineCount, 6, 'stale provider adds no geometry');
assert.equal(stale.statuses.providers[0].status, 'REJECTED · PROVIDER VALIDATION');
assert.match(stale.statuses.providers[0].reason, /revision does not match/);

api.unregisterProvider('Stale-QA');
api.registerProvider('Invalid-Units-QA', () => ({ modelRevision: canonical.revision, units:'mm', coordinateSystem:'PROJECT_LOCAL_XY_METRES', components:[{category:'STRUCTURAL',segments:[[[1,1,3],[4,1,3]]]}] }));
const wrongUnits = api.buildCapture(model);
assert.equal(wrongUnits.stats.lineCount, 6);
assert.match(wrongUnits.statuses.providers[0].reason, /units="m"/);

api.unregisterProvider('Invalid-Units-QA');
api.registerProvider('Atomic-QA', () => ({ modelRevision: canonical.revision, units:'m', coordinateSystem:'PROJECT_LOCAL_XY_METRES', components:[
  {category:'STRUCTURAL',segments:[[[1,1,3],[4,1,3]],[[2,2,3],[2,2,3]]]}
] }));
const atomic = api.buildCapture(model);
assert.equal(atomic.stats.lineCount, 6, 'a provider that contains any invalid segment is rejected atomically');
assert.equal(atomic.statuses.providers[0].status, 'REJECTED · PROVIDER VALIDATION');

api.unregisterProvider('Atomic-QA');
view.unifiedModelRevision = 'TVX157-stale';
const mismatched = api.buildCapture(model);
assert.equal(mismatched.drawingEligible, false);
assert.ok(mismatched.blockers.some(x => /revision does not match/.test(x)));
assert.throws(() => api.buildDxf(mismatched), /export blocked/);

view.unifiedModelRevision = canonical.revision;
view.plotGeometrySpecified = false;
const noPlot = api.buildCapture(model);
assert.equal(noPlot.drawingEligible, false);
assert.equal(noPlot.stats.lineCount, 0, 'visual-only proxy geometry is not issued as field geometry');
assert.match(noPlot.statuses.grid.status, /NO SITE GEOMETRY/);

console.log(JSON.stringify({
  test: 'TERRAVEX v160 live engineering model sync',
  result: 'PASS',
  revision: canonical.revision,
  initialLineCount: initial.stats.lineCount,
  dxfLines: (dxf.match(/^0\nLINE\n/gm) || []).length,
  dxfTexts: (dxf.match(/^0\nTEXT\n/gm) || []).length,
  mergedMonitorSegments: lastSet.buffer.length / 14,
  providerValid: true,
  disciplineProviderStatus: true,
  geotechnicalProviderSupported: true,
  staleRevisionRejected: true,
  wrongUnitsRejected: true,
  invalidProviderAtomicReject: true,
  staleMonitorRevisionBlocked: true,
  noPlotProxyBlocked: true
}, null, 2));
