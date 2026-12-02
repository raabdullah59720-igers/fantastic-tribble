'use strict';
const assert=require('node:assert/strict');
const V97=require('./engineering-steel-design-verification-v97.js');
class NodeMock{constructor(id,type='text'){this.id=id;this.type=type;this.value='';this.textContent='';this.innerHTML='';this.hidden=false;this.checked=false;this.className='';this.listeners={};this.classList={add(){},remove(){}};}addEventListener(n,f){this.listeners[n]=f;}appendChild(x){(this.children??=[]).push(x);} }
const ids=['page-aecworkbench','tvxV97Status','tvxV97ModelState','tvxV97AssignmentState','tvxV97Code','tvxV97AiscMethod','tvxV97AiscSettings','tvxV97Ec3Settings','tvxV97Member','tvxV97Method','tvxV97Kx','tvxV97Ky','tvxV97Lb','tvxV97NetArea','tvxV97Av','tvxV97ClearWeb','tvxV97GammaM0','tvxV97GammaM1','tvxV97GammaM2','tvxV97CurveX','tvxV97CurveY','tvxV97SectionClass','tvxV97DoubleSym','tvxV97NoSlender','tvxV97Compact','tvxV97RolledI','tvxV97AeCompliance','tvxV97FyFlange','tvxV97FyWeb','tvxV97FuFlange','tvxV97FuWeb','tvxV97Run','tvxV97Export','tvxV97Print','tvxV97Summary','tvxV97Results'];
const nodes=Object.fromEntries(ids.map(id=>[id,new NodeMock(id,['tvxV97DoubleSym','tvxV97NoSlender','tvxV97Compact','tvxV97RolledI','tvxV97AeCompliance'].includes(id)?'checkbox':'text')]));
nodes['page-aecworkbench'].classList={contains:()=>true};
const section={id:'W-1',designation:'TEST-W',family:'W',standard:'Fixture',source:'Fixture',verifiedLevel:'TEST',depth_mm:300,width_mm:150,webThickness_mm:8,flangeThickness_mm:12,area_mm2:5808,Ix_mm4:88709184,Iy_mm4:6761776,Sx_mm3:591394.56,Sy_mm3:90157,Zx_mm3:650000,Zy_mm3:120000};
const material={id:'S355',designation:'S355',standard:'Test product spec',E_GPa:210,source:'Test material source'};
const assignment={sectionId:'W-1',materialId:'S355',section:'TEST-W',material:'S355',axis:'X',E_GPa:210,A_mm2:5808,I_mm4:88709184,depth_mm:300,fyFlange:355,fyWeb:355,fuFlange:490,fuWeb:490};
const model={title:'Mount harness',nodes:[{id:'N1',x:0,y:0},{id:'N2',x:6,y:0}],members:[{id:'M1',ni:'N1',nj:'N2'}]};
const report={results:[{combo:{id:'D1',name:'Dead 1.0'},memberResults:[{id:'M1',diagram:[{N:100}],maxAbsMomentKNm:300,maxAbsShearKN:50,maxDeflectionM:.003,maxElasticExtremeFibreStressMPa:120}]}]};
const v92={getModel:()=>model,getReport:()=>report};
const v96={baseSections:[section],baseMaterials:[material],getState:()=>({assignments:{M1:assignment}})};
const storage=new Map();
const root={document:{getElementById:id=>nodes[id]||null,createElement:tag=>new NodeMock(tag),},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},TERRAVEX_STRUCTURAL_ANALYSIS_V92:v92,TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96:v96,addEventListener(){},URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},open(){return null}};
let appended=0;nodes['page-aecworkbench'].appendChild=()=>appended++;
const api=V97.mount(root);assert(api);assert.equal(appended,1);assert.equal(api.version,'97.0.0');
// The UI requires code-specific, verified Fy inputs; v96 values are only displayed as reference data.
Object.assign(nodes.tvxV97Member,{value:'M1'});Object.assign(nodes.tvxV97Code,{value:'AISC'});Object.assign(nodes.tvxV97Method,{value:'LRFD'});
Object.assign(nodes.tvxV97FyFlange,{value:'355'});Object.assign(nodes.tvxV97FyWeb,{value:'355'});Object.assign(nodes.tvxV97FuFlange,{value:'490'});Object.assign(nodes.tvxV97FuWeb,{value:'490'});
Object.assign(nodes.tvxV97Kx,{value:'1'});Object.assign(nodes.tvxV97Ky,{value:'1'});Object.assign(nodes.tvxV97Lb,{value:'1000'});Object.assign(nodes.tvxV97ClearWeb,{value:'276'});
Object.assign(nodes.tvxV97NetArea,{value:'5300'});Object.assign(nodes.tvxV97Av,{value:'2000'});
nodes.tvxV97DoubleSym.checked=true;nodes.tvxV97NoSlender.checked=true;nodes.tvxV97Compact.checked=true;nodes.tvxV97RolledI.checked=true;nodes.tvxV97AeCompliance.checked=true;
const out=api.runMember();assert.equal(out.code,'AISC 360-22');assert(out.checks.some(x=>x.id==='AISC-E3-COMPRESSION'));assert(out.checks.some(x=>x.id==='AISC-F2-FLEXURE'));assert(out.checks.some(x=>x.id==='AISC-G2-SHEAR'));assert(out.checks.some(x=>x.id==='AISC-H1-COMBINED'));
assert.match(nodes.tvxV97Summary.innerHTML,/Governing utilization/);assert.match(nodes.tvxV97Results.innerHTML,/Calculation details/);
// Saving one code profile then switching should not leak its settings into the other code profile.
nodes.tvxV97FyFlange.listeners.change();nodes.tvxV97Code.value='EC3';nodes.tvxV97Code.listeners.change();assert.equal(nodes.tvxV97FyFlange.value,'');assert.equal(nodes.tvxV97Kx.value,'');nodes.tvxV97FyFlange.value='275';nodes.tvxV97Code.value='AISC';nodes.tvxV97Code.listeners.change();assert.equal(nodes.tvxV97FyFlange.value,'355');assert.equal(nodes.tvxV97Kx.value,'1');
console.log('TERRAVEX v97 PANEL MOUNT / V92-V96 INTEGRATION + CODE-PROFILE ISOLATION: PASS');
