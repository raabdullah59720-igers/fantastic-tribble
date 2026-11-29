'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const adv = fs.readFileSync(new URL('./advanced-workbench.js', `file://${__filename}`), 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const sandbox = {
  window: {},
  document: { readyState: 'loading', getElementById: () => null, addEventListener() {} },
  console, Date, Math, Number, String, Array, Object, Set, Map, JSON, URLSearchParams,
  AbortController, setTimeout, clearTimeout, Promise
};
vm.runInNewContext(adv, sandbox, { filename: 'advanced-workbench.js' });
const studio = sandbox.window.TERRAVEX_ENGINEERING_STUDIO;
assert.ok(studio && typeof studio.getPlanLayout === 'function', 'engineering studio API initializes');
assert.equal(typeof studio.getFloorPlanArrangementSummary, 'function');
assert.match(html, /id="engLayoutDescription"[^>]*aria-live="polite"/);
assert.match(html, /advanced-workbench\.js\?v=75/);
assert.match(sw, /terravex-apex-shell-v75/);


// v75: live 3D + 2D canvases are placed beside the catalogue in a medium-width dock;
// the independent reinforcement monitor remains in the original Section 03 column.
const dockFn = adv.match(/function dockExistingEngineeringViews\(\)\{([\s\S]*?)\n \}\n function updateOutputDock/);
assert.ok(dockFn, 'side-preview docking function exists');
assert.match(dockFn[1], /slot\.appendChild\(visualCard\)/, '3D monitor is moved into side dock');
assert.match(dockFn[1], /slot\.appendChild\(planCard\)/, '2D monitor is moved into side dock');
assert.match(dockFn[1], /rebarCard.*originalColumn|originalColumn.*rebarCard/, 'reinforcement monitor remains independent');
assert.match(html, /id="tvxDesignViewerDockSlot"[^>]*class="tvx-design-viewer-dock-slot"/, 'side preview slot remains in output dock');
const layoutCss = require('node:fs').readFileSync('advanced-workbench.css', 'utf8');
assert.match(layoutCss, /grid-template-columns:minmax\(0,1fr\) minmax\(350px,420px\)!important/, 'medium right monitor column is configured');
assert.match(layoutCss, /position:relative!important;inset:auto!important;top:auto!important/, 'monitor is not fixed above the selector');
assert.match(layoutCss, /@container tvx-design-catalog \(max-width:820px\)/, 'narrow workspace stacks naturally');

