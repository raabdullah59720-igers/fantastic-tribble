'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('advanced-workbench.js','utf8');
const start=source.indexOf(' function getUnifiedProjectModel(r=latest,designOverride=null){');
const end=source.indexOf('\n function getUnifiedModelStatus',start);
assert.ok(start>=0&&end>start,'canonical model factory exists');
const fn=source.slice(start,end);
let active=null;
function area(points){let sum=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];sum+=a[0]*b[1]-b[0]*a[1];}return Math.abs(sum/2);}
function makeLayout(r){
 const site=r.sitePoints.map(p=>p.slice()),foot=r.footprintPoints.map(p=>p.slice());
 const all=site.concat(foot),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
 return {sitePoints:site,siteBoundaryPoints:site,footprintPoints:foot,footprintGeometry:{method:'QA FIXTURE',coverageTarget:r.coverage,coverageActual:r.coverage,areaM2:area(foot),targetAreaM2:area(foot),insetDistanceM:0,areaRelativeError:0},minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys),plotW:Math.max(...xs)-Math.min(...xs),plotH:Math.max(...ys)-Math.min(...ys),fMinX:Math.min(...foot.map(p=>p[0])),fMaxX:Math.max(...foot.map(p=>p[0])),fMinY:Math.min(...foot.map(p=>p[1])),fMaxY:Math.max(...foot.map(p=>p[1])),w:Math.max(...foot.map(p=>p[0]))-Math.min(...foot.map(p=>p[0])),h:Math.max(...foot.map(p=>p[1]))-Math.min(...foot.map(p=>p[1])),style:r.layoutStyle||'linear',requestedStyle:r.layoutStyle||'linear',layoutLabel:'QA layout',layoutDescription:'QA fixture',zones:(r.profile?.zones||[{name:'QA ZONE',role:'ZONE'}]).map(z=>({label:z.name||'QA ZONE',role:z.role||'ZONE',points:foot,area:area(foot)})),corridors:[],corridorPolygons:[],voids:[],voidOpenings:[],corePolygons:[],greenPolygons:[],gridLines:[],pavilions:[],layoutWarnings:[],plotGeometrySpecified:r.plotGeometrySpecified!==false};
}
const window={TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130:{triangulate(poly){
 if(!Array.isArray(poly)||poly.length<3||poly.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))return {ok:false,reason:'invalid coordinates',triangles:[]};
 if(area(poly)<1e-8)return {ok:false,reason:'zero-area / self-intersection fixture',triangles:[]};
 return {ok:true,triangles:Array.from({length:Math.max(1,poly.length-2)},(_,i)=>[0,i+1,i+2])};
}}};
const sandbox={window,latest:null,activeCatalogDesign:()=>active,getPlanLayout:makeLayout,JSON,Math,Number,String,Array,Object,Set,Map,Error,Infinity};
vm.runInNewContext(`let unifiedModelCacheResult=null,unifiedModelCacheKey='',unifiedModelCacheModel=null;\n${fn}\nthis.buildModel=getUnifiedProjectModel;`,sandbox,{timeout:5000,filename:'getUnifiedProjectModel-v157.js'});
const base={projectTitle:'QA PARAMETRIC HOUSE',buildingUse:'residential',shape:'rectangle',modelGeometry:'rectangle',floors:6,dimA:40,dimB:30,coverage:68,floorHeight:3,height:18,plotArea:1200,footprint:816,gfa:4896,perimeter:140,far:4.08,autoAssumptions:{source:'USER-ENTERED'},plotGeometrySpecified:true,layoutStyle:'linear',profile:{key:'residential',label:'Residential'},sitePoints:[[0,0],[40,0],[40,30],[0,30]],footprintPoints:[[3,3],[37,3],[37,27],[3,27]]};
const model=sandbox.buildModel(base,null);
assert.equal(model.schemaVersion,'terravex.unified-parametric-building-model.v157');
assert.equal(model.valid,true,'normal rectangular model validates');
assert.equal(model.validation.checks.sitePolygon,'PASS');
assert.equal(model.validation.checks.footprintPolygon,'PASS');
assert.equal(model.validation.checks.footprintInsideSite,'PASS');
assert.equal(model.validation.checks.verticalStack,'PASS');
assert.equal(model.project.footprintAreaM2,816);
assert.equal(model.project.grossFloorAreaM2,4896);
assert.equal(model.levels.length,7,'ground datum plus six storey levels');
assert.equal(model.levels[6].elevationM,18);
assert.equal(model.dimensions.footprint.edgeSchedule.length,4);
assert.match(model.revision,/^TVX157-[0-9a-f]{8}$/);
assert.equal(sandbox.buildModel(base,null),model,'identical input reuses the same cached canonical model object');

