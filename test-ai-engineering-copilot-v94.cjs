'use strict';
const assert=require('node:assert/strict');
const Copilot=require('./engineering-ai-copilot-v94.js');
let passed=0;
function test(name,fn){fn();passed++;console.log(`PASS ${passed} - ${name}`);}
test('English command routing is explicit and deterministic',()=>{
 assert.equal(Copilot.parseCommand('inspect project').intent,'inspect');
 assert.equal(Copilot.parseCommand('run structural analysis').intent,'solver');
 assert.equal(Copilot.parseCommand('run clash detection').intent,'clash');
 assert.equal(Copilot.parseCommand('sync BOQ').intent,'boq');
 assert.equal(Copilot.parseCommand('generate final report').intent,'report');
 assert.equal(Copilot.parseCommand('refresh monitors').intent,'refresh');
 assert.equal(Copilot.parseCommand('run full workflow').intent,'workflow');
});
test('Bangla command routing covers supported inspection, solver, clash and report phrases',()=>{
 assert.equal(Copilot.parseCommand('প্রজেক্ট পরীক্ষা করো').intent,'inspect');
 assert.equal(Copilot.parseCommand('স্ট্রাকচারাল বিশ্লেষণ চালাও').intent,'solver');
 assert.equal(Copilot.parseCommand('ক্ল্যাশ পরীক্ষা করো').intent,'clash');
 assert.equal(Copilot.parseCommand('রিপোর্ট তৈরি করো').intent,'report');
});
test('unknown/ambiguous commands do not dispatch an action',()=>{
 assert.equal(Copilot.parseCommand('make the building better').intent,'unknown');
 assert.equal(Copilot.parseCommand('').intent,'empty');
});
test('destructive or approval-like requests are restricted',()=>{
 const x=Copilot.parseCommand('delete beam 4 and approve construction');
 assert.equal(x.intent,'unsupported');assert.equal(x.mutating,true);
});
test('project readiness detects a complete structural model',()=>{
 const m={nodes:[{id:'n1',support:'pin'},{id:'n2',support:'rollerY'}],members:[{id:'m1',E_GPa:200,A_mm2:1000,I_mm4:100000}],combos:[{id:'c1'}]};
 const r=Copilot.inspectReadiness({structural:{model:m},solids:{current:2},sources:[{},{}],geometry:{pathCount:4}});
 assert.equal(r.structuralReady,true);assert.equal(r.solidCount,2);assert.equal(r.sourceCount,2);assert.equal(r.issues.length,0);
});
test('project readiness identifies missing section properties/supports',()=>{
 const m={nodes:[{id:'n1',support:'free'},{id:'n2',support:'free'}],members:[{id:'m1',E_GPa:0,A_mm2:1000,I_mm4:0}],combos:[]};
 const r=Copilot.inspectReadiness({structural:{model:m},solids:{current:0},sources:[],geometry:null});
 assert.equal(r.structuralReady,false);assert.equal(r.missingMembers.length,1);assert.ok(r.issues.length>=3);
});
test('readiness safely handles missing modules/model',()=>{
 const r=Copilot.inspectReadiness({});assert.equal(r.structuralReady,false);assert.equal(r.nodeCount,0);assert.equal(r.memberCount,0);
});
test('workflow manifest is traceable and explicitly labels local orchestration',()=>{
 const m=Copilot.buildWorkflowManifest({project:'QA Project',steps:[{title:'solver',status:'SKIPPED'}],modules:{solver:true}});
 assert.equal(m.project,'QA Project');assert.equal(m.executionMode,'LOCAL_DETERMINISTIC_ORCHESTRATION_NO_HOSTED_LLM');assert.equal(m.steps[0].status,'SKIPPED');assert.ok(m.limitations.length>=3);
});
test('CSV output quotes cells and neutralizes spreadsheet formula injection',()=>{
 const csv=Copilot.toCsv(['name','qty'],[{name:'=HYPERLINK("x")',qty:3}]);
 assert.match(csv,/^\uFEFF/);assert.match(csv,/'=HYPERLINK/);assert.match(csv,/"3"/);
});
test('message input is bounded and normalized',()=>{
 assert.equal(Copilot.parseCommand('  PROJECT STATUS!!!  ').intent,'inspect');
 assert.equal(Copilot.parseCommand('help').intent,'help');
});
console.log(`TERRAVEX v94 COPILOT TESTS: ${passed}/10 PASSED`);
