'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/engineering-ai-workbench.js','utf8');
const html=fs.readFileSync(__dirname+'/index.html','utf8');const ids=[...new Set([...source.matchAll(/\$\('([^']+)'\)/g)].map(x=>x[1]).concat([...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1])))];
class NodeMock{constructor(id){this.id=id;this.value='';this.textContent='';this.innerHTML='';this.className='';this.style={};this.listeners={};this.dataset={};this.width=640;this.height=300;this.classList={add(){},remove(){}};this.files=[];this.children=[];}addEventListener(n,f){this.listeners[n]=f;}getBoundingClientRect(){return {width:640,height:300};}setPointerCapture(){}getContext(){return ctx;}click(){this.listeners.click?.({target:this,preventDefault(){}});}appendChild(n){this.children.push(n);}remove(){}}
const drawCalls={beginPath:0,stroke:0,fill:0,fillText:0};
const ctx={setTransform(){},fillRect(){},beginPath(){drawCalls.beginPath++;},moveTo(){},lineTo(){},stroke(){drawCalls.stroke++;},arc(){},fill(){drawCalls.fill++;},fillText(){drawCalls.fillText++;}};
const nodes={};for(const id of new Set(ids))nodes[id]=new NodeMock(id);
const parsed={name:'sample.dxf',paths:[{type:'LINE',layer:'WALL',points:[[0,0,0],[10,0,0]]},{type:'LINE',layer:'WALL',points:[[5,-5,0],[5,5,0]]},{type:'LWPOLYLINE',layer:'SLAB',points:[[0,0,0],[10,0,0],[10,8,0],[0,8,0],[0,0,0]]}],entityCount:3,pathCount:3,layerCount:2,units:'Metres',insUnits:6,hasZ:false,unsupportedCount:0,insertCount:0,bounds:{min:[0,-5,0],max:[10,8,0]},counts:{LINE:2,LWPOLYLINE:1}};
const file={id:'f1',name:'sample.dxf',ext:'dxf',status:'GEOMETRY PARSED',detail:'3 paths',size:1024,category:'model',hash:'abc123',parsed};
const audit={project:'QA project',createdAt:new Date().toISOString(),files:[{name:file.name,ext:'dxf',status:file.status,detail:file.detail,hash:file.hash}],packs:[],counts:{files:1,dxf:1,ifc:0,detectedPackages:1,totalPackages:5},limitations:['QA limitation']};
let selected='f1';
const workspace={getDisciplineSnapshot:()=>({project:'QA project',files:[file],selectedFileId:selected}),selectFileForWorkbench:id=>(selected=id,true),addFiles:async()=>{},runAudit:()=>audit};
const downloads=[];const window={devicePixelRatio:1,TERRAVEX_ENGINEERING_WORKSPACE:workspace,addEventListener(){},setTimeout,URL:{createObjectURL:()=> 'blob:qa',revokeObjectURL(){}},open(){return {document:{open(){},write(){},close(){}},focus(){},print(){}}}};
const document={readyState:'complete',getElementById:id=>nodes[id]||null,addEventListener(){},createElement:tag=>{const n=new NodeMock(tag);n.click=()=>downloads.push(n.download);return n;},body:{appendChild(){},append(){}}};
const context={window,document,console,Math,Date,Number,String,Array,Object,Map,Set,JSON,Error,Blob,URL:window.URL,confirm:()=>true,setTimeout,clearTimeout};
vm.runInNewContext(source,context,{timeout:5000});
const api=window.TERRAVEX_AEC_WORKBENCH;assert.ok(api,'workbench API initialized');
assert.equal(api.getState().sourceCount,1);assert.equal(nodes.tvxAew2dStatus.textContent,'SOURCE GEOMETRY RENDERED');assert.equal(nodes.tvxAew3dStatus.textContent,'PLANAR SOURCE · 3D VIEW');assert.ok(drawCalls.stroke>0,'2D and 3D geometry paths rendered');
// Run the UI review handler and verify the bounded geometry checks / quantity takeoff.
nodes.tvxAewReview.listeners.click();assert.equal(nodes.tvxAewEngStatus.textContent,'INTAKE REVIEW COMPLETE');assert.match(nodes.tvxAewClash.innerHTML,/Potential XY crossings/);assert.match(nodes.tvxAewBoq.innerHTML,/Total path length/);assert.match(nodes.tvxAewBoq.innerHTML,/Closed path plan area/);
// 2D SVG and 3D OBJ controls must be wired.
nodes.tvxAewExportSvg.listeners.click();nodes.tvxAewExportObj.listeners.click();nodes.tvxAewGenerateReport.listeners.click();nodes.tvxAewExportJson.listeners.click();nodes.tvxAewPrintReport.listeners.click();
assert.deepEqual(downloads,['TERRAVEX-SOURCE-2D-DRAWING.svg','TERRAVEX-SOURCE-3D-WIREFRAME.obj','TERRAVEX-ENGINEERING-FINAL-REVIEW.html','TERRAVEX-ENGINEERING-PROJECT-REVIEW.json']);
assert.equal(nodes.tvxAewReportStatus.textContent,'PRINT VIEW OPENED');
// v89 shared CAD geometry API must return source coordinates, accept edits and restore the untouched source.
const sourceModel=api.getGeometryDocument();assert.equal(sourceModel.paths.length,3);const editedModel=JSON.parse(JSON.stringify(sourceModel));editedModel.paths.push({id:'qa-added-line',type:'LINE',layer:'QA',visible:true,points:[[20,20,0],[25,20,0]]});api.setGeometryDocument(editedModel);assert.equal(api.getGeometryDocument().paths.length,4);api.resetGeometryDocument();assert.equal(api.getGeometryDocument().paths.length,3);
console.log('TERRAVEX AI WORKBENCH TESTS: PASS');console.log(JSON.stringify({sourceCount:api.getState().sourceCount,geometryAvailable:api.getState().geometryAvailable,canvasStrokeCalls:drawCalls.stroke,clashMonitor:'wired',takeoffMonitor:'wired',downloads,printReport:'opened'}));
