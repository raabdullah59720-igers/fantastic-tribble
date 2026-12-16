'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const child = require('node:child_process');
const root = process.argv[2] || process.env.TERRAVEX_SOURCE_ROOT;
if (!root) throw new Error('Pass the unpatched Terravex source directory as argv[2] or TERRAVEX_SOURCE_ROOT.');
const patch = path.resolve(__dirname, '..');
const requireRoot = name => require(path.join(root, name));

const cad = requireRoot('engineering-cad-master-engine-v171.js');
global.TERRAVEX_ENGINEERING_CAD_MASTER_V171 = cad;
const geo = requireRoot('engineering-architectural-geometry-master-v172.js');
global.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172 = geo;
const detail = requireRoot('engineering-construction-detail-coordination-v185.js');
global.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185 = detail;
const audit = requireRoot('engineering-dxf-detail-completeness-v186.js');
global.TERRAVEX_DXF_DETAIL_COMPLETENESS_V186 = audit;
const zip = requireRoot('engineering-computational-design-accuracy-core-v113.js');
global.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113 = zip;
const api = require(path.join(patch, 'design-intelligence-field-cad-export-v187.js'));

let testCount = 0;
function test(name, fn) { fn(); testCount++; console.log('PASS ' + String(testCount).padStart(2, '0') + ' ' + name); }

