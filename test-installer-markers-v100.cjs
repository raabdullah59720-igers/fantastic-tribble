'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v100.ps1','utf8');
const mustHave=[
  'engineering-structural-analysis-engine-v92.js',
  'engineering-boq-bbs-construction-docs-v93.js',
  'engineering-ai-copilot-v94.js',
  'engineering-design-optimization-v95.js',
  'engineering-material-section-intelligence-v96.js',
  'engineering-steel-design-verification-v97.js',
  'engineering-rcc-design-verification-v98.js',
  'engineering-foundation-geotechnical-v99.js',
  'engineering-foundation-geotechnical-v99.css',
  'id="page-aecworkbench"',
  "terravex-apex-shell-v99-foundation-geotechnical",
  "terravex-apex-shell-v100-unified-civil-structural-intelligence",
  'engineering-unified-civil-structural-intelligence-v100.js',
  'engineering-unified-civil-structural-intelligence-v100.css',
  '.terravex-v100-backup-',
  '[IO.File]::WriteAllText($indexPath,$index',
  '[IO.File]::WriteAllText($swPath,$sw',
  'No project files have been changed.'
];
for(const marker of mustHave)assert.ok(ps.includes(marker),`installer marker missing: ${marker}`);
assert.ok(ps.includes("if (-not $index.Contains($css100))"),'CSS insertion must be idempotent');
assert.ok(ps.includes("if (-not $index.Contains($js100))"),'JS insertion must be idempotent');
assert.ok(ps.includes("if (-not $sw.Contains('"+'"./engineering-unified-civil-structural-intelligence-v100.js"'+"'))"),'SW JS insertion must be idempotent');
assert.ok(ps.indexOf('foreach ($path in $requiredProjectFiles)')<ps.indexOf('New-Item -ItemType Directory'),'prerequisites must be validated before backup / write');
assert.ok(ps.indexOf('foreach ($marker in @($css100,$js100))')<ps.indexOf('New-Item -ItemType Directory'),'integration markers must be verified before writes');
const oldCss='<link rel="stylesheet" href="engineering-foundation-geotechnical-v99.css?v=99">';
const oldJs='<script src="engineering-foundation-geotechnical-v99.js?v=99" defer></script>';
const newCss='<link rel="stylesheet" href="engineering-unified-civil-structural-intelligence-v100.css?v=100">';
const newJs='<script src="engineering-unified-civil-structural-intelligence-v100.js?v=100" defer></script>';
const swOld="const CACHE_NAME = 'terravex-apex-shell-v99-foundation-geotechnical';";
const swNew="const CACHE_NAME = 'terravex-apex-shell-v100-unified-civil-structural-intelligence';";
const swJs='  "./engineering-foundation-geotechnical-v99.js",';
const swCss='  "./engineering-foundation-geotechnical-v99.css",';
function apply(index,sw){
 if(!index.includes(newCss))index=index.replace(oldCss,oldCss+'\n'+newCss);
 if(!index.includes(newJs))index=index.replace(oldJs,oldJs+'\n'+newJs);
 if(sw.includes(swOld))sw=sw.replace(swOld,swNew);
 if(!sw.includes('"./engineering-unified-civil-structural-intelligence-v100.js"'))sw=sw.replace(swJs,swJs+'\n  "./engineering-unified-civil-structural-intelligence-v100.js",');
 if(!sw.includes('"./engineering-unified-civil-structural-intelligence-v100.css"'))sw=sw.replace(swCss,swCss+'\n  "./engineering-unified-civil-structural-intelligence-v100.css",');
 return {index,sw};
}
const inputIndex=oldCss+'\n'+oldJs;
const inputSw=swOld+'\nconst REQUIRED_SHELL = [\n'+swJs+'\n'+swCss+'\n];';
const once=apply(inputIndex,inputSw),twice=apply(once.index,once.sw);
for(const [name,value] of [['v100 CSS',twice.index],['v100 JS',twice.index],['SW CSS',twice.sw],['SW JS',twice.sw]]){
 const token=name==='v100 CSS'?'engineering-unified-civil-structural-intelligence-v100.css':name==='v100 JS'?'engineering-unified-civil-structural-intelligence-v100.js':name==='SW CSS'?'"./engineering-unified-civil-structural-intelligence-v100.css"':'"./engineering-unified-civil-structural-intelligence-v100.js"';
 assert.equal((value.match(new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))||[]).length,1,`${name} insertion duplicated`);
}
assert.ok(twice.sw.includes(swNew));
console.log('TERRAVEX v100 INSTALLER MARKER / IDEMPOTENCE TESTS: PASS');
console.log(JSON.stringify({prerequisiteMarkers:mustHave.length,indexReferences:'idempotent',serviceWorkerEntries:'idempotent',cacheVersion:'v100',validationBeforeWrite:true}));
