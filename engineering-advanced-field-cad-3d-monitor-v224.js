/* TERRAVEX v224.0.0 — Advanced Field CAD Details + High-Fidelity 3D Monitor controls.
 * Additive integration over v171/v172/v185/v186/v187 and the existing v157 WebGL monitor.
 * Geometry is emitted only from validated, current-revision source inputs. No engineering design is inferred.
 */
(function(root){
  'use strict';
  if(!root||root.TERRAVEX_ADVANCED_FIELD_CAD_3D_MONITOR_V224)return;
  const VERSION='224.0.0', MAX_ENTRIES=1200, MAX_BYTES=160*1024*1024;
  const $=id=>root.document&&root.document.getElementById(id);
  const textSafe=v=>String(v==null?'':v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E]/g,' ').replace(/[\r\n\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,180);
  const num=v=>Number(v), finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const fmt=(v,d=3)=>Number(v).toFixed(d);
  const slug=v=>textSafe(v).replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,54)||'ITEM';
  const csvCell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  const csv=rows=>'\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
  const area=poly=>{let a=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];a+=Number(p[0])*Number(q[1])-Number(q[0])*Number(p[1]);}return Math.abs(a/2);};
  const centroid=poly=>{let x=0,y=0;poly.forEach(p=>{x+=Number(p[0]);y+=Number(p[1]);});return [x/poly.length,y/poly.length];};
  const distance=(a,b)=>Math.hypot(Number(b[0])-Number(a[0]),Number(b[1])-Number(a[1]));
  function getContext(){
    const studio=root.TERRAVEX_ENGINEERING_STUDIO,r=studio&&studio.getLatest&&studio.getLatest();
    if(!studio||!r)throw new Error('Calculate a current Section 01 model before generating advanced field CAD.');
    const canonical=studio.getUnifiedProjectModel&&studio.getUnifiedProjectModel(r);
    if(!canonical||canonical.valid!==true||canonical.geometry?.unit!=='m'||!canonical.revision)throw new Error('Current Section 01 canonical model is invalid or revisionless.');
    const gApi=root.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172,dApi=root.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185,cad=root.TERRAVEX_ENGINEERING_CAD_MASTER_V171,zip=root.TERRAVEX_COMPUTATIONAL_DESIGN_ACCURACY_CORE_V113;
    if(!gApi||!dApi||!cad?.Dxf2000||!zip?.buildStoreZip)throw new Error('Required v171/v172/v185/v113 CAD dependencies are unavailable.');
    const gEditor=$('tvxArchV172Editor'),gText=String(gEditor?.value||'').trim();let geometryInput;
    if(gText){try{geometryInput=JSON.parse(gText);}catch(e){throw new Error('v172 geometry editor contains invalid JSON: '+e.message);}}
    else geometryInput=gApi.getCurrent(canonical);
    if(!geometryInput)throw new Error('No current validated v172 architectural geometry. Import and validate the v172 geometry JSON first.');
    const gv=gApi.validate(canonical,geometryInput);if(!gv?.ok)throw new Error('v172 geometry validation failed: '+(gv.errors||[]).slice(0,5).map(x=>x.code).join(', '));
    const dEditor=$('tvxDetailV185Editor'),dText=String(dEditor?.value||'').trim();let detailInput;
    if(dText){try{detailInput=JSON.parse(dText);}catch(e){throw new Error('v185 detail editor contains invalid JSON: '+e.message);}}
    else detailInput=dApi.getCurrent(canonical)||dApi.createTemplate(canonical,geometryInput);
    const dv=dApi.validate(canonical,geometryInput,detailInput);if(!dv?.ok)throw new Error('v185 detail validation failed: '+(dv.errors||[]).slice(0,5).map(x=>x.code).join(', '));
    return {studio,r,canonical,geometryInput,detailInput,gv,dv,gApi,dApi,cad,zip,revision:String(canonical.revision),project:String(canonical.project?.title||'TERRAVEX PROJECT')};
  }
  function dxf(ctx,title){return new ctx.cad.Dxf2000(title,ctx.project,'224.0.0 / '+ctx.revision);}
  function addHeader(D,ctx,title,classification){const x=Number.isFinite(D.ext.minX)?D.ext.minX:0,y=Number.isFinite(D.ext.maxY)?D.ext.maxY+1500:1500;D.text(x,y,260,'TERRAVEX · '+textSafe(title),'TITLE');D.text(x,y-380,170,'PROJECT: '+textSafe(ctx.project)+' · REV: '+textSafe(ctx.revision)+' · UNITS: mm','TITLE');D.text(x,y-680,140,textSafe(classification),'NOTE');D.text(x,y-940,120,'GENERATED FROM VALIDATED USER / MODULE SOURCE INPUTS · PROFESSIONAL REVIEW REQUIRED','NOTE');}
  function roomPlan(ctx,floor,room){
    const D=dxf(ctx,'FIELD ROOM SETOUT '+room.id),p=room.polygon.map(q=>[Number(q[0])*1000,Number(q[1])*1000]),signed=p.reduce((a,q,i)=>a+q[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*q[1],0),outward=signed>=0?-1:1;
    D.poly(p,'A-ROOM',true);
    for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],len=distance(a,b);if(len>1e-6)D.dim(a,b,outward*(480+(i%2)*260),'A-DIM');}
    const c=centroid(p);D.text(c[0],c[1],180,textSafe(room.id+' / '+room.name),'A-TEXT');D.text(c[0],c[1]-280,140,'AREA '+fmt(area(room.polygon),3)+' m2','A-TEXT');D.text(c[0],c[1]-520,110,'FLOOR '+textSafe(floor.label||floor.id)+' · LEVEL '+fmt(floor.elevationM,3)+' m','A-TEXT');
    const basis=String(room.sourceStatus||'USER_DEFINED');const status=basis==='SCHEMATIC'?'SCHEMATIC · NOT FOR SETOUT':basis==='SURVEYED'?'SOURCE DECLARED SURVEYED · SURVEY EVIDENCE NOT INDEPENDENTLY VERIFIED':'USER-DEFINED · NOT VERIFIED BY SURVEY';D.text(c[0],c[1]-740,105,status,'HOLD');
    addHeader(D,ctx,'ROOM SETOUT '+room.id,'GEOMETRY ONLY · NOT A SURVEY SETOUT CERTIFICATE');return D.finish();
  }
  function wallElevation(ctx,floor,wall){
    const D=dxf(ctx,'FIELD WALL ELEVATION '+wall.id),L=distance(wall.start,wall.end),h=Number(wall.heightM),z0=finite(wall.baseElevationM)?Number(wall.baseElevationM):Number(floor.elevationM||0),x0=0,y0=z0*1000,top=(z0+h)*1000,opens=(floor.openings||[]).filter(o=>String(o.wallId)===String(wall.id)).slice().sort((a,b)=>Number(a.offsetM)-Number(b.offsetM));
    D.poly([[x0,y0],[L*1000,y0],[L*1000,top],[x0,top]],'A-WALL',false);
    D.dim([0,y0],[L*1000,y0],-650,'A-DIM');D.dim([0,y0],[0,top],-650,'A-DIM');
    let previousEnd=0;const chainRows=[['Wall ID','Opening ID','Type','Offset m','Width m','Height m','Sill m','Head m','Source status']];
    opens.forEach((o,i)=>{const off=Number(o.offsetM),w=Number(o.widthM),sill=finite(o.sillM)?Number(o.sillM):0,oh=Number(o.heightM),end=off+w,baseY=(z0+sill)*1000,head=baseY+oh*1000;
      if(![off,w,sill,oh].every(Number.isFinite)||off<0||w<=0||end>L+1e-6||sill<0||sill+oh>h+1e-6)throw new Error('Opening '+o.id+' is outside the validated wall envelope.');
      D.poly([[off*1000,baseY],[end*1000,baseY],[end*1000,head],[off*1000,head]],'A-OPENING',false);
      D.line(off*1000,y0,off*1000,baseY,'A-OPENING');D.line(end*1000,y0,end*1000,baseY,'A-OPENING');
      D.text((off+w/2)*1000,(baseY+head)/2,125,textSafe(o.id+' '+o.type),'A-TEXT');
      D.dim([off*1000,baseY],[end*1000,baseY],-260-(i%2)*180,'A-DIM');
      D.dim([off*1000,y0],[off*1000,baseY],-220-(i%2)*180,'A-DIM');
      D.dim([end*1000,baseY],[end*1000,head],250+(i%2)*160,'A-DIM');
      D.dim([end*1000,head],[end*1000,top],430+(i%2)*160,'A-DIM');
      if(off>previousEnd+1e-5)D.dim([previousEnd*1000,y0],[off*1000,y0],-420-(i%2)*160,'A-DIM');
      previousEnd=end;chainRows.push([wall.id,o.id,o.type,off,w,oh,sill,z0+sill+oh,'EXPLICIT v172 GEOMETRY']);
    });
    if(previousEnd<L-1e-5)D.dim([previousEnd*1000,y0],[L*1000,y0],-420,'A-DIM');
    D.text(0,top+350,130,'WALL '+textSafe(wall.id)+' · '+textSafe(wall.type)+' · LENGTH '+fmt(L,3)+' m','A-TEXT');D.text(0,top+120,110,'THICKNESS '+fmt(wall.thicknessM,3)+' m · HEIGHT '+fmt(h,3)+' m · BASE RL '+fmt(z0,3)+' m','A-TEXT');
    addHeader(D,ctx,'WALL ELEVATION '+wall.id,'OPENING POSITION/DIMENSIONS ONLY · LINTEL / FRAME / FLASHING / REBAR NOT DESIGNED');
    return {dxf:D.finish(),rows:chainRows};
  }
  function sectionDetail(ctx,item,type){
    const D=dxf(ctx,type+' SECTION '+item.id),w=Number(type==='COLUMN'?item.sizeXM:item.widthM)*1000,h=Number(type==='COLUMN'?item.sizeYM:item.depthM)*1000;
    if(!(w>0&&h>0&&Number.isFinite(w)&&Number.isFinite(h)))throw new Error(type+' '+item.id+' section dimensions are invalid.');
    D.poly([[0,0],[w,0],[w,h],[0,h]],type==='COLUMN'?'S-FRAME':'S-FRAME',true);D.dim([0,0],[w,0],-420,'A-DIM');D.dim([w,0],[w,h],420,'A-DIM');D.text(w/2,h+260,150,textSafe(item.id+' · '+type+' CROSS-SECTION'),'A-TEXT');
    if(type==='COLUMN')D.text(w/2,-700,110,'BASE '+fmt(item.baseElevationM,3)+' m · TOP '+fmt(item.topElevationM,3)+' m','NOTE');else D.text(w/2,-700,110,'BEAM DATUM '+fmt(item.elevationM,3)+' m','NOTE');
    addHeader(D,ctx,type+' GEOMETRY '+item.id,'SECTION GEOMETRY ONLY · CAPACITY / REINFORCEMENT / CONNECTION DESIGN NOT VERIFIED');return D.finish();
  }
  function reinforcementCsv(detail){
    const rows=[['Member ID','Bar Mark','Diameter mm','Quantity','Spacing mm','Bar Length m','Source Reference','Classification']];
    for(const r of detail.structural?.reinforcement||[])rows.push([r.memberId,r.barMark,r.diameterMm,r.quantity,r.spacingMm??'',r.barLengthM??'',r.sourceRef||'NOT PROVIDED','USER-ENTERED / SOURCE-REFERENCED DATA · NOT INDEPENDENTLY DESIGN VERIFIED']);
    return csv(rows);
  }
  function make3DCoordinationDxf(ctx,overlay){
    const D=dxf(ctx,'3D DETAIL COORDINATION OVERLAY'),a=overlay instanceof Float32Array||Array.isArray(overlay)?overlay:[];
    let segments=0;
    // v185 overlay records are 14 floats: xyz/rgb/alpha + xyz/rgb/alpha.
    for(let i=0;i+13<a.length;i+=14){const p=[Number(a[i]),Number(a[i+1]),Number(a[i+2]),Number(a[i+7]),Number(a[i+8]),Number(a[i+9])];if(!p.every(Number.isFinite))continue;D.line(p[0]*1000,p[1]*1000,p[3]*1000,p[4]*1000,'S-FRAME',p[2]*1000,p[5]*1000);segments++;}
    if(!segments)throw new Error('No valid v185 3D coordination line geometry is available.');
    D.text(0,0,180,'v185 COORDINATION OVERLAY · '+segments+' SOURCE-LINKED SEGMENTS','A-TEXT',0);
    addHeader(D,ctx,'3D DETAIL COORDINATION OVERLAY','3D WIREFRAME / LINE OVERLAY · NOT CLOSED SOLIDS OR SEMANTIC BIM');
    return {content:D.finish(),segments};
  }
  function validateArchive(files){
    if(!files.length)throw new Error('No source-backed CAD artifacts were generated.');
    if(files.length>MAX_ENTRIES)throw new Error('Field package exceeds '+MAX_ENTRIES+' entries.');
    const seen=new Set();let bytes=0;
    for(const f of files){const p=String(f.path||'').replace(/\\/g,'/');if(!p||p.startsWith('/')||p.split('/').some(x=>!x||x==='.'||x==='..')||/[\x00-\x1f]/.test(p))throw new Error('Unsafe ZIP path: '+p);if(seen.has(p.toLowerCase()))throw new Error('Duplicate ZIP path: '+p);seen.add(p.toLowerCase());const len=typeof f.content==='string'?new TextEncoder().encode(f.content).length:f.bytes?.length||0;bytes+=len;if(!Number.isFinite(len))throw new Error('Invalid artifact size: '+p);}
    if(bytes>MAX_BYTES)throw new Error('Field package exceeds 160 MB uncompressed safety limit.');return {entryCount:files.length,uncompressedBytes:bytes};
  }
  async function createOutputs(){
    const ctx=getContext(),gOut=ctx.gApi.buildArtifacts(ctx.canonical,{geometryInput:ctx.geometryInput}),dOut=ctx.dApi.buildArtifacts(ctx.canonical,{geometryInput:ctx.geometryInput,detailInput:ctx.detailInput});
    if(gOut.modelRevision!==ctx.revision||dOut.modelRevision!==ctx.revision)throw new Error('Generated artifact revision does not match current Section 01 revision.');
    if(!gOut.validation?.ok||!dOut.validation?.ok)throw new Error('Source geometry/detail validation did not pass.');
    const rootFiles=[],roomCount=ctx.geometryInput.floors.reduce((n,f)=>n+(f.rooms||[]).length,0),wallCount=ctx.geometryInput.floors.reduce((n,f)=>n+(f.walls||[]).length,0),columnCount=ctx.detailInput.structural.columns.length,beamCount=ctx.detailInput.structural.beams.length;
    const gaps=[...(gOut.gaps||[]),...(dOut.gaps||[])];
    for(const f of ctx.geometryInput.floors){
      for(const room of f.rooms||[]){const content=roomPlan(ctx,f,room);rootFiles.push({path:'01-2D/ROOM-SET-OUT/'+slug(f.id)+'-'+slug(room.id)+'-ROOM-DIMENSIONED-SET-OUT-R2000-MM.dxf',content});}
      for(const wall of f.walls||[]){const out=wallElevation(ctx,f,wall);rootFiles.push({path:'01-2D/WALL-ELEVATIONS/'+slug(f.id)+'-'+slug(wall.id)+'-OPENING-CHAIN-DIMENSIONED-ELEVATION-R2000-MM.dxf',content:out.dxf});if(out.rows.length>1)rootFiles.push({path:'02-SCHEDULES/'+slug(f.id)+'-'+slug(wall.id)+'-OPENING-CHAIN.csv',content:csv(out.rows)});}
    }
    for(const c of ctx.detailInput.structural.columns)rootFiles.push({path:'01-2D/STRUCTURAL-SECTIONS/COLUMN-'+slug(c.id)+'-GEOMETRY-SECTION-R2000-MM.dxf',content:sectionDetail(ctx,c,'COLUMN')});
    for(const b of ctx.detailInput.structural.beams)rootFiles.push({path:'01-2D/STRUCTURAL-SECTIONS/BEAM-'+slug(b.id)+'-GEOMETRY-SECTION-R2000-MM.dxf',content:sectionDetail(ctx,b,'BEAM')});
    if(ctx.detailInput.structural.reinforcement.length)rootFiles.push({path:'02-SCHEDULES/USER-INPUT-REINFORCEMENT-REGISTER-NOT-DESIGN-VERIFIED.csv',content:reinforcementCsv(ctx.detailInput)});
    // Carry forward validated v172 artifacts. This preserves HOLD sheets and their explicit reasons.
    const gArtifacts=gOut.artifacts||[];
    for(const a of gArtifacts){if(/\.dxf$/i.test(a.name)||/\.csv$/i.test(a.name)||/VALIDATION.*\.json$/i.test(a.name)||/SUMMARY.*\.json$/i.test(a.name)||/GAP-REGISTER.*\.csv$/i.test(a.name))rootFiles.push({path:'03-V172-SOURCE/'+String(a.name).replace(/^\/+/,''),content:a.content});}
    // Carry forward source-backed v185 detail drawings and registers, retaining HOLD outputs.
    const dArtifacts=dOut.artifacts||[];
    for(const a of dArtifacts){if(/\.dxf$/i.test(a.name)||/\.csv$/i.test(a.name)||/HOLD|VALIDATION|SUMMARY|GAP/i.test(a.name)&&/\.json$/i.test(a.name))rootFiles.push({path:'04-V185-COORDINATION/'+String(a.name).replace(/^\/+/,''),content:a.content});}
    let overlayInfo=null;
    if(dOut.monitorOverlay&&dOut.monitorOverlay.length){const o=make3DCoordinationDxf(ctx,dOut.monitorOverlay);overlayInfo={segments:o.segments};rootFiles.push({path:'05-3D/DETAIL-COORDINATION-OVERLAY-3D-WIREFRAME-R2000-MM.dxf',content:o.content});}
    const v172mesh=gArtifacts.find(a=>/3D.*\.dxf$/i.test(a.name)&&/WALL-MESH/i.test(a.name));if(v172mesh)rootFiles.push({path:'05-3D/'+slug(v172mesh.name.split('/').pop().replace(/\.dxf$/i,''))+'.dxf',content:v172mesh.content});
    if(!roomCount)gaps.push({discipline:'Room dimensioned set-out','status':'HOLD · NO ROOM POLYGONS','required':'Provide explicit validated v172 room polygons.'});
    if(!wallCount)gaps.push({discipline:'Wall elevations','status':'HOLD · NO EXPLICIT WALLS','required':'Provide validated v172 wall centre-lines, thickness and heights.'});
    if(!columnCount)gaps.push({discipline:'Column sections','status':'INPUT REQUIRED','required':'Provide explicit v185 column centre and section dimensions.'});
    if(!beamCount)gaps.push({discipline:'Beam sections','status':'INPUT REQUIRED','required':'Provide explicit v185 beam width, depth, endpoints and level.'});
    if(!overlayInfo)gaps.push({discipline:'3D detail coordination overlay','status':'HOLD · NO VALIDATED v185 OVERLAY','required':'Provide explicit, validated v185 structural/MEP detail geometry.'});
    const manifest={schema:'terravex.advanced-field-cad-3d-monitor-package.v224',version:VERSION,generatedAt:new Date().toISOString(),project:ctx.project,projectRevision:ctx.revision,units:{source:'m',dxf:'mm'},sourceEngines:{cad:ctx.cad.version,geometry:ctx.gApi.version,coordination:ctx.dApi.version},sourceValidation:{v172:ctx.gv,v185:ctx.dv},counts:{floors:ctx.geometryInput.floors.length,rooms:roomCount,walls:wallCount,columns:columnCount,beams:beamCount,rebarRows:ctx.detailInput.structural.reinforcement.length,addedFiles:rootFiles.length},geometryClassification:'SOURCE-DERIVED GEOMETRY / SCHEDULES · ENGINEERING DESIGN APPROVAL NOT IMPLIED',threeD:{representation:'3DFACE OPEN SURFACE MESH and/or 3D LINE WIREFRAME where available; not closed solids or semantic BIM',overlaySegments:overlayInfo?.segments||0},gaps,notices:['All coordinates are Section 01 local project XY/Z in metres; they are not a surveyed CRS.','Room polygons and wall/opening geometry are user-authored v172 inputs; survey status is not independently verified.','Column and beam sections are geometric cross-sections only; capacity and reinforcement design are not performed by this add-on.','Reinforcement CSV is a register of explicit v185 inputs; bar bend shapes and design verification are not inferred.','3D 3DFACE geometry is an open surface mesh unless a separate validated solid conversion is supplied.','Professional review and required authority approvals are necessary before construction issue.']};
    rootFiles.push({path:'00-MANIFEST/ADVANCED-FIELD-CAD-MANIFEST-v224.json',content:JSON.stringify(manifest,null,2)+'\n'});
    rootFiles.push({path:'00-MANIFEST/QA-GAP-REGISTER-v224.csv',content:csv([['Discipline','Status','Required action'],...gaps.map(x=>[x.discipline,x.status,x.required])])});
    return {ctx,files:rootFiles,manifest,validation:validateArchive(rootFiles)};
  }
  function selectPackageFiles(files,kind){
    const k=String(kind||'').toUpperCase();
    if(k==='2D')return files.filter(f=>f.path.startsWith('01-2D/')||f.path.startsWith('02-SCHEDULES/')||f.path.startsWith('03-V172-SOURCE/01-ARCHITECTURE/')||f.path.startsWith('03-V172-SOURCE/02-SCHEDULES/')||f.path.startsWith('03-V172-SOURCE/04-QUALITY/')||(f.path.startsWith('04-V185-COORDINATION/')&&!f.path.includes('/08-3D/'))||f.path.startsWith('00-MANIFEST/'));
    if(k==='3D')return files.filter(f=>f.path.startsWith('05-3D/')||(f.path.startsWith('04-V185-COORDINATION/')&&f.path.includes('/08-3D/'))||f.path.startsWith('00-MANIFEST/'));
    if(k==='COMPLETE')return files.slice();
    throw new Error('Unsupported package type: '+kind);
  }
  async function downloadPackage(kind){
    const status=$('tvxV224CadStatus');if(status)status.textContent='VALIDATING SOURCE MODEL · BUILDING '+kind.toUpperCase()+' PACKAGE…';
    try{
      const out=await createOutputs(),selected=selectPackageFiles(out.files,kind);
      if(kind==='3D'&&!selected.some(f=>f.path.toLowerCase().endsWith('.dxf')))throw new Error('No validated 3D CAD geometry exists in the current project revision.');
      const safe=validateArchive(selected);const manifest={...out.manifest,packageKind:kind,packageFileCount:selected.length,packageBytes:safe.uncompressedBytes};
      const manifestFile={path:'00-MANIFEST/EXPORT-MANIFEST.json',content:JSON.stringify(manifest,null,2)+'\n'};const finalFiles=selected.filter(f=>f.path!=='00-MANIFEST/EXPORT-MANIFEST.json').concat(manifestFile);validateArchive(finalFiles);
      const fileBytes=out.ctx.zip.buildStoreZip(finalFiles.map(f=>({path:f.path,content:f.content})));const sha=await out.ctx.zip.sha256Hex(fileBytes);const blob=new Blob([fileBytes],{type:'application/zip'}),url=URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download='TERRAVEX-'+kind+'-ADVANCED-FIELD-CAD-v224-'+slug(out.ctx.revision)+'.zip';a.style.display='none';root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>URL.revokeObjectURL(url),30000);
      if(status)status.textContent='DOWNLOAD STARTED · '+kind+' · '+finalFiles.length+' FILES · '+(fileBytes.length/1024/1024).toFixed(2)+' MB · SHA-256 '+sha.slice(0,20)+'…';
      return {ok:true,kind,fileCount:finalFiles.length,zipBytes:fileBytes.length,sha256:sha,manifest};
    }catch(e){if(status)status.textContent='EXPORT HOLD · '+String(e.message||e);return {ok:false,error:String(e.message||e)};}
  }
  function createCadPanel(){
    const host=$('tvxStudioAutoReview');if(!host||$('tvxV224FieldCadPanel'))return false;
    const panel=root.document.createElement('section');panel.id='tvxV224FieldCadPanel';panel.className='tvx-v224-field-panel';
    panel.innerHTML='<div class="tvx-v224-head"><div><span class="tvx-v224-kicker">V224 · SOURCE-GATED CAD DETAILING</span><h3>ADVANCED FIELD CAD DETAIL PACKAGES</h3><p>Generate additional room set-out, opening-chain wall elevations, geometric column/beam sections and revision-matched 3D coordination overlays from validated v172/v185 inputs.</p></div><span class="tvx-v224-status-pill">MODEL-LINKED</span></div><div class="tvx-v224-actions"><button type="button" data-v224-export="2D">DOWNLOAD ADVANCED 2D FIELD CAD</button><button type="button" data-v224-export="3D">DOWNLOAD ADVANCED 3D FIELD CAD</button><button type="button" data-v224-export="COMPLETE">DOWNLOAD COMBINED FIELD CAD</button></div><div id="tvxV224CadStatus" class="tvx-v224-status" role="status">WAITING FOR CURRENT VALIDATED v172 GEOMETRY + v185 DETAIL INPUTS</div><div class="tvx-v224-notes">Native R2000 dimensions · mm DXF · source revision manifest · missing disciplines remain HOLD. Column/beam section sheets are geometric detail only, not capacity design.</div>';
    host.appendChild(panel);panel.addEventListener('click',ev=>{const b=ev.target.closest('[data-v224-export]');if(!b)return;const kind=b.getAttribute('data-v224-export');panel.querySelectorAll('button').forEach(x=>x.disabled=true);downloadPackage(kind).finally(()=>panel.querySelectorAll('button').forEach(x=>x.disabled=false));});
    return true;
  }
  function create3DToolbar(){
    const stage=$('tvxLive3dViewport');if(!stage||$('tvxV224MonitorToolbar'))return false;
    const panel=root.document.createElement('div');panel.id='tvxV224MonitorToolbar';panel.className='tvx-v224-monitor-toolbar';panel.innerHTML='<div class="tvx-v224-toolbar-title">3D MONITOR · GRAPHICS QUALITY</div><label>QUALITY <select id="tvxV224Quality"><option value="HIGH_QUALITY">HIGH QUALITY</option><option value="BALANCED" selected>BALANCED</option><option value="FIELD_PERFORMANCE">FIELD PERFORMANCE</option><option value="LOW_END_DEVICE">LOW-END FALLBACK</option></select></label><div class="tvx-v224-toolbar-row"><button type="button" id="tvxV224ResetCamera">RESET CAMERA</button><button type="button" id="tvxV224RefreshMonitor">REFRESH VIEW</button></div><div id="tvxV224MonitorStatus" class="tvx-v224-monitor-status">WAITING FOR EXISTING WEBGL MONITOR</div>';
    stage.appendChild(panel);
    $('tvxV224Quality').addEventListener('change',ev=>{const api=root.TERRAVEX_LIVE_3D_MONITOR;if(api?.setVisualQuality){const r=api.setVisualQuality(ev.target.value);updateMonitorStatus(r?.ok?'QUALITY SET · '+r.label:'QUALITY REQUEST FAILED');}else updateMonitorStatus('QUALITY API NOT AVAILABLE · EXISTING RENDERER RETAINED');});
    $('tvxV224ResetCamera').addEventListener('click',()=>{root.TERRAVEX_LIVE_3D_MONITOR?.reset?.();root.TERRAVEX_LIVE_3D_MONITOR?.requestResize?.();updateMonitorStatus('CAMERA RESET REQUESTED');});
    $('tvxV224RefreshMonitor').addEventListener('click',()=>{root.TERRAVEX_LIVE_3D_MONITOR?.refresh?.();root.TERRAVEX_LIVE_3D_MONITOR?.requestResize?.();updateMonitorStatus('VIEW REFRESH REQUESTED');});
    updateMonitorStatus();return true;
  }
  function updateMonitorStatus(message){
    const n=$('tvxV224MonitorStatus');if(!n)return;const api=root.TERRAVEX_LIVE_3D_MONITOR,s=api?.getStatus?.();
    if(!s){n.textContent=message||'WAITING FOR EXISTING WEBGL MONITOR';return;}
    const next=(message?message+' · ':'')+(s.engine||'ENGINE UNKNOWN')+' · '+(s.mode||'NO MODE')+' · '+(s.visualQualityLabel||s.visualQuality||'DEFAULT QUALITY')+' · '+(Number.isFinite(Number(s.performance?.estimatedFps))?Number(s.performance.estimatedFps).toFixed(1)+' FPS':'FPS NOT AVAILABLE');
    if(n.textContent!==next)n.textContent=next;
  }
  function mount(){createCadPanel();create3DToolbar();updateMonitorStatus();}
  let observer=null,pollHandle=0;
  function boot(){mount();if(!observer&&root.MutationObserver&&root.document?.documentElement){observer=new MutationObserver(()=>{const h=$('tvxStudioAutoReview'),s=$('tvxLive3dViewport');if((h&&!$('tvxV224FieldCadPanel'))||(s&&!$('tvxV224MonitorToolbar')))mount();});observer.observe(root.document.documentElement,{childList:true,subtree:true});}
    const tick=()=>{pollHandle=0;if(root.document?.hidden)return;updateMonitorStatus();pollHandle=root.setTimeout(tick,1800);};if(!root.document?.hidden&&!pollHandle)pollHandle=root.setTimeout(tick,1800);
  }
  if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden&&pollHandle){root.clearTimeout(pollHandle);pollHandle=0;}else if(!root.document.hidden&&!pollHandle){pollHandle=root.setTimeout(boot,250);}});}
  const api={version:VERSION,mount,createOutputs,downloadPackage,getStatus:()=>({version:VERSION,mounted:!!$('tvxV224FieldCadPanel'),monitorToolbar:!!$('tvxV224MonitorToolbar'),renderer:root.TERRAVEX_LIVE_3D_MONITOR?.getVisualQuality?.()||null}),_test:{area,centroid,distance,validateArchive,selectPackageFiles,roomPlan,wallElevation,sectionDetail,buildTriangleNormals:mesh=>{const out=[];for(let i=0;i+20<mesh.length;i+=21){const a=mesh.slice(i,i+3),b=mesh.slice(i+7,i+10),c=mesh.slice(i+14,i+17),ab=b.map((v,j)=>v-a[j]),ac=c.map((v,j)=>v-a[j]);let n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],l=Math.hypot(...n)||1;n=n.map(x=>x/l);for(let k=0;k<3;k++)out.push(...n);}return new Float32Array(out);}}};
  root.TERRAVEX_ADVANCED_FIELD_CAD_3D_MONITOR_V224=api;
})(typeof window!=='undefined'?window:globalThis);
