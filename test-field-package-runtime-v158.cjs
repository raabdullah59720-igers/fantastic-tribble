const fs=require('fs'),vm=require('vm'),path=require('path');
const root=process.env.TVX_ROOT||process.cwd();
const docListeners={}; let lastBlob=null; const winListeners={};
function ctx2d(){const grad={addColorStop(){}};const base={createLinearGradient(){return grad;},measureText(t){return {width:String(t).length*7};},getImageData(){return {data:new Uint8ClampedArray(4)}}};return new Proxy(base,{get(t,k){return k in t?t[k]:function(){};},set(t,k,v){t[k]=v;return true;}});}
class NodeMock{constructor(id=''){this.id=id;this.value='';this.textContent='';this.innerHTML='';this.hidden=false;this.checked=false;this.disabled=false;this.style={setProperty(){},removeProperty(){}};this.dataset={};this.children=[];this.listeners={};this.clientWidth=900;this.clientHeight=600;this.width=0;this.height=0;this.type='text';this.parentNode=null;this.isConnected=true;this.classList={add(){},remove(){},toggle(){return false;},contains(){return false;}};this.attributes={};}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}removeEventListener(){}
 dispatchEvent(e){e.target=this;(this.listeners[e.type]||[]).forEach(fn=>{try{fn(e)}catch(err){console.error('node listener',this.id,e.type,err)}});return true;}
 setAttribute(k,v){this.attributes[k]=v;}removeAttribute(k){delete this.attributes[k];}appendChild(c){c.parentNode=this;c.isConnected=true;this.children.push(c);return c;}removeChild(c){this.children=this.children.filter(x=>x!==c);c.parentNode=null;c.isConnected=false;return c;}replaceChildren(...c){this.children=[];c.forEach(x=>this.appendChild(x));}remove(){if(this.parentNode)this.parentNode.removeChild(this);}getBoundingClientRect(){return {left:0,top:0,width:900,height:600,right:900,bottom:600};}getContext(t){return t==='2d'?ctx2d():null;}closest(){return null;}matches(){return false;}querySelector(){return null;}querySelectorAll(){return [];}scrollIntoView(){}focus(){}click(){}setPointerCapture(){}get firstElementChild(){return this.children[0]||null;}get parentElement(){return this.parentNode||this;}}
