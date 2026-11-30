const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const source = fs.readFileSync(process.argv[2], 'utf8');
const elements = new Map();
function element(id) {
  if (!elements.has(id)) elements.set(id, {
    id, checked: false, disabled: false, value: '', textContent: '', innerHTML: '', className: '',
    listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; },
    removeEventListener() {}, click() { this.listeners.click?.({ target: this }); }
  });
  return elements.get(id);
}
const mockToday = new Date();
const calls = [];
const mockFetch = async (url, options = {}) => {
  calls.push({ url: String(url), options });
  if (String(url).includes('/v1/elevation?')) {
    return { ok: true, status: 200, json: async () => ({ elevation: [11, 11, 12, 10, 11, 13, 10, 10, 11] }) };
  }
  if (String(url).includes('/v1/archive?')) {
    return { ok: true, status: 200, json: async () => ({
      hourly: {
        time: Array.from({ length: 48 }, (_, i) => '2026-11-' + String((i % 28) + 1).padStart(2, '0') + 'T00:00'),
        precipitation: Array.from({ length: 48 }, (_, i) => i % 3 === 0 ? 1.5 : 0.2),
        soil_moisture_0_to_7cm: Array(48).fill(0.18),
        soil_moisture_7_to_28cm: Array(48).fill(0.22),
        soil_moisture_28_to_100cm: Array(48).fill(0.27)
      }
    }) };
  }
  if (String(url).includes('/v1/flood?')) {
    const dates = [];
    const values = [];
    for (let i = -29; i <= 7; i++) {
      const d = new Date(mockToday);
      d.setUTCDate(d.getUTCDate() + i);
      dates.push(d.toISOString().slice(0, 10));
      values.push(120 + (i > 0 ? i * 12 : Math.abs(i) * 0.4));
    }
    return { ok: true, status: 200, json: async () => ({
      latitude: 24.0, longitude: 90.0, daily: { time: dates, river_discharge: values }
    }) };
  }
  if (String(url).includes('/v1/search')) {
    const body = JSON.parse(options.body || '{}');
    const collection = body.collections?.[0] || 'sentinel-2-l2a';
    return { ok: true, status: 200, json: async () => ({ features: [{
      id: 'MOCK-' + collection,
      properties: { datetime: new Date().toISOString(), 'eo:cloud_cover': 12, platform: 'sentinel-test', instruments: ['mock'] }
    }] }) };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};
const window = {
  isSecureContext: true,
  TERRAVEX_CIVIL_ENGINEERING: {
    setSiteContextCalls: 0,
    setSiteContext(site, remote) { this.setSiteContextCalls++; this.site = site; this.remote = remote; }
  },
  TERRAVEX_ENGINEERING_STUDIO: {
    setSiteAssessmentContext(report) { this.siteAssessment = report; },
    clearSiteAssessmentContext() { this.siteAssessment = null; }
  }
};
const navigator = {
  geolocation: {
    calls: 0,
    getCurrentPosition(success) {
      this.calls++;
      success({ coords: { latitude: 24.1, longitude: 90.2, accuracy: 18, altitude: null }, timestamp: Date.now() });
    }
  }
};
const document = {
  readyState: 'complete',
  getElementById: element,
  createElement: () => ({ style: {}, click() {}, remove() {} }),
  body: { appendChild() {} },
  addEventListener() {}
};
const context = {
  window, navigator, document, fetch: mockFetch, URL, URLSearchParams, Blob,
  AbortController, Date, Math, Number, String, Object, Array, Promise, JSON,
  setTimeout, clearTimeout, console
};
vm.runInNewContext(source, context, { filename: 'site-assessment-report.js' });
(async () => {
  const api = window.TERRAVEX_SITE_ASSESSMENT;
  assert(api && api.version === '82.0.0', 'public assessment API should be installed');
  await api.run();
  assert.strictEqual(navigator.geolocation.calls, 0, 'disabled option must not request location');
  assert.strictEqual(calls.length, 0, 'disabled option must not call any public source');
  element('tvxSaEnable').checked = true;
  element('tvxSiteLat').value = '23.8103';
  element('tvxSiteLon').value = '90.4125';
  await api.run();
  assert.strictEqual(element('tvxSiteLat').value, '23.8103', 'optional geolocation must not overwrite existing manual site latitude');
  assert.strictEqual(element('tvxSiteLon').value, '90.4125', 'optional geolocation must not overwrite existing manual site longitude');
  const report = api.getReportData();
  assert.strictEqual(navigator.geolocation.calls, 1, 'enabled run should request one location fix');
  assert.strictEqual(calls.length, 5, 'five public source calls should run');
  assert.strictEqual(report.soilEngineeringTests.status, 'NOT_PERFORMED');
  assert.strictEqual(report.surfaceWaterLevel.status, 'NOT_MEASURED');
  assert.strictEqual(report.groundwater.status, 'NOT_MEASURED');
  assert.strictEqual(report.terrain.status, 'AVAILABLE');
  assert.strictEqual(report.soilContext.status, 'AVAILABLE');
  assert.strictEqual(report.hydrology.status, 'AVAILABLE');
  assert.strictEqual(report.satelliteScenes.sentinel1.status, 'AVAILABLE');
  assert.strictEqual(report.satelliteScenes.sentinel2.status, 'AVAILABLE');
  assert(report.designGuidance.length >= 5, 'design review notes should be generated');
  const html = api.renderReportSection();
  assert(html.includes('OPTIONAL · LOCATION-BASED SITE ASSESSMENT'));
  assert(html.includes('NOT MEASURED'));
  assert(html.includes('Borehole logs and stratigraphy'));
  assert.strictEqual(window.TERRAVEX_CIVIL_ENGINEERING.setSiteContextCalls, 0, 'optional location must not overwrite the existing Civil Engineering site context');
  assert(window.TERRAVEX_ENGINEERING_STUDIO.siteAssessment, 'assessment should be linked to existing design-report state');
  assert.strictEqual(api.getStatus().hasReport, true);
  api.clear();
  assert.strictEqual(window.TERRAVEX_ENGINEERING_STUDIO.siteAssessment, null, 'clearing optional data should remove it from the design report state');
  const depthSource = fs.readFileSync(require('node:path').join(require('node:path').dirname(process.argv[2]), 'engineering-depth-system.js'), 'utf8');
  assert.match(depthSource, /const optionalSiteAssessment=window\.TERRAVEX_SITE_ASSESSMENT/);
  assert.match(depthSource, /renderReportSection\?\.\(\)/);
  assert.strictEqual(api.getStatus().hasReport, false);
  console.log('PASS: opt-in gate, one-shot location request, five source adapters, report categories, missing-test disclosure, design guidance, civil/design report integration, existing-coordinate preservation and clear/rollback.');
})().catch(error => { console.error(error); process.exitCode = 1; });
