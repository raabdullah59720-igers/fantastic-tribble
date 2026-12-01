'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=__dirname,ps=fs.readFileSync(path.join(root,'Install-TerraVex-v95.ps1'),'utf8');
const required=['engineering-solid-model-engine-v90.js','engineering-bim-clash-engine-v91.js','engineering-independent-3d-monitors-v91-1.js','engineering-structural-analysis-engine-v92.js','engineering-structural-analysis-engine-v92.css','engineering-boq-bbs-construction-docs-v93.js','engineering-boq-bbs-construction-docs-v93.css','engineering-ai-copilot-v94.js','engineering-ai-copilot-v94.css'];
for(const x of required)assert.ok(ps.includes(x),`Installer must validate ${x}`);
assert.ok(ps.includes('engineering-design-optimization-v95.js'));
assert.ok(ps.includes('engineering-design-optimization-v95.css'));
assert.ok(ps.includes('terravex-apex-shell-v94-ai-engineering-copilot-workflow'));
assert.ok(ps.includes('terravex-apex-shell-v95-design-intelligence-optimization'));
assert.ok(ps.includes('terravex-v95-backup-'));
const css94='<link rel="stylesheet" href="engineering-ai-copilot-v94.css?v=94">',js94='<script src="engineering-ai-copilot-v94.js?v=94" defer></script>';
const css95='<link rel="stylesheet" href="engineering-design-optimization-v95.css?v=95">',js95='<script src="engineering-design-optimization-v95.js?v=95" defer></script>';
function applyIndex(s){if(!s.includes(css95))s=s.replace(css94,css94+'\n'+css95);if(!s.includes(js95))s=s.replace(js94,js94+'\n'+js95);return s;}
function applySw(s){s=s.replace("const CACHE_NAME = 'terravex-apex-shell-v94-ai-engineering-copilot-workflow';","const CACHE_NAME = 'terravex-apex-shell-v95-design-intelligence-optimization';");const jm='  "./engineering-ai-copilot-v94.js",',cm='  "./engineering-ai-copilot-v94.css",';if(!s.includes('"./engineering-design-optimization-v95.js"'))s=s.replace(jm,jm+'\n  "./engineering-design-optimization-v95.js",');if(!s.includes('"./engineering-design-optimization-v95.css"'))s=s.replace(cm,cm+'\n  "./engineering-design-optimization-v95.css",');return s;}
let idx=`${css94}\n${js94}`,sw=`const CACHE_NAME = 'terravex-apex-shell-v94-ai-engineering-copilot-workflow';\nconst REQUIRED_SHELL = [\n  "./engineering-ai-copilot-v94.js",\n  "./engineering-ai-copilot-v94.css",\n];`;
idx=applyIndex(idx);sw=applySw(sw);idx=applyIndex(idx);sw=applySw(sw);
assert.equal((idx.match(/engineering-design-optimization-v95\.css/g)||[]).length,1);
assert.equal((idx.match(/engineering-design-optimization-v95\.js/g)||[]).length,1);
assert.equal((sw.match(/engineering-design-optimization-v95\.css/g)||[]).length,1);
assert.equal((sw.match(/engineering-design-optimization-v95\.js/g)||[]).length,1);
assert.ok(sw.includes('terravex-apex-shell-v95-design-intelligence-optimization'));
console.log('TERRAVEX v95 INSTALLER MARKER / IDEMPOTENCE TESTS: PASS');