const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,new NodeMock(id));return nodes.get(id);};
const document={baseURI:'https://local.invalid/index.html',documentElement:new NodeMock('html'),body:new NodeMock('body'),readyState:'loading',hidden:false,addEventListener(k,fn){(docListeners[k]??=[]).push(fn);},removeEventListener(){},dispatchEvent(e){(docListeners[e.type]||[]).forEach(fn=>fn(e));return true;},getElementById(id){return node(id);},querySelector(){return null;},querySelectorAll(){return [];},createElement(tag){return new NodeMock(tag);}};
const NativeURL=URL; function URLMock(...args){ return new NativeURL(...args); } URLMock.createObjectURL=function(blob){lastBlob=blob;return 'blob:tvx143-output';}; URLMock.revokeObjectURL=function(){};
const window={document,devicePixelRatio:1,innerWidth:1200,innerHeight:900,location:{href:'https://local.invalid/index.html'},addEventListener(k,fn){(winListeners[k]??=[]).push(fn);},removeEventListener(){},dispatchEvent(e){(winListeners[e.type]||[]).forEach(fn=>fn(e));return true;},setTimeout,clearTimeout,TERRAVEX_ACTIVE_CATALOG_DESIGN:null,navigator:{standalone:false},matchMedia(){return {matches:false};}};
const sandbox={window,document,console,esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),Date,Math,Number,String,Object,Array,Set,Map,JSON,RegExp,Float32Array,Uint8Array,Uint8ClampedArray,ArrayBuffer,TextEncoder,TextDecoder,Blob,URL:URLMock,URLSearchParams,CustomEvent:function(t,i){this.type=t;this.detail=i?.detail;},Event:function(t){this.type=t;},performance:{now:(()=>{let n=100;return()=>++n;})()},navigator:{userAgent:'test'},setTimeout,clearTimeout,requestAnimationFrame(fn){return setTimeout(()=>fn(Date.now()),1);},cancelAnimationFrame:clearTimeout,ResizeObserver:class{observe(){}disconnect(){}},MutationObserver:class{observe(){}disconnect(){}}};
const ctx=vm.createContext(sandbox);
for(const f of ['footprint-geometry-library-v128.js','footprint-render-geometry-v130.js','advanced-workbench.js','live3d-interior-room-geometry-v129.js','footprint-live3d-selection-bridge-v131.js','footprint-live3d-shape-visual-repair-v132.js','footprint-design-studio-v134.js','building-floor-coordination-v111.js','architecture-form-studio.js']){
 const full=path.join(root,f); if(fs.existsSync(full))vm.runInContext(fs.readFileSync(full,'utf8'),ctx,{filename:f});
}
const defaults={engFloors:'10',engUse:'commercial',engGeometry:'rectangle',engShape:'rectangle',engLayoutStyle:'auto',engDimA:'52',engDimB:'29',engFloorHeight:'3.6',engCoverage:'35',engFarLimit:'',engCoverageLimit:'',engHeightLimit:'',engGlazingRatio:'28',engWaste:'7',engLengthUnit:'m',engAreaUnit:'m2',engLatitude:'',engLongitude:'',engProjectTitle:'V143 Field Package QA',engRenderMode:'glass',tvxManualDimA:'52',tvxManualDimB:'29',tvxManualFloorHeight:'3.6',tvxManualCoverage:'35'};for(const[k,v]of Object.entries(defaults))node(k).value=String(v);
node('tvxManualDimensionsEnabled').checked=true;
node('engThreeModelStage').hidden=true; node('engMassCanvas').parentNode=node('engThreeModelStage');
const studio=window.TERRAVEX_ENGINEERING_STUDIO;
if(!studio)throw new Error('Engineering Studio API missing');
const model=studio.calculate();if(!model)throw new Error('Manual input calculation failed');
// Load monitor style, output accuracy and v148 output-fidelity extensions.
for(const f of ['live3d-visual-style-studio-v114.js','live3d-model-output-accuracy-v116.js','live3d-output-fidelity-v148.js']){ const full=path.join(root,f); if(fs.existsSync(full))vm.runInContext(fs.readFileSync(full,'utf8'),ctx,{filename:f}); }
// Load v158 field-sheet engine and existing v149 input bridge before the output center.
for(const f of ['engineering-field-construction-sheets-v158.js','field-design-input-bridge-v149.js']){ const full=path.join(root,f); vm.runInContext(fs.readFileSync(full,'utf8'),ctx,{filename:f}); }
// Load v158 output center after all monitor/source APIs are ready.
vm.runInContext(fs.readFileSync(path.join(root,'engineering-output-command-center-v143.js'),'utf8'),ctx,{filename:'engineering-output-command-center-v143.js'});
for(const fn of (docListeners.DOMContentLoaded||[]))fn();
(async()=>{
 const api=window.TERRAVEX_ENGINEERING_OUTPUT_V143;if(!api)throw new Error('v143 output API missing');
 const fidelity=window.TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148;if(!fidelity)throw new Error('v148 fidelity API missing');
 const live=window.TERRAVEX_LIVE_3D_MONITOR; const before=live?.getViewGeometry?.(); if(!before)throw new Error('Live 3D view geometry missing');
 const probeModel=studio.calculate(); live.render(probeModel,window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null); const after=live.getViewGeometry();
 if(after.sourceCreatedAt!==probeModel.createdAt)throw new Error('Same-geometry recalculation did not refresh provenance: '+after.sourceCreatedAt+' != '+probeModel.createdAt);
 const preCapture=fidelity.captureCurrent(probeModel); if(!preCapture.drawingEligible)throw new Error('Monitor capture ineligible: '+JSON.stringify(preCapture.blockers));
 const styleApi=window.TERRAVEX_LIVE3D_VISUAL_STYLE_API; const styleIds=['glass',...styleApi.styles.map(x=>x.id)]; const styleResults=[];
 for(const styleId of styleIds){ node('engRenderMode').value=styleId; live.setMode(styleId); const v=live.getViewGeometry(); if(v.style!==styleId)throw new Error('Visual style did not switch: '+styleId); const c=fidelity.captureCurrent(studio.getLatest());
   if(c.drawingEligible){ const dxf=fidelity.make3dDxf(c); const faceCount=(dxf.match(/^0\n3DFACE\n/gm)||[]).length, lineCount=(dxf.match(/^0\nLINE\n/gm)||[]).length; if(faceCount!==c.geometryCounts.triangles||lineCount!==c.geometryCounts.lineSegments)throw new Error('Style output geometry mismatch: '+styleId); styleResults.push({style:styleId,status:'EXPORTABLE',faces:faceCount,lines:lineCount}); }
   else { const noGeometry=!(v.meshVertices?.length||v.displayLineVertices?.length||v.lineVertices?.length); if(!noGeometry)throw new Error('Style with drawable geometry was blocked: '+styleId+' '+JSON.stringify(c.blockers)); styleResults.push({style:styleId,status:'HONEST HOLD',availability:c.style?.availability,blockers:c.blockers}); }
 }
 node('engRenderMode').value='glass'; live.setMode('glass'); node('engVisualFloor').value='1'; live.setFloorIndex(1); const selectedFloor=fidelity.captureCurrent(studio.getLatest()); if(!selectedFloor.drawingEligible||selectedFloor.floorIndex!==1)throw new Error('Selected floor parity failed: '+JSON.stringify(selectedFloor.blockers));
 node('engVisualFloor').value='0'; live.setFloorIndex(0); node('engRenderMode').value='glass'; live.setMode('glass');
 const floorChecks=[]; node('engRenderMode').value='individual-floor'; live.setMode('individual-floor');
 for(let floor=0;floor<=Number(studio.getLatest().floors);floor++){ node('engVisualFloor').value=String(floor); live.setFloorIndex(floor); const c=fidelity.captureCurrent(studio.getLatest()); if(!c.drawingEligible||c.floorIndex!==floor)throw new Error('Individual floor output blocked/mismatch at floor '+floor+': '+JSON.stringify(c.blockers)); const dxf=fidelity.make3dDxf(c); const faces=(dxf.match(/^0\n3DFACE\n/gm)||[]).length,lines=(dxf.match(/^0\nLINE\n/gm)||[]).length; if(faces!==c.geometryCounts.triangles||lines!==c.geometryCounts.lineSegments)throw new Error('Individual floor DXF mismatch at floor '+floor); floorChecks.push({floor,faces,lines}); }
 node('engVisualFloor').value='0'; live.setFloorIndex(0); node('engRenderMode').value='glass'; live.setMode('glass');
 console.log('Style/floor output parity:',JSON.stringify({styles:styleResults.length,exportable:styleResults.filter(x=>x.status==='EXPORTABLE').length,held:styleResults.filter(x=>x.status==='HONEST HOLD').map(x=>({style:x.style,availability:x.availability,blockers:x.blockers})),individualFloors:floorChecks.length,selectedFloor:'PASS'}));
 await new Promise(resolve=>setTimeout(resolve,250));
 const pre=await api.runPreflight(); if(!pre.ok)throw new Error('Preflight failed: '+JSON.stringify(pre.errors));
 await api.generateFieldDelivery();
 if(!lastBlob)throw new Error('No download Blob created. Status='+node('tvxOutStatus').textContent);
 const manifest=api.getLastManifest(); if(!manifest)throw new Error('No output manifest');
 const outDir=process.env.TVX_OUT_DIR||process.cwd(); fs.mkdirSync(outDir,{recursive:true}); const outPath=path.join(outDir,'TERRAVEX-v158-field-package-runtime-test-'+Date.now()+'.zip');
 fs.writeFileSync(outPath,Buffer.from(await lastBlob.arrayBuffer()));
 const fidelityEntries=manifest.files.filter(f=>/LIVE-3D-MONITOR-DETAIL|LIVE-MONITOR-STYLE-MATCHED-3D|LIVE-MONITOR-SELECTED-FLOOR-PLAN/.test(f.path)).map(f=>f.path);
 const result={status:node('tvxOutStatus').textContent,fidelityEntries,progress:node('tvxOutProgress').value,blobBytes:lastBlob.size,packageId:manifest.packageId,packageFolder:manifest.packageFolder,fileCount:manifest.fileCount,files:manifest.files.map(f=>f.path),gaps:manifest.gaps.length,model:{floors:manifest.project.floors,dimA:model.dimA,dimB:model.dimB,floorHeight:model.floorHeight,coverage:model.coverage},zipPath:outPath};
 console.log(JSON.stringify(result,null,2));
 if(!manifest.files.some(f=>f.path==='01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf'))process.exitCode=1;
 if(!manifest.files.some(f=>f.path==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf'))process.exitCode=1;
 if(!manifest.files.some(f=>f.path==='02-FIELD-SHEETS/FIELD-ENGINEERING-SHEETS-INDEX-v158.json'))process.exitCode=1;
 if(!manifest.files.some(f=>f.path==='03-SCHEDULES/RELATIVE-FLOOR-LEVEL-SCHEDULE-v158.csv'))process.exitCode=1;
 if(!manifest.files.some(f=>f.path==='04-REPORTS/SECTION01-ENGINEERING-CONCEPT-REPORT.html'))process.exitCode=1;
 if(!manifest.files.some(f=>f.path==='05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv'))process.exitCode=1;
 if(!fidelityEntries.some(p=>p.endsWith('.json')))process.exitCode=1; if(!fidelityEntries.some(p=>p.endsWith('.dxf')&&p.includes('STYLE-MATCHED-3D')))process.exitCode=1; if(!fidelityEntries.some(p=>p.endsWith('.dxf')&&p.includes('SELECTED-FLOOR-PLAN')))process.exitCode=1; if(!fidelityEntries.some(p=>p.endsWith('.svg')&&p.includes('SELECTED-FLOOR-PLAN')))process.exitCode=1; if(!fidelityEntries.some(p=>p.endsWith('.html')))process.exitCode=1;
 if(node('tvxOutStatus').dataset.kind!=='success')process.exitCode=1; process.exit(process.exitCode||0);
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
