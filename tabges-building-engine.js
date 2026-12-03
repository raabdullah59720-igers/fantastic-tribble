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
    return normalizeDigits(input).normalize('NFKC').toLowerCase().replace(/[–—]/g, '-').replace(/[×]/g, 'x').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  }
  // Local-first language bridge: common Bangla/Banglish variants + conservative typo correction.
  // It is deliberately bounded. Unclear requests are not guessed into engineering changes.
  const PHRASE_ALIASES = [
    [/\b(bulding|buliding|blding|buidling)\b/gi, ' building '],
    [/\b(flor|florr)\b/gi, ' floor '],
    [/\b(kicthen|kithcen|kitcen)\b/gi, ' kitchen '],
    [/\b(abasik|abashik|abashick|basha bari|bari bari)\b/gi, ' residential '],
    [/\b(comercial|commerical|banijjik|banijjic)\b/gi, ' commercial '],
    [/\b(hospitel|hospitl|hospitality)\b/gi, ' hospital '],
    [/\b(ofice|offce|officee)\b/gi, ' office '],
    [/\b(aprtment|apartmant|appartment|aprtmnt|flatbari)\b/gi, ' apartment '],
    [/\b(bedrom|bedrum|bed room|bed rooms)\b/gi, ' bedroom '],
    [/\b(bathrom|bathrum|bath room|washroom|toilet)\b/gi, ' bathroom '],
    [/\b(baranda|barandah|verandah)\b/gi, ' balcony '],
    [/\b(ranna ghor|rannaghor|khabar toiri ghor)\b/gi, ' kitchen '],
    [/\b(boshar ghor|bosar ghor|drawing room|lounge)\b/gi, ' living room '],
    [/\b(khawar ghor|khabar ghor)\b/gi, ' dining room '],
    [/\b(garaz|garage|car park)\b/gi, ' parking '],
    [/\b(lobi|reception area)\b/gi, ' lobby '],
    [/\b(shiri|siri|stair|stairs)\b/gi, ' staircase '],
    [/\b(lift|elevator)\b/gi, ' elevator '],
    [/\b(chad|chhad|terrace)\b/gi, ' rooftop '],
    [/\b(bagan|green roof)\b/gi, ' garden '],
    [/\b(surjo panel|solar panel)\b/gi, ' solar '],
    [/\b(prottek|protek|protiti|protita|proti|shob|sob|sokol)\b/gi, ' each '],
    [/\b(tolay|tolai|tolae|floor e|floor a|floor-e|tola te)\b/gi, ' floor '],
    [/\b(tola|tala|tolah|talah)\b/gi, ' floor '],
    [/\b(theke|thake)\b/gi, ' theke '],
    [/\b(porjonto|porjonto|projonto)\b/gi, ' through '],
    [/\b(thakbe|thakben|rakhbe|rakhben|rakho|dao|diba|dibey)\b/gi, ' '],
    [/\b(ekta|akta|ekti)\b/gi, ' 1 '],
    [/\b(duita|duta|dui ta|dui-ti|dui)\b/gi, ' 2 '],
    [/\b(tinta|tin ta|tinti|tin)\b/gi, ' 3 '],
    [/\b(charta|char ta|chaar ta|chaar|char)\b/gi, ' 4 '],
    [/\b(panchta|pach ta|panch ta|panch|pach)\b/gi, ' 5 '],
    [/\b(choyta|choy ta|choy)\b/gi, ' 6 '],
    [/\b(satta|sat ta|shat ta|sat)\b/gi, ' 7 '],
    [/\b(at ta|aat ta|aat)\b/gi, ' 8 '],
    [/\b(noyta|noy ta|noy)\b/gi, ' 9 '],
    [/\b(dosh ta|doshta|dosh)\b/gi, ' 10 '],
    [/\b(one|a single)\b/gi, ' 1 '], [/\b(two)\b/gi, ' 2 '], [/\b(three)\b/gi, ' 3 '],
    [/\b(four)\b/gi, ' 4 '], [/\b(five)\b/gi, ' 5 '], [/\b(six)\b/gi, ' 6 '],
    [/\b(seven)\b/gi, ' 7 '], [/\b(eight)\b/gi, ' 8 '], [/\b(nine)\b/gi, ' 9 '], [/\b(ten)\b/gi, ' 10 '],
    [/একটি|একটা/gu, ' 1 '], [/দুইটি|দুইটা|দুই/gu, ' 2 '], [/তিনটি|তিনটা|তিন/gu, ' 3 '],
    [/চারটি|চারটা|চার/gu, ' 4 '], [/পাঁচটি|পাঁচটা|পাঁচ/gu, ' 5 '], [/ছয়টি|ছয়টি|ছয়টা|ছয়টা|ছয়|ছয়/gu, ' 6 '],
    [/সাতটি|সাতটা|সাত/gu, ' 7 '], [/আটটি|আটটা|আট/gu, ' 8 '], [/নয়টি|নয়টি|নয়টা|নয়টা|নয়|নয়/gu, ' 9 '], [/দশটি|দশটা|দশ/gu, ' 10 '],
    [/আবাসিক|বসতবাড়ি|বসতবাড়ি|বাসাবাড়ি|বাসাবাড়ি/gu, ' residential '],
    [/বাণিজ্যিক/gu, ' commercial '], [/হাসপাতাল|ক্লিনিক/gu, ' hospital '], [/অফিস/gu, ' office '],
    [/স্কুল|বিদ্যালয়|বিদ্যালয়/gu, ' school '], [/বিশ্ববিদ্যালয়|বিশ্ববিদ্যালয়|কলেজ/gu, ' university '],
    [/ফ্ল্যাট|অ্যাপার্টমেন্ট|এপার্টমেন্ট/gu, ' apartment '], [/তলায়|তলায়|তলা|ফ্লোর/gu, ' floor '],
    [/প্রতি|প্রতিটি|প্রত্যেক/gu, ' each '], [/নিচতলা|ভূতল/gu, ' ground floor '],
    [/উপরতলা|উপরের তলা/gu, ' upper floor '], [/বেডরুম|শয়নকক্ষ|শয়নকক্ষ/gu, ' bedroom '],
    [/বাথরুম|গোসলখানা/gu, ' bathroom '], [/বারান্দা/gu, ' balcony '], [/রান্নাঘর/gu, ' kitchen '],
    [/বসার ঘর/gu, ' living room '], [/খাবার ঘর/gu, ' dining room '], [/পার্কিং|গাড়ি পার্কিং|গাড়ি পার্কিং/gu, ' parking '],
    [/লবি|রিসেপশন/gu, ' lobby '], [/সিঁড়ি|সিঁড়ি/gu, ' staircase '], [/লিফট/gu, ' elevator '],
    [/ছাদ/gu, ' rooftop '], [/বাগান/gu, ' garden '], [/সোলার|সৌর প্যানেল/gu, ' solar ']
  ];
  const TYPO_VOCABULARY = [
    'building','residential','commercial','office','hotel','hospital','school','university','industrial',
    'apartment','apartments','bedroom','bedrooms','bathroom','bathrooms','kitchen','living','dining','room',
    'parking','lobby','entrance','balcony','staircase','elevator','floor','floors','storey','storeys',
    'rooftop','garden','solar','plot','footprint','meter','meters','metre','metres','classroom','laboratory',
    'library','ward','icu','reception','conference','gym','cafeteria','storage','laundry','prayer','basement','facade'
  ];
  function editDistance(a, b) {
    if (Math.abs(a.length-b.length)>2) return 99;
    const row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      let prev=row[0]; row[0]=i;
      for(let j=1;j<=b.length;j++){
        const old=row[j]; row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=old;
      }
    }
    return row[b.length];
  }
  function canonicalizeInstruction(input) {
    let text=cleanText(input);
    for(const [pattern,replacement] of PHRASE_ALIASES) text=text.replace(pattern,replacement);
    text=text.replace(/(\d+)\s*(?:টি|টা)\s*(floor|apartment|bedroom|bathroom)/g,'$1 $2');
    const corrections=[];
    text=text.replace(/[\p{L}]+/gu, token=>{
      if(token.length<5 || TYPO_VOCABULARY.includes(token)) return token;
      const limit=token.length>=9?2:1;
      let best=99, candidate=null, tied=false;
      for(const word of TYPO_VOCABULARY){
        if(Math.abs(word.length-token.length)>limit) continue;
        const distance=editDistance(token,word);
        if(distance<best){best=distance;candidate=word;tied=false;}
        else if(distance===best){tied=true;}
      }
      if(candidate && best>0 && best<=limit && !tied){corrections.push({from:token,to:candidate});return candidate;}
      return token;
    });
    text=text.replace(/\s+/g,' ').trim();
    return {text,corrections};
  }
  function countNearTerm(text, term) {
    const before=new RegExp('(?:^|\\b)(\\d{1,2})\\s*(?:(?:ta|ti|of|no|টি|টা)\\s*)?$').exec(text.slice(0,Math.max(0,text.indexOf(term))).slice(-32));
    if(before) return Number(before[1]);
    const after=new RegExp('^\\s*(\\d{1,2})\\s*(?:(?:ta|ti|no|টি|টা)\\b)?').exec(text.slice(text.indexOf(term)+term.length));
    return after?Number(after[1]):1;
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
      notes: [],
      spaces: []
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
      designStyle: null,
      facadeMaterial: null,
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
      floor.spaces = Array.isArray(floor.spaces) ? floor.spaces : [];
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
      /\b(?:floors?|levels?)\s*(\d{1,3})\s*(?:to|through|-)\s*(?:floors?|levels?)\s*(\d{1,3})\b/,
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
  function parseSingleFloor(text) {
    const patterns=[/\b(?:on|at|for|in)\s+(?:the\s+)?(?:floor|level|storey)\s*(?:no\.?\s*)?(\d{1,3})\b/i,/\b(?:floor|level)\s*(?:no\.?\s*)?(\d{1,3})\b/i,/\b(\d{1,3})(?:st|nd|rd|th)\s+floor\b/i];
    for(const re of patterns){const m=text.match(re);if(m)return Number(m[1]);}
    return null;
  }
  function resolveScope(text, project, range) {
    if (range) return {start:range.start, end:range.end};
    if (/\b(ground floor|ground level|ground)\b/.test(text) || /নিচতলা|ভূতল/.test(text)) return {start:1,end:1};
    if (/\b(top floor|highest floor|penthouse level)\b/.test(text)) return {start:project.storeys,end:project.storeys};
    const single=parseSingleFloor(text);
    if(single!==null) return {start:single,end:single};
    if (/\b(each floor|every floor|all floors|typical floor|per floor|on every floor|prottek floor|proti tolay)\b/.test(text) || /প্রতি তলা|প্রতিটি তলা/.test(text)) {
      return {start: project.storeys > 1 ? 2 : 1, end:project.storeys};
    }
    const saved = project.activeScope;
    if (saved && Number.isInteger(saved.start) && Number.isInteger(saved.end)) return {start:Math.max(1,Math.min(project.storeys,saved.start)),end:Math.max(1,Math.min(project.storeys,saved.end))};
    return {start:1,end:project.storeys};
  }
  function parseInstruction(raw, currentProject) {
    const sourceText = String(raw == null ? '' : raw);
    const interpreted = canonicalizeInstruction(sourceText);
    const text = interpreted.text;
    const project = currentProject ? clone(currentProject) : createProject();
    project.designStyle = project.designStyle || null;
    project.facadeMaterial = project.facadeMaterial || null;
    for (const floor of (project.floors || [])) floor.spaces = Array.isArray(floor.spaces) ? floor.spaces : [];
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
        const removedLevels = project.floors.slice(requestedStoreys).some(f => f.unitsPerFloor || f.bedroomsPerUnit || f.bathroomsPerUnit || f.parking || f.lobby || f.entrance || f.balcony || (f.spaces||[]).length);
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

    const singleFloor=parseSingleFloor(text);
    if(singleFloor!==null && !range && singleFloor>project.storeys) return {recognized:false,blocked:true,reason:`Floor ${singleFloor} is outside the current ${project.storeys}-storey project. Increase the building storeys first; no model changes were applied.`,operations:[],interpretation:interpreted};
    const explicitScopeCue = !!range || singleFloor!==null || /\b(ground floor|ground level|ground|top floor|highest floor|penthouse level|each floor|every floor|all floors|typical floor|per floor|on every floor|prottek floor|proti tolay)\b/.test(text) || /নিচতলা|ভূতল|প্রতি তলা|প্রতিটি তলা/.test(text);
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

    const spaceRules = [
      ['kitchen','Kitchen',/\bkitchen\b/],['living-room','Living room',/\bliving room\b/],['dining-room','Dining room',/\bdining room\b/],
      ['study-room','Study room',/\bstudy room\b|\bstudy\b/],['classroom','Classroom',/\bclassrooms?\b/],['laboratory','Laboratory',/\blaborator(?:y|ies)\b|\blab\b/],
      ['library','Library',/\blibrar(?:y|ies)\b/],['ward','Patient ward',/\bwards?\b/],['icu','ICU',/\bicu\b/],
      ['operating-theatre','Operating theatre',/\boperating theatre\b|\boperation theatre\b|\boperating room\b/],
      ['consultation-room','Consultation room',/\bconsult(?:ation|ing) room\b/],['conference-room','Conference room',/\bconference room\b|\bmeeting room\b/],
      ['reception','Reception',/\breception\b/],['gym','Gym / fitness room',/\bgym\b|\bfitness room\b/],['cafeteria','Cafeteria',/\bcafeteria\b|\bcanteen\b/],
      ['storage','Storage room',/\bstorage room\b|\bstore room\b/],['laundry','Laundry',/\blaundry\b/],['server-room','Server room',/\bserver room\b/],
      ['prayer-room','Prayer room',/\bprayer room\b|\bprayer space\b/],['shop','Shop / retail unit',/\bshops?\b|\bretail unit\b/]
    ];
    const removeSpace = /\b(remove|delete|clear| বাদ দাও|bad dao|baad dao|sorai|soriye dao)\b/.test(text);
    const perUnitSpace = /\b(per apartment|each apartment|per unit|each unit|in every apartment|inside each flat)\b|প্রতি অ্যাপার্টমেন্ট/.test(text);
    for (const [type,label,re] of spaceRules) {
      if (!re.test(text)) continue;
      const termMatch=text.match(re); const term=termMatch?termMatch[0]:'';
      const quantity=term?countNearTerm(text,term):1;
      const spaceTarget=perUnitSpace && scope.start===1 && project.storeys>1 ? {start:2,end:project.storeys} : scope;
      for(let level=spaceTarget.start;level<=spaceTarget.end;level++){
        const floor=project.floors[level-1]; floor.spaces=Array.isArray(floor.spaces)?floor.spaces:[];
        const existing=floor.spaces.find(space=>space.type===type && !!space.perUnit===!!perUnitSpace);
        if(removeSpace){floor.spaces=floor.spaces.filter(space=>!(space.type===type && !!space.perUnit===!!perUnitSpace));}
        else if(existing){existing.count=quantity;existing.label=label;}
        else floor.spaces.push({type,label,count:quantity,perUnit:perUnitSpace});
      }
      operations.push({type:'space',spaceType:type,label,count:quantity,perUnit:perUnitSpace,start:spaceTarget.start,end:spaceTarget.end,removed:removeSpace});
    }

    const styleRules=[['Modern',/\b(modern|contemporary)\b|আধুনিক/],['Minimalist',/\b(minimalist|minimal)\b/],['Futuristic',/\b(futuristic|sci[- ]?fi)\b/],['Classic',/\b(classical|classic|neoclassical)\b/],['Traditional',/\btraditional|heritage\b|ঐতিহ্যবাহী/],['Brutalist',/\bbrutalist\b/]];
    for(const [style,re] of styleRules) if(re.test(text)){project.designStyle=style;operations.push({type:'design-style',value:style});break;}
    const facadeRules=[['Glass',/\b(glass facade|glass curtain wall|curtain wall)\b/],['Brick',/\b(brick facade|brick cladding)\b/],['Concrete',/\b(concrete facade|exposed concrete)\b/],['Stone',/\b(stone facade|stone cladding)\b/],['Timber',/\b(timber facade|wood cladding)\b/]];
    for(const [material,re] of facadeRules) if(re.test(text)){project.facadeMaterial=material;operations.push({type:'facade-material',value:material});break;}

    if (!operations.length) {
      return {recognized:false, blocked:false, reason:'I could not safely map that message to a supported building instruction. No project changes were applied. I can currently understand common building terms, supported room programmes, floor ranges, dimensions and style requests in English, Bangla and common Romanised Bangla. Try a shorter instruction or specify the floor/space you mean.', operations:[], interpretation:interpreted};
    }
    project.updatedAt = new Date().toISOString();
    project.lastCommandStatus = 'CONCEPT MODEL UPDATED';
    return {recognized:true, blocked:false, project, operations, scope, interpretation:interpreted};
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
      totalProgrammedSpaces:floors.reduce((n,f)=>n+(f.spaces||[]).reduce((sum,sp)=>sum+Number(sp.count||0),0),0),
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
    const spaceLabel=(floor.spaces||[]).map(sp=>`${sp.count||1} × ${sp.label}${sp.perUnit?' / unit':''}`).join(' · ');
    const spaceMarkup=spaceLabel?`<text class="tb-plan-space" x="28" y="345">PROGRAMMED SPACES: ${esc(spaceLabel).slice(0,180)}</text>`:'';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Schematic floor plan for ${esc(floor.label)}"><style>.tb-plan-shell{fill:#142e44;stroke:#83a9c6;stroke-width:3}.tb-plan-unit{fill:#173d56;stroke:#5c95b7;stroke-width:1.3}.tb-plan-zone{fill:#1c3b52;stroke:#5c95b7;stroke-width:1.4;stroke-dasharray:5 4}.tb-plan-core{fill:#153a4c;stroke:#58c6d9;stroke-width:2}.tb-plan-title{font:800 13px Arial;letter-spacing:1.5px;fill:#d5eaf8}.tb-plan-note{font:800 10px Arial;fill:#88a5ba}.tb-plan-small{font:9px Arial;fill:#91b7cb}.tb-plan-core-label{font:800 10px Arial;fill:#c9f1f2}.tb-plan-space{font:8px Arial;fill:#a8cce0}text:not(.tb-plan-title):not(.tb-plan-note):not(.tb-plan-small):not(.tb-plan-core-label){font:800 10px Arial;fill:#e4f0f7}</style><rect width="${w}" height="${h}" fill="#091321"/><text class="tb-plan-title" x="28" y="30">${esc(floor.label.toUpperCase())} · SCHEMATIC PLAN</text><rect class="tb-plan-shell" x="${x}" y="${y}" width="${pw}" height="${ph}" rx="6"/>${rooms.join('')}${spaceMarkup}<rect class="tb-plan-core" x="${x+pw/2-42}" y="${y+ph/2-38}" width="84" height="76" rx="5"/><text class="tb-plan-core-label" x="${x+pw/2}" y="${y+ph/2-5}" text-anchor="middle">CORE</text><text class="tb-plan-small" x="${x+pw/2}" y="${y+ph/2+12}" text-anchor="middle">LIFT / STAIR</text><text class="tb-plan-note" x="28" y="365">${esc(labels.join(' · ') || 'CONCEPT ZONING')} · NOT A DIMENSIONED CONSTRUCTION PLAN</text></svg>`;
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
  function makeMassWireSvg(project, selectedLevel) {
    const count=project.storeys, left=150, top=42, frontW=245, sideW=85, depthY=38, bottom=310, height=bottom-top;
    const lines=[];const step=Math.max(1,Math.ceil(count/100));
    for(let i=1;i<count;i+=step){const yy=bottom-(i/count)*height;lines.push(`<line x1="${left}" y1="${yy}" x2="${left+frontW}" y2="${yy}"/><line x1="${left+frontW}" y1="${yy}" x2="${left+frontW+sideW}" y2="${yy-depthY}"/>`);}
    const cols=[];for(let i=0;i<=4;i++){const x=left+i*frontW/4;cols.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}"/>`);}
    const y=bottom-(Math.max(1,Math.min(count,selectedLevel))/count)*height;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360" role="img" aria-label="Building wireframe with ${count} storeys"><rect width="600" height="360" fill="#07111d"/><g fill="none" stroke="#59d9ff" stroke-width="1.3"><path d="M${left} ${top} H${left+frontW} L${left+frontW+sideW} ${top-depthY} H${left+sideW} Z M${left} ${top} V${bottom} H${left+frontW} V${top} M${left+frontW} ${top} L${left+frontW+sideW} ${top-depthY} V${bottom-depthY} L${left+frontW} ${bottom}"/>${lines.join('')}${cols.join('')}<path d="M${left+frontW/2} ${top} V${bottom} M${left+frontW} ${top+height/2} L${left+frontW+sideW} ${top+height/2-depthY}" stroke="#8eeaff"/></g><line x1="${left-10}" y1="${y}" x2="${left+frontW+sideW+10}" y2="${y-depthY/2}" stroke="#ffc86d" stroke-width="3" stroke-dasharray="6 4"/><text x="24" y="334" fill="#b7d7e8" font-family="Arial" font-size="12">${count} STOREYS · WIREFRAME CONCEPT · SELECTED LEVEL ${selectedLevel}</text></svg>`;
  }

  function makeDxf(project, floor) {
    const w = project.footprint ? project.footprint.widthM*1000 : 24000;
    const d = project.footprint ? project.footprint.depthM*1000 : 18000;
    const label = 'TABGES CONCEPT ONLY - NOT FOR CONSTRUCTION';
    const entities = [
      `0\nLINE\n8\nTABGES-OUTLINE\n10\n0\n20\n0\n30\n0\n11\n${w}\n21\n0\n31\n0\n0\nLINE\n8\nTABGES-OUTLINE\n10\n${w}\n20\n0\n30\n0\n11\n${w}\n21\n${d}\n31\n0\n0\nLINE\n8\nTABGES-OUTLINE\n10\n${w}\n20\n${d}\n30\n0\n11\n0\n21\n${d}\n31\n0\n0\nLINE\n8\nTABGES-OUTLINE\n10\n0\n20\n${d}\n30\n0\n11\n0\n21\n0\n31\n0\n`,
      `0\nLINE\n8\nTABGES-CORE\n10\n${w*.42}\n20\n${d*.38}\n30\n0\n11\n${w*.58}\n21\n${d*.62}\n31\n0\n`,
      `0\nTEXT\n8\nTABGES-NOTES\n10\n0\n20\n${d+1200}\n30\n0\n40\n500\n1\n${label}\n`,
      `0\nTEXT\n8\nTABGES-NOTES\n10\n0\n20\n${d+500}\n30\n0\n40\n350\n1\n${project.storeys} STOREYS - ${String(floor.label).replace(/[^A-Za-z0-9 -]/g,' ')}\n`,
      ...(floor.spaces||[]).map((sp,i)=>`0\nTEXT\n8\nTABGES-SPACE-NOTES\n10\n0\n20\n${d+1800+i*420}\n30\n0\n40\n300\n1\n${Number(sp.count)||1} X ${String(sp.label).replace(/[^A-Za-z0-9 -]/g,' ')}${sp.perUnit?' PER UNIT':''}\n`)
    ].join('');
    return `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`;
  }
  function makeObj(project) {
    const floorHeight=Number(project.floorToFloorM)||DEFAULT_FLOOR_HEIGHT;
    const width=project.footprint?project.footprint.widthM:20;
    const depth=project.footprint?project.footprint.depthM:15;
    const totalHeight=project.storeys*floorHeight;
    const vertices=[]; const faces=[]; const materials=[];
    function box(name,x0,y0,z0,x1,y1,z1,material){
      const base=vertices.length+1;
      vertices.push([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);
      faces.push({name,material,items:[[1,2,3,4],[5,8,7,6],[1,5,6,2],[2,6,7,3],[3,7,8,4],[5,1,4,8]].map(face=>face.map(i=>base+i-1))});
      materials.push(material);
    }
    box('Building_Concept_Mass',-width/2,0,-depth/2,width/2,totalHeight,depth/2,'BuildingMass');
    const slabT=Math.max(.12,Math.min(.25,floorHeight*.06));
    for(let level=1;level<project.storeys;level++){
      const y=level*floorHeight-slabT/2;
      box('Floor_Slab_'+level,-width/2,y,-depth/2,width/2,y+slabT,depth/2,'FloorSlab');
    }
    const coreW=Math.min(width*.22,4.2), coreD=Math.min(depth*.22,4.2);
    box('Vertical_Core_Concept',-coreW/2,0,-coreD/2,coreW/2,totalHeight,coreD/2,'Core');
    const lines=[`# TERRAVEX TABGES ${project.storeys}-storey conceptual massing export`,`# Project: ${String(project.name||'Untitled Building').replace(/[\r\n]/g,' ')}`,`# Units: metres where site footprint/floor height are supplied; default footprint is assumed concept dimensions.`,`# Footprint supplied: ${project.footprint?'YES':'NO - 20m x 15m placeholder used'}`,`# NOT A CONSTRUCTION MODEL · no structural member sizing or FEM validation`,`mtllib TABGES-Building-Concept.mtl`];
    for(const v of vertices) lines.push(`v ${v[0].toFixed(4)} ${v[1].toFixed(4)} ${v[2].toFixed(4)}`);
    for(const item of faces){lines.push(`o ${item.name}`,'usemtl '+item.material);for(const face of item.items)lines.push('f '+face.join(' '));}
    return lines.join('\n')+'\n';
  }
  function makeMtl() {
    return ['# TABGES conceptual materials','newmtl BuildingMass','Ka 0.08 0.16 0.22','Kd 0.10 0.38 0.56','Ks 0.18 0.18 0.18','Ns 30','', 'newmtl FloorSlab','Ka 0.12 0.16 0.18','Kd 0.35 0.48 0.55','Ks 0.10 0.10 0.10','Ns 18','', 'newmtl Core','Ka 0.07 0.15 0.18','Kd 0.18 0.60 0.62','Ks 0.12 0.12 0.12','Ns 22',''].join('\n');
  }

  function makeReportHtml(project) {
    const metrics=totalMetrics(project), checks=validateProject(project);
    const floorRows=project.floors.map(f=>{const spaces=(f.spaces||[]).map(sp=>`${sp.count||1} × ${esc(sp.label)}${sp.perUnit?' / unit':''}`).join('; ');return `<tr><td>${f.level}</td><td>${esc(f.label)}</td><td>${f.unitsPerFloor}</td><td>${f.bedroomsPerUnit}</td><td>${f.bathroomsPerUnit}</td><td>${[f.parking?'Parking':'',f.lobby?'Lobby':'',f.entrance?'Entrance':'',f.balcony?'Balcony':'',spaces].filter(Boolean).join('; ')||'—'}</td></tr>`;}).join('');
    const conversation=(project.messages||[]).slice(-40).map(m=>`<li><b>${m.role==='user'?'Instruction':'TABGES response'}:</b> ${esc(m.text)}</li>`).join('');
    const revisions=(project.revisions||[]).slice(-20).map((r,i)=>`<li>Revision ${i+1} · ${esc(r.at||'')}</li>`).join('');
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(project.name)} · TABGES Final Report</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1100px;margin:30px auto;padding:0 20px;color:#17212c}h1,h2{color:#17476b}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd4dc;padding:7px;text-align:left;vertical-align:top}th{background:#eef3f7}.warn{color:#8b5700}.fail{color:#a20c21}.muted{color:#546273}.actions{position:sticky;top:0;background:#fff;padding:10px 0;border-bottom:1px solid #ccd4dc}@media print{.actions{display:none}body{margin:0;max-width:none}h2{break-after:avoid}tr{break-inside:avoid}}</style></head><body><div class="actions"><button onclick="window.print()">Print / Save as PDF</button> <span class="muted">Choose “Save as PDF” in your browser print dialog.</span></div><h1>TERRAVEX TABGES · Building Design Review Report</h1><h2>${esc(project.name)}</h2><p class="muted">Generated ${new Date().toLocaleString()} · Status: CONCEPT / SCHEMATIC · Not for construction.</p><h2>1. Project Summary</h2><p>Type: ${esc(TYPE_LABELS[project.buildingType]||project.buildingType)} · Storeys: ${metrics.storeys} · Indicative height: ${metrics.heightM.toFixed(2)} m (floor-to-floor ${project.floorToFloorM} m).</p><p>Architectural style: ${esc(project.designStyle||'Not specified')} · Facade material: ${esc(project.facadeMaterial||'Not specified')}.</p><p>Plot: ${project.plot?project.plot.widthM.toFixed(2)+' m × '+project.plot.depthM.toFixed(2)+' m':'Not supplied'} · Building footprint: ${project.footprint?project.footprint.widthM.toFixed(2)+' m × '+project.footprint.depthM.toFixed(2)+' m':'Not supplied; concept placeholder used for massing export'}.</p><p>Units: ${metrics.totalUnits} · Bedrooms: ${metrics.totalBedrooms} · Bathrooms: ${metrics.totalBathrooms} · Programmed spaces: ${metrics.totalProgrammedSpaces} · Gross floor area: ${metrics.grossFloorAreaM2===null?'Not calculated':metrics.grossFloorAreaM2.toFixed(2)+' m² (simple footprint × storeys only)'}.</p><h2>2. Floor-by-Floor Programme</h2><table><thead><tr><th>Level</th><th>Label</th><th>Units/floor</th><th>Bedrooms/unit</th><th>Bathrooms/unit</th><th>Features / spaces</th></tr></thead><tbody>${floorRows}</tbody></table><h2>3. Validation and Outstanding Work</h2><ul>${checks.map(x=>`<li class="${x.level==='FAIL'?'fail':'warn'}"><b>${x.level}</b> — ${esc(x.text)}</li>`).join('')}</ul><h2>4. Recent Conversation / Design Brief</h2><ul>${conversation||'<li>No instructions recorded.</li>'}</ul><h2>5. Revision History</h2><ul>${revisions||'<li>No saved revision snapshots.</li>'}</ul><h2>6. Engineering Release Boundary</h2><p><b>This report is not a construction document, permit, certified design or engineering approval.</b> The local language interpreter is a bounded, typo-tolerant phrase interpreter. It can normalize common English, Bangla and Romanised Bangla phrasing; it is not an unrestricted AI model and may not understand every language or ambiguous request.</p><p>The 2D plans and exported OBJ are schematic concept geometry. This release does not execute structural FEM, member/reinforcement design, geotechnical/foundation design, MEP routing, fire/life-safety code verification, authority compliance or construction approval. Missing inputs are not inferred as verified facts. Independent checking by qualified professionals and approval by the relevant authority are required before use for construction.</p><p class="muted">Project data is stored locally in this browser unless separately exported. This report was generated from the currently saved TABGES project state.</p></body></html>`;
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
    const threeState = {promise:null,ready:false,failed:false,THREE:null,renderer:null,scene:null,camera:null,group:null,resizeObserver:null,theta:0.72,phi:1.12,radius:52,userAdjusted:false,drag:null,wireframe:false};

    function loadProject(w) {
      try {
        const raw = w.localStorage && w.localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.schemaVersion !== 1 || !Number.isInteger(parsed.storeys) || parsed.storeys < 1 || parsed.storeys > MAX_STOREYS) return null;
        parsed.floors = Array.isArray(parsed.floors) ? parsed.floors : [makeFloor(1)];
        parsed.designStyle = parsed.designStyle || null; parsed.facadeMaterial = parsed.facadeMaterial || null;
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
      const body=new THREE.Mesh(bodyGeometry,bodyMaterial); body.position.y=height/2; body.visible=!threeState.wireframe; group.add(body);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeometry),new THREE.LineBasicMaterial({color:threeState.wireframe?0x72e6ff:0x9ad8ef,transparent:true,opacity:.92}));
      edges.position.y=height/2; group.add(edges);
      if(threeState.wireframe){
        const framePts=[]; const xs=[-width/2,-width/4,0,width/4,width/2], zs=[-depth/2,-depth/4,0,depth/4,depth/2];
        for(const x of xs) for(const z of zs){framePts.push(x,0,z,x,height,z);}
        for(let level=1;level<=count;level++){const y=level*floorHeight;for(const x of xs){framePts.push(x,y,-depth/2,x,y,depth/2);}for(const z of zs){framePts.push(-width/2,y,z,width/2,y,z);}}
        const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(framePts,3));group.add(new THREE.LineSegments(fg,new THREE.LineBasicMaterial({color:0x54d8ff,transparent:true,opacity:.78})));
      }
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
      $('tabges3dStatus').textContent=(threeState.wireframe?'WIREFRAME MODE · ':'SOLID MODE · ')+'WEBGL 3D · DRAG TO ORBIT · WHEEL TO ZOOM';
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
        if(project)$('tabgesMassViewport').innerHTML=threeState.wireframe?makeMassWireSvg(project,selectedLevel):makeMassSvg(project,selectedLevel);
        return null;
      });
      return threeState.promise;
    }
    function renderMassView() {
      if(threeState.ready){drawThreeModel();return;}
      $('tabgesMassViewport').innerHTML=project?(threeState.wireframe?makeMassWireSvg(project,selectedLevel):makeMassSvg(project,selectedLevel)):'<div class="tb-placeholder">3D concept massing will appear after your first instruction.</div>';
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
      const spaces=(floor.spaces||[]).map(sp=>`${sp.count||1} ${sp.label}${sp.perUnit?' / unit':''}`).join(', ');
      $('tabgesFloorSummary').textContent=`${floor.unitsPerFloor} units · ${floor.bedroomsPerUnit||'—'} bedrooms/unit · ${floor.bathroomsPerUnit||'—'} bathrooms/unit${spaces?' · '+spaces:''}`;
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
      if($('tabgesDesignPreferences')) $('tabgesDesignPreferences').textContent=[project.designStyle,project.facadeMaterial?project.facadeMaterial+' facade':null].filter(Boolean).join(' · ')||'Not specified';
      $('tabgesFloorCount').textContent=project.storeys+' LEVELS';
      const table=$('tabgesSchedule');
      table.innerHTML='<div class="tb-schedule-head"><span>LEVEL</span><span>PROGRAMME</span><span>UNITS</span><span>ROOMS / SPACES</span></div>'+project.floors.map(f=>{const spaceText=(f.spaces||[]).map(sp=>`${sp.count||1}×${esc(sp.label)}${sp.perUnit?'/unit':''}`).join(', ');return `<button type="button" class="tb-schedule-row ${f.level===selectedLevel?'active':''}" data-level="${f.level}"><span>${f.level===1?'G':String(f.level).padStart(2,'0')}</span><span>${esc(f.label)}${f.parking?' · Parking':''}${f.lobby?' · Lobby':''}</span><span>${f.unitsPerFloor||'—'}</span><span>${f.bedroomsPerUnit||'—'} bed / ${f.bathroomsPerUnit||'—'} bath${spaceText?' · '+spaceText:''}</span></button>`;}).join('');
      table.querySelectorAll('[data-level]').forEach(btn=>btn.addEventListener('click',()=>{selectedLevel=Number(btn.dataset.level);project.activeScope={start:selectedLevel,end:selectedLevel};renderFloors();renderSummary();persist();}));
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
        if(op.type==='space')return `${op.removed?'Removed':'Programmed'} ${op.count} ${op.label}${op.perUnit?' per unit':''} on floors ${op.start}–${op.end}`;
        if(op.type==='design-style')return `Architectural style preference: ${op.value}`;
        if(op.type==='facade-material')return `Facade material preference: ${op.value}`;
        return op.type;
      });
      project=updated;
      if(result.scope && result.scope.start===result.scope.end) selectedLevel=result.scope.start;
      const metrics=totalMetrics(project);
      const correctionNote=result.interpretation&&result.interpretation.corrections&&result.interpretation.corrections.length?` I interpreted likely spelling variants: ${result.interpretation.corrections.map(c=>c.from+' → '+c.to).join(', ')}.`:'';
      addMessage('assistant',`Project updated successfully. ${ops.join('; ')}. Current model: ${getProjectSummary(project)}. Indicative height: ${metrics.heightM.toFixed(1)} m.${correctionNote} Geometry remains conceptual until a surveyed footprint and engineering design basis are supplied.`);
      statusMessage='MODEL UPDATED · CONCEPT ONLY';
      $('tabgesEngineStatus').textContent=statusMessage;
      render();
    }

    $('tabgesSend').addEventListener('click',()=>{const input=$('tabgesInput');processMessage(input.value);input.value='';input.focus();});
    $('tabgesInput').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();$('tabgesSend').click();}});
    $('tabgesFloorSelect').addEventListener('change',event=>{selectedLevel=Number(event.target.value)||1;if(project)project.activeScope={start:selectedLevel,end:selectedLevel};renderFloors();renderSummary();persist();});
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
    if($('tabgesExportObj')) $('tabgesExportObj').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Building-Concept.obj',makeObj(project),'text/plain;charset=utf-8');});
    if($('tabgesExportMtl')) $('tabgesExportMtl').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Building-Concept.mtl',makeMtl(),'text/plain;charset=utf-8');});
    $('tabgesExportReport').addEventListener('click',()=>{if(!project)return;fileDownload('TABGES-Final-Building-Report.html',makeReportHtml(project),'text/html;charset=utf-8');});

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
    const runtime={getProject:()=>project?clone(project):null,processMessage,save:persist,refresh:render,selectLevel(level){if(!project)return false;const n=Math.max(1,Math.min(project.storeys,Number(level)||1));selectedLevel=n;$('tabgesFloorSelect').value=String(n);renderFloors();return true;},setWireframe(enabled){threeState.wireframe=!!enabled;if(threeState.ready)drawThreeModel();else renderMassView();return threeState.wireframe;},getSelectedLevel:()=>selectedLevel,applyProjectPatch(patch,userText,assistantText){
      if(!patch||typeof patch!=='object'||Array.isArray(patch))return {ok:false,reason:'AI patch is not a valid object.'};
      const base=project?clone(project):createProject();
      const next=clone(base);
      const allowedTypes=['residential','commercial','office','hotel','healthcare','education','industrial','mixed'];
      const bounded=(v,min,max)=>Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;
      if(patch.storeys!==undefined){if(!Number.isInteger(Number(patch.storeys))||!bounded(patch.storeys,1,100))return {ok:false,reason:'Storey count must be an integer from 1 to 100.'};const target=Number(patch.storeys);if(target<next.storeys&&next.floors.slice(target).some(f=>f.unitsPerFloor||f.spaces?.length||f.parking||f.lobby||f.entrance||f.balcony))return {ok:false,reason:'Reducing the storey count would remove configured floor data. Confirm this reduction explicitly in a separate instruction.'};resizeFloors(next,target);}
      if(patch.name!==undefined)next.name=String(patch.name).slice(0,120);
      if(patch.buildingType!==undefined){if(!allowedTypes.includes(patch.buildingType))return {ok:false,reason:'Unsupported building type in AI patch.'};next.buildingType=patch.buildingType;}
      if(patch.floorToFloorM!==undefined){if(!bounded(patch.floorToFloorM,2,8))return {ok:false,reason:'Floor-to-floor height must be between 2 and 8 metres.'};next.floorToFloorM=Number(patch.floorToFloorM);}
      for(const key of ['plot','footprint'])if(patch[key]!==undefined){const v=patch[key];if(!v||!bounded(v.widthM,1,500)||!bounded(v.depthM,1,500))return {ok:false,reason:`${key} dimensions must be between 1 and 500 metres.`};next[key]={widthM:Number(v.widthM),depthM:Number(v.depthM)};}
      for(const key of ['designStyle','facadeMaterial'])if(patch[key]!==undefined)next[key]=String(patch[key]).slice(0,80);
      if(Array.isArray(patch.roofFeatures))next.roofFeatures=[...new Set(patch.roofFeatures.map(x=>String(x).slice(0,80)))].slice(0,20);
      const boolFields=['parking','lobby','entrance','balcony','liftCore','stairCore'];
      if(Array.isArray(patch.floors)){for(const fp of patch.floors){const level=Number(fp.level);if(!Number.isInteger(level)||level<1||level>next.storeys)continue;const f=next.floors[level-1];for(const k of ['label','role'])if(fp[k]!==undefined)f[k]=String(fp[k]).slice(0,80);for(const k of ['unitsPerFloor','bedroomsPerUnit','bathroomsPerUnit'])if(fp[k]!==undefined){const max=k==='unitsPerFloor'?200:12;if(!Number.isInteger(Number(fp[k]))||!bounded(fp[k],0,max))return {ok:false,reason:`Invalid ${k} value on floor ${level}.`};f[k]=Number(fp[k]);}for(const k of boolFields)if(fp[k]!==undefined)f[k]=!!fp[k];if(Array.isArray(fp.spaces)){const types=['kitchen','living-room','dining-room','study-room','classroom','laboratory','library','ward','icu','operating-theatre','consultation-room','conference-room','reception','gym','cafeteria','storage','laundry','server-room','prayer-room','shop'];const clean=[];for(const sp of fp.spaces.slice(0,40)){if(!types.includes(sp.type)||!bounded(sp.count??1,1,100))continue;clean.push({type:sp.type,label:String(sp.label||sp.type).slice(0,80),count:Number(sp.count||1),perUnit:!!sp.perUnit});}f.spaces=clean;}}}
      next.updatedAt=new Date().toISOString();next.lastCommandStatus='AI-ASSISTED CONCEPT PATCH';
      if(project){project.revisions.push({at:new Date().toISOString(),snapshot:clone(project)});project.revisions=project.revisions.slice(-MAX_REVISIONS);}
      project=next;if(userText)addMessage('user',String(userText).slice(0,1800));if(assistantText)addMessage('assistant',String(assistantText).slice(0,1800));selectedLevel=Math.min(selectedLevel,project.storeys);render();return {ok:true,project:clone(project)};
    }};
    win.TERRAVEX_TABGES_RUNTIME=runtime;
    return runtime;
  }

  return {
    STORAGE_KEY, MAX_STOREYS, TYPE_LABELS,
    createProject, parseInstruction, totalMetrics, validateProject,
    canonicalizeInstruction, makePlanSvg, makeMassSvg, makeMassWireSvg, makeDxf, makeObj, makeMtl, makeReportHtml, mount
  };
});
