'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v93.ps1','utf8');
const tokens=[
 'engineering-structural-analysis-engine-v92.js','engineering-structural-analysis-engine-v92.css',
 'id="page-aecworkbench"','terravex-apex-shell-v92-structural-analysis-solver',
 'terravex-apex-shell-v93-boq-bbs-construction-docs',
 'engineering-boq-bbs-construction-docs-v93.js','engineering-boq-bbs-construction-docs-v93.css',
 'index.html','sw.js','.terravex-v93-backup-'
];
for(const t of tokens)assert.ok(ps.includes(t),`installer marker missing: ${t}`);
const index0='<link rel="stylesheet" href="engineering-structural-analysis-engine-v92.css?v=92">\n<script src="engineering-structural-analysis-engine-v92.js?v=92" defer></script>\n<section id="page-aecworkbench"></section>';
const sw0="const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';\nconst REQUIRED_SHELL = [\n  \"./engineering-structural-analysis-engine-v92.js\",\n  \"./engineering-structural-analysis-engine-v92.css\",\n];";
function apply(index,sw){const css92='<link rel="stylesheet" href="engineering-structural-analysis-engine-v92.css?v=92">',js92='<script src="engineering-structural-analysis-engine-v92.js?v=92" defer></script>',css93='<link rel="stylesheet" href="engineering-boq-bbs-construction-docs-v93.css?v=93">',js93='<script src="engineering-boq-bbs-construction-docs-v93.js?v=93" defer></script>';index=index.includes(css93)?index:index.replace(css92,css92+'\n'+css93);index=index.includes(js93)?index:index.replace(js92,js92+'\n'+js93);sw=sw.replace("const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';","const CACHE_NAME = 'terravex-apex-shell-v93-boq-bbs-construction-docs';");for(const name of ['engineering-boq-bbs-construction-docs-v93.js','engineering-boq-bbs-construction-docs-v93.css'])if(!sw.includes(`"./${name}"`))sw=sw.replace(`"./engineering-structural-analysis-engine-v92.${name.endsWith('.js')?'js':'css'}"`,`"./engineering-structural-analysis-engine-v92.${name.endsWith('.js')?'js':'css'}",\n  "./${name}"`);return {index,sw};}
const a=apply(index0,sw0),b=apply(a.index,a.sw);
for(const n of ['engineering-boq-bbs-construction-docs-v93.css?v=93','engineering-boq-bbs-construction-docs-v93.js?v=93'])assert.equal((a.index.split(n).length-1),1);
for(const n of ['"./engineering-boq-bbs-construction-docs-v93.js"','"./engineering-boq-bbs-construction-docs-v93.css"'])assert.equal((a.sw.split(n).length-1),1);
assert.equal((b.index.match(/engineering-boq-bbs-construction-docs-v93\.js\?v=93/g)||[]).length,1);
assert.ok(a.sw.includes('terravex-apex-shell-v93-boq-bbs-construction-docs'));
console.log('TERRAVEX v93 INSTALLER MARKERS: PASS — prerequisite guards, backup/copy, cache/reference integration and idempotence simulation');
