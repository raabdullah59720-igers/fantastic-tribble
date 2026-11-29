/* TERRAVEX APEX Engineering Solver Worker v71.0
 * Deterministic, bounded calculation kernels only. No code certification or inferred inputs.
 */
(function (scope) {
  'use strict';

  const VERSION = '71.0.0';
  const G = 9.80665;
  const ENGINE_REGISTRY = [
    { id: 'geometry-audit', label: 'CAD geometry integrity audit', discipline: 'CAD / BIM', mode: 'LOCAL', scope: 'DXF metadata and supported path checks only' },
    { id: 'section-properties', label: 'Prismatic section properties', discipline: 'Structural', mode: 'LOCAL', scope: 'Rectangle, circle and hollow rectangle' },
    { id: 'beam-uniform-load', label: 'Prismatic beam elastic response', discipline: 'Structural', mode: 'LOCAL', scope: 'Simply supported or cantilever; uniform full-span load; linear Euler-Bernoulli theory' },
    { id: 'hydraulic-pipe', label: 'Single-pipe hydraulic loss', discipline: 'Hydraulics', mode: 'LOCAL', scope: 'Steady incompressible single pipe; Darcy-Weisbach; no network solver' },
    { id: 'thermal-wall', label: 'Layered-wall steady conduction', discipline: 'Building physics', mode: 'LOCAL', scope: '1D steady conduction; no thermal bridges or transient analysis' },
    { id: 'rebar-takeoff', label: 'Engineer-approved reinforcement take-off', discipline: 'Reinforcement', mode: 'LOCAL', scope: 'Quantity and theoretical mass only; does not design reinforcement' }
  ];

  function finite(value, name, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${name} must be finite and between ${min} and ${max}.`);
    return n;
  }
  function positive(value, name, max = 1e12) { return finite(value, name, Number.MIN_VALUE, max); }
  function round(value, digits = 9) { return Number(Number(value).toPrecision(digits)); }

  function geometryAudit(input) {
    const d = input && input.dxf;
    if (!d || typeof d !== 'object') throw new Error('A parsed DXF geometry summary is required.');
    const issues = [];
    const bounds = d.bounds;
    if (!bounds || !Array.isArray(bounds.min) || !Array.isArray(bounds.max) || bounds.min.length !== 3 || bounds.max.length !== 3) {
      throw new Error('DXF extents are missing or invalid.');
    }
    const spans = bounds.min.map((v, i) => finite(bounds.max[i], `bounds.max[${i}]`, -1e15, 1e15) - finite(v, `bounds.min[${i}]`, -1e15, 1e15));
    if (spans.some(v => v < -1e-9)) issues.push('Coordinate extents are reversed.');
    if (spans[0] <= 1e-9 || spans[1] <= 1e-9) issues.push('Plan extents are zero or near-zero; verify units and geometry.');
    if (!d.units || d.units === 'Unspecified') issues.push('DXF unit declaration is missing; scale is not verified.');
    if (!d.hasZ) issues.push('No non-zero Z range was detected; this is not evidence of a 3D model.');
    if (Number(d.insertCount || 0) > 0) issues.push(`${Number(d.insertCount)} INSERT/block references were not expanded by the current preview parser.`);
    if (Number(d.unsupportedCount || 0) > 0) issues.push(`${Number(d.unsupportedCount)} unsupported entities were not geometrically evaluated.`);
    if (Number(d.pathCount || 0) <= 0) issues.push('No drawable paths were supplied.');
    const status = issues.some(x => /zero|reversed|missing/i.test(x)) ? 'COMPLETED_WITH_OPEN_ITEMS' : 'COMPLETED_WITH_OPEN_ITEMS';
    return {
      engine: 'geometry-audit', version: VERSION, status,
      verificationStatus: 'GEOMETRY_METADATA_CHECKED_NOT_ENGINEERING_VERIFIED',
      result: { entityCount: Number(d.entityCount || 0), pathCount: Number(d.pathCount || 0), layerCount: Number(d.layerCount || 0), units: d.units || 'Unspecified', spans, hasZ: !!d.hasZ, insertCount: Number(d.insertCount || 0), unsupportedCount: Number(d.unsupportedCount || 0) },
      checks: issues.length ? issues.map(message => ({ status: 'OPEN', message })) : [{ status: 'PASS', message: 'No metadata-level issue was detected in supported fields; this does not establish engineering correctness.' }],
      assumptions: ['Only the parsed geometry metadata supplied by the current ASCII DXF parser is checked.', 'No member semantics, structural connectivity, dimensions, loads or code compliance are inferred.'],
      limitations: ['Not a CAD repair, topology proof, structural model validation or construction drawing check.']
    };
  }

  function sectionProperties(input) {
    const shape = String(input.shape || 'rectangle').toLowerCase();
    let A, Ix, Iy, dims;
    if (shape === 'rectangle') {
      const b = positive(input.widthM, 'widthM', 1000), h = positive(input.depthM, 'depthM', 1000);
      A = b * h; Ix = b * Math.pow(h, 3) / 12; Iy = h * Math.pow(b, 3) / 12; dims = { widthM: b, depthM: h };
    } else if (shape === 'circle') {
      const d = positive(input.diameterM, 'diameterM', 1000);
      A = Math.PI * d * d / 4; Ix = Iy = Math.PI * Math.pow(d, 4) / 64; dims = { diameterM: d };
    } else if (shape === 'hollow-rectangle') {
      const B = positive(input.outerWidthM, 'outerWidthM', 1000), H = positive(input.outerDepthM, 'outerDepthM', 1000);
      const b = positive(input.innerWidthM, 'innerWidthM', 1000), h = positive(input.innerDepthM, 'innerDepthM', 1000);
      if (b >= B || h >= H) throw new Error('Inner hollow dimensions must be strictly smaller than outer dimensions.');
      A = B * H - b * h; Ix = (B * Math.pow(H, 3) - b * Math.pow(h, 3)) / 12; Iy = (H * Math.pow(B, 3) - h * Math.pow(b, 3)) / 12;
      dims = { outerWidthM: B, outerDepthM: H, innerWidthM: b, innerDepthM: h };
    } else throw new Error('Supported shapes: rectangle, circle, hollow-rectangle.');
    if (!(A > 0 && Ix > 0 && Iy > 0)) throw new Error('Section properties are non-positive. Check dimensions.');
    const cx = shape === 'circle' ? dims.diameterM / 2 : (shape === 'rectangle' ? dims.depthM / 2 : dims.outerDepthM / 2);
    const cy = shape === 'circle' ? dims.diameterM / 2 : (shape === 'rectangle' ? dims.widthM / 2 : dims.outerWidthM / 2);
    return {
      engine: 'section-properties', version: VERSION, status: 'COMPLETED', verificationStatus: 'FORMULA_CHECKED_WITHIN_DECLARED_SHAPE_SCOPE',
      result: { shape, dimensions: dims, areaM2: round(A), IxM4: round(Ix), IyM4: round(Iy), SxM3: round(Ix / cx), SyM3: round(Iy / cy), rxM: round(Math.sqrt(Ix / A)), ryM: round(Math.sqrt(Iy / A)) },
      checks: [{ status: 'PASS', message: 'Positive area and second moments of area.' }],
      assumptions: ['Homogeneous, prismatic, uncracked gross section.', 'Centroidal principal axes; no holes except the specified concentric hollow rectangle.'],
      limitations: ['Does not include reinforcement, composite action, cracking, local buckling, plastic section classification or code resistance.']
    };
  }

  function beamUniformLoad(input) {
    const support = String(input.support || 'simply-supported').toLowerCase();
    if (!['simply-supported', 'cantilever'].includes(support)) throw new Error('Support must be simply-supported or cantilever.');
    const L = positive(input.spanM, 'spanM', 10000), w = finite(input.uniformLoadKNPerM, 'uniformLoadKNPerM', 0, 1e7);
    const E = positive(input.elasticModulusGPa, 'elasticModulusGPa', 1e5) * 1e9;
    const I = positive(input.I_m4, 'I_m4', 1e8);
    const S = input.S_m3 == null || input.S_m3 === '' ? null : positive(input.S_m3, 'S_m3', 1e8);
    const wn = w * 1000;
    let reactionKN, maxShearKN, maxMomentKNm, maxDeflectionM, maxMomentPositionM;
    if (support === 'simply-supported') {
      reactionKN = wn * L / 2 / 1000;
      maxShearKN = wn * L / 2 / 1000;
      maxMomentKNm = wn * L * L / 8 / 1000;
      maxDeflectionM = 5 * wn * Math.pow(L, 4) / (384 * E * I);
      maxMomentPositionM = L / 2;
    } else {
      reactionKN = wn * L / 1000;
      maxShearKN = wn * L / 1000;
      maxMomentKNm = wn * L * L / 2 / 1000;
      maxDeflectionM = wn * Math.pow(L, 4) / (8 * E * I);
      maxMomentPositionM = 0;
    }
    const stressMPa = S ? (maxMomentKNm * 1000 / S) / 1e6 : null;
    if (![reactionKN, maxShearKN, maxMomentKNm, maxDeflectionM].every(Number.isFinite)) throw new Error('Beam response overflowed; verify input units and magnitudes.');
    return {
      engine: 'beam-uniform-load', version: VERSION, status: 'COMPLETED_WITH_OPEN_ITEMS', verificationStatus: 'ANALYTICAL_RESPONSE_ONLY_NOT_CODE_DESIGN',
      result: { support, spanM: L, uniformLoadKNPerM: w, elasticModulusGPa: E / 1e9, I_m4: I, S_m3: S, reactionEachKN: support === 'simply-supported' ? reactionKN : null, fixedEndReactionKN: support === 'cantilever' ? reactionKN : null, maxAbsoluteShearKN: maxShearKN, maxSaggingOrFixedMomentKNm: maxMomentKNm, maxMomentPositionFromLeftM: maxMomentPositionM, maxDeflectionM: maxDeflectionM, maxDeflectionMM: maxDeflectionM * 1000, elasticExtremeFiberStressMPa: stressMPa },
      checks: [{ status: 'PASS', message: 'Closed-form Euler-Bernoulli response calculated for the selected idealized boundary condition.' }, { status: 'OPEN', message: 'Support fixity, actual load distribution, self-weight, load combinations, shear deformation and service/design limits must be verified separately.' }],
      assumptions: ['Prismatic member with constant E and I.', 'Small-displacement, linear-elastic Euler-Bernoulli beam theory.', 'Uniform load acts over the full span; load is downward and non-negative.', 'Simply supported means ideal pin/roller; cantilever means fixed-free.'],
      limitations: ['Not a general frame/FEM solver.', 'No reinforcement/steel capacity, shear design, stability, torsion, vibration, crack width, fire, connection or code checks.', 'No claim of construction adequacy.']
    };
  }

  function colebrook(Re, relativeRoughness) {
    let f = 0.02;
    for (let i = 0; i < 100; i++) {
      const rhs = -2 * Math.log10(relativeRoughness / 3.7 + 2.51 / (Re * Math.sqrt(f)));
      const next = 1 / (rhs * rhs);
      if (!Number.isFinite(next) || next <= 0) throw new Error('Colebrook iteration failed; check flow, roughness and diameter.');
      if (Math.abs(next - f) < 1e-12) return { f: next, iterations: i + 1, converged: true };
      f = next;
    }
    return { f, iterations: 100, converged: false };
  }
  function hydraulicPipe(input) {
    const Q = positive(input.flowM3PerS, 'flowM3PerS', 1e5), D = positive(input.diameterM, 'diameterM', 100), L = positive(input.lengthM, 'lengthM', 1e8);
    const eps = finite(input.absoluteRoughnessM ?? 0, 'absoluteRoughnessM', 0, 1);
    const nu = positive(input.kinematicViscosityM2PerS, 'kinematicViscosityM2PerS', 1e3);
    const K = finite(input.minorLossK ?? 0, 'minorLossK', 0, 1e6);
    const rho = positive(input.densityKgPerM3 ?? 998.2, 'densityKgPerM3', 1e6);
    const dz = finite(input.elevationRiseM ?? 0, 'elevationRiseM', -1e6, 1e6);
    const area = Math.PI * D * D / 4, velocity = Q / area, Re = velocity * D / nu;
    if (!(Number.isFinite(Re) && Re > 0)) throw new Error('Reynolds number is invalid.');
    if (Re >= 2300 && Re <= 4000) throw new Error('Flow is in the transitional Reynolds-number range (2300–4000); the selected single-pipe friction model is not released for this condition.');
    let f, frictionModel, iterations = 0;
    if (Re < 2300) { f = 64 / Re; frictionModel = 'Darcy laminar f = 64/Re'; }
    else { const it = colebrook(Re, eps / D); f = it.f; iterations = it.iterations; frictionModel = 'Colebrook-White Darcy friction factor'; if (!it.converged) throw new Error('Colebrook-White friction factor did not converge.'); }
    const velocityHead = velocity * velocity / (2 * G), major = f * (L / D) * velocityHead, minor = K * velocityHead, total = major + minor;
    const totalHeadIncludingElevation = total + dz;
    return {
      engine: 'hydraulic-pipe', version: VERSION, status: 'COMPLETED_WITH_OPEN_ITEMS', verificationStatus: 'SINGLE_PIPE_HYDRAULIC_CALCULATION_ONLY',
      result: { flowM3PerS: Q, diameterM: D, areaM2: area, velocityMPerS: velocity, reynoldsNumber: Re, flowRegime: Re < 2300 ? 'LAMINAR' : 'TURBULENT', darcyFrictionFactor: f, frictionModel, iterations, majorHeadLossM: major, minorHeadLossM: minor, totalFrictionHeadLossM: total, elevationRiseM: dz, totalHeadChangeIncludingElevationM: totalHeadIncludingElevation, frictionPressureDropKPa: rho * G * total / 1000, pressureDifferenceIncludingElevationKPa: rho * G * totalHeadIncludingElevation / 1000 },
      checks: [{ status: 'PASS', message: 'Reynolds-number regime and Darcy-Weisbach calculation completed.' }, { status: 'OPEN', message: 'Pipe network interactions, pump/system curves, cavitation, water hammer, air entrainment, non-Newtonian flow and transient conditions are not included.' }],
      assumptions: ['Steady, incompressible, single-phase Newtonian flow in a full circular pipe.', 'Constant diameter, roughness, density and kinematic viscosity.', 'Minor-loss coefficient K is supplied by the user; no fitting geometry is inferred.'],
      limitations: ['Not a network solver, open-channel solver, CFD model or pump-selection certification.']
    };
  }

  function thermalWall(input) {
    if (!Array.isArray(input.layers) || input.layers.length < 1 || input.layers.length > 40) throw new Error('Provide 1–40 wall layers.');
    const Rsi = finite(input.insideSurfaceResistanceM2KPerW ?? 0.13, 'insideSurfaceResistance', 0, 10);
    const Rse = finite(input.outsideSurfaceResistanceM2KPerW ?? 0.04, 'outsideSurfaceResistance', 0, 10);
    const ti = finite(input.insideTemperatureC, 'insideTemperatureC', -100, 200);
    const to = finite(input.outsideTemperatureC, 'outsideTemperatureC', -100, 200);
    const layers = input.layers.map((x, i) => {
      const d = positive(x.thicknessM, `layers[${i}].thicknessM`, 100), k = positive(x.conductivityWPerMK, `layers[${i}].conductivityWPerMK`, 1e5);
      return { thicknessM: d, conductivityWPerMK: k, resistanceM2KPerW: d / k };
    });
    const Rlayers = layers.reduce((s, x) => s + x.resistanceM2KPerW, 0), Rtotal = Rsi + Rlayers + Rse;
    if (Rtotal <= 0) throw new Error('Total thermal resistance must be positive.');
    const U = 1 / Rtotal, deltaT = ti - to, q = U * deltaT;
    return {
      engine: 'thermal-wall', version: VERSION, status: 'COMPLETED_WITH_OPEN_ITEMS', verificationStatus: '1D_STEADY_CONDUCTION_ONLY',
      result: { layers, insideSurfaceResistanceM2KPerW: Rsi, outsideSurfaceResistanceM2KPerW: Rse, totalResistanceM2KPerW: Rtotal, UValueWPerM2K: U, temperatureDifferenceK: deltaT, heatFluxWPerM2: q },
      checks: [{ status: 'PASS', message: 'Series thermal resistance and steady 1D heat flux calculated.' }, { status: 'OPEN', message: 'Surface resistances must match the adopted method and boundary conditions.' }],
      assumptions: ['One-dimensional steady-state conduction through layers in series.', 'Thermal conductivities are constant at the supplied operating condition.', 'No thermal bridges, air leakage, moisture transport, solar gain or thermal storage.'],
      limitations: ['Not a whole-building energy model, condensation/moisture analysis or HVAC cooling/heating load calculation.']
    };
  }

  function rebarTakeoff(input) {
    if (!Array.isArray(input.bars) || input.bars.length < 1 || input.bars.length > 5000) throw new Error('Provide 1–5000 approved bar schedule rows.');
    const bars = input.bars.map((b, i) => {
      const dia = positive(b.diameterMM, `bars[${i}].diameterMM`, 60), count = finite(b.count, `bars[${i}].count`, 0, 1e7), length = finite(b.cutLengthM, `bars[${i}].cutLengthM`, 0, 1000);
      if (!Number.isInteger(count)) throw new Error(`bars[${i}].count must be a whole number.`);
      if (!b.approvedSchedule) throw new Error(`Bar row ${i + 1} is not marked as an engineer-approved schedule; take-off is blocked.`);
      const unitMass = dia * dia / 162, totalLength = count * length;
      return { mark: String(b.mark || `B${i + 1}`), diameterMM: dia, count, cutLengthM: length, totalLengthM: totalLength, theoreticalUnitMassKgPerM: unitMass, theoreticalMassKG: totalLength * unitMass };
    });
    return {
      engine: 'rebar-takeoff', version: VERSION, status: 'COMPLETED_WITH_OPEN_ITEMS', verificationStatus: 'APPROVED_SCHEDULE_QUANTITY_ONLY_NOT_REBAR_DESIGN',
      result: { bars, totalBarLengthM: bars.reduce((s, x) => s + x.totalLengthM, 0), totalTheoreticalMassKG: bars.reduce((s, x) => s + x.theoreticalMassKG, 0) },
      checks: [{ status: 'PASS', message: 'Bar count, cut length and theoretical mass calculated from the submitted approved schedule.' }, { status: 'OPEN', message: 'Bar shape, bend allowance, hooks, laps, couplers, congestion and structural adequacy are not checked by this take-off kernel.' }],
      assumptions: ['The supplied schedule is complete and marked approved by its responsible engineer.', 'The nominal theoretical mass approximation is d²/162 kg/m, with diameter in mm.'],
      limitations: ['No reinforcement demand, bar diameter, count, spacing, anchorage, lap or seismic detailing is designed.']
    };
  }

  const RUNNERS = {
    'geometry-audit': geometryAudit,
    'section-properties': sectionProperties,
    'beam-uniform-load': beamUniformLoad,
    'hydraulic-pipe': hydraulicPipe,
    'thermal-wall': thermalWall,
    'rebar-takeoff': rebarTakeoff
  };
  function run(engineId, input) {
    if (!Object.prototype.hasOwnProperty.call(RUNNERS, engineId)) throw new Error(`Unknown local solver engine: ${engineId}`);
    const value = RUNNERS[engineId](input || {});
    return { ...value, completedAt: new Date().toISOString() };
  }
  const api = { VERSION, ENGINE_REGISTRY, run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (scope) {
    scope.TERRAVEX_SOLVER_KERNELS = api;
    if (typeof scope.postMessage === 'function' && typeof scope.document === 'undefined') {
      scope.onmessage = event => {
        const msg = event.data || {};
        if (msg.type !== 'RUN_SOLVER') return;
        try {
          scope.postMessage({ type: 'SOLVER_RESULT', jobId: msg.jobId, result: run(msg.engineId, msg.input) });
        } catch (error) {
          scope.postMessage({ type: 'SOLVER_ERROR', jobId: msg.jobId, error: String(error?.message || error) });
        }
      };
      scope.postMessage({ type: 'SOLVER_WORKER_READY', version: VERSION });
    }
  }
})(typeof self !== 'undefined' ? self : globalThis);
