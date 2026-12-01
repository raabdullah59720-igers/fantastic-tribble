'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=__dirname,ps=fs.readFileSync(path.join(root,'Install-TerraVex-v91-1.ps1'),'utf8');
const js=fs.readFileSync(path.join(root,'engineering-independent-3d-monitors-v91-1.js'),'utf8');
const css=fs.readFileSync(path.join(root,'engineering-independent-3d-monitors-v91-1.css'),'utf8');
for(const marker of ['engineering-bim-clash-engine-v91.js?v=91','engineering-bim-clash-engine-v91.css?v=91','terravex-apex-shell-v91-bim-clash-engine','terravex-apex-shell-v91-1-independent-3d-monitors','engineering-independent-3d-monitors-v91-1.js?v=91.1','engineering-independent-3d-monitors-v91-1.css?v=91.1','.terravex-v91-1-backup-','tvxV91Monitor'])assert.ok(ps.includes(marker),`Installer marker missing: ${marker}`);
for(const marker of ['tvxV911ModelCanvas','tvxV911ClashCanvas','tvxV911ModelProjection','tvxV911ClashProjection','tvxV911ModelSection','tvxV911ClashSection','tvx:aew-workbench-rendered','tvx:v90-rendered','getSnapshot'])assert.ok(js.includes(marker),`Monitor integration marker missing: ${marker}`);
assert.match(css,/\.tvx-v911-monitors\s*\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/s);
assert.match(js,/MAX_RENDER_TRIANGLES\s*=\s*30000/);

// Simulate the installer's guarded string replacements against the documented v91 markers.
const cssRef='<link rel="stylesheet" href="engineering-bim-clash-engine-v91.css?v=91">';
const jsRef='<script src="engineering-bim-clash-engine-v91.js?v=91" defer></script>';
let index=`<head>\n${cssRef}\n</head>\n<script>${jsRef}</script>`;
let sw=`const CACHE_NAME = 'terravex-apex-shell-v91-bim-clash-engine';\nconst REQUIRED_SHELL = [\n  "./engineering-bim-clash-engine-v91.js",\n  "./engineering-bim-clash-engine-v91.css",\n];`;
if(!index.includes('engineering-independent-3d-monitors-v91-1.css?v=91.1'))index=index.replace(cssRef,cssRef+'\n<link rel="stylesheet" href="engineering-independent-3d-monitors-v91-1.css?v=91.1">');
if(!index.includes('engineering-independent-3d-monitors-v91-1.js?v=91.1'))index=index.replace(jsRef,jsRef+'\n<script src="engineering-independent-3d-monitors-v91-1.js?v=91.1" defer></script>');
sw=sw.replace("const CACHE_NAME = 'terravex-apex-shell-v91-bim-clash-engine';","const CACHE_NAME = 'terravex-apex-shell-v91-1-independent-3d-monitors';");
sw=sw.replace('  "./engineering-bim-clash-engine-v91.js",','  "./engineering-bim-clash-engine-v91.js",\n  "./engineering-independent-3d-monitors-v91-1.js",');
sw=sw.replace('  "./engineering-bim-clash-engine-v91.css",','  "./engineering-bim-clash-engine-v91.css",\n  "./engineering-independent-3d-monitors-v91-1.css",');
for(const marker of ['engineering-independent-3d-monitors-v91-1.css?v=91.1','engineering-independent-3d-monitors-v91-1.js?v=91.1'])assert.ok(index.includes(marker));
for(const marker of ['terravex-apex-shell-v91-1-independent-3d-monitors','"./engineering-independent-3d-monitors-v91-1.js"','"./engineering-independent-3d-monitors-v91-1.css"'])assert.ok(sw.includes(marker));
assert.equal((index.match(/engineering-independent-3d-monitors-v91-1\.js/g)||[]).length,1);
console.log('TERRAVEX v91.1 INSTALLER / INTEGRATION / REPLACEMENT SIMULATION: PASS');