const single={id:'single-window',name:'Casement Window',group:'window',category:'Windows',sourceStatus:'SOURCE_EXTRACTED_NAME_ONLY'};
const withSingle=sandbox.buildModel(base,single);
assert.ok(withSingle.valid);
assert.equal(withSingle.concept.components.length,1,'a single selected design is retained in the model manifest');
assert.equal(withSingle.concept.components[0].id,'single-window');
assert.notEqual(withSingle.revision,model.revision,'design composition changes the canonical revision');

const composed={id:'composition-1',name:'Window + Stair',components:[single,{id:'stair-1',name:'Dog-Legged Stair',group:'staircase',generatorFamily:'stairs',sourceStatus:'SOURCE_EXTRACTED_NAME_ONLY'}]};
const withComposition=sandbox.buildModel(base,composed);
assert.equal(withComposition.concept.components.length,2);
assert.notEqual(withComposition.revision,withSingle.revision);

const changedLayout={...base,layoutStyle:'central-core'};
const changedModel=sandbox.buildModel(changedLayout,null);
assert.notEqual(changedModel.revision,model.revision,'layout change invalidates the model cache and revision');
const changedProfile={...base,profile:{key:'residential',label:'Residential',zones:[{name:'ALTERNATE PROGRAM ZONE',share:1,role:'ZONE'}]}};
const changedProfileModel=sandbox.buildModel(changedProfile,null);
assert.notEqual(changedProfileModel.revision,model.revision,'profile zone content invalidates the cached layout and canonical revision');

const outside={...base,footprintPoints:[[35,24],[45,24],[45,29],[35,29]]};
const outsideModel=sandbox.buildModel(outside,null);
assert.equal(outsideModel.valid,false,'footprint crossing the site boundary is blocked');
assert.equal(outsideModel.validation.checks.footprintInsideSite,'FAILED');
assert.ok(outsideModel.errors.some(x=>x.includes('not fully contained')));

const vertical={...base,height:19};
const verticalModel=sandbox.buildModel(vertical,null);
assert.equal(verticalModel.valid,false,'inconsistent storey stack is blocked');
assert.equal(verticalModel.validation.checks.verticalStack,'FAILED');

const concaveSite={...base,shape:'l-shape',sitePoints:[[0,0],[40,0],[40,15],[15,15],[15,30],[0,30]],footprintPoints:[[3,2],[37,2],[37,13],[3,13]],plotArea:825,footprint:374,gfa:2244,coverage:45.33};
const concaveValid=sandbox.buildModel(concaveSite,null);
assert.equal(concaveValid.valid,true,'contained footprint in an L-shaped site validates');
assert.equal(concaveValid.validation.checks.footprintInsideSite,'PASS');

const concaveCrossing={...concaveSite,footprintPoints:[[30,10],[10,30],[5,25],[25,5]],coverage:20};
const concaveCrossingModel=sandbox.buildModel(concaveCrossing,null);
assert.equal(concaveCrossingModel.valid,false,'a footprint edge crossing a concave site notch is blocked even when its vertices are inside');
assert.equal(concaveCrossingModel.validation.checks.footprintInsideSite,'FAILED');

const noPlot={...base,plotGeometrySpecified:false};
const noPlotModel=sandbox.buildModel(noPlot,null);
assert.equal(noPlotModel.valid,true,'neutral visual proxy remains usable when plot selection is NONE');
assert.equal(noPlotModel.sourceBasis,'NO-GEOMETRY-PROXY');
assert.equal(noPlotModel.dimensions.site,null);
assert.ok(noPlotModel.warnings.some(x=>x.includes('visualization proxies')));

const selfCross={...base,sitePoints:[[0,0],[40,30],[40,0],[0,30]]};
const selfCrossModel=sandbox.buildModel(selfCross,null);
assert.equal(selfCrossModel.valid,false,'zero-area/self-crossing site is rejected by polygon checks');
assert.ok(selfCrossModel.errors.some(x=>x.includes('topology failed')));

console.log(JSON.stringify({ok:true,profile:'TERRAVEX v157 CANONICAL PARAMETRIC MODEL',checks:22,verified:['deterministic model cache','single and composed design identity','layout-driven and full profile-zone cache invalidation','convex and concave footprint containment including edge crossing','level stack arithmetic','level schedule','polygon topology','NO GEOMETRY proxy qualification']},null,2));
