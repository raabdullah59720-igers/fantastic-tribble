'use strict';
const assert = require('node:assert/strict');
const engine = require('./field-execution-detail-engine-v159.js');
function minimalDxf(entity='LINE', unitsCode=6, crlf=false) {
  const units = unitsCode == null ? '' : `9\n$INSUNITS\n70\n${unitsCode}\n`;
  const content = `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n${units}0\nENDSEC\n0\nSECTION\n2\nTABLES\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\n${entity}\n8\n0\n10\n0\n20\n0\n30\n0\n11\n1\n21\n1\n31\n0\n0\nENDSEC\n0\nEOF\n`;
  return crlf ? content.replace(/\n/g, '\r\n') : content;
}
const model = {projectTitle:'Field Test Building',createdAt:'2026-12-08T00:00:00.000Z',floors:3,floorHeight:3.2,plotGeometrySpecified:true};
const canonical = {valid:true,revision:'TVX-TEST-REV-1',sourceBasis:'USER-ENTERED',geometry:{siteBoundary:[[0,0],[36,0],[36,30],[0,30]],buildingFootprint:[[4,5],[28,5],[28,22],[4,22]]}};
const activeDesign = {id:'DESIGN-01',name:'Test building design'};
const validCad = minimalDxf();
global.window = global;
global.TERRAVEX_ACTIVE_CATALOG_DESIGN = activeDesign;
global.TERRAVEX_ENGINEERING_STUDIO = {
  getLatest:()=>model,
  getUnifiedProjectModel:()=>canonical
};
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111 = {
  getSnapshot:()=>({model, floors:[
    {index:0,label:'GROUND FLOOR',role:'PUBLIC',roomModel:'test',elevationM:0,scheduleAvailable:true,rooms:[{name:'LOBBY',areaM2:22}]},
    {index:1,label:'LEVEL 01',role:'RESIDENTIAL',roomModel:'test',elevationM:3.2,scheduleAvailable:true,rooms:[{name:'ROOM A',areaM2:28},{name:'BATH',areaM2:5}]},
    {index:2,label:'LEVEL 02',role:'RESIDENTIAL',roomModel:'test',elevationM:6.4,scheduleAvailable:true,rooms:[{name:'ROOM B',areaM2:29}]}
  ]}),
  floorAudit:()=>({status:'PASS',floorCount:3}),
  getRoomGeometryBundle:()=>({release:'test',floors:[{index:0,rooms:[{name:'LOBBY'}],program:{ready:true,cells:[{name:'LOBBY',areaM2:22}]}}]}),
  buildAllFloorPlansDXF:()=>({content:validCad,floors:3,roomProgramFresh:true}),
  buildMainBuildingDXF:()=>({content:validCad,floors:3,explode:true}),
  buildAssembledBuildingDXF:()=>({content:validCad,floors:3,explode:false})
};
global.TERRAVEX_REINFORCEMENT_STUDIO = {
  getPackage:()=>({sourceModelSignature:'SIG-1',linkedMainDesign:{id:'DESIGN-01'},member:{id:'B1'}}),
  getModelSignature:()=> 'SIG-1',
  getCadOutputsForDesign:()=>({twoD:{content:minimalDxf('LINE',null,true),units:'mm'},threeD:{content:minimalDxf('LINE',null,true),units:'mm'}}),
  buildReportHtml:()=> '<html><body>Rebar report</body></html>'
};
global.TERRAVEX_STRUCTURAL_ANALYSIS_V92 = {
  getModel:()=>({title:'Project frame model',nodes:[{id:'N1',x:0,y:0,support:'fixed',loads:[{case:'D',fx:0,fy:-5,mz:0}]},{id:'N2',x:5,y:0,support:'pin',loads:[]}],members:[{id:'B1',ni:'N1',nj:'N2',E_GPa:25,A_mm2:10000,I_mm4:80000000,depth_mm:300,udl:{D:1,L:1,W:0}}]}),
  getReport:()=>({generatedAt:'2026-12-08T00:00:00Z',classification:'PRELIMINARY',model:{...global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel(),nodeCount:2,memberCount:1},results:[{combo:{id:'C1'},memberResults:[]}]})
};
global.TERRAVEX_LIVE_3D_MONITOR = {
  getViewGeometry:()=>({unifiedModelRevision:'TVX-TEST-REV-1',unifiedModelGeometryLink:{status:'PASS'},windowGeometrySchedule:[{edgeIndex:1,widthM:1.2,heightM:1.5,sillM:.9,headM:2.4,style:'sliding'}],doorGeometryAudit:{count:4,status:'concept-audit'},stairPlacement:{status:'placed-but-needs-review'},structuralGridStatus:'REFERENCE_GRID'})
};
const snapshot = {
  projectName:'Field Test Building',projectId:'P-01',inputFingerprint:'FP-01',
  model:{projectTitle:'Field Test Building',createdAt:model.createdAt,floors:3,floorHeightM:3.2},
  fields:[{id:'mepPipeSize',label:'Pipe size',pageTitle:'MEP',group:'Plumbing',provided:true,value:'100 mm'}],
  materials:[],evidence:[],fieldReadiness:[],criticalChecklist:[]
};
const result = engine.build(snapshot);
assert.equal(result.stats.version,'159.0.0');
assert.ok(result.stats.dxfCount >= 7, 'expected set-out + floor + 3D + reinforcement + structural CAD');
assert.equal(engine.validateDxf(minimalDxf('LINE',null,true)).units,'NOT DECLARED IN R12 HEADER','R12 source with CRLF and source-declared units should validate');
const names = new Set(result.artifacts.map(a=>a.name));
for (const expected of [
  '06-FIELD-EXECUTION/01-SITE-BUILDING-SET-OUT-LOCAL-XY-R12-METRES.dxf',
  '06-FIELD-EXECUTION/02-ALL-FLOOR-PLANS-COORDINATION-R12-METRES.dxf',
  '06-FIELD-EXECUTION/03-BUILDING-EXPLODED-3D-COORDINATION-R12-METRES.dxf',
  '06-FIELD-EXECUTION/04-BUILDING-ASSEMBLED-3D-COORDINATION-R12-METRES.dxf',
  '06-FIELD-EXECUTION/05-LINKED-REINFORCEMENT-MEMBER-DETAIL-2D-R12-MM.dxf',
  '06-FIELD-EXECUTION/07-USER-STRUCTURAL-2D-FRAME-REFERENCE-R12-METRES.dxf',
  '06-FIELD-EXECUTION/FIELD-INSPECTION-TEST-PLAN-HOLDPOINT-TEMPLATE-v159.csv',
  '06-FIELD-EXECUTION/CONSTRUCTION-SEQUENCE-AND-DEPENDENCY-TEMPLATE-v159.csv',
  '02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json'
]) assert.ok(names.has(expected), `missing ${expected}`);
for (const a of result.artifacts.filter(x=>x.name.toLowerCase().endsWith('.dxf'))) engine.validateDxf(a.content);
const gap = result.artifacts.find(x=>x.name==='02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json');
const gapData = JSON.parse(gap.content);
assert.equal(gapData.status.settingOut.startsWith('GENERATED'),true);
assert.equal(gapData.status.floorPlans.startsWith('GENERATED'),true);
assert.equal(gapData.status.reinforcement.startsWith('GENERATED'),true);
assert.equal(gapData.status.structuralFrame.startsWith('GENERATED'),true);
const inputCsv = result.artifacts.find(x=>x.name==='03-SCHEDULES/LIVE-MODEL-WINDOW-GEOMETRY-SCHEDULE-v159.csv');
assert.match(inputCsv.content,/1.2/);

