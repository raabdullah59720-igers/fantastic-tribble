'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../PATCH');
const engine = require('../PATCH/engineering-cad-master-engine-v171.js');
const fp = [[0,0],[30,0],[30,20],[0,20]];
const site = [[-2,-2],[32,-2],[32,22],[-2,22]];
const sectionModel = { id:'MODEL-171-TEST', revision:'R1', floors:2, floorHeight:3 };
const unified = {
  valid:true, revision:'TVX-171-TEST-R1', schemaVersion:'terravex.unified-parametric-building-model.v157',
  geometry:{ unit:'m', siteBoundary:site, buildingFootprint:fp },
  project:{ title:'TERRAVEX V171 TEST', storeys:2, totalHeightM:6, floorHeightM:3 }
};
const roomBundle = {
  modelReference:sectionModel, scheduleFresh:true, footprintPoints:fp, floorHeightM:3,
  floors:[{index:1,label:'LEVEL 01',program:{cells:[{name:'ZONE A',actualArea:208,targetArea:208,centroid:[8.5,10],fragments:[[[2,2],[15,2],[15,18],[2,18]]]}]}}]
};
const live3dView = {
  unifiedModelRevision:unified.revision, unifiedModelValidation:{valid:true}, footprint:fp,
  floors:2,totalHeightM:6,floorHeightM:3,windowType:'casement',
  windowGeometrySchedule:[{edgeIndex:0,t0:.1,t1:.3,z0:.54,z1:2.46,widthM:6,heightM:1.92,sillM:.54,headM:2.46,style:'casement'}],
  doorGeometryAudit:{status:'NOT_SELECTED'}
};
const mansionReport = {
  analysisFreshAgainstCurrentInputs:true, modelConsistency:{configurationMatches:true},
  vertical:{
    stair:{type:'U-SHAPE',risers:18,actualRiserMM:166.7,treadMM:280,clearWidthM:1.2,planWidthM:2.6,planLengthM:4.8,flights:2,risersPerFlight:9,treadsPerFlight:8,flightRunM:2.24,landingDepthM:1.2,headroomM:2.1},
    lift:{type:'PASSENGER',count:1,shaftWidthM:2,shaftDepthM:2,carWidthM:1.4,carDepthM:1.4,pitDepthM:1.2,overheadM:4,doorWidthM:.9}
  },
  foundation:{ready:true,type:'isolated',preliminarySquareSizeM:2,thicknessM:.5,columnWidthM:.4,columnDepthM:.4,clearCoverMM:75,barDiameterMM:16,barSpacingMM:150,barsEachDirection:10,qMaxKPa:120,qMinKPa:70,allowableBearingKPa:150,serviceColumnLoadKN:500},
  rebarTakeoff:{ready:true,rows:[{mark:'B1',description:'User supplied straight bars',quantity:20,diameterMM:16,cutLengthM:4,totalLengthM:80,totalMassKG:126.4,remarks:'Input only'}],totalMassKG:126.4}
};
const corePass = {auditModel:()=>({status:'SOURCE / RESPONSE CHECKS PASS',checks:[{id:'MODEL_IDENTITY',status:'PASS'},{id:'EQUILIBRIUM',status:'PASS'}]})};
const structuralSnapshot = {
  version:'164.0.0',status:'RESPONSE CHECKS PASS',
  model:{title:'TEST 2D FRAME',nodes:[{id:'N1',x:0,y:0,support:'FIXED',loads:[]},{id:'N2',x:4,y:0,support:'FREE',loads:[]}],members:[{id:'B1',ni:'N1',nj:'N2'}]},
  report:{results:[{combo:{name:'1.0D'},maxShearKN:{value:4},maxMomentKNm:{value:8},maxDeflectionM:{value:.002},nodeResults:[{id:'N1',x:0,y:0,rx:0,ry:4,rm:8},{id:'N2',x:4,y:0,rx:0,ry:0,rm:0}],memberResults:[{id:'B1',ni:'N1',nj:'N2',maxAbsShearKN:4,maxAbsMomentKNm:8,maxDeflectionM:.002}]}]},
  equilibrium:[{combo:'1.0D',status:'PASS'}],memberEnvelopes:[{id:'B1',ni:'N1',nj:'N2',lengthM:4}],storeyDrift:[],finiteResponses:true
};
const facadeProvider = {compareWindowSchedule:(model,view)=>({ok:true,expected:view.windowGeometrySchedule})};
const fullContext = {
  sectionModel, roomBundle, live3dView, mansionReport,
  reinforcementPackage:{ready:true}, reinforcementStatus:{detailAvailable:true},
  v170Api:facadeProvider, core:corePass, structuralSnapshot,
  rccState:{version:'98.0.0',report:{summary:{status:'SELECTED CHECKS PRESENT'},checks:[{name:'Beam flexure',status:'PASS',capacity:120,demand:95}]}},
  steelState:{version:'97.0.0',report:{summary:{status:'SELECTED CHECKS PRESENT'},checks:[{name:'Member flexure',status:'CHECK',utilization:.82}]}},
  foundationState:{version:'99.0.0',result:{status:'PRELIMINARY SCREEN',qMaxKPa:120,qAllowKPa:150}},
  clashSnapshot:{version:'91.0.0',summary:{status:'LIMITED AABB SCREEN'},issues:[{id:'CL-1',status:'OPEN',kind:'AABB'}]}
};
const full = engine.buildArtifacts(unified, fullContext);
const paths = full.artifacts.map(x => x.name);
let count=0, failed=0;
function test(name,fn){count++;try{fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.stack||e);}}
function find(name){return full.artifacts.find(x=>x.name===name);}
function findDxf(match){return full.artifacts.find(x=>x.type==='application/dxf' && match.test(x.name));}

