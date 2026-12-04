'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

// Load the production module without a browser DOM; all tests exercise the public read-only API.
const releasePath = path.join(__dirname, 'terravex-final-release-assurance-v117.js');
const api = require(releasePath);
assert.equal(api.version, '117.0.0');
assert.match(api.releaseLabel, /FINAL CONSOLIDATED RELEASE/);
assert.match(api.releaseBoundary, /NOT FOR CONSTRUCTION/);

// Static integration / release-shell checks (no external network required).
const rootDir = __dirname;
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
const workbench = fs.readFileSync(path.join(rootDir, 'advanced-workbench.js'), 'utf8');
const releasePolicy = JSON.parse(fs.readFileSync(path.join(rootDir, 'terravex-final-release-policy-v117.json'), 'utf8'));
assert.ok(indexHtml.includes('terravex-final-release-assurance-v117.js?v=117.0.0'));
assert.ok(indexHtml.includes('terravex-final-release-assurance-v117.css?v=117.0.0'));
assert.ok(serviceWorker.includes('terravex-apex-shell-v117-final-release-assurance'));
for (const name of ['terravex-final-release-assurance-v117.js','terravex-final-release-assurance-v117.css','terravex-final-release-policy-v117.json']) {
  assert.ok(serviceWorker.includes('./' + name), 'service worker must precache ' + name);
  assert.ok(workbench.includes("'" + name + "'"), 'PWA diagnostics must inspect ' + name);
  assert.ok(fs.existsSync(path.join(rootDir, name)), 'release asset must exist: ' + name);
}
assert.ok(workbench.includes('terravex-apex-shell-v117-final-release-assurance'));
assert.equal(releasePolicy.version, '117.0.0');
const shellBody = serviceWorker.split('const REQUIRED_SHELL = [', 2)[1].split('];', 1)[0];
const shellAssets = [...shellBody.matchAll(/["']\.\/([^"']+)["']/g)].map(m => m[1]);
const missingShell = shellAssets.filter(name => !fs.existsSync(path.join(rootDir, name)));
assert.deepEqual(missingShell, [], 'all required offline shell assets must exist');
const localRefs = [...indexHtml.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)].map(m => m[1].split(/[?#]/,1)[0]).filter(url => url && !/^(?:https?:|data:|\/\/|mailto:|javascript:)/i.test(url) && /\.(?:js|css|json|html|png|jpe?g|webp|svg|woff2?|ico|wasm)$/i.test(url));
const missingLocal = localRefs.filter(url => !fs.existsSync(path.join(rootDir, url.replace(/^\//,''))));
assert.deepEqual(missingLocal, [], 'all same-origin HTML assets must exist');

// Deterministic fingerprint and credential-key exclusion.
const fpA = api.fingerprint({b:2,a:1,apiKey:'should-not-affect-hash'});
const fpB = api.fingerprint({a:1,b:2,apiKey:'different-secret'});
assert.equal(fpA, fpB, 'stable fingerprint must sort keys and exclude credential-like fields');
assert.notEqual(api.fingerprint({a:1}), api.fingerprint({a:2}));
const scrubbed = api.safeClone({projectTitle:'Sample',accessToken:'private',nested:{password:'secret',floors:4},apiKey:'hidden'});
assert.equal(scrubbed.accessToken, undefined);
assert.equal(scrubbed.apiKey, undefined);
assert.equal(scrubbed.nested.password, undefined);
assert.equal(scrubbed.nested.floors, 4);

// Missing critical modules must produce a HOLD, never a false ready status.
for (const k of [
  'TERRAVEX_ENGINEERING_STUDIO','TERRAVEX_LIVE_3D_MONITOR','TERRAVEX_LIVE3D_VISUAL_STYLE_API',
  'TERRAVEX_MODEL_OUTPUT_ACCURACY_V116','TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113',
  'TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112'
]) delete global[k];
const missingInventory = api.moduleInventory();
assert.ok(missingInventory.some(x => x.critical && !x.complete));
const emptyRows = api.buildAuditRows({modules:missingInventory,modelAvailable:false,inputHealth:{invalidCount:0,duplicateIdCount:0},environment:{secureContext:false,webgl:'WEBGL UNAVAILABLE',webWorker:false,serviceWorkerSupported:false},runtimeErrors:[]});
assert.match(api.classify(emptyRows,{modules:missingInventory,modelAvailable:false}), /^HOLD/);

// Build a fully populated synthetic diagnostic payload and check status semantics.
const completeModules = missingInventory.map(x => ({...x,loaded:true,complete:true,missingMethods:[],status:'AVAILABLE'}));
const goodData = {
  modules:completeModules,
  modelAvailable:true,
  modelOutputAudit:{status:'PASS',revision:'MODEL-ABC',checks:[{status:'PASS'}],blockers:[],warnings:[]},
  computationalReview:{evaluation:{status:'WITHIN DECLARED SCOPE',findings:[]}},
  integratedReview:{status:'CHECKS COMPLETE WITHIN DECLARED SCOPE',findings:[]},
  geotechnicalAudit:{errors:0,warnings:0},
  floorAudit:{overallStatus:'COMPLETE',storeys:3},
  codeBasisAudit:{status:'DECLARED',missing:[],issues:[]},
  inputHealth:{invalidCount:0,duplicateIdCount:0},
  environment:{secureContext:true,webgl:'WEBGL2 AVAILABLE',webWorker:true,serviceWorkerSupported:true,serviceWorkerController:true},
  runtimeErrors:[],assetAudit:{checked:17,failed:0,items:[]},inputChangedDuringReview:false
};
const goodRows = api.buildAuditRows(goodData);
assert.equal(api.classify(goodRows,goodData),'READY FOR PROFESSIONAL REVIEW');
assert.doesNotMatch(api.classify(goodRows,goodData), /CONSTRUCTION APPROVED|SAFE FOR CONSTRUCTION/);

const blockedData = {...goodData,modelOutputAudit:{status:'BLOCKED',revision:'MODEL-ABC',checks:[],blockers:['footprint mismatch'],warnings:[]}};
assert.match(api.classify(api.buildAuditRows(blockedData),blockedData), /^HOLD/);
const staleData = {...goodData,inputChangedDuringReview:true};
assert.match(api.classify(api.buildAuditRows(staleData).concat([{severity:'block',status:'STALE'}]),staleData), /^HOLD/);

// Stub existing app modules and run the real orchestration; it must only run read-only review methods.
let solverCalled = false;
global.TERRAVEX_ENGINEERING_STUDIO = {
  getLatest: () => ({projectTitle:'Read-only QA fixture',floors:2,footprint:120,apiKey:'must-not-export'}),
  getPlanLayout: () => ({footprintPoints:[[0,0],[10,0],[10,12],[0,12]]})
};
global.TERRAVEX_LIVE_3D_MONITOR = {getViewGeometry:()=>({meshVertices:[1],lineVertices:[1]}),getStatus:()=>({}),refresh:()=>true};
global.TERRAVEX_LIVE3D_VISUAL_STYLE_API = {styleDefinition:()=>({id:'solid'}),makePlanDxf(){},make3dDxf(){},makeSvg(){},buildReport(){}};
global.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116 = {runAudit:()=>({status:'PASS WITH LIMITATIONS',revision:'MODEL-ABC',checks:[{status:'PASS'}],blockers:[],warnings:['concept-only']}),getLastAudit:()=>({revision:'MODEL-ABC'}),exportEvidence(){}};
let fp = 'FINGERPRINT-1';
global.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113 = {
  currentInputFingerprint:()=>fp,
  runReview:async()=>({evaluation:{status:'PRELIMINARY · OPEN ITEMS',findings:[{severity:'warning'}]}}),
  getStatus:()=>({lastReviewStatus:'PRELIMINARY · OPEN ITEMS'}),
  auditCodeBasis:()=>({status:'INCOMPLETE',missing:['jurisdiction'],issues:['missing code basis']}),
  collectBasisFromUI:()=>({jurisdiction:'UNSELECTED'})
};
global.TERRAVEX_ENGINEERING_INTELLIGENCE_CORE_V112 = {
  runIntegratedReview:async()=>({status:'CHECKS COMPLETE · OPEN ITEMS',findings:[{severity:'warning'}]}),
  getStatus:()=>({lastStatus:'CHECKS COMPLETE · OPEN ITEMS'}),getSnapshot:()=>({})
};
global.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109 = {getData:()=>({boreholes:[]}),auditProject:()=>({errors:0,warnings:1})};
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111 = {floorAudit:()=>({overallStatus:'REVIEW · FLOOR SCHEDULE NOT FRESH',storeys:2}),getSnapshot:()=>({floors:[]})};
global.TERRAVEX_ENGINEERING_SOLVER_CORE = {getState:()=>({}),getRegistry:()=>[],runEligibleAnalyses:()=>{solverCalled=true;}};
(async()=>{
  const audit = await api.runFinalAudit();
  assert.ok(audit && audit.rows.length >= 10);
  assert.equal(audit.modelRevision,'MODEL-ABC');
  assert.notEqual(audit.status,'READY FOR PROFESSIONAL REVIEW','open code/geotechnical/floor limitations must keep release preliminary');
  assert.equal(solverCalled,false,'final read-only release review must not start structural solver jobs');
  const backup = api.collectProjectSnapshot();
  assert.equal(backup.project.section01Model.apiKey,undefined,'backup must exclude credential-like keys');
  assert.equal(backup.project.section01Model.projectTitle,'Read-only QA fixture');
  const manifest=api.buildManifest();
  assert.equal(manifest.releaseVersion,'117.0.0');
  assert.match(manifest.releaseBoundary,/NOT FOR CONSTRUCTION/);
  assert.ok(manifest.moduleInventory.length >= 15);
  console.log(`PASS · v117 release assurance · static HTML/PWA integration · ${shellAssets.length} service-worker assets · ${localRefs.length} local HTML references · deterministic fingerprint · credential redaction · critical-module HOLD · stale gates · read-only orchestration · no solver mutation · project backup · release manifest`);
})().catch(err=>{console.error(err);process.exitCode=1;});
