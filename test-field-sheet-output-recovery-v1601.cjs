'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=process.env.TVX_ROOT||path.resolve(__dirname,'../../app');
const listeners={};
const nodes=new Map();
function node(id){if(!nodes.has(id))nodes.set(id,{id,value:'',checked:false,disabled:false,hidden:false,dataset:{},style:{},classList:{add(){},remove(){}},setAttribute(){},appendChild(){},remove(){},click(){},closest(){return null;},querySelector(){return null;}});return nodes.get(id);}
const document={
  readyState:'loading',baseURI:'https://example.test/terravex/',
  addEventListener(name,fn){(listeners[name]||(listeners[name]=[])).push(fn);},
  getElementById(id){return null;},querySelector(){return null;},querySelectorAll(){return [];},
  createElement(tag){return {tagName:String(tag).toUpperCase(),dataset:{},style:{},setAttribute(){},remove(){},click(){},appendChild(){}};},
  head:{appendChild(script){
    const file=String(script.src).split('/').pop().split('?')[0];
    const full=path.join(root,file);
    if(!fs.existsSync(full)){script.onerror?.(new Error('missing '+file));return script;}
    try{vm.runInContext(fs.readFileSync(full,'utf8'),ctx,{filename:file});script.onload?.();}
    catch(e){script.onerror?.(e);}
    return script;
  }}
};
const model={projectTitle:'Dependency recovery QA',buildingUse:'commercial',floors:2,floorHeight:3.2,height:6.4,dimA:24,dimB:16,sitePoints:[{x:0,y:0},{x:24,y:0},{x:24,y:16},{x:0,y:16}],footprint:384,gfa:1152,coverage:70,shape:'rectangle',createdAt:'QA-MODEL-REV-1'};
const sandbox={document,console,Date,Math,Number,String,Object,Array,Set,Map,JSON,RegExp,Float32Array,Uint8Array,Uint8ClampedArray,ArrayBuffer,TextEncoder,TextDecoder,Blob,URL,URLSearchParams,WeakSet,Promise,performance:{now:()=>1},setTimeout,clearTimeout,addEventListener(){},dispatchEvent(){return true;},CustomEvent:function(t,i){this.type=t;this.detail=i?.detail;},navigator:{userAgent:'node-qa'},Worker:function(){}};
sandbox.window=sandbox;
sandbox.TERRAVEX_ENGINEERING_STUDIO={version:'qa',getLatest:()=>model,buildPlanDxf:()=>'',buildDxf:()=>'',buildHtmlReport:()=>'<html></html>'};
const ctx=vm.createContext(sandbox);
// Load bridge and execution engine as the deployed app would; deliberately omit the field-sheet engine.
for(const file of ['field-execution-detail-engine-v159.js','field-design-input-bridge-v149.js']){
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
}
assert.equal(sandbox.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158,undefined,'precondition: field sheet engine must be missing');
const outputFile=path.join(root,'engineering-output-command-center-v143.js');
vm.runInContext(fs.readFileSync(outputFile,'utf8'),ctx,{filename:'engineering-output-command-center-v143.js'});
(async()=>{
  const api=sandbox.TERRAVEX_ENGINEERING_OUTPUT_V160;
  assert.equal(api.version,'160.0.1');
  const preflight=await api.runPreflight();
  assert.equal(preflight.dependencies.fieldSheets,true,'preflight should self-load missing v158.1 sheet engine');
  assert.equal(preflight.dependencies.fieldExecution,true);
  assert.equal(preflight.dependencies.fieldBridge,true);
  assert.ok(sandbox.TERRAVEX_FIELD_CONSTRUCTION_SHEETS_V158?.build,'sheet engine API must be registered after recovery');

  const captured=await sandbox.TERRAVEX_FIELD_DESIGN_BRIDGE_V149.captureSnapshot({model,reason:'v160.1-test'});
  const bridge=sandbox.TERRAVEX_FIELD_DESIGN_BRIDGE_V149;
  const core=bridge.buildCorePackageArtifacts(captured);
  const sheets=bridge.buildFieldSheetArtifacts(captured);
  const execution=bridge.buildFieldExecutionArtifacts(captured);
  assert.ok(core.some(x=>x.name==='01-DRAWINGS/FIELD-DESIGN-INPUT-REGISTER-R12-METRES-v149.dxf'));
  assert.ok(!core.some(x=>x.name.startsWith('02-FIELD-SHEETS/')),'core registers must not own the field-sheet engine call');
  assert.ok(sheets.some(x=>x.name==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf'));
  assert.ok(sheets.some(x=>x.name==='02-FIELD-SHEETS/FIELD-ENGINEERING-SHEETS-INDEX-v158.1.json'));
  assert.ok(sheets.some(x=>x.name.startsWith('02-FIELD-SHEETS/DISCIPLINE/')&&x.name.endsWith('.dxf')));
  assert.ok(execution.length>0,'field-execution extras must be isolated as a separate build step');
  const legacy=bridge.buildPackageArtifacts(captured);
  assert.ok(legacy.some(x=>x.name==='02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf'),'legacy combined build API remains backward compatible');
  console.log(JSON.stringify({test:'Field Engineering Sheet Engine recovery + Output Command Center separation',result:'PASS',preflightDependencies:preflight.dependencies,coreArtifacts:core.length,fieldSheetArtifacts:sheets.length,fieldExecutionArtifacts:execution.length,legacyCombinedApi:'PASS',selfHealingMissingSheetEngine:'PASS'},null,2));
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
