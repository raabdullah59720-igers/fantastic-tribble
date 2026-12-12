#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const repo = path.resolve(process.argv[2] || process.cwd());
const requireRepo = name => require(path.join(repo, name));
const solver = requireRepo('engineering-structural-analysis-engine-v92.js');
const core = requireRepo('engineering-analysis-verification-center-v162.js');
const builder = requireRepo('engineering-analysis-verification-center-v163.js');
const v164 = requireRepo('engineering-load-combination-envelope-v164.js');
let passed = 0;
function test(name, fn) { fn(); passed++; process.stdout.write(`PASS ${String(passed).padStart(2,'0')} ${name}\n`); }
function expectThrow(fn, pattern) { assert.throws(fn, pattern); }

const baseConfig = {
  title:'v164 QA one-bay portal frame', project:'v164 QA fixture', preparedBy:'Automated QA fixture',
  bays:1, storeys:1, bayWidthM:6, storeyHeightM:3.2, baseSupport:'fixed',
  columns:{E_GPa:25,A_mm2:300000,I_mm4:900000000,depth_mm:600},
  beams:{E_GPa:25,A_mm2:250000,I_mm4:500000000,depth_mm:500},
  qDkNm:8,qLkNm:4,windFxKN:2,factorD:1,factorL:0,factorW:0
};
const model = builder.buildPortalFrameModel(baseConfig);
const combos = [
  {name:'D only QA',D:1,L:0,W:0},
  {name:'D plus L QA',D:1.2,L:1.6,W:0},
  {name:'Reverse wind QA',D:0.9,L:0,W:-1},
  {name:'Positive wind QA',D:0.9,L:0,W:1}
];

test('v164 exposes expected version and 12-combination ceiling', () => {
  assert.equal(v164.version,'164.0.0');
  assert.equal(v164.MAX_COMBINATIONS,12);
});
test('audit identifies a connected generated frame and solver limits', () => {
  const a=v164.auditModel(model);
  assert.notEqual(a.status,'BLOCKED');
  assert.equal(a.nodeCount,4);
  assert.equal(a.memberCount,3);
  assert.equal(a.componentCount,1);
  assert.deepEqual(a.orphanNodeIds,[]);
});
test('audit flags isolated node as a connectivity CHECK', () => {
  const broken=JSON.parse(JSON.stringify(model));
  broken.nodes.push({id:'ORPHAN',x:99,y:99,support:'free',loads:[]});
  const a=v164.auditModel(broken);
  assert.equal(a.status,'CHECK');
  assert.ok(a.orphanNodeIds.includes('ORPHAN'));
});
test('audit blocks a non-finite node coordinate', () => {
  const broken=JSON.parse(JSON.stringify(model));
  broken.nodes[0].x=Infinity;
  const a=v164.auditModel(broken);
  assert.equal(a.status,'BLOCKED');
});
test('validates signed wind factors for reverse wind direction', () => {
  const v=v164.validateCombinationRows(combos,model);
  assert.equal(v.length,4);
  assert.equal(v[2].W,-1);
});
test('accepts the solver maximum of exactly 12 unique combinations', () => {
  const twelve=Array.from({length:12},(_,i)=>({name:`COMBO ${i+1}`,D:1,L:i/10,W:(i%2?1:-1)}));
  assert.equal(v164.validateCombinationRows(twelve,model).length,12);
});
test('rejects more than 12 combinations', () => {
  const many=Array.from({length:13},(_,i)=>({name:`C${i}`,D:1,L:0,W:0}));
  expectThrow(()=>v164.validateCombinationRows(many,model),/Maximum 12/);
});
test('rejects duplicate combination names', () => {
  expectThrow(()=>v164.validateCombinationRows([{name:'Same',D:1},{name:'same',D:1}],model),/duplicated/);
});
test('rejects negative D or L factors', () => {
  expectThrow(()=>v164.validateCombinationRows([{name:'Bad D',D:-1}],model),/D and L factors/);
  expectThrow(()=>v164.validateCombinationRows([{name:'Bad L',D:0,L:-1}],model),/D and L factors/);
});
test('rejects all-zero and unused load combinations', () => {
  expectThrow(()=>v164.validateCombinationRows([{name:'Zero',D:0,L:0,W:0}],model),/non-zero/);
  const noLoads={nodes:model.nodes.map(n=>({...n,loads:[]})),members:model.members.map(m=>({...m,udl:{D:0,L:0,W:0},pointLoads:[]}))};
  expectThrow(()=>v164.validateCombinationRows([{name:'No load',D:0,L:0,W:1}],noLoads),/activates no load case/);
});
test('rejects non-finite combination factors', () => {
  expectThrow(()=>v164.validateCombinationRows([{name:'NaN',D:1,L:0,W:'NaN'}],model),/finite number/);
});
test('modelWithCombinations preserves geometry and records user-defined factor basis', () => {
  const next=v164.modelWithCombinations(model,combos);
  assert.equal(next.nodes.length,model.nodes.length);
  assert.equal(next.members.length,model.members.length);
  assert.equal(next.combos.length,4);
  assert.match(next.combinationMatrix.status,/NOT AUTOMATICALLY CODE PRESCRIBED/);
});
let analysis;
test('runs existing v92 solver with all requested combinations', () => {
  analysis=v164.analyzeCombinationMatrix(model,combos,solver,core);
  assert.equal(analysis.report.results.length,4);
  assert.equal(analysis.model.combos.length,4);
  assert.equal(analysis.finiteResponses,true);
});
test('negative wind factor reverses lateral response direction', () => {
  const positive=analysis.report.results.find(r=>r.combo.name==='Positive wind QA');
  const negative=analysis.report.results.find(r=>r.combo.name==='Reverse wind QA');
  const px=positive.nodeResults.filter(n=>n.y>0).reduce((sum,n)=>sum+n.ux,0)/2;
  const nx=negative.nodeResults.filter(n=>n.y>0).reduce((sum,n)=>sum+n.ux,0)/2;
  assert.ok(px>0 && nx<0);
  assert.ok(Math.abs(px+nx)<1e-10);
});
test('computes per-combination equilibrium evidence', () => {
  assert.equal(analysis.equilibrium.length,4);
  assert.ok(analysis.equilibrium.every(x=>x.status==='PASS' && x.evidenceComplete));
});
test('builds member demand envelopes with governing combinations', () => {
  assert.equal(analysis.memberEnvelopes.length,model.members.length);
  for(const item of analysis.memberEnvelopes) {
    assert.ok(Number.isFinite(item.momentKNm.value));
    assert.ok(item.momentKNm.combination);
    assert.ok(Number.isFinite(item.shearKN.value));
    assert.ok(Number.isFinite(item.axialKN.value));
  }
});
test('computes inter-storey horizontal drift demand from frame node displacements', () => {
  assert.ok(analysis.storeyDrift.length >= 2);
  assert.ok(analysis.storeyDrift.every(d=>Number.isFinite(d.driftRatio) && d.heightM>0));
});
test('exports envelope CSV with governing combination column', () => {
  const csv=v164.envelopeCsv(analysis);
  assert.match(csv,/Governing Combination/);
  assert.match(csv,/STOREY-DRIFT/);
  assert.match(csv,/Max absolute moment/);
});
test('exports a traceable HTML report with explicit engineering limitations', () => {
  const html=v164.combinationReportHtml(analysis);
  assert.match(html,/NOT FOR CONSTRUCTION/);
  assert.match(html,/user-defined combination matrix/i);
  assert.match(html,/not a complete 3D building analysis/i);
  assert.match(html,/Inter-storey drift demand/i);
});
test('analysis status never labels code compliance or global accuracy', () => {
  assert.equal(analysis.status,'RESPONSE CHECKS PASS');
  const html=v164.combinationReportHtml(analysis);
  assert.doesNotMatch(html,/90%\+ accuracy achieved/i);
  assert.doesNotMatch(html,/CODE COMPLIANT/i);
  assert.match(html,/RESPONSE CHECKS PASS/);
});


