/* TERRAVEX v87 — AI-Assisted Engineering Design & Construction Preparation System.
 * Additive control deck for the existing Engineering Project Workspace.
 * Reuses existing upload/parser/2D/3D/solver/report APIs; does not create duplicate data stores.
 * Explicitly labels unsupported analysis rather than fabricating results.
 */
(() => {
  'use strict';
  if (window.TERRAVEX_AEC_PREP?.version === '87.0.0') return;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
  const fmtBytes = n => {
    const v = Number(n) || 0;
    if (v < 1024) return `${v} B`;
    if (v < 1048576) return `${(v / 1024).toFixed(1)} KB`;
    return `${(v / 1048576).toFixed(2)} MB`;
  };
  const state = { mounted:false, lastAudit:null, lastReport:null };
  const api = () => window.TERRAVEX_ENGINEERING_WORKSPACE || null;

  function ensurePanel() {
    const page = $('page-engworkspace');
    if (!page || $('tvxAecpControlDeck')) return !!$('tvxAecpControlDeck');
    const safety = page.querySelector('.tvx-epw-safety');
    if (!safety) return false;
    const panel = document.createElement('section');
    panel.id = 'tvxAecpControlDeck';
    panel.className = 'tvx-aecp-shell';
    panel.setAttribute('aria-labelledby','tvxAecpTitle');
    panel.innerHTML = `
      <div class="tvx-aecp-heading">
        <div>
          <div class="tvx-aecp-kicker">TERRAVEX / ENGINEERING INTELLIGENCE / V87</div>
          <h3 id="tvxAecpTitle">AI-ASSISTED ENGINEERING DESIGN & CONSTRUCTION PREPARATION SYSTEM</h3>
          <p>One source-controlled workflow for design intake, supported 2D/3D geometry review, engineering evidence checks and final project documentation. This release uses local deterministic parsers and rules; no generative-AI inference service is connected.</p>
        </div>
        <span class="tvx-aecp-live" id="tvxAecpDeckStatus">WAITING FOR PROJECT DATA</span>
      </div>
      <div class="tvx-aecp-actions">
        <button class="btn primary" type="button" id="tvxAecpUpload">＋ UPLOAD DESIGN</button>
        <button class="btn" type="button" id="tvxAecpRun">RUN INTAKE & VALIDATION</button>
        <button class="btn" type="button" id="tvxAecpHtml">GENERATE FINAL REVIEW</button>
        <button class="btn" type="button" id="tvxAecpPrint">PRINT / SAVE AS PDF</button>
        <button class="btn" type="button" id="tvxAecpManifest">EXPORT PROJECT JSON</button>
      </div>
      <div class="tvx-aecp-flow" aria-label="Engineering workflow">
        <div><b>01</b><span>UPLOAD</span></div><i>›</i><div><b>02</b><span>INSPECT</span></div><i>›</i><div><b>03</b><span>2D / 3D</span></div><i>›</i><div><b>04</b><span>VERIFY</span></div><i>›</i><div><b>05</b><span>REPORT</span></div><i>›</i><div><b>06</b><span>EXPORT</span></div>
      </div>
      <div class="tvx-aecp-monitors" id="tvxAecpMonitors">
        <article class="tvx-aecp-monitor"><div class="tvx-aecp-monitor-top"><span>01 / 2D DRAWING</span><b id="tvxAecp2dState">WAITING</b></div><strong id="tvxAecp2dValue">No parsed DXF</strong><small>Source-derived geometry only. Scale and units require confirmation.</small></article>
        <article class="tvx-aecp-monitor"><div class="tvx-aecp-monitor-top"><span>02 / 3D MODEL</span><b id="tvxAecp3dState">WAITING</b></div><strong id="tvxAecp3dValue">No 3D coordinates</strong><small>3D viewport uses parsed source coordinates; no synthetic model is substituted.</small></article>
        <article class="tvx-aecp-monitor"><div class="tvx-aecp-monitor-top"><span>03 / ENGINEERING REVIEW</span><b id="tvxAecpEngState">NOT RUN</b></div><strong id="tvxAecpEngValue">Source review pending</strong><small>Readiness and evidence checks are not structural design approval.</small></article>
        <article class="tvx-aecp-monitor"><div class="tvx-aecp-monitor-top"><span>04 / CLASH DETECTION</span><b class="blocked">NOT CONNECTED</b></div><strong>Dedicated clash solver unavailable</strong><small>No geometric or BIM clash result is claimed by this control deck.</small></article>
        <article class="tvx-aecp-monitor"><div class="tvx-aecp-monitor-top"><span>05 / BOQ & COST</span><b class="blocked">NOT VERIFIED</b></div><strong>Material schedule / rates required</strong><small>Geometry lengths or areas are not a verified material BOQ or market estimate.</small></article>
        <article class="tvx-aecp-monitor"><div class="tvx-aecp-monitor-top"><span>06 / FINAL REPORT</span><b id="tvxAecpReportState">NOT GENERATED</b></div><strong id="tvxAecpReportValue">Project review report</strong><small>Generated report records sources, evidence gaps, parser limitations and review status.</small></article>
        <article class="tvx-aecp-monitor tvx-aecp-monitor-output"><div class="tvx-aecp-monitor-top"><span>07 / OUTPUT CENTER</span><b id="tvxAecpOutputState">READY</b></div><strong>HTML · PDF via Print · JSON</strong><small>Existing 2D/3D review exports remain available below in the original workspace.</small></article>
      </div>
      <div class="tvx-aecp-note" id="tvxAecpNote" role="status" aria-live="polite">This panel is integrated with the existing Engineering Project Workspace. This build does not call a generative-AI service. Upload files below or use UPLOAD DESIGN above; uploaded bytes remain in the current browser session.</div>`;
    safety.insertAdjacentElement('afterend', panel);
    state.mounted = true;
    bind();
    refresh();
    return true;
  }

  function getSnapshot() {
    try { return api()?.getDisciplineSnapshot?.() || { project:'Untitled Engineering Project', files:[] }; }
    catch (_) { return { project:'Untitled Engineering Project', files:[] }; }
  }
  function updateText(id, value) { const el=$(id); if(el) el.textContent=String(value ?? '—'); }
  function setStatus(id, value, cls='') {
    const el=$(id); if(!el) return;
    el.textContent=value;
    el.className = cls ? cls : '';
  }
  function refresh() {
    if (!state.mounted) return;
    const snap=getSnapshot(), files=snap.files||[];
    const dxfs=files.filter(f=>f.ext==='dxf'&&f.parsed);
    const selected=files.find(f=>f.id===snap.selectedFileId) || dxfs[0] || null;
    const dxf=selected?.parsed || null;
    updateText('tvxAecp2dValue', dxfs.length ? `${dxfs.length} parsed DXF source(s) · ${dxfs.reduce((n,f)=>n+(f.parsed.pathCount||0),0)} paths` : 'No parsed DXF');
    setStatus('tvxAecp2dState', dxfs.length ? 'SOURCE AVAILABLE' : 'WAITING', dxfs.length ? 'good' : '');
    const hasZ=!!(dxf?.hasZ);
    updateText('tvxAecp3dValue', hasZ ? `${selected.name} · Z coordinates detected` : (dxf ? 'Planar / no non-zero Z range' : 'No 3D coordinates'));
    setStatus('tvxAecp3dState', hasZ ? '3D INPUT' : 'NOT AVAILABLE', hasZ ? 'good' : '');
    updateText('tvxAecpEngValue', state.lastAudit ? `${state.lastAudit.counts?.files||0} source(s) reviewed · intake only` : 'Source review pending');
    setStatus('tvxAecpEngState', state.lastAudit ? 'INTAKE COMPLETE' : 'NOT RUN', state.lastAudit ? 'warn' : '');
    updateText('tvxAecpReportValue', state.lastReport ? `Generated ${new Date(state.lastReport).toLocaleString()}` : 'Project review report');
    setStatus('tvxAecpReportState', state.lastReport ? 'GENERATED' : 'NOT GENERATED', state.lastReport ? 'good' : '');
    updateText('tvxAecpDeckStatus', files.length ? `${files.length} SOURCE FILE(S) · LOCAL SESSION` : 'WAITING FOR PROJECT DATA');
    updateText('tvxAecpOutputState', state.lastReport ? 'REPORT READY' : 'EXPORT AVAILABLE');
    const note=$('tvxAecpNote');
    if(note) note.textContent = files.length
      ? `${files.length} source file(s) detected. ${dxfs.length} ASCII DXF file(s) parsed. Review results describe available evidence only; unsupported formats and unconnected solvers remain explicitly blocked.`
      : 'Waiting for project files. Upload a supported ASCII DXF to populate the source-based 2D and 3D monitors.';
  }

  function runReview() {
    const workspace=api();
    if(!workspace?.runAudit) throw new Error('The existing Engineering Project Workspace API is not ready. Reload the page and try again.');
    state.lastAudit=workspace.runAudit();
    refresh();
    return state.lastAudit;
  }
  function reportHtml() {
    const audit=runReview();
    const snap=getSnapshot();
    const rows=(audit.files||[]).map(f=>`<tr><td>${esc(f.name)}</td><td>${esc(String(f.ext||'').toUpperCase())}</td><td>${esc(f.category)}</td><td>${esc(f.status)}</td><td>${esc(f.detail)}</td><td>${esc(f.hash)}</td></tr>`).join('');
    const packs=(audit.packs||[]).map(p=>`<tr><td>${esc(p.name)}</td><td>${p.ok?'SOURCE DETECTED':'SOURCE MISSING'}</td><td>${esc(p.need)}</td><td>${esc(p.solver)}</td></tr>`).join('');
    const limitations=(audit.limitations||[]).map(x=>`<li>${esc(x)}</li>`).join('');
    const selected=(snap.files||[]).find(f=>f.id===snap.selectedFileId);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(audit.project)} — TERRAVEX Engineering Review</title><style>
      body{font:14px/1.55 Arial,sans-serif;color:#172637;max-width:1180px;margin:28px auto;padding:0 22px}
      h1,h2{color:#123e5d}h1{font-size:24px}h2{font-size:17px;margin-top:26px}
      .flag{padding:13px;border-left:4px solid #c18b32;background:#fff4df;margin:18px 0}
      .meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.meta div{border:1px solid #ccd7e1;padding:10px;border-radius:7px}
      table{width:100%;border-collapse:collapse;margin:12px 0;font-size:11px;table-layout:fixed;overflow-wrap:anywhere}
      th,td{border:1px solid #cbd5df;padding:7px;text-align:left;vertical-align:top}th{background:#e8eff5}
      .small{color:#536a7c;font-size:12px}footer{border-top:1px solid #ccd7df;margin-top:28px;padding-top:12px;color:#526779;font-size:11px}
      @media print{body{margin:10mm;max-width:none}.no-print{display:none}}
    </style></head><body>
      <h1>TERRAVEX — AI-Assisted Engineering Design & Construction Preparation System</h1>
      <h2>${esc(audit.project||snap.project||'Untitled Project')}</h2>
      <div class="meta"><div><b>Generated</b><br>${esc(audit.createdAt||new Date().toISOString())}</div><div><b>Source files</b><br>${(audit.files||[]).length}</div><div><b>Parsed DXF</b><br>${(audit.files||[]).filter(f=>f.ext==='dxf'&&f.status==='GEOMETRY PARSED').length}</div></div>
      <div class="flag"><b>ENGINEERING RELEASE STATUS: INTAKE / SOURCE REVIEW ONLY — NOT FOR CONSTRUCTION.</b><br>This report documents file intake, supported parsing and evidence gaps. It is not a structural calculation package, BIM coordination certificate, code-compliance statement or professional approval.</div>
      <h2>1. Source File Register</h2><table><thead><tr><th>File</th><th>Format</th><th>Class</th><th>Processing status</th><th>Finding</th><th>SHA-256</th></tr></thead><tbody>${rows||'<tr><td colspan="6">No source files uploaded.</td></tr>'}</tbody></table>
      <h2>2. Engineering Work-Package Readiness</h2><table><thead><tr><th>Work package</th><th>Source status</th><th>Required evidence</th><th>Capability boundary</th></tr></thead><tbody>${packs||'<tr><td colspan="4">No work-package review available.</td></tr>'}</tbody></table>
      <h2>3. Selected Geometry Source</h2><p>${selected?`${esc(selected.name)} — ${esc(selected.status)} — ${esc(selected.detail)}`:'No source selected.'}</p>
      <h2>4. Processing Limitations</h2><ul>${limitations}</ul>
      <h2>5. Verification & Release Statement</h2><p>File acceptance does not establish engineering correctness. Parsed geometry may be incomplete due to unsupported entities, missing blocks, external references, unspecified units or format limitations. Missing loads, material properties, restraints, code basis and design criteria are not inferred.</p>
      <p><b>Automation disclosure:</b> This release uses local deterministic parsing and rules-based checks; no generative-AI model or external engineering solver is connected. <b>Result classification:</b> SOURCE INTAKE / GEOMETRY PREVIEW / EVIDENCE GAP REVIEW. Structural, geotechnical, MEP, fire, energy and full BIM clash calculations must only be issued by validated discipline-specific engines and independently reviewed by the responsible qualified engineer.</p>
      <footer>Generated locally by TERRAVEX. Source files remain in the browser session; this report does not transmit uploaded file bytes to a server.</footer>
      <p class="no-print"><button onclick="window.print()">Print / Save as PDF</button></p>
      </body></html>`;
  }
  function download(name, text, type) {
    const blob=new Blob([text],{type});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function generateHtml() {
    const html=reportHtml();
    state.lastReport=new Date().toISOString();
    download('TERRAVEX-ENGINEERING-PROJECT-REVIEW.html',html,'text/html;charset=utf-8');
    refresh();
  }
  function printPdf() {
    const html=reportHtml();
    state.lastReport=new Date().toISOString();
    const w=window.open('','_blank');
    if(!w) { updateText('tvxAecpNote','Popup blocked. Allow pop-ups for this site, then retry PRINT / SAVE AS PDF.'); return; }
    w.document.open(); w.document.write(html); w.document.close(); w.focus();
    window.setTimeout(()=>{ try { w.print(); } catch (_) {} },500);
    refresh();
  }
  function exportManifest() {
    const manifest=api()?.manifest?.();
    if(!manifest) throw new Error('Project manifest API is unavailable.');
    download('TERRAVEX-ENGINEERING-PROJECT-MANIFEST.json',JSON.stringify(manifest,null,2),'application/json');
  }
  function bind() {
    $('tvxAecpUpload')?.addEventListener('click',()=> $('tvxEpwChooseDesign')?.click());
    $('tvxAecpRun')?.addEventListener('click',()=>{try{runReview();}catch(e){updateText('tvxAecpNote',e.message);}});
    $('tvxAecpHtml')?.addEventListener('click',()=>{try{generateHtml();}catch(e){updateText('tvxAecpNote',e.message);}});
    $('tvxAecpPrint')?.addEventListener('click',()=>{try{printPdf();}catch(e){updateText('tvxAecpNote',e.message);}});
    $('tvxAecpManifest')?.addEventListener('click',()=>{try{exportManifest();}catch(e){updateText('tvxAecpNote',e.message);}});
    window.addEventListener('tvx:engineering-workspace-updated',refresh);
    window.addEventListener('pageshow',refresh);
  }
  function init() {
    if(!ensurePanel()) return;
    refresh();
    const page=$('page-engworkspace');
    if(page&&window.MutationObserver){
      const observer=new MutationObserver(()=>{if(page.classList.contains('active'))refresh();});
      observer.observe(page,{attributes:true,attributeFilter:['class']});
    }
    window.TERRAVEX_AEC_PREP={
      version:'87.0.0',
      refresh,
      runReview,
      generateHtml,
      getStatus:()=>({version:'87.0.0',sourceCount:getSnapshot().files.length,auditAvailable:!!state.lastAudit,reportGeneratedAt:state.lastReport,clashSolver:'NOT_CONNECTED',materialBoq:'NOT_VERIFIED'})
    };
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
