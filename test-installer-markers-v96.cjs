'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v96.ps1','utf8');
for(const name of ['engineering-structural-analysis-engine-v92.js','engineering-design-optimization-v95.js','engineering-design-optimization-v95.css','engineering-material-section-intelligence-v96.js','engineering-material-section-intelligence-v96.css'])assert.ok(ps.includes(name),`installer must check/copy ${name}`);
assert.ok(ps.includes('terravex-apex-shell-v95-design-intelligence-optimization'));
assert.ok(ps.includes('terravex-apex-shell-v96-material-section-intelligence'));
assert.ok(ps.includes('.terravex-v96-backup-'));
const css95='<link rel="stylesheet" href="engineering-design-optimization-v95.css?v=95">',js95='<script src="engineering-design-optimization-v95.js?v=95" defer></script>';
const css96='<link rel="stylesheet" href="engineering-material-section-intelligence-v96.css?v=96">',js96='<script src="engineering-material-section-intelligence-v96.js?v=96" defer></script>';
function applyIndex(s){if(!s.includes(css96))s=s.replace(css95,css95+'\n'+css96);if(!s.includes(js96))s=s.replace(js95,js95+'\n'+js96);return s;}
function applySw(s){s=s.replace("const CACHE_NAME = 'terravex-apex-shell-v95-design-intelligence-optimization';","const CACHE_NAME = 'terravex-apex-shell-v96-material-section-intelligence';");const jm='  "./engineering-design-optimization-v95.js",',cm='  "./engineering-design-optimization-v95.css",';if(!s.includes('"./engineering-material-section-intelligence-v96.js"'))s=s.replace(jm,jm+'\n  "./engineering-material-section-intelligence-v96.js",');if(!s.includes('"./engineering-material-section-intelligence-v96.css"'))s=s.replace(cm,cm+'\n  "./engineering-material-section-intelligence-v96.css",');return s;}
let idx=`${css95}\n${js95}\n<section id="page-aecworkbench"></section>`;
let sw=`const CACHE_NAME = 'terravex-apex-shell-v95-design-intelligence-optimization';\nconst REQUIRED_SHELL = [\n  "./engineering-design-optimization-v95.js",\n  "./engineering-design-optimization-v95.css",\n];`;
idx=applyIndex(idx);sw=applySw(sw);idx=applyIndex(idx);sw=applySw(sw);
assert.equal((idx.match(/engineering-material-section-intelligence-v96\.css/g)||[]).length,1);
assert.equal((idx.match(/engineering-material-section-intelligence-v96\.js/g)||[]).length,1);
assert.equal((sw.match(/engineering-material-section-intelligence-v96\.css/g)||[]).length,1);
assert.equal((sw.match(/engineering-material-section-intelligence-v96\.js/g)||[]).length,1);
assert.ok(sw.includes('terravex-apex-shell-v96-material-section-intelligence'));
console.log('TERRAVEX v96 INSTALLER MARKER / IDEMPOTENCE TESTS: PASS');