function fixture() {
  const canonical = {
    valid: true, revision: 'QA-FIELD-CAD-187-R01', schemaVersion: 'qa-canonical', sourceBasis: 'EXPLICIT QA FIXTURE',
    project: { title: 'TERRAVEX FIELD CAD QA BUILDING', storeys: 1, floorHeightM: 3, totalHeightM: 3, buildingUse: 'OFFICE' },
    geometry: { unit: 'm', buildingFootprint: [[0,0],[10,0],[10,10],[0,10]], siteBoundary: [[-5,-5],[15,-5],[15,15],[-5,15]] },
    levels: [{ elevationM: 0 }]
  };
  const g = geo.createTemplate(canonical);
  g.floors[0].rooms = [
    { id:'R-01', name:'CONSULTATION ROOM', polygon:[[1,1],[4,1],[4,4],[1,4]], sourceStatus:'USER_DEFINED' },
    { id:'R-02', name:'WAITING ROOM', polygon:[[4.2,1],[7,1],[7,4],[4.2,4]], sourceStatus:'USER_DEFINED' }
  ];
  g.floors[0].walls = [
    { id:'W-01', type:'EXTERIOR', start:[1,1], end:[4,1], thicknessM:.2, heightM:3, baseElevationM:0 },
    { id:'W-02', type:'INTERIOR', start:[4.2,1], end:[7,1], thicknessM:.15, heightM:3, baseElevationM:0 },
    { id:'W-03', type:'EXTERIOR', start:[4,1], end:[4,4], thicknessM:.2, heightM:3, baseElevationM:0 }
  ];
  g.floors[0].openings = [
    { id:'D-01', type:'DOOR', wallId:'W-01', offsetM:.5, widthM:.9, heightM:2.1, sillM:0 },
    { id:'W-01A', type:'WINDOW', wallId:'W-03', offsetM:.7, widthM:1.2, heightM:1.2, sillM:.9 }
  ];
  g.floors[0].stairs = [{ id:'ST-01', type:'STRAIGHT', origin:[5,1], widthM:1.2, treadM:.28, floorRiseM:3, targetRiserM:.17, riserCount:18, landingM:1, directionDeg:0 }];
  g.floors[0].lifts = [{ id:'L-01', origin:[8,8], shaftWidthM:1.8, shaftDepthM:1.8, carWidthM:1.4, carDepthM:1.4, doorWidthM:.9, pitDepthM:1.2, overheadM:4 }];
  g.floors[0].slabThicknessM = .18;
  g.roof = { type:'FLAT', outline:[[0,0],[10,0],[10,10],[0,10]], slopePercent:1, slopeDirectionDeg:90, parapetHeightM:.9, drains:[{id:'RD-01',point:[9,9]}] };

  const d = detail.createTemplate(canonical, g);
  d.architecture.wallAssemblies = [{ wallId:'W-01', layers:[{material:'MASONRY',thicknessM:.175,sourceRef:'SPEC-A'},{material:'PLASTER',thicknessM:.025,sourceRef:'SPEC-B'}] }];
  d.architecture.openingFrames = [{ openingId:'D-01', material:'STEEL', frameDepthMm:100, frameFaceMm:50, sourceRef:'FRAME-SPEC' }];
  d.architecture.facadeElements = [{ id:'FC-01', wallId:'W-03', system:'ALUMINIUM WINDOW', offsetM:.7, widthM:1.2, baseElevationM:.9, heightM:1.2 }];
  d.architecture.roofDrainageDesign = [{ id:'RD-01', designFlowLps:1.2, outletDiameterMm:100, sourceRef:'ROOF-HYD-01' }];
  d.structural.grid.axesX = [{id:'A',coordinateM:2},{id:'B',coordinateM:8}];
  d.structural.grid.axesY = [{id:'1',coordinateM:2},{id:'2',coordinateM:8}];
  d.structural.columns = [{ id:'C-01', center:[2,2], sizeXM:.4, sizeYM:.4, baseElevationM:0, topElevationM:3 }];
  d.structural.beams = [{ id:'B-01', start:[2,2], end:[8,2], widthM:.25, depthM:.45, elevationM:2.7 }];
  d.structural.slabs = [{ id:'SL-01', polygon:[[0,0],[10,0],[10,10],[0,10]], thicknessM:.18, elevationM:0 }];
  d.structural.shearWalls = [{ id:'SW-01', start:[5,5], end:[5,8], thicknessM:.2, heightM:3, baseElevationM:0 }];
  d.structural.foundations = [{ id:'FND-01', type:'ISOLATED FOOTING', center:[2,2], dimensionsM:[2,2,1], topElevationM:0 }];
  d.structural.reinforcement = [{ id:'RB-01', memberId:'B-01', barMark:'B1', diameterMm:16, spacingMm:150, quantity:8, barLengthM:5.8, sourceRef:'REBAR-CALC-01' }];
  d.structural.steelConnections = [{ id:'SC-01', connectionType:'BOLTED SHEAR TAB', point:[8,2], memberIds:['B-01','C-01'], boltDiameterMm:20, boltCount:4, weldSizeMm:6, sourceRef:'CONN-CALC-01' }];
  d.structural.analysisResults = [{ id:'AR-01', caseId:'ULS-01', memberId:'B-01', axialKN:12, shearKN:24, momentKNm:31, displacementMm:4, status:'VERIFIED_SOURCE_RESULT', sourceRef:'FEM-R1-01' }];
  for (const route of d.mep.routes) route.items = [{ id:route.system+'-01', points:[[1,2,2.5],[5,2,2.5],[8,2,2.5]], sizeMm:100, designFlow:1.1, designPressure:220, sourceRef:route.system+'-CALC-01' }];
  d.lifeSafety.exits = [{ id:'EXIT-01', point:[0,2], clearWidthM:1.2 }];
  d.lifeSafety.egressRoutes = [{ id:'EG-01', points:[[2,2,0],[1,2,0],[0,2,0]], clearWidthM:1.2, sourceRef:'FIRE-STRATEGY-01' }];
  d.lifeSafety.fireCompartments = [{ id:'FCOMP-01', polygon:[[0,0],[5,0],[5,10],[0,10]], fireRating:'2HR' }];
  d.site.surveyControlPoints = [{ id:'CP-01', point:[-4,-4,0], coordinateSystem:'LOCAL QA DATUM', accuracyM:.01, sourceRef:'SURVEY-REPORT-01' }];
  d.site.setbackPolygons = [{id:'SB-01',polygon:[[0,0],[10,0],[10,10],[0,10]]}];
  d.site.parkingSpaces = [{id:'PK-01',polygon:[[11,1],[14,1],[14,3.5],[11,3.5]]}];
  d.site.landscapePolygons = [{id:'LS-01',polygon:[[11,5],[14,5],[14,9],[11,9]]}];
  d.site.drainageRoutes = [{id:'SD-01',points:[[11,2,0],[14,2,-.2]],sizeMm:150,sourceRef:'SITE-DRAIN-01'}];
  return { canonical, geometry:g, detail:d };
}

