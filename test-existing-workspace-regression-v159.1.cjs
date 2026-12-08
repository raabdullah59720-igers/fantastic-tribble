const fs = require('fs');
const path = require('path');
const root = process.env.TVX_ROOT || path.resolve(__dirname, '..', 'fulltest_app');
const baselineRoot = process.env.TVX_BASELINE_ROOT || path.resolve(__dirname, '..', '..', 'terravex_stability_audit', 'baseline', 'fantastic-tribble-main');
const read = p => fs.readFileSync(p, 'utf8');
const ids = html => [...html.matchAll(/\bid\s*=\s*(["'])(.*?)\1/gi)].map(m => m[2]);
const baselineHtml = read(path.join(baselineRoot, 'index.html'));
const patchedHtml = read(path.join(root, 'index.html'));
const a = ids(baselineHtml), b = ids(patchedHtml);
if (a.length !== 2095 || b.length !== a.length || a.some((id, i) => id !== b[i])) {
  throw new Error(`Existing DOM IDs/order changed: baseline=${a.length}, patched=${b.length}`);
}
const sw = read(path.join(root, 'sw.js'));
const shellMatch = sw.match(/REQUIRED_SHELL\s*=\s*\[(.*?)\];/s);
if (!shellMatch) throw new Error('REQUIRED_SHELL not found in service worker');
const shell = [...shellMatch[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]);
const missing = shell.filter(file => !fs.existsSync(path.join(root, file)));
if (missing.length) throw new Error(`Service worker required files missing: ${missing.join(', ')}`);
if (!sw.includes('terravex-apex-shell-v159-1-0-field-execution-detail-stability-pack')) throw new Error('v159.1 cache release name missing');
for (const [file, regex] of [
  ['index.html', /field-execution-detail-engine-v159\.js\?v=159\.1\.0/],
  ['index.html', /field-design-input-bridge-v149\.js\?v=159\.1\.0/],
  ['index.html', /engineering-output-command-center-v143\.js\?v=159\.1\.0/]
]) if (!regex.test(read(path.join(root, file)))) throw new Error(`Cache-busted script reference missing: ${regex}`);
console.log(JSON.stringify({
  regression: 'PASS',
  baseline: 'fantastic-tribble-main (25).zip',
  domIdsPreserved: a.length,
  domIdOrderUnchanged: true,
  serviceWorkerShellFiles: shell.length,
  missingShellFiles: missing.length,
  cacheRelease: 'v159.1.0',
  appScriptCacheBusts: 3
}, null, 2));
