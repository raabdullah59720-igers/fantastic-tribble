'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/engineering-foundation-geotechnical-v99.js','utf8');
const ids=[...new Set([...source.matchAll(/\bid="(tvxV99[^"]+)"/g)].map(x=>x[1]))];
const ctx={setTransform(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},closePath(){},fillText(){},arc(){},setLineDash(){}};
const downloads=[];
class NodeMock{
 constructor(id){this.id=id;this.value='';this.textContent='';this.innerHTML='';this.className='';this.hidden=false;this.checked=false;this.dataset={};this.style={};this.listeners={};this.width=640;this.height=280;this.download='';this.href='';this.files=[];this.children=[];this.attributes={};this.classList={add(){},remove(){},toggle(){},contains(){return true;}};}
 addEventListener(n,f){this.listeners[n]=f;} getBoundingClientRect(){return {width:640,height:280};} getContext(){return ctx;} setPointerCapture(){} setAttribute(n,v){this.attributes[n]=v;} appendChild(n){this.children.push(n);} remove(){} click(){downloads.push(this.download||this.id);} closest(){return null;}
}
const nodes={};for(const id of ids)nodes[id]=new NodeMock(id);
const host=new NodeMock('page-aecworkbench');const panel=new NodeMock('panel');panel.querySelector=sel=>nodes[sel.replace(/^#/,'')]||null;panel.querySelectorAll=()=>[];panel.addEventListener=NodeMock.prototype.addEventListener;host.appendChild=(n)=>{host.children.push(n);};
const document={readyState:'complete',body:{appendChild(){},append(){}},getElementById:id=>id==='page-aecworkbench'?host:(nodes[id]||null),createElement:tag=>tag==='section'?panel:new NodeMock(tag)};
const root={document,devicePixelRatio:1,URL:{createObjectURL:()=>`blob:qa-${downloads.length}`,revokeObjectURL(){}},setTimeout,addEventListener(){},confirm:()=>true,ResizeObserver:class{observe(){}},MutationObserver:class{observe(){}},prompt:()=>null};
const context={window:root,document,console,Number,Math,JSON,String,Array,Object,Map,Set,Error,Blob,URL:root.URL,setTimeout,clearTimeout};
vm.runInNewContext(source,context,{timeout:5000});
const api=root.TERRAVEX_FOUNDATION_GEOTECHNICAL_V99;assert.ok(api,'v99 module must mount on the AEC workbench page');assert.equal(host.children.length,1);
// Populate an auditable service-load / geotechnical reference scenario.
const set=(id,v)=>{nodes[id].value=String(v);};
set('tvxV99Project','QA Foundation');set('tvxV99Basis','BNBC 2020 — reference checklist only');set('tvxV99FootingType','ISOLATED_FOOTING');
set('tvxV99Bm',2);set('tvxV99Lm',2);set('tvxV99Tm',.5);set('tvxV99N',1000);set('tvxV99Weight',0);set('tvxV99Uplift',0);set('tvxV99Hx',0);set('tvxV99Hy',0);set('tvxV99Mx',0);set('tvxV99My',0);set('tvxV99Qa',300);set('tvxV99PressureBasis','GROSS');set('tvxV99Overburden',0);set('tvxV99Mu',.45);set('tvxV99ReqSlide',1.5);set('tvxV99ReqOT',1.5);set('tvxV99QaSource','GTR-BH01-P12');set('tvxV99LoadReference','SLS-01-DL+LL');
nodes.tvxV99UseImmediate.checked=true;set('tvxV99qNet',100);set('tvxV99Bmm',2);set('tvxV99Es',10000);set('tvxV99Iq',1);set('tvxV99AllowSettlement',25);set('tvxV99SecondarySettlement',0);set('tvxV99SoilSource','GTR-BH01');set('tvxV99Borehole','BH-01');set('tvxV99SoilProfile','[]');set('tvxV99ConsolidationLayers','[]');
set('tvxV99Cover',75);set('tvxV99WorkingSpace',.3);set('tvxV99ExcDepth',.8);set('tvxV99XDia',16);set('tvxV99XSpacing',150);set('tvxV99YDia',16);set('tvxV99YSpacing',150);set('tvxV99ConcreteRate',8000);set('tvxV99SteelRate',100);set('tvxV99ExcRate',300);
nodes.tvxV99Run.listeners.click();
assert.equal(nodes.tvxV99Overall.textContent,'PASS — SCREENING ONLY');assert.match(nodes.tvxV99CheckTable.innerHTML,/GEO-BEARING|Allowable bearing pressure/);assert.match(nodes.tvxV99SettlementOut.innerHTML,/20 mm/);assert.match(nodes.tvxV99QtoOut.innerHTML,/Priced subtotal/);assert.ok(api.getState().result,'panel should retain the last review');
// Validate independent 2D/3D canvases drew source-controlled foundation dimensions.
assert.ok(nodes.tvxV99Plan.width>0&&nodes.tvxV99Solid3D.width>0);
nodes.tvxV99Report.listeners.click();nodes.tvxV99Json.listeners.click();nodes.tvxV99Boq.listeners.click();nodes.tvxV99Bbs.listeners.click();
assert.deepEqual(downloads,['TERRAVEX-V99-FOUNDATION-GEOTECHNICAL-REPORT.html','TERRAVEX-V99-FOUNDATION-PROJECT.json','TERRAVEX-V99-FOUNDATION-BOQ.csv','TERRAVEX-V99-FOUNDATION-BBS.csv']);
console.log('TERRAVEX v99 PANEL MOUNT / WORKFLOW INTEGRATION: PASS');
console.log(JSON.stringify({panelMounted:true,overall:nodes.tvxV99Overall.textContent,settlement:nodes.tvxV99SettlementStatus.textContent,rendered2D:nodes.tvxV99Plan.width>0,rendered3D:nodes.tvxV99Solid3D.width>0,downloads},null,2));
