'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = process.argv[2] || process.cwd();
const adv = fs.readFileSync(root + '/advanced-workbench.js', 'utf8');
let currentSiteReport = null;
const sandbox = {
  window: {
    addEventListener() {},
    dispatchEvent() {},
    TERRAVEX_SITE_ASSESSMENT: {
      getReportData: () => currentSiteReport,
      renderReportSection: () => currentSiteReport ? '<section>OPTIONAL · LOCATION-BASED SITE ASSESSMENT</section>' : ''
    }
  },
  document: { readyState: 'loading', getElementById: () => null, addEventListener() {} },
  console, Date, Math, Number, String, Array, Object, Set, Map, JSON, URLSearchParams,
  AbortController, setTimeout, clearTimeout, Promise
};
vm.runInNewContext(adv, sandbox, { filename: 'advanced-workbench.js' });
const api = sandbox.window.TERRAVEX_ENGINEERING_STUDIO;
assert.ok(api, 'Engineering Studio API initializes');
const report = {
  schema: 'TERRAVEX-OPTIONAL-SITE-ASSESSMENT-82', status: 'PRELIMINARY_REMOTE_CONTEXT_WITH_OPEN_FIELD_TESTS', generatedAt: '2026-11-30T00:00:00.000Z',
  location: { latitude: 24.1, longitude: 90.2, browserAccuracyM: 18, method: 'One-time browser location' },
  terrain: { status: 'AVAILABLE', centerElevationM: 12.3, approximateSlopePercent: 3.2, sampleReliefM: 1.4 },
  soilContext: { status: 'AVAILABLE', rainfallTotalMm: 88.2, periodStart: '2026-10-25', periodEnd: '2026-11-24', soilMoisture: { depth0to7cmM3m3: 0.2, depth7to28cmM3m3: 0.24, depth28to100cmM3m3: 0.29 } },
  hydrology: { status: 'AVAILABLE', historical: { medianDischargeM3s: 124, peakDischargeM3s: 165 }, forecast: { peakDischargeM3s: 181 } },
  soilEngineeringTests: { status: 'NOT_PERFORMED', missing: ['Borehole logs', 'SPT N-values', 'Laboratory soil tests'] },
  soilGrid: { status: 'PAUSED' },
  surfaceWaterLevel: { status: 'NOT_MEASURED' },
  groundwater: { status: 'NOT_MEASURED' },
  geology: { status: 'NOT_CONNECTED' },
  satelliteScenes: { sentinel1: { status: 'AVAILABLE', sceneCountReturned: 2, latestScene: { acquiredAt: '2026-11-20T00:00:00Z' } }, sentinel2: { status: 'AVAILABLE', sceneCountReturned: 1, latestScene: { acquiredAt: '2026-11-21T00:00:00Z', cloudCoverPercent: 12 } } },
  designGuidance: [{ priority: 'REVIEW', topic: 'Terrain / grading', text: 'Verify site levels before fixing finished-floor levels.' }]
};
api.setSiteAssessmentContext(report);
currentSiteReport = report;
const base = {
  shape: 'rectangle', lengthUnit: 'm', areaUnit: 'm2', dimA: 48, dimB: 36, floors: 8,
  floorHeight: 3.3, coverage: 42, farLimit: '', coverageLimit: '', heightLimit: '',
  glazingRatio: 32, waste: 7, buildingUse: 'residential', projectTitle: 'Site report integration QA',
  layoutStyle: 'auto', latitude: '', longitude: ''
};
const model = api.calculateScenario(base);
const data = api.reportData(model);
assert.equal(data.optionalSiteAssessment.location.latitude, 24.1, 'JSON report contains one-time device location assessment');
assert.equal(data.siteCoordinates.source, 'One-time browser/device geolocation; approximate and not survey-verified', 'report provenance is accurate');
assert.equal(data.siteCoordinates.accuracyM, 18, 'browser location accuracy is retained');
const html = api.buildHtmlReport(model);
for (const term of ['OPTIONAL · LOCATION-BASED SITE ASSESSMENT', '12.3 m', 'NOT PERFORMED', 'NOT MEASURED', 'Borehole logs', 'Terrain / grading', 'does not automatically change plot dimensions']) {
  assert.ok(html.includes(term), 'Engineering Design HTML report includes: ' + term);
}
api.clearSiteAssessmentContext();
currentSiteReport = null;
const cleared = api.reportData(model);
assert.equal(cleared.optionalSiteAssessment, null, 'clear action removes optional assessment from subsequent JSON report');
assert.ok(adv.includes("names.find(n=>n==='terravex-apex-shell-v86-engineering-intelligence')"), 'PWA health check tracks the current shell cache');
assert.ok(adv.includes("'site-assessment-report.js','site-assessment-report.css'"), 'PWA health check requires the new optional assets');
assert.ok(adv.includes("'engineering-project-component-studio.js','engineering-project-component-studio.css','engineering-intelligence-framework.js','engineering-intelligence-framework.css'"), 'PWA health check requires V86 workspace/framework assets');
console.log('PASS: optional site evidence flows into engineering design HTML/JSON reports, accurate device-location provenance is retained, and clear action removes it.');
