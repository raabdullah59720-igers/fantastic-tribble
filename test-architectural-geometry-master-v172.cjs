const fs = require('fs');
const path = require('path');
global.window = global;
const root = process.env.TERRAVEX_PATCH_DIR || path.resolve(__dirname, '../PATCH');
const qaOut = path.join(__dirname, 'out');
const holdOut = path.join(__dirname, 'out-hold');
require(path.join(root, 'engineering-cad-master-engine-v171.js'));
const api = require(path.join(root, 'engineering-architectural-geometry-master-v172.js'));
const assert = require('assert');
let passed = 0;
function test(name, fn) { try { fn(); passed++; process.stdout.write('PASS ' + name + '\n'); } catch (e) { process.stderr.write('FAIL ' + name + ': ' + e.stack + '\n'); process.exitCode = 1; } }
const canonical = {
  valid: true, revision: 'TVX-V172-QA-REV-001', schemaVersion: 'terravex.unified-project-model.v1',
  geometry: { unit: 'm', buildingFootprint: [[0,0],[20,0],[20,15],[0,15]] },
  project: { title: 'TERRAVEX v172 QA TEST', storeys: 1, floorHeightM: 3.2, totalHeightM: 3.2 },
  levels: [{ index: 0, elevationM: 0 }, { index: 1, elevationM: 3.2 }]
};
function validFixture() {
  const x = api.createTemplate(canonical);
  const f = x.floors[0];
  f.rooms = [{ id:'R01', name:'LIVING', polygon:[[1,1],[8,1],[8,6],[1,6]], sourceStatus:'USER_DEFINED', targetAreaM2:35 }];
  f.walls = [
    {id:'W1',type:'EXTERIOR',start:[0.3,0.3],end:[19.7,0.3],thicknessM:0.3,heightM:3.2,baseElevationM:0},
    {id:'W2',type:'EXTERIOR',start:[19.7,0.3],end:[19.7,14.7],thicknessM:0.3,heightM:3.2,baseElevationM:0},
    {id:'W3',type:'INTERIOR',start:[9,1],end:[9,10],thicknessM:0.15,heightM:3.2,baseElevationM:0}
  ];
  f.openings = [
    {id:'D01',wallId:'W1',type:'DOOR',offsetM:2,widthM:0.9,heightM:2.1,sillM:0,hinge:'START',swing:'POSITIVE'},
    {id:'W01',wallId:'W2',type:'WINDOW',offsetM:3,widthM:1.5,heightM:1.3,sillM:0.9}
  ];
  f.stairs = [{id:'ST1',type:'STRAIGHT',origin:[10,1],widthM:1.2,treadM:0.28,floorRiseM:3.2,targetRiserM:0.17,landingM:1.0,riserCount:19,directionDeg:0}];
  f.lifts = [{id:'L1',origin:[15,1],shaftWidthM:2.4,shaftDepthM:2.6,carWidthM:1.8,carDepthM:2.0,doorWidthM:1.0,pitDepthM:1.2,overheadM:4.2}];
  f.slabThicknessM = 0.18;
  x.roof = {type:'FLAT',outline:canonical.geometry.buildingFootprint,slopePercent:1.5,slopeDirectionDeg:180,drains:[{id:'RD1',point:[10,7.5]}]};
  return x;
}
const template = api.createTemplate(canonical);
test('template has current model revision and metre units', () => { assert.equal(template.project.modelRevision, canonical.revision); assert.equal(template.units,'m'); });
test('template does not fabricate room coordinates', () => { assert.equal(template.floors[0].rooms.length,0); assert.ok(template.floors[0].roomProgram.length===0); });
test('no-input output produces explicit HOLD artifacts', () => { const r=api.buildArtifacts(canonical,{}); assert.equal(r.validation.ok,false); assert.ok(r.artifacts.some(a=>/HOLD/.test(a.validation))); assert.ok(r.artifacts.some(a=>/A-001-GEOMETRY-INPUT-HOLD/.test(a.name))); });
const fixture = validFixture();
const v = api.validate(canonical, fixture);
test('valid full architectural fixture passes geometry validation', () => { assert.equal(v.ok,true,JSON.stringify(v.errors)); assert.equal(v.counts.rooms,1); assert.equal(v.counts.walls,3); assert.equal(v.counts.openings,2); assert.equal(v.counts.stairs,1); assert.equal(v.counts.lifts,1); });
test('room polygon area independently recalculates to 35 m2', () => { assert.equal(v.roomAreaM2,35); });
test('revision mismatch is rejected', () => { const x=validFixture(); x.project.modelRevision='STALE'; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='REVISION_MISMATCH')); });
test('unit mismatch is rejected', () => { const x=validFixture(); x.units='mm'; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='UNITS_INVALID')); });
test('footprint vertex mismatch is rejected', () => { const x=validFixture(); x.footprint=[[0,0],[19,0],[20,15],[0,15]]; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='FOOTPRINT_MISMATCH')); });
test('floor index order mismatch is rejected', () => { const x=validFixture(); x.floors[0].index=1; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='FLOOR_INDEX_ORDER_INVALID')); });
test('floor datum mismatch is rejected', () => { const x=validFixture(); x.floors[0].elevationM=0.01; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='FLOOR_ELEVATION_MISMATCH')); });
test('room outside footprint is rejected', () => { const x=validFixture(); x.floors[0].rooms[0].polygon=[[18,12],[22,12],[22,14],[18,14]]; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='ROOM_OUTSIDE_FOOTPRINT')); });
test('overlapping rooms are rejected', () => { const x=validFixture(); x.floors[0].rooms.push({id:'R02',name:'BED',polygon:[[5,4],[10,4],[10,8],[5,8]]}); assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='ROOM_OVERLAP')); });
test('wall thickness envelope outside footprint is rejected', () => { const x=validFixture(); x.floors[0].walls[0].start=[0.05,0.05]; x.floors[0].walls[0].end=[10,0.05]; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='WALL_THICKNESS_OUTSIDE_FOOTPRINT')); });
test('wall base level mismatch is rejected', () => { const x=validFixture(); x.floors[0].walls[0].baseElevationM=0.02; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='WALL_BASE_LEVEL_MISMATCH')); });
test('opening with missing wall reference is rejected', () => { const x=validFixture(); x.floors[0].openings[0].wallId='NO-WALL'; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='OPENING_WALL_REFERENCE_INVALID')); });
test('opening width beyond wall length is rejected', () => { const x=validFixture(); x.floors[0].openings[0].offsetM=19; x.floors[0].openings[0].widthM=3; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='OPENING_DIMENSION_INVALID')); });
test('opening height beyond wall height is rejected', () => { const x=validFixture(); x.floors[0].openings[0].heightM=3.3; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='OPENING_VERTICAL_DIMENSION_INVALID')); });
test('duplicate opening IDs are rejected', () => { const x=validFixture(); x.floors[0].openings[1].id='D01'; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='DUPLICATE_OPENING_ID')); });
test('stair floor rise mismatch is rejected', () => { const x=validFixture(); x.floors[0].stairs[0].floorRiseM=2.8; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='STAIR_FLOOR_RISE_MISMATCH')); });
test('unsupported stair type is rejected', () => { const x=validFixture(); x.floors[0].stairs[0].type='SPIRAL'; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='STAIR_TYPE_UNSUPPORTED')); });
test('stair outside footprint is rejected', () => { const x=validFixture(); x.floors[0].stairs[0].origin=[18,10]; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='STAIR_OUTSIDE_FOOTPRINT')); });
test('lift door larger than car is rejected', () => { const x=validFixture(); x.floors[0].lifts[0].doorWidthM=2.0; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='LIFT_DIMENSION_INVALID')); });
test('lift outside footprint is rejected', () => { const x=validFixture(); x.floors[0].lifts[0].origin=[19,13]; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='LIFT_OUTSIDE_FOOTPRINT')); });
test('invalid slab thickness is rejected', () => { const x=validFixture(); x.floors[0].slabThicknessM=0.04; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='SLAB_THICKNESS_INVALID')); });
test('unsupported roof type is rejected', () => { const x=validFixture(); x.roof.type='FREEFORM_UNKNOWN'; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='ROOF_TYPE_INVALID')); });
test('roof drain outside roof is rejected', () => { const x=validFixture(); x.roof.drains[0].point=[30,30]; assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='ROOF_DRAIN_OUTSIDE')); });
test('duplicate roof drain IDs are rejected', () => { const x=validFixture(); x.roof.drains.push({id:'RD1',point:[11,8]}); assert.ok(api.validate(canonical,x).errors.some(e=>e.code==='ROOF_DRAIN_ID_DUPLICATE')); });
test('valid geometry imports and stays current for same revision', () => { api.importJSON(JSON.stringify(fixture),canonical); assert.ok(api.getCurrent(canonical)); });
test('imported geometry becomes stale when canonical revision changes', () => { const changed={...canonical,revision:'TVX-V172-QA-REV-002'}; assert.equal(api.getCurrent(changed),null); });
test('clear operation is represented by no persisted imported geometry on fresh module', () => { const child=require('child_process').spawnSync(process.execPath,['-e',`global.window=global;require('${path.join(root,'engineering-cad-master-engine-v171.js')}');const a=require('${path.join(root,'engineering-architectural-geometry-master-v172.js')}');if(a.getCurrent({valid:true,revision:'X',geometry:{unit:'m',buildingFootprint:[[0,0],[1,0],[1,1]]}})!==null)process.exit(1);`]); assert.equal(child.status,0); });
test('self-intersecting canonical footprint is rejected', () => { const bad={...canonical,geometry:{unit:'m',buildingFootprint:[[0,0],[20,15],[20,0],[0,15]]}}; assert.equal(api.validate(bad,validFixture()).ok,false); });
test('oversized JSON import is rejected by the 5 MB limit', () => { assert.throws(()=>api.importJSON(' '.repeat(5*1024*1024+1),canonical),/5 MB input limit/); });
test('index loads v172 stylesheet and runtime script', () => { const h=fs.readFileSync(path.join(root,'index.html'),'utf8'); assert.ok(h.includes('engineering-architectural-geometry-master-v172.css')); assert.ok(h.includes('engineering-architectural-geometry-master-v172.js')); });
test('Cumulative v184 Service Worker precaches v172 JS/CSS and v184 shell assets', () => { const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'); assert.ok(sw.includes('./engineering-architectural-geometry-master-v172.js')); assert.ok(sw.includes('./engineering-architectural-geometry-master-v172.css')); assert.ok(sw.includes('terravex-apex-shell-v184-0-0-intelligent-room-layout-adjacency')); });
test('Output Command Center adds separate v172 folder and reports its status', () => { const o=fs.readFileSync(path.join(root,'engineering-output-command-center-v143.js'),'utf8'); assert.ok(o.includes("await doStep(22.9")); assert.ok(o.includes('12-ARCHITECTURAL-GEOMETRY-v172/')); assert.ok(o.includes('architecturalGeometryV172:bucket.architecturalGeometryV172')); assert.ok(o.includes('no existing output path is replaced')||o.includes('no existing output is replaced')); });

const art = api.buildArtifacts(canonical,{geometryInput:fixture});
test('valid geometry generates floor plan, wall mesh, schedules and verification', () => { const names=art.artifacts.map(a=>a.name); for(const n of ['01-ARCHITECTURE/A-101-F00-FLOOR-PLAN-R2000-MM.dxf','03-3D/A-801-EXPLICIT-ARCHITECTURAL-WALL-MESH-R2000-MM.dxf','02-SCHEDULES/ROOM-GEOMETRY-SCHEDULE-v172.csv','03-VERIFICATION/ARCHITECTURAL-GEOMETRY-VALIDATION-v172.json']) assert.ok(names.includes(n),n); });
test('floor plan includes native dimension entities', () => { const f=art.artifacts.find(a=>/A-101-F00-FLOOR-PLAN/.test(a.name)); assert.ok(f.content.includes('0\nDIMENSION\n')); });
test('valid fixture does not claim code approval', () => { assert.ok(/NOT CONSTRUCTION APPROVAL/.test(art.summary.classification)); });
test('DXF output is AC1015 and millimetre units', () => { const dxfs=art.artifacts.filter(a=>/\.dxf$/i.test(a.name)); assert.ok(dxfs.length>=8); for(const f of dxfs){assert.ok(f.content.includes('AC1015'));assert.ok(/\$INSUNITS\n70\n4/.test(f.content));assert.ok(f.content.endsWith('0\nEOF\n'));} });
fs.mkdirSync(qaOut,{recursive:true});
for(const a of art.artifacts.filter(a=>/\.dxf$/i.test(a.name))){const out=path.join(qaOut,a.name.replace(/[^A-Za-z0-9_.-]/g,'_'));fs.writeFileSync(out,a.content);}
fs.mkdirSync(holdOut,{recursive:true});
const hold=api.buildArtifacts(canonical,{});
for(const a of hold.artifacts.filter(a=>/\.dxf$/i.test(a.name))){const out=path.join(holdOut,a.name.replace(/[^A-Za-z0-9_.-]/g,'_'));fs.writeFileSync(out,a.content);}
fs.writeFileSync(path.join(__dirname,'fixture.json'),JSON.stringify(fixture,null,2));
fs.writeFileSync(path.join(__dirname,'artifact-index.json'),JSON.stringify(art.artifacts.map(a=>({name:a.name,type:a.type,validation:a.validation})),null,2));
process.stdout.write(`RESULT ${passed} PASS\n`);
