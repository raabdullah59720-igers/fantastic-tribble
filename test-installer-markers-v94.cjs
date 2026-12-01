'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v94.ps1','utf8');
const must=[
 'engineering-structural-analysis-engine-v92.js',
 'engineering-boq-bbs-construction-docs-v93.js',
 'engineering-boq-bbs-construction-docs-v93.css',
 'id="page-aecworkbench"',
 'terravex-apex-shell-v93-boq-bbs-construction-docs',
 'terravex-apex-shell-v94-ai-engineering-copilot-workflow',
 'engineering-ai-copilot-v94.js','engineering-ai-copilot-v94.css',
 '.terravex-v94-backup-'
];
for(const x of must)assert.ok(ps.includes(x),`installer marker missing: ${x}`);
assert.ok(ps.includes("[IO.File]::WriteAllText($indexPath,$index"));
assert.ok(ps.includes("[IO.File]::WriteAllText($swPath,$sw"));
// Idempotence simulation of the marker/entry transforms used by the installer.
const css93='<link rel="stylesheet" href="engineering-boq-bbs-construction-docs-v93.css?v=93">';
const js93='<script src="engineering-boq-bbs-construction-docs-v93.js?v=93" defer></script>';
const css94='<link rel="stylesheet" href="engineering-ai-copilot-v94.css?v=94">';
const js94='<script src="engineering-ai-copilot-v94.js?v=94" defer></script>';
let index=css93+'\n'+js93;
if(!index.includes(css94))index=index.replace(css93,css93+'\n'+css94);
if(!index.includes(js94))index=index.replace(js93,js93+'\n'+js94);
if(!index.includes(css94))index=index.replace(css93,css93+'\n'+css94);
if(!index.includes(js94))index=index.replace(js93,js93+'\n'+js94);
assert.equal(index.split(css94).length-1,1);assert.equal(index.split(js94).length-1,1);
let sw='const CACHE_NAME = \'terravex-apex-shell-v93-boq-bbs-construction-docs\';\n  "./engineering-boq-bbs-construction-docs-v93.js",\n  "./engineering-boq-bbs-construction-docs-v93.css",';
sw=sw.replace("const CACHE_NAME = 'terravex-apex-shell-v93-boq-bbs-construction-docs';","const CACHE_NAME = 'terravex-apex-shell-v94-ai-engineering-copilot-workflow';");
sw=sw.replace('  "./engineering-boq-bbs-construction-docs-v93.js",','  "./engineering-boq-bbs-construction-docs-v93.js",\n  "./engineering-ai-copilot-v94.js",');
sw=sw.replace('  "./engineering-boq-bbs-construction-docs-v93.css",','  "./engineering-boq-bbs-construction-docs-v93.css",\n  "./engineering-ai-copilot-v94.css",');
assert.ok(sw.includes('terravex-apex-shell-v94-ai-engineering-copilot-workflow'));
assert.ok(sw.includes('"./engineering-ai-copilot-v94.js"'));
assert.ok(sw.includes('"./engineering-ai-copilot-v94.css"'));
console.log('TERRAVEX v94 INSTALLER MARKER TESTS: PASS');
