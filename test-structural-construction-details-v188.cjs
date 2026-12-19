'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=__dirname;
globalThis.TERRAVEX_ENGINEERING_CAD_MASTER_V171=require(path.join(root,'engineering-cad-master-engine-v171.js'));
globalThis.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172=require(path.join(root,'engineering-architectural-geometry-master-v172.js'));
globalThis.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185=require(path.join(root,'engineering-construction-detail-coordination-v185.js'));
const auditApi=require(path.join(root,'engineering-dxf-detail-completeness-v186.js'));
const api=require(path.join(root,'engineering-structural-construction-details-v188.js'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const output=fs.readFileSync(path.join(root,'engineering-output-command-center-v143.js'),'utf8');
assert.equal((html.match(/engineering-structural-construction-details-v188\.js/g)||[]).length,1,'v188 runtime must be loaded exactly once');
assert.ok(html.indexOf('engineering-construction-detail-coordination-v185.js')<html.indexOf('engineering-structural-construction-details-v188.js'),'v188 runtime must load after v185 data provider');
assert.ok(sw.includes('./engineering-structural-construction-details-v188.js'),'v188 runtime must be in service worker precache');
assert.ok(sw.includes('terravex-apex-shell-v208-0-0-structural-cad-studio-v189-r2000'),'service worker cache must be incremented');
assert.ok(output.includes('doStep(22.91')&&output.includes('TERRAVEX_STRUCTURAL_CONSTRUCTION_DETAILS_V188.buildArtifacts'),'output command centre must call v188');
assert.ok(html.includes('engineering-output-command-center-v143.js?v=188.0.0-structural-cad'),'patched output command centre URL must be cache-busted');
const canonical={valid:true,revision:'TEST-REV-188',schemaVersion:'test',sourceBasis:'TEST FIXTURE',geometry:{unit:'m',buildingFootprint:[[0,0],[20,0],[20,15],[0,15]]},project:{title:'V188 TEST BUILDING',floorHeightM:3.2,totalHeightM:6.4,storeys:2}};
const g=globalThis.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172.createTemplate(canonical);
g.floors[0].stairs=[{id:'ST1',type:'STRAIGHT',origin:[10,2],widthM:1.2,treadM:.28,floorRiseM:3.2,targetRiserM:.16,landingM:1.2,riserCount:20,directionDeg:0,structuralDetail:{waistThicknessM:.18,mainBarDiameterMm:16,distributionBarDiameterMm:10}}];
const gv=globalThis.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172.validate(canonical,g);
assert.equal(gv.ok,true,'v172 geometry fixture should validate: '+JSON.stringify(gv.errors));
const d=globalThis.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185.createTemplate(canonical,g);
d.structural.grid.axesX=[{id:'A',coordinateM:5},{id:'B',coordinateM:15}];
d.structural.grid.axesY=[{id:'1',coordinateM:5},{id:'2',coordinateM:10}];
d.structural.foundations=[{id:'F1',type:'ISOLATED_FOOTING',center:[5,5],dimensionsM:[2,2,.6],topElevationM:-1.0,pileLayout:{positionsLocalM:[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]],diameterM:.3,lengthM:8}}];
d.structural.columns=[{id:'C1',center:[5,5],sizeXM:.4,sizeYM:.4,baseElevationM:-1,topElevationM:3.2}];
d.structural.beams=[{id:'B1',start:[5,5],end:[15,5],widthM:.3,depthM:.55,elevationM:2.9}];
d.structural.slabs=[{id:'SL1',polygon:[[4,4],[16,4],[16,10],[4,10]],thicknessM:.15,elevationM:3.0}];
d.structural.reinforcement=[
{id:'RB1',memberId:'F1',barMark:'F1-B1',diameterMm:16,quantity:14,barLengthM:1.85,spacingMm:150,direction:'BOTH',coverMm:75,sourceRef:'TEST-CALC-01'},
{id:'RB2',memberId:'C1',barMark:'C1-L1',diameterMm:16,quantity:8,barLengthM:3.8,sourceRef:'TEST-CALC-02',barLayout:{longitudinalBars:[[-120,-120],[120,-120],[120,120],[-120,120]],tieSpacingMm:150}},
{id:'RB3',memberId:'B1',barMark:'B1-T1',diameterMm:20,quantity:4,barLengthM:10,sourceRef:'TEST-CALC-03',barLayout:{face:'BOTTOM',count:4,coverMm:40,stirrupSpacingMm:150}},
{id:'RB4',memberId:'SL1',barMark:'SL1-M1',diameterMm:12,quantity:50,barLengthM:4,spacingMm:150,direction:'BOTH',coverMm:25,sourceRef:'TEST-CALC-04'}
];
d.structural.steelConnections=[{id:'SC1',point:[15,5],connectionType:'END_PLATE',memberIds:['B1','B2'],boltDiameterMm:20,boltCount:4,weldSizeMm:6,sourceRef:'TEST-STEEL-CALC',plateWidthMm:240,plateLengthMm:360,plateThicknessMm:16,boltCoordinatesMm:[[-70,-100],[70,-100],[-70,100],[70,100]]}];
const dv=globalThis.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185.validate(canonical,g,d);
assert.equal(dv.ok,true,'v185 detail fixture should validate: '+JSON.stringify(dv.errors));
const result=api.buildArtifacts(canonical,{geometryInput:g,detailInput:d});
assert.equal(result.artifacts.filter(a=>/\.dxf$/i.test(a.name)).length,7);
assert.equal(result.summary.geometryInput,true);
assert.equal(result.summary.detailInput,true);
for(const a of result.artifacts.filter(a=>/\.dxf$/i.test(a.name))){
  assert.match(a.content,/\$ACADVER\n1\nAC1015/);
  assert.match(a.content,/\$INSUNITS\n70\n4/);
  assert.match(a.content,/2\nENTITIES\n/);
  assert.match(a.content,/0\nEOF\n?$/);
}
const audited=auditApi.auditArtifacts(result.artifacts,{mode:'standard',projectTitle:canonical.project.title,modelRevision:canonical.revision});
assert.equal(audited.hardFailures.length,0,'v186 DXF QA should pass: '+JSON.stringify(audited.hardFailures));
assert.equal(audited.summary.dxfCount,7);
assert.ok(audited.summary.totalNativeDimensions>=10,'dimension entities should be present');
assert.ok(result.artifacts.find(a=>a.name.includes('STRUCTURAL-DETAIL-COVERAGE')));
assert.equal(result.artifacts.filter(a=>/SCHEDULE-v188\.csv$/i.test(a.name)).length,6,'six discipline schedules should be exported');
assert.ok(result.artifacts.find(a=>a.name.includes('INPUT-GUIDE')));
const hold=api.buildArtifacts(canonical,{});
assert.equal(hold.artifacts.filter(a=>/\.dxf$/i.test(a.name)).length,7);
assert.equal(hold.summary.holdCount,7,'without current input all discipline sheets should remain HOLD');
const holdAudit=auditApi.auditArtifacts(hold.artifacts,{mode:'standard'});
assert.equal(holdAudit.hardFailures.length,0,'HOLD DXFs must remain structurally valid: '+JSON.stringify(holdAudit.hardFailures));
const stale=JSON.parse(JSON.stringify(d));stale.project.modelRevision='OLD';
const staleResult=api.buildArtifacts(canonical,{geometryInput:g,detailInput:stale});
assert.equal(staleResult.summary.detailInput,false,'stale v185 input must be rejected');
assert.equal(staleResult.summary.holdCount,6,'only stair geometry can be rendered from a fresh v172 source');
console.log(JSON.stringify({version:api.version,artifacts:result.artifacts.length,dxfCount:audited.summary.dxfCount,validDxfCount:audited.summary.validCount,holdDxfCount:audited.summary.holdDrawingCount,nativeDimensions:audited.summary.totalNativeDimensions,entityCount:audited.summary.totalEntities,emptyInputHoldDxfCount:holdAudit.summary.holdDrawingCount,hardFailures:audited.hardFailures.length},null,2));