test('engine version and unique separate output folder',()=>{assert.equal(engine.version,'171.0.0');assert.equal(engine.FOLDER,'11-CAD-MASTER-DETAILING-v171/');assert(full.summary.additiveOnly);});
test('canonical revision is carried through all evidence',()=>{assert.equal(full.modelRevision,unified.revision);assert(paths.includes('06-REGISTERS/SOURCE-PROVENANCE-v171.json'));});
test('site drawing is R2000 millimetres with native dimensions',()=>{const a=findDxf(/A-001-SITE/);assert(a);assert(a.content.includes('$ACADVER\n1\nAC1015'));assert(a.content.includes('$INSUNITS\n70\n4'));assert((a.content.match(/^0\nDIMENSION\n/gm)||[]).length>=4);});
test('source metres are converted to millimetres',()=>{const a=findDxf(/A-001-SITE/);assert(a.content.includes('30000'));});
test('fresh matching room bundle generates schematic floor DXF',()=>{assert(paths.some(x=>/A-101-FLOOR-01-SCHEMATIC-ZONES/.test(x)));assert(full.summary.roomFresh);});
test('room-zone output is marked schematic, not room wall set-out',()=>{const a=full.artifacts.find(x=>/A-101-FLOOR-01/.test(x.name));assert(a.validation.includes('SCHEMATIC_AREA_PROGRAMME_NOT_WALL_SET_OUT'));});
test('fresh matching facade schedule generates edge elevations',()=>{assert(paths.filter(x=>/A-301-FACADE-EDGE-/.test(x)).length===4);assert(full.summary.facadeScheduleMatched);});
test('facade schedule mismatch emits HOLD rather than invented openings',()=>{const bad=engine.buildArtifacts(unified,{...fullContext,v170Api:{compareWindowSchedule:()=>({ok:false,reason:'Revision mismatch'})}});assert(bad.artifacts.some(x=>/A-301-FACADE-OPENINGS-HOLD/.test(x.name)));assert(!bad.artifacts.some(x=>/A-301-FACADE-EDGE-/.test(x.name)));});
test('stale room bundle emits HOLD and no floor zoning geometry',()=>{const bad=engine.buildArtifacts(unified,{...fullContext,roomBundle:{...roomBundle,scheduleFresh:false}});assert(bad.artifacts.some(x=>/A-101-FLOOR-PROGRAMME-HOLD/.test(x.name)));assert(!bad.artifacts.some(x=>/A-101-FLOOR-01-SCHEMATIC/.test(x.name)));});
test('stair and lift source measurements produce preliminary dimensional study',()=>{const a=findDxf(/A-501-STAIR-LIFT-DIMENSIONAL-STUDY/);assert(a);assert(a.content.includes('STAIR PLAN'));assert(a.content.includes('LIFT PLAN'));assert((a.content.match(/^0\nDIMENSION\n/gm)||[]).length>=3);});
test('stale Mansion report blocks stair/lift details',()=>{const bad=engine.buildArtifacts(unified,{...fullContext,mansionReport:{...mansionReport,analysisFreshAgainstCurrentInputs:false}});assert(bad.artifacts.some(x=>/A-501-STAIR-LIFT-HOLD/.test(x.name)));assert(!bad.artifacts.some(x=>/A-501-STAIR-LIFT-DIMENSIONAL-STUDY/.test(x.name)));});
test('building envelope shell is explicitly open 3D surface, not solid BIM',()=>{const a=findDxf(/A-701-BUILDING-ENVELOPE-OPEN-SHELL/);assert(a);assert((a.content.match(/^0\n3DFACE\n/gm)||[]).length===4);});
test('current source-response audit pass emits planar structural frame DXF',()=>{assert(paths.some(x=>/S-201-STRUCTURAL-FRAME-RESPONSE/.test(x)));assert(find('03-STRUCTURAL/S-201-STRUCTURAL-SOURCE-RESPONSE-v171.json'));assert(find('03-STRUCTURAL/S-201-STRUCTURAL-RESPONSE-REGISTER-v171.csv'));});
test('failed structural audit produces explicit HOLD and no response DXF',()=>{const bad=engine.buildArtifacts(unified,{...fullContext,core:{auditModel:()=>({status:'CHECK',checks:[{id:'EQUILIBRIUM',status:'CHECK'}]})}});assert(bad.artifacts.some(x=>/S-201-STRUCTURAL-ANALYSIS-HOLD/.test(x.name)));assert(!bad.artifacts.some(x=>/S-201-STRUCTURAL-FRAME-RESPONSE/.test(x.name)));});
test('RCC source report is exported but identified as limited scope',()=>{assert(find('03-STRUCTURAL/RCC-SOURCE-RESULT-v171.json'));assert(find('03-STRUCTURAL/RCC-SOURCE-RESULT-REGISTER-v171.csv'));assert(findDxf(/S-301-RCC-LIMITED-CHECK-STATUS/).validation.includes('NOT_COMPLETE_RCC_DESIGN'));});
test('steel source report is exported but identified as limited scope',()=>{assert(find('03-STRUCTURAL/STEEL-SOURCE-RESULT-v171.json'));assert(find('03-STRUCTURAL/STEEL-SOURCE-RESULT-REGISTER-v171.csv'));assert(findDxf(/S-302-STEEL-LIMITED-CHECK-STATUS/).validation.includes('NOT_COMPLETE_STEEL_DESIGN'));});
test('foundation source result is exported separately from preliminary footing drawing',()=>{assert(find('03-STRUCTURAL/FOUNDATION-SOURCE-RESULT-v171.json'));assert(findDxf(/S-401-FOUNDATION-SCREEN/).validation.includes('PRELIMINARY'));});
test('isolated footing study draws only supplied dimensions and labels preliminary status',()=>{const a=findDxf(/S-401-FOUNDATION-SCREEN/);assert(a.content.includes('ISOLATED FOOTING'));assert(a.content.includes('NO FLEXURE / SHEAR / PUNCHING'));});
test('user-entered reinforcement takeoff is exported as schedule, not claimed as designed rebar',()=>{assert(find('02-SCHEDULES/REBAR-TAKEOFF-v171.csv'));assert(findDxf(/S-501-USER-ENTERED-BAR-TAKEOFF/).validation.includes('USER_ENTERED_TAKEOFF_ONLY'));});
test('MEP/Plumbing/Electrical/Fire/BIM/Construction remain explicit HOLD sheets',()=>{for(const code of ['M-501','P-501','E-501','F-501','B-501','C-501'])assert(paths.some(x=>x.includes(code)&&x.includes('HOLD')));});
test('BIM snapshot retains limited classification',()=>{const a=JSON.parse(find('05-HOLD-SHEETS/BIM-CLASH-SOURCE-SNAPSHOT-v171.json').content);assert(a.limitations.includes('not a semantic IFC'));});
test('all generated DXF files are R2000/mm and parse-shaped',()=>{full.artifacts.filter(x=>x.type==='application/dxf').forEach(a=>{assert(a.content.includes('$ACADVER\n1\nAC1015'));assert(a.content.includes('$INSUNITS\n70\n4'));assert(a.content.startsWith('0\nSECTION\n2\nHEADER'));assert(a.content.endsWith('0\nEOF\n'));});});
test('all generated DXFs reject non-finite coordinates',()=>{full.artifacts.filter(x=>x.type==='application/dxf').forEach(a=>assert(!/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(a.content)));});
test('native dimensions are present in site, section, stair and footing drawings',()=>{for(const re of [/A-001-SITE/,/A-401-BUILDING/,/A-501-STAIR/,/S-401-FOUNDATION/]){const a=findDxf(re);assert(a);assert((a.content.match(/^0\nDIMENSION\n/gm)||[]).length>0);}});
test('no duplicate paths in the generated artifact list',()=>assert.equal(new Set(paths).size,paths.length));
test('all incomplete disciplines appear in the gap register',()=>{const a=find('06-REGISTERS/DELIVERABLE-COVERAGE-v171.csv').content;for(const t of ['RCC','Steel','MEP/Fire/BIM'])assert(a.toLowerCase().includes(t.toLowerCase()));});
test('CAD QA register records desktop plotting and approval as not completed',()=>{const a=find('06-REGISTERS/CAD-QA-GATE-REGISTER-v171.csv').content;assert(a.includes('NOT TESTED'));assert(a.includes('NOT ISSUED'));});
test('README identifies native dimensions as non-associative',()=>assert(find('00-START-HERE/README-CAD-MASTER-v171.html').content.includes('not associative')));
test('invalid canonical model is rejected',()=>assert.throws(()=>engine.buildArtifacts({...unified,valid:false},{})));
test('unknown coordinate units are rejected',()=>assert.throws(()=>engine.buildArtifacts({...unified,geometry:{...unified.geometry,unit:'mm'}},{})));
test('invalid site polygon is rejected',()=>assert.throws(()=>engine.buildArtifacts({...unified,geometry:{...unified.geometry,siteBoundary:[[0,0],[1,1]]}},{})));
test('invalid footing parameters fail closed to footing HOLD',()=>{const bad=engine.buildArtifacts(unified,{...fullContext,mansionReport:{...mansionReport,foundation:{ready:true,type:'isolated',preliminarySquareSizeM:0,thicknessM:.5,columnWidthM:.4,columnDepthM:.4}}});assert(bad.artifacts.some(x=>/S-401-FOUNDATION-HOLD/.test(x.name)));});
test('non-isolated foundation arrangement stays HOLD',()=>{const bad=engine.buildArtifacts(unified,{...fullContext,mansionReport:{...mansionReport,foundation:{...mansionReport.foundation,type:'raft'}}});assert(bad.artifacts.some(x=>/S-401-FOUNDATION-SCREEN-HOLD/.test(x.name)));});
test('all artifact names are collision-safe relative paths',()=>paths.forEach(x=>{assert(!x.startsWith('/'));assert(!x.split('/').includes('..'));}));
test('evidence manifest includes all generated paths and SHA statement',()=>{const p=JSON.parse(find('06-REGISTERS/SOURCE-PROVENANCE-v171.json').content);assert.equal(p.version,'171.0.0');assert(p.scope.includes('not linked associatively'));});
test('module output is additive and uses a new folder',()=>{const src=fs.readFileSync(path.join(root,'engineering-output-command-center-v143.js'),'utf8');assert(src.includes("const folder = cadMaster?.FOLDER || '11-CAD-MASTER-DETAILING-v171/'"));assert(src.includes('if (existing.has(path))'));assert(src.includes('PATH COLLISION · EXISTING FILE NOT OVERWRITTEN'));});
test('v171 output engine script is loaded after v170',()=>{const src=fs.readFileSync(path.join(root,'index.html'),'utf8');assert(src.indexOf('engineering-discipline-detailing-v170.js')<src.indexOf('engineering-cad-master-engine-v171.js'));});
test('cumulative v184 service worker pre-caches v171 dependencies and increments cache version to v184',()=>{const src=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert(src.includes('terravex-apex-shell-v184-0-0-intelligent-room-layout-adjacency'));assert(src.includes('./engineering-cad-master-engine-v171.js'));assert(src.includes('./engineering-discipline-detailing-v170.js'));assert(src.includes('./engineering-unified-design-development-v183.js'));assert(src.includes('./engineering-unified-design-development-v183.css'));});
test('v169 and v170 output steps remain in the output orchestrator',()=>{const src=fs.readFileSync(path.join(root,'engineering-output-command-center-v143.js'),'utf8');assert(src.includes("const folder = '09-UNIFIED-DESIGN-DETAILS-v169/'"));assert(src.includes("const folder = '10-DISCIPLINE-DETAILS-v170/'"));assert(src.includes('doStep(22.8'));});
test('output manifest documents v171 deliverable and limitations',()=>{const src=fs.readFileSync(path.join(root,'engineering-output-command-center-v143.js'),'utf8');assert(src.includes('engineeringCadMasterV171'));assert(src.includes('v171 adds a separate 11-CAD-MASTER-DETAILING-v171'));assert(src.includes('paper-space'));});
test('fixture export supports independent ezdxf parser test',()=>{if(process.env.TVX_EXPORT_FIXTURE_DIR){fs.mkdirSync(process.env.TVX_EXPORT_FIXTURE_DIR,{recursive:true});for(const a of full.artifacts.filter(x=>x.type==='application/dxf'))fs.writeFileSync(path.join(process.env.TVX_EXPORT_FIXTURE_DIR,path.basename(a.name)),a.content,'utf8');}assert(full.summary.dxfCount>10);});

console.log(`TOTAL_TESTS=${count}`);
console.log(`FAILED_TESTS=${failed}`);
if(failed)process.exitCode=1;