const f = fixture();
const gv = geo.validate(f.canonical, f.geometry);
assert.equal(gv.ok, true, JSON.stringify(gv.errors));
geo.importJSON(JSON.stringify(f.geometry), f.canonical);
const dv = detail.validate(f.canonical, f.geometry, f.detail);
assert.equal(dv.ok, true, JSON.stringify(dv.errors));
detail.importJSON(JSON.stringify(f.detail), f.canonical);
const preGeo = geo.buildArtifacts(f.canonical, { geometryInput:f.geometry });
const floorPlan = preGeo.artifacts.find(a => /A-101-.*FLOOR-PLAN.*\.dxf$/i.test(a.name));
const mesh = preGeo.artifacts.find(a => /03-3D\/.*\.dxf$/i.test(a.name));
assert(floorPlan && mesh, 'Fixture must contain a 2D floor plan and a 3D mesh.');

const model = { projectTitle:'TERRAVEX FIELD CAD QA BUILDING', floors:1, floorHeight:3, shape:'RECTANGULAR', dimA:10, dimB:10 };
const studio = {
  getLatest: () => model,
  getUnifiedProjectModel: () => f.canonical,
  buildPlanDxf: () => floorPlan.content,
  buildDxf: () => mesh.content
};
const automation = { getStudioAudit: () => ({ status:'QA REVIEW', issues:[] }), appendDxfNotes: content => content };
const deps = { studio, automation, geometryApi:geo, detailApi:detail, cadAudit:audit, zipCore:zip, document:null };
const built = api.buildFieldPackages(deps);

const zipDir = path.join(__dirname, 'out-v187');
fs.rmSync(zipDir, { recursive:true, force:true });
fs.mkdirSync(zipDir, { recursive:true });
for (const [key, pkg] of Object.entries(built.packages)) {
  fs.writeFileSync(path.join(zipDir, key + '.zip'), Buffer.from(pkg.zipBytes));
  const out = path.join(zipDir, key);
  fs.mkdirSync(out, { recursive:true });
  const tmp = path.join(zipDir, key + '.zip');
  child.execFileSync('unzip', ['-q', tmp, '-d', out]);
  child.execFileSync('unzip', ['-tq', tmp]);
}

function readAllFiles(dir, base=dir) {
  const out=[];
  for (const ent of fs.readdirSync(dir,{withFileTypes:true})) {
    const p=path.join(dir,ent.name);
    if(ent.isDirectory()) out.push(...readAllFiles(p,base)); else out.push(path.relative(base,p).replace(/\\/g,'/'));
  }
  return out;
}
const twoFiles = readAllFiles(path.join(zipDir,'twoD'));
const threeFiles = readAllFiles(path.join(zipDir,'threeD'));
const allFiles = readAllFiles(path.join(zipDir,'complete'));
const twoDXFs = twoFiles.filter(x=>/\.dxf$/i.test(x));
const threeDXFs = threeFiles.filter(x=>/\.dxf$/i.test(x));
const fullDXFs = allFiles.filter(x=>/\.dxf$/i.test(x));

