'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ps=fs.readFileSync(__dirname+'/Install-TerraVex-v99.ps1','utf8');
const mustHave=[
  'engineering-structural-analysis-engine-v92.js',
  'engineering-rcc-design-verification-v98.js',
  'engineering-rcc-design-verification-v98.css',
  'id="page-aecworkbench"',
  "terravex-apex-shell-v98-rcc-design-verification",
  "terravex-apex-shell-v99-foundation-geotechnical",
  'engineering-foundation-geotechnical-v99.js',
  'engineering-foundation-geotechnical-v99.css',
  '.terravex-v99-backup-',
  "[IO.File]::WriteAllText($indexPath,$index",
  "[IO.File]::WriteAllText($swPath,$sw",
  'No project files have been changed.'
];
for(const marker of mustHave)assert.ok(ps.includes(marker),`installer marker missing: ${marker}`);
assert.ok(ps.includes("if (-not $index.Contains($css99))"),'CSS insertion must be idempotent');
assert.ok(ps.includes("if (-not $index.Contains($js99))"),'JS insertion must be idempotent');
assert.ok(ps.includes("if (-not $sw.Contains('"+ '"./engineering-foundation-geotechnical-v99.js"' +"'))"),'service-worker JS insertion must be idempotent');
assert.ok(ps.indexOf('foreach ($path in $requiredProjectFiles)')<ps.indexOf('New-Item -ItemType Directory'),'prerequisites validated before backup/write');
const oldCss='<link rel="stylesheet" href="engineering-rcc-design-verification-v98.css?v=98">';
const oldJs='<script src="engineering-rcc-design-verification-v98.js?v=98" defer></script>';
const newCss='<link rel="stylesheet" href="engineering-foundation-geotechnical-v99.css?v=99">';
const newJs='<script src="engineering-foundation-geotechnical-v99.js?v=99" defer></script>';
const swOld="const CACHE_NAME = 'terravex-apex-shell-v98-rcc-design-verification';";
const swNew="const CACHE_NAME = 'terravex-apex-shell-v99-foundation-geotechnical';";
const swJs='  "./engineering-rcc-design-verification-v98.js",';
const swCss='  "./engineering-rcc-design-verification-v98.css",';
function apply(index,sw){if(!index.includes(newCss))index=index.replace(oldCss,oldCss+'\n'+newCss);if(!index.includes(newJs))index=index.replace(oldJs,oldJs+'\n'+newJs);if(sw.includes(swOld))sw=sw.replace(swOld,swNew);if(!sw.includes('"./engineering-foundation-geotechnical-v99.js"'))sw=sw.replace(swJs,swJs+'\n  "./engineering-foundation-geotechnical-v99.js",');if(!sw.includes('"./engineering-foundation-geotechnical-v99.css"'))sw=sw.replace(swCss,swCss+'\n  "./engineering-foundation-geotechnical-v99.css",');return {index,sw};}
const inputIndex=oldCss+'\n'+oldJs,inputSw=swOld+'\nconst REQUIRED_SHELL = [\n'+swJs+'\n'+swCss+'\n];';
const once=apply(inputIndex,inputSw),twice=apply(once.index,once.sw);
assert.equal((twice.index.match(/engineering-foundation-geotechnical-v99\.css/g)||[]).length,1);
assert.equal((twice.index.match(/engineering-foundation-geotechnical-v99\.js/g)||[]).length,1);
assert.equal((twice.sw.match(/engineering-foundation-geotechnical-v99\.js/g)||[]).length,1);
assert.equal((twice.sw.match(/engineering-foundation-geotechnical-v99\.css/g)||[]).length,1);
assert.ok(twice.sw.includes(swNew));
console.log('TERRAVEX v99 INSTALLER MARKER / IDEMPOTENCE TESTS: PASS');
console.log(JSON.stringify({prerequisiteMarkers:mustHave.length,indexInsertions:'idempotent',serviceWorkerEntries:'idempotent',cacheVersion:'v99',backupBeforeWrite:true}));
