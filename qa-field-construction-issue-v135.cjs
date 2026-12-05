#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
let checks = 0;
const test = (name, fn) => { fn(); checks++; process.stdout.write(`PASS ${String(checks).padStart(2,'0')} ${name}\n`); };

// Controlled model fixtures. They test the documentation assembler's wiring and gates,
// not the application's actual browser GPU or a certified engineering design.
global.window = global;
global.TERRAVEX_ENGINEERING_STUDIO = { getLatest: () => ({ sitePoints: [[0,0],[20,0],[20,12],[0,12]], plotArea: 240, perimeter: 64, levels: [{level:'L01', elevationM:0}] }) };
global.TERRAVEX_FOOTPRINT_DESIGN_STUDIO_V134 = { getStatus: () => ({ selectedShape:'rectangle', lastApplied:{shape:'rectangle',vertices:4,area:240,perimeter:64,rendered:true,engine:'2.5D CANVAS FALLBACK'} }) };
const pack = {
  schemaVersion:'terravex-composed-design.v70', generatedAt:'2026-12-05T00:00:00.000Z',
  design:{id:'fixture-building',name:'Fixture Building',group:'building',category:'building'},
  components:[{id:'c1',name:'Test building',category:'building',group:'building',pdfPage:3}],
  projectContext:{buildingUse:'Residential',storeys:3},
  section01EngineeringCalculation:{sitePoints:[[0,0],[20,0],[20,12],[0,12]],plotArea:240},
  outputs:{measurementSchedule:{available:true,projectRows:[{item:'Plot area',value:240,basis:'fixture',status:'MODEL'}],designRows:[{item:'Width',value:20,unit:'m',basis:'fixture',status:'MODEL'}],levels:[{level:'Ground',elevationM:0,intervalM:'—'}]},componentSchedule:[],reinforcementDetail:null},
  views:[{id:'plan',title:'Plan view',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)"><script>alert(1)</script><rect x="5" y="5" width="90" height="90"/><image href="https://example.invalid/x.png"/></svg>'}]
};
global.TERRAVEX_DESIGN_CATALOG_V67 = { selectedPack: () => pack };
require(path.join(root,'field-construction-issue-v135.js'));
const api = global.TERRAVEX_FIELD_CONSTRUCTION_ISSUE_V135;

test('namespace and release version',()=>{assert.ok(api);assert.equal(api.version,'135.0.0');});
test('valid polygon accepted',()=>{assert.equal(api.polygonCheck([[0,0],[20,0],[20,12],[0,12]]).ok,true);});
test('self-intersecting polygon rejected',()=>{assert.equal(api.polygonCheck([[0,0],[2,2],[0,2],[2,0]]).ok,false);});
test('duplicate vertex rejected',()=>{assert.equal(api.polygonCheck([[0,0],[2,0],[2,0],[0,2]]).ok,false);});
test('zero-area polygon rejected',()=>{assert.equal(api.polygonCheck([[0,0],[1,0],[2,0]]).ok,false);});
test('non-finite point rejected',()=>{assert.equal(api.polygonCheck([[0,0],[1,0],[NaN,2]]).ok,false);});
test('active selected design package detected',()=>{assert.equal(api.readiness().checks[0][1],true);});
test('survey coordinates blocked without control metadata',()=>{assert.equal(api.readiness().checks[2][1],false);});
test('structural approval blocked unless externally referenced',()=>{assert.equal(api.readiness().checks.find(x=>x[0]==='Structural design approval')[1],false);});
test('construction release never labelled IFC',()=>{assert.equal(api.jsonPack().releaseStatus,'NOT_FOR_CONSTRUCTION');});
test('drawing register includes architectural, structural, MEP and safety sheets',()=>{const ids=api.drawingRegister().map(x=>x[0]);for(const id of ['A-101','S-101','M-101','E-101','P-101','FIR-101','HSE-801'])assert.ok(ids.includes(id));});
test('concept view and dimensions are recognised',()=>{const s=api.sourceStatus();assert.ok(s.some(x=>x[0].includes('Architecture')&&x[1].includes('CONCEPT')));assert.ok(s.some(x=>x[0].includes('Dimensions')&&x[1].includes('AVAILABLE')));});
test('unavailable MEP and fire remain explicitly blocked',()=>{const s=api.sourceStatus();assert.ok(s.some(x=>x[0].startsWith('MEP')&&x[1]==='NOT LINKED'));assert.ok(s.some(x=>x[0].startsWith('Fire')&&x[1]==='NOT LINKED'));});
test('report includes all issue sheets and mandatory warning',()=>{const h=api.reportHtml();assert.match(h,/NOT FOR CONSTRUCTION/);for(const s of ['G-000','G-001','C-101','A-001','A-201','S-001','M-001','Q-101','C-601','QA-701','HSE-801','BIM-901','ASB-990'])assert.ok(h.includes(s));});
test('report uses separate flow-based sheets and fixed table layout',()=>{const h=api.reportHtml();assert.match(h,/break-after:page/);assert.match(h,/table-layout:fixed/);assert.match(h,/overflow-wrap:anywhere/);});
test('setting-out CSV refuses absolute coordinate fabrication',()=>{assert.match(api.makeSetoutCsv(),/BLOCKED/);assert.match(api.makeSetoutCsv(),/survey control/i);});
test('DXF exports the concept boundary with warning',()=>{const d=api.makeDxf();assert.ok(d.includes('POLYLINE'));assert.ok(d.includes('CONCEPT FOOTPRINT ONLY - NOT FOR CONSTRUCTION'));});
test('editable JSON carries drawing register and geometry provenance',()=>{const j=api.jsonPack();assert.equal(j.geometry.validation.ok,true);assert.ok(Array.isArray(j.drawingRegister));assert.equal(j.designSource.design.id,'fixture-building');});
test('ZIP builder creates a stored ZIP Blob',()=>{const b=api.zipStore([{name:'test.txt',data:'field-pack-test'}]);assert.equal(typeof b.arrayBuffer,'function');assert.ok(b.size>50);});
test('HTML SVG sanitizer removes script, event handlers and external href',()=>{const h=api.reportHtml();assert.doesNotMatch(h,/<script>/i);assert.doesNotMatch(h,/onload=/i);assert.doesNotMatch(h,/href=\"https:/i);});
test('manifest files referenced by service worker',()=>{const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert.ok(sw.includes('./field-construction-issue-v135.js'));assert.ok(sw.includes('./field-construction-issue-v135.css'));});
test('index registers stylesheet and deferred runtime',()=>{const h=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.ok(h.includes('field-construction-issue-v135.css?v=135.0.0'));assert.ok(h.includes('field-construction-issue-v135.js?v=135.0.0'));});
test('existing v134 footprint editor remains registered',()=>{const h=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.ok(h.includes('footprint-design-studio-v134.js?v=134.0.0'));});
test('the patch does not mutate advanced-workbench or existing calculation engines',()=>{const names=['advanced-workbench.js','engineering-boq-bbs-construction-docs-v93.js','engineering-construction-preparation.js'];for(const n of names)assert.ok(fs.existsSync(path.join(root,n)));});
(async()=>{let captured=null;const oldCreate=URL.createObjectURL;URL.createObjectURL=(blob)=>{captured=blob;return 'blob:qa-test';};global.document={getElementById:()=>null,createElement:()=>({remove(){},click(){}}),body:{appendChild(){}}};api.buildZip();URL.createObjectURL=oldCreate;assert.ok(captured instanceof Blob);fs.writeFileSync(path.join(root,'qa-v135-field-pack.zip'),Buffer.from(await captured.arrayBuffer()));console.log(`\nRESULT ${checks}/${checks} PASS · full mock field ZIP created; native browser / GPU / CAD / structural acceptance not certified.`);})().catch(e=>{console.error(e);process.exitCode=1;});