test('index.html loads v164 CSS and JS after v162/v163 dependencies', () => {
  const html=fs.readFileSync(path.join(repo,'index.html'),'utf8');
  assert.ok(html.includes('engineering-load-combination-envelope-v164.css?v=164.0.0'));
  assert.ok(html.includes('engineering-load-combination-envelope-v164.js?v=164.0.0'));
  assert.ok(html.indexOf('engineering-analysis-verification-center-v162.js') < html.indexOf('engineering-analysis-verification-center-v163.js'));
  assert.ok(html.indexOf('engineering-analysis-verification-center-v163.js') < html.indexOf('engineering-load-combination-envelope-v164.js'));
  assert.ok(html.includes('v164 Load Combination Matrix'));
});
test('service worker cache is versioned and includes v164 assets', () => {
  const sw=fs.readFileSync(path.join(repo,'sw.js'),'utf8');
  assert.match(sw,/terravex-apex-shell-v164-0-0/);
  assert.ok(sw.includes('./engineering-load-combination-envelope-v164.js'));
  assert.ok(sw.includes('./engineering-load-combination-envelope-v164.css'));
});
test('source builder and workspace changes have stale-result invalidation wiring', () => {
  const js=fs.readFileSync(path.join(repo,'engineering-load-combination-envelope-v164.js'),'utf8');
  assert.match(js,/function markStale\(/);
  assert.match(js,/tvx:engineering-workspace-updated/);
  assert.match(js,/SOURCE MODEL STALE/);
  assert.match(js,/if\(state\.stale\)throw new Error/);
});
test('index.html contains unique element IDs after integration', () => {
  const html=fs.readFileSync(path.join(repo,'index.html'),'utf8');
  const ids=[...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);
  const duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index);
  assert.deepEqual([...new Set(duplicates)],[]);
});

process.stdout.write(`\n${passed}/24 v164 QA tests passed.\n`);
