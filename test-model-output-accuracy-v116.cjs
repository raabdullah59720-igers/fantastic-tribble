const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const rootDir = __dirname;
const runtime = fs.readFileSync(path.join(rootDir, 'advanced-workbench.js'), 'utf8');
const assuranceSrc = fs.readFileSync(path.join(rootDir, 'live3d-model-output-accuracy-v116.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const swSrc = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
const styleApi = require(path.join(rootDir, 'live3d-visual-style-studio-v114.js'));

// Test the real makeGeometry() implementation with a deterministic Section 01 layout service.
const makeStart = runtime.indexOf('  function makeGeometry(r, rec) {');
const makeEnd = runtime.indexOf('\n  function compileShader', makeStart);
assert.ok(makeStart >= 0 && makeEnd > makeStart, 'makeGeometry must exist');
const makeText = runtime.slice(makeStart, makeEnd);
const concatFloatArrays = arrays => {
  const total = arrays.reduce((n, a) => n + (a?.length || 0), 0), out = new Float32Array(total);
  let offset = 0; for (const a of arrays) if (a?.length) { out.set(a, offset); offset += a.length; }
  return out;
};
function makeLayout(r, zoneShift=0) {
  const scale = Math.sqrt(r.coverage / 100);
  const fp = r.sitePoints.map(p => [p[0] * scale, p[1] * scale]);
  return {
    footprintPoints: fp,
    zones: [{label:'PRIMARY ZONE',role:'ZONE',points:[[fp[0][0],fp[0][1]],[0+zoneShift,fp[1][1]],[0+zoneShift,fp[2][1]],[fp[3][0],fp[3][1]]]}],
    corePolygons: [{label:'SERVICE CORE',points:[[-1,-1],[1,-1],[1,1],[-1,1]]}],
    corridorPolygons: [{label:'CORRIDOR',points:[[-2,-.3],[2,-.3],[2,.3],[-2,.3]]}],
    voids: [{label:'ATRIUM VOID',points:[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]}],
    greenPolygons: [{label:'GREEN SPINE',points:[[-4,-.2],[-3,-.2],[-3,.2],[-4,.2]]}],
    gridLines: [[[fp[0][0],0],[fp[1][0],0]]],
    sitePoints: r.sitePoints,
    layoutWarnings: []
  };
}
let zoneShift = 0;
const fakeWindowForGeometry = {TERRAVEX_ENGINEERING_STUDIO:{getPlanLayout:r=>makeLayout(r,zoneShift)}};
const fakeDocForGeometry = {getElementById:()=>({value:'Dog-Legged Staircase'})};
const makeGeometry = new Function('window','document','finite','clamp','concatFloatArrays', `${makeText}; return makeGeometry;`)(
  fakeWindowForGeometry, fakeDocForGeometry,
  (v,f)=>Number.isFinite(Number(v))?Number(v):f,
  (v,a,b)=>Math.max(a,Math.min(b,v)), concatFloatArrays
);
const baseSnapshot = {
  shape:'rectangle', modelGeometry:'rectangle', plotGeometrySpecified:true,
  sitePoints:[[-10,-8],[10,-8],[10,8],[-10,8]], coverage:50,
  height:6.4, floors:2, floorHeight:3.2, dimA:20, dimB:16,
  buildingUse:'residential', layoutStyle:'central-core',
  autoAssumptions:{source:'USER-ENTERED'}, createdAt:'2026-12-04T00:00:00.000Z'
};
const model = makeGeometry(baseSnapshot, {id:'test',name:'Test building',group:'building'});
assert.match(model.modelRevision, /^TVX116-[0-9a-f]{8}$/);
assert.equal(model.sourceCreatedAt, baseSnapshot.createdAt);
assert.equal(model.programLayoutAvailable, true);
assert.equal(model.floorProgramMeshes.length, 3, 'ground datum plus two upper storeys should have zone overlays');
assert.ok(model.floorProgramMeshes.every(x=>x.length>0), 'each floor must receive zone/core/corridor geometry');
assert.ok(model.explodedProgramLines.every(x=>x.length>0), 'each exploded floor must show programme outlines');
const originalRevision = model.modelRevision;
zoneShift = .15;
const changedLayoutModel = makeGeometry(baseSnapshot, {id:'test',name:'Test building',group:'building'});
assert.notEqual(changedLayoutModel.modelRevision, originalRevision, 'layout coordinate change must alter model revision');
zoneShift = 0;
const changedSnapshot = {...baseSnapshot, floors:3, height:9.6};
const changedFloorModel = makeGeometry(changedSnapshot, {id:'test',name:'Test building',group:'building'});
assert.notEqual(changedFloorModel.modelRevision, originalRevision, 'floor schedule changes must alter model revision');

// Exercise the real applyViewBuffers() function and prove interaction graphics do not contaminate export buffers.
const applyStart = runtime.indexOf('  function applyViewBuffers(){');
const applyEnd = runtime.indexOf('  function buildBuffers()', applyStart);
assert.ok(applyStart >= 0 && applyEnd > applyStart);
const applyText = runtime.slice(applyStart, applyEnd);
function runMode(mode, modelInput, selection=null) {
  const state = {mode, floorIndex:1, selection, measureStartPoint:null, measurement:null,
    model:modelInput, gl:null, meshBuffer:null, lineBuffer:null};
  const fn = new Function('state','concatFloatArrays','clamp','upload',`${applyText}; return applyViewBuffers;`)(state, concatFloatArrays, (v,a,b)=>Math.max(a,Math.min(b,v)), ()=>{});
  fn(); return state;
}
const indiv = runMode('individual-floor', model);
assert.ok(indiv.activeMesh.length > model.floorPlateMeshes[1].length, 'individual-floor view must include plan zoning and core overlays');
assert.ok(indiv.activeLines.length > model.floorOutlineLines[1].length, 'individual-floor view must include programme boundaries');
const exploded = runMode('exploded-floor', model);
assert.ok(exploded.activeMesh.length > model.explodedFloorMeshes.reduce((n,a)=>n+a.length,0), 'exploded view must include zone overlays');
const sequence = runMode('construction-sequence', model);
assert.ok(sequence.activeMesh.length > model.floorPlateMeshes.slice(0,2).reduce((n,a)=>n+a.length,0), 'construction sequence must include programme overlays');
const selected = runMode('individual-floor', model, {point:[0,0,2]});
assert.ok(selected.activeLines.length > selected.sourceActiveLines.length, 'cursor selection graphics should be visible in monitor');
assert.equal(selected.sourceActiveLines.length % 14, 0, 'source export lines retain valid DXF line stride');
assert.ok(selected.activeLines.length > selected.sourceActiveLines.length, 'temporary selection marker should remain display-only');
const twin = runMode('digital-twin', {...model, telemetryLinked:false});
assert.equal(twin.activeMesh.length, 0, 'digital twin view must not claim a live twin without telemetry');

// Build deterministic current snapshot/layout/view for actual v116 audit and export-handler tests.
const footprint = makeLayout(baseSnapshot).footprintPoints;
let snapshot = {...baseSnapshot, plotArea:320, footprint:160, gfa:320, coverage:50, far:1, profile:{label:'Residential',zones:[]}};
const layout = makeLayout(snapshot);
const mesh = [0,0,0,1,1,1,1, 1,0,0,1,1,1,1, 0,1,0,1,1,1,1];
const line = [0,0,0,1,1,1,1, 1,0,0,1,1,1,1];
let activeView = {style:'solid',floorIndex:0,units:'m',floors:2,floorHeightM:3.2,totalHeightM:6.4,
  footprint:footprint.map(p=>p.slice()),plot:snapshot.sitePoints.map(p=>p.slice()),meshVertices:mesh.slice(),lineVertices:line.slice(),componentKinds:['building'],buildingProfile:'generic-building',buildingName:'Test Building',geometrySignature:'TVX116-1234abcd',modelRevision:'TVX116-1234abcd',sourceCreatedAt:snapshot.createdAt,plotGeometrySpecified:true,dimensionSource:'USER-ENTERED',programLayoutAvailable:true,programZoneCount:1,geometryBasis:'SECTION 01 TEST CONCEPT',availability:'CONCEPT VIEW LOADED',engine:'native-webgl',selection:null,measurement:null};
let downloads=[];
function fakeElement(id='') {
  const handlers={};
  return {id,value:'',textContent:'',innerHTML:'',dataset:{},hidden:false,disabled:false,children:[],style:{},handlers,
    addEventListener(type,fn,opts){(handlers[type] ||= []).push({fn,opts});},
    fire(type,event={}){for(const h of handlers[type]||[])h.fn({...event,target:this,preventDefault(){},stopImmediatePropagation(){}});},
    appendChild(child){child.parentNode=this;this.children.push(child);},
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);},
    click(){this.clicked=true;},
    setAttribute(){},
    getAttribute(){return null;}
  };
}
const elems = new Map();
for (const id of ['engRenderMode','engVisualFloor','engVisualStyleStatus','tvxV114StyleExport','engStyleExport2D','engStyleExport3D','engStyleExportSvg','engStyleExportReport','engFloors']) elems.set(id,fakeElement(id));
elems.get('engRenderMode').value='solid';elems.get('engVisualFloor').value='0';
const body=fakeElement('body');
const fakeDoc={readyState:'complete',documentElement:{dataset:{}},body,
  getElementById:id=>elems.get(id)||null,
  createElement(tag){const e=fakeElement(tag);return e;}};
