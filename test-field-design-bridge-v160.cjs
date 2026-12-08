const fs=require('fs'); const vm=require('vm'); const assert=require('assert'); const path=require('path'); const rootDir=process.env.TVX_ROOT || path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(rootDir,'field-design-input-bridge-v149.js'),'utf8');
const sheetSource=fs.readFileSync(path.join(rootDir,'engineering-field-construction-sheets-v158.js'),'utf8');
const executionSource=fs.readFileSync(path.join(rootDir,'field-execution-detail-engine-v159.js'),'utf8');
class El{
  constructor(o={}){Object.assign(this,o);this.tagName=(this.tagName||'INPUT').toUpperCase();this.type=this.type||'text';this.id=this.id||'';this.name=this.name||'';this.value=this.value??'';this.disabled=!!this.disabled;this.checked=!!this.checked;this.dataset=this.dataset||{};this.parentElement=null;this.parentNode=null;this.isContentEditable=!!this.isContentEditable;this.attributes=this.attributes||{};this.classList=this.classList||{toggle(){},add(){},remove(){},contains(){return false;}};}
  getAttribute(k){if(k==='aria-label')return this.ariaLabel||this.attributes[k]||null;if(k==='placeholder')return this.placeholder||this.attributes[k]||null;if(k==='data-unit')return this.unit||this.attributes[k]||null;if(k==='data-field-key')return this.fieldKey||this.attributes[k]||null;return this.attributes[k]||null;}
  closest(sel){if(sel.includes('#tvxUniversalEngineeringCoreV125')||sel.includes('#tvxFieldDesignInputPanelV149'))return null;return null;}
  querySelector(){return null;}
  appendChild(x){(this.children||(this.children=[])).push(x);x.parentElement=this;return x;}
  append(...xs){xs.forEach(x=>this.appendChild(x));}
  replaceChildren(...xs){this.children=[];this.append(...xs);}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(){}
  get labels(){return this.labelsArr||[];}
}
const controls=[
 new El({id:'engFloors',type:'number',value:'3',unit:'storeys'}),
 new El({id:'engProjectTitle',value:'Harbour Office Block'}),
 new El({id:'engUse',value:'Office'}),
 new El({id:'engDimA',type:'number',value:'52',unit:'m'}),
 new El({id:'engDimB',type:'number',value:'29',unit:'m'}),
 new El({id:'siteEasting',value:'MODEL-LOCAL X=5 Y=5 Z=0',ariaLabel:'Survey control point local coordinate'}),
 new El({id:'outsidePoint',value:'MODEL GRID X=15 Y=15 Z=0',ariaLabel:'Outside plot test marker'}),
 new El({name:'soilBearingCapacity',value:'150',ariaLabel:'Allowable soil bearing capacity',unit:'kPa'}),
 new El({id:'designNotes',tagName:'TEXTAREA',type:'textarea',value:'Use M25 concrete; provide maintenance access.'}),
 new El({id:'fireSystem',tagName:'SELECT',type:'select',value:'sprinkler',selectedOptions:[{value:'sprinkler',textContent:'Automatic sprinkler'},{value:'hydrant',textContent:'Hydrant'}]}),
 new El({id:'hasBasement',type:'checkbox',checked:true,value:'on',ariaLabel:'Basement provided'}),
 new El({id:'assetRegister',value:'ASSET-001',ariaLabel:'Handover asset register'}),
 new El({id:'privateApiToken',value:'DO_NOT_CAPTURE',ariaLabel:'API token'}),
 new El({id:'userPassword',type:'password',value:'DO_NOT_CAPTURE'}),
 new El({id:'',name:'constructionMethod',value:'Bored cast-in-situ piles',ariaLabel:'Construction method'}),
 new El({id:'noteRich',tagName:'DIV',type:'contenteditable',isContentEditable:true,textContent:'Field note: temporary shoring required',fieldKey:'noteRich',ariaLabel:'Field note'})
];
const page={id:'page-engineering',querySelector(sel){return null;},querySelectorAll(sel){
 if(sel==='input[id],input[name],select[id],select[name],textarea[id],textarea[name],[contenteditable="true"][id],[contenteditable="true"][data-field-key]')return controls.filter(x=>x.tagName==='INPUT'||x.tagName==='SELECT'||x.tagName==='TEXTAREA'||x.isContentEditable);
 return [];
}};
const dynamicPageControls=[new El({id:'utilityCapacity',value:'500 kVA',ariaLabel:'Electrical utility capacity'})];
const dynamicPage={id:'page-utilitydesign',querySelector(){return null;},querySelectorAll(sel){return sel.startsWith('input[id]')?dynamicPageControls:[];}};
const pages=[page,dynamicPage];
const host=new El({id:'tvxLive3dViewport',tagName:'DIV'});const doc={readyState:'complete',getElementById(id){return id==='tvxLive3dViewport'?host:(pages.find(p=>p.id===id)||controls.find(c=>c.id===id)||null);},querySelectorAll(sel){return sel==='[id^="page-"]'?pages:[];},querySelector(){return null;},addEventListener(){},createElement(tag){return new El({tagName:tag.toUpperCase()});}};
const evidence=[{id:'ev-survey-1',evidenceCategory:'survey_topography',registeredAt:'2026-12-01',engineerReviewStatus:'PENDING'}];
const core={collectCurrentContext(){return {projectId:'PRJ-01',projectName:'Harbour Office Block',fields:[]};},getProjectBasis(){return Promise.resolve({designLife:50,authority:'Local authority'});},listMaterials(){return Promise.resolve([{id:'mat-1',materialType:'concrete',grade:'M25',batchLot:'B-22'}]);}};
const evidenceApi={list(){return Promise.resolve(evidence);},allReadiness(){return Promise.resolve({survey_topography:{status:'PENDING'}});}};
const monitor={getViewGeometry(){return {style:'glass',floorIndex:0,floors:3,floorHeightM:3.2,totalHeightM:9.6,inputDimensionA:52,inputDimensionB:29,dimensionUnits:'m',plotAreaM2:100,plotPerimeterM:40,grossFloorAreaM2:4524,far:1.5,footprintShape:'rectangle',modelRevision:'r-149',plot:[[0,0],[10,0],[10,10],[0,10]],meshVertices:[],displayLineVertices:this.last?.lines||[],lineVertices:this.last?.lines||[]};},getStatus(){return {engine:'test',state:'ready'};},setFieldDesignOverlay(snapshot,lines){this.last={snapshot,lines};return {ok:true};}};
const root={document:doc,CSS:{escape:x=>x},TERRAVEX_UNIVERSAL_ENGINEERING_CORE_V125:core,TERRAVEX_PROJECT_ENGINEERING_EVIDENCE_V126:evidenceApi,TERRAVEX_LIVE_3D_MONITOR:monitor,TERRAVEX_ENGINEERING_STUDIO:{getLatest(){return {id:'PRJ-01',projectTitle:'Harbour Office Block',buildingUse:'Office',shape:'rectangle',floors:3,floorHeight:3.2,height:9.6,dimA:52,dimB:29,plotArea:100,gfa:4524,coverage:60,far:1.5,modelRevision:'r-149'};}},addEventListener(){},setTimeout(){return 1;},clearTimeout(){},dispatchEvent(){}};
root.window=root;
const context={window:root,console,Date,Promise,Set,Map,Array,Math,Number,String,JSON,Object,RegExp,Error,Float32Array,TextEncoder};
vm.runInNewContext(sheetSource,context,{filename:'engineering-field-construction-sheets-v158.js'});
vm.runInNewContext(executionSource,context,{filename:'field-execution-detail-engine-v159.js'});
vm.runInNewContext(source,context,{filename:'field-design-input-bridge-v149.js'});
(async()=>{
 const api=root.TERRAVEX_FIELD_DESIGN_BRIDGE_V149; assert(api,'bridge loaded');
 const fields=api.collectFields(); const byId=new Map(fields.map(f=>[f.id,f]));
 for(const id of ['engFloors','engProjectTitle','siteEasting','outsidePoint','soilBearingCapacity','designNotes','fireSystem','hasBasement','constructionMethod','noteRich','utilityCapacity'])assert(byId.has(id),'missing field '+id);
 assert(!byId.has('privateApiToken'),'sensitive API token excluded');assert(!byId.has('userPassword'),'password excluded');
 assert.equal(byId.get('soilBearingCapacity').value,'150');
 assert(byId.get('fireSystem').value.includes('Automatic sprinkler'),'multi select label included');
 const snapshot=await api.captureSnapshot({model:root.TERRAVEX_ENGINEERING_STUDIO.getLatest()});
 assert.equal(snapshot.allFieldCount,fields.length);
 assert.equal(snapshot.spatialPlotting.features.length,1,'only inside plot coordinate plotted');
 assert.equal(snapshot.spatialPlotting.blocked.length,1,'outside plot coordinate blocked');
 assert.equal(snapshot.spatialPlotting.features[0].id,'siteEasting');
 const artifacts=api.buildPackageArtifacts(snapshot);assert(artifacts.length >= 23,'v158.1 adds multi-page combined sheet, index, level schedule and separate discipline DXFs');
 const csv=artifacts.find(x=>x.name.includes('ALL-BUILDING')).content;
 for(const value of ['Harbour Office Block','150','Bored cast-in-situ piles','500 kVA','MODEL-LOCAL X=5 Y=5 Z=0'])assert(csv.includes(value),'CSV missing '+value);
 const json=JSON.parse(artifacts.find(x=>x.name.endsWith('.json')).content);
 assert.equal(json.fields.length,fields.length);assert.equal(json.spatialPlotting.features.length,1);assert.equal(json.evidence.length,1);
 const html=artifacts.find(x=>x.name.endsWith('.html')).content;assert(html.includes('Allowable soil bearing capacity'));
 const dxf=artifacts.find(x=>x.name==='01-DRAWINGS/FIELD-DESIGN-INPUT-REGISTER-R12-METRES-v149.dxf').content;assert(dxf.includes('AC1009'));assert(dxf.includes('soilBearingCapacity'));assert(dxf.includes('constructionMethod'));
 const fieldDxf=artifacts.find(x=>x.name==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf').content;assert(fieldDxf.includes('GEOTECHNICAL & FOUNDATION'));assert(fieldDxf.includes('150'));assert(fieldDxf.includes('500 kVA'));assert(fieldDxf.includes('COMPLETE CAPTURED INPUT REGISTER'));assert(artifacts.some(x=>x.name.includes('/DISCIPLINE/TVX-FE-04-GEOTECHNICAL-FOUNDATION-PAGE-001-R12-MM.dxf')),'separate geotechnical DXF is exported');
 const fieldIndex=JSON.parse(artifacts.find(x=>x.name==='02-FIELD-SHEETS/FIELD-ENGINEERING-SHEETS-INDEX-v158.1.json').content);assert.equal(fieldIndex.version,'158.1.0');assert.equal(fieldIndex.levels.length,4);assert.equal(fieldIndex.levels[3].relativeElevationM,9.6);
 const levelsCsv=artifacts.find(x=>x.name==='03-SCHEDULES/RELATIVE-FLOOR-LEVEL-SCHEDULE-v158.1.csv').content;assert(levelsCsv.includes('L03'));assert(levelsCsv.includes('9.6'));
 assert.equal(fieldIndex.sections.find(x=>x.id==='TVX-FE-11').status,'INPUTS CAPTURED - NOT VERIFIED','handover readiness must match captured asset-register input');
 const masterRows=api.buildMasterCadSummary(snapshot);assert(masterRows.some(x=>x.includes('Harbour Office Block')||x.includes('Office')));
 const markerLines=api.buildMarkerLines(snapshot.spatialPlotting.features);assert.equal(markerLines.length,42);
 const refreshed=await api.refreshSnapshot({model:root.TERRAVEX_ENGINEERING_STUDIO.getLatest()});assert(refreshed);assert.equal(monitor.last.lines.length,42,'same validated spatial markers reach live monitor');assert(host.children.length===1,'monitor input panel mounted inside viewport');
 console.log(JSON.stringify({ok:true,fieldCount:fields.length,entered:snapshot.enteredFieldCount,spatialMarkers:snapshot.spatialPlotting.features.length,blocked:snapshot.spatialPlotting.blocked.length,artifactCount:artifacts.length,fieldSheetVersion:fieldIndex.version,fieldSheetSections:fieldIndex.sections.length,levels:fieldIndex.levels.length,artifacts:artifacts.map(x=>x.name),markerValues:markerLines.length,monitorOverlayValues:monitor.last.lines.length,monitorPanelMounted:host.children.length===1},null,2));
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
