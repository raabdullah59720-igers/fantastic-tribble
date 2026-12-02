'use strict';
const assert=require('node:assert/strict');
const V=require('./engineering-unified-civil-structural-intelligence-v100.js');
class FakeElement{
 constructor(id=''){this.id=id;this.value='';this.textContent='';this._html='';this.className='';this.dataset={};this.hidden=false;this.checked=false;this.handlers={};this.options=[];this.selectedIndex=0;this.children=[];this.classList={contains:()=>false,add(){},remove(){},toggle(){}};}
 set innerHTML(v){this._html=String(v);this.options=[...this._html.matchAll(/<option\s+value="([^"]*)"/g)].map(m=>({value:m[1]}));if(this.options.length&&!this.value)this.value=this.options[0].value;}
 get innerHTML(){return this._html;}
 addEventListener(n,fn){this.handlers[n]=fn;}
 dispatchEvent(){return true;}
 appendChild(x){this.children.push(x);}
 click(){this.handlers.click?.({target:this,preventDefault(){}});} remove(){}
}
const els={};const get=id=>els[id]||(els[id]=new FakeElement(id));
const host=get('page-aecworkbench');host.classList={contains:()=>true,add(){},remove(){},toggle(){}};
const panel=new FakeElement('');panel.querySelector=sel=>get(sel.replace(/^#/,'').replace(/^\[.*$/,''));
const doc={readyState:'complete',body:{append(){}},getElementById:id=>els[id]||null,createElement:tag=>tag==='section'?panel:new FakeElement(tag)};
const model={title:'Integration Frame',nodes:[{id:'N1',x:0,y:0,support:'pin'},{id:'N2',x:6,y:0,support:'rollerY'}],members:[{id:'M1',ni:'N1',nj:'N2',E_GPa:200,A_mm2:10000,I_mm4:8000000,depth_mm:300}],combos:[{id:'SLS1',name:'SLS service'}]};
const report={results:[{combo:{id:'SLS1',name:'SLS service'},nodeResults:[{id:'N1',rx:-3,ry:80,rm:4},{id:'N2',rx:3,ry:80,rm:-4}]}]};
const root={document:doc,Event:class{constructor(type,opts){this.type=type;this.bubbles=opts?.bubbles;}},confirm:()=>true,addEventListener(){},setTimeout,URL:{createObjectURL(){return 'blob:test';},revokeObjectURL(){}}};
root.TERRAVEX_AEC_WORKBENCH={version:'89',getState:()=>({sourceCount:1,selectedSource:'src1'}),getSelectedSource:()=>({id:'src1',name:'plan.dxf',ext:'dxf'}),getGeometryDocument:()=>({name:'plan.dxf',pathCount:1,vertexCount:4,paths:[{id:'p1',points:[[0,0,0],[6,0,0],[6,4,0],[0,0,0]]}]})};
root.TERRAVEX_STRUCTURAL_ANALYSIS_V92={version:'92',getModel:()=>model,getReport:()=>report};
root.TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96={version:'96',getState:()=>({assignments:{M1:{section:'W'}}})};
root.TERRAVEX_STEEL_DESIGN_VERIFICATION_V97={version:'97',getState:()=>({report:{summary:{status:'CHECKED'},checks:[]}})};
root.TERRAVEX_RCC_DESIGN_VERIFICATION_V98={version:'98',getState:()=>({report:{result:{summary:{status:'CHECKED'},checks:[]}}})};
root.TERRAVEX_FOUNDATION_GEOTECHNICAL_V99={version:'99',getState:()=>({result:{overallStatus:'PASS — SCREENING ONLY',checks:[]}})};
root.TERRAVEX_BOQ_BBS_DOCS_V93={version:'93',getSnapshot:()=>({boq:{totalItems:2},bbs:{rows:[]},documents:[]})};
root.TERRAVEX_DESIGN_OPTIMIZATION_V95={version:'95',getData:()=>({scenarios:[{id:'ALT-1'}],optimization:{candidateCount:5}})};
root.TERRAVEX_AI_ENGINEERING_COPILOT_V94={version:'94',getSnapshot:()=>({steps:[{title:'inspect',status:'COMPLETE'}]})};
root.TERRAVEX_SOLID_MODEL_ENGINE_V90={version:'90',getSnapshot:()=>({current:true,objectCount:1})};
root.TERRAVEX_BIM_CLASH_ENGINE_V91={version:'91',getSnapshot:()=>({issues:[]})};
root.TERRAVEX_INDEPENDENT_3D_MONITORS_V91_1={version:'91.1',getSnapshot:()=>({})};
for(const id of ['tvxV99N','tvxV99Uplift','tvxV99Hx','tvxV99Hy','tvxV99Mx','tvxV99My','tvxV99LoadReference'])get(id);
const api=V.mount(root);
assert.ok(api,'v100 panel must mount');
let snapshot=api.collect();assert.equal(snapshot.modules.structural.status,'ANALYSIS COMPLETE');assert.equal(snapshot.modules.foundation.status,'PASS — SCREENING ONLY');assert.equal(snapshot.modules.steel.status,'CHECKED');
get('tvxV100SupportNode').value='N1';get('tvxV100Combo').value='SLS1';get('tvxV100AxisMap').value='B';get('tvxV100LoadReference').value='TEST-SLS-01';get('tvxV100ConfirmSls').checked=true;
const transfer=api.previewTransfer();assert.equal(transfer.foundationActions.NkN,80);assert.equal(transfer.foundationActions.HxkN,3);assert.equal(transfer.nonTransferred.Mz_kNm,4);
assert.equal(api.applyTransfer(),true);assert.equal(get('tvxV99N').value,'80');assert.equal(get('tvxV99Uplift').value,'0');assert.equal(get('tvxV99Hx').value,'3');assert.match(get('tvxV99LoadReference').value,/TEST-SLS-01/);
api.captureBaseline();model.members[0].A_mm2=12500;assert.throws(()=>api.applyTransfer(),/changed after this preview/i);api.refresh();const change=V.compareRevision(api.getState().baseline,api.collect());assert.equal(change.status,'CHANGES_DETECTED');assert.ok(change.changedModules.includes('structural'));assert.ok(change.impacts.potentiallyAffected.includes('foundationLoadTransfer'));
const reportObj=api.generateReport();assert.ok(reportObj.schema.includes('UNIFIED-CIVIL-STRUCTURAL'));assert.ok(reportObj.structuralToFoundationTransfer);console.log('TERRAVEX v100 PANEL INTEGRATION: PASS');console.log(JSON.stringify({moduleCount:snapshot.modules?Object.keys(snapshot.modules).length:0,foundationTransfer:transfer.foundationActions,appliedToV99:true,changedModules:change.changedModules,reportSchema:reportObj.schema},null,2));
