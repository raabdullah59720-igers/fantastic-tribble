'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const installer=fs.readFileSync(path.join(__dirname,'Install-TerraVex-v91.ps1'),'utf8');
const required=[
 'index.html','sw.js','engineering-solid-model-engine-v90.js',
 'engineering-bim-clash-engine-v91.js','engineering-bim-clash-engine-v91.css',
 'getRenderState:()=>','projectPoint(point)','tvx:v90-rendered',
 'terravex-apex-shell-v90-solid-model-sync','terravex-apex-shell-v91-bim-clash-engine',
 'engineering-solid-model-engine-v90.js?v=90','engineering-bim-clash-engine-v91.js?v=91',
 '.terravex-v91-backup-','[Text.UTF8Encoding]::new($false)'
];
for(const m of required)assert.ok(installer.includes(m),`Installer is missing marker: ${m}`);
assert.ok(installer.includes("foreach ($name in @('index.html','sw.js','engineering-solid-model-engine-v90.js'))"),'Installer backs up all modified existing files');
assert.ok(installer.indexOf('Require-Marker $index')<installer.indexOf('[IO.File]::WriteAllText'),'All source markers checked before writes');
assert.ok(fs.existsSync(path.join(__dirname,'engineering-bim-clash-engine-v91.js')));
assert.ok(fs.existsSync(path.join(__dirname,'engineering-bim-clash-engine-v91.css')));
console.log('TERRAVEX V91 INSTALLER STATIC MARKER TESTS: PASS');
