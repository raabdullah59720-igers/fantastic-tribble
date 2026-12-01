'use strict';
const assert=require('node:assert/strict');
const V90=require('./engineering-solid-model-engine-v90.js');
const nodes={};
class Element{
 constructor(id){this.id=id;this.textContent='';this.innerHTML='';this.value='';this.checked=false;this.className='';this.style={};this.dataset={};this.listeners={};this.width=640;this.height=360;this.files=[];this.tagName='DIV';}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f);}
 fire(n,e={}){for(const f of this.listeners[n]||[])f({target:this,...e});}
 closest(){return this.id==='tvxAew3dMeta'?nodes.bar:null;}
 insertAdjacentHTML(){/* v90 controls are represented by precreated test nodes. */}
 getBoundingClientRect(){return {width:640,height:360,left:0,top:0};}
 getContext(){return ctx;}
 setAttribute(){}
 append(){}
 remove(){}
 click(){this.fire('click');}
}
const draw={fill:0,stroke:0,paths:0};
const ctx={setTransform(){},fillRect(){},beginPath(){draw.paths++;},moveTo(){},lineTo(){},closePath(){},fill(){draw.fill++;},stroke(){draw.stroke++;},fillText(){}};
const ids=['tvxAew3dCanvas','tvxAew3dMeta','tvxAew3dFoot','tvxAew3dEmpty','tvxV90Status','tvxV90PathSelect','tvxV90Height','tvxV90Extrude','tvxV90SectionOn','tvxV90SectionZ','tvxV90SectionMode','tvxV90Projection','tvxV90Isolate','tvxV90Wire','tvxV90ResetCamera','tvxV90ObjectStats','tvxV90Objects','tvxV90Selection','tvxV90ExportOBJ','tvxV90ExportJSON','tvxV90Report','tvxV90Delete','tvxAew3dCanvas','tvxAew3dMeta'];
for(const id of new Set(ids))nodes[id]=new Element(id);
nodes.bar=new Element('bar');nodes.tvxAew3dMeta.closest=()=>nodes.bar;
nodes.tvxV90PathSelect.value='outline-1';nodes.tvxV90Height.value='3';
const initial={name:'qa-source.dxf',units:'Metres',paths:[{id:'outline-1',type:'LWPOLYLINE',layer:'A-WALL',visible:true,points:[[0,0,0],[10,0,0],[10,5,0],[0,5,0],[0,0,0]]}],solids:[]};
let model=JSON.parse(JSON.stringify(initial));const api={getGeometryDocument:()=>JSON.parse(JSON.stringify(model)),setGeometryDocument:m=>{model=JSON.parse(JSON.stringify(m));return api.getGeometryDocument();},render(){},getState:()=>({geometryAvailable:true})};
const cadState={selectedId:'',geometryAudit:null};const cad={getSessionSnapshot:()=>({...cadState}),replaceSessionModel:m=>{api.setGeometryDocument(m);return api.getGeometryDocument();},selectPathById:id=>{cadState.selectedId=id;root.dispatchEvent(new CustomEvent('tvx:cad-path-selected',{detail:{pathId:id}}));return true;}};
const eventHandlers={};const root={document:{readyState:'complete',getElementById:id=>nodes[id]||null,createElement:tag=>new Element(tag),body:{append(){}}},TERRAVEX_AEC_WORKBENCH:api,TERRAVEX_CAD_GEOMETRY_ENGINE:cad,addEventListener:(n,f)=>(eventHandlers[n]??=[]).push(f),dispatchEvent:e=>{for(const f of eventHandlers[e.type]||[])f(e);return true;},confirm:()=>true,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout,devicePixelRatio:1};
V90.mount(root);
assert.equal(root.TERRAVEX_SOLID_MODEL_ENGINE_V90.version,'90.0.0');
assert.ok(nodes.tvxV90Objects.innerHTML.includes('No 3D solids'));
nodes.tvxV90Extrude.fire('click');
assert.equal(model.solids.length,1);assert.equal(model.solids[0].volume,150);assert.equal(model.solids[0].status,'CURRENT');assert.equal(cadState.selectedId,'outline-1');assert.ok(draw.fill>0);assert.ok(nodes.tvxV90Objects.innerHTML.includes('solid-v90-'));
// Selecting the path in 2D selects the derived solid in the synchronized 3D tree.
root.dispatchEvent(new CustomEvent('tvx:cad-path-selected',{detail:{pathId:'outline-1'}}));
assert.ok(nodes.tvxV90Selection.textContent.includes('3D SELECTED'));
// A 2D edit through the shared geometry API rebuilds the linked mesh and volume.
const edited=api.getGeometryDocument();edited.paths[0].points=[[0,0,0],[20,0,0],[20,5,0],[0,5,0],[0,0,0]];api.setGeometryDocument(edited);
assert.equal(model.solids[0].baseArea,100);assert.equal(model.solids[0].volume,300);assert.equal(model.solids[0].status,'CURRENT');
const snap=cad.getSessionSnapshot();assert.equal(snap.solidModel.solidCount,1);assert.equal(snap.solidModel.totalPrismVolume,300);
console.log('TERRAVEX V90 MOUNT/INTEGRATION TESTS: PASS');
console.log(JSON.stringify({solidCount:model.solids.length,volume:model.solids[0].volume,canvasFillCalls:draw.fill,selected2DPath:cadState.selectedId,reportSnapshot:snap.solidModel},null,2));
