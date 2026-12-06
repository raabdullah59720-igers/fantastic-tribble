const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = process.env.TVX_ROOT || path.resolve(__dirname, 'SOURCE');
const script = fs.readFileSync(path.join(root, 'engineering-output-command-center-v143.js'), 'utf8');
const doc = { readyState: 'loading', addEventListener(){}, getElementById(){ return null; }, querySelector(){ return null; } };
const win = { addEventListener(){}, dispatchEvent(){}, setTimeout, clearTimeout };
const ctx = vm.createContext({ window:win, document:doc, TextEncoder, TextDecoder, Blob, URL, Worker:undefined, performance, CustomEvent:function(){}, setTimeout, clearTimeout, console, Map, Set, Math, Date, JSON, Promise, Uint8Array, DataView });
vm.runInContext(script, ctx, { filename:'engineering-output-command-center-v143.js' });
const api = win.TERRAVEX_ENGINEERING_OUTPUT_V143;
assert.ok(api && api.version === '143.0.0', 'v143 API exposed');
const sample = path.join(__dirname, 'SAMPLE-OUTPUTS');
const plan = fs.readFileSync(path.join(sample, 'TERRAVEX-EXAMPLE-SECTION01-2D-PLAN-R12-METRES-v142.dxf'), 'utf8');
const mass = fs.readFileSync(path.join(sample, 'TERRAVEX-EXAMPLE-SECTION01-3D-MASSING-R12-METRES-v142.dxf'), 'utf8');
const out = api.buildMasterCadDxf(plan, mass, 'TVX143-QA');
assert.ok(out.content.includes('$ACADVER\n1\nAC1009'), 'R12 / AC1009 header');
assert.ok(out.content.includes('$INSUNITS\n70\n6'), 'metre units');
assert.ok(out.content.includes('P2D_') && out.content.includes('M3D_'), 'plan and massing layer families');
assert.ok(out.content.includes('0\n3DFACE\n'), 'visible 3DFACE present');
assert.ok(!out.content.includes('LAYOUT_GRID_3D'), 'repeated 3D floor grid removed from master');
assert.ok(out.stats.entityRecords > 0 && out.stats.modelSpaceEntities > 0 && out.stats.threeDFaces > 0 && out.stats.removedRepeated3dGridLines > 0, 'entity statistics distinguish DXF records from model-space entities');
assert.ok(Number.isFinite(out.stats.massingOffsetX), 'massing shifted beside plan');
assert.ok(!/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(out.content), 'finite values only');
assert.ok(out.content.endsWith('0\nEOF\n'), 'clean DXF EOF');
const guide = api.makeCadOpeningGuide({projectTitle:'QA Project',floors:10,height:36}, out.stats);
assert.ok(guide.includes('00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf'), 'guide points to single master drawing');
assert.ok(guide.includes('AutoCAD Web') && guide.includes('view-only') && guide.includes('SAVEAS'), 'AutoCAD Web DXF edit limitation and DWG route disclosed');
const index = fs.readFileSync(path.join(root,'index.html'),'utf8');
const css = fs.readFileSync(path.join(root,'engineering-field-delivery-v143.css'),'utf8');
const sw = fs.readFileSync(path.join(root,'sw.js'),'utf8');
assert.ok(index.includes('id="tvxOutGenerateFieldDelivery"'), 'single field package action in HTML');
assert.ok(!index.includes('id="tvxOutGenerateStandard"') && !index.includes('id="tvxOutGenerateAdvanced"'), 'legacy standard/advanced buttons removed');
assert.ok(index.includes('engineering-output-command-center-v143.js?v=143.0.0'), 'v143 output center script loaded');
for (const id of ['engQuickExportPlanDxf','engQuickExportDxf','tvxDockExportMassingDxf','tvxDockExportPlanDxf','engStyleExport2D','engStyleExport3D','engExportPlanDxf','engExportDxf','tvxPdfCatalogExportPlanDxf','tvxPdfCatalogExportMassingDxf','tvxMansionDxf','tvxEngExportSheet']) assert.ok(css.includes('#'+id), 'duplicate control hidden: '+id);
assert.ok(sw.includes('terravex-apex-shell-v143-0-one-click-field-delivery-master-cad'), 'service worker cache bumped');
assert.ok(sw.includes('./engineering-output-command-center-v143.js') && sw.includes('./engineering-field-delivery-v143.css'), 'new files in app-shell cache');
assert.ok(!script.includes('localStorage.setItem') && !script.includes('indexedDB.open'), 'does not persist/overwrite project data');
assert.ok(script.includes('packageFolder=mode===\'field\'') && script.includes('state.downloadSequence++'), 'unique extraction folder and download name');

const dxfDir = process.env.TVX_SHAPE_DXF_DIR || path.join(root, 'generated-dxf');
const shapeNames = fs.existsSync(dxfDir) ? fs.readdirSync(dxfDir).filter(n=>n.endsWith('-2d.dxf')).map(n=>n.slice(0,-7)).sort() : [];
let shapePassed=0, shapeFailures=[];
for (const shape of shapeNames) {
  try {
    const p2=fs.readFileSync(path.join(dxfDir,shape+'-2d.dxf'),'utf8');
    const p3=fs.readFileSync(path.join(dxfDir,shape+'-3d.dxf'),'utf8');
    const merged=api.buildMasterCadDxf(p2,p3,'TVX143-'+shape.toUpperCase());
    if (!merged.content.includes('0\n3DFACE\n') || !merged.content.includes('P2D_') || !merged.content.includes('M3D_')) throw new Error('missing expected geometry/layers');
    fs.writeFileSync(path.join(__dirname,'SAMPLE-OUTPUTS','MASTER-'+shape+'-v143.dxf'),merged.content,'utf8');
    shapePassed++;
  } catch(e) { shapeFailures.push({shape,error:String(e.message||e)}); }
}
assert.equal(shapeFailures.length,0,'all generated footprint master CAD combinations pass');
if(shapeNames.length) assert.equal(shapePassed,shapeNames.length,'all supplied generated footprint master CAD combinations pass');
console.log(JSON.stringify({test:'v143 master CAD / single-download controls',assertions:29+shapeNames.length,passed:29+shapeNames.length,shapeMastersPassed:shapePassed,shapeCasesAvailable:shapeNames.length,shapeFailures,stats:out.stats},null,2));
fs.writeFileSync(path.join(sample,'TERRAVEX-EXAMPLE-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES-v143.dxf'),out.content,'utf8');
