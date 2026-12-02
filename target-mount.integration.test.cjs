'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'terravax-ai-live-3d-monitor-v101.js'), 'utf8');

function makeNode(tagName, id, text) {
  return {
    tagName: (tagName || 'div').toUpperCase(), id: id || '', innerText: text || '', textContent: text || '',
    children: [], parentNode: null, parentElement: null, style: {}, className: '', classList: { toggle(){} },
    isConnected: false,
    appendChild(node) { if (node.parentNode && node.parentNode.removeChild) node.parentNode.removeChild(node); this.children.push(node); node.parentNode=this; node.parentElement=this; node.isConnected=this.isConnected; return node; },
    removeChild(node) { const i=this.children.indexOf(node); if(i>=0)this.children.splice(i,1); node.parentNode=null; node.parentElement=null; node.isConnected=false; return node; },
    addEventListener(){}, setAttribute(){}, getAttribute(){ return null; }, getClientRects(){ return this.isConnected ? [{}] : []; },
    closest(selector) { let n=this; while(n){ if(selector==='#tvx-ai-live-monitor-v101' && n.id==='tvx-ai-live-monitor-v101') return n; n=n.parentElement; } return null; }
  };
}
function makeHarness() {
  const html = makeNode('html', '', ''); html.isConnected=true;
  const body = makeNode('body', '', ''); html.appendChild(body);
  let page = makeNode('section', 'page-ai-design-workspace', 'AI-Assisted Engineering Design & Construction Preparation System'); body.appendChild(page);
  const document = {
    readyState:'complete', hidden:false, documentElement:html, body,
    addEventListener(){},
    createElement(tag){ return makeNode(tag); },
    getElementById(id) {
      const stack=[html];
      while(stack.length){ const n=stack.pop(); if(n.id===id)return n; stack.push(...(n.children||[])); }
      return null;
    },
    querySelectorAll(selector){
      if(selector.includes('[id^="page-"]')) return [page];
      if(selector.startsWith('h1')) return [];
      return [];
    }
  };
  const window = { document, devicePixelRatio:1, addEventListener(){}, setInterval(){return 9;}, clearInterval(){}, setTimeout(fn){ return 1; }, clearTimeout(){}, open(){return null;} };
  const ctx={window,document,console,Set,Math,Date,Number,String,Array,Object,JSON,Blob:function(){},URL:{createObjectURL(){return 'blob:test';},revokeObjectURL(){}}};
  vm.createContext(ctx); vm.runInContext(source,ctx);
  return {api:window.TERRAVEX_AI_LIVE_3D_MONITOR_V101, document, html, body, get page(){return page;}, set page(v){page=v;}};
}

const h=makeHarness();
let status=h.api.getMountStatus();
assert.equal(status.targetFound,true);
assert.equal(status.targetId,'page-ai-design-workspace');
assert.equal(status.mounted,true,'monitor should mount into an alternate-ID matching host section');
let root=h.document.getElementById('tvx-ai-live-monitor-v101');
assert.ok(root);
assert.equal(root.parentNode,h.page);

// Simulate the app rebuilding the target page's content and detaching the monitor.
h.page.removeChild(root);
assert.equal(h.api.getMountStatus().mounted,false);
assert.equal(h.api.mountNow(),true);
root=h.document.getElementById('tvx-ai-live-monitor-v101');
assert.equal(root.parentNode,h.page,'monitor should remount after host DOM replacement');

// Simulate navigation replacing the entire host section with a new DOM node.
const oldPage=h.page;
h.body.removeChild(oldPage);
const freshPage=makeNode('section','page-ai-design-new','AI-Assisted Engineering Design & Construction Preparation System');
h.body.appendChild(freshPage); h.page=freshPage;
assert.equal(h.api.mountNow(),true);
const movedOrNew=h.document.getElementById('tvx-ai-live-monitor-v101');
assert.equal(movedOrNew.parentNode,freshPage,'monitor should be mounted in the replacement target');
assert.equal(h.api.getMountStatus().mounted,true);
console.log('PASS v101.2 mount integration: alternate target ID, detached-root recovery and full host-section replacement.');
