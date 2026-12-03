'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('./tabges-building-engine.js');

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('PASS', name); }
function apply(project, text) {
  const result = engine.parseInstruction(text, project);
  assert.equal(result.recognized, true, result.reason || 'Instruction was not recognized: ' + text);
  return result.project;
}

check('English 100-storey description creates a 100-level project', () => {
  const r = engine.parseInstruction('I want a 100-storey residential tower.', null);
  assert.equal(r.recognized, true);
  assert.equal(r.project.storeys, 100);
  assert.equal(r.project.buildingType, 'residential');
  assert.equal(r.project.floors.length, 100);
});
check('Bangla numerals and Bengali storey wording are normalized', () => {
  const r = engine.parseInstruction('আমি ১০০ তলা একটি আবাসিক ভবন বানাতে চাই', null);
  assert.equal(r.recognized, true);
  assert.equal(r.project.storeys, 100);
  assert.equal(r.project.buildingType, 'residential');
});
check('101 storeys are blocked without modifying the source project', () => {
  const p = engine.createProject();
  const r = engine.parseInstruction('I want 101 floors', p);
  assert.equal(r.recognized, false);
  assert.equal(r.blocked, true);
  assert.equal(p.storeys, 1);
});
check('Floor-range apartment programme targets only floors 2 to 20', () => {
  let p = apply(engine.createProject(), 'I want a 100-storey residential tower.');
  p = apply(p, 'Floors 2 to 20 should have 4 apartments on each floor.');
  assert.equal(p.activeScope.start, 2);
  assert.equal(p.activeScope.end, 20);
  assert.equal(p.floors[1].unitsPerFloor, 4);
  assert.equal(p.floors[19].unitsPerFloor, 4);
  assert.equal(p.floors[20].unitsPerFloor, 0);
});
check('Follow-up apartment room instructions retain the previously selected floor range', () => {
  let p = apply(engine.createProject(), 'I want a 100-storey residential tower.');
  p = apply(p, 'Floors 2 to 20 should have 4 apartments on each floor.');
  p = apply(p, 'Each apartment should have 3 bedrooms and 2 bathrooms.');
  assert.equal(p.floors[1].bedroomsPerUnit, 3);
  assert.equal(p.floors[19].bathroomsPerUnit, 2);
  assert.equal(p.floors[20].bedroomsPerUnit, 0);
});
check('Ground-floor instructions isolate parking, lobby and entrance to level 1', () => {
  let p = apply(engine.createProject(), 'I want a 12-storey residential tower.');
  p = apply(p, 'Ground floor should have parking, a main entrance and a lobby.');
  assert.equal(p.floors[0].parking, true);
  assert.equal(p.floors[0].lobby, true);
  assert.equal(p.floors[0].entrance, true);
  assert.equal(p.floors[1].parking, false);
});
check('Common romanised Bangla apartment instructions are parsed', () => {
  let p = apply(engine.createProject(), '100 tola residential building');
  p = apply(p, '2 theke 20 tola porjonto prottek floor a 4 ta apartment thakbe');
  p = apply(p, 'Prottek apartment e 3 ta bedroom and 2 ta bathroom thakbe');
  assert.equal(p.floors[1].unitsPerFloor, 4);
  assert.equal(p.floors[19].bedroomsPerUnit, 3);
  assert.equal(p.floors[20].bedroomsPerUnit, 0);
});
check('Bangla floor-range and room-count wording is parsed without losing the active floor scope', () => {
  let p = apply(engine.createProject(), 'আমি ১০০টি তলা আবাসিক ভবন চাই');
  p = apply(p, '২ থেকে ২০ তলা পর্যন্ত প্রতি তলায় ৪টি ফ্ল্যাট থাকবে');
  p = apply(p, 'প্রতি অ্যাপার্টমেন্টে ৩টি শয়নকক্ষ ও ২টি বাথরুম থাকবে');
  assert.equal(p.floors[1].unitsPerFloor, 4);
  assert.equal(p.floors[19].bedroomsPerUnit, 3);
  assert.equal(p.floors[19].bathroomsPerUnit, 2);
  assert.equal(p.floors[20].bedroomsPerUnit, 0);
});
check('Shrinking configured storeys requires an explicit reduction instruction', () => {
  let p = apply(engine.createProject(), 'I want a 20-storey residential tower.');
  p = apply(p, 'Floors 2 to 20 should have 4 apartments on each floor.');
  const blocked = engine.parseInstruction('up to 10 floors', p);
  assert.equal(blocked.recognized, false);
  assert.equal(blocked.blocked, true);
  assert.equal(p.storeys, 20);
  const confirmed = engine.parseInstruction('confirm reduce to 10 floors', p);
  assert.equal(confirmed.recognized, true);
  assert.equal(confirmed.project.storeys, 10);
});
check('Imperial plot dimensions are converted to metres and remain separate from footprint', () => {
  let p = apply(engine.createProject(), 'Plot dimensions are 40 ft x 60 ft.');
  assert.ok(Math.abs(p.plot.widthM - 12.192) < 1e-9);
  assert.ok(Math.abs(p.plot.depthM - 18.288) < 1e-9);
  p = apply(p, 'Building footprint 30 m x 20 m.');
  assert.equal(p.footprint.widthM, 30);
  assert.equal(p.footprint.depthM, 20);
  assert.equal(p.plot.widthM, 12.192);
});
check('Roof features and floor height update incrementally', () => {
  let p = apply(engine.createProject(), 'I want a 30-floor hotel.');
  p = apply(p, 'Add a rooftop garden and solar array.');
  p = apply(p, 'Floor-to-floor height 3.6 m.');
  assert.deepEqual(p.roofFeatures, ['Roof garden', 'Solar array']);
  assert.equal(p.floorToFloorM, 3.6);
  assert.equal(engine.totalMetrics(p).heightM, 108);
});
check('Metrics calculate unit, bedroom and bathroom schedules consistently', () => {
  let p = apply(engine.createProject(), 'I want a 10-storey residential building.');
  p = apply(p, 'Each floor should have 2 apartments.');
  p = apply(p, 'Each apartment should have 3 bedrooms and 2 bathrooms.');
  const m = engine.totalMetrics(p);
  assert.equal(m.totalUnits, 18); // typical floors 2–10; ground floor is not silently residential
  assert.equal(m.totalBedrooms, 54);
  assert.equal(m.totalBathrooms, 36);
});
check('Concept massing and floor-plan SVGs include explicit non-construction labels', () => {
  const p = apply(engine.createProject(), 'I want a 100-storey residential tower.');
  assert.match(engine.makeMassSvg(p, 50), /100 storeys/i);
  assert.match(engine.makeMassSvg(p, 50), /NOT STRUCTURALLY ANALYSED/i);
  assert.match(engine.makePlanSvg(p, 1), /NOT A DIMENSIONED CONSTRUCTION PLAN/i);
  assert.match(engine.makePlanSvg(p, 1), /<style>/);
});
check('DXF export is AutoCAD R12-compatible LINE/TEXT subset, not LWPOLYLINE', () => {
  const p = apply(engine.createProject(), 'I want a 5-storey residential building.');
  const dxf = engine.makeDxf(p, p.floors[0]);
  assert.match(dxf, /\$ACADVER\n1\nAC1009/);
  assert.match(dxf, /0\nLINE\n/);
  assert.match(dxf, /0\nTEXT\n/);
  assert.doesNotMatch(dxf, /LWPOLYLINE|\$INSUNITS/);
  assert.match(dxf, /NOT FOR CONSTRUCTION/);
});
check('Validation marks missing inputs and unverified engineering disciplines', () => {
  const p = apply(engine.createProject(), 'I want a 100-storey residential tower.');
  const checks = engine.validateProject(p);
  assert.ok(checks.some(x => x.text.includes('High-rise design review required')));
  assert.ok(checks.some(x => x.level === 'NOT VERIFIED'));
  assert.ok(checks.some(x => x.text.includes('footprint dimensions')));
});
check('HTML report escapes user-controlled project names', () => {
  let p = apply(engine.createProject(), 'I want a 3-storey residential building.');
  p.name = '<script>alert(1)</script>';
  const html = engine.makeReportHtml(p);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;/);
});
check('Unknown instruction does not change the model', () => {
  let p = apply(engine.createProject(), 'I want a 4-storey residential building.');
  const before = JSON.stringify(p);
  const r = engine.parseInstruction('Please invent a quantum cloud with xyzzy dynamics.', p);
  assert.equal(r.recognized, false);
  assert.equal(JSON.stringify(p), before);
});
check('Project storey limit is declared as 100', () => assert.equal(engine.MAX_STOREYS, 100));

