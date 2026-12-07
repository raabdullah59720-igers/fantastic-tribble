const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const sourcePath = path.join(__dirname, 'PATCH', 'field-design-input-bridge-v149.js');
const source = fs.readFileSync(sourcePath, 'utf8');

class FakeClassList {
  constructor(){ this.values = new Set(); }
  add(v){ this.values.add(v); }
  remove(v){ this.values.delete(v); }
  contains(v){ return this.values.has(v); }
  toggle(v, force){
    const shouldAdd = force === undefined ? !this.values.has(v) : !!force;
    if(shouldAdd) this.values.add(v); else this.values.delete(v);
    return shouldAdd;
  }
}
class FakeElement {
  constructor(tag, doc){
    this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.children = [];
    this.attributes = {}; this.dataset = {}; this.listeners = {}; this.classList = new FakeClassList();
    this.style = {}; this.parentElement = null; this._id = ''; this.className = ''; this.textContent = '';
  }
  set id(v){ this._id = v; if(v) this.ownerDocument.ids.set(v, this); }
  get id(){ return this._id; }
  setAttribute(k,v){ this.attributes[k] = String(v); }
  getAttribute(k){ return this.attributes[k] ?? null; }
  addEventListener(k,fn){ (this.listeners[k] ||= []).push(fn); }
  append(...nodes){ for(const node of nodes) this.appendChild(node); }
  appendChild(node){ this.children.push(node); node.parentElement = this; if(node.id) this.ownerDocument.ids.set(node.id,node); return node; }
  replaceChildren(...nodes){ this.children = []; for(const node of nodes) this.appendChild(node); }
  click(){ for(const fn of this.listeners.click || []) fn({preventDefault(){},stopPropagation(){}}); }
}
function makeRuntime(storage){
  const doc = {
    ids:new Map(), readyState:'loading',
    createElement(tag){ return new FakeElement(tag,this); },
    getElementById(id){ return this.ids.get(id) || null; },
    addEventListener(){}, querySelectorAll(){ return []; }
  };
  const host = new FakeElement('div',doc); host.id='tvxLive3dViewport';
  const root = {
    document:doc, localStorage:storage,
    addEventListener(){}, setTimeout(){ return 1; }, clearTimeout(){},
    CSS:{escape:s=>s}
  };
  const instrumented = source.replace('  const API={version:VERSION,', '  root.__renderMonitorPanelForTest=renderMonitorPanel;\n  const API={version:VERSION,');
  vm.runInNewContext(instrumented, {window:root, console, Date, JSON, Math, Set, Map, Promise});
  return {root,doc,host};
}
const storageMap = new Map();
const storage = {
  getItem(k){ return storageMap.has(k) ? storageMap.get(k) : null; },
  setItem(k,v){ storageMap.set(k,String(v)); }
};
const snapshot = {
  fields:[], fieldReadiness:[], spatialPlotting:{features:[]}, criticalChecklist:[],
  captureLimits:{truncatedFieldCount:0,truncatedValueCount:0},
  evidenceSummary:{recordCount:0}
};
const runtime = makeRuntime(storage);
const render = runtime.root.__renderMonitorPanelForTest;
assert.strictEqual(typeof render, 'function');
assert.strictEqual(render(snapshot), true);
let panel = runtime.doc.getElementById('tvxFieldDesignInputPanelV149');
assert(panel, 'panel should mount into the existing viewport');
assert(panel.classList.contains('is-collapsed'), 'first-run monitor panel should start minimized');
assert.strictEqual(panel.children.length, 2, 'header and body wrapper should be retained');
let header = panel.children[0];
let toggle = header.children.find(x => x.className === 'tvx-fip-toggle');
assert(toggle, 'minimize/restore button should be present in panel header');
assert.strictEqual(toggle.textContent, 'INPUTS +');
assert.strictEqual(toggle.attributes['aria-expanded'], 'false');
toggle.click();
assert(!panel.classList.contains('is-collapsed'), 'click should expand the complete input register');
assert.strictEqual(toggle.textContent, 'MIN −');
assert.strictEqual(toggle.attributes['aria-expanded'], 'true');
assert.strictEqual(storageMap.get('terravex-field-design-input-panel-collapsed-v151'), 'expanded');
// A new snapshot render must preserve the user's expanded state.
render(snapshot);
panel = runtime.doc.getElementById('tvxFieldDesignInputPanelV149');
assert(!panel.classList.contains('is-collapsed'), 're-render should preserve expanded state');
header = panel.children[0];
toggle = header.children.find(x => x.className === 'tvx-fip-toggle');
toggle.click();
assert(panel.classList.contains('is-collapsed'), 'second click should minimize the panel');
assert.strictEqual(storageMap.get('terravex-field-design-input-panel-collapsed-v151'), 'collapsed');
// Reload should restore saved preference without requiring a DOM/browser storage implementation.
const runtime2 = makeRuntime(storage);
runtime2.root.__renderMonitorPanelForTest(snapshot);
const panel2 = runtime2.doc.getElementById('tvxFieldDesignInputPanelV149');
assert(panel2.classList.contains('is-collapsed'), 'collapsed state should persist across reloads');
console.log(JSON.stringify({checks:8,pass:8,defaultState:'collapsed',toggle:'expand/minimize',persistence:'re-render + reload',result:'PASS'}, null, 2));
