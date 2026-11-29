'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const sourcePath = path.join(__dirname, 'reinforcement-detail-studio.js');
const sandbox = {
  document: { readyState: 'loading', addEventListener() {}, getElementById() { return null; } },
  window: { addEventListener() {}, dispatchEvent() {} },
  console,
  Math, Number, String, Array, Object, JSON, Date, RegExp, Set, Map,
  CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init?.detail; }
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(sourcePath, 'utf8'), sandbox, { filename: sourcePath });
const api = sandbox.window.TERRAVEX_REINFORCEMENT_STUDIO;
if (!api || api.release !== 'v69.2-auto-manual-reinforcement-workflow') throw new Error('v69.2 API did not initialize');
let checks = 0;
function assert(condition, message) { checks++; if (!condition) throw new Error('FAIL: ' + message); }
function eq(actual, expected, message) { assert(actual === expected, message + ` (expected ${expected}, got ${actual})`); }
const design = { id: 'TEST-BUILDING-01', name: 'Test Residential Building', category: 'Residential', group: 'Building' };

// Beam: source dimensions must be converted from m to mm and tagged as proxies.
let draft = api.deriveAutoDraft({
  memberType: 'beam', design,
  engineeringModel: { projectTitle: 'Test Building', floors: 6, dimA: 24, dimB: 18, floorHeight: 3.1, footprint: 432, gfa: 2592 },
  civilAnalysis: { classification: 'PRELIMINARY TAKE-OFF / LOAD SCREENING ONLY', loads: { floors: 6, gridX: 5.5, gridY: 6, totalServiceKN: 10000, totalUltimateKN: 15000, serviceInteriorColumnKN: 800, tributaryAreaM2: 33 } },
  companionInputs: { gridX: 5.5, gridY: 6, beamWidthM: 0.3, beamDepthM: 0.55 },
  currentValues: { memberType: 'beam', memberMark: 'B-01', coverMm: 40, mainDiaMm: 20, mainCount: 4, mainCutLengthMm: 5500, secondaryCount: 0, tieDiaMm: 10, tieSpacingMm: 150, tieCutLengthMm: 1400, tieLegs: 2 }
});
eq(draft.values.lengthMm, 5500, 'Beam span imported from conceptual grid X');
eq(draft.values.widthMm, 300, 'Beam width imported in mm');
eq(draft.values.depthMm, 550, 'Beam depth imported in mm');
eq(draft.values.memberMark, 'B-AUTO-01', 'Default beam mark generated for selected design');
assert(draft.ready, 'Beam draft ready only when member-specific reinforcement values are already supplied');
assert(draft.provenance.every(x => x.sourceClass === 'CONCEPTUAL_OR_USER_ENTERED_NOT_SURVEY_VERIFIED'), 'All imported geometry values carry provisional provenance');
assert(draft.engineeringSummary.floors === 6, 'Section 01 project summary retained');
assert(draft.limitations.some(x => x.includes('not a 3D frame')), 'Limitations retain analysis boundary');

// Column: height proxy and section dimensions are mapped, no rebar schedule is invented.
draft = api.deriveAutoDraft({ memberType: 'column', design, engineeringModel: { floors: 6 }, civilAnalysis: { loads: { gridX: 5, gridY: 6 } }, companionInputs: { columnStoreyHeightM: 3.2, columnWidthM: 0.45, columnDepthM: 0.5 }, currentValues: { memberType: 'column', coverMm: 40, mainDiaMm: 20, mainCount: 8, mainCutLengthMm: 3200, tieDiaMm: 10, tieSpacingMm: 100, tieCutLengthMm: 1600, tieLegs: 2 } });
eq(draft.values.lengthMm, 3200, 'Column storey-height input converted to mm');
eq(draft.values.widthMm, 450, 'Column width converted to mm');
eq(draft.values.depthMm, 500, 'Column depth converted to mm');
assert(draft.ready, 'Column draft ready with approved member reinforcement inputs');

// Slab: dimensions are grid-based only; orthogonal reinforcement is required and never synthesized.
draft = api.deriveAutoDraft({ memberType: 'slab', design, civilAnalysis: { loads: { gridX: 6, gridY: 4.5 } }, companionInputs: { gridX: 6, gridY: 4.5, slabThicknessM: 0.16 }, currentValues: { memberType: 'slab', coverMm: 25, mainDiaMm: 12, mainSpacingMm: 150, mainCutLengthMm: 6000, secondaryDiaMm: null, secondarySpacingMm: null, secondaryCutLengthMm: null } });
eq(draft.values.lengthMm, 6000, 'Slab X grid dimension imported');
eq(draft.values.widthMm, 4500, 'Slab Y grid dimension imported');
eq(draft.values.depthMm, 160, 'Slab thickness imported');
assert(!draft.ready, 'Slab draft blocked without the second-direction reinforcement design');
assert(draft.missingMemberInputs.some(x => x.includes('secondary / orthogonal')), 'Missing orthogonal slab bars identified');