// Demo and stale-source guard: no demo or stale frame / rebar CAD should be exported.
global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel = ()=>({title:'Simply Supported Beam — Verification Example',nodes:[{id:'N1',x:0,y:0},{id:'N2',x:2,y:0}],members:[{id:'M1',ni:'N1',nj:'N2'}]});
global.TERRAVEX_REINFORCEMENT_STUDIO.getModelSignature = ()=> 'NEW-SIGNATURE';
const guarded = engine.build(snapshot);
const guardedNames = guarded.artifacts.map(a=>a.name);
assert.ok(!guardedNames.some(n=>n.includes('USER-STRUCTURAL-2D-FRAME')),'default demo must be excluded');
assert.ok(!guardedNames.some(n=>n.includes('LINKED-REINFORCEMENT-MEMBER-DETAIL')),'stale reinforcement must be excluded');

// A structurally stale report with the same title and node/member counts must not be exported.
const priorStructuralModel = global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel();
global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel = ()=>({...priorStructuralModel,nodes:priorStructuralModel.nodes.map((n,i)=>i===1?{...n,x:6}:n)});
const staleReport = engine.build(snapshot);
assert.ok(!staleReport.artifacts.some(a=>a.name.includes('USER-STRUCTURAL-2D-FRAME')),'stale structural report must be excluded');
global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel = ()=>priorStructuralModel;

