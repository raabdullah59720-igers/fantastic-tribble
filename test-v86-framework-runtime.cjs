'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'../REPLACE_IN_PROJECT_ROOT');
class Element {
  constructor(id=''){this.id=id;this.dataset={};this.style={};this.listeners={};this.children=[];this.className='';this.textContent='';this.innerHTML='';this.disabled=false;this.value='';}
  addEventListener(type,fn){this.listeners[type]=fn;}
  setAttribute(k,v){this[k]=v;}
  appendChild(el){this.children.push(el);el.parentElement=this;}
  remove(){}
  focus(){}
  scrollIntoView(){}
  getBoundingClientRect(){return {width:600,height:320};}
  closest(){return null;}
  querySelector(){return null;}
  querySelectorAll(){return [];}
}
const elements=new Map();
const rootEl=new Element('page-engworkspace');elements.set(rootEl.id,rootEl);
const document={
  readyState:'complete',body:new Element('body'),baseURI:'https://example.test/',
  getElementById(id){return elements.get(id)||null;},
  createElement(tag){const el=new Element();el.tagName=tag.toUpperCase();return el;},
  querySelector(){return null;},querySelectorAll(){return [];},
  addEventListener(){},dispatchEvent(){},
};
// Keep dynamically appended panels available under their IDs.
rootEl.appendChild=function(el){this.children.push(el);el.parentElement=this;elements.set(el.id,el);};
const events={};
const window={
  TERRAVEX_ENGINEERING_WORKSPACE:{
    getDisciplineSnapshot:()=>({project:'V86 QA Project',files:[],selectedFileId:null,selectedDxfName:null}),
    runAudit:()=>({status:'COMPLETED'}),
  },
  TERRAVEX_SITE_ASSESSMENT:{getReportData:()=>({status:'PRELIMINARY',terrain:{status:'AVAILABLE'},soilContext:{status:'AVAILABLE'},hydrology:{status:'AVAILABLE'},satelliteScenes:{sentinel1:{status:'AVAILABLE'},sentinel2:{status:'AVAILABLE'}}}),renderReportSection:()=>'<section>QA SITE EVIDENCE</section>',getStatus:()=>({enabled:false,hasReport:true})},
  TERRAVEX_ENGINEERING_ACCURACY:{
    runBenchmarks:async()=>({status:'PASSED',passed:44,failed:0,skipped:0}),
    runFullAudit:()=>({overallStatus:'REVIEW_REQUIRED'}),
    getLatestAudit:()=>({overallStatus:'REVIEW_REQUIRED',stale:false}),
    getLatestBenchmarks:()=>({status:'PASSED',passed:44,failed:0,skipped:0,results:[]}),
  },
  TERRAVEX_ENGINEERING_SOLVER_CORE:{getState:()=>({version:'test',workerReady:false,workerError:'not ready',jobs:[]})},
  TERRAVEX_ENGINEERING_AUTOMATION:{version:'test',getStudioAudit:()=>null,getWorkspaceSnapshot:()=>null},
  addEventListener(type,fn){(events[type]??=[]).push(fn);},
  dispatchEvent(event){for(const fn of events[event.type]||[])fn(event);},
};
class CustomEvent {constructor(type,opts={}){this.type=type;this.detail=opts.detail;}}
const sessionStore=new Map();
const context={window,document,console,CustomEvent,Event:CustomEvent,sessionStorage:{getItem:k=>sessionStore.get(k)||null,setItem:(k,v)=>sessionStore.set(k,v)},URL,Blob,Date,Math,Number,String,Object,Array,Set,Map,Promise,JSON,Intl,AbortController,setTimeout,clearTimeout,requestAnimationFrame:()=>1,cancelAnimationFrame(){},navigator:{geolocation:{calls:0,getCurrentPosition(){this.calls++;}}}};
for(const f of ['engineering-project-component-studio.js','engineering-intelligence-framework.js']){
  vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),context,{filename:f});
}
assert.ok(window.TERRAVEX_PROJECT_COMPONENT_STUDIO,'Component Studio API exposed');
assert.ok(window.TERRAVEX_ENGINEERING_INTELLIGENCE,'Engineering Intelligence API exposed');
assert.equal(window.TERRAVEX_PROJECT_COMPONENT_STUDIO.getSchedule().components.length,3);
assert.deepEqual(window.TERRAVEX_PROJECT_COMPONENT_STUDIO.getSchedule().components.map(x=>x.component),['door','window','stair']);
assert.ok(elements.get('tvxProjectComponentStudio').innerHTML.includes('DOOR COMPONENT MONITOR'));
assert.ok(elements.get('tvxProjectComponentStudio').innerHTML.includes('WINDOW SOURCE MONITOR'));
assert.ok(elements.get('tvxProjectComponentStudio').innerHTML.includes('STAIR SOURCE MONITOR'));
assert.ok(elements.get('tvxProjectComponentStudio').innerHTML.includes('data-cps-upload="door"'));
assert.ok(elements.get('tvxProjectComponentStudio').innerHTML.includes('data-cps-upload="window"'));
assert.ok(elements.get('tvxProjectComponentStudio').innerHTML.includes('data-cps-upload="stair"'));
const model=window.TERRAVEX_ENGINEERING_INTELLIGENCE.getMasterModel();
assert.equal(model.project.name,'V86 QA Project');
assert.equal(model.componentSchedules.components.length,3);
assert.equal(model.satelliteAndRemoteEvidence.status,'PRELIMINARY');
assert.equal(model.governance.locationPermissionRequestedByFramework,false);
const report=window.TERRAVEX_ENGINEERING_INTELLIGENCE.renderReportSection();
assert.ok(report.includes('TERRAVEX ENGINEERING INTELLIGENCE & DATA VERIFICATION REPORT'));
assert.ok(report.includes('QA SITE EVIDENCE'));
assert.ok(report.includes('Door / Window / Stair Dimension Schedules'));
(async()=>{
  const flow=await window.TERRAVEX_ENGINEERING_INTELLIGENCE.runAutomatedWorkflow();
  assert.ok(flow.results.some(x=>x.module==='Workspace source audit'&&x.status==='COMPLETED'));
  assert.ok(flow.results.some(x=>x.module==='Numerical benchmark suite'&&x.status==='PASSED'));
  assert.ok(flow.results.some(x=>x.module==='Satellite / site assessment'&&x.status==='EXISTING_USER_AUTHORIZED_REPORT_INCLUDED'));
  assert.equal(context.navigator.geolocation.calls,0,'framework must not silently request location');
  console.log('V86 RUNTIME QA: PASS · component monitors 3/3 · master data model · satellite provenance inclusion · automated workflow · no implicit location request');
})().catch(e=>{console.error(e);process.exitCode=1;});