const styles = [
  'auto', 'central-core', 'linear', 'double-loaded', 'single-loaded', 'split-wing',
  'courtyard', 'atrium', 'u-courtyard', 'l-courtyard', 'radial', 'cluster',
  'modular-grid', 'podium-tower', 'biophilic-spine', 'campus-pavilion'
];
const base = {
  shape: 'rectangle', lengthUnit: 'm', areaUnit: 'm2', dimA: 48, dimB: 36,
  floors: 8, floorHeight: 3.3, coverage: 42, farLimit: '', coverageLimit: '',
  heightLimit: '', glazingRatio: 32, waste: 7, buildingUse: 'residential',
  projectTitle: 'TERRAVEX v68 Layout QA', layoutStyle: 'auto', latitude: '', longitude: ''
};
const pointOnSegment = (p, a, b, eps = 1e-7) => {
  const cross = (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);
  if (Math.abs(cross) > eps) return false;
  const dot = (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]);
  if (dot < -eps) return false;
  const len2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  return dot <= len2 + eps;
};
const pointInPoly = (p, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (pointOnSegment(p, a, b)) return true;
    const cross = ((a[1] > p[1]) !== (b[1] > p[1])) &&
      (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / ((b[1] - a[1]) || 1e-12) + a[0]);
    if (cross) inside = !inside;
  }
  return inside;
};
let patternAssertions = 0;
for (const style of styles) {
  const model = studio.calculateScenario({ ...base, layoutStyle: style });
  const layout = studio.getPlanLayout(model);
  const summary = studio.getFloorPlanArrangementSummary(model, layout);
  assert.ok(layout.zones.length > 0, `${style}: has at least one planning zone`);
  assert.ok(layout.style && summary.effectivePattern === layout.style, `${style}: selected pattern resolves`);
  assert.ok(layout.layoutLabel && layout.layoutDescription, `${style}: has human-readable plan metadata`);
  for (const item of [...layout.zones, ...layout.corridorPolygons, ...layout.voids, ...layout.voidOpenings, ...layout.corePolygons, ...layout.greenPolygons]) {
    assert.ok(item.points.length >= 3, `${style}: polygon contains at least 3 points`);
    assert.ok(Number.isFinite(item.area) && item.area >= 0, `${style}: polygon area finite`);
    assert.ok(item.points.every(pt => pt.every(Number.isFinite)), `${style}: polygon coordinates finite`);
    for (const pt of item.points) assert.ok(pointInPoly(pt, layout.footprintPoints) || layout.footprintPoints.some(v => Math.hypot(v[0]-pt[0],v[1]-pt[1]) < 1e-6), `${style}: generated polygon stays within footprint`);
  }
  const dxf = studio.buildPlanDxf(model);
  const massingDxf = studio.buildDxf(model);
  const svg = studio.buildSvg(model);
  const report = studio.reportData(model);
  const htmlReport = studio.buildHtmlReport(model);
  assert.ok(dxf.startsWith('0\nSECTION\n2\nHEADER'), `${style}: DXF header exists`);
  assert.ok(dxf.includes('\nAC1009\n'), `${style}: R12 DXF signature exists`);
  assert.ok(dxf.includes('2D ARRANGEMENT:'), `${style}: DXF contains arrangement notes`);
  assert.ok(dxf.includes('NOT CALCULATED'), `${style}: DXF states uncomputed design scope`);
  assert.ok(dxf.endsWith('0\nENDSEC\n0\nEOF\n'), `${style}: DXF ends cleanly`);
  assert.ok(massingDxf.startsWith('0\nSECTION\n2\nHEADER'), `${style}: 3D massing DXF header exists`);
  assert.ok(massingDxf.includes('LAYOUT_ZONE_3D'), `${style}: 3D output contains shared floor-zone wireframe layer`);
  assert.ok(massingDxf.includes('3D FLOOR-ZONE OVERLAY:'), `${style}: 3D output carries matching arrangement notes`);
  assert.ok(massingDxf.includes('STRUCTURAL / GEOTECHNICAL / MEP SOLVERS: NOT RUN'), `${style}: 3D output discloses uncomputed disciplines`);
  assert.ok(massingDxf.includes('MASSING IS A SOLID FOOTPRINT EXTRUSION'), `${style}: 3D output discloses uncut courtyard/atrium massing`);
  assert.ok(massingDxf.endsWith('0\nENDSEC\n0\nEOF\n'), `${style}: 3D DXF ends cleanly`);
  assert.ok(svg.includes('TERRAVEX · 2D FLOOR-PLAN ARRANGEMENT STUDY'), `${style}: SVG drawing generated`);
  assert.equal(report.floorPlanArrangement.effectivePattern, layout.style, `${style}: report and plan pattern agree`);
  assert.ok(htmlReport.includes('Floor-plan arrangement &amp; CAD coordination') || htmlReport.includes('Floor-plan arrangement & CAD coordination'), `${style}: HTML report includes arrangement schedule`);
  assert.ok(htmlReport.includes('Schematic gross polygon area'), `${style}: HTML report qualifies zone areas`);
  assert.ok(htmlReport.includes('3D DXF massing with matching floor-zone wireframes'), `${style}: HTML report documents 3D CAD overlay`);
  assert.ok(htmlReport.includes('basement, podium transition') || htmlReport.includes('basement, podium'), `${style}: report discloses repeated storey arrangement`);
  assert.ok(report.floorPlanArrangement.warnings.length >= 4, `${style}: cautions retained`);
  patternAssertions += 26;
}

// Every exposed strategy must be selectable from Section 01 / input 04.
for (const style of styles.slice(1)) assert.match(html, new RegExp('option value=\"' + style + '\"'), `UI option exists for ${style}`);

// Auto-selection must be building-use aware and deterministic.
const autoCases = [
  ['healthcare', 'double-loaded'], ['hotel', 'double-loaded'], ['residential', 'courtyard'],
  ['education', 'courtyard'], ['civic', 'atrium'], ['mixeduse', 'podium-tower'],
  ['commercial', 'modular-grid'], ['ecofriendly', 'biophilic-spine'],
  ['civilprotection', 'campus-pavilion']
];
for (const [use, expected] of autoCases) {
  const model = studio.calculateScenario({ ...base, buildingUse: use, layoutStyle: 'auto' });
  assert.equal(studio.getPlanLayout(model).style, expected, `auto ${use} uses ${expected}`);
}

// Legacy layouts remain accepted and geometry support remains stable for non-rectangular sites.
for (const shape of ['square', 'circle', 'triangle', 'pentagon', 'octagon']) {
  for (const style of ['auto', 'double-loaded', 'courtyard', 'radial', 'modular-grid', 'u-courtyard', 'l-courtyard']) {
    const model = studio.calculateScenario({ ...base, shape, dimA: shape === 'circle' ? 44 : 30, dimB: shape === 'rectangle' ? 24 : 0, layoutStyle: style });
    const layout = studio.getPlanLayout(model);
    assert.ok(layout.zones.length > 0, `${shape}/${style}: fallback zone present`);
    assert.ok(layout.zones.every(z => Number.isFinite(z.area) && z.area > 0), `${shape}/${style}: finite positive zone areas`);
    assert.ok(studio.buildPlanDxf(model).endsWith('0\nENDSEC\n0\nEOF\n'), `${shape}/${style}: DXF remains valid`);
  }
}
const invalid = studio.calculateScenario({ ...base, layoutStyle: 'unsupported-layout' });
assert.equal(studio.getPlanLayout(invalid).style, 'courtyard', 'unsupported saved layout degrades to auto by building type');

console.log(`TERRAVEX v68 Floor-plan Intelligence: ${patternAssertions} arrangement assertions + auto-selection + non-rectangular geometry + export checks PASS`);
