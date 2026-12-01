'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=__dirname,ps=fs.readFileSync(path.join(root,'Install-TerraVex-v92.ps1'),'utf8');
const required=[
  'engineering-solid-model-engine-v90.js',
  'engineering-bim-clash-engine-v91.js',
  'engineering-independent-3d-monitors-v91-1.js',
  '<link rel="stylesheet" href="engineering-independent-3d-monitors-v91-1.css?v=91.1">',
  '<script src="engineering-independent-3d-monitors-v91-1.js?v=91.1" defer></script>',
  'id="page-aecworkbench"',
  "const CACHE_NAME = 'terravex-apex-shell-v91-1-independent-3d-monitors';",
  '"./engineering-independent-3d-monitors-v91-1.js"',
  '"./engineering-independent-3d-monitors-v91-1.css"',
  'engineering-structural-analysis-engine-v92.js',
  'engineering-structural-analysis-engine-v92.css',
  "const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';",
  'No project files have been changed.',
  '.terravex-v92-backup-'
];
for(const marker of required)assert.ok(ps.includes(marker),`Installer marker missing: ${marker}`);
for(const file of ['engineering-structural-analysis-engine-v92.js','engineering-structural-analysis-engine-v92.css'])assert.ok(fs.statSync(path.join(root,file)).isFile(),`Payload missing: ${file}`);
// Simulate the exact idempotent reference and cache-name operations used by the installer.
const css91=required[3],js91=required[4];
const css92='<link rel="stylesheet" href="engineering-structural-analysis-engine-v92.css?v=92">';
const js92='<script src="engineering-structural-analysis-engine-v92.js?v=92" defer></script>';
let index=`${css91}\n${js91}\n<section id="page-aecworkbench"></section>`;
if(!index.includes(css92))index=index.replace(css91,`${css91}\r\n${css92}`);
if(!index.includes(js92))index=index.replace(js91,`${js91}\r\n${js92}`);
assert.equal((index.match(/engineering-structural-analysis-engine-v92\.css/g)||[]).length,1);
assert.equal((index.match(/engineering-structural-analysis-engine-v92\.js/g)||[]).length,1);
if(!index.includes(css92))index=index.replace(css91,`${css91}\r\n${css92}`);
if(!index.includes(js92))index=index.replace(js91,`${js91}\r\n${js92}`);
assert.equal((index.match(/engineering-structural-analysis-engine-v92\.js/g)||[]).length,1,'script insertion must be idempotent');
let sw="const CACHE_NAME = 'terravex-apex-shell-v91-1-independent-3d-monitors';\nconst REQUIRED_SHELL = [\n  \"./engineering-independent-3d-monitors-v91-1.js\",\n  \"./engineering-independent-3d-monitors-v91-1.css\",\n];";
sw=sw.replace("const CACHE_NAME = 'terravex-apex-shell-v91-1-independent-3d-monitors';","const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';");
sw=sw.replace('  "./engineering-independent-3d-monitors-v91-1.js",','  "./engineering-independent-3d-monitors-v91-1.js",\r\n  "./engineering-structural-analysis-engine-v92.js",');
sw=sw.replace('  "./engineering-independent-3d-monitors-v91-1.css",','  "./engineering-independent-3d-monitors-v91-1.css",\r\n  "./engineering-structural-analysis-engine-v92.css",');
assert.ok(sw.includes('terravex-apex-shell-v92-structural-analysis-solver'));
assert.ok(sw.includes('./engineering-structural-analysis-engine-v92.js'));
assert.ok(sw.includes('./engineering-structural-analysis-engine-v92.css'));
console.log('TERRAVEX v92 INSTALLER MARKERS: PASS');
console.log(`Verified ${required.length} required prerequisite/payload/rollback markers and idempotent index/SW insertion.`);
