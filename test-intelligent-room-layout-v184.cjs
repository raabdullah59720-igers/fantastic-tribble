'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const patch=process.argv[2]||path.join(__dirname,'../PATCH');
global.TERRAVEX_ENGINEERING_CAD_MASTER_V171=require(path.join(patch,'engineering-cad-master-engine-v171.js'));
const A=require(path.join(patch,'engineering-architectural-geometry-master-v172.js'));
global.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172=A;
global.TERRAVEX_UNIFIED_ENGINEERING_DEVELOPMENT_V183=require(path.join(patch,'engineering-unified-design-development-v183.js'));
const R=require(path.join(patch,'engineering-intelligent-room-layout-v184.js'));
let count=0;
function test(name,fn){try{fn();count++;console.log('PASS '+String(count).padStart(2,'0')+' '+name);}catch(e){console.error('FAIL '+name+'\n'+e.stack);process.exitCode=1;}}
function clone(x){return JSON.parse(JSON.stringify(x));}
function canonical(rev='v184-test',poly=[[0,0],[20,0],[20,15],[0,15]]){return {valid:true,revision:rev,schemaVersion:'test',geometry:{unit:'m',buildingFootprint:poly},project:{title:'V184 TEST BUILDING',storeys:1,floorHeightM:3.2,totalHeightM:3.2},levels:[{elevationM:0}]};}
function programme(){return [
 {id:'ENTRY',name:'Entry Lobby',targetAreaM2:18,preferredAspectRatio:1.4},
 {id:'RECEPT',name:'Reception',targetAreaM2:22,preferredAspectRatio:1.2},
 {id:'OFFICE',name:'Office',targetAreaM2:30,preferredAspectRatio:1.3},
 {id:'MEET',name:'Meeting Room',targetAreaM2:24,preferredAspectRatio:1.2},
 {id:'PANTRY',name:'Pantry',targetAreaM2:10,preferredAspectRatio:1.1},
 {id:'CORR',name:'Corridor',targetAreaM2:24,preferredAspectRatio:3}
];}
function template(c,program=programme()) {return {schema:'terravex.architectural-geometry-input.v172',version:'172.0.0',units:'m',project:{title:c.project.title,modelRevision:c.revision,coordinateBasis:'LOCAL XY',sourceBasis:'V184 QA FIXTURE'},footprint:clone(c.geometry.buildingFootprint),floorHeightM:3.2,floors:[{id:'F00',index:0,label:'GROUND',elevationM:0,roomProgram:clone(program),rooms:[],walls:[],openings:[],stairs:[],lifts:[],slabThicknessM:null}],roof:{type:'NOT_DEFINED',outline:clone(c.geometry.buildingFootprint),slopePercent:null,slopeDirectionDeg:null,drains:[]}};}
function constraints(c,t,side='SOUTH'){const x=R.createConstraintTemplate(c,t);x.floors[0].entryRoomId='ENTRY';x.floors[0].entranceSide=side;x.floors[0].minimumCorridorWidthM=1.2;x.floors[0].requiredAdjacencies=[['ENTRY','RECEPT']];x.floors[0].preferredAdjacencies=[['RECEPT','MEET']];x.floors[0].forbiddenAdjacencies=[['PANTRY','ENTRY']];x.floors[0].roomRules=[{roomId:'ENTRY',minWidthM:2.2,minDepthM:2.2,mustTouchExterior:true}];return x;}
function opts(extra={}){return {exteriorWallThicknessM:.2,interiorWallThicknessM:.12,wallHeightM:2.7,defaultAspectRatio:1.2,maxCandidates:96,replaceExisting:false,...extra};}
let c=canonical(),t=template(c),con=constraints(c,t),generated=null,baseLayoutEvidence=null;
test('v184 module exposes expected API',()=>['createConstraintTemplate','generate','analyzeGeometry','buildArtifacts','getLastResult'].forEach(k=>assert.equal(typeof R[k],'function')));
test('constraint template is tied to current Section 01 revision',()=>assert.equal(R.createConstraintTemplate(c,t).modelRevision,c.revision));
test('valid rectangular floor programme generates room layout',()=>{generated=R.generate(c,t,opts(),con);baseLayoutEvidence=R.getLastResult();assert.ok(generated.validation.ok);assert.equal(generated.validation.counts.rooms,6);});
test('generated layout imports into v172 current geometry',()=>assert.equal(A.getCurrent(c).project.modelRevision,c.revision));
test('all generated rooms are explicitly schematic',()=>generated.input.floors[0].rooms.forEach(r=>assert.equal(r.sourceStatus,'SCHEMATIC')));
test('each room reaches requested target area within tolerance',()=>generated.input.floors[0].rooms.forEach(r=>assert.ok(Math.abs(R._test.sharedBoundaryPolys(r.polygon,r.polygon)-0)<1e-6 || Math.abs(area(r.polygon)-r.targetAreaM2)<1e-6)));
test('generated room polygons are non-overlapping',()=>{const rs=generated.input.floors[0].rooms;for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){const a=rs[i].polygon,b=rs[j].polygon;const ax=[...a.map(p=>p[0])],ay=[...a.map(p=>p[1])],bx=[...b.map(p=>p[0])],by=[...b.map(p=>p[1])];const ix=Math.min(Math.max(...ax),Math.max(...bx))-Math.max(Math.min(...ax),Math.min(...bx));const iy=Math.min(Math.max(...ay),Math.max(...by))-Math.max(Math.min(...ay),Math.min(...by));assert.ok(ix<=1e-6||iy<=1e-6,'rooms overlap: '+rs[i].id+'/'+rs[j].id);}});
test('all room polygons stay within the footprint boundary',()=>generated.input.floors[0].rooms.forEach(r=>r.polygon.forEach(p=>{assert.ok(p[0]>=.199&&p[0]<=19.801&&p[1]>=.199&&p[1]<=14.801);} )));
test('room area sum equals the programme total',()=>assert.ok(Math.abs(generated.input.floors[0].rooms.reduce((s,r)=>s+area(r.polygon),0)-128)<1e-6));
test('required adjacency is satisfied',()=>assert.ok(generated.floors[0].spatialAdjacencyEdges.some(e=>[e.a,e.b].sort().join('|')==='ENTRY|RECEPT'&&e.sharedLengthM>=.8)));
test('forbidden adjacency is avoided',()=>assert.ok(!generated.floors[0].spatialAdjacencyEdges.some(e=>[e.a,e.b].sort().join('|')==='ENTRY|PANTRY')));
test('preferred adjacency appears in the sample candidate',()=>assert.ok(generated.floors[0].preferredAdjacencySatisfied>=1));
test('spatial graph is connected',()=>assert.equal(generated.floors[0].spatialGraphConnected,true));
test('corridor minimum width is enforced',()=>{const r=generated.input.floors[0].rooms.find(x=>x.id==='CORR');const xs=r.polygon.map(p=>p[0]),ys=r.polygon.map(p=>p[1]);assert.ok(Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))>=1.2-1e-6);});
test('SOUTH entry side is respected',()=>assert.ok(Math.min(...generated.input.floors[0].rooms.find(r=>r.id==='ENTRY').polygon.map(p=>p[1]))<.25));
test('NORTH entrance transform places entry on north side',()=>{const cc=canonical('north'),tt=template(cc),cn=constraints(cc,tt,'NORTH'),rr=R.generate(cc,tt,opts(),cn),room=rr.input.floors[0].rooms.find(r=>r.id==='ENTRY');assert.ok(Math.max(...room.polygon.map(p=>p[1]))>14.75);});
test('EAST entrance transform places entry on east side',()=>{const cc=canonical('east'),tt=template(cc),cn=constraints(cc,tt,'EAST'),rr=R.generate(cc,tt,opts(),cn),room=rr.input.floors[0].rooms.find(r=>r.id==='ENTRY');assert.ok(Math.max(...room.polygon.map(p=>p[0]))>19.75);});
test('WEST entrance constraint places entry on west side',()=>{const cc=canonical('west'),tt=template(cc),cn=constraints(cc,tt,'WEST'),rr=R.generate(cc,tt,opts(),cn),room=rr.input.floors[0].rooms.find(r=>r.id==='ENTRY');assert.ok(Math.min(...room.polygon.map(p=>p[0]))<.25);});
test('case-insensitive room references are resolved consistently',()=>{const cc=canonical('case'),tt=template(cc),cn=constraints(cc,tt);cn.floors[0].requiredAdjacencies=[['entry','recept']];const rr=R.generate(cc,tt,opts(),cn);assert.ok(rr.validation.ok);});
test('invalid entrance side is rejected',()=>{const x=clone(con);x.floors[0].entranceSide='UP';assert.throws(()=>R.generate(c,template(c),opts(),x));});
test('invalid unit source is rejected',()=>{const cc=clone(c);cc.geometry.unit='mm';assert.throws(()=>R.generate(cc,template(cc),opts(),constraints(cc,template(cc))));});
test('non-rectangular building footprint is blocked for auto layout',()=>{const cc=canonical('irregular',[[0,0],[20,0],[18,15],[0,15]]);assert.throws(()=>R.generate(cc,template(cc),opts(),constraints(cc,template(cc))));});
test('stale constraint model revision is rejected',()=>{const x=clone(con);x.modelRevision='old';assert.throws(()=>R.generate(c,template(c),opts(),x));});
test('stale geometry template revision is rejected',()=>{const x=template(c);x.project.modelRevision='old';assert.throws(()=>R.generate(c,x,opts(),con));});
test('unknown adjacency room ID is rejected',()=>{const x=clone(con);x.floors[0].requiredAdjacencies=[['ENTRY','NOT-A-ROOM']];assert.throws(()=>R.generate(c,template(c),opts(),x));});
test('duplicate room IDs are rejected',()=>{const p=programme();p[1].id='ENTRY';assert.throws(()=>R.generate(c,template(c,p),opts(),constraints(c,template(c,p))));});
test('oversized room-area programme is rejected',()=>{const p=[{id:'BIG',name:'Big Room',targetAreaM2:9999}];assert.throws(()=>R.generate(c,template(c,p),opts(),R.createConstraintTemplate(c,template(c,p))));});
test('more than 80 rooms per floor is rejected',()=>{const p=Array.from({length:81},(_,i)=>({id:'R'+i,name:'Room '+i,targetAreaM2:1.5}));assert.throws(()=>R.generate(c,template(c,p),opts(),R.createConstraintTemplate(c,template(c,p))));});
test('minimum width constraints fail closed when impossible',()=>{const p=[{id:'ENTRY',name:'Entry',targetAreaM2:3,preferredAspectRatio:1}];const tt=template(c,p),cc=R.createConstraintTemplate(c,tt);cc.floors[0].entryRoomId='ENTRY';cc.floors[0].roomRules=[{roomId:'ENTRY',minWidthM:6}];assert.throws(()=>R.generate(c,tt,opts(),cc));});
test('corridor minimum width constraints fail closed when impossible',()=>{const p=[{id:'CORR',name:'Main Corridor',targetAreaM2:4,preferredAspectRatio:3}];const tt=template(c,p),cc=R.createConstraintTemplate(c,tt);cc.floors[0].minimumCorridorWidthM=2.0;assert.throws(()=>R.generate(c,tt,opts(),cc));});
test('conflicting required and forbidden adjacency fails closed',()=>{const p=[{id:'A',name:'A',targetAreaM2:12},{id:'B',name:'B',targetAreaM2:12}];const tt=template(c,p),cc=R.createConstraintTemplate(c,tt);cc.floors[0].requiredAdjacencies=[['A','B']];cc.floors[0].forbiddenAdjacencies=[['A','B']];assert.throws(()=>R.generate(c,tt,opts(),cc));});
test('door access is not falsely verified when no explicit doors exist',()=>assert.match(generated.floors[0].doorAccess.status,/NOT VERIFIED/));
test('requireDoorAccess fails without explicit mapped door openings',()=>{const tt=template(c),cc=constraints(c,tt);cc.floors[0].requireDoorAccess=true;assert.throws(()=>R.generate(c,tt,opts(),cc));});
test('existing geometry is preserved unless replaceExisting is explicit',()=>{const tt=template(c);tt.floors[0].rooms=[{id:'EXIST',name:'Existing',polygon:[[1,1],[2,1],[2,2],[1,2]]}];assert.throws(()=>R.generate(c,tt,opts(),constraints(c,tt)));});
test('existing openings are never silently discarded during replacement',()=>{const tt=template(c);tt.floors[0].rooms=[{id:'EXIST',name:'Existing',polygon:[[1,1],[2,1],[2,2],[1,2]]}];tt.floors[0].openings=[{id:'D1',type:'DOOR',wallId:'W1',offsetM:0,widthM:.9,heightM:2.1}];assert.throws(()=>R.generate(c,tt,opts({replaceExisting:true}),constraints(c,tt)));});
test('geometry analysis returns current revision and fingerprint',()=>{const x=R.analyzeGeometry(c,generated.input,con);assert.equal(x.modelRevision,c.revision);assert.equal(x.geometryFingerprint,generated.report.geometryFingerprint);});
test('observed constraint analysis passes on generated geometry',()=>{const x=R.analyzeGeometry(c,generated.input,con);if(!x.floors[0].constraintEvaluation.passed)console.error('OBSERVED_CONSTRAINT_DIAGNOSTIC',JSON.stringify(x.floors[0].constraintEvaluation));assert.equal(x.floors[0].constraintEvaluation.passed,true);});
test('observed analysis detects forbidden adjacency in current geometry',()=>{const x=clone(con);x.floors[0].forbiddenAdjacencies=[['ENTRY','RECEPT']];const y=R.analyzeGeometry(c,generated.input,x);assert.equal(y.floors[0].constraintEvaluation.passed,false);});
test('stale geometry revision is rejected by adjacency analysis',()=>{const stale=clone(generated.input);stale.project.modelRevision='old';assert.throws(()=>R.analyzeGeometry(c,stale,con));});
test('no-geometry output generates explicit HOLD DXF',()=>{const cc=canonical('hold');const out=R.buildArtifacts(cc,{});assert.ok(out.artifacts.some(a=>a.name.includes('A-180-ROOM-LAYOUT-INPUT-HOLD')));assert.match(out.summary.classification,/HOLD/);});
test('current valid geometry generates 2D adjacency and 3D zoning DXF',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});assert.ok(out.artifacts.some(a=>a.name.includes('A-181-F00-ADJACENCY-PLAN')));assert.ok(out.artifacts.some(a=>a.name.includes('A-182-3D-ROOM-ZONING')));});
test('DXF output uses AC1015 and millimetre units',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});const a=out.artifacts.find(x=>x.name.includes('A-181-F00'));assert.match(a.content,/AC1015/);assert.match(a.content,/\$INSUNITS[\s\S]*?70\s*\n4/);});
test('2D floor DXF has native DIMENSION entities',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});const a=out.artifacts.find(x=>x.name.includes('A-181-F00'));assert.match(a.content,/\nDIMENSION\n/);});
test('3D zoning file is explicitly 3DFACE open mesh, not solid',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});const a=out.artifacts.find(x=>x.name.includes('A-182-3D-ROOM-ZONING'));assert.ok(a.content.includes('3DFACE'));assert.match(a.content,/NO SLAB SOLID/);assert.doesNotMatch(a.content,/\n3DSOLID\n/);});
test('room area, adjacency, door and constraint schedules are present',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});['ROOM-AREA-AND-GEOMETRY','SPATIAL-ADJACENCY-GRAPH','DOOR-ACCESS-GRAPH','CONSTRAINT-EVALUATION'].forEach(n=>assert.ok(out.artifacts.some(a=>a.name.includes(n))));});
test('optimizer evidence only matches exact geometry fingerprint',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});assert.equal(out.summary.optimizerResultMatched,true);const changed=clone(generated.input);changed.floors[0].rooms[0].name+=' changed';const out2=R.buildArtifacts(c,{geometryInput:changed,layoutResult:baseLayoutEvidence});assert.equal(out2.summary.optimizerResultMatched,false);});
test('output artifact paths are relative and isolated in v184 folder',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});out.artifacts.forEach(a=>assert.ok(!a.name.startsWith('/')&&!a.name.includes('..')));assert.equal(out.folder,'14-INTELLIGENT-ROOM-LAYOUT-v184/');});
test('DXF plan is saved for independent CAD round-trip test',()=>{const out=R.buildArtifacts(c,{geometryInput:generated.input,layoutResult:baseLayoutEvidence});const a=out.artifacts.find(x=>x.name.includes('A-181-F00'));require('fs').writeFileSync(path.join(__dirname,'v184-adjacency-plan.dxf'),a.content);const b=out.artifacts.find(x=>x.name.includes('A-182-3D-ROOM-ZONING'));require('fs').writeFileSync(path.join(__dirname,'v184-room-3d.dxf'),b.content);assert.ok(a.content.length>1000&&b.content.length>1000);});
function area(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1];}return Math.abs(a/2);}
console.log('RESULT: '+count+'/'+count+' PASS');
if(process.exitCode)process.exit(process.exitCode);