test('API version and additive export API',()=>assert.equal(api.version,'187.1.0'));
test('current v172 geometry and v185 detail revision lock',()=>{assert.equal(built.modelRevision,f.canonical.revision);assert.equal(built.geometryState,'CURRENT_IMPORTED_INPUT');assert.equal(built.detailState,'CURRENT_IMPORTED_INPUT');});
test('2D package contains architectural floor plan and schedules',()=>assert(twoDXFs.some(x=>/A-101-.*FLOOR-PLAN/i.test(x))&&twoFiles.some(x=>/ROOM-GEOMETRY-SCHEDULE-v172\.csv/i.test(x))));
test('2D package contains structural framing and rebar drawings',()=>assert(twoDXFs.some(x=>/S201-STRUCTURAL-GRID-FRAMING/i.test(x))&&twoDXFs.some(x=>/S501-REINFORCEMENT/i.test(x))));
test('2D package contains MEP and fire route drawings',()=>assert(twoDXFs.some(x=>/MEDICAL_GAS-ROUTES/i.test(x))&&twoDXFs.some(x=>/F601-EGRESS-ROUTE/i.test(x))));
test('2D package excludes 3D coordination DXF paths',()=>assert(!twoDXFs.some(x=>/03-3D|08-3D/i.test(x))));
test('3D package contains explicit architectural mesh',()=>assert(threeDXFs.some(x=>/A-801-EXPLICIT-ARCHITECTURAL-WALL-MESH/i.test(x))));
test('3D package contains 3D coordination detail output',()=>assert(threeDXFs.some(x=>/COORDINATED-3D-DETAIL-OVERLAY/i.test(x))));
test('3D package does not include ordinary 2D discipline DXF sheets',()=>assert(!threeDXFs.some(x=>/A-101-.*FLOOR-PLAN|S201-STRUCTURAL-GRID-FRAMING/i.test(x))));
test('complete package includes both 2D and 3D source drawings',()=>assert(fullDXFs.some(x=>/A-101-.*FLOOR-PLAN/i.test(x))&&fullDXFs.some(x=>/A-801-EXPLICIT-ARCHITECTURAL-WALL-MESH/i.test(x))&&fullDXFs.some(x=>/S501-REINFORCEMENT/i.test(x))));
test('all three ZIP archives pass unzip integrity',()=>{for(const k of ['twoD','threeD','complete'])child.execFileSync('unzip',['-tq',path.join(zipDir,k+'.zip')]);});
test('per-drawing DXF QA has zero failed drawings',()=>{for(const pkg of Object.values(built.packages)){assert.equal(pkg.qa.failedCount,0,JSON.stringify(pkg.qa));assert(pkg.dxfCount>0);}});
test('package manifest and explicit HOLD / limitations register exist',()=>{assert(allFiles.includes('00-START-HERE/SOURCE-AND-SCOPE-MANIFEST.json'));assert(allFiles.includes('09-DXF-QA/COVERAGE-AND-HOLD-REGISTER.json'));});
test('complete package has unique paths and bounded payload',()=>assert(built.packages.complete.fileCount<2000&&built.packages.complete.totalBytes<256*1024*1024));
test('DXF audit rejects corrupt source drawing before ZIP creation',()=>{const badDeps={...deps,studio:{...studio,buildDxf:()=> '0\nSECTION\n2\nHEADER\n0\nEOF\n'}};assert.throws(()=>api.buildFieldPackages(badDeps),/DXF QA blocked/);});
test('stale geometry editor input is blocked rather than silently replaced',()=>{const stale={...f.geometry,project:{...f.geometry.project,modelRevision:'OLD-REVISION'}};const doc={getElementById:id=>id==='tvxArchV172Editor'?{value:JSON.stringify(stale)}:null};assert.throws(()=>api.buildFieldPackages({...deps,document:doc}),/invalid or stale/);});
test('missing geometry never fabricates architectural geometry and yields HOLD',()=>{const c2={...f.canonical};const m2={...model};const geoNoInput={...geo,getCurrent:()=>null};const detailNoInput={...detail,getCurrent:()=>null};const d2={...deps,studio:{...studio,getLatest:()=>m2,getUnifiedProjectModel:()=>c2},geometryApi:geoNoInput,detailApi:detailNoInput};const result=api.buildFieldPackages(d2);assert.equal(result.geometryState,'INPUT_NOT_IMPORTED');assert(result.packages.twoD.qa.holdDrawingCount>=1);const coverPath=path.join(zipDir,'missing-geometry.zip');fs.writeFileSync(coverPath,Buffer.from(result.packages.twoD.zipBytes));const unpack=path.join(zipDir,'missing-geometry');fs.mkdirSync(unpack,{recursive:true});child.execFileSync('unzip',['-q',coverPath,'-d',unpack]);const cover=JSON.parse(fs.readFileSync(path.join(unpack,'09-DXF-QA/COVERAGE-AND-HOLD-REGISTER.json'),'utf8'));assert.equal(cover.geometryInput,'INPUT_NOT_IMPORTED');});
test('unsafe and duplicate package paths are rejected',()=>{assert.throws(()=>api._test.ensureUniqueAndBounded([{path:'../bad.dxf',content:'x'}]),/Unsafe/);assert.throws(()=>api._test.ensureUniqueAndBounded([{path:'A.dxf',content:'x'},{path:'a.DXF',content:'y'}]),/Duplicate/);});

