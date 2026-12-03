'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('./engineering-intelligence-verification-core-v112.js');

assert.equal(api.version, '112.0.0');

// Deterministic, key-order-independent fingerprints.
assert.equal(api.fingerprint({a:1,b:{x:2,y:3}}), api.fingerprint({b:{y:3,x:2},a:1}));
assert.notEqual(api.fingerprint({a:1}), api.fingerprint({a:2}));

// Missing inputs must never be promoted to a project-wide pass.
const empty = {
  integrations:{engineeringStudio:false,mansionStudio:false,accuracyVerifier:false,geotechnicalCore:false,solverCore:false,intelligenceFramework:false,projectWorkspace:false,floorCoordination:false},
  project:{modelAvailable:false}, nativeConstraints:{checked:0,invalid:0},
  accuracy:{status:'NOT RUN',stale:false,auditAvailable:false,benchmarkStatus:'NOT RUN',rows:0},
  geotechnical:{status:'UNAVAILABLE',totalRecords:0,counts:{},audit:null},
  solver:{workerReady:false,workerError:'',queueLength:0,activeJob:null,stale:false,remoteConnected:false,registry:[],jobs:[]},
  design:{analysisFresh:null,configurationMatches:null}, workspace:{fileCount:0,files:[]},
  floorCoordination:{status:'NOT CONNECTED',storeys:0}, intelligence:{status:'NOT CONNECTED'}, currentInputFingerprint:'abc'
};
const emptyEval = api.evaluateSnapshot(empty);
assert.match(emptyEval.overallStatus, /PRELIMINARY|REVIEW REQUIRED/);
assert.ok(emptyEval.findings.some(x => x.id === 'MODEL' && /NOT AVAILABLE/.test(x.status)));
assert.ok(emptyEval.findings.some(x => x.id === 'GEOTECH'));

// Stale and invalid-input conditions must raise review status.
const stale = structuredClone(empty);
stale.project.modelAvailable = true;
stale.project.model = {floors:5,footprintM2:500,gfaM2:2500};
stale.accuracy = {status:'CHECKS PASSED',stale:true,auditAvailable:true,benchmarkStatus:'PASS',rows:5};
stale.geotechnical = {status:'READY',totalRecords:20,counts:{boreholes:2},audit:{errors:0,warnings:0,issues:[]}};
stale.nativeConstraints = {checked:25,invalid:1,items:[{id:'test',message:'bad value'}]};
const staleEval = api.evaluateSnapshot(stale);
assert.equal(staleEval.overallStatus, 'REVIEW REQUIRED');
assert.ok(staleEval.findings.some(x => x.id === 'FORM' && x.severity === 'error'));

// Registry search is local, deterministic metadata search, not an external request.
const registry = {
  domains:[{id:'ENG-GEOTECH',name:'Geotechnical Engineering',topics:['SPT','CPT','pile settlement']}],
  references:[{id:'BNBC',title:'Bangladesh National Building Code',authority:'Government of Bangladesh',topics:['structural','geotechnical'],url:'https://example.invalid/bnbc'}],
  workflows:[{id:'WF-04',name:'Independent numerical QA',scope:'known answer benchmark'}]
};
assert.equal(api.searchKnowledge('SPT', registry).length, 1);
assert.equal(api.searchKnowledge('BNBC', registry)[0].id, 'BNBC');
assert.equal(api.searchKnowledge('nonexistent', registry).length, 0);

const report = api.buildReport(empty, {workflow:'TEST',status:'PRELIMINARY'});
assert.equal(report.schema, 'TERRAVEX-ENGINEERING-INTELLIGENCE-VERIFICATION-REPORT-v112');
assert.ok(Array.isArray(report.findings));
assert.ok(report.limitations.length >= 5);

// Static integration, cache and required-shell checks.
const index = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const sw = fs.readFileSync(path.join(__dirname,'sw.js'),'utf8');
const adv = fs.readFileSync(path.join(__dirname,'advanced-workbench.js'),'utf8');
assert.ok(index.includes('engineering-intelligence-verification-core-v112.css?v=112.0.0'));
assert.ok(index.includes('engineering-intelligence-verification-core-v112.js?v=112.0.0'));
assert.ok(sw.includes('terravex-apex-shell-v112-engineering-intelligence-verification'));
for (const f of ['engineering-intelligence-verification-core-v112.js','engineering-intelligence-verification-core-v112.css','engineering-knowledge-registry-v112.json']) {
  assert.ok(sw.includes('./'+f), 'service worker missing '+f);
  assert.ok(adv.includes("'"+f+"'"), 'PWA diagnostics missing '+f);
  assert.ok(fs.existsSync(path.join(__dirname,f)), 'file missing '+f);
}
assert.ok(!sw.includes('terravex-apex-shell-v111-main-autodesk-floor-coordination'));

console.log('PASS · v112 module unit and integration assertions');
