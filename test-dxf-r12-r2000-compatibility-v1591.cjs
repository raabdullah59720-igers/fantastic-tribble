'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const engine = require(path.join(root, 'field-execution-detail-engine-v159.js'));
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

// Legacy R12 fixture remains accepted.
const legacy = read('00-FIELD-ENGINEERING-CONSTRUCTION-SHEETS-R12-MM.dxf');
const legacyAudit = engine.validateDxf(legacy);
assert.equal(legacyAudit.acadver, 'AC1009');
assert.equal(legacyAudit.units, 'mm');

// A small, valid AC1015/R2000 drawing must pass the same gate.
const modern = [
  '0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','4','0','ENDSEC',
  '0','SECTION','2','ENTITIES','0','LINE','8','QA','10','0','20','0','30','0','11','100','21','100','31','0','0','ENDSEC','0','EOF',''
].join('\n');
const modernAudit = engine.validateDxf(modern);
assert.equal(modernAudit.acadver, 'AC1015');
assert.equal(modernAudit.units, 'mm');
assert.equal(modernAudit.unitsCode, 4);

// Unit metadata insertion must work for both supported format headers.
const modernNoUnits = modern.replace(/9\n\$INSUNITS\n70\n4\n/, '');
assert.notEqual(modernNoUnits, modern, 'fixture must contain explicit $INSUNITS');
const normalizedModern = engine.withExpectedDxfUnits(modernNoUnits, 'mm');
assert.equal(engine.validateDxf(normalizedModern).acadver, 'AC1015');
assert.equal(engine.validateDxf(normalizedModern).unitsCode, 4);

// Contradictory source-unit metadata remains rejected.
assert.throws(() => engine.withExpectedDxfUnits(modern, 'm'), /units conflict/i);

console.log(JSON.stringify({
  status: 'PASS',
  checks: [
    'AC1009/R12 legacy DXF validation preserved',
    'AC1015/R2000 modern DXF accepted by field-package gate',
    'millimetre metadata insertion works for R2000',
    'conflicting declared units are rejected'
  ],
  legacy: { acadver: legacyAudit.acadver, units: legacyAudit.units },
  modern: { acadver: modernAudit.acadver, units: modernAudit.units }
}, null, 2));
