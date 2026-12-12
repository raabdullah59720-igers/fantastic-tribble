/* TERRAVEX v166.0.0 — Source-traceable detailed CAD + cryptographic evidence package.
 * Compatibility path is retained so existing v165 references do not break.
 */
(function(root){
  'use strict';
  if(!root||!root.document||root.TERRAVEX_ENGINEERING_DETAIL_DRAWING_PACK_V165)return;
  const doc=root.document;
  const VERSION='166.0.0';
  const $=id=>doc.getElementById(id);
  const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const state={bundle:null,audit:null,sourceKey:'',mounted:false,building:false};
  const core=()=>root.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
  const envelope=()=>root.TERRAVEX_ENGINEERING_LOAD_COMBINATION_ENVELOPE_V164;
  const status=(message,tone='partial')=>{const el=$('tvxEavV165Status');if(el){el.textContent=message;el.dataset.tone=tone;}};
  const text=(id,value)=>{const el=$(id);if(el)el.textContent=String(value==null?'':value);};
  const encoder=()=>new root.TextEncoder();
  function download(name,content,type){
    if(typeof content!=='string'||!content.length)throw new Error('The requested output is empty.');
    const blob=new root.Blob([content],{type:type||'text/plain;charset=utf-8'});
    const url=root.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;a.rel='noopener';a.style.display='none';doc.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),20000);
  }
  function downloadBytes(name,bytes,type){
    if(!(bytes instanceof Uint8Array)||!bytes.length)throw new Error('The requested binary output is empty.');
    const blob=new root.Blob([bytes],{type:type||'application/zip'});
    const url=root.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;a.rel='noopener';a.style.display='none';doc.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),30000);
  }
  function clear(reason){state.bundle=null;state.audit=null;state.sourceKey='';renderUnavailable(reason||'Project inputs changed. Re-run v164 analysis, then rebuild the detail CAD package.');}
  function renderUnavailable(message){
    text('tvxEavV165SheetCount','—');text('tvxEavV165EntityCount','—');text('tvxEavV165MemberCount','—');text('tvxEavV165StatusMetric','NOT BUILT');
    const host=$('tvxEavV165Checks');if(host)host.innerHTML=`<div class="tvx-cdac-v165-check" data-status="CHECK"><b>WAITING</b>${esc(message)}</div>`;
    ['tvxEavV165Build','tvxEavV165Dxf2D','tvxEavV165Dxf3D','tvxEavV165Csv','tvxEavV165Report','tvxEavV166Package','tvxEavV166Manifest','tvxEavV166Sums'].forEach(id=>{const b=$(id);if(b)b.disabled=id!=='tvxEavV165Build';});
  }
  function getSnapshot(){
    const api=envelope();
    if(!api||typeof api.getAnalysisSnapshot!=='function')throw new Error('v164 analysis snapshot API is unavailable. Keep v162-v164 dependency files and install the v166 patch.');
    const snapshot=api.getAnalysisSnapshot();
    if(!snapshot)throw new Error('No current v164 result is available. Load a structural model and run LOAD COMBINATION MATRIX analysis first.');
    if(snapshot.stale)throw new Error('The current analysis is stale. Reload the current model and run analysis again.');
    if(!snapshot.model||!snapshot.report)throw new Error('The analysis snapshot is incomplete. Re-run analysis.');
    return snapshot;
  }
  function renderAudit(audit,bundle){
    const host=$('tvxEavV165Checks');if(!host)return;
    const rows=(audit.checks||[]).map(c=>`<div class="tvx-cdac-v165-check" data-status="${esc(c.status)}"><b>${esc(c.status)}</b>${esc(c.label)}<br><span>${esc(c.detail)}</span></div>`);
    rows.push(`<div class="tvx-cdac-v165-check" data-status="CHECK"><b>HOLD</b>Construction / discipline design release<br><span>RCC/steel capacity, reinforcement, connections, foundation, MEP/Fire and full 3D BIM are not inferred by this drawing pack.</span></div>`);
    if(bundle?.evidence?.manifest?.model?.sha256CanonicalJson)rows.push(`<div class="tvx-cdac-v165-check" data-status="PASS"><b>SHA-256</b>Evidence fingerprints generated<br><span>Source ${esc(bundle.evidence.sourceSha256.slice(0,20))}… · Analysis ${esc(bundle.evidence.analysisSha256.slice(0,20))}…</span></div>`);
    host.innerHTML=rows.join('');
    text('tvxEavV165SheetCount',bundle?bundle.drawing.sheetCount:'—');
    text('tvxEavV165EntityCount',bundle?bundle.drawing.entityCount:'—');
    text('tvxEavV165MemberCount',bundle?bundle.snapshot.model.members.length:'—');
    text('tvxEavV165StatusMetric',bundle?bundle.snapshot.status:'NOT BUILT');
    ['tvxEavV165Dxf2D','tvxEavV165Dxf3D','tvxEavV165Csv','tvxEavV165Report'].forEach(id=>{const b=$(id);if(b)b.disabled=!bundle;});
    ['tvxEavV166Package','tvxEavV166Manifest','tvxEavV166Sums'].forEach(id=>{const b=$(id);if(b)b.disabled=!bundle?.evidence;});
  }
  const crcTable=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}return table;})();
  function crc32(bytes){let crc=0xffffffff;for(let i=0;i<bytes.length;i++)crc=crcTable[(crc^bytes[i])&0xff]^(crc>>>8);return (crc^0xffffffff)>>>0;}
  function zipStore(files){
    if(!Array.isArray(files)||!files.length)throw new Error('No files were provided to the trusted ZIP writer.');
    const local=[],central=[];let offset=0;const encoderRef=encoder();
    const dosDateTime=()=>{const d=new Date(),time=(d.getHours()<<11)|(d.getMinutes()<<5)|Math.floor(d.getSeconds()/2),date=((Math.max(1980,d.getFullYear())-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();return {time,date};};
    for(const file of files){
      const name=String(file.path||'').replace(/\\/g,'/').replace(/^\/+/, '');if(!name||name.split('/').some(x=>x==='..'))throw new Error('Unsafe ZIP entry path.');
      const nameBytes=encoderRef.encode(name),data=typeof file.bytes==='string'?encoderRef.encode(file.bytes):file.bytes;
      if(!(data instanceof Uint8Array))throw new Error(`Invalid ZIP content for ${name}.`);
      if(nameBytes.length>65535||data.length>0xffffffff)throw new Error(`ZIP entry exceeds classic ZIP limits: ${name}.`);
      const crc=crc32(data),dt=dosDateTime(),localHeader=new Uint8Array(30+nameBytes.length),lv=new DataView(localHeader.buffer);
      lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint16(10,dt.time,true);lv.setUint16(12,dt.date,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nameBytes.length,true);lv.setUint16(28,0,true);localHeader.set(nameBytes,30);
      local.push(localHeader,data);const centralHeader=new Uint8Array(46+nameBytes.length),cv=new DataView(centralHeader.buffer);
      cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,dt.time,true);cv.setUint16(14,dt.date,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nameBytes.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);centralHeader.set(nameBytes,46);central.push(centralHeader);offset+=localHeader.length+data.length;
    }
    const centralOffset=offset,centralSize=central.reduce((sum,x)=>sum+x.length,0),count=central.length;
    if(count>65535||centralOffset>0xffffffff||centralSize>0xffffffff)throw new Error('The deliverable set exceeds classic ZIP capacity.');
    const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,count,true);ev.setUint16(10,count,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,centralOffset,true);ev.setUint16(20,0,true);
    const total=local.reduce((sum,x)=>sum+x.length,0)+centralSize+end.length,out=new Uint8Array(total);let cursor=0;for(const chunk of [...local,...central,end]){out.set(chunk,cursor);cursor+=chunk.length;}return out;
  }
  function buildSheetIndexCsv(sheets){
    const rows=[['Sheet','Title','File','Entities','DXF Version','Units','Extent Min X','Extent Min Y','Extent Max X','Extent Max Y'],...sheets.map(s=>[s.id,s.title,s.fileName,s.entityCount,s.acadVersion,s.insUnits,s.extents?.minX,s.extents?.minY,s.extents?.maxX,s.extents?.maxY])];
    return rows.map(row=>row.map(value=>`"${String(value??'').replace(/"/g,'""')}"`).join(',')).join('\r\n')+'\r\n';
  }
  async function build(){
    if(state.building)throw new Error('A detail / evidence build is already running.');
    state.building=true;
    try{
      const api=core();
      if(!api||typeof api.buildDrawingPack!=='function'||typeof api.buildEvidenceManifest!=='function'||typeof api.buildSheetDxfFiles!=='function')throw new Error('Computational Design Core v113.2 / v166 evidence APIs are not loaded. Check the root JS and hard-refresh.');
      status('VALIDATING SOURCE, RESPONSE MAPPING & EQUILIBRIUM…','partial');
      const snapshot=getSnapshot();
      const audit=api.auditModel(snapshot.model,snapshot);
      if(audit.checks.some(c=>c.status==='BLOCKED'))throw new Error('Detailed CAD is blocked by source / response integrity checks. Review the itemized audit below.');
      if(snapshot.finiteResponses!==true)throw new Error('Numerical response validation failed; no analysis-detail DXF will be issued.');
      const drawing=api.buildDrawingPack(snapshot.model,snapshot);
      const dxf3d=api.build3DFrameDxf(snapshot.model);
      const csv=api.buildDetailCsv(snapshot.model,snapshot);
      const report=api.buildDetailReportHtml(snapshot.model,snapshot,audit);
      if(!drawing.text.includes('AC1009')||!drawing.text.trim().endsWith('0\r\nEOF\r\n'))throw new Error('The generated 2D drawing failed AC1009 / EOF serialization checks.');
      if(!dxf3d.text.includes('AC1009')||!dxf3d.text.trim().endsWith('0\r\nEOF\r\n'))throw new Error('The generated XZ coordinate drawing failed AC1009 / EOF serialization checks.');
      status('GENERATING INDIVIDUAL A3 SHEETS & SHA-256 EVIDENCE…','partial');
      const sheets=api.buildSheetDxfFiles(snapshot.model,snapshot);
      const sheetIndex=buildSheetIndexCsv(sheets);
      const sourceJson=JSON.stringify(snapshot.model,null,2)+'\n';
      const analysisJson=JSON.stringify({version:snapshot.version,status:snapshot.status,finiteResponses:snapshot.finiteResponses,report:snapshot.report,equilibrium:snapshot.equilibrium,memberEnvelopes:snapshot.memberEnvelopes,storeyDrift:snapshot.storeyDrift,modelAudit:snapshot.modelAudit},null,2)+'\n';
      const artifactFiles=[
        {path:'DRAWINGS/00-MASTER-MULTISHEET-A3-R12-MM.dxf',content:drawing.text,mediaType:'application/dxf'},
        {path:'DRAWINGS/01-PLANAR-FRAME-XZ-WIRE-R12-MM.dxf',content:dxf3d.text,mediaType:'application/dxf'},
        {path:'SCHEDULES/ALL-COMBINATION-DETAILS.csv',content:csv,mediaType:'text/csv'},
        {path:'REPORTS/DETAILED-ENGINEERING-REPORT.html',content:report,mediaType:'text/html'},
        {path:'SOURCE/SOURCE-MODEL.json',content:sourceJson,mediaType:'application/json'},
        {path:'SOURCE/ANALYSIS-SNAPSHOT.json',content:analysisJson,mediaType:'application/json'},
        {path:'SHEETS/SHEET-INDEX.csv',content:sheetIndex,mediaType:'text/csv'},
        ...sheets.map(sheet=>({path:`SHEETS/${sheet.fileName}`,content:sheet.text,mediaType:'application/dxf'}))
      ];
      const evidence=await api.buildEvidenceManifest(snapshot.model,snapshot,artifactFiles,audit);
      const manifestText=JSON.stringify(evidence.manifest,null,2)+'\n';
      const manifestHash=await api.sha256Hex(manifestText);
      const sums=[...evidence.artifacts.map(item=>`${item.sha256}  ${item.path}`),`${manifestHash}  EVIDENCE/OUTPUT-MANIFEST-v166.json`].join('\r\n')+'\r\n';
      const issueChecklist=[
        'TERRAVEX v166 — ENGINEERING OUTPUT ISSUE / REVIEW CHECKLIST',
        'CLASSIFICATION: PRELIMINARY ENGINEERING REVIEW PACKAGE — NOT FOR CONSTRUCTION',
        `Generated: ${evidence.manifest.generatedAt}`,
        `Project: ${snapshot.model.project||'Not named'} / Model: ${snapshot.model.title||'Not named'}`,
        `Canonical source SHA-256: ${evidence.sourceSha256}`,
        `Canonical analysis SHA-256: ${evidence.analysisSha256}`,
        `Evidence manifest SHA-256: ${manifestHash}`,
        `Nodes: ${snapshot.model.nodes.length}; members: ${snapshot.model.members.length}; combinations: ${snapshot.report.results.length}; A3 sheets: ${drawing.sheetCount}`,
        '', 'REQUIRED REVIEW BEFORE ISSUE:',
        '[ ] Confirm source geometry and dimensions against approved survey / architectural data.',
        '[ ] Confirm restraint assumptions, support conditions and member connectivity.',
        '[ ] Confirm all applied actions and independently established code load combinations.',
        '[ ] Review solver applicability, stability, second-order effects and dynamic/seismic requirements.',
        '[ ] Complete applicable RCC / steel member capacity and detailing checks.',
        '[ ] Complete connection, foundation/geotechnical, MEP/Fire and spatial coordination design as applicable.',
        '[ ] Verify drawing annotation, scale and A3 plot in the target CAD application.',
        '[ ] Obtain independent review and responsible engineer approval.',
        '', 'HASH NOTE: SHA-256 verifies file identity after generation; it does not prove model correctness, engineering safety or code compliance.',
        'SHEET NOTE: The SHEETS folder contains one A3 sheet per DXF. Print each at A3 landscape using model-space window 0,0 to 420,297 mm at 1:1. Verify plot preview and annotations.',
        'SOLVER NOTE: Existing v92 first-order small-displacement linear-elastic planar 2D frame solver only. This is not a full 3D building analysis.'
      ].join('\r\n')+'\r\n';
      const packageFiles=[...artifactFiles.map(file=>({path:file.path,bytes:file.content})),{path:'EVIDENCE/OUTPUT-MANIFEST-v166.json',bytes:manifestText},{path:'EVIDENCE/SHA256SUMS.txt',bytes:sums},{path:'EVIDENCE/ISSUE-REVIEW-CHECKLIST.txt',bytes:issueChecklist}];
      const packageBytes=api.buildStoreZip(packageFiles);
      state.snapshot=snapshot;state.audit=audit;state.bundle={drawing,dxf3d,csv,report,sheets,sheetIndex,evidence,manifestText,manifestHash,sums,issueChecklist,packageBytes,snapshot};
      state.sourceKey=`${evidence.sourceSha256}|${evidence.analysisSha256}`;
      renderAudit(audit,state.bundle);
      status(`TRUSTED PACKAGE READY · ${drawing.sheetCount} A3 SHEETS · ${sheets.length} INDIVIDUAL DXF FILES · SHA-256 VERIFIED`,'good');
      return state.bundle;
    } finally { state.building=false; }
  }
  function downloadOutput(kind){
    if(!state.bundle)throw new Error('Build the detailed CAD package first.');
    const slug=String(state.bundle.snapshot.model.title||'TERRAVEX-STRUCTURAL').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||'TERRAVEX-STRUCTURAL';
    if(kind==='2d')download(`${slug}-DETAILED-ENGINEERING-MULTISHEET-R12-MM.dxf`,state.bundle.drawing.text,'application/dxf;charset=utf-8');
    else if(kind==='3d')download(`${slug}-PLANAR-FRAME-XZ-WIRE-R12-MM.dxf`,state.bundle.dxf3d.text,'application/dxf;charset=utf-8');
    else if(kind==='csv')download(`${slug}-ALL-LOAD-COMBINATION-DETAILS-v166.csv`,state.bundle.csv,'text/csv;charset=utf-8');
    else if(kind==='report')download(`${slug}-DETAILED-ENGINEERING-REPORT-v166.html`,state.bundle.report,'text/html;charset=utf-8');
    else if(kind==='package')downloadBytes(`${slug}-TRUSTED-ENGINEERING-DELIVERY-v166.zip`,state.bundle.packageBytes,'application/zip');
    else if(kind==='manifest')download(`${slug}-OUTPUT-MANIFEST-v166.json`,state.bundle.manifestText,'application/json;charset=utf-8');
    else if(kind==='sums')download(`${slug}-SHA256SUMS-v166.txt`,state.bundle.sums,'text/plain;charset=utf-8');
  }
  function mount(){
    if(state.mounted)return true;
    const host=$('tvxEngineeringAnalysisVerification');
    const anchor=$('tvxEavV164EnvelopeManager');
    if(!host||!anchor||!core()||!envelope())return false;
    if($('tvxEavV165ComputationalDesign')){state.mounted=true;return true;}
    const card=doc.createElement('article');card.id='tvxEavV165ComputationalDesign';card.className='tvx-cdac-v165';
    card.innerHTML=`
      <div class="tvx-cdac-v165-head"><div><div class="tvx-cdac-v165-kicker">TERRAVEX / COMPUTATIONAL DESIGN CORE v113.2 / INTEGRATED RELEASE v166</div><h4>07 · COMPUTATIONAL DESIGN CORE &amp; TRUSTED ENGINEERING OUTPUT</h4><p>Source/response mapping, independent equilibrium and envelope reconciliation, A3 sheet-wise DXF, full source/analysis evidence and SHA-256 file integrity records.</p></div><span id="tvxEavV165Status" class="tvx-cdac-v165-status" data-tone="partial">WAITING FOR CURRENT ANALYSIS</span></div>
      <div class="tvx-cdac-v165-body">
        <div class="tvx-cdac-v165-summary"><div class="tvx-cdac-v165-metric"><b id="tvxEavV165SheetCount">—</b><small>A3 drawing sheets</small></div><div class="tvx-cdac-v165-metric"><b id="tvxEavV165EntityCount">—</b><small>DXF entities</small></div><div class="tvx-cdac-v165-metric"><b id="tvxEavV165MemberCount">—</b><small>Source frame members</small></div><div class="tvx-cdac-v165-metric"><b id="tvxEavV165StatusMetric">NOT BUILT</b><small>Analysis status</small></div></div>
        <div class="tvx-cdac-v165-actions"><button class="primary" type="button" id="tvxEavV165Build">BUILD / REFRESH TRUSTED DETAIL PACKAGE</button><button type="button" id="tvxEavV165Dxf2D" disabled>DOWNLOAD MASTER MULTI-SHEET DXF</button><button type="button" id="tvxEavV165Dxf3D" disabled>DOWNLOAD PLANAR XZ WIRE DXF</button><button type="button" id="tvxEavV165Csv" disabled>DOWNLOAD FULL DETAIL CSV</button><button type="button" id="tvxEavV165Report" disabled>DOWNLOAD HTML / SAVE PDF</button><button class="primary" type="button" id="tvxEavV166Package" disabled>DOWNLOAD TRUSTED DELIVERY ZIP</button><button type="button" id="tvxEavV166Manifest" disabled>DOWNLOAD EVIDENCE MANIFEST</button><button type="button" id="tvxEavV166Sums" disabled>DOWNLOAD SHA-256 SUMS</button></div>
        <div id="tvxEavV165Checks" class="tvx-cdac-v165-audit"><div class="tvx-cdac-v165-check" data-status="CHECK"><b>WAITING</b>Run the current v164 analysis before issue.</div></div>
        <div class="tvx-cdac-v165-note"><strong>ISSUE BOUNDARY:</strong> SHA-256 proves file identity, not engineering correctness. The trusted ZIP contains the source model JSON, analysis snapshot, master multi-sheet drawing, one A3 DXF per sheet, full schedules, report, manifest and review checklist. Each individual A3 sheet is model-space geometry intended for A3 landscape plotting at 1:1 sheet coordinates after preview. The analysis remains the existing planar first-order v92 solver; no RCC/steel reinforcement, connection, foundation, MEP/Fire or spatial 3D design is fabricated.</div>
      </div>`;
    anchor.insertAdjacentElement('afterend',card);
    card.addEventListener('click',async event=>{
      const button=event.target.closest('button');if(!button)return;
      try{
        if(button.id==='tvxEavV165Build'){button.disabled=true;status('BUILDING / HASHING DELIVERY EVIDENCE…','partial');try{await build();}finally{button.disabled=false;}}
        else if(button.id==='tvxEavV165Dxf2D')downloadOutput('2d');
        else if(button.id==='tvxEavV165Dxf3D')downloadOutput('3d');
        else if(button.id==='tvxEavV165Csv')downloadOutput('csv');
        else if(button.id==='tvxEavV165Report')downloadOutput('report');
        else if(button.id==='tvxEavV166Package')downloadOutput('package');
        else if(button.id==='tvxEavV166Manifest')downloadOutput('manifest');
        else if(button.id==='tvxEavV166Sums')downloadOutput('sums');
      }catch(error){status(`BLOCKED · ${error.message||error}`,'bad');if(typeof root.toast==='function')root.toast(error.message||String(error));}
    });
    card.addEventListener('input',event=>{if(event.target.matches('input,select,textarea'))clear('Detail pack inputs changed. Re-run analysis before export.');});
    host.addEventListener('input',event=>{if(event.target.matches('[data-v164-field]'))clear('Load-combination factors changed.');});
    root.addEventListener('tvx:engineering-analysis-envelope-updated',()=>clear('A new v164 analysis was generated. Rebuild the detail pack.'));
    root.addEventListener('tvx:engineering-workspace-updated',()=>clear('Project Workspace changed. Re-run analysis and rebuild outputs.'));
    host.querySelectorAll('[data-eav-builder-input]').forEach(input=>{input.addEventListener('input',()=>clear('Frame builder source inputs changed.'));input.addEventListener('change',()=>clear('Frame builder source inputs changed.'));});
    renderUnavailable('Load / generate the current frame model, run v164 analysis, then build the trusted detail package.');
    state.mounted=true;
    return true;
  }
  const api={version:VERSION,mount,build,clear,getState:()=>({version:VERSION,built:!!state.bundle,audit:state.audit?JSON.parse(JSON.stringify(state.audit)):null,sheetCount:state.bundle?.drawing.sheetCount||0,individualSheets:state.bundle?.sheets.length||0,entityCount:state.bundle?.drawing.entityCount||0,sourceSha256:state.bundle?.evidence.sourceSha256||null,analysisSha256:state.bundle?.evidence.analysisSha256||null}),getBundle:()=>state.bundle?{drawing:state.bundle.drawing.text,dxf3d:state.bundle.dxf3d.text,csv:state.bundle.csv,report:state.bundle.report,manifest:state.bundle.manifestText,sums:state.bundle.sums,packageBytes:state.bundle.packageBytes}:null};
  root.TERRAVEX_ENGINEERING_DETAIL_DRAWING_PACK_V165=api;
  root.TERRAVEX_ENGINEERING_TRUSTED_OUTPUT_V166=api;
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  root.addEventListener('load',()=>{if(!state.mounted)mount();},{once:true});
})(typeof window!=='undefined'?window:null);
