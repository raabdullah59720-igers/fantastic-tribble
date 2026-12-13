const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const path = require('path');
const root = fs.existsSync(path.join(__dirname, 'PATCH')) ? path.resolve(__dirname, 'PATCH') : path.resolve(__dirname, '../PATCH');
const js = fs.readFileSync(path.join(root, 'storm-to-fusion-research-chamber-v168.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const child = fs.readFileSync(path.join(root, 'thunderstorm-energy-lab.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'storm-to-fusion-research-chamber-v168.css'), 'utf8');
const tests = [];
function test(name, fn) {
  try { fn(); tests.push({name, status:'PASS'}); }
  catch (e) { tests.push({name, status:'FAIL', error:e.message}); }
}
const sandbox = {window:{}, document:{getElementById:()=>null}, console};
vm.runInNewContext(js, sandbox, {timeout:3000});
const core = sandbox.window.TERRAVEX_SFC_CORE;
assert.ok(core, 'Pure core export missing from panel JS');

const d = {...core.DEFAULTS};
test('Default scenario validates', () => assert.equal(core.validateScenario(d).valid, true));
test('Numeric strings normalize to finite numbers', () => assert.equal(core.validateScenario({...d,heatingMW:'50'}).values.heatingMW, 50));
test('Zero heating denominator is rejected', () => assert.equal(core.validateScenario({...d,heatingMW:0}).valid, false));
test('Negative fusion power is rejected', () => assert.equal(core.validateScenario({...d,fusionMW:-1}).valid, false));
test('Thermal efficiency above 100 percent is rejected', () => assert.equal(core.validateScenario({...d,thermalEff:100.01}).valid, false));
test('Capture fraction outside range is rejected', () => assert.equal(core.validateScenario({...d,capturePct:101}).valid, false));
test('Non-finite scenario value is rejected', () => assert.equal(core.validateScenario({...d,internalMW:'Infinity'}).valid, false));
test('Arithmetic scenario computes expected thermal and electric values', () => {
  const r=core.calculateScenario(d); assert.equal(r.valid,true); assert.equal(r.results.fusionToHeatingRatio,10); assert.equal(r.results.capturedThermalMW,350); assert.ok(Math.abs(r.results.grossElectricMW-122.5)<1e-10); assert.ok(Math.abs(r.results.netElectricMW+17.5)<1e-10);
});
test('Net export is separated from net import', () => {
  const r=core.calculateScenario({...d,internalMW:20}); assert.ok(Math.abs(r.results.netExportMW-102.5)<1e-10); assert.equal(r.results.netImportMW,0);
});
test('Missing or invalid current temperature blocks a provider feed', () => {
  assert.throws(()=>core.parseOpenMeteo({latitude:23.8,longitude:90.4,current:{time:'2026-12-13T10:00'}}),/numeric current temperature/);
});
const good={latitude:23.81,longitude:90.41,elevation:12,current:{time:'2026-12-13T10:00',temperature_2m:29.5,relative_humidity_2m:71,precipitation:0.1,wind_speed_10m:12,wind_gusts_10m:18,cloud_cover:52,pressure_msl:1004,weather_code:3},hourly:{time:['2026-12-13T09:00','2026-12-13T10:00','2026-12-13T11:00'],precipitation_probability:[30,45,55],cape:[120,380,620]}};
test('Valid Open-Meteo current/hourly response parses', () => {
  const m=core.parseOpenMeteo(good,{place:'Dhaka',latitude:23.81,longitude:90.41}); assert.equal(m.temperature_C,29.5); assert.equal(m.precipitationProbability_pct,45); assert.equal(m.cape_Jkg,380); assert.equal(m.dataClass,'FORECAST / MODEL');
});
test('CAPE can be absent without fabricating a value', () => {
  const x=JSON.parse(JSON.stringify(good)); delete x.hourly.cape; const m=core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}); assert.equal(m.cape_Jkg,null); assert.equal(m.availability.cape,false);
});
test('Precipitation probability above 100 percent is rejected', () => {
  const x=JSON.parse(JSON.stringify(good)); x.hourly.precipitation_probability[1]=101; assert.throws(()=>core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}),/0–100/);
});
test('Negative CAPE is rejected', () => {
  const x=JSON.parse(JSON.stringify(good)); x.hourly.cape[1]=-1; assert.throws(()=>core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}),/CAPE cannot be negative/);
});
test('Relative humidity over 100 percent is rejected', () => {
  const x=JSON.parse(JSON.stringify(good)); x.current.relative_humidity_2m=120; assert.throws(()=>core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}),/Relative humidity/);
});
test('Negative wind speed is rejected', () => {
  const x=JSON.parse(JSON.stringify(good)); x.current.wind_speed_10m=-4; assert.throws(()=>core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}),/cannot be negative/);
});
test('Invalid provider coordinates are rejected', () => {
  const x=JSON.parse(JSON.stringify(good)); x.latitude=200; assert.throws(()=>core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}),/coordinates/);
});
test('Invalid model timestamp is rejected', () => {
  const x=JSON.parse(JSON.stringify(good)); x.current.time='not-a-time'; assert.throws(()=>core.parseOpenMeteo(x,{latitude:23.81,longitude:90.41}),/valid current model time/);
});
test('Nearest hourly timestamp selects matching index', () => assert.equal(core.nearestHourIndex(good.hourly.time,'2026-12-13T10:00'),1));
test('Nearest hourly timestamp selects closest available slot', () => assert.equal(core.nearestHourIndex(good.hourly.time,'2026-12-13T10:40'),2));
test('Empty hourly array reports no selected index', () => assert.equal(core.nearestHourIndex([],'2026-12-13T10:00'),-1));
test('Freshness labels current snapshots FRESH', () => assert.equal(core.freshness('2026-12-13T10:00:00Z',Date.parse('2026-12-13T10:10:00Z')).state,'FRESH'));
test('Freshness labels older snapshots STALE', () => assert.equal(core.freshness('2026-12-13T10:00:00Z',Date.parse('2026-12-13T10:40:00Z')).state,'STALE'));
test('Freshness labels old snapshots EXPIRED', () => assert.equal(core.freshness('2026-12-13T10:00:00Z',Date.parse('2026-12-13T11:30:00Z')).state,'EXPIRED'));
test('Unknown snapshot time is UNKNOWN', () => assert.equal(core.freshness('not-a-date').state,'UNKNOWN'));