const root = __dirname;
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const app = fs.readFileSync(path.join(root,'app.js'),'utf8');
const sw = fs.readFileSync(path.join(root,'sw.js'),'utf8');
check('Standalone TABGES nav item and page container are mounted', () => {
  assert.match(html, /data-page="tabges"/);
  assert.match(html, /id="page-tabges"/);
  assert.match(html, /id="tabgesInput"/);
  assert.match(html, /id="tabgesMassViewport"/);
  assert.match(html, /id="tabgesPlanViewport"/);
});
check('TABGES CSS and JS are linked by the application shell', () => {
  assert.match(html, /tabges-building-engine\.css\?v=105\.0\.0/);
  assert.match(html, /tabges-building-engine\.js\?v=105\.0\.0/);
  assert.match(html, /tabges-advanced-workbench\.js\?v=105\.0\.0/);
  assert.match(html, /tabges-advanced-workbench\.css\?v=105\.0\.0/);
});
check('Core navigation recognizes and lifecycle-renders the TABGES panel', () => {
  assert.match(app, /tabges:'TERRAVEX Automatic Building Generation & Engineering System'/);
  assert.match(app, /TERRAVEX_TABGES\?\.enter/);
});
check('Service worker cache version and required shell include TABGES assets', () => {
  assert.match(sw, /terravex-apex-shell-v105-tabges-advanced-cad/);
  assert.match(sw, /\.\/tabges-building-engine\.js/);
  assert.match(sw, /\.\/tabges-building-engine\.css/);
  assert.match(sw, /\.\/tabges-advanced-workbench\.js/);
  assert.match(sw, /\.\/tabges-advanced-workbench\.css/);
});


