'use strict';
const assert=require('node:assert/strict');
const V=require('./engineering-unified-civil-structural-intelligence-v100.js');
let passed=0;
function test(name,fn){fn();passed++;console.log(`PASS ${passed} - ${name}`);}
const model={title:'Test Frame',nodes:[{id:'N1',x:0,y:0,support:'pin'},{id:'N2',x:6,y:0,support:'rollerY'},{id:'N3',x:3,y:0,support:'free'}],members:[{id:'M1',ni:'N1',nj:'N2'}],combos:[{id:'SLS1',name:'SLS dead + live'}]};
const report={results:[{combo:{id:'SLS1',name:'SLS dead + live'},nodeResults:[{id:'N1',rx:-5,ry:120,rm:8},{id:'N2',rx:5,ry:120,rm:-8}]}]};
const base={model,report,nodeId:'N1',comboId:'SLS1',frameXAxisToFootingAxis:'B',loadReference:'SLS-COMB-01',confirmServiceability:true};
test('compressive support reaction maps to positive footing N and opposite horizontal action',()=>{const x=V.prepareSupportReactionTransfer(base);assert.equal(x.foundationActions.NkN,120);assert.equal(x.foundationActions.upliftkN,0);assert.equal(x.foundationActions.HxkN,5);assert.equal(x.foundationActions.HykN,null);assert.equal(x.nonTransferred.Mz_kNm,8);});
test('frame X may be explicitly mapped to footing L axis',()=>{const x=V.prepareSupportReactionTransfer({...base,frameXAxisToFootingAxis:'L'});assert.equal(x.foundationActions.HxkN,null);assert.equal(x.foundationActions.HykN,5);});
test('negative vertical reaction maps to uplift rather than compression',()=>{const r={results:[{combo:{id:'SLS1',name:'SLS'},nodeResults:[{id:'N1',rx:0,ry:-22,rm:0}]}]};const x=V.prepareSupportReactionTransfer({...base,report:r});assert.equal(x.foundationActions.NkN,0);assert.equal(x.foundationActions.upliftkN,22);});
test('unrestrained node is rejected',()=>{assert.throws(()=>V.prepareSupportReactionTransfer({...base,nodeId:'N3'}),/FREE/i);});
test('missing support node is rejected',()=>{assert.throws(()=>V.prepareSupportReactionTransfer({...base,nodeId:'NX'}),/does not exist/i);});
test('missing or stale combination is rejected',()=>{assert.throws(()=>V.prepareSupportReactionTransfer({...base,comboId:'ULS-X'}),/not present/i);});
test('SLS suitability requires explicit user confirmation',()=>{assert.throws(()=>V.prepareSupportReactionTransfer({...base,confirmServiceability:false}),/Confirm/i);});
test('traceable load reference is mandatory',()=>{assert.throws(()=>V.prepareSupportReactionTransfer({...base,loadReference:''}),/reference/i);});
test('axis mapping must be explicit',()=>{assert.throws(()=>V.prepareSupportReactionTransfer({...base,frameXAxisToFootingAxis:'Z'}),/B or L/i);});
test('zero vertical reaction cannot be transferred as footing axial input',()=>{const r={results:[{combo:{id:'SLS1'},nodeResults:[{id:'N1',rx:0,ry:0,rm:0}]}]};assert.throws(()=>V.prepareSupportReactionTransfer({...base,report:r}),/no vertical reaction/i);});
test('non-finite reaction values are rejected',()=>{const r={results:[{combo:{id:'SLS1'},nodeResults:[{id:'N1',rx:NaN,ry:1,rm:0}]}]};assert.throws(()=>V.prepareSupportReactionTransfer({...base,report:r}),/finite/i);});

test('support reaction transfer freshness invalidates after structural model changes',()=>{const x=V.prepareSupportReactionTransfer(base);assert.equal(V.isTransferFresh(x,model,report),true);const changed=JSON.parse(JSON.stringify(model));changed.nodes[1].x=7;assert.equal(V.isTransferFresh(x,changed,report),false);});
test('structural change impact graph identifies potential dependent modules',()=>{const x=V.moduleImpact(['structural']);assert.ok(x.potentiallyAffected.includes('foundationLoadTransfer'));assert.ok(x.potentiallyAffected.includes('steel'));assert.ok(x.potentiallyAffected.includes('rcc'));assert.ok(x.potentiallyAffected.includes('reports'));});
test('revision comparison detects changed module fingerprints',()=>{const c=V.compareRevision({capturedAt:'T0',fingerprints:{cad:'a',structural:'b'}},{generatedAt:'T1',fingerprints:{cad:'a',structural:'c'}});assert.equal(c.status,'CHANGES_DETECTED');assert.deepEqual(c.changedModules,['structural']);});
test('revision comparison reports unchanged project snapshot',()=>{const c=V.compareRevision({fingerprints:{cad:'a'}},{fingerprints:{cad:'a'}});assert.equal(c.status,'NO_CHANGE_DETECTED');});
test('fingerprint is stable across object key order',()=>{assert.equal(V.fingerprint({a:1,b:2}),V.fingerprint({b:2,a:1}));});
test('unified report preserves module status and engineering release boundary',()=>{const x=V.buildUnifiedReport({project:'Demo',modules:{structural:{label:'Structural',status:'ANALYSIS COMPLETE',version:'92',detail:'1 member',fingerprint:'abc'}},fingerprints:{structural:'abc'},revisionFingerprint:'rev',data:{verification:[]}},null,{status:'NO_BASELINE'});assert.equal(x.modules[0].status,'ANALYSIS COMPLETE');assert.match(x.releaseStatus,/NOT_FOR_CONSTRUCTION/);assert.ok(x.limitations.length>=5);});
test('CSV export protects spreadsheet formula injection',()=>{const x=V.csvRows(['module','detail'],[{module:'v92',detail:'=1+1'}]);assert.match(x,/'=1\+1/);});
test('report HTML contains explicit transfer and global-solver limitation',()=>{const x=V.reportHTML(V.buildUnifiedReport({project:'Report Demo',modules:{},fingerprints:{},data:{}},null,{status:'NO_BASELINE'}));assert.match(x,/NOT A UNIFIED SOLVER/);assert.match(x,/v92 Mz/);});
console.log(`TERRAVEX v100 CORE TESTS: ${passed}/19 PASS`);
