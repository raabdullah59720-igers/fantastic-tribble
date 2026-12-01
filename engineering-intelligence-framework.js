/* TERRAVEX Engineering Intelligence & Data Verification Framework v86
 * Additive project data orchestration. Reuses existing Workspace, Solver Core,
 * V82 user-authorized site assessment, V84.1 verification and component schedules.
 * No background geolocation, no silent external solver substitution, no fabricated data.
 */
(() => {
  'use strict';
  if (window.TERRAVEX_ENGINEERING_INTELLIGENCE?.version === '86.0.0') return;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
  const clone = value => { try { return JSON.parse(JSON.stringify(value)); } catch (_) { return null; } };
  const state = { initialized:false, running:false, stale:true, lastWorkflow:null, lastFingerprint:'', lastError:null, revision:0 };

  function api(name){ return window[name] || null; }
  function workspaceSnapshot(){ try { return api('TERRAVEX_ENGINEERING_WORKSPACE')?.getDisciplineSnapshot?.() || {project:'Untitled Engineering Project',files:[]}; } catch (_) { return {project:'Untitled Engineering Project',files:[]}; } }
  function safeFile(file){ return {id:file.id,name:file.name,ext:file.ext,category:file.category,status:file.status,detail:file.detail,hash:file.hash,size:file.size,addedAt:file.addedAt,parsedSummary:file.parsed ? summarizeParsed(file) : null}; }
  function summarizeParsed(file){
    const p=file.parsed||{};
    if(file.ext==='dxf')return {entityCount:p.entityCount,pathCount:p.pathCount,layerCount:p.layerCount,units:p.units,insUnits:p.insUnits,bounds:p.bounds,hasZ:p.hasZ,counts:p.counts};
    if(file.ext==='ifc')return {schema:p.schema,counts:p.counts,total:p.total,geometryParsed:!!p.geometryParsed};
    if(file.ext==='csv')return {rowCount:p.rowCount,preview:p.preview};
    if(file.ext==='html'||file.ext==='htm')return {title:p.title,headings:p.headings,excerpt:p.excerpt};
    return clone(p);
  }
  function siteReport(){ try { return api('TERRAVEX_SITE_ASSESSMENT')?.getReportData?.() || null; } catch (_) { return null; } }
  function componentSchedule(){ try { return api('TERRAVEX_PROJECT_COMPONENT_STUDIO')?.getSchedule?.() || null; } catch (_) { return null; } }
  function accuracyAudit(){ try { return api('TERRAVEX_ENGINEERING_ACCURACY')?.getLatestAudit?.() || null; } catch (_) { return null; } }
  function benchmarkData(){ try { return api('TERRAVEX_ENGINEERING_ACCURACY')?.getLatestBenchmarks?.() || null; } catch (_) { return null; } }
  function solverState(){ try { return api('TERRAVEX_ENGINEERING_SOLVER_CORE')?.getState?.() || null; } catch (_) { return null; } }
  function automationData(){
    const a=api('TERRAVEX_ENGINEERING_AUTOMATION');
    try { return {version:a?.version||null,studioAudit:clone(a?.getStudioAudit?.()||null),workspaceSnapshot:clone(a?.getWorkspaceSnapshot?.()||null)}; }
    catch (_) { return {version:a?.version||null,studioAudit:null,workspaceSnapshot:null}; }
  }
  function fingerprint(value){
    const text=JSON.stringify(value);
    let hash=2166136261;
    for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
    return (hash>>>0).toString(16).padStart(8,'0');
  }
  function buildMasterModel(){
    const ws=workspaceSnapshot(),site=siteReport(),components=componentSchedule(),audit=accuracyAudit(),benchmarks=benchmarkData(),solver=solverState();
    const model={
      schema:'TERRAVEX-ENGINEERING-INTELLIGENCE-MASTER-MODEL-v86',release:'V86.0.0',generatedAt:new Date().toISOString(),
      project:{name:ws.project||'Untitled Engineering Project',sourceCount:(ws.files||[]).length,selectedFileId:ws.selectedFileId||null,selectedDxfName:ws.selectedDxfName||null},
      sources:(ws.files||[]).map(safeFile),
      satelliteAndRemoteEvidence:site?clone(site):null,
      componentSchedules:components?clone(components):null,
      engineeringVerification:audit?clone(audit):null,
      numericalBenchmarks:benchmarks?clone(benchmarks):null,
      solverState:solver?{version:solver.version,workerReady:solver.workerReady,workerError:solver.workerError,stale:solver.stale,remoteConnected:solver.remoteConnected,jobs:(solver.jobs||[]).map(j=>({id:j.id,engineId:j.engineId,status:j.status,verificationStatus:j.verificationStatus,releaseStatus:j.releaseStatus,createdAt:j.createdAt,completedAt:j.completedAt,error:j.error}))}:null,
      automation:automationData(),
      governance:{sourceFilesLocalToBrowserSession:true,uploadedBytesTransmitted:false,locationPermissionRequestedByFramework:false,externalSolverFallback:false,constructionApproval:false}
    };
    model.validation=validateModel(model);
    return model;
  }
  function validateModel(model){
    const findings=[];
    const sources=model.sources||[];
    findings.push({id:'workspace-sources',status:sources.length?'SOURCE_INVENTORY_AVAILABLE':'NO_SOURCE_FILES',level:sources.length?'INFO':'WARN',detail:`${sources.length} file(s) in the current browser session.`});
    const parsed=sources.filter(s=>s.parsedSummary).length;
    findings.push({id:'source-parsing',status:parsed?'PARTIAL_PARSE_AVAILABLE':'NO_PARSED_SOURCE',level:parsed?'INFO':'WARN',detail:`${parsed}/${sources.length} file(s) have a supported metadata/geometry parser. Accepted files are not automatically verified.`});
    const schedule=model.componentSchedules;
    const saved=schedule?.components?.filter(c=>c.record).length||0;
    findings.push({id:'component-dimensions',status:saved?`${saved}_OF_3_USER_CONFIRMED`:'NO_COMPONENT_DIMENSIONS_SAVED',level:saved?'REVIEW':'WARN',detail:'Door / Window / Stair values are user-selected schedules. They still require source checking and professional review.'});
    const site=model.satelliteAndRemoteEvidence;
    if(site){
      const groups=[site.terrain,site.soilContext,site.hydrology,site.satelliteScenes?.sentinel1,site.satelliteScenes?.sentinel2];
      const available=groups.filter(x=>x?.status==='AVAILABLE').length;
      findings.push({id:'remote-sensing',status:`${available}_OF_5_PROVIDER_CHECKS_AVAILABLE`,level:available?'INFO':'WARN',detail:'Uses the existing optional one-time-location V82 workflow. Metadata/reanalysis/model products must retain their own resolution and limitations.'});
    } else findings.push({id:'remote-sensing',status:'OPTIONAL_SITE_ASSESSMENT_NOT_RUN',level:'INFO',detail:'No location is requested by this framework. Enable and run the existing Optional Site Assessment to query public providers.'});
    const audit=model.engineeringVerification;
    findings.push({id:'engineering-verification',status:audit?.overallStatus||'NOT_RUN',level:audit?(audit.stale?'WARN':'REVIEW'):'WARN',detail:audit?(audit.stale?'Audit input fingerprint is stale. Re-run verification.':'Existing V84.1 verification snapshot is available; its limits remain applicable.'):'Run the existing Engineering Accuracy Verification when suitable inputs are ready.'});
    const b=model.numericalBenchmarks;
    findings.push({id:'numerical-benchmarks',status:b?.status||'NOT_RUN',level:b?.status==='PASSED'?'INFO':'WARN',detail:b?`${b.passed||0} passed / ${b.failed||0} failed / ${b.skipped||0} skipped`:'No current benchmark report.'});
    const solver=model.solverState;
    findings.push({id:'solver-runtime',status:solver?.workerReady?'LOCAL_WORKER_READY':solver?.workerError?'LOCAL_WORKER_ERROR':'NOT_READY',level:solver?.workerReady?'INFO':'WARN',detail:solver?.workerReady?'Existing bounded local kernels are available; external 3D/FEM solvers are separately configured.':(solver?.workerError||'Local Worker not ready.')} );
    const blocking=findings.filter(x=>x.level==='BLOCKED'||x.level==='FAIL').length;
    return {generatedAt:new Date().toISOString(),findings,counts:{total:findings.length,blocked:blocking,warnings:findings.filter(x=>x.level==='WARN').length,review:findings.filter(x=>x.level==='REVIEW').length,info:findings.filter(x=>x.level==='INFO').length},releaseStatus:'ENGINEERING_EVIDENCE_AND_WORKFLOW_COORDINATION_ONLY_NOT_FOR_CONSTRUCTION'};
  }
  function statusLine(){
    const model=buildMasterModel();
    const validation=model.validation;
    const rows=validation.findings.map(f=>`<div class="tvx-eif-row"><span class="tvx-eif-dot ${f.level.toLowerCase()}"></span><div><b>${esc(f.id.replace(/-/g,' ').toUpperCase())}</b><small>${esc(f.detail)}</small></div><strong>${esc(f.status)}</strong></div>`).join('');
    const host=$('tvxEifFindings');if(host)host.innerHTML=rows;
    const stat=$('tvxEifStatus');if(stat){stat.textContent=state.running?'AUTOMATION RUNNING…':state.stale?'INPUTS UPDATED · RECHECK REQUIRED':'WORKFLOW SNAPSHOT READY';stat.className='tvx-eif-status '+(state.running?'running':state.stale?'stale':'ready');}
    const counts=$('tvxEifCounts');if(counts)counts.textContent=`${validation.counts.warnings} warnings · ${validation.counts.review} review items · ${validation.counts.info} information items`;
    return model;
  }
  function mount(){
    const root=$('page-engworkspace');if(!root||$('tvxEngineeringIntelligencePanel'))return;
    const section=document.createElement('section');section.id='tvxEngineeringIntelligencePanel';section.className='tvx-eif-panel';section.setAttribute('aria-labelledby','tvxEifTitle');
    section.innerHTML=`<div class="tvx-eif-head"><div><div class="eyebrow">TERRAVEX / MASTER PROJECT DATA & AUTOMATION</div><h3 id="tvxEifTitle">09 / ENGINEERING INTELLIGENCE & DATA VERIFICATION FRAMEWORK</h3><p>One project snapshot coordinates uploaded evidence, Door/Window/Stair schedules, optional satellite/site evidence, existing solver history and the existing Engineering Accuracy verifier. It does not replace any existing calculation engine.</p></div><span class="tvx-eif-status stale" id="tvxEifStatus">INITIALISING</span></div>
      <div class="tvx-eif-privacy"><b>AUTOMATION & DATA BOUNDARY:</b> file processing is local to this browser session. Public satellite/reanalysis requests occur only through the existing user-enabled Site Assessment and send coordinates to its named providers. This framework does not request location, perform continuous tracking, upload your drawings to a server, or claim an external solver is connected.</div>
      <div class="tvx-eif-counts" id="tvxEifCounts">Waiting for Workspace data…</div><div class="tvx-eif-findings" id="tvxEifFindings"></div>
      <div class="tvx-eif-actions"><button class="btn primary" id="tvxEifRun" type="button">RUN AUTOMATED PROJECT WORKFLOW</button><button class="btn" id="tvxEifHtml" type="button">EXPORT UNIFIED ENGINEERING REPORT (HTML)</button><button class="btn" id="tvxEifJson" type="button">EXPORT MASTER PROJECT DATA (JSON)</button><button class="btn" id="tvxEifOpenSite" type="button">OPEN OPTIONAL SATELLITE SITE ASSESSMENT</button></div>
      <div class="tvx-eif-runlog" id="tvxEifRunLog" role="status" aria-live="polite">Workflow has not been run in this session. Uploaded files and component dimensions will be included in the next project snapshot.</div>
      <p class="tvx-eif-foot">Automation runs only modules that are currently available. Unsupported document extraction, missing survey/geotechnical data, unavailable satellite responses, unconnected external solvers and code-review tasks remain explicitly open. This is not a construction release.</p>`;
    root.appendChild(section);
    $('tvxEifRun')?.addEventListener('click',runWorkflow);
    $('tvxEifHtml')?.addEventListener('click',()=>{const model=statusLine();download('TERRAVEX-UNIFIED-ENGINEERING-INTELLIGENCE-REPORT.html',reportHtml(model),'text/html;charset=utf-8');});
    $('tvxEifJson')?.addEventListener('click',()=>{const model=statusLine();download('TERRAVEX-ENGINEERING-INTELLIGENCE-MASTER-MODEL.json',JSON.stringify(model,null,2),'application/json');});
    $('tvxEifOpenSite')?.addEventListener('click',()=>{const target=$('tvxSaTitle')||$('tvxSaEnable');if(target){target.scrollIntoView?.({behavior:'smooth',block:'center'});target.focus?.({preventScroll:true});}});
    statusLine();
  }
  async function runWorkflow(){
    if(state.running)return state.lastWorkflow;
    state.running=true;state.stale=false;state.lastError=null;statusLine();
    const log=$('tvxEifRunLog');if(log)log.textContent='Running available intake, benchmark, verification and solver workflows. Site location will not be requested automatically.';
    const results=[];
    try{
      const ws=api('TERRAVEX_ENGINEERING_WORKSPACE');
      if(ws?.runAudit){try{const r=ws.runAudit();results.push({module:'Workspace source audit',status:r?'COMPLETED':'NO_RESULT'});}catch(e){results.push({module:'Workspace source audit',status:'ERROR',detail:String(e.message||e)});}}
      const acc=api('TERRAVEX_ENGINEERING_ACCURACY');
      if(acc?.runBenchmarks){try{const r=await acc.runBenchmarks();results.push({module:'Numerical benchmark suite',status:r?.status||'COMPLETED',summary:r?.summary||null});}catch(e){results.push({module:'Numerical benchmark suite',status:'ERROR',detail:String(e.message||e)});}}
      if(acc?.runFullAudit){try{const r=acc.runFullAudit();results.push({module:'Engineering input / design verification',status:r?.overallStatus||'COMPLETED'});}catch(e){results.push({module:'Engineering input / design verification',status:'ERROR',detail:String(e.message||e)});}}
      const solver=api('TERRAVEX_ENGINEERING_SOLVER_CORE');
      if(solver?.runEligibleAnalyses){
        try{const before=solver.getState?.();if(before?.workerReady){const r=await solver.runEligibleAnalyses();results.push({module:'Eligible local solver workflow',status:r?.status||'COMPLETED_WITH_OPEN_ITEMS',itemsSummary:r?.itemsSummary||null});}else results.push({module:'Eligible local solver workflow',status:'NOT_RUN',detail:before?.workerError||'Local Worker not ready. No external solver was substituted.'});}
        catch(e){results.push({module:'Eligible local solver workflow',status:'ERROR',detail:String(e.message||e)});}
      }
      const site=siteReport();results.push({module:'Satellite / site assessment',status:site?'EXISTING_USER_AUTHORIZED_REPORT_INCLUDED':'NOT_RUN · OPTIONAL USER ACTION REQUIRED',detail:site?'Existing V82 provider report included. No new location request made.':'Enable and run the separate Optional Site Assessment when you choose.'});
      const components=componentSchedule();results.push({module:'Door / Window / Stair component schedules',status:components?`${components.components.filter(x=>x.record).length}/3 USER SCHEDULES AVAILABLE`:'NOT_MOUNTED'});
      state.lastWorkflow={generatedAt:new Date().toISOString(),results,releaseStatus:'AUTOMATED_EVIDENCE_AND_AVAILABLE_SOLVERS_ONLY_NOT_FOR_CONSTRUCTION'};
      state.lastFingerprint=fingerprint(buildMasterModel());state.stale=false;
      if(log)log.textContent=results.map(r=>`${r.module}: ${r.status}${r.detail?' — '+r.detail:''}`).join('\n');
      return state.lastWorkflow;
    }catch(error){state.lastError=String(error.message||error);if(log)log.textContent='Workflow stopped: '+state.lastError;throw error;}
    finally{state.running=false;statusLine();}
  }
  function reportHtml(model){
    const x=model||buildMasterModel(),v=x.validation||validateModel(x),rows=v.findings.map(f=>`<tr><td>${esc(f.id)}</td><td>${esc(f.status)}</td><td>${esc(f.detail)}</td></tr>`).join('');
    const sourceRows=(x.sources||[]).map(f=>`<tr><td>${esc(f.name)}</td><td>${esc(f.ext)}</td><td>${esc(f.category)}</td><td>${esc(f.status)}</td><td>${esc(f.hash)}</td></tr>`).join('');
    const site=x.satelliteAndRemoteEvidence;
    const siteJson=site?JSON.stringify(site,null,2):'Optional site assessment not run. No location was requested by this framework.';
    const components=x.componentSchedules;
    const compRows=(components?.components||[]).map(c=>`<tr><td>${esc(c.label)}</td><td>${esc(c.selectedSource||'Not selected')}</td><td>${esc(c.record?JSON.stringify(c.record.dimensions):'No saved dimensions')}</td><td>${esc(c.releaseStatus)}</td></tr>`).join('');
    const audit=x.engineeringVerification;
    const auditRows=[...(audit?.projectEnvelope?.rows||[]),...(audit?.backgroundEvidence?.rows||[]),...(audit?.structuralScreen?.rows||[]),...(audit?.designWorkflow?.rows||[])].map(r=>`<tr><td>${esc(r.label)}</td><td>${esc(r.status)}</td><td>${esc(r.detail)}</td></tr>`).join('');
    const bench=x.numericalBenchmarks?.results||[];
    const solverRows=(x.solverState?.jobs||[]).map(j=>`<tr><td>${esc(j.engineId)}</td><td>${esc(j.status)}</td><td>${esc(j.verificationStatus)}</td><td>${esc(j.releaseStatus)}</td></tr>`).join('');
    const workflow=(state.lastWorkflow?.results||[]).map(r=>`<li><b>${esc(r.module)}:</b> ${esc(r.status)} ${esc(r.detail||'')}</li>`).join('');
    let siteSection='';
    try{siteSection=api('TERRAVEX_SITE_ASSESSMENT')?.renderReportSection?.()||'';}catch(_){siteSection='';}
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(x.project?.name||'TERRAVEX')} · Engineering Intelligence Report</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1200px;margin:28px auto;padding:0 20px;color:#182d3b}h1,h2{color:#104f70}table{border-collapse:collapse;width:100%;margin:12px 0;font-size:12px}th,td{border:1px solid #ccd8e0;padding:7px;text-align:left;vertical-align:top}th{background:#eef4f7}.warning{padding:12px;background:#fff3dd;border-left:4px solid #c8933b}.muted{color:#586e7c}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f8;padding:12px;font-size:11px}</style></head><body><h1>TERRAVEX ENGINEERING INTELLIGENCE & DATA VERIFICATION REPORT</h1><p><b>Project:</b> ${esc(x.project?.name)} · <b>Generated:</b> ${esc(x.generatedAt)} · <b>Release:</b> ${esc(x.release)}</p><div class="warning"><b>ENGINEERING RELEASE BOUNDARY:</b> This is an evidence, design-component schedule and automated verification report. It is not a construction drawing, design certificate, code-compliance certificate or professional approval. Missing data remains missing; modelled/reanalysis data is not relabelled as field measurement.</div><h2>1. Master Data Validation</h2><p>${esc(v.counts.warnings)} warning(s) · ${esc(v.counts.review)} review item(s) · ${esc(v.counts.info)} information item(s)</p><table><thead><tr><th>Finding</th><th>Status</th><th>Detail</th></tr></thead><tbody>${rows}</tbody></table><h2>2. Uploaded Engineering Sources</h2><table><thead><tr><th>File</th><th>Type</th><th>Category</th><th>Status</th><th>SHA-256</th></tr></thead><tbody>${sourceRows||'<tr><td colspan="5">No uploaded sources.</td></tr>'}</tbody></table><h2>3. Door / Window / Stair Dimension Schedules</h2><table><thead><tr><th>Component</th><th>Source</th><th>User-selected dimensions</th><th>Status</th></tr></thead><tbody>${compRows||'<tr><td colspan="4">Component monitor not used or no schedule saved.</td></tr>'}</tbody></table><h2>4. Satellite / Remote-Sensing Evidence</h2>${siteSection}<pre>${esc(siteJson)}</pre><p class="muted">Satellite scene catalogue metadata, DEM-derived terrain context, ERA5 reanalysis and GloFAS model output retain separate source, timestamp, spatial resolution and limitations. They are not SPT/CPT/lab tests, direct groundwater depth, measured gauge stage or parcel-level survey.</p><h2>5. Engineering Accuracy Audit</h2><p>${esc(audit?.overallStatus||'NOT RUN')} · stale: ${esc(audit?.stale??'unknown')}</p><table><thead><tr><th>Check</th><th>Status</th><th>Detail</th></tr></thead><tbody>${auditRows||'<tr><td colspan="3">No verification audit available.</td></tr>'}</tbody></table><h2>6. Numerical Benchmark Results</h2><p>${esc(x.numericalBenchmarks?.status||'NOT RUN')}</p><table><thead><tr><th>Benchmark</th><th>Status</th><th>Detail</th></tr></thead><tbody>${bench.map(b=>`<tr><td>${esc(b.name)}</td><td>${esc(b.status)}</td><td>${esc(b.detail||'')}</td></tr>`).join('')||'<tr><td colspan="3">No benchmark suite result.</td></tr>'}</tbody></table><h2>7. Existing Solver Jobs</h2><table><thead><tr><th>Engine</th><th>Status</th><th>Verification</th><th>Release status</th></tr></thead><tbody>${solverRows||'<tr><td colspan="4">No solver jobs available.</td></tr>'}</tbody></table><h2>8. Automated Workflow Run</h2><ul>${workflow||'<li>Workflow not run in this session.</li>'}</ul><h2>9. Master JSON Snapshot</h2><pre>${esc(JSON.stringify(x,null,2))}</pre><h2>10. Mandatory Limitations</h2><ul><li>Remote sensing/reanalysis data is contextual and retains native product limitations.</li><li>Uploaded PDF is displayed through the browser viewer; this module does not perform OCR or dimension extraction.</li><li>DWG/Revit and IFC geometry extraction is not connected by this module; supported ASCII DXF geometry is bounded to the existing parser.</li><li>Door/Window/Stair schedules require user inspection and confirmation and remain subject to architect/engineer review.</li><li>Only currently available local solver kernels are executed; external 3D FEM, geotechnical, MEP, fire and CFD solvers are not implied to be connected.</li><li>No professional sign-off, permit or construction approval is generated.</li></ul></body></html>`;
  }
  function download(name,data,type){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function markStale(){if(state.running)return;state.stale=true;state.revision++;statusLine();}
  function init(){
    if(state.initialized)return;state.initialized=true;mount();
    window.addEventListener('tvx:engineering-workspace-updated',markStale);
    window.addEventListener('tvx:component-schedule-updated',markStale);
    window.addEventListener('tvx:site-assessment-updated',markStale);
    window.addEventListener('tvx:engineering-verification-updated',markStale);
    document.addEventListener('input',event=>{if(event.target?.closest('#page-engworkspace,#page-engineering'))markStale();},true);
    document.addEventListener('change',event=>{if(event.target?.closest('#page-engworkspace,#page-engineering'))markStale();},true);
    window.TERRAVEX_ENGINEERING_INTELLIGENCE={version:'86.0.0',getMasterModel:buildMasterModel,getStatus:()=>({version:'86.0.0',stale:state.stale,running:state.running,lastWorkflow:clone(state.lastWorkflow),lastError:state.lastError}),runAutomatedWorkflow:runWorkflow,exportHtml:()=>{const m=buildMasterModel();download('TERRAVEX-UNIFIED-ENGINEERING-INTELLIGENCE-REPORT.html',reportHtml(m),'text/html;charset=utf-8');return m;},exportJson:()=>{const m=buildMasterModel();download('TERRAVEX-ENGINEERING-INTELLIGENCE-MASTER-MODEL.json',JSON.stringify(m,null,2),'application/json');return m;},renderReportSection:()=>reportHtml(buildMasterModel())};
    statusLine();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
