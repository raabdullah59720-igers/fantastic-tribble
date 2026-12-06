/* TERRAVEX v134 portable geometry QA. Run: node qa-footprint-design-studio-v134.cjs */
const assert=require('node:assert/strict');
let selected='rectangle';
global.window=global;
global.document={readyState:'complete',getElementById:(id)=>id==='engGeometry'?{value:selected}:null,addEventListener:()=>{}};
require('../footprint-geometry-library-v128.js');
require('../footprint-render-geometry-v130.js');
require('../footprint-engineering-analysis-v133.js');
require('../footprint-design-studio-v134.js');
const lib=global.TERRAVEX_FOOTPRINT_GEOMETRY_V128;
const api=global.TERRAVEX_FOOTPRINT_DESIGN_STUDIO_V134;
assert.ok(api,'v134 API should register');
assert.equal(api.version,'v134.1.0+v140-sync-event');
assert.equal(api.geometryCount(),42);
let assertions=0;
function perimeter(p){return p.reduce((s,a,i)=>s+Math.hypot(p[(i+1)%p.length][0]-a[0],p[(i+1)%p.length][1]-a[1]),0);}
function area(p){let z=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];z+=a[0]*b[1]-b[0]*a[1];}return Math.abs(z/2);}
function baseResult(shape,g){return {shape,sitePoints:g.points.map(p=>p.slice()),plotArea:g.area,perimeter:g.perimeter,coverage:42,floors:8,height:26.4,gfa:g.area*.42*8,footprint:g.area*.42,far:3.36,glazingRatio:35,waste:5,finishes:[],areaUnit:'m2',profile:{},flags:[],autoAssumptions:{}};}
for(const meta of lib.catalog){
 selected=meta.id;
 const g=lib.isSideGeometry(meta.id)?lib.geometryFromSide(meta.id,12):lib.geometry(meta.id,1250,1.35);
 const result=baseResult(meta.id,g),out=api.recomputeResult(result);
 assert.equal(out.applied,true,meta.id+' must apply geometry');assertions++;
 assert.equal(result.sitePoints.length,lib.getUnitPoints(meta.id).length,meta.id+' vertex count');assertions++;
 const check=global.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130.triangulate(result.sitePoints);
 assert.equal(check.ok,true,meta.id+' mesh triangulation');assertions++;
 assert.ok(Math.abs(result.plotArea-area(result.sitePoints))<1e-5,meta.id+' exact area consistency');assertions++;
 assert.ok(Math.abs(result.perimeter-perimeter(result.sitePoints))<1e-5,meta.id+' exact perimeter consistency');assertions++;
 assert.equal(result.footprintEngineeringAnalysis.structuralAnalysisStatus,'NOT_RUN',meta.id+' no false structural pass');assertions++;
 assert.equal(result.designGeometryEdit.source,'USER_EDITED_VERTEX_GEOMETRY');assertions++;
}
const legacy={
 rectangle:{points:[[-20,-15],[20,-15],[20,15],[-20,15]],area:1200},
 square:{points:[[-15,-15],[15,-15],[15,15],[-15,15]],area:900},
 circle:(()=>{const r=15;return {points:Array.from({length:96},(_,i)=>[r*Math.cos(2*Math.PI*i/96),r*Math.sin(2*Math.PI*i/96)]),area:Math.PI*r*r};})(),
 triangle:(()=>{const n=3,a=30,R=a/(2*Math.sin(Math.PI/n));return {points:Array.from({length:n},(_,i)=>{const t=-Math.PI/2+i*2*Math.PI/n;return [R*Math.cos(t),R*Math.sin(t)];}),area:n*a*a/(4*Math.tan(Math.PI/n))};})(),
 pentagon:(()=>{const n=5,a=20,R=a/(2*Math.sin(Math.PI/n));return {points:Array.from({length:n},(_,i)=>{const t=-Math.PI/2+i*2*Math.PI/n;return [R*Math.cos(t),R*Math.sin(t)];}),area:n*a*a/(4*Math.tan(Math.PI/n))};})(),
 octagon:(()=>{const n=8,a=20,R=a/(2*Math.sin(Math.PI/n));return {points:Array.from({length:n},(_,i)=>{const t=-Math.PI/2+i*2*Math.PI/n;return [R*Math.cos(t),R*Math.sin(t)];}),area:n*a*a/(4*Math.tan(Math.PI/n))};})()
};
for(const [shape,g] of Object.entries(legacy)){
 selected=shape;const result=baseResult(shape,g);const out=api.recomputeResult(result);
 assert.equal(out.applied,true,shape+' legacy geometry applies');assertions++;
 assert.equal(global.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130.triangulate(result.sitePoints).ok,true,shape+' legacy mesh');assertions++;
 assert.ok(Math.abs(result.plotArea-area(result.sitePoints))<1e-5,shape+' legacy area');assertions++;
}
const valid=api.validate([[0,0],[1,0],[1,1],[0,1]]);assert.equal(valid.ok,true);assertions++;
const bowTie=api.validate([[0,0],[1,1],[0,1],[1,0]]);assert.equal(bowTie.ok,false);assertions++;
const zero=api.validate([[0,0],[1,0],[2,0]]);assert.equal(zero.ok,false);assertions++;
selected='rectangle';
const rect={points:[[-20,-15],[20,-15],[20,15],[-20,15]],area:1200};
const original=baseResult('rectangle',rect);
api.setDraft('rectangle',[[0,0],[1,0],[1,1],[0,1]],{rotationDeg:30,scaleX:1.2,scaleY:.8});
const transformed=api.recomputeResult(original);
assert.equal(transformed.applied,true);assert.ok(Math.abs(original.plotArea/rect.area-.96)<1e-6,'X/Y scale must propagate to actual model area');assertions+=2;
const lPoints=lib.getUnitPoints('l-shape').map(p=>p.slice());lPoints[1][0]-=.025;
selected='l-shape';api.setDraft('l-shape',lPoints,{rotationDeg:0,scaleX:1,scaleY:1});
const lbase=lib.geometry('l-shape',1250,1.35),lresult=baseResult('l-shape',lbase),lout=api.recomputeResult(lresult);
assert.equal(lout.applied,true);assert.equal(global.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130.triangulate(lresult.sitePoints).ok,true);assertions+=2;
selected='none';assert.equal(api.recomputeResult({shape:'none',sitePoints:[]}).applied,false);assertions++;
console.log(JSON.stringify({version:api.version,additionalShapes:36,legacyShapes:6,shapeDesignCases:42,assertions,tests:['42 shape design geometry cases','area/perimeter recalculation','single-contour triangulation','concave vertex modification','rotation and X/Y scale','invalid bow-tie/zero-area rejection','None selection hold','structural status stays NOT_RUN'],result:'PASS',coverage:'Portable geometry and model-data tests passed. Native GPU pixel rendering and a live deployed site were not available for verification.'},null,2));
