/* TERRAVEX MODEL-TO-OUTPUT ACCURACY ASSURANCE CORE v116
 * Shared-revision audits for Section 01 plan, live 3D view, DXF, SVG and reports.
 * This validates consistency of the current concept model; it does not certify engineering design.
 */
(function(root){
  'use strict';
  if(!root||!root.document||root.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116)return;
  const doc=root.document;
  const $=id=>doc.getElementById(id);
  const num=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
  const fmt=(v,n=3)=>Number(v).toFixed(n).replace(/\.0+$/,'').replace(/(\.\d*?)0+$/,'$1');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean=s=>String(s||'model').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,72)||'model';
  const STYLE_API=()=>root.TERRAVEX_LIVE3D_VISUAL_STYLE_API||null;
  const STATUS_ID='tvxV116AccuracyStatus';
  let lastAudit=null,refreshTimer=0,pendingInputSince=0;const pendingInputIds=new Set();

  function polygonArea(poly){let a=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];a+=p[0]*q[1]-q[0]*p[1];}return Math.abs(a)/2;}
  function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
  function onSeg(a,b,p,t=1e-9){return Math.min(a[0],b[0])-t<=p[0]&&p[0]<=Math.max(a[0],b[0])+t&&Math.min(a[1],b[1])-t<=p[1]&&p[1]<=Math.max(a[1],b[1])+t;}
  function segmentsIntersect(a,b,c,d){const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b),e=1e-9;if(((o1>e&&o2< -e)||(o1< -e&&o2>e))&&((o3>e&&o4< -e)||(o3< -e&&o4>e)))return true;return (Math.abs(o1)<=e&&onSeg(a,b,c))||(Math.abs(o2)<=e&&onSeg(a,b,d))||(Math.abs(o3)<=e&&onSeg(c,d,a))||(Math.abs(o4)<=e&&onSeg(c,d,b));}
  function selfIntersections(poly){let hits=0,n=poly.length;for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n];for(let j=i+1;j<n;j++){if(j===i||j===(i+1)%n||(j+1)%n===i)continue;if(segmentsIntersect(a,b,poly[j],poly[(j+1)%n]))hits++;}}return hits;}
  function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(Math.abs(orient(a,b,p))<1e-8&&onSeg(a,b,p,1e-8))return true;const hit=((a[1]>p[1])!==(b[1]>p[1]))&&(p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]);if(hit)inside=!inside;}return inside;}
  function validPolygon(poly){return Array.isArray(poly)&&poly.length>=3&&poly.every(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1])))&&polygonArea(poly)>1e-8&&selfIntersections(poly)===0;}
  function samePoints(a,b,tol=1e-4){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!Array.isArray(a[i])||!Array.isArray(b[i])||Math.hypot(Number(a[i][0])-Number(b[i][0]),Number(a[i][1])-Number(b[i][1]))>tol)return false;return true;}
  function check(name,ok,detail,severity='BLOCK'){return {name,status:ok?'PASS':severity,detail:String(detail||'')}}
  function current(){const studio=root.TERRAVEX_ENGINEERING_STUDIO,monitor=root.TERRAVEX_LIVE_3D_MONITOR,select=$('engRenderMode'),floor=$('engVisualFloor');return {studio,monitor,styleId:select?.value||'glass',floorIndex:num(floor?.value,0)};}
  function buildAudit(snapshot,layout,view,style,floorIndex,pendingInputs=false){
    const checks=[],blockers=[],warnings=[];
    const add=(c)=>{checks.push(c);if(c.status==='BLOCK')blockers.push(c.name+': '+c.detail);else if(c.status==='WARN')warnings.push(c.name+': '+c.detail);};
    if(!snapshot)add(check('Project snapshot',false,'No successful Section 01 project calculation is available.'));
    if(!layout||!Array.isArray(layout.footprintPoints))add(check('2D plan geometry',false,'The plan-layout service returned no footprint geometry.'));
    if(!view)add(check('3D view geometry',false,'The live 3D monitor returned no geometry.'));
    if(!snapshot||!layout||!view)return {status:'BLOCKED',checks,blockers,warnings,revision:view?.modelRevision||'UNAVAILABLE',snapshotCreatedAt:snapshot?.createdAt||null,style:style?.id||'unknown',floorIndex};

    const fp=layout.footprintPoints,viewFp=view.footprint||[];
    add(check('Footprint polygon validity',validPolygon(fp),'2D footprint must contain finite, non-self-intersecting coordinates with non-zero area.'));
    add(check('3D footprint polygon validity',validPolygon(viewFp),'3D monitor footprint must contain finite, non-self-intersecting coordinates with non-zero area.'));
    add(check('2D ↔ 3D footprint coordinates',samePoints(fp,viewFp,1e-4),'Plan and live 3D footprint vertices must match in the same order within 0.0001 m.'));
    add(check('Source project revision',!!snapshot.createdAt&&view.sourceCreatedAt===snapshot.createdAt,'Live 3D model must originate from the currently calculated Section 01 snapshot.'));
    add(check('Model revision fingerprint',!!view.modelRevision&&view.geometrySignature===view.modelRevision,'A stable geometry/model revision must be attached to the active 3D geometry.'));
    add(check('Selected visual style',view.style===style.id,'Export style and active renderer style must be identical.'));
    add(check('Selected floor',Number(view.floorIndex)===Number(floorIndex),'Export floor and active renderer floor must be identical.'));
    add(check('Uncalculated input changes',!pendingInputs,pendingInputs?'Inputs changed since the last successful Section 01 calculation: '+Array.from(pendingInputIds).join(', ')+'. Recalculate before generating 2D/3D drawings.':'No pending design-input edits are waiting for calculation.'));
    add(check('Unit declaration',view.units==='m','All source model coordinates must be explicitly expressed in metres.'));

    const floors=Math.round(num(snapshot.floors,-1)),floorH=num(snapshot.floorHeightM,num(snapshot.floorHeight,-1)),height=num(snapshot.height,-1);
    add(check('Storey count',Number.isInteger(floors)&&floors>=1&&floors<=100,'Storeys must be an integer between 1 and 100.'));
    add(check('Floor-to-floor height',floorH>=2&&floorH<=8,'Current Section 01 floor-to-floor value must be between 2 m and 8 m.'));
    add(check('Building height arithmetic',floors>0&&floorH>0&&Math.abs(height-floors*floorH)<=1e-4,'Total height must equal storeys × floor-to-floor height within 0.0001 m.'));
    add(check('3D level schedule',Number(view.floors)===floors&&Math.abs(Number(view.floorHeightM)-floorH)<=1e-4&&Math.abs(Number(view.totalHeightM)-height)<=1e-4,'Live 3D level count and elevations must match Section 01.'));

    const area2D=validPolygon(fp)?polygonArea(fp):NaN;
    if(snapshot.plotGeometrySpecified!==false){
      add(check('Footprint area',Number.isFinite(area2D)&&Number.isFinite(Number(snapshot.footprint))&&Math.abs(area2D-Number(snapshot.footprint))<=Math.max(.02,Math.abs(Number(snapshot.footprint))*.00001),'2D footprint polygon area must agree with Section 01 footprint area within max(0.02 m², 0.001%).'));
      const site=layout.sitePoints||snapshot.sitePoints||[];
      if(validPolygon(site)&&Number.isFinite(Number(snapshot.plotArea)))add(check('Site polygon area',Math.abs(polygonArea(site)-Number(snapshot.plotArea))<=Math.max(.02,Math.abs(Number(snapshot.plotArea))*.00001),'Site polygon area must agree with the Section 01 plot-area calculation.'));
      else add(check('Site polygon area',false,'Site polygon or plot area is incomplete.'));
      add(check('Gross floor area arithmetic',Math.abs(Number(snapshot.gfa)-Number(snapshot.footprint)*floors)<=Math.max(.02,Math.abs(Number(snapshot.gfa))*.00001),'Current concept GFA must equal footprint × storeys; void/core deductions are not included.'));
    }else{
      add(check('Site geometry provenance',false,'No plot geometry was selected; this is a neutral visualization proxy and not a measured site/footprint.','WARN'));
    }

    const zones=layout.zones||[],core=layout.corePolygons||[],corr=layout.corridorPolygons||[],voids=layout.voids||[];
    const invalidZones=zones.filter(z=>!validPolygon(z.points||[]));
    add(check('Functional-zone polygon validity',invalidZones.length===0,invalidZones.length+' invalid zone polygon(s) found.'));
    const outside=zones.filter(z=>(z.points||[]).some(p=>!pointInPolygon(p,fp))).length;
    add(check('Functional zones inside footprint',outside===0,outside+' zone(s) have one or more points outside the project footprint.'));
    const invalidCore=core.filter(z=>!validPolygon(z.points||[])).length,invalidCorr=corr.filter(z=>!validPolygon(z.points||[])).length,invalidVoid=voids.filter(z=>!validPolygon(z.points||[])).length;
    add(check('Core/corridor/void geometry',invalidCore+invalidCorr+invalidVoid===0,(invalidCore+invalidCorr+invalidVoid)+' invalid core, corridor or void polygon(s).'));

    const mesh=view.meshVertices||[],lines=view.lineVertices||[];
    add(check('3D mesh buffer integrity',Array.isArray(mesh)&&mesh.length%21===0&&mesh.every(Number.isFinite),'3D triangle buffer must contain finite vertices in 21-number triangle records.'));
    add(check('3D line buffer integrity',Array.isArray(lines)&&lines.length%14===0&&lines.every(Number.isFinite),'3D line buffer must contain finite vertices in 14-number line records.'));
    add(check('3D geometry available',(mesh.length>0||lines.length>0),'Selected view has no exportable surface or line geometry.'));

    const source=String(snapshot.autoAssumptions?.source||view.dimensionSource||'UNSPECIFIED');
    if(snapshot.plotGeometrySpecified===false)warnings.push('The current plot/footprint is an internal neutral proxy only.');
    else if(!source.startsWith('USER-ENTERED'))warnings.push('Dimensions are archetype/geometry assumptions, not surveyed measurements.');
    else warnings.push('Dimensions were user-entered and are not independently survey-verified.');
    if(snapshot.plotGeometrySpecified!==false)warnings.push('A mathematical plot polygon is not a cadastral or legal boundary.');
    warnings.push('The same representative floor programme is repeated on each storey; unique floor-specific architecture is not present.');
    warnings.push('Functional zone/core/corridor fills are visual overlays; slab voids are outline-only and not boolean cut-outs.');
    warnings.push('2D dimensions are geometry-derived LINE/TEXT annotations, not native associative AutoCAD DIMENSION entities.');
    warnings.push('3D DXF uses 3DFACE/LINE concept entities, not native BIM, IFC or analytical FEM elements.');
    if(style?.id==='exploded-floor')warnings.push('Exploded view uses presentation offsets; these Z elevations are not physical construction elevations.');
    const status=blockers.length?'BLOCKED':warnings.length?'PASS WITH LIMITATIONS':'PASS';
    return {status,checks,blockers,warnings,revision:view.modelRevision||view.geometrySignature||'UNAVAILABLE',snapshotCreatedAt:snapshot.createdAt||null,style:style.id,floorIndex,units:'m',plotGeometrySpecified:snapshot.plotGeometrySpecified!==false,dimensionSource:source,
      dimensions:{plotAreaM2:snapshot.plotGeometrySpecified===false?null:num(snapshot.plotArea),footprintAreaM2:Number.isFinite(area2D)?area2D:null,declaredFootprintM2:snapshot.plotGeometrySpecified===false?null:num(snapshot.footprint),gfaM2:snapshot.plotGeometrySpecified===false?null:num(snapshot.gfa),storeys:floors,floorToFloorM:floorH,totalHeightM:height,footprintBoundsM:validPolygon(fp)?{width:Math.max(...fp.map(p=>p[0]))-Math.min(...fp.map(p=>p[0])),depth:Math.max(...fp.map(p=>p[1]))-Math.min(...fp.map(p=>p[1]))}:null},
      levelSchedule:Array.from({length:Math.max(0,floors)+1},(_,i)=>({level:i===0?'GROUND / DATUM':'LEVEL '+String(i).padStart(2,'0'),elevationM:i*floorH})),
      geometry:{footprint:fp.map(p=>p.map(Number)),zones:zones.map(z=>({label:z.label||z.name||'ZONE',role:z.role||'ZONE',points:(z.points||[]).map(p=>p.map(Number))})),coreCount:core.length,corridorCount:corr.length,voidCount:voids.length,meshFloatCount:mesh.length,lineFloatCount:lines.length,zoneLayoutAvailable:!!view.programLayoutAvailable},
      engine:{renderer:view.engine||'unknown',geometryBasis:view.geometryBasis||'unknown',programZoneCount:view.programZoneCount||0}};
  }
  function insertBeforeEnd(dxf,entities){const token='0\nENDSEC\n0\nEOF\n';if(!String(dxf).includes(token))throw new Error('DXF terminator is missing; output integrity check failed.');return dxf.replace(token,entities+token);}
  function dxfText(text,x,y,z=0,h=.20,layer='TVX_NOTES'){return '0\nTEXT\n8\n'+layer+'\n10\n'+fmt(x)+'\n20\n'+fmt(y)+'\n30\n'+fmt(z)+'\n40\n'+fmt(h)+'\n1\n'+String(text).replace(/[\r\n<>]/g,' ').slice(0,170)+'\n';}
  function dxfLine(a,b,layer='TVX_VIEW_LINES'){return '0\nLINE\n8\n'+layer+'\n10\n'+fmt(a[0])+'\n20\n'+fmt(a[1])+'\n30\n'+fmt(a[2])+'\n11\n'+fmt(b[0])+'\n21\n'+fmt(b[1])+'\n31\n'+fmt(b[2])+'\n';}
  function stampDxf(dxf,audit,kind,view){
    const is2=kind==='2D',layer=is2?'TVX_NOTES':'TVX_VIEW_NOTES';
    const pts=view.footprint||[],xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    let entities='';
    entities+=dxfText('MODEL REVISION '+audit.revision,minX,minY-1.7,0,.22,layer);
    entities+=dxfText('QA STATUS '+audit.status+' · SOURCE '+(audit.plotGeometrySpecified?'PROJECT GEOMETRY':'VISUAL PROXY'),minX,minY-2.2,0,.18,layer);
    entities+=dxfText('UNITS METRES · DIMENSIONS FROM CURRENT SECTION 01 COORDINATES · NOT SURVEYED',minX,minY-2.65,0,.16,layer);
    if(!is2){
      const z=kind==='3D'&&view.style==='individual-floor'?num(view.floorIndex)*num(view.floorHeightM):0;
      const y=minY-.85;
      entities+=dxfLine([minX,y,z],[maxX,y,z],'TVX_VIEW_LINES');
      entities+=dxfLine([minX,minY,z],[minX,y,z],'TVX_VIEW_LINES');
      entities+=dxfLine([maxX,minY,z],[maxX,y,z],'TVX_VIEW_LINES');
      entities+=dxfText('X EXTENT '+fmt(maxX-minX)+' m',(minX+maxX)/2,y-.22,z,.18,layer);
      const x=maxX+.85;
      entities+=dxfLine([x,minY,z],[x,maxY,z],'TVX_VIEW_LINES');
      entities+=dxfLine([maxX,minY,z],[x,minY,z],'TVX_VIEW_LINES');
      entities+=dxfLine([maxX,maxY,z],[x,maxY,z],'TVX_VIEW_LINES');
      entities+=dxfText('Y EXTENT '+fmt(maxY-minY)+' m',x+.08,(minY+maxY)/2,z,.18,layer);
      if(view.style!=='individual-floor'&&view.style!=='exploded-floor'){
        entities+=dxfLine([maxX+1.75,minY,0],[maxX+1.75,minY,num(view.totalHeightM)],'TVX_VIEW_LINES');
        entities+=dxfText('TOTAL HEIGHT '+fmt(num(view.totalHeightM))+' m',maxX+2.0,minY,num(view.totalHeightM)/2,.18,layer);
      }
    }
    return insertBeforeEnd(dxf,entities);
  }
  function evidenceJson(snapshot,layout,view,style,floorIndex,audit){
    return {schema:'TERRAVEX_MODEL_OUTPUT_EVIDENCE_V116',generatedAt:new Date().toISOString(),classification:'CONCEPT / COORDINATION OUTPUT · NOT FOR CONSTRUCTION OR ENGINEERING CERTIFICATION',modelRevision:audit.revision,visualStyle:style.id,selectedFloor:Number(floorIndex),units:'m',audit,project:{title:snapshot.projectTitle||'Unnamed project',shape:snapshot.shape,plotGeometrySpecified:snapshot.plotGeometrySpecified!==false,sitePoints:snapshot.sitePoints,footprintPoints:layout.footprintPoints,storeys:snapshot.floors,floorToFloorM:snapshot.floorHeight,totalHeightM:snapshot.height,coveragePercent:snapshot.coverage,footprintAreaM2:snapshot.plotGeometrySpecified===false?null:snapshot.footprint,grossFloorAreaM2:snapshot.plotGeometrySpecified===false?null:snapshot.gfa},view:{style:view.style,floorIndex:view.floorIndex,geometryBasis:view.geometryBasis,meshVertices:view.meshVertices,lineVertices:view.lineVertices,availability:view.availability,engine:view.engine},notes:['Coordinates follow the current Section 01 project model; they are not surveyed/as-built coordinates.','The same representative layout is repeated on levels. Unique floor-specific architecture is not available.','No unsupported structural, MEP, reinforcement, FEM or foundation geometry has been invented.','This evidence JSON is a model snapshot, not a native BIM/IFC exchange file.']};
  }
  function renderPanel(audit){
    const host=$('tvxV116AccuracyPanel');if(!host||!audit)return;
    const cls=audit.status==='BLOCKED'?'block':audit.status==='PASS'?'pass':'warn';
    const checks=audit.checks.map(c=>'<div class="tvx-v116-check"><b>'+esc(c.status)+'</b><span>'+esc(c.name)+'</span><small>'+esc(c.detail)+'</small></div>').join('');
    host.innerHTML='<div class="tvx-v116-head"><div><b>MODEL ↔ 2D ↔ 3D ↔ REPORT ASSURANCE</b><small>REVISION '+esc(audit.revision)+' · '+esc(audit.units||'m')+'</small></div><span class="tvx-v116-badge '+cls+'">'+esc(audit.status)+'</span></div><div class="tvx-v116-summary"><span>Checks <b>'+audit.checks.filter(c=>c.status==='PASS').length+'/'+audit.checks.length+'</b></span><span>Blockers <b>'+audit.blockers.length+'</b></span><span>Warnings <b>'+audit.warnings.length+'</b></span></div><details><summary>View geometry checks and limitations</summary><div class="tvx-v116-checks">'+checks+'</div>'+(audit.warnings.length?'<ul class="tvx-v116-warnings">'+audit.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'')+'</details><button type="button" class="btn small-button" id="tvxV116ExportEvidence">↓ Model Evidence JSON</button>';
    $('tvxV116ExportEvidence')?.addEventListener('click',()=>downloadEvidence());
  }
  function download(name,content,mime){const blob=new root.Blob([content],{type:mime}),url=root.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;doc.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),1800);}
  function ensureFresh(style,allowBlocked=false){
    const {studio,monitor,floorIndex}=current();if(!studio||!monitor)throw new Error('Section 01 engineering model or Live 3D monitor is not loaded.');
    let snapshot=studio.getLatest?.()||null;if(!snapshot)throw new Error('Calculate a valid Section 01 project before exporting.');
    let view=monitor.getViewGeometry?.();
    if(!view||view.sourceCreatedAt!==snapshot.createdAt){if(!monitor.refresh?.())throw new Error('The live 3D model is stale and could not be rebuilt from the latest Section 01 snapshot.');}
    monitor.setMode?.(style.id);
    const boundedFloor=Math.max(0,Math.min(Math.round(num(snapshot.floors,0)),Math.round(floorIndex)));
    monitor.setFloorIndex?.(boundedFloor);
    view=monitor.getViewGeometry?.();
    snapshot=studio.getLatest?.()||snapshot;
    const layout=studio.getPlanLayout?.(snapshot)||null;
    const audit=buildAudit(snapshot,layout,view,style,boundedFloor,!!pendingInputSince);
    lastAudit={snapshot,layout,view,style,floorIndex:boundedFloor,audit};renderPanel(audit);
    if(audit.blockers.length&&!allowBlocked)throw new Error('Export blocked: '+audit.blockers.join(' | '));
    if(view.style!==style.id||Number(view.floorIndex)!==boundedFloor)throw new Error('Renderer selection did not synchronize with the requested style/floor.');
    return lastAudit;
  }
  function downloadEvidence(){if(!lastAudit)throw new Error('Run a model audit or generate an output first.');const p=lastAudit;download('terravex-model-evidence-'+clean(p.audit.revision)+'.json',JSON.stringify(evidenceJson(p.snapshot,p.layout,p.view,p.style,p.floorIndex,p.audit),null,2),'application/json;charset=utf-8');}
  function addReportAssurance(html,p){
    const a=p.audit,rows=a.checks.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.status)+'</td><td>'+esc(c.detail)+'</td></tr>').join('');
    const warnings=a.warnings.map(w=>'<li>'+esc(w)+'</li>').join('');
    const dims=a.dimensions||{};
    const blockerList=(a.blockers||[]).map(w=>'<li>'+esc(w)+'</li>').join('');
    const block='<section class="tvx-v116-report"><h2>v116 · Model-to-output consistency assurance</h2><p><b>Audit status: '+esc(a.status)+'</b> · Model revision: <code>'+esc(a.revision)+'</code></p><p>2D plan, 3D view and report are checked against the same Section 01 snapshot. All coordinates are in metres. This consistency audit is not an engineering design certification.</p>'+(a.blockers?.length?'<h3>Blocking issues</h3><ul>'+blockerList+'</ul>':'')+'<table><tr><th>Check</th><th>Status</th><th>Evidence</th></tr>'+rows+'</table><h3>Dimension schedule</h3><table><tr><th>Item</th><th>Value</th></tr><tr><td>Footprint area from polygon</td><td>'+(Number.isFinite(dims.footprintAreaM2)?fmt(dims.footprintAreaM2)+' m²':'Not available')+'</td></tr><tr><td>Storeys</td><td>'+esc(dims.storeys)+'</td></tr><tr><td>Floor-to-floor</td><td>'+esc(dims.floorToFloorM)+' m</td></tr><tr><td>Total height</td><td>'+esc(dims.totalHeightM)+' m</td></tr><tr><td>Footprint X × Y extents</td><td>'+(dims.footprintBoundsM?fmt(dims.footprintBoundsM.width)+' × '+fmt(dims.footprintBoundsM.depth)+' m':'Not available')+'</td></tr></table><h3>Warnings / source limitations</h3><ul>'+warnings+'</ul><p><b>Construction status:</b> NOT APPROVED · NOT FOR CONSTRUCTION, TENDER OR PERMIT SUBMISSION.</p></section>';
    if(html.includes('</body>'))return html.replace('</body>',block+'</body>');return html+block;
  }
  function action(kind){
    try{
      const api=STYLE_API();if(!api)throw new Error('The v114 visual-style export helpers are not available. Check script loading.');
      const {styleId}=current(),style=api.styleDefinition(styleId),p=ensureFresh(style,kind==='report'||kind==='json'),base='terravex-'+clean(style.id)+'-'+clean(p.audit.revision);
      const discipline2D=['foundation','engineering-analysis','structural-frame','mep-coordination','reinforcement-detail','digital-twin'];
      if((kind==='2d'||kind==='svg')&&discipline2D.includes(style.id))throw new Error('This style has no linked discipline-specific 2D model. A generic architectural plan will not be mislabeled as '+style.title+'.');
      if(['foundation','structural-frame','engineering-analysis','mep-coordination','reinforcement-detail','digital-twin'].includes(style.id)&&!(p.view.meshVertices.length||p.view.lineVertices.length))throw new Error('No linked '+style.title+' geometry is available. Export is blocked rather than generating a blank or fabricated discipline model.');
      if(kind==='2d'){
        const dxf=api.makePlanDxf(p.snapshot,p.layout,style,p.floorIndex);
        download(base+'-2d.dxf',stampDxf(dxf,p.audit,'2D',p.view),'application/dxf');
      }else if(kind==='3d'){
        if(!(p.view.meshVertices.length||p.view.lineVertices.length))throw new Error('This selected discipline view has no linked geometry; a blank 3D DXF will not be produced.');
        const dxf=api.make3dDxf(p.view,style);
        download(base+'-3d.dxf',stampDxf(dxf,p.audit,'3D',p.view),'application/dxf');
      }else if(kind==='svg'){
        const svg=api.makeSvg(p.snapshot,p.layout,style,p.floorIndex),meta='<metadata>Model revision '+esc(p.audit.revision)+'; audit '+esc(p.audit.status)+'; units m; concept geometry only.</metadata>';
        download(base+'-2d.svg',svg.replace('</svg>',meta+'</svg>'),'image/svg+xml;charset=utf-8');
      }else if(kind==='report'){
        const html=addReportAssurance(api.buildReport(p.snapshot,p.layout,p.view,style,p.floorIndex),p);
        download(base+'-final-report.html',html,'text/html;charset=utf-8');
      }else if(kind==='json')download(base+'-model-evidence.json',JSON.stringify(evidenceJson(p.snapshot,p.layout,p.view,style,p.floorIndex,p.audit),null,2),'application/json;charset=utf-8');
      renderPanel(p.audit);const s=$('engVisualStyleStatus');if(s)s.textContent='OUTPUT GENERATED · '+kind.toUpperCase()+' · '+p.audit.status+' · '+p.audit.revision;
    }catch(e){const message='OUTPUT BLOCKED · '+String(e?.message||e);const s=$('engVisualStyleStatus');if(s)s.textContent=message;const host=$('tvxV116AccuracyPanel');if(host)host.dataset.state='blocked';}
  }
  function addPanel(){
    const exportHost=$('tvxV114StyleExport');if(!exportHost||$('tvxV116AccuracyPanel'))return;
    const panel=doc.createElement('section');panel.id='tvxV116AccuracyPanel';panel.className='tvx-v116-accuracy-panel';panel.setAttribute('aria-label','Model to output geometry assurance');
    exportHost.appendChild(panel);
  }
  function update(){
    const c=current(),api=STYLE_API();if(!c.studio||!c.monitor||!api)return;
    const snapshot=c.studio.getLatest?.();if(!snapshot)return;
    let view=c.monitor.getViewGeometry?.();
    if(!view||view.sourceCreatedAt!==snapshot.createdAt)c.monitor.refresh?.();
    c.monitor.setMode?.(api.styleDefinition(c.styleId).id);c.monitor.setFloorIndex?.(Math.max(0,Math.min(Math.round(num(snapshot.floors,0)),Math.round(c.floorIndex))));view=c.monitor.getViewGeometry?.();
    const layout=c.studio.getPlanLayout?.(snapshot),style=api.styleDefinition(c.styleId),audit=buildAudit(snapshot,layout,view,style,Math.max(0,Math.min(Math.round(num(snapshot.floors,0)),Math.round(c.floorIndex))),!!pendingInputSince);
    lastAudit={snapshot,layout,view,style,floorIndex:c.floorIndex,audit};renderPanel(audit);
    const status=$('engVisualStyleStatus');if(status)status.textContent='MODEL ↔ PLAN ↔ 3D '+audit.status+' · '+audit.checks.filter(x=>x.status==='PASS').length+'/'+audit.checks.length+' CHECKS · '+audit.revision;
  }
  function bindButton(id,kind){const b=$(id);if(!b||b.dataset.tvxV116Bound==='1')return;b.dataset.tvxV116Bound='1';b.addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();action(kind);},true);}
  function boot(){
    if(doc.documentElement.dataset.tvxV116Booted==='1')return;doc.documentElement.dataset.tvxV116Booted='1';addPanel();
    bindButton('engStyleExport2D','2d');bindButton('engStyleExport3D','3d');bindButton('engStyleExportSvg','svg');bindButton('engStyleExportReport','report');
    const select=$('engRenderMode'),floor=$('engVisualFloor');
    select?.addEventListener('change',()=>root.setTimeout(update,60));floor?.addEventListener('change',()=>root.setTimeout(update,60));
    const watchedInputs=['engFloors','engUse','engGeometry','engLayoutStyle','engCoverage','engLengthUnit','engDimA','engDimB','engFloorHeight','tvxManualDimensionsEnabled','tvxManualDimA','tvxManualDimB','tvxManualFloorHeight','tvxManualCoverage'];
    function markInputsPending(e){if(!e.target||!watchedInputs.includes(e.target.id))return;pendingInputSince=Date.now();pendingInputIds.add(e.target.id);const st=$('engVisualStyleStatus');if(st)st.textContent='UNSAVED MODEL INPUTS · RECALCULATE BEFORE 2D/3D EXPORT';root.clearTimeout(refreshTimer);refreshTimer=root.setTimeout(update,450);}
    function reconcilePendingInputs(){if(!pendingInputSince)return;const snapshot=root.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.();const created=Date.parse(snapshot?.createdAt||'');if(Number.isFinite(created)&&created>=pendingInputSince-1500){pendingInputSince=0;pendingInputIds.clear();}}
    root.addEventListener('tvx:live3d-ready',()=>{reconcilePendingInputs();root.setTimeout(update,80);});root.addEventListener('terravex:design-catalog-selected',()=>root.setTimeout(update,180));
    root.addEventListener('input',markInputsPending);root.addEventListener('change',markInputsPending);
    update();
  }
  root.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116={version:'v116.1.0',auditCurrent:update,runAudit:function(){update();return lastAudit?.audit||null;},getPendingInputs:function(){return Array.from(pendingInputIds);},exportEvidence:downloadEvidence,getLastAudit:()=>lastAudit?.audit||null};
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(typeof window!=='undefined'?window:null);
