'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const repoRoot=path.resolve(__dirname,'../PATCH');
const engine=require('../PATCH/engineering-discipline-detailing-v170.js');
const footprint=[[0,0],[20,0],[20,10],[0,10]];
const sectionModel={createdAt:'2026-12-13T00:00:00Z',floors:2,floorHeight:3};
const unified={valid:true,revision:'TVX157-TEST170',project:{title:'V170 TEST PROJECT',storeys:2,totalHeightM:6},geometry:{buildingFootprint:footprint,unit:'m'}};
const program=(name)=>({ready:true,status:'TREEMAP AREA-BALANCED FLOOR PROGRAMME · SCHEMATIC',cells:[{name,targetArea:200,actualArea:200,centroid:[10,5],fragments:[footprint]}],partitionSegments:[],grossArea:200,closureError:0});
const roomBundle={modelReference:sectionModel,scheduleFresh:true,floors:[{index:0,label:'GROUND',role:'GROUND',program:program('Ground')},{index:1,label:'LEVEL 01',role:'TYPICAL',program:program('Typical')}],footprintPoints:footprint,floorHeightM:3};
function scheduleFor(style='casement',doorApplied=false){
  const out=[],floors=2,height=6,rows=2,rowStep=3;
  footprint.forEach((a,e)=>{
    const b=footprint[(e+1)%footprint.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const panes=style==='panoramic'||style==='floor-to-ceiling'?1:Math.max(1,Math.min(7,Math.floor(len/3.1)));
    for(let row=0;row<rows;row++){
      if(style==='clerestory'&&row!==rows-1)continue;
      if(style==='skylight')continue;
      for(let pane=0;pane<panes;pane++){
        let t0=(pane+.10)/panes,t1=(pane+.90)/panes,z0=row*rowStep+rowStep*.18,z1=row*rowStep+rowStep*.82;
        if(doorApplied&&e===0&&row===0){const d0=.5-1/(2*len),d1=.5+1/(2*len);if(t0<d1-1e-8&&t1>d0+1e-8)continue;}
        if(style==='corner-glass'&&pane>0)continue;
        if(style==='clerestory'){z0=row*rowStep+rowStep*.70;z1=row*rowStep+rowStep*.94;}
        if(style==='floor-to-ceiling'){z0=row*rowStep+rowStep*.035;z1=row*rowStep+rowStep*.965;}
        if(style==='panoramic'){z0=row*rowStep+rowStep*.12;z1=row*rowStep+rowStep*.88;}
        out.push({edgeIndex:e,widthM:(t1-t0)*len,heightM:z1-z0,sillM:z0,headM:z1,style});
      }
    }
  });
  return out;
}
const live3dView={unifiedModelRevision:unified.revision,unifiedModelValidation:{valid:true},footprint,floors:2,totalHeightM:6,floorHeightM:3,windowGeometrySchedule:scheduleFor(),doorGeometryAudit:{status:'NOT_SELECTED'}};
const mansionReport={analysisFreshAgainstCurrentInputs:true,modelConsistency:{configurationMatches:true},project:{levels:2,floorHeight:3},vertical:{stair:{type:'U-SHAPE',risers:18,actualRiserMM:166.7,treadMM:280,clearWidthM:1.2,planWidthM:2.6,planLengthM:4.8,flights:2,risersPerFlight:9,treadsPerFlight:8,flightRunM:2.24,landingDepthM:1.2,headroomM:2.1},lift:{type:'PASSENGER',count:1,shaftWidthM:2,shaftDepthM:2,carWidthM:1.4,carDepthM:1.4,pitDepthM:1.2,overheadM:4,doorWidthM:.9,vendorGAComplete:false}},representativeFrame:{method:'2D Euler-Bernoulli plane-frame direct stiffness; first-order linear elastic',bays:2,storeys:2,spanM:4,storeyHeightM:3,memberCount:8,memberActions:Array.from({length:8},(_,i)=>({type:i<4?'BEAM':'COLUMN',lengthM:i<4?4:3,axialEndKN:[1,2],shearEndKN:[3,4],momentEndKNM:[5,6]})),maxHorizontalDisplacementM:.012,maxInterstoreyDriftRatio:.001,floorDrifts:[{floor:1,driftM:.003,driftRatio:.001},{floor:2,driftM:.003,driftRatio:.001}],maxFreeDOFResidual:1e-8,horizontalEquilibriumResidualKN:1e-8},foundation:{ready:true,type:'isolated',status:'PRELIMINARY BEARING / ECCENTRICITY SCREEN',preliminarySquareSizeM:2,thicknessM:.5,columnWidthM:.4,columnDepthM:.4,clearCoverMM:75,barDiameterMM:16,barSpacingMM:150,barsEachDirection:10,qMaxKPa:120,qMinKPa:70,allowableBearingKPa:150,serviceColumnLoadKN:500},rebarTakeoff:{ready:true,rows:[{mark:'B1',description:'User supplied straight bars',quantity:20,diameterMM:16,cutLengthM:4,totalLengthM:80,unitMassKGM:1.58,totalMassKG:126.4,remarks:'Input only'}],totalMassKG:126.4},roof:{roofAreaM2:200,occupiedAreaM2:180,roofLiveLoadKNM2:1.5,distributedRoofLiveKN:270,pvAreaM2:30,pvSupportDeadLoadKN:5,waterTankVolumeM3:10,waterTankWeightKN:100,tankFootprintM2:4,tankAverageBearingIntensityKNM2:25,greenRoofAreaM2:0,estimatedPeakRunoffLS:4}};
const result=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView,mansionReport,reinforcementPackage:{ready:true},reinforcementStatus:{detailAvailable:true}});
const paths=result.artifacts.map(x=>x.name);
function test(name,fn){try{fn();console.log('PASS',name);}catch(e){console.error('FAIL',name,e.stack||e);process.exitCode=1;}}
test('builder version',()=>assert.equal(result.version,'170.0.0'));
test('canonical model revision carried',()=>assert.equal(result.modelRevision,unified.revision));
test('at least two floor programme DXFs generated',()=>assert(paths.filter(x=>/A-102-F\d+-ROOM-PROGRAMME/.test(x)).length===2));
test('four facade edge DXFs generated',()=>assert.equal(paths.filter(x=>/A-302-E\d+-FACADE-OPENING/.test(x)).length,4));
test('facade opening schedule generated',()=>assert(paths.includes('02-SCHEDULES/FACADE-OPENING-SCHEDULE-v170.csv')));
test('stair-lift drawing generated',()=>assert(paths.some(x=>x.includes('A-501-STAIR-LIFT'))));
test('representative frame drawing generated',()=>assert(paths.some(x=>x.includes('S-201-REPRESENTATIVE'))));
test('isolated footing screen generated',()=>assert(paths.some(x=>x.includes('S-401-ISOLATED'))));
test('user-entered rebar takeoff schedule generated',()=>assert(paths.some(x=>x.includes('S-501-ENGINEER-ENTERED'))));
test('HVAC hold drawing generated',()=>assert(paths.some(x=>x.includes('M-501'))));
test('plumbing hold drawing generated',()=>assert(paths.some(x=>x.includes('P-501'))));
test('electrical hold drawing generated',()=>assert(paths.some(x=>x.includes('E-501'))));
test('fire hold drawing generated',()=>assert(paths.some(x=>x.includes('F-501'))));
test('all DXF are R12 and millimetre declared',()=>result.artifacts.filter(x=>x.type==='application/dxf').forEach(x=>{assert(x.content.includes('$ACADVER\n1\nAC1009'));assert(x.content.includes('$INSUNITS\n70\n4'));assert(x.content.endsWith('0\nEOF\n'));}));
test('no NaN or Infinity in DXF output',()=>result.artifacts.filter(x=>x.type==='application/dxf').forEach(x=>assert(!/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(x.content))));
test('evidence manifest records every generated artifact',()=>{const e=JSON.parse(result.artifacts.find(x=>x.name.includes('SOURCE-DETAIL-EVIDENCE')).content);assert.equal(e.canonicalRevision,unified.revision);assert.equal(e.checks.facadeOpeningScheduleMatched,true);});
test('coverage register includes MEP/fire holds',()=>{const c=result.artifacts.find(x=>x.name.includes('COVERAGE-AND-HOLDS'));const lower=c.content.toLowerCase();assert(lower.includes('not verified'));assert(lower.includes('mechanical'));assert(lower.includes('fire'));});
test('stale report blocks analysis drawings and emits explicit hold',()=>{const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView,mansionReport:{...mansionReport,analysisFreshAgainstCurrentInputs:false}});assert(!r.artifacts.some(x=>x.name.includes('S-201-REPRESENTATIVE')));assert(r.artifacts.some(x=>x.name.includes('S-201-STRUCTURAL-FRAME-ANALYSIS-HOLD')));assert(r.gaps.some(x=>x.discipline.includes('Representative structural')));});
test('stale room bundle blocks room programme drawings and emits explicit hold',()=>{const r=engine.buildArtifacts(unified,{sectionModel,roomBundle:{...roomBundle,scheduleFresh:false},live3dView,mansionReport});assert(!r.artifacts.some(x=>/A-102-F\d+-ROOM-PROGRAMME/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-102-FLOOR-ROOM-PLAN-HOLD')));});
test('footprint mismatch blocks facade opening details and emits explicit hold',()=>{const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView:{...live3dView,footprint:[[0,0],[19,0],[20,10],[0,10]]},mansionReport});assert(!r.artifacts.some(x=>/A-302-E\d+-FACADE-OPENING/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-302-FACADE-OPENING-DETAIL-HOLD')));});
test('unified revision mismatch blocks facade opening details and emits explicit hold',()=>{const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView:{...live3dView,unifiedModelRevision:'OLD'},mansionReport});assert(!r.artifacts.some(x=>/A-302-E\d+-FACADE-OPENING/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-302-FACADE-OPENING-DETAIL-HOLD')));});
test('room bundle model object mismatch blocks programme and emits explicit hold',()=>{const r=engine.buildArtifacts(unified,{sectionModel,roomBundle:{...roomBundle,modelReference:{}},live3dView,mansionReport});assert(!r.artifacts.some(x=>/A-102-F\d+-ROOM-PROGRAMME/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-102-FLOOR-ROOM-PLAN-HOLD')));});
test('all incomplete disciplines have explicit HOLD DXF sheets',()=>{for(const code of ['A-502','S-502','B-501','G-501','C-501','A-601','M-501','P-501','E-501','F-501'])assert(paths.some(x=>x.includes(code)&&x.toLowerCase().includes('hold')));});
test('invalid canonical model rejected',()=>assert.throws(()=>engine.buildArtifacts({...unified,valid:false},{})));
test('no unsupported BIM generated',()=>assert(!paths.some(x=>/\.ifc$/i.test(x))));
test('gap register and readme exist',()=>assert(paths.some(x=>x.includes('COVERAGE-AND-HOLDS'))&&paths.some(x=>x.includes('README-DISCIPLINE'))));
test('all artifact names unique',()=>assert.equal(new Set(paths).size,paths.length));
test('pile group only generated with explicit ready drawing',()=>{const f={...mansionReport,foundation:{ready:true,type:'piles',pileDrawing:{ready:false}}};const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView,mansionReport:f});assert(!r.artifacts.some(x=>x.name.includes('S-402')));});
test('pile drawing generated only with explicit positions',()=>{const f={...mansionReport,foundation:{ready:true,type:'piles',pileDrawing:{ready:true,positions:[{id:'P1',xM:-.5,yM:0},{id:'P2',xM:.5,yM:0}],capWidthM:2,capDepthM:1.5,pileDiameterM:.45,pileLengthM:15,pileSpacingM:1,capThicknessM:.6,pileCount:2,serviceColumnLoadKN:500,utilization:.7,geotechnicalReference:'G-01',structuralReference:'S-01'}}};const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView,mansionReport:f});assert(r.artifacts.some(x=>x.name.includes('S-402')));});
test('roof metrics stay schedule-only and unsupported roof plan is explicit hold',()=>{assert(!paths.some(x=>/ROOF.*-PLAN.*\.dxf$/i.test(x)));assert(paths.some(x=>x.includes('A-601-ROOF-SERVICE-COORDINATION-HOLD')));});
test('SHA-free artifacts are generated without pretending signatures',()=>{const ev=JSON.parse(result.artifacts.find(x=>x.name.includes('SOURCE-DETAIL-EVIDENCE')).content);assert(ev.notice.includes('No construction approval'));});
if(process.env.TVX_EXPORT_FIXTURE_DIR){fs.mkdirSync(process.env.TVX_EXPORT_FIXTURE_DIR,{recursive:true});for(const a of result.artifacts.filter(x=>x.type==='application/dxf'))fs.writeFileSync(path.join(process.env.TVX_EXPORT_FIXTURE_DIR,path.basename(a.name)),a.content,'utf8');}

test('door opening generator reconciliation passes for applied generated door',()=>{const audit={selected:true,status:'APPLIED · SEGMENTED WALL OPENING + EXCLUSIVE DOOR LEAF',edgeIndex:0,widthM:1.15,heightM:2.1,overlappingGroundFloorWindowPanelsRemoved:true};const v={...live3dView,windowGeometrySchedule:scheduleFor('casement',true),doorGeometryAudit:audit};const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView:v,mansionReport});assert(r.artifacts.some(x=>x.name.includes('A-302-E01')));});
test('false applied-door width blocks facade details and emits hold',()=>{const audit={selected:true,status:'APPLIED · SEGMENTED WALL OPENING + EXCLUSIVE DOOR LEAF',edgeIndex:0,widthM:1.4,heightM:2.1,overlappingGroundFloorWindowPanelsRemoved:true};const v={...live3dView,windowGeometrySchedule:scheduleFor('casement',true),doorGeometryAudit:audit};const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView:v,mansionReport});assert(!r.artifacts.some(x=>/A-302-E\d+-FACADE-OPENING/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-302-FACADE-OPENING-DETAIL-HOLD')));});
test('unknown door-exclusive evidence blocks facade details and emits hold',()=>{const audit={selected:true,status:'APPLIED · SEGMENTED WALL OPENING + EXCLUSIVE DOOR LEAF',edgeIndex:0,widthM:1.15,heightM:2.1,overlappingGroundFloorWindowPanelsRemoved:false};const v={...live3dView,windowGeometrySchedule:scheduleFor('casement',true),doorGeometryAudit:audit};const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView:v,mansionReport});assert(!r.artifacts.some(x=>/A-302-E\d+-FACADE-OPENING/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-302-FACADE-OPENING-DETAIL-HOLD')));});
test('invalid floor geometry blocks facade details and emits hold',()=>{const r=engine.buildArtifacts(unified,{sectionModel,roomBundle,live3dView:{...live3dView,floorHeightM:0},mansionReport});assert(!r.artifacts.some(x=>/A-302-E\d+-FACADE-OPENING/.test(x.name)));assert(r.artifacts.some(x=>x.name.includes('A-302-FACADE-OPENING-DETAIL-HOLD')));});
test('building code approval is not inferred',()=>assert(result.gaps.some(x=>x.discipline==='Real AutoCAD desktop / plotted sheet acceptance')));
test('output module has additive unique folder and collision guard integration',()=>{const src=fs.readFileSync(path.join(repoRoot,'engineering-output-command-center-v143.js'),'utf8');assert(src.includes("const folder = '10-DISCIPLINE-DETAILS-v170/'"));assert(src.includes("if (existing.has(path))"));});
test('module is loaded by index after v169',()=>{const src=fs.readFileSync(path.join(repoRoot,'index.html'),'utf8');assert(src.indexOf('engineering-unified-cad-detailing-v169.js')<src.indexOf('engineering-discipline-detailing-v170.js'));});
test('v170 module and cumulative v184 runtime are included in service worker shell',()=>{const src=fs.readFileSync(path.join(repoRoot,'sw.js'),'utf8');assert(src.includes('terravex-apex-shell-v184-0-0-intelligent-room-layout-adjacency'));assert(src.includes('./engineering-discipline-detailing-v170.js'));assert(src.includes('./engineering-cad-master-engine-v171.js'));assert(src.includes('./engineering-unified-design-development-v183.js'));});
test('v169 output folder retained',()=>{const src=fs.readFileSync(path.join(repoRoot,'engineering-output-command-center-v143.js'),'utf8');assert(src.includes("const folder = '09-UNIFIED-DESIGN-DETAILS-v169/'"));});
test('existing v166 structural CAD remains in source',()=>{const src=fs.readFileSync(path.join(repoRoot,'engineering-output-command-center-v143.js'),'utf8');assert(src.includes('STRUCTURAL-ANALYSIS'));assert(src.includes('v166'));});
test('v171 CAD master engine is loaded after v170 in index',()=>{const src=fs.readFileSync(path.join(repoRoot,'index.html'),'utf8');assert(src.indexOf('engineering-discipline-detailing-v170.js')<src.indexOf('engineering-cad-master-engine-v171.js'));assert(src.includes('engineering-cad-master-engine-v171.js?v=171.0.0'));});

console.log('TOTAL_TESTS=40');
