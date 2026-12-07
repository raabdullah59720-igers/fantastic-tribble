/* TERRAVEX LIVE 3D -> DESIGN OUTPUT FIDELITY v148
 * Keeps one authoritative Section 01 revision for the monitor, drawings and output pack.
 * R12 DXF preserves the monitor's vertex colour families using nearest ACI layers;
 * room partitions, floor metadata, selection/measurement and diagnostics are exported.
 * This is a concept-output consistency aid, not engineering certification.
 */
(function (root) {
  'use strict';
  if (!root || !root.document || root.TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148) return;
  const doc = root.document;
  const $ = id => doc.getElementById(id);
  const num = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;
  const fmt = (v, n = 3) => num(v).toFixed(n).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ascii = v => String(v == null ? '' : v).normalize ? String(v == null ? '' : v).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/[×]/g, 'x').replace(/[·•]/g, '-').replace(/[–—]/g, '-') : String(v == null ? '' : v);
  const clean = v => ascii(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'model';
  const finiteArray = a => Array.isArray(a) && a.every(Number.isFinite);
  const POINT_TOL = 1e-4;
  const API = root.TERRAVEX_LIVE3D_VISUAL_STYLE_API;
  const original = API ? {
    makePlanDxf: API.makePlanDxf,
    make3dDxf: API.make3dDxf,
    makeSvg: API.makeSvg,
    buildReport: API.buildReport
  } : null;
  let lastCapture = null;

  function samePoints(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((p, i) => Array.isArray(p) && Array.isArray(b[i]) && Math.hypot(Number(p[0])-Number(b[i][0]), Number(p[1])-Number(b[i][1])) <= POINT_TOL);
  }
  function validPoly(p) {
    if (!Array.isArray(p) || p.length < 3 || !p.every(x => Array.isArray(x) && Number.isFinite(Number(x[0])) && Number.isFinite(Number(x[1])))) return false;
    let a = 0; for (let i=0;i<p.length;i++) { const q=p[i],r=p[(i+1)%p.length]; a += q[0]*r[1]-r[0]*q[1]; }
    return Math.abs(a) > 1e-8;
  }
  function polygonBounds(poly) {
    if (!Array.isArray(poly) || !poly.length) return null;
    const pts=poly.filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1])));
    if(!pts.length)return null;
    const xs=pts.map(p=>Number(p[0])),ys=pts.map(p=>Number(p[1]));
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    return {minX,minY,maxX,maxY,width:maxX-minX,depth:maxY-minY};
  }
  function hashNumbers(values) {
    // Hash IEEE-754 bytes directly; avoids allocating a formatted string per coordinate.
    let h = 2166136261;
    const buffer = new ArrayBuffer(8), dv = new DataView(buffer);
    for (let i=0;i<values.length;i++) {
      dv.setFloat64(0, Number(values[i]), true);
      h ^= dv.getUint32(0, true); h = Math.imul(h,16777619);
      h ^= dv.getUint32(4, true); h = Math.imul(h,16777619);
    }
    return ('00000000'+(h>>>0).toString(16)).slice(-8);
  }
  function getRoomFloors(view) { return Array.isArray(view && view.roomGeometryFloors) ? view.roomGeometryFloors : []; }
  function selectedFloor(view) { return getRoomFloors(view).find(x => Number(x.floorIndex) === Number(view.floorIndex)) || null; }
  function getControls() {
    return {
      styleId: $('engRenderMode')?.value || 'glass',
      floorIndex: Math.max(0, Math.round(num($('engVisualFloor')?.value, 0)))
    };
  }
  function buildCapture(modelOverride) {
    const studio = root.TERRAVEX_ENGINEERING_STUDIO;
    const monitor = root.TERRAVEX_LIVE_3D_MONITOR;
    const styleApi = root.TERRAVEX_LIVE3D_VISUAL_STYLE_API;
    const snapshot = modelOverride || studio?.getLatest?.() || null;
    const blockers = [], warnings = [];
    if (!snapshot) blockers.push('No calculated Section 01 model is available.');
    if (!monitor || typeof monitor.getViewGeometry !== 'function') blockers.push('Live 3D monitor API is unavailable.');
    if (!styleApi) blockers.push('Visual-style export API is unavailable.');
    if (blockers.length) return { ok:false, drawingEligible:false, blockers, warnings, snapshot, view:null, layout:null, style:null, floorIndex:0 };

    // Read the last audit only. v116 runAudit() calls setMode()/setFloorIndex(),
    // which clears the user's selection and measurement overlays. Capture must be read-only.
    let assurance = null;
    try { assurance = root.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116?.getLastAudit?.() || null; }
    catch (e) { warnings.push('Existing v116 assurance could not be read: ' + String(e.message || e)); }

    const controls = getControls();
    let view = monitor.getViewGeometry();
    const layout = studio?.getPlanLayout?.(snapshot) || null;
    const style = styleApi.styleDefinition(controls.styleId);
    if (assurance && view && (assurance.revision !== view.modelRevision || assurance.style !== view.style || Number(assurance.floorIndex) !== Number(view.floorIndex) || assurance.snapshotCreatedAt !== snapshot.createdAt)) {
      assurance = null;
      warnings.push('The previous v116 audit belongs to a different model revision, style, floor or source timestamp; this capture uses independent geometry checks and does not reuse the stale audit.');
    }
    // The live renderer draws transient pick/measurement guides in activeLines.
    // Preserve the source buffer separately, but export the actual displayed line buffer.
    if (view && Array.isArray(view.displayLineVertices)) {
      view = Object.assign({}, view, { sourceLineVertices: Array.isArray(view.sourceLineVertices) ? view.sourceLineVertices : (view.lineVertices || []), lineVertices: view.displayLineVertices.slice() });
    }
    if (!view) blockers.push('The monitor has no current 3D geometry.');
    if (view && view.style !== controls.styleId) blockers.push('Monitor visual style does not match the selected style control.');
    if (view && Number(view.floorIndex) !== controls.floorIndex) blockers.push('Monitor floor does not match the selected floor control.');
    if (view && snapshot && view.sourceCreatedAt !== snapshot.createdAt) blockers.push('Monitor and Section 01 source timestamps differ; recalculate/rebuild before export.');
    if (view && (!view.modelRevision || view.geometrySignature !== view.modelRevision)) blockers.push('Monitor model revision fingerprint is missing or inconsistent.');
    if (!layout || !Array.isArray(layout.footprintPoints)) blockers.push('Current 2D layout footprint is unavailable.');
    if (view && layout && !samePoints(layout.footprintPoints, view.footprint)) blockers.push('2D plan footprint and live 3D footprint do not match.');
    if (view && !validPoly(view.footprint)) blockers.push('Live 3D footprint polygon is invalid.');
    if (view && (!Array.isArray(view.meshVertices) || view.meshVertices.length % 21 !== 0 || !finiteArray(view.meshVertices))) blockers.push('3D triangle buffer is incomplete or contains non-finite coordinates.');
    if (view && (!Array.isArray(view.lineVertices) || view.lineVertices.length % 14 !== 0 || !finiteArray(view.lineVertices))) blockers.push('3D display-line buffer is incomplete or contains non-finite coordinates.');
    if (view && Array.isArray(view.sourceLineVertices) && (view.sourceLineVertices.length % 14 !== 0 || !finiteArray(view.sourceLineVertices))) blockers.push('3D source-line buffer is incomplete or contains non-finite coordinates.');
    if (view && !(view.meshVertices.length || view.lineVertices.length)) blockers.push('Selected monitor view has no drawable/exportable geometry.');
    const pending = root.TERRAVEX_MODEL_OUTPUT_ACCURACY_V116?.getPendingInputs?.() || [];
    if (pending.length) blockers.push('Uncalculated input edits remain: ' + pending.join(', '));
    if (assurance?.blockers?.length) blockers.push(...assurance.blockers);
    if (view && view.plotGeometrySpecified === false) warnings.push('Current footprint is an internal visual proxy, not surveyed site geometry.');
    if (view && view.availability && /NOT MODELLED/.test(view.availability)) warnings.push('Selected discipline style is not modelled; output will be clearly marked as base-massing reference only.');
    if (view && view.footprintGeometryValidation && !/^PASS|VALID/i.test(String(view.footprintGeometryValidation))) warnings.push('Footprint geometry validation is not in a PASS state: ' + view.footprintGeometryValidation);
    if (view && view.clippedOverlayTriangles) warnings.push(view.clippedOverlayTriangles + ' overlay triangle(s) were clipped by geometry guards.');
    if (view && view.clippedOverlayLines) warnings.push(view.clippedOverlayLines + ' overlay line(s) were clipped by geometry guards.');
    if (view && view.rejectedRoomWallSegments) warnings.push(view.rejectedRoomWallSegments + ' room-wall segment(s) were rejected by containment checks.');
    if (view && view.stairFitStatus && !/^PASS|FIT/i.test(String(view.stairFitStatus))) warnings.push('Stair fit status: ' + view.stairFitStatus);
    if (view && view.podiumFitStatus && !/^PASS|FIT/i.test(String(view.podiumFitStatus))) warnings.push('Podium fit status: ' + view.podiumFitStatus);

    const floorIndex = controls.floorIndex;
    const floorData = view ? selectedFloor(view) : null;
    if (view && view.roomGeometryAvailable && !floorData) warnings.push('No room-geometry summary is linked for the selected floor.');
    if (floorData && Array.isArray(floorData.segments) && floorData.partitionCount != null && floorData.segments.length !== Number(floorData.partitionCount)) blockers.push('Room partition segment count does not match its reported partition count.');
    const capture = {
      ok: blockers.length === 0,
      drawingEligible: blockers.length === 0,
      blockers, warnings, snapshot, view, layout, style, floorIndex, assurance,
      activeDesign: root.TERRAVEX_ACTIVE_CATALOG_DESIGN ? {
        id:root.TERRAVEX_ACTIVE_CATALOG_DESIGN.id || null,
        name:root.TERRAVEX_ACTIVE_CATALOG_DESIGN.name || null,
        group:root.TERRAVEX_ACTIVE_CATALOG_DESIGN.group || null,
        category:root.TERRAVEX_ACTIVE_CATALOG_DESIGN.category || null,
        componentIds:(root.TERRAVEX_ACTIVE_CATALOG_DESIGN.components || []).map(x=>x?.id || x?.name || '').filter(Boolean)
      } : null,
      capturedAt:new Date().toISOString()
    };
    if (capture.ok && view && view.meshVertices) {
      capture.geometryCounts = {
        triangles:view.meshVertices.length/21,
        lineSegments:view.lineVertices.length/14,
        sourceLineSegments:(view.sourceLineVertices||view.lineVertices).length/14,
        meshFloatCount:view.meshVertices.length,
        lineFloatCount:view.lineVertices.length,
        sourceLineFloatCount:(view.sourceLineVertices||view.lineVertices).length,
        meshBufferFingerprint:hashNumbers(view.meshVertices),
        lineBufferFingerprint:hashNumbers(view.lineVertices),
        sourceLineBufferFingerprint:hashNumbers(view.sourceLineVertices||view.lineVertices)
      };
      capture.roomCounts = getRoomFloors(view).map(f=>({floorIndex:f.floorIndex,roomCount:(f.rooms||[]).length,partitionCount:(f.segments||[]).length,wallHeightM:f.wallHeightM,wallThicknessM:f.wallThicknessM,areaClosureErrorM2:f.areaClosureErrorM2,status:f.status}));
    }
    lastCapture = capture;
    return capture;
  }

  function evidence(c) {
    const v=c.view||{},s=c.snapshot||{},layout=c.layout||{},bounds=polygonBounds(v.plot||s.sitePoints);
    return {
      schema:'TERRAVEX_LIVE3D_MONITOR_OUTPUT_FIDELITY_V148',
      classification:'CONCEPT / COORDINATION EVIDENCE ONLY · NOT FOR CONSTRUCTION OR ENGINEERING CERTIFICATION',
      capturedAt:c.capturedAt, modelRevision:v.modelRevision||null, geometrySignature:v.geometrySignature||null,
      sourceCreatedAt:v.sourceCreatedAt||null, section01CreatedAt:s.createdAt||null,
      outputParity:{sameSourceTimestamp:!!s.createdAt&&s.createdAt===v.sourceCreatedAt,selectedStyleMatches:!!c.style&&v.style===c.style.id,selectedFloorMatches:Number(v.floorIndex)===Number(c.floorIndex),footprintMatches:samePoints(layout.footprintPoints,v.footprint),drawingEligible:!!c.drawingEligible},
      project:{title:s.projectTitle||s.buildingName||'Unnamed project',buildingUse:s.buildingUse||null,shape:s.shape||v.footprintShape||null,plotGeometrySpecified:v.plotGeometrySpecified!==false,dimensionSource:v.dimensionSource||null,storeys:v.floors??s.floors,floorToFloorM:v.floorHeightM??s.floorHeight,totalHeightM:v.totalHeightM??s.height,coverageTarget:v.footprintCoverageTarget??s.coverage,coverageActual:v.footprintCoverageActual??null,dimensionsM:{inputA:v.inputDimensionA??s.dimA??null,inputB:v.inputDimensionB??s.dimB??null,units:v.dimensionUnits||s.unit||'m',plotExtentsX:bounds?.width??null,plotExtentsY:bounds?.depth??null},footprintAreaM2:v.footprintAreaM2??s.footprint,plotAreaM2:s.plotArea??v.plotAreaM2??null,plotPerimeterM:s.perimeter??v.plotPerimeterM??null,grossFloorAreaM2:s.gfa??v.grossFloorAreaM2??null,far:s.far??v.far??null,glazingRatioPercent:s.glazingRatio??v.glazingRatioPercent??null,buildingProfile:v.buildingProfile||null,appliedBuildingProfile:v.appliedBuildingProfile||null,buildingConceptApplied:!!v.buildingConceptApplied,conformingProfileStatus:v.conformingProfileStatus||null},
      view:{visualStyle:v.style||null,visualStyleTitle:c.style?.title||null,styleAvailability:v.availability||c.style?.availability||null,selectedFloor:Number(c.floorIndex),units:v.units||'m',engine:v.engine||null,geometryBasis:v.geometryBasis||null,componentKinds:v.componentKinds||[],buildingName:v.buildingName||null,footprintShape:v.footprintShape||null,footprintVertexCount:v.footprintVertexCount||0,footprintGeometryValidation:v.footprintGeometryValidation||null,plotTessellationStatus:v.plotTessellationStatus||null,footprintTessellationStatus:v.footprintTessellationStatus||null,roofTessellationStatus:v.roofTessellationStatus||null,stairFitStatus:v.stairFitStatus||null,podiumFitStatus:v.podiumFitStatus||null,clippedOverlayTriangles:v.clippedOverlayTriangles||0,clippedOverlayLines:v.clippedOverlayLines||0,rejectedProgramPolygons:v.rejectedProgramPolygons||0,rejectedRoomWallSegments:v.rejectedRoomWallSegments||0,footprintInsetDistanceM:v.footprintInsetDistanceM??null,footprintInsetAreaError:v.footprintInsetAreaError??null,roomGeometryAvailable:!!v.roomGeometryAvailable,roomGeometryStatus:v.roomGeometryStatus||null,selection:v.selection||null,measurement:v.measurement||null,cameraState:v.cameraState||null,autoRotate:!!v.autoRotate,geometryCounts:c.geometryCounts||null},
      floorSchedule:(v.roomGeometryFloors||[]).map(f=>({floorIndex:f.floorIndex,label:f.label,role:f.role,rooms:(f.rooms||[]).map(r=>({name:r.name,areaM2:r.areaM2,targetAreaM2:r.targetAreaM2,centroid:r.centroid,fragmentCount:r.fragmentCount})),partitionCount:f.partitionCount,segments:(f.segments||[]).map(seg=>({a:seg.a,b:seg.b,baseZ:seg.baseZ,topZ:seg.topZ,thicknessM:seg.thicknessM})),wallHeightM:f.wallHeightM,wallThicknessM:f.wallThicknessM,areaClosureErrorM2:f.areaClosureErrorM2,status:f.status,basis:f.basis})),
      activeDesign:c.activeDesign,
      selectedFloorRoomSummary:selectedFloor(v),
      assurance:c.assurance?{status:c.assurance.status,revision:c.assurance.revision,checks:c.assurance.checks,blockers:c.assurance.blockers,warnings:c.assurance.warnings}:null,
      blockers:c.blockers,warnings:c.warnings,
      geometryPayload:{coordinatesStoredIn:'STYLE-MATCHED-3D-DXF',meshBufferFingerprint:c.geometryCounts?.meshBufferFingerprint||null,lineBufferFingerprint:c.geometryCounts?.lineBufferFingerprint||null,sourceLineBufferFingerprint:c.geometryCounts?.sourceLineBufferFingerprint||null,displayLineSegments:c.geometryCounts?.lineSegments||0,sourceLineSegments:c.geometryCounts?.sourceLineSegments||0},
      notes:['Monitor mesh and the exact active display-line buffer (including visible selection and measurement guides) are exported into the paired style-matched 3D DXF.','Vertex RGBA colours are mapped to the nearest AutoCAD indexed colour (ACI); DXF R12 cannot preserve the original browser material shader exactly.','Room geometry is schematic and based on the current representative floor programme.','No unavailable BIM, FEM, MEP, reinforcement, foundation or live telemetry geometry is fabricated.','All coordinates and schedules are conceptual Section 01 outputs, not surveyed/as-built records.']
    };
  }

  function dxfHeader(layers) {
    let out='0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n3\n0\nENDSEC\n0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n'+layers.length+'\n';
    for(const [name,aci] of layers) out+='0\nLAYER\n2\n'+name+'\n70\n0\n62\n'+aci+'\n6\nCONTINUOUS\n';
    return out+'0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n';
  }
  const PALETTE=[
    {aci:1,rgb:[1,0,0]},{aci:2,rgb:[1,1,0]},{aci:3,rgb:[0,1,0]},{aci:4,rgb:[0,1,1]},
    {aci:5,rgb:[0,0,1]},{aci:6,rgb:[1,0,1]},{aci:7,rgb:[1,1,1]},{aci:8,rgb:[.35,.35,.35]},
    {aci:9,rgb:[.68,.68,.68]},{aci:30,rgb:[1,.5,0]},{aci:140,rgb:[.45,.28,.7]},{aci:150,rgb:[.2,.55,.8]},
    {aci:160,rgb:[.2,.75,.75]},{aci:170,rgb:[.4,.72,.48]},{aci:210,rgb:[.82,.58,.4]},{aci:250,rgb:[.8,.8,.8]}
  ];
  function nearestAci(rgb) {
    const c=rgb.map(x=>Math.max(0,Math.min(1,num(x,1))));let best=PALETTE[6],dist=Infinity;
    for(const p of PALETTE){const d=(c[0]-p.rgb[0])**2+(c[1]-p.rgb[1])**2+(c[2]-p.rgb[2])**2;if(d<dist){dist=d;best=p;}}
    return best.aci;
  }
  function layerForColor(rgb,prefix) { return prefix+'_'+String(nearestAci(rgb)).padStart(3,'0'); }
  function dxfText(value,x,y,z=0,h=.18,layer='TVX_NOTES') { return '0\nTEXT\n8\n'+layer+'\n10\n'+fmt(x)+'\n20\n'+fmt(y)+'\n30\n'+fmt(z)+'\n40\n'+fmt(h)+'\n1\n'+ascii(value).replace(/[\r\n<>]/g,' ').slice(0,180)+'\n'; }
  function dxfLine(a,b,layer) { return '0\nLINE\n8\n'+layer+'\n10\n'+fmt(a[0])+'\n20\n'+fmt(a[1])+'\n30\n'+fmt(a[2])+'\n11\n'+fmt(b[0])+'\n21\n'+fmt(b[1])+'\n31\n'+fmt(b[2])+'\n'; }
  function dxfFace(a,b,c,layer) {
    const pts=[a,b,c,c];let out='0\n3DFACE\n8\n'+layer+'\n';
    for(let i=0;i<4;i++)out+=(10+i)+'\n'+fmt(pts[i][0])+'\n'+(20+i)+'\n'+fmt(pts[i][1])+'\n'+(30+i)+'\n'+fmt(pts[i][2])+'\n';
    return out;
  }
  function makeRich3dDxf(view,style) {
    if(!view||!Array.isArray(view.meshVertices)||!Array.isArray(view.lineVertices))throw new Error('Live 3D geometry is unavailable.');
    const m=view.meshVertices,l=Array.isArray(view.displayLineVertices)?view.displayLineVertices:view.lineVertices;
    if(m.length%21||l.length%14||!finiteArray(m)||!finiteArray(l))throw new Error('3D monitor buffers are incomplete or contain invalid values.');
    const triangles=m.length/21,segments=l.length/14;
    if(triangles>160000||segments>240000)throw new Error('Live 3D view exceeds safe R12 DXF entity limits. Export a smaller model/floor.');
    const used=new Set(),layers=[['TVX_VIEW_NOTES',7],['TVX_ROOM_META',4]];
    // Vertex colour is averaged per entity and mapped to a documented nearest ACI layer.
    for(let i=0;i<m.length;i+=21){const rgb=[(m[i+3]+m[i+10]+m[i+17])/3,(m[i+4]+m[i+11]+m[i+18])/3,(m[i+5]+m[i+12]+m[i+19])/3];used.add(nearestAci(rgb));}
    for(let i=0;i<l.length;i+=14){const rgb=[(l[i+3]+l[i+10])/2,(l[i+4]+l[i+11])/2,(l[i+5]+l[i+12])/2];used.add(nearestAci(rgb));}
    Array.from(used).sort((a,b)=>a-b).forEach(aci=>layers.push(['TVX_MAT_'+String(aci).padStart(3,'0'),aci]));
    let out=dxfHeader(layers);
    const fp=view.footprint||[];let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
    // Streaming bounds avoid spread-argument stack overflow on large but valid models.
    function includePoint(x,y,z){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
    for(let i=0;i<m.length;i+=7)includePoint(m[i],m[i+1],m[i+2]);
    for(let i=0;i<l.length;i+=7)includePoint(l[i],l[i+1],l[i+2]);
    for(const p of fp)if(Array.isArray(p)&&p.length>=2)includePoint(Number(p[0]),Number(p[1]),0);
    if(!Number.isFinite(minX)||!Number.isFinite(maxX))throw new Error('No finite 3D geometry coordinates were returned.');
    for(let i=0;i<m.length;i+=21){
      const a=[m[i],m[i+1],m[i+2]],b=[m[i+7],m[i+8],m[i+9]],c=[m[i+14],m[i+15],m[i+16]];
      const rgb=[(m[i+3]+m[i+10]+m[i+17])/3,(m[i+4]+m[i+11]+m[i+18])/3,(m[i+5]+m[i+12]+m[i+19])/3];
      out+=dxfFace(a,b,c,layerForColor(rgb,'TVX_MAT'));
    }
    for(let i=0;i<l.length;i+=14){
      const a=[l[i],l[i+1],l[i+2]],b=[l[i+7],l[i+8],l[i+9]],rgb=[(l[i+3]+l[i+10])/2,(l[i+4]+l[i+11])/2,(l[i+5]+l[i+12])/2];
      out+=dxfLine(a,b,layerForColor(rgb,'TVX_MAT'));
    }
    let noteY=maxY+2.2, noteX=maxX+2.0;
    const notes=[
      'TERRAVEX LIVE MONITOR EXPORT - '+(style?.title||view.style||'SELECTED VIEW'),
      'MODEL REVISION '+(view.modelRevision||view.geometrySignature||'UNAVAILABLE'),
      'SOURCE '+(view.sourceCreatedAt||'UNAVAILABLE')+' - UNITS METRES',
      'STYLE '+(view.style||'UNKNOWN')+' - FLOOR '+String(view.floorIndex??0)+' - ENGINE '+(view.engine||'UNKNOWN'),
      'BUILDING '+(view.buildingName||'SECTION 01')+' - PROFILE '+(view.appliedBuildingProfile||view.buildingProfile||'UNSPECIFIED'),
      'FOOTPRINT '+(view.footprintShape||'UNSPECIFIED')+' - VERTICES '+(view.footprintVertexCount||fp.length),
      'COVERAGE TARGET '+fmt(view.footprintCoverageTarget,2)+'% - ACTUAL '+fmt(view.footprintCoverageActual,2)+'%',
      'FOOTPRINT AREA '+fmt(view.footprintAreaM2,3)+' m2 - INSET '+fmt(view.footprintInsetDistanceM,3)+' m',
      'INPUT DIMENSIONS A x B '+(view.inputDimensionA==null?'NOT AVAILABLE':fmt(view.inputDimensionA,3))+' x '+(view.inputDimensionB==null?'NOT AVAILABLE':fmt(view.inputDimensionB,3))+' '+(view.dimensionUnits||'m'),
      'PLOT AREA '+(view.plotAreaM2==null?'NOT AVAILABLE':fmt(view.plotAreaM2,3))+' m2 - PERIMETER '+(view.plotPerimeterM==null?'NOT AVAILABLE':fmt(view.plotPerimeterM,3))+' m',
      'GFA '+(view.grossFloorAreaM2==null?'NOT AVAILABLE':fmt(view.grossFloorAreaM2,3))+' m2 - FAR '+(view.far==null?'NOT AVAILABLE':fmt(view.far,3))+' - GLAZING '+(view.glazingRatioPercent==null?'NOT AVAILABLE':fmt(view.glazingRatioPercent,2)+'%'),
      'FLOORS '+view.floors+' - FLOOR HEIGHT '+fmt(view.floorHeightM,3)+' m - TOTAL HEIGHT '+fmt(view.totalHeightM,3)+' m',
      'SURFACES '+triangles+' TRIANGLES - DISPLAY LINEWORK '+segments+' SEGMENTS',
      'SOURCE LINEWORK '+((view.sourceLineVertices||view.lineVertices||l).length/14)+' SEGMENTS - SELECTION / MEASUREMENT GUIDES INCLUDED WHEN VISIBLE',
      'CAMERA YAW '+fmt(view.cameraState?.yaw,3)+' - PITCH '+fmt(view.cameraState?.pitch,3)+' - ZOOM '+fmt(view.cameraState?.zoom,3)+' - AUTO ROTATE '+(view.autoRotate?'ON':'OFF'),
      'GEOMETRY '+(view.footprintGeometryValidation||'UNREPORTED')+' - ROOF '+(view.roofTessellationStatus||'UNREPORTED'),
      'ROOM GEOMETRY '+(view.roomGeometryStatus||'NOT AVAILABLE')+' - COMPONENTS '+((view.componentKinds||[]).join(',')||'NONE'),
      'AVAILABILITY '+(view.availability||'CONCEPT VIEW')+' - '+(style?.availability||'CONCEPT')
    ];
    notes.forEach((n,i)=>{out+=dxfText(n,noteX,noteY-i*.42,0,.18,'TVX_VIEW_NOTES');});
    const rooms=getRoomFloors(view);
    let roomLine=notes.length+1;
    for(const f of rooms){
      out+=dxfText('LEVEL '+String(f.floorIndex)+' - '+(f.label||'FLOOR')+' - '+(f.rooms||[]).length+' ROOMS - '+(f.partitionCount||0)+' PARTITIONS',noteX,noteY-roomLine*.42,0,.17,'TVX_ROOM_META');roomLine++;
      for(const room of (f.rooms||[])){
        out+=dxfText('ROOM '+(room.name||'UNNAMED')+' - '+fmt(room.areaM2,2)+' m2 - TARGET '+fmt(room.targetAreaM2,2)+' m2',noteX,noteY-roomLine*.42,0,.15,'TVX_ROOM_META');roomLine++;
      }
      out+=dxfText('WALL H '+fmt(f.wallHeightM,2)+' m - T '+fmt(f.wallThicknessM,3)+' m - AREA CLOSURE '+fmt(f.areaClosureErrorM2,3)+' m2 - '+(f.status||'SCHEMATIC'),noteX,noteY-roomLine*.42,0,.14,'TVX_ROOM_META');roomLine++;
    }
    const selection=view.selection;
    if(selection){out+=dxfText('SELECTED '+(selection.label||selection.name||selection.kind||selection.id||'MODEL ELEMENT')+' - FLOOR '+(selection.floorIndex??view.floorIndex),noteX,noteY-roomLine*.42,0,.16,'TVX_VIEW_NOTES');roomLine++;if(Array.isArray(selection.point))out+=dxfText('PICK XYZ '+selection.point.map(x=>fmt(x,3)).join(', '),noteX,noteY-roomLine*.42,0,.14,'TVX_VIEW_NOTES');roomLine++;}
    if(view.measurement){out+=dxfText('MEASURE '+fmt(view.measurement.distanceM,3)+' m - '+(view.measurement.basis||'CONCEPT POINT-TO-POINT'),noteX,noteY-roomLine*.42,0,.16,'TVX_VIEW_NOTES');roomLine++;}
    out+=dxfText('ACI COLOUR APPROXIMATION - BROWSER RGBA SHADERS ARE NOT FULLY PRESERVED IN R12 DXF',noteX,noteY-roomLine*.42,0,.14,'TVX_VIEW_NOTES');
    out+='0\nENDSEC\n0\nEOF\n';
    return out;
  }
  function roomLinesForFloor(view,floorIndex) {
    const f=getRoomFloors(view).find(x=>Number(x.floorIndex)===Number(floorIndex));
    return (f?.segments||[]).filter(s=>Array.isArray(s.a)&&Array.isArray(s.b)&&s.a.length>=2&&s.b.length>=2&&[...s.a,...s.b].every(x=>Number.isFinite(Number(x))));
  }
  function addRoomWallsToPlanDxf(dxf,view,style,floorIndex) {
    if(!view||!dxf)return dxf;
    const floors=(style?.id==='exploded-floor'||style?.id==='construction-sequence')?getRoomFloors(view).map(f=>f.floorIndex):[floorIndex];
    const fp=view.footprint||[];if(!fp.length)return dxf;
    const minX=Math.min(...fp.map(p=>p[0])),maxX=Math.max(...fp.map(p=>p[0])),minY=Math.min(...fp.map(p=>p[1])),maxY=Math.max(...fp.map(p=>p[1]));
    const w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY),floorCount=Math.max(1,Math.round(num(view.floors,1))),cols=Math.min(3,floorCount+1);
    let extra='';
    for(const level of floors){
      const row=Math.floor(level/cols),col=level%cols;
      const dx=(style?.id==='exploded-floor'||style?.id==='construction-sequence')?col*(w+8)-minX: -minX;
      const dy=(style?.id==='exploded-floor'||style?.id==='construction-sequence')?-row*(h+10)-minY:-minY;
      for(const seg of roomLinesForFloor(view,level)){
        const a=[Number(seg.a[0])+dx,Number(seg.a[1])+dy,0],b=[Number(seg.b[0])+dx,Number(seg.b[1])+dy,0];
        extra+=dxfLine(a,b,'TVX_ROOM_WALLS');
      }
    }
    if(!extra)return dxf;
    // Reuse an existing layer for broad R12 reader compatibility; room metadata identifies centreline semantics.
    extra=extra.replace(/TVX_ROOM_WALLS/g,'TVX_CORRIDOR');
    return dxf.replace('0\nENDSEC\n0\nEOF\n',extra+'0\nENDSEC\n0\nEOF\n');
  }
  function addRoomWallsToSvg(svg,view,floorIndex) {
    if(!view||!svg||!/<\/svg>\s*$/i.test(svg))return svg;
    const fp=view.footprint||[];if(!fp.length)return svg;
    const minX=Math.min(...fp.map(p=>p[0])),maxX=Math.max(...fp.map(p=>p[0])),minY=Math.min(...fp.map(p=>p[1])),maxY=Math.max(...fp.map(p=>p[1]));
    const pad=Math.max(2,Math.max(maxX-minX,maxY-minY)*.12),sx=x=>x-minX+pad,sy=y=>maxY-y+pad;
    const segs=roomLinesForFloor(view,floorIndex);
    if(!segs.length)return svg;
    const lines=segs.map(s=>'<line x1="'+fmt(sx(s.a[0]),4)+'" y1="'+fmt(sy(s.a[1]),4)+'" x2="'+fmt(sx(s.b[0]),4)+'" y2="'+fmt(sy(s.b[1]),4)+'" stroke="#a35b32" stroke-width="0.10" stroke-linecap="round"/>').join('');
    const label='<text x="'+fmt(pad,3)+'" y="'+fmt(pad+1.0,3)+'" font-size=".28" fill="#8b4c2b">ROOM PARTITION CENTRELINES - LEVEL '+String(floorIndex)+' - SCHEMATIC</text>';
    return svg.replace('</svg>', '<g id="tvx-v148-room-partition-overlay">'+lines+label+'</g></svg>');
  }
  function buildRoomDetailHtml(view) {
    const floors=getRoomFloors(view);
    if(!floors.length)return '<p>No floor-by-floor room geometry summary is linked to this monitor view.</p>';
    return floors.map(f=>{
      const rooms=(f.rooms||[]).map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+fmt(r.areaM2,2)+' m²</td><td>'+fmt(r.targetAreaM2,2)+' m²</td><td>'+num(r.fragmentCount)+'</td></tr>').join('')||'<tr><td colspan="4">No individual room records.</td></tr>';
      const segments=(f.segments||[]).map((seg,i)=>'<tr><td>'+(i+1)+'</td><td>'+seg.a.map(v=>fmt(v,3)).join(', ')+'</td><td>'+seg.b.map(v=>fmt(v,3)).join(', ')+'</td><td>'+fmt(seg.baseZ,3)+'</td><td>'+fmt(seg.topZ,3)+'</td><td>'+fmt(seg.thicknessM,3)+'</td></tr>').join('')||'<tr><td colspan="6">No partition coordinates returned.</td></tr>';
      return '<h4>'+esc(f.label||('LEVEL '+f.floorIndex))+' · '+(f.rooms||[]).length+' rooms · '+(f.partitionCount||0)+' partition segments</h4><table><thead><tr><th>Room / zone</th><th>Area</th><th>Target</th><th>Fragments</th></tr></thead><tbody>'+rooms+'</tbody></table><h4>Partition coordinate register</h4><table><thead><tr><th>#</th><th>Start XY (m)</th><th>End XY (m)</th><th>Base Z</th><th>Top Z</th><th>Thickness</th></tr></thead><tbody>'+segments+'</tbody></table><p>Wall height '+fmt(f.wallHeightM,2)+' m · thickness '+fmt(f.wallThicknessM,3)+' m · area closure error '+fmt(f.areaClosureErrorM2,3)+' m² · '+esc(f.status||'SCHEMATIC')+'</p>';
    }).join('');
  }
  function appendReportDetails(html,view,style,floorIndex,snapshot) {
    const rooms=buildRoomDetailHtml(view),v=view||{},p=snapshot||{},selection=v.selection,measurement=v.measurement,bounds=polygonBounds(v.plot||p.sitePoints);
    const value=(x,n=3)=>x===null||x===undefined||!Number.isFinite(Number(x))?'NOT AVAILABLE':fmt(x,n);
    const details='<section class="tvx-v148-monitor-output"><h2>v148 · LIVE MONITOR DETAIL / OUTPUT PARITY REGISTER</h2><p><b>Model revision:</b> '+esc(v.modelRevision||'UNAVAILABLE')+' · <b>Source timestamp:</b> '+esc(v.sourceCreatedAt||'UNAVAILABLE')+'</p><table><tbody>'+[
      ['Visual style',style?.title||v.style],['Selected floor',floorIndex],['Rendering engine',v.engine],['Geometry basis',v.geometryBasis],['Building profile',v.appliedBuildingProfile||v.buildingProfile],['Component kinds',(v.componentKinds||[]).join(', ')],['Footprint shape / vertices',(v.footprintShape||'—')+' / '+num(v.footprintVertexCount)],['Footprint validation',v.footprintGeometryValidation],['Tessellation',JSON.stringify({plot:v.plotTessellationStatus,footprint:v.footprintTessellationStatus,roof:v.roofTessellationStatus})],['Input dimensions A × B',value(v.inputDimensionA??p.dimA)+' × '+value(v.inputDimensionB??p.dimB)+' '+(v.dimensionUnits||p.unit||'m')],['Plot extents X × Y',bounds?fmt(bounds.width,3)+' × '+fmt(bounds.depth,3)+' m':'NOT AVAILABLE'],['Plot / footprint / GFA',value(v.plotAreaM2??p.plotArea,2)+' / '+value(v.footprintAreaM2??p.footprint,2)+' / '+value(v.grossFloorAreaM2??p.gfa,2)+' m²'],['Plot perimeter / FAR',value(v.plotPerimeterM??p.perimeter,2)+' m / '+value(v.far??p.far,3)],['Floor-to-floor / total height',value(v.floorHeightM,3)+' / '+value(v.totalHeightM,3)+' m'],['Glazing ratio (concept input)',value(v.glazingRatioPercent??p.glazingRatio,2)+'%'],['Coverage target / actual',fmt(v.footprintCoverageTarget,2)+'% / '+fmt(v.footprintCoverageActual,2)+'%'],['Footprint area / inset',fmt(v.footprintAreaM2,3)+' m² / '+fmt(v.footprintInsetDistanceM,3)+' m'],['Geometry diagnostics','clipped triangles '+num(v.clippedOverlayTriangles)+' · clipped lines '+num(v.clippedOverlayLines)+' · rejected zones '+num(v.rejectedProgramPolygons)+' · rejected room walls '+num(v.rejectedRoomWallSegments)],['Mesh / display line buffers',num(v.meshVertices?.length)/21+' triangles · '+num(v.lineVertices?.length)/14+' displayed segments'],['Source linework',(v.sourceLineVertices||v.lineVertices||[]).length/14+' original segments'],['Camera / auto-rotate',v.cameraState?('yaw '+fmt(v.cameraState.yaw,3)+' · pitch '+fmt(v.cameraState.pitch,3)+' · zoom '+fmt(v.cameraState.zoom,3)+' · '+(v.autoRotate?'ON':'OFF')):'Not exposed'],['Room geometry status',v.roomGeometryStatus],['Selection',selection?JSON.stringify(selection):'None'],['Measurement',measurement?JSON.stringify(measurement):'None']
    ].map(r=>'<tr><th>'+esc(r[0])+'</th><td>'+esc(r[1]??'NOT REPORTED')+'</td></tr>').join('')+'</tbody></table><h3>Floor-by-floor room / partition register</h3>'+rooms+'<p>Colour output: monitor RGBA per-vertex colour is approximated to nearest AutoCAD indexed-colour layer in the paired R12 DXF. Camera angle/lighting and browser shader effects are not stored as CAD geometry.</p></section>';
    const source=String(html||'');
    if(/<\/body>\s*<\/html>\s*$/i.test(source)) return source.replace(/<\/body>\s*<\/html>\s*$/i,details+'</body></html>');
    if(/<\/html>\s*$/i.test(source)) return source.replace(/<\/html>\s*$/i,details+'</html>');
    if(/<\/body>\s*$/i.test(source)) return source.replace(/<\/body>\s*$/i,details+'</body>');
    return source+details;
  }
  function makeEvidenceJson(c) { return JSON.stringify(evidence(c),null,2)+'\n'; }
  function makeReportHtml(c) { const base = original?.buildReport ? original.buildReport(c.snapshot,c.layout,c.view,c.style,c.floorIndex) : root.TERRAVEX_LIVE3D_VISUAL_STYLE_API.buildReport(c.snapshot,c.layout,c.view,c.style,c.floorIndex); return appendReportDetails(base,c.view,c.style,c.floorIndex,c.snapshot); }

  function mountDetailRegister() {
    const card=$('engThreeModelStage')?.closest('.eng-visual-card');
    if(!card||$('tvxV148MonitorDetailRegister'))return;
    const details=doc.createElement('details');details.id='tvxV148MonitorDetailRegister';details.className='tvx-v148-detail-register';details.open=false;
    details.innerHTML='<summary><span>LIVE DETAIL REGISTER · MONITOR ↔ DESIGN OUTPUT</span><b id="tvxV148ParityBadge">WAITING FOR MODEL</b></summary><div id="tvxV148DetailBody" class="tvx-v148-detail-body"><p>Waiting for the current Section 01 model and live 3D geometry.</p></div><button type="button" id="tvxV148DownloadEvidence" class="btn small-button">↓ Download monitor detail evidence JSON</button>';
    const viewport=$('tvxLive3dViewport');
    if(viewport?.parentElement)viewport.insertAdjacentElement('afterend',details);else card.appendChild(details);
    $('tvxV148DownloadEvidence')?.addEventListener('click',()=>{
      const c=buildCapture();if(!c.view){renderDetailRegister(c);return;}
      const blob=new root.Blob([makeEvidenceJson(c)],{type:'application/json;charset=utf-8'}),url=root.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='terravex-live3d-monitor-evidence-'+clean(c.view.modelRevision)+'.json';doc.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),2000);
    });
  }
  function renderDetailRegister(c) {
    mountDetailRegister();const host=$('tvxV148DetailBody'),badge=$('tvxV148ParityBadge');if(!host||!badge)return;
    const v=c.view||{},f=selectedFloor(v),counts=c.geometryCounts||{triangles:num(v.meshVertices?.length)/21,lineSegments:num(v.lineVertices?.length)/14},bounds=polygonBounds(v.plot);
    const value=(x,n=2)=>x===null||x===undefined||!Number.isFinite(Number(x))?'NOT AVAILABLE':fmt(x,n);
    const status=c.blockers?.length?'BLOCKED':c.warnings?.length?'PASS WITH LIMITATIONS':'PASS';
    badge.textContent=status;badge.dataset.state=c.blockers?.length?'blocked':c.warnings?.length?'warn':'pass';
    const kv=[
      ['Model revision',v.modelRevision||'—'],['Source timestamp',v.sourceCreatedAt||'—'],['Visual style / floor',(v.style||'—')+' / '+String(v.floorIndex??'—')],['Renderer / availability',(v.engine||'—')+' / '+(v.availability||'—')],['Building profile',v.appliedBuildingProfile||v.buildingProfile||'—'],['Input dimensions A × B',value(v.inputDimensionA)+' × '+value(v.inputDimensionB)+' '+(v.dimensionUnits||'m')],['Plot extents X × Y',bounds?fmt(bounds.width,3)+' × '+fmt(bounds.depth,3)+' m':'NOT AVAILABLE'],['Plot area / perimeter',value(v.plotAreaM2)+' m² / '+value(v.plotPerimeterM)+' m'],['Footprint', (v.footprintShape||'—')+' · '+num(v.footprintVertexCount)+' vertices'],['Footprint validation',v.footprintGeometryValidation||'NOT REPORTED'],['Footprint area / GFA',value(v.footprintAreaM2)+' / '+value(v.grossFloorAreaM2)+' m²'],['FAR / glazing ratio',value(v.far,3)+' / '+value(v.glazingRatioPercent)+'%'],['Floor-to-floor / total height',value(v.floorHeightM,3)+' / '+value(v.totalHeightM,3)+' m'],['Coverage target / actual',fmt(v.footprintCoverageTarget,2)+'% / '+fmt(v.footprintCoverageActual,2)+'%'],['Inset distance',fmt(v.footprintInsetDistanceM,3)+' m'],['Tessellation / fit',String(v.plotTessellationStatus||'PLOT NOT REPORTED')+' · '+String(v.footprintTessellationStatus||'FOOTPRINT NOT REPORTED')+' · '+String(v.roofTessellationStatus||'ROOF NOT REPORTED')+' · stair '+String(v.stairFitStatus||'NOT REPORTED')+' · podium '+String(v.podiumFitStatus||'NOT REPORTED')],['Clipped / rejected geometry','triangles '+num(v.clippedOverlayTriangles)+' · lines '+num(v.clippedOverlayLines)+' · zones '+num(v.rejectedProgramPolygons)+' · room walls '+num(v.rejectedRoomWallSegments)],['Mesh detail',fmt(counts.triangles,0)+' triangles · '+fmt(counts.lineSegments,0)+' displayed line segments'],['Source linework',fmt(counts.sourceLineSegments??counts.lineSegments,0)+' source segments'],['Camera / Auto Rotate',v.cameraState?('yaw '+fmt(v.cameraState.yaw,2)+' · pitch '+fmt(v.cameraState.pitch,2)+' · zoom '+fmt(v.cameraState.zoom,2)+' · '+(v.autoRotate?'AUTO':'MANUAL')):'Not exposed'],['Room programme', (v.roomGeometryStatus||'NOT AVAILABLE')+' · '+(f?.rooms?.length||0)+' rooms · '+(f?.partitionCount||0)+' partitions'],['Wall detail',f?fmt(f.wallHeightM,2)+' m high · '+fmt(f.wallThicknessM,3)+' m thick':'NOT AVAILABLE'],['Components',(v.componentKinds||[]).join(', ')||'None reported'],['Selection',v.selection?(v.selection.label||v.selection.name||v.selection.id||v.selection.kind||'Selected model point'):'None'],['Measurement',v.measurement?fmt(v.measurement.distanceM,3)+' m':'None']
    ];
    host.innerHTML='<div class="tvx-v148-detail-grid">'+kv.map(r=>'<div><small>'+esc(r[0])+'</small><b>'+esc(r[1])+'</b></div>').join('')+'</div>'+
      '<div class="tvx-v148-room-list"><b>FLOOR-BY-FLOOR ROOM SCHEDULE</b>'+buildRoomDetailHtml(v)+'</div>'+
      (c.blockers?.length?'<div class="tvx-v148-errors"><b>Drawing export blockers</b><ul>'+c.blockers.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')+
      (c.warnings?.length?'<div class="tvx-v148-warnings"><b>Limitations / warnings</b><ul>'+c.warnings.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')+
      '<p class="tvx-v148-footnote">3D DXF output preserves all valid monitor triangles/lines and approximates per-vertex colours to AutoCAD indexed layers. Browser camera pose and shader lighting are presentation state, not CAD geometry.</p>';
  }

  // Extend the existing visual-style API without removing or renaming its functions.
  if (API && original) {
    API.make3dDxf = makeRich3dDxf;
    API.makePlanDxf = function(snapshot,layout,style,floorIndex,view){const dxf=original.makePlanDxf(snapshot,layout,style,floorIndex);return addRoomWallsToPlanDxf(dxf,view||root.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.(),style,floorIndex);};
    API.makeSvg = function(snapshot,layout,style,floorIndex,view){const svg=original.makeSvg(snapshot,layout,style,floorIndex);return addRoomWallsToSvg(svg,view||root.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.(),floorIndex);};
    API.buildReport = function(snapshot,layout,view,style,floorIndex){return appendReportDetails(original.buildReport(snapshot,layout,view,style,floorIndex),view,style,floorIndex,snapshot);};
    API.v148 = {version:'148.0.0',makeRich3dDxf,appendReportDetails,makeEvidenceJson};
  }

  function scheduleUpdate() {
    if (scheduleUpdate.pending) return;
    scheduleUpdate.pending=true;
    const run=()=>{scheduleUpdate.pending=false;try{renderDetailRegister(buildCapture());}catch(e){const b=$('tvxV148DetailBody');if(b)b.textContent='Detail register update failed: '+String(e.message||e);}};
    if (typeof root.requestAnimationFrame==='function') root.requestAnimationFrame(run); else root.setTimeout(run,40);
  }
  function boot() {
    mountDetailRegister();scheduleUpdate();
    ['tvx:live3d-ready','tvx:live3d-selection','tvx:live3d-mode-changed','terravex:design-catalog-selected','terravex:engineering-output-generated'].forEach(name=>root.addEventListener(name,scheduleUpdate));
    ['engRenderMode','engVisualFloor','engFloors','engGeometry','engLayoutStyle','engCoverage','tvxManualCoverage','tvxManualDimA','tvxManualDimB'].forEach(id=>{const el=$(id);el?.addEventListener('change',scheduleUpdate);el?.addEventListener('input',scheduleUpdate);});
    root.addEventListener('resize',scheduleUpdate,{passive:true});
  }
  root.TERRAVEX_LIVE3D_OUTPUT_FIDELITY_V148={
    version:'148.0.0',captureCurrent:buildCapture,makeEvidence:c=>evidence(c||lastCapture||buildCapture()),makeEvidenceJson:c=>makeEvidenceJson(c||lastCapture||buildCapture()),makeReport:c=>makeReportHtml(c||lastCapture||buildCapture()),make3dDxf:(c)=>makeRich3dDxf(c.view,c.style),getLastCapture:()=>lastCapture,refresh:scheduleUpdate,
    getStatus:()=>{const c=lastCapture||buildCapture();return {status:c.blockers?.length?'BLOCKED':c.warnings?.length?'PASS WITH LIMITATIONS':'PASS',modelRevision:c.view?.modelRevision||null,style:c.view?.style||null,floorIndex:c.view?.floorIndex??null,geometryCounts:c.geometryCounts||null,blockers:c.blockers||[],warnings:c.warnings||[]};}
  };
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(typeof window!=='undefined'?window:null);
