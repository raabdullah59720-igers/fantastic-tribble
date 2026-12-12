'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const path=require('node:path');
const rootDir=path.resolve(__dirname,'..');
const runtimeSource=fs.readFileSync(path.join(rootDir,'advanced-workbench.js'),'utf8').split('/* TERRAVEX V83 Engineering / PWA integration follows. */')[0];
const tessSource=fs.readFileSync(path.join(rootDir,'footprint-render-geometry-v130.js'),'utf8');

function createHarness(webglAvailable,label,displayHz=60){
  let now=0,rafId=0,rafQueue=new Map(),cancelledRaf=new Set(),drawArrays=0,bufferUploads=0,clearRects=0;
  const constants={VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,COMPILE_STATUS:35713,LINK_STATUS:35714,ARRAY_BUFFER:34962,STATIC_DRAW:35044,DEPTH_TEST:2929,LEQUAL:515,BLEND:3042,SRC_ALPHA:770,ONE_MINUS_SRC_ALPHA:771,COLOR_BUFFER_BIT:16384,DEPTH_BUFFER_BIT:256,FLOAT:5126,TRIANGLES:4,LINES:1};
  let attrib=0;
  const gl=new Proxy({}, {get(t,k){if(k in constants)return constants[k];if(k==='getShaderParameter'||k==='getProgramParameter')return ()=>true;if(k==='getAttribLocation')return ()=>attrib++;if(k==='getUniformLocation')return (_,name)=>({name});if(k==='drawArrays')return ()=>drawArrays++;if(k==='bufferData')return ()=>bufferUploads++;if(k==='createShader'||k==='createProgram'||k==='createBuffer')return ()=>({});if(k==='getShaderInfoLog'||k==='getProgramInfoLog')return ()=>'';return ()=>{};}});
  const gradient={addColorStop(){}};
  const ctx2d=new Proxy({}, {get(t,k){if(k==='createLinearGradient')return ()=>gradient;if(k==='clearRect')return ()=>clearRects++;return ()=>{};},set(t,k,v){t[k]=v;return true;}});
  class MockCanvas{
    constructor(){this.width=300;this.height=150;this.dataset={};this.style={};this.listeners={};this.parentNode=null;this.isConnected=false;this.className='';this.tabIndex=-1;}
    getContext(type,options){if((type==='webgl'||type==='experimental-webgl')&&webglAvailable){this.contextOptions=options;return gl;}if(type==='2d')return ctx2d;return null;}
    setAttribute(){} addEventListener(n,f){this.listeners[n]=f;} setPointerCapture(){}
    getBoundingClientRect(){return {width:700,height:400,top:0,left:0,right:700,bottom:400};}
  }
  class MockNode{
    constructor(){this.dataset={};this.style={};this.listeners={};this.hidden=false;this.isConnected=true;this.clientWidth=700;this.clientHeight=400;this.children=[];this.textContent='';this.parentNode=null;}
    getBoundingClientRect(){return {width:700,height:400,top:0,left:0,right:700,bottom:400};}
    removeAttribute(){} setAttribute(){} addEventListener(n,f){this.listeners[n]=f;}
    replaceChildren(...nodes){for(const n of this.children){n.parentNode=null;n.isConnected=false;}this.children=[];for(const n of nodes)this.appendChild(n);}
    appendChild(n){n.parentNode=this;n.isConnected=true;this.children.push(n);return n;}
  }
  const stage=new MockNode();
  const elements={engThreeModelStage:stage,engMassCanvas:{hidden:true},engThreeModelStatus:{textContent:''},tvxLive3dEngineBadge:{textContent:''},tvxLive3dModeBadge:{textContent:''},tvxLive3dFloors:{textContent:''},tvxLive3dHeight:{textContent:''},tvxLive3dGfa:{textContent:''},tvxLive3dModelName:{textContent:''},tvxCategoryDesignSyncStatus:{textContent:'WAITING',dataset:{}},tvxCategoryDesignSyncDetails:new MockNode()};
  const document={hidden:false,getElementById:id=>elements[id]||null,createElement:tag=>tag==='canvas'?new MockCanvas():new MockNode(),addEventListener(){}};
  const windowListeners={};const window={devicePixelRatio:2,performance:{now:()=>now},addEventListener(name,fn){(windowListeners[name]||(windowListeners[name]=[])).push(fn);},dispatchEvent(event){(windowListeners[event.type]||[]).forEach(fn=>fn(event));}};
  const raf=cb=>{const id=++rafId;cancelledRaf.delete(id);rafQueue.set(id,cb);return id;};
  const cancel=id=>{rafQueue.delete(id);cancelledRaf.add(id);};
  function tick(t){now=t;const work=[...rafQueue.entries()];rafQueue.clear();for(const [id,cb] of work)if(!cancelledRaf.has(id))cb(t);cancelledRaf.clear();}
  const context={window,document,console,Math,Date,Number,String,Array,Object,Float32Array,Set,Map,JSON,Error,TypeError,Promise,CustomEvent:function(name,opts){this.type=name;this.detail=opts&&opts.detail;},Event:function(name){this.type=name;},ResizeObserver:undefined,IntersectionObserver:undefined,requestAnimationFrame:raf,cancelAnimationFrame:cancel,performance:window.performance};
  vm.runInNewContext(tessSource,context,{timeout:5000,filename:'footprint-render-geometry-v130.js'});
  vm.runInNewContext(runtimeSource,context,{timeout:10000,filename:'advanced-workbench.js'});
  const runtime=window.TERRAVEX_LIVE_3D_MONITOR;assert.ok(runtime,'monitor API initialized');
  const result={sitePoints:[[0,0],[42,0],[42,30],[0,30]],coverage:58,floors:8,height:26.4,floorHeight:3.3,gfa:5846,buildingUse:'residential',shape:'rectangle',dimA:42,dimB:30,plotArea:1260,perimeter:144};
  const design={id:'performance-test',name:'PERFORMANCE TEST BUILDING',components:[]};
  assert.equal(runtime.render(result,design),true,'monitor accepts source geometry');
  tick(16.67);
  const initial=runtime.getStatus();
  assert.equal(initial.rendered,true);assert.equal(initial.engine,webglAvailable?'native-webgl':'2.5d-fallback');
  assert.ok(initial.canvasWidth<=Math.round(initial.stageWidth*1.25)+1,'DPR is bounded to a standard GPU pixel ratio');
  assert.equal(initial.renderTargetHz,60);
  assert.ok(initial.performance.drawCalls>=1,'first scene frame was drawn');

  // Repeated visual refreshes are coalesced to one animation frame.
  const beforeCoalesce=runtime.getStatus().performance.drawCalls;
  for(let i=0;i<20;i++)runtime.reset();
  assert.equal(rafQueue.size,1,'20 redraw requests schedule one RAF callback');
  tick(33.34);
  assert.equal(runtime.getStatus().performance.drawCalls,beforeCoalesce+1,'coalesced redraw draws once');

  // Reapplying unchanged current view reuses static mesh/line GPU buffers.
  const beforeUploads=bufferUploads;
  for(let i=0;i<12;i++)runtime.performSelectionAction('clear');
  assert.equal(bufferUploads,beforeUploads,'unchanged view does not re-upload static GPU buffers');
  tick(50.01);

  // An input-overlay change updates the line buffer without re-uploading the mesh.
  const statusBeforeOverlay=runtime.getStatus();
  const beforeOverlayUploads=bufferUploads;
  const segment=[1,1,0,.2,.8,.95,1, 3,1,0,.2,.8,.95,1];
  const overlayResult=runtime.setFieldDesignOverlay({version:'v149',inputFingerprint:'test-1',allFieldCount:1,enteredFieldCount:1,spatialPlotting:{features:[{}],blocked:[]}},segment);
  if(webglAvailable)assert.equal(bufferUploads,beforeOverlayUploads+1,'WebGL overlay refresh uploads only the changed line buffer');
  else assert.equal(bufferUploads,beforeOverlayUploads,'2.5D fallback performs no GPU buffer uploads');
  assert.equal(runtime.getStatus().fieldSpatialMarkerSegments,1);
  tick(66.68);

  // A changed selected composition must invalidate the compact geometry signature.
  const revisionBefore=runtime.getStatus().renderCount;
  const revisedDesign={id:'performance-test',name:'PERFORMANCE TEST BUILDING',components:[{id:'stair-01',name:'Dog-Legged Staircase',group:'staircase',category:'staircase'}]};
  assert.equal(runtime.render(result,revisedDesign),true);
  tick(75.01);
  assert.equal(runtime.getStatus().renderCount,revisionBefore+1,'changed selected design rebuilds geometry once');
  assert.equal(runtime.render(result,revisedDesign),true);
  tick(91.68);
  assert.equal(runtime.getStatus().renderCount,revisionBefore+1,'unchanged compact geometry signature reuses current model');

  // Auto-rotation owns the next RAF presentation. Multiple UI invalidations
  // in that interval must collapse into the same paint, not create a second one.
  runtime.setAutoRotate(true);runtime.resume();tick(83.35);
  const beforeCoalesced=runtime.getStatus().performance.drawCalls;
  runtime.reset();runtime.setMode('wire');runtime.requestResize();
  tick(83.35+17);
  const coalescedDelta=runtime.getStatus().performance.drawCalls-beforeCoalesced;
  assert.equal(coalescedDelta,1,'interaction and resize invalidations share the next animation frame');
  const beforeAnimation=runtime.getStatus().performance.drawCalls;
  const displayTicks=Math.round(displayHz),drawDelta=[];
  let drawPrior=runtime.getStatus().performance.drawCalls;
  for(let i=1;i<=displayTicks;i++){tick(83.35+i*(1000/displayHz));const dc=runtime.getStatus().performance.drawCalls;drawDelta.push(dc-drawPrior);drawPrior=dc;}
  const animated=runtime.getStatus();
  const renderedFrames=animated.performance.drawCalls-beforeAnimation;
  assert.ok(renderedFrames>=59&&renderedFrames<=61,'display '+displayHz+'Hz produces '+renderedFrames+' rendered frames; deltas='+JSON.stringify(drawDelta.slice(0,20)));
  assert.ok(animated.performance.estimatedFps>=55&&animated.performance.estimatedFps<=65,'reported cadence is near 60 FPS: '+animated.performance.estimatedFps);
  // Stopping auto-rotation must flush one pending UI invalidation exactly once.
  const beforeStopFlush=runtime.getStatus().performance.drawCalls;
  runtime.reset();runtime.setAutoRotate(false);
  assert.equal(rafQueue.size,1,'stopping with a dirty scene schedules one final paint');
  tick(83.35+(displayTicks+1)*(1000/displayHz));
  assert.equal(runtime.getStatus().performance.drawCalls,beforeStopFlush+1,'pending user change is painted once after stop');
  runtime.pause();assert.equal(rafQueue.size,0,'pause cancels continuous animation');
  // A long main-thread stall must not trigger a burst of catch-up frames.
  const lastDisplayTick=83.35+displayTicks*(1000/displayHz);
  runtime.setAutoRotate(true);runtime.resume();tick(lastDisplayTick+8.33);
  const beforeLongGap=runtime.getStatus().performance.drawCalls;
  tick(lastDisplayTick+108.33);
  assert.equal(runtime.getStatus().performance.drawCalls,beforeLongGap+1,'a long frame stall produces one recovery draw, not a backlog burst');
  const afterGap=runtime.getStatus().performance.drawCalls;
  tick(lastDisplayTick+116.66);
  assert.equal(runtime.getStatus().performance.drawCalls,afterGap,'recovery cadence waits for the next 60 Hz interval');
  tick(lastDisplayTick+124.99);
  assert.equal(runtime.getStatus().performance.drawCalls,afterGap+1,'normal 60 Hz cadence resumes after a stall');
  runtime.pause();assert.equal(rafQueue.size,0,'pause cancels recovery animation too');

  // 01B category changes are latest-wins and produce exactly one geometry rebuild per frame.
  window.TERRAVEX_ENGINEERING_STUDIO={getLatest:()=>result};
  const beforeCategorySync=runtime.getStatus().renderCount;
  for(let i=0;i<8;i++)window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:'composition-'+i,name:'LATEST CATEGORY COMPOSITION',components:[{id:'cat-'+i,name:'Window type '+i,group:'window',category:'Window Design Types'}],previewOnly:true}}));
  assert.equal(rafQueue.size,1,'multiple 01B category events coalesce into one pending RAF');
  tick(lastDisplayTick+140);
  assert.equal(runtime.getStatus().renderCount,beforeCategorySync+1,'only the latest 01B category state rebuilds geometry');
  assert.match(elements.tvxLive3dModelName.textContent,/LATEST CATEGORY COMPOSITION|Window type 7/,'latest selected category reaches the 03 monitor');
  assert.match(elements.tvxCategoryDesignSyncStatus.textContent,/01B → 03 SYNCED/,'03 monitor reports successful category synchronization');

  // v167: event components must override a stale committed global record, and all selected records
  // must be present in the 03 model manifest (not just the first three HUD labels).
  window.TERRAVEX_ACTIVE_CATALOG_DESIGN={id:'stale-committed',name:'STALE RECORD',components:[{id:'stale-1',name:'Stale prior component',group:'window'}]};
  const catalogSource=fs.readFileSync(path.join(rootDir,'advanced-workbench.js'),'utf8');
  const catalogStart=catalogSource.indexOf(' const RAW_CATALOG={')+' const RAW_CATALOG='.length;
  let catalogDepth=0,catalogQuote=null,catalogEscape=false,catalogEnd=-1;
  for(let ci=catalogStart;ci<catalogSource.length;ci++){const ch=catalogSource[ci];if(catalogQuote){if(catalogEscape)catalogEscape=false;else if(ch==='\\')catalogEscape=true;else if(ch===catalogQuote)catalogQuote=null;}else{if(ch==='\"'||ch==='\''||ch==='`')catalogQuote=ch;else if(ch==='{')catalogDepth++;else if(ch==='}'&&--catalogDepth===0){catalogEnd=ci+1;break;}}}
  const rawCatalog=JSON.parse(catalogSource.slice(catalogStart,catalogEnd));
  const pileCatalog=require(path.join(rootDir,'pile-foundation-catalog-v107.js'));
  const firstByFamily=new Map();for(const rec of rawCatalog.records.filter(r=>r.group==='future-structural'))if(!firstByFamily.has(rec.generatorFamily))firstByFamily.set(rec.generatorFamily,rec);
  const v167Components=[
    ...rawCatalog.records.filter(r=>r.group==='architecture'),
    ...rawCatalog.records.filter(r=>r.group==='building').slice(0,1),
    ...rawCatalog.records.filter(r=>r.group==='window').slice(0,1),
    ...rawCatalog.records.filter(r=>r.group==='staircase').slice(0,1),
    ...Array.from(firstByFamily.values()),
    ...pileCatalog.records
  ];
  window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:'v167-live-selection',name:'V167 LIVE SELECTION',group:'composition',category:'Multi-category',components:v167Components,previewOnly:true}}));
  tick(lastDisplayTick+150);
  const v167View=runtime.getViewGeometry();
  assert.deepEqual(Array.from(v167View.catalogComponents, c=>c.id),v167Components.map(c=>c.id),'03 model preserves every selected 01B component in source order');
  assert.equal(v167View.componentVisualManifest.length,v167Components.length,'03 provides one per-component visual/source manifest entry');
  assert.ok(v167View.componentKinds.includes('foundation'),'future foundation family maps to foundation overlays');
  assert.ok(v167View.componentKinds.includes('column'),'future column family maps to column overlays');
  assert.ok(v167View.componentKinds.includes('beam'),'future beam family maps to beam overlays');
  assert.ok(v167View.componentKinds.includes('slab'),'future slab family maps to slab overlays');
  assert.ok(v167View.componentKinds.includes('roof'),'future roof family maps to roof overlays');
  assert.ok(v167View.componentKinds.includes('retaining'),'future retaining-wall family maps to retaining overlays');
  assert.ok(v167View.componentKinds.includes('stair'),'staircase family maps to stair overlays');
  assert.equal(runtime.getStatus().windowName,v167Components.find(c=>c.group==='window').name,'specific Window Design Types selection takes precedence over generic architecture Window Design category marker');
  assert.ok(v167View.componentKinds.includes('pile-annotation'),'pile load-transfer options are represented as annotations, not geometry');
  assert.ok(v167View.componentKinds.includes('pile-hold'),'unsupported pile arrangements are explicitly held');
  assert.match(v167View.componentVisualManifest.find(x=>x.categoryId==='pile-load-transfer').renderStatus,/ANNOTATION ONLY/,'load-transfer metadata is not falsely drawn as pile geometry');
  assert.match(v167View.componentVisualManifest.find(x=>x.id.includes('battered-raker')).renderStatus,/HOLD/,'unsupported battered pile layout is marked HOLD');
  assert.ok(v167View.componentKinds.includes('facade'),'selected exterior wall design creates facade overlay kind');
  assert.ok(v167View.componentKinds.includes('green'),'selected green-building design creates green overlay kind');
  assert.ok(v167View.componentKinds.includes('pool'),'selected pool design creates pool overlay kind');
  assert.equal(runtime.getStatus().selectedDesignComponentCount,v167Components.length,'03 active record matches current selector event, not stale global record');
  assert.equal(elements.tvxCategoryDesignSyncStatus.dataset.syncState,'synced','identity gate reports synced only after selection fingerprint matches');
  assert.equal(elements.tvxCategoryDesignSyncDetails.children.length,v167Components.length+1,'HUD lists every selected component instead of truncating after three');
  assert.match(elements.tvxCategoryDesignSyncDetails.children[1].children[1].textContent,/SOURCE DIMENSIONS NOT PROVIDED/,'source-only catalog limits remain visible on the monitor');

  // Same short hash and same IDs are insufficient: full normalized content must also match.
  const originalGetViewGeometry=runtime.getViewGeometry;
  runtime.getViewGeometry=function(){const forged=originalGetViewGeometry();if(forged&&forged.catalogComponents&&forged.catalogComponents[0])forged.catalogComponents[0].name+=' · TAMPERED';return forged;};
  window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:'v167-full-catalog',name:'V167 FULL CATALOG',group:'composition',category:'Multi-category',components:v167Components,previewOnly:true}}));
  tick(lastDisplayTick+155);
  assert.equal(elements.tvxCategoryDesignSyncStatus.dataset.syncState,'blocked','full snapshot mismatch blocks a false SYNCED state');
  runtime.getViewGeometry=originalGetViewGeometry;
  window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:'v167-full-catalog',name:'V167 FULL CATALOG',group:'composition',category:'Multi-category',components:v167Components,previewOnly:true}}));
  tick(lastDisplayTick+157);
  assert.equal(elements.tvxCategoryDesignSyncStatus.dataset.syncState,'synced','restored exact source snapshot can synchronize again');

  // Clearing the category basket restores base Section 01 massing rather than leaving a stale overlay.
  const beforeClear=runtime.getStatus().renderCount;
  window.TERRAVEX_ACTIVE_CATALOG_DESIGN=null;
  window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{clearPreview:true}}));
  tick(lastDisplayTick+160);
  assert.equal(runtime.getStatus().renderCount,beforeClear+1,'clear preview rebuilds the base model exactly once');
  assert.equal(runtime.getStatus().selectedDesignComponentCount,0,'base massing contains no stale category components');
  assert.match(elements.tvxLive3dModelName.textContent,/SECTION 01 BASE MASSING/,'clearing 01B restores the Section 01 base massing');
  return {label,displayRefreshHz:displayHz,engine:initial.engine,dpr:initial.pixelRatio,coalescedDraws:1,categorySync:'latest-wins · one rebuild per frame',categoryClear:'base Section 01 restored',staticBufferUploadsAvoided:true,overlayUploadCount:bufferUploads-beforeOverlayUploads,renderedFramesPerSecond:renderedFrames,estimatedFps:animated.performance.estimatedFps,stallRecovery:'single draw, no catch-up burst',drawArrays,bufferUploads,clearRects};
}

const results=[createHarness(true,'NATIVE WEBGL · 60HZ DISPLAY',60),createHarness(true,'NATIVE WEBGL · 75HZ DISPLAY',75),createHarness(true,'NATIVE WEBGL · 120HZ DISPLAY',120),createHarness(false,'2.5D FALLBACK · 60HZ DISPLAY',60)];
console.log(JSON.stringify({ok:true,profile:'TERRAVEX LIVE 3D + 01B CATEGORY SYNC v167 · FULL CATALOG / PILE LIMITS COVERAGE',renderTargetHz:60,results},null,2));
