/* TERRAVEX Engineering Project Component Studio v86
 * Additive, local-first Door / Window / Stair source monitors and user-confirmed schedules.
 * Supported: ASCII DXF extents from parsed source paths, PDF/native browser preview, image preview,
 * CSV/JSON/IFC inventory summaries. Unsupported formats are never silently interpreted.
 */
(() => {
  'use strict';
  if (window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.version === '86.0.0') return;

  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
  const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  const num = value => finite(value) ? Number(value) : null;
  const mmFactors = { 1:25.4, 2:304.8, 4:1, 5:10, 6:1000, 7:1000000, 8:0.0000254, 9:0.0254, 10:914.4, 14:100 };
  const TYPES = {
    door: {
      title:'DOOR COMPONENT MONITOR', label:'Door', icon:'▣', patterns:/door|gate|opening|entry/i,
      fields:[
        ['widthMm','Clear / leaf width','mm','number'],['heightMm','Clear height','mm','number'],
        ['leafThicknessMm','Leaf thickness','mm','number'],['frameDepthMm','Frame depth','mm','number'],
        ['thresholdMm','Threshold height','mm','number'],['quantity','Quantity','pcs','number']
      ],
      select:[['doorType','Door type',['Single leaf','Double leaf','Sliding','Folding','Revolving','Fire-rated','Other']],['handing','Handing',['Not specified','Left hand','Right hand','Pair / double','Sliding direction not specified']]]
    },
    window: {
      title:'WINDOW COMPONENT MONITOR', label:'Window', icon:'▤', patterns:/window|glazing|fenestration|curtain.?wall/i,
      fields:[
        ['widthMm','Overall frame width','mm','number'],['heightMm','Overall frame height','mm','number'],
        ['sillHeightMm','Sill height above FFL','mm','number'],['frameDepthMm','Frame depth','mm','number'],
        ['glazingThicknessMm','Glazing thickness','mm','number'],['quantity','Quantity','pcs','number']
      ],
      select:[['windowType','Window type',['Fixed','Casement','Sliding','Awning','Tilt-turn','Bay','Bow','Louvered','Curtain wall module','Other']]]
    },
    stair: {
      title:'STAIR COMPONENT MONITOR', label:'Stair', icon:'⌁', patterns:/stair|staircase|step|riser|tread/i,
      fields:[
        ['overallRiseMm','Floor-to-floor rise','mm','number'],['overallRunMm','Total horizontal run','mm','number'],
        ['clearWidthMm','Clear stair width','mm','number'],['riserMm','Riser height','mm','number'],
        ['treadMm','Going / tread depth','mm','number'],['landingDepthMm','Landing depth','mm','number'],
        ['riserCount','Number of risers','nos.','number'],['quantity','Quantity','pcs','number']
      ],
      select:[['stairType','Stair type',['Straight','Quarter-turn','Half-turn / dog-leg','U-shaped','L-shaped','Spiral','Helical','Winder','Scissor','Other']],['drawingView','Drawing view',['Plan','Side elevation','Front elevation']]]
    }
  };
  const STORAGE_KEY = 'tvx-project-component-studio-v86';
  const state = {
    files:[], pendingTarget:null, objectUrls:new Map(), initialized:false,
    sections:Object.fromEntries(Object.keys(TYPES).map(key => [key, { sourceId:'', layer:'', pathIndex:'', unitFactor:'', saved:null, draft:{}, dirty:false, extentProposed:false }]))
  };

  function workspace(){ return window.TERRAVEX_ENGINEERING_WORKSPACE || null; }
  function snapshot(){ try { return workspace()?.getDisciplineSnapshot?.() || { files:[] }; } catch (_) { return { files:[] }; } }
  function files(){ return snapshot().files || []; }
  function fileById(id){ return files().find(file => file.id === id) || null; }
  function toast(message){ if (typeof window.toast === 'function') window.toast(message); else console.info('[TERRAVEX Component Studio]', message); }
  function safeName(name){ return String(name || 'source').replace(/[^a-z0-9._-]+/gi,'_').slice(0,80); }
  function saveDraftState(){
    try {
      const payload = Object.fromEntries(Object.entries(state.sections).map(([key, item]) => [key, {
        draft:item.draft, saved:item.saved ? { ...item.saved, sourceId:undefined } : null, dirty:!!item.dirty, extentProposed:!!item.extentProposed,
        sourceName:fileById(item.sourceId)?.name || item.saved?.sourceName || ''
      }]));
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) { /* Session persistence is best effort; uploaded file bytes remain in Workspace memory only. */ }
  }
  function loadDraftState(){
    try {
      const data = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
      for (const key of Object.keys(TYPES)) if (data[key]) {
        state.sections[key].draft = data[key].draft || {};
        state.sections[key].saved = data[key].saved || null;
        state.sections[key].dirty = !!data[key].dirty;
        state.sections[key].extentProposed = !!data[key].extentProposed;
      }
    } catch (_) { /* Ignore invalid or old session data. */ }
  }
  function revokeObjectUrl(id){
    const old = state.objectUrls.get(id);
    if (old) { URL.revokeObjectURL(old); state.objectUrls.delete(id); }
  }
  function objectUrl(fileRecord){
    if (!fileRecord?.file) return '';
    if (!state.objectUrls.has(fileRecord.id)) state.objectUrls.set(fileRecord.id, URL.createObjectURL(fileRecord.file));
    return state.objectUrls.get(fileRecord.id);
  }
  function fileOptions(selectedId){
    const list = files();
    return '<option value="">Select uploaded source…</option>' + list.map(item =>
      `<option value="${esc(item.id)}" ${item.id === selectedId ? 'selected' : ''}>${esc(item.name)} · ${esc(item.ext.toUpperCase())} · ${esc(item.status)}</option>`
    ).join('');
  }
  function renderSection(key){
    const cfg = TYPES[key], section = state.sections[key], current = fileById(section.sourceId);
    const source = current || null;
    const selected = source ? source.id : section.sourceId;
    const saved = section.saved;
    const fields = cfg.fields.map(([id,label,unit]) => `<label class="tvx-cps-field"><span>${esc(label)} <small>${esc(unit)}</small></span><input type="number" step="any" min="0" id="tvxCps_${key}_${id}" data-cps-field="${id}" value="${esc(section.draft[id] ?? saved?.dimensions?.[id] ?? '')}" placeholder="Enter measured value"></label>`).join('');
    const selects = cfg.select.map(([id,label,options]) => `<label class="tvx-cps-field"><span>${esc(label)}</span><select id="tvxCps_${key}_${id}" data-cps-select="${id}">${options.map(option => `<option value="${esc(option)}" ${(section.draft[id] ?? saved?.dimensions?.[id] ?? options[0]) === option ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select></label>`).join('');
    const preview = previewHtml(key, source);
    return `<article class="tvx-cps-card" data-cps-card="${key}">
      <div class="tvx-cps-card-head"><div><span class="tvx-cps-icon">${cfg.icon}</span><div><h4>${cfg.title}</h4><small>${cfg.label} · independent source and dimension record</small></div></div><span class="tvx-cps-status ${saved?'is-saved':'is-pending'}" id="tvxCps_${key}_status">${saved?'SAVED · REVIEW REQUIRED':'AWAITING SOURCE / DIMENSIONS'}</span></div>
      <div class="tvx-cps-source-row">
        <label class="tvx-cps-source-select"><span>Source drawing / report</span><select id="tvxCps_${key}_source" data-cps-source="${key}">${fileOptions(selected)}</select></label>
        <input type="file" id="tvxCps_${key}_upload" data-cps-upload="${key}" accept=".dxf,.dwg,.ifc,.rvt,.rfa,.pdf,.png,.jpg,.jpeg,.webp,.svg,.csv,.json,.txt,.html,.htm" hidden>
        <button class="btn" type="button" data-cps-choose="${key}">＋ Upload ${cfg.label} Drawing / Report</button>
      </div>
      <div class="tvx-cps-monitor">
        <div class="tvx-cps-monitor-head"><b>${cfg.label.toUpperCase()} SOURCE MONITOR</b><span id="tvxCps_${key}_sourceMeta">${source?esc(source.status):'NO SOURCE SELECTED'}</span></div>
        <div class="tvx-cps-preview" id="tvxCps_${key}_preview">${preview}</div>
        <div class="tvx-cps-preview-foot" id="tvxCps_${key}_previewFoot">${source?esc(source.detail):'Upload a report or drawing to view it here. No dimensions will be inferred from unsupported files.'}</div>
      </div>
      <div class="tvx-cps-geometry-tools" id="tvxCps_${key}_geometryTools">${geometryTools(key, source)}</div>
      <div class="tvx-cps-dimension-head"><b>${cfg.label.toUpperCase()} DIMENSION SELECTION</b><small>All dimensions in mm unless noted. Values require user review.</small></div>
      <div class="tvx-cps-fields">${selects}${fields}</div>
      <div class="tvx-cps-validation" id="tvxCps_${key}_validation">${saved?esc(saved.validationSummary||'Saved values require professional review.'):'Enter measured dimensions or review a source geometry suggestion.'}</div>
      <div class="tvx-cps-actions"><button class="btn primary" type="button" data-cps-save="${key}">SAVE ${cfg.label.toUpperCase()} DIMENSIONS</button><button class="btn" type="button" data-cps-clear="${key}">CLEAR SAVED DIMENSIONS</button></div>
      <p class="tvx-cps-note">Evidence rule: file presence or a bounding box is not a verified opening/component size. DXF extents are suggestions only; PDF/image dimensions must be measured by the user and scale-calibrated. DWG/Revit/IFC geometry extraction is not claimed by this monitor.</p>
    </article>`;
  }
  function geometryTools(key, source){
    if (!source?.parsed?.paths) return '<div class="tvx-cps-muted">DXF geometry tools appear when a supported ASCII DXF is selected.</div>';
    const layers = [...new Set(source.parsed.paths.map(path => path.layer || '0'))].sort();
    const section = state.sections[key];
    const preferred = layers.find(layer => TYPES[key].patterns.test(layer)) || layers[0] || '';
    const selectedLayer = layers.includes(section.layer) ? section.layer : preferred;
    section.layer = selectedLayer;
    const factor = section.unitFactor || (Number.isFinite(source.parsed.insUnits) ? (mmFactors[source.parsed.insUnits] || '') : '');
    const paths = source.parsed.paths.map((path,index) => ({path,index})).filter(item => (item.path.layer || '0') === selectedLayer);
    if (!paths.some(item => String(item.index) === String(section.pathIndex))) section.pathIndex = paths[0] ? String(paths[0].index) : '';
    return `<div class="tvx-cps-geometry-row">
      <label><span>DXF layer</span><select data-cps-layer="${key}" id="tvxCps_${key}_layer">${layers.map(layer => `<option value="${esc(layer)}" ${layer===selectedLayer?'selected':''}>${esc(layer)}</option>`).join('')}</select></label>
      <label><span>Geometry path</span><select data-cps-path="${key}" id="tvxCps_${key}_path">${paths.map(item => `<option value="${item.index}" ${String(item.index)===String(section.pathIndex)?'selected':''}>${item.index} · ${esc(item.path.type)} · ${item.path.points.length} pts</option>`).join('')}</select></label>
      <label><span>Drawing unit → mm</span><input data-cps-factor="${key}" id="tvxCps_${key}_factor" type="number" min="0.0000001" step="any" value="${esc(factor)}" placeholder="Unknown / calibrate"></label>
      <button type="button" class="btn" data-cps-measure="${key}">MEASURE SELECTED EXTENTS</button>
    </div><small class="tvx-cps-muted">DXF unit code: ${esc(source.parsed.units || 'Unspecified')} · Extents are geometric bounds, not automatically a door/window clear opening or a code-compliant stair.</small>`;
  }
  function previewHtml(key, source){
    if (!source) return '<div class="tvx-cps-empty">No source selected. Upload or choose a file from the Workspace upload list.</div>';
    if (source.parsed?.paths) return `<canvas class="tvx-cps-dxf-canvas" id="tvxCps_${key}_canvas" aria-label="${key} DXF source geometry preview"></canvas>`;
    if (source.ext === 'pdf' && source.file) return `<object class="tvx-cps-pdf" data="${esc(objectUrl(source))}#toolbar=1&navpanes=0" type="application/pdf"><div class="tvx-cps-empty">The browser PDF viewer is unavailable. Use Open Source to inspect the file.</div></object>`;
    if (['png','jpg','jpeg','webp','svg'].includes(source.ext) && source.file) return `<img class="tvx-cps-image-preview" src="${esc(objectUrl(source))}" alt="Uploaded ${esc(key)} source preview">`;
    if (source.ext === 'ifc' && source.parsed) return `<div class="tvx-cps-inventory"><b>IFC INVENTORY ONLY</b><p>Schema: ${esc(source.parsed.schema)}</p><p>IFCDOOR: ${esc(source.parsed.counts?.IFCDOOR ?? 0)} · IFCWINDOW: ${esc(source.parsed.counts?.IFCWINDOW ?? 0)} · IFCSTAIR: ${esc(source.parsed.counts?.IFCSTAIR ?? 0)}</p><small>Object dimensions and geometry were not extracted by the current IFC inventory parser.</small></div>`;
    if (source.ext === 'csv' && source.parsed?.preview) return `<div class="tvx-cps-inventory"><b>CSV PREVIEW</b><pre>${esc(source.parsed.preview.map(row=>row.join(' | ')).join('\n'))}</pre></div>`;
    if (source.ext === 'json' && source.parsed) return `<div class="tvx-cps-inventory"><b>JSON SOURCE READ</b><p>Top-level keys: ${esc((source.parsed.topLevelKeys||[]).join(', ') || 'None')}</p><small>Choose a declared schedule schema before any dimension can be mapped automatically.</small></div>`;
    if (source.ext === 'dwg' || source.ext === 'rvt' || source.ext === 'rfa') return '<div class="tvx-cps-empty"><b>Native CAD/BIM source retained.</b><br>Export an ASCII DXF or IFC with verified component properties to enable geometry-level review.</div>';
    if (source.ext === 'pdf') return '<div class="tvx-cps-empty">PDF source was accepted, but browser text/dimension extraction is not enabled. Use this section to view the source file and enter the dimensions you have checked.</div>';
    return `<div class="tvx-cps-empty">${esc(source.detail || 'Source is retained. A compatible parser is not connected for this format.')}</div>`;
  }
  function mount(){
    const root = $('page-engworkspace');
    if (!root || $('tvxProjectComponentStudio')) return;
    const host = document.createElement('section');
    host.id = 'tvxProjectComponentStudio'; host.className = 'tvx-cps-panel';
    host.setAttribute('aria-labelledby','tvxCpsTitle');
    host.innerHTML = `<div class="tvx-cps-head"><div><div class="eyebrow">TERRAVEX / ENGINEERING PROJECT WORKSPACE / COMPONENT DETAIL INTAKE</div><h3 id="tvxCpsTitle">08 / DOOR · WINDOW · STAIR COMPONENT SCHEDULES</h3><p>Upload a drawing/report, inspect it in the component monitor, then select and save the dimensions. Existing Workspace upload and review functions remain unchanged.</p></div><span class="tvx-cps-global-status" id="tvxCpsGlobalStatus">WAITING FOR SOURCE FILES</span></div>
      <div class="tvx-cps-safety"><b>MEASUREMENT CONTROL:</b> PDF, image and non-parsed CAD values are not auto-measured. ASCII DXF path extents are only candidate dimensions. You must inspect the source, confirm units and save the values. These schedules are not code approval or construction-ready details.</div>
      <div class="tvx-cps-cards">${Object.keys(TYPES).map(renderSection).join('')}</div>
      <div class="tvx-cps-output"><div><b>COMPONENT SCHEDULE STATUS</b><small id="tvxCpsScheduleStatus">No user-confirmed component dimensions saved.</small></div><div class="tvx-cps-actions"><button class="btn" id="tvxCpsExportJson" type="button">EXPORT COMPONENT SCHEDULE JSON</button><button class="btn" id="tvxCpsExportHtml" type="button">EXPORT COMPONENT REVIEW HTML</button></div></div>`;
    root.appendChild(host);
    bind(); renderAll();
  }
  function bind(){
    const host = $('tvxProjectComponentStudio'); if (!host || host.dataset.bound === '1') return; host.dataset.bound='1';
    host.addEventListener('click', async event => {
      const choose=event.target.closest('[data-cps-choose]');
      const measure=event.target.closest('[data-cps-measure]');
      const save=event.target.closest('[data-cps-save]');
      const clear=event.target.closest('[data-cps-clear]');
      if (choose) { $('tvxCps_'+choose.dataset.cpsChoose+'_upload')?.click(); return; }
      if (measure) { proposeGeometry(measure.dataset.cpsMeasure); return; }
      if (save) { saveDimensions(save.dataset.cpsSave); return; }
      if (clear) { clearSection(clear.dataset.cpsClear); return; }
      if (event.target.closest('#tvxCpsExportJson')) { download('TERRAVEX-COMPONENT-DIMENSION-SCHEDULE.json',JSON.stringify(getSchedule(),null,2),'application/json'); return; }
      if (event.target.closest('#tvxCpsExportHtml')) { download('TERRAVEX-COMPONENT-DIMENSION-REVIEW.html',reportHtml(),'text/html;charset=utf-8'); return; }
    });
    host.addEventListener('change', async event => {
      const t=event.target;
      if (t.matches('[data-cps-upload]')) { await uploadForSection(t.dataset.cpsUpload,t.files); t.value=''; return; }
      if (t.matches('[data-cps-source]')) { const key=t.dataset.cpsSource,old=state.sections[key].sourceId;if(old&&old!==t.value)revokeObjectUrl(old);state.sections[key].sourceId=t.value;state.sections[key].layer='';state.sections[key].pathIndex='';state.sections[key].extentProposed=false;if(state.sections[key].saved)state.sections[key].dirty=true;saveDraftState();refreshCard(key);renderSavedStatus(key);refreshScheduleStatus();window.dispatchEvent(new CustomEvent('tvx:component-schedule-updated',{detail:{component:key,draftChanged:true}}));return; }
      if (t.matches('[data-cps-layer]')) { const key=t.dataset.cpsLayer;state.sections[key].layer=t.value;state.sections[key].pathIndex='';state.sections[key].extentProposed=false;refreshCard(key);return; }
      if (t.matches('[data-cps-path]')) { state.sections[t.dataset.cpsPath].pathIndex=t.value;state.sections[t.dataset.cpsPath].extentProposed=false;drawDxf(t.dataset.cpsPath);return; }
      if (t.matches('[data-cps-factor]')) { state.sections[t.dataset.cpsFactor].unitFactor=t.value; }
      if (t.matches('[data-cps-select]')) { const card=t.closest('[data-cps-card]');const key=card?.dataset.cpsCard;if(key){state.sections[key].draft[t.dataset.cpsSelect]=t.value;state.sections[key].dirty=true;saveDraftState();renderSavedStatus(key);refreshScheduleStatus();window.dispatchEvent(new CustomEvent('tvx:component-schedule-updated',{detail:{component:key,draftChanged:true}}));} }
    });
    host.addEventListener('input',event=>{
      const t=event.target;if(!t.matches('[data-cps-field],[data-cps-factor]'))return;
      const card=t.closest('[data-cps-card]'),key=card?.dataset.cpsCard;if(!key)return;
      if(t.dataset.cpsField){state.sections[key].draft[t.dataset.cpsField]=t.value;state.sections[key].dirty=true;}
      if(t.dataset.cpsFactor){state.sections[key].unitFactor=t.value;state.sections[key].extentProposed=false;}
      saveDraftState();if(t.dataset.cpsField){renderSavedStatus(key);refreshScheduleStatus();window.dispatchEvent(new CustomEvent('tvx:component-schedule-updated',{detail:{component:key,draftChanged:true}}));}
    });
  }
  async function uploadForSection(key,list){
    if(!list?.length)return;
    const api=workspace();if(!api?.addFiles){toast('Engineering Project Workspace upload service is not ready.');return;}
    const before=new Set(files().map(file=>file.id));
    try{
      await api.addFiles(list);
      const added=files().filter(file=>!before.has(file.id));
      if(added.length){state.sections[key].sourceId=added[0].id;refreshCard(key);renderSourceOptions();refreshScheduleStatus();toast(`${TYPES[key].label} source added to the Engineering Project Workspace.`);}
    }catch(error){toast('Upload failed: '+String(error.message||error));}
  }
  function renderSourceOptions(){
    for(const key of Object.keys(TYPES)){
      const select=$('tvxCps_'+key+'_source');if(!select)continue;
      const current=state.sections[key].sourceId;
      select.innerHTML=fileOptions(current);
      if(current&&!fileById(current))state.sections[key].sourceId='';
      select.value=state.sections[key].sourceId;
    }
  }
  function refreshAllSources(){
    state.files=files();renderSourceOptions();
    for(const key of Object.keys(TYPES)){
      const section=state.sections[key];
      if(!section.sourceId){const exactSaved=section.saved?state.files.slice().reverse().find(f=>f.name===section.saved.sourceName&&(!section.saved.sourceHash||f.hash===section.saved.sourceHash)):null;const guessed=exactSaved||(!section.saved?state.files.slice().reverse().find(f=>TYPES[key].patterns.test(f.name||'')):null);if(guessed)section.sourceId=guessed.id;}
      refreshCard(key);
    }
    refreshScheduleStatus();
  }
  function refreshCard(key){
    const section=state.sections[key], source=fileById(section.sourceId);
    const preview=$('tvxCps_'+key+'_preview');if(preview)preview.innerHTML=previewHtml(key,source);
    const meta=$('tvxCps_'+key+'_sourceMeta');if(meta)meta.textContent=source?`${source.ext.toUpperCase()} · ${source.status}`:'NO SOURCE SELECTED';
    const foot=$('tvxCps_'+key+'_previewFoot');if(foot)foot.textContent=source?`${source.name} · ${source.detail||source.status}`:'Upload a drawing/report or choose a Workspace source.';
    const tools=$('tvxCps_'+key+'_geometryTools');if(tools)tools.innerHTML=geometryTools(key,source);
    const select=$('tvxCps_'+key+'_source');if(select)select.value=section.sourceId;
    drawDxf(key);renderSavedStatus(key);
  }
  function drawDxf(key){
    const source=fileById(state.sections[key].sourceId);if(!source?.parsed?.paths)return;
    const canvas=$('tvxCps_'+key+'_canvas');if(!canvas)return;
    const box=canvas.getBoundingClientRect(),w=Math.max(320,Math.round(box.width||520)),h=Math.max(190,Math.round(box.height||300)),dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width='100%';canvas.style.height='100%';
    const ctx=canvas.getContext('2d');if(!ctx)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#071421';ctx.fillRect(0,0,w,h);
    const layer=state.sections[key].layer;const paths=source.parsed.paths.filter(p=>!layer||p.layer===layer);const all=paths.flatMap(p=>p.points||[]);
    if(!all.length){ctx.fillStyle='#aab9c9';ctx.font='12px Arial';ctx.fillText('No path entities on selected layer.',16,26);return;}
    const bounds=all.reduce((b,p)=>({minX:Math.min(b.minX,Number(p[0])),maxX:Math.max(b.maxX,Number(p[0])),minY:Math.min(b.minY,Number(p[1])),maxY:Math.max(b.maxY,Number(p[1]))}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity});const {minX,maxX,minY,maxY}=bounds;
    const spanX=Math.max(maxX-minX,1e-9),spanY=Math.max(maxY-minY,1e-9),scale=Math.min((w-36)/spanX,(h-36)/spanY),offX=(w-spanX*scale)/2,offY=(h-spanY*scale)/2;
    ctx.strokeStyle='rgba(80,160,205,.18)';ctx.lineWidth=1;for(let x=18;x<w;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=18;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    const chosen=Number(state.sections[key].pathIndex);
    paths.forEach(path=>{
      const isChosen=path===source.parsed.paths[chosen];ctx.strokeStyle=isChosen?'#ffc86c':'#5bc8ed';ctx.lineWidth=isChosen?2.4:1.15;ctx.beginPath();
      path.points.forEach((p,i)=>{const x=offX+(p[0]-minX)*scale+18,y=h-(offY+(p[1]-minY)*scale+18);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();
    });
    ctx.fillStyle='#c6d9e8';ctx.font='10px Arial';ctx.fillText(`Layer: ${layer||'ALL'} · ${paths.length} path(s) · source units: ${source.parsed.units||'unspecified'}`,10,15);
  }
  function unitFactor(source,section){
    if (finite(section.unitFactor) && Number(section.unitFactor)>0) return Number(section.unitFactor);
    const code=source?.parsed?.insUnits;
    return Number.isFinite(code)&&mmFactors[code] ? mmFactors[code] : null;
  }
  function extents(points){
    if(!Array.isArray(points)||points.length<2)return null;
    const bounds=points.reduce((b,p)=>{const x=Number(p?.[0]),y=Number(p?.[1]);if(Number.isFinite(x)&&Number.isFinite(y)){b.minX=Math.min(b.minX,x);b.maxX=Math.max(b.maxX,x);b.minY=Math.min(b.minY,y);b.maxY=Math.max(b.maxY,y);b.count++;}return b;},{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,count:0});
    if(bounds.count<2)return null;
    const {minX,maxX,minY,maxY}=bounds;
    return {minX,maxX,minY,maxY,width:maxX-minX,height:maxY-minY,closed:Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<1e-8};
  }
  function proposeGeometry(key){
    const section=state.sections[key],source=fileById(section.sourceId);
    if(!source?.parsed?.paths){toast('Select a parsed ASCII DXF first.');return;}
    const path=source.parsed.paths[Number(section.pathIndex)];
    const box=extents(path?.points);if(!box){toast('Selected geometry path has insufficient coordinates.');return;}
    const factor=unitFactor(source,section);
    if(!factor){toast('DXF units are unspecified. Enter a drawing-unit-to-mm calibration factor before using geometry extents.');return;}
    const a=box.width*factor,b=box.height*factor;
    if(!(a>0&&b>0&&Number.isFinite(a)&&Number.isFinite(b))){toast('Selected geometry has zero or invalid extents.');return;}
    const draft=section.draft;
    if(key==='door'||key==='window'){draft.widthMm=String(Math.round(a*100)/100);draft.heightMm=String(Math.round(b*100)/100);}
    else {draft.overallRunMm=String(Math.round(a*100)/100);draft.overallRiseMm=String(Math.round(b*100)/100);}
    for(const [id,value] of Object.entries(draft)){const input=$('tvxCps_'+key+'_'+id);if(input)input.value=value;}
    section.extentProposed=true;const val=$('tvxCps_'+key+'_validation');if(val)val.textContent=`GEOMETRY EXTENT SUGGESTION · ${box.closed?'closed polyline path':'open / non-closed path'} · X ${a.toFixed(2)} mm × Y ${b.toFixed(2)} mm. Confirm orientation, scale, component identity and clear dimensions before saving.`;
    const status=$('tvxCps_'+key+'_status');if(status){status.textContent='EXTENT SUGGESTION · NOT VERIFIED';status.className='tvx-cps-status is-pending';}
  }
  function validate(key,dimensions){
    const cfg=TYPES[key],errors=[],warnings=[];
    const required=key==='stair'?['overallRiseMm','overallRunMm','clearWidthMm','riserMm','treadMm']:['widthMm','heightMm'];
    for(const name of required){if(!finite(dimensions[name])||Number(dimensions[name])<=0)errors.push(`${name} must be a positive number.`);}
    for(const [id,label] of cfg.fields){if(id==='quantity'||id==='riserCount')continue;if(dimensions[id]!==''&&dimensions[id]!==undefined&&dimensions[id]!==null&&(!finite(dimensions[id])||Number(dimensions[id])<0))errors.push(`${label} must be zero or positive.`);}
    if(key==='stair'&&finite(dimensions.riserCount)&&finite(dimensions.riserMm)&&finite(dimensions.overallRiseMm)){
      const count=Number(dimensions.riserCount),rise=count*Number(dimensions.riserMm),delta=Math.abs(rise-Number(dimensions.overallRiseMm)),tol=Math.max(10,Number(dimensions.overallRiseMm)*0.015);
      if(!Number.isInteger(count)||count<1)errors.push('Number of risers must be a positive integer.');
      else if(delta>tol)errors.push(`Riser arithmetic mismatch: ${count} × ${dimensions.riserMm} mm = ${rise.toFixed(1)} mm; entered floor rise ${dimensions.overallRiseMm} mm; tolerance ${tol.toFixed(1)} mm.`);
      else warnings.push(`Riser arithmetic consistent within ${tol.toFixed(1)} mm tolerance. This is not a code-compliance check.`);
    }
    if(finite(dimensions.quantity)&&(!Number.isInteger(Number(dimensions.quantity))||Number(dimensions.quantity)<1))errors.push('Quantity must be a positive whole number.');
    if(key==='stair'&&finite(dimensions.riserMm)&&finite(dimensions.treadMm))warnings.push('Stair comfort/code relationship was not certified. Check the governing building code and accessible design requirements.');
    if(key!=='stair')warnings.push('Opening/frame anchorage, wall thickness, fire rating, glazing safety and egress compliance were not verified by this schedule.');
    return {ok:errors.length===0,errors,warnings};
  }
  function saveDimensions(key){
    const section=state.sections[key],source=fileById(section.sourceId),card=document.querySelector(`[data-cps-card="${key}"]`);if(!card)return;
    const dimensions={...section.draft};for(const [id] of TYPES[key].fields){const input=$('tvxCps_'+key+'_'+id);if(input)dimensions[id]=input.value;}
    for(const [id] of TYPES[key].select){const input=$('tvxCps_'+key+'_'+id);if(input)dimensions[id]=input.value;}
    const result=validate(key,dimensions);const validation=$('tvxCps_'+key+'_validation');
    if(!result.ok){if(validation)validation.textContent='NOT SAVED · '+result.errors.join(' ');const badge=$('tvxCps_'+key+'_status');if(badge){badge.textContent='INPUT ERROR';badge.className='tvx-cps-status is-error';}return;}
    const path=section.extentProposed?source?.parsed?.paths?.[Number(section.pathIndex)]||null:null;
    section.dirty=false;section.saved={component:key,label:TYPES[key].label,dimensions,sourceId:source?.id||null,sourceName:source?.name||'Manual entry / no source attached',sourceHash:source?.hash||null,sourceCategory:source?.category||null,sourceStatus:source?.status||'MANUAL_ENTRY',sourceMethod:path?'USER_SELECTED_DXF_PATH_EXTENTS_AND_CONFIRMED':'USER_ENTERED_DIMENSIONS',sourceLayer:path?.layer||null,sourcePathType:path?.type||null,sourceUnits:source?.parsed?.units||null,unitFactorToMM:unitFactor(source,section),savedAt:new Date().toISOString(),verificationStatus:'USER_CONFIRMED_DIMENSIONS · ENGINEERING_REVIEW_REQUIRED',validationSummary:result.warnings.join(' '),errors:result.errors};
    section.draft=dimensions;saveDraftState();renderSavedStatus(key);refreshScheduleStatus();
    window.dispatchEvent(new CustomEvent('tvx:component-schedule-updated',{detail:{component:key,record:section.saved}}));toast(`${TYPES[key].label} dimension schedule saved. Engineering verification remains required.`);
  }
  function renderSavedStatus(key){
    const saved=state.sections[key].saved,status=$('tvxCps_'+key+'_status'),validation=$('tvxCps_'+key+'_validation');
    if(status){status.textContent=saved?(state.sections[key].dirty?'UNSAVED EDITS · SAVE TO UPDATE REPORT':'SAVED · ENGINEER REVIEW REQUIRED'):'AWAITING SOURCE / DIMENSIONS';status.className='tvx-cps-status '+(saved&&!state.sections[key].dirty?'is-saved':'is-pending');}
    if(validation&&saved)validation.textContent=saved.validationSummary||'Saved. Professional review required.';
  }
  function clearSection(key){
    state.sections[key].saved=null;state.sections[key].draft={};state.sections[key].dirty=false;
    document.querySelectorAll(`[data-cps-card="${key}"] [data-cps-field]`).forEach(input=>input.value='');
    document.querySelectorAll(`[data-cps-card="${key}"] [data-cps-select]`).forEach(select=>{select.selectedIndex=0;});
    saveDraftState();renderSavedStatus(key);refreshScheduleStatus();
    window.dispatchEvent(new CustomEvent('tvx:component-schedule-updated',{detail:{component:key,cleared:true}}));
  }
  function refreshScheduleStatus(){
    const saved=Object.values(state.sections).filter(x=>x.saved).length;
    const dirty=Object.values(state.sections).filter(x=>x.dirty).length;const node=$('tvxCpsScheduleStatus');if(node)node.textContent=`${saved}/3 component schedules saved · ${dirty} with unsaved edits · source evidence and professional verification remain separate.`;
    const status=$('tvxCpsGlobalStatus');if(status)status.textContent=files().length?`${files().length} WORKSPACE SOURCES AVAILABLE · ${saved}/3 SCHEDULES SAVED`:'WAITING FOR SOURCE FILES';
  }
  function renderAll(){renderSourceOptions();for(const key of Object.keys(TYPES))refreshCard(key);refreshScheduleStatus();}
  function getSchedule(){
    return {schema:'TERRAVEX-COMPONENT-DIMENSION-SCHEDULE-v86',generatedAt:new Date().toISOString(),project:snapshot().project||'Untitled Engineering Project',components:Object.keys(TYPES).map(key=>({component:key,label:TYPES[key].label,sourceSelected:!!state.sections[key].sourceId,selectedSource:fileById(state.sections[key].sourceId)?.name||state.sections[key].saved?.sourceName||null,record:state.sections[key].saved?JSON.parse(JSON.stringify(state.sections[key].saved)):null,releaseStatus:state.sections[key].saved?(state.sections[key].dirty?'UNSAVED_EDITS_NOT_INCLUDED_IN_REPORT':'ENGINEER_REVIEW_REQUIRED'):'NO_USER_CONFIRMED_DIMENSIONS',draftPending:!!state.sections[key].dirty})),limits:['PDF is displayed with the native browser viewer; text/dimension OCR is not enabled.','DWG and Revit are accepted as sources but require conversion/adapter for geometry extraction.','Current IFC parser reads inventory counts only; it does not extract door/window/stair geometry or dimensions.','DXF path extents are source-geometry candidates, not automatically verified component clear dimensions.','User selection does not constitute code compliance, structural adequacy, fire-rating or accessibility approval.']};
  }
  function reportHtml(){
    const data=getSchedule();
    const rows=data.components.map(item=>`<tr><td>${esc(item.label)}</td><td>${esc(item.selectedSource||'Not selected')}</td><td>${item.record?esc(JSON.stringify(item.record.dimensions)):'Not selected'}</td><td>${esc(item.releaseStatus)}</td></tr>`).join('');
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TERRAVEX Component Dimension Review</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1100px;margin:30px auto;padding:0 20px;color:#172c3b}h1,h2{color:#164c6c}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd7e1;padding:8px;text-align:left;vertical-align:top}th{background:#eef4f8}.warn{background:#fff4df;border-left:4px solid #cf9738;padding:12px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f9;padding:12px}</style><h1>TERRAVEX · Door / Window / Stair Component Dimension Review</h1><p>Project: ${esc(data.project)} · Generated: ${esc(data.generatedAt)}</p><div class="warn"><b>Preliminary component schedule only.</b> User-confirmed dimensions and source file references are listed. This is not a construction drawing, code check, fire/accessibility certification or professional approval.</div><table><thead><tr><th>Component</th><th>Source</th><th>Selected dimensions</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><h2>Full provenance JSON</h2><pre>${esc(JSON.stringify(data,null,2))}</pre><h2>Required professional review</h2><ul>${data.limits.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></html>`;
  }
  function download(name,data,type){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safeName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function init(){
    if(state.initialized)return;state.initialized=true;loadDraftState();mount();
    window.addEventListener('tvx:engineering-workspace-updated',()=>{refreshAllSources();});
    window.addEventListener('resize',()=>Object.keys(TYPES).forEach(drawDxf));
    window.TERRAVEX_PROJECT_COMPONENT_STUDIO={version:'86.0.0',getSchedule,getStatus:()=>({version:'86.0.0',availableFiles:files().length,savedSchedules:Object.values(state.sections).filter(x=>x.saved).length,components:Object.keys(TYPES)}),refresh:refreshAllSources,reportHtml,renderReportSection:()=>{const d=getSchedule();const rows=d.components.map(x=>`<tr><td>${esc(x.label)}</td><td>${esc(x.selectedSource||'Not selected')}</td><td>${x.record?esc(JSON.stringify(x.record.dimensions)):'Not selected'}</td><td>${esc(x.releaseStatus)}</td></tr>`).join('');return `<section><h2>Door / Window / Stair Component Dimension Schedule</h2><p>Generated ${esc(d.generatedAt)}. User-confirmed dimensions only; professional review remains required.</p><table><thead><tr><th>Component</th><th>Source</th><th>Dimensions</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><p><b>Limitations:</b> ${d.limits.map(esc).join(' · ')}</p></section>`;},clear:()=>Object.keys(TYPES).forEach(clearSection)};
    refreshAllSources();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