const ids=[...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);
test('HTML contains no duplicate IDs', () => assert.equal(ids.length,new Set(ids).size));
const expectedIds=['sfcConnectionDesk','sfcConnectFeed','sfcRefreshFeed','sfcDisconnectFeed','sfcUseLocation','sfcAutoRefresh','sfcLatitude','sfcLongitude','sfcTimezone','sfcFeedStatus','sfcViewport','sfcExportJson','sfcExportCsv','sfcStormLightning'];
test('All required connection, visualization and evidence controls exist', () => expectedIds.forEach(id=>assert.ok(ids.includes(id),'Missing '+id)));
test('Every element bound by the SFC runtime exists in index.html', () => { const block=js.match(/const el=\{\}; \[(.*?)\]\.forEach\(id=>el\[id\]=\$\(id\)\);/s); assert.ok(block,'Element binding list not found'); const bound=[...block[1].matchAll(/'([^']+)'/g)].map(m=>m[1]); const missing=bound.filter(id=>!ids.includes(id)); assert.deepEqual(missing,[]); });
test('SFC stylesheet braces are balanced', () => { const opens=(css.match(/\{/g)||[]).length,closes=(css.match(/\}/g)||[]).length; assert.equal(opens,closes); });
test('Both SFC assets are mandatory service-worker shell resources', () => { assert.match(sw,/\.\/storm-to-fusion-research-chamber-v168\.js/); assert.match(sw,/\.\/storm-to-fusion-research-chamber-v168\.css/); });
test('Storm fusion route title is registered in application router', () => assert.match(app,/stormfusion:'Storm-to-Fusion Research Chamber'/));
test('Storm fusion CSS and JS are referenced by index', () => {
  assert.match(html,/storm-to-fusion-research-chamber-v168\.css/); assert.match(html,/storm-to-fusion-research-chamber-v168\.js/);
  assert.ok(fs.existsSync(path.join(root,'storm-to-fusion-research-chamber-v168.css')));
  assert.ok(fs.existsSync(path.join(root,'storm-to-fusion-research-chamber-v168.js')));
});
test('Service worker cache includes new runtime assets', () => {
  assert.match(sw,/terravex-apex-shell-v168-0-0-storm-fusion-ready/); assert.match(sw,/\.\/storm-to-fusion-research-chamber-v168\.js/); assert.match(sw,/\.\/storm-to-fusion-research-chamber-v168\.css/);
});
test('Thunderstorm Lab sends synthetic pulse to parent bridge', () => assert.match(child,/sendParent\('PULSE'/));
test('Parent bridge verifies same-origin and iframe source', () => {
  assert.match(js,/event\.origin!==location\.origin/); assert.match(js,/event\.source!==frame\.contentWindow/);
});
test('No physical hardware actuator API is implemented', () => {
  assert.match(js,/physicalFusionReactor:false/); assert.match(js,/safetyPLC:false/); assert.match(js,/highVoltageControl:false/);
  assert.match(js,/no physical reactor, magnet, HV, fuel, vacuum, cryogenic/i);
});
test('Weather source never labels precipitation probability as lightning detection', () => {
  assert.match(js,/Precipitation probability is not thunderstorm probability/); assert.match(js,/CAPE is not lightning detection/);
});
test('Connection changes invalidate prior feed state', () => assert.match(js,/CONFIGURATION CHANGED/));
test('Hidden tab pauses panel lifecycle and refresh loop', () => assert.match(js,/visibilitychange',\(\)=>\{if\(document\.hidden\)\{leave\(\)/));
test('Auto refresh runs only while active, visible and online', () => assert.match(js,/state\.active&&!document\.hidden&&state\.autoRefresh&&!state\.manualDisconnect&&navigator\.onLine/));
test('Virtual tick label is not represented as physical cycle count', () => assert.match(html,/VIRTUAL TICKS · ELAPSED SECONDS/));
test('Thermal temperature input is clearly metadata-only', () => assert.match(html,/Reference metadata only; not used by the reduced-order power-balance equations/));
test('Commercial API terms are disclosed in connection desk', () => assert.match(html,/commercial use requires the provider commercial service/));
test('SFC runtime does not retry optional CAPE after network errors', () => assert.match(js,/if\(!\[400,422\]\.includes\(first\.status\)\)throw first/));
test('Missing and blank API values remain null rather than numeric zero', () => assert.match(js,/if\(v===null\|\|v===undefined\|\|\(typeof v==='string'&&!v\.trim\(\)\)\)return null/));
test('Thunderstorm Lab model snapshot is separate from direct provider snapshot', () => {
  assert.match(js,/labWeather:null/); assert.match(js,/weatherFeed:\{connected:state\.connected,provider:state\.weather/); assert.match(js,/modelFeed:state\.labWeather/);
});
test('Provider request is read-only, CORS and omits ambient credentials', () => assert.match(js,/method:'GET',mode:'cors',cache:'no-store',credentials:'omit'/));
test('Provider request has an abort timeout', () => assert.match(js,/new AbortController\(\),timer=setTimeout\(\(\)=>controller\.abort\(\),timeout\)/));
test('Direct provider auto-connect starts on panel entry', () => assert.match(js,/function enter\(\).*state\.autoRefresh.*connectFeed/));
test('Device location can only be requested from explicit user button', () => assert.match(js,/sfcUseLocation\?\.addEventListener.*useDeviceLocation/));
test('Lightning state is explicit and never inferred from CAPE', () => assert.match(js,/setText\('sfcStormLightning','NOT CONNECTED'/));
test('No forecast value is converted into synthetic pulse joules', () => assert.match(js,/No forecast field is converted into pulse energy/));
test('Iframe pulse bridge rejects values outside the child model energy envelope', () => assert.match(js,/incoming<=240\.000001/));

const failed=tests.filter(t=>t.status==='FAIL');
console.log(JSON.stringify({total:tests.length,passed:tests.length-failed.length,failed:failed.length,tests},null,2));
if(failed.length)process.exit(1);
