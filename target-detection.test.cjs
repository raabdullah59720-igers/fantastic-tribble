'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'terravax-ai-live-3d-monitor-v101.js'), 'utf8');

function runWithDoc({ nodes = [], headings = [], byId = {} } = {}) {
  const document = {
    readyState: 'loading', hidden: false,
    documentElement: { nodeType: 1, parentNode: null },
    body: { nodeType: 1 },
    addEventListener() {},
    getElementById(id) { return byId[id] || null; },
    querySelectorAll(selector) {
      if (selector.includes('[id^="page-"]')) return nodes;
      if (selector.startsWith('h1')) return headings;
      return [];
    }
  };
  const window = { document, addEventListener(){}, setInterval(){ return 1; }, clearInterval(){}, setTimeout(){ return 1; }, clearTimeout(){}, devicePixelRatio: 1 };
  const ctx = { window, document, console, Set, Math, Date, Number, String, Array, Object, JSON, Blob: function(){}, URL: { createObjectURL(){}, revokeObjectURL(){} } };
  vm.createContext(ctx); vm.runInContext(source, ctx);
  return window.TERRAVEX_AI_LIVE_3D_MONITOR_V101;
}

const titleContainer = {
  id: 'page-ai-engineering', tagName: 'SECTION',
  innerText: 'AI-Assisted Engineering Design & Construction Preparation System Upload your drawing and view live output',
  textContent: '', isConnected: false,
  getClientRects(){ return [{}]; }, getAttribute(){ return null; }
};
const api = runWithDoc({ nodes: [titleContainer] });
const status = api.getMountStatus();
assert.equal(status.runtimeLoaded, true);
assert.equal(status.targetFound, true, 'title match should discover page even when ID differs');
assert.equal(status.targetId, 'page-ai-engineering');
assert.equal(status.targetKind, 'page-id-title-match');
assert.equal(status.reason, 'target-found-not-mounted');

const headingPage = { id: 'page-from-heading', tagName: 'SECTION', parentElement: null, getAttribute(){ return null; } };
const heading = { tagName: 'H2', innerText: 'AI-Assisted Engineering Design & Construction Preparation System', textContent: '', parentElement: headingPage, getAttribute(){ return null; } };
const headingApi = runWithDoc({ headings: [heading] });
assert.equal(headingApi.getMountStatus().targetId, 'page-from-heading', 'actual section heading should resolve before generic text containers');
assert.equal(headingApi.getMountStatus().targetKind, 'heading-ancestor-page');

const legacy = { id: 'page-aecworkbench', innerText: 'Old AEC page', textContent: '', getClientRects(){ return [{}]; } };
const legacyApi = runWithDoc({ byId: { 'page-aecworkbench': legacy } });
assert.equal(legacyApi.getMountStatus().targetId, 'page-aecworkbench', 'legacy ID remains fallback compatible');
console.log('PASS v101.2 target discovery tests: exact title with alternate ID and legacy page ID fallback.');
