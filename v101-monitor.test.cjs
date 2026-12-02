'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const jsPath = path.join(root, 'terravax-ai-live-3d-monitor-v101.js');
const source = fs.readFileSync(jsPath, 'utf8');

const sandboxWindow = {
  TERRAVEX_AEC_WORKBENCH: {
    getState: () => ({ selectedSource: { name: 'Sample beam model.dxf' } }),
    getSelectedSource: () => ({ name: 'Sample beam model.dxf' }),
    getGeometryDocument: () => ({ entities: [
      { type: 'LINE', start: { x: 0, y: 0, z: 0 }, end: { x: 5, y: 0, z: 0 } },
      { type: 'LWPOLYLINE', closed: true, vertices: [[0, 0], [5, 0], [5, 3], [0, 3]] },
      { type: '3D_POLYLINE', points: [[0, 0, 0], [0, 0, 4]] }
    ] })
  },
  TERRAVEX_SOLID_MODEL_ENGINE_V90: { getSnapshot: () => ({ models: [{ id: 'm1' }] }) },
  TERRAVEX_BIM_CLASH_ENGINE_V91: { getSnapshot: () => ({ report: { clashCount: 2 } }) },
  TERRAVEX_STRUCTURAL_ANALYSIS_V92: { getReport: () => ({ status: 'complete', result: { maxDisplacementMm: 4.2 } }), getModel: () => ({ nodes: 8 }) },
  TERRAVEX_UNIFIED_CIVIL_STRUCTURAL_ENGINEERING_V100: { getSnapshot: () => ({ status: 'ready' }) },
  addEventListener() {}, setInterval() { return 1; }, clearInterval() {}, setTimeout() { return 1; }, clearTimeout() {},
  devicePixelRatio: 1, open() { return null; }
};
const sandboxDocument = {
  readyState: 'loading', hidden: false,
  addEventListener() {},
  getElementById() { return null; },
  createElement() { throw new Error('DOM should not be constructed in read-only API unit tests'); }
};
sandboxWindow.document = sandboxDocument;
const context = { window: sandboxWindow, document: sandboxDocument, console, Set, Math, Date, Number, String, Array, Object, JSON, Blob: function(){}, URL: { createObjectURL(){}, revokeObjectURL(){} } };
vm.createContext(context);
vm.runInContext(source, context, { filename: jsPath });
const api = sandboxWindow.TERRAVEX_AI_LIVE_3D_MONITOR_V101;
assert.ok(api, 'public monitor API should be registered');
assert.equal(api.version, 'v101.2-target-recovery');
api.refresh();
const snap = api.getSnapshot();
assert.equal(snap.source.name, 'Sample beam model.dxf');
assert.equal(snap.geometry.entityCount, 3, 'line, closed polyline and 3D polyline should be normalized');
assert.equal(snap.geometry.hasNonPlanarZ, true, 'non-planar Z geometry should be detected');
assert.equal(snap.engines.find(x => x.id === 'v90').status, 'connected');
assert.equal(snap.engines.find(x => x.id === 'v91').status, 'connected');
assert.equal(snap.engines.find(x => x.id === 'v92').status, 'connected');
assert.equal(snap.engines.find(x => x.id === 'v100').status, 'connected');
assert.equal(snap.engines.find(x => x.id === 'v99').status, 'not-loaded');
assert.ok(snap.limitations.some(x => x.includes('does not run finite-element analysis')));
assert.ok(api.getGeometry().length === 3);

// 2D-only geometry must remain explicitly planar and report no genuine depth.
sandboxWindow.TERRAVEX_AEC_WORKBENCH.getGeometryDocument = () => ({ entities: [{ type: 'line', start: [0, 0], end: [10, 5] }] });
api.refresh();
const planar = api.getSnapshot();
assert.equal(planar.geometry.hasNonPlanarZ, false);
assert.equal(planar.geometry.entityCount, 1);

// Engine getter exceptions are surfaced, not converted into false successful data.
sandboxWindow.TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot = () => { throw new Error('test failure'); };
api.refresh();
assert.equal(api.getSnapshot().engines.find(x => x.id === 'v91').status, 'error');
console.log('PASS v101 unit/integration harness: workbench sync, geometry normalization, planar-vs-3D guard, engine detection and error reporting.');
