'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const manifestPath = path.join(root, 'PATCH-MANIFEST-v187.1.0.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (manifest.release !== '187.1.0' || manifest.packageType !== 'GITHUB_REPOSITORY_ROOT_OVERLAY') throw new Error('Unexpected package manifest/release.');
if (fs.existsSync(path.join(root, 'PATCH'))) throw new Error('Nested PATCH/ folder is not allowed in a root overlay.');
if (manifest.operations.delete !== 0 || manifest.runtimeFiles.length !== 3) throw new Error('Unexpected patch operation count.');
const errors = [];
for (const file of manifest.runtimeFiles) {
  if (path.basename(file.path) !== file.path || file.path.includes('/') || file.path.includes('\\')) errors.push(file.path + ': not at repository root');
  const full = path.join(root, file.path);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) { errors.push(file.path + ': missing'); continue; }
  const bytes = fs.readFileSync(full);
  if (bytes.length !== file.bytes) errors.push(file.path + ': byte count mismatch');
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== file.sha256) errors.push(file.path + ': SHA-256 mismatch');
  if (bytes.length > 25 * 1024 * 1024) errors.push(file.path + ': exceeds conservative GitHub web-upload size guard');
}
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptTag = '<script src="design-intelligence-field-cad-export-v187.js?v=187.1.0" defer></script>';
if ((index.match(/design-intelligence-field-cad-export-v187\.js\?v=187\.1\.0/g) || []).length !== 1) errors.push('index.html: exporter script must be referenced exactly once');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
if (!sw.includes(manifest.serviceWorkerCache)) errors.push('sw.js: expected cache version not found');
if (!sw.includes('"./design-intelligence-field-cad-export-v187.js"')) errors.push('sw.js: new exporter missing from REQUIRED_SHELL');
const js = fs.readFileSync(path.join(root, 'design-intelligence-field-cad-export-v187.js'), 'utf8');
if (!js.includes("const VERSION = '187.1.0';")) errors.push('Exporter runtime version does not match manifest');
if (errors.length) { console.error('UPLOAD PREFLIGHT: FAIL'); for (const e of errors) console.error(' - ' + e); process.exit(1); }
console.log('UPLOAD PREFLIGHT: PASS');
console.log('Release: ' + manifest.release);
console.log('Runtime files: ' + manifest.runtimeFiles.length + ' (ADD 1 / REPLACE 2 / DELETE 0)');
console.log('Root layout: PASS · nested PATCH folder: absent');
console.log('SHA-256 checks: PASS');
console.log('GitHub root overlay structure: PASS');