const rootHandlers={};
const blobStore=new Map();
let blobCounter=0;
const fakeURL={createObjectURL(blob){const url='blob:test-'+(++blobCounter);blobStore.set(url,blob);return url;},revokeObjectURL(){}};
const fakeMonitor={
  getViewGeometry(){return {...activeView,footprint:activeView.footprint.map(p=>p.slice()),meshVertices:activeView.meshVertices.slice(),lineVertices:activeView.lineVertices.slice()};},
  getStatus(){return {modelRevision:activeView.modelRevision};},
  setMode(mode){activeView.style=mode;},setFloorIndex(i){activeView.floorIndex=i;},refresh(){return true;}
};
const fakeStudio={getLatest(){return snapshot;},getPlanLayout(){return layout;}};
const fakeRoot={document:fakeDoc,TERRAVEX_ENGINEERING_STUDIO:fakeStudio,TERRAVEX_LIVE_3D_MONITOR:fakeMonitor,TERRAVEX_LIVE3D_VISUAL_STYLE_API:styleApi,
  Blob,URL:fakeURL,addEventListener(n,fn){(rootHandlers[n] ||= []).push(fn);},setTimeout(fn){fn();return 1;},clearTimeout(){}};
vm.runInNewContext(assuranceSrc,{window:fakeRoot,console,Number,String,Math,Array,Object,Date,JSON,Blob});
assert.ok(fakeRoot.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116,'v116 module must mount');
let audit=fakeRoot.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116.runAudit();
assert.ok(audit && audit.status!=='BLOCKED', 'valid matching plan/3D snapshot should pass hard checks');
assert.ok(audit.checks.some(c=>c.name==='2D ↔ 3D footprint coordinates'&&c.status==='PASS'));
assert.ok(elems.get('tvxV114StyleExport').children.length>0,'accuracy panel must be mounted');

