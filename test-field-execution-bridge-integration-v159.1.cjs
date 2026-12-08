'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = global;
root.window = root;
root.document = {
  readyState: 'loading',
  addEventListener() {},
  getElementById() { return null; },
  querySelectorAll() { return []; },
  querySelector() { return null; },
  createElement() { return { classList:{add(){},remove(){},toggle(){}}, setAttribute(){}, appendChild(){}, style:{} }; }
};
root.addEventListener = () => {};
root.setTimeout = () => 1;
root.clearTimeout = () => {};
root.dispatchEvent = () => {};
require('./engineering-field-construction-sheets-v158.js');
require('../PATCH/field-execution-detail-engine-v159.js');
require('../PATCH/field-design-input-bridge-v149.js');
require('../PATCH/engineering-output-command-center-v143.js');
const integrationModel = {id:'P-159',projectTitle:'Integration Test Building',buildingUse:'Office',shape:'rectangle',floors:4,floorHeight:3.2,height:12.8,dimA:24,dimB:18,plotArea:900,footprint:432,gfa:1728,coverage:48,far:1.92,modelRevision:'R159',createdAt:'2026-12-08T00:00:00.000Z',plotGeometrySpecified:true};
const canonical = {valid:true,revision:'R159',sourceBasis:'USER-ENTERED',geometry:{siteBoundary:[[0,0],[36,0],[36,30],[0,30]],buildingFootprint:[[4,5],[28,5],[28,22],[4,22]]}};
const sourceCad = root.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159.buildSettingOutReference(canonical,integrationModel).content;
root.TERRAVEX_ENGINEERING_STUDIO = {getLatest:()=>integrationModel,getUnifiedProjectModel:()=>canonical};
root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111 = {
  getSnapshot:()=>({model:integrationModel,floors:Array.from({length:4},(_,i)=>({index:i,label:i===0?'GROUND FLOOR':'LEVEL '+i,role:'OFFICE',roomModel:'INPUT PROGRAMME',rooms:i===0?[{name:'LOBBY',areaM2:80}]:[{name:'OFFICE',areaM2:120}],elevationM:i*3.2,scheduleAvailable:true}))}),
  floorAudit:()=>({status:'PASS',floorCount:4}),getRoomGeometryBundle:()=>({floors:[{index:0,rooms:[{name:'LOBBY',areaM2:80}]}]}),
  buildAllFloorPlansDXF:()=>({content:sourceCad,floors:4}),buildMainBuildingDXF:()=>({content:sourceCad,floors:4}),buildAssembledBuildingDXF:()=>({content:sourceCad,floors:4})
};
root.TERRAVEX_LIVE_3D_MONITOR = {getViewGeometry:()=>({unifiedModelRevision:'R159',unifiedModelGeometryLink:{status:'PASS'},windowGeometrySchedule:[{edgeIndex:1,widthM:1.2,heightM:1.5,sillM:.9,headM:2.4,style:'sliding'}],doorGeometryAudit:{count:3},stairPlacement:{status:'test'},structuralGridStatus:'REFERENCE'})};
const api = root.TERRAVEX_FIELD_DESIGN_BRIDGE_V149;
assert.ok(api && api.version === '149.0.0');
const snapshot = {
  schema:'terravex.building-design-field-input-bridge.v149', version:'149.0.0',
  capturedAt:'2026-12-08T00:00:00.000Z', projectId:'P-159', projectName:'Integration Test Building', inputFingerprint:'FP-159',
  fields:[
    {page:'page-engineering',pageTitle:'Engineering',group:'General',id:'engFloors',name:'engFloors',label:'Storeys',type:'number',value:'4',provided:true,unit:'storeys',plotClass:'MODEL_INPUT_DRIVER'},
    {page:'page-structural',pageTitle:'Structural',group:'Concrete',id:'concGrade',name:'concGrade',label:'Concrete grade',type:'text',value:'M30',provided:true,unit:'',plotClass:'NON_SPATIAL_INPUT'}
  ], enteredFieldCount:2, allFieldCount:2,
  captureLimits:{maxFields:2400,maxValueCharacters:8000},
  projectBasis:{designLife:50}, model:{projectTitle:'Integration Test Building',buildingUse:'Office',shape:'rectangle',floors:4,floorHeightM:3.2,totalHeightM:12.8,dimensionA:24,dimensionB:18,plotAreaM2:900,footprintAreaM2:432,grossFloorAreaM2:1728,coveragePercent:48,far:1.92,modelRevision:'R159',createdAt:'2026-12-08T00:00:00.000Z'},
  monitor:{style:'wireframe',modelRevision:'R159',floors:4,floorHeightM:3.2}, monitorStatus:{state:'ready'},
  spatialPlotting:{features:[],blocked:[],segmentCount:0,rule:'test'},
  materials:[{id:'M-01',materialType:'concrete',grade:'M30',batchLot:'B-1'}],
  evidence:[{id:'E-01',evidenceCategory:'survey_topography',engineerReviewStatus:'PENDING'}],
  evidenceSummary:{recordCount:1,byCategory:{survey_topography:1},pendingReview:1,conflicts:0,sourceFileContentValidated:0},
  fieldReadiness:[{id:'structural',title:'Structural',status:'INPUTS CAPTURED - REVIEW REQUIRED',inputCount:1,evidenceCount:0,evidenceCategories:[]}],
  criticalChecklist:[{item:'Survey benchmark',status:'NOT RECORDED',applicability:'REQUIRED'}],
  disciplineReadiness:{}, moduleSnapshots:{}, notes:['test']
};
const artifacts = api.buildPackageArtifacts(snapshot);
const packageValidation = root.TERRAVEX_ENGINEERING_OUTPUT_V143.validatePackageFiles(artifacts);
assert.equal(packageValidation.fileCount,artifacts.length);
assert.ok(packageValidation.totalBytes>0);
assert.ok(artifacts.length > 20, 'expected old v158 package plus v159 execution artifacts');
const names = new Set(artifacts.map(x=>x.name));
for (const expected of [
  '02-FIELD-SHEETS/00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf',
  '02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json',
  '06-FIELD-EXECUTION/FIELD-INSPECTION-TEST-PLAN-HOLDPOINT-TEMPLATE-v159.csv',
  '06-FIELD-EXECUTION/CONSTRUCTION-SEQUENCE-AND-DEPENDENCY-TEMPLATE-v159.csv',
  '06-FIELD-EXECUTION/DAILY-FIELD-ENGINEER-RECORD-TEMPLATE-v159.csv',
  '06-FIELD-EXECUTION/01-SITE-BUILDING-SET-OUT-LOCAL-XY-R12-METRES.dxf',
  '06-FIELD-EXECUTION/02-ALL-FLOOR-PLANS-COORDINATION-R12-METRES.dxf',
  '06-FIELD-EXECUTION/03-BUILDING-EXPLODED-3D-COORDINATION-R12-METRES.dxf',
  '06-FIELD-EXECUTION/04-BUILDING-ASSEMBLED-3D-COORDINATION-R12-METRES.dxf',
  '00-START-HERE/FIELD-EXECUTION-DETAIL-INDEX-v159.json'
]) assert.ok(names.has(expected), 'missing integrated artifact ' + expected);
for(const dxf of artifacts.filter(a=>a.name.toLowerCase().endsWith('.dxf'))) root.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159.validateDxf(dxf.content);
const duplicateNames = artifacts.map(a=>a.name).filter((n,i,arr)=>arr.indexOf(n)!==i);
assert.deepEqual(duplicateNames, [], 'package must not contain duplicate artifact paths');
const dxfs = artifacts.filter(a=>a.name.toLowerCase().endsWith('.dxf'));
for (const dxf of dxfs) {
  assert.ok(dxf.content.includes('$ACADVER\n1\nAC1009'), dxf.name+' DXF header');
  assert.ok(dxf.content.includes('0\nEOF'), dxf.name+' DXF EOF');
  assert.ok(!/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(dxf.content), dxf.name+' numeric values');
}
const completeness = JSON.parse(artifacts.find(a=>a.name==='02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json').content);
assert.ok(completeness.missingOrBlocked.some(x=>/reinforcement/i.test(x.area)), 'unavailable specialist reinforcement must remain a gap');
assert.equal(completeness.status.settingOut.startsWith('GENERATED'),true);
assert.equal(completeness.status.floorPlans.startsWith('GENERATED'),true);
assert.equal(completeness.status.model3D.startsWith('GENERATED'),true);
assert.equal(completeness.status.liveOpeningGeometry.startsWith('WINDOW GEOMETRY LINKED'),true);
const outDir=path.join(__dirname,'test-output','bridge-integration-v159');
fs.rmSync(outDir,{recursive:true,force:true});
for(const a of dxfs){const target=path.join(outDir,a.name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,a.content,'utf8');}
console.log(JSON.stringify({integration:'PASS',artifactCount:artifacts.length,dxfCount:dxfs.length,uniqueArtifactPaths:artifacts.length===names.size,noDuplicatePaths:true,zipInputValidation:'PASS',zipInputBytes:packageValidation.totalBytes,allDxfHeadersNumericValuesAndExplicitUnitsValid:true,sourceModuleCADIncluded:true,revisionLinkedWindowScheduleIncluded:true,dxfOutputDirectory:'test-output/bridge-integration-v159'},null,2));