// Footing: foundation geometry is imported but no geotechnical or rebar assumptions are created.
draft = api.deriveAutoDraft({ memberType: 'footing', design, civilAnalysis: { loads: { gridX: 6, gridY: 6 } }, companionInputs: { footingLengthM: 2.1, footingWidthM: 1.9, footingThicknessM: 0.5 }, currentValues: { memberType: 'footing', coverMm: 75, mainDiaMm: 16, mainSpacingMm: 150, mainCutLengthMm: 1950, secondaryDiaMm: 16, secondarySpacingMm: 150, secondaryCutLengthMm: 1750 } });
eq(draft.values.lengthMm, 2100, 'Footing length imported');
eq(draft.values.widthMm, 1900, 'Footing width imported');
eq(draft.values.depthMm, 500, 'Footing thickness imported');
assert(draft.ready, 'Footing draft ready only with both engineer-entered mat directions');

// Devil's advocate: project-level aggregate reinforcement values must never be assigned to one member.
draft = api.deriveAutoDraft({ memberType: 'beam', design, civilAnalysis: { loads: { gridX: 5, gridY: 6 }, reinforcement: { totalKg: 9500, bars: [{ mark: 'BEAM', dia: 20, count: 3000, lengthEach: 6, mass: 8880 }] } }, companionInputs: { gridX: 5, beamWidthM: 0.25, beamDepthM: 0.45 }, currentValues: { memberType: 'beam' } });
assert(!('mainDiaMm' in draft.values) && !('mainCount' in draft.values) && !('mainCutLengthMm' in draft.values), 'Aggregate project BBS is never converted into member rebar');
assert(!draft.ready, 'Auto output remains blocked when member-specific rebar data is missing');
assert(draft.missingMemberInputs.length >= 5, 'All missing member reinforcement inputs are reported');

// Missing source design / current project numbers are handled without fabricated assumptions.
draft = api.deriveAutoDraft({ memberType: 'beam', design: null, civilAnalysis: null, companionInputs: {}, currentValues: {} });
assert(!draft.ready, 'No design context cannot be marked ready');
assert(draft.missingSource.some(x => x.includes('active building')), 'Missing active design reported');

// Current manually specified values remain usable when no live model source exists.
draft = api.deriveAutoDraft({ memberType: 'beam', design, civilAnalysis: { loads: {} }, companionInputs: {}, currentValues: { memberType: 'beam', memberMark: 'B-MANUAL', lengthMm: 5000, widthMm: 250, depthMm: 450, coverMm: 40, mainDiaMm: 16, mainCount: 4, mainCutLengthMm: 5000, secondaryCount: 0, tieDiaMm: 10, tieSpacingMm: 150, tieCutLengthMm: 1200 } });
assert(draft.ready, 'Complete manual inputs remain valid under the Auto source-assist action');
eq(draft.values.memberMark, undefined, 'Non-default engineer member mark is preserved');
assert(draft.missingSource.length >= 3, 'Unavailable automatic geometry sources are disclosed');

// Design-revision stale guard: a changed catalog selection or refreshed Section 01 model invalidates old Auto output.
const runtimeSource = fs.readFileSync(sourcePath, 'utf8');
assert(runtimeSource.includes('const draftDesignChanged=!!lastAutoDraft&&lastAutoDraft.design?.id!==activeDesign?.id'), 'Auto draft is invalidated when a different main design is selected');
assert(runtimeSource.includes('e.detail?.refreshedFromSection01||e.detail?.generatedFromDock'), 'Section 01 geometry refresh invalidates stale reinforcement output');

// Compute geometry/BBS arithmetic sample to ensure unchanged calculation remains callable.
const computed = api.compute({ memberType:'beam', memberMark:'B-QA-01', lengthMm:6000, widthMm:250, depthMm:450, coverMm:40, fckMPa:30, fyMPa:500, codeBasis:'QA only', matPosition:'bottom', mainDiaMm:16, mainCount:4, mainCutLengthMm:6000, secondaryDiaMm:12, secondaryCount:2, secondaryCutLengthMm:6000, tieDiaMm:10, tieSpacingMm:150, tieCutLengthMm:1300, tieLegs:2, externalMuKNm:null, externalVuKN:null, externalPuKN:null, notes:'' });
assert(computed.ok, 'Existing beam geometry/BBS calculation still passes QA fixture');
assert(computed.package.structuralDesignStatus === 'NOT_CALCULATED', 'No reinforcement capacity claim is introduced');
console.log(`PASS ${checks} assertions`);