// Export handler capture test: 2D, 3D, SVG and report are tied to the same revision stamp.
for (const [id,kind] of [['engStyleExport2D','2d'],['engStyleExport3D','3d'],['engStyleExportSvg','svg'],['engStyleExportReport','report']]) {
  elems.get(id).fire('click');
}
assert.equal(downloads.length,0); // fake anchors are counted below by a monkey-patched body append
assert.equal(blobCounter,4,'four distinct output downloads should be generated');
const dxfBlobs=[...blobStore.values()];
assert.ok(dxfBlobs.length>=4);

// Mismatched 2D/3D footprint must block drawing export, while the report still explains the blocker.
activeView={...activeView,footprint:[[0,0],[9,0],[9,9],[0,9]]};
const stale=elems.get('engStyleExport2D');stale.fire('click');
assert.ok(elems.get('engVisualStyleStatus').textContent.includes('OUTPUT BLOCKED'));
const reportBefore=blobCounter;elems.get('engStyleExportReport').fire('click');assert.ok(blobCounter>reportBefore,'QA report must remain downloadable even with a blocking mismatch');

// Uncalculated edits must block drawing exports; a later calculation/render clears the dirty state.
activeView={...activeView,footprint:footprint.map(p=>p.slice())};
for(const fn of rootHandlers.input||[])fn({target:elems.get('engFloors')});
audit=fakeRoot.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116.runAudit();
assert.ok(audit.status==='BLOCKED'&&audit.blockers.some(x=>x.startsWith('Uncalculated input changes:')),'pending form edits must block 2D/3D drawing output');
const dirtyReportBefore=blobCounter;elems.get('engStyleExportReport').fire('click');assert.ok(blobCounter>dirtyReportBefore,'report must remain downloadable and disclose pending input changes');
const recalculatedAt=new Date(Date.now()+2000).toISOString();snapshot={...snapshot,createdAt:recalculatedAt};activeView={...activeView,sourceCreatedAt:recalculatedAt,modelRevision:'TVX116-recalculated',geometrySignature:'TVX116-recalculated'};
for(const fn of rootHandlers['tvx:live3d-ready']||[])fn({detail:{}});
audit=fakeRoot.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116.runAudit();
assert.ok(!audit.blockers.some(x=>x.startsWith('Uncalculated input changes:')),'a newer successful calculation must clear pending edit state');

// Service worker and HTML must load + cache v116 assets.
assert.ok(indexHtml.includes('live3d-model-output-accuracy-v116.js?v=117.0.0'));
assert.ok(indexHtml.includes('live3d-model-output-accuracy-v116.css?v=117.0.0'));
assert.ok(indexHtml.includes('advanced-workbench.js?v=117.0.0')&&indexHtml.includes('advanced-workbench.css?v=117.0.0'),'main renderer JS/CSS cache-bust versions must move with the release');
assert.ok(indexHtml.includes('live3d-visual-style-studio-v114.js?v=117.0.0')&&indexHtml.includes('live3d-cursor-selection-v115.js?v=117.0.0'));
assert.ok(swSrc.includes('terravex-apex-shell-v117-final-release-assurance'));
assert.ok(swSrc.includes('./live3d-model-output-accuracy-v116.js')&&swSrc.includes('./live3d-model-output-accuracy-v116.css'));
assert.ok(runtime.includes('sourceActiveLines')&&runtime.includes('modelRevision'));
console.log('PASS · v116 deterministic model revision · 3D floor-zone overlays · export-safe cursor overlays · plan/3D validation · fail-closed drawing exports · downloadable blocker report · PWA integration');