check('Typo-tolerant Romanised Bangla creates the intended 100-storey residential project', () => {
  const r = engine.parseInstruction('I want a 100 storey residensial blding', null);
  assert.equal(r.recognized, true);
  assert.equal(r.project.storeys, 100);
  assert.equal(r.project.buildingType, 'residential');
  assert.ok(r.interpretation.corrections.some(x => x.from === 'residensial' && x.to === 'residential'));
});
check('English word numerals and common misspellings are normalized', () => {
  const r = engine.parseInstruction('Build a ten floor comercial ofice tower', null);
  assert.equal(r.recognized, true);
  assert.equal(r.project.storeys, 10);
  assert.equal(r.project.buildingType, 'commercial');
});
check('Bangla verbal numbers and apartment counts are converted to the expected floor programme', () => {
  let p = apply(engine.createProject(), 'আমি ১০০ তলা আবাসিক ভবন চাই');
  p = apply(p, '২ থেকে ২০ তলা পর্যন্ত প্রতি তলায় ৪টি ফ্ল্যাট থাকবে');
  assert.equal(p.storeys, 100);
  assert.equal(p.floors[1].unitsPerFloor, 4);
  assert.equal(p.floors[19].unitsPerFloor, 4);
  assert.equal(p.floors[20].unitsPerFloor, 0);
});
check('Per-apartment spaces apply to residential typical floors, not the ground-floor public programme', () => {
  let p = apply(engine.createProject(), 'I want a 12-storey residential building.');
  p = apply(p, 'Ground floor should have parking and lobby.');
  p = apply(p, 'Each apartment should have one kitchen and one living room.');
  assert.equal(p.floors[0].spaces.length, 0);
  assert.ok(p.floors[1].spaces.some(x => x.type === 'kitchen' && x.perUnit && x.count === 1));
  assert.ok(p.floors[11].spaces.some(x => x.type === 'living-room' && x.perUnit));
});
check('Ground floor room counts are parsed despite typo and Banglish counter wording', () => {
  let p = apply(engine.createProject(), 'I want a 10-storey hospital.');
  p = apply(p, 'Ground floor a 2 ta kicthen and 1 ta reception rakhbe.');
  assert.equal(p.floors[0].spaces.find(x => x.type === 'kitchen').count, 2);
  assert.ok(p.floors[0].spaces.some(x => x.type === 'reception'));
});
check('Supported healthcare room programmes are stored by floor', () => {
  let p = apply(engine.createProject(), 'I want a 20-storey hospital.');
  p = apply(p, 'Floors 2 to 5 should include 3 ICU, 2 wards and 1 operating theatre.');
  for (let i=1;i<=4;i++) {
    assert.ok(p.floors[i].spaces.some(x => x.type === 'icu' && x.count === 3));
    assert.ok(p.floors[i].spaces.some(x => x.type === 'ward' && x.count === 2));
    assert.ok(p.floors[i].spaces.some(x => x.type === 'operating-theatre'));
  }
  assert.equal(p.floors[5].spaces.length, 0);
});
check('Architectural style and facade preference are retained in the project model', () => {
  let p = apply(engine.createProject(), 'I want a 5-storey office building.');
  p = apply(p, 'Make it modern with a glass facade.');
  assert.equal(p.designStyle, 'Modern');
  assert.equal(p.facadeMaterial, 'Glass');
});
check('A single-floor request is scoped to that floor only', () => {
  let p = apply(engine.createProject(), 'I want a 12-storey residential building.');
  p = apply(p, 'On floor 8 add a gym.');
  assert.ok(p.floors[7].spaces.some(x => x.type === 'gym'));
  assert.equal(p.floors[6].spaces.length, 0);
  assert.equal(p.floors[8].spaces.length, 0);
});
check('A request for a floor above the current project is safely blocked', () => {
  const p = apply(engine.createProject(), 'I want a 5-storey building.');
  const before = JSON.stringify(p);
  const r = engine.parseInstruction('On floor 8 add a gym.', p);
  assert.equal(r.recognized, false);
  assert.equal(r.blocked, true);
  assert.equal(JSON.stringify(p), before);
});
check('Schematic room annotations are included in the SVG and DXF', () => {
  let p = apply(engine.createProject(), 'I want a 4-storey residential building.');
  p = apply(p, 'Ground floor should have 2 kitchens and a reception.');
  assert.match(engine.makePlanSvg(p, 1), /PROGRAMMED SPACES/);
  assert.match(engine.makeDxf(p, p.floors[0]), /TABGES-SPACE-NOTES/);
});
check('OBJ model export contains valid vertices, faces, and a matching material library reference', () => {
  let p = apply(engine.createProject(), 'I want a 10-storey residential building.');
  p = apply(p, 'Building footprint 30 m x 20 m.');
  const obj = engine.makeObj(p);
  const vertices = obj.split(/\r?\n/).filter(x => x.startsWith('v '));
  const faces = obj.split(/\r?\n/).filter(x => x.startsWith('f '));
  assert.match(obj, /mtllib TABGES-Building-Concept\.mtl/);
  assert.ok(vertices.length >= 80);
  assert.ok(faces.length >= 60);
  const maxIndex = Math.max(...faces.flatMap(line => line.slice(2).trim().split(/\s+/).map(Number)));
  assert.ok(maxIndex <= vertices.length);
  assert.match(engine.makeMtl(), /newmtl BuildingMass/);
});
check('Final report includes a print-to-PDF route, floor spaces and the design conversation', () => {
  let p = apply(engine.createProject(), 'I want a 3-storey residential building.');
  p = apply(p, 'Ground floor should have one reception.');
  p.name = '<unsafe project>';
  const report = engine.makeReportHtml(p);
  assert.match(report, /Print \/ Save as PDF/);
  assert.match(report, /Reception/);
  assert.match(report, /Recent Conversation/);
  assert.doesNotMatch(report, /<unsafe project>/);
  assert.match(report, /&lt;unsafe project&gt;/);
});
check('Legacy stored projects receive space and preference defaults without changing their schema version', () => {
  const legacy = engine.createProject();
  delete legacy.floors[0].spaces;
  delete legacy.designStyle;
  delete legacy.facadeMaterial;
  const r = engine.parseInstruction('Add one kitchen.', legacy);
  assert.equal(r.recognized, true);
  assert.equal(r.project.schemaVersion, 1);
  assert.ok(Array.isArray(r.project.floors[0].spaces));
});
check('Unknown natural-language request remains non-mutating after fuzzy normalization', () => {
  const p = apply(engine.createProject(), 'I want a 4-storey residential building.');
  const before = JSON.stringify(p);
  const r = engine.parseInstruction('Please invent a quantum cloud with xyzzy dynamics.', p);
  assert.equal(r.recognized, false);
  assert.equal(JSON.stringify(p), before);
});
check('Configured upper-floor spaces prevent an unconfirmed building-height reduction', () => {
  let p = apply(engine.createProject(), 'I want a 10-storey residential building.');
  p = apply(p, 'On floor 9 add a gym.');
  const blocked = engine.parseInstruction('up to 5 floors', p);
  assert.equal(blocked.recognized, false);
  assert.equal(blocked.blocked, true);
  assert.equal(p.storeys, 10);
  const confirmed = engine.parseInstruction('confirm reduce to 5 floors', p);
  assert.equal(confirmed.recognized, true);
  assert.equal(confirmed.project.storeys, 5);
});
check('Floor-to-floor range wording is recognized without treating it as total storeys', () => {
  let p = apply(engine.createProject(), 'I want a 12-storey residential building.');
  p = apply(p, 'Floors 2 to floor 6 should have 2 apartments per floor.');
  assert.equal(p.storeys, 12);
  assert.equal(p.floors[1].unitsPerFloor, 2);
  assert.equal(p.floors[5].unitsPerFloor, 2);
  assert.equal(p.floors[6].unitsPerFloor, 0);
});
check('TABGES exports and UI controls are linked in the v105 application shell', () => {
  const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
  const js = fs.readFileSync(path.join(root,'tabges-building-engine.js'),'utf8');
  const sw = fs.readFileSync(path.join(root,'sw.js'),'utf8');
  for (const id of ['tabgesExportDxf','tabgesExportSvg','tabgesExportObj','tabgesExportMtl','tabgesExportReport']) assert.match(html, new RegExp('id="'+id+'"'));
  assert.match(js, /makeObj\(project\)/);
  assert.match(js, /makeReportHtml\(project\)/);
  assert.match(sw, /terravex-apex-shell-v105-tabges-advanced-cad/);
});

console.log(`\nTABGES TEST SUMMARY: ${passed} assertions passed.`);
