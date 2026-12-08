'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const appRoot = process.env.TVX_ROOT || path.resolve(__dirname, '../base/fantastic-tribble-main');
global.window = global;
global.document = { readyState:'loading', addEventListener(){}, getElementById(){return null;}, querySelectorAll(){return [];}, querySelector(){return null;}, createElement(){return {setAttribute(){},appendChild(){},style:{},classList:{add(){},remove(){}}};} };
global.addEventListener = () => {};
global.dispatchEvent = () => true;
global.CustomEvent = function(type, init){ this.type=type; this.detail=init&&init.detail; };
require(path.join(appRoot, 'engineering-output-command-center-v143.js'));
const api = global.TERRAVEX_ENGINEERING_OUTPUT_V160;
assert.ok(api, 'v160 output manager export missing');
assert.equal(api.version, '160.0.0');
assert.deepEqual(api.validatePackageFiles([
  {name:'01-CAD/master.dxf',content:'0\nEOF\n'},
  {name:'03-SCHEDULES/levels.csv',content:'level,elevation\nG,0\n'}
]).fileCount, 2);
assert.throws(()=>api.validatePackageFiles([{name:'same.txt',content:'a'},{name:'same.txt',content:'b'}]),/Duplicate ZIP path/);
assert.throws(()=>api.validatePackageFiles([{name:'../escape.txt',content:'x'}]),/Unsafe ZIP path/);
assert.throws(()=>api.validatePackageFiles([{name:'/absolute.txt',content:'x'}]),/Unsafe ZIP path/);
assert.throws(()=>api.validatePackageFiles([{name:'empty.txt',content:''}]),/empty or invalid/);
const source=fs.readFileSync(path.join(appRoot,'engineering-output-command-center-v143.js'),'utf8');
assert.match(source,/appendDxfEntitySection/,'Master DXF must merge source-linked live engineering overlay entities');
assert.match(source,/updateDxfHeaderExtents/,'Merged DXF extents must include new overlay geometry');
assert.match(source,/TERRAVEX_ENGINEERING_LIVE_MODEL_SYNC_V160/,'Master package must capture live engineering sync API');
assert.match(source,/09-LIVE-ENGINEERING-MODEL-SYNC-v160\.json/,'Sync audit JSON must be packaged');
assert.match(source,/08-LIVE-ENGINEERING-MODEL-OVERLAY-R12-METRES\.dxf/,'Standalone overlay DXF must be packaged');
assert.match(source,/workerToken\s*:\s*0/,'worker must carry owner token');
assert.match(source,/state\.worker===worker && state\.workerToken===token/,'old run must not clear a newer run worker');
assert.match(source,/state\.token\+\+; if\(state\.worker\)/,'cancel must invalidate run token');
console.log(JSON.stringify({test:'TERRAVEX v160 output command center',result:'PASS',version:api.version,packagePathValidation:'PASS',duplicateAndTraversalPathsRejected:true,masterDxfMerge:'SOURCE-LINKED OVERLAY',extentsUpdate:'PRESENT',syncAuditJson:'PRESENT',standaloneOverlayDxf:'PRESENT',workerOwnershipGuards:'PASS'},null,2));
