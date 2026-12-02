'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/engineering-material-section-intelligence-v96.js','utf8');
class FakeElement{
 constructor(id='',doc=null){this.id=id;this.doc=doc;this.children=[];this.listeners={};this.dataset={};this.className='';this.textContent='';this._innerHTML='';this.value='';this.disabled=false;this.style={};this.classList={contains:c=>this.className.split(/\s+/).includes(c),add:c=>{if(!this.classList.contains(c))this.className=(this.className+' '+c).trim();},remove:c=>{this.className=this.className.split(/\s+/).filter(x=>x!==c).join(' ');}};}
 set innerHTML(v){this._innerHTML=String(v??'');if(this.doc){for(const m of this._innerHTML.matchAll(/\bid="([^"]+)"/g))this.doc.ensure(m[1]);for(const m of this._innerHTML.matchAll(/<input\b([^>]*)>/gi)){const id=m[1].match(/\bid="([^"]+)"/i)?.[1],value=m[1].match(/\bvalue="([^"]*)"/i)?.[1];if(id&&value!==undefined)this.doc.ensure(id).value=value;}for(const m of this._innerHTML.matchAll(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/gi)){const id=m[1].match(/\bid="([^"]+)"/i)?.[1];if(id)this.doc.ensure(id).value=m[2];}}}
 get innerHTML(){return this._innerHTML;}
 get options(){return [...this._innerHTML.matchAll(/<option\b[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi)].map(m=>({value:m[1],textContent:m[2].replace(/<[^>]*>/g,'')}));}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn);}
 dispatchEvent(ev){for(const fn of this.listeners[ev.type]||[])fn({target:this,currentTarget:this,...ev});return true;}
 click(){this.dispatchEvent({type:'click',target:this,preventDefault(){}});}
 appendChild(x){this.children.push(x);return x;}
 append(x){this.appendChild(x);}
 remove(){}
 querySelector(sel){return null;}
 querySelectorAll(){return [];}
 setAttribute(){}
}
class FakeDocument{
 constructor(){this.nodes={};this.readyState='complete';this.body={append(){},appendChild(){}};this.ensure('page-aecworkbench').className='page active';}
 ensure(id){return this.nodes[id]||(this.nodes[id]=new FakeElement(id,this));}
 getElementById(id){return this.nodes[id]||null;}
 createElement(tag){return new FakeElement(tag,this);}
 addEventListener(){}
}
const doc=new FakeDocument(),host=doc.getElementById('page-aecworkbench');
const frame=doc.ensure('tvxV92Members');
const model={title:'v96 integration frame',nodes:[{id:'N1',x:0,y:0},{id:'N2',x:6,y:0}],members:[{id:'M1',ni:'N1',nj:'N2',E_GPa:200,A_mm2:10000,I_mm4:8000000,depth_mm:300,udl:{D:0,L:0,W:0},pointLoads:[]}],combos:[{id:'C1',name:'1.0D',D:1,L:0,W:0}]};
const fields={};for(const f of ['E_GPa','A_mm2','I_mm4','depth_mm']){const el=new FakeElement(f,doc);el.dataset.memberField=f;el.value=String(model.members[0][f]);fields[f]=el;}
const row=new FakeElement('row',doc);row.dataset.memberRow='M1';row.querySelector=(selector)=>{const m=selector.match(/data-member-field="([^"]+)"/);return m?fields[m[1]]||null:null;};
frame.querySelectorAll=selector=>selector==='[data-member-row]'?[row]:[];
frame.querySelector=selector=>{const m=selector.match(/data-member-field="([^"]+)"/);return m?fields[m[1]]||null:null;};
fields.depth_mm.dispatchEvent=()=>{for(const f of Object.keys(fields))model.members[0][f]=Number(fields[f].value);};
let analysisRuns=0;
const runButton=doc.ensure('tvxV92Run');runButton.click=()=>{analysisRuns++;return true;};
doc.ensure('tvxV92Members');
const storage=new Map();
class MockEvent{constructor(type,opts={}){this.type=type;this.bubbles=!!opts.bubbles;}}
class MockCustomEvent extends MockEvent{constructor(type,opts={}){super(type,opts);this.detail=opts.detail;}}
const listeners={};
const root={document:doc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},Event:MockEvent,CustomEvent:MockCustomEvent,confirm:()=>true,addEventListener:(n,fn)=>(listeners[n]??=[]).push(fn),dispatchEvent:e=>{for(const fn of listeners[e.type]||[])fn(e);return true;},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout:()=>0,Blob,console,
 TERRAVEX_STRUCTURAL_ANALYSIS_V92:{getModel:()=>JSON.parse(JSON.stringify(model)),getReport:()=>null,analyze:()=>({ok:true}),defaultDemo:()=>({}),run:()=>{analysisRuns++;},activate:()=>{}},
 TERRAVEX_DESIGN_OPTIMIZATION_V95:{enter(){}}};
vm.runInNewContext(source,{window:root,document:doc,Blob,URL:root.URL,console,JSON,Number,String,Array,Object,Map,Set,Math,Date,Error,RegExp,parseFloat,parseInt,confirm:root.confirm},{timeout:8000});
const api=root.TERRAVEX_MATERIAL_SECTION_INTELLIGENCE_V96;
assert.ok(api,'v96 panel API mounted');
assert.ok(host.children.some(x=>x.id==='tvxV96MaterialSectionPanel'),'independent v96 workspace appended');
assert.equal(api.getState().sections,1);
assert.equal(api.getState().materials,12);
assert.match(doc.getElementById('tvxV96MaterialRows').innerHTML,/S700/);
// Generate a new idealized section through the actual UI action.
doc.getElementById('tvxV96MakeISection').click();
assert.equal(api.getState().sections,2);
// Select the built-in W21X44 reference record again for the v92 assignment test.
doc.getElementById('tvxV96SectionSelect').value='AISC-W21X44-V16';doc.getElementById('tvxV96SectionSelect').dispatchEvent({type:'change'});
// Apply selected section/material to the actual v92 member editor and invoke the installed solver button.
doc.getElementById('tvxV96Apply').click();
assert.equal(analysisRuns,1,'v92 analysis run button must be invoked after section assignment');
assert.equal(model.members[0].A_mm2,8387.08);
assert.equal(model.members[0].I_mm4,350883091.7808);
assert.equal(model.members[0].E_GPa,210);
assert.equal(api.getState().assignments.M1.section,'W21X44');
assert.match(doc.getElementById('tvxV96Assignments').innerHTML,/W21X44/);
// Cost preview uses the active frame member length, section kg/m and user BDT/tonne rate.
doc.getElementById('tvxV96RatePerTonne').value='150000';
doc.getElementById('tvxV96RatePerTonne').dispatchEvent({type:'input'});
assert.match(doc.getElementById('tvxV96CostSummary').textContent,/estimated material cost BDT/);
// Invalid negative unit rate is blocked rather than silently used.
doc.getElementById('tvxV96RatePerTonne').value='-1';
doc.getElementById('tvxV96RatePerTonne').dispatchEvent({type:'input'});
assert.match(doc.getElementById('tvxV96CostSummary').textContent,/Invalid rate/);
// Assignment undo restores v92 values and clears assignment ledger.
doc.getElementById('tvxV96UndoAssignment').click();
assert.equal(model.members[0].A_mm2,10000);
assert.equal(model.members[0].I_mm4,8000000);
assert.equal(api.getState().assignments.M1,undefined);
console.log('TERRAVEX v96 PANEL MOUNT / V92 ASSIGNMENT / COST / UNDO INTEGRATION: PASS');
