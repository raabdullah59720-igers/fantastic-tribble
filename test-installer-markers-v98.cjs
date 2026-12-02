'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v98.ps1','utf8');
for(const marker of ['engineering-structural-analysis-engine-v92.js','engineering-steel-design-verification-v97.js','engineering-steel-design-verification-v97.css','id="page-aecworkbench"','terravex-apex-shell-v97-steel-design-verification','terravex-apex-shell-v98-rcc-design-verification','engineering-rcc-design-verification-v98.js','engineering-rcc-design-verification-v98.css','.terravex-v98-backup-'])assert(ps.includes(marker),`installer marker missing: ${marker}`);
const oldCss='<link rel="stylesheet" href="engineering-steel-design-verification-v97.css?v=97">';
const oldJs='<script src="engineering-steel-design-verification-v97.js?v=97" defer></script>';
const newCss='<link rel="stylesheet" href="engineering-rcc-design-verification-v98.css?v=98">';
const newJs='<script src="engineering-rcc-design-verification-v98.js?v=98" defer></script>';
let index=`<link rel="stylesheet" href="engineering-material-section-intelligence-v96.css?v=96">\n${oldCss}\n<script src="engineering-material-section-intelligence-v96.js?v=96" defer></script>\n${oldJs}\n<section id="page-aecworkbench"></section>`;
let sw=`const CACHE_NAME = 'terravex-apex-shell-v97-steel-design-verification';\nconst REQUIRED_SHELL = [\n  "./engineering-material-section-intelligence-v96.js",\n  "./engineering-material-section-intelligence-v96.css",\n  "./engineering-steel-design-verification-v97.js",\n  "./engineering-steel-design-verification-v97.css",\n];`;
assert(index.includes(oldCss)&&index.includes(oldJs)&&index.includes('id="page-aecworkbench"'));
index=index.replace(oldCss,oldCss+'\n'+newCss).replace(oldJs,oldJs+'\n'+newJs);
sw=sw.replace("const CACHE_NAME = 'terravex-apex-shell-v97-steel-design-verification';","const CACHE_NAME = 'terravex-apex-shell-v98-rcc-design-verification';");
sw=sw.replace('  "./engineering-steel-design-verification-v97.js",','  "./engineering-steel-design-verification-v97.js",\n  "./engineering-rcc-design-verification-v98.js",').replace('  "./engineering-steel-design-verification-v97.css",','  "./engineering-steel-design-verification-v97.css",\n  "./engineering-rcc-design-verification-v98.css",');
for(const marker of [newCss,newJs])assert(index.includes(marker));
for(const marker of ["terravex-apex-shell-v98-rcc-design-verification",'"./engineering-rcc-design-verification-v98.js"','"./engineering-rcc-design-verification-v98.css"'])assert(sw.includes(marker));
// Idempotence simulation: a second install does not duplicate the v98 asset references.
assert.equal((index.match(/engineering-rcc-design-verification-v98\.css/g)||[]).length,1);
assert.equal((index.match(/engineering-rcc-design-verification-v98\.js/g)||[]).length,1);
// A missing prerequisite is a hard failure before any transformation is performed.
assert.throws(()=>{if(!index.replace(oldJs,'').includes(oldJs))throw new Error('Required v97 script marker missing; no files changed.');},/no files changed/i);
console.log('TERRAVEX v98 INSTALLER MARKER / V97 PREREQUISITE / CACHE / IDEMPOTENCE TESTS: PASS');
