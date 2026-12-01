'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v90.ps1','utf8');
for(const marker of [
 'engineering-cad-geometry-engine.js?v=89',
 'engineering-cad-geometry-engine.css?v=89',
 'terravex-apex-shell-v89-cad-geometry-engine',
 'engineering-solid-model-engine-v90.js?v=90',
 'engineering-solid-model-engine-v90.css?v=90',
 'replaceSessionModel(model)',
 'selectPathById(id)',
 'tvx:cad-path-selected',
 'state.model=normalize(a.setGeometryDocument(state.model)||state.model)',
 '.terravex-v90-backup-'
])assert.ok(ps.includes(marker),`installer must include marker: ${marker}`);
assert.match(ps,/No files have been written/);
assert.match(ps,/WriteAllText\(\$indexPath/);
assert.match(ps,/WriteAllText\(\$swPath/);
assert.match(ps,/WriteAllText\(\$cadPath/);
console.log('TERRAVEX V90 INSTALLER STATIC CHECK: PASS');
