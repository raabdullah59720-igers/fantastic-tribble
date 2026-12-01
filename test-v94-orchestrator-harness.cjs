'use strict';
const assert=require('node:assert/strict');
const Copilot=require('./engineering-ai-copilot-v94.js');
const nodes={},downloads=[];
class MockNode{
 constructor(id=''){this.id=id;this.listeners={};this.dataset={};this.className='';this.textContent='';this._html='';this.value='';this.disabled=false;this.scrollTop=0;this.classList={contains:()=>true,add(){},remove(){},toggle(){}};}
 set innerHTML(v){this._html=String(v);for(const m of this._html.matchAll(/\bid="([^"]+)"/g)){if(!nodes[m[1]])nodes[m[1]]=new MockNode(m[1]);}}
 get innerHTML(){return this._html;}
 addEventListener(t,fn){(this.listeners[t]??=[]).push(fn);}
 trigger(t,e={}){for(const fn of this.listeners[t]||[])fn({target:this,preventDefault(){},...e});}
 appendChild(n){if(n.id)nodes[n.id]=n;return n;}
 append(n){return n;}
 remove(){}
 click(){this.trigger('click');}
 focus(){}
}
const doc={readyState:'complete',body:new MockNode('body'),getElementById(id){return nodes[id]||null;},createElement(tag){const n=new MockNode(tag);n.tagName=tag.toUpperCase();n.click=()=>{downloads.push(n.download||'unknown');};return n;},addEventListener(){}};
const host=new MockNode('page-aecworkbench');host.classList.contains=()=>true;nodes['page-aecworkbench']=host;
const projectModel={title:'QA Frame',nodes:[{id:'N1',support:'pin'},{id:'N2',support:'rollerY'}],members:[{id:'M1',E_GPa:200,A_mm2:1000,I_mm4:100000,ni:'N1',nj:'N2'}],combos:[{id:'C1'}]};
let solverReport=null,clashReport=null,activateCount=0,refreshCount=0;
const v93Data={schema:'TERRAVEX-V93-CONSTRUCTION-DOCS-1.0',project:{name:'QA Copilot Project'},model:{nodeCount:2,memberCount:1},analysis:null,boq:{rows:[{id:'B1',description:'Frame length',unit:'m',quantity:5,wastagePct:0,rate:10,amount:50,effectiveQuantity:5,source:'test',kind:'test'}],subtotal:50,pricedCount:1,unpricedCount:0,totalItems:1},bbs:{rows:[{mark:'B1',memberRef:'M1',shapeCode:'STRAIGHT',diameterMm:16,quantity:2,cutLengthMm:5000,totalLengthM:10,densityKgM3:7850,unitMassKgM:1.578,totalMassKg:15.78}],totalBars:2,totalLengthM:10,totalMassKg:15.78},documents:[],methodStatement:{},itp:[],limitations:[]};
const apis={
 TERRAVEX_AEC_WORKBENCH:{getState:()=>({version:'89',sourceCount:1}),getGeometryDocument:()=>({name:'QA.dxf',paths:[{points:[[0,0,0],[5,0,0]]}],pathCount:1,vertexCount:2,layerCount:1}),render(){}},
 TERRAVEX_ENGINEERING_WORKSPACE:{getDisciplineSnapshot:()=>({files:[{name:'QA.dxf',ext:'dxf',status:'PARSED'}]})},
 TERRAVEX_CAD_GEOMETRY_ENGINE:{getSessionSnapshot:()=>({version:'89'})},
 TERRAVEX_SOLID_MODEL_ENGINE_V90:{getSnapshot:()=>({solidCount:2,currentSolids:2,staleSolids:0,totalVolume:10,units:'m',solids:[{id:'s1',status:'CURRENT'},{id:'s2',status:'CURRENT'}]}),render(){}},
 TERRAVEX_BIM_CLASH_ENGINE_V91:{getSnapshot:()=>clashReport,run:()=>{clashReport={objectCount:2,testedPairs:1,issues:[{id:'I1'}],computationLimited:false};return clashReport;}},
 TERRAVEX_INDEPENDENT_3D_MONITORS_V91_1:{getSnapshot:()=>({currentSolidCount:2}),refresh(){refreshCount++;}},
 TERRAVEX_STRUCTURAL_ANALYSIS_V92:{getModel:()=>projectModel,getReport:()=>solverReport,run(){solverReport={results:[{combo:{name:'1.0D'}}]};},activate(){}},
 TERRAVEX_BOQ_BBS_DOCS_V93:{getSnapshot:()=>v93Data,activate(){activateCount++;},reportHtml:()=>'<html><body>QA report</body></html>'}
};
const root={document:doc,URL:{createObjectURL:()=>`blob:mock-${downloads.length}`,revokeObjectURL(){}},Blob,CustomEvent:class CustomEvent{constructor(type,init){this.type=type;this.detail=init?.detail;}},setTimeout(fn){fn();return 1;},addEventListener(){},dispatchEvent(){}};
Object.assign(root,apis);
const panel=Copilot.mount(root);assert.ok(panel,'mount should expose the Copilot API');
// The returned API should have been assigned globally on mount.
assert.equal(panel.version,'94.0.0');
const inspected=panel.readiness(),readiness=inspected.readiness;assert.equal(readiness.structuralReady,true);assert.equal(readiness.sourceCount,1);assert.equal(readiness.solidCount,2);
let result=panel.executeCommand('inspect project');assert.equal(result,undefined);assert.match(nodes.tvxV94Conversation.innerHTML,/Project status/);
(async()=>{
 const run=await panel.runWorkflow();assert.equal(run.structural.status,'COMPLETE');assert.equal(run.clash.status,'COMPLETE');assert.equal(run.construction.status,'COMPLETE');assert.equal(run.outputs.files,4);assert.equal(activateCount,3);assert.equal(refreshCount,1);assert.deepEqual(downloads,['TERRAVEX-v94-AUTONOMOUS-CONSTRUCTION-REPORT.html','TERRAVEX-v94-PROJECT-PACK.json','TERRAVEX-v94-BOQ.csv','TERRAVEX-v94-BBS.csv']);
 console.log('TERRAVEX v94 ORCHESTRATOR MOCK HARNESS: PASS');console.log(JSON.stringify({structural:run.structural,clash:run.clash,construction:run.construction,outputs:run.outputs,downloads}));
})().catch(e=>{console.error(e);process.exitCode=1;});