test('existing original Design Intelligence source remains intact',()=>{const src=fs.readFileSync(path.join(root,'engineering-automation-orchestrator.js'),'utf8');assert(src.includes('tvxStudioAuto2d'));assert(src.includes('tvxStudioAuto3d'));});
test('index and service worker patch are wired additively',()=>{const index=fs.readFileSync(path.join(patch,'index.html'),'utf8');const sw=fs.readFileSync(path.join(patch,'sw.js'),'utf8');assert.equal((index.match(/design-intelligence-field-cad-export-v187\.js\?v=187\.1\.0/g)||[]).length,1);assert(index.includes('engineering-automation-orchestrator.js'));assert(index.includes('engineering-construction-detail-coordination-v185.js'));assert(sw.includes('design-intelligence-field-cad-export-v187.js'));assert(sw.includes('v202-0-0-design-intelligence-field-cad-v187-1'));});

test('empty v185 template keeps unprovided construction disciplines explicitly HOLD',()=>{const blank=detail.createTemplate(f.canonical,f.geometry);const validation=detail.validate(f.canonical,f.geometry,blank);assert.equal(validation.ok,true,JSON.stringify(validation.errors));const result=detail.buildArtifacts(f.canonical,{geometryInput:f.geometry,detailInput:blank});assert(result.gaps.length>0,'Missing discipline inputs must be listed as gaps.');assert(result.artifacts.some(a=>/HOLD/i.test(a.name)&&String(a.content).includes('STATUS: HOLD')),'Missing disciplines must create HOLD drawings.');assert(result.artifacts.some(a=>/S201-STRUCTURAL-GRID-FRAMING-HOLD/i.test(a.name)),'Missing structural member geometry must create the structural HOLD sheet.');assert(!result.artifacts.some(a=>/S501-REINFORCEMENT-DETAIL/i.test(a.name)&&!/HOLD/i.test(a.name)),'No reinforcement details may be inferred without explicit bar inputs.');});

test('UI can build only the requested export mode without generating the other ZIPs',()=>{const only2d=api.buildFieldPackages(deps,'2d');assert(only2d.packages.twoD);assert.equal(only2d.packages.threeD,undefined);assert.equal(only2d.packages.complete,undefined);const only3d=api.buildFieldPackages(deps,'3d');assert(only3d.packages.threeD);assert.equal(only3d.packages.twoD,undefined);});


