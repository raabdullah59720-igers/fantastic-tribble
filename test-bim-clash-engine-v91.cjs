'use strict';
const assert=require('node:assert/strict');
const V91=require('./engineering-bim-clash-engine-v91.js');
let n=0;function test(name,fn){fn();n++;console.log(`PASS ${n} - ${name}`);}
function cube(id,x0,x1,y0=0,y1=1,z0=0,z1=1,extra={}){
 const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
 const f=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
 return {id,name:id,layer:'L-'+id,sourcePathId:'P-'+id,status:'CURRENT',visible:true,vertices:v,faces:f,volume:(x1-x0)*(y1-y0)*(z1-z0),units:'Metres',...extra};
}
function prism(id,poly,z0,z1){
 const area=poly.reduce((a,p,i)=>{const q=poly[(i+1)%poly.length];return a+p[0]*q[1]-q[0]*p[1];},0)/2,sign=Math.sign(area),ids=poly.map((_,i)=>i),tris=[];let guard=0;
 const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const inside=(p,a,b,c)=>cr(a,b,p)*sign>=-1e-9&&cr(b,c,p)*sign>=-1e-9&&cr(c,a,p)*sign>=-1e-9;
 while(ids.length>3&&guard++<poly.length*poly.length){let found=false;for(let k=0;k<ids.length;k++){const ia=ids[(k+ids.length-1)%ids.length],ib=ids[k],ic=ids[(k+1)%ids.length],a=poly[ia],b=poly[ib],c=poly[ic];if(cr(a,b,c)*sign<=1e-9)continue;if(ids.some(j=>j!==ia&&j!==ib&&j!==ic&&inside(poly[j],a,b,c)))continue;tris.push(sign>0?[ia,ib,ic]:[ic,ib,ia]);ids.splice(k,1);found=true;break;}if(!found)throw Error('test polygon triangulation failed');}
 tris.push(sign>0?ids.slice():ids.slice().reverse());const n=poly.length,vertices=poly.map(p=>[p[0],p[1],z0]).concat(poly.map(p=>[p[0],p[1],z1])),faces=[];for(const t of tris)faces.push([t[2],t[1],t[0]]);for(const t of tris)faces.push(t.map(i=>i+n));for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n,i+n]);}
 return {id,name:id,layer:'L-'+id,sourcePathId:'P-'+id,status:'CURRENT',visible:true,vertices,faces,volume:Math.abs(area)*(z1-z0),units:'Metres'};
}
test('AABB bounds relation distinguishes overlap and separation',()=>{
 const a=V91.boundsOf(cube('a',0,1).vertices),b=V91.boundsOf(cube('b',.5,1.5).vertices),c=V91.boundsOf(cube('c',1.2,2.2).vertices);
 assert.equal(V91.boundsRelation(a,b).overlaps,true);assert.equal(V91.boundsRelation(a,c).overlaps,false);assert.ok(Math.abs(V91.boundsRelation(a,c).gap-.2)<1e-9);
});
test('overlapping cube meshes produce a surface-contact/intersection issue',()=>{
 const r=V91.analyzeSolids([cube('A',0,1),cube('B',.5,1.5)]);assert.equal(r.meshContactCount,1);assert.equal(r.issues[0].type,'MESH_SURFACE_CONTACT_OR_INTERSECTION');assert.equal(r.issues[0].confirmed,true);
});
test('face-touching cube meshes are reported as geometric contact for review',()=>{
 const r=V91.analyzeSolids([cube('A',0,1),cube('B',1,2)]);assert.equal(r.meshContactCount,1);assert.match(r.issues[0].type,/MESH_SURFACE_CONTACT/);
});
test('fully contained solid is found by ray-cast containment',()=>{
 const r=V91.analyzeSolids([cube('outer',0,4,0,4,0,4),cube('inner',1,2,1,2,1,2)]);assert.equal(r.meshContactCount,1);assert.equal(r.issues[0].type,'MESH_CONTAINMENT_OVERLAP');
});
test('near separated solids create only an AABB clearance candidate',()=>{
 const r=V91.analyzeSolids([cube('A',0,1),cube('B',1.2,2.2)],{clearance:.25});assert.equal(r.meshContactCount,0);assert.equal(r.clearanceCandidateCount,1);assert.equal(r.issues[0].type,'AABB_CLEARANCE_CANDIDATE');assert.ok(Math.abs(r.issues[0].aabb.lowerBoundDistance-.2)<1e-9);
});
test('distant solids do not produce issues',()=>{
 const r=V91.analyzeSolids([cube('A',0,1),cube('B',4,5)],{clearance:.25});assert.equal(r.issues.length,0);assert.equal(r.testedPairs,0);
});
test('overlapping bounding boxes without mesh contact stay unconfirmed for a concave prism',()=>{
 const l=prism('L',[[0,0],[2,0],[2,1],[1,1],[1,2],[0,2]],0,1),notch=cube('notch',1.2,1.8,1.2,1.8,.2,.8);const r=V91.analyzeSolids([l,notch]);assert.equal(r.broadPhasePairs,1);assert.equal(r.meshContactCount,0);assert.equal(r.unconfirmedAabbCount,1);assert.match(r.issues[0].type,/AABB_OVERLAP_UNCONFIRMED/);
});
test('stale meshes are skipped and separately counted',()=>{
 const stale=cube('stale',.5,1.5);stale.status='STALE';const r=V91.analyzeSolids([cube('A',0,1),stale]);assert.equal(r.objectCount,1);assert.equal(r.issues.length,0);assert.equal(r.skippedObjects.length,0);
});
test('hidden meshes are skipped unless includeHidden is enabled',()=>{
 const hidden=cube('hidden',.5,1.5);hidden.visible=false;const a=V91.analyzeSolids([cube('A',0,1),hidden]);assert.equal(a.objectCount,1);const b=V91.analyzeSolids([cube('A',0,1),hidden],{includeHidden:true});assert.equal(b.objectCount,2);assert.equal(b.meshContactCount,1);
});
test('stale objects can be explicitly inventoried as skipped',()=>{
 const stale=cube('stale',0,1);stale.status='STALE';const r=V91.analyzeSolids([stale],{includeStale:true});assert.equal(r.objectCount,0);assert.equal(r.skippedObjects[0].status,'SKIPPED_STALE');
});
test('object register limits protect browser memory',()=>{
 const many=Array.from({length:V91.limits.MAX_OBJECTS+1},(_,i)=>cube('obj'+i,i*3,i*3+1));assert.throws(()=>V91.analyzeSolids(many),/limited to/);
});
test('invalid face indices are reported instead of ignored',()=>{
 const bad=cube('bad',0,1);bad.faces=[[0,1,999]];const r=V91.analyzeSolids([bad,cube('B',.2,1.2)]);assert.equal(r.objectCount,1);assert.equal(r.skippedObjects[0].status,'UNSUPPORTED');
});
test('CSV export quotes commas, quotes and issue details safely',()=>{
 const r=V91.analyzeSolids([cube('A, "west"',0,1),cube('B',.5,1.5)]);const csv=V91.issuesCSV(r);assert.match(csv,/"A, ""west"""/);assert.match(csv,/MESH_SURFACE_CONTACT_OR_INTERSECTION/);
});
test('HTML report escapes source object names and states limitations',()=>{
 const r=V91.analyzeSolids([cube('<img src=x onerror=1>',0,1),cube('B',.5,1.5)]);const html=V91.createReportHTML(r);assert.doesNotMatch(html,/<img src=x/);assert.match(html,/PRELIMINARY GEOMETRY SCREEN/);assert.match(html,/not a general IFC\/BIM element clash engine/i);
});
test('invalid negative clearance threshold is rejected',()=>{assert.throws(()=>V91.analyzeSolids([cube('A',0,1),cube('B',2,3)],{clearance:-1}),/non-negative/);});
test('pair screening never labels broad-phase AABB clearance as confirmed geometry collision',()=>{
 const r=V91.analyzeSolids([cube('A',0,1),cube('B',1.1,2.1)],{clearance:.2});assert.equal(r.issues[0].confirmed,false);assert.equal(r.issues[0].severity,'LOW');
});

test('duplicate solid IDs are rejected to keep pair references unambiguous',()=>{const a=cube('same',0,1),b=cube('same',.5,1.5);const r=V91.analyzeSolids([a,b]);assert.equal(r.objectCount,1);assert.equal(r.skippedObjects.length,1);assert.match(r.skippedObjects[0].reason,/Duplicate object ID/);});
test('CSV export neutralizes spreadsheet formula-leading values',()=>{const r=V91.analyzeSolids([cube('=HYPERLINK(\"http://bad\")',0,1),cube('B',.5,1.5)]);const csv=V91.issuesCSV(r);assert.match(csv,/'=HYPERLINK/);});
console.log(`TERRAVEX BIM & 3D CLASH ENGINE V91: ${n}/18 TESTS PASSED`);