// Malformed structural coordinates must be disclosed as a gap, not crash package generation.
global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel = ()=>({title:'Project frame model',nodes:[{id:'N1',x:NaN,y:0},{id:'N2',x:5,y:0}],members:[{id:'B1',ni:'N1',nj:'N2'}]});
global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getReport = ()=>({model:{...global.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getModel(),nodeCount:2,memberCount:1},results:[{combo:{id:'C1'}}]});
const malformed = engine.build(snapshot);
assert.ok(!malformed.artifacts.some(a=>a.name.includes('USER-STRUCTURAL-2D-FRAME')),'non-finite structural node must be excluded');

// Floor engine limit regression: 100-storey model must report 60/100, never claim all floors exist.
const hundredStoreySnapshot = {...snapshot, model:{...snapshot.model, floors:100}};
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getSnapshot = ()=>({model:{...model,floors:100},floors:Array.from({length:60},(_,i)=>({index:i,label:i===0?'GROUND FLOOR':'LEVEL '+i,role:'TEST',roomModel:'test',elevationM:i*3.2,scheduleAvailable:false,rooms:[]}))});
const partialFloors = engine.build(hundredStoreySnapshot);
const partialMatrix = JSON.parse(partialFloors.artifacts.find(a=>a.name==='02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json').content);
assert.match(partialMatrix.status.floorPlans,/60\/100.*PARTIAL/,'floor limit must be disclosed');
assert.ok(partialMatrix.missingOrBlocked.some(g=>g.area==='All-floor plan coverage' && g.status==='PARTIAL'),'partial floor coverage gap required');

// A malformed specialist drawing must be skipped with a gap, not cancel the whole delivery.
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getSnapshot = ()=>({model:{...model,floors:3},floors:[{index:0,label:'GROUND FLOOR',role:'PUBLIC',roomModel:'test',elevationM:0,scheduleAvailable:true,rooms:[{name:'LOBBY',areaM2:22}]},{index:1,label:'LEVEL 01',role:'RESIDENTIAL',roomModel:'test',elevationM:3.2,scheduleAvailable:true,rooms:[{name:'ROOM A',areaM2:28}]},{index:2,label:'LEVEL 02',role:'RESIDENTIAL',roomModel:'test',elevationM:6.4,scheduleAvailable:true,rooms:[{name:'ROOM B',areaM2:29}]}]});
const savedPlanBuilder = global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAllFloorPlansDXF;
const savedExplodedBuilder = global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildMainBuildingDXF;
const savedRebarCad = global.TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign;
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAllFloorPlansDXF = ()=>({content:'NOT A DXF'});
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildMainBuildingDXF = ()=>({content:'NOT A DXF'});
global.TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign = ()=>({twoD:{content:'NOT A DXF',units:'mm'},threeD:{content:'NOT A DXF',units:'mm'}});
const isolatedFailures = engine.build(snapshot);
const isolatedGap = JSON.parse(isolatedFailures.artifacts.find(a=>a.name==='02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json').content);
assert.ok(isolatedGap.missingOrBlocked.some(g=>g.status==='INVALID SOURCE DXF'),'invalid floor CAD must be reported');
assert.ok(isolatedFailures.artifacts.some(a=>a.name==='06-FIELD-EXECUTION/01-SITE-BUILDING-SET-OUT-LOCAL-XY-R12-METRES.dxf'),'valid set-out must survive unrelated specialist CAD failure');
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAllFloorPlansDXF = savedPlanBuilder;
global.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildMainBuildingDXF = savedExplodedBuilder;
global.TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign = savedRebarCad;

// Plot geometry NONE means no pseudo-survey set-out drawing.
model.plotGeometrySpecified = false;
const noPlot = engine.build(snapshot);
assert.ok(!noPlot.artifacts.some(a=>a.name.includes('SITE-BUILDING-SET-OUT')),'proxy-only plot must not create set-out drawing');

console.log(JSON.stringify({version:result.stats.version,artifactCount:result.stats.artifactCount,dxfCount:result.stats.dxfCount,drawingCount:result.stats.drawingCount,gapCount:result.stats.gapCount,validDxfFiles:result.stats.dxfCount,guardedDefaultDemoExcluded:true,staleReinforcementExcluded:true,invalidStructuralCoordinatesBlocked:true,staleStructuralReportExcluded:true,malformedSpecialistDrawingIsolated:true,sixtyFloorLimitDisclosed:true,noPlotSetoutBlocked:true},null,2));
