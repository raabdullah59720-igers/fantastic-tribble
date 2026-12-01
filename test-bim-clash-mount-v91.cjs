'use strict';
const assert=require('node:assert/strict');
const V91=require('./engineering-bim-clash-engine-v91.js');
class Node{
 constructor(id=''){this.id=id;this.textContent='';this.innerHTML='';this.value='';this.checked=false;this.className='';this.style={};this.dataset={};this.listeners={};this.width=640;this.height=360;this.parentElement=null;this.disabled=false;this.tagName='DIV';}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f);}
 fire(n,e={}){for(const f of this.listeners[n]||[])f({target:this,preventDefault(){},...e});}
 closest(sel){return sel==='.tvx-aew-monitor'?nodes.monitor:null;}
 insertAdjacentHTML(_where,html){for(const m of html.matchAll(/id="([^"]+)"/g))nodes[m[1]]=nodes[m[1]]||new Node(m[1]);}
 getBoundingClientRect(){return {left:0,top:0,width:640,height:360};}
 getContext(){return ctx;}
 setAttribute(){}
 appendChild(n){n.parentElement=this;this.children??=[];this.children.push(n);}
 remove(){}
}
const ctx={fills:0,strokes:0,labels:0,setTransform(){},clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){this.strokes++;},stroke(){this.strokes++;},fill(){this.fills++;},arc(){},fillText(){this.labels++;},setLineDash(){}};
const ids=['tvxAew3dCanvas','tvxV90Controls'];const nodes={};for(const id of ids)nodes[id]=new Node(id);
nodes.monitor=new Node('monitor');nodes.monitor.insertAdjacentHTML=Node.prototype.insertAdjacentHTML;
const parent=new Node('canvasWrap');parent.style.position='relative';nodes.tvxAew3dCanvas.parentElement=parent;
nodes.tvxAew3dCanvas.getBoundingClientRect=()=>({left:0,top:0,width:640,height:360});
const windowListeners={};let model;
function cube(id,x0,x1){return {id,name:id,layer:'L-'+id,sourcePathId:'P-'+id,status:'CURRENT',visible:true,vertices:[[x0,0,0],[x1,0,0],[x1,1,0],[x0,1,0],[x0,0,1],[x1,0,1],[x1,1,1],[x0,1,1]],faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],volume:x1-x0,units:'Metres'};}
model={name:'V91 integration QA',units:'Metres',solids:[cube('A',0,1),cube('B',.5,1.5)]};
const api={getGeometryDocument:()=>JSON.parse(JSON.stringify(model))};
const solidApi={getRenderState:()=>({camera:{},bounds:{min:[0,0,0],max:[2,2,2]},width:640,height:360}),projectPoint:p=>({x:100+p[0]*20,y:100+p[1]*20,depth:p[2]}),render(){for(const f of windowListeners['tvx:v90-rendered']||[])f({type:'tvx:v90-rendered'});}};
const document={readyState:'complete',getElementById:id=>nodes[id]||null,createElement:tag=>new Node(tag),body:{appendChild(){}}};
const root={document,TERRAVEX_AEC_WORKBENCH:api,TERRAVEX_SOLID_MODEL_ENGINE_V90:solidApi,devicePixelRatio:1,URL:{createObjectURL:()=> 'blob:qa',revokeObjectURL(){}},getComputedStyle:()=>({position:'relative'}),addEventListener:(n,f)=>(windowListeners[n]??=[]).push(f),dispatchEvent:e=>{for(const f of windowListeners[e.type]||[])f(e);return true;},confirm:()=>true,setTimeout};
V91.mount(root);
assert.equal(root.TERRAVEX_BIM_CLASH_ENGINE_V91.version,'91.0.0');
assert.match(nodes.tvxV91ObjectRegister.innerHTML,/A/);assert.match(nodes.tvxV91ObjectRegister.innerHTML,/B/);
nodes.tvxV91Run.fire('click');
assert.equal(nodes.tvxV91MeshCount.textContent,'1');assert.equal(nodes.tvxV91PairsCount.textContent,'1');assert.match(nodes.tvxV91Issues.innerHTML,/MESH SURFACE CONTACT/);
const issueId=root.TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot().issues[0].id;
nodes.tvxV91Issues.fire('click',{target:{closest:()=>({dataset:{v91Issue:issueId}})}});
assert.match(nodes.tvxV91Selected.textContent,/orange = A, cyan = B/);assert.ok(ctx.strokes>0);assert.ok(nodes.tvxAew3dCanvas.parentElement.children.length===1);
// A shared model update invalidates old issue findings.
model.solids[1]=cube('B',4,5);root.dispatchEvent({type:'tvx:aew-workbench-rendered'});
assert.equal(root.TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot(),null);assert.match(nodes.tvxV91Status.textContent,/MODEL CHANGED/);
console.log('TERRAVEX V91 MOUNT / UI / OVERLAY / INVALIDATION TESTS: PASS');
console.log(JSON.stringify({objectRegister:'rendered',meshIssueCount:1,issueSelection:'PASS',viewportAabbOverlay:ctx.strokes>0?'PASS':'FAIL',modelChangeInvalidation:'PASS'}));
