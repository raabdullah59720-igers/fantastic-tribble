'use strict';
const assert=require('node:assert/strict');
const RCC=require('./engineering-rcc-design-verification-v98.js');
const V92=require('./engineering-structural-analysis-engine-v92.js');
const ctx={setTransform(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},closePath(){},fillText(){},save(){},translate(){},rotate(){},restore(){}};
class NodeMock{
 constructor(id,tag='div'){this.id=id;this.tagName=tag.toUpperCase();this.value='';this.textContent='';this._html='';this.hidden=false;this.checked=false;this.className='';this.listeners={};this.children=[];this.options=[];this.style={};this.width=420;this.height=260;this.classList={add(){},remove(){},contains(){return true;}};this.dataset={};}
 set innerHTML(v){this._html=String(v);if(this.id==='tvxV98Member'){this.options=[{value:'__MANUAL__'}];if(!this.value)this.value='__MANUAL__';}}
 get innerHTML(){return this._html;}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f);}
 dispatchEvent(e){for(const f of this.listeners[e.type]||[])f(e);return true;}
 appendChild(x){this.children.push(x);}
 getBoundingClientRect(){return {width:420,height:260};}
 getContext(){return ctx;}
 setAttribute(){}
 click(){this.dispatchEvent({type:'click',target:this});}
 remove(){}
}
const nodes={};
const doc={
 getElementById:id=>nodes[id]||null,
 createElement(tag){return new NodeMock(tag,tag);},
 addEventListener(){},
 body:{append(){},appendChild(){}}
};
const host=new NodeMock('page-aecworkbench','section');host.classList.contains=()=>true;nodes['page-aecworkbench']=host;
// Map IDs emitted into the panel markup as a real HTML document would do.
host.appendChild=panel=>{host.children.push(panel);for(const m of String(panel.innerHTML).matchAll(/\bid="([^"]+)"/g)){const id=m[1];nodes[id]=new NodeMock(id,id.endsWith('Canvas')?'canvas':id==='tvxV98Code'||id==='tvxV98Type'||id==='tvxV98Member'?'select':'div');}
 const defs={tvxV98Code:'ACI19',tvxV98Type:'BEAM',tvxV98Member:'__MANUAL__',tvxV98Project:'QA RCC Project',tvxV98Pu:'0',tvxV98Mu:'80',tvxV98Vu:'100',tvxV98Length:'6',tvxV98Fc:'25',tvxV98Fy:'420',tvxV98Fyt:'420',tvxV98Es:'200000',tvxV98B:'300',tvxV98H:'500',tvxV98Cover:'40',tvxV98BarDia:'20',tvxV98BottomBars:'3',tvxV98TopBars:'2',tvxV98StirrupDia:'10',tvxV98StirrupLegs:'2',tvxV98Spacing:'150',tvxV98TempBarDia:'10',tvxV98TempSpacing:'200'};
 for(const [id,v] of Object.entries(defs))nodes[id].value=v;
 nodes.tvxV98Acknowledge.checked=true;nodes.tvxV98Member.options=[{value:'__MANUAL__'}];
};
const root={document:doc,Event:global.Event,URL:{createObjectURL(){return 'blob:qa';},revokeObjectURL(){}},Blob,addEventListener(){},setTimeout,open(){return null;},TERRAVEX_STRUCTURAL_ANALYSIS_V92:{version:'92.0.0',getModel:()=>({nodes:[],members:[]}),getReport:()=>null}};
const api=RCC.mount(root);
assert(api);assert.equal(api.version,'98.0.0');assert.equal(host.children.length,1);assert(nodes.tvxV98Run);
let beam=api.run();assert.equal(beam.type,'BEAM');assert.equal(beam.checks.length,7);assert(nodes.tvxV98Summary.innerHTML.includes('MAX UTILIZATION'));
nodes.tvxV98Type.value='COLUMN';nodes.tvxV98Type.dispatchEvent({type:'change'});let col=api.run();assert.equal(col.type,'COLUMN');assert.equal(col.interaction.points.length,181);
nodes.tvxV98Type.value='SLAB';nodes.tvxV98Type.dispatchEvent({type:'change'});let slab=api.run();assert.equal(slab.type,'ONE_WAY_SLAB_STRIP');assert(slab.checks.some(x=>x.id==='ACI-SLAB-TEMP-SPACING'));
nodes.tvxV98Code.value='BNBC2020';nodes.tvxV98Code.dispatchEvent({type:'change'});assert.throws(()=>api.run(),/not implemented/i);
nodes.tvxV98Code.value='ACI19';nodes.tvxV98Code.dispatchEvent({type:'change'});
const report=api.buildReport(slab,{project:'QA RCC Project',acknowledgement:true});assert.match(api.reportHTML(report),/NOT A DESIGN CERTIFICATE/);
console.log('TERRAVEX v98 PANEL MOUNT / BEAM-COLUMN-SLAB UI API / CODE GATE: PASS');
