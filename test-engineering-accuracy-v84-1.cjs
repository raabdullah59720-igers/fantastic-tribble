'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const worker = require(path.join(__dirname, 'fixtures/engineering-solver-worker.js'));
const root = path.resolve(__dirname, '../REPLACE_IN_PROJECT_ROOT');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const advanced = fs.readFileSync(path.join(root, 'advanced-workbench.js'), 'utf8');
const moduleText = fs.readFileSync(path.join(root, 'engineering-accuracy-verification.js'), 'utf8');
let count = 0;
function check(label, fn) { fn(); count += 1; console.log(`PASS ${count}: ${label}`); }
function near(a, b, tol = 1e-7) { return Number.isFinite(Number(a)) && Math.abs(Number(a) - b) <= Math.max(1e-9, Math.abs(b) * tol); }

const tests = [
  ['section-properties', {shape:'rectangle',widthM:.3,depthM:.5}, {areaM2:.15,IxM4:.003125,IyM4:.001125,SxM3:.0125,SyM3:.0075,rxM:.1443375673,ryM:.08660254038}],
  ['beam-uniform-load', {support:'simply-supported',spanM:6,uniformLoadKNPerM:10,elasticModulusGPa:25,I_m4:.003125,S_m3:.0125}, {reactionEachKN:30,maxAbsoluteShearKN:30,maxSaggingOrFixedMomentKNm:45,maxDeflectionM:.00216,maxDeflectionMM:2.16,elasticExtremeFiberStressMPa:3.6}],
  ['beam-uniform-load', {support:'cantilever',spanM:6,uniformLoadKNPerM:10,elasticModulusGPa:25,I_m4:.003125,S_m3:.0125}, {fixedEndReactionKN:60,maxAbsoluteShearKN:60,maxSaggingOrFixedMomentKNm:180,maxDeflectionM:.020736,maxDeflectionMM:20.736,elasticExtremeFiberStressMPa:14.4}],
  ['hydraulic-pipe', {flowM3PerS:.01,diameterM:.1,lengthM:100,absoluteRoughnessM:.000045,kinematicViscosityM2PerS:.000001,minorLossK:2,densityKgPerM3:998.2,elevationRiseM:0}, {velocityMPerS:1.2732395447351625,reynoldsNumber:127323.95447351628,darcyFrictionFactor:.019501922294520514,totalFrictionHeadLossM:1.7772431706781744,frictionPressureDropKPa:17.3974298965996}],
  ['thermal-wall', {layers:[{thicknessM:.2,conductivityWPerMK:.8},{thicknessM:.05,conductivityWPerMK:.04}],insideSurfaceResistanceM2KPerW:.13,outsideSurfaceResistanceM2KPerW:.04,insideTemperatureC:24,outsideTemperatureC:35}, {totalResistanceM2KPerW:1.67,UValueWPerM2K:.5988023952095809,heatFluxWPerM2:-6.58682634730539}],
  ['rebar-takeoff', {bars:[{mark:'B1',diameterMM:16,count:4,cutLengthM:6,approvedSchedule:true}]}, {totalBarLengthM:24,totalTheoreticalMassKG:37.925925925925924}]
];

