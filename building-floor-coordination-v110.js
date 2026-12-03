/* TERRAVEX Building Floor Coordination v110
 * Additive review/export layer. Does not patch or replace existing geometry or foundation engines.
 * All dimensions are derived from the active Section 01 concept footprint and are not survey setout.
 */
(function () {
  'use strict';
  const RELEASE = 'v110.0.0';
  const $ = (id) => document.getElementById(id);
  const finite = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, finite(v, min)));
  const fmt = (v, n = 3) => Number(finite(v)).toFixed(n);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeFile = (s) => String(s || 'building').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'building';
  let mounted = false, refreshTimer = 0, lastSnapshot = null;

  function engine() { return window.TERRAVEX_ENGINEERING_STUDIO || null; }
  function getModel(force) {
    const api = engine();
    let model = force && api?.calculate ? api.calculate() : api?.getLatest?.();
    if (!model || !api?.getPlanLayout) throw new Error('Calculate a valid Section 01 building model first.');
    const layout = api.getPlanLayout(model);
    if (!layout?.footprintPoints || layout.footprintPoints.length < 3) throw new Error('A valid building footprint is not available in the current model.');
    return { api, model, layout };
  }
  function currentFloorSchedule(model) {
    try {
      const report = window.TERRAVEX_MANSION_STUDIO?.getReport?.();
      const fresh = report?.analysisFreshAgainstCurrentInputs === true;
      const countMatches = Number(report?.project?.levels) === Number(model?.floors);
      return fresh && countMatches && Array.isArray(report?.levels) ? report.levels : [];
    } catch (_) { return []; }
  }
  function makeFloorRows(model) {
    const count = Math.max(1, Math.min(101, Math.round(finite(model.floors, 1))));
    const schedule = currentFloorSchedule(model);
    const rows = [];
    for (let i = 0; i <= count; i++) {
      const entry = schedule[i];
      const isRoof = i === count;
      const elevation = i * Math.max(.1, finite(model.floorHeight, 3.3));
      rows.push({
        index: i,
        label: isRoof ? 'ROOF DATUM' : (entry?.floorName || (i === 0 ? 'GROUND FLOOR' : 'LEVEL ' + String(i).padStart(2, '0'))).toUpperCase(),
        role: isRoof ? 'Roof datum / top reference' : (entry?.role || 'Typical floor programme'),
        roomModel: isRoof ? '—' : (entry?.roomModelLabel || entry?.roomModel || 'Typical arrangement'),
        elevationM: elevation,
        geometryBasis: 'Representative Section 01 footprint / repeated typical floor geometry'
      });
    }
    return rows;
  }
  function uniqueSorted(values, eps = 1e-7) {
    const out = [];
    values.sort((a,b) => a-b).forEach(v => { if (!out.length || Math.abs(v - out[out.length - 1]) > eps) out.push(v); });
    return out;
  }
  // Even-odd clipping supports concave footprints by returning every interior segment.
  function clipGridLine(poly, axis, value) {
    const other = axis === 0 ? 1 : 0, hits = [], eps = 1e-8;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], av = finite(a[axis]), bv = finite(b[axis]);
      if (Math.abs(av - value) <= eps) hits.push(finite(a[other]));
      if ((av < value && bv > value) || (bv < value && av > value)) {
        const t = (value - av) / (bv - av);
        hits.push(finite(a[other]) + t * (finite(b[other]) - finite(a[other])));
      }
    }
    const sorted = uniqueSorted(hits, 1e-6), segments = [];
    for (let i = 0; i + 1 < sorted.length; i += 2) {
      if (sorted[i + 1] - sorted[i] < 1e-5) continue;
      const a = axis === 0 ? [value, sorted[i]] : [sorted[i], value];
      const b = axis === 0 ? [value, sorted[i + 1]] : [sorted[i + 1], value];
      segments.push([a, b]);
    }
    return segments;
  }
  function buildGrid(layout, nx, ny) {
    const x0 = finite(layout.fMinX), x1 = finite(layout.fMaxX), y0 = finite(layout.fMinY), y1 = finite(layout.fMaxY);
    const xCount = Math.round(clamp(nx, 2, 12)), yCount = Math.round(clamp(ny, 2, 12));
    const xAxes = [], yAxes = [];
    for (let i = 0; i < xCount; i++) {
      const value = x0 + (x1 - x0) * i / (xCount - 1);
      xAxes.push({ id: String.fromCharCode(65 + i), axis: 0, value, segments: clipGridLine(layout.footprintPoints, 0, value) });
    }
    for (let i = 0; i < yCount; i++) {
      const value = y0 + (y1 - y0) * i / (yCount - 1);
      yAxes.push({ id: String(i + 1), axis: 1, value, segments: clipGridLine(layout.footprintPoints, 1, value) });
    }
    const baysX = xAxes.slice(0, -1).map((a, i) => ({ from: a.id, to: xAxes[i + 1].id, value: xAxes[i + 1].value - a.value, axis: 'X' }));
    const baysY = yAxes.slice(0, -1).map((a, i) => ({ from: a.id, to: yAxes[i + 1].id, value: yAxes[i + 1].value - a.value, axis: 'Y' }));
    return { xAxes, yAxes, baysX, baysY, xCount, yCount, source: 'Equal-spacing reference axes derived from active concept footprint extents; not structural column coordinates.' };
  }
  function snapshot(force = false) {
    const { api, model, layout } = getModel(force);
    const nx = Math.round(clamp($('tvxFCGridX')?.value || 4, 2, 12));
    const ny = Math.round(clamp($('tvxFCGridY')?.value || 4, 2, 12));
    const floors = makeFloorRows(model), grid = buildGrid(layout, nx, ny);
    const floorHeight = Math.max(.1, finite(model.floorHeight, 3.3));
    return {
      api, model, layout, grid, floors, floorHeight,
      selectedFloor: Math.round(clamp($('tvxFCFloor')?.value || 0, 0, floors.length - 1)),
      viewMode: $('tvxFCViewMode')?.value || 'floor',
      explodeGap: clamp($('tvxFCExplodeGap')?.value || 1.5, 0, 10),
      includeFacade: !!$('tvxFCIncludeFacade')?.checked,
      source: String(model.autoAssumptions?.source || (model.plotGeometrySpecified === false ? 'AUTO-ASSUMED / NEUTRAL PROXY' : 'SECTION 01 MODEL INPUTS')),
      modelKey: [model.floors, model.floorHeight, model.coverage, model.shape, model.layoutStyle, model.dimA, model.dimB].join('|')
    };
  }
  function polySvg(points, project, attrs = '') {
    if (!Array.isArray(points) || points.length < 3) return '';
    return `<polygon points="${points.map(p => { const q = project(p); return fmt(q[0],2)+','+fmt(q[1],2); }).join(' ')}" ${attrs}/>`;
  }
  function lineSvg(a, b, project, attrs = '') {
    const p = project(a), q = project(b);
    return `<line x1="${fmt(p[0],2)}" y1="${fmt(p[1],2)}" x2="${fmt(q[0],2)}" y2="${fmt(q[1],2)}" ${attrs}/>`;
  }
  function planSvg(s) {
    const L = s.layout, W = 1000, H = 660, pad = 118;
    const bw = Math.max(.1, L.fMaxX - L.fMinX), bh = Math.max(.1, L.fMaxY - L.fMinY);
    const scale = Math.min((W - 2 * pad) / bw, (H - 2 * pad) / bh);
    const ox = (W - bw * scale) / 2, oy = (H + bh * scale) / 2;
    const project = p => [ox + (p[0] - L.fMinX) * scale, oy - (p[1] - L.fMinY) * scale];
    const outline = polySvg(L.footprintPoints, project, 'fill="#102d3a" stroke="#59c5dc" stroke-width="3"');
    const zones = (L.zones || []).map(z => polySvg(z.points, project, 'fill="#2f91a3" fill-opacity=".15" stroke="#6acddd" stroke-width="1.25"') + (() => { const c = project(z.centroid || z.points[0]); return `<text x="${fmt(c[0],1)}" y="${fmt(c[1],1)}" text-anchor="middle" fill="#cfeaf0" font-size="11">${esc(z.label || 'ZONE')}</text>`; })()).join('');
    const cores = [...(L.corePolygons || []), ...(L.corridorPolygons || [])].map(z => polySvg(z.points, project, 'fill="#d69c4e" fill-opacity=".16" stroke="#e9b870" stroke-width="1.7"')).join('');
    const voids = [...(L.voids || []), ...(L.voidOpenings || [])].map(z => polySvg(z.points, project, 'fill="#07151f" stroke="#ed8b75" stroke-width="1.8" stroke-dasharray="7 4"')).join('');
    const gridLines = [];
    s.grid.xAxes.forEach(a => a.segments.forEach(seg => gridLines.push(lineSvg(seg[0], seg[1], project, 'stroke="#9baec1" stroke-width="1" stroke-dasharray="8 6" opacity=".9"'))));
    s.grid.yAxes.forEach(a => a.segments.forEach(seg => gridLines.push(lineSvg(seg[0], seg[1], project, 'stroke="#9baec1" stroke-width="1" stroke-dasharray="8 6" opacity=".9"'))));
    const tags = [];
    s.grid.xAxes.forEach(a => { const seg = a.segments.sort((u,v)=>Math.hypot(v[1][0]-v[0][0],v[1][1]-v[0][1])-Math.hypot(u[1][0]-u[0][0],u[1][1]-u[0][1]))[0]; if (seg) { const p=project(seg[0]); tags.push(`<rect x="${p[0]-11}" y="${oy+8}" width="22" height="22" rx="5" fill="#183d4e" stroke="#77cbdc"/><text x="${p[0]}" y="${oy+23}" text-anchor="middle" fill="#f0fbff" font-size="11" font-weight="700">${a.id}</text>`); }});
    s.grid.yAxes.forEach(a => { const seg = a.segments[0]; if (seg) { const p=project(seg[0]); tags.push(`<rect x="${ox-36}" y="${p[1]-11}" width="22" height="22" rx="5" fill="#183d4e" stroke="#77cbdc"/><text x="${ox-25}" y="${p[1]+4}" text-anchor="middle" fill="#f0fbff" font-size="11" font-weight="700">${a.id}</text>`); }});
    const dimX = s.grid.baysX.map((b,i) => { const a=s.grid.xAxes[i].value, c=s.grid.xAxes[i+1].value, y=L.fMinY- Math.max(.75,bh*.075); const p=project([a,y]),q=project([c,y]); const mid=(p[0]+q[0])/2; return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#edc17b" stroke-width="1.2"/><line x1="${p[0]}" y1="${p[1]-5}" x2="${p[0]}" y2="${p[1]+5}" stroke="#edc17b"/><line x1="${q[0]}" y1="${q[1]-5}" x2="${q[0]}" y2="${q[1]+5}" stroke="#edc17b"/><text x="${mid}" y="${p[1]+16}" fill="#f4d49e" text-anchor="middle" font-size="10">${b.from}-${b.to} ${fmt(b.value)}m</text>`; }).join('');
    const dimY = s.grid.baysY.map((b,i) => { const a=s.grid.yAxes[i].value, c=s.grid.yAxes[i+1].value, x=L.fMinX-Math.max(.8,bw*.075); const p=project([x,a]),q=project([x,c]); const mid=(p[1]+q[1])/2; return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#edc17b" stroke-width="1.2"/><line x1="${p[0]-5}" y1="${p[1]}" x2="${p[0]+5}" y2="${p[1]}" stroke="#edc17b"/><line x1="${q[0]-5}" y1="${q[1]}" x2="${q[0]+5}" y2="${q[1]}" stroke="#edc17b"/><text x="${p[0]-9}" y="${mid}" fill="#f4d49e" text-anchor="end" font-size="10">${b.from}-${b.to} ${fmt(b.value)}m</text>`; }).join('');
    const witnessX=s.grid.xAxes.map(a=>lineSvg([a.value,L.fMinY],[a.value,L.fMinY-Math.max(.75,bh*.075)],project,'stroke="#edc17b" stroke-width=".8" opacity=".65"')).join('');
    const witnessY=s.grid.yAxes.map(a=>lineSvg([L.fMinX,a.value],[L.fMinX-Math.max(.8,bw*.075),a.value],project,'stroke="#edc17b" stroke-width=".8" opacity=".65"')).join('');
    return `<svg class="tvx-fc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Glass-free architectural floor plan with reference grid and bay dimensions"><rect width="100%" height="100%" fill="#071722"/>${outline}${zones}${cores}${voids}${gridLines.join('')}${tags.join('')}${witnessX}${witnessY}${dimX}${dimY}<text x="30" y="34" fill="#e6f4f8" font-size="18" font-weight="700">${esc(s.floors[s.selectedFloor].label)} · OPEN FLOOR VIEW</text><text x="30" y="55" fill="#91b8c6" font-size="11">REFERENCE AXES · ${s.grid.xCount} X-LINES / ${s.grid.yCount} Y-LINES · LEVEL DATUM ${fmt(s.floors[s.selectedFloor].elevationM)} m</text><text x="30" y="${H-20}" fill="#e8bb7e" font-size="11">REFERENCE DIMENSIONS ONLY · VERIFY SURVEY / APPROVED ARCHITECTURAL GRID BEFORE SETOUT</text></svg>`;
  }
  function explodedSvg(s) {
    const L=s.layout,W=1000,H=660,bw=Math.max(.1,L.fMaxX-L.fMinX),bh=Math.max(.1,L.fMaxY-L.fMinY),maxZ=s.floors.length*s.floorHeight+s.floors.length*s.explodeGap;
    const scale=Math.min(480/(bw+bh),420/Math.max(1,maxZ*.85+bw*.35+bh*.35));
    const project=(p,z)=>[500+(p[0]-L.fMinX)*scale*.72-(p[1]-L.fMinY)*scale*.72,520-(p[0]-L.fMinX)*scale*.22-(p[1]-L.fMinY)*scale*.22-z*scale*.72];
    const parts=[];
    s.floors.forEach((f,i)=>{
      const z=f.elevationM+i*s.explodeGap, poly=polySvg(L.footprintPoints,p=>project(p,z),'fill="#164457" fill-opacity=".62" stroke="#70d2e2" stroke-width="2"');
      const gx=s.grid.xAxes.map(a=>a.segments.map(seg=>lineSvg(seg[0],seg[1],p=>project(p,z+.035),'stroke="#9cbac7" stroke-width=".9" stroke-dasharray="5 4"')).join('')).join('');
      const gy=s.grid.yAxes.map(a=>a.segments.map(seg=>lineSvg(seg[0],seg[1],p=>project(p,z+.035),'stroke="#9cbac7" stroke-width=".9" stroke-dasharray="5 4"')).join('')).join('');
      const p=project([L.fMaxX,L.fMinY],z);
      parts.push(`<g>${poly}${gx}${gy}<text x="${p[0]+15}" y="${p[1]}" fill="#f1ce93" font-size="12" font-weight="700">${esc(f.label)} · EL ${fmt(f.elevationM)}m</text></g>`);
    });
    return `<svg class="tvx-fc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Exploded floor-by-floor architectural coordination view without glass facade"><rect width="100%" height="100%" fill="#071722"/><text x="30" y="34" fill="#e6f4f8" font-size="18" font-weight="700">EXPLODED FLOOR COORDINATION · FACADE OFF</text><text x="30" y="55" fill="#91b8c6" font-size="11">ORIGINAL LEVEL ELEVATION + ${fmt(s.explodeGap,2)}m EXPLODE OFFSET PER LEVEL</text>${parts.join('')}<text x="30" y="${H-20}" fill="#e8bb7e" font-size="11">REPRESENTATIVE FLOOR GEOMETRY REPEATED WHERE UNIQUE PER-LEVEL PLAN GEOMETRY IS NOT AVAILABLE</text></svg>`;
  }
  function renderMeasurementTable(s) {
    const rows=[...s.grid.baysX.map(x=>({...x,label:`${x.from}–${x.to}`})),...s.grid.baysY.map(x=>({...x,label:`${x.from}–${x.to}`}))];
    return `<div class="tvx-fc-measure-wrap"><table class="tvx-fc-table"><thead><tr><th>Axis / Bay</th><th>Direction</th><th>Centreline spacing</th><th>Basis</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x.label}</td><td>${x.axis}</td><td>${fmt(x.value)} m</td><td>Equal-spacing reference grid</td></tr>`).join('')}</tbody></table></div>`;
  }
  function updateStatus(text, type='info') { const n=$('tvxFCStatus'); if(n){n.textContent=text;n.dataset.state=type;} }
  function refresh() {
    try {
      const s=snapshot(false); lastSnapshot=s;
      const floor=$('tvxFCFloor');
      if(floor && floor.options.length!==s.floors.length){ const previous=s.selectedFloor; floor.innerHTML=s.floors.map(f=>`<option value="${f.index}">${esc(f.label)} · EL ${fmt(f.elevationM)}m</option>`).join(''); floor.value=String(Math.min(previous,s.floors.length-1)); }
      const host=$('tvxFCPreview'); if(host) host.innerHTML=(s.viewMode==='exploded'?explodedSvg(s):planSvg(s));
      const schedule=$('tvxFCMeasurements'); if(schedule) schedule.innerHTML=renderMeasurementTable(s);
      const floorLabel=$('tvxFCFloorContext'); if(floorLabel) floorLabel.textContent=`${s.floors[s.selectedFloor].label} · ${s.floors[s.selectedFloor].role} · ${s.floors[s.selectedFloor].roomModel}`;
      const source=$('tvxFCSourceBasis'); if(source) source.textContent=`DIMENSION BASIS: ${s.source}. Grid axes are equally spaced reference lines across the current concept footprint; they do not represent verified column / beam centre-lines.`;
      updateStatus(`READY · ${s.floors.length} level planes including roof datum · ${s.grid.baysX.length+s.grid.baysY.length} reference bays · glass-free review`, 'ready');
      return s;
    } catch (e) { updateStatus(`WAITING FOR A VALID SECTION 01 MODEL · ${e.message}`, 'warn'); return null; }
  }
  function mount() {
    if (mounted || !$('engThreeModelStage')) return;
    const card=$('engThreeModelStage').closest('.eng-visual-card'); if(!card)return;
    const section=document.createElement('section'); section.id='tvxBuildingFloorCoordinationV110'; section.className='tvx-fc-panel'; section.setAttribute('aria-label','Building floor coordination and dimension review');
    section.innerHTML=`
      <div class="tvx-fc-head"><div><span class="tvx-fc-kicker">04 · OPEN-FLOOR COORDINATION / AUTOCAD</span><h3>GLASS-FREE FLOOR INSPECTION & ALIGNMENT DIMENSIONS</h3><p>Inspect the repeated floor geometry, review reference axes and export a dedicated floor-coordination DXF without altering the original massing renderer.</p></div><span class="tvx-fc-release">${RELEASE}</span></div>
      <div class="tvx-fc-controls">
        <label>View mode<select id="tvxFCViewMode"><option value="floor">Selected floor · top view</option><option value="exploded">Exploded all-floor view</option></select></label>
        <label>Floor / level<select id="tvxFCFloor"><option value="0">GROUND FLOOR</option></select></label>
        <label>X-axis count<input id="tvxFCGridX" type="number" min="2" max="12" step="1" value="4"></label>
        <label>Y-axis count<input id="tvxFCGridY" type="number" min="2" max="12" step="1" value="4"></label>
        <label>Explode gap (m)<input id="tvxFCExplodeGap" type="number" min="0" max="10" step="0.25" value="1.5"></label>
      </div>
      <div class="tvx-fc-export-options"><label><input id="tvxFCIncludeFacade" type="checkbox"> Include optional facade shell in 3D DXF (placed on a frozen/off layer)</label><span>Default: facade omitted</span></div>
      <div class="tvx-fc-preview-head"><b>OPEN MODEL PREVIEW · NO GLASS SKIN</b><span id="tvxFCFloorContext">Waiting for model…</span></div>
      <div id="tvxFCPreview" class="tvx-fc-preview" aria-live="polite"><div class="tvx-fc-empty">Calculate Section 01 to generate an open floor preview.</div></div>
      <div class="tvx-fc-actions"><button type="button" class="btn primary" id="tvxFCRefresh">Refresh from current model</button><button type="button" class="btn" id="tvxFCExportSelected">Export selected floor · 2D DXF</button><button type="button" class="btn" id="tvxFCExportAll">Export all floors · 2D DXF pack</button><button type="button" class="btn" id="tvxFCExport3D">Export exploded floors · 3D DXF</button></div>
      <div class="tvx-fc-measure-head"><b>ALIGNMENT / BAY DIMENSION SCHEDULE</b><span>UNITS: METRES</span></div><div id="tvxFCMeasurements" class="tvx-fc-measurements"></div>
      <div id="tvxFCSourceBasis" class="tvx-fc-source">Waiting for model dimensions.</div>
      <div id="tvxFCStatus" class="tvx-fc-status" role="status" aria-live="polite" data-state="info">Waiting for Section 01 geometry.</div>
      <div class="tvx-fc-engineering-note"><b>ENGINEERING / MODEL LIMITATIONS</b><ul><li>Current Section 01 supplies one representative footprint and planning-zone arrangement. Unique floor-by-floor room/wall geometry is not created by this module; existing Mansion Studio floor role schedules are shown as metadata only.</li><li>Grid axes are generated as equal-spacing reference axes inside the current footprint. They are not extracted structural column or beam centre-lines, and must not be used for construction setting-out without approved structural coordination and survey control.</li><li>Dimension labels are DXF LINE/TEXT annotations, not associative native DIMENSION objects. Values are in metres and editable as CAD geometry.</li><li>The optional facade skin is OFF by default. When included in 3D DXF it is assigned to a frozen layer; open it in CAD and thaw the layer only when desired. No glass facade is shown in this review panel.</li><li>All views and exports are design-development coordination outputs, not construction / permit / fabrication drawings or a verified BIM/FEM model.</li></ul></div>`;
    card.appendChild(section); mounted=true; bindEvents(); refresh();
  }
  function bindEvents() {
    ['tvxFCViewMode','tvxFCFloor','tvxFCGridX','tvxFCGridY','tvxFCExplodeGap','tvxFCIncludeFacade'].forEach(id=>$(id)?.addEventListener('change',refresh));
    $('tvxFCRefresh')?.addEventListener('click',()=>{const s=refresh(); if(s)updateStatus('Preview refreshed from current Section 01 model.','ready');});
    $('tvxFCExportSelected')?.addEventListener('click',()=>export2D('selected'));
    $('tvxFCExportAll')?.addEventListener('click',()=>export2D('all'));
    $('tvxFCExport3D')?.addEventListener('click',export3D);
    ['engFloors','engUse','engGeometry','engLayoutStyle','tvxMansionLevels','tvxMansionShape','tvxMansionFloorHeight'].forEach(id=>{const el=$(id);el?.addEventListener('input',scheduleRefresh);el?.addEventListener('change',scheduleRefresh);});
    window.addEventListener('terravex:design-catalog-selected',scheduleRefresh);
    window.addEventListener('resize',scheduleRefresh);
  }
  function scheduleRefresh(){ if(refreshTimer)clearTimeout(refreshTimer); refreshTimer=setTimeout(()=>{refreshTimer=0;refresh();},260); }
  function dxfSafe(s){return String(s??'').replace(/[\r\n]+/g,' ').replace(/[μ×–—·°]/g,' ').replace(/[^\x20-\x7E]/g,'?').slice(0,240);}
  function pair(code,value){return `${code}\n${value}\n`;}
  function dxfHeader(ext){
    const xs=ext.map(p=>p[0]),ys=ext.map(p=>p[1]),zs=ext.map(p=>p[2]||0);
    return '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSBASE\n10\n0\n20\n0\n30\n0\n9\n$EXTMIN\n10\n'+fmt(Math.min(...xs))+'\n20\n'+fmt(Math.min(...ys))+'\n30\n'+fmt(Math.min(...zs))+'\n9\n$EXTMAX\n10\n'+fmt(Math.max(...xs))+'\n20\n'+fmt(Math.max(...ys))+'\n30\n'+fmt(Math.max(...zs))+'\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n3\n0\nENDSEC\n';
  }
  function dxfTables(layers){
    let out='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n'+layers.length+'\n';
    layers.forEach(l=>{out+='0\nLAYER\n2\n'+l.name+'\n70\n'+(l.flags||0)+'\n62\n'+(l.color||7)+'\n6\nCONTINUOUS\n';});
    out+='0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n'; return out;
  }
  function entityLine(a,b,layer){return '0\nLINE\n8\n'+layer+'\n10\n'+fmt(a[0])+'\n20\n'+fmt(a[1])+'\n30\n'+fmt(a[2]||0)+'\n11\n'+fmt(b[0])+'\n21\n'+fmt(b[1])+'\n31\n'+fmt(b[2]||0)+'\n';}
  function entityText(text,p,h,layer,rotation=0){return '0\nTEXT\n8\n'+layer+'\n10\n'+fmt(p[0])+'\n20\n'+fmt(p[1])+'\n30\n'+fmt(p[2]||0)+'\n40\n'+fmt(h)+'\n1\n'+dxfSafe(text)+'\n50\n'+fmt(rotation,2)+'\n';}
  function entityCircle(p,r,layer){return '0\nCIRCLE\n8\n'+layer+'\n10\n'+fmt(p[0])+'\n20\n'+fmt(p[1])+'\n30\n'+fmt(p[2]||0)+'\n40\n'+fmt(r)+'\n';}
  function entityPolyline3(points,layer,closed=true){let out='0\nPOLYLINE\n8\n'+layer+'\n66\n1\n70\n'+(8+(closed?1:0))+'\n10\n0\n20\n0\n30\n0\n';points.forEach(p=>{out+='0\nVERTEX\n8\n'+layer+'\n10\n'+fmt(p[0])+'\n20\n'+fmt(p[1])+'\n30\n'+fmt(p[2]||0)+'\n70\n32\n';});return out+'0\nSEQEND\n8\n'+layer+'\n';}
  function entityFace(a,b,c,d,layer){return '0\n3DFACE\n8\n'+layer+'\n10\n'+fmt(a[0])+'\n20\n'+fmt(a[1])+'\n30\n'+fmt(a[2])+'\n11\n'+fmt(b[0])+'\n21\n'+fmt(b[1])+'\n31\n'+fmt(b[2])+'\n12\n'+fmt(c[0])+'\n22\n'+fmt(c[1])+'\n32\n'+fmt(c[2])+'\n13\n'+fmt(d[0])+'\n23\n'+fmt(d[1])+'\n33\n'+fmt(d[2])+'\n';}
  function area2(poly){let a=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;}
  function tri(poly,z){
    if(poly.length<3)return[]; const pts=poly.map(p=>[p[0],p[1],z]); let idx=pts.map((_,i)=>i); if(area2(poly)<0)idx.reverse(); const out=[]; let guard=0;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const inside=(p,a,b,c)=>{const c1=cross(a,b,p),c2=cross(b,c,p),c3=cross(c,a,p);return c1>=-1e-8&&c2>=-1e-8&&c3>=-1e-8;};
    while(idx.length>3&&guard++<pts.length*pts.length){let cut=false;for(let j=0;j<idx.length;j++){const ia=idx[(j+idx.length-1)%idx.length],ib=idx[j],ic=idx[(j+1)%idx.length],a=pts[ia],b=pts[ib],c=pts[ic];if(cross(a,b,c)<=1e-9)continue;if(idx.some(k=>k!==ia&&k!==ib&&k!==ic&&inside(pts[k],a,b,c)))continue;out.push([a,b,c]);idx.splice(j,1);cut=true;break;}if(!cut)break;}
    if(idx.length===3)out.push(idx.map(i=>pts[i]));
    return out;
  }
  function floorLayer(i,kind){return 'F'+String(i).padStart(2,'0')+'_'+kind;}
  function collect2D(s,mode){
    const selected=mode==='selected'?[s.selectedFloor]:s.floors.map(x=>x.index), L=s.layout, layers=[], entities=[], ext=[], width=L.fMaxX-L.fMinX, gap=Math.max(8,width*.45), baseY=L.fMinY-Math.max(4,(L.fMaxY-L.fMinY)*.20);
    selected.forEach((fi,idx)=>{
      const floor=s.floors[fi],offsetX=mode==='all'?idx*(width+gap):0, tr=p=>[p[0]+offsetX,p[1],0], addLayer=(kind,color)=>{const n=floorLayer(fi,kind);layers.push({name:n,color});return n;};
      const outline=addLayer('OUTLINE',4),zone=addLayer('ZONE',3),core=addLayer('CORE',6),voidL=addLayer('VOID',1),gridL=addLayer('GRID',8),tagL=addLayer('TAG',7),dimL=addLayer('DIM',2),textL=addLayer('TEXT',7);
      const addBounds=pts=>pts.forEach(p=>ext.push(tr(p)));
      entities.push(entityPolyline3(L.footprintPoints.map(tr),outline,true));addBounds(L.footprintPoints);
      (L.zones||[]).forEach(z=>{entities.push(entityPolyline3(z.points.map(tr),zone,true));addBounds(z.points);});
      [...(L.corePolygons||[]),...(L.corridorPolygons||[])].forEach(z=>{entities.push(entityPolyline3(z.points.map(tr),core,true));addBounds(z.points);});
      [...(L.voids||[]),...(L.voidOpenings||[])].forEach(z=>{entities.push(entityPolyline3(z.points.map(tr),voidL,true));addBounds(z.points);});
      const xAxes=s.grid.xAxes, yAxes=s.grid.yAxes;
      xAxes.forEach(a=>{a.segments.forEach(seg=>entities.push(entityLine(tr(seg[0]),tr(seg[1]),gridL)));const seg=a.segments.slice().sort((u,v)=>Math.hypot(v[1][0]-v[0][0],v[1][1]-v[0][1])-Math.hypot(u[1][0]-u[0][0],u[1][1]-u[0][1]))[0];if(seg){const p=tr(seg[0]);entities.push(entityCircle([p[0],baseY,0],.23,tagL),entityText(a.id,[p[0]-.08,baseY-.05,0],.22,textL));}});
      yAxes.forEach(a=>{a.segments.forEach(seg=>entities.push(entityLine(tr(seg[0]),tr(seg[1]),gridL)));const seg=a.segments[0];if(seg){const p=tr(seg[0]),x=L.fMinX+offsetX-.75;entities.push(entityCircle([x,p[1],0],.23,tagL),entityText(a.id,[x-.08,p[1]-.05,0],.22,textL));}});
      const xDimY=baseY-.65, yDimX=L.fMinX+offsetX-.95;
      xAxes.forEach(a=>entities.push(entityLine([a.value+offsetX,L.fMinY,0],[a.value+offsetX,xDimY,0],dimL)));
      yAxes.forEach(a=>entities.push(entityLine([L.fMinX+offsetX,a.value,0],[yDimX,a.value,0],dimL)));
      xAxes.slice(0,-1).forEach((a,i)=>{const b=xAxes[i+1],y=xDimY,p1=[a.value+offsetX,y,0],p2=[b.value+offsetX,y,0];entities.push(entityLine(p1,p2,dimL),entityLine([p1[0],y-.18,0],[p1[0],y+.18,0],dimL),entityLine([p2[0],y-.18,0],[p2[0],y+.18,0],dimL),entityText(`${a.id}-${b.id} ${fmt(b.value-a.value)}m`,[(p1[0]+p2[0])/2-.5,y-.38,0],.22,dimL));});
      yAxes.slice(0,-1).forEach((a,i)=>{const b=yAxes[i+1],x=yDimX,p1=[x,a.value,0],p2=[x,b.value,0];entities.push(entityLine(p1,p2,dimL),entityLine([x-.18,p1[1],0],[x+.18,p1[1],0],dimL),entityLine([x-.18,p2[1],0],[x+.18,p2[1],0],dimL),entityText(`${a.id}-${b.id} ${fmt(b.value-a.value)}m`,[x-1.65,(p1[1]+p2[1])/2,0],.2,dimL));});
      entities.push(entityText(`${floor.label} · ${floor.role} · ELEVATION ${fmt(floor.elevationM)}m`,[L.fMinX+offsetX, L.fMaxY+1.5,0],.32,textL));
      entities.push(entityText('REFERENCE GRID ONLY · NOT STRUCTURAL COLUMN SETOUT',[L.fMinX+offsetX,baseY-2.1,0],.2,textL));
      entities.push(entityText('REPEATED REPRESENTATIVE FLOOR GEOMETRY · VERIFY AGAINST APPROVED FLOOR PLAN',[L.fMinX+offsetX,baseY-2.7,0],.16,textL));
    });
    layers.push({name:'NOTES',color:1});
    entities.push(entityText('TERRAVEX v110 · GLASS-FREE FLOOR COORDINATION · DXF UNITS METRES',[L.fMinX, L.fMaxY+4,0],.34,'NOTES'));
    entities.push(entityText('GRID SPACING IS COMPUTED FROM CONCEPT FOOTPRINT EXTENTS; NOT SURVEY OR STRUCTURAL GRID',[L.fMinX,L.fMaxY+3.2,0],.22,'NOTES'));
    entities.push(entityText('DIMENSIONS ARE LINE/TEXT ANNOTATIONS · NOT ASSOCIATIVE DIMENSION OBJECTS',[L.fMinX,L.fMaxY+2.5,0],.22,'NOTES'));
    entities.push(entityText('NOT FOR CONSTRUCTION / PERMIT / FABRICATION · PROFESSIONAL REVIEW REQUIRED',[L.fMinX,L.fMaxY+1.8,0],.22,'NOTES'));
    ext.push([L.fMinX,L.fMaxY+5,0],[L.fMaxX+(mode==='all'?selected.length*(width+gap):0),baseY-3,0]);
    const content=dxfHeader(ext.length?ext:[[0,0,0],[1,1,0]])+dxfTables(layers)+`0\nSECTION\n2\nENTITIES\n`+entities.join('')+'0\nENDSEC\n0\nEOF\n';
    return {content, floors:selected.length, layers:layers.length, dimensions:s.grid.baysX.length+s.grid.baysY.length, mode};
  }
  function collect3D(s){
    const L=s.layout,layers=[],entities=[],ext=[],includeFacade=s.includeFacade,n=s.floors.length,fh=s.floorHeight,gap=s.explodeGap;
    const addLayer=(name,color,flags=0)=>{layers.push({name,color,flags});return name;};
    const facadeLayer=addLayer('FACADE_SKIN',8,1),notes=addLayer('NOTES',1);
    s.floors.forEach((floor,i)=>{
      const slab=addLayer(floorLayer(i,'SLAB'),4),outline=addLayer(floorLayer(i,'OUTLINE'),4),gridL=addLayer(floorLayer(i,'GRID'),8),zone=addLayer(floorLayer(i,'ZONE'),3),core=addLayer(floorLayer(i,'CORE'),6),voidL=addLayer(floorLayer(i,'VOID'),1),dim=addLayer(floorLayer(i,'DIM'),2),tag=addLayer(floorLayer(i,'TAG'),7),textL=addLayer(floorLayer(i,'TEXT'),7);
      const z=floor.elevationM+i*gap;
      const hasOpenings=(L.voids||[]).length>0 || (L.voidOpenings||[]).length>0;
      if(!hasOpenings) tri(L.footprintPoints,z).forEach(t=>entities.push(entityFace(t[0],t[1],t[2],t[2],slab)));
      else entities.push(entityText('SLAB FILL OMITTED · OPENING / COURT CUT-OUT NEEDS VERIFIED DETAIL', [L.fMinX,L.fMaxY+.35,z+.08],.18,textL));
      entities.push(entityPolyline3(L.footprintPoints.map(p=>[p[0],p[1],z]),outline,true));
      (L.zones||[]).forEach(q=>entities.push(entityPolyline3(q.points.map(p=>[p[0],p[1],z+.025]),zone,true)));
      [...(L.corePolygons||[]),...(L.corridorPolygons||[])].forEach(q=>entities.push(entityPolyline3(q.points.map(p=>[p[0],p[1],z+.03]),core,true)));
      [...(L.voids||[]),...(L.voidOpenings||[])].forEach(q=>entities.push(entityPolyline3(q.points.map(p=>[p[0],p[1],z+.03]),voidL,true)));
      s.grid.xAxes.forEach(a=>{a.segments.forEach(seg=>entities.push(entityLine([seg[0][0],seg[0][1],z+.05],[seg[1][0],seg[1][1],z+.05],gridL)));});
      s.grid.yAxes.forEach(a=>{a.segments.forEach(seg=>entities.push(entityLine([seg[0][0],seg[0][1],z+.05],[seg[1][0],seg[1][1],z+.05],gridL)));});
      s.grid.xAxes.forEach(a=>entities.push(entityText(a.id,[a.value,L.fMinY-.7,z+.07],.24,tag)));
      s.grid.yAxes.forEach(a=>entities.push(entityText(a.id,[L.fMinX-.8,a.value,z+.07],.24,tag)));
      const baseY=L.fMinY-Math.max(1,(L.fMaxY-L.fMinY)*.12), baseX=L.fMinX-Math.max(1,(L.fMaxX-L.fMinX)*.12);
      s.grid.xAxes.forEach(a=>entities.push(entityLine([a.value,L.fMinY,z+.08],[a.value,baseY,z+.08],dim)));
      s.grid.yAxes.forEach(a=>entities.push(entityLine([L.fMinX,a.value,z+.08],[baseX,a.value,z+.08],dim)));
      s.grid.baysX.forEach((b,j)=>{const x1=s.grid.xAxes[j].value,x2=s.grid.xAxes[j+1].value,yy=baseY;entities.push(entityLine([x1,yy,z+.08],[x2,yy,z+.08],dim),entityText(`${b.from}-${b.to} ${fmt(b.value)}m`,[(x1+x2)/2-.5,yy-.35,z+.09],.2,dim));});
      s.grid.baysY.forEach((b,j)=>{const y1=s.grid.yAxes[j].value,y2=s.grid.yAxes[j+1].value,xx=baseX;entities.push(entityLine([xx,y1,z+.08],[xx,y2,z+.08],dim),entityText(`${b.from}-${b.to} ${fmt(b.value)}m`,[xx-1.5,(y1+y2)/2,z+.09],.2,dim));});
      entities.push(entityText(`${floor.label} · ACTUAL LEVEL EL ${fmt(floor.elevationM)}m · EXPLODE OFFSET ${fmt(i*gap)}m`,[L.fMinX,L.fMaxY+1.1,z+.1],.3,textL));
      L.footprintPoints.forEach(p=>ext.push([p[0],p[1],z]));
    });
    if(includeFacade){
      for(let i=0;i<n-1;i++){
        const z1=s.floors[i].elevationM+i*gap,z2=s.floors[i+1].elevationM+(i+1)*gap;
        for(let j=0;j<L.footprintPoints.length;j++){const a=L.footprintPoints[j],b=L.footprintPoints[(j+1)%L.footprintPoints.length];entities.push(entityFace([a[0],a[1],z1],[b[0],b[1],z1],[b[0],b[1],z2],[a[0],a[1],z2],facadeLayer));}
      }
    }
    const maxX=Math.max(...L.footprintPoints.map(p=>p[0])),maxY=Math.max(...L.footprintPoints.map(p=>p[1]));
    entities.push(entityText('TERRAVEX v110 · EXPLODED FLOOR COORDINATION · UNITS METRES',[L.fMinX,maxY+4,s.floors[s.floors.length-1].elevationM+(n-1)*gap],.4,notes));
    entities.push(entityText('FACADE SKIN '+(includeFacade?'INCLUDED ON FROZEN LAYER FACADE_SKIN':'OMITTED')+' · FLOOR SLABS ARE CONCEPT PLATES',[L.fMinX,maxY+3,s.floors[s.floors.length-1].elevationM+(n-1)*gap],.24,notes));
    entities.push(entityText('EXPLODE OFFSET IS GRAPHIC ONLY · ACTUAL ELEVATIONS ARE RECORDED IN FLOOR LABELS',[L.fMinX,maxY+2,s.floors[s.floors.length-1].elevationM+(n-1)*gap],.22,notes));
    entities.push(entityText('REFERENCE GRID ONLY · NOT VERIFIED COLUMN / BEAM CENTRE-LINES · NOT FOR CONSTRUCTION',[L.fMinX,maxY+1,s.floors[s.floors.length-1].elevationM+(n-1)*gap],.22,notes));
    ext.push([L.fMinX,maxY+5,0],[maxX,maxY+5,s.floors[s.floors.length-1].elevationM+(n-1)*gap+1]);
    return {content:dxfHeader(ext)+dxfTables(layers)+'0\nSECTION\n2\nENTITIES\n'+entities.join('')+'0\nENDSEC\n0\nEOF\n', floors:n, facadeIncluded:includeFacade, frozenFacadeLayer:true};
  }
  function download(name,content){const blob=new Blob([content],{type:'application/dxf;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);return true;}
  function export2D(mode){try{const s=snapshot(true);const out=collect2D(s,mode);download(`terravex-${safeFile(s.model.projectTitle)}-${mode==='all'?'all-floors':'floor-'+String(s.selectedFloor).padStart(2,'0')}-open-coordination-v110-R12.dxf`,out.content);updateStatus(`EXPORTED · ${out.floors} floor plan(s) · ${out.dimensions} reference bays per floor · R12 / AC1009 · metres`, 'ready');return true;}catch(e){updateStatus('EXPORT BLOCKED · '+e.message,'error');return false;}}
  function export3D(){try{const s=snapshot(true);const out=collect3D(s);download(`terravex-${safeFile(s.model.projectTitle)}-exploded-open-floors-v110-R12.dxf`,out.content);updateStatus(`EXPORTED · ${out.floors} floor plates · facade ${out.facadeIncluded?'included on frozen layer':'omitted'} · R12 / AC1009`, 'ready');return true;}catch(e){updateStatus('3D EXPORT BLOCKED · '+e.message,'error');return false;}}
  function publicApi(){return {release:RELEASE,refresh,snapshot,buildGrid,planSvg,explodedSvg,buildSelectedFloorDXF:()=>collect2D(snapshot(false),'selected'),buildAllFloorsDXF:()=>collect2D(snapshot(false),'all'),buildExploded3DDXF:()=>collect3D(snapshot(false)),exportSelectedFloor:()=>export2D('selected'),exportAllFloors:()=>export2D('all'),exportExploded3D:export3D,status:()=>({release:RELEASE,mounted,modelAvailable:!!engine()?.getLatest?.()})};}
  window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V110 = publicApi();
  function boot(){try{mount();}catch(e){console.error('TERRAVEX floor coordination mount failed',e);}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
