'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const repo = path.resolve(process.argv[2] || '.');
const manifestPath = path.join(__dirname, '..', 'PATCH-MANIFEST-v187.1.0.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const failures = [];
const results = [];
for (const name of ['index.html', 'sw.js']) {
  const target = path.join(repo, name);
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    failures.push(`${name}: missing from selected repository root`);
    continue;
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex');
  const accepted = manifest.compatibleInputHashes?.[name] || [];
  const match = accepted.find(x => x.sha256 === hash);
  results.push({ file: name, sha256: hash, state: match?.release || 'UNRECOGNIZED' });
  if (!match) failures.push(`${name}: hash not recognized; merge/inspect instead of replacing`);
}
if (failures.length) {
  console.error('TARGET REPOSITORY PREFLIGHT: MERGE REQUIRED');
  for (const x of results) console.log(`${x.file}: ${x.state} (${x.sha256})`);
  for (const x of failures) console.error(' - ' + x);
  process.exit(2);
}
console.log('TARGET REPOSITORY PREFLIGHT: PASS');
for (const x of results) console.log(`${x.file}: ${x.state}`);
console.log('Direct root overlay is compatible with the two known source states.');
