const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base = __dirname;
const runtimeSrc = fs.readFileSync(path.join(base, 'advanced-workbench.js'), 'utf8');
const uiSrc = fs.readFileSync(path.join(base, 'live3d-cursor-selection-v115.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(base, 'sw.js'), 'utf8');
const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');

// Runtime contracts and actual mode-buffer branching.
for (const token of [
  'function inverseMatrix4', 'function rayTriangle', 'function fallbackTrianglePick',
  'function selectAt', 'function performSelectionAction', 'pickAt:selectAt',
  "canvas.addEventListener('keydown'", "key==='enter'||key===' '", "key==='escape'", "key==='arrowleft'||key==='arrowright'",
  "mode==='foundation'", "mode==='structural-frame'", "mode==='engineering-analysis'",
  "mode==='mep-coordination'", "mode==='reinforcement-detail'", 'NO VERIFIED 3D SOLVER RESULT LINKED'
]) assert.ok(runtimeSrc.includes(token), `runtime missing ${token}`);
assert.ok(runtimeSrc.includes("state.drag.moved=true") && runtimeSrc.includes("selectAt(e.clientX,e.clientY)"), 'click-to-select must be separate from drag-to-orbit');

const start = runtimeSrc.indexOf('  function inverseMatrix4');
const end = runtimeSrc.indexOf('  function selectAt', start);
assert.ok(start >= 0 && end > start, 'picking helpers must be present');
const helperText = runtimeSrc.slice(start, end);
const helpers = new Function('state','cameraMatrix','sub','cross','dot','normalize3','clamp', `${helperText}; return {inverseMatrix4,transform4,rayTriangle,pointInScreenTriangle,pointSegmentDistance};`) (
  {canvas:{width:400,height:300},model:{radius:10,height:8}},
  () => new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
  (a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},
  (v,a,b)=>Math.max(a,Math.min(b,v))
);
const inv = helpers.inverseMatrix4(new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
assert.deepEqual(Array.from(inv), [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1], 'identity camera matrix should invert to identity');
const rayHit = helpers.rayTriangle([0,0,2],[0,0,-1],[-1,-1,0],[1,-1,0],[0,1,0]);
assert.ok(rayHit && Math.abs(rayHit.t-2)<1e-8 && Math.abs(rayHit.point[2])<1e-8, 'ray must hit triangle at z=0');
assert.equal(helpers.rayTriangle([2,2,2],[0,0,-1],[-1,-1,0],[1,-1,0],[0,1,0]), null, 'ray outside triangle must miss');
assert.equal(helpers.pointInScreenTriangle(1,1,{x:0,y:0},{x:4,y:0},{x:0,y:4}), true);
assert.equal(helpers.pointInScreenTriangle(5,5,{x:0,y:0},{x:4,y:0},{x:0,y:4}), false);
assert.ok(helpers.pointSegmentDistance(5,1,{x:0,y:0},{x:10,y:0}).distance===1);

// Execute the real applyViewBuffers function with isolated test buffers.
const applyStart = runtimeSrc.indexOf('  function applyViewBuffers(){');
const applyEnd = runtimeSrc.indexOf('  function buildBuffers()', applyStart);
assert.ok(applyStart>=0 && applyEnd>applyStart);
const applyText = runtimeSrc.slice(applyStart, applyEnd).trim();
const concat = arrays => { const total=arrays.reduce((n,a)=>n+(a?.length||0),0),out=new Float32Array(total);let at=0;for(const a of arrays||[]){if(a?.length){out.set(a,at);at+=a.length;}}return out;};
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
function runMode(mode, extra={}) {
  const state={mode,floorIndex:0,selection:null,measureStartPoint:null,measurement:null,model:{
    floors:2,radius:10,mesh:new Float32Array(21),lines:new Float32Array(14),
    floorPlateMeshes:[new Float32Array(21),new Float32Array(42),new Float32Array(63)],
    floorOutlineLines:[new Float32Array(14),new Float32Array(28),new Float32Array(42)],
    explodedFloorMeshes:[new Float32Array(21),new Float32Array(42),new Float32Array(63)],
    explodedFloorLines:[new Float32Array(14),new Float32Array(28),new Float32Array(42)],
    referenceGridLines:new Float32Array(28),sectionCutLines:new Float32Array(42),
    foundationMesh:new Float32Array(extra.foundation?42:0),foundationLines:new Float32Array(extra.foundation?28:0),
    structuralMesh:new Float32Array(extra.structural?63:0),structuralLines:new Float32Array(extra.structural?14:0),
    analysisMesh:new Float32Array(0),mepMesh:new Float32Array(0),reinforcementMesh:new Float32Array(0)
  }};
  const fn=new Function('state','concatFloatArrays','clamp','upload',`${applyText}; return applyViewBuffers;`)(state,concat,clamp,()=>{});
  fn();return state;
}
assert.equal(runMode('individual-floor').activeMesh.length,21);
const indiv=runMode('individual-floor');indiv.floorIndex=2;const applyIndiv=new Function('state','concatFloatArrays','clamp','upload',`${applyText}; return applyViewBuffers;`)(indiv,concat,clamp,()=>{});applyIndiv();assert.equal(indiv.activeMesh.length,63);
assert.equal(runMode('exploded-floor').activeMesh.length,126, 'exploded view must concatenate all floor plates');
assert.equal(runMode('construction-sequence').activeMesh.length,21, 'construction sequence starts at datum and selected stage');
assert.equal(runMode('foundation').activeMesh.length,0, 'foundation must be blank when no foundation component is linked');
assert.equal(runMode('foundation',{foundation:true}).activeMesh.length,42, 'foundation view isolates only linked foundation geometry');
assert.equal(runMode('structural-frame').activeMesh.length,0, 'structural frame must not be invented');
assert.equal(runMode('structural-frame',{structural:true}).activeMesh.length,63, 'structural frame view isolates linked structural component geometry');
assert.equal(runMode('engineering-analysis').activeMesh.length,0, 'analysis view must not fabricate stress geometry');
assert.equal(runMode('mep-coordination').activeMesh.length,0, 'MEP view must not fabricate routing');
assert.equal(runMode('reinforcement-detail').activeMesh.length,0, 'reinforcement view must not fabricate rebar');
assert.equal(runMode('structural-grid').activeLines.length,42, 'structural grid adds reference lines to model linework');
assert.equal(runMode('section-cut').activeLines.length,56, 'section indicator adds section guide lines');
const material=runMode('material-facade');assert.equal(material.activeMesh.length,21);assert.notEqual(material.activeMesh,material.model.mesh,'material appearance uses a view copy, not source geometry');
const selectionState=runMode('solid');selectionState.selection={point:[0,0,2]};const applySel=new Function('state','concatFloatArrays','clamp','upload',`${applyText}; return applyViewBuffers;`)(selectionState,concat,clamp,()=>{});applySel();assert.ok(selectionState.activeLines.length>14,'selection marker is rendered as overlay without mutating source lines');

// Browser-mount smoke test for cursor panel controls and runtime actions.
const elements = new Map();
function makeElement(id='') {
  return {id,value:'',textContent:'',innerHTML:'',hidden:false,dataset:{},handlers:{},children:[],disabled:false,isConnected:true,attributes:{},
    addEventListener(type,fn){(this.handlers[type] ||= []).push(fn);},
    fire(type,event={}){for(const fn of this.handlers[type]||[])fn(Object.assign({target:this},event));},
    setAttribute(k,v){this.attributes[k]=v;},
    insertAdjacentElement(_pos,child){child.isConnected=true;this.children.push(child);},
    appendChild(child){this.children.push(child);},remove(){}
  };
}
const viewport=makeElement('tvxLive3dViewport');elements.set(viewport.id,viewport);
const stage=makeElement('engThreeModelStage');elements.set(stage.id,stage);
const styleSelect=makeElement('engRenderMode');styleSelect.value='solid';elements.set(styleSelect.id,styleSelect);
const floorSelect=makeElement('engVisualFloor');floorSelect.value='0';elements.set(floorSelect.id,floorSelect);
const floorLabel=makeElement('engVisualFloorLabel');floorLabel.hidden=true;elements.set(floorLabel.id,floorLabel);
const styleStatus=makeElement('engVisualStyleStatus');elements.set(styleStatus.id,styleStatus);
let panelNode=null;
const fakeDoc={readyState:'complete',getElementById:id=>elements.get(id)||null,createElement(){const node=makeElement();Object.defineProperty(node,'innerHTML',{set(html){this._html=html;for(const match of html.matchAll(/id="([^"]+)"/g)){const child=makeElement(match[1]);elements.set(child.id,child);}},get(){return this._html||'';}});panelNode=node;return node;}};
const rootHandlers={},actions=[];
let selected=null,measureArmed=false,measurement=null;
const fakeMonitor={getSelection:()=>selected,getStatus:()=>({engine:'native-webgl',measureArmed,measurement}),getModeAvailability:()=>'CONCEPT VIEW LOADED',performSelectionAction(action){actions.push(action);if(action==='measure')measureArmed=true;if(action==='clear'){selected=null;measureArmed=false;measurement=null;}return true;}};
const fakeWindow={document:fakeDoc,TERRAVEX_LIVE_3D_MONITOR:fakeMonitor,addEventListener:(n,fn)=>{(rootHandlers[n] ||= []).push(fn);},setTimeout:fn=>{fn();return 1;}};
class FakeMutationObserver{constructor(fn){this.fn=fn;}observe(){}}
vm.runInNewContext(uiSrc,{window:fakeWindow,MutationObserver:FakeMutationObserver,console,Number,String,Math,Array,Object});
assert.ok(panelNode && panelNode.isConnected,'selection/action panel should mount after the 3D viewport');
assert.equal(elements.get('tvxV115Focus').disabled,true);
rootHandlers['tvx:live3d-mode-changed']?.[0]?.({detail:{mode:'individual-floor',floorIndex:1}});
assert.equal(floorLabel.hidden,false,'floor selector label should become visible on floor-specific modes');
rootHandlers['tvx:live3d-mode-changed']?.[0]?.({detail:{mode:'solid'}});
assert.equal(floorLabel.hidden,true,'floor selector label should hide on non-floor modes');
elements.get('tvxV115Measure').fire('click');assert.deepEqual(actions,['measure']);
selected={kind:'3D surface triangle',floorIndex:1,floorLabel:'Level 01',point:[1,2,3],mode:'solid',geometryBasis:'Section 01 concept'};
rootHandlers['tvx:live3d-selection'][0]({detail:{selection:selected}});
assert.equal(elements.get('tvxV115Focus').disabled,false);
assert.ok(elements.get('tvxV115SelectionReadout').innerHTML.includes('X 1.000 m'));
elements.get('tvxV115Focus').fire('click');elements.get('tvxV115Isolate').fire('click');elements.get('tvxV115Clear').fire('click');elements.get('tvxV115Reset').fire('click');
assert.deepEqual(actions,['measure','focus','isolate-floor','clear','reset']);
measurement={distanceM:3.741,basis:'3D distance'};selected={...selected};rootHandlers['tvx:live3d-selection'][0]({detail:{selection:selected}});
assert.ok(elements.get('tvxV115SelectionReadout').innerHTML.includes('3.741 m'));

// PWA and HTML integration checks.
assert.ok(html.includes('live3d-cursor-selection-v115.js?v=117.0.0'));
assert.ok(html.includes('live3d-cursor-selection-v115.css?v=117.0.0'));
assert.ok(swSrc.includes('terravex-apex-shell-v117-final-release-assurance'));
assert.ok(swSrc.includes('./live3d-cursor-selection-v115.js') && swSrc.includes('./live3d-cursor-selection-v115.css'));
assert.ok(runtimeSrc.includes("terravex-apex-shell-v117-final-release-assurance"));
console.log('PASS · v115 runtime contracts · ray picking math · mode-specific geometry buffers · selection actions · UI mount · PWA integration');