test('API version mismatch blocks incompatible source engines',()=>{const incompatible={...deps,detailApi:{...detail,version:'184.9.0'}};assert.throws(()=>api.buildFieldPackages(incompatible,'2d'),/Incompatible source engine/);});
test('stale v172 artifact revision is blocked before packaging',()=>{const staleGeo={...geo,buildArtifacts:(c,o)=>({...geo.buildArtifacts(c,o),modelRevision:'OLD-REVISION'})};assert.throws(()=>api.buildFieldPackages({...deps,geometryApi:staleGeo},'2d'),/output revision does not match/);});
test('stale v185 artifact revision is blocked before packaging',()=>{const staleDetail={...detail,buildArtifacts:(c,o)=>({...detail.buildArtifacts(c,o),modelRevision:'OLD-REVISION'})};assert.throws(()=>api.buildFieldPackages({...deps,detailApi:staleDetail},'2d'),/output revision does not match/);});
test('DXF audit count mismatch blocks ZIP creation',()=>{const badAudit={...audit,auditArtifacts:()=>({drawings:[],hardFailures:[],summary:{dxfCount:0,failedCount:0}})};assert.throws(()=>api.buildFieldPackages({...deps,cadAudit:badAudit},'2d'),/audit count does not match/);});
test('Windows drive, absolute and reserved-character paths are rejected',()=>{for(const p of ['C:/temp/file.dxf','/absolute/file.dxf','folder/bad:name.dxf','folder/name?.dxf','folder/trailing.'])assert.throws(()=>api._test.validatePackagePath(p));});
test('root-overlay layout is GitHub Pages root-ready with no nested PATCH directory',()=>{assert(fs.existsSync(path.join(patch,'index.html')));assert(fs.existsSync(path.join(patch,'sw.js')));assert(fs.existsSync(path.join(patch,'design-intelligence-field-cad-export-v187.js')));assert(!fs.existsSync(path.join(patch,'PATCH')));});
test('index change is only one additional deferred exporter script',()=>{const baseIndex=fs.readFileSync(path.join(root,'index.html'),'utf8');const patchedIndex=fs.readFileSync(path.join(patch,'index.html'),'utf8');const tag='<script src="design-intelligence-field-cad-export-v187.js?v=187.1.0" defer></script>\n';assert.equal(patchedIndex.split(tag).length-1,1);assert.equal(patchedIndex.replace(tag,''),baseIndex);});
test('service-worker diff only rotates cache and adds new shell asset',()=>{const baseSw=fs.readFileSync(path.join(root,'sw.js'),'utf8');const patchedSw=fs.readFileSync(path.join(patch,'sw.js'),'utf8');const expected=baseSw.replace("terravex-apex-shell-v200-0-0-gekdis-global-engineering-knowledge","terravex-apex-shell-v202-0-0-design-intelligence-field-cad-v187-1").replace('  "./engineering-construction-detail-coordination-v185.js",\n','  "./engineering-construction-detail-coordination-v185.js",\n  "./design-intelligence-field-cad-export-v187.js",\n');assert.equal(patchedSw,expected);});
test('missing-geometry HOLD output remains allowed after revision hardening',()=>{const c2={...f.canonical};const noGeo={...geo,getCurrent:()=>null};const noDetail={...detail,getCurrent:()=>null};const d2={...deps,geometryApi:noGeo,detailApi:noDetail};const out=api.buildFieldPackages(d2,'2d');assert(out.packages.twoD.qa.holdDrawingCount>0);});
test('target-repository preflight accepts the original known baseline',()=>{const script=path.join(patch,'QA','preflight-live-repo.cjs');const out=child.execFileSync(process.execPath,[script,root],{encoding:'utf8'});assert(out.includes('TARGET REPOSITORY PREFLIGHT: PASS'));});
test('target-repository preflight refuses an unknown modified index hash',()=>{const os=require('node:os');const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tvx-preflight-'));try{fs.copyFileSync(path.join(root,'index.html'),path.join(temp,'index.html'));fs.copyFileSync(path.join(root,'sw.js'),path.join(temp,'sw.js'));fs.appendFileSync(path.join(temp,'index.html'),'\n<!-- custom-live-change -->\n');const script=path.join(patch,'QA','preflight-live-repo.cjs');const result=child.spawnSync(process.execPath,[script,temp],{encoding:'utf8'});assert.equal(result.status,2);assert(result.stdout.includes('MERGE REQUIRED')||result.stderr.includes('MERGE REQUIRED'));}finally{fs.rmSync(temp,{recursive:true,force:true});}});

console.log(`RESULT: ${testCount}/${testCount} PASS · 2D DXFs=${twoDXFs.length} · 3D DXFs=${threeDXFs.length} · COMPLETE DXFs=${fullDXFs.length}`);
console.log('ZIPs: ' + zipDir);