check('V84 module declares a separate additive API without replacing existing solver APIs', () => {
  assert.match(moduleText, /window\.TERRAVEX_ENGINEERING_ACCURACY\s*=/);
  assert.match(moduleText, /read-only verification module/i);
  assert.doesNotMatch(moduleText, /window\.TERRAVEX_ENGINEERING_STUDIO\s*=/);
  assert.doesNotMatch(moduleText, /window\.TERRAVEX_MANSION_STUDIO\s*=/);
});
check('V84.1 verification UI uses a fixed modal portal and does not insert a block into Engineering document flow', () => {
  assert.ok(html.includes('id="engReportMonitor"'));
  assert.ok(moduleText.includes("document.body.insertAdjacentHTML('beforeend', html)"));
  assert.ok(moduleText.includes('id="tvxEngineeringAccuracyLauncherV84"'));
  assert.ok(moduleText.includes('id="tvxEngineeringAccuracyModalV84"'));
  assert.ok(moduleText.includes('position:fixed'));
  assert.ok(!moduleText.includes("report.insertAdjacentHTML('afterend', html)"));
  assert.ok(!moduleText.includes("$('page-engineering')?.insertAdjacentHTML('beforeend', html)"));
});
check('V84 script is loaded after all original application scripts', () => {
  assert.match(html, /engineering-accuracy-verification\.js\?v=84/);
  assert.ok(html.indexOf('engineering-accuracy-verification.js?v=84.1') > html.indexOf('tvx-v83-live3d-monitor-mount'));
});
check('V84 panel heading is correctly associated with its accessible section label', () => {
  assert.ok(moduleText.includes('aria-labelledby=\"tvxV84Title\"'));
  assert.ok(moduleText.includes('<h3 id=\"tvxV84Title\">ENGINEERING ACCURACY & VERIFICATION</h3>'));
});
check('V83 native live 3D monitor bootstrap remains intact', () => {
  assert.ok(html.includes('tvx-v83-live3d-monitor-mount'));
  assert.ok(html.includes('tvxDesignViewerDockSlot'));
  assert.ok(html.includes('native-webgl-v83-integrated'));
  assert.ok(html.includes('engThreeModelStage'));
  assert.ok(advanced.includes('tvx-v83-live3d-monitor-mount') || advanced.includes('TERRAVEX V83 Engineering'));
});
check('V82 optional site assessment remains in app and cache', () => {
  assert.ok(html.includes('site-assessment-report.js?v=82'));
  assert.ok(html.includes('site-assessment-report.css?v=82'));
  assert.ok(sw.includes('./site-assessment-report.js'));
  assert.ok(sw.includes('./site-assessment-report.css'));
});
check('Service Worker uses new V84 cache namespace and caches the accuracy module', () => {
  assert.ok(sw.includes("terravex-apex-shell-v84-1-engineering-accuracy-no-shift"));
  assert.ok(sw.includes('./engineering-accuracy-verification.js'));
  assert.ok(sw.includes('./engineering-solver-worker.js'));
  assert.ok(advanced.includes('terravex-apex-shell-v84-1-engineering-accuracy-no-shift'));
  assert.equal((advanced.match(/engineering-accuracy-verification\.js/g)||[]).length, 2);
  assert.ok(!advanced.includes('terravex-apex-shell-v83-live3d-site'));
  assert.ok(advanced.includes('expected v84.1 shell cache'));
});
check('Worker adapter only requests current supported local kernels', () => {
  for (const k of ['section-properties','beam-uniform-load','hydraulic-pipe','thermal-wall','rebar-takeoff']) assert.ok(moduleText.includes(`id:'${k}'`));
  assert.ok(moduleText.includes("new Worker(new URL('./engineering-solver-worker.js'"));
});
check('Benchmark runner uses a separate Worker and does not append jobs to solver-core history', () => {
  assert.ok(moduleText.includes('TERRAVEX-v84-numerical-benchmarks'));
  assert.ok(!moduleText.includes('TERRAVEX_ENGINEERING_SOLVER_CORE.runKernel'));
});
check('Existing 2D frame limitations are clearly disclosed; no claim of 3D FEM', () => {
  assert.ok(moduleText.includes('representative 2D plane frame'));
  assert.ok(moduleText.includes('not a full 3D FEM building model'));
  assert.ok(moduleText.includes('1–8 storeys'));
});
check('Site assessment does not infer SPT/CPT or groundwater from remote data', () => {
  assert.ok(moduleText.includes('SPT/CPT'));
  assert.ok(moduleText.includes('Groundwater depth'));
  assert.ok(moduleText.includes('measured surface-water stage'));
});
check('Input changes mark the verification results stale', () => {
  assert.ok(moduleText.includes("root?.addEventListener('input', markStale, true)"));
  assert.ok(moduleText.includes("root?.addEventListener('change', markStale, true)"));
});
check('JSON and HTML verification annex exports are available', () => {
  assert.ok(moduleText.includes('TERRAVEX-ENGINEERING-ACCURACY-V84.'));
  assert.ok(moduleText.includes("format === 'html'"));
});

for (const [engine, input, expected] of tests) {
  const out = worker.run(engine, input);
  for (const [field, ref] of Object.entries(expected)) {
    check(`${engine} known-answer benchmark ${field}`, () => assert.ok(near(out.result[field], ref), `actual=${out.result[field]} ref=${ref}`));
  }
}
check('negative validation rejects hollow dimensions where inner width exceeds outer', () => {
  assert.throws(() => worker.run('section-properties', {shape:'hollow-rectangle',outerWidthM:.3,outerDepthM:.5,innerWidthM:.31,innerDepthM:.4}), /Inner hollow dimensions/);
});
check('negative validation rejects transitional pipe Reynolds regime', () => {
  assert.throws(() => worker.run('hydraulic-pipe', {flowM3PerS:.00023561944901923448,diameterM:.1,lengthM:10,kinematicViscosityM2PerS:.000001}), /transitional Reynolds-number range/);
});
check('negative validation rejects missing beam stiffness inputs', () => {
  assert.throws(() => worker.run('beam-uniform-load', {support:'simply-supported',spanM:6,uniformLoadKNPerM:10}), /elasticModulusGPa|I_m4/);
});

console.log(`\nTERRAVEX V84 ACCURACY UPGRADE QA: ${count}/${count} PASS`);
