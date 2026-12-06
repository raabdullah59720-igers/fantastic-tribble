const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const lib = require(path.join(ROOT, 'footprint-geometry-library-v128.js'));
const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const workbench = fs.readFileSync(path.join(ROOT, 'advanced-workbench.js'), 'utf8');
const floor = fs.readFileSync(path.join(ROOT, 'building-floor-coordination-v111.js'), 'utf8');
const studio = fs.readFileSync(path.join(ROOT, 'footprint-design-studio-v134.js'), 'utf8');
const formStudio = fs.readFileSync(path.join(ROOT, 'architecture-form-studio.js'), 'utf8');
const concept = fs.readFileSync(path.join(ROOT, 'footprint-concept-integration-v137.js'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
let checks = 0;
function ok(cond, message) { assert.ok(cond, message); checks++; }
function near(a, b, eps = 1e-7) { return Math.abs(a - b) <= eps; }

ok(lib.catalog.length === 42, 'catalogue must contain 42 real footprint geometries');
for (const item of lib.catalog) {
  const g = lib.geometry(item.id, 400, 1.7);
  ok(g.points.length >= 3, `${item.id}: polygon vertices`);
  ok(Number.isFinite(g.spanX) && g.spanX > 0 && Number.isFinite(g.spanY) && g.spanY > 0, `${item.id}: finite positive extents`);
  ok(near(lib.polygonArea(g.points), 400, 1e-5), `${item.id}: target area preserved`);
}
const sq = lib.geometry('square', 400, 3.4);
ok(near(sq.spanX, sq.spanY), 'square must not stretch when aspect input is non-square');
ok(lib.isSideGeometry('square') && sq.dimensionMode === 'side', 'square must use side-length geometry mode');
const circle = lib.geometry('circle', 400, 0.35);
ok(near(circle.spanX, circle.spanY), 'circle must not become an ellipse when aspect input is non-square');
ok(circle.dimensionMode === 'diameter', 'circle must expose diameter geometry mode');
const rect = lib.geometry('rectangle', 400, 1.7);
ok(near(rect.spanX / rect.spanY, 1.7), 'rectangle must preserve requested aspect ratio');

const selectBlock = (index.match(/<select id="engGeometry"[\s\S]*?<\/select>/) || [])[0] || '';
const selected = [...selectBlock.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]);
ok(selected.length === 43, 'shape selector must expose 42 geometries plus None');
ok(selected.filter(x => x !== 'none').length === 42, 'shape selector must expose 42 geometry choices');
for (const id of lib.ids) ok(selected.includes(id), `selector includes ${id}`);

ok(workbench.includes('function validateDxfPayload(content,kind)'), 'CAD export must validate DXF before download');
ok(workbench.includes("const payload=buildDxf(r);if(!validateDxfPayload(payload,'3d'))"), '3D canonical exporter must validate unified model payload before download');
ok(workbench.includes("const payload=buildPlanDxf(r);if(!validateDxfPayload(payload,'2d'))"), '2D canonical exporter must validate unified model payload before download');
ok(!/catch\(e\)\{set\('engInputMessage','Room-aware 3D DXF export held:[^}]*return false;/.test(workbench), 'primary exporter exception must not abort before fallback');

ok(/name:'FACADE_SHELL',color:8,flags:0/.test(floor), 'facade shell layer must not be frozen');
ok(/name:'ROOF_SHELL',color:7,flags:0/.test(floor), 'roof shell layer must be visible');
ok(/const tris=triangulate\(poly\)/.test(floor), 'slab triangulation must not discard all surfaces solely because void overlays exist');
ok(floor.includes("'ROOF_SHELL'"), '3D output must include roof cap faces');
ok((floor.match(/includeFacade:true/g) || []).length >= 4, 'primary 3D export paths must include visible shell faces');
ok(floor.includes('NOT boolean-cut through the concept slab') || floor.includes('NOT boolean-cut'), 'void limitations must be disclosed');

ok(formStudio.includes('const SHAPES=[...new Map([...SHAPE_CATALOG,...BASE_SHAPES].map(shape=>[shape.id,shape])).values()]'), 'architecture form studio must deduplicate six basic shapes from the unified catalogue');
ok(formStudio.includes('function validateReviewDXF(content)'), 'Architecture Form Studio must validate its multi-sheet CAD output');
ok( /9\\n\$INSUNITS\\n70\\n4/.test(formStudio), 'Architecture Form Studio DXF must declare millimetres');
ok(/9\\n\$EXTMIN/.test(formStudio) && /9\\n\$EXTMAX/.test(formStudio) && /9\\n\$VIEWCTR/.test(formStudio) && /2\\nVPORT/.test(formStudio), 'Architecture Form Studio DXF must set extents and initial viewport');
ok(studio.includes('function validDxfPayload(content,kind)'), 'Footprint Design Studio must validate direct 2D/3D DXF exports');
ok(studio.includes('DXF EXPORT HELD · Builder unavailable or payload failed'), 'Footprint Design Studio must block invalid download payloads');
ok(floor.includes('if(!download(`TERRAVEX-EXPLODED-FLOOR-BY-FLOOR'), 'Exploded floor export must propagate download failure');
ok(floor.includes('if(!download(`TERRAVEX-${safeFile(s.model.projectTitle)}'), 'Selected-floor 2D export must propagate download failure');
ok(studio.includes("new EventCtor('tvx:footprint-v134-applied'"), 'successful footprint apply must dispatch sync event');
ok(concept.includes("'tvx:footprint-v134-applied'"), 'concept coordinator must listen for applied footprint event');

const buildingConceptNames = ['skyframe tower','ecovista residence','nova heights','skyline villa','urban horizon','harmony tower','nexora smart tower','greenpulse net zero building','aquashield flood resistant tower','moduflex modular residence','seismoguard earthquake resistant building','metrofusion mixed use complex','datavault center','agrosky tower','medicore hospital','edusphere campus','urbannest housing','logimax industrial hub','eldercare residence','terrapark complex','timbernova tower','rebuild adaptive complex','aeromax international airport','megamall commercial complex','pharmacore industrial facility','exposphere convention center','coldchain storage complex','titansport arena','grandvista hospitality tower','e motion mobility hub','aquapure treatment complex','civicone government complex'];
for (const name of buildingConceptNames) ok(workbench.includes("'" + name + "':"), `building concept profile exists: ${name}`);

ok(index.includes('advanced-workbench.js?v=142.0.0'), 'workbench cache-busting version must be updated');
ok(index.includes('building-floor-coordination-v111.js?v=142.0.0'), 'floor-export cache-busting version must be updated');
ok(index.includes('footprint-design-studio-v134.js?v=142.0.0'), 'footprint studio cache-busting version must be updated');
ok(index.includes('architecture-form-studio.js?v=142.0.0'), 'architecture form studio cache-busting version must be updated');
ok(floor.includes('function validateDxfContent(content,kind)'), 'floor coordination panel must validate DXF before direct download');
ok(floor.includes('validated legacy 3D fallback downloaded'), 'floor coordination 3D export must have validated fallback path');
ok(floor.includes('validated legacy 2D fallback downloaded'), 'floor coordination 2D export must have validated fallback path');
ok(sw.includes('terravex-apex-shell-v142-0-unified-engineering-model-cad'), 'service worker cache must be invalidated for v142');

console.log(`v142 cumulative companion-module QA: ${checks} assertions PASS`);
