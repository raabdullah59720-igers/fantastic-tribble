/* TERRAVEX v133 portable QA. Run from the app root: node qa-footprint-engineering-v133.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
global.document = { readyState: 'complete', getElementById: () => null };
require('../footprint-geometry-library-v128.js');
require('../footprint-render-geometry-v130.js');
const engine = require('../footprint-engineering-analysis-v133.js');
require('../architecture-form-studio.js');
const lib = global.TERRAVEX_FOOTPRINT_GEOMETRY_V128;
assert.ok(engine.ready(), 'v128 and v130 dependencies must be loaded before v133');
const legacy = {
  rectangle: {points:[[-20,-15],[20,-15],[20,15],[-20,15]],area:1200},
  square: {points:[[-15,-15],[15,-15],[15,15],[-15,15]],area:900},
  circle: (()=>{const r=15;return {points:Array.from({length:96},(_,i)=>[r*Math.cos(2*Math.PI*i/96),r*Math.sin(2*Math.PI*i/96)]),area:Math.PI*r*r};})(),
  triangle: (()=>{const a=30,n=3,R=a/(2*Math.sin(Math.PI/n));return {points:Array.from({length:n},(_,i)=>{const t=-Math.PI/2+2*Math.PI*i/n;return [R*Math.cos(t),R*Math.sin(t)];}),area:n*a*a/(4*Math.tan(Math.PI/n))};})(),
  pentagon: (()=>{const a=20,n=5,R=a/(2*Math.sin(Math.PI/n));return {points:Array.from({length:n},(_,i)=>{const t=-Math.PI/2+2*Math.PI*i/n;return [R*Math.cos(t),R*Math.sin(t)];}),area:n*a*a/(4*Math.tan(Math.PI/n))};})(),
  octagon: (()=>{const a=20,n=8,R=a/(2*Math.sin(Math.PI/n));return {points:Array.from({length:n},(_,i)=>{const t=-Math.PI/2+2*Math.PI*i/n;return [R*Math.cos(t),R*Math.sin(t)];}),area:n*a*a/(4*Math.tan(Math.PI/n))};})()
};
const ids = lib.ids;
assert.equal(ids.length, 42, '42 unified geometry options');
let checks = 0;
for (const id of ids) {
  const g = lib.isSideGeometry(id) ? lib.geometryFromSide(id, 10) : lib.geometry(id, 1200, 1.4);
  const result = engine.analyze({shape:id, points:g.points, declaredAreaM2:g.area, coverage:42, floors:8, plotGeometrySpecified:true});
  assert.notEqual(result.status, 'GEOMETRY_BLOCKED', `${id}: unexpected blocked geometry`); checks++;
  assert.equal(result.triangulation.status, 'PASS', `${id}: site triangulation`); checks++;
  assert.equal(result.buildingFootprint.triangulationStatus, 'PASS', `${id}: building footprint triangulation`); checks++;
  assert.ok(Math.abs(result.areaClosureRelativeError || 0) < (id === 'circle' ? 0.001 : 1e-7), `${id}: area closure`); checks++;
  assert.equal(result.structuralAnalysisStatus, 'NOT_RUN', `${id}: structural solver must not be implied`); checks++;
}
const noShape = engine.analyze({shape:'none',plotGeometrySpecified:false});
assert.equal(noShape.status, 'NOT_ASSESSED'); checks++;
const bowTie = engine.analyze({shape:'invalid',points:[[0,0],[2,2],[0,2],[2,0]],declaredAreaM2:2,coverage:40});
assert.equal(bowTie.status, 'GEOMETRY_BLOCKED'); checks++;
const zero = engine.analyze({shape:'zero',points:[[0,0],[1,1],[2,2]],declaredAreaM2:0,coverage:40});
assert.equal(zero.status, 'GEOMETRY_BLOCKED'); checks++;
const lGeom = lib.geometry('l-shape',1200,1.4);
const l = engine.analyze({shape:'l-shape',points:lGeom.points,declaredAreaM2:lGeom.area,coverage:42});
assert.ok(l.reflexCornerCount > 0); checks++;
assert.equal(l.status,'GEOMETRY_REVIEW_REQUIRED'); checks++;
const form = global.TERRAVEX_ARCHITECTURE_FORM;
assert.ok(form);
const candidates = form.analyze({plotArea:1200,coverage:42,height:30,floors:8,floorHeight:3.3,profile:{aspect:1.3,label:'QA'},shape:'l-shape',footprint:504,buildingUse:'residential'},6,'balanced');
assert.equal(candidates.candidates.length,42, 'architecture form catalogue must deduplicate six basic geometry entries'); checks++;
assert.ok(candidates.candidates.every(c=>c.geometryAnalysis && c.geometryReviewStatus !== 'GEOMETRY_BLOCKED')); checks++;
assert.equal(candidates.structuralSafety,'NOT ASSESSED'); checks++;
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const loadOrder = ['footprint-geometry-library-v128.js','footprint-render-geometry-v130.js','footprint-engineering-analysis-v133.js','advanced-workbench.js','architecture-form-studio.js'].map(x=>html.indexOf(x));
assert.ok(loadOrder.every(x=>x>=0));
assert.deepEqual([...loadOrder].sort((a,b)=>a-b),loadOrder,'script dependency order'); checks++;
for (const token of ['engFootprintAnalysisBadge','engFootprintAnalysisMetrics','engFootprintAnalysisFindings']) assert.ok(html.includes(`id="${token}"`)); checks++;
const workbench = fs.readFileSync(path.join(root,'advanced-workbench.js'),'utf8');
for (const token of ['TERRAVEX_FOOTPRINT_ENGINEERING_V133','footprintEngineeringAnalysis','renderFootprintEngineeringAnalysis']) assert.ok(workbench.includes(token)); checks++;
const sw = fs.readFileSync(path.join(root,'sw.js'),'utf8');
assert.ok(sw.includes('./footprint-engineering-analysis-v133.js'));
assert.ok(sw.includes('./footprint-engineering-analysis-v133.css')); checks++;
console.log(JSON.stringify({version:'v133.0.0',geometryOptions:ids.length,legacyOptions:6,unifiedOptions:42,architectureCandidates:candidates.candidates.length,geometryAssertions:checks,negativeTests:['None','self-intersection','zero-area'],concaveTest:{shape:'L-shape',reflexCorners:l.reflexCornerCount,status:l.status},structuralAnalysis:'NOT_RUN',result:'PASS'},null,2));
