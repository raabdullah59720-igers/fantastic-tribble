/* TERRAVEX TABGES — Chat-driven incremental building concept generator.
 * Local-first, dependency-free and isolated from legacy engineering modules.
 * The local interpreter is a bounded command parser, not a hosted LLM.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TERRAVEX_TABGES = api;
    if (root.document) api.mount(root.document, root);
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  const STORAGE_KEY = 'terravex:tabges:project:v1';
  const MAX_STOREYS = 100;
  const MAX_MESSAGES = 80;
  const MAX_REVISIONS = 30;
  const DEFAULT_FLOOR_HEIGHT = 3.3;
  const TYPE_LABELS = {
    residential: 'Residential', commercial: 'Commercial', office: 'Office',
    hotel: 'Hotel / Hospitality', healthcare: 'Healthcare', education: 'Education',
    industrial: 'Industrial', mixed: 'Mixed-use'
  };

  function clone(value) {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }
  function id() { return 'tabges-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function normalizeDigits(input) {
    const map = {'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
    return String(input == null ? '' : input).replace(/[০-৯٠-٩]/g, ch => map[ch] || ch);
  }
  function cleanText(input) {
    return normalizeDigits(input).toLowerCase().replace(/[–—]/g, '-').replace(/[×]/g, 'x').replace(/\s+/g, ' ').trim();
  }
  function makeFloor(level) {
    return {
      level,
      label: level === 1 ? 'Ground Floor' : 'Floor ' + level,
      role: level === 1 ? 'ground' : 'typical',
      unitsPerFloor: 0,
      bedroomsPerUnit: 0,
      bathroomsPerUnit: 0,
      parking: false,
      lobby: false,
      entrance: false,
      balcony: false,
      liftCore: true,
      stairCore: true,
      notes: []
    };
  }
  function createProject() {
    const now = new Date().toISOString();
    return {
      schemaVersion: 1,
      id: id(),
      name: 'Untitled Building Project',
      createdAt: now,
      updatedAt: now,
      buildingType: 'residential',
      storeys: 1,
      floorToFloorM: DEFAULT_FLOOR_HEIGHT,
      plot: null,
      footprint: null,
      floors: [makeFloor(1)],
      activeScope: {start:1,end:1},
      roofFeatures: [],
      messages: [],
      revisions: [],
      designBasis: {
        geometry: 'CONCEPT PLACEHOLDER',
        dimensionStatus: 'UNSCALED',
        codeProfile: null,
        jurisdiction: null,
        structuralAnalysis: 'NOT RUN',
        geotechnicalAnalysis: 'NOT PROVIDED',
        fireLifeSafety: 'NOT VERIFIED',
        mepCoordination: 'NOT RUN'
      },
      lastCommandStatus: 'NEW PROJECT'
    };
  }
  function resizeFloors(project, count) {
    const existing = new Map((project.floors || []).map(f => [Number(f.level), f]));
    const floors = [];
    for (let level = 1; level <= count; level++) {
      const floor = existing.has(level) ? clone(existing.get(level)) : makeFloor(level);
      floor.level = level;
      floor.label = level === 1 ? 'Ground Floor' : 'Floor ' + level;
      if (level === 1) floor.role = 'ground';
      else if (floor.role === 'ground') floor.role = 'typical';
      floors.push(floor);
    }
    project.storeys = count;
    project.floors = floors;
  }
  function numberMatch(text, regex) {
    const m = text.match(regex);
    return m ? Number(m[1]) : null;
  }
  function parseRange(text) {
    const patterns = [
      /\b(?:floors?|storeys?|stories|levels?|tolas?|talas?)\s*(\d{1,3})\s*(?:to|through|-)\s*(\d{1,3})\b/,
      /\b(\d{1,3})\s*(?:to|through|-)\s*(\d{1,3})\s*(?:floors?|storeys?|stories|levels?|tolas?|talas?)\b/,
      /(?:^|[^0-9a-z])(\d{1,3})\s*(?:theke|thake|থেকে)\s*(\d{1,3})\s*(?:tola|tala|floor|floors?|তলা)/
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (m) return {start:Number(m[1]), end:Number(m[2])};
    }
    return null;
  }
  function parseDimensions(text, keyword) {
    const unit = '(m|meter|metre|meters|metres|ft|feet|foot|ফুট)';
    const re = keyword === 'footprint'
      ? new RegExp('(?:footprint|building\\s+base|building\\s+size)\\s*(?:is|of|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*' + unit + '\\s*(?:x|by)\\s*(\\d+(?:\\.\\d+)?)\\s*' + unit, 'i')
      : new RegExp('(?:plot|site|land|জমি|প্লট)?\\s*(\\d+(?:\\.\\d+)?)\\s*' + unit + '\\s*(?:x|by)\\s*(\\d+(?:\\.\\d+)?)\\s*' + unit, 'i');
    const m = text.match(re);
    if (!m) return null;
    const toMetres = (value, u) => /^(ft|feet|foot|ফুট)$/i.test(u) ? value * 0.3048 : value;
    const a = toMetres(Number(m[1]), m[2]);
    const b = toMetres(Number(m[3]), m[4]);
    if (!(a > 0 && b > 0 && a <= 1000 && b <= 1000)) return null;
    return {widthM:a, depthM:b, sourceUnits:(m[2] + ' × ' + m[4]).toLowerCase(), enteredWidth:Number(m[1]), enteredDepth:Number(m[3])};
  }
  function resolveScope(text, project, range) {
    if (range) return {start:range.start, end:range.end};
    if (/\b(ground floor|ground level|ground)\b/.test(text) || /নিচতলা|ভূতল/.test(text)) return {start:1,end:1};
    if (/\b(top floor|highest floor|penthouse level)\b/.test(text)) return {start:project.storeys,end:project.storeys};
    if (/\b(each floor|every floor|all floors|typical floor|per floor|on every floor|prottek floor|proti tolay)\b/.test(text) || /প্রতি তলা|প্রতিটি তলা/.test(text)) {
      return {start: project.storeys > 1 ? 2 : 1, end:project.storeys};
    }
    const saved = project.activeScope;
    if (saved && Number.isInteger(saved.start) && Number.isInteger(saved.end)) return {start:Math.max(1,Math.min(project.storeys,saved.start)),end:Math.max(1,Math.min(project.storeys,saved.end))};
    return {start:1,end:project.storeys};
  }
  function parseInstruction(raw, currentProject) {
    const text = cleanText(raw);
    const project = currentProject ? clone(currentProject) : createProject();
    const operations = [];
    const range = parseRange(text);
    let requestedStoreys = null;
    if (!range) {
      const storeyRe = /(?:^|[^0-9a-z])(\d{1,3})[\s-]*(?:storeys?|stor(?:y|ies)|floors?|levels?|tolas?|talas?)(?=$|[^0-9a-z])/i;
      const banglaStoreyRe = /(\d{1,3})\s*(?:টি|টা)?\s*তলা/u;
      requestedStoreys = numberMatch(text, storeyRe) ?? numberMatch(text, banglaStoreyRe);
      if (requestedStoreys === null) {
        const maxRe = /\b(?:up\s*to|upto|maximum|max|porjonto)\s*(\d{1,3})\s*(?:storeys?|stories|floors?|levels?|tolas?|talas?)\b/;
        requestedStoreys = numberMatch(text, maxRe);
      }
    }
    if (requestedStoreys !== null) {
      if (requestedStoreys < 1 || requestedStoreys > MAX_STOREYS) {
        return {recognized:false, blocked:true, reason:'TABGES supports a maximum of 100 above-ground storeys in this generation workflow. No model changes were applied.', operations:[]};
      }
      if (requestedStoreys < project.storeys) {
        const removedLevels = project.floors.slice(requestedStoreys).some(f => f.unitsPerFloor || f.bedroomsPerUnit || f.bathroomsPerUnit || f.parking || f.lobby || f.entrance || f.balcony);
        if (removedLevels && !/\b(confirm|reduce|decrease|remove|delete)\b/.test(text)) {
          return {recognized:false, blocked:true, reason:'This change would remove configured floors. No model changes were applied. Send an explicit instruction such as “confirm reduce to 10 floors” to proceed; you can also use Undo after an accepted revision.', operations:[]};
        }
      }
      resizeFloors(project, requestedStoreys);
      project.activeScope = {start:requestedStoreys > 1 ? 2 : 1, end:requestedStoreys};
      operations.push({type:'storeys', value:requestedStoreys});
    }
    if (range) {
      if (range.start < 1 || range.end > MAX_STOREYS || range.end < range.start) {
        return {recognized:false, blocked:true, reason:'The requested floor range is outside 1–100 or is reversed. No model changes were applied.', operations:[]};
      }
      if (range.end > project.storeys) resizeFloors(project, range.end);
      project.activeScope = {start:range.start,end:range.end};
      operations.push({type:'range', start:range.start, end:range.end});
    }

    const typeRules = [
      ['residential', /\b(residential|residence|apartment|apartments|housing|home|abashik|bari|basa)\b|বাসা|বাড়ি|বাড়ি|আবাসিক/],
      ['commercial', /\b(commercial|retail|shopping|mall)\b|বাণিজ্যিক/],
      ['office', /\b(office|offices|corporate)\b|অফিস/],
      ['hotel', /\b(hotel|hospitality)\b|হোটেল/],
      ['healthcare', /\b(hospital|healthcare|clinic)\b|হাসপাতাল/],
      ['education', /\b(school|college|university|education)\b|শিক্ষা প্রতিষ্ঠান/],
      ['industrial', /\b(industrial|factory|warehouse)\b|কারখানা/],
      ['mixed', /\b(mixed[- ]use|mixed use|মিশ্র ব্যবহার)\b/]
    ];
    for (const [type,re] of typeRules) if (re.test(text)) { project.buildingType = type; operations.push({type:'building-type',value:type}); break; }

    const fFloor = /\b(?:floor[- ]to[- ]floor|storey height|floor height)\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?)\s*(m|meter|metre|ft|feet)?\b/i.exec(text);
    if (fFloor) {
      let value = Number(fFloor[1]);
      if (/^(ft|feet)$/i.test(fFloor[2] || '')) value *= 0.3048;
      if (value >= 2 && value <= 8) { project.floorToFloorM = value; operations.push({type:'floor-height',value}); }
    }
    const plot = /\b(plot|site|land)\b|জমি|প্লট/.test(text) && !/\bfootprint\b/.test(text) ? parseDimensions(text, 'plot') : null;
    if (plot) { project.plot = plot; project.designBasis.dimensionStatus = 'PLOT DIMENSIONS PROVIDED · FOOTPRINT NOT INFERRED'; operations.push({type:'plot-dimensions',value:plot}); }
    const footprint = parseDimensions(text, 'footprint');
    if (footprint) { project.footprint = footprint; project.designBasis.geometry = 'USER-ENTERED FOOTPRINT'; project.designBasis.dimensionStatus = 'FOOTPRINT DIMENSIONS PROVIDED'; operations.push({type:'footprint',value:footprint}); }

    const explicitScopeCue = !!range || /\b(ground floor|ground level|ground|top floor|highest floor|penthouse level|each floor|every floor|all floors|typical floor|per floor|on every floor|prottek floor|proti tolay)\b/.test(text) || /নিচতলা|ভূতল|প্রতি তলা|প্রতিটি তলা/.test(text);
    const scope = resolveScope(text, project, range);
    if (explicitScopeCue) project.activeScope = clone(scope);
    const unitMatch = /(\d{1,3})\s*(?:(?:ta|ti|টা|টি)\s*)?(?:apartments?|flats?|units?|famil(?:y|ies)\s+units?)\b|(\d{1,3})\s*(?:টি|টা)?\s*(?:ফ্ল্যাট|অ্যাপার্টমেন্ট|ইউনিট)/.exec(text);
    const bedMatch = /(\d{1,2})\s*(?:(?:ta|ti|টা|টি)\s*)?(?:bedrooms?|bed\s*rooms?|bed\b)\b|(\d{1,2})\s*(?:টি|টা)?\s*(?:শয়নকক্ষ|শয়নকক্ষ)/.exec(text);
    const bathMatch = /(\d{1,2})\s*(?:(?:ta|ti|টা|টি)\s*)?(?:bathrooms?|baths?|toilets?)\b|(\d{1,2})\s*(?:টি|টা)?\s*(?:বাথরুম|গোসলখানা)/.exec(text);
    const perApartment = /\b(per apartment|each apartment|per unit|each unit|prottek apartment)\b|প্রতি অ্যাপার্টমেন্ট/.test(text);
    const unitsArePerFloor = /\b(each|every|per|prottek|proti)\b|প্রতি|প্রতিটি/.test(text) && (/(floor|storey|story|tola|তলা)/.test(text) || range);
    if (unitMatch) {
      const n = Number(unitMatch[1] || unitMatch[2]);
      if (n >= 0 && n <= 200) {
        const target = scope;
        for (let level=target.start; level<=target.end; level++) project.floors[level-1].unitsPerFloor = n;
        operations.push({type:'units-per-floor',value:n,start:target.start,end:target.end});
      }
    }
    if (bedMatch) {
      const n = Number(bedMatch[1] || bedMatch[2]);
      if (n <= 12) {
        const target = perApartment && scope.start === 1 && project.storeys > 1 ? {start:2,end:project.storeys} : scope;
        for (let level=target.start; level<=target.end; level++) project.floors[level-1].bedroomsPerUnit = n;
        operations.push({type:'bedrooms-per-unit',value:n,start:target.start,end:target.end});
      }
    }
    if (bathMatch) {
      const n = Number(bathMatch[1] || bathMatch[2]);
      if (n <= 12) {
        const target = perApartment && scope.start === 1 && project.storeys > 1 ? {start:2,end:project.storeys} : scope;
        for (let level=target.start; level<=target.end; level++) project.floors[level-1].bathroomsPerUnit = n;
        operations.push({type:'bathrooms-per-unit',value:n,start:target.start,end:target.end});
      }
    }

    const featureRules = [
      ['parking', /\b(parking|car park|garage)\b|গাড়ি পার্কিং|গাড়ি পার্কিং|পার্কিং/],
      ['lobby', /\b(lobby|reception|entrance hall)\b|লবি|রিসেপশন/],
      ['entrance', /\b(main entrance|entrance gate)\b|প্রধান প্রবেশদ্বার/],
      ['balcony', /\b(balcony|balconies)\b|বারান্দা/],
      ['liftCore', /\b(lift|elevator)\b|লিফট/],
      ['stairCore', /\b(staircase|stairs|stair)\b|সিঁড়ি|সিঁড়ি/]
    ];
    for (const [feature,re] of featureRules) if (re.test(text)) {
      if (feature === 'parking' && !range && !/\b(each|every|all|per floor)\b/.test(text)) {
        project.floors[0].parking = true;
        operations.push({type:'feature',feature, start:1,end:1});
      } else {
        const target = (feature === 'parking' && /\b(each|every|all|per floor)\b/.test(text)) ? {start:1,end:project.storeys} : scope;
        for (let level=target.start; level<=target.end; level++) project.floors[level-1][feature] = true;
        operations.push({type:'feature',feature,start:target.start,end:target.end});
      }
    }
    if (/\b(roof|rooftop|terrace)\b|ছাদ/.test(text)) {
      if (/\b(garden|green|landscape|roof garden)\b|বাগান|সবুজ/.test(text)) project.roofFeatures = unique([...project.roofFeatures,'Roof garden']);
      if (/\bsolar\b|প্যানেল|সোলার/.test(text)) project.roofFeatures = unique([...project.roofFeatures,'Solar array']);
      if (/\b(swimming pool|pool)\b|সুইমিং পুল/.test(text)) project.roofFeatures = unique([...project.roofFeatures,'Swimming pool']);
      if (/\b(gym|fitness)\b/.test(text)) project.roofFeatures = unique([...project.roofFeatures,'Fitness area']);
      if (!project.roofFeatures.length) project.roofFeatures = unique([...project.roofFeatures,'Roof terrace']);
      operations.push({type:'roof-program',value:clone(project.roofFeatures)});
    }

    if (!operations.length) {
      return {recognized:false, blocked:false, reason:'I could not safely map that message to a supported building instruction. No project changes were applied. Try specifying storeys, floor ranges, apartments per floor, bedrooms, bathrooms, plot/footprint dimensions, or floor features.', operations:[]};
    }
    project.updatedAt = new Date().toISOString();
    project.lastCommandStatus = 'CONCEPT MODEL UPDATED';
    return {recognized:true, blocked:false, project, operations, scope};
  }
  function unique(values) { return [...new Set(values)]; }
  function totalMetrics(project) {
    const floors = project.floors || [];
    const units = floors.reduce((n,f)=>n+Number(f.unitsPerFloor||0),0);
    const bedrooms = floors.reduce((n,f)=>n+Number(f.unitsPerFloor||0)*Number(f.bedroomsPerUnit||0),0);
    const bathrooms = floors.reduce((n,f)=>n+Number(f.unitsPerFloor||0)*Number(f.bathroomsPerUnit||0),0);
    const footprintArea = project.footprint ? project.footprint.widthM * project.footprint.depthM : null;
    return {
      storeys:project.storeys,
      heightM:project.storeys * Number(project.floorToFloorM || DEFAULT_FLOOR_HEIGHT),
      totalUnits:units,
      totalBedrooms:bedrooms,
      totalBathrooms:bathrooms,
      footprintAreaM2:footprintArea,
      grossFloorAreaM2:footprintArea === null ? null : footprintArea * project.storeys
    };
  }
  function validateProject(project) {
    const issues = [];
    if (!project || !Number.isInteger(project.storeys) || project.storeys < 1 || project.storeys > MAX_STOREYS) issues.push({level:'FAIL',text:'Storey count must be between 1 and 100.'});
    if (!project.footprint) issues.push({level:'WARNING',text:'Building footprint dimensions have not been supplied. The 2D/3D previews are unscaled concept geometry.'});
    if (!project.plot) issues.push({level:'WARNING',text:'Surveyed plot dimensions and legal site constraints are not provided.'});
    if (project.storeys >= 10) issues.push({level:'WARNING',text:'High-rise design review required: wind/seismic response, lateral system, drift, robustness, fire strategy, lifts and geotechnical design are not verified by this concept generator.'});
    if (project.storeys >= 40) issues.push({level:'WARNING',text:'Very tall building: specialist performance-based design and independent multidisciplinary review are essential.'});
    if (!(project.floors || []).some(f=>f.stairCore)) issues.push({level:'FAIL',text:'No stair core is recorded in the current concept model.'});
    if (!(project.floors || []).some(f=>f.liftCore) && project.storeys > 3) issues.push({level:'WARNING',text:'No lift core is recorded. Accessibility and vertical transport are not checked.'});
    if ((project.floors || []).some(f=>f.unitsPerFloor > 0 && f.bedroomsPerUnit === 0)) issues.push({level:'WARNING',text:'At least one residential floor has apartments without a specified bedroom count.'});
    issues.push({level:'NOT VERIFIED',text:'No structural solver, soil investigation, fire/life-safety assessment, MEP design, authority code check or construction approval is executed by this panel.'});
    return issues;
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function makePlanSvg(project, level) {
    const floor = project.floors[Math.max(0,Math.min(project.storeys-1,level-1))] || makeFloor(1);
    const w=600,h=390,x=70,y=55,pw=460,ph=275, cols=2, rows=2, cellW=pw/cols, cellH=ph/rows;
    const labels = [];
    const rooms = [];
    if (floor.parking) labels.push('PARKING ZONE');
    if (floor.lobby) labels.push('LOBBY / RECEPTION');
    if (floor.entrance) labels.push('MAIN ENTRANCE');
    if (floor.unitsPerFloor > 0) {
      const shown = Math.min(4, floor.unitsPerFloor);
      for (let i=0;i<shown;i++) {
        const cx=x+(i%2)*cellW, cy=y+Math.floor(i/2)*cellH;
        rooms.push(`<rect class="tb-plan-unit" x="${cx+4}" y="${cy+4}" width="${cellW-8}" height="${cellH-8}" rx="5"/><text x="${cx+cellW/2}" y="${cy+29}" text-anchor="middle">APARTMENT ${i+1}</text><text class="tb-plan-small" x="${cx+cellW/2}" y="${cy+51}" text-anchor="middle">${floor.bedroomsPerUnit||'—'} BED · ${floor.bathroomsPerUnit||'—'} BATH</text>`);
      }
      if (floor.unitsPerFloor > 4) rooms.push(`<text class="tb-plan-small" x="${x+pw-12}" y="${y+ph-12}" text-anchor="end">+ ${floor.unitsPerFloor-4} MORE UNITS</text>`);
    } else {
      rooms.push(`<rect class="tb-plan-zone" x="${x+10}" y="${y+10}" width="${pw-20}" height="${ph-20}" rx="5"/><text x="${x+pw/2}" y="${y+ph/2-5}" text-anchor="middle">${floor.parking?'PARKING / VEHICLE ZONE':floor.lobby?'LOBBY / PUBLIC SPACE':'UNPROGRAMMED FLOOR AREA'}</text><text class="tb-plan-small" x="${x+pw/2}" y="${y+ph/2+17}" text-anchor="middle">SPACE ALLOCATION NOT YET DEFINED</text>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Schematic floor plan for ${esc(floor.label)}"><style>.tb-plan-shell{fill:#142e44;stroke:#83a9c6;stroke-width:3}.tb-plan-unit{fill:#173d56;stroke:#5c95b7;stroke-width:1.3}.tb-plan-zone{fill:#1c3b52;stroke:#5c95b7;stroke-width:1.4;stroke-dasharray:5 4}.tb-plan-core{fill:#153a4c;stroke:#58c6d9;stroke-width:2}.tb-plan-title{font:800 13px Arial;letter-spacing:1.5px;fill:#d5eaf8}.tb-plan-note{font:800 10px Arial;fill:#88a5ba}.tb-plan-small{font:9px Arial;fill:#91b7cb}.tb-plan-core-label{font:800 10px Arial;fill:#c9f1f2}text:not(.tb-plan-title):not(.tb-plan-note):not(.tb-plan-small):not(.tb-plan-core-label){font:800 10px Arial;fill:#e4f0f7}</style><rect width="${w}" height="${h}" fill="#091321"/><text class="tb-plan-title" x="28" y="30">${esc(floor.label.toUpperCase())} · SCHEMATIC PLAN</text><rect class="tb-plan-shell" x="${x}" y="${y}" width="${pw}" height="${ph}" rx="6"/>${rooms.join('')}<rect class="tb-plan-core" x="${x+pw/2-42}" y="${y+ph/2-38}" width="84" height="76" rx="5"/><text class="tb-plan-core-label" x="${x+pw/2}" y="${y+ph/2-5}" text-anchor="middle">CORE</text><text class="tb-plan-small" x="${x+pw/2}" y="${y+ph/2+12}" text-anchor="middle">LIFT / STAIR</text><text class="tb-plan-note" x="28" y="365">${esc(labels.join(' · ') || 'CONCEPT ZONING')} · NOT A DIMENSIONED CONSTRUCTION PLAN</text></svg>`;
  }
  function makeMassSvg(project, selectedLevel) {
    const count=project.storeys, maxH=235, unitH=maxH/count, left=200, top=54, frontW=205, sideW=80, depthY=42, height=maxH;
    const bottom=top+height;
    const yTop=top;
    const lines=[];
    const step=Math.max(1,Math.ceil(count/100));
    for(let i=1;i<count;i+=step){
      const yy=bottom-(i/count)*height;
      lines.push(`<line class="tb-mass-floorline" x1="${left}" y1="${yy.toFixed(2)}" x2="${left+frontW}" y2="${yy.toFixed(2)}"/><line class="tb-mass-floorline side" x1="${left+frontW}" y1="${yy.toFixed(2)}" x2="${left+frontW+sideW}" y2="${(yy-depthY).toFixed(2)}"/>`);
    }
    const selectedY=bottom-(Math.max(1,Math.min(count,selectedLevel))/count)*height;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360" role="img" aria-label="Conceptual isometric building massing with ${count} storeys"><style>.tb-mass-ground{fill:#112338;stroke:#395f7b}.tb-mass-side{fill:#123c60;stroke:#3b7897}.tb-mass-front{fill:#1e6d9c;stroke:#64b8d8}.tb-mass-roof{fill:#2a7397;stroke:#82cce7}.tb-mass-floorline{stroke:#bedff1;stroke-opacity:.48;stroke-width:.8}.tb-mass-selected{stroke:#ffc86d;stroke-width:3;stroke-dasharray:6 4}.tb-mass-label{font:800 11px Arial;letter-spacing:1.3px;fill:#d8ecf7}.tb-mass-small{font:9px Arial;fill:#88a9bf}.tb-mass-toplabel{font:800 9px Arial;fill:#a9d9ed}.tb-mass-count{font:800 52px Arial;fill:#8dd8f2}</style><defs><linearGradient id="tbFront" x1="0" x2="1"><stop offset="0" stop-color="#1e6d9c"/><stop offset="1" stop-color="#17476b"/></linearGradient><linearGradient id="tbSide" x1="0" x2="1"><stop offset="0" stop-color="#123c60"/><stop offset="1" stop-color="#0c2943"/></linearGradient></defs><rect width="600" height="360" fill="#091321"/><path class="tb-mass-ground" d="M90 300 L310 300 L415 246 L190 246 Z"/><path class="tb-mass-side" d="M${left+frontW} ${top} L${left+frontW+sideW} ${top-depthY} L${left+frontW+sideW} ${bottom-depthY} L${left+frontW} ${bottom} Z"/><path class="tb-mass-front" d="M${left} ${top} L${left+frontW} ${top} L${left+frontW} ${bottom} L${left} ${bottom} Z"/><path class="tb-mass-roof" d="M${left} ${top} L${left+frontW} ${top} L${left+frontW+sideW} ${top-depthY} L${left+sideW} ${top-depthY} Z"/>${lines.join('')}<line class="tb-mass-selected" x1="${left-8}" y1="${selectedY}" x2="${left+frontW+sideW+3}" y2="${selectedY-depthY/2}"/><text class="tb-mass-label" x="40" y="324">${count} STOREYS · CONCEPT MASSING</text><text class="tb-mass-small" x="40" y="342">SELECTED LEVEL: ${selectedLevel} · NOT STRUCTURALLY ANALYSED</text><text class="tb-mass-toplabel" x="${left+frontW+sideW+8}" y="${top-depthY-4}">ROOF</text><text class="tb-mass-count" x="440" y="70">${count}</text><text class="tb-mass-small" x="440" y="88">STOREYS</text><text class="tb-mass-small" x="440" y="108">HEIGHT ≈ ${(count*Number(project.floorToFloorM||DEFAULT_FLOOR_HEIGHT)).toFixed(1)} m*</text><text class="tb-mass-small" x="440" y="124">*ASSUMED LEVEL HEIGHT</text></svg>`;
  }
  function makeDxf(project, floor) {
    const w = project.footprint ? project.footprint.widthM*1000 : 24000;
    const d = project.footprint ? project.footprint.depthM*1000 : 18000;
    const label = 'TABGES CONCEPT ONLY - NOT FOR CONSTRUCTION';
    const entities = [
      `0\nLINE\n8\nTABGES-OUTLINE\n10\n0\n20\n0\n30\n0\n11\n${w}\n21\n0\n31\n0\n0\nLINE\n8\nTABGES-OUTLINE\n10\n${w}\n20\n0\n30\n0\n11\n${w}\n21\n${d}\n31\n0\n0\nLINE\n8\nTABGES-OUTLINE\n10\n${w}\n20\n${d}\n30\n0\n11\n0\n21\n${d}\n31\n0\n0\nLINE\n8\nTABGES-OUTLINE\n10\n0\n20\n${d}\n30\n0\n11\n0\n21\n0\n31\n0\n`,
      `0\nLINE\n8\nTABGES-CORE\n10\n${w*.42}\n20\n${d*.38}\n30\n0\n11\n${w*.58}\n21\n${d*.62}\n31\n0\n`,
      `0\nTEXT\n8\nTABGES-NOTES\n10\n0\n20\n${d+1200}\n30\n0\n40\n500\n1\n${label}\n`,
      `0\nTEXT\n8\nTABGES-NOTES\n10\n0\n20\n${d+500}\n30\n0\n40\n350\n1\n${project.storeys} STOREYS - ${String(floor.label).replace(/[^A-Za-z0-9 -]/g,' ')}\n`
    ].join('');
    return `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`;
  }
  function makeReportHtml(project) {
    const metrics=totalMetrics(project), checks=validateProject(project);
    const floorRows=project.floors.map(f=>`<tr><td>${f.level}</td><td>${esc(f.label)}</td><td>${f.unitsPerFloor}</td><td>${f.bedroomsPerUnit}</td><td>${f.bathroomsPerUnit}</td><td>${[f.parking?'Parking':'',f.lobby?'Lobby':'',f.balcony?'Balcony':''].filter(Boolean).join(', ')||'—'}</td></tr>`).join('');
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(project.name)} · TABGES Review</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1000px;margin:30px auto;padding:0 20px;color:#17212c}h1,h2{color:#17476b}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd4dc;padding:7px;text-align:left}th{background:#eef3f7}.warn{color:#8b5700}.fail{color:#a20c21}.muted{color:#546273}</style></head><body><h1>TERRAVEX TABGES · Building Concept Review</h1><h2>${esc(project.name)}</h2><p class="muted">Generated ${new Date().toLocaleString()} · Status: CONCEPT ONLY · Not for construction.</p><p>Type: ${esc(TYPE_LABELS[project.buildingType]||project.buildingType)} · Storeys: ${metrics.storeys} · Indicative height: ${metrics.heightM.toFixed(2)} m (assumed ${project.floorToFloorM} m floor-to-floor).</p><p>Plot: ${project.plot?project.plot.widthM.toFixed(2)+' m × '+project.plot.depthM.toFixed(2)+' m':'Not supplied'} · Building footprint: ${project.footprint?project.footprint.widthM.toFixed(2)+' m × '+project.footprint.depthM.toFixed(2)+' m':'Not supplied; preview is unscaled'}.</p><p>Units: ${metrics.totalUnits} · Bedrooms: ${metrics.totalBedrooms} · Bathrooms: ${metrics.totalBathrooms} · Gross floor area: ${metrics.grossFloorAreaM2===null?'Not calculated':metrics.grossFloorAreaM2.toFixed(2)+' m² (simple footprint × storeys only)'}.</p><h2>Floor programme</h2><table><thead><tr><th>Level</th><th>Label</th><th>Units/floor</th><th>Bedrooms/unit</th><th>Bathrooms/unit</th><th>Features</th></tr></thead><tbody>${floorRows}</tbody></table><h2>Validation and limitations</h2><ul>${checks.map(x=>`<li class="${x.level==='FAIL'?'fail':'warn'}"><b>${x.level}</b> — ${esc(x.text)}</li>`).join('')}</ul><p><b>Engineering release boundary:</b> this is a natural-language-driven concept and schematic geometry generator. It does not perform structural FEM, member reinforcement design, geotechnical/foundation design, MEP design, fire/life-safety code verification, detailed room geometry, permit compliance or construction approval. Verify all inputs and outputs with qualified professionals and the approving authority.</p></body></html>`;
  }
  function fileDownload(name, content, mime) {
    const blob = new Blob([content], {type:mime || 'application/octet-stream'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=name; a.style.display='none'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function csvEscape(value) { const text=String(value == null ? '' : value); return '"'+text.replace(/"/g,'""')+'"'; }
  function getProjectSummary(project) {
    const m=totalMetrics(project);
    return `${TYPE_LABELS[project.buildingType]||project.buildingType} · ${m.storeys} storeys · ${m.totalUnits} units · ${m.heightM.toFixed(1)} m indicative height`;
  }

  function mount(doc, win) {
    const $ = key => doc.getElementById(key);
    const host = $('page-tabges');
    if (!host || host.dataset.tabgesMounted === '1') return;
    host.dataset.tabgesMounted = '1';
    let project = loadProject(win) || null;
    let selectedLevel = 1;
    let statusMessage = 'READY · WAITING FOR BUILDING DESCRIPTION';
    const threeState = {promise:null,ready:false,failed:false,THREE:null,renderer:null,scene:null,camera:null,group:null,resizeObserver:null,theta:0.72,phi:1.12,radius:52,userAdjusted:false,drag:null};

    function loadProject(w) {
      try {
        const raw = w.localStorage && w.localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.schemaVersion !== 1 || !Number.isInteger(parsed.storeys) || parsed.storeys < 1 || parsed.storeys > MAX_STOREYS) return null;
        parsed.floors = Array.isArray(parsed.floors) ? parsed.floors : [makeFloor(1)];
        resizeFloors(parsed, parsed.storeys);
        parsed.messages = Array.isArray(parsed.messages) ? parsed.messages.slice(-MAX_MESSAGES) : [];
        parsed.revisions = Array.isArray(parsed.revisions) ? parsed.revisions.slice(-MAX_REVISIONS) : [];
        return parsed;
      } catch (_) { return null; }
    }
    function persist() {
      if (!project) return;
      try { win.localStorage.setItem(STORAGE_KEY, JSON.stringify(project)); $('tabgesStorageStatus').textContent='SAVED LOCALLY'; }
      catch (_) { $('tabgesStorageStatus').textContent='SESSION ONLY · LOCAL STORAGE UNAVAILABLE'; }
    }
    function addMessage(role, text) {
      project.messages.push({role, text:String(text), at:new Date().toISOString()});
      project.messages=project.messages.slice(-MAX_MESSAGES);
    }
    function addRevision() {
      if (!project) return;
      project.revisions.push({at:new Date().toISOString(), snapshot:clone(project)});
      project.revisions=project.revisions.slice(-MAX_REVISIONS);
    }
    function renderChat() {
      const list=$('tabgesChatLog'); list.replaceChildren();
      if (!project || !project.messages.length) {
        const empty=doc.createElement('div'); empty.className='tb-empty'; empty.textContent='Describe the building you want. TABGES will interpret supported instructions and update the same project step by step.'; list.append(empty); return;
      }
      for (const msg of project.messages) {
        const item=doc.createElement('div'); item.className='tb-chat-message '+(msg.role==='user'?'user':'assistant');
        const head=doc.createElement('div'); head.className='tb-chat-meta'; head.textContent=(msg.role==='user'?'YOU':'TABGES ENGINE')+' · '+new Date(msg.at).toLocaleTimeString();
        const body=doc.createElement('div'); body.className='tb-chat-text'; body.textContent=msg.text;
        item.append(head,body); list.append(item);
      }
      list.scrollTop=list.scrollHeight;
    }
    function drawThreeModel() {
      if (!threeState.ready || !project) return;
      const THREE=threeState.THREE, group=threeState.group;
      while (group.children.length) {
        const child=group.children[group.children.length-1];
        group.remove(child);
        child.traverse?.(node=>{node.geometry?.dispose?.();if(Array.isArray(node.material))node.material.forEach(m=>m.dispose?.());else node.material?.dispose?.();});
      }
      const count=project.storeys, floorHeight=0.62, height=count*floorHeight;
      if(!threeState.userAdjusted)threeState.radius=Math.max(32,height*1.6);
      let width=20, depth=15;
      if (project.footprint) {
        const ratio=project.footprint.widthM/Math.max(.1,project.footprint.depthM);
        if (ratio>=1) { width=20; depth=Math.max(8,20/ratio); }
        else { depth=15; width=Math.max(8,15*ratio); }
      }
      const bodyGeometry=new THREE.BoxGeometry(width,height,depth);
      const bodyMaterial=new THREE.MeshStandardMaterial({color:0x1d668b,roughness:.78,metalness:.08});
      const body=new THREE.Mesh(bodyGeometry,bodyMaterial); body.position.y=height/2; group.add(body);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeometry),new THREE.LineBasicMaterial({color:0x9ad8ef,transparent:true,opacity:.8}));
      edges.position.y=height/2; group.add(edges);
      const points=[];
      for(let level=1;level<count;level++){
        const y=level*floorHeight;
        points.push(-width/2,y,depth/2+.015, width/2,y,depth/2+.015);
        points.push(width/2+.015,y,-depth/2, width/2+.015,y,depth/2);
      }
      if(points.length){const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(points,3));group.add(new THREE.LineSegments(geom,new THREE.LineBasicMaterial({color:0xa7d8ed,transparent:true,opacity:.52})));}
      const selectedY=(Math.max(1,Math.min(count,selectedLevel))-.5)*floorHeight;
      const highlightGeometry=new THREE.BoxGeometry(width*1.012,.045,depth*1.012);
      const highlight=new THREE.Mesh(highlightGeometry,new THREE.MeshBasicMaterial({color:0xffc86d,transparent:true,opacity:.45,depthWrite:false}));
      highlight.position.y=selectedY; group.add(highlight);
      const grid=new THREE.GridHelper(68,34,0x31536b,0x20384d); grid.position.y=-.06; group.add(grid);
      threeState.camera.position.set(threeState.radius*Math.sin(threeState.phi)*Math.sin(threeState.theta),threeState.radius*Math.cos(threeState.phi),threeState.radius*Math.sin(threeState.phi)*Math.cos(threeState.theta));
      threeState.camera.lookAt(0,height/2,0);
      threeState.camera.far=Math.max(300,height*5); threeState.camera.updateProjectionMatrix();
      threeState.renderer.render(threeState.scene,threeState.camera);
      $('tabges3dStatus').textContent='WEBGL 3D · DRAG TO ORBIT · WHEEL TO ZOOM';
    }
    function resizeThree() {
      if(!threeState.ready)return;
      const host=$('tabgesMassViewport'),width=Math.max(260,host.clientWidth||560),height=Math.max(220,host.clientHeight||320);
      threeState.renderer.setSize(width,height,false);
      threeState.camera.aspect=width/height;threeState.camera.updateProjectionMatrix();
      drawThreeModel();
    }
    function initThree(THREE) {
      const host=$('tabgesMassViewport');
      try {
        const canvas=doc.createElement('canvas');canvas.className='tb-webgl-canvas';canvas.setAttribute('aria-label','Interactive 3D conceptual building model');host.replaceChildren(canvas);
        const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'low-power'});
        renderer.setPixelRatio(Math.min(win.devicePixelRatio||1,1.25));renderer.setSize(Math.max(260,host.clientWidth||560),Math.max(220,host.clientHeight||320),false);
        const scene=new THREE.Scene();scene.background=new THREE.Color(0x091321);
        scene.add(new THREE.AmbientLight(0xffffff,.78));
        const light=new THREE.DirectionalLight(0xffffff,1.1);light.position.set(24,35,28);scene.add(light);
        const camera=new THREE.PerspectiveCamera(38,Math.max(260,host.clientWidth||560)/Math.max(220,host.clientHeight||320),.1,1200);
        const group=new THREE.Group();scene.add(group);
        threeState.THREE=THREE;threeState.renderer=renderer;threeState.scene=scene;threeState.camera=camera;threeState.group=group;threeState.ready=true;threeState.failed=false;
        canvas.addEventListener('pointerdown',event=>{threeState.drag={x:event.clientX,y:event.clientY,pointerId:event.pointerId};canvas.setPointerCapture?.(event.pointerId);});
        canvas.addEventListener('pointermove',event=>{if(!threeState.drag)return;const dx=event.clientX-threeState.drag.x,dy=event.clientY-threeState.drag.y;threeState.drag.x=event.clientX;threeState.drag.y=event.clientY;threeState.theta-=dx*.008;threeState.phi=Math.max(.2,Math.min(2.8,threeState.phi+dy*.006));drawThreeModel();});
        const endDrag=()=>{threeState.drag=null;};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
        canvas.addEventListener('wheel',event=>{event.preventDefault();threeState.radius=Math.max(24,Math.min(220,threeState.radius+event.deltaY*.045));threeState.userAdjusted=true;drawThreeModel();},{passive:false});
        if(typeof ResizeObserver!=='undefined'){threeState.resizeObserver=new ResizeObserver(resizeThree);threeState.resizeObserver.observe(host);}else win.addEventListener('resize',resizeThree);
        drawThreeModel();
      } catch(error) {
        threeState.failed=true;threeState.ready=false;
        $('tabges3dStatus').textContent='SVG FALLBACK · WEBGL UNAVAILABLE';
        host.innerHTML=project?makeMassSvg(project,selectedLevel):'<div class="tb-placeholder">3D concept model will appear after a building description.</div>';
      }
    }
    function ensureThree() {
      if(threeState.ready||threeState.failed||threeState.promise)return threeState.promise;
      const libraries=win.TERRAVEX_LIBRARIES;
      if(!libraries||typeof libraries.loadThree!=='function'){
        threeState.failed=true;$('tabges3dStatus').textContent='SVG FALLBACK · 3D LIBRARY NOT AVAILABLE';return Promise.resolve(null);
      }
      threeState.promise=libraries.loadThree().then(THREE=>{initThree(THREE);return THREE;}).catch(()=>{
        threeState.failed=true;$('tabges3dStatus').textContent='SVG FALLBACK · WEBGL LIBRARY UNAVAILABLE';
        if(project)$('tabgesMassViewport').innerHTML=makeMassSvg(project,selectedLevel);
        return null;
      });
      return threeState.promise;
    }
    function renderMassView() {
      if(threeState.ready){drawThreeModel();return;}
      $('tabgesMassViewport').innerHTML=project?makeMassSvg(project,selectedLevel):'<div class="tb-placeholder">3D concept massing will appear after your first instruction.</div>';
      if(!threeState.failed)$('tabges3dStatus').textContent='ISOMETRIC PREVIEW · WEBGL LOADS ON OPEN';
    }
    function renderFloors() {
      const select=$('tabgesFloorSelect'); select.replaceChildren();
      for (const f of project.floors) { const o=doc.createElement('option'); o.value=String(f.level); o.textContent=f.label; select.append(o); }
      selectedLevel=Math.max(1,Math.min(project.storeys,selectedLevel)); select.value=String(selectedLevel);
      const floor=project.floors[selectedLevel-1];
      $('tabgesSelectedFloor').textContent=floor.label.toUpperCase();
      $('tabgesPlanViewport').innerHTML=makePlanSvg(project,selectedLevel);
      renderMassView();
      const metrics=totalMetrics(project);
      $('tabgesFloorSummary').textContent=`${floor.unitsPerFloor} units · ${floor.bedroomsPerUnit||'—'} bedrooms/unit · ${floor.bathroomsPerUnit||'—'} bathrooms/unit`;
    }
    function renderSummary() {
      const m=totalMetrics(project);
      $('tabgesProjectName').value=project.name;
      $('tabgesProjectStatus').textContent='CONCEPT MODEL · '+project.storeys+'/100 STOREYS';
      $('tabgesMetricFloors').textContent=String(m.storeys);
      $('tabgesMetricHeight').textContent=m.heightM.toFixed(1)+' m';
      $('tabgesMetricUnits').textContent=String(m.totalUnits);
      $('tabgesMetricArea').textContent=m.grossFloorAreaM2===null?'—':m.grossFloorAreaM2.toFixed(0)+' m²';
      $('tabgesBuildingType').textContent=TYPE_LABELS[project.buildingType]||project.buildingType;
      $('tabgesDimensionBasis').textContent=project.footprint?'FOOTPRINT ENTERED': 'UNSCALED CONCEPT';
      $('tabgesPlotBasis').textContent=project.plot?`${project.plot.widthM.toFixed(2)} × ${project.plot.depthM.toFixed(2)} m`:'NOT PROVIDED';
      $('tabgesRoofFeatures').textContent=project.roofFeatures.length?project.roofFeatures.join(' · '):'Not specified';
      $('tabgesFloorCount').textContent=project.storeys+' LEVELS';
      const table=$('tabgesSchedule');
      table.innerHTML='<div class="tb-schedule-head"><span>LEVEL</span><span>PROGRAMME</span><span>UNITS</span><span>ROOMS / UNIT</span></div>'+project.floors.map(f=>`<button type="button" class="tb-schedule-row ${f.level===selectedLevel?'active':''}" data-level="${f.level}"><span>${f.level===1?'G':String(f.level).padStart(2,'0')}</span><span>${esc(f.label)}${f.parking?' · Parking':''}${f.lobby?' · Lobby':''}</span><span>${f.unitsPerFloor||'—'}</span><span>${f.bedroomsPerUnit||'—'} bed / ${f.bathroomsPerUnit||'—'} bath</span></button>`).join('');
      table.querySelectorAll('[data-level]').forEach(btn=>btn.addEventListener('click',()=>{selectedLevel=Number(btn.dataset.level);renderFloors();renderSummary();}));
      const checks=validateProject(project);
      $('tabgesValidation').innerHTML=checks.map(item=>`<div class="tb-check ${item.level.toLowerCase().replace(/[^a-z]+/g,'-')}"><b>${esc(item.level)}</b><span>${esc(item.text)}</span></div>`).join('');
    }
    function render() {
      if (!project) {
        $('tabgesProjectName').value='Untitled Building Project';
        $('tabgesProjectStatus').textContent='NO PROJECT CREATED';
        $('tabgesPlanViewport').innerHTML='<div class="tb-placeholder">2D floor plan will appear after your first building instruction.</div>';
        $('tabgesMassViewport').innerHTML='<div class="tb-placeholder">3D massing will appear after your first building instruction.</div>';
        $('tabgesSchedule').innerHTML='<div class="tb-empty">No floor programme yet.</div>';
        $('tabgesValidation').innerHTML='<div class="tb-empty">Project checks will appear here.</div>';
        $('tabgesChatLog').innerHTML='<div class="tb-empty">Start by describing your building in natural language.</div>';
        $('tabgesFloorSelect').innerHTML='<option value="1">Ground Floor</option>';
        $('tabgesMetricFloors').textContent='—'; $('tabgesMetricHeight').textContent='—'; $('tabgesMetricUnits').textContent='—'; $('tabgesMetricArea').textContent='—';
        return;
      }
      renderSummary(); renderFloors(); renderChat(); persist();
    }
    function processMessage(raw) {
      const text=String(raw||'').trim();
      if (!text) return;
      if (!project) project=createProject();
      addMessage('user',text);
      if (/^(undo|undo last|পূর্বের ডিজাইনে ফিরে যাও|আগের পরিবর্তন বাতিল)$/i.test(cleanText(text))) {
        const previous=project.revisions.pop();
        if (previous && previous.snapshot) {
          const messages=project.messages;
          project=clone(previous.snapshot); project.messages=messages;
          addMessage('assistant','The previous design revision has been restored. Review the model and verify the affected floors.');
        } else addMessage('assistant','There is no earlier saved design revision to restore.');
        render(); return;
      }
      const result=parseInstruction(text,project);
      if (!result.recognized) {
        addMessage('assistant',result.reason || 'No model changes were made.');
        statusMessage=result.blocked?'REQUEST BLOCKED':'NEEDS CLARIFICATION';
        $('tabgesEngineStatus').textContent=statusMessage;
        renderChat(); persist(); return;
      }
      const messageSnapshot=clone(project);
      // Keep the pre-command model snapshot for a single-step Undo operation.
      project.revisions.push({at:new Date().toISOString(),snapshot:messageSnapshot});
      project.revisions=project.revisions.slice(-MAX_REVISIONS);
      const updated=result.project;
      updated.messages=project.messages;
      updated.revisions=project.revisions;
      updated.name=project.name;
      updated.id=project.id;
      updated.createdAt=project.createdAt;
      const ops=result.operations.map(op=>{
        if(op.type==='storeys')return `Storeys set to ${op.value}`;
        if(op.type==='range')return `Floors ${op.start}–${op.end} targeted`;
        if(op.type==='building-type')return `Building type: ${TYPE_LABELS[op.value]||op.value}`;
        if(op.type==='units-per-floor')return `${op.value} units/floor on levels ${op.start}–${op.end}`;
        if(op.type==='bedrooms-per-unit')return `${op.value} bedrooms/unit on levels ${op.start}–${op.end}`;
        if(op.type==='bathrooms-per-unit')return `${op.value} bathrooms/unit on levels ${op.start}–${op.end}`;
        if(op.type==='feature')return `${op.feature} added to levels ${op.start}–${op.end}`;
        if(op.type==='plot-dimensions')return 'Plot dimensions recorded';
        if(op.type==='footprint')return 'Building footprint dimensions recorded';
        if(op.type==='floor-height')return `Floor-to-floor height set to ${op.value} m`;
        if(op.type==='roof-program')return `Roof: ${op.value.join(', ')}`;
        return op.type;
      });
      project=updated;
      const metrics=totalMetrics(project);
      addMessage('assistant',`Project updated successfully. ${ops.join('; ')}. Current model: ${getProjectSummary(project)}. Indicative height: ${metrics.heightM.toFixed(1)} m. Geometry remains conceptual until a surveyed footprint and engineering design basis are supplied.`);
      statusMessage='MODEL UPDATED · CONCEPT ONLY';
      $('tabgesEngineStatus').textContent=statusMessage;
      render();
    }

    $('tabgesSend').addEventListener('click',()=>{const input=$('tabgesInput');processMessage(input.value);input.value='';input.focus();});
    $('tabgesInput').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();$('tabgesSend').click();}});
    $('tabgesFloorSelect').addEventListener('change',event=>{selectedLevel=Number(event.target.value)||1;renderFloors();renderSummary();});
    $('tabgesProjectName').addEventListener('change',event=>{if(project){project.name=String(event.target.value||'Untitled Building Project').slice(0,120);persist();}});
    $('tabgesNewProject').addEventListener('click',()=>{
      if(project && project.messages.length && !win.confirm('Start a new TABGES project? The current project remains saved in this browser until replaced by a new project.')) return;
      project=createProject(); selectedLevel=1; addMessage('assistant','New building project created. Describe its type, target storeys, and site/footprint requirements.'); render();
    });
    $('tabgesUndo').addEventListener('click',()=>processMessage('undo'));
    $('tabgesSave').addEventListener('click',()=>{if(project){persist();$('tabgesEngineStatus').textContent='SAVED LOCALLY';}});
    doc.querySelectorAll('[data-tabges-prompt]').forEach(btn=>btn.addEventListener('click',()=>{$('tabgesInput').value=btn.dataset.tabgesPrompt||'';$('tabgesInput').focus();}));
    $('tabgesExportJson').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Building-Project.json',JSON.stringify(project,null,2),'application/json');});
    $('tabgesExportCsv').addEventListener('click',()=>{if(!project)return;const rows=[['Level','Label','Role','Units per floor','Bedrooms per unit','Bathrooms per unit','Parking','Lobby','Balcony'],...project.floors.map(f=>[f.level,f.label,f.role,f.unitsPerFloor,f.bedroomsPerUnit,f.bathroomsPerUnit,f.parking,f.lobby,f.balcony])];fileDownload('TABGES-Floor-Schedule.csv','\uFEFF'+rows.map(r=>r.map(csvEscape).join(',')).join('\r\n'),'text/csv;charset=utf-8');});
    $('tabgesExportDxf').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Concept-Floor-Plan-R12.dxf',makeDxf(project,project.floors[selectedLevel-1]),'application/dxf');});
    $('tabgesExportSvg').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Concept-Floor-Plan.svg',makePlanSvg(project,selectedLevel),'image/svg+xml');});
    $('tabgesExportReport').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Building-Review.html',makeReportHtml(project),'text/html;charset=utf-8');});

    if (!project) {
      $('tabgesChatLog').innerHTML='<div class="tb-empty">Start by describing your building in natural language. Example: “I want a 100-storey residential tower.”</div>';
      $('tabgesPlanViewport').innerHTML='<div class="tb-placeholder">2D floor plan preview will appear after the first instruction.</div>';
      $('tabgesMassViewport').innerHTML='<div class="tb-placeholder">3D concept massing preview will appear after the first instruction.</div>';
    } else {
      addMessage('assistant','Previous TABGES project restored from this browser. Continue by describing the next change.');
      render();
    }
    $('tabgesEngineStatus').textContent=statusMessage;
    if (win.TERRAVEX_TABGES) { win.TERRAVEX_TABGES.enter = () => { if (project) render(); ensureThree(); }; win.TERRAVEX_TABGES.leave = () => {}; }
    win.addEventListener('beforeunload',persist);
    return {getProject:()=>project?clone(project):null, processMessage, save:persist};
  }

  return {
    STORAGE_KEY, MAX_STOREYS, TYPE_LABELS,
    createProject, parseInstruction, totalMetrics, validateProject,
    makePlanSvg, makeMassSvg, makeDxf, makeReportHtml, mount
  };
});
