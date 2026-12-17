/* TERRAVEX v167 CATEGORY-SELECTOR / LIVE-3D SAME-SELECTION SYNCHRONIZATION UPGRADE. */
/* TERRAVEX APEX v157 — embedded native WebGL monitor linked to the canonical Section 01 parametric model.
 * No CDN, Three.js, remote import, or external renderer dependency.
 * Conceptual visualization only; this is not BIM, FEM, or a construction model.
 */
(function () {
  'use strict';
  if (window.TERRAVEX_LIVE_3D_MONITOR && window.TERRAVEX_LIVE_3D_MONITOR.version === 'v157-unified-parametric-model') return;

  var state = {
    stage: null, canvas: null, gl: null, ctx2d: null, program: null,
    meshBuffer: null, lineBuffer: null, interactionBuffer: null, normalBuffer: null, meshCount: 0, lineCount: 0, interactionLineCount: 0,
    model: null, mode: 'glass', floorIndex: 0, activeMesh: null, activeLines: null, sourceActiveMesh: null, sourceActiveLines: null, interactionLines: null, activeRecord: null, autoRotate: false, running: false, renderKey: '',
    inView: true, entered: false, raf: 0, drawRaf: 0, resizeRaf: 0, resizeObserver: null, frameAccumulator: 0, pendingDraw: false,
    resizeHandler: null, visibilityHandler: null, intersectionObserver: null,
    yaw: -0.78, pitch: 0.62, zoom: 1, drag: null, lastFrame: 0,
    selection: null, measureArmed: false, measureStartPoint: null, measurement: null, focusTarget: null,
    fieldOverlayLines: new Float32Array(0), fieldDesignBaseLines: new Float32Array(0), engineeringDetailLines: new Float32Array(0), engineeringDetailOverlay: null, fieldDesignOverlay: null, fieldOverlayRevision: 0,
    viewBufferCache: null, uploadedMesh: null, uploadedLines: null, uploadedInteractionLines: null, uploadedNormals: null, visualQuality: 'BALANCED', normalLighting: true,
    width: 0, height: 0, pixelRatio: 1, engine: 'uninitialised', error: '', renderCount: 0, lastRenderAt: null,
    performanceStats: {drawCalls:0,lastDrawMs:0,averageDrawMs:0,maxDrawMs:0,lastFrameIntervalMs:0,estimatedFps:0,fpsWindowStart:0,fpsWindowFrames:0,slowFrames:0}
  };
  var EMPTY_FLOAT_ARRAY = new Float32Array(0);
  // 01B category changes are latest-wins: one pending frame may rebuild the model.
  var pendingCatalogSync = null, catalogSyncRaf = 0, catalogSyncSequence = 0;

  function el(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function finite(v, fallback) { v = Number(v); return Number.isFinite(v) ? v : fallback; }
  // v167: stable catalog snapshots make the category selector and live monitor share one identity.
  function stableCatalogValue(value){
    if(value===null||typeof value!=='object')return value;
    if(Array.isArray(value))return value.map(stableCatalogValue);
    var out={};Object.keys(value).sort().forEach(function(key){if(key==='selectedAt'||key==='appliedOn')return;var v=value[key];if(typeof v!=='function'&&typeof v!=='undefined')out[key]=stableCatalogValue(v);});return out;
  }
  function catalogSelectionSnapshot(components){
    return JSON.stringify((Array.isArray(components)?components:[]).map(stableCatalogValue));
  }
  function catalogSelectionFingerprint(components){
    // Compact display/cache key only. Exact snapshot comparison is also required before SYNCED.
    var text=catalogSelectionSnapshot(components),hash=2166136261;
    for(var i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
    return 'TVX01B-'+('00000000'+(hash>>>0).toString(16)).slice(-8)+'-'+(Array.isArray(components)?components.length:0);
  }

  /* v146: one validated inward-offset footprint builder shared by live 3D, 2D plan,
     catalogue 3D and export geometry. Invalid/collapsed offsets fail closed. */
  function buildFootprintGeometry(rawPoints, requestedCoverage) {
    var api=window.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130;
    if(!api||typeof api.triangulate!=='function')throw new Error('Footprint geometry validation is unavailable: v130 tessellator is not loaded.');
    if(!Array.isArray(rawPoints)||rawPoints.length<3)throw new Error('Footprint geometry requires at least three source vertices.');
    var input=rawPoints.map(function(p,i){
      if(!Array.isArray(p)||p.length<2||!Number.isFinite(Number(p[0]))||!Number.isFinite(Number(p[1])))throw new Error('Footprint contains a missing or non-finite coordinate at vertex '+(i+1)+'.');
      return [Number(p[0]),Number(p[1])];
    });
    var clean=[];
    input.forEach(function(p){if(!clean.length||Math.hypot(p[0]-clean[clean.length-1][0],p[1]-clean[clean.length-1][1])>1e-9)clean.push(p);});
    if(clean.length>3&&Math.hypot(clean[0][0]-clean[clean.length-1][0],clean[0][1]-clean[clean.length-1][1])<=1e-9)clean.pop();
    if(clean.length<3)throw new Error('Footprint collapsed after duplicate-vertex cleanup.');
    var originalTess=api.triangulate(clean);
    if(!originalTess.ok)throw new Error('Footprint boundary rejected: '+originalTess.reason);
    var site=originalTess.vertices.map(function(p){return p.slice();});
    var xs=site.map(function(p){return p[0];}),ys=site.map(function(p){return p[1];});
    var minX=Math.min.apply(null,xs),maxX=Math.max.apply(null,xs),minY=Math.min.apply(null,ys),maxY=Math.max.apply(null,ys);
    var centreX=(minX+maxX)/2,centreY=(minY+maxY)/2,span=Math.max(maxX-minX,maxY-minY,1);
    site=site.map(function(p){return [p[0]-centreX,p[1]-centreY];});
    var coverage=clamp(finite(requestedCoverage,55),1,100),originalArea=originalTess.area,targetArea=originalArea*coverage/100;
    var cross2=function(a,b){return a[0]*b[1]-a[1]*b[0];};
    var sub2=function(a,b){return [a[0]-b[0],a[1]-b[1]];};
    var dot2=function(a,b){return a[0]*b[0]+a[1]*b[1];};
    var area2=function(poly){var z=0;for(var i=0;i<poly.length;i++){var a=poly[i],b=poly[(i+1)%poly.length];z+=a[0]*b[1]-b[0]*a[1];}return z/2;};
    var coordTol=span*1e-9,crossTol=span*span*1e-10;
    function pointInPoly(pt,poly){
      var inside=false;
      for(var i=0,j=poly.length-1;i<poly.length;j=i++){
        var a=poly[j],b=poly[i],ab=sub2(b,a),ap=sub2(pt,a),cr=cross2(ab,ap);
        if(Math.abs(cr)<=crossTol&&pt[0]>=Math.min(a[0],b[0])-coordTol&&pt[0]<=Math.max(a[0],b[0])+coordTol&&pt[1]>=Math.min(a[1],b[1])-coordTol&&pt[1]<=Math.max(a[1],b[1])+coordTol)return true;
        if(((a[1]>pt[1])!==(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/((b[1]-a[1])||1e-30)+a[0]))inside=!inside;
      }
      return inside;
    }
    function segmentInside(a,b,poly){
      if(!pointInPoly(a,poly)||!pointInPoly(b,poly))return false;
      var r=sub2(b,a),rr=dot2(r,r);if(rr<=coordTol*coordTol)return true;
      var ts=[0,1];
      for(var i=0;i<poly.length;i++){
        var c=poly[i],d=poly[(i+1)%poly.length],edge=sub2(d,c),q=sub2(c,a),den=cross2(r,edge);
        if(Math.abs(den)<=crossTol){
          if(Math.abs(cross2(q,r))<=crossTol){var t0=dot2(sub2(c,a),r)/rr,t1=dot2(sub2(d,a),r)/rr;if(t0>=-coordTol&&t0<=1+coordTol)ts.push(clamp(t0,0,1));if(t1>=-coordTol&&t1<=1+coordTol)ts.push(clamp(t1,0,1));}
          continue;
        }
        var t=cross2(q,edge)/den,u=cross2(q,r)/den;
        if(t>=-coordTol&&t<=1+coordTol&&u>=-coordTol&&u<=1+coordTol)ts.push(clamp(t,0,1));
      }
      ts.sort(function(a,b){return a-b;});
      for(var k=0;k<ts.length-1;k++)if(ts[k+1]-ts[k]>coordTol){var mid=(ts[k]+ts[k+1])/2;if(!pointInPoly([a[0]+r[0]*mid,a[1]+r[1]*mid],poly))return false;}
      return true;
    }
    function insetAt(distance){
      if(distance<=coordTol)return {points:site.map(function(p){return p.slice();}),area:originalArea};
      var out=[],n=site.length;
      for(var i=0;i<n;i++){
        var prev=site[(i+n-1)%n],cur=site[i],next=site[(i+1)%n],e0=sub2(cur,prev),e1=sub2(next,cur),l0=Math.hypot(e0[0],e0[1]),l1=Math.hypot(e1[0],e1[1]);
        if(l0<=coordTol||l1<=coordTol)return null;
        var n0=[-e0[1]/l0,e0[0]/l0],n1=[-e1[1]/l1,e1[0]/l1];
        var p0=[prev[0]+n0[0]*distance,prev[1]+n0[1]*distance],p1=[cur[0]+n0[0]*distance,cur[1]+n0[1]*distance];
        var q0=[cur[0]+n1[0]*distance,cur[1]+n1[1]*distance],q1=[next[0]+n1[0]*distance,next[1]+n1[1]*distance];
        var r=sub2(p1,p0),v=sub2(q1,q0),den=cross2(r,v),delta=sub2(q0,p0),point;
        if(Math.abs(den)>crossTol){var t=cross2(delta,v)/den;point=[p0[0]+r[0]*t,p0[1]+r[1]*t];}
        else{
          var bx=n0[0]+n1[0],by=n0[1]+n1[1],bl=Math.hypot(bx,by);if(bl<=1e-8)return null;
          var ux=bx/bl,uy=by/bl,projection=ux*n0[0]+uy*n0[1];if(projection<=1e-8)return null;
          point=[cur[0]+ux*distance/projection,cur[1]+uy*distance/projection];
        }
        if(!Number.isFinite(point[0])||!Number.isFinite(point[1])||Math.hypot(point[0]-cur[0],point[1]-cur[1])>distance*40+coordTol)return null;
        out.push(point);
      }
      /* Reject an offset that has crossed the polygon's medial collapse and flipped through its centre. */
      if(area2(out)*area2(site)<=crossTol)return null;
      var test=api.triangulate(out);if(!test.ok)return null;
      var candidate=test.vertices.map(function(p){return p.slice();});
      if(candidate.some(function(p){return !pointInPoly(p,site);}))return null;
      for(var j=0;j<candidate.length;j++)if(!segmentInside(candidate[j],candidate[(j+1)%candidate.length],site))return null;
      if(test.area>originalArea+Math.max(.01,originalArea*1e-8))return null;
      return {points:candidate,area:test.area};
    }
    var best={points:site.map(function(p){return p.slice();}),area:originalArea},distance=0;
    if(coverage<100-1e-9){
      var lo=0,hi=span*2+1;
      for(var iter=0;iter<72;iter++){
        var mid=(lo+hi)/2,candidate=insetAt(mid);
        if(candidate&&candidate.area>=targetArea){lo=mid;if(targetArea<=0||candidate.area-targetArea<best.area-targetArea){best=candidate;distance=mid;}}
        else hi=mid;
      }
    }
    var relativeError=Math.abs(best.area-targetArea)/Math.max(targetArea,1e-9),method='VALIDATED PARALLEL INSET · AREA-MATCHED';
    /* A parallel offset may collapse or split on acute/concave contours. Try shape-preserving
       homothetic insets about several verified interior centres before failing closed. */
    if(relativeError>.0025&&coverage<100-1e-9){
      function polygonCentroid(poly){var a=0,cx=0,cy=0;for(var ci=0;ci<poly.length;ci++){var p=poly[ci],q=poly[(ci+1)%poly.length],cr=p[0]*q[1]-q[0]*p[1];a+=cr;cx+=(p[0]+q[0])*cr;cy+=(p[1]+q[1])*cr;}return Math.abs(a)>crossTol?[cx/(3*a),cy/(3*a)]:[poly.reduce(function(v,p){return v+p[0];},0)/poly.length,poly.reduce(function(v,p){return v+p[1];},0)/poly.length];}
      var centres=[polygonCentroid(site),[(minX+maxX)/2-centreX,(minY+maxY)/2-centreY],[0,0],site.reduce(function(v,p){return [v[0]+p[0]/site.length,v[1]+p[1]/site.length];},[0,0])];
      // For star-shaped concave sites, compute the polygon kernel (the set of points
      // visible from every boundary edge). A kernel centroid is a reliable scale centre
      // for valid low-coverage homothetic footprints on L-like plans.
      function clipKernel(poly,a,b,orientation){
        if(!poly.length)return [];
        var edge=sub2(b,a),out=[];
        function side(p){return orientation*cross2(edge,sub2(p,a));}
        for(var ki=0;ki<poly.length;ki++){
          var p0=poly[ki],p1=poly[(ki+1)%poly.length],s0=side(p0),s1=side(p1),in0=s0>=-crossTol,in1=s1>=-crossTol;
          if(in0&&in1)out.push(p1);
          else if(in0&&!in1){var t=s0/(s0-s1);out.push([p0[0]+(p1[0]-p0[0])*t,p0[1]+(p1[1]-p0[1])*t]);}
          else if(!in0&&in1){var t=s0/(s0-s1);out.push([p0[0]+(p1[0]-p0[0])*t,p0[1]+(p1[1]-p0[1])*t]);out.push(p1);}
        }
        return out;
      }
      var orient=area2(site)>=0?1:-1,kernelBox=[[minX-centreX-span*2,minY-centreY-span*2],[maxX-centreX+span*2,minY-centreY-span*2],[maxX-centreX+span*2,maxY-centreY+span*2],[minX-centreX-span*2,maxY-centreY+span*2]],kernel=kernelBox;
      for(var ke=0;ke<site.length&&kernel.length;ke++)kernel=clipKernel(kernel,site[ke],site[(ke+1)%site.length],orient);
      if(kernel.length>=3){var kernelArea=Math.abs(area2(kernel));if(kernelArea>crossTol){var kc=polygonCentroid(kernel);if(pointInPoly(kc,site))centres.unshift(kc);kernel.forEach(function(p){if(pointInPoly(p,site))centres.push(p);});}}
      (originalTess.triangles||[]).forEach(function(t){if(t&&t.length===3){var a=site[t[0]],b=site[t[1]],c=site[t[2]];centres.push([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]);}});
      centres.sort(function(a,b){return (pointInPoly(b,site)?1:0)-(pointInPoly(a,site)?1:0);});
      var scale=Math.sqrt(coverage/100),homothetic=null;
      for(var ci=0;ci<centres.length;ci++){
        var centre=centres[ci];if(!pointInPoly(centre,site))continue;
        var candidatePoints=site.map(function(p){return [centre[0]+(p[0]-centre[0])*scale,centre[1]+(p[1]-centre[1])*scale];});
        if(area2(candidatePoints)*area2(site)<=crossTol)continue;
        var candidateTess=api.triangulate(candidatePoints);if(!candidateTess.ok)continue;
        var candidate=candidateTess.vertices.map(function(p){return p.slice();});
        if(candidate.some(function(p){return !pointInPoly(p,site);}))continue;
        var contained=true;for(var cj=0;cj<candidate.length;cj++)if(!segmentInside(candidate[cj],candidate[(cj+1)%candidate.length],site)){contained=false;break;}
        if(!contained)continue;
        var candidateError=Math.abs(candidateTess.area-targetArea)/Math.max(targetArea,1e-9);
        if(candidateError<=.0025){homothetic={points:candidate,area:candidateTess.area};break;}
      }
      if(homothetic){best=homothetic;distance=0;relativeError=Math.abs(best.area-targetArea)/Math.max(targetArea,1e-9);method='VALIDATED HOMOTHETIC INSET · AREA-MATCHED';}
    }
    if(relativeError>.0025)throw new Error('Requested '+coverage.toFixed(2)+'% site coverage cannot be represented by one fully contained, non-self-intersecting footprint for this boundary. Increase coverage or revise the plot geometry.');
    var finalTess=api.triangulate(best.points);
    if(!finalTess.ok)throw new Error('Inset footprint failed final triangulation: '+finalTess.reason);
    for(var ei=0;ei<finalTess.vertices.length;ei++)if(!segmentInside(finalTess.vertices[ei],finalTess.vertices[(ei+1)%finalTess.vertices.length],site))throw new Error('Inset footprint boundary failed full-segment containment validation.');
    return {ok:true,siteBoundaryPoints:site.map(function(p){return p.slice();}),footprintPoints:finalTess.vertices.map(function(p){return p.slice();}),coverageTarget:coverage,coverageActual:100*finalTess.area/originalArea,siteArea:originalArea,footprintArea:finalTess.area,targetFootprintArea:targetArea,insetDistanceM:distance,method:coverage>=100-1e-9?'SOURCE BOUNDARY · 100%':method,areaRelativeError:relativeError,centre:[centreX,centreY],sourceVertexCount:input.length,normalisedVertexCount:site.length};
  }
  function status(text) {
    var node = el('engThreeModelStatus');
    if (node) node.textContent = text;
    var badge = el('tvxLive3dEngineBadge');
    if (badge) badge.textContent = state.engine === 'native-webgl' ? 'LIVE · NATIVE WEBGL' : 'LIVE · 2.5D FALLBACK';
    var mode = el('tvxLive3dModeBadge');
    if (mode) mode.textContent = String(state.mode).toUpperCase() + ' RENDER';
  }
  function hud(r, rec) {
    var put = function (id, value) { var n = el(id); if (n) n.textContent = String(value); };
    put('tvxLive3dFloors', finite(r.floors, 0));
    put('tvxLive3dHeight', finite(r.height, 0).toFixed(2));
    put('tvxLive3dGfa', Math.round(finite(r.gfa, 0)).toLocaleString('en-US'));
    var entries=rec&&Array.isArray(rec.components)?rec.components:(rec?[rec]:[]);
    var building=entries.find(function(x){return x&&x.group==='building';}),stair=entries.find(function(x){return x&&x.group==='staircase';}),windowDesign=entries.find(function(x){return x&&x.group==='window';});
    var preferred=[building,stair,windowDesign].filter(Boolean),labelEntries=preferred.concat(entries.filter(function(x){return preferred.indexOf(x)<0;}));
    var label=labelEntries.slice(0,3).map(function(x){return x.name;}).filter(Boolean).join(' · ');
    if(entries.length>3)label+=' · +'+(entries.length-3)+' MORE';
    put('tvxLive3dModelName', label|| (rec && rec.name ? rec.name : 'SECTION 01 · BASE MASSING'));
    var syncNode=el('tvxCategoryDesignSyncStatus');
    var selectionFingerprint=catalogSelectionFingerprint(entries),manifest=state.model&&Array.isArray(state.model.componentVisualManifest)?state.model.componentVisualManifest:[];
    if(syncNode){
      var groups=[...new Set(entries.map(function(x){return String(x&&x.category||x&&x.group||'DESIGN').trim();}).filter(Boolean))];
      syncNode.textContent=entries.length?'01B → 03 RENDERED · '+entries.length+' COMPONENT'+(entries.length===1?'':'S')+' · '+groups.slice(0,4).join(' / ')+(groups.length>4?' +'+(groups.length-4)+' MORE':''):'01B → 03 · BASE SECTION 01 MASSING';
      syncNode.dataset.syncState=entries.length?'pending':'synced';syncNode.dataset.componentCount=String(entries.length);syncNode.dataset.selectionFingerprint=selectionFingerprint;
    }
    var detailHost=el('tvxCategoryDesignSyncDetails');
    if(detailHost){
      detailHost.replaceChildren();
      var head=document.createElement('div');head.className='tvx-category-design-sync-head';head.textContent=entries.length?'01B SELECTION MANIFEST · '+entries.length+' / '+manifest.length+' COMPONENTS':'01B SELECTION MANIFEST · BASE SECTION 01';detailHost.appendChild(head);
      entries.forEach(function(component,index){
        var info=manifest[index]||{},card=document.createElement('div');card.className='tvx-category-design-sync-item';
        var nameNode=document.createElement('b');nameNode.textContent=String(component&&component.name||'UNNAMED DESIGN');
        var meta=document.createElement('small');meta.textContent=[component&&component.category||component&&component.group||'DESIGN',info.renderStatus||'RENDER STATUS NOT REPORTED',info.pdfPage?'SOURCE PAGE '+info.pdfPage:null].filter(Boolean).join(' · ');
        card.appendChild(nameNode);card.appendChild(meta);detailHost.appendChild(card);
      });
      detailHost.dataset.componentCount=String(entries.length);detailHost.dataset.selectionFingerprint=selectionFingerprint;
    }
  }

  function vec3(x, y, z) { return [x, y, z]; }
  function dot(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
  function sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
  function cross(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a,a)) || 1; return [a[0]/l,a[1]/l,a[2]/l]; }
  function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far), out = new Float32Array(16);
    out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1;
    out[14] = (2 * far * near) * nf; return out;
  }
  function lookAt(eye, center, up) {
    var z = norm(sub(eye, center)), x = norm(cross(up, z)), y = cross(z, x), out = new Float32Array(16);
    out[0]=x[0]; out[1]=y[0]; out[2]=z[0]; out[3]=0;
    out[4]=x[1]; out[5]=y[1]; out[6]=z[1]; out[7]=0;
    out[8]=x[2]; out[9]=y[2]; out[10]=z[2]; out[11]=0;
    out[12]=-dot(x,eye); out[13]=-dot(y,eye); out[14]=-dot(z,eye); out[15]=1;
    return out;
  }
  function multiply(a, b) {
    var out = new Float32Array(16);
    for (var c=0;c<4;c++) for (var r=0;r<4;r++) {
      out[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    }
    return out;
  }

  function makeGeometry(r, rec) {
    var raw = Array.isArray(r.sitePoints) ? r.sitePoints : [];
    var planStudio=window.TERRAVEX_ENGINEERING_STUDIO,canonicalModel=null;
    try{canonicalModel=planStudio&&typeof planStudio.getUnifiedProjectModel==='function'?planStudio.getUnifiedProjectModel(r,rec):null;}catch(modelError){throw new Error('The unified parametric model could not be built: '+String(modelError&&modelError.message||modelError));}
    if(canonicalModel&&!canonicalModel.valid)throw new Error('The unified parametric model is invalid: '+(canonicalModel.errors||[]).join(' '));
    var footprintBuild;
    if(canonicalModel&&canonicalModel.geometry){
      var cg=canonicalModel.geometry,fg=cg.footprintGeometry||{};
      footprintBuild={ok:true,siteBoundaryPoints:cg.siteBoundary,footprintPoints:cg.buildingFootprint,coverageTarget:fg.coverageTarget??r.coverage,coverageActual:fg.coverageActual??r.coverage,footprintArea:cg.footprintAreaM2??0,targetFootprintArea:fg.targetAreaM2??cg.footprintAreaM2??0,insetDistanceM:fg.insetDistanceM??0,areaRelativeError:fg.areaRelativeError??0,method:fg.method||'UNIFIED SECTION 01 PARAMETRIC MODEL'};
    }else footprintBuild=buildFootprintGeometry(raw,r.coverage);
    var points=raw.map(function(p){return [Number(p[0]),Number(p[1])];});
    var plot=footprintBuild.siteBoundaryPoints.map(function(p){return p.slice();});
    var footprint=footprintBuild.footprintPoints.map(function(p){return p.slice();});
    var coverage=footprintBuild.coverageTarget;
    var xs=plot.map(function(p){return p[0];}),ys=plot.map(function(p){return p[1];});
    var minX=Math.min.apply(null,xs),maxX=Math.max.apply(null,xs),minY=Math.min.apply(null,ys),maxY=Math.max.apply(null,ys);
    var cx=0,cy=0,sx=Math.max(maxX-minX,1),sy=Math.max(maxY-minY,1);
    var planLayout=null;try{planLayout=canonicalModel&&canonicalModel.valid?canonicalModel.layout:(planStudio&&typeof planStudio.getPlanLayout==='function'?planStudio.getPlanLayout(r):null);}catch(_){planLayout=null;}
    var h=Math.max(1, finite(r.height, finite(r.floors, 8)*finite(r.floorHeight, 3.3)));
    var floors=Math.max(1, Math.round(finite(r.floors, 8)));
    var floorH=h/floors;
    var canonicalGeometryLink=null;
    if(canonicalModel){
      var canonicalFoot=canonicalModel.geometry&&canonicalModel.geometry.buildingFootprint||[],canonicalSite=canonicalModel.geometry&&canonicalModel.geometry.siteBoundary||[];
      var maxFootprintDelta=0,maxSiteDelta=0,vertexMatch=Array.isArray(canonicalFoot)&&canonicalFoot.length===footprint.length&&Array.isArray(canonicalSite)&&canonicalSite.length===plot.length;
      if(vertexMatch){for(var cfi=0;cfi<footprint.length;cfi++){var cfp=canonicalFoot[cfi];if(!Array.isArray(cfp)||cfp.length<2){vertexMatch=false;break;}maxFootprintDelta=Math.max(maxFootprintDelta,Math.hypot(Number(cfp[0])-footprint[cfi][0],Number(cfp[1])-footprint[cfi][1]));}for(var csi=0;csi<plot.length;csi++){var csp=canonicalSite[csi];if(!Array.isArray(csp)||csp.length<2){vertexMatch=false;break;}maxSiteDelta=Math.max(maxSiteDelta,Math.hypot(Number(csp[0])-plot[csi][0],Number(csp[1])-plot[csi][1]));}}
      var canonicalFloorHeight=Number(canonicalModel.project&&canonicalModel.project.floorHeightM),canonicalTotalHeight=Number(canonicalModel.project&&canonicalModel.project.totalHeightM),canonicalStoreys=Number(canonicalModel.project&&canonicalModel.project.storeys);
      var verticalMatch=Number.isFinite(canonicalFloorHeight)&&Number.isFinite(canonicalTotalHeight)&&canonicalStoreys===floors&&Math.abs(canonicalFloorHeight-floorH)<=Math.max(.001,Math.abs(floorH)*.0001)&&Math.abs(canonicalTotalHeight-h)<=Math.max(.001,Math.abs(h)*.0001);
      var coordinateMatch=vertexMatch&&maxFootprintDelta<=1e-7&&maxSiteDelta<=1e-7;
      canonicalGeometryLink={status:coordinateMatch&&verticalMatch?'PASS':'FAILED',canonicalModelRevision:canonicalModel.revision,footprintVertexCount:footprint.length,siteVertexCount:plot.length,maxFootprintCoordinateDeltaM:Number(maxFootprintDelta.toFixed(9)),maxSiteCoordinateDeltaM:Number(maxSiteDelta.toFixed(9)),canonicalFloorHeightM:Number.isFinite(canonicalFloorHeight)?canonicalFloorHeight:null,rendererFloorHeightM:Number(floorH.toFixed(9)),canonicalTotalHeightM:Number.isFinite(canonicalTotalHeight)?canonicalTotalHeight:null,rendererTotalHeightM:Number(h.toFixed(9)),verticalMatch:verticalMatch,source:'SAME CANONICAL SECTION 01 FOOTPRINT + LAYOUT OBJECT'};
      if(!coordinateMatch||!verticalMatch)throw new Error('Canonical parametric model / Live 3D coordinate or level mismatch. Model revision '+String(canonicalModel.revision||'UNKNOWN')+'.');
    }
    var roomGeometryBundle=null;
    try{var roomCoordinator=window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;if(roomCoordinator&&typeof roomCoordinator.getRoomGeometryBundle==='function'){var roomCandidate=roomCoordinator.getRoomGeometryBundle();if(roomCandidate&&roomCandidate.modelReference===r&&roomCandidate.scheduleFresh===true&&Array.isArray(roomCandidate.floors)&&roomCandidate.floors.length===floors&&Array.isArray(roomCandidate.footprintPoints)&&roomCandidate.footprintPoints.length===footprint.length){var roomFootprintMatches=true;for(var rfp=0;rfp<footprint.length;rfp++){if(!roomCandidate.footprintPoints[rfp]||Math.hypot(Number(roomCandidate.footprintPoints[rfp][0])-footprint[rfp][0],Number(roomCandidate.footprintPoints[rfp][1])-footprint[rfp][1])>1e-4){roomFootprintMatches=false;break;}}if(roomFootprintMatches)roomGeometryBundle=roomCandidate;}}}catch(roomError){roomGeometryBundle=null;}
    // The source catalogue contains 32 building names, 20 staircase names and 20 window names.
    // Most entries are name-only records, so these are explicit schematic archetype generators,
    // not claimed reproductions of undocumented original drawings or construction details.
    var selectedComponents=rec&&Array.isArray(rec.components)?rec.components:(rec?[rec]:[]);
    function pickComponent(group){return selectedComponents.find(function(x){return String(x&&x.group||'').toLowerCase()===group;})||null;}
    function cleanKey(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
    var buildingRec=pickComponent('building'), stairRec=selectedComponents.find(function(x){return String(x&&x.group||'').toLowerCase()==='staircase'||String(x&&x.generatorFamily||'').toLowerCase()==='structural-staircase';})||null;
    // Prefer the explicit Window Design Types choice over the generic architecture "Window Design" category marker.
    var windowRec=selectedComponents.find(function(x){return String(x&&x.group||'').toLowerCase()==='window';})||selectedComponents.find(function(x){return String(x&&x.group||'').toLowerCase()==='architecture'&&/window|skylight|clerestory/i.test(String(x&&x.name||''));})||null;
    var buildingName=buildingRec?buildingRec.name:(rec&&rec.group==='building'?rec.name:'');
    var stairName=stairRec?stairRec.name:(typeof document!=='undefined'?(document.getElementById('tvxMansionStairType')?.value||'Dog-Legged Staircase'):'Dog-Legged Staircase');
    var windowName=windowRec?windowRec.name:(typeof document!=='undefined'?(document.getElementById('tvxWindowType')?.value||'Casement Window'):'Casement Window');
    var buildingKey=cleanKey(buildingName), stairKey=cleanKey(stairName), windowKey=cleanKey(windowName);
    var BUILDING_PROFILES={
      'skyframe tower':'diagrid-tower','ecovista residence':'biophilic-terraces','nova heights':'stepped-tower',
      'skyline villa':'gable-villa','urban horizon':'slab-tower','harmony tower':'twin-tower',
      'nexora smart tower':'smart-tower','greenpulse net zero building':'net-zero',
      'aquashield flood resistant tower':'flood-stilt-tower','moduflex modular residence':'modular-residence',
      'seismoguard earthquake resistant building':'seismic-braced-tower','metrofusion mixed use complex':'mixed-use-podium-tower',
      'datavault center':'data-vault','agrosky tower':'vertical-farm-tower','medicore hospital':'hospital-wings',
      'edusphere campus':'campus-pavilions','urbannest housing':'housing-clusters','logimax industrial hub':'industrial-hub',
      'eldercare residence':'courtyard-residence','terrapark complex':'terrace-complex','timbernova tower':'timber-braced-tower',
      'rebuild adaptive complex':'adaptive-modules','aeromax international airport':'airport-terminal',
      'megamall commercial complex':'mall-atrium','pharmacore industrial facility':'pharma-cleanroom',
      'exposphere convention center':'expo-hall','coldchain storage complex':'cold-chain-warehouse',
      'titansport arena':'sports-arena','grandvista hospitality tower':'hospitality-tower',
      'e motion mobility hub':'mobility-hub','aquapure treatment complex':'water-treatment','civicone government complex':'civic-complex'
    };
    var buildingProfile=BUILDING_PROFILES[buildingKey]||'generic-building';
    // v132: the Section 01 footprint is the governing envelope. Name-based building archetypes
    // are bounding-box concept overlays; they would fill courtyards/notches or mask the selected
    // L/U/H/C/E/F/cross/stepped polygon. Keep them only for the legacy rectangular/square modes.
    var selectedFootprintId=String(r.shape||r.modelGeometry||'rectangle');
    var footprintLibrary=window.TERRAVEX_FOOTPRINT_GEOMETRY_V128||null;
    var footprintFaithfulMode=!!(footprintLibrary&&footprintLibrary.isExtended(selectedFootprintId));
    function matchWindowStyle(k){
      if(k.includes('panoramic'))return 'panoramic'; if(k.includes('floor to ceiling'))return 'floor-to-ceiling';
      if(k.includes('sliding'))return 'sliding'; if(k.includes('tilt and turn'))return 'tilt-turn';
      if(k.includes('casement'))return 'casement'; if(k.includes('bay'))return 'bay'; if(k.includes('bow'))return 'bow';
      if(k.includes('corner'))return 'corner-glass'; if(k.includes('frameless'))return 'frameless';
      if(k.includes('electrochromic'))return 'electrochromic'; if(k.includes('skylight'))return 'skylight';
      if(k.includes('clerestory'))return 'clerestory'; if(k.includes('louver'))return 'louvered';
      if(k.includes('pivot'))return 'pivot'; if(k.includes('folding'))return 'folding';
      if(k.includes('arched'))return 'arched'; if(k.includes('circular')||k.includes('round'))return 'circular';
      if(k.includes('double glazed'))return 'double-glazed'; if(k.includes('acoustic'))return 'acoustic-insulated';
      if(k.includes('solar powered'))return 'solar-smart'; return 'casement';
    }
    function matchStairStyle(k){
      if(k.includes('double helix'))return 'double-helix'; if(k.includes('helical'))return 'helical';
      if(k.includes('spiral'))return 'spiral'; if(k.includes('floating'))return 'floating';
      if(k.includes('cantilever'))return 'cantilever'; if(k.includes('u shaped'))return 'u-shaped'; if(k.includes('dog leg')||k.includes('dogleg'))return 'dog-leg';
      if(k.includes('l shaped'))return 'l-shaped'; if(k.includes('straight flight')||k==='straight')return 'straight';
      if(k.includes('scissor'))return 'scissor'; if(k.includes('mono stringer'))return 'mono-stringer';
      if(k.includes('zigzag'))return 'zigzag'; if(k.includes('curved'))return 'curved';
      if(k.includes('geometric'))return 'geometric'; if(k.includes('open riser'))return 'open-riser';
      if(k.includes('winder'))return 'winder'; if(k.includes('split'))return 'split';
      if(k.includes('suspended'))return 'suspended'; if(k.includes('smart modular'))return 'smart-modular';
      if(k.includes('glass'))return 'glass'; if(k.includes('folded plate'))return 'geometric'; if(k.includes('cable suspended'))return 'suspended'; if(k.includes('space frame'))return 'geometric'; if(k.includes('modular precast'))return 'smart-modular'; if(k.includes('robotic fabricated'))return 'zigzag'; if(k.includes('adaptive kinetic'))return 'smart-modular'; if(k.includes('exoskeleton'))return 'cantilever'; if(k.includes('timber steel hybrid'))return 'mono-stringer'; if(k.includes('seismic isolated')||k.includes('egress optimized'))return 'dog-leg'; if(k.includes('cantilevered spiral'))return 'spiral'; if(k.includes('parametric curved'))return 'curved'; return 'dog-leg';
    }
    var stairType=matchStairStyle(stairKey), windowType=matchWindowStyle(windowKey);
    // v156: classify selected components before facade generation so real door openings
    // and geometry-aware diagnostics can be created in the same authoritative model pass.
    var earlyKindsForGeometry=designKinds(rec),hasDoorComponent=earlyKindsForGeometry.indexOf('door')>=0;
    var signedArea=0;
    for(var i=0;i<footprint.length;i++){var a=footprint[i],b=footprint[(i+1)%footprint.length];signedArea+=a[0]*b[1]-b[0]*a[1];}
    var ccw=signedArea>=0;
    var mesh=[], lines=[], geometryClipBoundary=null, clippedOverlayTriangles=0, clippedOverlayLines=0;
    var facadeOpeningsByEdge=[],facadeFaceColors=[],windowGeometrySchedule=[],doorGeometryAudit={selected:hasDoorComponent,status:hasDoorComponent?'PENDING_GEOMETRY':'NOT_SELECTED',edgeIndex:null,widthM:null,heightM:null};
    function pointInPolygonBoundary(pt,poly){var inside=false;for(var i=0,j=poly.length-1;i<poly.length;j=i++){var a=poly[j],b=poly[i],cross=(b[0]-a[0])*(pt[1]-a[1])-(b[1]-a[1])*(pt[0]-a[0]);if(Math.abs(cross)<1e-7&&pt[0]>=Math.min(a[0],b[0])-1e-7&&pt[0]<=Math.max(a[0],b[0])+1e-7&&pt[1]>=Math.min(a[1],b[1])-1e-7&&pt[1]<=Math.max(a[1],b[1])+1e-7)return true;if(((a[1]>pt[1])!==(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/((b[1]-a[1])||1e-30)+a[0]))inside=!inside;}return inside;}
    function segmentInsidePolygonBoundary(a,b,poly){if(!pointInPolygonBoundary(a,poly)||!pointInPolygonBoundary(b,poly))return false;var dx=b[0]-a[0],dy=b[1]-a[1],rr=dx*dx+dy*dy;if(rr<1e-16)return true;var ts=[0,1],tol=1e-9;for(var i=0;i<poly.length;i++){var c=poly[i],d=poly[(i+1)%poly.length],ex=d[0]-c[0],ey=d[1]-c[1],qx=c[0]-a[0],qy=c[1]-a[1],den=dx*ey-dy*ex;if(Math.abs(den)<1e-10){if(Math.abs(qx*dy-qy*dx)<1e-9){var t0=(qx*dx+qy*dy)/rr,t1=((d[0]-a[0])*dx+(d[1]-a[1])*dy)/rr;if(t0>=-tol&&t0<=1+tol)ts.push(Math.max(0,Math.min(1,t0)));if(t1>=-tol&&t1<=1+tol)ts.push(Math.max(0,Math.min(1,t1)));}continue;}var t=(qx*ey-qy*ex)/den,u=(qx*dy-qy*dx)/den;if(t>=-tol&&t<=1+tol&&u>=-tol&&u<=1+tol)ts.push(Math.max(0,Math.min(1,t)));}ts.sort(function(a,b){return a-b;});for(var k=0;k<ts.length-1;k++){var mid=(ts[k]+ts[k+1])/2;if(ts[k+1]-ts[k]>tol&&!pointInPolygonBoundary([a[0]+dx*mid,a[1]+dy*mid],poly))return false;}return true;}
    function tri(a,b,c,color) {
      if(geometryClipBoundary){var pp=[a,b,c];if(pp.some(function(p){return !pointInPolygonBoundary(p,geometryClipBoundary);})||!segmentInsidePolygonBoundary([a[0],a[1]],[b[0],b[1]],geometryClipBoundary)||!segmentInsidePolygonBoundary([b[0],b[1]],[c[0],c[1]],geometryClipBoundary)||!segmentInsidePolygonBoundary([c[0],c[1]],[a[0],a[1]],geometryClipBoundary)){clippedOverlayTriangles++;return;}}
      [a,b,c].forEach(function(p){mesh.push(p[0],p[1],p[2],color[0],color[1],color[2],color[3]);});
    }
    function triangulate2D(poly) {
      var api=window.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130;
      if(!api||typeof api.triangulate!=='function')return {ok:false,vertices:[],triangles:[],reason:'v130 polygon tessellator is not loaded.'};
      return api.triangulate(poly);
    }
    function fillPolygon2D(poly,z,color,tessellation) {
      var tess=tessellation||triangulate2D(poly);
      if(!tess||!tess.ok)return {ok:false,reason:tess&&tess.reason||'Polygon could not be tessellated.'};
      tess.triangles.forEach(function(ix){
        var a=tess.vertices[ix[0]],b=tess.vertices[ix[1]],c=tess.vertices[ix[2]];
        tri([a[0],a[1],z],[b[0],b[1],z],[c[0],c[1],z],color);
      });
      return {ok:true,triangleCount:tess.triangles.length,area:tess.area,areaError:tess.areaError,method:tess.method};
    }
    function quad(a,b,c,d,color) { tri(a,b,c,color); tri(a,c,d,color); }
    function line(a,b,color) { if(geometryClipBoundary&&!segmentInsidePolygonBoundary([a[0],a[1]],[b[0],b[1]],geometryClipBoundary)){clippedOverlayLines++;return;}[a,b].forEach(function(p){lines.push(p[0],p[1],p[2],color[0],color[1],color[2],color[3]);}); }
    function polyLine(poly,z,color,close) {
      for(var k=0;k<poly.length-(close?0:1);k++) {
        var a=poly[k],b=poly[(k+1)%poly.length]; line([a[0],a[1],z],[b[0],b[1],z],color);
      }
    }
    function addBox(x,y,z,sx,sy,sz,color) {
      var x0=x-sx/2,x1=x+sx/2,y0=y-sy/2,y1=y+sy/2,z0=z-sz/2,z1=z+sz/2;
      var a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y1,z0],d=[x0,y1,z0];
      var A=[x0,y0,z1],B=[x1,y0,z1],C=[x1,y1,z1],D=[x0,y1,z1];
      quad(a,b,c,d,color);quad(A,D,C,B,color);quad(a,A,B,b,color);quad(b,B,C,c,color);quad(c,C,D,d,color);quad(d,D,A,a,color);
      var edgeColor=[color[0]*.68,color[1]*.78,color[2]*.82,Math.min(1,color[3]+.08)];
      [[a,b],[b,c],[c,d],[d,a],[A,B],[B,C],[C,D],[D,A],[a,A],[b,B],[c,C],[d,D]].forEach(function(e){line(e[0],e[1],edgeColor);});
    }
    function addOrientedBox(cx0,cy0,z,sx0,sy0,sz,angle,color) {
      var ux=Math.cos(angle),uy=Math.sin(angle),vx=-uy,vy=ux,pts=[];
      [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){pts.push([cx0+ux*q[0]*sx0/2+vx*q[1]*sy0/2,cy0+uy*q[0]*sx0/2+vy*q[1]*sy0/2]);});
      var bottom=pts.map(function(pt){return [pt[0],pt[1],z-sz/2];}),top=pts.map(function(pt){return [pt[0],pt[1],z+sz/2];});
      quad(bottom[0],bottom[1],bottom[2],bottom[3],color);quad(top[0],top[3],top[2],top[1],color);
      for(var oi=0;oi<4;oi++){var oj=(oi+1)%4;quad(bottom[oi],bottom[oj],top[oj],top[oi],color);line(bottom[oi],top[oi],[.83,.93,.96,.86]);}
      for(var oe=0;oe<4;oe++)line(top[oe],top[(oe+1)%4],[.83,.93,.96,.75]);
    }
    function addCylinder(x,y,zBase,radius,height,color,segments){
      var n=Math.max(8,Math.min(32,segments||16));
      for(var ci=0;ci<n;ci++){var a0=Math.PI*2*ci/n,a1=Math.PI*2*(ci+1)/n;
        var p0=[x+radius*Math.cos(a0),y+radius*Math.sin(a0),zBase],p1=[x+radius*Math.cos(a1),y+radius*Math.sin(a1),zBase];
        var p2=[p1[0],p1[1],zBase+height],p3=[p0[0],p0[1],zBase+height];
        quad(p0,p1,p2,p3,color);tri([x,y,zBase+height],p3,p2,color);line(p3,p2,[.86,.94,.97,.8]);
      }
    }
    function addFacadePoint(edge,t,z,offset){return [edge.a[0]+edge.dx*t+edge.nx*offset,edge.a[1]+edge.dy*t+edge.ny*offset,z];}
    function addFacadeQuad(edge,t0,t1,z0,z1,offset,color){var p0=addFacadePoint(edge,t0,z0,offset),p1=addFacadePoint(edge,t1,z0,offset),p2=addFacadePoint(edge,t1,z1,offset),p3=addFacadePoint(edge,t0,z1,offset);quad(p0,p1,p2,p3,color);return [p0,p1,p2,p3];}
    function addFacadeFrame(edge,t0,t1,z0,z1,offset,color){var p=addFacadeQuad(edge,t0,t1,z0,z1,offset,color);line(p[0],p[1],color);line(p[1],p[2],color);line(p[2],p[3],color);line(p[3],p[0],color);}
    function addFacadeCircle(edge,tc,zc,rt,rz,offset,color){var pts=[],n=18;for(var ii=0;ii<n;ii++){var a=Math.PI*2*ii/n;pts.push(addFacadePoint(edge,tc+Math.cos(a)*rt,zc+Math.sin(a)*rz,offset));}var center=addFacadePoint(edge,tc,zc,offset);for(var jj=0;jj<n;jj++){tri(center,pts[jj],pts[(jj+1)%n],color);line(pts[jj],pts[(jj+1)%n],[.78,.94,.98,.9]);}}
    function addWindowModule(edge,t0,t1,z0,z1,style){
      var width=t1-t0,mid=(t0+t1)/2,frame=[.86,.92,.94,.96],glass=[.23,.75,.91,.72],dark=[.06,.22,.32,.96],off=.045;
      if(style==='panoramic'||style==='floor-to-ceiling'){addFacadeFrame(edge,t0,t1,z0,z1,off,frame);addFacadeQuad(edge,t0+.015,t1-.015,z0+.025,z1-.025,off+.012,glass);if(style==='panoramic'){line(addFacadePoint(edge,mid,z0,off+.02),addFacadePoint(edge,mid,z1,off+.02),frame);}return;}
      if(style==='circular'){addFacadeCircle(edge,mid,(z0+z1)/2,Math.min(width*.42,.028),Math.min((z1-z0)*.46,.55),off,glass);return;}
      if(style==='bay'||style==='bow'){
        var pieces=style==='bay'?3:5;
        for(var bp=0;bp<pieces;bp++){var bt0=t0+width*bp/pieces,bt1=t0+width*(bp+1)/pieces,bulge=(style==='bay'?.20:.32)*Math.sin(Math.PI*(bp+.5)/pieces);addFacadeFrame(edge,bt0,bt1,z0,z1,off+bulge,frame);addFacadeQuad(edge,bt0+.008,bt1-.008,z0+.02,z1-.02,off+bulge+.012,glass);}
        return;
      }
      var tint=(style==='electrochromic'||style==='solar-smart'||style==='double-glazed'||style==='acoustic-insulated')?dark:glass;
      addFacadeFrame(edge,t0,t1,z0,z1,off,frame);addFacadeQuad(edge,t0+.012,t1-.012,z0+.02,z1-.02,off+.012,tint);
      if(style==='sliding'){line(addFacadePoint(edge,mid,z0,off+.025),addFacadePoint(edge,mid,z1,off+.025),frame);line(addFacadePoint(edge,t0,z0+.07,off+.025),addFacadePoint(edge,t1,z0+.07,off+.025),frame);line(addFacadePoint(edge,t0,z1-.07,off+.025),addFacadePoint(edge,t1,z1-.07,off+.025),frame);}
      else if(style==='casement'||style==='tilt-turn'){line(addFacadePoint(edge,mid,z0,off+.025),addFacadePoint(edge,mid,z1,off+.025),frame);line(addFacadePoint(edge,t0+.02,z0+.02,off+.03),addFacadePoint(edge,mid,z1-.02,off+.03),[.65,.88,.95,.9]);if(style==='tilt-turn')line(addFacadePoint(edge,t1-.02,z0+.02,off+.03),addFacadePoint(edge,mid,z1-.02,off+.03),[.65,.88,.95,.9]);}
      else if(style==='frameless'){addFacadeQuad(edge,t0+.018,t1-.018,z0+.025,z1-.025,off+.02,[.35,.82,.95,.34]);}
      else if(style==='corner-glass'){line(addFacadePoint(edge,t0,z0,off),addFacadePoint(edge,t0,z1,off),[.8,.95,1,.95]);line(addFacadePoint(edge,t0+.04,z0,off),addFacadePoint(edge,t0+.04,z1,off),[.8,.95,1,.95]);}
      else if(style==='electrochromic'){line(addFacadePoint(edge,mid,z0,off+.025),addFacadePoint(edge,mid,z1,off+.025),[.35,.88,1,1]);line(addFacadePoint(edge,t0,z0+(z1-z0)*.5,off+.025),addFacadePoint(edge,t1,z0+(z1-z0)*.5,off+.025),[.35,.88,1,.9]);}
      else if(style==='louvered'){for(var lv=1;lv<=5;lv++){var lz=z0+(z1-z0)*lv/6;var pA=addFacadePoint(edge,t0+.02,lz,off+.08),pB=addFacadePoint(edge,t1-.02,lz+.025,off+.08);line(pA,pB,[.76,.85,.89,1]);}}
      else if(style==='pivot'){line(addFacadePoint(edge,mid,z0,off+.03),addFacadePoint(edge,mid,z1,off+.03),frame);line(addFacadePoint(edge,t0+.02,z0+.02,off+.04),addFacadePoint(edge,t1-.02,z1-.02,off+.04),[.94,.76,.48,1]);}
      else if(style==='folding'){for(var fp=1;fp<4;fp++){var ft=t0+width*fp/4;line(addFacadePoint(edge,ft,z0,off+.03),addFacadePoint(edge,ft,z1,off+.03),frame);line(addFacadePoint(edge,ft-width/4,z0,off+.04),addFacadePoint(edge,ft,z1,off+.04),[.7,.89,.95,.92]);}}
      else if(style==='arched'){var arch=[];for(var ai=0;ai<=12;ai++){var aa=Math.PI*ai/12;arch.push(addFacadePoint(edge,mid+Math.cos(aa)*width*.48,z1-(z1-z0)*.22+Math.sin(aa)*(z1-z0)*.22,off+.035));}for(var aj=0;aj<arch.length-1;aj++)line(arch[aj],arch[aj+1],frame);}
      else if(style==='double-glazed'){addFacadeQuad(edge,t0+.02,t1-.02,z0+.035,z1-.035,off+.09,[.23,.72,.88,.42]);line(addFacadePoint(edge,t0,z0+.05,off+.11),addFacadePoint(edge,t1,z0+.05,off+.11),[.83,.93,.96,1]);}
      else if(style==='acoustic-insulated'){addFacadeQuad(edge,t0+.02,t1-.02,z0+.035,z1-.035,off+.09,[.23,.72,.88,.42]);addFacadeFrame(edge,t0+.055,t1-.055,z0+.065,z1-.065,off+.14,[.72,.85,.91,.96]);var sealZ=z0+(z1-z0)*.22;line(addFacadePoint(edge,t0+.03,sealZ,off+.16),addFacadePoint(edge,t1-.03,sealZ,off+.16),[.93,.75,.42,.98]);line(addFacadePoint(edge,t0+.03,z1-(z1-z0)*.22,off+.16),addFacadePoint(edge,t1-.03,z1-(z1-z0)*.22,off+.16),[.93,.75,.42,.98]);}
      else if(style==='solar-smart'){for(var sxg=1;sxg<4;sxg++){var st=t0+width*sxg/4;line(addFacadePoint(edge,st,z0,off+.03),addFacadePoint(edge,st,z1,off+.03),[.46,.75,.89,.85]);}for(var szg=1;szg<3;szg++){var zz=z0+(z1-z0)*szg/3;line(addFacadePoint(edge,t0,zz,off+.03),addFacadePoint(edge,t1,zz,off+.03),[.46,.75,.89,.85]);}}
    }
    function addStraightFlight(x,y,length,width,angle,zBase,rise,count,style,accent){
      var n=Math.max(6,Math.min(24,count||14)),stepLen=length/n,ris=rise/n;
      for(var si=0;si<n;si++){var d=(si+.5)*stepLen,px=x+Math.cos(angle)*(d-length/2),py=y+Math.sin(angle)*(d-length/2),thick=.095,zc=zBase+(si+1)*ris-thick/2,visibleLen=style==='open-riser'?stepLen*.72:stepLen*.94;addOrientedBox(px,py,zc,visibleLen,width,thick,angle,accent||[.91,.65,.31,.98]);}
      var ex=x+Math.cos(angle)*length/2,ey=y+Math.sin(angle)*length/2,sx0=x-Math.cos(angle)*length/2,sy0=y-Math.sin(angle)*length/2;
      var pxn=-Math.sin(angle),pyn=Math.cos(angle);if(style==='mono-stringer'){line([sx0,sy0,zBase-.08],[ex,ey,zBase+rise-.08],[.92,.73,.43,1]);}else if(style==='zigzag'){var zz=[];for(var zi=0;zi<=n;zi++){var d2=zi*stepLen,zzh=zBase+zi*ris-.12;zz.push([sx0+Math.cos(angle)*d2+pxn*width*.18,sy0+Math.sin(angle)*d2+pyn*width*.18,zzh]);}for(var zj=0;zj<zz.length-1;zj++)line(zz[zj],zz[zj+1],[.98,.72,.39,1]);}
      if(style!=='floating'&&style!=='cantilever'){line([sx0+pxn*width*.48,sy0+pyn*width*.48,zBase],[ex+pxn*width*.48,ey+pyn*width*.48,zBase+rise],[.79,.88,.91,.9]);}
      return {start:[sx0,sy0,zBase],end:[ex,ey,zBase+rise],width:width,length:length,angle:angle};
    }
    function addSpiralFlight(x,y,innerR,outerR,startAngle,turns,zBase,rise,steps,color){
      var n=Math.max(12,Math.min(28,steps||20));for(var si=0;si<n;si++){var a0=startAngle+turns*2*Math.PI*si/n,a1=startAngle+turns*2*Math.PI*(si+1)/n,z=zBase+(si+1)*rise/n,th=.09;
        function polar(r,a,zz){return [x+r*Math.cos(a),y+r*Math.sin(a),zz];}
        var p0=polar(outerR,a0,z),p1=polar(outerR,a1,z),p2=polar(innerR,a1,z),p3=polar(innerR,a0,z),q0=polar(outerR,a0,z-th),q1=polar(outerR,a1,z-th),q2=polar(innerR,a1,z-th),q3=polar(innerR,a0,z-th);
        quad(p0,p1,p2,p3,color);quad(q0,q3,q2,q1,color);quad(p0,q0,q1,p1,color);quad(p2,q2,q3,p3,color);line(p0,p1,[.86,.93,.96,.85]);
      }
    }
    function addStairGeometry(type,zBase,rise,spanX,spanY,originX,originY){
      var stairMeshStart=mesh.length,stairLineStart=lines.length,shiftX=finite(originX,0),shiftY=finite(originY,0);
      var width=clamp(Math.min(spanX*.22,spanY*.22),1.05,2.15),run=clamp(Math.min(spanY*.42,spanX*.42),2.6,4.8),n=Math.max(10,Math.min(22,Math.round(rise/.17))),accent=[.96,.67,.34,.99],centerX=0,centerY=0;
      function flight(x,y,len,w,ang,zb,rr,sty){return addStraightFlight(x,y,len,w,ang,zb,rr,n/2,sty||type,accent);}
      if(type==='straight'||type==='open-riser'||type==='mono-stringer'||type==='zigzag'||type==='suspended'||type==='smart-modular'){
        var f=addStraightFlight(0,0,run,width,Math.PI/2,zBase,rise,n,type,accent);
        if(type==='suspended'){for(var i=1;i<n;i+=3){var yy=-run/2+run*i/n,zz=zBase+rise*i/n;line([-.25,yy,zBase+rise],[ -.25,yy,zz],[.72,.84,.9,.9]);line([.25,yy,zBase+rise],[.25,yy,zz],[.72,.84,.9,.9]);}}
        if(type==='smart-modular'){for(var i=0;i<n;i+=2)addBox(-width*.62,-run/2+run*(i+.5)/n,zBase+rise*(i+1)/n-.12,.16,.18,.24,[.34,.72,.83,.98]);}
        if(type==='mono-stringer')line([0,-run/2,zBase-.16],[0,run/2,zBase+rise-.16],[.98,.72,.39,1]);
      }else if(type==='floating'||type==='cantilever'){
        var n2=n;for(var i=0;i<n2;i++){var yy=-run/2+run*(i+.5)/n2,zz=zBase+(i+1)*rise/n2-.07,proj=width*.88;addOrientedBox(-proj*.42,yy,zz,proj,.42,.13,0,accent);if(type==='cantilever')addBox(-proj*.88,yy,zz-.03,.18,.20,.20,[.67,.77,.82,.98]);}
        line([-proj*.92,-run/2,zBase],[ -proj*.92,run/2,zBase],[.72,.84,.9,.9]);
      }else if(type==='l-shaped'){
        addStraightFlight(-run*.27,-run*.23,run*.56,width*.78,Math.PI/2,zBase,rise*.52,Math.ceil(n/2),type,accent);
        addOrientedBox(0,run*.12,zBase+rise*.52-.08,width*1.48,width*.82,.16,0,[.56,.72,.78,.98]);
        addStraightFlight(run*.26,run*.34,run*.56,width*.78,0,zBase+rise*.52,rise*.48,Math.ceil(n/2),type,accent);
      }else if(type==='winder'){
        addStraightFlight(-run*.29,-run*.25,run*.49,width*.74,Math.PI/2,zBase,rise*.43,Math.ceil(n/2),type,accent);
        var wcx=0,wcy=run*.12,win=Math.max(.10,width*.08),wout=width*.82;
        for(var wi=0;wi<4;wi++){var wa0=-Math.PI*.62+wi*Math.PI*.31,wa1=wa0+Math.PI*.31,wz=zBase+rise*.43+(wi+1)*rise*.105;
          var w0=[wcx+win*Math.cos(wa0),wcy+win*Math.sin(wa0),wz],w1=[wcx+wout*Math.cos(wa0),wcy+wout*Math.sin(wa0),wz],w2=[wcx+wout*Math.cos(wa1),wcy+wout*Math.sin(wa1),wz],w3=[wcx+win*Math.cos(wa1),wcy+win*Math.sin(wa1),wz];
          quad(w0,w1,w2,w3,[.91,.61,.30,.99]);line(w0,w1,[.98,.82,.58,1]);line(w1,w2,[.98,.82,.58,1]);line(w2,w3,[.98,.82,.58,1]);
        }
        addStraightFlight(run*.29,run*.33,run*.46,width*.74,0,zBase+rise*.85,rise*.15,Math.ceil(n/2),type,accent);
      }else if(type==='geometric'){
        addStraightFlight(-run*.31,-run*.27,run*.45,width*.72,Math.PI/2,zBase,rise*.38,Math.ceil(n/2),type,accent);
        addOrientedBox(-width*.10,run*.02,zBase+rise*.39,width*1.05,width*.80,.17,Math.PI/4,[.52,.75,.83,.99]);
        for(var gi=0;gi<3;gi++){var ga=(gi-1)*Math.PI/4,gx=width*.27+Math.cos(ga)*width*.18,gy=run*.18+Math.sin(ga)*width*.18;addOrientedBox(gx,gy,zBase+rise*(.44+gi*.08),width*.50,width*.31,.11,ga,[.88,.59,.32,.99]);}
        addStraightFlight(run*.30,run*.34,run*.47,width*.72,Math.PI/4,zBase+rise*.62,rise*.38,Math.ceil(n/2),type,[.41,.77,.88,.99]);
      }else if(type==='spiral'||type==='helical'||type==='double-helix'||type==='curved'){
        var turns=type==='curved'?.55:(type==='helical'?1.15:1.45),outer=Math.min(width*.95,1.55),inner=Math.max(.18,outer*.18);
        addSpiralFlight(0,0,inner,outer,0,turns,zBase,rise,n,accent);addCylinder(0,0,zBase,inner*.72,rise+.15,[.65,.72,.77,.98],12);
        if(type==='double-helix')addSpiralFlight(0,0,inner*.95,outer*.95,Math.PI,turns,zBase,rise,n,[.35,.78,.88,.98]);
        if(type==='helical'||type==='curved'||type==='double-helix'){for(var rail=0;rail<2;rail++){var rr=rail?inner:outer,pts=[];for(var i=0;i<=32;i++){var aa=turns*2*Math.PI*i/32;pts.push([rr*Math.cos(aa),rr*Math.sin(aa),zBase+rise*i/32+.95]);}for(var j=0;j<pts.length-1;j++)line(pts[j],pts[j+1],[.82,.91,.94,.96]);}}
      }else if(type==='u-shaped'){
        var ufw=width*.74,ur=run*.72;
        addStraightFlight(-ufw*.67,-ur*.22,ur,ufw,Math.PI/2,zBase,rise*.48,Math.ceil(n/2),type,accent);
        addOrientedBox(0,ur*.47,zBase+rise*.48-.08,ufw*2.18,Math.max(1.1,width*.86),.17,0,[.48,.72,.82,.99]);
        addStraightFlight(ufw*.67,-ur*.22,ur,ufw,-Math.PI/2,zBase+rise*.48,rise*.52,Math.ceil(n/2),type,[.35,.75,.87,.99]);
        line([-ufw*1.14,-ur*.68,zBase],[ufw*1.14,-ur*.68,zBase+rise],[.72,.86,.92,.94]);
      }else if(type==='dog-leg'||type==='glass'||type==='scissor'){
        var fw=width*.82,halfRun=run*.52;
        addStraightFlight(-fw*.57,0,halfRun,fw,Math.PI/2,zBase,rise*.5,Math.ceil(n/2),type,accent);
        addStraightFlight(fw*.57,0,halfRun,fw,-Math.PI/2,zBase+rise*.5,rise*.5,Math.ceil(n/2),type,accent);
        addOrientedBox(0,halfRun*.49,zBase+rise*.5-.08,fw*2.22,Math.max(.9,width*.76),.16,0,[.57,.73,.80,.98]);
        if(type==='scissor'){addStraightFlight(-fw*.57,0,halfRun,fw,Math.PI/2,zBase+rise*.08,rise*.5,Math.ceil(n/2),type,[.36,.76,.88,.98]);addStraightFlight(fw*.57,0,halfRun,fw,-Math.PI/2,zBase+rise*.58,rise*.42,Math.ceil(n/2),type,[.36,.76,.88,.98]);}
        if(type==='glass'){for(var side=-1;side<=1;side+=2){line([side*fw*1.05,-halfRun/2,zBase],[side*fw*1.05,halfRun/2,zBase+rise*.5],[.48,.84,.94,.95]);line([side*fw*1.05,halfRun/2,zBase+rise*.5],[side*fw*1.05,-halfRun/2,zBase+rise],[.48,.84,.94,.95]);}}
      }else if(type==='split'){
        addStraightFlight(0,-run*.26,run*.42,width,Math.PI/2,zBase,rise*.48,Math.ceil(n/2),type,accent);
        addOrientedBox(0,run*.02,zBase+rise*.48-.08,width*1.7,width*.65,.16,0,[.57,.73,.80,.98]);
        addStraightFlight(-width*.55,run*.27,run*.42,width*.72,Math.PI/2,zBase+rise*.48,rise*.52,Math.ceil(n/2),type,[.35,.78,.87,.98]);
        addStraightFlight(width*.55,run*.27,run*.42,width*.72,Math.PI/2,zBase+rise*.48,rise*.52,Math.ceil(n/2),type,[.35,.78,.87,.98]);
      }
      if(type==='cantilever'||type==='floating'){line([-width*.95,-run*.52,zBase],[ -width*.95,run*.52,zBase+rise],[.88,.92,.94,.95]);}
      // Every staircase family is authored around a local origin. Translate only the
      // newly emitted vertices, preserving the renderer's single shared geometry buffers.
      if(shiftX||shiftY){
        for(var smi=stairMeshStart;smi+6<mesh.length;smi+=7){mesh[smi]+=shiftX;mesh[smi+1]+=shiftY;}
        for(var sli=stairLineStart;sli+6<lines.length;sli+=7){lines[sli]+=shiftX;lines[sli+1]+=shiftY;}
      }
    }
    function designKinds(design) {
      var entries=design&&Array.isArray(design.components)&&design.components.length?design.components:(design?[design]:[]),kinds=[];
      function add(k){if(k&&kinds.indexOf(k)<0)kinds.push(k);}
      entries.forEach(function(item){
        var family=String(item.generatorFamily||'').toLowerCase(),group=String(item.group||'').toLowerCase();
        var name=String(item.name||'').toLowerCase(),category=String(item.category||'').toLowerCase(),categoryId=String(item.categoryId||'').toLowerCase(),token=group+' '+name+' '+category+' '+family;
        if(group==='building'){add('building');return;}
        // The curated pile library has three different semantics: construction type, load-transfer annotation, and group layout.
        // Do not turn annotation-only / specialist-blocked choices into false physical geometry.
        if(group==='pile-foundation'){
          if(categoryId==='pile-construction-system')add('foundation');
          else if(categoryId==='pile-group-layout'){
            if(item.engineering&&item.engineering.drawingSupport==='SUPPORTED_CONCEPT')add('foundation');
            else add('pile-hold');
          }else add('pile-annotation');
          return;
        }
        if(group==='future-structural'){
          if(family==='structural')add('frame');
          else if(family==='structural-staircase'){add('stair');add('stair-support');}
          else if(['foundation','column','beam','slab','roof'].indexOf(family)>=0)add(family);
          else if(family==='retaining-wall')add('retaining');
        }
        if(group==='architecture'){
          if(/window|skylight|clerestory/.test(token))add('window');
          if(/door|main gate/.test(token))add('door');
          if(/front elevation|exterior wall|facade|façade|building elevation/.test(token))add('facade');
          if(/floor plan|interior wall|living room|bedroom|kitchen|bathroom|dining room|office room/.test(token))add('interior');
          if(/ceiling/.test(token))add('ceiling');
          if(/balcony/.test(token))add('balcony');
          if(/terrace/.test(token)) {add('roof');add('balcony');}
          if(/lighting|hvac|ventilation|cctv|security|fire safety|soundproof|smart home|rainwater/.test(token))add('systems');
          if(/swimming pool/.test(token)) {add('pool');add('site');}
          if(/garden|landscape|parking|driveway|boundary wall/.test(token))add('site');
        if(/boundary wall/.test(token))add('boundary');
        if(/main gate/.test(token))add('gate');
          if(/elevator|lift/.test(token))add('core');
          if(/solar panel/.test(token))add('roof');
          if(/green building/.test(token)) {add('green');add('roof');add('systems');}
          if(!kinds.length||(!/window|skylight|clerestory|door|main gate|front elevation|exterior wall|facade|façade|building elevation|floor plan|interior wall|living room|bedroom|kitchen|bathroom|dining room|office room|ceiling|balcony|terrace|lighting|hvac|ventilation|cctv|security|fire safety|soundproof|smart home|rainwater|swimming pool|garden|landscape|parking|driveway|boundary wall|elevator|lift|solar panel|green building/.test(token)))add('facade');
        }
        if(group==='staircase'||/staircase|stairs/.test(token)){add('stair');}
        if(group==='window'||/window|skylight|clerestory/.test(token)){add('window');}
        if(/foundation|pile|caisson|raft|underpinning/.test(token))add('foundation');
        if(/retaining wall|soil-nailed|gabion|mechanically stabilized earth|diaphragm wall|secant pile wall|contiguous pile wall/.test(token))add('retaining');
        if(/balcony/.test(token))add('balcony');
        if(/living room|bedroom|kitchen|bathroom|dining room|office room|interior wall|floor plan/.test(token))add('interior');
        if(/ceiling/.test(token))add('ceiling');
        if(/door|main gate/.test(token))add('door');
        if(/pool/.test(token))add('pool');
        if(/garden|landscape|parking|driveway|boundary wall/.test(token))add('site');
        if(/elevator|lift/.test(token))add('core');
        if(/hvac|ventilation|cctv|security|lighting|fire safety|soundproof|smart home|rainwater/.test(token))add('systems');
        if(/roof|canopy|dome|gridshell|terrace|solar panel/.test(token))add('roof');
        if(/diagrid|exoskeleton|mega.?frame|tube|outrigger|braced|tensile|cable|space.?frame|truss|grid.?shell/.test(token))add('frame');
        if(/column/.test(token))add('column');
        if(/beam|girder/.test(token))add('beam');
        if(/slab|floor system/.test(token))add('slab');
        if(group==='architecture'&&kinds.indexOf('facade')<0&&kinds.indexOf('window')<0&&kinds.indexOf('door')<0&&kinds.indexOf('interior')<0&&kinds.indexOf('site')<0&&kinds.indexOf('systems')<0&&kinds.indexOf('core')<0&&kinds.indexOf('roof')<0&&kinds.indexOf('balcony')<0&&kinds.indexOf('ceiling')<0&&kinds.indexOf('green')<0)add('facade');
      });
      return kinds;
    }
    var clear=[0.17,0.72,0.86,0.16], plotLine=[0.18,0.73,0.85,0.52], grid=[0.16,0.43,0.56,0.19];
    // Ground plane and site boundary. Ear clipping is required for concave L/T/U/H/E/F/cross footprints.
    var plotTessellation=triangulate2D(plot);
    var plotFillStatus=fillPolygon2D(plot,-.08,clear,plotTessellation);
    polyLine(plot,-.055,plotLine,true);
    var halfX=sx*.55, halfY=sy*.55, gridN=12;
    for(var gi=0;gi<=gridN;gi++){
      var gx=-halfX+2*halfX*gi/gridN, gy=-halfY+2*halfY*gi/gridN;
      lineSegmentsInPolygon(0,gx,plot).forEach(function(seg){line([seg[0][0],seg[0][1],-.10],[seg[1][0],seg[1][1],-.10],grid);});
      lineSegmentsInPolygon(1,gy,plot).forEach(function(seg){line([seg[0][0],seg[0][1],-.10],[seg[1][0],seg[1][1],-.10],grid);});
    }
    // Main architectural massing: perimeter faces and roof.
    var low=footprint.map(function(p){return [p[0],p[1],0];});
    var high=footprint.map(function(p){return [p[0],p[1],h];});
    var footprintTessellation=triangulate2D(footprint);
    var edgeInfo=[],plannedDoorEdgeIndex=-1,plannedDoorWidth=0,plannedDoorHeight=0;
    if(hasDoorComponent&&footprint.length>=3){
      var longestSourceEdge=0;
      for(var pde=1;pde<footprint.length;pde++){
        var pda=footprint[pde],pdb=footprint[(pde+1)%footprint.length],pdx=pdb[0]-pda[0],pdy=pdb[1]-pda[1];
        var pdc=footprint[longestSourceEdge],pdd=footprint[(longestSourceEdge+1)%footprint.length];
        if(Math.hypot(pdx,pdy)>Math.hypot(pdd[0]-pdc[0],pdd[1]-pdc[1]))longestSourceEdge=pde;
      }
      var doorSourceA=footprint[longestSourceEdge],doorSourceB=footprint[(longestSourceEdge+1)%footprint.length],doorSourceLength=Math.hypot(doorSourceB[0]-doorSourceA[0],doorSourceB[1]-doorSourceA[1]);
      plannedDoorWidth=Math.min(1.15,Math.max(.70,doorSourceLength*.16));
      plannedDoorHeight=Math.min(2.10,Math.max(.65,floorH*.72),Math.max(0,floorH-.12));
      if(doorSourceLength>.05&&plannedDoorWidth<doorSourceLength*.92&&plannedDoorHeight>.5)plannedDoorEdgeIndex=longestSourceEdge;
    }
    for(var e=0;e<footprint.length;e++){
      var j=(e+1)%footprint.length, a=footprint[e], b=footprint[j];
      var faceColor=e%2?[0.12,0.42,0.58,0.88]:[0.10,0.54,0.68,0.90];
      facadeOpeningsByEdge[e]=[];facadeFaceColors[e]=faceColor;
      // Facade panels are generated after openings are known, so selected windows and
      // doors are actual voids in the concept wall mesh rather than glass drawn over a solid wall.
      var dx=b[0]-a[0], dy=b[1]-a[1], len=Math.sqrt(dx*dx+dy*dy)||1;
      var nx=(ccw?dy:-dy)/len, ny=(ccw?-dx:dx)/len;
      edgeInfo.push({a:a,b:b,dx:dx,dy:dy,len:len,nx:nx,ny:ny,angle:Math.atan2(dy,dx)});
      var panes=windowType==='panoramic'||windowType==='floor-to-ceiling'?1:Math.max(1,Math.min(7,Math.floor(len/3.1)));
      var rows=Math.min(floors,32), rowStep=h/rows;
      for(var row=0;row<rows;row++){
        var z0=row*rowStep+rowStep*.18, z1=row*rowStep+rowStep*.82;
        if(windowType==='clerestory'&&row!==rows-1){continue;}
        if(windowType==='skylight'){continue;}
        for(var pane=0;pane<panes;pane++){
          var t0=(pane+.10)/panes, t1=(pane+.90)/panes;
          // Keep the selected entrance aperture exclusive: no first-storey window frame/glass
          // is generated where the main door is scheduled to occupy the facade.
          if(e===plannedDoorEdgeIndex&&row===0&&plannedDoorEdgeIndex>=0){var plannedT0=.5-plannedDoorWidth/(2*len),plannedT1=.5+plannedDoorWidth/(2*len);if(t0<plannedT1-1e-8&&t1>plannedT0+1e-8)continue;}
          if(windowType==='corner-glass'&&pane>0)continue;
          if(windowType==='clerestory'){z0=row*rowStep+rowStep*.70;z1=row*rowStep+rowStep*.94;}
          if(windowType==='floor-to-ceiling'){z0=row*rowStep+rowStep*.035;z1=row*rowStep+rowStep*.965;}
          if(windowType==='panoramic'){z0=row*rowStep+rowStep*.12;z1=row*rowStep+rowStep*.88;}
          facadeOpeningsByEdge[e].push({t0:t0,t1:t1,z0:z0,z1:z1,kind:'window',style:windowType});
          windowGeometrySchedule.push({edgeIndex:e,widthM:(t1-t0)*len,heightM:z1-z0,sillM:z0,headM:z1,style:windowType});
          addWindowModule(edgeInfo[e],t0,t1,z0,z1,windowType);
        }
        var zBand=(row+1)*rowStep;
        line([a[0]+nx*.02,a[1]+ny*.02,zBand],[b[0]+nx*.02,b[1]+ny*.02,zBand],[0.52,0.88,0.94,0.52]);
      }
      // Structural corner and slender facade edge lines.
      line(low[e],high[e],[0.62,0.94,0.98,0.88]);
      line(high[e],high[j],[0.67,0.96,1.0,0.92]);
    }
    // v156: split each facade into wall panels around verified door/window apertures.
    // Cell boundaries are derived from the same normalized edge parameters as the frames.
    if(hasDoorComponent&&edgeInfo.length){
      if(plannedDoorEdgeIndex>=0){
        var doorEdge=edgeInfo[plannedDoorEdgeIndex],doorT0=.5-plannedDoorWidth/(2*doorEdge.len),doorT1=.5+plannedDoorWidth/(2*doorEdge.len);
        facadeOpeningsByEdge[plannedDoorEdgeIndex].push({t0:doorT0,t1:doorT1,z0:0,z1:plannedDoorHeight,kind:'door',style:'single-leaf'});
        doorGeometryAudit={selected:true,status:'APPLIED · SEGMENTED WALL OPENING + EXCLUSIVE DOOR LEAF',edgeIndex:plannedDoorEdgeIndex,widthM:plannedDoorWidth,heightM:plannedDoorHeight,overlappingGroundFloorWindowPanelsRemoved:true};
      }else doorGeometryAudit={selected:true,status:'OMITTED · INSUFFICIENT FACADE LENGTH / STOREY HEIGHT',edgeIndex:null,widthM:plannedDoorWidth,heightM:plannedDoorHeight};
    }
    function uniqueCuts(values){values.sort(function(a,b){return a-b;});var out=[];values.forEach(function(v){if(!out.length||Math.abs(v-out[out.length-1])>1e-7)out.push(v);});return out;}
    function drawFacadeWall(edge,openings,color){
      var tc=[0,1],zc=[0,h];(openings||[]).forEach(function(o){tc.push(clamp(o.t0,0,1),clamp(o.t1,0,1));zc.push(clamp(o.z0,0,h),clamp(o.z1,0,h));});
      tc=uniqueCuts(tc);zc=uniqueCuts(zc);
      for(var ti=0;ti<tc.length-1;ti++)for(var zi=0;zi<zc.length-1;zi++){
        var t0=tc[ti],t1=tc[ti+1],z0=zc[zi],z1=zc[zi+1];if(t1-t0<1e-8||z1-z0<1e-8)continue;
        var tm=(t0+t1)/2,zm=(z0+z1)/2,insideOpening=(openings||[]).some(function(o){return tm>o.t0+1e-8&&tm<o.t1-1e-8&&zm>o.z0+1e-8&&zm<o.z1-1e-8;});
        if(insideOpening)continue;
        quad(addFacadePoint(edge,t0,z0,0),addFacadePoint(edge,t1,z0,0),addFacadePoint(edge,t1,z1,0),addFacadePoint(edge,t0,z1,0),color);
      }
    }
    edgeInfo.forEach(function(edge,index){drawFacadeWall(edge,facadeOpeningsByEdge[index],facadeFaceColors[index]);});
    if(doorGeometryAudit.status.indexOf('APPLIED')===0){
      var de=edgeInfo[doorGeometryAudit.edgeIndex],dt0=.5-doorGeometryAudit.widthM/(2*de.len),dt1=.5+doorGeometryAudit.widthM/(2*de.len),dh=doorGeometryAudit.heightM;
      addFacadeFrame(de,dt0,dt1,.015,dh,.055,[.94,.82,.59,.98]);
      addFacadeQuad(de,dt0+.025,dt1-.025,.045,Math.max(.10,dh-.035),.067,[.28,.43,.54,.94]);
      line(addFacadePoint(de,dt1-.095,dh*.48,.085),addFacadePoint(de,dt1-.045,dh*.48,.085),[1,.78,.39,1]);
      line(addFacadePoint(de,dt0,0,.055),addFacadePoint(de,dt1,0,.055),[.94,.82,.59,.98]);
    }
    // Roof plane and perimeter trim. Never use a triangle fan for concave outlines.
    var roofFillStatus=fillPolygon2D(footprint,h,[0.22,0.68,0.80,0.90],footprintTessellation);
    polyLine(footprint,h,[0.53,0.91,0.96,0.75],true);
    // Corner datum ticks / vertical elevation reference.
    var ref=footprint[0];
    line([ref[0],ref[1],0],[ref[0],ref[1],h],[0.97,0.76,0.42,0.95]);
    line([ref[0]-.35,ref[1],h],[ref[0]+.35,ref[1],h],[0.97,0.76,0.42,0.95]);
    // The old entry podium used the arithmetic mean of footprint vertices. That
    // point can lie outside a concave L/U/E/F boundary (for example, in a U-notch).
    // The podium is now placed only after an interior triangle has been validated.

    // 32 name-based building concepts receive distinct, bounded schematic massing signatures.
    // Their catalogue source records are name-only; exact source drawings/dimensions are not supplied.
    var profileColor=[.22,.62,.76,.94],accentColor=[.92,.68,.36,.98],greenColor=[.24,.62,.43,.96];
    var coreW=Math.max(2,sx*.34),coreD=Math.max(2,sy*.34),towerW=Math.max(2,sx*.28),towerD=Math.max(2,sy*.28);
    function addGableRoof(x0,y0,x1,y1,z,color){var mx=(x0+x1)/2,ridge=z+Math.min(2.2,sy*.12);tri([x0,y0,z],[x1,y0,z],[mx,y0,ridge],color);tri([x1,y1,z],[x0,y1,z],[mx,y1,ridge],color);quad([x0,y0,z],[x0,y1,z],[mx,y1,ridge],[mx,y0,ridge],color);quad([x1,y0,z],[x1,y1,z],[mx,y1,ridge],[mx,y0,ridge],color);line([mx,y0,ridge],[mx,y1,ridge],[.91,.86,.69,.98]);}
    function addProfileBrace(z0,z1,xOffset){var levels=4;for(var bi=0;bi<levels;bi++){var za=z0+(z1-z0)*bi/levels,zb=z0+(z1-z0)*(bi+1)/levels;line([-sx*.42+xOffset,-sy*.42,za],[sx*.42-xOffset,sy*.42,zb],accentColor);line([sx*.42-xOffset,-sy*.42,za],[-sx*.42+xOffset,sy*.42,zb],accentColor);}}
    function addRoofRing(z,radius,color){var pts=[];for(var ri=0;ri<=32;ri++){var aa=Math.PI*2*ri/32;pts.push([radius*Math.cos(aa),radius*Math.sin(aa),z]);}for(var ri=0;ri<pts.length-1;ri++)line(pts[ri],pts[ri+1],color);}
    function addBuildingProfile(profile){
      switch(profile){
        case 'diagrid-tower': addProfileBrace(h*.08,h*.98,0);addBox(0,0,h*.98,coreW*.42,coreD*.42,.32,accentColor);break;
        case 'biophilic-terraces': for(var zf=1;zf<floors;zf+=2){var zz=zf*floorH;addOrientedBox(0,0,zz,sx*.88,sy*.88,.16,0,greenColor);for(var gq=-1;gq<=1;gq++)addBox(gq*sx*.24,sy*.44,zz+.20,sx*.12,.28,.38,greenColor);}break;
        case 'stepped-tower': for(var stp=1;stp<=3;stp++){var sc=1-stp*.13,zz=h*(.46+stp*.13);addOrientedBox(0,0,zz,sx*.82*sc,sy*.82*sc,h*.13,0,profileColor);}break;
        case 'gable-villa': addGableRoof(-sx*.43,-sy*.43,sx*.43,sy*.43,h,[.60,.43,.30,.96]);addBox(0,0,h*.16,sx*.70,sy*.62,.24,accentColor);break;
        case 'slab-tower': for(var wx=-1;wx<=1;wx++)addOrientedBox(wx*sx*.20,0,h*.52,sx*.22,sy*.78,h*.88,0,[.18,.53+wx*.05,.70,.90]);break;
        case 'twin-tower': addBox(-sx*.20,0,h*.55,towerW*.82,towerD*.82,h*.9,profileColor);addBox(sx*.20,0,h*.55,towerW*.82,towerD*.82,h*.9,[.16,.48,.68,.94]);addOrientedBox(0,0,h*.72,sx*.48,sy*.13,.42,0,accentColor);break;
        case 'smart-tower': addBox(0,0,h*.98,sx*.38,sy*.38,.42,[.20,.78,.84,.95]);addCylinder(0,0,h*.99,.18,Math.max(.8,h*.07),accentColor,10);for(var st=1;st<6;st++)line([-sx*.44,-sy*.44,h*st/6],[sx*.44,sy*.44,h*st/6],[.42,.86,.92,.72]);break;
        case 'net-zero': for(var nf=1;nf<floors;nf+=2){addOrientedBox(0,0,nf*floorH,sx*.94,sy*.94,.13,0,greenColor);}for(var px=-1;px<=1;px++)for(var py=-1;py<=1;py++)addOrientedBox(px*sx*.19,py*sy*.19,h+.16,sx*.15,sy*.13,.10,0,[.18,.34,.49,.98]);break;
        case 'flood-stilt-tower': for(var ix=-1;ix<=1;ix++)for(var iy=-1;iy<=1;iy++)addBox(ix*sx*.28,iy*sy*.28,-1.45,.28,.28,2.8,[.62,.70,.76,.98]);addOrientedBox(0,0,.08,sx*.92,sy*.92,.25,0,accentColor);break;
        case 'modular-residence': for(var mx=-1;mx<=1;mx++)for(var my=-1;my<=1;my++)for(var mz=0;mz<Math.min(floors,8);mz++)addOrientedBox(mx*sx*.23,my*sy*.23,(mz+.5)*floorH,sx*.19,sy*.19,floorH*.76,0,((mx+my+mz)%2===0)?profileColor:greenColor);break;
        case 'seismic-braced-tower': addProfileBrace(0,h,0);for(var belt=2;belt<floors;belt+=4)addBox(0,0,belt*floorH,sx*.94,sy*.94,.22,accentColor);break;
        case 'mixed-use-podium-tower': addBox(0,0,floorH*1.15,sx*.96,sy*.96,floorH*2.1,[.50,.57,.62,.95]);addBox(0,0,h*.58,towerW,towerD,h*.78,profileColor);break;
        case 'data-vault': addBox(0,0,floorH*.58,sx*.88,sy*.88,floorH*1.12,[.34,.43,.51,.98]);for(var dv=0;dv<4;dv++)addBox((dv-1.5)*sx*.18,0,h+.18,sx*.10,sy*.16,.48,accentColor);break;
        case 'vertical-farm-tower': for(var af=1;af<=floors;af++){addOrientedBox(0,0,af*floorH,sx*.91,sy*.91,.12,0,greenColor);for(var ax=-1;ax<=1;ax++)addBox(ax*sx*.30,sy*.42,af*floorH+.20,.28,.35,.35,greenColor);}break;
        case 'hospital-wings': addBox(-sx*.23,0,h*.50,sx*.42,sy*.82,h*.92,profileColor);addBox(sx*.23,0,h*.50,sx*.42,sy*.82,h*.92,[.17,.56,.72,.94]);addBox(0,0,h*.47,sx*.22,sy*.94,h*.88,accentColor);break;
        case 'campus-pavilions': for(var cp=-1;cp<=1;cp++){addBox(cp*sx*.27,0,h*.24,sx*.22,sy*.68,h*.42,[.22,.57+cp*.04,.68,.94]);}addOrientedBox(0,0,h*.52,sx*.56,sy*.10,.18,0,accentColor);break;
        case 'housing-clusters': for(var hc=-1;hc<=1;hc++){addBox(hc*sx*.25,0,h*.34,sx*.20,sy*.74,h*.65,hc===0?greenColor:profileColor);}break;
        case 'industrial-hub': addOrientedBox(0,0,h*.20,sx*.92,sy*.94,h*.38,0,[.46,.55,.61,.98]);addGableRoof(-sx*.46,-sy*.46,sx*.46,sy*.46,h*.40,[.60,.65,.69,.96]);for(var sh=0;sh<3;sh++)addCylinder(-sx*.32+sh*sx*.32,-sy*.32,.05,.30,h*.48,accentColor,10);break;
        case 'courtyard-residence': addBox(0,-sy*.28,h*.30,sx*.88,sy*.24,h*.58,profileColor);addBox(-sx*.32,sy*.12,h*.30,sx*.22,sy*.56,h*.58,greenColor);addBox(sx*.32,sy*.12,h*.30,sx*.22,sy*.56,h*.58,greenColor);polyLine([[-sx*.2,-sy*.12],[-sx*.2,sy*.3],[sx*.2,sy*.3],[sx*.2,-sy*.12]],h*.60,accentColor,true);break;
        case 'terrace-complex': addBox(0,0,h*.24,sx*.94,sy*.94,h*.44,profileColor);for(var tc=1;tc<=3;tc++)addBox(0,0,h*(.35+tc*.14),sx*(.92-tc*.13),sy*(.92-tc*.13),.18,greenColor);break;
        case 'timber-braced-tower': for(var tb=-1;tb<=1;tb+=2){line([tb*sx*.42,-sy*.42,0],[tb*sx*.42,sy*.42,h],[.72,.52,.31,1]);line([-tb*sx*.42,-sy*.42,h],[ -tb*sx*.42,sy*.42,0],[.72,.52,.31,1]);}for(var tf=1;tf<floors;tf++)addBox(0,0,tf*floorH,sx*.90,sy*.90,.12,[.63,.45,.27,.92]);break;
        case 'adaptive-modules': for(var am=0;am<Math.min(floors,8);am++){var off=(am%2?1:-1)*sx*.12;addOrientedBox(off,0,(am+.5)*floorH,sx*.76,sy*.72,floorH*.78,0,am%2?greenColor:profileColor);}break;
        case 'airport-terminal': addOrientedBox(0,-sy*.08,h*.18,sx*.96,sy*.55,h*.34,0,profileColor);addBox(sx*.25,sy*.25,h*.52,sx*.12,sy*.12,h*.92,accentColor);addOrientedBox(0,sy*.34,h*.22,sx*.76,sy*.12,.20,0,[.43,.78,.88,.95]);break;
        case 'mall-atrium': addBox(0,0,h*.35,sx*.96,sy*.96,h*.68,profileColor);addOrientedBox(0,0,h*.70,sx*.43,sy*.43,.16,0,[.11,.28,.40,.98]);for(var mg=1;mg<5;mg++)line([-sx*.22+mg*sx*.11,-sy*.22,h*.70],[-sx*.22+mg*sx*.11,sy*.22,h*.70],accentColor);break;
        case 'pharma-cleanroom': addBox(0,0,h*.34,sx*.88,sy*.78,h*.65,[.52,.67,.74,.97]);for(var ph=0;ph<4;ph++)addCylinder(-sx*.32+ph*sx*.21,sy*.30,h*.68,.16,.75,accentColor,8);break;
        case 'expo-hall': addOrientedBox(0,0,h*.25,sx*.94,sy*.92,h*.48,0,profileColor);for(var ex=0;ex<=12;ex++){var exx=-sx*.45+sx*.9*ex/12;line([exx,-sy*.42,h*.48],[exx,0,h*.76],[.76,.87,.91,.95]);line([exx,0,h*.76],[exx,sy*.42,h*.48],[.76,.87,.91,.95]);}break;
        case 'cold-chain-warehouse': addOrientedBox(0,0,h*.36,sx*.96,sy*.96,h*.72,0,[.52,.61,.69,.98]);for(var cl=0;cl<5;cl++)addBox(-sx*.38+cl*sx*.19,-sy*.49,.75,sx*.14,.20,1.2,accentColor);break;
        case 'sports-arena': addCylinder(0,0,h*.60,Math.min(sx,sy)*.40,.28,[.66,.75,.83,.98],32);for(var ar=0;ar<16;ar++){var aa=Math.PI*2*ar/16;line([Math.cos(aa)*sx*.18,Math.sin(aa)*sy*.18,h*.58],[Math.cos(aa)*sx*.44,Math.sin(aa)*sy*.44,h*.78],accentColor);}addRoofRing(h*.82,Math.min(sx,sy)*.43,[.85,.79,.63,1]);break;
        case 'hospitality-tower': addBox(-sx*.16,0,h*.52,towerW*.7,towerD,h*.88,profileColor);addBox(sx*.16,0,h*.52,towerW*.7,towerD,h*.88,[.20,.56,.70,.96]);for(var hb=1;hb<floors;hb++)addOrientedBox(0,0,hb*floorH,sx*.88,sy*.20,.11,0,accentColor);break;
        case 'mobility-hub': addOrientedBox(0,0,h*.18,sx*.92,sy*.68,h*.30,0,profileColor);for(var mh=-1;mh<=1;mh++)addOrientedBox(mh*sx*.27,0,h*.39,sx*.08,sy*.90,.12,0,accentColor);addBox(0,0,h*.52,sx*.38,sy*.18,.25,[.24,.65,.78,.96]);break;
        case 'water-treatment': addOrientedBox(0,0,h*.12,sx*.88,sy*.88,h*.22,0,[.45,.59,.64,.98]);for(var wt=-1;wt<=1;wt++)for(var wy=-1;wy<=1;wy++)addCylinder(wt*sx*.25,wy*sy*.25,h*.23,Math.min(sx,sy)*.085,Math.max(1,h*.22),[.28,.61,.72,.96],14);break;
        case 'civic-complex': addBox(0,0,h*.20,sx*.94,sy*.94,h*.38,profileColor);addBox(0,0,h*.53,sx*.30,sy*.32,h*.64,accentColor);for(var cv=-1;cv<=1;cv+=2)addBox(cv*sx*.30,0,h*.43,sx*.18,sy*.72,h*.48,[.18,.54,.69,.94]);break;
        default: addBox(0,0,h*.50,sx*.52,sy*.52,h*.96,profileColor);break;
      }
    }
    var appliedBuildingProfile=buildingProfile;
    var conformingProfileStatus='NOT_REQUIRED';
    function pointInFootprint2D(pt){
      var inside=false;
      for(var ipi=0,ipj=footprint.length-1;ipi<footprint.length;ipj=ipi++){
        var ia=footprint[ipi],ib=footprint[ipj];
        var cross=(pt[1]-ia[1])*(ib[0]-ia[0])-(pt[0]-ia[0])*(ib[1]-ia[1]);
        if(Math.abs(cross)<1e-7&&pt[0]>=Math.min(ia[0],ib[0])-1e-7&&pt[0]<=Math.max(ia[0],ib[0])+1e-7&&pt[1]>=Math.min(ia[1],ib[1])-1e-7&&pt[1]<=Math.max(ia[1],ib[1])+1e-7)return true;
        var hit=((ia[1]>pt[1])!==(ib[1]>pt[1]))&&(pt[0]<(ib[0]-ia[0])*(pt[1]-ia[1])/((ib[1]-ia[1])||1e-12)+ia[0]);
        if(hit)inside=!inside;
      }
      return inside;
    }
    function segmentInsidePolygon(a,b,poly){if(!pointInPolygonBoundary(a,poly)||!pointInPolygonBoundary(b,poly))return false;var dx=b[0]-a[0],dy=b[1]-a[1],rr=dx*dx+dy*dy;if(rr<1e-16)return true;var ts=[0,1],tol=1e-9;for(var i=0;i<poly.length;i++){var c=poly[i],d=poly[(i+1)%poly.length],ex=d[0]-c[0],ey=d[1]-c[1],qx=c[0]-a[0],qy=c[1]-a[1],den=dx*ey-dy*ex;if(Math.abs(den)<1e-10){if(Math.abs(qx*dy-qy*dx)<1e-9){var t0=(qx*dx+qy*dy)/rr,t1=((d[0]-a[0])*dx+(d[1]-a[1])*dy)/rr;if(t0>=-tol&&t0<=1+tol)ts.push(Math.max(0,Math.min(1,t0)));if(t1>=-tol&&t1<=1+tol)ts.push(Math.max(0,Math.min(1,t1)));}continue;}var t=(qx*ey-qy*ex)/den,u=(qx*dy-qy*dx)/den;if(t>=-tol&&t<=1+tol&&u>=-tol&&u<=1+tol)ts.push(Math.max(0,Math.min(1,t)));}ts.sort(function(a,b){return a-b;});for(var k=0;k<ts.length-1;k++){var mid=(ts[k]+ts[k+1])/2;if(ts[k+1]-ts[k]>tol&&!pointInPolygonBoundary([a[0]+dx*mid,a[1]+dy*mid],poly))return false;}return true;}
    function segmentInsideFootprint(a,b){return segmentInsidePolygon(a,b,footprint);}
    function safeRectangle(cx0,cy0,w,d,poly){var q=[[cx0-w/2,cy0-d/2],[cx0+w/2,cy0-d/2],[cx0+w/2,cy0+d/2],[cx0-w/2,cy0+d/2]];return q.every(function(p){return pointInPolygonBoundary(p,poly);})&&q.every(function(p,i){return segmentInsidePolygon(p,q[(i+1)%4],poly);});}
    function addSafeBox(x,y,z,w,d,depth,color,poly){var bound=poly||footprint;if(!safeRectangle(x,y,w,d,bound))return false;addBox(x,y,z,w,d,depth,color);return true;}
    function addSafeOrientedBox(x,y,z,w,d,depth,angle,color,poly){var c=Math.cos(angle),sn=Math.sin(angle),q=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(function(v){return [x+c*v[0]-sn*v[1],y+sn*v[0]+c*v[1]];}),bound=poly||footprint;if(!q.every(function(p){return pointInPolygonBoundary(p,bound);})||!q.every(function(p,i){return segmentInsidePolygon(p,q[(i+1)%4],bound);}))return false;addOrientedBox(x,y,z,w,d,depth,angle,color);return true;}
    function addFootprintPrism(z0,z1,color){if(!(z1>z0)||!footprintTessellation||!footprintTessellation.ok)return false;fillPolygon2D(footprint,z0,color,footprintTessellation);fillPolygon2D(footprint,z1,color,footprintTessellation);for(var i=0;i<footprint.length;i++){var a=footprint[i],b=footprint[(i+1)%footprint.length];quad([a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1],color);}return true;}
    function addInteriorSupportBoxes(z,w,d,depth,color,maxCount){var made=0,used=[];for(var i=0;i<interiorCandidates.length&&made<(maxCount||9);i++){var c=interiorCandidates[i].center;if(used.some(function(p){return Math.hypot(p[0]-c[0],p[1]-c[1])<Math.max(w,d)*1.8;}))continue;if(addSafeBox(c[0],c[1],z,w,d,depth,color)){used.push(c);made++;}}return made;}
    var interiorCandidates=[];
    if(footprintTessellation&&footprintTessellation.ok){
      footprintTessellation.triangles.forEach(function(t){var a=footprintTessellation.vertices[t[0]],b=footprintTessellation.vertices[t[1]],c=footprintTessellation.vertices[t[2]],area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))*.5,center=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3];if(area>1e-7&&pointInFootprint2D(center))interiorCandidates.push({center:center,area:area,triangle:[a,b,c]});});
      interiorCandidates.sort(function(a,b){return b.area-a.area;});
    }
    var safeCenter=interiorCandidates.length?interiorCandidates[0].center:footprint[0];
    if(!pointInFootprint2D(safeCenter))safeCenter=footprint[0];
    var podiumFitStatus='OMITTED · NO VERIFIED INTERIOR PODIUM ENVELOPE';
    var podiumSize=Math.max(.7,Math.min(sx,sy)*.18),podiumDepth=Math.max(.65,podiumSize*.64),podiumHeight=Math.max(.35,Math.min(floorH*.45,1.8));
    // Try the largest clear interior regions first, shrinking the pad when a concave
    // boundary leaves insufficient room. Exact edge tests prevent notch bridging.
    for(var pdi=0;pdi<interiorCandidates.length;pdi++){
      var podiumCenter=interiorCandidates[pdi].center,pw=podiumSize,pd=podiumDepth;
      for(var pda=0;pda<10;pda++){
        if(addSafeBox(podiumCenter[0],podiumCenter[1],podiumHeight/2,pw,pd,podiumHeight,[.75,.54,.30,.9])){podiumFitStatus='PASS · INTERIOR PODIUM FULLY CONTAINED';break;}
        pw*=.72;pd*=.72;
      }
      if(podiumFitStatus.indexOf('PASS')===0)break;
    }
    function addSafeRing(scale,z,color){
      for(var ci=0;ci<interiorCandidates.length;ci++){
        var center=interiorCandidates[ci].center,ring=footprint.map(function(pt){return [center[0]+(pt[0]-center[0])*scale,center[1]+(pt[1]-center[1])*scale];}),valid=ring.every(pointInFootprint2D);
        if(valid)for(var ri=0;ri<ring.length;ri++){if(!segmentInsideFootprint(ring[ri],ring[(ri+1)%ring.length])){valid=false;break;}}
        if(valid){polyLine(ring,z,color,true);return true;}
      }
      return false;
    }
    function addSafeModule(candidate,level,color,ratio){
      var tri=candidate.triangle,extent=Math.sqrt(Math.max(candidate.area,.01)),base=Math.max(.22,Math.min(sx,sy)*.18,extent*.25),w=base*(ratio||1),d=w*.82;
      for(var attempt=0;attempt<7;attempt++){
        var x=candidate.center[0],y=candidate.center[1],corners=[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]],valid=corners.every(pointInFootprint2D);
        if(valid&&corners.every(function(q,i){return segmentInsideFootprint(q,corners[(i+1)%4]);})){addOrientedBox(x,y,level*floorH,w,d,Math.max(.28,floorH*.78),0,color);return true;}
        w*=.68;d*=.68;
      }
      return false;
    }
    function addConformingFacadeBraces(color,frequency){
      var made=0;
      edgeInfo.forEach(function(edge){var bays=Math.max(1,Math.min(5,Math.floor(edge.len/3.4)));for(var bay=0;bay<bays;bay++){var t0=bay/bays,t1=(bay+1)/bays;for(var fl=0;fl<floors;fl+=frequency||2){var z0=fl*floorH+floorH*.12,z1=Math.min(h,(fl+Math.min(frequency||2,floors-fl))*floorH)-floorH*.12;if(z1<=z0)continue;line(addFacadePoint(edge,t0,z0,.055),addFacadePoint(edge,t1,z1,.055),color);line(addFacadePoint(edge,t1,z0,.055),addFacadePoint(edge,t0,z1,.055),color);made+=2;}}});return made;
    }
    function addConformingTerraces(color,frequency){
      var made=0;for(var fl=1;fl<=floors;fl+=frequency||2){var z=fl*floorH;if(z>=h-.01)continue;edgeInfo.forEach(function(edge){addFacadeQuad(edge,.04,.96,z,z+Math.max(.07,Math.min(.16,floorH*.055)),-.035,color);made++;});}return made;
    }
    function addConformingRoofTrusses(color){
      var made=0;edgeInfo.forEach(function(edge){for(var k=0;k<=3;k++){var t=(k+.5)/4,p=addFacadePoint(edge,t,h*.98,-.025);if(segmentInsideFootprint(p,[safeCenter[0],safeCenter[1]])){line(p,[safeCenter[0],safeCenter[1],h*1.035],color);made++;}}});return made;
    }
    function addConformingCore(color){
      for(var ci=0;ci<Math.min(interiorCandidates.length,8);ci++)if(addSafeModule(interiorCandidates[ci],Math.max(1,Math.round(floors*.52)),color,ci===0?.62:.38))return true;
      return false;
    }
    if(!footprintFaithfulMode){
      geometryClipBoundary=footprint;
      addBuildingProfile(buildingProfile);
      geometryClipBoundary=null;
    }else{
      // v137: the selected Section 01 polygon remains the ONLY footprint boundary.
      // Rebuild the selected catalogue archetype as clipped/contained facade, terrace,
      // ring, truss and interior-module cues instead of suppressing it or adding a bbox block.
      var conformingFeatures=0,conceptColor=profileColor,greenProfiles=['biophilic-terraces','net-zero','vertical-farm-tower','terrace-complex'],braceProfiles=['diagrid-tower','seismic-braced-tower','timber-braced-tower'],steppedProfiles=['stepped-tower','mixed-use-podium-tower','adaptive-modules','hospitality-tower'];
      if(braceProfiles.indexOf(buildingProfile)>=0)conformingFeatures+=addConformingFacadeBraces(buildingProfile==='timber-braced-tower'?[.72,.52,.31,1]:accentColor,buildingProfile==='diagrid-tower'?1:2);
      if(greenProfiles.indexOf(buildingProfile)>=0)conformingFeatures+=addConformingTerraces(greenColor,buildingProfile==='vertical-farm-tower'?1:2);
      if(steppedProfiles.indexOf(buildingProfile)>=0){if(addSafeRing(.82,h*.46,conceptColor))conformingFeatures++;if(addSafeRing(.64,h*.67,accentColor))conformingFeatures++;if(addSafeRing(.46,h*.84,greenColor))conformingFeatures++;}
      if(['gable-villa','industrial-hub','expo-hall','airport-terminal','cold-chain-warehouse','mobility-hub'].indexOf(buildingProfile)>=0)conformingFeatures+=addConformingRoofTrusses(accentColor);
      if(['twin-tower','hospital-wings','campus-pavilions','housing-clusters','modular-residence','courtyard-residence','pharma-cleanroom','water-treatment','civic-complex','data-vault'].indexOf(buildingProfile)>=0){
        var moduleLimit=['campus-pavilions','housing-clusters','hospital-wings','modular-residence'].indexOf(buildingProfile)>=0?Math.min(4,interiorCandidates.length):1;
        for(var mi=0;mi<moduleLimit;mi++)if(addSafeModule(interiorCandidates[mi],Math.max(1,Math.round(floors*.48)),mi%2?greenColor:conceptColor,.48))conformingFeatures++;
      }
      if(['sports-arena','mall-atrium','civic-complex','data-vault','smart-tower','net-zero'].indexOf(buildingProfile)>=0){if(addSafeRing(.48,h*.74,accentColor))conformingFeatures++;}
      if(buildingProfile==='flood-stilt-tower'){
        // Stilt markers are placed only below verified-in-footprint support centres.
        for(var fs=0;fs<Math.min(4,interiorCandidates.length);fs++){var fc=interiorCandidates[fs],rr=Math.max(.12,Math.min(.32,Math.sqrt(fc.area)*.07));addCylinder(fc.center[0],fc.center[1],-Math.min(1.2,floorH*.30),rr,Math.min(1.2,floorH*.30),[.62,.70,.76,.98],10);conformingFeatures++;}
      }
      if(buildingProfile==='sports-arena')conformingFeatures+=addConformingFacadeBraces([.86,.79,.63,.96],Math.max(2,Math.round(floors/3)));
      if(buildingProfile==='smart-tower'||buildingProfile==='data-vault'||buildingProfile==='hospitality-tower')if(addConformingCore(conceptColor))conformingFeatures++;
      if(!conformingFeatures){conformingFeatures+=addConformingFacadeBraces(accentColor,Math.max(2,Math.round(floors/3)));addConformingTerraces(profileColor,Math.max(2,Math.round(floors/3)));}
      conformingProfileStatus=conformingFeatures?'APPLIED · '+conformingFeatures+' FOOTPRINT-CONFORMING FEATURES':'FACADE-ONLY FALLBACK · BASE CONCEPT RETAINED';
      appliedBuildingProfile=buildingProfile;
      buildingProfile='footprint-faithful';
      for(var fpe=0;fpe<footprint.length;fpe++){
        var fpa=footprint[fpe],fpb=footprint[(fpe+1)%footprint.length];
        line([fpa[0],fpa[1],h+.035],[fpb[0],fpb[1],h+.035],[.98,.77,.39,1]);
        line([fpa[0],fpa[1],0],[fpa[0],fpa[1],h],[.90,.78,.54,.98]);
      }
    }
    if(windowType==='skylight'){for(var sxw=-2;sxw<=2;sxw++)for(var syw=-2;syw<=2;syw++)addSafeOrientedBox(sxw*sx*.14,syw*sy*.14,h+.12,sx*.12,sy*.12,.09,0,[.27,.76,.92,.82]);}

    // Add selected catalogue components as restrained schematic overlays while keeping
    // Section 01 as the governing live massing envelope.
    var kinds=designKinds(rec),poolOverlayStatus='NOT_SELECTED', edge=edgeInfo[0]||{a:footprint[0],b:footprint[1],dx:1,dy:0,len:1,nx:0,ny:1,angle:0};
    var edgeMidX=(edge.a[0]+edge.b[0])/2,edgeMidY=(edge.a[1]+edge.b[1])/2;
    var span=Math.max(Math.min(sx,sy),4),has=function(k){return kinds.indexOf(k)>=0;};
    // Capture only explicitly selected concept components; never infer a foundation/frame from massing.
    var foundationMeshStart=mesh.length,foundationLineStart=lines.length;
    if(has('foundation')){
      var foundationChoice=selectedComponents.find(function(c){return String(c&&c.generatorFamily||'').toLowerCase()==='foundation'||/pile|micropile|barrette|caisson|drilled shaft|foundation/i.test(String(c&&c.name||''));});
      var foundationName=String(foundationChoice&&foundationChoice.name||'').toLowerCase();
      addFootprintPrism(-.63,-.21,[.49,.58,.66,.96]);
      if(/pile|micropile|barrette|caisson|drilled shaft|suction bucket/.test(foundationName)){
        var pilePoints=interiorCandidates.slice(0,Math.min(12,interiorCandidates.length));
        pilePoints.forEach(function(pp){addCylinder(pp.center[0],pp.center[1],-3.2,.16,2.8,[.48,.61,.69,.95],10);});
      }else if(/raft|floating|ground improved/.test(foundationName)){
        for(var rgf=1;rgf<5;rgf++){var rfx=minX+(maxX-minX)*rgf/5,rfy=minY+(maxY-minY)*rgf/5;lineSegmentsInPolygon(0,rfx,footprint).forEach(function(seg){line([seg[0][0],seg[0][1],-.34],[seg[1][0],seg[1][1],-.34],[.75,.83,.91,.76]);});lineSegmentsInPolygon(1,rfy,footprint).forEach(function(seg){line([seg[0][0],seg[0][1],-.34],[seg[1][0],seg[1][1],-.34],[.75,.83,.91,.76]);});}
      }else addInteriorSupportBoxes(-1.10,.30,.30,1.20,[.43,.55,.65,.95],9);
    }
    var foundationMesh=new Float32Array(mesh.slice(foundationMeshStart)),foundationLines=new Float32Array(lines.slice(foundationLineStart));
    var structuralMeshStart=mesh.length,structuralLineStart=lines.length,structuralGridNodeCount=0,structuralGridSource='NOT_SELECTED',structuralGridStatus='NOT_SELECTED';
    if(['frame','column','beam','slab','structural'].some(has)){
      var structuralNodes=[];
      function addStructuralNode(pt){if(!pt||!Number.isFinite(pt[0])||!Number.isFinite(pt[1])||!pointInFootprint2D(pt))return; if(!structuralNodes.some(function(q){return Math.hypot(q[0]-pt[0],q[1]-pt[1])<.05;}))structuralNodes.push([pt[0],pt[1]]);}
      function lineIntersection(a,b,c,d){var rx=b[0]-a[0],ry=b[1]-a[1],sx0=d[0]-c[0],sy0=d[1]-c[1],den=rx*sy0-ry*sx0;if(Math.abs(den)<1e-9)return null;var qx=c[0]-a[0],qy=c[1]-a[1],t=(qx*sy0-qy*sx0)/den,u=(qx*ry-qy*rx)/den;if(t<-.000001||t>1.000001||u<-.000001||u>1.000001)return null;return [a[0]+rx*t,a[1]+ry*t];}
      var planGrid=planLayout&&Array.isArray(planLayout.gridLines)?planLayout.gridLines:[];
      for(var gi0=0;gi0<planGrid.length;gi0++)for(var gj0=gi0+1;gj0<planGrid.length;gj0++){
        var glA=planGrid[gi0],glB=planGrid[gj0];if(!Array.isArray(glA)||!Array.isArray(glB)||glA.length<2||glB.length<2)continue;
        var crossPoint=lineIntersection(glA[0],glA[1],glB[0],glB[1]);if(crossPoint)addStructuralNode(crossPoint);
      }
      if(structuralNodes.length>=2)structuralGridSource='SECTION 01 PLAN-LAYOUT GRID INTERSECTIONS · CONCEPTUAL';
      else{
        // If the active layout has no valid axes, use only verified triangulation-centroid
        // locations; do not invent a rectangular grid across concave notches.
        interiorCandidates.slice(0,12).forEach(function(c){addStructuralNode(c.center);});
        structuralGridSource=structuralNodes.length?'VERIFIED INTERIOR TRIANGLE CENTROIDS · NO PLAN GRID':'NO VERIFIED COLUMN CENTRES';
      }
      var acceptedNodes=[];
      for(var sn=0;sn<structuralNodes.length;sn++){
        var node=structuralNodes[sn],nearest=Infinity;
        for(var sj=0;sj<structuralNodes.length;sj++)if(sj!==sn){var dist=Math.hypot(node[0]-structuralNodes[sj][0],node[1]-structuralNodes[sj][1]);if(dist>.25)nearest=Math.min(nearest,dist);}
        var colSide=Math.max(.18,Math.min(.40,Number.isFinite(nearest)?nearest*.075:.28));
        if(addSafeBox(node[0],node[1],h/2,colSide,colSide,h,[.91,.58,.28,.96]))acceptedNodes.push(node);
      }
      structuralGridNodeCount=acceptedNodes.length;
      if(planGrid.length&&(has('beam')||has('frame')||has('structural')))for(var fl=1;fl<=floors;fl++){
        var zz=fl*floorH;
        for(var pg=0;pg<planGrid.length;pg++){
          var segment=planGrid[pg];if(!Array.isArray(segment)||segment.length<2||!segmentInsideFootprint(segment[0],segment[1]))continue;
          line([segment[0][0],segment[0][1],zz],[segment[1][0],segment[1][1],zz],[.95,.67,.35,.9]);
        }
      }
      if(acceptedNodes.length)structuralGridStatus='PASS · '+acceptedNodes.length+' FOOTPRINT-VALIDATED COLUMN CENTRES';
      else structuralGridStatus='PARTIAL · NO COLUMN ENVELOPE FITS THE CURRENT FOOTPRINT';
    }
    // Dedicated slab/beam cues ensure these selected future-structural records are not reduced to the generic column grid.
    if(has('slab')){
      for(var slv=1;slv<=floors;slv++){
        var slabZ=slv*floorH-.075;
        fillPolygon2D(footprint,slabZ,[.58,.72,.82,.23],footprintTessellation);
        polyLine(footprint,slabZ+.012,[.88,.91,.94,.86],true);
      }
    }
    if(has('beam')||has('frame')){
      for(var blv=1;blv<=floors;blv++)edgeInfo.forEach(function(be){line([be.a[0],be.a[1],blv*floorH],[be.b[0],be.b[1],blv*floorH],[.98,.66,.33,.92]);});
    }
    var structuralMesh=new Float32Array(mesh.slice(structuralMeshStart)),structuralLines=new Float32Array(lines.slice(structuralLineStart));
    var stairFitStatus='NOT_SELECTED',stairPlacement=null,stairFloorCount=0,stairStepCount=Math.max(10,Math.min(22,Math.round(floorH/.17))),stairGeometryContained=null;
    if(has('stair')||has('stair-support')){
      var stairFloors=Math.max(1,Math.min(floors,10)),stairWidth=Math.max(1.1,Math.min(sx*.26,sy*.26,2.4)),stairRun=Math.max(3.2,Math.min(sy*.58,7.8)),stairFlightWidth=clamp(Math.min(sx*.22,sy*.22),1.05,2.15),stairFlightRun=clamp(Math.min(sy*.42,sx*.42),2.6,4.8),stairBoxW=Math.max(stairWidth*2.35,Math.min(stairRun*.58,4.8)),stairBoxD=Math.max(stairRun*1.08,stairWidth*2.1),stairCandidates=[];
      function addStairCandidate(x,y){if(!Number.isFinite(x)||!Number.isFinite(y)||!pointInFootprint2D([x,y]))return;if(!stairCandidates.some(function(p){return Math.hypot(p[0]-x,p[1]-y)<.05;}))stairCandidates.push([x,y]);}
      interiorCandidates.slice(0,32).forEach(function(c){addStairCandidate(c.center[0],c.center[1]);});
      addStairCandidate(safeCenter[0],safeCenter[1]);
      // Deterministic interior search handles off-centre and concave footprints where (0,0)
      // may lie in a notch even though a valid stair envelope exists elsewhere.
      for(var sgx=0;sgx<=8;sgx++)for(var sgy=0;sgy<=8;sgy++)addStairCandidate(minX+(maxX-minX)*sgx/8,minY+(maxY-minY)*sgy/8);
      stairCandidates.sort(function(a,b){var da=Math.hypot(a[0]-safeCenter[0],a[1]-safeCenter[1]),db=Math.hypot(b[0]-safeCenter[0],b[1]-safeCenter[1]);return da-db;});
      var placed=false;
      for(var sc=0;sc<stairCandidates.length&&!placed;sc++){
        var stairCentre=stairCandidates[sc];if(!safeRectangle(stairCentre[0],stairCentre[1],stairBoxW,stairBoxD,footprint))continue;
        var stairMeshStart=mesh.length,stairLineStart=lines.length;
        for(var sf=0;sf<stairFloors;sf++)addStairGeometry(stairType,sf*floorH,floorH,sx,sy,stairCentre[0],stairCentre[1]);
        var contained=mesh.length>stairMeshStart||lines.length>stairLineStart;
        for(var sm=stairMeshStart;contained&&sm+6<mesh.length;sm+=7)contained=Number.isFinite(mesh[sm])&&Number.isFinite(mesh[sm+1])&&pointInFootprint2D([mesh[sm],mesh[sm+1]]);
        for(var sl=stairLineStart;contained&&sl+6<lines.length;sl+=7)contained=Number.isFinite(lines[sl])&&Number.isFinite(lines[sl+1])&&pointInFootprint2D([lines[sl],lines[sl+1]]);
        if(contained){placed=true;stairFloorCount=stairFloors;stairGeometryContained=true;stairPlacement={centreM:[Number(stairCentre[0].toFixed(3)),Number(stairCentre[1].toFixed(3))],envelopeM:{width:stairBoxW,depth:stairBoxD},flightWidthM:stairFlightWidth,flightRunM:stairFlightRun,representedStoreys:stairFloors,totalStoreys:floors,stepsPerStorey:stairStepCount,locationBasis:'Largest verified interior triangle / deterministic in-footprint search'};stairFitStatus='PASS · ACTUAL GENERATED VERTICES VERIFIED INSIDE FOOTPRINT · '+stairFloors+'/'+floors+' STOREYS';}
        else{mesh.length=stairMeshStart;lines.length=stairLineStart;}
      }
      if(!placed){stairGeometryContained=false;stairFitStatus='OMITTED · NO COMPLETE STAIR GEOMETRY FITS INSIDE THE CURRENT FOOTPRINT';}
      if(has('stair-support')&&placed){var scx=stairPlacement.centreM[0],scy=stairPlacement.centreM[1];}
    }
    if(has('roof')){
      addFootprintPrism(h+.12,h+.32,[.18,.55,.68,.92]);
      addInteriorSupportBoxes(h+.42,.30,.24,.09,[.79,.73,.52,.98],9);
    }
    // Architecture catalogue entries now receive a visible, footprint-conforming facade treatment.
    // This is a schematic facade language, not a reproduction of missing name-only source CAD.
    if(has('facade')){
      edgeInfo.forEach(function(fe,fei){
        for(var ff=1;ff<=floors;ff++){
          var fz=ff*floorH;
          line(addFacadePoint(fe,0,fz,.055),addFacadePoint(fe,1,fz,.055),[.96,.73,.39,.88]);
        }
        var bays=Math.max(2,Math.min(10,Math.floor(fe.len/2.8)));
        for(var fb=0;fb<=bays;fb++){
          var ft=fb/bays;
          line(addFacadePoint(fe,ft,0,.055),addFacadePoint(fe,ft,h,.055),[.68,.87,.94,.68]);
        }
        for(var fr=0;fr<floors;fr++){
          var z0=fr*floorH+floorH*.13,z1=fr*floorH+floorH*.84;
          for(var fj=0;fj<bays;fj++)addFacadeFrame(fe,fj/bays+.025/bays,(fj+1)/bays-.025/bays,z0,z1,.072,[.39,.72,.83,.34]);
        }
      });
    }
    // Selected structural archetypes receive distinct coordination cues while retaining the same base building.
    selectedComponents.filter(function(c){return c&&c.group==='future-structural'&&c.generatorFamily==='structural';}).forEach(function(c){
      var key=String(c.name||'').toLowerCase(),frameColor=[.96,.61,.28,.92],levels=Math.max(2,Math.min(floors,12));
      if(/diagrid|exoskeleton|tube|bundled tube/.test(key)){
        edgeInfo.forEach(function(fe){for(var flg=0;flg<levels;flg++){var z0=flg*floorH,z1=Math.min(h,(flg+1)*floorH),t0=flg%2?0:1,t1=flg%2?1:0;line(addFacadePoint(fe,t0,z0,.10),addFacadePoint(fe,t1,z1,.10),frameColor);}});
      }else if(/outrigger|mega-frame|braced/.test(key)){
        for(var ol=1;ol<=floors;ol++){if(ol%Math.max(2,Math.floor(floors/3))===0)edgeInfo.forEach(function(fe){line(addFacadePoint(fe,0,ol*floorH,.12),addFacadePoint(fe,1,ol*floorH,.12),frameColor);});}
      }else if(/cable|tensile|deployable/.test(key)){
        var roofCentre=[safeCenter[0],safeCenter[1],h+.28];edgeInfo.forEach(function(fe){line(roofCentre,[fe.a[0],fe.a[1],h+.10],[.88,.83,.59,.92]);line(roofCentre,[fe.b[0],fe.b[1],h+.10],[.88,.83,.59,.92]);});
      }else if(/grid.?shell|space.?frame/.test(key)){
        for(var rg=0;rg<=4;rg++){var rx=minX+(maxX-minX)*rg/4,ry=minY+(maxY-minY)*rg/4;lineSegmentsInPolygon(0,rx,footprint).forEach(function(seg){line([seg[0][0],seg[0][1],h+.16],[seg[1][0],seg[1][1],h+.16],frameColor);});lineSegmentsInPolygon(1,ry,footprint).forEach(function(seg){line([seg[0][0],seg[0][1],h+.16],[seg[1][0],seg[1][1],h+.16],frameColor);});}
      }else if(/modular|3d.print|adaptive|kinetic/.test(key)){
        for(var ml=1;ml<floors;ml++)edgeInfo.forEach(function(fe){line(addFacadePoint(fe,0,ml*floorH,.085),addFacadePoint(fe,1,ml*floorH,.085),[.51,.91,.78,.86]);});
      }
    });
    if(has('pool')){
      var poolW=Math.max(1.4,Math.min(sx*.22,8)),poolD=Math.max(1.2,Math.min(sy*.16,5));
      poolOverlayStatus=addSafeBox(sx*.40,-sy*.36,.10,poolW,poolD,.12,[.14,.57,.82,.86],plot)?'SCHEMATIC POOL PLACED INSIDE PLOT':'OMITTED · POOL ENVELOPE DOES NOT FIT PLOT';
    }
    if(has('green')){
      var greenCount=0,greenW=Math.max(.7,Math.min(sx*.13,3.2)),greenD=Math.max(.55,Math.min(sy*.10,2.4));
      interiorCandidates.slice(0,12).forEach(function(gc){if(greenCount>=6)return;if(addSafeBox(gc.center[0],gc.center[1],h+.48,greenW,greenD,.30,[.20,.59,.34,.90]))greenCount++;});
      for(var ge=0;ge<edgeInfo.length;ge++){var gedge=edgeInfo[ge];line(addFacadePoint(gedge,0,h+.12,.08),addFacadePoint(gedge,1,h+.12,.08),[.35,.83,.48,.92]);}
    }
    if(has('balcony')){
      for(var bf=1;bf<=floors;bf++)addSafeOrientedBox(edgeMidX+edge.nx*span*.07,edgeMidY+edge.ny*span*.07,bf*floorH*.92,edge.len*.46,span*.12,.16,edge.angle,[.39,.67,.76,.96],plot);
    }
    // Selected door geometry is already generated as a verified facade aperture above.
    if(has('interior')){
      for(var inf=0;inf<floors;inf++){var iz=inf*floorH+.1;if(segmentInsideFootprint([-sx*.22,-sy*.22],[sx*.22,-sy*.22]))line([-sx*.22,-sy*.22,iz],[sx*.22,-sy*.22,iz],[.78,.85,.9,.88]);if(segmentInsideFootprint([0,-sy*.22],[0,sy*.22]))line([0,-sy*.22,iz],[0,sy*.22,iz],[.78,.85,.9,.88]);}
    }
    if(has('core'))addSafeBox(0,0,h/2,sx*.18,sy*.18,h*.98,[.32,.48,.65,.92]);
    if(has('systems'))for(var hv=0;hv<3;hv++)addSafeBox((hv-1)*sx*.15,0,h+.48,sx*.10,sy*.12,.78,[.76,.62,.39,.98]);
    // Architecture service-system choices receive different 3D coordination symbols instead of one interchangeable roof-box graphic.
    selectedComponents.filter(function(c){return c&&String(c.group||'').toLowerCase()==='architecture';}).forEach(function(c){
      var sk=String(c.name||'').toLowerCase();
      if(/lighting/.test(sk)){
        edgeInfo.forEach(function(se){for(var lf=1;lf<=floors;lf+=Math.max(1,Math.floor(floors/5))){var lp=addFacadePoint(se,.5,lf*floorH-.18,.14);addCylinder(lp[0],lp[1],lp[2],.10,.16,[1,.78,.32,.96],8);}});
      }
      if(/fire safety/.test(sk)){
        edgeInfo.forEach(function(se){line(addFacadePoint(se,.08,.55,.12),addFacadePoint(se,.08,h-.35,.12),[.98,.36,.29,.95]);for(var fls=1;fls<=floors;fls++){var zzs=fls*floorH-.28;line(addFacadePoint(se,.08,zzs,.12),addFacadePoint(se,.92,zzs,.12),[.98,.42,.32,.78]);}});
      }
      if(/hvac|ventilation/.test(sk)){
        for(var hvf=1;hvf<=floors;hvf++){var hvz=hvf*floorH-.22;line([-sx*.22,-sy*.16,hvz],[sx*.22,-sy*.16,hvz],[.46,.82,.90,.82]);line([0,-sy*.16,hvz],[0,sy*.20,hvz],[.46,.82,.90,.82]);}
        addSafeBox(0,0,h+.92,Math.max(.8,sx*.16),Math.max(.7,sy*.12),.48,[.70,.66,.54,.96]);
      }
      if(/cctv|security/.test(sk)){
        edgeInfo.forEach(function(se){var cp=addFacadePoint(se,.08,h-.45,.16);addCylinder(cp[0],cp[1],cp[2],.12,.20,[.55,.82,.93,.96],8);line(cp,[cp[0]+se.nx*.55,cp[1]+se.ny*.55,cp[2]-.08],[.78,.91,.96,.75]);});
      }
      if(/rainwater/.test(sk)){
        edgeInfo.forEach(function(se){line(addFacadePoint(se,.92,h,.10),addFacadePoint(se,.92,0,.10),[.31,.69,.93,.92]);});
        addSafeBox(sx*.23,sy*.20,.58,Math.max(.65,sx*.10),Math.max(.65,sy*.10),1.05,[.26,.55,.79,.94]);
      }
      if(/smart home/.test(sk)){
        for(var sf=1;sf<=floors;sf++){var sp=[0,0,sf*floorH-.22];addBox(sp[0],sp[1],sp[2],.22,.22,.22,[.27,.86,.69,.98]);}
      }
      if(/soundproof/.test(sk)){
        edgeInfo.forEach(function(se){for(var sfp=1;sfp<floors;sfp++)line(addFacadePoint(se,0,sfp*floorH-.08,.09),addFacadePoint(se,1,sfp*floorH-.08,.09),[.65,.68,.91,.62]);});
      }
    });
    if(has('site')){
      addSafeBox(sx*.43,-sy*.32,.08,sx*.22,sy*.17,.12,[.18,.48,.61,.96],plot);
      for(var tr=0;tr<3;tr++)addSafeBox(-sx*.44+tr*sx*.12,-sy*.43,.48,.34,.34,.84,[.23,.47,.37,.95],plot);
    }
    if(has('boundary')){
      for(var bw=0;bw<plot.length;bw++){var bwa=plot[bw],bwb=plot[(bw+1)%plot.length];line([bwa[0],bwa[1],0],[bwa[0],bwa[1],2.2],[.74,.77,.81,.96]);line([bwa[0],bwa[1],2.2],[bwb[0],bwb[1],2.2],[.74,.77,.81,.96]);}
    }
    if(has('gate')&&plot.length>=2){
      var gateEdge=plot.reduce(function(best,pt,i){var next=plot[(i+1)%plot.length],len=Math.hypot(next[0]-pt[0],next[1]-pt[1]);return !best||len>best.len?{a:pt,b:next,len:len}:best;},null);
      if(gateEdge&&gateEdge.len>1.8){var gateT=.5,gateCx=gateEdge.a[0]+(gateEdge.b[0]-gateEdge.a[0])*gateT,gateCy=gateEdge.a[1]+(gateEdge.b[1]-gateEdge.a[1])*gateT,gateHalf=Math.min(1.2,gateEdge.len*.18),gateUx=(gateEdge.b[0]-gateEdge.a[0])/gateEdge.len,gateUy=(gateEdge.b[1]-gateEdge.a[1])/gateEdge.len,gateL=[gateCx-gateUx*gateHalf,gateCy-gateUy*gateHalf],gateR=[gateCx+gateUx*gateHalf,gateCy+gateUy*gateHalf];
        line([gateL[0],gateL[1],0],[gateL[0],gateL[1],2.8],[.93,.75,.43,.98]);line([gateR[0],gateR[1],0],[gateR[0],gateR[1],2.8],[.93,.75,.43,.98]);line([gateL[0],gateL[1],2.8],[gateR[0],gateR[1],2.8],[.93,.75,.43,.98]);
      }
    }
    if(has('retaining')){
      var wallH=Math.min(h*.15,2.6);addSafeOrientedBox(edgeMidX,edgeMidY,.16,edge.len,.42,wallH,edge.angle,[.57,.51,.43,.97],plot);
    }
    // View-only geometry is derived from the same current Section 01 footprint and storey schedule.
    // Floor plates are planar outline/surface proxies; they are not slab thickness, reinforcement or FEM elements.
    function appendVertex(arr,p,c){arr.push(p[0],p[1],p[2],c[0],c[1],c[2],c[3]);}
    function appendLine(arr,a,b,c){appendVertex(arr,a,c);appendVertex(arr,b,c);}
    function makePlate(z,color){
      var out=[],tess=footprintTessellation;
      if(!tess||!tess.ok)return new Float32Array(0);
      tess.triangles.forEach(function(ix){
        var a=tess.vertices[ix[0]],b=tess.vertices[ix[1]],c=tess.vertices[ix[2]];
        appendVertex(out,[a[0],a[1],z],color);appendVertex(out,[b[0],b[1],z],color);appendVertex(out,[c[0],c[1],z],color);
      });
      return new Float32Array(out);
    }
    function makeRing(z,color){var out=[];for(var ri=0;ri<footprint.length;ri++){var a=footprint[ri],b=footprint[(ri+1)%footprint.length];appendLine(out,[a[0],a[1],z],[b[0],b[1],z],color);}return new Float32Array(out);}
    function lineSegmentsInPolygon(axis,value,poly){
      var hits=[];
      for(var ei=0;ei<poly.length;ei++){
        var a=poly[ei],b=poly[(ei+1)%poly.length],av=a[axis],bv=b[axis],den=bv-av;
        if(Math.abs(av-value)<1e-8)hits.push(a.slice());
        if(Math.abs(den)>1e-10){var t=(value-av)/den;if(t>1e-9&&t<1-1e-9)hits.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
        if(Math.abs(bv-value)<1e-8)hits.push(b.slice());
      }
      var other=axis===0?1:0;hits.sort(function(a,b){return a[other]-b[other];});
      hits=hits.filter(function(pt,i){return !hits.slice(0,i).some(function(q){return Math.hypot(q[0]-pt[0],q[1]-pt[1])<1e-7;});});
      var segments=[];
      for(var hi=0;hi+1<hits.length;hi++){
        var a=hits[hi],b=hits[hi+1],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        if(pointInPolygonBoundary(mid,poly)&&segmentInsidePolygonBoundary(a,b,poly))segments.push([a.slice(),b.slice()]);
      }
      return segments;
    }
    if(has('ceiling')){
      var ceilingLevels=Math.max(1,Math.min(floors,20));
      for(var cl=0;cl<ceilingLevels;cl++){
        var cz=(cl+1)*floorH-.12;
        for(var cg=1;cg<5;cg++){
          var cxLine=minX+(maxX-minX)*cg/5,cyLine=minY+(maxY-minY)*cg/5;
          lineSegmentsInPolygon(0,cxLine,footprint).forEach(function(seg){line([seg[0][0],seg[0][1],cz],[seg[1][0],seg[1][1],cz],[.74,.82,.91,.52]);});
          lineSegmentsInPolygon(1,cyLine,footprint).forEach(function(seg){line([seg[0][0],seg[0][1],cz],[seg[1][0],seg[1][1],cz],[.74,.82,.91,.52]);});
        }
      }
    }
    var floorPlateMeshes=[],floorOutlineLines=[],explodedFloorMeshes=[],explodedFloorLines=[],
        floorProgramMeshes=[],floorProgramLines=[],explodedProgramMeshes=[],explodedProgramLines=[],
        roomGeometryFloors=[],roomInteriorMeshes=[],roomInteriorLines=[],explodedRoomInteriorMeshes=[],explodedRoomInteriorLines=[],
        sectionCutLines=[],referenceGridLines=[];
    var rejectedProgramPolygons=0,rejectedRoomWallSegments=0;
    function polygonMeshAndLines(polygons,z,fillColor,lineColor){
      var outMesh=[],outLines=[];
      (polygons||[]).forEach(function(item){var poly=Array.isArray(item)?item:(item&&item.points)||[];if(!Array.isArray(poly)||poly.length<3)return;
        var pts=poly.map(function(p){return [finite(p&&p[0],NaN),finite(p&&p[1],NaN)];});if(pts.some(function(p){return !Number.isFinite(p[0])||!Number.isFinite(p[1]);})){rejectedProgramPolygons++;return;}
        // Room/program fragments are untrusted overlays: every vertex and complete edge
        // must remain inside the active footprint, including concave notches and re-entrants.
        var contained=pts.every(pointInFootprint2D)&&pts.every(function(p,i){return segmentInsideFootprint(p,pts[(i+1)%pts.length]);});
        if(!contained){rejectedProgramPolygons++;return;}
        var tess=triangulate2D(pts);
        if(!tess||!tess.ok){rejectedProgramPolygons++;return;}
        var trianglesAccepted=0;
        tess.triangles.forEach(function(ix){
          var a=tess.vertices[ix[0]],b=tess.vertices[ix[1]],c=tess.vertices[ix[2]],centroid=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3];
          if(!pointInFootprint2D(a)||!pointInFootprint2D(b)||!pointInFootprint2D(c)||!pointInFootprint2D(centroid)||!segmentInsideFootprint(a,b)||!segmentInsideFootprint(b,c)||!segmentInsideFootprint(c,a)){rejectedProgramPolygons++;return;}
          [a,b,c].forEach(function(v){outMesh.push(v[0],v[1],z,fillColor[0],fillColor[1],fillColor[2],fillColor[3]);});trianglesAccepted++;
        });
        if(!trianglesAccepted){rejectedProgramPolygons++;return;}
        for(var k=0;k<pts.length;k++){
          var a=[pts[k][0],pts[k][1],z],b=[pts[(k+1)%pts.length][0],pts[(k+1)%pts.length][1],z];
          [a,b].forEach(function(v){outLines.push(v[0],v[1],v[2],lineColor[0],lineColor[1],lineColor[2],lineColor[3]);});
        }
      });
      return {mesh:new Float32Array(outMesh),lines:new Float32Array(outLines)};
    }
    function makeFloorProgram(z,roomFloorIndex){
      if(!planLayout||!Array.isArray(planLayout.footprintPoints)||planLayout.footprintPoints.length!==footprint.length)return {mesh:new Float32Array(0),lines:new Float32Array(0)};
      // Check that plan and 3D footprint vertices match before placing 2D zone geometry in 3D.
      for(var pi=0;pi<footprint.length;pi++){var lp=planLayout.footprintPoints[pi];if(!lp||Math.hypot(Number(lp[0])-footprint[pi][0],Number(lp[1])-footprint[pi][1])>1e-4)return {mesh:new Float32Array(0),lines:new Float32Array(0)};}
      var meshParts=[],lineParts=[];
      var zones=polygonMeshAndLines(planLayout.zones,z,[.18,.61,.72,.30],[.30,.88,.94,.94]);meshParts.push(zones.mesh);lineParts.push(zones.lines);
      var cores=polygonMeshAndLines(planLayout.corePolygons,z,[.65,.53,.82,.38],[.86,.75,1,.98]);meshParts.push(cores.mesh);lineParts.push(cores.lines);
      var corridors=polygonMeshAndLines(planLayout.corridorPolygons,z,[.80,.61,.22,.20],[1,.78,.34,.92]);meshParts.push(corridors.mesh);lineParts.push(corridors.lines);
      var green=polygonMeshAndLines(planLayout.greenPolygons,z,[.24,.65,.38,.26],[.43,.91,.58,.9]);meshParts.push(green.mesh);lineParts.push(green.lines);
      // Voids are outlined only. The current massing plate is not boolean-cut and must not be
      // misrepresented as a true atrium/slab opening.
      (planLayout.voids||[]).forEach(function(v){var pp=(v&&v.points)||[];if(pp.length>=3){var lineOnly=polygonMeshAndLines([{points:pp}],z+.008,[0,0,0,0],[1,.48,.32,1]);lineParts.push(lineOnly.lines);}});
      var roomMeshParts=[],roomLineParts=[],roomWallMesh=[],roomWallLines=[],roomFloorSummary=null;
      var roomFloor=roomGeometryBundle&&roomGeometryBundle.floors?roomGeometryBundle.floors[roomFloorIndex]:null;
      if(roomFloor&&roomFloor.program&&roomFloor.program.ready===true&&Array.isArray(roomFloor.program.cells)){
        var roomCells=[],roomSegments=[],roomProgram=roomFloor.program;
        function colorForRoom(name){var n=String(name||'').toLowerCase();if(/bath|wash|toilet|wc|shower/.test(n))return {fill:[.20,.61,.88,.30],line:[.40,.78,1,.98]};if(/corridor|circulation|lobby|lounge/.test(n))return {fill:[.82,.60,.20,.28],line:[1,.78,.37,.96]};if(/office|meeting|study|admin|reception/.test(n))return {fill:[.20,.72,.58,.30],line:[.42,.96,.78,.98]};if(/kitchen|pantry|service|utility/.test(n))return {fill:[.78,.44,.25,.30],line:[1,.67,.42,.98]};if(/unallocated/.test(n))return {fill:[.52,.57,.62,.16],line:[.71,.78,.82,.78]};return {fill:[.34,.61,.79,.25],line:[.62,.85,1,.96]};}
        roomProgram.cells.forEach(function(cell){var frags=Array.isArray(cell.fragments)?cell.fragments:[];if(!frags.length)return;var cc=colorForRoom(cell.name),items=frags.map(function(poly){return {points:poly,label:cell.name};}),geom=polygonMeshAndLines(items,z+.075,cc.fill,cc.line);roomMeshParts.push(geom.mesh);roomLineParts.push(geom.lines);roomCells.push({name:String(cell.name||'ROOM'),areaM2:Number(cell.actualArea||cell.targetArea||0),targetAreaM2:Number(cell.targetArea||0),centroid:(cell.centroid||frags[0][0]).slice(),fragments:frags.map(function(poly){return poly.map(function(pt){return pt.slice();});})});});
        function insidePoly(pt,poly){var inside=false;for(var i=0,j=poly.length-1;i<poly.length;j=i++){var a=poly[i],b=poly[j];if(((a[1]>pt[1])!==(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1]+1e-30)+a[0]))inside=!inside;}return inside;}
        function clippedSplitSegments(split){
          // Match the shared partition geometry produced by the floor-coordination engine.
          // Clip a footprint intersection to the split's recursive parent-cell bounds.
          var axis=split.axis===0?0:1,other=axis===0?1:0,value=Number(split.value),lo=Number(split.minOther),hi=Number(split.maxOther),raw=[];
          for(var i=0;i<footprint.length;i++){var a=footprint[i],b=footprint[(i+1)%footprint.length],av=a[axis],bv=b[axis];if((av<=value&&bv>value)||(bv<=value&&av>value)){var t=(value-av)/(bv-av);raw.push(a[other]+(b[other]-a[other])*t);}}
          raw.sort(function(a,b){return a-b;});var uniq=[];raw.forEach(function(v){if(!uniq.length||Math.abs(v-uniq[uniq.length-1])>1e-6)uniq.push(v);});var out=[];
          for(var k=0;k+1<uniq.length;k++){var a=Math.max(Math.min(uniq[k],uniq[k+1]),lo),b=Math.min(Math.max(uniq[k],uniq[k+1]),hi);if(b-a>1e-5){var mid=(a+b)/2,pt=axis===0?[value,mid]:[mid,value];if(insidePoly(pt,footprint))out.push(axis===0?[[value,a],[value,b]]:[[a,value],[b,value]]);}}
          return out;
        }
        function pushRoomVertex(arr,p,c){arr.push(p[0],p[1],p[2],c[0],c[1],c[2],c[3]);}
        function roomTri(arr,a,b,c,col){pushRoomVertex(arr,a,col);pushRoomVertex(arr,b,col);pushRoomVertex(arr,c,col);}
        function roomQuad(arr,a,b,c,d,col){roomTri(arr,a,b,c,col);roomTri(arr,a,c,d,col);}
        function roomLine(arr,a,b,col){pushRoomVertex(arr,a,col);pushRoomVertex(arr,b,col);}
        var wallHeight=Math.max(.5,Math.min(2.7,floorH*.88)),wallThickness=.10,wallBase=z+.08,wallTop=wallBase+wallHeight,wallColor=[.76,.85,.91,.40],edgeColor=[.88,.96,1,.92];
        (roomProgram.partitionSegments&&roomProgram.partitionSegments.length?roomProgram.partitionSegments:(roomProgram.splits||[]).flatMap(clippedSplitSegments)).forEach(function(seg){var a=seg[0],b=seg[1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.05)return;if(!segmentInsideFootprint(a,b)){rejectedRoomWallSegments++;return;}var nx=-dy/len*wallThickness/2,ny=dx/len*wallThickness/2;
          var wallPlan=[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]];
          if(!wallPlan.every(pointInFootprint2D)||!wallPlan.every(function(p,i){return segmentInsideFootprint(p,wallPlan[(i+1)%wallPlan.length]);})){rejectedRoomWallSegments++;return;}
          var aL=[wallPlan[0][0],wallPlan[0][1],wallBase],bL=[wallPlan[1][0],wallPlan[1][1],wallBase],bT=[wallPlan[1][0],wallPlan[1][1],wallTop],aT=[wallPlan[0][0],wallPlan[0][1],wallTop];
          var aR=[wallPlan[3][0],wallPlan[3][1],wallBase],bR=[wallPlan[2][0],wallPlan[2][1],wallBase],bRT=[wallPlan[2][0],wallPlan[2][1],wallTop],aRT=[wallPlan[3][0],wallPlan[3][1],wallTop];
          roomQuad(roomWallMesh,aL,bL,bT,aT,wallColor);roomQuad(roomWallMesh,bR,aR,aRT,bRT,wallColor);roomQuad(roomWallMesh,aT,bT,bRT,aRT,wallColor);
          [[aL,aT],[bL,bT],[aR,aRT],[bR,bRT],[aT,bT],[aRT,bRT]].forEach(function(pair){roomLine(roomWallLines,pair[0],pair[1],edgeColor);});
          roomSegments.push({a:a.slice(),b:b.slice(),baseZ:wallBase,topZ:wallTop,thicknessM:wallThickness});
        });
        roomFloorSummary={floorIndex:roomFloorIndex,label:roomFloor.label,role:roomFloor.role,rooms:roomCells,segments:roomSegments,wallHeightM:wallHeight,wallThicknessM:wallThickness,areaClosureErrorM2:Number(roomProgram.closureError||0),status:'SCHEMATIC AREA-BALANCED ROOM PARTITIONS',basis:'Derived from fresh per-floor room names/areas; no approved architectural room coordinates were supplied.'};
      }
      if(roomWallMesh.length)roomMeshParts.push(new Float32Array(roomWallMesh));if(roomWallLines.length)roomLineParts.push(new Float32Array(roomWallLines));
      var roomMesh=new Float32Array(roomMeshParts.reduce(function(n,a){return n+a.length;},0)),roomLines=new Float32Array(roomLineParts.reduce(function(n,a){return n+a.length;},0)),rmOffset=0,rlOffset=0;roomMeshParts.forEach(function(a){roomMesh.set(a,rmOffset);rmOffset+=a.length;});roomLineParts.forEach(function(a){roomLines.set(a,rlOffset);rlOffset+=a.length;});
      meshParts.push(roomMesh);lineParts.push(roomLines);
      return {mesh:concatFloatArrays(meshParts),lines:concatFloatArrays(lineParts),roomMesh:roomMesh,roomLines:roomLines,roomSummary:roomFloorSummary};
    }
    for(var level=0;level<=floors;level++){
      var trueZ=level*floorH,explodedZ=level*floorH*1.34;
      floorPlateMeshes.push(makePlate(trueZ,[.40,.72,.84,.94]));
      floorOutlineLines.push(makeRing(trueZ,[.78,.94,1,.98]));
      explodedFloorMeshes.push(makePlate(explodedZ,[.58,.77,.88,.96]));
      explodedFloorLines.push(makeRing(explodedZ,[.94,.80,.48,1]));
      var fpv=makeFloorProgram(trueZ+.045,level),epv=makeFloorProgram(explodedZ+.045,level);
      floorProgramMeshes.push(fpv.mesh);floorProgramLines.push(fpv.lines);
      explodedProgramMeshes.push(epv.mesh);explodedProgramLines.push(epv.lines);
      roomInteriorMeshes.push(fpv.roomMesh||new Float32Array(0));roomInteriorLines.push(fpv.roomLines||new Float32Array(0));
      explodedRoomInteriorMeshes.push(epv.roomMesh||new Float32Array(0));explodedRoomInteriorLines.push(epv.roomLines||new Float32Array(0));
      if(fpv.roomSummary)roomGeometryFloors.push(fpv.roomSummary);
    }
    // Conceptual centre-plane section indicator; this is not a boolean-clipped cutaway solid.
    var sectionSegments=lineSegmentsInPolygon(1,0,footprint);
    sectionSegments.forEach(function(seg){var shA=seg[0],shB=seg[1];
      for(var sl=0;sl<=floors;sl++)appendLine(sectionCutLines,[shA[0],shA[1],sl*floorH],[shB[0],shB[1],sl*floorH],[1,.70,.25,1]);
      appendLine(sectionCutLines,[shA[0],shA[1],0],[shA[0],shA[1],h],[1,.70,.25,1]);appendLine(sectionCutLines,[shB[0],shB[1],0],[shB[0],shB[1],h],[1,.70,.25,1]);
    });
    // Equal-spacing reference guides are split into connected intervals. They never
    // bridge a concave notch, courtyard void or disconnected slice of the footprint.
    for(var gi=1;gi<5;gi++){
      var gx=minX+(maxX-minX)*gi/5,gy=minY+(maxY-minY)*gi/5;
      lineSegmentsInPolygon(0,gx,footprint).forEach(function(seg){appendLine(referenceGridLines,[seg[0][0],seg[0][1],0],[seg[1][0],seg[1][1],0],[.33,.88,.90,.94]);});
      lineSegmentsInPolygon(1,gy,footprint).forEach(function(seg){appendLine(referenceGridLines,[seg[0][0],seg[0][1],0],[seg[1][0],seg[1][1],0],[.33,.88,.90,.94]);});
    }
    // Repeat the same clearly-labelled equal-spacing reference guide at each actual storey datum.
    // These are visual coordination guides only, not surveyed structural axes or column centre-lines.
    var baseReferenceGrid=referenceGridLines.slice();
    for(var grLevel=1;grLevel<=floors;grLevel++)for(var gr=0;gr<baseReferenceGrid.length;gr+=14){
      appendLine(referenceGridLines,[baseReferenceGrid[gr],baseReferenceGrid[gr+1],grLevel*floorH],[baseReferenceGrid[gr+7],baseReferenceGrid[gr+8],grLevel*floorH],[.33,.88,.90,.94]);
    }
    function appendTypedArray(dst,src){for(var ai=0;ai<src.length;ai++)dst.push(src[ai]);}
    roomInteriorMeshes.forEach(function(a){appendTypedArray(mesh,a);});roomInteriorLines.forEach(function(a){appendTypedArray(lines,a);});
    function canonicalPolyList(list){return (list||[]).map(function(x){var p=Array.isArray(x)?x:(x&&x.points)||[];return p.map(function(v){return [Number(Number(v[0]).toFixed(6)),Number(Number(v[1]).toFixed(6))];});});}
    var catalogComponents=selectedComponents.map(function(c){return stableCatalogValue(c||{});});
    var catalogSelectionRevision=catalogSelectionFingerprint(catalogComponents);
    var componentVisualManifest=selectedComponents.map(function(c){
      var oneKinds=designKinds({components:[c]}),sourceStatus=String(c&&c.sourceStatus||'NOT_STATED'),family=String(c&&c.generatorFamily||'');
      var renderStatus=oneKinds.length?'SCHEMATIC OVERLAY MAPPED':'CATALOG RECORD RETAINED · NO GEOMETRY FAMILY';
      if(c&&c.group==='building')renderStatus='BUILDING PROFILE MAPPED';
      if(c&&c.group==='pile-foundation'){
        if(c.categoryId==='pile-load-transfer')renderStatus='ANNOTATION ONLY · NO PILE GEOMETRY GENERATED';
        else if(c.categoryId==='pile-group-layout'&&c.engineering&&c.engineering.drawingSupport!=='SUPPORTED_CONCEPT')renderStatus='HOLD · SPECIALIST / GLOBAL FOUNDATION MODEL REQUIRED';
        else if(c.categoryId==='pile-group-layout')renderStatus='SCHEMATIC PILE-GROUP OVERLAY · NOT CAPACITY DESIGN';
        else renderStatus='SCHEMATIC PILE-TYPE OVERLAY · NOT CONSTRUCTION DETAIL';
      }
      if(sourceStatus.indexOf('NAME_ONLY')>=0)renderStatus+=' · SOURCE DIMENSIONS NOT PROVIDED';
      if(c&&c.group==='future-structural')renderStatus+=' · COORDINATION VISUAL ONLY';
      return {id:String(c&&c.id||''),name:String(c&&c.name||'UNNAMED DESIGN'),group:String(c&&c.group||''),category:String(c&&c.category||''),categoryId:String(c&&c.categoryId||''),generatorFamily:family,sourceStatus:sourceStatus,source:String(c&&c.source||''),sourceSection:String(c&&c.sourceSection||''),pdfPage:c&&c.pdfPage!=null?c.pdfPage:null,visualKinds:oneKinds,renderStatus:renderStatus,renderBasis:'Current Section 01 canonical footprint, storey and layout geometry; schematic catalog-family overlay.'};
    });
    var recParts=catalogComponents;
    var nameOnlySourceCount=selectedComponents.filter(function(c){return String(c&&c.sourceStatus||'').indexOf('NAME_ONLY')>=0;}).length;
    var designGeometryWarnings=[];
    if(nameOnlySourceCount)designGeometryWarnings.push(nameOnlySourceCount+' selected catalogue record(s) are name-only; exact source dimensions / CAD details were not supplied.');
    if(poolOverlayStatus.indexOf('OMITTED')===0)designGeometryWarnings.push('Selected swimming pool schematic could not be placed inside the current plot boundary.');
    if(selectedComponents.some(function(c){return c&&c.group==='future-structural';}))designGeometryWarnings.push('Future structural catalogue geometry is a coordination visualization only; member sizing, FEM and code checks are not inferred.');
    if(selectedComponents.some(function(c){return c&&c.group==='pile-foundation';}))designGeometryWarnings.push('Pile catalogue choices are selection metadata / schematic overlays only; pile capacity, spacing, battered geometry and pile-cap design are not inferred by the Live 3D monitor.');
    if(selectedComponents.some(function(c){return c&&c.group==='pile-foundation'&&c.categoryId==='pile-group-layout'&&c.engineering&&c.engineering.drawingSupport!=='SUPPORTED_CONCEPT';}))designGeometryWarnings.push('Selected pile-group arrangement is blocked pending a specialist or global foundation model; no arrangement geometry is represented for that option.');
    if(r.plotGeometrySpecified===false)designGeometryWarnings.push('No plot / footprint geometry is specified; internal proxy geometry is visual-only.');
    if(stairFitStatus.indexOf('OMITTED')===0)designGeometryWarnings.push('Selected staircase was omitted because a complete generated stair model could not be verified inside the current footprint.');
    if(doorGeometryAudit.selected&&doorGeometryAudit.status.indexOf('APPLIED')!==0)designGeometryWarnings.push('Selected door opening could not be generated at the current facade / storey dimensions.');
    var designGeometryAudit={status:designGeometryWarnings.length?'PARTIAL · SOURCE / INPUT LIMITATIONS':'GEOMETRY CHECK PASS · CONCEPT ONLY',sourceNameOnlyRecordCount:nameOnlySourceCount,sourceRecordCount:selectedComponents.length,facade:{wallPanelsGenerated:true,windowOpeningCount:windowGeometrySchedule.length,windowWidthRangeM:windowGeometrySchedule.length?{min:Math.min.apply(null,windowGeometrySchedule.map(function(x){return x.widthM;})),max:Math.max.apply(null,windowGeometrySchedule.map(function(x){return x.widthM;}))}:null,windowHeightRangeM:windowGeometrySchedule.length?{min:Math.min.apply(null,windowGeometrySchedule.map(function(x){return x.heightM;})),max:Math.max.apply(null,windowGeometrySchedule.map(function(x){return x.heightM;}))}:null,door:doorGeometryAudit},staircase:{fitStatus:stairFitStatus,actualVerticesWithinFootprint:stairGeometryContained,placement:stairPlacement},structural:{status:structuralGridStatus,source:structuralGridSource,validatedColumnCentreCount:structuralGridNodeCount},warnings:designGeometryWarnings,classification:'PARAMETRIC CONCEPT GEOMETRY · NOT BIM / FEM / CONSTRUCTION APPROVAL'};
    var revisionPayload={
      schema:'TVX_MODEL_REVISION_167_CANONICAL_PARAMETRIC_GEOMETRY',shape:r.shape||'',modelGeometry:r.modelGeometry||'',plotGeometrySpecified:r.plotGeometrySpecified!==false,footprintEngineeringFingerprint:r.footprintEngineeringAnalysis?.geometryFingerprint||'',footprintEngineeringStatus:r.footprintEngineeringAnalysis?.status||'NOT_ASSESSED',
      sitePoints:points.map(function(p){return [Number(p[0].toFixed(6)),Number(p[1].toFixed(6))];}),generatedFootprint:footprint.map(function(p){return [Number(p[0].toFixed(6)),Number(p[1].toFixed(6))];}),coverage:Number(coverage.toFixed(6)),footprintCoverageActual:Number(footprintBuild.coverageActual.toFixed(6)),insetDistanceM:Number(footprintBuild.insetDistanceM.toFixed(6)),
      floors:floors,inputDimensions:{a:r.dimA??null,b:r.dimB??null,unit:r.unit||'m'},plotAreaM2:Number.isFinite(Number(r.plotArea))?Number(r.plotArea):null,plotPerimeterM:Number.isFinite(Number(r.perimeter))?Number(r.perimeter):null,grossFloorAreaM2:Number.isFinite(Number(r.gfa))?Number(r.gfa):null,far:Number.isFinite(Number(r.far))?Number(r.far):null,floorHeightM:Number(floorH.toFixed(6)),heightM:Number(h.toFixed(6)),buildingUse:r.buildingUse||'',layoutStyle:r.layoutStyle||'',
      dimensionSource:r.autoAssumptions&&r.autoAssumptions.source||'UNSPECIFIED',components:recParts,catalogSelectionRevision:catalogSelectionRevision,componentVisualManifest:componentVisualManifest,designGeometryAudit:designGeometryAudit,
      profile:{buildingProfile:buildingProfile,appliedBuildingProfile:appliedBuildingProfile,conformingProfileStatus:conformingProfileStatus,stairType:stairType,stairName:stairName,windowType:windowType,windowName:windowName},
      layout:planLayout?{footprint:canonicalPolyList([planLayout.footprintPoints])[0],zones:(planLayout.zones||[]).map(function(z){return [z.label||'',z.role||'',canonicalPolyList([z.points||[]])[0]];}),cores:(planLayout.corePolygons||[]).map(function(z){return [z.label||'',canonicalPolyList([z.points||[]])[0]];}),corridors:(planLayout.corridorPolygons||[]).map(function(z){return [z.label||'',canonicalPolyList([z.points||[]])[0]];}),voids:(planLayout.voids||[]).map(function(z){return [z.label||'',canonicalPolyList([z.points||[]])[0]];}),green:(planLayout.greenPolygons||[]).map(function(z){return [z.label||'',canonicalPolyList([z.points||[]])[0]];}),grid:(planLayout.gridLines||[]).map(function(pair){return (pair||[]).map(function(v){return [Number(Number(v[0]).toFixed(6)),Number(Number(v[1]).toFixed(6))];});})}:null
    };
    var revisionText=JSON.stringify(revisionPayload),hash=2166136261;for(var ri=0;ri<revisionText.length;ri++){hash^=revisionText.charCodeAt(ri);hash=Math.imul(hash,16777619);}var modelRevision='TVX167-'+('00000000'+(hash>>>0).toString(16)).slice(-8);
    var geometrySignature=modelRevision;
    return {mesh:new Float32Array(mesh),lines:new Float32Array(lines),height:h,floors:floors,plot:plot,footprint:footprint,componentKinds:kinds,
      foundationMesh:foundationMesh,foundationLines:foundationLines,structuralMesh:structuralMesh,structuralLines:structuralLines,
      analysisMesh:new Float32Array(0),mepMesh:new Float32Array(0),reinforcementMesh:new Float32Array(0),telemetryLinked:false,
      floorPlateMeshes:floorPlateMeshes,floorOutlineLines:floorOutlineLines,explodedFloorMeshes:explodedFloorMeshes,explodedFloorLines:explodedFloorLines,
      floorProgramMeshes:floorProgramMeshes,floorProgramLines:floorProgramLines,explodedProgramMeshes:explodedProgramMeshes,explodedProgramLines:explodedProgramLines,
      roomInteriorMeshes:roomInteriorMeshes,roomInteriorLines:roomInteriorLines,explodedRoomInteriorMeshes:explodedRoomInteriorMeshes,explodedRoomInteriorLines:explodedRoomInteriorLines,roomGeometryFloors:roomGeometryFloors,roomGeometryAvailable:roomGeometryFloors.length>0,roomGeometryStatus:roomGeometryFloors.length?'SCHEMATIC INTERIOR ROOM GEOMETRY LOADED':'ROOM GEOMETRY HOLD · FRESH FLOOR PROGRAMME REQUIRED',
      sectionCutLines:new Float32Array(sectionCutLines),referenceGridLines:new Float32Array(referenceGridLines),
      buildingProfile:buildingProfile,appliedBuildingProfile:appliedBuildingProfile,buildingConceptApplied:!!buildingName,catalogSelectionRevision:catalogSelectionRevision,catalogComponents:catalogComponents,componentVisualManifest:componentVisualManifest,conformingProfileStatus:conformingProfileStatus,buildingName:buildingName||'SECTION 01 BASE MASSING',staircaseType:stairType,staircaseName:stairName,windowType:windowType,windowName:windowName,designGeometryAudit:designGeometryAudit,stairPlacement:stairPlacement,structuralGridNodeCount:structuralGridNodeCount,structuralGridSource:structuralGridSource,structuralGridStatus:structuralGridStatus,doorGeometryAudit:doorGeometryAudit,windowGeometrySchedule:windowGeometrySchedule,
      geometrySignature:geometrySignature,modelRevision:modelRevision,sourceCreatedAt:String(r.createdAt||''),unifiedModelRevision:canonicalModel&&canonicalModel.revision||null,unifiedModelSchemaVersion:canonicalModel&&canonicalModel.schemaVersion||null,unifiedModelSourceBasis:canonicalModel&&canonicalModel.sourceBasis||null,unifiedModelValidation:canonicalModel&&canonicalModel.validation||null,unifiedModelGeometryLink:canonicalModel?canonicalGeometryLink:{status:'LEGACY FALLBACK · CANONICAL MODEL API UNAVAILABLE'},programLayoutAvailable:!!(planLayout&&planLayout.footprintPoints&&planLayout.footprintPoints.length===footprint.length),programZoneCount:planLayout&&planLayout.zones?planLayout.zones.length:0,
      footprintShape:String(r.shape||r.modelGeometry||'rectangle'),footprintVertexCount:footprint.length,footprintEngineeringAnalysis:r.footprintEngineeringAnalysis||null,
      footprintGeometryValidation:'PASS · '+footprintBuild.method,stairFitStatus:stairFitStatus,podiumFitStatus:podiumFitStatus,clippedOverlayTriangles:clippedOverlayTriangles,clippedOverlayLines:clippedOverlayLines,rejectedProgramPolygons:rejectedProgramPolygons,rejectedRoomWallSegments:rejectedRoomWallSegments,footprintCoverageTarget:footprintBuild.coverageTarget,footprintCoverageActual:footprintBuild.coverageActual,footprintAreaM2:footprintBuild.footprintArea,footprintTargetAreaM2:footprintBuild.targetFootprintArea,footprintInsetDistanceM:footprintBuild.insetDistanceM,footprintInsetAreaError:footprintBuild.areaRelativeError,
      footprintTessellationStatus:footprintTessellation&&footprintTessellation.ok?'PASS · '+footprintTessellation.triangles.length+' TRIANGLES · '+footprintTessellation.method:'OUTLINE ONLY · '+String(footprintTessellation&&footprintTessellation.reason||'Tessellator unavailable'),
      plotTessellationStatus:plotFillStatus&&plotFillStatus.ok?'PASS · '+plotFillStatus.triangleCount+' TRIANGLES':'OUTLINE ONLY · '+String(plotFillStatus&&plotFillStatus.reason||'Tessellator unavailable'),
      roofTessellationStatus:roofFillStatus&&roofFillStatus.ok?'PASS · '+roofFillStatus.triangleCount+' TRIANGLES':'OUTLINE ONLY · '+String(roofFillStatus&&roofFillStatus.reason||'Tessellator unavailable'),
      plotGeometrySpecified:r.plotGeometrySpecified!==false,inputDimensionA:Number.isFinite(Number(r.dimA))?Number(r.dimA):null,inputDimensionB:Number.isFinite(Number(r.dimB))?Number(r.dimB):null,dimensionUnits:String(r.unit||'m'),plotAreaM2:Number.isFinite(Number(r.plotArea))?Number(r.plotArea):null,plotPerimeterM:Number.isFinite(Number(r.perimeter))?Number(r.perimeter):null,grossFloorAreaM2:Number.isFinite(Number(r.gfa))?Number(r.gfa):null,far:Number.isFinite(Number(r.far))?Number(r.far):null,glazingRatioPercent:Number.isFinite(Number(r.glazingRatio))?Number(r.glazingRatio):null,dimensionSource:String(r.autoAssumptions&&r.autoAssumptions.source||'UNSPECIFIED'),
      geometryBasis:'SECTION 01 CURRENT PROJECT SNAPSHOT + PLAN-LAYOUT OVERLAY + SELECTED-COMPONENT SCHEMATIC · NOT CONSTRUCTION GEOMETRY',
      radius:Math.max(sx*.5,sy*.5,h*.52,5),target:[0,0,h*.43],floorHeight:floorH};
  }

  function compileShader(gl, type, source) {
    var sh=gl.createShader(type); gl.shaderSource(sh,source); gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){var msg=gl.getShaderInfoLog(sh)||'Shader compile failed';gl.deleteShader(sh);throw new Error(msg);}
    return sh;
  }
  var VISUAL_QUALITY_PROFILES={
    HIGH_QUALITY:{label:'HIGH QUALITY',maxDpr:1.65,pixelBudget:3200000,lighting:.82},
    BALANCED:{label:'BALANCED',maxDpr:1.35,pixelBudget:2400000,lighting:.68},
    FIELD_PERFORMANCE:{label:'FIELD PERFORMANCE',maxDpr:1.05,pixelBudget:1450000,lighting:.48},
    LOW_END_DEVICE:{label:'LOW-END FALLBACK',maxDpr:.90,pixelBudget:850000,lighting:.32}
  };
  function currentVisualProfile(){return VISUAL_QUALITY_PROFILES[state.visualQuality]||VISUAL_QUALITY_PROFILES.BALANCED;}
  function buildTriangleNormals(mesh){
    if(!mesh||!mesh.length)return EMPTY_FLOAT_ARRAY;
    var vertexCount=Math.floor(mesh.length/7),usable=vertexCount-(vertexCount%3),out=new Float32Array(usable*3),oi=0;
    for(var i=0;i+20<mesh.length;i+=21){
      var ax=mesh[i],ay=mesh[i+1],az=mesh[i+2],bx=mesh[i+7],by=mesh[i+8],bz=mesh[i+9],cx=mesh[i+14],cy=mesh[i+15],cz=mesh[i+16];
      var abx=bx-ax,aby=by-ay,abz=bz-az,acx=cx-ax,acy=cy-ay,acz=cz-az;
      var nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx,len=Math.hypot(nx,ny,nz);
      if(!(len>1e-12)){nx=0;ny=0;nz=1;}else{nx/=len;ny/=len;nz/=len;}
      for(var v=0;v<3;v++){out[oi++]=nx;out[oi++]=ny;out[oi++]=nz;}
    }
    return oi===out.length?out:out.subarray(0,oi);
  }
  function setVisualQuality(profile){
    var key=String(profile||'').toUpperCase().replace(/[ -]+/g,'_');
    if(!VISUAL_QUALITY_PROFILES[key])return {ok:false,quality:state.visualQuality,available:Object.keys(VISUAL_QUALITY_PROFILES)};
    state.visualQuality=key;resize();if(state.model){applyViewBuffers();draw();}
    return {ok:true,quality:key,label:currentVisualProfile().label,pixelRatio:state.pixelRatio};
  }
  function getVisualQuality(){return {quality:state.visualQuality,profile:currentVisualProfile(),normalLighting:state.normalLighting,webgl:!!state.gl};}
  function initGL(canvas) {
    var gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'}) ||
      canvas.getContext('experimental-webgl',{alpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
    if(!gl) throw new Error('This browser/device did not provide WebGL 1.');
    var vs=compileShader(gl,gl.VERTEX_SHADER,'attribute vec3 aPosition; attribute vec4 aColor; attribute vec3 aNormal; uniform mat4 uMvp; varying vec4 vColor; varying vec3 vNormal; void main(){gl_Position=uMvp*vec4(aPosition,1.0);vColor=aColor;vNormal=aNormal;}');
    var fs=compileShader(gl,gl.FRAGMENT_SHADER,'precision mediump float; varying vec4 vColor; varying vec3 vNormal; uniform float uOpacity; uniform float uLighting; void main(){float ndl=abs(dot(normalize(vNormal),normalize(vec3(-0.42,0.58,0.70))));float shade=mix(1.0,0.58+0.42*ndl,uLighting);vec3 lit=vColor.rgb*shade+vec3(0.018*uLighting);gl_FragColor=vec4(lit,vColor.a*uOpacity);}');
    var program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'WebGL program link failed');
    gl.deleteShader(vs);gl.deleteShader(fs);
    state.gl=gl;state.program=program;
    state.meshBuffer=gl.createBuffer();state.lineBuffer=gl.createBuffer();state.interactionBuffer=gl.createBuffer();state.normalBuffer=gl.createBuffer();
    state.uploadedMesh=null;state.uploadedLines=null;state.uploadedInteractionLines=null;state.uploadedNormals=null;
    state.locations={pos:gl.getAttribLocation(program,'aPosition'),color:gl.getAttribLocation(program,'aColor'),normal:gl.getAttribLocation(program,'aNormal'),mvp:gl.getUniformLocation(program,'uMvp'),opacity:gl.getUniformLocation(program,'uOpacity'),lighting:gl.getUniformLocation(program,'uLighting')};
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);return gl;
  }
  function upload(gl,buffer,data) { gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW); }
  function bindBuffer(gl,buffer,loc){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(loc.color);gl.vertexAttribPointer(loc.color,4,gl.FLOAT,false,28,12);}
  function bindNormals(gl,buffer,loc){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc.normal);gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,12,0);}
  function resize() {
    if(!state.canvas||!state.stage||!state.stage.isConnected)return false;
    var rect=state.stage.getBoundingClientRect();
    // A hidden/transitioning dock must not be forced to an artificial 320x250 canvas.
    var w=Math.round(rect.width||0),h=Math.round(rect.height||0);
    if(w<160||h<120)return false;
    var profile=currentVisualProfile();var dpr=Math.min(window.devicePixelRatio||1,profile.maxDpr);
    var pixelBudget=profile.pixelBudget,requestedPixels=w*h*dpr*dpr;
    if(requestedPixels>pixelBudget)dpr=Math.max(.65,Math.sqrt(pixelBudget/Math.max(1,w*h)));
    var pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
    if(state.canvas.width===pw&&state.canvas.height===ph){state.pixelRatio=dpr;return false;}
    state.canvas.width=pw;state.canvas.height=ph;
    state.width=pw;state.height=ph;state.pixelRatio=dpr;
    if(state.gl)state.gl.viewport(0,0,pw,ph);
    return true;
  }
  function scheduleResize(){
    if(state.resizeRaf)return;
    state.resizeRaf=requestAnimationFrame(function(){
      state.resizeRaf=0;
      if(!state.canvas||!state.stage||document.hidden)return;
      // Resize is a visual invalidation, not a reason to paint synchronously.
      // Route it through the shared frame scheduler to avoid racing Auto Rotate.
      if(resize())draw();
    });
  }
  function cameraMatrix() {
    var m=state.model, radius=m?m.radius:20, target=state.focusTarget|| (m?m.target:[0,0,4]);
    var distance=radius*3.35/state.zoom, cp=Math.cos(state.pitch), sp=Math.sin(state.pitch);
    var eye=[target[0]+distance*cp*Math.sin(state.yaw),target[1]+distance*cp*Math.cos(state.yaw),target[2]+distance*sp];
    var proj=perspective(42*Math.PI/180,Math.max(.6,state.width/Math.max(1,state.height)),.1,distance*12+radius*6);
    return multiply(proj,lookAt(eye,target,[0,0,1]));
  }
  function inverseMatrix4(a){
    // Gauss-Jordan inversion avoids a hidden dependency on glMatrix/Three.js.
    var m=[],r,c;for(r=0;r<4;r++){m[r]=[];for(c=0;c<4;c++)m[r][c]=a[c*4+r];for(c=0;c<4;c++)m[r][4+c]=r===c?1:0;}
    for(c=0;c<4;c++){var pivot=c;for(r=c+1;r<4;r++)if(Math.abs(m[r][c])>Math.abs(m[pivot][c]))pivot=r;if(Math.abs(m[pivot][c])<1e-12)return null;if(pivot!==c){var tmp=m[c];m[c]=m[pivot];m[pivot]=tmp;}var div=m[c][c];for(var j=0;j<8;j++)m[c][j]/=div;for(r=0;r<4;r++)if(r!==c){var f=m[r][c];for(var k=0;k<8;k++)m[r][k]-=f*m[c][k];}}
    var out=new Float32Array(16);for(r=0;r<4;r++)for(c=0;c<4;c++)out[c*4+r]=m[r][4+c];return out;
  }
  function transform4(m,v){return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*v[3],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*v[3],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*v[3],m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15]*v[3]];}
  function normalize3(v){var l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];}
  function makePickRay(clientX,clientY){var rect=state.canvas&&state.canvas.getBoundingClientRect?state.canvas.getBoundingClientRect():null;if(!rect||rect.width<=0||rect.height<=0)return null;var inv=inverseMatrix4(cameraMatrix());if(!inv)return null;var x=((clientX-rect.left)/rect.width)*2-1,y=1-((clientY-rect.top)/rect.height)*2,n=transform4(inv,[x,y,-1,1]),f=transform4(inv,[x,y,1,1]);if(Math.abs(n[3])<1e-10||Math.abs(f[3])<1e-10)return null;var near=[n[0]/n[3],n[1]/n[3],n[2]/n[3]],far=[f[0]/f[3],f[1]/f[3],f[2]/f[3]];return {origin:near,direction:normalize3(sub(far,near)),rect:rect};}
  function rayTriangle(origin,dir,a,b,c){var e1=sub(b,a),e2=sub(c,a),h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-9)return null;var inv=1/det,sv=sub(origin,a),u=inv*dot(sv,h);if(u<0||u>1)return null;var q=cross(sv,e1),v=inv*dot(dir,q);if(v<0||u+v>1)return null;var t=inv*dot(e2,q);if(t<1e-7)return null;return {t:t,point:[origin[0]+dir[0]*t,origin[1]+dir[1]*t,origin[2]+dir[2]*t]};}
  function projectClient(p,rect){if(!state.gl&&state.model){var cw=state.canvas.width||rect.width,ch=state.canvas.height||rect.height,dpr=cw/Math.max(1,rect.width),scale=Math.min(cw*.32/Math.max(state.model.radius,1),ch*.52/Math.max(state.model.radius+state.model.height*.45,1)),ca=Math.cos(state.yaw),sa=Math.sin(state.yaw),x=p[0]*ca-p[1]*sa,y=p[0]*sa+p[1]*ca,px=cw*.5+x*scale,py=ch*.69-y*scale*.48-p[2]*scale*(.55+state.pitch*.2);return {x:rect.left+px/dpr,y:rect.top+py/dpr,z:p[2]};}var clip=transform4(cameraMatrix(),[p[0],p[1],p[2],1]);if(clip[3]<=1e-8)return null;var nx=clip[0]/clip[3],ny=clip[1]/clip[3];return {x:rect.left+(nx+1)*.5*rect.width,y:rect.top+(1-ny)*.5*rect.height,z:clip[2]/clip[3]};}
  function pointInScreenTriangle(px,py,a,b,c){var den=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(den)<1e-8)return false;var u=((b.y-c.y)*(px-c.x)+(c.x-b.x)*(py-c.y))/den,v=((c.y-a.y)*(px-c.x)+(a.x-c.x)*(py-c.y))/den,w=1-u-v;return u>=-1e-4&&v>=-1e-4&&w>=-1e-4;}
  function fallbackTrianglePick(clientX,clientY,rect){var arr=state.activeMesh||[],best=null;for(var i=0;i+20<arr.length;i+=21){var pa=projectClient([arr[i],arr[i+1],arr[i+2]],rect),pb=projectClient([arr[i+7],arr[i+8],arr[i+9]],rect),pc=projectClient([arr[i+14],arr[i+15],arr[i+16]],rect);if(!pa||!pb||!pc||!pointInScreenTriangle(clientX,clientY,pa,pb,pc))continue;var z=(arr[i+2]+arr[i+9]+arr[i+16])/3;if(!best||z>best.depth)best={point:[(arr[i]+arr[i+7]+arr[i+14])/3,(arr[i+1]+arr[i+8]+arr[i+15])/3,z],index:i/21,kind:'2.5D projected surface triangle',depth:z};}return best;}
  function pointSegmentDistance(px,py,a,b){var dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=len?clamp(((px-a.x)*dx+(py-a.y)*dy)/len,0,1):0,x=a.x+t*dx,y=a.y+t*dy;return {distance:Math.hypot(px-x,py-y),t:t,x:x,y:y};}
  function linePick(clientX,clientY,ray){var arr=state.activeLines||[],rect=ray.rect,best=null;for(var i=0;i+13<arr.length;i+=14){var a=[arr[i],arr[i+1],arr[i+2]],b=[arr[i+7],arr[i+8],arr[i+9]],pa=projectClient(a,rect),pb=projectClient(b,rect);if(!pa||!pb)continue;var d=pointSegmentDistance(clientX,clientY,pa,pb);if(d.distance<=11&&(!best||d.distance<best.screenDistance)){best={point:[a[0]+(b[0]-a[0])*d.t,a[1]+(b[1]-a[1])*d.t,a[2]+(b[2]-a[2])*d.t],screenDistance:d.distance,index:i/14,kind:'Model line / reference edge'};}}return best;}
  function selectionFloor(point){var m=state.model;if(!m)return 0;if(state.mode==='individual-floor')return state.floorIndex;if(state.mode==='exploded-floor')return clamp(Math.round(point[2]/Math.max(.01,m.floorHeight*1.34)),0,m.floors);return clamp(Math.round(Math.max(0,point[2])/Math.max(.01,m.floorHeight)),0,m.floors);}
  function emitSelection(){try{window.dispatchEvent(new CustomEvent('tvx:live3d-selection',{detail:{selection:getSelection(),measurement:state.measurement,measureArmed:state.measureArmed}}));}catch(_){}}
  function selectAt(clientX,clientY){
    if(!state.model||!state.canvas)return null;var ray=state.gl?makePickRay(clientX,clientY):{rect:state.canvas.getBoundingClientRect()},arr=state.activeMesh||[],best=null;if(!ray)return null;
    if(state.gl){for(var i=0;i+20<arr.length;i+=21){var a=[arr[i],arr[i+1],arr[i+2]],b=[arr[i+7],arr[i+8],arr[i+9]],c=[arr[i+14],arr[i+15],arr[i+16]],hit=rayTriangle(ray.origin,ray.direction,a,b,c);if(hit&&(!best||hit.t<best.t))best={point:hit.point,t:hit.t,index:i/21,kind:'3D surface triangle'};}}else{best=fallbackTrianglePick(clientX,clientY,ray.rect);}
    if(!best)best=linePick(clientX,clientY,ray);if(!best)return null;
    var p=best.point,fl=selectionFloor(p),mode=state.mode,kind=best.kind;
    if(best.kind==='3D surface triangle'){
      if(['individual-floor','exploded-floor','construction-sequence'].includes(mode))kind='Floor plate / massing surface proxy';
      else if(p[2]<-.05&&state.model.componentKinds.indexOf('foundation')>=0)kind='Selected foundation concept component';
      else if(p[2]<0)kind='Site / ground surface';
      else if(state.model.componentKinds.some(function(k){return ['frame','column','beam','slab','structural'].indexOf(k)>=0;}))kind='Concept building surface (structural components may be schematic)';
    }
    state.selection={kind:kind,index:best.index,point:p.slice(),floorIndex:fl,floorLabel:fl===0?'Ground / Datum':'Level '+String(fl).padStart(2,'0'),mode:mode,units:'m',geometryBasis:state.model.geometryBasis||'Section 01 concept geometry',componentKinds:state.model.componentKinds.slice(),pickedAt:new Date().toISOString()};
    if(state.measureArmed){if(!state.measureStartPoint){state.measureStartPoint=p.slice();state.measurement=null;}else{var q=state.measureStartPoint;state.measurement={from:q.slice(),to:p.slice(),distanceM:Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]),basis:'3D distance between two selected concept-geometry points',units:'m'};state.measureStartPoint=null;state.measureArmed=false;}}
    applyViewBuffers();draw();emitSelection();return getSelection();
  }
  function getSelection(){if(!state.selection)return null;return Object.assign({},state.selection,{point:state.selection.point.slice(),componentKinds:state.selection.componentKinds.slice()});}
  function performSelectionAction(action){
    if(action==='clear'){state.selection=null;state.measureStartPoint=null;state.measurement=null;state.measureArmed=false;applyViewBuffers();draw();emitSelection();return true;}
    if(action==='measure'){state.measureArmed=true;state.measureStartPoint=null;state.measurement=null;emitSelection();return true;}
    if(action==='reset'){reset();return true;}
    if(!state.selection)return false;
    if(action==='focus'){state.focusTarget=state.selection.point.slice();state.zoom=clamp(Math.max(state.zoom,1.42),.42,3.2);draw();return true;}
    if(action==='isolate-floor'){var old=state.selection;state.mode='individual-floor';state.floorIndex=old.floorIndex;state.selection=old;state.focusTarget=old.point.slice();applyViewBuffers();var badge=el('tvxLive3dModeBadge');if(badge)badge.textContent='INDIVIDUAL FLOOR VIEW';draw();status('SELECTED FLOOR ISOLATED · '+old.floorLabel);emitSelection();try{window.dispatchEvent(new CustomEvent('tvx:live3d-mode-changed',{detail:{mode:'individual-floor',floorIndex:old.floorIndex}}));}catch(_){}return true;}
    return false;
  }
  function modeAvailability(mode){var m=state.model;if(!m)return 'WAITING FOR MODEL';if(mode==='foundation')return m.foundationMesh&&m.foundationMesh.length?'CONCEPT FOUNDATION COMPONENT LOADED':'NO FOUNDATION GEOMETRY LINKED';if(mode==='structural-frame')return m.structuralMesh&&m.structuralMesh.length?'SELECTED STRUCTURAL COMPONENT PROXY':'NO STRUCTURAL COMPONENT GEOMETRY LINKED';if(mode==='engineering-analysis')return m.analysisMesh&&m.analysisMesh.length?'LINKED ANALYSIS RESULT':'NO VERIFIED 3D SOLVER RESULT LINKED';if(mode==='mep-coordination')return m.mepMesh&&m.mepMesh.length?'LINKED MEP ROUTING MODEL':'NO MEP ROUTING MODEL LINKED';if(mode==='reinforcement-detail')return m.reinforcementMesh&&m.reinforcementMesh.length?'LINKED REINFORCEMENT MODEL':'NO REINFORCEMENT MODEL LINKED';if(mode==='digital-twin')return m.telemetryLinked?'LIVE TELEMETRY LINKED':'STATIC CONCEPT · NO LIVE TELEMETRY';if(mode==='section-cut')return 'SECTION INDICATOR ONLY · NO BOOLEAN CLIPPING';if(mode==='structural-grid')return 'REFERENCE GRID ONLY · NOT SURVEYED AXES';if(mode==='material-facade')return 'CONCEPT FACADE · NO VERIFIED MATERIAL SCHEDULE';if(mode==='exploded-floor'||mode==='individual-floor'||mode==='construction-sequence')return (m.programLayoutAvailable?'FLOOR PLATE + FUNCTIONAL ZONE OVERLAYS':'FLOOR PLATE PROXY · PROGRAM LAYOUT UNAVAILABLE')+' · SHARED REPRESENTATIVE FLOOR · VOIDS OUTLINE ONLY';return 'CONCEPT VIEW LOADED';}
  function drawGL() {
    var gl=state.gl;if(!gl||!state.program||!state.model)return;
    gl.viewport(0,0,state.width,state.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(state.program);
    gl.uniformMatrix4fv(state.locations.mvp,false,cameraMatrix());
    var mode=state.mode,opacity=mode==='glass'?.68:mode==='solid'?1:mode==='xray'?.24:mode==='section-cut'?.42:mode==='structural-grid'?.23:mode==='foundation'?1:mode==='structural-frame'?1:mode==='digital-twin'?.86:mode==='material-facade'?1:.92;
    if(state.model.meshCount){
      bindBuffer(gl,state.meshBuffer,state.locations);
      if(state.normalBuffer&&state.uploadedNormals){bindNormals(gl,state.normalBuffer,state.locations);gl.uniform1f(state.locations.lighting,state.normalLighting?currentVisualProfile().lighting:0);}
      else{gl.disableVertexAttribArray(state.locations.normal);gl.vertexAttrib3f(state.locations.normal,0,0,1);gl.uniform1f(state.locations.lighting,0);}
      gl.uniform1f(state.locations.opacity,opacity);
      if(mode==='glass'||mode==='xray'||mode==='section-cut'||mode==='structural-grid')gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES,0,state.model.meshCount);
      if(mode==='glass'||mode==='xray'||mode==='section-cut'||mode==='structural-grid')gl.depthMask(true);
    }
    gl.disableVertexAttribArray(state.locations.normal);gl.vertexAttrib3f(state.locations.normal,0,0,1);gl.uniform1f(state.locations.lighting,0);
    bindBuffer(gl,state.lineBuffer,state.locations);gl.uniform1f(state.locations.opacity,1);if(state.model.lineCount)gl.drawArrays(gl.LINES,0,state.model.lineCount);
    if(state.interactionLineCount&&state.interactionBuffer){bindBuffer(gl,state.interactionBuffer,state.locations);gl.uniform1f(state.locations.opacity,1);if(state.interactionLineCount)gl.drawArrays(gl.LINES,0,state.interactionLineCount);}
  }

  function drawFallback() {
    var c=state.canvas,ctx=state.ctx2d,m=state.model;if(!c||!ctx||!m)return;
    var w=c.width,h=c.height,dpr=state.pixelRatio||1;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    var bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#061a2b');bg.addColorStop(.6,'#0b2a3e');bg.addColorStop(1,'#061321');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(89,183,210,.13)';ctx.lineWidth=Math.max(1,dpr);for(var gx=0;gx<w;gx+=48*dpr){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,h);ctx.stroke()}for(var gy=0;gy<h;gy+=42*dpr){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(w,gy);ctx.stroke()}
    var scale=Math.min(w*.32/Math.max(m.radius,1),h*.52/Math.max(m.radius+m.height*.45,1)),cx=w*.5,cy=h*.69,ca=Math.cos(state.yaw),sa=Math.sin(state.yaw),pitch=state.pitch;
    function project(p){var x=p[0]*ca-p[1]*sa,y=p[0]*sa+p[1]*ca;return [cx+x*scale,cy-y*scale*.48-p[2]*scale*(.55+pitch*.2)];}
    function drawFieldOverlay(){var a=state.fieldOverlayLines||[];for(var fi=0;fi+13<a.length;fi+=14){var pa=project([a[fi],a[fi+1],a[fi+2]]),pb=project([a[fi+7],a[fi+8],a[fi+9]]);ctx.strokeStyle='rgba('+Math.round(a[fi+3]*255)+','+Math.round(a[fi+4]*255)+','+Math.round(a[fi+5]*255)+','+Math.max(.15,Math.min(1,a[fi+6]))+')';ctx.lineWidth=2*dpr;ctx.beginPath();ctx.moveTo(pa[0],pa[1]);ctx.lineTo(pb[0],pb[1]);ctx.stroke();}}
    var modeNotice=modeAvailability(state.mode),noLinked=['engineering-analysis','mep-coordination','reinforcement-detail'].indexOf(state.mode)>=0||(state.mode==='foundation'&&!(m.foundationMesh&&m.foundationMesh.length))||(state.mode==='structural-frame'&&!(m.structuralMesh&&m.structuralMesh.length))||(state.mode==='digital-twin'&&!m.telemetryLinked);
    if(noLinked){drawFieldOverlay();ctx.fillStyle='#f0c27b';ctx.font='700 '+(14*dpr)+'px system-ui';ctx.fillText(String(state.mode).toUpperCase().replace(/-/g,' '),18*dpr,78*dpr);ctx.fillStyle='#d6e7ee';ctx.font='600 '+(11*dpr)+'px system-ui';ctx.fillText(modeNotice,18*dpr,100*dpr);ctx.fillText('No unsupported geometry or analysis result has been fabricated.',18*dpr,120*dpr);return;}
    if(state.mode==='foundation'||state.mode==='structural-frame'){
      var fm=state.activeMesh||[],fln=state.activeLines||[];for(var mi=0;mi+20<fm.length;mi+=21){var triPts=[[fm[mi],fm[mi+1],fm[mi+2]],[fm[mi+7],fm[mi+8],fm[mi+9]],[fm[mi+14],fm[mi+15],fm[mi+16]]],rgb=[fm[mi+3],fm[mi+4],fm[mi+5]],pp=triPts.map(project);ctx.beginPath();ctx.moveTo(pp[0][0],pp[0][1]);ctx.lineTo(pp[1][0],pp[1][1]);ctx.lineTo(pp[2][0],pp[2][1]);ctx.closePath();ctx.fillStyle='rgba('+Math.round(rgb[0]*255)+','+Math.round(rgb[1]*255)+','+Math.round(rgb[2]*255)+',.80)';ctx.fill();ctx.strokeStyle='rgba(190,230,240,.45)';ctx.stroke();}for(var li=0;li+13<fln.length;li+=14){var la=project([fln[li],fln[li+1],fln[li+2]]),lb=project([fln[li+7],fln[li+8],fln[li+9]]);ctx.strokeStyle='#f0c27b';ctx.beginPath();ctx.moveTo(la[0],la[1]);ctx.lineTo(lb[0],lb[1]);ctx.stroke();}ctx.fillStyle='#d8f8ff';ctx.font='700 '+(14*dpr)+'px system-ui';ctx.fillText(String(state.mode).toUpperCase().replace(/-/g,' '),18*dpr,28*dpr);ctx.fillStyle='#83b9ca';ctx.font='600 '+(10*dpr)+'px ui-monospace,monospace';ctx.fillText(modeNotice,18*dpr,47*dpr);return;
    }
    function path(poly,fill,stroke){ctx.beginPath();poly.forEach(function(p,i){var q=project(p);if(!i)ctx.moveTo(q[0],q[1]);else ctx.lineTo(q[0],q[1]);});ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2*dpr;ctx.stroke()}}
    path(m.plot.map(function(p){return [p[0],p[1],0];}),'rgba(39,129,157,.08)','rgba(94,211,231,.55)');
    var mode=state.mode,low=m.footprint.map(function(p){return [p[0],p[1],0]}),top=m.footprint.map(function(p){return [p[0],p[1],m.height]});
    if(mode==='exploded-floor'||mode==='individual-floor'||mode==='construction-sequence'){
      var start=mode==='individual-floor'?state.floorIndex:0,end=mode==='individual-floor'?state.floorIndex:(mode==='construction-sequence'?state.floorIndex:m.floors),gap=mode==='exploded-floor'?1.34:1;
      for(var fl=start;fl<=end;fl++){var z=(mode==='exploded-floor'?fl*gap:fl)*m.floorHeight,poly=m.footprint.map(function(p){return [p[0],p[1],z];});path(poly,mode==='individual-floor'?'rgba(71,181,204,.22)':'rgba(71,181,204,.12)',fl===end?'#f2c47d':'rgba(130,227,240,.86)');}
    }else{
      for(var i=0;i<low.length;i++){var j=(i+1)%low.length;var faceFill=mode==='wire'?'rgba(0,0,0,0)':mode==='xray'?'rgba(35,146,180,.16)':mode==='section-cut'?'rgba(35,146,180,.28)':(i%2?'rgba(25,111,143,.72)':'rgba(34,152,176,.63)');path([low[i],low[j],top[j],top[i]],faceFill,'rgba(130,227,240,.72)');}
      path(top,mode==='wire'?'rgba(0,0,0,0)':'rgba(83,205,222,.36)','#a8f3ff');
      ctx.strokeStyle='rgba(182,239,247,.55)';ctx.lineWidth=1*dpr;for(var f=1;f<m.floors;f++){var z=m.height*f/m.floors;for(var q=0;q<low.length;q++){var k=(q+1)%low.length;var a=project([low[q][0],low[q][1],z]),b=project([low[k][0],low[k][1],z]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}}
      if(mode==='structural-grid'&&m.referenceGridLines){ctx.strokeStyle='#55e1d3';ctx.setLineDash([5*dpr,4*dpr]);for(var rg=0;rg<m.referenceGridLines.length;rg+=14){var ra=project([m.referenceGridLines[rg],m.referenceGridLines[rg+1],m.referenceGridLines[rg+2]]),rb=project([m.referenceGridLines[rg+7],m.referenceGridLines[rg+8],m.referenceGridLines[rg+9]]);ctx.beginPath();ctx.moveTo(ra[0],ra[1]);ctx.lineTo(rb[0],rb[1]);ctx.stroke();}ctx.setLineDash([]);}
      if(mode==='section-cut'&&m.sectionCutLines){ctx.strokeStyle='#ffc26f';ctx.lineWidth=2*dpr;for(var sc=0;sc<m.sectionCutLines.length;sc+=14){var sa=project([m.sectionCutLines[sc],m.sectionCutLines[sc+1],m.sectionCutLines[sc+2]]),sb=project([m.sectionCutLines[sc+7],m.sectionCutLines[sc+8],m.sectionCutLines[sc+9]]);ctx.beginPath();ctx.moveTo(sa[0],sa[1]);ctx.lineTo(sb[0],sb[1]);ctx.stroke();}}
    }
    if(Array.isArray(m.roomGeometryFloors)&&m.roomGeometryFloors.length){
      var visibleRooms=m.roomGeometryFloors.filter(function(f){if(state.mode==='individual-floor')return f.floorIndex===state.floorIndex;if(state.mode==='construction-sequence')return f.floorIndex<=state.floorIndex;return true;});
      visibleRooms.forEach(function(f){var z=f.floorIndex*m.floorHeight;ctx.strokeStyle='rgba(255,218,139,.92)';ctx.lineWidth=1.4*dpr;(f.segments||[]).forEach(function(seg){var a=project([seg.a[0],seg.a[1],z+.12]),b=project([seg.b[0],seg.b[1],z+.12]),at=project([seg.a[0],seg.a[1],z+(f.wallHeightM||2.4)]),bt=project([seg.b[0],seg.b[1],z+(f.wallHeightM||2.4)]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(bt[0],bt[1]);ctx.lineTo(at[0],at[1]);ctx.stroke();});
        (f.rooms||[]).forEach(function(room){if(!room.centroid)return;var q=project([room.centroid[0],room.centroid[1],z+.16]);ctx.fillStyle='rgba(225,244,250,.96)';ctx.font='600 '+Math.max(8,9*dpr)+'px system-ui';ctx.fillText(String(room.name||'ROOM').slice(0,22),q[0]+3*dpr,q[1]-3*dpr);});
      });
    }
    drawFieldOverlay();
    if(state.selection){var sp=project(state.selection.point),sr=Math.max(5,7*dpr);ctx.strokeStyle='#ffc56f';ctx.lineWidth=2*dpr;ctx.beginPath();ctx.arc(sp[0],sp[1],sr,0,Math.PI*2);ctx.moveTo(sp[0]-sr*1.8,sp[1]);ctx.lineTo(sp[0]+sr*1.8,sp[1]);ctx.moveTo(sp[0],sp[1]-sr*1.8);ctx.lineTo(sp[0],sp[1]+sr*1.8);ctx.stroke();}if(state.measurement){var ma=project(state.measurement.from),mb=project(state.measurement.to);ctx.strokeStyle='#79efaa';ctx.lineWidth=2*dpr;ctx.beginPath();ctx.moveTo(ma[0],ma[1]);ctx.lineTo(mb[0],mb[1]);ctx.stroke();}
    ctx.fillStyle='#d8f8ff';ctx.font='700 '+(15*dpr)+'px system-ui';ctx.fillText(m.floors+' STOREY CONCEPT',18*dpr,28*dpr);ctx.fillStyle='#83b9ca';ctx.font='600 '+(10*dpr)+'px ui-monospace,monospace';ctx.fillText(m.height.toFixed(2)+' m · SECTION 01 · '+String(mode).toUpperCase(),18*dpr,47*dpr);ctx.fillText('WEBGL UNAVAILABLE · 2.5D VISUAL FALLBACK',18*dpr,h-14*dpr);
  }
  function drawNow(){
    if(state.drawRaf){cancelAnimationFrame(state.drawRaf);state.drawRaf=0;}
    state.pendingDraw=false;
    if(!state.canvas||!state.model)return;
    var perf=window.performance&&typeof window.performance.now==='function'?window.performance:null;
    var started=perf?perf.now():Date.now();
    var stats=state.performanceStats,previous=stats._lastPresentedAt||0;
    if(previous)stats.lastFrameIntervalMs=Math.max(0,started-previous);
    stats._lastPresentedAt=started;
    if(!stats.fpsWindowStart){stats.fpsWindowStart=started;stats.fpsWindowFrames=1;}
    else{
      stats.fpsWindowFrames++;
      var fpsWindowElapsed=started-stats.fpsWindowStart;
      if(fpsWindowElapsed>=500){stats.estimatedFps=Math.min(1000,stats.fpsWindowFrames*1000/Math.max(1,fpsWindowElapsed));stats.fpsWindowStart=started;stats.fpsWindowFrames=0;}
    }
    if(state.gl)drawGL();else drawFallback();
    var elapsed=Math.max(0,(perf?perf.now():Date.now())-started);
    stats.drawCalls++;stats.lastDrawMs=elapsed;stats.averageDrawMs=stats.averageDrawMs?stats.averageDrawMs*.88+elapsed*.12:elapsed;stats.maxDrawMs=Math.max(stats.maxDrawMs,elapsed);
    if(elapsed>16.67)stats.slowFrames++;
  }
  function draw(){
    if(!state.canvas||!state.model)return;
    // The continuous 60 Hz loop owns presentation while active. Mark the scene
    // dirty and let that loop paint once instead of queuing a competing RAF.
    if(state.running&&state.raf){state.pendingDraw=true;return;}
    if(state.drawRaf)return;
    state.drawRaf=requestAnimationFrame(function(){
      state.drawRaf=0;
      if(state.running&&state.raf){state.pendingDraw=true;return;}
      state.pendingDraw=false;
      drawNow();
    });
  }
  function stopLoop(){
    var needsPaint=state.pendingDraw;
    if(state.raf){cancelAnimationFrame(state.raf);state.raf=0;}
    state.lastFrame=0;state.frameAccumulator=0;state.running=false;
    state.pendingDraw=false;
    // Do not lose a final interaction if Auto Rotate is stopped between frames.
    // Hidden/off-screen views defer painting until their normal resume lifecycle.
    if(needsPaint&&state.entered&&state.inView&&!document.hidden)draw();
  }
  function canAnimate(){return state.autoRotate&&state.entered&&state.inView&&!document.hidden&&!!state.model;}
  function startLoop(){
    if(state.running||!canAnimate())return;
    state.running=true;state.lastFrame=0;state.frameAccumulator=0;
    var targetFrameMs=1000/60;
    var frame=function(now){
      if(!canAnimate()){stopLoop();return;}
      var elapsed=state.lastFrame?Math.max(0,now-state.lastFrame):targetFrameMs;
      state.lastFrame=now;
      if(elapsed>50){
        // Do not replay a backlog after a stalled frame; render once, then resume the 60 Hz cadence.
        state.frameAccumulator=0;
        if(!state.drag)state.yaw+=.0016*(Math.min(elapsed,50)/50);
        drawNow();
      }else{
        state.frameAccumulator+=elapsed;
        if(state.frameAccumulator+0.05>=targetFrameMs){
          var animationDelta=state.frameAccumulator;
          state.frameAccumulator=Math.max(0,state.frameAccumulator-targetFrameMs);
          if(!state.drag)state.yaw+=.0016*(animationDelta/50);
          drawNow();
        }
      }
      state.raf=requestAnimationFrame(frame);
    };
    state.raf=requestAnimationFrame(frame);
  }
  function bindControls(canvas) {
    if(canvas.dataset.tvxV83Controls==='1')return;canvas.dataset.tvxV83Controls='1';canvas.tabIndex=0;canvas.style.cursor='crosshair';
    canvas.setAttribute('aria-label','Interactive live 3D building model. Click a surface to select, drag to orbit, scroll to zoom, double-click to reset.');
    canvas.addEventListener('pointerdown',function(e){state.drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};canvas.style.cursor='grabbing';stopLoop();try{canvas.setPointerCapture(e.pointerId)}catch(_){};});
    canvas.addEventListener('pointermove',function(e){if(!state.drag)return;var dx=e.clientX-state.drag.x,dy=e.clientY-state.drag.y;if(Math.hypot(e.clientX-state.drag.startX,e.clientY-state.drag.startY)>5)state.drag.moved=true;if(state.drag.moved){state.drag={x:e.clientX,y:e.clientY,startX:state.drag.startX,startY:state.drag.startY,moved:true};state.yaw+=dx*.008;state.pitch=clamp(state.pitch+dy*.006,.18,1.32);draw();}});
    canvas.addEventListener('pointerup',function(e){var d=state.drag;if(d&&!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<=6){selectAt(e.clientX,e.clientY);}state.drag=null;canvas.style.cursor='crosshair';draw();startLoop();});
    ['pointercancel','lostpointercapture'].forEach(function(name){canvas.addEventListener(name,function(){state.drag=null;canvas.style.cursor='crosshair';startLoop();});});
    canvas.addEventListener('wheel',function(e){e.preventDefault();state.zoom=clamp(state.zoom*(e.deltaY>0?.90:1.11),.42,3.2);draw();},{passive:false});
    canvas.addEventListener('dblclick',function(){reset();});
    canvas.addEventListener('keydown',function(e){
      var key=String(e.key||'').toLowerCase(),rect=canvas.getBoundingClientRect();
      if(key==='enter'||key===' '){e.preventDefault();selectAt(rect.left+rect.width/2,rect.top+rect.height/2);}
      else if(key==='escape'){e.preventDefault();performSelectionAction('clear');}
      else if(key==='f'){e.preventDefault();performSelectionAction('focus');}
      else if(key==='i'){e.preventDefault();performSelectionAction('isolate-floor');}
      else if(key==='m'){e.preventDefault();performSelectionAction('measure');}
      else if(key==='r'){e.preventDefault();reset();}
      else if(key==='arrowleft'||key==='arrowright'||key==='arrowup'||key==='arrowdown'){
        e.preventDefault();state.yaw+=(key==='arrowleft'?.08:key==='arrowright'?-.08:0);state.pitch=clamp(state.pitch+(key==='arrowup'?-.06:key==='arrowdown'?.06:0),.18,1.32);draw();
      }
    });
    canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();activateFallback('WebGL context was lost; switched to visual fallback.');});
  }
  function activateFallback(reason) {
    if(!state.canvas||!state.stage)return;
    var old=state.canvas, replacement=document.createElement('canvas');replacement.className='tvx-v79-live3d-canvas tvx-v79-live3d-fallback tvx-v83-live3d-canvas tvx-v83-live3d-fallback';replacement.setAttribute('aria-label','Live 2.5D conceptual building visual fallback');old.parentNode.replaceChild(replacement,old);state.canvas=replacement;state.gl=null;state.program=null;state.ctx2d=replacement.getContext('2d',{alpha:true,desynchronized:true});state.engine='2.5d-fallback';
    bindControls(replacement);resize();status('LIVE 2.5D VISUAL FALLBACK · '+(reason||'WEBGL UNAVAILABLE'));drawFallback();
  }
  function ensureCanvas(stage) {
    if(state.stage!==stage){state.stage=stage;}
    if(state.canvas&&state.canvas.isConnected&&state.canvas.parentNode===stage)return;
    stage.replaceChildren();var canvas=document.createElement('canvas');canvas.className='tvx-v79-live3d-canvas tvx-v83-live3d-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive live 3D building massing model. Drag to orbit, use the wheel to zoom, double-click to reset.');stage.appendChild(canvas);state.canvas=canvas;
    try { initGL(canvas);state.engine='native-webgl';state.ctx2d=null; }
    catch(error){
      state.error=String(error&&error.message||error);
      // Use a fresh canvas for Canvas2D: browsers do not allow switching a canvas
      // from an acquired WebGL context to a 2D context.
      var fallback=document.createElement('canvas');fallback.className='tvx-v79-live3d-canvas tvx-v79-live3d-fallback tvx-v83-live3d-canvas tvx-v83-live3d-fallback';
      fallback.setAttribute('aria-label','Live 2.5D conceptual building visual fallback');
      stage.replaceChildren(fallback);state.canvas=fallback;state.gl=null;state.program=null;state.engine='2.5d-fallback';
      try{state.ctx2d=fallback.getContext('2d');}catch(_){state.ctx2d=null;}
      if(!state.ctx2d)throw error;
    }
    bindControls(state.canvas);
    if(!state.resizeObserver&&typeof ResizeObserver!=='undefined'){state.resizeObserver=new ResizeObserver(scheduleResize);state.resizeObserver.observe(stage);}
    if(!state.resizeHandler){state.resizeHandler=scheduleResize;window.addEventListener('resize',state.resizeHandler,{passive:true});}
    if(!state.visibilityHandler){state.visibilityHandler=function(){if(document.hidden)stopLoop();else{scheduleResize();if(state.model)draw();startLoop();}};document.addEventListener('visibilitychange',state.visibilityHandler);}
    if(!state.intersectionObserver&&typeof IntersectionObserver!=='undefined'){state.intersectionObserver=new IntersectionObserver(function(entries){var entry=entries[entries.length-1];state.inView=!!(entry&&entry.isIntersecting);if(state.inView){scheduleResize();startLoop();}else stopLoop();},{threshold:.01});state.intersectionObserver.observe(stage);}
    scheduleResize();
  }
  function concatFloatArrays(arrays){var total=0;arrays.forEach(function(a){if(a&&a.length)total+=a.length;});var out=new Float32Array(total),offset=0;arrays.forEach(function(a){if(a&&a.length){out.set(a,offset);offset+=a.length;}});return out;}
  function applyViewBuffers(){
    if(!state.model)return false;
    var m=state.model,mode=state.mode||'glass',idx=clamp(Math.round(Number(state.floorIndex)||0),0,m.floors),cache=state.viewBufferCache;
    if(!cache||cache.model!==m||cache.mode!==mode||cache.floorIndex!==idx){
      var mesh=m.mesh,baseLines=m.lines;
      if(mode==='wire'){mesh=EMPTY_FLOAT_ARRAY;}
      else if(mode==='exploded-floor'){mesh=concatFloatArrays([concatFloatArrays(m.explodedFloorMeshes||[]),concatFloatArrays(m.explodedProgramMeshes||[])]);baseLines=concatFloatArrays([concatFloatArrays(m.explodedFloorLines||[]),concatFloatArrays(m.explodedProgramLines||[])]);}
      else if(mode==='individual-floor'){mesh=concatFloatArrays([m.floorPlateMeshes[idx]||EMPTY_FLOAT_ARRAY,(m.floorProgramMeshes&&m.floorProgramMeshes[idx])||EMPTY_FLOAT_ARRAY]);baseLines=concatFloatArrays([m.floorOutlineLines[idx]||EMPTY_FLOAT_ARRAY,(m.floorProgramLines&&m.floorProgramLines[idx])||EMPTY_FLOAT_ARRAY]);}
      else if(mode==='construction-sequence'){mesh=concatFloatArrays((m.floorPlateMeshes||[]).slice(0,idx+1).concat((m.floorProgramMeshes||[]).slice(0,idx+1)));baseLines=concatFloatArrays((m.floorOutlineLines||[]).slice(0,idx+1).concat((m.floorProgramLines||[]).slice(0,idx+1)));}
      else if(mode==='structural-grid'){baseLines=concatFloatArrays([baseLines,m.referenceGridLines||EMPTY_FLOAT_ARRAY]);}
      else if(mode==='section-cut'){baseLines=concatFloatArrays([baseLines,m.sectionCutLines||EMPTY_FLOAT_ARRAY]);}
      else if(mode==='material-facade'){
        mesh=new Float32Array(m.mesh);
        for(var mt=0;mt+6<mesh.length;mt+=7){var zz=Math.max(0,Math.min(1,mesh[mt+2]/Math.max(.1,m.height)));mesh[mt+3]=Math.min(1,mesh[mt+3]*.72+.12);mesh[mt+4]=Math.min(1,mesh[mt+4]*.80+.12*zz);mesh[mt+5]=Math.min(1,mesh[mt+5]*.72+.17);}
      }
      else if(mode==='foundation'){mesh=m.foundationMesh||EMPTY_FLOAT_ARRAY;baseLines=m.foundationLines||EMPTY_FLOAT_ARRAY;}
      else if(mode==='structural-frame'){mesh=m.structuralMesh||EMPTY_FLOAT_ARRAY;baseLines=m.structuralLines||EMPTY_FLOAT_ARRAY;}
      else if(mode==='engineering-analysis'){mesh=m.analysisMesh||EMPTY_FLOAT_ARRAY;baseLines=EMPTY_FLOAT_ARRAY;}
      else if(mode==='mep-coordination'){mesh=m.mepMesh||EMPTY_FLOAT_ARRAY;baseLines=EMPTY_FLOAT_ARRAY;}
      else if(mode==='reinforcement-detail'){mesh=m.reinforcementMesh||EMPTY_FLOAT_ARRAY;baseLines=EMPTY_FLOAT_ARRAY;}
      else if(mode==='digital-twin'&&!m.telemetryLinked){mesh=EMPTY_FLOAT_ARRAY;baseLines=EMPTY_FLOAT_ARRAY;}
      cache={model:m,mode:mode,floorIndex:idx,mesh:mesh,baseLines:baseLines,sourceLines:null,fieldOverlayRevision:-1};
      state.viewBufferCache=cache;
    }
    if(cache.fieldOverlayRevision!==state.fieldOverlayRevision){
      cache.sourceLines=state.fieldOverlayLines&&state.fieldOverlayLines.length?concatFloatArrays([cache.baseLines,state.fieldOverlayLines]):cache.baseLines;
      cache.fieldOverlayRevision=state.fieldOverlayRevision;
    }
    var mesh=cache.mesh,lines=cache.sourceLines;
    state.sourceActiveMesh=mesh;state.sourceActiveLines=lines;state.activeMesh=mesh;state.activeLines=lines;
    // Keep temporary selection / measurement graphics in a tiny transient buffer.
    var overlay=[];
    function av(p,c){overlay.push(p[0],p[1],p[2],c[0],c[1],c[2],c[3]);}
    function al(a,b,c){av(a,c);av(b,c);}
    function crossMarker(p,r,c){al([p[0]-r,p[1],p[2]],[p[0]+r,p[1],p[2]],c);al([p[0],p[1]-r,p[2]],[p[0],p[1]+r,p[2]],c);al([p[0],p[1],p[2]-r],[p[0],p[1],p[2]+r],c);}
    var markerR=Math.max(.22,m.radius*.012);
    if(state.selection)crossMarker(state.selection.point,markerR,[1,.72,.25,1]);
    if(state.measureStartPoint)crossMarker(state.measureStartPoint,markerR*1.35,[.25,.88,1,1]);
    if(state.measurement)al(state.measurement.from,state.measurement.to,[.45,1,.66,1]);
    var interaction=overlay.length?new Float32Array(overlay):EMPTY_FLOAT_ARRAY;
    state.interactionLines=interaction;state.floorIndex=idx;m.meshCount=mesh.length/7;m.lineCount=lines.length/7;state.interactionLineCount=interaction.length/7;
    if(state.gl&&state.meshBuffer&&state.lineBuffer){
      if(state.uploadedMesh!==mesh){upload(state.gl,state.meshBuffer,mesh);state.uploadedMesh=mesh;state.uploadedNormals=null;}
      if(state.normalBuffer&&state.uploadedNormals===null){var normals=buildTriangleNormals(mesh);upload(state.gl,state.normalBuffer,normals);state.uploadedNormals=normals;}
      if(state.uploadedLines!==lines){upload(state.gl,state.lineBuffer,lines);state.uploadedLines=lines;}
      if(state.interactionBuffer&&state.uploadedInteractionLines!==interaction){upload(state.gl,state.interactionBuffer,interaction);state.uploadedInteractionLines=interaction;}
    }
    return true;
  }
  function buildBuffers() { if(!state.model)return;applyViewBuffers(); }
  function renderSignature(result,rec){
    // Hash only the inputs that drive makeGeometry(). Serialising the complete
    // calculation/result object adds avoidable main-thread work during updates.
    function n(v){return Number.isFinite(Number(v))?Number(v).toFixed(6):String(v==null?'':v);}
    var points=Array.isArray(result.sitePoints)?result.sitePoints.map(function(p){return [n(p&&p[0]),n(p&&p[1])];}):[];
    var components=Array.isArray(rec&&rec.components)&&rec.components.length?rec.components:[rec].filter(Boolean);
    var componentKeys=components.map(function(c){return stableCatalogValue(c||{});});
    var analysis=result.footprintEngineeringAnalysis||{};
    return JSON.stringify([
      result.geometrySignature||result.modelRevision||'',result.shape||'',result.modelGeometry||'',result.plotGeometrySpecified!==false,
      result.floors,n(result.floorHeight),n(result.height),n(result.coverage),n(result.dimA),n(result.dimB),result.unit||'m',
      n(result.gfa),n(result.plotArea),n(result.perimeter),n(result.far),n(result.glazingRatio),result.buildingUse||'',result.layoutStyle||'',result.autoAssumptions&&result.autoAssumptions.source||'',points,
      analysis.geometryFingerprint||'',analysis.status||'NOT_ASSESSED',
      el('tvxMansionStairType')&&el('tvxMansionStairType').value||'',el('tvxWindowType')&&el('tvxWindowType').value||'',
      rec&&rec.id||'',rec&&rec.name||'',rec&&rec.group||'',rec&&rec.category||'',rec&&rec.code||'',rec&&rec.generatorFamily||'',componentKeys
    ]);
  }
  function render(result, rec) {
    if(!result)return false;
    var stage=el('engThreeModelStage');if(!stage)return false;
    var activeRec=rec||state.activeRecord||window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null;
    var nextKey=renderSignature(result,activeRec);
    stage.hidden=false;stage.removeAttribute('hidden');
    var oldCanvas=el('engMassCanvas');if(oldCanvas)oldCanvas.hidden=true;
    if(!state.canvas||!state.canvas.isConnected||state.canvas.parentNode!==stage)ensureCanvas(stage);
    stage.style.display='block';stage.style.visibility='visible';stage.style.opacity='1';
    // Same input + same selected catalog record: update labels/size only; do not rebuild WebGL buffers.
    if(state.model&&state.renderKey===nextKey&&state.canvas&&state.canvas.isConnected&&state.canvas.parentNode===stage){
      // Same geometry, newer calculation revision: refresh provenance without rebuilding
      // WebGL buffers or clearing the user's current selection/measurement overlays.
      state.model.sourceCreatedAt=result.createdAt||state.model.sourceCreatedAt;
      state.model.modelRevision=result.modelRevision||state.model.modelRevision;
      state.model.geometrySignature=result.geometrySignature||state.model.geometrySignature;
      state.activeRecord=activeRec;hud(result,activeRec);scheduleResize();startLoop();return true;
    }
    state.selection=null;state.measureArmed=false;state.measureStartPoint=null;state.measurement=null;state.focusTarget=null;
    state.activeRecord=activeRec;state.model=makeGeometry(result,activeRec);state.renderKey=nextKey;state.viewBufferCache=null;state.uploadedMesh=null;state.uploadedLines=null;state.uploadedInteractionLines=null;buildBuffers();resize();hud(result,activeRec);
    state.renderCount++;state.lastRenderAt=new Date().toISOString();state.error='';
    stage.dataset.tvxRenderer=state.engine;stage.dataset.tvxRuntime='v157-unified-parametric-model';
    status((state.engine==='native-webgl'?'LIVE 3D · NATIVE WEBGL':'LIVE 2.5D VISUAL FALLBACK')+' · '+state.model.floors+' STOREYS · '+state.model.height.toFixed(2)+' m · '+String(state.model.footprintShape||'rectangle').toUpperCase()+' FOOTPRINT · '+state.model.footprintVertexCount+' VERTICES · '+state.model.footprintGeometryValidation+' · '+(state.model.footprintTessellationStatus.indexOf('PASS')===0?'FOOTPRINT MESH PASS':'FOOTPRINT OUTLINE ONLY')+' · '+(state.model.roomGeometryAvailable?state.model.roomGeometryFloors.reduce(function(n,f){return n+(f.rooms||[]).length;},0)+' INTERIOR ROOM ZONES':'ROOM PROGRAMME HOLD')+' · '+modeAvailability(state.mode)+' · CLICK TO SELECT / DRAG TO ORBIT');
    draw();startLoop();
    try{window.dispatchEvent(new CustomEvent('tvx:live3d-ready',{detail:{engine:state.engine,floors:state.model.floors,height:state.model.height,roomGeometryAvailable:!!state.model.roomGeometryAvailable,roomGeometryStatus:state.model.roomGeometryStatus,roomFloorCount:(state.model.roomGeometryFloors||[]).length}}));}catch(_){}
    return true;
  }
  var VIEW_MODES=['glass','solid','wire','xray','section-cut','exploded-floor','structural-grid','material-facade','foundation','engineering-analysis','construction-sequence','individual-floor','structural-frame','mep-coordination','reinforcement-detail','digital-twin'];
  function setMode(mode){state.mode=VIEW_MODES.indexOf(mode)>=0?mode:'glass';state.selection=null;state.measureArmed=false;state.measureStartPoint=null;state.measurement=null;applyViewBuffers();var n=el('tvxLive3dModeBadge');if(n)n.textContent=state.mode.toUpperCase().replace(/-/g,' ')+' VIEW';draw();status('LIVE '+state.mode.toUpperCase().replace(/-/g,' ')+' · '+modeAvailability(state.mode));emitSelection();return state.mode;}
  function setFloorIndex(index){if(!state.model)return false;var n=Number(index);if(!Number.isFinite(n))return false;state.floorIndex=clamp(Math.round(n),0,state.model.floors);state.selection=null;state.measureArmed=false;state.measureStartPoint=null;state.measurement=null;applyViewBuffers();draw();emitSelection();return state.floorIndex;}
  function getViewGeometry(){if(!state.model)return null;var m=state.model;return {style:state.mode,floorIndex:state.floorIndex,units:'m',floors:m.floors,floorHeightM:m.floorHeight,totalHeightM:m.height,inputDimensionA:m.inputDimensionA??null,inputDimensionB:m.inputDimensionB??null,dimensionUnits:m.dimensionUnits||'m',plotAreaM2:m.plotAreaM2??null,plotPerimeterM:m.plotPerimeterM??null,grossFloorAreaM2:m.grossFloorAreaM2??null,far:m.far??null,glazingRatioPercent:m.glazingRatioPercent??null,footprintShape:m.footprintShape,footprintVertexCount:m.footprintVertexCount,footprintGeometryValidation:m.footprintGeometryValidation,stairFitStatus:m.stairFitStatus||'NOT REPORTED',stairPlacement:m.stairPlacement||null,structuralGridNodeCount:m.structuralGridNodeCount||0,structuralGridSource:m.structuralGridSource||'NOT REPORTED',structuralGridStatus:m.structuralGridStatus||'NOT REPORTED',doorGeometryAudit:m.doorGeometryAudit||null,windowGeometrySchedule:(m.windowGeometrySchedule||[]).map(function(x){return Object.assign({},x);}),designGeometryAudit:m.designGeometryAudit||null,podiumFitStatus:m.podiumFitStatus||'NOT REPORTED',clippedOverlayTriangles:m.clippedOverlayTriangles||0,clippedOverlayLines:m.clippedOverlayLines||0,rejectedProgramPolygons:m.rejectedProgramPolygons||0,rejectedRoomWallSegments:m.rejectedRoomWallSegments||0,footprintCoverageTarget:m.footprintCoverageTarget,footprintCoverageActual:m.footprintCoverageActual,footprintAreaM2:m.footprintAreaM2,footprintTargetAreaM2:m.footprintTargetAreaM2,footprintInsetDistanceM:m.footprintInsetDistanceM,footprintInsetAreaError:m.footprintInsetAreaError,footprintTessellationStatus:m.footprintTessellationStatus,footprintEngineeringAnalysis:m.footprintEngineeringAnalysis||null,plotTessellationStatus:m.plotTessellationStatus,roofTessellationStatus:m.roofTessellationStatus,footprint:m.footprint.map(function(p){return p.slice();}),plot:m.plot.map(function(p){return p.slice();}),meshVertices:Array.from(state.sourceActiveMesh||[]),lineVertices:Array.from(state.sourceActiveLines||[]),sourceLineVertices:Array.from(state.sourceActiveLines||[]),displayLineVertices:Array.from(concatFloatArrays([state.activeLines||EMPTY_FLOAT_ARRAY,state.interactionLines||EMPTY_FLOAT_ARRAY])),cameraState:{yaw:state.yaw,pitch:state.pitch,zoom:state.zoom,target:(state.focusTarget||m.target||[0,0,0]).slice()},autoRotate:!!state.autoRotate,componentKinds:m.componentKinds.slice(),catalogSelectionRevision:m.catalogSelectionRevision||null,catalogComponents:(m.catalogComponents||[]).map(function(c){return stableCatalogValue(c);}),componentVisualManifest:(m.componentVisualManifest||[]).map(function(c){return stableCatalogValue(c);}),buildingProfile:m.buildingProfile,appliedBuildingProfile:m.appliedBuildingProfile||m.buildingProfile,buildingConceptApplied:!!m.buildingConceptApplied,conformingProfileStatus:m.conformingProfileStatus||'NOT REPORTED',buildingName:m.buildingName,geometrySignature:m.geometrySignature,modelRevision:m.modelRevision,unifiedModelRevision:m.unifiedModelRevision||null,unifiedModelSchemaVersion:m.unifiedModelSchemaVersion||null,unifiedModelSourceBasis:m.unifiedModelSourceBasis||null,unifiedModelValidation:m.unifiedModelValidation||null,unifiedModelGeometryLink:m.unifiedModelGeometryLink||null,sourceCreatedAt:m.sourceCreatedAt,plotGeometrySpecified:m.plotGeometrySpecified,dimensionSource:m.dimensionSource,programLayoutAvailable:m.programLayoutAvailable,programZoneCount:m.programZoneCount,roomGeometryAvailable:!!m.roomGeometryAvailable,roomGeometryStatus:m.roomGeometryStatus||'NOT AVAILABLE',roomGeometryFloors:(m.roomGeometryFloors||[]).map(function(f){return {floorIndex:f.floorIndex,label:f.label,role:f.role,rooms:(f.rooms||[]).map(function(r){return {name:r.name,areaM2:r.areaM2,targetAreaM2:r.targetAreaM2,centroid:r.centroid,fragmentCount:(r.fragments||[]).length};}),partitionCount:(f.segments||[]).length,segments:(f.segments||[]).map(function(s){return {a:(s.a||[]).slice(),b:(s.b||[]).slice(),baseZ:s.baseZ,topZ:s.topZ,thicknessM:s.thicknessM};}),wallHeightM:f.wallHeightM,wallThicknessM:f.wallThicknessM,areaClosureErrorM2:f.areaClosureErrorM2,status:f.status,basis:f.basis};}),geometryBasis:m.geometryBasis,availability:modeAvailability(state.mode),engine:state.engine,selection:getSelection(),measurement:state.measurement?Object.assign({},state.measurement):null,fieldDesignOverlay:state.fieldDesignOverlay,engineeringDetailOverlay:state.engineeringDetailOverlay,engineeringDetailSegmentCount:(state.engineeringDetailLines||[]).length/14,fieldSpatialMarkerSegments:(state.fieldOverlayLines||[]).length/14};}
  function setAutoRotate(value){state.autoRotate=!!value;if(state.autoRotate)startLoop();else stopLoop();}
  function reset(){state.yaw=-.78;state.pitch=.62;state.zoom=1;state.focusTarget=null;draw();}
  function pause(){state.entered=false;stopLoop();}
  function resume(){state.entered=true;scheduleResize();if(state.model)draw();startLoop();}
  function requestResize(){scheduleResize();return true;}
  function refresh(){
    var studio=window.TERRAVEX_ENGINEERING_STUDIO;
    var result=studio&&studio.getLatest?studio.getLatest():null;
    if(!result&&studio&&studio.calculate)result=studio.calculate();
    if(!result)return false;
    var rec=state.activeRecord||window.TERRAVEX_ACTIVE_CATALOG_DESIGN||{id:'tvx-section01-base-massing',name:'SECTION 01 BASE MASSING',group:'building',category:'Base project massing'};
    return render(result,rec);
  }
  function setFieldDesignOverlay(snapshot,lineVertices){
    var input=lineVertices||[],values=input instanceof Float32Array?input:new Float32Array(input);
    if(values.length%14!==0)throw new Error('Field design overlay line buffer must contain complete line segments.');
    if(values.length>10500)throw new Error('Field design overlay exceeds the safe spatial marker limit.');
    for(var i=0;i<values.length;i++)if(!Number.isFinite(values[i]))throw new Error('Field design overlay contains a non-finite coordinate or colour.');
    state.fieldDesignBaseLines=values;state.fieldOverlayLines=concatFloatArrays([state.fieldDesignBaseLines,state.engineeringDetailLines]);state.fieldOverlayRevision++;
    state.fieldDesignOverlay=snapshot?{version:snapshot.version||'v149',inputFingerprint:snapshot.inputFingerprint||null,fieldCount:Number(snapshot.allFieldCount)||0,enteredFieldCount:Number(snapshot.enteredFieldCount)||0,spatialMarkerCount:Array.isArray(snapshot.spatialPlotting&&snapshot.spatialPlotting.features)?snapshot.spatialPlotting.features.length:0,heldMarkerCount:Array.isArray(snapshot.spatialPlotting&&snapshot.spatialPlotting.blocked)?snapshot.spatialPlotting.blocked.length:0}:null;
    if(state.model){applyViewBuffers();draw();}
    return {ok:true,segmentCount:values.length/14,fieldDesignOverlay:state.fieldDesignOverlay};
  }
  function setEngineeringDetailOverlay(snapshot,lineVertices){
    var input=lineVertices||[],values=input instanceof Float32Array?input:new Float32Array(input);
    if(values.length%14!==0)throw new Error('Engineering detail overlay line buffer must contain complete line segments.');
    if(values.length>35000)throw new Error('Engineering detail overlay exceeds the safe 3D detail line limit.');
    for(var i=0;i<values.length;i++)if(!Number.isFinite(values[i]))throw new Error('Engineering detail overlay contains a non-finite coordinate or colour.');
    state.engineeringDetailLines=values;state.engineeringDetailOverlay=snapshot?{version:snapshot.version||'v185',modelRevision:snapshot.modelRevision||null,source:snapshot.source||'EXPLICIT ENGINEERING DETAIL INPUT',segmentCount:values.length/14}:null;
    state.fieldOverlayLines=concatFloatArrays([state.fieldDesignBaseLines,values]);state.fieldOverlayRevision++;
    if(state.model){applyViewBuffers();draw();}
    return {ok:true,segmentCount:values.length/14,engineeringDetailOverlay:state.engineeringDetailOverlay};
  }
  function getStatus(){
    var stage=el('engThreeModelStage'),canvas=state.canvas,rect=null;
    try{rect=stage&&stage.getBoundingClientRect?stage.getBoundingClientRect():null;}catch(_){}
    return {
      version:'v157-unified-parametric-model',engine:state.engine,rendered:!!state.model,mode:state.mode,floorIndex:state.floorIndex,visualQuality:state.visualQuality,visualQualityLabel:currentVisualProfile().label,normalLighting:state.normalLighting,
      stageFound:!!stage,stageConnected:!!(stage&&stage.isConnected),
      stageVisible:!!(stage&&!stage.hidden&&rect&&rect.width>0&&rect.height>0),
      stageWidth:rect?Math.round(rect.width):0,stageHeight:rect?Math.round(rect.height):0,
      canvasConnected:!!(canvas&&canvas.isConnected),canvasWidth:canvas&&canvas.width||0,canvasHeight:canvas&&canvas.height||0,
      autoRotate:state.autoRotate,inView:state.inView,error:state.error,
      renderCount:state.renderCount,lastRenderAt:state.lastRenderAt,renderKeyPresent:!!state.renderKey,resizePending:!!state.resizeRaf,renderTargetHz:60,framePacing:'requestAnimationFrame · capped to 60 rendered frames per second with fractional cadence accumulation',pixelRatio:state.pixelRatio,performance:{drawCalls:state.performanceStats.drawCalls,lastDrawMs:Number(state.performanceStats.lastDrawMs.toFixed(3)),averageDrawMs:Number(state.performanceStats.averageDrawMs.toFixed(3)),maxDrawMs:Number(state.performanceStats.maxDrawMs.toFixed(3)),lastFrameIntervalMs:Number(state.performanceStats.lastFrameIntervalMs.toFixed(3)),estimatedFps:Number(state.performanceStats.estimatedFps.toFixed(1)),slowFrames:state.performanceStats.slowFrames},
      floors:state.model&&state.model.floors,height:state.model&&state.model.height,
      footprintShape:state.model&&state.model.footprintShape||null,footprintVertexCount:state.model&&state.model.footprintVertexCount||0,footprintGeometryValidation:state.model&&state.model.footprintGeometryValidation||'NOT_ASSESSED',stairFitStatus:state.model&&state.model.stairFitStatus||'NOT_REPORTED',podiumFitStatus:state.model&&state.model.podiumFitStatus||'NOT_REPORTED',clippedOverlayTriangles:state.model&&state.model.clippedOverlayTriangles||0,clippedOverlayLines:state.model&&state.model.clippedOverlayLines||0,rejectedProgramPolygons:state.model&&state.model.rejectedProgramPolygons||0,rejectedRoomWallSegments:state.model&&state.model.rejectedRoomWallSegments||0,footprintCoverageTarget:state.model&&state.model.footprintCoverageTarget||null,footprintCoverageActual:state.model&&state.model.footprintCoverageActual||null,footprintAreaM2:state.model&&state.model.footprintAreaM2||null,footprintTargetAreaM2:state.model&&state.model.footprintTargetAreaM2||null,footprintInsetDistanceM:state.model&&state.model.footprintInsetDistanceM||null,footprintEngineeringStatus:state.model&&state.model.footprintEngineeringAnalysis?.status||'NOT_ASSESSED',structuralAnalysisStatus:state.model&&state.model.footprintEngineeringAnalysis?.structuralAnalysisStatus||'NOT_RUN',
      footprintTessellationStatus:state.model&&state.model.footprintTessellationStatus||'NOT RENDERED',plotTessellationStatus:state.model&&state.model.plotTessellationStatus||'NOT RENDERED',roofTessellationStatus:state.model&&state.model.roofTessellationStatus||'NOT RENDERED',
      componentKinds:state.model&&state.model.componentKinds||[],selection:getSelection(),measurement:state.measurement?Object.assign({},state.measurement):null,measureArmed:state.measureArmed,modeAvailability:modeAvailability(state.mode),buildingProfile:state.model&&state.model.buildingProfile||null,appliedBuildingProfile:state.model&&state.model.appliedBuildingProfile||null,buildingConceptApplied:!!(state.model&&state.model.buildingConceptApplied),conformingProfileStatus:state.model&&state.model.conformingProfileStatus||'NOT REPORTED',unifiedModelRevision:state.model&&state.model.unifiedModelRevision||null,unifiedModelSchemaVersion:state.model&&state.model.unifiedModelSchemaVersion||null,unifiedModelSourceBasis:state.model&&state.model.unifiedModelSourceBasis||null,unifiedModelGeometryLink:state.model&&state.model.unifiedModelGeometryLink||null,
      selectedDesignId:state.activeRecord&&state.activeRecord.id||null,selectedDesignName:state.activeRecord&&state.activeRecord.name||null,selectedDesignComponentCount:state.activeRecord&&state.activeRecord.id==='tvx-section01-base-massing'?0:(state.activeRecord&&Array.isArray(state.activeRecord.components)?state.activeRecord.components.length:(state.activeRecord?1:0)),
      selectedDesignComponentIds:state.activeRecord&&state.activeRecord.id==='tvx-section01-base-massing'?[]:(state.activeRecord&&Array.isArray(state.activeRecord.components)?state.activeRecord.components.map(function(c){return c.id;}):state.activeRecord?[state.activeRecord.id]:[]),catalogSelectionRevision:state.model&&state.model.catalogSelectionRevision||null,componentVisualManifest:state.model&&state.model.componentVisualManifest||[],
      buildingName:state.model&&state.model.buildingName||null,staircaseType:state.model&&state.model.staircaseType||null,
      staircaseName:state.model&&state.model.staircaseName||null,windowType:state.model&&state.model.windowType||null,
      windowName:state.model&&state.model.windowName||null,designGeometryAudit:state.model&&state.model.designGeometryAudit||null,stairPlacement:state.model&&state.model.stairPlacement||null,structuralGridNodeCount:state.model&&state.model.structuralGridNodeCount||0,structuralGridStatus:state.model&&state.model.structuralGridStatus||'NOT_REPORTED',doorGeometryAudit:state.model&&state.model.doorGeometryAudit||null,geometrySignature:state.model&&state.model.geometrySignature||null,modelRevision:state.model&&state.model.modelRevision||null,sourceCreatedAt:state.model&&state.model.sourceCreatedAt||null,plotGeometrySpecified:state.model&&state.model.plotGeometrySpecified,programLayoutAvailable:state.model&&state.model.programLayoutAvailable,programZoneCount:state.model&&state.model.programZoneCount,
      geometryBasis:state.model&&state.model.geometryBasis||null,fieldDesignOverlay:state.fieldDesignOverlay,fieldSpatialMarkerSegments:(state.fieldOverlayLines||[]).length/14
    };
  }

  window.TERRAVEX_LIVE_3D_MONITOR={version:'v157-unified-parametric-model',setVisualQuality:setVisualQuality,getVisualQuality:getVisualQuality,buildFootprintGeometry:buildFootprintGeometry,setFieldDesignOverlay:setFieldDesignOverlay,setEngineeringDetailOverlay:setEngineeringDetailOverlay,render:render,refresh:refresh,reset:reset,setMode:setMode,setFloorIndex:setFloorIndex,requestResize:requestResize,getViewGeometry:getViewGeometry,getRoomGeometry:function(){if(!state.model)return {available:false,status:'WAITING FOR MODEL',floors:[]};return {available:!!state.model.roomGeometryAvailable,status:state.model.roomGeometryStatus||'NOT AVAILABLE',floors:(state.model.roomGeometryFloors||[]).map(function(f){return {floorIndex:f.floorIndex,label:f.label,role:f.role,rooms:(f.rooms||[]).map(function(r){return {name:r.name,areaM2:r.areaM2,targetAreaM2:r.targetAreaM2,centroid:r.centroid,fragmentCount:(r.fragments||[]).length};}),partitionCount:(f.segments||[]).length,segments:(f.segments||[]).map(function(s){return {a:(s.a||[]).slice(),b:(s.b||[]).slice(),baseZ:s.baseZ,topZ:s.topZ,thicknessM:s.thicknessM};}),wallHeightM:f.wallHeightM,wallThicknessM:f.wallThicknessM,areaClosureErrorM2:f.areaClosureErrorM2,status:f.status,basis:f.basis};})};},setAutoRotate:setAutoRotate,pause:pause,resume:resume,getStatus:getStatus,pickAt:selectAt,getSelection:getSelection,performSelectionAction:performSelectionAction,getModeAvailability:function(){return modeAvailability(state.mode);}};
  function setCategorySyncStatus(text,stateName){
    var node=el('tvxCategoryDesignSyncStatus');if(!node)return;
    node.textContent=text;node.dataset.syncState=stateName||'info';
  }
  function queueCategoryDesignSync(detail){
    pendingCatalogSync=detail||{};catalogSyncSequence++;
    if(catalogSyncRaf)return;
    catalogSyncRaf=requestAnimationFrame(function(){
      catalogSyncRaf=0;
      var d=pendingCatalogSync||{};pendingCatalogSync=null;
      try{
        if(d.previewPending){
          setCategorySyncStatus('01B DESIGN STAGED · WAITING FOR CURRENT SECTION 01 CALCULATION · PREVIOUS VIEW IS NOT CURRENT','pending');
          return;
        }
        var studio=window.TERRAVEX_ENGINEERING_STUDIO,result=studio&&studio.getLatest?studio.getLatest():null;
        if(!result&&studio&&studio.calculate)result=studio.calculate();
        if(!result){setCategorySyncStatus('01B DESIGN SELECTED · SECTION 01 MODEL UNAVAILABLE · PREVIEW HELD','blocked');return;}
        var active=window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null,components=Array.isArray(d.components)?d.components:null,modelRecord=null;
        if(d.clearPreview){
          modelRecord=active||{id:'tvx-section01-base-massing',name:'SECTION 01 BASE MASSING',group:'base-massing',category:'Base project massing',components:[]};
        }else if(components){
          // A selector event is the source of truth. Never substitute an older committed basket
          // when the current event carries a newer staged/generated component list.
          modelRecord={id:d.id||'tvx-live-preview',name:d.name||'SELECTED CATEGORY DESIGN',group:d.group||'composition',category:d.category||'Multi-category preview',components:components};
        }else{
          modelRecord=active||null;
        }
        if(!modelRecord){modelRecord={id:'tvx-section01-base-massing',name:'SECTION 01 BASE MASSING',group:'base-massing',category:'Base project massing',components:[]};}
        if(!Array.isArray(result.sitePoints)||result.sitePoints.length<3||!Number.isFinite(Number(result.height))||!Number.isFinite(Number(result.floors))){
          setCategorySyncStatus('01B DESIGN SELECTED · SECTION 01 GEOMETRY INVALID · PREVIEW HELD','blocked');return;
        }
        var sequence=catalogSyncSequence;
        if(!render(result,modelRecord)){setCategorySyncStatus('01B DESIGN SELECTED · LIVE 3D MONITOR NOT READY','blocked');return;}
        var expectedComponents=Array.isArray(modelRecord.components)?modelRecord.components:[],expectedFingerprint=catalogSelectionFingerprint(expectedComponents),view=window.TERRAVEX_LIVE_3D_MONITOR&&window.TERRAVEX_LIVE_3D_MONITOR.getViewGeometry?window.TERRAVEX_LIVE_3D_MONITOR.getViewGeometry():null;
        var expectedSnapshot=catalogSelectionSnapshot(expectedComponents),renderedSnapshot=view&&catalogSelectionSnapshot(view.catalogComponents||[]),renderedManifest=view&&Array.isArray(view.componentVisualManifest)?view.componentVisualManifest:[];
        var manifestMatches=renderedManifest.length===expectedComponents.length&&renderedManifest.every(function(entry,index){return String(entry&&entry.id||'')===String(expectedComponents[index]&&expectedComponents[index].id||'');});
        if(!view||view.catalogSelectionRevision!==expectedFingerprint||!Array.isArray(view.catalogComponents)||view.catalogComponents.length!==expectedComponents.length||renderedSnapshot!==expectedSnapshot||!manifestMatches){
          setCategorySyncStatus('01B → 03 SYNC BLOCKED · SELECTOR / RENDERED MODEL IDENTITY MISMATCH','blocked');var failedStage=el('engThreeModelStage');if(failedStage)failedStage.dataset.tvxCategorySyncState='blocked';return;
        }
        var count=expectedComponents.length,groups=[...new Set(expectedComponents.map(function(c){return String(c.category||c.group||'DESIGN');}))];
        setCategorySyncStatus(count?'01B → 03 SYNCED · VERIFIED IDENTITY · '+count+' DESIGN COMPONENT'+(count===1?'':'S')+' · '+groups.slice(0,4).join(' / ')+(groups.length>4?' +'+(groups.length-4)+' MORE':''):'01B → 03 SYNCED · VERIFIED · BASE SECTION 01 MASSING','synced');
        var stage=el('engThreeModelStage');if(stage){stage.dataset.tvxCategorySyncSequence=String(sequence);stage.dataset.tvxCategorySyncState='synced';stage.dataset.tvxCatalogSelectionFingerprint=expectedFingerprint;stage.dataset.tvxCatalogComponentCount=String(count);}
      }catch(e){state.error=String(e&&e.message||e);setCategorySyncStatus('01B → 03 SYNC ERROR · '+state.error,'error');status('DESIGN REBUILD ERROR · '+state.error);}
    });
  }
  window.addEventListener('terravex:design-catalog-selected',function(event){queueCategoryDesignSync(event&&event.detail||{});});
  window.addEventListener('tvx:live3d-force-resize',function(){try{scheduleResize();}catch(e){state.error=String(e&&e.message||e);}});
})();



/* TERRAVEX V83 Engineering / PWA integration follows. */
(()=>{'use strict';
const $=id=>document.getElementById(id);const fmt=(n,d=1)=>Number.isFinite(Number(n))?Number(n).toLocaleString(undefined,{maximumFractionDigits:d}):'—';const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lastAir=null,lastEvents=[],lastGeo=null,lastEnergy=null,lastDeviceFix=null,healthLast=[],eonetBaseline=false,lastEonetIds=new Set(),airAboveThreshold=false;
async function fetchWithTimeout(url,ms=11000,textMode=false){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal,cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return textMode?await r.text():await r.json()}finally{clearTimeout(t)}}
function badge(id,text,kind=''){const e=$(id);if(!e)return;e.textContent=text;e.className='badge'+(kind?' '+kind:'')}
function status(id,text,kind=''){const e=$(id);if(!e)return;e.textContent=text;e.className='adv-status'+(kind?' '+kind:'')}
function download(name,data,mime='application/json'){const blob=new Blob([data],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function coordsFromSelect(id){const p=$(id)?.value.split(',')||[];return {lat:Number(p[0]),lon:Number(p[1]),name:p.slice(2).join(',')||'Selected location'}}
function aqiBand(v){if(!Number.isFinite(v))return {name:'Unavailable',color:'#7f9bb4'};if(v<=50)return{name:'Good',color:'#4de0ae'};if(v<=100)return{name:'Moderate',color:'#ffc66b'};if(v<=150)return{name:'Unhealthy for sensitive groups',color:'#ff986e'};if(v<=200)return{name:'Unhealthy',color:'#ff647c'};if(v<=300)return{name:'Very unhealthy',color:'#b18aff'};return{name:'Hazardous',color:'#ff5473'}}
function drawLineChart(canvas,series){if(!canvas)return;const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#071421';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#17374b';ctx.lineWidth=1;for(let i=1;i<=4;i++){ctx.beginPath();ctx.moveTo(36,i*(h-36)/5);ctx.lineTo(w-12,i*(h-36)/5);ctx.stroke()}const all=series.flatMap(x=>x.values).filter(Number.isFinite);if(all.length<2){ctx.fillStyle='#7f9bb4';ctx.font='13px system-ui';ctx.fillText('No valid model series available',18,30);return}const mn=Math.min(0,...all),mx=Math.max(...all)*1.1||1;const colors=['#44e2ee','#ffc66b','#9a83ff'];series.forEach((s,j)=>{const vals=s.values.filter(Number.isFinite);if(vals.length<2)return;ctx.strokeStyle=colors[j%colors.length];ctx.lineWidth=2.5;ctx.beginPath();vals.forEach((v,i)=>{const x=36+i*(w-52)/(vals.length-1),y=h-24-(v-mn)/(mx-mn||1)*(h-54);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()});ctx.fillStyle='#9ab6c9';ctx.font='11px system-ui';ctx.fillText('Max '+fmt(mx,1),38,15);ctx.fillText('0',7,h-22);let lx=46;series.forEach((s,i)=>{ctx.fillStyle=['#44e2ee','#ffc66b','#9a83ff'][i%3];ctx.fillRect(lx, h-13, 10, 3);ctx.fillStyle='#9ab6c9';ctx.fillText(s.label,lx+14,h-9);lx+=Math.min(210,ctx.measureText(s.label).width+40)})}
async function loadAir(latOverride=null,lonOverride=null,nameOverride=null){const point=latOverride!==null?{lat:Number(latOverride),lon:Number(lonOverride),name:nameOverride||'Device location'}:coordsFromSelect('aqLocation');if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon)||Math.abs(point.lat)>90||Math.abs(point.lon)>180){status('aqMessage','Invalid coordinates. Check the selected reference location.','bad');return}badge('aqStatus','FETCHING','sim');status('aqMessage','Requesting model fields from Open-Meteo…');const url='https://air-quality-api.open-meteo.com/v1/air-quality?latitude='+encodeURIComponent(point.lat)+'&longitude='+encodeURIComponent(point.lon)+'&current=pm10,pm2_5,us_aqi,european_aqi,ozone,nitrogen_dioxide&hourly=pm2_5,pm10,us_aqi&forecast_days=2&timezone=Asia%2FDhaka';try{const d=await fetchWithTimeout(url);if(!d.current||!d.hourly)throw new Error('Required air-quality fields missing');lastAir={...d,queryPoint:point,receivedAt:new Date().toISOString(),url};const c=d.current,aqi=Number(c.us_aqi),band=aqiBand(aqi);const aqThreshold=Math.max(0,Math.min(500,Number($('aqAlertThreshold')?.value||150)));if(!$('aqAlertEnabled')?.checked)airAboveThreshold=false;else if(Number.isFinite(aqi)&&aqi>=aqThreshold&&!airAboveThreshold){window.dispatchEvent(new CustomEvent('terravex:advanced-alert',{detail:{type:'AIR QUALITY MODEL',title:'Air-quality model crossed selected threshold',detail:point.name+' · model US AQI '+Math.round(aqi)+' reached configured threshold '+aqThreshold+'. This is modeled data, not a regulatory station alert.',level:aqi>=200?'high':'warn',source:'Open-Meteo/CAMS model',id:'aqi-'+point.lat.toFixed(3)+'-'+point.lon.toFixed(3)+'-'+Math.floor(Date.now()/3600000),notify:true}}));airAboveThreshold=true;}else if(Number.isFinite(aqi)&&aqi<aqThreshold)airAboveThreshold=false;$('aqCity').textContent=point.name;$('aqIndex').textContent=Number.isFinite(aqi)?Math.round(aqi):'—';$('aqCategory').textContent=band.name;$('aqGauge').style.background='conic-gradient('+band.color+' 0 100%)';$('aqPm25').textContent=fmt(Number(c.pm2_5),1);$('aqPm10').textContent=fmt(Number(c.pm10),1);$('aqOzone').textContent=fmt(Number(c.ozone),1);$('aqNo2').textContent=fmt(Number(c.nitrogen_dioxide),1);$('aqEuIndex').textContent=fmt(Number(c.european_aqi),0);$('aqGrid').textContent=fmt(Number(d.latitude),3)+', '+fmt(Number(d.longitude),3);$('aqStamp').textContent='Model time: '+(c.time||'not supplied')+' · retrieved '+new Date(lastAir.receivedAt).toLocaleString();const times=d.hourly.time||[],vals=(d.hourly.pm2_5||[]).slice(0,24).map(Number),pm10=(d.hourly.pm10||[]).slice(0,24).map(Number);drawLineChart($('aqChart'),[{label:'PM2.5 µg/m³',values:vals},{label:'PM10 µg/m³',values:pm10}]);badge('aqStatus','MODEL RESPONSE','sim');status('Model response received. This is CAMS-based model output, not a direct air-monitor measurement. AQI bands shown here are the US AQI categories from the API, not Bangladesh regulatory grading.','good');return true}catch(e){badge('aqStatus','OFFLINE','warn');status('Air-quality endpoint unavailable: '+String(e.message||e)+'. No readings have been invented.','bad');return false}}
function useDeviceForAir(){if(!navigator.geolocation){status('aqMessage','Geolocation is unavailable in this browser.','bad');return}if(!window.isSecureContext){status('aqMessage','Use HTTPS/ GitHub Pages to request device location.','bad');return}status('aqMessage','Requesting one device location fix. If you grant permission, coordinates are then sent to Open-Meteo for this explicit lookup.');navigator.geolocation.getCurrentPosition(p=>loadAir(p.coords.latitude,p.coords.longitude,'Device location (permission granted)'),e=>status('aqMessage','Location not available ('+e.message+'). Use a preset location or allow permission.','warn'),{enableHighAccuracy:true,timeout:18000,maximumAge:3000})}
function initAir(){if(!$('page-airquality'))return;$('aqRefresh')?.addEventListener('click',()=>loadAir());$('aqLocation')?.addEventListener('change',()=>loadAir());$('aqUseLocation')?.addEventListener('click',useDeviceForAir);$('aqExport')?.addEventListener('click',()=>{if(!lastAir){status('aqMessage','Load a model series first.','warn');return}const h=lastAir.hourly,t=h.time||[],rows=[['time_local','pm2_5_ug_m3','pm10_ug_m3','us_aqi_model']];for(let i=0;i<t.length;i++)rows.push([t[i],h.pm2_5?.[i]??'',h.pm10?.[i]??'',h.us_aqi?.[i]??'']);download('terravex-air-quality-model.csv',rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')});}
const evtType=e=>{const cats=(e.categories||[]).map(c=>(c.id||c.title||'').toLowerCase()).join(' ');if(cats.includes('storm'))return'storm';if(cats.includes('wildfire')||cats.includes('fire'))return'fire';if(cats.includes('volcano'))return'volcano';return'other'};
function eventPoint(e){const arr=Array.isArray(e.geometry)?e.geometry:[];function firstPair(node){if(!Array.isArray(node))return null;if(node.length>=2&&typeof node[0]==='number'&&typeof node[1]==='number')return [node[0],node[1]];for(const child of node){const p=firstPair(child);if(p)return p;}return null}for(let i=arr.length-1;i>=0;i--){const p=firstPair(arr[i]?.coordinates);if(p)return {lon:p[0],lat:p[1],date:arr[i].date||''}}return null}
function drawEonet(){const c=$('eonetCanvas');if(!c)return;const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#061421';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#18374b';ctx.lineWidth=1;for(let lon=-150;lon<=150;lon+=30){const x=(lon+180)/360*w;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let lat=-60;lat<=60;lat+=30){const y=(90-lat)/180*h;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}// Low-detail continent silhouettes are schematic, not boundary data.
const polys=[[[-168,70],[-130,72],[-105,55],[-80,48],[-60,20],[-82,5],[-110,25],[-130,50]],[[-80,12],[-50,5],[-35,-20],[-70,-55],[-80,-20]],[[-18,35],[40,35],[52,5],[30,-35],[10,-30],[-5,0]],[[-10,70],[50,65],[145,55],[170,40],[120,10],[95,0],[75,20],[45,30],[15,45]],[ [112,-12],[155,-10],[150,-40],[120,-45] ]];ctx.fillStyle='#183a4a';ctx.strokeStyle='#2a6074';for(const p of polys){ctx.beginPath();p.forEach(([lon,lat],i)=>{const x=(lon+180)/360*w,y=(90-lat)/180*h;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fill();ctx.stroke()}const filtered=lastEvents.filter(e=>{const sel=$('eonetFilter')?.value||'all';return sel==='all'||(e.categories||[]).some(c=>c.id===sel||c.title?.toLowerCase().replaceAll(' ','')===sel.toLowerCase())});filtered.forEach(e=>{const p=eventPoint(e);if(!p||Math.abs(p.lat)>90||Math.abs(p.lon)>180)return;const x=(p.lon+180)/360*w,y=(90-p.lat)/180*h,t=evtType(e),color=t==='storm'?'#44e2ee':t==='fire'?'#ff986e':t==='volcano'?'#ff647c':'#b9a0ff';ctx.beginPath();ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=9;ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.beginPath();ctx.strokeStyle=color+'99';ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke()});ctx.fillStyle='#8caabe';ctx.font='12px system-ui';ctx.fillText(filtered.length+' returned open event(s) · schematic geographic plot',12,h-12)}
function renderEvents(){const sel=$('eonetFilter')?.value||'all',list=lastEvents.filter(e=>sel==='all'||(e.categories||[]).some(c=>c.id===sel||c.title?.toLowerCase().replaceAll(' ','')===sel.toLowerCase()));$('eonetCount').textContent=lastEvents.length;$('eonetStorms').textContent=lastEvents.filter(e=>evtType(e)==='storm').length;$('eonetFires').textContent=lastEvents.filter(e=>evtType(e)==='fire').length;$('eonetVolcanoes').textContent=lastEvents.filter(e=>evtType(e)==='volcano').length;drawEonet();const host=$('eonetList');if(!host)return;if(!list.length){host.innerHTML='<div class="muted">No matching open events in this response. This does not mean no hazards exist.</div>';return}host.innerHTML=list.slice(0,70).map(e=>{const p=eventPoint(e),type=evtType(e),icon=type==='storm'?'ϟ':type==='fire'?'♨':type==='volcano'?'△':'◉',cat=(e.categories||[]).map(c=>c.title||c.id).join(', ')||'Uncategorized',time=p?.date?new Date(p.date).toLocaleString():'Time unavailable';const link=e.link||'https://eonet.gsfc.nasa.gov/docs/v3';return '<article class="adv-event"><span class="adv-event-icon">'+icon+'</span><div><b>'+esc(e.title||'Untitled natural event')+'</b><small>'+esc(cat)+' · '+esc(time)+'</small><small>'+(p?fmt(p.lat,2)+'°, '+fmt(p.lon,2)+'°':'No point coordinate in latest geometry')+'</small><a href="'+esc(link)+'" target="_blank" rel="noopener">SOURCE RECORD ↗</a></div></article>'}).join('')}
async function loadEonet(){badge('eonetStatus','FETCHING','sim');status('eonetMessage','Retrieving NASA EONET v3 open-event catalogue…');try{const d=await fetchWithTimeout('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=100',13000);if(!Array.isArray(d.events))throw new Error('Unexpected EONET response');lastEvents=d.events;const nextIds=new Set(lastEvents.map(e=>String(e.id)));if(eonetBaseline&&$('eonetWatchToggle')?.checked){for(const ev of lastEvents.filter(e=>!lastEonetIds.has(String(e.id)))){const cat=(ev.categories||[]).map(c=>c.title||c.id).join(', ')||'Uncategorized';window.dispatchEvent(new CustomEvent('terravex:advanced-alert',{detail:{type:'NASA EONET',title:'New global natural-event record listed',detail:(ev.title||'Untitled event')+' · '+cat+'. Curated global catalogue entry; not a local official warning.',level:'info',source:'NASA EONET v3',id:String(ev.id),notify:false}}));}}lastEonetIds=nextIds;eonetBaseline=true;renderEvents();badge('eonetStatus','SOURCE CONNECTED','live');status('eonetMessage','Retrieved '+lastEvents.length+' open curated events at '+new Date().toLocaleString()+'. Categories and location precision depend on source records. Not an official local warning feed.','good')}catch(e){badge('eonetStatus','OFFLINE','warn');status('eonetMessage','NASA EONET endpoint unavailable: '+String(e.message||e)+'. No synthetic events have been substituted.','bad');$('eonetList').innerHTML='<p class="muted">No remote response. Try again later or open the NASA EONET site directly.</p>'}}
function initEonet(){if(!$('page-nasaevents'))return;$('eonetRefresh')?.addEventListener('click',loadEonet);$('eonetFilter')?.addEventListener('change',renderEvents)}
function haversineM(lat1,lon1,lat2,lon2){const rad=x=>x*Math.PI/180,R=6371008.8,dlat=rad(lat2-lat1),dlon=rad(lon2-lon1),a=Math.sin(dlat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dlon/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(a)))}
function initialBearing(lat1,lon1,lat2,lon2){const r=x=>x*Math.PI/180,y=Math.sin(r(lon2-lon1))*Math.cos(r(lat2)),x=Math.cos(r(lat1))*Math.sin(r(lat2))-Math.sin(r(lat1))*Math.cos(r(lat2))*Math.cos(r(lon2-lon1));return (Math.atan2(y,x)*180/Math.PI+360)%360}
function drawGeo(distance,bearing){const c=$('geoVectorCanvas');if(!c)return;const x=c.getContext('2d'),w=c.width,h=c.height;x.clearRect(0,0,w,h);const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#081d2d');g.addColorStop(1,'#06111b');x.fillStyle=g;x.fillRect(0,0,w,h);x.strokeStyle='#17394c';for(let i=1;i<8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(let i=1;i<5;i++){x.beginPath();x.moveTo(0,i*h/5);x.lineTo(w,i*h/5);x.stroke()}const cx=w*.5,cy=h*.55,angle=(bearing||0)*Math.PI/180,len=Math.min(w*.34,Math.max(35,Math.log10(Math.max(distance||0,0)+1)*65)),ex=cx+Math.sin(angle)*len,ey=cy-Math.cos(angle)*len;x.strokeStyle='#2f9bb9';x.fillStyle='#44e2ee';x.lineWidth=2;x.beginPath();x.arc(cx,cy,9,0,Math.PI*2);x.fill();x.stroke();x.strokeStyle='#44e2ee';x.lineWidth=4;x.shadowColor='#44e2ee';x.shadowBlur=12;x.beginPath();x.moveTo(cx,cy);x.lineTo(ex,ey);x.stroke();x.beginPath();x.moveTo(ex,ey);x.lineTo(ex-10*Math.cos(angle-.45),ey-10*Math.sin(angle-.45));x.moveTo(ex,ey);x.lineTo(ex-10*Math.cos(angle+.45),ey-10*Math.sin(angle+.45));x.stroke();x.shadowBlur=0;x.fillStyle='#e0f7ff';x.font='bold 15px system-ui';x.textAlign='center';x.fillText('Epoch B',ex,ey-15);x.fillStyle='#a8c4d7';x.fillText('Epoch A',cx,cy+28);x.textAlign='left';x.font='12px system-ui';x.fillText('Direction '+fmt(bearing,2)+'°',15,22);x.fillText('Line length is visually scaled, not a map scale',15,h-14)}
function calcGeo(){lastGeo=null;const a={lat:Number($('geoLatA').value),lon:Number($('geoLonA').value)},b={lat:Number($('geoLatB').value),lon:Number($('geoLonB').value)},years=Number($('geoYears').value),sigma=Number($('geoSigma').value);if(![a.lat,a.lon,b.lat,b.lon,years,sigma].every(Number.isFinite)||Math.abs(a.lat)>90||Math.abs(b.lat)>90||Math.abs(a.lon)>180||Math.abs(b.lon)>180||years<=0||sigma<0){['geoDistance','geoBearing','geoRate','geoRateSigma'].forEach(id=>{if($(id))$(id).textContent='—'});$('geoEquation').textContent='Calculation blocked by invalid input.';status('geoMessage','Invalid input. Latitude must be ±90°, longitude ±180°, duration positive, uncertainty non-negative.','bad');return}const d=haversineM(a.lat,a.lon,b.lat,b.lon),bearing=initialBearing(a.lat,a.lon,b.lat,b.lon),v=d*1000/years,sigRate=Math.sqrt(2)*sigma/years;lastGeo={epochA:a,epochB:b,durationYears:years,perEpochHorizontalSigmaMm:sigma,displacementM:d,azimuthDeg:bearing,rateMmPerYear:v,rateSigmaOneSigmaMmPerYear:sigRate,method:'Spherical haversine; independent equal epoch uncertainties; approximate local horizontal analysis',classification:'User-input calculation; not live GNSS telemetry',calculatedAt:new Date().toISOString()};$('geoDistance').textContent=d<1?fmt(d*1000,2)+' mm':fmt(d,4)+' m';$('geoBearing').textContent=fmt(bearing,2)+'°';$('geoRate').textContent=fmt(v,3)+' mm/year';$('geoRateSigma').textContent='±'+fmt(sigRate,3)+' mm/year';$('geoEquation').textContent='v = '+fmt(d,6)+' m / '+fmt(years,3)+' yr = '+fmt(v,3)+' mm/yr; σv = √(σA²+σB²)/Δt = '+fmt(sigRate,3)+' mm/yr';drawGeo(d,bearing);status('Calculation complete. Results describe the coordinate inputs only. Real tectonic motion requires reference-frame-corrected survey epochs, monument stability and formal uncertainty analysis.','good')}
function useLastFixForGeo(){if(!lastDeviceFix){status('geoMessage','No location-sharing event available. Open Live Location, opt into the Bangladesh map overlay, and obtain a position fix. Device position is not a substitute for survey-grade GNSS.','warn');return}const lat=Number(lastDeviceFix.lat),lon=Number(lastDeviceFix.lon);$('geoLatB').value=lat.toFixed(8);$('geoLonB').value=lon.toFixed(8);status('geoMessage','Copied a recent browser location into Epoch B. Consumer device location is not survey-quality and should not be interpreted as plate displacement.','warn');calcGeo()}
function initGeo(){if(!$('page-geodesy'))return;$('geoCalculate')?.addEventListener('click',calcGeo);$('geoExport')?.addEventListener('click',()=>{if(!lastGeo)calcGeo();if(lastGeo)download('terravex-gnss-geodesy-scenario.json',JSON.stringify(lastGeo,null,2))});$('geoUseLocation')?.addEventListener('click',useLastFixForGeo);window.addEventListener('terravex:live-location',e=>{const d=e.detail||{};if(Number.isFinite(d.lat)&&Number.isFinite(d.lon))lastDeviceFix=d});$('geoLatA')?.addEventListener('change',()=>status('geoMessage','Inputs changed; press Calculate displacement to update the result.','warn'));calcGeo()}
const energyIds=['enPV','enSun','enDerate','enWind','enCF','enFlow','enHead','enHydroEta','enHydroHours','enLoad','enBattery','enGridFactor','enPvCapex','enWindCapex','enHydroCapex','enBatteryCapex','enTariff'];
function energyInputs(){const o={};for(const id of energyIds){o[id]=Number($(id)?.value);if(!Number.isFinite(o[id])||o[id]<0)throw new Error('All input values must be non-negative finite numbers.')}if(o.enDerate>100||o.enCF>100||o.enHydroEta>100||o.enHydroHours>24||o.enSun>12||o.enLoad===0)throw new Error('Check percentage/hour ranges and load > 0.');return o}
function drawEnergy(r){const c=$('enFlowCanvas');if(!c)return;const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#061421';ctx.fillRect(0,0,w,h);for(let i=0;i<12;i++){ctx.strokeStyle='rgba(56,124,154,.12)';ctx.beginPath();ctx.moveTo(i*w/12,0);ctx.lineTo(i*w/12,h);ctx.stroke()}const boxes=[{x:20,y:32,w:145,h:60,name:'SOLAR PV',val:fmt(r.pv,1)+' kWh/d',color:'#ffc66b'},{x:20,y:134,w:145,h:60,name:'WIND',val:fmt(r.wind,1)+' kWh/d',color:'#44e2ee'},{x:20,y:236,w:145,h:60,name:'MICRO-HYDRO',val:fmt(r.hydro,2)+' kWh/d',color:'#9a83ff'}];for(const b of boxes){ctx.fillStyle='#0b2234';ctx.strokeStyle=b.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(b.x,b.y,b.w,b.h,10);ctx.fill();ctx.stroke();ctx.fillStyle=b.color;ctx.font='bold 10px system-ui';ctx.fillText(b.name,b.x+12,b.y+21);ctx.fillStyle='#deeff8';ctx.font='bold 13px system-ui';ctx.fillText(b.val,b.x+12,b.y+44);ctx.beginPath();ctx.strokeStyle=b.color;ctx.lineWidth=2;ctx.moveTo(b.x+b.w,b.y+b.h/2);ctx.bezierCurveTo(230,b.y+b.h/2,220,175,295,175);ctx.stroke();for(let k=0;k<4;k++){const xx=b.x+b.w+((Date.now()/18+k*55)%115);ctx.fillStyle=b.color;ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(xx,b.y+b.h/2,2.2,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}}
function node(x,y,w,h,title,sub,color){ctx.fillStyle='#0a1e2e';ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(x,y,w,h,12);ctx.fill();ctx.stroke();ctx.fillStyle=color;ctx.font='bold 12px system-ui';ctx.fillText(title,x+12,y+25);ctx.fillStyle='#a4c0d2';ctx.font='11px system-ui';ctx.fillText(sub,x+12,y+47)}node(295,140,170,74,'POWER CONVERSION','inverter / controller','#44e2ee');node(510,72,135,68,'BATTERY','storage scenario','#9a83ff');node(510,208,135,68,'LOAD','daily demand','#4de0ae');ctx.strokeStyle='#44e2ee';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(465,163);ctx.lineTo(510,106);ctx.moveTo(465,188);ctx.lineTo(510,237);ctx.stroke();ctx.fillStyle='#b6cfdf';ctx.font='10px system-ui';ctx.fillText('Total generation '+fmt(r.total,2)+' kWh/day',295,262);ctx.fillText('Demand '+fmt(r.load,2)+' kWh/day · balance '+(r.balance>=0?'+':'')+fmt(r.balance,2),295,282);ctx.fillStyle=r.balance>=0?'#4de0ae':'#ff986e';ctx.font='bold 12px system-ui';ctx.fillText(r.balance>=0?'SCENARIO SURPLUS':'SCENARIO DEFICIT',295,307)}
function calculateEnergy(){lastEnergy=null;try{const x=energyInputs(),pv=x.enPV*x.enSun*x.enDerate/100,wind=x.enWind*x.enCF/100*24,hydroPower=9.81*x.enFlow*x.enHead*x.enHydroEta/100,hydro=hydroPower*x.enHydroHours,total=pv+wind+hydro,annual=total*365,loadAnnual=x.enLoad*365,useful=Math.min(annual,loadAnnual),coverage=total/x.enLoad*100,autonomy=x.enBattery/x.enLoad,co2=useful*x.enGridFactor,capex=x.enPV*x.enPvCapex+x.enWind*x.enWindCapex+hydroPower*x.enHydroCapex+x.enBattery*x.enBatteryCapex,savings=useful*x.enTariff,payback=savings>0?capex/savings:Infinity;const r={pv,wind,hydro,hydroPower,total,load:x.enLoad,balance:total-x.enLoad,annual,useful,coverage,autonomy,co2,capex,savings,payback,inputs:x,calcAt:new Date().toISOString()};lastEnergy=r;$('enPVOut').textContent=fmt(pv,2)+' kWh/d';$('enWindOut').textContent=fmt(wind,2)+' kWh/d';$('enHydroOut').textContent=fmt(hydro,3)+' kWh/d';$('enTotalOut').textContent=fmt(total,2)+' kWh/d';$('enCoverage').textContent=fmt(coverage,1)+'%';$('enAutonomy').textContent=fmt(autonomy,2)+' days';$('enUsefulAnnual').textContent=fmt(useful,0)+' kWh/yr';$('enCO2').textContent=fmt(co2,0)+' kg/yr';$('enCapex').textContent='৳'+fmt(capex,0);$('enPayback').textContent=Number.isFinite(payback)?fmt(payback,1)+' years':'Not finite';$('enFormula').textContent='Epv='+fmt(pv,2)+'; Ewind='+fmt(wind,2)+'; Phydro=9.81QHη='+fmt(hydroPower,3)+' kW; Etotal/day='+fmt(total,2)+' kWh; useful annual energy capped at annual load='+fmt(useful,0)+' kWh.';badge('enStatus',total>=x.enLoad?'BALANCE ≥ LOAD':'DEFICIT',''+(total>=x.enLoad?'live':'warn'));status('Scenario recalculated. Resource availability, costs, capacity factor, performance ratio and grid emissions are user inputs. No source-specific Bangladesh market price or audited site yield is implied.','good');drawEnergy(r)}catch(e){badge('enStatus','INVALID INPUT','warn');status('Calculation blocked: '+String(e.message||e),'bad')}}
function initEnergy(){if(!$('page-energyplanner'))return;$('enCalculate')?.addEventListener('click',calculateEnergy);$('enReset')?.addEventListener('click',()=>{const defs={enPV:5,enSun:4.2,enDerate:78,enWind:2,enCF:18,enFlow:.015,enHead:2,enHydroEta:55,enHydroHours:12,enLoad:14,enBattery:12,enGridFactor:.55,enPvCapex:90000,enWindCapex:150000,enHydroCapex:160000,enBatteryCapex:25000,enTariff:8};for(const [id,v] of Object.entries(defs))$(id).value=v;calculateEnergy()});$('enExport')?.addEventListener('click',()=>{calculateEnergy();if(lastEnergy)download('terravex-hybrid-energy-scenario.json',JSON.stringify({...lastEnergy,classification:'engineering estimate; not a commissioned project proposal'},null,2))});energyIds.forEach(id=>$(id)?.addEventListener('change',()=>{badge('enStatus','CHANGES PENDING','sim')}));calculateEnergy()}
const probes=[{id:'usgs',name:'USGS earthquake GeoJSON',url:'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',kind:'json'},{id:'weather',name:'Open-Meteo weather model',url:'https://api.open-meteo.com/v1/forecast?latitude=23.8103&longitude=90.4125&current=temperature_2m&timezone=Asia%2FDhaka',kind:'json'},{id:'air',name:'Open-Meteo air-quality model',url:'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=23.8103&longitude=90.4125&current=pm2_5,us_aqi&timezone=Asia%2FDhaka',kind:'json'},{id:'eonet',name:'NASA EONET v3',url:'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=1',kind:'json'},{id:'gibs',name:'NASA GIBS WMS',url:'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?service=WMS&request=GetCapabilities',kind:'text'},{id:'marine',name:'Open-Meteo Marine model',url:'https://marine-api.open-meteo.com/v1/marine?latitude=21.4272&longitude=92.0058&current=wave_height,sea_level_height_msl&timezone=Asia%2FDhaka',kind:'json'},{id:'gebco',name:'GEBCO bathymetry WMS',url:'https://wms.gebco.net/mapserv?SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0',kind:'text'}];
function renderHealth(rows){const host=$('healthRows');if(!host)return;host.innerHTML=rows.map(r=>'<div class="health-row"><div><b>'+esc(r.name)+'</b><small>'+esc(r.detail||r.url)+'</small><small>Checked: '+esc(r.checked||'—')+'</small></div><div class="health-side"><span class="health-pill '+(r.state==='UP'?'up':r.state==='DOWN'?'down':'degraded')+'">'+esc(r.state)+'</span><strong>'+(Number.isFinite(r.ms)?fmt(r.ms,0)+' ms':'—')+'</strong><em>'+esc(r.http||'no status')+'</em></div></div>').join('')}
async function probeOne(p){const t=performance.now();try{const body=await fetchWithTimeout(p.url,8500,p.kind==='text');if(p.kind==='json'&&(!body||typeof body!=='object'))throw new Error('Unexpected response');if(p.kind==='text'&&!String(body).includes('WMS_Capabilities')&&!String(body).includes('WMT_MS_Capabilities'))throw new Error('Capabilities XML signature not detected');return {...p,state:'UP',ms:performance.now()-t,http:'HTTP 200',detail:'Request succeeded; endpoint response parsed',checked:new Date().toLocaleTimeString()}}catch(e){return {...p,state:'UNVERIFIED',ms:performance.now()-t,http:'not reached',detail:'Browser probe failed (network, CORS, timeout or provider error): '+String(e.message||e).slice(0,100),checked:new Date().toLocaleTimeString()}}}
async function runHealth(){badge('healthSummary','PROBING','sim');$('healthProbe').disabled=true;renderHealth(probes.map(p=>({...p,state:'WAITING',detail:'Request pending'})));const rows=await Promise.all(probes.map(probeOne));healthLast=rows;renderHealth(rows);const up=rows.filter(r=>r.state==='UP').length;badge('healthSummary',up+'/'+rows.length+' RESPONDING',up===rows.length?'live':up?'warn':'warn');}
function parseServiceWorkerAssetList(source, name) {
 const expression = new RegExp('const\\s+' + name + '\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*;');
 const match = source.match(expression);
 if (!match) throw new Error('The service worker does not expose ' + name + '.');
 const values = [], token = /["']([^"']+)["']/g;
 let found;
 while ((found = token.exec(match[1]))) values.push(found[1]);
 return values;
}
async function auditCurrentShellCache() {
 const scopeUrl = new URL('./', document.baseURI);
 const swResponse = await fetch(new URL('./sw.js', document.baseURI), {cache:'no-store'});
 if (!swResponse.ok) throw new Error('Cannot read the deployed service worker (HTTP ' + swResponse.status + ').');
 const swSource = await swResponse.text();
 const required = parseServiceWorkerAssetList(swSource, 'REQUIRED_SHELL');
 const optional = parseServiceWorkerAssetList(swSource, 'OPTIONAL_ASSETS');
 const names = (await caches.keys()).filter(name => name.startsWith('terravex-apex-shell-')).sort();
 const shellName = names.length ? names[names.length - 1] : null;
 if (!shellName) return {shellName:null, keyCount:0, missingRequired:required, missingOptional:optional};
 const cache = await caches.open(shellName);
 const keys = await cache.keys();
 const cachedPaths = new Set(keys.map(request => new URL(request.url).pathname));
 const missing = list => list.filter(asset => !cachedPaths.has(new URL(asset, scopeUrl).pathname));
 return {shellName, keyCount:keys.length, missingRequired:missing(required), missingOptional:missing(optional)};
}
async function setupPWA(){
 if (!$('pwaStatus')) return;
 const scopeUrl = new URL('./', document.baseURI);
 const currentIsInstalled = !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
 if (currentIsInstalled) { badge('pwaStatus','APP INSTALLED','live'); $('pwaMessage').textContent = 'TERRAVEX APEX is running in standalone app mode.'; }
 if (!window.isSecureContext || !('serviceWorker' in navigator)) {
  badge('pwaStatus','SECURE ORIGIN REQUIRED','warn');
  $('pwaMessage').textContent = 'The page cannot register an offline service worker here. Do not open index.html directly as file://. Serve over HTTPS (GitHub Pages) or run START-TERRAVEX-WEB-APP.bat for http://127.0.0.1:8000.';
  $('pwaCacheState').textContent = 'NOT AVAILABLE'; $('pwaCacheBar').style.width = '0%'; return;
 }
 try {
  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (!manifestLink) throw new Error('No web app manifest link found in index.html.');
  const manifestResponse = await fetch(manifestLink.href, {cache:'no-store'});
  if (!manifestResponse.ok) throw new Error('Manifest request returned HTTP ' + manifestResponse.status + '.');
  const manifest = await manifestResponse.json();
  if (!(manifest.name || manifest.short_name) || !manifest.start_url || !(manifest.display || manifest.display_override)) throw new Error('Manifest is missing a required name, start_url, or display setting.');
  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  if (!icons.some(i => (i.sizes || '').split(/\s+/).includes('192x192')) || !icons.some(i => (i.sizes || '').split(/\s+/).includes('512x512'))) throw new Error('Manifest must declare 192×192 and 512×512 icons.');
  const startUrl = new URL(manifest.start_url, manifestLink.href);
  if (startUrl.origin !== location.origin || !startUrl.pathname.startsWith(scopeUrl.pathname)) throw new Error('Manifest start_url must remain inside the deployed app scope.');
  const reg = await navigator.serviceWorker.register(new URL('./sw.js', document.baseURI), {scope:scopeUrl.pathname, updateViaCache:'none'});
  await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('Service worker activation timed out after 12 seconds. Check the local asset URLs and browser console.')), 12000))]);
  const activeReg = await navigator.serviceWorker.getRegistration(scopeUrl.pathname);
  if (!activeReg?.active && !reg.active) throw new Error('Service worker registered but is not active yet. Reload once, then check the PWA diagnostics again.');
  const audit = await auditCurrentShellCache();
  if (!audit.shellName) {
   badge('pwaStatus','SHELL CACHE NOT FOUND','warn'); $('pwaCacheState').textContent = 'CACHE NOT FOUND'; $('pwaCacheBar').style.width = '20%';
   $('pwaMessage').textContent = 'The service worker is active, but no TERRAVEX app-shell cache was found. Reload once online, then refresh the cached app shell.'; return;
  }
  if (audit.missingRequired.length) {
   badge('pwaStatus','SHELL CACHE INCOMPLETE','warn'); $('pwaCacheState').textContent = 'MISSING ' + audit.missingRequired.length + ' REQUIRED FILES'; $('pwaCacheBar').style.width = '25%';
   $('pwaMessage').textContent = 'The current ' + audit.shellName + ' cache is incomplete. Missing required files: ' + audit.missingRequired.join(', ') + '. Confirm every PATCH file was uploaded to the repository root, then reload.'; return;
  }
  const optionalRuntimeGaps = audit.missingOptional.filter(path => /\.(?:js|css)$/i.test(path));
  const readyLabel = optionalRuntimeGaps.length ? 'PWA READY · OPTIONAL GAPS' : (currentIsInstalled ? 'APP INSTALLED' : 'PWA READY');
  badge('pwaStatus', readyLabel, optionalRuntimeGaps.length ? 'warn' : 'live');
  $('pwaMessage').textContent = 'Manifest, 192/512 icons, deployed start URL, active service worker and the current ' + audit.shellName + ' required shell were verified. Cache contains ' + audit.keyCount + ' resources.' + (optionalRuntimeGaps.length ? ' Optional enhancement files are not present: ' + optionalRuntimeGaps.join(', ') + '. The core app shell remains available; those optional modules need their original source files.' : '') + ' External feeds and maps still require internet.';
  $('pwaCacheState').textContent = 'ACTIVE · ' + audit.keyCount + ' RESOURCES'; $('pwaCacheBar').style.width = '100%';
  reg.addEventListener('updatefound', () => { $('pwaCacheState').textContent = 'UPDATING'; $('pwaCacheBar').style.width = '75%'; });
 } catch (e) {
  badge('pwaStatus','PWA CHECK FAILED','warn');
  $('pwaMessage').textContent = 'Install diagnostics failed: ' + String(e && e.message || e) + '. Confirm all files were uploaded to the same repository root, then reload the HTTPS/local URL. For one-click local install, run START-TERRAVEX-WEB-APP.bat from the extracted package.';
  $('pwaCacheState').textContent = 'DEGRADED'; $('pwaCacheBar').style.width = '15%';
 }
}
async function refreshPwaShell(){
 const btn = $('pwaRefresh'); if (btn) btn.disabled = true;
 try {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) throw new Error('Open this app through HTTPS or http://127.0.0.1.');
  badge('pwaStatus','UPDATING','sim'); $('pwaMessage').textContent = 'Checking the deployed service worker and refreshing the current app shell…';
  const scopeUrl = new URL('./', document.baseURI);
  let reg = await navigator.serviceWorker.getRegistration(scopeUrl.pathname);
  if (!reg) reg = await navigator.serviceWorker.register(new URL('./sw.js', document.baseURI), {scope:scopeUrl.pathname, updateViaCache:'none'});
  await reg.update();
  const worker = reg.installing || reg.waiting;
  if (worker) {
   await Promise.race([
    new Promise((resolve, reject) => {
     if (worker.state === 'activated') { resolve(); return; }
     if (worker.state === 'redundant') { reject(new Error('The new service worker install failed. The previous app shell remains active.')); return; }
     worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') resolve();
      else if (worker.state === 'redundant') reject(new Error('The new service worker install failed. Check missing required files in the repository root.'));
     });
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Update did not activate within 15 seconds.')), 15000))
   ]);
  }
  await navigator.serviceWorker.ready;
  const audit = await auditCurrentShellCache();
  if (!audit.shellName) throw new Error('No TERRAVEX app-shell cache exists yet. Reload the app once while online.');
  if (audit.missingRequired.length) throw new Error('Current ' + audit.shellName + ' cache is incomplete. Missing required files: ' + audit.missingRequired.join(', '));
  const optionalRuntimeGaps = audit.missingOptional.filter(path => /\.(?:js|css)$/i.test(path));
  badge('pwaStatus', optionalRuntimeGaps.length ? 'PWA READY · OPTIONAL GAPS' : 'PWA READY', optionalRuntimeGaps.length ? 'warn' : 'live');
  $('pwaCacheState').textContent = 'ACTIVE · ' + audit.keyCount + ' RESOURCES'; $('pwaCacheBar').style.width = '100%';
  $('pwaMessage').textContent = 'Current app shell verified: ' + audit.shellName + ' · ' + audit.keyCount + ' cached resources. Reload once to use the new shell.' + (optionalRuntimeGaps.length ? ' Optional enhancement modules still absent: ' + optionalRuntimeGaps.join(', ') + '.' : '') + ' Live feeds still require internet.';
 } catch (e) {
  badge('pwaStatus','UPDATE FAILED','warn'); $('pwaCacheState').textContent = 'DEGRADED'; $('pwaCacheBar').style.width = '20%';
  $('pwaMessage').textContent = 'Could not refresh the app shell: ' + String(e && e.message || e) + '. Check the browser console, upload all required files to the repository root, and retry.';
 } finally { if (btn) btn.disabled = false; }
}
function setupCommandPalette(){if(document.getElementById('commandOverlay'))return;const overlay=document.createElement('div');overlay.id='commandOverlay';overlay.className='command-overlay';overlay.innerHTML='<div class="command-dialog" role="dialog" aria-modal="true" aria-labelledby="commandTitle"><div class="command-head"><b id="commandTitle">TERRAVEX COMMAND PALETTE</b><button class="btn small-button" id="commandClose">Esc · Close</button></div><input id="commandSearch" class="command-search" type="search" placeholder="Search panels, tools and operations…" autocomplete="off" aria-label="Search application panels"><div id="commandResults" class="command-results"></div><div class="command-foot">Arrow through the list with mouse or keyboard · Enter to open · Ctrl/⌘ + K to toggle</div></div>';document.body.appendChild(overlay);const pages=[...document.querySelectorAll('.nav button[data-page]')].map(b=>({key:b.dataset.page,title:b.textContent.trim(),symbol:b.querySelector('span')?.textContent||'◈'}));const render=()=>{const q=$('commandSearch').value.toLowerCase().trim(),results=pages.filter(p=>p.title.toLowerCase().includes(q)||p.key.includes(q));$('commandResults').innerHTML=results.map(p=>'<button class="command-result" data-command-page="'+esc(p.key)+'"><span>'+esc(p.symbol)+'</span><span>'+esc(p.title)+'</span><small>OPEN ↵</small></button>').join('')||'<div class="muted" style="padding:18px">No matching panel.</div>';document.querySelectorAll('[data-command-page]').forEach(b=>b.addEventListener('click',()=>{document.querySelector('.nav button[data-page="'+b.dataset.commandPage+'"]')?.click();close()}))};function open(){overlay.classList.add('open');$('commandSearch').value='';render();setTimeout(()=>$('commandSearch').focus(),20)}function close(){overlay.classList.remove('open')}document.querySelectorAll('[data-open-command]').forEach(b=>b.addEventListener('click',open));$('commandClose').addEventListener('click',close);$('commandSearch').addEventListener('input',render);overlay.addEventListener('click',e=>{if(e.target===overlay)close()});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();overlay.classList.contains('open')?close():open()}if(e.key==='Escape'&&overlay.classList.contains('open'))close()});const top=$('refreshAll');if(top&&!document.getElementById('commandPaletteButton')){const b=document.createElement('button');b.className='btn';b.id='commandPaletteButton';b.textContent='⌘ Command';b.title='Open command palette (Ctrl/⌘ + K)';b.addEventListener('click',open);top.insertAdjacentElement('beforebegin',b)}render()}
function init(){initAir();initEonet();initGeo();initEnergy();$('healthProbe')?.addEventListener('click',runHealth);$('pwaRefresh')?.addEventListener('click',refreshPwaShell);$('healthGoLocation')?.addEventListener('click',()=>document.querySelector('.nav button[data-page="location"]')?.click());setupPWA();setupCommandPalette();window.addEventListener('resize',()=>{if(lastAir)drawLineChart($('aqChart'),[{label:'PM2.5 µg/m³',values:(lastAir.hourly.pm2_5||[]).slice(0,24).map(Number)},{label:'PM10 µg/m³',values:(lastAir.hourly.pm10||[]).slice(0,24).map(Number)}]);drawEonet();if(lastGeo)drawGeo(lastGeo.displacementM,lastGeo.azimuthDeg);if(lastEnergy)drawEnergy(lastEnergy)});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();


/* TERRAVEX ENGINEERING STUDIO v46 — geometry-aware live plan and AutoCAD 2007 DXF compatibility. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const LENGTH={m:1,ft:0.3048,cm:0.01,mm:0.001,km:1000};
 const AREA={m2:1,ft2:0.09290304,acre:4046.8564224,ha:10000,decimal:40.468564224,km2:1000000};
 const AREA_LABEL={m2:'m²',ft2:'ft²',acre:'ac',ha:'ha',decimal:'decimal',km2:'km²'};
 const FMT=(n,d=2)=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:d}):'—';
 let latest=null,raf=0,angle=0,lastFrame=0,entered=false,enterRepaintRaf=0,earthEntities=[],calcTimer=0;
 let unifiedModelCacheResult=null,unifiedModelCacheKey='',unifiedModelCacheModel=null;
 let catalog3d={renderer:null,scene:null,camera:null,group:null,raf:0,drag:null,resizeObserver:null,resizeHandler:null,visibilityObserver:null,visibilityHandler:null,inViewport:true,lastFrameAt:0,frameAccumulator:0,modelKey:'',pixelRatio:0,lastRenderMode:null,width:0,height:0,instanceCount:0,buildMs:0,zoom:1,failed:false};let catalog3dRequestVersion=0;let catalogThreeLoadPromise=null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function input(id){const e=$(id);return e?e.value:'';}
 const ARCH_PROFILES={
  residential:{label:'Residential building',short:'Residential',basePlate:720,floorHeight:3.15,glazing:28,waste:7,aspect:1.28,coverageNote:'Residential concept floor plate and site coverage heuristic',zones:[{name:'RESIDENTIAL UNITS',share:64},{name:'SHARED AMENITY / SUPPORT',share:18},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Repeated residential floor plate with dwelling zones, shared amenity/support area and a reserved vertical-service core zone.'},
  commercial:{label:'Commercial / office building',short:'Commercial office',basePlate:940,floorHeight:3.8,glazing:42,waste:7,aspect:1.32,coverageNote:'Office concept floor plate and site coverage heuristic',zones:[{name:'OPEN OFFICE / WORKSPACE',share:62},{name:'MEETING / SUPPORT',share:20},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Flexible workplace floor plate with open work zones, meeting/support zones and a reserved vertical-service core.'},
  education:{label:'Education building',short:'Education',basePlate:860,floorHeight:3.6,glazing:32,waste:8,aspect:1.3,coverageNote:'Education concept floor plate and site coverage heuristic',zones:[{name:'LEARNING / TEACHING ZONES',share:62},{name:'ADMIN / SHARED SUPPORT',share:20},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Teaching/learning zones with administrative and shared-support areas. Actual classroom sizes, circulation, accessibility and occupancy must be designed by an architect.'},
  healthcare:{label:'Healthcare building',short:'Healthcare',basePlate:1080,floorHeight:4.0,glazing:30,waste:8,aspect:1.28,coverageNote:'Healthcare concept floor plate and site coverage heuristic',zones:[{name:'CARE / CLINICAL ZONES',share:55},{name:'STAFF / DIAGNOSTIC SUPPORT',share:27},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Healthcare planning zones for care/clinical functions and staff/diagnostic support. This is not a clinical workflow, infection-control, medical-gas or life-safety layout.'},
  civic:{label:'Civic / community building',short:'Civic / community',basePlate:820,floorHeight:3.8,glazing:34,waste:7,aspect:1.25,coverageNote:'Civic concept floor plate and site coverage heuristic',zones:[{name:'PUBLIC / ASSEMBLY ZONES',share:60},{name:'ADMIN / COMMUNITY SUPPORT',share:22},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Public-facing/community zones, administration and shared support with a reserved vertical-service zone.'},
  hotel:{label:'Hotel / hospitality building',short:'Hotel / hospitality',basePlate:840,floorHeight:3.4,glazing:38,waste:8,aspect:1.34,coverageNote:'Hospitality concept floor plate and site coverage heuristic',zones:[{name:'GUEST ACCOMMODATION ZONES',share:62},{name:'AMENITY / HOUSEKEEPING SUPPORT',share:20},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Guest accommodation zones with amenity/housekeeping support. Room module, egress, fire compartments and hotel operations require specialist design.'},
  mixeduse:{label:'Mixed-use building',short:'Mixed-use',basePlate:980,floorHeight:3.75,glazing:38,waste:8,aspect:1.3,coverageNote:'Mixed-use concept floor plate and site coverage heuristic',zones:[{name:'PRIMARY PUBLIC / COMMERCIAL ZONES',share:58},{name:'SECONDARY / AMENITY SUPPORT',share:24},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Mixed-use floor plate concept with primary public/commercial zones, secondary amenity/support zones and reserved service core.'},
  industrial:{label:'Non-hazardous industrial building',short:'Non-hazardous industrial',basePlate:1320,floorHeight:4.8,glazing:18,waste:9,aspect:1.45,coverageNote:'Non-hazardous industrial concept floor plate and site coverage heuristic',zones:[{name:'GENERAL WORK / STORAGE ZONES',share:68},{name:'STAFF / SUPPORT ZONES',share:14},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Non-hazardous light industrial/storage planning zones only. Process engineering, hazardous materials, plant layout, heavy equipment foundations and industrial safety systems are excluded.'},
  duplex:{label:'Duplex residential typology',short:'Duplex residential',basePlate:560,floorHeight:3.15,glazing:30,waste:7,aspect:1.24,minFloors:2,coverageNote:'Two-level linked residential-unit concept heuristic',zones:[{name:'DUPLEX LIVING / PRIVATE ZONES',share:62},{name:'SHARED AMENITY / SUPPORT',share:18},{name:'VERTICAL CORE / SERVICES',share:20}],description:'Duplex residential typology with a two-level dwelling concept. For buildings with more storeys, this represents a repeated duplex-unit planning archetype, not a verified apartment schedule.'},
  triplex:{label:'Triplex residential typology',short:'Triplex residential',basePlate:600,floorHeight:3.15,glazing:30,waste:7,aspect:1.26,minFloors:3,coverageNote:'Three-level linked residential-unit concept heuristic',zones:[{name:'TRIPLEX LIVING / PRIVATE ZONES',share:62},{name:'SHARED AMENITY / SUPPORT',share:17},{name:'VERTICAL CORE / SERVICES',share:21}],description:'Triplex residential typology with a three-level linked dwelling concept. For buildings with more storeys, this represents a repeated triplex-unit planning archetype, not a verified apartment schedule.'},
  multinational:{label:'Multinational corporate campus (civilian)',short:'Multinational corporate',basePlate:1180,floorHeight:3.9,glazing:38,waste:7,aspect:1.42,coverageNote:'Civilian multinational office/campus planning heuristic',zones:[{name:'OFFICE / COLLABORATION ZONES',share:58},{name:'MEETING / PUBLIC / AMENITY',share:24},{name:'VERTICAL CORE / SERVICES',share:18}],description:'Civilian multinational office/campus concept with workplace, collaboration, public/amenity and shared services. This is not a security or defence installation design.'},
  ecofriendly:{label:'Eco-friendly sustainable building',short:'Eco-friendly',basePlate:820,floorHeight:3.35,glazing:25,waste:6,aspect:1.30,coverageNote:'Low-impact building concept heuristic; not an energy model',zones:[{name:'PRIMARY OCCUPIED / DAYLIT ZONES',share:60},{name:'GREEN / SHARED AMENITY ZONES',share:22},{name:'CORE / SERVICE / PLANT ALLOWANCE',share:18}],description:'Eco-friendly concept prioritising passive daylight, shading, natural-ventilation opportunities, rainwater reuse, green-roof allowance and lower-impact finish choices. Energy/carbon performance is not simulated or certified.'},
  civilprotection:{label:'Civil protection & emergency logistics campus',short:'Civil protection campus',basePlate:1420,floorHeight:4.2,glazing:22,waste:8,aspect:1.48,coverageNote:'Public emergency response campus heuristic',zones:[{name:'PUBLIC EMERGENCY COORDINATION / TRAINING',share:32},{name:'SHELTER / CLINIC / COMMUNITY SUPPORT',share:34},{name:'RELIEF STORAGE / SHARED SERVICES',share:34}],description:'Civilian emergency-management campus for public coordination, community shelter, first-aid/clinic support, training and relief logistics. Military-base, weapons, force-protection and combat-operational layouts are excluded.'}
 };
 const LAYOUT_STYLE_META={
  auto:{label:'Automatic by building use',description:'Selects a suitable planning pattern from the current civilian building typology; the selected result remains visible in the drawing and report.'},
  'central-core':{label:'Central service core',description:'Groups vertical circulation and building services near the centre, with functional zones arranged around the core.'},
  linear:{label:'Linear / wing arrangement',description:'Organises major functional zones in a linear sequence along the floor plate.'},
  'double-loaded':{label:'Double-loaded corridor',description:'Places functional wings on both sides of a central circulation spine; useful as a planning concept for repeated accommodation and support layouts.'},
  'single-loaded':{label:'Single-loaded corridor',description:'Places primary functional zones along one side of a circulation edge to support daylight-facing planning concepts.'},
  'split-wing':{label:'Split-wing / dual-side core',description:'Separates the floor plate into two wings with a central circulation and service zone.'},
  courtyard:{label:'Courtyard perimeter',description:'Arranges occupied programme zones around an open-to-sky internal court for shared outdoor space and perimeter daylight.'},
  atrium:{label:'Central atrium',description:'Creates a smaller internal void as a shared visual/daylight focus; smoke control, fire strategy and structure are not designed.'},
  'u-courtyard':{label:'U-shaped courtyard',description:'Uses a central court with an open connection to the site edge, producing a U-shaped planning concept.'},
  'l-courtyard':{label:'L-shaped courtyard / wing',description:'Concentrates programme into two adjoining wings and leaves an open corner court.'},
  radial:{label:'Radial / hub-and-spoke',description:'Places a central shared hub with radial circulation links to perimeter programme zones.'},
  cluster:{label:'Cluster / neighbourhood',description:'Groups smaller functional zones around shared central circulation; useful for community, co-living and learning concepts.'},
  'modular-grid':{label:'Modular grid / flexible bays',description:'Uses a repeatable planning grid to support adaptable rooms, partitions and future fit-out changes; structural grid design is not implied.'},
  'podium-tower':{label:'Podium-and-tower / mixed-use',description:'Separates a broad podium planning field from a compact upper-level tower/core zone; floor-specific podium/tower geometry still needs architect input.'},
  'biophilic-spine':{label:'Biophilic daylight spine',description:'Reserves a central green/daylight spine between occupied planning zones; daylight, ventilation and energy performance are not simulated.'},
  'campus-pavilion':{label:'Campus / pavilion clusters',description:'Distributes several pavilion-like programme groups around shared circulation and landscape space; suitable for low-rise campus planning concepts.'}
 };
 function resolveLayoutStyle(style,use){if(style&&style!=='auto'&&Object.prototype.hasOwnProperty.call(LAYOUT_STYLE_META,style))return style;const map={healthcare:'double-loaded',hotel:'double-loaded',residential:'courtyard',duplex:'courtyard',triplex:'courtyard',education:'courtyard',civic:'atrium',mixeduse:'podium-tower',commercial:'modular-grid',multinational:'modular-grid',industrial:'modular-grid',ecofriendly:'biophilic-spine',civilprotection:'campus-pavilion'};return map[use]||'central-core';}
 function floorTier(floors){return floors<=5?{coverage:45,multiplier:1}:floors<=15?{coverage:42,multiplier:1.02}:floors<=30?{coverage:38,multiplier:1.06}:floors<=60?{coverage:32,multiplier:1.12}:{coverage:28,multiplier:1.18};}
 function polygonPoints(n,side,rotation=-Math.PI/2){const radius=side/(2*Math.sin(Math.PI/n));return Array.from({length:n},(_,i)=>{const t=rotation+2*Math.PI*i/n;return [radius*Math.cos(t),radius*Math.sin(t)]});}
 const FOOTPRINT_GEOMETRY_V128=window.TERRAVEX_FOOTPRINT_GEOMETRY_V128||null;
 const isExtendedFootprintGeometry=geometry=>!!(FOOTPRINT_GEOMETRY_V128&&FOOTPRINT_GEOMETRY_V128.isExtended(geometry));
 const isSideFootprintGeometry=geometry=>!!(FOOTPRINT_GEOMETRY_V128&&FOOTPRINT_GEOMETRY_V128.isSideGeometry(geometry));
 function geometryDimensions(area,geometry,aspect){
  if(geometry==='rectangle'){const a=Math.sqrt(area*aspect),b=area/a;return {dimA:a,dimB:b};}
  if(geometry==='square')return {dimA:Math.sqrt(area),dimB:Math.sqrt(area)};
  if(geometry==='circle'){const d=Math.sqrt(4*area/Math.PI);return {dimA:d,dimB:d};}
  const sides=geometry==='triangle'?3:geometry==='pentagon'?5:geometry==='octagon'?8:0;
  if(sides){const side=Math.sqrt(4*area*Math.tan(Math.PI/sides)/sides);return {dimA:side,dimB:side};}
  if(isExtendedFootprintGeometry(geometry)){const g=FOOTPRINT_GEOMETRY_V128.geometry(geometry,area,aspect);return {dimA:isSideFootprintGeometry(geometry)?g.sideLength:g.spanX,dimB:g.spanY};}
  throw new Error('Choose an available footprint shape or None.');
 }
 function makeAutoAssumptions(floors,use,geometry='rectangle'){
  if(!Number.isInteger(floors)||floors<1||floors>100)throw new Error('Enter a whole-number storey count from 1 to 100.');
  const profile=ARCH_PROFILES[use];if(!profile)throw new Error('Choose one of the listed civilian building types.');
  if(profile.minFloors&&floors<profile.minFloors)throw new Error(profile.label+' requires at least '+profile.minFloors+' storeys in this concept selector.');
  const geometryNone=geometry==='none',modelGeometry=geometryNone?'rectangle':geometry;
  if(!['square','rectangle','circle','triangle','pentagon','octagon'].includes(modelGeometry)&&!isExtendedFootprintGeometry(modelGeometry))throw new Error('Choose a supported plot geometry or None.');
  const tier=floorTier(floors),floorPlate=profile.basePlate*tier.multiplier,coverage=tier.coverage,plotArea=floorPlate/(coverage/100),dims=geometryDimensions(plotArea,modelGeometry,profile.aspect);
  return {floors,use,profile,floorPlate,coverage,plotArea,dimA:dims.dimA,dimB:dims.dimB,floorHeight:profile.floorHeight,glazing:profile.glazing,waste:profile.waste,aspect:profile.aspect,geometry,modelGeometry,plotGeometrySpecified:!geometryNone,source:geometryNone?'NO PLOT / FOOTPRINT GEOMETRY SELECTED · neutral rectangular proxy is internal visualization only; not a site boundary or measured footprint':'Terravex typology and geometry heuristic; not satellite-derived, surveyed or authority-approved'};
 }

 let currentAuto=null,satelliteContext=null;
 function autoSummaryHtml(a){if(a.geometry==='none')return '<div class="eng-auto-grid"><span><small>PLOT / FOOTPRINT GEOMETRY</small><b>NONE SELECTED</b></span><span><small>CONCEPT MASSING</small><b>Neutral visual proxy only</b></span><span><small>STOREYS</small><b>'+a.floors+'</b></span><span><small>CONCEPT HEIGHT</small><b>'+FMT(a.floors*a.floorHeight,2)+' m</b></span></div><p>No plot boundary, plot dimensions, site area, footprint measurement, site coverage or FAR is specified. A neutral rectangle is retained internally only to keep the concept massing and schematic floor-plan preview visible; it is not reported or exported as a measured plot or footprint.</p>';const conv={acre:a.plotArea/4046.8564224,ha:a.plotArea/10000,decimal:a.plotArea/40.468564224,ft2:a.plotArea/0.09290304},shapeLabel={square:'Square',rectangle:'Rectangle',circle:'Circular',triangle:'Equilateral triangle',pentagon:'Regular pentagon',octagon:'Regular octagon',...(FOOTPRINT_GEOMETRY_V128?Object.fromEntries(FOOTPRINT_GEOMETRY_V128.catalog.map(x=>[x.id,x.label])):{})}[a.geometry]||a.geometry,manual=String(a.source||'').startsWith('USER-ENTERED'),dimensions=a.geometry==='circle'?'Diameter '+FMT(a.dimA,2)+' m':isSideFootprintGeometry(a.geometry)?'Regular side '+FMT(a.dimA,2)+' m':(a.geometry==='rectangle'||isExtendedFootprintGeometry(a.geometry))?FMT(a.dimA,2)+' × '+FMT(a.dimB,2)+' m':'Side '+FMT(a.dimA,2)+' m';return '<div class="eng-auto-grid"><span><small>'+(manual?'USER-ENTERED PARCEL':'AUTO-ASSUMED PARCEL')+'</small><b>'+escHtml(shapeLabel)+' · '+dimensions+'</b></span><span><small>LAND AREA</small><b>'+FMT(a.plotArea,2)+' m² · '+FMT(conv.acre,4)+' acre</b></span><span><small>TYPICAL FLOOR PLATE</small><b>'+FMT(a.floorPlate,2)+' m²</b></span><span><small>CONCEPT HEIGHT</small><b>'+FMT(a.floors*a.floorHeight,2)+' m</b></span><span><small>'+(manual?'USER-ENTERED COVERAGE':'SITE COVERAGE ASSUMPTION')+'</small><b>'+FMT(a.coverage,2)+'%</b></span><span><small>OTHER AREA UNITS</small><b>'+FMT(conv.ha,4)+' ha · '+FMT(conv.decimal,2)+' decimal</b></span></div><p>'+escHtml(manual?'User-entered dimensions drive the Section 01 geometry. They are not independently surveyed, cadastral or authority-verified.':'Auto-selected '+shapeLabel.toLowerCase()+' plot. '+a.profile.description+' These dimensions are planning assumptions, not a surveyed parcel or satellite measurement.')+'</p>'+(['triangle','pentagon','octagon'].includes(a.geometry)||isSideFootprintGeometry(a.geometry)?'<p>Regular-polygon geometry is idealised. Boundary setbacks, easements, legal corners and buildable area must be verified by a licensed surveyor.</p>':'');}
 function areaFromManualDimensions(shape,a,b){if(shape==='rectangle')return a*b;if(shape==='square')return a*a;if(shape==='circle')return Math.PI*a*a/4;const n=shape==='triangle'?3:shape==='pentagon'?5:shape==='octagon'?8:0;if(n)return n*a*a/(4*Math.tan(Math.PI/n));if(isSideFootprintGeometry(shape))return FOOTPRINT_GEOMETRY_V128.geometryFromSide(shape,a).area;if(isExtendedFootprintGeometry(shape)){if(!Number.isFinite(b)||b<=0)throw new Error('Enter a positive overall width Y for '+shape+'.');return FOOTPRINT_GEOMETRY_V128.areaFactor(shape)*a*b;}throw new Error('Unsupported manual plot geometry.');}
 function updateManualDimensionControls(a,manual){const box=$('tvxManualDimensionFields'),b=$('tvxManualDimB'),shape=input('engGeometry')||'rectangle',none=shape==='none',extended=isExtendedFootprintGeometry(shape),sideMode=isSideFootprintGeometry(shape),la=$('tvxManualDimALabel'),lb=$('tvxManualDimBLabel'),singleDim=shape==='circle'||shape==='square'||['triangle','pentagon','octagon'].includes(shape)||sideMode;if(box)box.hidden=!manual||none;if(la)la.textContent=none?'Not used — None selected':shape==='circle'?'Plot diameter (m)':shape==='square'?'Square side (m)':(['triangle','pentagon','octagon'].includes(shape)||sideMode?'Regular polygon side (m)':extended?'Overall length X (m)':'Plot length X (m)');if(lb){lb.textContent=extended&&!sideMode?'Overall width Y (m)':'Plot width Y (m)';lb.parentElement.hidden=none||singleDim;}if(b)b.disabled=none||singleDim;if(!manual&&a){const fields=[['tvxManualDimA',a.dimA],['tvxManualDimB',a.dimB],['tvxManualFloorHeight',a.floorHeight],['tvxManualCoverage',a.coverage]];for(const [id,v] of fields){const el=$(id);if(el)el.value=String(v??'');}}}
 function applyAutoAssumptions(){
  const floors=Number(input('engFloors')),use=input('engUse')||'residential',geometry=input('engGeometry')||'rectangle',auto=makeAutoAssumptions(floors,use,geometry),manual=!!$('tvxManualDimensionsEnabled')?.checked&&geometry!=='none';let a=auto;
  if(manual){
   const dimA=Number($('tvxManualDimA')?.value),needsDimB=geometry==='rectangle'||(isExtendedFootprintGeometry(geometry)&&!isSideFootprintGeometry(geometry)),dimB=needsDimB?Number($('tvxManualDimB')?.value):auto.dimB,floorHeight=Number($('tvxManualFloorHeight')?.value),coverage=Number($('tvxManualCoverage')?.value);
   if(!Number.isFinite(dimA)||dimA<=0||dimA>100000)throw new Error('Manual plot dimension A must be a positive value in metres.');
   if(needsDimB&&(!Number.isFinite(dimB)||dimB<=0||dimB>100000))throw new Error('Manual plot width Y must be a positive value in metres.');
   if(!Number.isFinite(floorHeight)||floorHeight<2||floorHeight>8)throw new Error('Manual floor-to-floor height must be between 2 and 8 metres.');
   if(!Number.isFinite(coverage)||coverage<1||coverage>100)throw new Error('Manual site coverage must be between 1 and 100 percent.');
   const plotArea=areaFromManualDimensions(geometry,dimA,dimB);
   a={...auto,dimA,dimB:needsDimB?dimB:auto.dimB,floorHeight,coverage,plotArea,floorPlate:plotArea*coverage/100,source:'USER-ENTERED DIMENSIONS · not independently surveyed, cadastral or authority-verified'};
  }
  currentAuto=a;updateManualDimensionControls(auto,manual);const selected=window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null;const title=selected?.name?'TERRAVEX · '+selected.name+' · '+floors+'-Storey Concept':'Terravex '+a.profile.short+' '+floors+'-Storey '+geometry+' Concept';const values={engProjectTitle:title,engShape:geometry,engLengthUnit:'m',engAreaUnit:'m2',engDimA:String(a.dimA),engDimB:String(a.dimB),engFloorHeight:String(a.floorHeight),engCoverage:String(a.coverage),engFarLimit:'',engCoverageLimit:'',engHeightLimit:'',engGlazingRatio:String(a.glazing),engWaste:String(a.waste)};for(const [id,value] of Object.entries(values)){const el=$(id);if(el)el.value=value;}const summary=$('engAutoSummary');if(summary)summary.innerHTML='<b>'+(manual?'USER-ENTERED DIMENSION MODEL · ':'AUTO-DESIGN ASSUMPTIONS · ')+escHtml(a.profile.label.toUpperCase())+' · '+escHtml(geometry.toUpperCase())+'</b>'+autoSummaryHtml(a);const context=$('engSatelliteStatus');if(context)context.textContent=satelliteContext?.status||'SITE NOT SELECTED · GENERIC LAND ASSUMPTIONS ONLY · NO SITE-SPECIFIC SATELLITE ANALYSIS';return a;
 }

 function calculateScenario(x){
   const shape=x.shape||'rectangle',plotGeometrySpecified=shape!=='none',modelGeometry=plotGeometrySpecified?shape:'rectangle',unit=x.lengthUnit||'m',fac=LENGTH[unit];
   if(!fac)throw new Error('Unsupported dimension unit.');
   const a=Number(x.dimA)*fac,b=Number(x.dimB)*fac;
   if(!Number.isFinite(a)||a<=0||a>100000)throw new Error('Plot dimension A must be a positive, finite value.');
   let area=0,perimeter=0,sitePoints=[];
   if(modelGeometry==='rectangle'){
     if(!Number.isFinite(b)||b<=0||b>100000)throw new Error('Rectangle width must be a positive, finite value.');
     area=a*b;perimeter=2*(a+b);sitePoints=[[-a/2,-b/2],[a/2,-b/2],[a/2,b/2],[-a/2,b/2]];
   }else if(modelGeometry==='square'){
     area=a*a;perimeter=4*a;sitePoints=[[-a/2,-a/2],[a/2,-a/2],[a/2,a/2],[-a/2,a/2]];
   }else if(modelGeometry==='triangle'||modelGeometry==='pentagon'||modelGeometry==='octagon'){
     const n=modelGeometry==='triangle'?3:modelGeometry==='pentagon'?5:8;area=n*a*a/(4*Math.tan(Math.PI/n));perimeter=n*a;sitePoints=polygonPoints(n,a,modelGeometry==='octagon'?Math.PI/8:Math.PI/2);
   }else if(modelGeometry==='circle'){
     const radius=a/2;area=Math.PI*radius*radius;perimeter=2*Math.PI*radius;sitePoints=Array.from({length:96},(_,i)=>{const t=2*Math.PI*i/96;return [radius*Math.cos(t),radius*Math.sin(t)]});
   }else if(isExtendedFootprintGeometry(modelGeometry)){
     if(isSideFootprintGeometry(modelGeometry)){if(!Number.isFinite(a)||a<=0||a>100000)throw new Error('Regular polygon side length must be a positive, finite value.');const g=FOOTPRINT_GEOMETRY_V128.geometryFromSide(modelGeometry,a);sitePoints=g.points;area=g.area;perimeter=g.perimeter;}
     else{if(!Number.isFinite(b)||b<=0||b>100000)throw new Error('Overall footprint width Y must be a positive, finite value.');const unitPoints=FOOTPRINT_GEOMETRY_V128.getUnitPoints(modelGeometry);sitePoints=unitPoints.map(p=>[(p[0]-.5)*a,(p[1]-.5)*b]);area=sitePoints.reduce((sum,p,i)=>{const q=sitePoints[(i+1)%sitePoints.length];return sum+p[0]*q[1]-q[0]*p[1];},0);area=Math.abs(area/2);perimeter=sitePoints.reduce((sum,p,i)=>{const q=sitePoints[(i+1)%sitePoints.length];return sum+Math.hypot(q[0]-p[0],q[1]-p[1]);},0);}
   }else throw new Error('Choose None or a supported plot geometry.');
   const floors=Number(x.floors),floorHeight=Number(x.floorHeight),coverage=Number(x.coverage),glazing=Number(x.glazingRatio),waste=Number(x.waste);
   if(!Number.isInteger(floors)||floors<1||floors>100)throw new Error('Concept storeys must be an integer from 1 to 100.');
   const selectedProfile=ARCH_PROFILES[x.buildingUse||'residential'];if(!selectedProfile)throw new Error('Choose a supported civilian infrastructure typology.');if(selectedProfile.minFloors&&floors<selectedProfile.minFloors)throw new Error(selectedProfile.label+' requires at least '+selectedProfile.minFloors+' storeys.');
   if(!Number.isFinite(floorHeight)||floorHeight<2||floorHeight>8)throw new Error('Floor-to-floor height must be between 2 and 8 metres.');
   if(!Number.isFinite(coverage)||coverage<1||coverage>100)throw new Error('Target coverage must be between 1 and 100%.');
   if(!Number.isFinite(glazing)||glazing<0||glazing>90)throw new Error('Facade glazing allowance must be between 0 and 90%.');
   if(!Number.isFinite(waste)||waste<0||waste>30)throw new Error('Finish allowance must be between 0 and 30%.');
   const footprint=area*coverage/100,gfa=footprint*floors,height=floors*floorHeight,far=gfa/area;
   const farLimit=x.farLimit===''||x.farLimit==null?null:Number(x.farLimit);
   const coverageLimit=x.coverageLimit===''||x.coverageLimit==null?null:Number(x.coverageLimit);
   const heightLimit=x.heightLimit===''||x.heightLimit==null?null:Number(x.heightLimit);
   for(const [v,n] of [[farLimit,'FAR'],[coverageLimit,'coverage limit'],[heightLimit,'height limit']])if(v!==null&&(!Number.isFinite(v)||v<=0))throw new Error(n+' must be blank or a positive value.');
   const areaUnit=x.areaUnit||'m2';if(!AREA[areaUnit])throw new Error('Unsupported area unit.');
   const latRaw=x.latitude??'',lonRaw=x.longitude??'';let latitude=null,longitude=null;if(latRaw!==''||lonRaw!==''){if(latRaw===''||lonRaw==='')throw new Error('Enter both site latitude and longitude, or leave both blank.');latitude=Number(latRaw);longitude=Number(lonRaw);if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw new Error('Site coordinates must be valid decimal degrees (latitude ±90°, longitude ±180°).');}
   const facadeFootprint=window.TERRAVEX_LIVE_3D_MONITOR.buildFootprintGeometry(sitePoints,coverage),facadePerimeter=facadeFootprint.footprintPoints.reduce((sum,p,i)=>sum+Math.hypot(facadeFootprint.footprintPoints[(i+1)%facadeFootprint.footprintPoints.length][0]-p[0],facadeFootprint.footprintPoints[(i+1)%facadeFootprint.footprintPoints.length][1]-p[1]),0),facadeGross=facadePerimeter*height;
   const multiplier=1+waste/100;
   const finishes=[
     {name:'Floor finish (tile / stone / equivalent)',basis:'Gross floor area × finish allowance',qty:gfa*multiplier},
     {name:'Ceiling finish (non-structural)',basis:'Gross floor area × finish allowance',qty:gfa*multiplier},
     {name:'Roof waterproofing membrane',basis:'Concept footprint × finish allowance',qty:footprint*multiplier},
     {name:'Opaque facade finish / cladding',basis:'Approx. facade envelope × (1 − glazing ratio) × allowance',qty:facadeGross*(1-glazing/100)*multiplier},
     {name:'Glazing surface allowance',basis:'Approx. facade envelope × glazing ratio × allowance',qty:facadeGross*(glazing/100)*(1+waste/100)}
   ];
   const footprintEngineeringAnalysis=window.TERRAVEX_FOOTPRINT_ENGINEERING_V133?.analyze?.({shape,points:sitePoints,declaredAreaM2:area,coverage,floors,plotGeometrySpecified})||null;
   const flags=[];
   if(footprintEngineeringAnalysis){
     if(footprintEngineeringAnalysis.status==='GEOMETRY_BLOCKED')flags.push({kind:'bad',title:'Footprint geometry blocked',text:(footprintEngineeringAnalysis.findings||[]).map(x=>x.title+': '+x.detail).join(' ')});
     else if(footprintEngineeringAnalysis.status==='GEOMETRY_REVIEW_REQUIRED')flags.push({kind:'warn',title:'Footprint engineering review required',text:(footprintEngineeringAnalysis.findings||[]).filter(x=>x.severity==='review').map(x=>x.title).join(' · ')+' · Screening only; full 3D structural response is not assessed.'});
     else if(footprintEngineeringAnalysis.status==='GEOMETRY_VALID_ONLY')flags.push({kind:'good',title:'Footprint geometry validation passed',text:'Polygon, area closure and available triangulation passed. Structural safety and code compliance remain NOT ASSESSED.'});
   }
   if(!plotGeometrySpecified)flags.push({kind:'neutral',title:'FAR not assessed · no plot geometry',text:'Select a plot geometry or provide a surveyed parcel before calculating a site FAR.'});
   else if(farLimit===null)flags.push({kind:'neutral',title:'FAR not assessed',text:'Enter the verified local FAR limit and applicable use/zone before planning review.'});
   else flags.push(far<=farLimit?{kind:'good',title:'Within entered FAR scenario',text:'Calculated FAR '+FMT(far,2)+' versus user-entered limit '+FMT(farLimit,2)+'. This is not authority approval.'}:{kind:'bad',title:'Above entered FAR scenario',text:'Calculated FAR '+FMT(far,2)+' exceeds the user-entered limit '+FMT(farLimit,2)+'. Revise concept or verify applicable rules.'});
   if(!plotGeometrySpecified)flags.push({kind:'neutral',title:'Site coverage not assessed · no plot geometry',text:'No site boundary or coverage denominator is defined.'});
   else if(coverageLimit===null)flags.push({kind:'neutral',title:'Coverage limit not assessed',text:'Actual site coverage, open space and setbacks must be verified with the local authority.'});
   else flags.push(coverage<=coverageLimit?{kind:'good',title:'Within entered coverage scenario',text:'Target coverage '+FMT(coverage,1)+'% versus entered limit '+FMT(coverageLimit,1)+'%.'}:{kind:'bad',title:'Above entered coverage scenario',text:'Target coverage '+FMT(coverage,1)+'% exceeds entered limit '+FMT(coverageLimit,1)+'%.'});
   if(heightLimit===null)flags.push({kind:'neutral',title:'Height limit not assessed',text:'Height, aviation restrictions, fire access and local zoning have not been verified.'});
   else flags.push(height<=heightLimit?{kind:'good',title:'Within entered height scenario',text:'Concept height '+FMT(height,2)+' m versus entered limit '+FMT(heightLimit,2)+' m.'}:{kind:'bad',title:'Above entered height scenario',text:'Concept height '+FMT(height,2)+' m exceeds entered limit '+FMT(heightLimit,2)+' m.'});
   flags.push({kind:'warn',title:'Structural feasibility is not evaluated',text:'No wind/seismic analysis, soil capacity, foundation, fire engineering or reinforcement design is generated.'});
   const profile=selectedProfile;
   return {shape,modelGeometry,plotGeometrySpecified,footprintEngineeringAnalysis,geometryProxy:plotGeometrySpecified?null:'NEUTRAL RECTANGULAR VISUAL PROXY ONLY · NOT A PLOT OR MEASURED FOOTPRINT',unit,areaUnit,dimA:Number(x.dimA),dimB:(shape==='rectangle'||(isExtendedFootprintGeometry(shape)&&!isSideFootprintGeometry(shape))||!plotGeometrySpecified)?Number(x.dimB):null,a,b,plotArea:area,perimeter,sitePoints,coverage,footprint,floors,floorHeight,height,gfa,far,farLimit,coverageLimit,heightLimit,glazingRatio:glazing,waste,facadeGross,finishes,flags,buildingUse:x.buildingUse||'residential',layoutStyle:Object.prototype.hasOwnProperty.call(LAYOUT_STYLE_META,x.layoutStyle)?x.layoutStyle:'auto',projectTitle:String(x.projectTitle||'Civilian Concept Project').trim().slice(0,90)||'Civilian Concept Project',latitude,longitude,autoAssumptions:x.autoAssumptions||null,profile,createdAt:new Date().toISOString()};
 }
 function collect(){const auto=applyAutoAssumptions();const selected=String(input('engGeometry')||input('engShape')||'rectangle');const hidden=$('engShape');if(hidden)hidden.value=selected;return {shape:selected,lengthUnit:input('engLengthUnit'),areaUnit:input('engAreaUnit'),dimA:input('engDimA'),dimB:input('engDimB'),floors:input('engFloors'),floorHeight:input('engFloorHeight'),coverage:input('engCoverage'),farLimit:input('engFarLimit'),coverageLimit:input('engCoverageLimit'),heightLimit:input('engHeightLimit'),glazingRatio:input('engGlazingRatio'),waste:input('engWaste'),buildingUse:input('engUse'),projectTitle:input('engProjectTitle'),layoutStyle:input('engLayoutStyle')||'auto',latitude:input('engLatitude'),longitude:input('engLongitude'),autoAssumptions:auto};}
 function areaFormat(v,unit){const d=v/AREA[unit];return FMT(d,unit==='m2'||unit==='ft2'?1:4)+' '+AREA_LABEL[unit];}
 function set(id,value){const e=$(id);if(e)e.textContent=value;}
 function badge(id,label,kind){const e=$(id);if(e){e.textContent=label;e.className='badge '+(kind||'');}}
 function updateShapeInputs(){const shape=input('engGeometry')||input('engShape'),la=$('engDimALabel'),lb=$('engDimBLabel'),b=$('engDimB'),extended=isExtendedFootprintGeometry(shape),sideMode=isSideFootprintGeometry(shape);if(!la||!lb||!b)return;if(shape==='none'){la.textContent='Not used — None selected';lb.textContent='Not used';b.disabled=true;}else if(shape==='circle'){la.textContent='Plot diameter';lb.textContent='Not used for circular plot';b.disabled=true;}else if(['triangle','pentagon','octagon'].includes(shape)||sideMode){la.textContent='Regular polygon side';lb.textContent='Calculated from selected geometry';b.disabled=true;}else{la.textContent=extended?'Overall footprint length X':'Plot length';lb.textContent=extended?'Overall footprint width Y':'Plot width';b.disabled=shape==='square';}}
 function projectPoint(pt,z,scale,cx,cy,rot){const x=pt[0]*Math.cos(rot)-pt[1]*Math.sin(rot),y=pt[0]*Math.sin(rot)+pt[1]*Math.cos(rot);return {x:cx+x*scale,y:cy+y*scale*.48-z*scale*.42};}
 function activeCatalogDesign(){return window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null;}
 const BASE_LIVE_3D_DESIGN=Object.freeze({id:'tvx-section01-base-massing',name:'SECTION 01 BASE MASSING',group:'building',category:'Base project massing'});
 function activeVisualDesign(){return window.TERRAVEX_DESIGN_PREVIEW||activeCatalogDesign()||BASE_LIVE_3D_DESIGN;}
 function catalogDesignKind(rec=activeCatalogDesign()){
  if(!rec)return 'base';
  if(rec.group==='future-structural'){
   const family=String(rec.generatorFamily||'');
   if(family==='structural')return 'frame';
   if(family==='structural-staircase')return 'stair-support';
   if(['foundation','column','beam','slab','roof'].includes(family))return family;
   if(family==='retaining-wall')return 'retaining';
  }
  const n=String(rec.name||'').toLowerCase(),g=String(rec.group||''),c=String(rec.category||'').toLowerCase();
  if(g==='staircase'||/staircase|stairs/.test(n))return 'stair';
  if(g==='window'||/window|skylight|clerestory/.test(n))return 'window';
  if(/foundation|pile|caisson|raft|underpinning/.test(n)||/foundation/.test(c))return 'foundation';
  if(/retaining wall|soil-nailed|gabion|mechanically stabilized earth|diaphragm wall|secant pile wall|contiguous pile wall/.test(n)||/retaining wall/.test(c))return 'retaining';
  if(/balcony/.test(n))return 'balcony';
  if(/living room|bedroom|kitchen|bathroom|dining room|office room|interior wall|floor plan|ceiling/.test(n))return 'interior';
  if(/door|main gate/.test(n))return 'door';
  if(/pool|garden|landscape|parking|driveway|boundary wall/.test(n))return 'site';
  if(/elevator|lift/.test(n))return 'core';
  if(/hvac|ventilation|cctv|security|lighting|fire safety|soundproof|smart home|rainwater/.test(n))return 'systems';
  if(/roof|canopy|dome|gridshell|terrace|solar panel/.test(n)||/roof/.test(c))return 'roof';
  if(/diagrid|exoskeleton|mega.?frame|tube|outrigger|braced|tensile|cable|space.?frame|truss|grid.?shell/.test(n))return 'frame';
  if(/column/.test(n)||/column/.test(c))return 'column';
  if(/beam|girder/.test(n)||/beam/.test(c))return 'beam';
  if(/slab|floor system/.test(n)||/slab/.test(c))return 'slab';
  if(g==='architecture')return 'facade';
  if(g==='building')return 'building';
  return 'structural';
 }
 function catalogDesignComponents(rec=activeCatalogDesign()){return Array.isArray(rec?.components)&&rec.components.length?rec.components:[rec].filter(Boolean)}
 function catalogDesignKinds(rec=activeCatalogDesign()){return [...new Set(catalogDesignComponents(rec).map(catalogDesignKind).filter(k=>k&&k!=='base'))]}
 function pointInPolygon2D(pt,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j],cross=((a[1]>pt[1])!==(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1]||1e-12)+a[0]);if(cross)inside=!inside;}return inside;}
 function catalogPointOnSegment2D(p,a,b,tol=1e-7){const dx=b[0]-a[0],dy=b[1]-a[1],cross=(p[0]-a[0])*dy-(p[1]-a[1])*dx;if(Math.abs(cross)>tol*Math.max(1,Math.hypot(dx,dy)))return false;const dot=(p[0]-a[0])*dx+(p[1]-a[1])*dy;return dot>=-tol&&dot<=dx*dx+dy*dy+tol;}
 function catalogPointInOrOnPolygon2D(pt,poly){if(pointInPolygon2D(pt,poly))return true;for(let i=0;i<poly.length;i++)if(catalogPointOnSegment2D(pt,poly[i],poly[(i+1)%poly.length]))return true;return false;}
 function catalogPlanSegmentInside(poly,a,b){for(let i=0;i<=12;i++){const t=i/12,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(!catalogPointInOrOnPolygon2D(p,poly))return false;}return true;}
 function catalogPlanRectInside(poly,x,y,w,h){if(!(w>0&&h>0))return false;const pts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];for(const q of pts)if(!pointInPolygon2D(q,poly))return false;for(let i=0;i<4;i++)if(!catalogPlanSegmentInside(poly,pts[i],pts[(i+1)%4]))return false;return pointInPolygon2D([x+w/2,y+h/2],poly);}
 function catalogPlanInteriorCandidates(poly,bounds){const candidates=[],nx=24,ny=24,dx=(bounds.maxX-bounds.minX)/nx,dy=(bounds.maxY-bounds.minY)/ny;for(let ix=1;ix<nx;ix++)for(let iy=1;iy<ny;iy++){const x=bounds.minX+dx*ix,y=bounds.minY+dy*iy;if(pointInPolygon2D([x,y],poly)){let clearance=Infinity;for(let e=0;e<poly.length;e++){const a=poly[e],b=poly[(e+1)%poly.length],vx=b[0]-a[0],vy=b[1]-a[1],d=vx*vx+vy*vy,t=d?Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/d)):0,px=a[0]+t*vx,py=a[1]+t*vy;clearance=Math.min(clearance,Math.hypot(x-px,y-py));}candidates.push({x,y,clearance});}}candidates.sort((a,b)=>b.clearance-a.clearance);return candidates;}
 function catalogPlanSafeRect(poly,bounds,preferred,w,h,minScale=.16,interiorCandidates=null){const candidates=[];if(preferred&&catalogPointInOrOnPolygon2D(preferred,poly))candidates.push({x:preferred[0],y:preferred[1],clearance:0});candidates.push(...(interiorCandidates||catalogPlanInteriorCandidates(poly,bounds)));const seen=new Set();for(const c of candidates){const k=c.x.toFixed(5)+':'+c.y.toFixed(5);if(seen.has(k))continue;seen.add(k);for(let scale=1;scale>=minScale;scale-=.1){const rw=w*scale,rh=h*scale,x=c.x-rw/2,y=c.y-rh/2;if(catalogPlanRectInside(poly,x,y,rw,rh))return {x,y,w:rw,h:rh,cx:c.x,cy:c.y,scale};}}return null;}
 function catalogPlanSquareInside(poly,x,y,r){return catalogPlanSegmentInside(poly,[x-r,y-r],[x+r,y-r])&&catalogPlanSegmentInside(poly,[x+r,y-r],[x+r,y+r])&&catalogPlanSegmentInside(poly,[x+r,y+r],[x-r,y+r])&&catalogPlanSegmentInside(poly,[x-r,y+r],[x-r,y-r]);}
 function catalogComponent(rec,group){const arr=Array.isArray(rec?.components)&&rec.components.length?rec.components:[rec].filter(Boolean);return arr.find(x=>String(x?.group||'').toLowerCase()===group)||null;}
 function catalogStairStyle(rec){const n=String(catalogComponent(rec,'staircase')?.name||$('tvxMansionStairType')?.value||'dog leg').toLowerCase();if(n.includes('double helix'))return'double-helix';if(n.includes('helical'))return'helical';if(n.includes('spiral'))return'spiral';if(n.includes('floating'))return'floating';if(n.includes('cantilever'))return'cantilever';if(n.includes('u-shaped'))return'u-shaped';if(n.includes('dog-legged'))return'dog-leg';if(n.includes('l-shaped'))return'l-shaped';if(n.includes('straight'))return'straight';if(n.includes('scissor'))return'scissor';if(n.includes('mono-stringer'))return'mono-stringer';if(n.includes('zigzag'))return'zigzag';if(n.includes('curved'))return'curved';if(n.includes('geometric'))return'geometric';if(n.includes('open-riser'))return'open-riser';if(n.includes('winder'))return'winder';if(n.includes('split'))return'split';if(n.includes('suspended'))return'suspended';if(n.includes('smart modular'))return'smart-modular';if(n.includes('glass'))return'glass';return'dog-leg';}
 function catalogWindowStyle(rec){const n=String(catalogComponent(rec,'window')?.name||$('tvxWindowType')?.value||'casement').toLowerCase();if(n.includes('panoramic'))return'panoramic';if(n.includes('floor-to-ceiling'))return'floor-to-ceiling';if(n.includes('sliding'))return'sliding';if(n.includes('tilt-and-turn'))return'tilt-turn';if(n.includes('casement'))return'casement';if(n.includes('bay'))return'bay';if(n.includes('bow'))return'bow';if(n.includes('corner'))return'corner-glass';if(n.includes('frameless'))return'frameless';if(n.includes('electrochromic'))return'electrochromic';if(n.includes('skylight'))return'skylight';if(n.includes('clerestory'))return'clerestory';if(n.includes('louver'))return'louvered';if(n.includes('pivot'))return'pivot';if(n.includes('folding'))return'folding';if(n.includes('arched'))return'arched';if(n.includes('circular')||n.includes('round'))return'circular';if(n.includes('double-glazed'))return'double-glazed';if(n.includes('acoustic'))return'acoustic-insulated';if(n.includes('solar-powered'))return'solar-smart';return'casement';}
 function makeStairPlanFeature(cx,cy,w,h,style){const f={type:'stair',shape:style,x:cx-w/2,y:cy-h/2,w,h,steps:12,paths:[],circles:[]},add=(pts)=>f.paths.push(pts);
   const x=f.x,y=f.y,ww=w,hh=h,midX=x+ww/2,midY=y+hh/2;
   if(['spiral','helical','double-helix','curved'].includes(style)){f.circles.push({x:midX,y:midY,r:Math.min(ww,hh)*.44});f.circles.push({x:midX,y:midY,r:Math.min(ww,hh)*.12});const a0=style==='curved'?Math.PI*.12:0,a1=a0+(style==='curved'?Math.PI*1.05:Math.PI*2*1.3);for(let i=0;i<=12;i++){const a=a0+(a1-a0)*i/12;add([[midX+Math.cos(a)*Math.min(ww,hh)*.12,midY+Math.sin(a)*Math.min(ww,hh)*.12],[midX+Math.cos(a)*Math.min(ww,hh)*.44,midY+Math.sin(a)*Math.min(ww,hh)*.44]]);}if(style==='double-helix'){for(let i=0;i<=12;i++){const a=a0+Math.PI+(a1-a0)*i/12;add([[midX+Math.cos(a)*Math.min(ww,hh)*.16,midY+Math.sin(a)*Math.min(ww,hh)*.16],[midX+Math.cos(a)*Math.min(ww,hh)*.40,midY+Math.sin(a)*Math.min(ww,hh)*.40]]);}}return f;}
   if(style==='u-shaped'){const gap=ww*.16,fw=(ww-gap)/2;for(let q=0;q<2;q++){const xx=x+q*(fw+gap);add([[xx,y],[xx+fw,y],[xx+fw,y+hh*.76],[xx,y+hh*.76],[xx,y]]);for(let i=1;i<7;i++){const yy=y+hh*.76*i/7;add([[xx,yy],[xx+fw,yy]]);}}add([[x,y+hh*.76],[x+ww,y+hh*.76],[x+ww,y+hh],[x,y+hh],[x,y+hh*.76]]);add([[x+fw*.15,y+hh*.82],[x+ww-fw*.15,y+hh*.82]]);return f;}
   if(['dog-leg','glass','scissor'].includes(style)){const gap=ww*.08,fw=(ww-gap)/2;for(let q=0;q<2;q++){const xx=x+q*(fw+gap);add([[xx,y],[xx+fw,y],[xx+fw,y+hh],[xx,y+hh],[xx,y]]);for(let i=1;i<7;i++){const yy=y+hh*i/7;add([[xx,yy],[xx+fw,yy]]);}}add([[midX-fw*.4,y+hh*.88],[midX+fw*.4,y+hh*.88]]);return f;}
   if(style==='l-shaped'){add([[x,y],[x+ww*.48,y],[x+ww*.48,y+hh*.52],[x+ww,y+hh*.52],[x+ww,y+hh],[x+ww*.52,y+hh],[x+ww*.52,y+hh*.52],[x,y+hh*.52],[x,y]]);for(let i=1;i<7;i++){const q=y+hh*.52*i/7;add([[x,q],[x+ww*.48,q]]);const xx=x+ww*.52+ww*.48*i/7;add([[xx,y+hh*.52],[xx,y+hh]]);}return f;}
   if(style==='winder'){add([[x,y],[x+ww*.48,y],[x+ww*.48,y+hh*.48],[x+ww,y+hh*.48],[x+ww,y+hh],[x+ww*.52,y+hh],[x+ww*.52,y+hh*.48],[x,y+hh*.48],[x,y]]);for(let i=1;i<6;i++){const yy=y+hh*.48*i/6;add([[x,yy],[x+ww*.48,yy]]);const a=-Math.PI/2+i*Math.PI/12;add([[x+ww*.48,y+hh*.48],[x+ww*.48+Math.cos(a)*ww*.48,y+hh*.48+Math.sin(a)*hh*.48]]);}return f;}
   if(style==='geometric'){add([[x+ww*.08,y],[x+ww*.70,y],[x+ww*.70,y+hh*.30],[x+ww,y+hh*.58],[x+ww*.70,y+hh],[x+ww*.38,y+hh*.70],[x,y+hh*.70],[x+ww*.30,y+hh*.38],[x+ww*.08,y]]);for(let i=1;i<6;i++){const t=i/6;add([[x+ww*(.08+.62*t),y+hh*.30*t],[x+ww*(.70+.30*t),y+hh*(.30+.28*t)]]);}return f;}
   if(style==='split'){add([[midX,y],[midX,y+hh*.45],[x+ww*.20,y+hh],[x+ww*.20,y+hh*.45]]);add([[midX,y+hh*.45],[x+ww*.80,y+hh],[x+ww*.80,y+hh*.45]]);return f;}
   if(style==='floating'||style==='cantilever'){add([[x+ww*.18,y],[x+ww*.18,y+hh]]);for(let i=0;i<9;i++){const yy=y+hh*(i+.5)/9,xx=x+ww*.18;add([[xx,yy],[x+ww*.90,yy]]);}return f;}
   add([[x+ww*.22,y],[x+ww*.78,y],[x+ww*.78,y+hh],[x+ww*.22,y+hh],[x+ww*.22,y]]);for(let i=1;i<13;i++){const xx=x+ww*(.22+.56*i/13);add([[xx,y],[xx,y+hh]]);}if(style==='mono-stringer'||style==='zigzag'||style==='smart-modular'||style==='suspended'){const pts=[];for(let i=0;i<=12;i++)pts.push([x+ww*(.22+.56*i/12),y+hh*i/12]);add(pts);}return f;}
 function catalogPlanFeatures(L,rec=activeVisualDesign()){
  if(!rec)return {kind:'base',kinds:[],features:[],fit:{inside:0,total:0,complete:true}};
  const kinds=catalogDesignKinds(rec),kindSet=new Set(kinds),has=k=>kindSet.has(k),poly=L.footprintPoints,
   bounds={minX:L.fMinX,maxX:L.fMaxX,minY:L.fMinY,maxY:L.fMaxY},features=[],omitted=[],nx=4,ny=4,
   spanX=Math.max(.1,bounds.maxX-bounds.minX),spanY=Math.max(.1,bounds.maxY-bounds.minY),minSpan=Math.min(spanX,spanY);
  let interiorCache=null;const interiorCandidates=()=>interiorCache||(interiorCache=catalogPlanInteriorCandidates(poly,bounds)),safeRect=(preferred,w,h,minScale)=>catalogPlanSafeRect(poly,bounds,preferred,w,h,minScale,interiorCandidates());
  const add=f=>features.push(f),entries=Array.isArray(rec?.components)&&rec.components.length?rec.components:[rec],buildingSelected=entries.some(x=>x?.group==='building');
  // Keep structural point markers fully inside the selected polygon, not merely their centre points.
  if(['frame','column','beam','slab','foundation','structural'].some(has)){let placedColumns=0;for(let ix=1;ix<=nx;ix++)for(let iy=1;iy<=ny;iy++){
   const x=bounds.minX+spanX*ix/(nx+1),y=bounds.minY+spanY*iy/(ny+1),h=Math.min(.28,minSpan*.012);
   if(catalogPlanSquareInside(poly,x,y,h)){add({type:'column',x,y,markerHalf:h});placedColumns++;}
  }if(placedColumns<nx*ny)omitted.push('Column/grid markers: '+(nx*ny-placedColumns)+' positions excluded because the complete marker did not fit inside the selected footprint.');}
  const windowStyle=catalogWindowStyle(rec),stairStyle=catalogStairStyle(rec);
  if(buildingSelected||['window','facade','frame','column','beam','slab','structural'].some(has))for(let e=0;e<poly.length;e++){
   const a=poly[e],b=poly[(e+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.05)continue;
   const count=windowStyle==='panoramic'||windowStyle==='floor-to-ceiling'?1:Math.max(2,Math.min(8,Math.floor(len/Math.max(3,Math.max(L.w,L.h)*.07)))),ux=dx/len,uy=dy/len,ww=Math.min(Math.max(L.w,L.h)*.045,len/count*.5);
   for(let j=0;j<count;j++){const t=(j+.5)/count,cx=a[0]+dx*t,cy=a[1]+dy*t,half=ww/2,p1=[cx-ux*half,cy-uy*half],p2=[cx+ux*half,cy+uy*half];if(catalogPlanSegmentInside(poly,p1,p2))add({type:'window',style:windowStyle,a:p1,b:p2,center:[cx,cy],outward:[uy,-ux],width:ww});}
  }
  if(buildingSelected||['stair','stair-support','structural','slab'].some(has)){
   const preferred=[(bounds.minX+bounds.maxX)/2,(bounds.minY+bounds.maxY)/2],w=Math.max(2,minSpan*.21),h=Math.max(2,minSpan*.18),rect=safeRect(preferred,w,h,.16);
   if(rect){const stair=makeStairPlanFeature(rect.cx,rect.cy,rect.w*.96,rect.h*.96,stairStyle);add(stair);if(has('stair-support'))add({type:'stair-support',x:rect.x,y:rect.y,w:rect.w,h:rect.h,shape:stairStyle});}else omitted.push('Staircase: no clear rectangular fit area was found inside this footprint; manual placement is required.');
  }
  // Roof and foundation are represented by the actual selected polygon boundary, never its bounding rectangle.
  if(has('roof'))add({type:'boundary',boundaryKind:'roof',points:poly.map(p=>p.slice())});
  if(has('foundation'))add({type:'boundary',boundaryKind:'foundation',points:poly.map(p=>p.slice())});
  if(has('retaining')){const a=poly[0],b=poly[1];if(a&&b)add({type:'retaining',a,b});}
  if(has('balcony')){const a=poly[0],b=poly[1];if(a&&b){const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;add({type:'balcony',a:[mid[0]-dx*.21,mid[1]-dy*.21],b:[mid[0]+dx*.21,mid[1]+dy*.21],nx:dy/len,ny:-dx/len});}}
  if(has('door')){const a=poly[0],b=poly[1];if(a&&b){const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];add({type:'door',x:mid[0],y:mid[1]});}}
  if(has('interior')){const preferred=[(bounds.minX+bounds.maxX)/2,(bounds.minY+bounds.maxY)/2],rect=safeRect(preferred,spanX*.32,spanY*.24,.14);if(rect)add({type:'interior',x1:rect.x+rect.w*.08,y1:rect.cy,x2:rect.x+rect.w*.92,y2:rect.cy,x3:rect.cx,y3:rect.y+rect.h*.08,x4:rect.cx,y4:rect.y+rect.h*.92});else omitted.push('Interior partitions: no clear fit area was found inside this footprint.');}
  if(has('core')){const preferred=[(bounds.minX+bounds.maxX)/2,(bounds.minY+bounds.maxY)/2],rect=safeRect(preferred,spanX*.14,spanY*.14,.12);if(rect)add({type:'core',x:rect.x,y:rect.y,w:rect.w,h:rect.h});else omitted.push('Lift/service core: no clear fit area was found inside this footprint.');}
  if(has('site')){const preferred=[bounds.minX+spanX*.68,bounds.minY+spanY*.12],rect=safeRect(preferred,spanX*.2,spanY*.18,.12);if(rect)add({type:'site',x:rect.x,y:rect.y,w:rect.w,h:rect.h});else omitted.push('Site/parking feature: no clear fit area was found inside this footprint.');}
  if(has('systems')){const span=Math.max(L.w,L.h,1),w=span*.10,h=span*.08,candidates=interiorCandidates(),placed=[];for(const c of candidates){if(placed.length>=3)break;const rect=safeRect([c.x,c.y],w,h,.22);if(!rect)continue;const overlaps=placed.some(q=>rect.x<q.x+q.w+.12&&rect.x+rect.w+.12>q.x&&rect.y<q.y+q.h+.12&&rect.y+rect.h+.12>q.y);if(overlaps)continue;placed.push(rect);add({type:'systems',x:rect.x,y:rect.y,w:rect.w,h:rect.h});}if(placed.length<3)omitted.push('MEP/system blocks: '+(3-placed.length)+' schematic equipment positions could not fit inside this footprint.');}
  const seen=new Set(),unique=features.filter(f=>{const key=JSON.stringify(f);if(seen.has(key))return false;seen.add(key);return true;});
  const testPoint=p=>pointInPolygon2D(p,poly),checks=[];
  for(const f of unique){if(f.type==='boundary'){for(const p of (f.points||[]))checks.push(catalogPointInOrOnPolygon2D(p,poly));}else if(f.type==='column'){const h=f.markerHalf||.28;checks.push(catalogPlanSquareInside(poly,f.x,f.y,h));}else if(f.type==='window'||f.type==='retaining'||f.type==='balcony'){checks.push(catalogPlanSegmentInside(poly,f.a,f.b));}else if(f.type==='stair'||f.type==='stair-support'||['core','site','systems'].includes(f.type)){if(Number.isFinite(f.w)&&Number.isFinite(f.h))checks.push(catalogPlanRectInside(poly,f.x,f.y,f.w,f.h));if(f.type==='stair'){for(const path of f.paths||[])for(let i=0;i<path.length-1;i++)checks.push(catalogPlanSegmentInside(poly,path[i],path[i+1]));for(const c of f.circles||[]){checks.push(catalogPointInOrOnPolygon2D([c.x+c.r,c.y],poly),catalogPointInOrOnPolygon2D([c.x-c.r,c.y],poly),catalogPointInOrOnPolygon2D([c.x,c.y+c.r],poly),catalogPointInOrOnPolygon2D([c.x,c.y-c.r],poly));}}}else if(f.type==='interior'){checks.push(catalogPlanSegmentInside(poly,[f.x1,f.y1],[f.x2,f.y2]),catalogPlanSegmentInside(poly,[f.x3,f.y3],[f.x4,f.y4]));}else if(f.type==='door')checks.push(catalogPointInOrOnPolygon2D([f.x,f.y],poly));}
  const fit={inside:checks.filter(Boolean).length,total:checks.length,complete:checks.every(Boolean),status:checks.every(Boolean)?(omitted.length?'PARTIAL · MANUAL PLACEMENT REQUIRED':'FOOTPRINT-FIT PASS'):'GEOMETRY HOLD',omittedCount:omitted.length};
  return {kind:kinds.length===1?kinds[0]:'composite',kinds,features:unique,fit,omitted};
 }
 window.TERRAVEX_CATALOG_PLAN_FOOTPRINT_V137=Object.freeze({analyze:(result,record)=>{if(!result||!Array.isArray(result.sitePoints))throw new Error('A calculated Section 01 model is required.');const layout=getPlanLayout(result),model=catalogPlanFeatures(layout,record);return {kind:model.kind,kinds:model.kinds.slice(),featureCount:model.features.length,fit:{...model.fit},features:model.features.map(f=>JSON.parse(JSON.stringify(f))),omitted:model.omitted.slice()};}});
 function drawCatalogPlanOverlay(ctx,L,px,py){const rec=activeVisualDesign();if(!rec)return;const model=catalogPlanFeatures(L);ctx.save();ctx.lineWidth=2.1;ctx.strokeStyle='#b34e28';ctx.fillStyle='rgba(179,78,40,.15)';
  for(const f of model.features){if(f.type==='column'){ctx.fillRect(px(f.x)-4,py(f.y)-4,8,8);ctx.strokeRect(px(f.x)-5,py(f.y)-5,10,10);}else if(f.type==='window'){ctx.beginPath();ctx.moveTo(px(f.a[0]),py(f.a[1]));ctx.lineTo(px(f.b[0]),py(f.b[1]));ctx.stroke();if(['sliding','double-glazed','acoustic-insulated'].includes(f.style)){const mx=(f.a[0]+f.b[0])/2;ctx.beginPath();ctx.moveTo(px(mx),py(f.a[1]));ctx.lineTo(px(mx),py(f.b[1]));ctx.stroke();}if(f.style==='louvered'){const ox=-f.outward[0]*.16,oy=-f.outward[1]*.16;for(let q=1;q<=4;q++){const la=[f.a[0]+ox*q/4,f.a[1]+oy*q/4],lb=[f.b[0]+ox*q/4,f.b[1]+oy*q/4];if(!catalogPlanSegmentInside(L.footprintPoints,la,lb))continue;ctx.beginPath();ctx.moveTo(px(la[0]),py(la[1]));ctx.lineTo(px(lb[0]),py(lb[1]));ctx.stroke();}}if(f.style==='bay'||f.style==='bow'){const mx=(f.a[0]+f.b[0])/2,off=f.style==='bay'?.24:.36,apex=[mx-f.outward[0]*off,(f.a[1]+f.b[1])/2-f.outward[1]*off];if(catalogPlanSegmentInside(L.footprintPoints,f.a,apex)&&catalogPlanSegmentInside(L.footprintPoints,apex,f.b)){ctx.beginPath();ctx.moveTo(px(f.a[0]),py(f.a[1]));ctx.lineTo(px(apex[0]),py(apex[1]));ctx.lineTo(px(f.b[0]),py(f.b[1]));ctx.stroke();}}if(f.style==='circular'){const cx=f.center[0],cy=f.center[1],rad=Math.max(2,Math.abs(f.width)*.45);ctx.beginPath();ctx.arc(px(cx),py(cy),rad,0,Math.PI*2);ctx.stroke();}}else if(f.type==='stair'){if(f.circles?.length){for(const c of f.circles){ctx.beginPath();ctx.arc(px(c.x),py(c.y),Math.abs(px(c.x+c.r)-px(c.x)),0,Math.PI*2);ctx.stroke();}}for(const path of (f.paths||[])){if(!path.length)continue;ctx.beginPath();path.forEach((pt,i)=>i?ctx.lineTo(px(pt[0]),py(pt[1])):ctx.moveTo(px(pt[0]),py(pt[1])));ctx.stroke();}}else if(f.type==='stair-support'){ctx.beginPath();ctx.moveTo(px(f.x),py(f.y+f.h));ctx.lineTo(px(f.x+f.w),py(f.y));ctx.moveTo(px(f.x),py(f.y+f.h*.82));ctx.lineTo(px(f.x+f.w),py(f.y+f.h*.18));ctx.stroke();}else if(f.type==='boundary'){ctx.setLineDash(f.boundaryKind==='roof'||f.boundaryKind==='foundation'?[6,4]:[]);ctx.beginPath();(f.points||[]).forEach((pt,i)=>i?ctx.lineTo(px(pt[0]),py(pt[1])):ctx.moveTo(px(pt[0]),py(pt[1])));ctx.closePath();ctx.stroke();ctx.setLineDash([]);}else if(f.type==='core'||f.type==='systems'||f.type==='site'){ctx.strokeRect(px(f.x),py(f.y+f.h),px(f.x+f.w)-px(f.x),py(f.y)-py(f.y+f.h));if(f.type==='site'){for(let i=1;i<4;i++){const y=f.y+f.h*i/4;ctx.beginPath();ctx.moveTo(px(f.x),py(y));ctx.lineTo(px(f.x+f.w),py(y));ctx.stroke();}}ctx.setLineDash([]);}else if(f.type==='retaining'){ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(px(f.a[0]),py(f.a[1]));ctx.lineTo(px(f.b[0]),py(f.b[1]));ctx.stroke();ctx.lineWidth=2;}else if(f.type==='balcony'){ctx.beginPath();ctx.moveTo(px(f.a[0]),py(f.a[1]));ctx.lineTo(px(f.b[0]),py(f.b[1]));ctx.stroke();}else if(f.type==='door'){ctx.beginPath();ctx.arc(px(f.x),py(f.y),8,0,Math.PI*2);ctx.stroke();}else if(f.type==='interior'){ctx.beginPath();ctx.moveTo(px(f.x1),py(f.y1));ctx.lineTo(px(f.x2),py(f.y2));ctx.moveTo(px(f.x3),py(f.y3));ctx.lineTo(px(f.x4),py(f.y4));ctx.stroke();}}
  ctx.fillStyle='#9d4526';ctx.font='bold 12px system-ui';const tag=rec.components?.length?`APPLIED COMPOSITION: ${rec.components.length} CATEGORY DESIGNS`:String(rec.name);ctx.fillText(tag.toUpperCase().slice(0,78),34,86);if(model.omitted?.length){ctx.fillStyle='#ffbd73';ctx.font='bold 10px system-ui';ctx.fillText('FIT WARNING · '+model.omitted.length+' ITEM(S) NEED MANUAL PLACEMENT',34,102);}ctx.restore();
 }
 function disposeCatalog3d(){if(catalog3d.resizeObserver)catalog3d.resizeObserver.disconnect();if(catalog3d.visibilityObserver)catalog3d.visibilityObserver.disconnect();if(catalog3d.resizeHandler)window.removeEventListener('resize',catalog3d.resizeHandler);if(catalog3d.visibilityHandler&&typeof document!=='undefined')document.removeEventListener('visibilitychange',catalog3d.visibilityHandler);if(catalog3d.raf)cancelAnimationFrame(catalog3d.raf);const s=catalog3d.scene;if(s){s.traverse?.(o=>{if(o.geometry)o.geometry.dispose?.();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{for(const v of Object.values(m))if(v&&v.isTexture)v.dispose?.();m.dispose?.();});}});}if(catalog3d.renderer){try{catalog3d.renderer.dispose();catalog3d.renderer.forceContextLoss?.();}catch(_){}}catalog3d={renderer:null,scene:null,camera:null,group:null,raf:0,drag:null,resizeObserver:null,resizeHandler:null,visibilityObserver:null,visibilityHandler:null,inViewport:true,lastFrameAt:0,frameAccumulator:0,modelKey:'',pixelRatio:0,lastRenderMode:null,width:0,height:0,instanceCount:0,buildMs:0,zoom:1,failed:false};}
 function addThreeLine(T,group,pts,color=0x4bd8ed){const g=new T.BufferGeometry().setFromPoints(pts.map(p=>p?.isVector3?p.clone():new T.Vector3(p[0],p[1],p[2]))),m=new T.LineBasicMaterial({color,transparent:true,opacity:.92});const line=new T.Line(g,m);group.add(line);return line;}
 function addThreeSegments(T,group,segments,color=0x4bd8ed){const pts=[];for(const seg of segments){pts.push(...seg.map(p=>new T.Vector3(p[0],p[1],p[2])));}if(!pts.length)return null;const g=new T.BufferGeometry().setFromPoints(pts),m=new T.LineBasicMaterial({color,transparent:true,opacity:.92});const lines=new T.LineSegments(g,m);group.add(lines);return lines;}
 function addThreeBox(T,group,x,y,z,sx,sy,sz,color=0x2c9ab6,opacity=1){const m=new T.Mesh(new T.BoxGeometry(Math.max(.08,sx),Math.max(.08,sy),Math.max(.08,sz)),new T.MeshStandardMaterial({color,roughness:.62,metalness:.08,transparent:opacity<1,opacity}));m.position.set(x,y,z);group.add(m);return m;}
 function addThreeBoxInstances(T,group,items,color=0x2c9ab6,opacity=1){if(!items?.length)return null;const count=items.length;let mesh=null;if(T.InstancedMesh&&T.Object3D){const geometry=new T.BoxGeometry(1,1,1),material=new T.MeshStandardMaterial({color,roughness:.62,metalness:.08,transparent:opacity<1,opacity});mesh=new T.InstancedMesh(geometry,material,count);const dummy=new T.Object3D();items.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(0,0,v.rz||0);dummy.scale.set(Math.max(.08,v.sx),Math.max(.08,v.sy),Math.max(.08,v.sz));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere?.();mesh.userData.tvxInstanceCount=count;group.add(mesh);catalog3d.instanceCount=(catalog3d.instanceCount||0)+count;return mesh;}for(const v of items){const b=addThreeBox(T,group,v.x,v.y,v.z,v.sx,v.sy,v.sz,color,opacity);if(v.rz)b.rotation.z=v.rz;}catalog3d.instanceCount=(catalog3d.instanceCount||0)+count;return null;}
 function catalogThreeModelKey(r,rec){const q=n=>Number.isFinite(Number(n))?Number(n):n;return JSON.stringify([rec?.id,r?.buildingUse,r?.floors,r?.shape,q(r?.height),q(r?.coverage),r?.sitePoints?.map(p=>p.map(q))||[]]);}
 function bindCatalogThreeVisibility(stage){if(!stage)return;if(!catalog3d.visibilityObserver&&typeof IntersectionObserver!=='undefined'){catalog3d.visibilityObserver=new IntersectionObserver(entries=>{const e=entries[entries.length-1];catalog3d.inViewport=!!e?.isIntersecting;if(catalog3d.inViewport)startCatalogThreeAutoRotate();else stopCatalogThreeAutoRotate();},{root:null,threshold:.04});catalog3d.visibilityObserver.observe(stage);}if(!catalog3d.visibilityHandler&&typeof document!=='undefined'){catalog3d.visibilityHandler=()=>{if(document.hidden)stopCatalogThreeAutoRotate();else if(catalog3d.inViewport)startCatalogThreeAutoRotate();};document.addEventListener('visibilitychange',catalog3d.visibilityHandler);}}
 function catalogThreeCanAnimate(){const stage=$('engThreeModelStage');if(!stage||stage.hidden||!stage.isConnected||typeof document!=='undefined'&&document.hidden||!catalog3d.inViewport)return false;if(typeof IntersectionObserver==='undefined'){const r=stage.getBoundingClientRect?.();if(r&&(r.bottom<=0||r.top>window.innerHeight))return false;}return true;}
 function disposeThreeObjectGroup(group){if(!group)return;group.traverse?.(o=>{if(o.geometry)o.geometry.dispose?.();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{for(const v of Object.values(m))if(v&&v.isTexture)v.dispose?.();m.dispose?.();});}});group.parent?.remove?.(group);}
 function applyThreeRenderStyle(mode=input('engRenderMode')||'glass'){const group=catalog3d.group;if(!group)return;group.traverse?.(o=>{if(!o.userData?.tvxBuildingShell||!o.material)return;const m=o.material;m.wireframe=mode==='wire';m.transparent=mode==='glass'||mode==='wire';m.opacity=mode==='solid'?1:mode==='wire'?.24:.56;m.needsUpdate=true;});catalog3d.lastRenderMode=mode;if(catalog3d.renderer&&catalog3d.scene&&catalog3d.camera)catalog3d.renderer.render(catalog3d.scene,catalog3d.camera);}
 function resetCatalogThreeView(){if(!catalog3d.camera||!latest)return false;const r=latest,footprint=window.TERRAVEX_LIVE_3D_MONITOR.buildFootprintGeometry(r.sitePoints,r.coverage),pts=footprint.footprintPoints,span=Math.max(Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1])),10),spanAll=Math.max(span,r.height,15);if(catalog3d.group)catalog3d.group.rotation.set(0,0,0);catalog3d.camera.up.set(0,0,1);catalog3d.camera.position.set(spanAll*1.55,-spanAll*1.9,Math.max(r.height*1.2,spanAll*1.1));catalog3d.camera.lookAt(0,0,r.height*.44);catalog3d.camera.updateProjectionMatrix();catalog3d.renderer?.render(catalog3d.scene,catalog3d.camera);return true;}
 function stopCatalogThreeAutoRotate(){if(catalog3d.raf){cancelAnimationFrame(catalog3d.raf);catalog3d.raf=0;}catalog3d.lastFrameAt=0;catalog3d.frameAccumulator=0;}
 function startCatalogThreeAutoRotate(){
  if(catalog3d.raf||!catalog3d.renderer||!catalog3d.group||!$('engAutoRotate')?.checked||!catalogThreeCanAnimate())return;
  const step=1000/60;
  const tick=now=>{
   if(!catalog3d.renderer||!catalog3d.group||!$('engAutoRotate')?.checked||!catalogThreeCanAnimate()){
    catalog3d.raf=0;catalog3d.lastFrameAt=0;catalog3d.frameAccumulator=0;return;
   }
   if(!catalog3d.lastFrameAt){catalog3d.lastFrameAt=now;catalog3d.renderer.render(catalog3d.scene,catalog3d.camera);}
   else{
    const elapsed=Math.max(0,now-catalog3d.lastFrameAt);catalog3d.lastFrameAt=now;
    if(elapsed>50){
     // Recover with one bounded step; never replay a backlog after a stalled frame.
     catalog3d.frameAccumulator=0;
     if(!catalog3d.drag)catalog3d.group.rotation.z+=Math.min(elapsed,50)*.00009;
     catalog3d.renderer.render(catalog3d.scene,catalog3d.camera);
    }else{
     catalog3d.frameAccumulator+=elapsed;
     if(catalog3d.frameAccumulator+.05>=step){
      const dt=catalog3d.frameAccumulator;catalog3d.frameAccumulator=Math.max(0,catalog3d.frameAccumulator-step);
      if(!catalog3d.drag)catalog3d.group.rotation.z+=dt*.00009;
      catalog3d.renderer.render(catalog3d.scene,catalog3d.camera);
     }
    }
   }
   catalog3d.raf=requestAnimationFrame(tick);
  };
  catalog3d.raf=requestAnimationFrame(tick);
 }

 function buildCatalogThreeScene(T,r){
  const rec=activeCatalogDesign(),stage=$('engThreeModelStage');if(!stage||!r||!rec)return false;
  const startedAt=performance.now(),modelKey=catalogThreeModelKey(r,rec),W=Math.max(320,stage.clientWidth||720),H=Math.max(320,stage.clientHeight||480),reused=!!(catalog3d.renderer&&catalog3d.scene&&catalog3d.camera);
  let renderer=catalog3d.renderer,scene=catalog3d.scene,camera=catalog3d.camera;
  if(reused&&catalog3d.modelKey===modelKey&&catalog3d.group){if(renderer.domElement.parentNode!==stage)stage.replaceChildren(renderer.domElement);const cap=Number(r.floors)>=60?1:Number(r.floors)>=30?1.15:1.35,pixelRatio=Math.min(window.devicePixelRatio||1,cap);const ratioChanged=catalog3d.pixelRatio!==pixelRatio;if(ratioChanged){catalog3d.pixelRatio=pixelRatio;renderer.setPixelRatio(pixelRatio);}if(ratioChanged||catalog3d.width!==W||catalog3d.height!==H){renderer.setSize(W,H,false);catalog3d.width=W;catalog3d.height=H;}camera.aspect=W/H;camera.updateProjectionMatrix();const mode=input('engRenderMode')||'glass';if(catalog3d.lastRenderMode!==mode)applyThreeRenderStyle(mode);else renderer.render(scene,camera);bindCatalogThreeVisibility(stage);startCatalogThreeAutoRotate();const cachedStatus=$('engThreeModelStatus');if(cachedStatus)cachedStatus.textContent='CACHED 3D MODEL · '+r.floors+' STOREYS · '+catalog3d.instanceCount+' REPEATED COMPONENTS · '+catalog3d.buildMs.toFixed(1)+' ms BUILD · GEOMETRY UNCHANGED';return true;}
  catalog3d.instanceCount=0;
  if(reused){disposeThreeObjectGroup(catalog3d.group);if(renderer.domElement.parentNode!==stage)stage.replaceChildren(renderer.domElement);const cap=Number(r.floors)>=60?1:Number(r.floors)>=30?1.15:1.35,pixelRatio=Math.min(window.devicePixelRatio||1,cap);const ratioChanged=catalog3d.pixelRatio!==pixelRatio;if(ratioChanged){catalog3d.pixelRatio=pixelRatio;renderer.setPixelRatio(pixelRatio);}if(ratioChanged||catalog3d.width!==W||catalog3d.height!==H){renderer.setSize(W,H,false);catalog3d.width=W;catalog3d.height=H;}camera.aspect=W/H;camera.updateProjectionMatrix();}
  else{stage.replaceChildren();renderer=new T.WebGLRenderer({antialias:Number(r.floors)<60,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});const cap=Number(r.floors)>=60?1:Number(r.floors)>=30?1.15:1.35;catalog3d.pixelRatio=Math.min(window.devicePixelRatio||1,cap);renderer.setPixelRatio(catalog3d.pixelRatio);renderer.setSize(W,H,false);catalog3d.width=W;catalog3d.height=H;renderer.domElement.setAttribute('aria-label','Interactive conceptual building model based on current Section 01 project type and storey inputs');renderer.domElement.className='tvx-section01-three-canvas';stage.appendChild(renderer.domElement);scene=new T.Scene();scene.background=new T.Color(0x061624);camera=new T.PerspectiveCamera(43,W/H,.1,10000);scene.add(new T.HemisphereLight(0xb9e8ff,0x172331,1.8));const sun=new T.DirectionalLight(0xffffff,2.1);sun.position.set(-1.5,-2.2,4);scene.add(sun);const fill=new T.DirectionalLight(0x45b6f2,.75);fill.position.set(3,2,1.5);scene.add(fill);catalog3d.renderer=renderer;catalog3d.scene=scene;catalog3d.camera=camera;}
  const group=new T.Group();scene.add(group);catalog3d.group=group;
  const footprintBuild=window.TERRAVEX_LIVE_3D_MONITOR.buildFootprintGeometry(r.sitePoints,r.coverage),foot=footprintBuild.footprintPoints.map(p=>p.slice()),siteBoundary=footprintBuild.siteBoundaryPoints,minX=Math.min(...foot.map(p=>p[0])),maxX=Math.max(...foot.map(p=>p[0])),minY=Math.min(...foot.map(p=>p[1])),maxY=Math.max(...foot.map(p=>p[1])),cx=0,cy=0,height=r.height,floorH=height/Math.max(1,r.floors),shape=new T.Shape();foot.forEach((p,i)=>i?shape.lineTo(p[0],p[1]):shape.moveTo(p[0],p[1]));shape.closePath();
  const solid=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1}),new T.MeshStandardMaterial({color:0x378aa6,roughness:.48,metalness:.12,transparent:true,opacity:.56,side:T.DoubleSide}));solid.userData.tvxBuildingShell=true;group.add(solid);
  const ground=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:0x102d40,roughness:.9,side:T.DoubleSide}));ground.position.z=-.06;group.add(ground);
  const outlinePts=foot.map(p=>[p[0],p[1],0]);outlinePts.push(outlinePts[0]);addThreeLine(T,group,outlinePts,0xe9b36b);const topPts=foot.map(p=>[p[0],p[1],height]);topPts.push(topPts[0]);addThreeLine(T,group,topPts,0x83f1ff);
  const kinds=new Set(catalogDesignKinds(rec)),hasKind=k=>kinds.has(k),kind=kinds.size===1?[...kinds][0]:'composite',span=Math.max(maxX-minX,maxY-minY,10),windowH=Math.min(.95,floorH*.36),windowW=Math.max(.55,span*.035);
  const floorSegments=[];for(let f=1;f<r.floors;f++){const z=f*floorH;for(let i=0;i<foot.length;i++){const a=foot[i],b=foot[(i+1)%foot.length];floorSegments.push([[a[0],a[1],z],[b[0],b[1],z]]);}}addThreeSegments(T,group,floorSegments,0x85cedf);
  // Façade openings are laid out on the active footprint at every selected storey.
  if(['window','facade','building','frame','column','beam','slab','structural','balcony','door'].some(hasKind)){
   const openingSegments=[];for(let ei=0;ei<foot.length;ei++){const a=foot[ei],b=foot[(ei+1)%foot.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),n=Math.max(2,Math.min(8,Math.floor(len/Math.max(2.8,windowW*3))));
    for(let f=0;f<r.floors;f++)for(let j=0;j<n;j++){const t=(j+.5)/n,z=(f+.52)*floorH,x=a[0]+dx*t,y=a[1]+dy*t,w=Math.min(windowW,len/n*.55),hh=windowH,nx=-dy/len,ny=dx/len,p1=[x+nx*w/2,y+ny*w/2,z-hh/2],p2=[x-nx*w/2,y-ny*w/2,z-hh/2],p3=[p2[0],p2[1],z+hh/2],p4=[p1[0],p1[1],z+hh/2];openingSegments.push([p1,p2],[p2,p3],[p3,p4],[p4,p1]);}}
   addThreeSegments(T,group,openingSegments,0xc5f2ff);
  }
  const gridX=Math.max(2,Math.min(5,Math.ceil((maxX-minX)/7))),gridY=Math.max(2,Math.min(5,Math.ceil((maxY-minY)/7)));
  if(['frame','column','beam','slab','foundation','structural'].some(hasKind)){const columns=[];for(let ix=1;ix<=gridX;ix++)for(let iy=1;iy<=gridY;iy++){const x=minX+(maxX-minX)*ix/(gridX+1)-cx,y=minY+(maxY-minY)*iy/(gridY+1)-cy;if(pointInPolygon2D([x,y],foot))columns.push({x,y,z:height/2,sx:.28,sy:.28,sz:height});}addThreeBoxInstances(T,group,columns,0xf0ac62,.95);}
  if(hasKind('frame')){const braces=[];for(let i=0;i<foot.length;i++){const a=foot[i],b=foot[(i+1)%foot.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]),bay=Math.max(1,Math.min(5,Math.floor(d/7)));for(let j=0;j<bay;j++){const t=j/bay,u=(j+1)/bay,A=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,0],B=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,height],C=[B[0],B[1],0],D=[A[0],A[1],height];braces.push([A,B],[C,D]);}}addThreeSegments(T,group,braces,0xf5b35e);}
  if(hasKind('stair')||hasKind('stair-support')){const sx=(maxX-minX)*.22,sy=(maxY-minY)*.16,steps=[];for(let f=0;f<r.floors;f++)for(let i=0;i<12;i++){const x=-sx/2+i*sx/12,y=-sy/2+i*sy/12,z=f*floorH+i*floorH/12;steps.push({x,y,z:z+floorH*.08,sx:sx/12,sy:sy*.52,sz:.16});}addThreeBoxInstances(T,group,steps,0xf1b86a);}
  if(hasKind('stair-support')){const sx=(maxX-minX)*.22,sy=(maxY-minY)*.16,supports=[];for(let f=0;f<r.floors;f++){const z0=f*floorH,z1=(f+1)*floorH;supports.push([[-sx/2,-sy/2,z0],[-sx/2,sy/2,z1]],[[sx/2,-sy/2,z0],[sx/2,sy/2,z1]],[[ -sx/2,sy/2,z1],[sx/2,sy/2,z1]]);}addThreeSegments(T,group,supports,0xb8d4e0);}
  if(hasKind('roof')){const panels=[];for(let x=-span*.34;x<span*.35;x+=Math.max(1.8,span*.12))for(let y=-span*.3;y<span*.31;y+=Math.max(1.8,span*.12))panels.push({x,y,z:height+.18,sx:Math.max(.8,span*.08),sy:Math.max(.8,span*.075),sz:.1});addThreeBoxInstances(T,group,panels,0x1a6680);}
  if(hasKind('foundation')){addThreeBox(T,group,0,0,-.6,span*.94,span*.88,.55,0x9a9fa8);const piles=[];for(let ix=-2;ix<=2;ix++)for(let iy=-2;iy<=2;iy++){const x=ix*span*.14,y=iy*span*.13;if(pointInPolygon2D([x,y],foot))piles.push({x,y,z:-1.55,sx:.22,sy:.22,sz:1.6});}addThreeBoxInstances(T,group,piles,0x7e9eb0);}
  if(hasKind('retaining')){const a=foot[0],b=foot[1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,wall=new T.Mesh(new T.BoxGeometry(len,.65,Math.max(2.5,floorH*1.2)),new T.MeshStandardMaterial({color:0x9a8b75,roughness:.9}));wall.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,-.3);wall.rotation.z=Math.atan2(dy,dx);group.add(wall);}
  if(hasKind('balcony')){const a=foot[0],b=foot[1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=dy/len,ny=-dx/len,slabs=[];for(let f=0;f<r.floors;f++)slabs.push({x:(a[0]+b[0])/2+nx*span*.055,y:(a[1]+b[1])/2+ny*span*.055,z:(f+.56)*floorH,sx:len*.42,sy:span*.11,sz:.18,rz:Math.atan2(dy,dx)});addThreeBoxInstances(T,group,slabs,0x6e9da8,.95);}
  if(hasKind('door')){const a=foot[0],b=foot[1],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=dy/len,ny=-dx/len;addThreeLine(T,group,[[mid[0]-nx*.8,mid[1]-ny*.8,0],[mid[0]-nx*.8,mid[1]-ny*.8,floorH*.72],[mid[0]+nx*.8,mid[1]+ny*.8,floorH*.72],[mid[0]+nx*.8,mid[1]+ny*.8,0]],0xeac58a);}
  if(hasKind('interior')){const partitions=[];for(let f=0;f<r.floors;f++){const z0=f*floorH+.06,z1=(f+1)*floorH-.08;partitions.push([[-span*.28,0,z0],[-span*.28,0,z1]],[[0,-span*.28,z0],[0,-span*.28,z1]]);}addThreeSegments(T,group,partitions,0xd1e5ee);}
  if(hasKind('core')){addThreeBox(T,group,0,0,height/2,span*.16,span*.16,height,0x597d9b,.85);}
  if(hasKind('systems')){const equipment=[];for(let i=0;i<3;i++)equipment.push({x:(i-1)*span*.14,y:0,z:height+.65,sx:span*.1,sy:span*.12,sz:1.1});addThreeBoxInstances(T,group,equipment,0xc6a46d);}
  if(hasKind('site')){addThreeBox(T,group,span*.47,-span*.32,.05,span*.23,span*.16,.08,0x287c9a,.9);const trees=[];for(let i=0;i<4;i++)trees.push({x:-span*.42+i*span*.28,y:-span*.42,z:.12,sx:.12,sy:.12,sz:.24});addThreeBoxInstances(T,group,trees,0x547f63);}
  const spanAll=Math.max(span,height,15);if(!reused){camera.up.set(0,0,1);camera.position.set(spanAll*1.55,-spanAll*1.9,Math.max(height*1.2,spanAll*1.1));camera.lookAt(0,0,height*.44);}else camera.lookAt(0,0,height*.44);
  const draw=()=>{if(catalog3d.renderer)catalog3d.renderer.render(scene,camera)};applyThreeRenderStyle(input('engRenderMode')||'glass');const canvas=renderer.domElement;
  if(!canvas.dataset.tvxSection01Controls){canvas.dataset.tvxSection01Controls='1';canvas.addEventListener('pointerdown',e=>{catalog3d.drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!catalog3d.drag)return;const dx=e.clientX-catalog3d.drag.x,dy=e.clientY-catalog3d.drag.y;catalog3d.drag={x:e.clientX,y:e.clientY};if(catalog3d.group){catalog3d.group.rotation.z+=dx*.008;catalog3d.group.rotation.x=clamp(catalog3d.group.rotation.x+dy*.004,-.45,.45);draw()}});['pointerup','pointercancel','lostpointercapture'].forEach(k=>canvas.addEventListener(k,()=>catalog3d.drag=null));canvas.addEventListener('wheel',e=>{e.preventDefault();camera.position.multiplyScalar(e.deltaY>0?1.08:.92);draw()},{passive:false});}
  const resize=()=>{if(!catalog3d.renderer||!stage.isConnected)return;const w=Math.max(320,stage.clientWidth||720),h=Math.max(320,stage.clientHeight||480);if(catalog3d.width!==w||catalog3d.height!==h){catalog3d.renderer.setSize(w,h,false);catalog3d.width=w;catalog3d.height=h;}catalog3d.camera.aspect=w/h;catalog3d.camera.updateProjectionMatrix();draw()};if(!catalog3d.resizeObserver&&!catalog3d.resizeHandler){if(typeof ResizeObserver!=='undefined'){catalog3d.resizeObserver=new ResizeObserver(resize);catalog3d.resizeObserver.observe(stage);}else{catalog3d.resizeHandler=resize;window.addEventListener('resize',resize);}}
  catalog3d.modelKey=modelKey;catalog3d.buildMs=performance.now()-startedAt;catalog3d.failed=false;bindCatalogThreeVisibility(stage);const status=$('engThreeModelStatus');if(status)status.textContent='INTERACTIVE THREE.JS CONCEPT MODEL · '+r.floors+' STOREYS · '+catalog3d.instanceCount+' REPEATED COMPONENTS · '+catalog3d.buildMs.toFixed(1)+' ms BUILD · DRAG TO ORBIT · SCROLL TO ZOOM · BASE: '+r.buildingUse+' · DESIGN: '+rec.name+' · NOT FEM / NOT FOR CONSTRUCTION';startCatalogThreeAutoRotate();return true;
 }
 function updateLive3DMonitorHud(r,rec=activeVisualDesign(),engine='LIVE 3D'){
  const put=(id,value)=>{const el=$(id);if(el)el.textContent=String(value);};
  put('tvxLive3dFloors',r?.floors??'—');put('tvxLive3dHeight',Number.isFinite(Number(r?.height))?FMT(r.height,2):'—');put('tvxLive3dGfa',Number.isFinite(Number(r?.gfa))?FMT(r.gfa,0):'—');
  put('tvxLive3dModelName',activeCatalogDesign()?.name||'BASE PROJECT MASSING');put('tvxLive3dEngineBadge',engine);put('tvxLive3dModeBadge',(input('engRenderMode')||'glass').replace(/^./,c=>c.toUpperCase())+' RENDER');
 }
 function renderInteractiveCatalog3D(r){
  const stage=$('engThreeModelStage'),canvas=$('engMassCanvas'),stat=$('engThreeModelStatus');
  if(!stage||!r)return false;
  const rec=activeVisualDesign();
  stage.hidden=false;stage.removeAttribute('hidden');stage.removeAttribute('aria-hidden');
  if(canvas)canvas.hidden=true;
  updateLive3DMonitorHud(r,rec,'NATIVE WEBGL · STARTING');
  const runtime=window.TERRAVEX_LIVE_3D_MONITOR;
  try{
    if(runtime&&typeof runtime.render==='function'){
      const ready=runtime.render(r,rec);
      if(!ready)throw new Error('Native live 3D renderer did not attach to the monitor stage.');
      if(stat&&runtime.getStatus){const s=runtime.getStatus();const fa=r.footprintEngineeringAnalysis;stat.textContent=(s.engine==='native-webgl'?'LIVE 3D · NATIVE WEBGL':'LIVE 2.5D VISUAL FALLBACK')+' · '+r.floors+' STOREYS · '+FMT(r.height,2)+' m · '+String(fa?.status||'GEOMETRY NOT ASSESSED');}
      updateLive3DMonitorHud(r,rec,runtime.getStatus?.().engine==='native-webgl'?'NATIVE WEBGL · ACTIVE':'2.5D VISUAL FALLBACK');
      return true;
    }
    throw new Error('Bundled TERRAVEX Live 3D runtime is missing.');
  }catch(error){
    // Never collapse the monitor into a text-only state. Keep the visual card mounted,
    // show the existing 2.5D drawing canvas, and surface the exact renderer failure.
    if(stage){stage.hidden=true;stage.setAttribute('aria-hidden','true');}
    if(canvas){canvas.hidden=false;canvas.removeAttribute('hidden');}
    if(stat)stat.textContent='VISUAL FALLBACK · '+String(error&&error.message||error);
    updateLive3DMonitorHud(r,rec,'2.5D VISUAL FALLBACK');
    drawMassing(r,Boolean(entered&&$('engAutoRotate')?.checked));
    window.__TERRAVEX_LIVE3D_LAST_ERROR=String(error&&error.message||error);
    return false;
  }
 }
 function drawMassing(result,advance=false){const c=$('engMassCanvas');if(!c||!result)return;if(!advance&&raf){cancelAnimationFrame(raf);raf=0;}const ctx=c.getContext('2d');if(!ctx)return;const w=c.width,h=c.height;ctx.clearRect(0,0,w,h);const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#071522');bg.addColorStop(.55,'#0b1d31');bg.addColorStop(1,'#06111e');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.strokeStyle='rgba(79,166,208,.10)';ctx.lineWidth=1;for(let x=0;x<w;x+=55){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=0;y<h;y+=42){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
   if(advance&&$('engAutoRotate')?.checked)angle=(angle+.0024)%(Math.PI*2);const render=input('engRenderMode')||'glass',unified=getUnifiedProjectModel(result);if(!unified.valid)return;const modelHeight=unified.project.totalHeightM,modelFloors=unified.project.storeys;const base=unified.geometry.buildingFootprint,maxDim=Math.max(...unified.geometry.siteBoundary.map(p=>Math.hypot(p[0],p[1])),1),scale=Math.min(w*.33/maxDim,h*.50/(maxDim*.96+modelHeight*.42)),cx=w*.49,cy=h*.70;
   const ground=unified.geometry.siteBoundary.map(p=>projectPoint(p,0,scale,cx,cy,angle));ctx.beginPath();ground.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle='rgba(32,104,128,.08)';ctx.fill();ctx.strokeStyle='rgba(80,190,220,.5)';ctx.setLineDash([7,5]);ctx.stroke();ctx.setLineDash([]);
   const top=base.map(p=>projectPoint(p,modelHeight,scale,cx,cy,angle)),bottom=base.map(p=>projectPoint(p,0,scale,cx,cy,angle));const faces=base.map((_,i)=>({i,depth:(bottom[i].y+bottom[(i+1)%base.length].y)/2})).sort((a,b)=>a.depth-b.depth);
   for(const f of faces){const i=f.i,j=(i+1)%base.length,p=[bottom[i],bottom[j],top[j],top[i]];ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);p.slice(1).forEach(v=>ctx.lineTo(v.x,v.y));ctx.closePath();const grad=ctx.createLinearGradient(p[0].x,p[0].y,p[2].x,p[2].y);grad.addColorStop(0,render==='solid'?'#1d6680':render==='wire'?'rgba(0,0,0,0)':'rgba(57,204,228,.38)');grad.addColorStop(1,render==='solid'?'#0e304b':render==='wire'?'rgba(0,0,0,0)':'rgba(30,111,160,.18)');ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle=render==='wire'?'#72d9ef':'rgba(117,219,239,.76)';ctx.lineWidth=render==='wire'?1.5:1;ctx.stroke();if(render!=='wire'){for(let k=1;k<modelFloors;k++){const t=k/modelFloors;const a={x:bottom[i].x+(top[i].x-bottom[i].x)*t,y:bottom[i].y+(top[i].y-bottom[i].y)*t},b={x:bottom[j].x+(top[j].x-bottom[j].x)*t,y:bottom[j].y+(top[j].y-bottom[j].y)*t};ctx.strokeStyle='rgba(181,232,242,.23)';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}}
   ctx.beginPath();top.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=render==='wire'?'rgba(0,0,0,0)':'rgba(95,216,231,.24)';ctx.fill();ctx.strokeStyle='#a2f3ff';ctx.lineWidth=2;ctx.stroke();
   ctx.fillStyle='#bce9f7';ctx.font='bold 19px system-ui';ctx.fillText(modelFloors+' STOREY CONCEPT',30,42);ctx.fillStyle='#7faec4';ctx.font='12px ui-monospace,monospace';ctx.fillText(result.shape.toUpperCase()+' · '+FMT(modelHeight,2)+' M · '+FMT(result.gfa,0)+' M² GFA',30,66);ctx.fillText('SCHEMATIC MASSING / NOT A STRUCTURAL MODEL',30,h-24);
   if(advance&&$('engAutoRotate')?.checked)raf=requestAnimationFrame(()=>{raf=0;drawMassing(latest||result,true);});else raf=0;window.TERRAVEX_CANONICAL_OUTPUT_STATE=window.TERRAVEX_CANONICAL_OUTPUT_STATE||{};window.TERRAVEX_CANONICAL_OUTPUT_STATE.massingCanvasRevision=unified.revision;window.TERRAVEX_CANONICAL_OUTPUT_STATE.massingCanvasAt=new Date().toISOString();
 }
 function escHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
 function safetyReview(r){
   const check=(limit,value,label)=>limit===null?{label,status:'NOT ASSESSED',kind:'neutral',detail:'No verified authority limit was entered; obtain current written planning controls.'}:value<=limit?{label,status:'WITHIN USER-ENTERED SCENARIO',kind:'good',detail:'Calculated '+FMT(value,2)+' against user-entered '+FMT(limit,2)+'. This is not an approval.'}:{label,status:'EXCEEDS USER-ENTERED SCENARIO',kind:'bad',detail:'Calculated '+FMT(value,2)+' exceeds user-entered '+FMT(limit,2)+'. Revise and independently verify.'};
   return [
    r.plotGeometrySpecified===false?{label:'FAR / floor-area ratio',status:'NOT ASSESSED',kind:'neutral',detail:'No plot geometry was selected; the internal rectangle is a visualization proxy only.'}:check(r.farLimit,r.far,'FAR / floor-area ratio'),
    r.plotGeometrySpecified===false?{label:'Site coverage',status:'NOT ASSESSED',kind:'neutral',detail:'No site boundary or plot area was specified.'}:check(r.coverageLimit,r.coverage,'Site coverage'),
    check(r.heightLimit,r.height,'Concept height (m)'),
    {label:'Cadastral survey / boundary verification',status:'NOT VERIFIED',kind:'warn',detail:'Plot geometry and coordinates are user-provided assumptions; no legal parcel boundary is confirmed.'},
    {label:'Site coordinates',status:r.latitude===null?'NOT PROVIDED':'EARTH VIEW CENTRE / APPROXIMATE',kind:'neutral',detail:r.latitude===null?'No project site was selected. The assumed parcel is generic and not satellite-derived.': 'Coordinates '+FMT(r.latitude,6)+', '+FMT(r.longitude,6)+' are a user-selected 3D Earth view centre for imagery context only; they are not a surveyed parcel or cadastral boundary.'},
    {label:'Satellite / remote-sensing context',status:satelliteContext?.status||'NOT REQUESTED',kind:'neutral',detail:satelliteContext?.summary||'No project location was selected. Public satellite imagery and regional DEM can assist broad context only; they cannot determine plot boundaries, soil bearing capacity, groundwater or hidden utilities.'},
    ...(r.floors>=31?[{label:'Tall-building specialist review',status:'HIGH-RISE CONCEPT FLAG',kind:'warn',detail:'A '+r.floors+'-storey massing scenario requires independent planning, wind, seismic, fire/life-safety, lift, evacuation, aviation and geotechnical studies. No high-rise compliance is inferred.'}]:[]),
    {label:'Geotechnical investigation / groundwater',status:'NOT SUPPLIED',kind:'warn',detail:'Boreholes, laboratory results, groundwater level, settlement and bearing capacity are not available.'},
    {label:'Structural wind / seismic / robustness',status:'NOT CALCULATED',kind:'warn',detail:'No structural system, load path, member sizing, reinforcement or foundation design is generated.'},
    {label:'Fire / life safety / egress / accessibility',status:'NOT CALCULATED',kind:'warn',detail:'Fire strategy, stairs, exits, refuge, lifts and accessibility require specialist design and authority review.'},
    {label:'Environment / flood / utilities / access',status:'SCREENING REQUIRED',kind:'neutral',detail:'Public mapping is contextual only; obtain site-specific environmental, drainage, utility and access studies.'},
    {label:'Quantity schedule',status:'NON-STRUCTURAL FINISH ALLOWANCES ONLY',kind:'neutral',detail:'Surface-area allowances are not a complete BOQ, tender quantity or procurement schedule.'}
   ];
 }
 function designProgram(r){const z=r.profile?.zones||ARCH_PROFILES.residential.zones,plotSpecified=r.plotGeometrySpecified!==false;return z.map(x=>({name:x.name,sharePercent:x.share,indicativeAreaPerFloorM2:plotSpecified?r.footprint*x.share/100:null,areaStatus:plotSpecified?'INDICATIVE · VERIFY':'NOT ASSESSED · NO PLOT GEOMETRY'}));}
 function engineeringDescriptions(r){const use=r.profile?.label||r.buildingUse,description=r.profile?.description||'Civilian concept typology';const none=r.plotGeometrySpecified===false;const extent=none?'not specified':r.shape==='circle'?'circular diameter '+FMT(r.dimA,1)+' m':isSideFootprintGeometry(r.shape)?'regular side '+FMT(r.dimA,1)+' m':(r.shape==='rectangle'||isExtendedFootprintGeometry(r.shape))?FMT(r.dimA,1)+' × '+FMT(r.dimB,1)+' m':r.shape+' regular side '+FMT(r.dimA,1)+' m';const footprintNote=r.footprintEngineeringAnalysis?{title:'Footprint engineering screen',detail:'Status '+r.footprintEngineeringAnalysis.status+' · '+(r.footprintEngineeringAnalysis.isConcave?'concave plan':'non-concave plan')+' · '+r.footprintEngineeringAnalysis.reflexCornerCount+' re-entrant corner(s) · aspect ratio '+FMT(r.footprintEngineeringAnalysis.aspectRatio,2)+' · compactness '+FMT(r.footprintEngineeringAnalysis.compactnessRatio,3)+'. Structural analysis status: '+r.footprintEngineeringAnalysis.structuralAnalysisStatus+'. This is plan-form screening only; not a code-defined irregularity check or structural capacity analysis.'}:null;const notes=[...(footprintNote?[footprintNote]:[]),{title:'Architectural concept',detail:use+' · '+r.floors+' storeys · '+(none?'NO PLOT / FOOTPRINT GEOMETRY SELECTED · internal neutral concept proxy only':r.shape+' plot/footprint geometry')+' · '+floorPlanArrangementSummary(r).label+' · '+(none?'floor-plate proxy is typology-derived, not a measured footprint':('assumed '+FMT(r.footprint,0)+' m² typical floor plate'))+' · '+description},{title:'2D floor-plan arrangement',detail:floorPlanArrangementSummary(r).description+' The drawing/report includes schematic zone polygons and circulation/core/void overlays from the same plan model. Room-by-room fit, egress, structure, MEP and code compliance are not calculated.'},{title:'Site / civil planning',detail:none?'No site boundary, plot dimensions, land area or site coverage was selected. Do not use the internal neutral rectangle as a parcel, footprint measurement or legal boundary. Verify site access, drainage, fire tender access, utilities, setbacks and local land-use controls against survey and authority data.':'Assumed '+r.shape+' parcel with overall extents '+FMT(r.a,1)+' × '+FMT(r.b,1)+' m (shape dimension: '+extent+') · land '+FMT(r.plotArea,0)+' m² · site coverage '+FMT(r.coverage,0)+'%. Verify access, drainage, fire tender access, utilities, setbacks and local land-use controls.'},{title:'Functional zoning',detail:designProgram(r).map(x=>x.name+' '+x.sharePercent+'%'+(none?' (area not assessed · neutral visual proxy only)':' (~'+FMT(x.indicativeAreaPerFloorM2,0)+' m²/floor)')).join('; ')+'. This is an indicative concept proxy programme, not a room-by-room fit-out or egress design.'},{title:'Eco-design strategies',detail:r.buildingUse==='ecofriendly'?'Concept measures: orientation and daylight review, passive shading, cross-ventilation feasibility, rainwater harvesting, green-roof allowance and low-impact finish selection. No energy/carbon certification or performance model is generated.':'Sustainability strategy can be added by a project architect; no embodied-carbon or operational-energy claim is made.'},{title:'Structural / geotechnical',detail:'Not calculated. A licensed team must establish site geology, boreholes, groundwater, seismic/wind actions, structural system, robustness, foundations and settlement.'},{title:'MEP / fire / life safety',detail:'Not calculated. Specialist design is required for vertical transportation, exits, stairs, refuge, lifts, fire protection, water, power, ventilation, drainage, accessibility and emergency operation.'},{title:'Materials',detail:none?'No site-based finish quantities are asserted while plot/footprint geometry is None. Structural concrete, steel and reinforcement are not estimated.':'Only approximate non-structural floor, ceiling, roof membrane, facade/cladding and glazing surface allowances are listed. Structural concrete, steel and reinforcement are not estimated.'}];if(r.buildingUse==='civilprotection')notes.splice(1,0,{title:'Civil protection scope',detail:'Public emergency coordination, community shelter, first-aid/clinic support, training, relief storage and utility resilience only. Military base, weapons, force-protection and combat-operational layouts are excluded.'});return notes;}

 function reportData(r){
   const plotSpecified=r.plotGeometrySpecified!==false,unified=getUnifiedProjectModel(r),areaUnits=plotSpecified?{m2:r.plotArea,ft2:r.plotArea/0.09290304,acre:r.plotArea/4046.8564224,ha:r.plotArea/10000,decimal:r.plotArea/40.468564224,km2:r.plotArea/1000000}:{};
   const unifiedSnapshot=unified.valid?{schemaVersion:unified.schemaVersion,revision:unified.revision,fingerprintAlgorithm:unified.fingerprintAlgorithm,sourceBasis:unified.sourceBasis,project:unified.project,geometry:unified.geometry,dimensions:unified.dimensions,levels:unified.levels,concept:unified.concept,validation:unified.validation,outputContract:unified.outputContract}:unified;
   const outputConsistencyAudit=getUnifiedOutputConsistencyAudit(r,unified);
   return {application:'TERRAVEX APEX Engineering Studio',reportType:'Civilian concept-stage feasibility report',classification:'PRELIMINARY CONCEPT ONLY — NOT FOR CONSTRUCTION, TENDER OR PERMIT APPROVAL',projectTitle:r.projectTitle,createdAt:r.createdAt,buildingUse:r.buildingUse,siteCoordinates:r.latitude!==null&&r.latitude!==undefined?{latitude:r.latitude,longitude:r.longitude,accuracyM:null,source:'User-selected current 3D Earth camera centre; approximate and not survey-verified'}:satelliteContext?.siteAssessment?.location?{latitude:satelliteContext.siteAssessment.location.latitude,longitude:satelliteContext.siteAssessment.location.longitude,accuracyM:satelliteContext.siteAssessment.location.browserAccuracyM,source:'One-time browser/device geolocation; approximate and not survey-verified'}:null,geometry:r.shape,footprintEngineeringAnalysis:r.footprintEngineeringAnalysis||null,plotGeometrySpecified:plotSpecified,geometryProxy:r.geometryProxy||null,layoutStyle:r.layoutStyle,dimensions:plotSpecified?{unit:r.unit,a:r.dimA,b:r.dimB,side:['triangle','pentagon','octagon','square'].includes(r.shape)?r.dimA:null,diameter:r.shape==='circle'?r.dimA:null}:{unit:r.unit,a:null,b:null,side:null,diameter:null},storeys:r.floors,floorToFloorM:r.floorHeight,totalConceptHeightM:r.height,floorLevelSchedule:[{level:'GROUND / DATUM',elevationM:0},...Array.from({length:r.floors},(_,i)=>({level:'LEVEL '+(i+1),elevationM:(i+1)*r.floorHeight}))],dimensionSource:String(r.autoAssumptions?.source||'AUTO-ASSUMED'),plotAreaM2:plotSpecified?r.plotArea:null,plotAreaConversions:areaUnits,perimeterM:plotSpecified?r.perimeter:null,siteCoveragePercent:plotSpecified?r.coverage:null,footprintM2:plotSpecified?r.footprint:null,grossFloorAreaM2:plotSpecified?r.gfa:null,far:plotSpecified?r.far:null,enteredLimits:{far:r.farLimit,coveragePercent:r.coverageLimit,heightM:r.heightLimit},facade:{grossEnvelopeApproxM2:plotSpecified?r.facadeGross:null,glazingAllowancePercent:r.glazingRatio},finishAllowancePercent:r.waste,finishAllowances:plotSpecified?r.finishes:[],safetyReview:safetyReview(r),autoAssumptions:r.autoAssumptions,designProgram:designProgram(r),floorPlanArrangement:floorPlanArrangementSummary(r,unified.valid?unified.layout:getPlanLayout(r)),unifiedParametricModel:unifiedSnapshot,outputConsistencyAudit:outputConsistencyAudit,engineeringDescriptions:engineeringDescriptions(r),satelliteContext:satelliteContext?{...satelliteContext}:null,optionalSiteAssessment:satelliteContext?.siteAssessment||window.TERRAVEX_SITE_ASSESSMENT?.getReportData?.()||null,componentDimensionSchedules:window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.getSchedule?.()||null,assumptions:[...(plotSpecified?[]:['Plot / footprint geometry is NONE. The neutral rectangular shape exists only inside the visualization engine to preserve concept massing and schematic zoning; no plot boundary, site area, measured footprint, site coverage, FAR or site-based finish quantity is asserted.']),String(r.autoAssumptions?.source||'AUTO-ASSUMED GEOMETRY').startsWith('USER-ENTERED')?'Plot dimension A/B, floor-to-floor height and coverage were entered in Section 01 by the user. They are not independently surveyed, cadastral or authority-verified.':(plotSpecified?'The user supplied storey count, civilian infrastructure typology and a plot geometry; dimensions are generated using Terravex typology/geometry heuristics, not field measurements.':'No plot geometry was supplied. The neutral rectangle is a renderer-only concept proxy; no site or footprint dimensions are asserted.'),(plotSpecified?'The '+r.shape+' plot geometry is a mathematical model based on the current Section 01 dimensions. It is not a legal lot, surveyed boundary or confirmed available land.':'No plot geometry was selected; the internal visualization proxy is not a mathematical plot model, legal lot or measured footprint.'),(plotSpecified?'Floor-to-floor height and coverage are '+(String(r.autoAssumptions?.source||'').startsWith('USER-ENTERED')?'user-entered values; verify against architectural/authority documents.':'generic building-archetype assumptions; verify against project documents and local approvals.'):'Floor-to-floor height is a typology or user-input value; no site coverage is assessed while plot geometry is None.')+' Glazing and non-structural finish allowance remain archetype assumptions.',(plotSpecified?'Gross floor area is estimated as typical floor plate × storeys; no void, lift, stair, core deduction, balcony, refuge, parking, setback or irregular floor plate adjustment is applied.':'Gross floor area, plot area, footprint area, site coverage and FAR are not reported because no plot / footprint geometry was selected. The internal proxy is visualization-only.'),'Satellite context is queried only after an explicit user action: selection of the current 3D Earth camera centre or opt-in one-time device location. Public imagery and regional DEM do not establish parcel boundaries or site engineering conditions.','Finish allowances are preliminary non-structural surface areas only; they are not a BOQ or procurement schedule.','No cadastral, zoning/FAR, geotechnical, groundwater, structural, fire, utility or authority approval data has been verified.'],professionalReviewRequired:['Licensed architect: layout, occupancy, accessibility, egress and planning compliance.','Licensed geotechnical engineer: subsurface investigation, groundwater and foundation recommendations.','Licensed structural engineer: wind, seismic, load paths, drift, robustness and structural detailing.','Fire and life-safety specialist: fire strategy, exits, stairs, refuge and emergency access.','MEP and civil engineers: utilities, drainage, water, power, ventilation and site access.'],excluded:['Reinforcement / rebar schedules and detailing','Beam, column, slab, foundation, pile or connection design','Structural concrete, steel and construction-ready quantities','Military, naval combat, weapons or nuclear facility design']};
 }
 function renderReport(r,error=''){
   const k=$('engReportKpis'),s=$('engReportSafety'),m=$('engReportMaterials'),a=$('engReportAssumptions'),program=$('engReportProgram');
   if(!r){badge('engReportBadge','REPORT NOT AVAILABLE','warn');set('engReportTime','Calculation blocked');set('engSafetySummary','INPUT ERROR');if(k)k.innerHTML='<div class="eng-report-placeholder eng-report-error">No valid report is available. '+escHtml(error||'Correct the inputs and calculate again.')+'</div>';if(s)s.innerHTML='<div class="eng-report-placeholder">Safety review is unavailable until the inputs pass validation.</div>';if(m)m.innerHTML='<tr><td colspan="3">No quantity schedule generated.</td></tr>';if(a)a.innerHTML='<b>CALCULATION BASIS</b><span>Correct invalid input before downloading a new design or report. Earlier successful results are not reused.</span>';if(program)program.innerHTML='<b>ENGINEERING DESCRIPTION UNAVAILABLE</b><span>No prior calculation is retained. Correct the storey count or civilian building type and calculate again.</span>';return;}
   const d=reportData(r),unit=AREA_LABEL[r.areaUnit]||'m²',plotSpecified=r.plotGeometrySpecified!==false,areaDisplay=plotSpecified?areaFormat(r.plotArea,r.areaUnit):'NOT SPECIFIED';
   if(k)k.innerHTML=[['PLOT AREA',areaDisplay,plotSpecified?FMT(r.plotArea,2)+' m² SI':'No plot boundary selected'],['FOOTPRINT',plotSpecified?areaFormat(r.footprint,r.areaUnit):'NOT SPECIFIED',plotSpecified?FMT(r.coverage,1)+'% target coverage':'No measured footprint'],['GROSS FLOOR AREA',plotSpecified?areaFormat(r.gfa,r.areaUnit):'NOT ASSESSED',r.floors+' conceptual storeys'],['TOTAL HEIGHT',FMT(r.height,2)+' m',FMT(r.floorHeight,2)+' m / floor'],['FAR SCENARIO',plotSpecified?FMT(r.far,3):'NOT ASSESSED',plotSpecified?(r.farLimit===null?'No authority limit entered':'Entered limit: '+FMT(r.farLimit,2)):'No plot area specified'],['PERIMETER',plotSpecified?FMT(r.perimeter,2)+' m':'NOT SPECIFIED','Plot perimeter unavailable']].map(x=>'<div class="eng-report-kpi"><small>'+escHtml(x[0])+'</small><b>'+escHtml(x[1])+'</b><span>'+escHtml(x[2])+'</span></div>').join('');
   const reviews=d.safetyReview;if(s)s.innerHTML=reviews.map(x=>'<div class="eng-report-safety-row '+x.kind+'"><div><b>'+escHtml(x.label)+'</b><span>'+escHtml(x.detail)+'</span></div><em>'+escHtml(x.status)+'</em></div>').join('');
   if(m)m.innerHTML=plotSpecified?r.finishes.map(x=>'<tr><td>'+escHtml(x.name)+'</td><td>'+escHtml(FMT(x.qty,2)+' m²')+'</td><td>'+escHtml(x.basis)+'</td></tr>').join(''):'<tr><td colspan="3">Not generated: no plot / footprint geometry was specified.</td></tr>';
   if(a)a.innerHTML='<b>AUTO-DESIGN BASIS & ASSUMPTIONS</b><span>'+escHtml('Project: '+d.projectTitle+' · '+(plotSpecified?r.shape.toUpperCase()+' parcel assumed':'NONE · no plot / footprint geometry specified')+' · '+(plotSpecified?(r.shape==='circle'?'diameter '+FMT(r.dimA,1)+' m':isSideFootprintGeometry(r.shape)?'regular side '+FMT(r.dimA,1)+' m':(r.shape==='rectangle'||isExtendedFootprintGeometry(r.shape))?FMT(r.dimA,1)+' × '+FMT(r.dimB,1)+' m':'side '+FMT(r.dimA,1)+' m'):'neutral rectangular visual proxy only')+' · '+r.floors+' storeys · '+r.layoutStyle+' arrangement · '+(plotSpecified?FMT(r.coverage,1)+'% assumed coverage':'site coverage not assessed')+' · '+FMT(r.floorHeight,2)+' m floor-to-floor.')+'</span><span>'+escHtml(plotSpecified?'Land conversions: '+FMT(d.plotAreaConversions.m2,2)+' m² · '+FMT(d.plotAreaConversions.ft2,2)+' ft² · '+FMT(d.plotAreaConversions.acre,4)+' acre · '+FMT(d.plotAreaConversions.ha,4)+' ha · '+FMT(d.plotAreaConversions.decimal,2)+' decimal · '+FMT(d.plotAreaConversions.km2,6)+' km². ':'No plot-area conversions are issued because no plot geometry was selected. ')+(satelliteContext?.summary||'Site context not selected.')+'</span><span>'+escHtml(d.assumptions.join(' '))+'</span>';
   if(program){const desc=engineeringDescriptions(r);program.innerHTML='<b>ENGINEERING DESCRIPTION & DESIGN BASIS</b>'+desc.map(x=>'<div class="eng-program-row"><strong>'+escHtml(x.title)+'</strong><span>'+escHtml(x.detail)+'</span></div>').join('')+'<div class="eng-program-zones">'+designProgram(r).map(x=>'<span><small>'+escHtml(x.name)+'</small><b>'+FMT(x.sharePercent,0)+'% · '+(r.plotGeometrySpecified===false?'AREA NOT ASSESSED':FMT(x.indicativeAreaPerFloorM2,0)+' m² / floor')+'</b></span>').join('')+'</div>'+(satelliteContext?.previewUrl?'<div class="eng-program-note">Satellite preview: '+escHtml(satelliteContext.previewUrl)+'</div>':'');}
   const hasBad=reviews.some(x=>x.kind==='bad'),badgeText=hasBad?'USER-ENTERED LIMIT EXCEEDED':'PRELIMINARY / REVIEW REQUIRED';badge('engReportBadge',badgeText,hasBad?'warn':'sim');set('engReportTime','Generated '+new Date(r.createdAt).toLocaleString());set('engSafetySummary',reviews.filter(x=>x.kind==='bad').length+' LIMIT EXCEEDANCE(S) · '+reviews.filter(x=>x.kind==='warn').length+' PROFESSIONAL CHECKS OPEN');
 }
 function polygonArea(points){let a=0;for(let i=0;i<points.length;i++){const p=points[i],q=points[(i+1)%points.length];a+=p[0]*q[1]-q[0]*p[1];}return Math.abs(a/2);}
 function clipPolygonAxis(points,axis,bound,keepGreater){if(!points.length)return[];const out=[],inside=p=>keepGreater?p[axis]>=bound-1e-8:p[axis]<=bound+1e-8;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],ia=inside(a),ib=inside(b);if(ia&&ib)out.push(b);else if(ia&&!ib||!ia&&ib){const den=b[axis]-a[axis],t=Math.abs(den)<1e-12?0:(bound-a[axis])/den,hit=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];out.push(hit);if(!ia&&ib)out.push(b);}}return out;}
 function clipPolygonBox(points,x0,x1,y0,y1){let p=clipPolygonAxis(points,0,x0,true);p=clipPolygonAxis(p,0,x1,false);p=clipPolygonAxis(p,1,y0,true);p=clipPolygonAxis(p,1,y1,false);return p.length>=3?p:[];}
 function polygonCentroid(points){if(!points.length)return[0,0];let a=0,cx=0,cy=0;for(let i=0;i<points.length;i++){const p=points[i],q=points[(i+1)%points.length],cross=p[0]*q[1]-q[0]*p[1];a+=cross;cx+=(p[0]+q[0])*cross;cy+=(p[1]+q[1])*cross;}if(Math.abs(a)<1e-8)return[points.reduce((v,p)=>v+p[0],0)/points.length,points.reduce((v,p)=>v+p[1],0)/points.length];return[cx/(3*a),cy/(3*a)];}
 function xCutForArea(poly,minX,maxX,target){const total=polygonArea(poly);let lo=minX,hi=maxX;for(let i=0;i<48;i++){const mid=(lo+hi)/2,area=polygonArea(clipPolygonBox(poly,minX,mid,-1e9,1e9));if(area<target)lo=mid;else hi=mid;}return(lo+hi)/2;}
 function yCutForArea(poly,minY,maxY,target){const total=polygonArea(poly);let lo=minY,hi=maxY;for(let i=0;i<48;i++){const mid=(lo+hi)/2,area=polygonArea(clipPolygonBox(poly,-1e9,1e9,minY,mid));if(area<target)lo=mid;else hi=mid;}return(lo+hi)/2;}
 /* v146: zoning polygons and core/void offsets must remain a single, fully contained contour. */
 function planPointInside(pt,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i],cr=(b[0]-a[0])*(pt[1]-a[1])-(b[1]-a[1])*(pt[0]-a[0]);if(Math.abs(cr)<1e-7&&pt[0]>=Math.min(a[0],b[0])-1e-7&&pt[0]<=Math.max(a[0],b[0])+1e-7&&pt[1]>=Math.min(a[1],b[1])-1e-7&&pt[1]<=Math.max(a[1],b[1])+1e-7)return true;if(((a[1]>pt[1])!==(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/((b[1]-a[1])||1e-30)+a[0]))inside=!inside;}return inside;}
 function planSegmentInside(a,b,poly){if(!planPointInside(a,poly)||!planPointInside(b,poly))return false;const dx=b[0]-a[0],dy=b[1]-a[1],rr=dx*dx+dy*dy;if(rr<1e-16)return true;const ts=[0,1],tol=1e-9;for(let i=0;i<poly.length;i++){const c=poly[i],d=poly[(i+1)%poly.length],ex=d[0]-c[0],ey=d[1]-c[1],qx=c[0]-a[0],qy=c[1]-a[1],den=dx*ey-dy*ex;if(Math.abs(den)<1e-10){if(Math.abs(qx*dy-qy*dx)<1e-9){const t0=(qx*dx+qy*dy)/rr,t1=((d[0]-a[0])*dx+(d[1]-a[1])*dy)/rr;if(t0>=-tol&&t0<=1+tol)ts.push(Math.max(0,Math.min(1,t0)));if(t1>=-tol&&t1<=1+tol)ts.push(Math.max(0,Math.min(1,t1)));}continue;}const t=(qx*ey-qy*ex)/den,u=(qx*dy-qy*dx)/den;if(t>=-tol&&t<=1+tol&&u>=-tol&&u<=1+tol)ts.push(Math.max(0,Math.min(1,t)));}ts.sort((a,b)=>a-b);for(let k=0;k<ts.length-1;k++){const mid=(ts[k]+ts[k+1])/2;if(ts[k+1]-ts[k]>tol&&!planPointInside([a[0]+dx*mid,a[1]+dy*mid],poly))return false;}return true;}
 function scalePolygon(points,factor,origin=null){
  const api=window.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130;if(!api?.triangulate||!Array.isArray(points)||points.length<3||!(factor>0&&factor<1))return[];const base=api.triangulate(points);if(!base.ok)return[];const poly=base.vertices,centroid=polygonCentroid(poly),avg=poly.reduce((v,p)=>[v[0]+p[0]/poly.length,v[1]+p[1]/poly.length],[0,0]),xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),centres=[origin,centroid,[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2],avg];(base.triangles||[]).forEach(t=>{const a=poly[t[0]],b=poly[t[1]],c=poly[t[2]];centres.push([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]);});for(const c of centres){if(!c||!Number.isFinite(c[0])||!Number.isFinite(c[1])||!planPointInside(c,poly))continue;const candidate=poly.map(p=>[c[0]+(p[0]-c[0])*factor,c[1]+(p[1]-c[1])*factor]),t=api.triangulate(candidate);if(!t.ok)continue;const q=t.vertices;if(q.some(p=>!planPointInside(p,poly)))continue;let safe=true;for(let i=0;i<q.length;i++)if(!planSegmentInside(q[i],q[(i+1)%q.length],poly)){safe=false;break;}if(safe)return q.map(p=>p.slice());}return[];
 }
 function lineAcrossPolygon(poly,axis,value){const hits=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],av=a[axis],bv=b[axis];if((av<=value&&bv>=value)||(bv<=value&&av>=value)){if(Math.abs(bv-av)>1e-9){const t=(value-av)/(bv-av),pt=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];hits.push(pt);}}}if(hits.length<2)return null;hits.sort((a,b)=>axis===0?a[1]-b[1]:a[0]-b[0]);const segment=[hits[0],hits[hits.length-1]];return planSegmentInside(segment[0],segment[1],poly)?segment:null;}
 function getPlanLayout(r){
  const sitePoints=r.sitePoints,footprintBuild=window.TERRAVEX_LIVE_3D_MONITOR?.buildFootprintGeometry?.(sitePoints,r.coverage);if(!footprintBuild?.ok)throw new Error('Shared footprint validation is unavailable.');const siteBoundaryPoints=footprintBuild.siteBoundaryPoints.map(p=>p.slice()),footprintPoints=footprintBuild.footprintPoints.map(p=>p.slice()),minX=Math.min(...siteBoundaryPoints.map(p=>p[0])),maxX=Math.max(...siteBoundaryPoints.map(p=>p[0])),minY=Math.min(...siteBoundaryPoints.map(p=>p[1])),maxY=Math.max(...siteBoundaryPoints.map(p=>p[1]));
  const plotW=Math.max(1,maxX-minX),plotH=Math.max(1,maxY-minY);
  const fMinX=Math.min(...footprintPoints.map(p=>p[0])),fMaxX=Math.max(...footprintPoints.map(p=>p[0])),fMinY=Math.min(...footprintPoints.map(p=>p[1])),fMaxY=Math.max(...footprintPoints.map(p=>p[1]));
  const p=r.profile||ARCH_PROFILES.residential,raw=(p.zones||ARCH_PROFILES.residential.zones).slice(0,3),requestedStyle=r.layoutStyle||'auto',resolvedStyle=resolveLayoutStyle(requestedStyle,r.buildingUse),shapeMeta=FOOTPRINT_GEOMETRY_V128?.catalog?.find(x=>x.id===r.shape)||null,style=shapeMeta?.safeAxis==='x'?'shape-safe-x-bands':shapeMeta?.safeAxis==='y'?'shape-safe-y-bands':resolvedStyle,meta=style==='shape-safe-x-bands'?{label:'Shape-safe vertical bands',description:'Concave footprint processed with vertical band zoning to preserve single-contour geometry.'}:style==='shape-safe-y-bands'?{label:'Shape-safe horizontal bands',description:'Concave footprint processed with horizontal band zoning to preserve single-contour geometry.'}:(LAYOUT_STYLE_META[style]||LAYOUT_STYLE_META['central-core']),zones=[],corridors=[],corridorPolygons=[],voids=[],voidOpenings=[],corePolygons=[],greenPolygons=[],gridLines=[],pavilions=[];
  const fw=fMaxX-fMinX,fh=fMaxY-fMinY,cx=(fMinX+fMaxX)/2,cy=(fMinY+fMaxY)/2,footArea=polygonArea(footprintPoints);
  const zone=(pts,label,role='ZONE')=>{if(pts&&pts.length>=3){const area=polygonArea(pts);if(area>Math.max(.01,footArea*.00005))zones.push({points:pts,label,area,centroid:polygonCentroid(pts),role});}};
  const box=(x0,x1,y0,y1)=>{const candidate=clipPolygonBox(footprintPoints,x0,x1,y0,y1),api=window.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130;if(candidate.length<3||!api?.triangulate)return[];const tess=api.triangulate(candidate);if(!tess.ok)return[];const pts=tess.vertices;if(pts.some(p=>!planPointInside(p,footprintPoints)))return[];for(let i=0;i<pts.length;i++)if(!planSegmentInside(pts[i],pts[(i+1)%pts.length],footprintPoints))return[];return pts.map(p=>p.slice());};
  const xBands=(items)=>{let x0=fMinX;items.forEach((z,i)=>{const target=footArea*items.slice(0,i+1).reduce((v,x)=>v+x.share,0)/items.reduce((v,x)=>v+x.share,0),next=i===items.length-1?fMaxX:xCutForArea(footprintPoints,fMinX,fMaxX,target);zone(box(x0,next,fMinY-1,fMaxY+1),z.name,(z.name.toLowerCase().includes('core')||z.name.toLowerCase().includes('service'))?'CORE':'ZONE');x0=next;});};
  const yBands=(items)=>{let y0=fMinY;items.forEach((z,i)=>{const target=footArea*items.slice(0,i+1).reduce((v,x)=>v+x.share,0)/items.reduce((v,x)=>v+x.share,0),next=i===items.length-1?fMaxY:yCutForArea(footprintPoints,fMinY,fMaxY,target);zone(box(fMinX-1,fMaxX+1,y0,next),z.name,(z.name.toLowerCase().includes('core')||z.name.toLowerCase().includes('service'))?'CORE':'ZONE');y0=next;});};
  const centralCore=()=>{const pts=box(cx-fw*.105,cx+fw*.105,cy-fh*.14,cy+fh*.14);if(pts.length>=3)corePolygons.push({points:pts,label:'CENTRAL SERVICE CORE',area:polygonArea(pts),centroid:polygonCentroid(pts)});};
  const addSpine=(axis='y',width=.12)=>{if(axis==='y'){const pts=box(cx-fw*width/2,cx+fw*width/2,fMinY,fMaxY);if(pts.length>=3)greenPolygons.push({points:pts,label:'BIOPHILIC / DAYLIGHT SPINE',area:polygonArea(pts),centroid:polygonCentroid(pts)});}else{const pts=box(fMinX,fMaxX,cy-fh*width/2,cy+fh*width/2);if(pts.length>=3)greenPolygons.push({points:pts,label:'BIOPHILIC / DAYLIGHT SPINE',area:polygonArea(pts),centroid:polygonCentroid(pts)});}};
  const addGrid=(nx=3,ny=3)=>{for(let i=1;i<nx;i++){const ln=lineAcrossPolygon(footprintPoints,0,fMinX+fw*i/nx);if(ln)gridLines.push(ln);}for(let j=1;j<ny;j++){const ln=lineAcrossPolygon(footprintPoints,1,fMinY+fh*j/ny);if(ln)gridLines.push(ln);}};
  if(style==='shape-safe-x-bands'){xBands([raw[0],raw[2],raw[1]]);}
  else if(style==='shape-safe-y-bands'){yBands([raw[0],raw[2],raw[1]]);}
  else if(style==='linear'){
   yBands(raw);
  }else if(style==='central-core'){
   xBands([raw[0],raw[2],raw[1]]);
  }else if(style==='double-loaded'){
   zone(box(fMinX,fMaxX,fMinY,fMinY+fh*.43),raw[0].name+' · SOUTH WING');
   zone(box(fMinX,fMaxX,fMinY+fh*.57,fMaxY),raw[1].name+' · NORTH WING');
   const cp=box(fMinX,fMaxX,cy-fh*.07,cy+fh*.07);if(cp.length>=3)corridorPolygons.push({points:cp,label:'DOUBLE-LOADED CENTRAL CORRIDOR',area:polygonArea(cp),centroid:polygonCentroid(cp)});
   centralCore();const left=lineAcrossPolygon(footprintPoints,1,cy);if(left)corridors.push(left);
  }else if(style==='single-loaded'){
   yBands([{...raw[0],share:raw[0].share},{...raw[1],share:raw[1].share+raw[2].share}]);
   const cp=box(fMinX,fMaxX,fMinY,fMinY+fh*.13);if(cp.length>=3)corridorPolygons.push({points:cp,label:'SINGLE-LOADED ACCESS CORRIDOR',area:polygonArea(cp),centroid:polygonCentroid(cp)});
   const line=lineAcrossPolygon(footprintPoints,1,fMinY+fh*.13);if(line)corridors.push(line);
  }else if(['courtyard','atrium'].includes(style)){
   xBands([raw[0],raw[2],raw[1]]);const v=scalePolygon(footprintPoints,style==='atrium'?.23:.37);if(v.length>=3)voids.push({points:v,label:style==='atrium'?'CENTRAL ATRIUM VOID':'OPEN-TO-SKY COURTYARD',area:polygonArea(v),centroid:polygonCentroid(v),kind:style});
   const c=polygonCentroid(v);for(const pt of [footprintPoints[0],footprintPoints[Math.floor(footprintPoints.length/4)],footprintPoints[Math.floor(footprintPoints.length/2)],footprintPoints[Math.floor(footprintPoints.length*3/4)]])if(planSegmentInside(c,pt,footprintPoints))corridors.push([c,pt]);
  }else if(style==='u-courtyard'){
   xBands([raw[0],raw[2],raw[1]]);const v=box(cx-fw*.31,cx+fw*.31,cy-fh*.30,cy+fh*.30);if(v.length>=3)voids.push({points:v,label:'U-SHAPED COURT',area:polygonArea(v),centroid:polygonCentroid(v),kind:'u-courtyard'});const op=box(cx-fw*.12,cx+fw*.12,fMinY,cy-fh*.29);if(op.length>=3)voidOpenings.push({points:op,label:'COURT OPENING',area:polygonArea(op),centroid:polygonCentroid(op)});const ln=lineAcrossPolygon(footprintPoints,1,cy-fh*.29);if(ln)corridors.push(ln);
  }else if(style==='l-courtyard'){
   zone(box(fMinX,fMinX+fw*.57,fMinY,fMaxY),raw[0].name+' · PRIMARY WING');zone(box(fMinX+fw*.57,fMaxX,fMinY,fMinY+fh*.58),raw[1].name+' · SECONDARY WING');const v=box(fMinX+fw*.57,fMaxX,fMinY+fh*.58,fMaxY);if(v.length>=3)voids.push({points:v,label:'L-SHAPED OPEN COURT',area:polygonArea(v),centroid:polygonCentroid(v),kind:'l-courtyard'});const ln=lineAcrossPolygon(footprintPoints,0,fMinX+fw*.57);if(ln)corridors.push(ln);
  }else if(style==='radial'){
   xBands([raw[0],raw[1],raw[2]]);const pts=scalePolygon(footprintPoints,.23);if(pts.length>=3){corePolygons.push({points:pts,label:'CENTRAL HUB / CORE',area:polygonArea(pts),centroid:polygonCentroid(pts)});const c=polygonCentroid(pts);footprintPoints.forEach(pt=>{if(planSegmentInside(c,pt,footprintPoints))corridors.push([c,pt]);});}
  }else if(style==='split-wing'){
   zone(box(fMinX,cx-fw*.09,fMinY,fMaxY),raw[0].name+' · WEST WING');zone(box(cx+fw*.09,fMaxX,fMinY,fMaxY),raw[1].name+' · EAST WING');const cp=box(cx-fw*.09,cx+fw*.09,fMinY,fMaxY);if(cp.length>=3)corridorPolygons.push({points:cp,label:'CENTRAL CIRCULATION / CORE SPINE',area:polygonArea(cp),centroid:polygonCentroid(cp)});centralCore();
  }else if(style==='cluster'||style==='campus-pavilion'){
   const inset=style==='campus-pavilion'?.09:.06,areas=[[fMinX+fw*inset,cx-fw*.06,fMinY+fh*inset,cy-fh*.06],[cx+fw*.06,fMaxX-fw*inset,fMinY+fh*inset,cy-fh*.06],[fMinX+fw*inset,cx-fw*.06,cy+fh*.06,fMaxY-fh*inset],[cx+fw*.06,fMaxX-fw*inset,cy+fh*.06,fMaxY-fh*inset]];
   areas.forEach((a,i)=>{const pts=box(a[0],a[1],a[2],a[3]);if(pts.length>=3){const label=style==='campus-pavilion'?'PAVILION '+(i+1):'CLUSTER '+(i+1)+' · '+raw[i%raw.length].name;zone(pts,label,'PAVILION');pavilions.push({points:pts,label,area:polygonArea(pts),centroid:polygonCentroid(pts)});}});
   const hLine=lineAcrossPolygon(footprintPoints,1,cy),vLine=lineAcrossPolygon(footprintPoints,0,cx);if(hLine)corridors.push(hLine);if(vLine)corridors.push(vLine);centralCore();
  }else if(style==='modular-grid'){
   const nx=3,ny=3;for(let ix=0;ix<nx;ix++)for(let iy=0;iy<ny;iy++){const pts=box(fMinX+fw*ix/nx,fMinX+fw*(ix+1)/nx,fMinY+fh*iy/ny,fMinY+fh*(iy+1)/ny);if(pts.length>=3)zone(pts,'FLEXIBLE MODULAR BAY '+(iy*nx+ix+1),'BAY');}addGrid(nx,ny);centralCore();
  }else if(style==='podium-tower'){
   xBands([raw[0],raw[1],raw[2]]);const pts=scalePolygon(footprintPoints,.34);if(pts.length>=3){corePolygons.push({points:pts,label:'TOWER / CORE ZONE',area:polygonArea(pts),centroid:polygonCentroid(pts)});const c=polygonCentroid(pts);footprintPoints.forEach(pt=>{if(planSegmentInside(c,pt,footprintPoints))corridors.push([c,pt]);});}
  }else if(style==='biophilic-spine'){
   zone(box(fMinX,cx-fw*.08,fMinY,fMaxY),raw[0].name+' · DAYLIGHT WING');zone(box(cx+fw*.08,fMaxX,fMinY,fMaxY),raw[1].name+' · DAYLIGHT WING');addSpine('y',.16);const ln=lineAcrossPolygon(footprintPoints,0,cx);if(ln)corridors.push(ln);
  }else{
   xBands([raw[0],raw[2],raw[1]]);
  }
  if(!zones.length){xBands([raw[0],raw[2],raw[1]]);}
  const w=fMaxX-fMinX,h=fMaxY-fMinY,layoutWarnings=['Zones and circulation are schematic planning geometry, not room-by-room architecture or measured net usable areas.','The current building programme still consists of broad functional zones; no detailed room schedule, room-by-room dimensions or occupancy allocation is generated.','The same representative floor arrangement is repeated on every storey; basement, podium transition, tower floors, mezzanine, refuge floor and roof plan variations are not generated.','No door swings, window set-out, stair dimensions, lift sizing, accessible route, occupant load, travel distance or fire egress compliance is calculated.','No structural grid, member sizing, reinforcement, MEP routing or construction tolerance is inferred from these arrangement patterns.','The 3D massing remains a solid footprint extrusion; court / atrium overlays are not cut through the 3D massing volume.','All plot and footprint coordinates retain the source model status: auto-assumed or user-entered and not independently survey-verified.'];
  if(['courtyard','atrium'].includes(style)&&!voids.length)layoutWarnings.push('Courtyard / atrium inset outline was omitted because a fully contained single-contour inset could not be validated for this footprint.');
  if(style==='radial'&&!corePolygons.length||style==='podium-tower'&&!corePolygons.length)layoutWarnings.push('Central core / tower inset outline was omitted because a fully contained single-contour inset could not be validated for this footprint.');
  if(style==='shape-safe-x-bands'||style==='shape-safe-y-bands')layoutWarnings.push('This concave footprint uses shape-safe one-axis zoning to avoid disconnected polygon clipping. The selected arrangement is shown as a simplified band layout; manually develop and review room, core, egress and circulation geometry.');
  if(['u-courtyard','l-courtyard'].includes(style)&&!['rectangle','square'].includes(r.shape))layoutWarnings.push('The selected open-court pattern is clipped to the current polygonal footprint; review the opening and usable court geometry manually.');
  return {minX,maxX,minY,maxY,plotW,plotH,sitePoints,siteBoundaryPoints,footprintPoints,footprintGeometry:{method:footprintBuild.method,coverageTarget:footprintBuild.coverageTarget,coverageActual:footprintBuild.coverageActual,areaM2:footprintBuild.footprintArea,targetAreaM2:footprintBuild.targetFootprintArea,insetDistanceM:footprintBuild.insetDistanceM,areaRelativeError:footprintBuild.areaRelativeError},fMinX,fMaxX,fMinY,fMaxY,x:fMinX,y:fMinY,w,h,zones,corridors,corridorPolygons,voids,voidOpenings,corePolygons,greenPolygons,gridLines,pavilions,profile:p,requestedStyle,style,layoutLabel:requestedStyle==='auto'?'AUTO · '+meta.label:meta.label,layoutDescription:meta.description,layoutWarnings,plotGeometrySpecified:r.plotGeometrySpecified!==false};
 }
 /* v142: one authoritative geometry snapshot feeds plan, massing, live views and CAD. */
 function getUnifiedProjectModel(r=latest,designOverride=null){
  const schemaVersion='terravex.unified-parametric-building-model.v157';
  if(!r||!Array.isArray(r.sitePoints)||r.sitePoints.length<3)return {schemaVersion,legacySchemaVersion:'terravex.unified-engineering-model.v142',valid:false,errors:['No calculated Section 01 model or site polygon is available.'],warnings:[]};
  const active=designOverride||activeCatalogDesign?.()||null;
  const activeComponents=active?.components?.length?active.components:(active?[active]:[]);
  const componentManifest=activeComponents.map(x=>({id:String(x?.id||''),name:String(x?.name||''),group:String(x?.group||''),category:String(x?.category||''),generatorFamily:String(x?.generatorFamily||''),sourceStatus:String(x?.sourceStatus||''),sourcePage:x?.pdfPage??null}));
  const designKey=JSON.stringify({id:active?.id||'',name:active?.name||'',group:active?.group||'',category:active?.category||'',generatorFamily:active?.generatorFamily||'',sourceStatus:active?.sourceStatus||'',components:componentManifest});
  const cacheKey=JSON.stringify({projectTitle:r.projectTitle||'',buildingUse:r.buildingUse||'',shape:r.shape||'',modelGeometry:r.modelGeometry||'',floors:r.floors,dimA:r.dimA,dimB:r.dimB,coverage:r.coverage,floorHeight:r.floorHeight,height:r.height,plotArea:r.plotArea,footprint:r.footprint,gfa:r.gfa,far:r.far,perimeter:r.perimeter,coverageLimit:r.coverageLimit,heightLimit:r.heightLimit,layoutStyle:r.layoutStyle||'',profile:r.profile||null,source:String(r.autoAssumptions?.source||'AUTO-ASSUMED'),plotGeometrySpecified:r.plotGeometrySpecified!==false,sitePoints:r.sitePoints,designKey});
  if(unifiedModelCacheResult===r&&unifiedModelCacheKey===cacheKey&&unifiedModelCacheModel)return unifiedModelCacheModel;
  const L=getPlanLayout(r),site=L.siteBoundaryPoints,foot=L.footprintPoints;
  const finitePoly=pts=>Array.isArray(pts)&&pts.length>=3&&pts.every(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1])));
  const area=pts=>{let sum=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];sum+=a[0]*b[1]-b[0]*a[1];}return Math.abs(sum/2);};
  const perimeter=pts=>pts.reduce((sum,a,i)=>sum+Math.hypot(pts[(i+1)%pts.length][0]-a[0],pts[(i+1)%pts.length][1]-a[1]),0);
  const bounds=pts=>({minX:Math.min(...pts.map(p=>p[0])),maxX:Math.max(...pts.map(p=>p[0])),minY:Math.min(...pts.map(p=>p[1])),maxY:Math.max(...pts.map(p=>p[1]))});
  const errors=[],warnings=[],checks={};
  const floors=Math.max(1,Math.min(100,Math.round(Number(r.floors)||1))),floorHeight=Number(r.floorHeight),totalHeight=Number(r.height),siteFinite=finitePoly(site),footFinite=finitePoly(foot),siteArea=siteFinite?area(site):0,footArea=footFinite?area(foot):0,sitePerimeter=siteFinite?perimeter(site):0,footPerimeter=footFinite?perimeter(foot):0;
  if(!siteFinite)errors.push('Site boundary coordinates are missing, non-finite or contain fewer than three vertices.');
  if(!footFinite)errors.push('Building footprint coordinates are missing, non-finite or contain fewer than three vertices.');
  if(siteFinite&&sitePerimeter<=1e-8)errors.push('Site boundary perimeter is zero or invalid.');
  if(footFinite&&footPerimeter<=1e-8)errors.push('Building footprint perimeter is zero or invalid.');
  if(!(siteArea>0)&&r.plotGeometrySpecified!==false)errors.push('Site boundary area is zero or invalid.');
  if(!(footArea>0))errors.push('Building footprint area is zero or invalid.');
  if(!Number.isFinite(floorHeight)||floorHeight<=0||!Number.isFinite(totalHeight)||totalHeight<=0)errors.push('Floor-to-floor height or total building height is invalid.');
  const expectedHeight=floors*floorHeight,heightDeltaM=Number.isFinite(totalHeight)?Math.abs(totalHeight-expectedHeight):Infinity;
  if(heightDeltaM>Math.max(.001,expectedHeight*.0001))errors.push('Vertical dimension mismatch: total height does not equal storeys × floor-to-floor height.');
  const source=String(r.autoAssumptions?.source||'AUTO-ASSUMED'),sourceBasis=r.plotGeometrySpecified===false?'NO-GEOMETRY-PROXY':source.startsWith('USER-ENTERED')?'USER-ENTERED':'AUTO-ASSUMED';
  const siteBounds=siteFinite?bounds(site):null,footBounds=footFinite?bounds(foot):null;
  const siteWidth=siteBounds?siteBounds.maxX-siteBounds.minX:null,siteDepth=siteBounds?siteBounds.maxY-siteBounds.minY:null,footWidth=footBounds?footBounds.maxX-footBounds.minX:null,footDepth=footBounds?footBounds.maxY-footBounds.minY:null;
  const near=(a,b,tol)=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<=tol;
  // Screen every footprint edge, not only its vertices or total area: a smaller polygon can still cross a concave site notch.
  function pointInOrOn(pt,poly){
    let inside=false;const eps=1e-8;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[j],b=poly[i],dx=b[0]-a[0],dy=b[1]-a[1],cross=(pt[0]-a[0])*dy-(pt[1]-a[1])*dx,dot=(pt[0]-a[0])*dx+(pt[1]-a[1])*dy,len2=dx*dx+dy*dy;
      if(Math.abs(cross)<=eps*Math.max(1,Math.sqrt(len2))&&dot>=-eps&&dot<=len2+eps)return true;
      if(((a[1]>pt[1])!==(b[1]>pt[1]))&&(pt[0]<(b[0]-a[0])*(pt[1]-a[1])/((b[1]-a[1])||1e-30)+a[0]))inside=!inside;
    }
    return inside;
  }
  function segmentInPolygon(a,b,poly){
    const dx=b[0]-a[0],dy=b[1]-a[1],rr=dx*dx+dy*dy;if(!pointInOrOn(a,poly)||!pointInOrOn(b,poly))return false;if(rr<1e-16)return true;
    const ts=[0,1],eps=1e-9;
    for(let i=0;i<poly.length;i++){
      const c=poly[i],d=poly[(i+1)%poly.length],ex=d[0]-c[0],ey=d[1]-c[1],qx=c[0]-a[0],qy=c[1]-a[1],den=dx*ey-dy*ex;
      if(Math.abs(den)<eps){if(Math.abs(qx*dy-qy*dx)<eps){const t0=(qx*dx+qy*dy)/rr,t1=((d[0]-a[0])*dx+(d[1]-a[1])*dy)/rr;if(t0>eps&&t0<1-eps)ts.push(t0);if(t1>eps&&t1<1-eps)ts.push(t1);}continue;}
      const t=(qx*ey-qy*ex)/den,u=(qx*dy-qy*dx)/den;if(t>eps&&t<1-eps&&u>=-eps&&u<=1+eps)ts.push(t);
    }
    ts.sort((x,y)=>x-y);for(let i=0;i<ts.length-1;i++){if(ts[i+1]-ts[i]<eps)continue;const t=(ts[i]+ts[i+1])/2;if(!pointInOrOn([a[0]+dx*t,a[1]+dy*t],poly))return false;}return true;
  }
  let footprintInsideSite=null;
  if(siteFinite&&footFinite&&r.plotGeometrySpecified!==false){footprintInsideSite=foot.every((p,i)=>pointInOrOn(p,site)&&segmentInPolygon(p,foot[(i+1)%foot.length],site));if(!footprintInsideSite)errors.push('Building footprint boundary is not fully contained within the selected site polygon.');}
  // Use the same validated tessellator as the live 3D footprint engine where available.
  const tess=window.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130;
  let siteTopology='NOT CHECKED',footprintTopology='NOT CHECKED';
  if(tess&&typeof tess.triangulate==='function'&&siteFinite&&footFinite){
    const st=tess.triangulate(site),ft=tess.triangulate(foot);siteTopology=st?.ok?'PASS · '+(st.triangles?.length||0)+' TRIANGLES':'FAILED · '+String(st?.reason||'site tessellation rejected');footprintTopology=ft?.ok?'PASS · '+(ft.triangles?.length||0)+' TRIANGLES':'FAILED · '+String(ft?.reason||'footprint tessellation rejected');
    if(!st?.ok)errors.push('Site polygon topology failed the shared tessellator: '+String(st?.reason||'unknown reason'));
    if(!ft?.ok)errors.push('Footprint polygon topology failed the shared tessellator: '+String(ft?.reason||'unknown reason'));
  }else warnings.push('Shared polygon tessellator was unavailable during canonical-model audit; polygon self-intersection status is not independently checked.');
  if(footArea>0&&siteArea>0&&footArea>siteArea+Math.max(.02,siteArea*.002)&&r.plotGeometrySpecified!==false)errors.push('Calculated building footprint exceeds the selected site boundary area.');
  if(r.plotGeometrySpecified!==false){
    if(Number.isFinite(Number(r.plotArea))&&Math.abs(siteArea-Number(r.plotArea))>Math.max(.05,Number(r.plotArea)*.02))warnings.push('Site polygon area and Section 01 reported plot area differ by more than 2%; verify the input shape, units and coordinate generation.');
    if(Number.isFinite(Number(r.footprint))&&Math.abs(footArea-Number(r.footprint))>Math.max(.05,Number(r.footprint)*.01))warnings.push('Generated footprint polygon area and Section 01 target footprint differ by more than 1%; inspect coverage inset and model inputs.');
    if(Number.isFinite(Number(r.gfa))&&Math.abs(Number(r.gfa)-footArea*floors)>Math.max(.1,Math.abs(Number(r.gfa))*.01))warnings.push('Reported GFA differs from repeated geometric footprint × storeys by more than 1%; review floor-specific deductions and area basis.');
  }else warnings.push('Plot / footprint geometry is NONE; all internal polygon coordinates are visualization proxies, not measured site or building dimensions.');
  const layoutEdges=foot.map((a,i)=>{const b=foot[(i+1)%foot.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);return {index:i+1,startM:[Number(a[0]),Number(a[1])],endM:[Number(b[0]),Number(b[1])],lengthM:Number(length.toFixed(6)),angleFromXAxisDeg:Number((Math.atan2(dy,dx)*180/Math.PI).toFixed(4))};});
  const levels=Array.from({length:floors+1},(_,i)=>({index:i,label:i===0?'GROUND / DATUM':'LEVEL '+i,elevationM:Number((i*floorHeight).toFixed(6)),nextLevelElevationM:i<floors?Number(((i+1)*floorHeight).toFixed(6)):null,storeyHeightM:i<floors?floorHeight:null,typicalFloorPlateAreaM2:r.plotGeometrySpecified===false?null:Number(footArea.toFixed(6)),areaBasis:r.plotGeometrySpecified===false?'NOT ASSESSED · VISUAL PROXY ONLY':'REPEATED TYPICAL FOOTPRINT · GROSS GEOMETRIC PROXY'}));
  const project={title:r.projectTitle||'TERRAVEX CONCEPT',buildingUse:r.buildingUse,shape:r.shape,storeys:floors,floorHeightM:floorHeight,totalHeightM:totalHeight,coveragePercent:r.coverage,plotAreaM2:r.plotGeometrySpecified===false?null:Number(r.plotArea),footprintAreaM2:r.plotGeometrySpecified===false?null:footArea,grossFloorAreaM2:r.plotGeometrySpecified===false?null:Number(r.gfa),dimensionSource:sourceBasis,areaMethod:'TYPICAL FOOTPRINT × STOREYS · DEDUCTIONS / FLOOR-SPECIFIC VARIATION NOT APPLIED'};
  const dimensions={unit:'m',site:r.plotGeometrySpecified===false?null:{axisAlignedBounds:{widthX_M:siteWidth,depthY_M:siteDepth},geometricAreaM2:Number(siteArea.toFixed(6)),perimeterM:Number(sitePerimeter.toFixed(6))},footprint:r.plotGeometrySpecified===false?null:{axisAlignedBounds:{widthX_M:footWidth,depthY_M:footDepth},geometricAreaM2:Number(footArea.toFixed(6)),perimeterM:Number(footPerimeter.toFixed(6)),edgeSchedule:layoutEdges},vertical:{storeys:floors,floorToFloorM:floorHeight,totalHeightM:totalHeight,calculatedStoreyStackM:Number(expectedHeight.toFixed(6)),heightDifferenceM:Number(heightDeltaM.toFixed(6))},areaBasis:{grossFloorAreaM2:r.plotGeometrySpecified===false?null:Number(r.gfa),repeatedFootprintTimesStoreysM2:r.plotGeometrySpecified===false?null:Number((footArea*floors).toFixed(6)),deductionsApplied:false}};
  const layoutFingerprint={style:L.style,requestedStyle:L.requestedStyle,footprint:foot,zones:(L.zones||[]).map(z=>({label:z.label,role:z.role,points:z.points})),corridors:L.corridors||[],corridorPolygons:(L.corridorPolygons||[]).map(z=>({label:z.label,points:z.points})),voids:(L.voids||[]).map(z=>({label:z.label,points:z.points})),voidOpenings:(L.voidOpenings||[]).map(z=>({label:z.label,points:z.points})),corePolygons:(L.corePolygons||[]).map(z=>({label:z.label,points:z.points})),greenPolygons:(L.greenPolygons||[]).map(z=>({label:z.label,points:z.points})),gridLines:L.gridLines||[],pavilions:(L.pavilions||[]).map(z=>({label:z.label,points:z.points}))};
  const identity={project:{title:project.title,buildingUse:project.buildingUse,shape:project.shape,storeys:floors,floorHeightM:floorHeight,totalHeightM:totalHeight},sourceBasis,geometry:{site,foot},dimensions,layout:layoutFingerprint,concept:{id:active?.id||null,name:active?.name||null,components:componentManifest}};
  const raw=JSON.stringify(identity);let hash=2166136261;for(let i=0;i<raw.length;i++){hash^=raw.charCodeAt(i);hash=Math.imul(hash,16777619);}const revision='TVX157-'+(hash>>>0).toString(16).padStart(8,'0');
  const extents=siteFinite&&footFinite?{minX:Math.min(...site.map(p=>p[0]),...foot.map(p=>p[0])),maxX:Math.max(...site.map(p=>p[0]),...foot.map(p=>p[0])),minY:Math.min(...site.map(p=>p[1]),...foot.map(p=>p[1])),maxY:Math.max(...site.map(p=>p[1]),...foot.map(p=>p[1])),minZ:0,maxZ:totalHeight}:null;
  checks.sitePolygon=siteFinite&&siteArea>0&&siteTopology.indexOf('PASS')===0?'PASS':'REVIEW';
  checks.footprintPolygon=footFinite&&footArea>0&&footprintTopology.indexOf('PASS')===0?'PASS':'REVIEW';
  checks.footprintInsideSite=r.plotGeometrySpecified===false?'NOT APPLICABLE · NO SITE GEOMETRY':footprintInsideSite?'PASS':'FAILED';
  checks.verticalStack=heightDeltaM<=Math.max(.001,expectedHeight*.0001)?'PASS':'FAILED';
  checks.areaConsistency=warnings.some(x=>/area|GFA/i.test(x))?'REVIEW':'PASS';
  const model={schemaVersion,legacySchemaVersion:'terravex.unified-engineering-model.v142',revision,fingerprintAlgorithm:'FNV-1a-32 over deterministic Section 01 geometry, layout and selected-component identity; non-cryptographic',valid:errors.length===0,errors,warnings,sourceBasis,project,geometry:{unit:'m',siteBoundary:site.map(p=>[Number(p[0]),Number(p[1])]),buildingFootprint:foot.map(p=>[Number(p[0]),Number(p[1])]),siteAreaM2:r.plotGeometrySpecified===false?null:siteArea,footprintAreaM2:r.plotGeometrySpecified===false?null:footArea,footprintGeometry:L.footprintGeometry||null,footprintEdges:layoutEdges,extents},dimensions,levels,layout:L,concept:{id:active?.id||null,name:active?.name||null,componentIds:componentManifest.map(x=>x.id).filter(Boolean),components:componentManifest}};
  model.validation={ok:model.valid,status:model.valid?(warnings.length?'PASS WITH WARNINGS':'PASS'):'BLOCKED',errorCount:errors.length,warningCount:warnings.length,checks,sourceBasis,footprintInsideSiteScreen:checks.footprintInsideSite,sitePolygonTopology:siteTopology,footprintPolygonTopology:footprintTopology,notes:['The Section 01 canonical model object is the shared source for the existing 2D plan, live 3D monitor, SVG, DXF and report builders.','Local XY coordinates and Z elevations use metres.','Plot and footprint coordinates are user-entered or typology-assumed; they are not survey-certified.','Floor plates are repeated typical-footprint proxies; room-area deductions and level-specific variations are not implied.','No architectural room-fit, structural member design, FEM, MEP routing or code-compliance determination is implied.']};
  model.outputContract={authoritativeSource:'SECTION 01 CANONICAL PARAMETRIC MODEL + ACTIVE 01B DESIGN COMPOSITION',coordinateSystem:'LOCAL PROJECT XY / ELEVATION Z · METRES',sharedConsumers:['02D FLOOR PLAN PREVIEW','03 LIVE 3D CONCEPT MASSING','2D DXF','3D DXF','SVG','JSON / HTML REPORT','ENGINEERING OUTPUT PACK'],constructionStatus:'CONCEPT ONLY · PROFESSIONAL REVIEW REQUIRED'};
  unifiedModelCacheResult=r;unifiedModelCacheKey=cacheKey;unifiedModelCacheModel=model;
  return model;
 }
 function getUnifiedModelStatus(r=latest){const m=getUnifiedProjectModel(r);return {schemaVersion:m.schemaVersion,revision:m.revision||null,valid:!!m.valid,status:m.validation?.status||'BLOCKED',errors:m.errors||[],warnings:m.warnings||[],sourceBasis:m.sourceBasis||'UNAVAILABLE',storeys:m.project?.storeys??null,footprintAreaM2:m.project?.footprintAreaM2??null,totalHeightM:m.project?.totalHeightM??null,checks:m.validation?.checks||null,dimensions:m.dimensions||null};}
 function getUnifiedOutputConsistencyAudit(r=latest,model=null){
  const m=model||getUnifiedProjectModel(r),view=window.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.()||null;
  const live3dStatus=!view?'NOT READY':view.unifiedModelRevision===m.revision&&view.unifiedModelGeometryLink?.status==='PASS'?'PASS':view.unifiedModelRevision?'REVISION / GEOMETRY MISMATCH':'CANONICAL MODEL NOT LINKED';
  const lastPlan=window.TERRAVEX_CANONICAL_OUTPUT_STATE?.floorPlanPreviewRevision||null,planStatus=lastPlan===m.revision?'PASS':lastPlan?'REVISION MISMATCH':'NOT RENDERED',lastMassing=window.TERRAVEX_CANONICAL_OUTPUT_STATE?.massingCanvasRevision||null,massingStatus=lastMassing===m.revision?'PASS':lastMassing?'REVISION MISMATCH':'NOT RENDERED';
  return {schemaVersion:'terravex.output-consistency-audit.v157',modelRevision:m.revision||null,modelSchemaVersion:m.schemaVersion,valid:!!m.valid,status:!m.valid?'BLOCKED':live3dStatus==='PASS'&&planStatus==='PASS'?'PASS':'PASS WITH OUTPUT REVIEW',consumers:{floorPlanPreview:{status:planStatus,modelRevision:lastPlan,source:'SAME CACHED CANONICAL MODEL OBJECT'},massingPreview:{status:massingStatus,modelRevision:lastMassing,source:'SAME CACHED CANONICAL MODEL OBJECT'},live3d:{status:live3dStatus,modelRevision:view?.unifiedModelRevision||null,rendererRevision:view?.modelRevision||null,geometryLink:view?.unifiedModelGeometryLink||null},svg:{status:'ON-DEMAND',source:'SAME CANONICAL MODEL FACTORY'},twoDDxf:{status:'ON-DEMAND',source:'SAME CANONICAL MODEL FACTORY'},threeDDxf:{status:'ON-DEMAND',source:'SAME CANONICAL MODEL FACTORY'},jsonHtmlReport:{status:'ON-DEMAND',source:'EMBEDS CANONICAL MODEL REVISION'}},sourceBasis:m.sourceBasis||'UNAVAILABLE',validation:m.validation||null,limitations:['DXF R12 line/text annotation geometry is not native BIM / IFC.','The 3D massing remains conceptual; catalogue components with name-only source records do not gain undocumented source dimensions.','The same canonical footprint/layout is shared, but discipline-specific solvers remain independent and are not implied to be run.']};
 }

 function floorPlanArrangementSummary(r,L=getPlanLayout(r)){
  const sumArea=items=>(items||[]).reduce((v,x)=>v+(Number(x.area)||0),0),lineLength=lines=>(lines||[]).reduce((v,x)=>v+Math.hypot(x[1][0]-x[0][0],x[1][1]-x[0][1]),0);
  return {requestedPattern:L.requestedStyle,effectivePattern:L.style,label:L.layoutLabel,description:L.layoutDescription,geometryStatus:r.plotGeometrySpecified===false?'NONE SELECTED · INTERNAL NEUTRAL PROXY ONLY':String(r.autoAssumptions?.source||'AUTO-ASSUMED').startsWith('USER-ENTERED')?'USER-ENTERED · NOT SURVEY VERIFIED':'AUTO-ASSUMED · NOT SURVEY VERIFIED',zoneCount:L.zones.length,zones:L.zones.map((z,i)=>({id:'Z'+String(i+1).padStart(2,'0'),label:z.label,schematicGrossAreaM2:r.plotGeometrySpecified===false?null:Number(z.area.toFixed(3)),role:z.role})),areaBasis:r.plotGeometrySpecified===false?'NOT ASSESSED · internal neutral visual proxy only':'SCHEMATIC GROSS GEOMETRY · NOT NET USABLE AREA',corridorLineCount:L.corridors.length,corridorCenterlineTotalM:r.plotGeometrySpecified===false?null:Number(lineLength(L.corridors).toFixed(3)),corridorPolygonAreaM2:r.plotGeometrySpecified===false?null:Number(sumArea(L.corridorPolygons).toFixed(3)),voidAreaM2:r.plotGeometrySpecified===false?null:Number(sumArea(L.voids).toFixed(3)),voidOpeningAreaM2:r.plotGeometrySpecified===false?null:Number(sumArea(L.voidOpenings).toFixed(3)),coreAreaM2:r.plotGeometrySpecified===false?null:Number(sumArea(L.corePolygons).toFixed(3)),biophilicSpineAreaM2:r.plotGeometrySpecified===false?null:Number(sumArea(L.greenPolygons).toFixed(3)),gridLineCount:L.gridLines.length,pavilionCount:L.pavilions.length,unit:'m and m²',warnings:L.layoutWarnings,classification:'SCHEMATIC PLANNING GEOMETRY · NOT A ROOM-BY-ROOM OR CONSTRUCTION DRAWING'};
 }
 function polygonPerimeter2D(points){let total=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];total+=Math.hypot(b[0]-a[0],b[1]-a[1]);}return total;}
 function catalogMeasurementSchedule(rec,model=null){
  const r=model||window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.()||null;
  if(Array.isArray(rec?.components)&&rec.components.length){const canonical=getUnifiedProjectModel(r,rec);if(!canonical.valid)return {available:false,sourceBasis:'CANONICAL PARAMETRIC MODEL INVALID · COMPOSED SCHEDULE BLOCKED',sourceDetail:(canonical.errors||[]).join(' '),errors:canonical.errors||[],projectRows:[],designRows:[],levels:[],components:[]};const parts=rec.components.map(c=>catalogMeasurementSchedule(c,r));if(parts.some(x=>!x.available))return {available:false,sourceBasis:'One or more component dimension schedules are unavailable.',projectRows:parts.find(x=>x.available)?.projectRows||[],designRows:[],levels:parts.find(x=>x.available)?.levels||[],components:parts,canonicalModelRevision:canonical.revision};const first=parts[0];return {available:true,plotGeometrySpecified:first.plotGeometrySpecified!==false,sourceBasis:first.plotGeometrySpecified===false?'COMPOSED CONCEPT · NO PLOT / FOOTPRINT GEOMETRY SELECTED':'COMPOSED FROM THE CANONICAL SECTION 01 PARAMETRIC MODEL',sourceDetail:parts.length+' selected catalogue components; all project dimensions use the same canonical Section 01 footprint / level model. Each component retains its own generator basis and status.',projectRows:first.projectRows,designRows:parts.flatMap((p,i)=>p.designRows.map(x=>({...x,item:rec.components[i].name+' · '+x.item}))),levels:first.levels,components:parts,canonicalModelRevision:canonical.revision,canonicalModelSchemaVersion:canonical.schemaVersion,model:r};}
  if(!r||!Array.isArray(r.sitePoints)||r.sitePoints.length<3||!Number.isFinite(Number(r.floors))||!Number.isFinite(Number(r.floorHeight)))return {available:false,sourceBasis:'No successful Section 01 engineering calculation is available.',projectRows:[],designRows:[],levels:[],model:null};
  const unified=getUnifiedProjectModel(r,rec);if(!unified.valid)return {available:false,sourceBasis:'CANONICAL PARAMETRIC MODEL INVALID · DIMENSION SCHEDULE BLOCKED',sourceDetail:(unified.errors||[]).join(' '),errors:unified.errors||[],projectRows:[],designRows:[],levels:[],model:r};const L=unified.layout,kind=catalogDesignKind(rec),edges=L.footprintPoints.map((a,i)=>({a,b:L.footprintPoints[(i+1)%L.footprintPoints.length],length:Math.hypot(L.footprintPoints[(i+1)%L.footprintPoints.length][0]-a[0],L.footprintPoints[(i+1)%L.footprintPoints.length][1]-a[1])})),plotPerimeter=polygonPerimeter2D(L.sitePoints),footprintPerimeter=polygonPerimeter2D(L.footprintPoints),footprintArea=polygonArea(L.footprintPoints),floors=Math.max(1,Math.round(Number(r.floors))),floorHeight=Number(r.floorHeight),height=Number(r.height),span=Math.max(L.w,L.h,1),source=String(r.autoAssumptions?.source||'SECTION 01 CURRENT MODEL INPUTS'),manual=source.startsWith('USER-ENTERED'),basis=manual?'USER-ENTERED MODEL DIMENSIONS · NOT SURVEY VERIFIED':'TERRAVEX TYPOLOGY / GEOMETRY HEURISTIC · NOT SURVEY VERIFIED',modelStatus=manual?'USER INPUT — INDEPENDENT SURVEY CHECK REQUIRED':'AUTO-ASSUMED — REPLACE WITH SURVEYED PROJECT DATA';
  if(r.plotGeometrySpecified===false){const floors=Math.max(1,Math.round(Number(r.floors))),floorHeight=Number(r.floorHeight),height=Number(r.height),levels=[{level:'GROUND / DATUM',elevationM:0,intervalM:'—'}];for(let f=1;f<=floors;f++)levels.push({level:'LEVEL '+f,elevationM:f*floorHeight,intervalM:floorHeight});return {available:true,plotGeometrySpecified:false,sourceBasis:'NO PLOT / FOOTPRINT GEOMETRY SELECTED · CONCEPT VISUAL PROXY ONLY',sourceDetail:'Internal neutral rectangle keeps schematic concept previews visible. It is not a surveyed parcel, measured footprint, land area or design dimension.',manualInput:false,model:{buildingUse:r.profile?.label||r.buildingUse,geometry:'none',storeys:floors,floorToFloorM:floorHeight,totalHeightM:height,plotAreaM2:null,footprintM2:null,grossFloorAreaM2:null,plotPerimeterM:null,footprintPerimeterM:null},projectRows:[{item:'Plot / footprint geometry',value:'NONE SELECTED',basis:'Section 03 user selection',status:'NOT SPECIFIED'},{item:'Parcel dimensions / land area',value:'NOT AVAILABLE',basis:'No site geometry supplied',status:'NOT ASSESSED'},{item:'Measured building footprint',value:'NOT AVAILABLE',basis:'Internal neutral rectangle is visualization-only',status:'NOT ASSESSED'},{item:'Storeys',value:String(floors),basis:'Section 01 storey input',status:'INPUT'},{item:'Floor-to-floor height',value:(Number.isFinite(floorHeight)?floorHeight.toFixed(3):'NOT AVAILABLE')+' m',basis:'Section 01 current floor-height value',status:'INPUT · VERIFY'},{item:'Total concept height',value:(Number.isFinite(height)?height.toFixed(3):'NOT AVAILABLE')+' m',basis:'Storeys × floor-to-floor height',status:Math.abs(height-floors*floorHeight)<.001?'ARITHMETIC CHECK PASS':'HEIGHT MISMATCH'}],designRows:[{item:'Selected catalogue geometry',value:String(rec?.name||rec?.id||'Concept design'),unit:'visual only',basis:'Concept overlay uses an internal neutral visualization proxy',status:'NOT DIMENSIONED FROM A PLOT'}],levels,modelStatus:'NO PLOT GEOMETRY'};}
  const fFmt=(v,n=3)=>Number.isFinite(Number(v))?FMT(Number(v),n):'NOT AVAILABLE';
  const projectRows=[
   {item:'Plot dimension A / primary extent',value:fFmt(r.dimA)+' m',basis:r.shape==='circle'?'Circle diameter':(['triangle','pentagon','octagon'].includes(r.shape)||isSideFootprintGeometry(r.shape)?'Regular polygon side length':'Section 01 dimension A'),status:modelStatus},
   {item:'Plot dimension B / secondary extent',value:(r.shape==='rectangle'||(isExtendedFootprintGeometry(r.shape)&&!isSideFootprintGeometry(r.shape)))?fFmt(r.dimB)+' m':(r.shape==='square'?'Equal to dimension A':(r.shape==='circle'?'Equal to diameter (bounding extent)':'Not used as an independent input')),basis:'Section 01 plot geometry',status:modelStatus},
   {item:'Plot bounding-box X × Y',value:fFmt(L.plotW)+' × '+fFmt(L.plotH)+' m',basis:'Maximum X/Y extents of the current plot polygon',status:modelStatus},
   {item:'Calculated plot area',value:fFmt(r.plotArea,2)+' m²',basis:'Exact geometry formula from current Section 01 input values',status:modelStatus},
   {item:'Building footprint bounding box',value:fFmt(L.w)+' × '+fFmt(L.h)+' m',basis:'Current Section 01 footprint polygon bounding extents',status:modelStatus},
   {item:'Calculated building footprint area',value:fFmt(footprintArea,2)+' m²',basis:'Polygon area of current footprint coordinates; Section 01 reports '+fFmt(r.footprint,2)+' m²',status:Math.abs(footprintArea-Number(r.footprint))<Math.max(.02,Number(r.footprint)*.00001)?'GEOMETRY MATCH':'CHECK FOOTPRINT / MODEL MISMATCH'},
   {item:'Plot boundary perimeter',value:fFmt(plotPerimeter)+' m',basis:'Sum of current plot polygon edge lengths',status:modelStatus},
   {item:'Building footprint perimeter',value:fFmt(footprintPerimeter)+' m',basis:'Sum of current footprint polygon edge lengths',status:modelStatus},
   {item:'Storeys',value:String(floors),basis:'Section 01 storey input',status:'INPUT'},
   {item:'Floor-to-floor height',value:(Number.isFinite(floorHeight)?floorHeight.toFixed(3):'NOT AVAILABLE')+' m',basis:'Section 01 current floor-height value',status:modelStatus},
   {item:'Total concept height',value:(Number.isFinite(height)?height.toFixed(3):'NOT AVAILABLE')+' m',basis:'Storeys × floor-to-floor height; independently checked in this schedule',status:Math.abs(height-floors*floorHeight)<.001?'ARITHMETIC CHECK PASS':'HEIGHT MISMATCH'},
   {item:'Gross floor area',value:fFmt(r.gfa,2)+' m²',basis:'Current calculated footprint × storeys; no void/core deductions',status:'CONCEPT AREA — NOT NET USABLE AREA'},
   {item:'Site coverage',value:fFmt(r.coverage,2)+' %',basis:'Section 01 coverage input',status:modelStatus},
   {item:'FAR scenario',value:fFmt(r.far,4),basis:'Gross floor area ÷ plot area',status:'PLANNING SCENARIO — AUTHORITY LIMIT NOT VERIFIED'}
  ];
  const features=catalogPlanFeatures(L,rec).features,rows=[],add=(item,value,unit,basisText,status='GENERATOR-DERIVED SCHEMATIC')=>rows.push({item,value:String(value),unit,basis:basisText,status});
  const edgeLens=edges.map(e=>e.length),windowCounts=edgeLens.map(len=>Math.max(2,Math.min(8,Math.floor(len/Math.max(3,span*.07))))),windowWidths=edgeLens.map((len,i)=>Math.min(span*.045,len/windowCounts[i]*.5)),windowCountPerFloor=windowCounts.reduce((a,b)=>a+b,0),openingHeight=Math.min(.9,floorHeight*.32),stairSpan=Math.min(L.w,L.h),stairWidth=Math.max(2,stairSpan*.19),stairDepth=Math.max(2,stairSpan*.14);
  // Universal, design-specific dimensional register. These extents are calculated from the same 2D feature geometry used by the plan/DXF overlay.
  const featurePoints=[];for(const f of features){if(Array.isArray(f.points))featurePoints.push(...f.points);if(Number.isFinite(f.x)&&Number.isFinite(f.y)){if(Number.isFinite(f.w)&&Number.isFinite(f.h)){featurePoints.push([f.x,f.y],[f.x+f.w,f.y+f.h]);}else featurePoints.push([f.x,f.y]);}if(Array.isArray(f.a))featurePoints.push(f.a);if(Array.isArray(f.b))featurePoints.push(f.b);for(const k of ['x1','x2','x3','x4'])if(Number.isFinite(f[k]))featurePoints.push([f[k],f[k==='x1'?'y1':k==='x2'?'y2':k==='x3'?'y3':'y4']]);}
  const designMinX=featurePoints.length?Math.min(...featurePoints.map(p=>p[0])):L.fMinX,designMaxX=featurePoints.length?Math.max(...featurePoints.map(p=>p[0])):L.fMaxX,designMinY=featurePoints.length?Math.min(...featurePoints.map(p=>p[1])):L.fMinY,designMaxY=featurePoints.length?Math.max(...featurePoints.map(p=>p[1])):L.fMaxY;
  add('Applied design overlay bounding extents X × Y',fFmt(designMaxX-designMinX)+' × '+fFmt(designMaxY-designMinY)+' m','m','Bounding extents of current catalog plan feature geometry; this is an envelope, not a net area or structural member size.');
  add('Applied design overlay feature count',String(features.length),'count','Count of current design-family feature objects in the shared plan / DXF geometry generator.');
  add('Repeated building levels',String(floors+1),'levels','Ground datum plus each selected storey elevation, generated from the Section 01 storey count and floor-to-floor height.');
  add('Applied overlay repetition basis',String(floors)+' storeys × '+fFmt(floorHeight,3)+' m','storeys / m','The selected concept is repeated over the current building model only where its generator supports storey repetition.');
  if(['window','facade','building','frame','column','beam','slab','structural'].includes(kind)){
   add('Typical visual opening width',fFmt(Math.min(...windowWidths))+(Math.max(...windowWidths)-Math.min(...windowWidths)>.001?' to '+fFmt(Math.max(...windowWidths)):'')+' m','m','Same edge-by-edge opening-count and width formula used by applied 3D DXF generator; not a supplier window schedule.');
   add('Visual opening height',fFmt(openingHeight)+' m','m','min(0.90 m, 0.32 × floor-to-floor height) in current massing generator; not a code-compliant window specification.');
   add('Visual openings per typical floor',String(windowCountPerFloor),'count','Current DXF generator count summed around each footprint edge.');
   add('Visual openings across all storeys',String(windowCountPerFloor*floors),'count','Openings per floor × storeys; no room-by-room window schedule is implied.');
   add('Approx. opening sill level above each floor',fFmt(.52*floorHeight-openingHeight/2)+' m','m','Derived from current visual opening centre and height; concept-only.');
  }
  const columnCount=features.filter(f=>f.type==='column').length;
  if(['frame','column','beam','slab','foundation','structural'].includes(kind)){
   add('Schematic grid column markers',String(columnCount),'markers','4 × 4 candidate grid; only points inside the current footprint polygon are retained. No column cross-section is specified.');
   add('Nominal grid spacing X / Y',fFmt(L.w/5)+' / '+fFmt(L.h/5)+' m','m','Bounding-box division by five; actual grid axes vary with irregular footprint clipping.');
  }
  if(kind==='frame'){
   const bays=edgeLens.map(len=>Math.max(1,Math.min(6,Math.floor(len/Math.max(4,span*.14))))),total=bays.reduce((a,b)=>a+b,0);
   add('Perimeter diagonal frame bays',String(total),'bays','Edge-specific bay count used in current massing DXF; not member or connection design.');
   add('Approx. bay length range',fFmt(Math.min(...edgeLens.map((v,i)=>v/bays[i])))+' to '+fFmt(Math.max(...edgeLens.map((v,i)=>v/bays[i])))+' m','m','Perimeter edge length divided by the generated bay count.');
  }
  if(kind==='stair'||kind==='building'||kind==='structural'||kind==='slab'){
   add('Representative stair footprint',fFmt(stairWidth)+' × '+fFmt(stairDepth)+' m','m','Current shared plan / DXF concept geometry: 19% × 14% of the smaller footprint bounding dimension, minimum 2 m each.');
   add('Typical stair flight rise',fFmt(floorHeight)+' m','m','One representative floor-to-floor flight; not checked against egress or accessibility requirements.');
   add('Concept step divisions', '12 per flight · '+(12*floors)+' across '+floors+' repeated storeys','count','DXF schematic flight repeats on each storey; individual riser is '+fFmt(floorHeight/12)+' m by equal division only, not code-verified.');
  }
  if(kind==='balcony'){
   const first=edgeLens[0]||0;add('Balcony front-edge length',fFmt(first*.42)+' m','m','42% of the first footprint edge in plan and 3D overlay.');
   add('Balcony projection',fFmt(span*.055)+' m','m','5.5% of the footprint bounding span in the current schematic DXF.');
   add('Guard line height', '0.850 m','m','Fixed schematic rendering height only; not a safety guard specification.');
   add('Balcony instances',String(floors),'count','One representative balcony line per storey in the current 3D overlay.');
  }
  if(kind==='door'){
   add('Entrance marker width','1.600 m','m','Current concept DXF generator width; confirm door schedule and accessibility clear width separately.');
   add('Entrance marker height',fFmt(floorHeight*.72)+' m','m','0.72 × floor-to-floor height in visual massing; not a specified door product size.');
  }
  if(kind==='foundation'){
   const supports=features.filter(f=>f.type==='column').length,depth=Math.max(1.5,floorHeight*.6);
   add('Schematic foundation support markers',String(supports),'markers','4 × 4 candidate grid clipped to footprint; not a designed pile/caisson count.');
   add('Schematic below-grade line depth',fFmt(depth)+' m','m','Visual line extent from −0.30 m to −max(1.50 m, 0.60 × floor-to-floor); not foundation founding depth.');
   add('Foundation plan envelope',fFmt(L.w)+' × '+fFmt(L.h)+' m','m','Current footprint bounding box; no footing thickness or bearing capacity calculated.');
  }
  if(kind==='retaining'){
   add('Retaining-wall visual run',fFmt(edgeLens[0]||0)+' m','m','First footprint edge used by the concept overlay.');
   add('Retaining-wall concept height',fFmt(Math.max(2.5,floorHeight*1.2))+' m','m','Current visualization heuristic; actual retained height and earth pressure are not supplied.');
  }
  if(kind==='roof'){
   add('Roof plan envelope',fFmt(L.w)+' × '+fFmt(L.h)+' m','m','Current footprint bounding extents; roof slope, drainage and member sizing not solved.');
   add('Roof grid lines','5 X-direction + 4 Y-direction interior lines','count','Existing conceptual 3D massing generator.');
  }
  if(kind==='core'){
   add('Vertical core plan size',fFmt(L.w*.14)+' × '+fFmt(L.h*.14)+' m','m','14% of footprint bounding width and depth used in both plan and 3D overlay.');
  }
  if(kind==='systems'){
   add('Systems blocks','3 modules · '+fFmt(span*.10)+' × '+fFmt(span*.08)+' m each','count / m','Current schematic plant/equipment blocks; actual equipment dimensions require product data.');
  }
  if(kind==='site'){
   add('Site feature envelope',fFmt(L.w*.20)+' × '+fFmt(L.h*.18)+' m','m','20% of footprint bounding width × 18% of depth in the current plan/3D concept overlay.');
  }
  if(kind==='interior'){
   add('Interior partition line lengths',fFmt(L.w*.60)+' m and '+fFmt(L.h*.60)+' m','m','60% of footprint bounding width and depth; conceptual partition axes only.');
  }
  const levels=[{level:'GROUND / DATUM',elevationM:0,intervalM:'—'}];for(let f=1;f<=floors;f++)levels.push({level:'LEVEL '+f,elevationM:f*floorHeight,intervalM:floorHeight});
  return {available:true,sourceBasis:basis,sourceDetail:source,manualInput:manual,model:{buildingUse:r.profile?.label||r.buildingUse,geometry:r.shape,storeys:floors,floorToFloorM:floorHeight,totalHeightM:height,plotAreaM2:r.plotArea,footprintM2:footprintArea,grossFloorAreaM2:r.gfa,plotPerimeterM:plotPerimeter,footprintPerimeterM:footprintPerimeter},projectRows,designRows:rows,levels};
 }
 function dimensionSummarySvg(rec){const m=catalogMeasurementSchedule(rec);if(!m.available)return `<rect x="22" y="430" width="676" height="78" rx="7" fill="#142a3a" stroke="#94634c"/><text x="36" y="454" fill="#f2c18d" font-size="11">MEASUREMENTS NOT AVAILABLE</text><text x="36" y="476" fill="#b7c9d2" font-size="9">Run a valid Section 01 calculation before exporting dimensioned drawings.</text>`;if(m.plotGeometrySpecified===false)return `<rect x="22" y="430" width="676" height="78" rx="7" fill="#0b2637" stroke="#94634c"/><text x="36" y="449" fill="#f0bd78" font-size="9" font-weight="700">PLOT / FOOTPRINT GEOMETRY · NONE SELECTED</text><text x="36" y="468" fill="#e6f2f5" font-size="10">${escHtml(m.model.storeys)} STOREYS · FLOOR-TO-FLOOR ${FMT(m.model.floorToFloorM,2)} m · TOTAL HEIGHT ${FMT(m.model.totalHeightM,2)} m</text><text x="36" y="485" fill="#f0bd78" font-size="8" font-weight="700">INTERNAL NEUTRAL VISUAL PROXY ONLY · NO PARCEL / FOOTPRINT DIMENSIONS ASSERTED</text>`;const p=m.model;const auto=!m.manualInput;const label=auto?'AUTO-ASSUMED MODEL · VERIFY ON SITE':'USER-ENTERED MODEL · VERIFY AGAINST SURVEY';return `<rect x="22" y="430" width="676" height="78" rx="7" fill="#0b2637" stroke="#3a7588"/><text x="36" y="449" fill="#90d8e3" font-size="9" font-weight="700">DIMENSION SCHEDULE · METRES / m²</text><text x="36" y="468" fill="#e6f2f5" font-size="10">PLOT ${FMT(m.projectRows[2].value.split(' × ')[0],2)} × ${FMT(m.projectRows[2].value.split(' × ')[1],2)} m · FOOTPRINT ${FMT(p.footprintM2,2)} m² · ${p.storeys} STOREYS</text><text x="36" y="485" fill="#e6f2f5" font-size="10">FLOOR-TO-FLOOR ${FMT(p.floorToFloorM,2)} m · TOTAL HEIGHT ${FMT(p.totalHeightM,2)} m · GFA ${FMT(p.grossFloorAreaM2,2)} m²</text><text x="36" y="500" fill="${auto?'#f0bd78':'#9dd8ad'}" font-size="8" font-weight="700">${escHtml(String(label))} · NOT A SURVEY / NOT FOR CONSTRUCTION</text>`;}
 function drawFloorPlan(r){
  const c=$('engPlanCanvas');if(!c||!r)return;const unified=getUnifiedProjectModel(r);if(!unified.valid)return;const ctx=c.getContext('2d');if(!ctx)return;const W=c.width,H=c.height,L=unified.layout;ctx.clearRect(0,0,W,H);ctx.fillStyle='#f4f8fb';ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#dbe6ec';ctx.lineWidth=1;for(let x=35;x<W;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=20;y<H;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
  const archFont=window.TERRAVEX_ARCHITECTURE_FORM?.getTypography?.()?.canvasFamily||'system-ui';ctx.fillStyle='#173e55';ctx.font='bold 21px '+archFont;ctx.fillText('TERRAVEX · LIVE 2D ARCHITECTURAL CONCEPT PLAN',34,38);ctx.fillStyle='#587283';ctx.font='12px '+archFont;const activeDesign=activeCatalogDesign();ctx.fillText(r.profile.label.toUpperCase()+' · '+r.floors+' STOREYS · '+r.shape.toUpperCase()+' · '+L.layoutLabel.toUpperCase()+(activeDesign?' · '+String(activeDesign.name).toUpperCase().slice(0,42):'')+' · CONCEPT ONLY',34,61);
  const margin=110,scale=Math.min((W-2*margin)/Math.max(L.plotW,1),(H-205)/Math.max(L.plotH,1)),ox=(W-L.plotW*scale)/2,px=x=>ox+(x-L.minX)*scale,py=y=>H-82-(y-L.minY)*scale;
  const path=(pts)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(px(p[0]),py(p[1])):ctx.moveTo(px(p[0]),py(p[1])));ctx.closePath();};
  if(L.plotGeometrySpecified){path(L.siteBoundaryPoints);ctx.save();ctx.strokeStyle='#d18b3e';ctx.lineWidth=3;ctx.setLineDash([10,7]);ctx.stroke();ctx.restore();}
  path(L.footprintPoints);ctx.fillStyle='#e4f2f5';ctx.fill();ctx.strokeStyle='#147a91';ctx.lineWidth=4;ctx.stroke();
  const colors=['#b9e2eb','#d4e8d9','#d7d4f0'];L.zones.forEach((z,i)=>{path(z.points);ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle=z.role==='CORE'?'#8c69a8':'#55798d';ctx.lineWidth=z.role==='CORE'?3:2;ctx.stroke();const [cx,cy]=z.centroid,lines=[];let line='';ctx.font='bold 11px '+archFont;z.label.split(' ').forEach(word=>{const next=(line+' '+word).trim();if(ctx.measureText(next).width>Math.max(60,scale*Math.sqrt(z.area)*.72)&&line){lines.push(line);line=word}else line=next;});if(line)lines.push(line);const areaText=L.plotGeometrySpecified?FMT(z.area,0)+' m²':'PROXY ONLY';const lh=14,start=py(cy)-(Math.min(lines.length,3)*lh+12)/2;ctx.fillStyle='#18384b';lines.slice(0,3).forEach((ln,j)=>{const tw=ctx.measureText(ln).width;ctx.fillText(ln,px(cx)-tw/2,start+j*lh)});ctx.font='10px ui-monospace,monospace';const tw=ctx.measureText(areaText).width;ctx.fillText(areaText,px(cx)-tw/2,start+Math.min(lines.length,3)*lh+2);});
  L.corridorPolygons.forEach(z=>{path(z.points);ctx.fillStyle='rgba(77,159,190,.24)';ctx.fill();ctx.strokeStyle='#377d97';ctx.lineWidth=1.8;ctx.stroke();});
  L.greenPolygons.forEach(z=>{path(z.points);ctx.fillStyle='rgba(103,175,129,.34)';ctx.fill();ctx.strokeStyle='#43875b';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#22583a';ctx.font='bold 10px '+archFont;ctx.textAlign='center';ctx.fillText(z.label,px(z.centroid[0]),py(z.centroid[1]));ctx.textAlign='left';});
  L.gridLines.forEach(pair=>{ctx.save();ctx.strokeStyle='#7c9aa8';ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(px(pair[0][0]),py(pair[0][1]));ctx.lineTo(px(pair[1][0]),py(pair[1][1]));ctx.stroke();ctx.restore();});
  L.corridors.forEach(pair=>{ctx.beginPath();ctx.moveTo(px(pair[0][0]),py(pair[0][1]));ctx.lineTo(px(pair[1][0]),py(pair[1][1]));ctx.strokeStyle='#1b778d';ctx.lineWidth=2.4;ctx.setLineDash([8,6]);ctx.stroke();});ctx.setLineDash([]);
  L.voids.concat(L.voidOpenings).forEach(z=>{path(z.points);ctx.fillStyle='#f8fbfd';ctx.fill();ctx.strokeStyle='#7296a6';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);if(z.label){ctx.fillStyle='#426476';ctx.font='bold 10px '+archFont;ctx.textAlign='center';ctx.fillText(z.label,px(z.centroid[0]),py(z.centroid[1]));ctx.textAlign='left';}});
  L.corePolygons.forEach(z=>{path(z.points);ctx.fillStyle='#e6ddf4';ctx.fill();ctx.strokeStyle='#80649d';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle='#4f3b66';ctx.font='bold 10px '+archFont;ctx.textAlign='center';ctx.fillText(z.label,px(z.centroid[0]),py(z.centroid[1]));ctx.textAlign='left';});
  drawCatalogPlanOverlay(ctx,L,px,py);
  ctx.fillStyle='#365d71';ctx.font='bold 12px ui-monospace,monospace';ctx.fillText('N ↑',W-76,105);ctx.fillStyle='#6c7f8b';ctx.font='11px system-ui';ctx.fillText('Pattern: '+L.layoutLabel+' · dashed overlays = circulation / grids · white = court / atrium void.',34,H-60);if(!L.plotGeometrySpecified){ctx.fillStyle='#9a5a20';ctx.font='bold 10px '+archFont;ctx.fillText('NONE SELECTED · neutral visual proxy only · no plot / footprint boundary',34,H-82);}ctx.fillText('Zone areas are schematic gross polygons; court / core overlays are not net usable-area deductions.',34,H-42);ctx.fillText('Same representative floor repeated per storey; no room-fit, egress, structural or MEP compliance calculation.',34,H-24);
  set('engPlanUse',r.profile.label.toUpperCase()+' · '+r.floors+' STOREYS');set('engPlanDimensions',r.plotGeometrySpecified===false?'NONE · CONCEPT PROXY ONLY':r.shape.toUpperCase()+' · '+L.layoutLabel.toUpperCase()+' · '+FMT(r.footprint,0)+' M² FOOTPRINT');set('engPlanStatus','LIVE REDRAW · '+L.style.toUpperCase()+' · SCHEMATIC / NOT FOR CONSTRUCTION');window.TERRAVEX_CANONICAL_OUTPUT_STATE=window.TERRAVEX_CANONICAL_OUTPUT_STATE||{};window.TERRAVEX_CANONICAL_OUTPUT_STATE.floorPlanPreviewRevision=unified.revision;window.TERRAVEX_CANONICAL_OUTPUT_STATE.floorPlanPreviewAt=new Date().toISOString();
 }
 function buildPlanSvg(r){
  const archFont=window.TERRAVEX_ARCHITECTURE_FORM?.getTypography?.()?.canvasFamily||'Arial, sans-serif';
  const unified=getUnifiedProjectModel(r);if(!unified.valid)throw new Error('Unified project geometry is invalid: '+unified.errors.join(' '));const L=unified.layout,W=1100,H=820,pad=100,scale=Math.min((W-2*pad)/L.plotW,(H-210)/L.plotH),ox=(W-L.plotW*scale)/2,px=x=>ox+(x-L.minX)*scale,py=y=>H-100-(y-L.minY)*scale;
  const poly=pts=>pts.map(p=>px(p[0]).toFixed(2)+','+py(p[1]).toFixed(2)).join(' ');let zones='';const fills=['#c4e8ef','#dcecdf','#dcd9f4','#f1e2c8'];L.zones.forEach((z,i)=>{const [cx,cy]=z.centroid;zones+='<polygon points="'+poly(z.points)+'" fill="'+fills[i%fills.length]+'" stroke="'+(z.role==='CORE'?'#8c69a8':'#55798d')+'" stroke-width="2"/><text x="'+px(cx)+'" y="'+py(cy)+'" text-anchor="middle" dominant-baseline="middle" font-family="'+escHtml(archFont)+'" font-size="11" fill="#173b4f">'+escHtml(z.label)+' · '+(L.plotGeometrySpecified?FMT(z.area,1)+' m²*':'PROXY ONLY · AREA NOT ASSESSED')+'</text>';});
  const lines=(arr,color,width,dash='')=>(arr||[]).map(pair=>'<line x1="'+px(pair[0][0])+'" y1="'+py(pair[0][1])+'" x2="'+px(pair[1][0])+'" y2="'+py(pair[1][1])+'" stroke="'+color+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>').join('');
  const polygons=(arr,fill,stroke,dash='')=>(arr||[]).map(z=>'<polygon points="'+poly(z.points)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'+(z.label?'<text x="'+px(z.centroid[0])+'" y="'+py(z.centroid[1])+'" text-anchor="middle" dominant-baseline="middle" font-family="'+escHtml(archFont)+'" font-size="10" fill="#27485a">'+escHtml(z.label)+'</text>':'')).join('');
  const overlay=polygons(L.corridorPolygons,'#d7eaf3','#377d97')+polygons(L.greenPolygons,'#d9efdc','#43875b')+lines(L.gridLines,'#819aa7',1.2,'5 4')+lines(L.corridors,'#147a91',2.4,'8 6')+polygons(L.voids,'#ffffff','#7296a6','5 4')+polygons(L.voidOpenings,'#ffffff','#7296a6','5 4')+polygons(L.corePolygons,'#e7ddf4','#80649d');
  const corridor=L.corridors.map(pair=>'<line x1="'+px(pair[0][0])+'" y1="'+py(pair[0][1])+'" x2="'+px(pair[1][0])+'" y2="'+py(pair[1][1])+'" stroke="#147a91" stroke-width="2" stroke-dasharray="8 6"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="820" viewBox="0 0 1100 820"><metadata>Terravex canonical parametric model revision '+escHtml(unified.revision)+' · schema '+escHtml(unified.schemaVersion)+' · units m · concept only</metadata><rect width="100%" height="100%" fill="#f5f9fb"/><text x="46" y="48" font-family="'+escHtml(archFont)+'" font-size="24" font-weight="bold" fill="#123b52">TERRAVEX · 2D FLOOR-PLAN ARRANGEMENT STUDY</text><text x="46" y="76" font-family="'+escHtml(archFont)+'" font-size="13" fill="#526b7b">'+escHtml(r.profile.label)+' · '+r.floors+' storeys · '+escHtml(r.shape)+' geometry · '+escHtml(L.layoutLabel)+' · NOT FOR CONSTRUCTION</text>'+(L.plotGeometrySpecified?'<polygon points="'+poly(L.siteBoundaryPoints)+'" fill="none" stroke="#cf8a3e" stroke-width="3" stroke-dasharray="10 7"/>':'<text x="46" y="98" font-size="11" fill="#9a5a20">NONE SELECTED · neutral visual proxy only; no plot boundary</text>')+'<polygon points="'+poly(L.footprintPoints)+'" fill="#eaf2f5" stroke="#147a91" stroke-width="4"/>'+zones+overlay+'<text x="46" y="740" font-family="'+escHtml(archFont)+'" font-size="11" fill="#5e7584">The same representative arrangement is repeated per storey; no level-specific podium, basement, mezzanine or roof plan is generated.</text><text x="46" y="760" font-family="'+escHtml(archFont)+'" font-size="11" fill="#5e7584">* Zone polygon areas are schematic gross geometric areas; overlapping overlays/courts are not net usable-area deductions.</text><text x="46" y="780" font-family="'+escHtml(archFont)+'" font-size="11" fill="#5e7584">No room fit-out, egress, structural, MEP or authority compliance is calculated. Verify all dimensions against surveyed / approved drawings.</text><text x="46" y="800" font-family="'+escHtml(archFont)+'" font-size="10" fill="#5e7584">Model '+escHtml(unified.revision)+' · Units: metres · Area: m² · Arrangement: '+escHtml(L.style)+' · Concept geometry only.</text></svg>';
 }


 function dxfSafeText(s){return String(s||'').normalize('NFKD').replace(/[^\x20-\x7E]/g,' ').replace(/[\r\n]+/g,' ').replace(/[^A-Za-z0-9 _.,()/%:+-]/g,'').slice(0,150);}
 function dxfPolyline2d(points,layer,closed=true){let out='0\nPOLYLINE\n8\n'+layer+'\n66\n1\n70\n'+(closed?1:0)+'\n10\n0\n20\n0\n30\n0\n';for(const pt of points)out+='0\nVERTEX\n8\n'+layer+'\n10\n'+pstr(pt[0])+'\n20\n'+pstr(pt[1])+'\n30\n0\n70\n0\n';return out+'0\nSEQEND\n8\n'+layer+'\n';}
 function dxfLine2d(a,b,layer){return '0\nLINE\n8\n'+layer+'\n10\n'+pstr(a[0])+'\n20\n'+pstr(a[1])+'\n30\n0\n11\n'+pstr(b[0])+'\n21\n'+pstr(b[1])+'\n31\n0\n';}
 function dxfAnnotationScale(){const span=Math.max(Number(latest?.a)||0,Number(latest?.b)||0,Number(latest?.plotWidth)||0,Number(latest?.plotDepth)||0,20);return Math.max(.16,Math.min(.26,span*.0045));}
 function dxfResolvedTextHeight(requested){const base=dxfAnnotationScale(),h=Number(requested)||.7;if(h>=1.15)return base*1.34;if(h>=.8)return base;if(h>=.65)return base*.80;return base*.68;}
 function dxfText2d(text,x,y,height,layer='TEXT',centered=false){const h=dxfResolvedTextHeight(height),align=centered?'72\n1\n73\n2\n11\n'+pstr(x)+'\n21\n'+pstr(y)+'\n31\n0\n':'';return '0\nTEXT\n8\n'+layer+'\n7\nSTANDARD_TXT\n10\n'+pstr(x)+'\n20\n'+pstr(y)+'\n30\n0\n40\n'+pstr(h)+'\n41\n0.90\n'+align+'1\n'+dxfSafeText(text)+'\n';}
 function dxfText3d(text,x,y,z,height,layer='DIMENSIONS'){const h=dxfResolvedTextHeight(height);return '0\nTEXT\n8\n'+layer+'\n7\nSTANDARD_TXT\n10\n'+pstr(x)+'\n20\n'+pstr(y)+'\n30\n'+pstr(z)+'\n40\n'+pstr(h)+'\n41\n0.90\n1\n'+dxfSafeText(text)+'\n';}
 function dxfWrapLabel(text,maxChars){const words=dxfSafeText(text).split(/\s+/).filter(Boolean),lines=[];let line='';for(const word of words){const next=line?line+' '+word:word;if(next.length>maxChars&&line){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;}
 function dxfCenteredLabel(text,x,y,requestedHeight,layer,maxChars=22){const h=dxfResolvedTextHeight(requestedHeight),lines=dxfWrapLabel(text,maxChars),gap=h*1.42,firstY=y+((lines.length-1)*gap*.5);return lines.map((line,i)=>dxfText2d(line,x,firstY-i*gap,requestedHeight,layer,true)).join('');}
 function dxfR12Header(minX,minY,maxX,maxY,minZ=0,maxZ=0,is3d=false){const cx=(minX+maxX)/2,cy=(minY+maxY)/2,cz=(minZ+maxZ)/2,spanXY=Math.max(maxX-minX,maxY-minY,1),viewH=Math.max(1,Math.max(spanXY,is3d?(maxZ-minZ)*1.45:0)*1.38),dir=is3d?[0.577350,-0.577350,0.577350]:[0,0,1];window.__tvxDxfViewport={cx,cy,cz,h:viewH,dir,is3d};const st='STANDARD_TXT';return '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n6\n9\n$MEASUREMENT\n70\n1\n9\n$INSBASE\n10\n0\n20\n0\n30\n0\n9\n$EXTMIN\n10\n'+pstr(minX)+'\n20\n'+pstr(minY)+'\n30\n'+pstr(minZ)+'\n9\n$EXTMAX\n10\n'+pstr(maxX)+'\n20\n'+pstr(maxY)+'\n30\n'+pstr(maxZ)+'\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n4\n9\n$TEXTSTYLE\n7\n'+st+'\n9\n$CLAYER\n8\n0\n9\n$CELTYPE\n6\nCONTINUOUS\n0\nENDSEC\n';}
 function dxfR12LayerTable(layers){const v=window.__tvxDxfViewport||{cx:0,cy:0,cz:0,h:100,dir:[0,0,1]};let out='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nVPORT\n70\n1\n0\nVPORT\n2\n*Active\n70\n0\n10\n0\n20\n0\n11\n1\n21\n1\n12\n'+pstr(v.cx)+'\n22\n'+pstr(v.cy)+'\n13\n0\n23\n0\n14\n0.5\n24\n0.5\n15\n0.5\n25\n0.5\n16\n'+pstr(v.dir[0])+'\n26\n'+pstr(v.dir[1])+'\n36\n'+pstr(v.dir[2])+'\n17\n'+pstr(v.cx)+'\n27\n'+pstr(v.cy)+'\n37\n'+pstr(v.cz)+'\n40\n'+pstr(v.h)+'\n41\n1.33\n42\n50\n43\n0\n44\n0\n50\n0\n51\n0\n71\n0\n72\n1000\n73\n1\n74\n3\n75\n0\n76\n0\n77\n0\n78\n0\n0\nENDTAB\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n'+layers.length+'\n';for(const [name,color] of layers)out+='0\nLAYER\n2\n'+name+'\n70\n0\n62\n'+color+'\n6\nCONTINUOUS\n';out+='0\nENDTAB\n';const styles=[['STANDARD_TXT','txt.shx']];out+='0\nTABLE\n2\nSTYLE\n70\n'+styles.length+'\n';for(const [name,font] of styles)out+='0\nSTYLE\n2\n'+name+'\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\n'+font+'\n4\n\n';out+='0\nENDTAB\n0\nENDSEC\n';return out;}
 function dxfR12Blocks(){return '0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nBLOCK\n8\n0\n2\n$Paper_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Paper_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n';}
 function buildCatalogPlanEntities(r,L){const rec=activeCatalogDesign();if(!rec)return '';const model=catalogPlanFeatures(L),name=dxfSafeText(rec.name);let out=dxfText2d('APPLIED CATALOG DESIGN: '+name,L.minX,L.maxY+2,.95,'NOTES');for(const f of model.features){if(f.type==='column'){const h=.28;out+=dxfLine2d([f.x-h,f.y-h],[f.x+h,f.y+h],'CATALOG_GRID')+dxfLine2d([f.x-h,f.y+h],[f.x+h,f.y-h],'CATALOG_GRID');}else if(f.type==='window'){out+=dxfLine2d(f.a,f.b,'CATALOG_OPENINGS');if(['sliding','double-glazed','acoustic-insulated'].includes(f.style)){const m=[(f.a[0]+f.b[0])/2,(f.a[1]+f.b[1])/2];out+=dxfLine2d(m,[m[0]+f.outward[0]*.18,m[1]+f.outward[1]*.18],'CATALOG_OPENINGS');}if(f.style==='louvered'){for(let q=1;q<=4;q++){const off=q*.10,la=[f.a[0]-f.outward[0]*off,f.a[1]-f.outward[1]*off],lb=[f.b[0]-f.outward[0]*off,f.b[1]-f.outward[1]*off];if(catalogPlanSegmentInside(L.footprintPoints,la,lb))out+=dxfLine2d(la,lb,'CATALOG_OPENINGS');}}if(f.style==='bay'||f.style==='bow'){const mx=(f.a[0]+f.b[0])/2,off=f.style==='bay'?.24:.36,apex=[mx-f.outward[0]*off,(f.a[1]+f.b[1])/2-f.outward[1]*off];if(catalogPlanSegmentInside(L.footprintPoints,f.a,apex)&&catalogPlanSegmentInside(L.footprintPoints,apex,f.b))out+=dxfPolyline2d([f.a,apex,f.b],'CATALOG_OPENINGS',false);}}else if(f.type==='stair'){for(const path of (f.paths||[]))if(path.length>1)out+=dxfPolyline2d(path,'CATALOG_STAIR',false);for(const c of (f.circles||[])){const pts=[];for(let i=0;i<32;i++){const a=Math.PI*2*i/32;pts.push([c.x+Math.cos(a)*c.r,c.y+Math.sin(a)*c.r]);}out+=dxfPolyline2d(pts,'CATALOG_STAIR',true);}}else if(f.type==='stair-support'){out+=dxfLine2d([f.x,f.y+f.h],[f.x+f.w,f.y],'CATALOG_STAIR_SUPPORT')+dxfLine2d([f.x,f.y+f.h*.82],[f.x+f.w,f.y+f.h*.18],'CATALOG_STAIR_SUPPORT');}else if(f.type==='roof'){out+=dxfPolyline2d([[f.x,f.y],[f.x+f.w,f.y],[f.x+f.w,f.y+f.h],[f.x,f.y+f.h]],'CATALOG_ROOF');for(let i=1;i<5;i++){const x=f.x+f.w*i/5;out+=dxfLine2d([x,f.y],[x,f.y+f.h],'CATALOG_ROOF');}}else if(f.type==='foundation'){out+=dxfPolyline2d([[f.x,f.y],[f.x+f.w,f.y],[f.x+f.w,f.y+f.h],[f.x,f.y+f.h]],'CATALOG_FOUNDATION');}else if(f.type==='boundary'){out+=dxfPolyline2d(f.points||[],f.boundaryKind==='roof'?'CATALOG_ROOF':'CATALOG_FOUNDATION',true);}else if(f.type==='retaining'){out+=dxfLine2d(f.a,f.b,'CATALOG_RETAINING');}else if(f.type==='balcony'){out+=dxfLine2d(f.a,f.b,'CATALOG_BALCONY');}else if(f.type==='door'){out+=dxfText2d('ENTRY',f.x,f.y,.7,'CATALOG_DOOR');}else if(f.type==='interior'){out+=dxfLine2d([f.x1,f.y1],[f.x2,f.y2],'CATALOG_INTERIOR')+dxfLine2d([f.x3,f.y3],[f.x4,f.y4],'CATALOG_INTERIOR');}else if(['core','site','systems'].includes(f.type)){const layer=f.type==='core'?'CATALOG_CORE':f.type==='site'?'CATALOG_SITE':'CATALOG_SYSTEMS';out+=dxfPolyline2d([[f.x,f.y],[f.x+f.w,f.y],[f.x+f.w,f.y+f.h],[f.x,f.y+f.h]],layer);}}
  if(model.omitted?.length)model.omitted.forEach((msg,i)=>{out+=dxfText2d('FIT WARNING: '+msg,L.minX,L.minY-8-i*.8,.58,'NOTES');});out+=dxfText2d('CATALOG OVERLAY IS A VISUAL COORDINATION SCHEMATIC; NO STRUCTURAL MEMBER DESIGN OR CODE CHECK IS IMPLIED',L.minX,L.minY-8-(model.omitted?.length||0)*.8,.7,'NOTES');return out;}
 function dxfLine3d(a,b,layer){return '0\nLINE\n8\n'+layer+'\n10\n'+pstr(a[0])+'\n20\n'+pstr(a[1])+'\n30\n'+pstr(a[2])+'\n11\n'+pstr(b[0])+'\n21\n'+pstr(b[1])+'\n31\n'+pstr(b[2])+'\n';}
 function buildCatalogMassingEntities(r,foot,z){
  const rec=activeCatalogDesign();if(!rec)return '';
  const kinds=new Set(catalogDesignKinds(rec)),hasKind=k=>kinds.has(k),kind=kinds.size===1?[...kinds][0]:'composite',minX=Math.min(...foot.map(p=>p[0])),maxX=Math.max(...foot.map(p=>p[0])),minY=Math.min(...foot.map(p=>p[1])),maxY=Math.max(...foot.map(p=>p[1])),h=z/Math.max(1,r.floors),span=Math.max(maxX-minX,maxY-minY,1),midX=(minX+maxX)/2,midY=(minY+maxY)/2;
  let out=dxfText2d('APPLIED COMPOSITION: '+(rec.components?.length||1)+' DESIGN COMPONENTS',minX,maxY+2,1,'CATALOG_NOTES');if(rec.components?.length){rec.components.slice(0,12).forEach((c,i)=>{out+=dxfText2d('COMPONENT '+(i+1)+': '+dxfSafeText(c.name),minX,minY-4-i*.75,.55,'CATALOG_NOTES')});}
  if(['window','facade','building','frame','column','beam','slab','structural'].some(hasKind)){
   for(let e=0;e<foot.length;e++){const a=foot[e],b=foot[(e+1)%foot.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),count=Math.max(2,Math.min(8,Math.floor(len/Math.max(3,span*.07)))),ww=Math.min(span*.045,len/count*.5),hh=Math.min(.9,h*.32),nx=-dy/(len||1),ny=dx/(len||1);
    for(let f=0;f<r.floors;f++)for(let j=0;j<count;j++){const t=(j+.5)/count,x=a[0]+dx*t,y=a[1]+dy*t,zz=(f+.52)*h,p1=[x+nx*ww/2,y+ny*ww/2,zz-hh/2],p2=[x-nx*ww/2,y-ny*ww/2,zz-hh/2],p3=[p2[0],p2[1],zz+hh/2],p4=[p1[0],p1[1],zz+hh/2];out+=dxfLine3d(p1,p2,'CATALOG_OPENINGS')+dxfLine3d(p2,p3,'CATALOG_OPENINGS')+dxfLine3d(p3,p4,'CATALOG_OPENINGS')+dxfLine3d(p4,p1,'CATALOG_OPENINGS');}
   }
  }
  if(['frame','column','beam','slab','foundation','structural'].some(hasKind)){for(let ix=1;ix<=4;ix++)for(let iy=1;iy<=4;iy++){const x=minX+(maxX-minX)*ix/5,y=minY+(maxY-minY)*iy/5;if(pointInPolygon2D([x,y],foot))out+=dxfLine3d([x,y,0],[x,y,z],'CATALOG_GRID');}}
  if(hasKind('frame')){for(let i=0;i<foot.length;i++){const a=foot[i],b=foot[(i+1)%foot.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),bays=Math.max(1,Math.min(6,Math.floor(len/Math.max(4,span*.14))));for(let k=0;k<bays;k++){const p=[a[0]+(b[0]-a[0])*k/bays,a[1]+(b[1]-a[1])*k/bays,0],q=[a[0]+(b[0]-a[0])*(k+1)/bays,a[1]+(b[1]-a[1])*(k+1)/bays,z],p2=[q[0],q[1],0],q2=[p[0],p[1],z];out+=dxfLine3d(p,q,'CATALOG_FRAME')+dxfLine3d(p2,q2,'CATALOG_FRAME');}}}
  if(['beam','slab','frame'].some(hasKind)){for(let f=1;f<r.floors;f++){const zz=f*h;for(let i=0;i<foot.length;i++)out+=dxfLine3d([foot[i][0],foot[i][1],zz],[foot[(i+1)%foot.length][0],foot[(i+1)%foot.length][1],zz],'CATALOG_FRAME');}}
  if(['stair','stair-support','building','structural','slab'].some(hasKind)){const minSpan=Math.min(maxX-minX,maxY-minY),w=Math.max(2,minSpan*.19),d=Math.max(2,minSpan*.14),x=midX-w/2,y=midY-d/2,steps=12;for(let f=0;f<r.floors;f++)for(let i=0;i<steps;i++){const xx=x+w*i/steps,zz=f*h+(i+1)*h/steps;out+=dxfLine3d([xx,y,zz],[xx,y+d,zz],'CATALOG_STAIR');}}
  if(hasKind('stair-support')){const sw=Math.max(2,Math.min(maxX-minX,maxY-minY)*.22),sd=Math.max(2,Math.min(maxX-minX,maxY-minY)*.16),sx=midX-sw/2,sy=midY-sd/2;for(let f=0;f<r.floors;f++){const z0=f*h,z1=(f+1)*h;out+=dxfLine3d([sx,sy,z0],[sx,sy+sd,z1],'CATALOG_STAIR_SUPPORT')+dxfLine3d([sx+sw,sy,z0],[sx+sw,sy+sd,z1],'CATALOG_STAIR_SUPPORT')+dxfLine3d([sx,sy+sd,z1],[sx+sw,sy+sd,z1],'CATALOG_STAIR_SUPPORT');}}
  if(hasKind('roof')){for(let i=1;i<6;i++){const x=minX+(maxX-minX)*i/6;out+=dxfLine3d([x,minY,z+.12],[x,maxY,z+.12],'CATALOG_ROOF');}for(let j=1;j<5;j++){const y=minY+(maxY-minY)*j/5;out+=dxfLine3d([minX,y,z+.12],[maxX,y,z+.12],'CATALOG_ROOF');}}
  if(hasKind('foundation')){out+=dxfPolyline2d(foot,'CATALOG_FOUNDATION');for(let ix=0;ix<4;ix++)for(let iy=0;iy<4;iy++){const x=minX+(maxX-minX)*(ix+1)/5,y=minY+(maxY-minY)*(iy+1)/5;if(pointInPolygon2D([x,y],foot))out+=dxfLine3d([x,y,-.3],[x,y,-Math.max(1.5,h*.6)],'CATALOG_FOUNDATION');}}
  if(hasKind('retaining')){const a=foot[0],b=foot[1],z0=-.3,z1=Math.max(2.5,h*1.2);out+=dxfLine3d([a[0],a[1],z0],[b[0],b[1],z0],'CATALOG_RETAINING')+dxfLine3d([a[0],a[1],z1],[b[0],b[1],z1],'CATALOG_RETAINING')+dxfLine3d([a[0],a[1],z0],[a[0],a[1],z1],'CATALOG_RETAINING')+dxfLine3d([b[0],b[1],z0],[b[0],b[1],z1],'CATALOG_RETAINING');}
  if(hasKind('balcony')){const a=foot[0],b=foot[1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=dy/len,ny=-dx/len;for(let f=0;f<r.floors;f++){const z0=(f+.56)*h,pa=[(a[0]+b[0])/2-dx*.21+nx*span*.055,(a[1]+b[1])/2-dy*.21+ny*span*.055,z0],pb=[(a[0]+b[0])/2+dx*.21+nx*span*.055,(a[1]+b[1])/2+dy*.21+ny*span*.055,z0];out+=dxfLine3d(pa,pb,'CATALOG_BALCONY')+dxfLine3d(pa,[pa[0],pa[1],z0+.85],'CATALOG_BALCONY')+dxfLine3d(pb,[pb[0],pb[1],z0+.85],'CATALOG_BALCONY');}}
  if(hasKind('door')){const a=foot[0],b=foot[1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],w=1.6,hh=h*.72,p1=[mid[0]-ux*w/2,mid[1]-uy*w/2,0],p2=[mid[0]+ux*w/2,mid[1]+uy*w/2,0];out+=dxfLine3d(p1,[p1[0],p1[1],hh],'CATALOG_DOOR')+dxfLine3d(p2,[p2[0],p2[1],hh],'CATALOG_DOOR')+dxfLine3d([p1[0],p1[1],hh],[p2[0],p2[1],hh],'CATALOG_DOOR');}
  if(hasKind('interior')){out+=dxfLine3d([minX+(maxX-minX)*.2,midY,h*.08],[maxX-(maxX-minX)*.2,midY,h*.08],'CATALOG_INTERIOR')+dxfLine3d([midX,minY+(maxY-minY)*.2,h*.08],[midX,maxY-(maxY-minY)*.2,h*.08],'CATALOG_INTERIOR');}
  if(hasKind('core')){const w=(maxX-minX)*.14,d=(maxY-minY)*.14,x=midX-w/2,y=midY-d/2;out+=dxfPolyline2d([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],'CATALOG_CORE')+dxfLine3d([x,y,0],[x,y,z],'CATALOG_CORE')+dxfLine3d([x+w,y+d,0],[x+w,y+d,z],'CATALOG_CORE');}
  if(hasKind('systems')){const w=span*.10,d=span*.08;for(let i=0;i<3;i++){const x=midX+(i-1)*span*.14-w/2,y=midY-d/2;out+=dxfPolyline2d([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],'CATALOG_SYSTEMS')+dxfLine3d([x+w/2,y+d/2,z],[x+w/2,y+d/2,z+1.1],'CATALOG_SYSTEMS');}}
  if(hasKind('site')){const w=(maxX-minX)*.2,d=(maxY-minY)*.18,x=minX+(maxX-minX)*.68,y=minY+(maxY-minY)*.12;out+=dxfPolyline2d([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],'CATALOG_SITE');for(let i=1;i<4;i++)out+=dxfLine2d([x,y+d*i/4],[x+w,y+d*i/4],'CATALOG_SITE');}
  out+=dxfText2d('CONCEPTUAL CATALOG DETAIL ONLY - NOT A STRUCTURAL MODEL OR CONSTRUCTION DESIGN',minX,minY-3,.8,'CATALOG_NOTES');return out;
 }

 function buildPlanDxf(r){
  const unified=getUnifiedProjectModel(r);if(!unified.valid)throw new Error('Unified project geometry is invalid: '+unified.errors.join(' '));const L=unified.layout,designMeasures=activeCatalogDesign()?catalogMeasurementSchedule(activeCatalogDesign(),r).designRows.slice(0,18):[],layers=[['0',7],['ASSUMED_SITE',8],['FOOTPRINT',4],['CONCEPT_PROXY',8],['ZONE_A',3],['ZONE_B',5],['CORE',6],['CIRCULATION',4],['DIMENSIONS',7],['TEXT',7],['NOTES',1],['CATALOG_GRID',1],['CATALOG_OPENINGS',5],['CATALOG_STAIR',2],['CATALOG_STAIR_SUPPORT',6],['CATALOG_ROOF',3],['CATALOG_FOUNDATION',6],['CATALOG_BALCONY',4],['CATALOG_DOOR',2],['CATALOG_INTERIOR',5],['CATALOG_SITE',3],['CATALOG_CORE',6],['CATALOG_SYSTEMS',1],['CATALOG_RETAINING',6],['VOID',8],['GREEN',3],['GRID',8],['CORE_ZONE',6],['CORRIDOR_ZONE',4],['PAVILION',5]],minX=L.minX-12,minY=L.minY-13,maxX=L.maxX+14,maxY=L.maxY+Math.max(18,18+designMeasures.length*1.15+L.zones.length*.8);let out=dxfR12Header(minX,minY,maxX,maxY)+dxfR12LayerTable(layers)+dxfR12Blocks()+'0\nSECTION\n2\nENTITIES\n';
  if(L.plotGeometrySpecified)out+=dxfPolyline2d(L.siteBoundaryPoints,'ASSUMED_SITE');out+=dxfPolyline2d(L.footprintPoints,L.plotGeometrySpecified?'FOOTPRINT':'CONCEPT_PROXY');
  L.zones.forEach((z,i)=>{const layer=z.role==='CORE'?'CORE':z.role==='PAVILION'?'PAVILION':i===0?'ZONE_A':'ZONE_B';const label=z.label+' '+(L.plotGeometrySpecified?FMT(z.area,1)+' m2':'PROXY ONLY AREA NOT ASSESSED');out+=dxfPolyline2d(z.points,layer)+dxfCenteredLabel(label,z.centroid[0],z.centroid[1],Math.max(.55,Math.min(1.0,L.w*.014)),'TEXT',22);});
  (L.corridorPolygons||[]).forEach(z=>out+=dxfPolyline2d(z.points,'CORRIDOR_ZONE')+dxfCenteredLabel(z.label,z.centroid[0],z.centroid[1],Math.max(.5,Math.min(.9,L.w*.012)),'TEXT',18));
  (L.greenPolygons||[]).forEach(z=>out+=dxfPolyline2d(z.points,'GREEN')+dxfCenteredLabel(z.label,z.centroid[0],z.centroid[1],Math.max(.5,Math.min(.9,L.w*.012)),'TEXT',18));
  (L.voids||[]).forEach(z=>out+=dxfPolyline2d(z.points,'VOID')+dxfCenteredLabel(z.label,z.centroid[0],z.centroid[1],Math.max(.5,Math.min(.9,L.w*.012)),'VOID',18));
  (L.voidOpenings||[]).forEach(z=>out+=dxfPolyline2d(z.points,'VOID'));
  (L.corePolygons||[]).forEach(z=>out+=dxfPolyline2d(z.points,'CORE_ZONE')+dxfCenteredLabel(z.label,z.centroid[0],z.centroid[1],Math.max(.5,Math.min(.9,L.w*.012)),'CORE_ZONE',18));
  (L.gridLines||[]).forEach(pair=>out+=dxfLine2d(pair[0],pair[1],'GRID'));
  for(const pair of L.corridors)out+=dxfLine2d(pair[0],pair[1],'CIRCULATION');
  const dimY=L.minY-4,dimX=L.minX-4,footDimY=L.fMinY-2,footDimX=L.fMinX-2,plotBasis=String(r.autoAssumptions?.source||'').startsWith('USER-ENTERED')?'USER INPUT':'AUTO-ASSUMED';
  if(L.plotGeometrySpecified){
   out+=dxfLine2d([L.minX,dimY],[L.maxX,dimY],'DIMENSIONS')+dxfLine2d([L.minX,L.minY],[L.minX,dimY+.5],'DIMENSIONS')+dxfLine2d([L.maxX,L.minY],[L.maxX,dimY+.5],'DIMENSIONS');
   out+=dxfLine2d([dimX,L.minY],[dimX,L.maxY],'DIMENSIONS')+dxfLine2d([L.minX,L.minY],[dimX+.5,L.minY],'DIMENSIONS')+dxfLine2d([L.minX,L.maxY],[dimX+.5,L.maxY],'DIMENSIONS');
   out+=dxfLine2d([L.fMinX,footDimY],[L.fMaxX,footDimY],'DIMENSIONS')+dxfLine2d([footDimX,L.fMinY],[footDimX,L.fMaxY],'DIMENSIONS');
   out+=dxfText2d('PLOT X '+FMT(L.plotW,3)+' m',(L.minX+L.maxX)/2-2,dimY-1,0.85,'DIMENSIONS')+dxfText2d('PLOT Y '+FMT(L.plotH,3)+' m',dimX-1,(L.minY+L.maxY)/2,0.85,'DIMENSIONS');
   out+=dxfText2d('FOOTPRINT X '+FMT(L.w,3)+' m',(L.fMinX+L.fMaxX)/2-2,footDimY-1,0.75,'DIMENSIONS')+dxfText2d('FOOTPRINT Y '+FMT(L.h,3)+' m',footDimX-1,(L.fMinY+L.fMaxY)/2,0.75,'DIMENSIONS');
   out+=dxfText2d('PLOT AREA '+FMT(r.plotArea,2)+' m2 · FOOTPRINT '+FMT(r.footprint,2)+' m2 · GFA '+FMT(r.gfa,2)+' m2',L.minX,L.minY-7,0.9,'DIMENSIONS');
  }else out+=dxfText2d('PLOT / FOOTPRINT GEOMETRY: NONE SELECTED · INTERNAL RECTANGULAR PROXY ONLY · NO SITE DIMENSIONS ASSERTED',L.minX,L.minY-7,.7,'NOTES');
  out+=dxfText2d('FLOORS '+r.floors+' · FLOOR-TO-FLOOR '+FMT(r.floorHeight,3)+' m · TOTAL HEIGHT '+FMT(r.height,3)+' m',L.minX,L.minY-9,0.9,'DIMENSIONS')+dxfText2d('UNIFIED MODEL REVISION: '+unified.revision,L.minX,L.minY-12,.62,'NOTES');
  out+=dxfText2d('DIMENSION BASIS: '+(L.plotGeometrySpecified?plotBasis:'NONE · NO PLOT GEOMETRY')+' · LINE/TEXT ANNOTATIONS · NOT NATIVE DIMENSION OBJECTS',L.minX,L.minY-11,0.7,'NOTES');
  out+=dxfText2d('TERRAVEX '+r.floors+' STOREY '+r.profile.short.toUpperCase()+' '+r.shape.toUpperCase()+' CONCEPT',L.minX,L.maxY+7,1.4,'NOTES');out+=dxfText2d('AUTOCAD R12 / AC1009 · UNITS: METRES · NOT FOR CONSTRUCTION',L.minX,L.maxY+5,1,'NOTES');
  const planSummary=floorPlanArrangementSummary(r,L),baseY=L.maxY+9+designMeasures.length*1.15;
  const planNotes=['2D ARRANGEMENT: '+planSummary.label,'UNIFIED MODEL REVISION: '+unified.revision+' · SOURCE BASIS: '+unified.sourceBasis,'STRATEGY: '+L.layoutDescription,L.plotGeometrySpecified?'ZONES: '+L.zones.length+' · CORRIDOR LINES: '+L.corridors.length+' · GRID LINES: '+L.gridLines.length:'ZONES: '+L.zones.length+' · INTERNAL CONCEPT VISUAL PROXY ONLY · NO SITE GEOMETRY','COURT / ATRIUM / CORE AREAS: '+(L.plotGeometrySpecified?FMT(planSummary.voidAreaM2,2)+' / '+FMT(planSummary.coreAreaM2,2)+' m2':'NOT ASSESSED · PROXY ONLY'),L.plotGeometrySpecified?'AREA QUALIFICATION: ZONE AREAS ARE SCHEMATIC GROSS POLYGON AREAS; NOT NET USABLE AREA':'AREA QUALIFICATION: NO PLOT OR FOOTPRINT AREAS ARE ISSUED FOR NONE SELECTION','THEORETICAL BASIS: ROOM FIT, OCCUPANT LOAD, TRAVEL DISTANCE, FIRE EGRESS, ACCESSIBILITY NOT CALCULATED','MODEL REVISION: '+unified.revision+' · ONE SECTION 01 GEOMETRY FOR PLAN / MASSING / EXPORT','ENGINEERING STATUS: STRUCTURAL / GEOTECHNICAL / MEP SOLVERS NOT RUN · PROFESSIONAL REVIEW REQUIRED'];
  planNotes.forEach((line,i)=>out+=dxfText2d(line,L.minX,baseY+i*.95,.58,'NOTES'));
  designMeasures.forEach((x,i)=>out+=dxfText2d('DESIGN DIM '+x.item+': '+x.value+' '+x.unit,L.minX,L.maxY+9+i*1.15,.62,'DIMENSIONS'));
  out+=dxfText2d('DIMENSION BASIS: '+(String(r.autoAssumptions?.source||'').startsWith('USER-ENTERED')?'USER-ENTERED':'AUTO-ASSUMED')+' · VERIFY AGAINST SURVEY / APPROVED DRAWINGS',L.minX,baseY+planNotes.length*.95,.58,'NOTES');
  out+=buildCatalogPlanEntities(r,L);out+='0\nENDSEC\n0\nEOF\n';return out;
 }

 function buildSvg(r){return buildPlanSvg(r);}
 function siteAssessmentHtml(report){
   if(!report)return '<section class="tvx-sa-report-print"><h2>OPTIONAL · LOCATION-BASED SITE ASSESSMENT</h2><p>Not requested for this design. The optional location workflow was not run.</p></section>';
   const t=report.terrain||{},soil=report.soilContext||{},hydro=report.hydrology||{},s1=report.satelliteScenes?.sentinel1||{},s2=report.satelliteScenes?.sentinel2||{},moisture=soil.soilMoisture||{};
   const val=(x,d=2)=>x===null||x===undefined||x===''?'Not available':FMT(Number(x),d);
   const rows=[
    ['Regional terrain / elevation',t.status==='AVAILABLE'?val(t.centerElevationM,1)+' m · slope '+val(t.approximateSlopePercent,2)+'% · relief '+val(t.sampleReliefM,1)+' m':(t.error||t.status||'UNAVAILABLE'),'Copernicus DEM GLO-90 via Open-Meteo; approximately 90 m grid. Not a topographic survey.'],
    ['Rainfall / soil-moisture context',soil.status==='AVAILABLE'?'Rainfall '+val(soil.rainfallTotalMm,1)+' mm ('+(soil.periodStart||'')+' to '+(soil.periodEnd||'')+'); moisture 0–7 cm '+val(moisture.depth0to7cmM3m3,3)+', 7–28 cm '+val(moisture.depth7to28cmM3m3,3)+', 28–100 cm '+val(moisture.depth28to100cmM3m3,3)+' m³/m³':(soil.error||soil.status||'UNAVAILABLE'),'ERA5 modelled regional reanalysis; not soil laboratory data or a water-table measurement.'],
    ['Surface hydrology / river discharge',hydro.status==='AVAILABLE'?'30-day median '+val(hydro.historical?.medianDischargeM3s,2)+' m³/s; 30-day peak '+val(hydro.historical?.peakDischargeM3s,2)+' m³/s; 7-day forecast peak '+val(hydro.forecast?.peakDischargeM3s,2)+' m³/s':(hydro.error||hydro.status||'UNAVAILABLE'),'GloFAS modelled river discharge, approximately 5 km grid. Not a river stage/water-level measurement.'],
    ['Sentinel-1 radar catalogue',s1.status==='AVAILABLE'?String(s1.sceneCountReturned??'—')+' scene(s); latest '+(s1.latestScene?.acquiredAt||'date unavailable'):(s1.error||s1.status||'UNAVAILABLE'),'Catalogue metadata only; no SAR pixels classified.'],
    ['Sentinel-2 optical catalogue',s2.status==='AVAILABLE'?String(s2.sceneCountReturned??'—')+' scene(s); latest '+(s2.latestScene?.acquiredAt||'date unavailable')+'; cloud '+val(s2.latestScene?.cloudCoverPercent,1)+'%':(s2.error||s2.status||'UNAVAILABLE'),'Catalogue metadata only; no land-cover or water pixels classified.'],
    ['Geotechnical soil test report','NOT PERFORMED','Borehole/strata, SPT/CPT and laboratory test results are not available.'],
    ['ISRIC SoilGrids',report.soilGrid?.status||'UNAVAILABLE','Official point-query REST service paused at the time of this build; no soil property is fabricated.'],
    ['Surface water level','NOT MEASURED','No local gauge/stage record and surveyed datum connected.'],
    ['Groundwater depth','NOT MEASURED','Requires borehole/piezometer/well observation and seasonal monitoring.'],
    ['Geological assessment',report.geology?.status||'NOT CONNECTED','No authoritative site-scale geological/borehole dataset connected.']
   ];
   const table='<table><thead><tr><th>Assessment</th><th>Result / status</th><th>Source / limitation</th></tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+escHtml(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
   const guidance=(report.designGuidance||[]).map(x=>'<li><b>'+escHtml((x.priority||'REVIEW')+' · '+(x.topic||'Site coordination'))+':</b> '+escHtml(x.text||'')+'</li>').join('');
   const missing=(report.soilEngineeringTests?.missing||[]).map(x=>'<li>'+escHtml(x)+'</li>').join('');
   const loc=report.location||{};
   return '<section class="tvx-sa-report-print"><h2>OPTIONAL · LOCATION-BASED SITE ASSESSMENT</h2><p><b>One-time device location:</b> '+escHtml(val(loc.latitude,6)+', '+val(loc.longitude,6))+' · <b>Browser accuracy:</b> ±'+escHtml(val(loc.browserAccuracyM,0))+' m · <b>Generated:</b> '+escHtml(report.generatedAt||'Not available')+'</p>'+table+'<h3>Geotechnical field / laboratory evidence still required</h3><ul>'+missing+'</ul><h3>Site-aware design coordination notes</h3><ul>'+guidance+'</ul><p><b>Design boundary:</b> this evidence is a preliminary site-context review. It does not automatically change plot dimensions, building orientation, floor count, structural members, reinforcement, foundation sizes or design loads. A responsible local engineer must review and apply approved changes.</p><p><b>Report status:</b> '+escHtml(report.status||'PRELIMINARY')+' · no unsupported test or water-level values are inferred.</p></section>';
 }
 function buildHtmlReport(r){
   const d=reportData(r),plotSpecified=d.plotGeometrySpecified,siteEvidenceHtml=siteAssessmentHtml(d.optionalSiteAssessment),componentScheduleHtml=window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.renderReportSection?.()||'',rows=d.finishAllowances.map(x=>`<tr><td>${escHtml(x.name)}</td><td>${escHtml(x.basis)}</td><td>${FMT(x.qty,2)} m²</td></tr>`).join(''),checks=d.safetyReview.map(x=>`<tr><td>${escHtml(x.label)}</td><td><b>${escHtml(x.status)}</b></td><td>${escHtml(x.detail)}</td></tr>`).join(''),ass=d.assumptions.map(x=>'<li>'+escHtml(x)+'</li>').join(''),layout=d.floorPlanArrangement,layoutRows=layout.zones.map(x=>'<tr><td>'+escHtml(x.id)+'</td><td>'+escHtml(x.label)+'</td><td>'+(plotSpecified&&Number.isFinite(x.schematicGrossAreaM2)?FMT(x.schematicGrossAreaM2,2)+' m²':'NOT ASSESSED · VISUAL PROXY')+'</td><td>'+escHtml(x.role)+'</td></tr>').join(''),layoutWarnings=layout.warnings.map(x=>'<li>'+escHtml(x)+'</li>').join(''),refs=['Bangladesh Building Regulatory Authority Act 2026: https://bdlaws.minlaw.gov.bd/act-print-1695.html','BNBC 2020 official gazette: https://www.dpp.gov.bd/bgpress/index.php/document/get_extraordinary/39201','RAJUK planning portal: https://masterplan.rajuk.gov.bd/portal','Copernicus DEM (30 m / 90 m products): https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM','Sentinel-2 resolution guide: https://documentation.dataspace.copernicus.eu/Data/SentinelMissions/Sentinel2.html','ISRIC SoilGrids: https://isric.org/explore/soilgrids','ThinkHazard: https://thinkhazard.org/'];
   return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX Engineering Concept Report</title><style>body{font:14px/1.55 '+(window.TERRAVEX_ARCHITECTURE_FORM?.getTypography?.()?.cssFamily||'Arial, sans-serif')+';color:#162e3d;max-width:1100px;margin:32px auto;padding:0 22px}header{border-bottom:3px solid #246a83;padding-bottom:14px}h1,h2{color:#123e54}h2{margin-top:30px}.warning{background:#fff3df;border:1px solid #ddad61;padding:14px;border-radius:8px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{text-align:left;border-bottom:1px solid #cfdae0;padding:9px;vertical-align:top}th{background:#edf4f7}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.kpis div{padding:12px;background:#eef5f8;border-radius:8px}.kpis b{display:block;font-size:18px;color:#14556c}.actions{position:sticky;top:0;background:white;padding:12px 0;border-bottom:1px solid #ccc}button{padding:10px 16px;border:0;border-radius:6px;background:#12647b;color:white;font-weight:bold;cursor:pointer}@media print{.actions{display:none}body{margin:0;max-width:none}.warning{break-inside:avoid}table{break-inside:auto}tr{break-inside:avoid}}</style><div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div><header><h1>TERRAVEX APEX · Engineering Studio</h1><h2>${escHtml(d.projectTitle)}</h2><p>Generated: ${escHtml(new Date().toLocaleString())}</p><p><b>${escHtml(d.classification)}</b></p></header><div class="warning"><b>ENGINEERING SAFETY NOTICE</b><p>This is a concept-stage planning and non-structural finish allowance report. It is not a construction drawing, permit, tender BOQ, structural safety assessment or professional certification. Do not build from this report.</p></div><h2>1. Project and site summary</h2><div class="kpis"><div>Plot area<b>${plotSpecified?FMT(r.plotArea,2)+' m²':'NOT SPECIFIED'}</b></div><div>Footprint<b>${plotSpecified?FMT(r.footprint,2)+' m²':'NOT SPECIFIED'}</b></div><div>Gross floor area<b>${plotSpecified?FMT(r.gfa,2)+' m²':'NOT ASSESSED'}</b></div><div>Storeys<b>${r.floors}</b></div><div>Concept height<b>${FMT(r.height,2)} m</b></div><div>FAR scenario<b>${plotSpecified?FMT(r.far,3):'NOT ASSESSED'}</b></div></div>${plotSpecified?'':'<p><b>Geometry status:</b> NONE selected. No plot boundary, footprint measurement, land area, site coverage or FAR is specified. The internal neutral rectangle is solely for concept visualization; it is not a measured design input.</p>'}<h2>Footprint geometry & plan-form screening</h2>${d.footprintEngineeringAnalysis?'<p><b>Status:</b> '+escHtml(d.footprintEngineeringAnalysis.status)+' · <b>Structural analysis:</b> '+escHtml(d.footprintEngineeringAnalysis.structuralAnalysisStatus)+'</p><table><thead><tr><th>Metric</th><th>Result</th></tr></thead><tbody>'+[['Vertices',d.footprintEngineeringAnalysis.vertexCount],['Vertex-derived area (m²)',d.footprintEngineeringAnalysis.siteAreaFromVerticesM2],['Perimeter (m)',d.footprintEngineeringAnalysis.perimeterM],['Aspect ratio',d.footprintEngineeringAnalysis.aspectRatio],['Compactness ratio',d.footprintEngineeringAnalysis.compactnessRatio],['Concavity index',d.footprintEngineeringAnalysis.concavityIndex],['Re-entrant corners',d.footprintEngineeringAnalysis.reflexCornerCount],['Minimum/maximum edge ratio',d.footprintEngineeringAnalysis.minToMaxEdgeRatio],['Principal axis (degrees)',d.footprintEngineeringAnalysis.principalAxes?.principalAxisAngleDeg],['Triangulation',d.footprintEngineeringAnalysis.triangulation?.status]].map(x=>'<tr><td>'+escHtml(x[0])+'</td><td>'+escHtml(x[1]===null||x[1]===undefined?'—':typeof x[1]==='number'?FMT(x[1],4):x[1])+'</td></tr>').join('')+'</tbody></table><ul>'+d.footprintEngineeringAnalysis.findings.map(x=>'<li><b>'+escHtml(x.title)+':</b> '+escHtml(x.detail)+'</li>').join('')+'</ul><p><b>Limitation:</b> '+escHtml(d.footprintEngineeringAnalysis.limitations.join(' '))+'</p>':'<p>NOT ASSESSED — no footprint geometry supplied.</p>'}<p>Site coordinates: ${d.siteCoordinates?escHtml(FMT(d.siteCoordinates.latitude,6)+', '+FMT(d.siteCoordinates.longitude,6)+' ('+d.siteCoordinates.source+(d.siteCoordinates.accuracyM===null?'':' · browser accuracy ±'+FMT(d.siteCoordinates.accuracyM,0)+' m')+')'):'Not provided'}.</p><h2>2. Satellite / geospatial context</h2><p>${escHtml(d.satelliteContext?.summary||'No satellite metadata query was requested. The assumed parcel is generic and is not derived from satellite measurement.')}</p><p>Catalogue: ${escHtml(d.satelliteContext?.collection||'not queried')} · scene records: ${d.satelliteContext?.sceneCount??'—'} · latest acquisition: ${escHtml(d.satelliteContext?.latestAcquisition||'not available')} · retrieved: ${escHtml(d.satelliteContext?.receivedAt||'not available')}.</p><p>Remote sensing does not establish legal parcel boundaries, terrain survey levels, soil bearing capacity, groundwater, buried utilities or foundation conditions.</p>${siteEvidenceHtml}${componentScheduleHtml}<p>Use: ${escHtml(r.buildingUse)} · Geometry: ${escHtml(r.shape)} · ${plotSpecified?'Dimensions: '+FMT(r.dimA,2)+' '+escHtml(r.unit)+(r.dimB?' × '+FMT(r.dimB,2)+' '+escHtml(r.unit):'')+' · Coverage: '+FMT(r.coverage,1)+'%':'No plot / footprint dimensions or site coverage specified'} · Floor-to-floor: ${FMT(r.floorHeight,2)} m · Finish allowance: ${FMT(r.waste,1)}%.</p><h2>3. Area conversion</h2>${plotSpecified?'<table><thead><tr><th>Unit</th><th>Area</th></tr></thead><tbody>'+Object.entries(d.plotAreaConversions).map(([u,v])=>'<tr><td>'+escHtml(u)+'</td><td>'+FMT(v,5)+'</td></tr>').join('')+'</tbody></table>':'<p>Not applicable: no plot area was specified.</p>'}<h2>4. Preliminary finish allowance schedule</h2>${plotSpecified?'<table><thead><tr><th>Item</th><th>Basis</th><th>Quantity</th></tr></thead><tbody>'+rows+'</tbody></table>':'<p>Not generated: no plot / footprint geometry was specified.</p>'}<p>These are preliminary non-structural surface areas only. Excludes structural concrete, reinforcement, structural steel, foundations, beams, columns, MEP, fire systems, stairs/core deductions and procurement wastage optimisation.</p><h2>5. Safety and approval review</h2><table><thead><tr><th>Review area</th><th>Status</th><th>Detail</th></tr></thead><tbody>${checks}</tbody></table><h2>6. Automatic concept program</h2><table><thead><tr><th>Zone</th><th>Share</th><th>Indicative area / floor</th></tr></thead><tbody>${designProgram(r).map(x=>'<tr><td>'+escHtml(x.name)+'</td><td>'+x.sharePercent+'%</td><td>'+(plotSpecified?FMT(x.indicativeAreaPerFloorM2,2)+' m²':'NOT ASSESSED · VISUAL PROXY')+'</td></tr>').join('')}</tbody></table><ul>${engineeringDescriptions(r).map(x=>'<li><b>'+escHtml(x.title)+':</b> '+escHtml(x.detail)+'</li>').join('')}</ul><h2>7. Unified parametric model & output consistency</h2><p><b>Canonical model revision:</b> ${escHtml(d.unifiedParametricModel?.revision||'UNAVAILABLE')} · <b>Schema:</b> ${escHtml(d.unifiedParametricModel?.schemaVersion||'UNAVAILABLE')} · <b>Source basis:</b> ${escHtml(d.unifiedParametricModel?.sourceBasis||'UNAVAILABLE')}.</p><p><b>Model validation:</b> ${escHtml(d.unifiedParametricModel?.validation?.status||'BLOCKED')} · <b>Footprint containment:</b> ${escHtml(d.unifiedParametricModel?.validation?.checks?.footprintInsideSite||'NOT REPORTED')} · <b>Vertical stack:</b> ${escHtml(d.unifiedParametricModel?.validation?.checks?.verticalStack||'NOT REPORTED')}.</p><p><b>Live 3D link:</b> ${escHtml(d.outputConsistencyAudit?.consumers?.live3d?.status||'NOT AVAILABLE')} · <b>Live 3D canonical revision:</b> ${escHtml(d.outputConsistencyAudit?.consumers?.live3d?.modelRevision||'NOT LINKED')}.</p><p>2D plan preview, SVG, 2D DXF, 3D DXF and this report use the same canonical Section 01 model revision. The revision is an application consistency fingerprint, not a digital signature or survey certification.</p><h2>8. Floor-plan arrangement & CAD coordination</h2><p><b>Selected pattern:</b> ${escHtml(layout.label)} · ${escHtml(layout.geometryStatus)}.</p><p>${escHtml(layout.description)}</p><table><thead><tr><th>Zone ID</th><th>Functional label</th><th>Schematic gross polygon area</th><th>Role</th></tr></thead><tbody>${layoutRows}</tbody></table><p><b>Coordination metrics:</b> ${plotSpecified?layout.corridorLineCount+' corridor centreline(s), '+FMT(layout.corridorCenterlineTotalM,2)+' m total schematic centreline; '+FMT(layout.corridorPolygonAreaM2,2)+' m² circulation polygon(s); '+FMT(layout.voidAreaM2,2)+' m² court / atrium overlay; '+FMT(layout.coreAreaM2,2)+' m² core overlay; '+FMT(layout.biophilicSpineAreaM2,2)+' m² green/daylight overlay.':'NOT ASSESSED · all zone/corridor extents are drawn only inside an internal neutral visualization proxy and are not site or footprint measurements.'}</p><p><b>CAD deliverables:</b> 2D DXF/SVG arrangement; 3D DXF massing with matching floor-zone wireframes. These are coordination overlays only, not native wall/BIM elements. The same representative arrangement repeats at each storey, and the 3D massing remains a solid footprint extrusion (court/atrium voids are not cut out).</p><ul>${layoutWarnings}</ul><h2>9. Calculation assumptions</h2><ul>${ass}</ul><h2>10. Mandatory professional review</h2><ul>${d.professionalReviewRequired.map(x=>'<li>'+escHtml(x)+'</li>').join('')}</ul><h2>11. Excluded scope</h2><ul>${d.excluded.map(x=>'<li>'+escHtml(x)+'</li>').join('')}</ul><h2>12. References to verify</h2><ul>${refs.map(x=>'<li>'+escHtml(x)+'</li>').join('')}</ul><footer><hr><p>Terravex APEX Engineering Studio · Concept report · ${escHtml(r.createdAt)}</p></footer></html>`;
 }

 function renderFootprintEngineeringAnalysis(a){
   const metrics=$('engFootprintAnalysisMetrics'),findings=$('engFootprintAnalysisFindings');
   if(!a){if(metrics)metrics.innerHTML='<div class="eng-footprint-metric"><small>Geometry</small><b>NOT ASSESSED</b><span>No analysis result</span></div>';if(findings)findings.innerHTML='';badge('engFootprintAnalysisBadge','NOT ASSESSED','warn');return;}
   const fmt=(v,d=2)=>Number.isFinite(Number(v))?FMT(Number(v),d):'—';
   const items=a.status==='NOT_ASSESSED'?[['GEOMETRY','NOT SELECTED','No footprint'],['STRUCTURAL','NOT RUN','No model']]:[
     ['SELECTED SHAPE',String(a.shapeLabel||a.shape).toUpperCase(),a.vertexCount+' vertices'],
     ['GEOMETRY STATUS',a.status,'Single-contour polygon screen'],
     ['SITE AREA',fmt(a.siteAreaFromVerticesM2)+' m²','Vertex-derived area'],
     ['AREA CLOSURE',a.areaClosureRelativeError===null?'NOT COMPARED':fmt(a.areaClosureRelativeError*100,4)+'%','Vs scenario-calculated area'],
     ['COMPACTNESS',fmt(a.compactnessRatio,3),'4πA / P²'],
     ['PLAN ASPECT',fmt(a.aspectRatio,2),'Long span / short span'],
     ['CONCAVITY',fmt((a.concavityIndex||0)*100,1)+'% ',a.reflexCornerCount+' re-entrant corners'],
     ['EDGE RATIO',fmt(a.minToMaxEdgeRatio,3),'Shortest / longest edge'],
     ['PRINCIPAL AXIS',fmt(a.principalAxes?.principalAxisAngleDeg,1)+'°','Plan-area inertia axis'],
     ['TRIANGULATION',a.triangulation?.status||'NOT AVAILABLE',(a.triangulation?.triangleCount??0)+' triangles'],
     ['STRUCTURAL ANALYSIS',a.structuralAnalysisStatus||'NOT RUN','Requires validated 3D FEM']
   ];
   if(metrics)metrics.innerHTML=items.map(x=>'<div class="eng-footprint-metric"><small>'+escHtml(x[0])+'</small><b>'+escHtml(x[1])+'</b><span>'+escHtml(x[2])+'</span></div>').join('');
   if(findings)findings.innerHTML=(a.findings||[]).map(x=>'<div class="eng-footprint-finding '+(x.severity==='block'?'block':x.severity==='review'?'review':'')+'"><b>'+escHtml(x.title)+'</b><span>'+escHtml(x.detail)+'</span></div>').join('');
   const kind=a.status==='GEOMETRY_BLOCKED'?'warn':a.status==='GEOMETRY_REVIEW_REQUIRED'?'warn':a.status==='GEOMETRY_VALID_ONLY'?'success':'neutral';badge('engFootprintAnalysisBadge',a.status.replaceAll('_',' '),kind);
 }
 function render(result){
   latest=result;const unit=result.areaUnit;
   const plotSpecified=result.plotGeometrySpecified!==false;set('engOutPlot',plotSpecified?areaFormat(result.plotArea,unit):'NOT SPECIFIED');set('engOutPlotSI',plotSpecified?FMT(result.plotArea,2)+' m²':'NOT SPECIFIED');set('engOutFootprint',plotSpecified?areaFormat(result.footprint,unit):'NOT SPECIFIED');set('engOutGFA',plotSpecified?areaFormat(result.gfa,unit):'NOT ASSESSED');set('engOutHeight',FMT(result.height,2)+' m');set('engOutFAR',plotSpecified?FMT(result.far,3):'NOT ASSESSED');set('engOutFARState',plotSpecified?(result.farLimit===null?'Limit not supplied':'Entered limit '+FMT(result.farLimit,2)):'No plot geometry selected');set('engOutPerimeter',plotSpecified?FMT(result.perimeter,2)+' m':'NOT SPECIFIED');set('engVisualShape',(activeCatalogDesign()?.name?String(activeCatalogDesign().name).toUpperCase()+' · ':'')+(plotSpecified?result.shape.toUpperCase()+' MASSING':'NONE · CONCEPT PROXY MASSING'));set('engVisualFloors',result.floors+' STOREYS');set('engVisualHeight',FMT(result.height,2)+' M');
   const host=$('engFeasibilityFlags');if(host)host.innerHTML=result.flags.map(f=>'<div class="eng-flag '+f.kind+'"><b>'+escHtml(f.title)+'</b><span>'+escHtml(f.text)+'</span></div>').join('');
   renderFootprintEngineeringAnalysis(result.footprintEngineeringAnalysis||null);
   badge('engFeasibilityBadge',result.flags.some(f=>f.kind==='bad')?'SCENARIO LIMIT EXCEEDED':'CONCEPT CHECKED',result.flags.some(f=>f.kind==='bad')?'warn':'sim');
   const body=$('engFinishRows');if(body)body.innerHTML=plotSpecified?result.finishes.map(f=>'<tr><td>'+escHtml(f.name)+'</td><td>'+escHtml(f.basis)+'</td><td>'+FMT(f.qty,1)+' m²</td></tr>').join(''):'<tr><td colspan="3">Not generated: plot / footprint geometry is None.</td></tr>';
   set('engTimestamp','Calculated '+new Date(result.createdAt).toLocaleString());set('engLiveState','SCENARIO RECALCULATED');const msg=$('engInputMessage');if(msg)msg.textContent='Concept recalculated. Full report, safety review, finish schedule and export options are refreshed above. All quantities are preliminary and non-structural; this is not a construction BOQ or engineering approval.';
   renderReport(result);renderInteractiveCatalog3D(result);drawFloorPlan(result);
 }
 function clearInvalidOutputs(message){latest=null;catalog3dRequestVersion++;disposeCatalog3d();if($('engThreeModelStage'))$('engThreeModelStage').hidden=true;if($('engMassCanvas'))$('engMassCanvas').hidden=false;if(raf){cancelAnimationFrame(raf);raf=0;}['engOutPlot','engOutPlotSI','engOutFootprint','engOutGFA','engOutHeight','engOutFAR','engOutPerimeter'].forEach(id=>set(id,'—'));set('engVisualShape','INPUT ERROR');set('engVisualFloors','— STOREYS');set('engVisualHeight','— M');const host=$('engFeasibilityFlags');if(host)host.innerHTML='<div class="eng-flag bad"><b>Calculation blocked</b><span>'+escHtml(message)+'</span></div>';renderFootprintEngineeringAnalysis(null);const body=$('engFinishRows');if(body)body.innerHTML='<tr><td colspan="3">No schedule generated from invalid input.</td></tr>';badge('engFeasibilityBadge','INPUT ERROR','warn');set('engLiveState','INPUT ERROR');const m=$('engInputMessage');if(m)m.textContent=message;renderReport(null,message);drawMassingError(message);const pc=$('engPlanCanvas');if(pc){const cx=pc.getContext('2d');if(cx){cx.clearRect(0,0,pc.width,pc.height);cx.fillStyle='#f4f8fb';cx.fillRect(0,0,pc.width,pc.height);cx.fillStyle='#a64a42';cx.font='bold 22px system-ui';cx.fillText('2D PLAN PREVIEW UNAVAILABLE',34,70);cx.fillStyle='#587283';cx.font='14px system-ui';cx.fillText(String(message).slice(0,130),34,102);set('engPlanStatus','INPUT ERROR · PREVIEW CLEARED');}}}
 function drawMassingError(message){const c=$('engMassCanvas');if(!c)return;const ctx=c.getContext('2d');if(!ctx)return;ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#081827';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#ffb4a8';ctx.font='bold 22px system-ui';ctx.fillText('DESIGN PREVIEW UNAVAILABLE',35,70);ctx.fillStyle='#aac2d2';ctx.font='14px system-ui';ctx.fillText(String(message).slice(0,120),35,105);}
 function calculate(){if(calcTimer){clearTimeout(calcTimer);calcTimer=0;}try{const r=calculateScenario(collect());render(r);return r;}catch(e){clearInvalidOutputs(String(e.message||e));return null;}}
 function pstr(n){return (Math.abs(n)<1e-9?0:n).toFixed(4);}
 function dxfEntityPolyline(points,z,layer){let s='0\nPOLYLINE\n8\n'+layer+'\n66\n1\n70\n9\n10\n0\n20\n0\n30\n0\n';for(const pt of points){s+='0\nVERTEX\n8\n'+layer+'\n10\n'+pstr(pt[0])+'\n20\n'+pstr(pt[1])+'\n30\n'+pstr(z)+'\n70\n32\n';}return s+'0\nSEQEND\n8\n'+layer+'\n';}
 function dxfFace(points,layer){const p=points.length===3?[...points,points[2]]:points;let s='0\n3DFACE\n8\n'+layer+'\n';for(let i=0;i<4;i++)s+=(10+i)+'\n'+pstr(p[i][0])+'\n'+(20+i)+'\n'+pstr(p[i][1])+'\n'+(30+i)+'\n'+pstr(p[i][2])+'\n';return s;}
 function buildDxf(r){
  const unified=getUnifiedProjectModel(r);if(!unified.valid)throw new Error('Unified project geometry is invalid: '+unified.errors.join(' '));const L=unified.layout,foot=unified.geometry.buildingFootprint,site=unified.geometry.siteBoundary,z=unified.project.totalHeightM,siteMinX=Math.min(...site.map(p=>p[0])),siteMinY=Math.min(...site.map(p=>p[1])),siteMaxX=Math.max(...site.map(p=>p[0])),siteMaxY=Math.max(...site.map(p=>p[1])),minX=Math.min(siteMinX,...foot.map(p=>p[0])),minY=Math.min(siteMinY,...foot.map(p=>p[1])),maxX=Math.max(siteMaxX,...foot.map(p=>p[0])),maxY=Math.max(siteMaxY,...foot.map(p=>p[1])),span=Math.max(maxX-minX,maxY-minY,1),dimX=maxX+Math.max(5,span*.14),dimY=minY-Math.max(5,span*.14),basis=String(r.autoAssumptions?.source||'').startsWith('USER-ENTERED')?'USER-ENTERED':'AUTO-ASSUMED',designMeasures=activeCatalogDesign()?catalogMeasurementSchedule(activeCatalogDesign(),r).designRows.slice(0,18):[];
  const activeKinds=new Set(activeCatalogDesign()?catalogDesignKinds(activeCatalogDesign()):[]),dxfMinZ=activeKinds.has('foundation')?-Math.max(1.5,r.floorHeight*.6):activeKinds.has('retaining')?-.3:0,dxfMaxZ=z+(activeKinds.has('systems')?1.1:activeKinds.has('roof')?.12:0);let out=dxfR12Header(minX-12,dimY-12,dimX+18,maxY+Math.max(18,16+designMeasures.length*1.15),dxfMinZ,dxfMaxZ,true)+dxfR12LayerTable([['0',7],['SITE',8],['FOOTPRINT',4],['CONCEPT_PROXY',8],['MASSING',5],['LEVELS',3],['NOTES',7],['DIMENSIONS',7],['LEVEL_LABELS',2],['CATALOG_GRID',1],['CATALOG_OPENINGS',5],['CATALOG_STAIR',2],['CATALOG_STAIR_SUPPORT',6],['CATALOG_FRAME',6],['CATALOG_ROOF',3],['CATALOG_FOUNDATION',4],['CATALOG_NOTES',7],['CATALOG_BALCONY',4],['CATALOG_DOOR',2],['CATALOG_INTERIOR',5],['CATALOG_SITE',3],['CATALOG_CORE',6],['CATALOG_SYSTEMS',1],['CATALOG_RETAINING',6],['LAYOUT_ZONE_3D',3],['LAYOUT_CORE_3D',6],['LAYOUT_VOID_3D',8],['LAYOUT_GREEN_3D',3],['LAYOUT_CORRIDOR_3D',4],['LAYOUT_GRID_3D',8],['LAYOUT_NOTES',7]])+dxfR12Blocks()+'0\nSECTION\n2\nENTITIES\n';
  if(r.plotGeometrySpecified!==false)out+=dxfEntityPolyline(site,0,'SITE');out+=dxfEntityPolyline(foot,0,r.plotGeometrySpecified===false?'CONCEPT_PROXY':'FOOTPRINT')+dxfEntityPolyline(foot,z,'MASSING');
  for(let k=1;k<r.floors;k++)out+=dxfEntityPolyline(foot,z*k/r.floors,'LEVELS');
  for(let i=0;i<foot.length;i++){const j=(i+1)%foot.length;out+=dxfFace([[foot[i][0],foot[i][1],0],[foot[j][0],foot[j][1],0],[foot[j][0],foot[j][1],z],[foot[i][0],foot[i][1],z]],'MASSING');}
  const roofTessellation=window.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130?.triangulate?.(foot);
  if(roofTessellation?.ok){for(const triIndex of roofTessellation.triangles){const a=roofTessellation.vertices[triIndex[0]],b=roofTessellation.vertices[triIndex[1]],c=roofTessellation.vertices[triIndex[2]];out+=dxfFace([[a[0],a[1],z],[b[0],b[1],z],[c[0],c[1],z]],'MASSING');}}
  else{out+=dxfText2d('ROOF CAP TRIANGULATION OMITTED · '+String(roofTessellation?.reason||'TESSELLATOR NOT AVAILABLE'),minX,maxY-1.8,.65,'NOTES');}
  // The 3D DXF carries the exact same schematic zoning model as the 2D plan and report.
  // These are labelled wireframe overlays, not walls, slabs, structural members or BIM solids.
  const layout3d=L,summary3d=floorPlanArrangementSummary(r,layout3d);
  const addLoop3d=(pts,level,layer)=>{let value='';for(let k=0;k<pts.length;k++)value+=dxfLine3d([pts[k][0],pts[k][1],level],[pts[(k+1)%pts.length][0],pts[(k+1)%pts.length][1],level],layer);return value;};
  const overlayItems=[...(layout3d.zones||[]).map(x=>({item:x,layer:'LAYOUT_ZONE_3D'})),...(layout3d.corePolygons||[]).map(x=>({item:x,layer:'LAYOUT_CORE_3D'})),...(layout3d.voids||[]).map(x=>({item:x,layer:'LAYOUT_VOID_3D'})),...(layout3d.greenPolygons||[]).map(x=>({item:x,layer:'LAYOUT_GREEN_3D'})),...(layout3d.corridorPolygons||[]).map(x=>({item:x,layer:'LAYOUT_CORRIDOR_3D'}))];
  for(let floor=0;floor<r.floors;floor++){const level=floor*r.floorHeight+.06;for(const entry of overlayItems)out+=addLoop3d(entry.item.points,level,entry.layer);for(const pair of layout3d.gridLines||[])out+=dxfLine3d([pair[0][0],pair[0][1],level],[pair[1][0],pair[1][1],level],'LAYOUT_GRID_3D');}
  const footMinX=Math.min(...foot.map(p=>p[0])),footMaxX=Math.max(...foot.map(p=>p[0])),footMinY=Math.min(...foot.map(p=>p[1])),footMaxY=Math.max(...foot.map(p=>p[1]));
  if(r.plotGeometrySpecified!==false){
   out+=dxfLine3d([siteMinX,dimY,0],[siteMaxX,dimY,0],'DIMENSIONS')+dxfLine3d([siteMinX,siteMinY,0],[siteMinX,dimY,0],'DIMENSIONS')+dxfLine3d([siteMaxX,siteMinY,0],[siteMaxX,dimY,0],'DIMENSIONS');
   out+=dxfText3d('PLOT X '+FMT(siteMaxX-siteMinX,3)+' m',(siteMinX+siteMaxX)/2,dimY-1.2,0,.9,'DIMENSIONS');
   out+=dxfLine3d([dimX,siteMinY,0],[dimX,siteMaxY,0],'DIMENSIONS')+dxfLine3d([siteMinX,siteMinY,0],[dimX,siteMinY,0],'DIMENSIONS')+dxfLine3d([siteMinX,siteMaxY,0],[dimX,siteMaxY,0],'DIMENSIONS');
   out+=dxfText3d('PLOT Y '+FMT(siteMaxY-siteMinY,3)+' m',dimX+1,(siteMinY+siteMaxY)/2,0,.9,'DIMENSIONS');
   const fy=footMinY-Math.max(2,span*.06),fx=footMinX-Math.max(2,span*.06);
   out+=dxfLine3d([footMinX,fy,0],[footMaxX,fy,0],'DIMENSIONS')+dxfText3d('FOOTPRINT X '+FMT(footMaxX-footMinX,3)+' m',(footMinX+footMaxX)/2,fy-.8,0,.75,'DIMENSIONS');
   out+=dxfLine3d([fx,footMinY,0],[fx,footMaxY,0],'DIMENSIONS')+dxfText3d('FOOTPRINT Y '+FMT(footMaxY-footMinY,3)+' m',fx-1,(footMinY+footMaxY)/2,0,.75,'DIMENSIONS');
  }
  out+=dxfLine3d([dimX,siteMinY,0],[dimX,siteMinY,z],'DIMENSIONS')+dxfText3d('TOTAL HEIGHT '+FMT(z,3)+' m',dimX+1,siteMinY,z,.9,'DIMENSIONS')+dxfText3d('FLOOR-TO-FLOOR '+FMT(r.floorHeight,3)+' m',dimX+1,siteMinY,z*.5,.75,'DIMENSIONS');
  for(let f=0;f<=r.floors;f++){const lev=f*r.floorHeight;out+=dxfLine3d([maxX,siteMinY,lev],[dimX,siteMinY,lev],'LEVEL_LABELS');out+=dxfText3d((f===0?'GROUND':'LEVEL '+f)+' · '+FMT(lev,3)+' m',dimX+1,siteMinY,lev,.55,'LEVEL_LABELS');}
  out+=dxfText2d(r.plotGeometrySpecified===false?'PLOT / FOOTPRINT GEOMETRY: NONE SELECTED · INTERNAL NEUTRAL PROXY ONLY':'PLOT AREA '+FMT(r.plotArea,2)+' m2 · FOOTPRINT '+FMT(r.footprint,2)+' m2 · GFA '+FMT(r.gfa,2)+' m2',minX,maxY+5,.8,'NOTES')+dxfText2d('FLOORS '+r.floors+' · '+basis+' DIMENSION BASIS · DXF UNITS: METRES',minX,maxY+3.3,.8,'NOTES')+dxfText2d('DIMENSION ANNOTATIONS ARE R12 LINE/TEXT ENTITIES, NOT NATIVE EDITABLE DIMENSION OBJECTS',minX,maxY+1.8,.65,'NOTES')+dxfText2d('TERRAVEX CONCEPT MASSING - NOT FOR CONSTRUCTION',0,maxY+1,1.2,'NOTES')+dxfText2d('AUTOCAD R12 / AC1009 - DRAWING UNITS ARE METRES',0,maxY-.4,.85,'NOTES');
  designMeasures.forEach((x,i)=>out+=dxfText2d('DESIGN DIM '+x.item+': '+x.value+' '+x.unit,minX,maxY+8+i*1.15,.62,'DIMENSIONS'));
  out+=dxfText2d('DIMENSION BASIS: '+basis+' · VERIFY AGAINST SURVEY / APPROVED DRAWINGS',minX,maxY+8+designMeasures.length*1.15,.58,'NOTES');
  const noteY=maxY+10+designMeasures.length*1.15;out+=dxfText2d('UNIFIED MODEL REVISION: '+unified.revision+' · BASIS: '+unified.sourceBasis,minX,noteY-.8,.58,'NOTES');
  const layoutNotes3d=['3D FLOOR-ZONE OVERLAY: '+summary3d.label,'STRATEGY: '+layout3d.layoutDescription,'ZONE POLYGONS ARE SCHEMATIC; NOT WALLS / ROOM BOUNDARIES / STRUCTURAL MEMBERS','SAME REPRESENTATIVE FLOOR PLAN IS REPEATED ON EVERY STOREY; NO LEVEL-SPECIFIC VARIATION','MASSING IS A SOLID CONCEPT EXTRUSION; COURT / ATRIUM VOID IS NOT CUT THROUGH THE 3D SOLID',r.plotGeometrySpecified===false?'PLOT / FOOTPRINT GEOMETRY: NONE · INTERNAL NEUTRAL PROXY ONLY · NO SITE DIMENSIONS ASSERTED':'ZONES: '+summary3d.zoneCount+' · COURT / ATRIUM: '+FMT(summary3d.voidAreaM2,2)+' m2 · CORE OVERLAY: '+FMT(summary3d.coreAreaM2,2)+' m2',r.plotGeometrySpecified===false?'ZONE / CORRIDOR AREA AND LENGTH METRICS: NOT ASSESSED · PROXY ONLY':'CORRIDOR CENTRELINE TOTAL: '+FMT(summary3d.corridorCenterlineTotalM,2)+' m · NOT AN EGRESS / ACCESSIBILITY CHECK','STRUCTURAL / GEOTECHNICAL / MEP SOLVERS: NOT RUN · NOT FOR CONSTRUCTION'];
  layoutNotes3d.forEach((line,i)=>out+=dxfText2d(line,minX,noteY+i*.9,.56,'LAYOUT_NOTES'));
  out+=buildCatalogMassingEntities(r,foot,z);out+='0\nENDSEC\n0\nEOF\n';return out;
 }

 function download(name,data,type){try{const blob=new Blob([data],{type});if(typeof navigator!=='undefined'&&navigator.msSaveBlob){navigator.msSaveBlob(blob,name);return true;}if(typeof URL==='undefined'||typeof URL.createObjectURL!=='function')throw new Error('This browser does not support direct file downloads. Try a current Chrome, Edge or Firefox browser.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);return true;}catch(e){const m=$('engInputMessage');if(m)m.textContent='Export failed: '+String(e.message||e);badge('engReportBadge','EXPORT FAILED','warn');return false;}}
 function validateDxfPayload(content,kind){const t=String(content||'');if(t.length<120||!/^0\s*\nSECTION\s*\n2\s*\nHEADER/m.test(t)||!/^9\s*\n\$ACADVER\s*\n1\s*\nAC1009/m.test(t)||!/^9\s*\n\$INSUNITS\s*\n70\s*\n6/m.test(t)||!/^0\s*\nSECTION\s*\n2\s*\nENTITIES/m.test(t)||!/^0\s*\nEOF\s*$/m.test(t)||/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(t))return false;const lineCount=(t.match(/^0\n(?:LINE|POLYLINE|LWPOLYLINE|TEXT|MTEXT)\n/gm)||[]).length,faceCount=(t.match(/^0\n3DFACE\n/gm)||[]).length;if(kind!=='3d')return lineCount>0||faceCount>0;const h=t.slice(0,t.indexOf('0\nENDSEC')),zmin=Number((h.match(/9\n\$EXTMIN\n10\n[^\n]+\n20\n[^\n]+\n30\n([^\n]+)/)||[])[1]),zmax=Number((h.match(/9\n\$EXTMAX\n10\n[^\n]+\n20\n[^\n]+\n30\n([^\n]+)/)||[])[1]),vp=t.slice(t.indexOf('0\nVPORT'),t.indexOf('0\nENDTAB',t.indexOf('0\nVPORT'))),dx=Number((vp.match(/16\n([^\n]+)/)||[])[1]),dy=Number((vp.match(/26\n([^\n]+)/)||[])[1]),dz=Number((vp.match(/36\n([^\n]+)/)||[])[1]);return faceCount>0&&Number.isFinite(zmin)&&Number.isFinite(zmax)&&zmax>zmin+1e-6&&Number.isFinite(dx)&&Number.isFinite(dy)&&Number.isFinite(dz)&&Math.abs(dx)+Math.abs(dy)>.25&&Math.abs(dz)<.95;}function exportDxf(){const r=calculate();if(!r)return false;try{const model=getUnifiedProjectModel(r);if(!model.valid)throw new Error(model.errors.join(' '));const payload=buildDxf(r);if(!validateDxfPayload(payload,'3d'))throw new Error('Unified 3D DXF failed 3DFACE / Z-extents / oblique-view preflight.');const ok=download('TERRAVEX-SECTION01-UNIFIED-3D-MASSING-R12-METRES-v142.dxf',payload,'application/dxf');if(ok)set('engInputMessage','Unified 3D massing DXF exported · visible 3DFACE shell · Z extents and isometric initial view validated · metres · model revision '+model.revision+'. Concept-only massing; not an ACIS/BIM or construction model.');return ok;}catch(e){set('engInputMessage','3D DXF export blocked: '+String(e.message||e));return false;}}
 function exportPlanDxf(){const r=calculate();if(!r)return false;try{const model=getUnifiedProjectModel(r);if(!model.valid)throw new Error(model.errors.join(' '));const payload=buildPlanDxf(r);if(!validateDxfPayload(payload,'2d'))throw new Error('Unified 2D DXF failed R12 / metric / entity preflight.');const ok=download('TERRAVEX-SECTION01-UNIFIED-2D-PLAN-R12-METRES-v142.dxf',payload,'application/dxf');if(ok)set('engInputMessage','Unified 2D CAD plan exported · one current Section 01 model · R12/AC1009 · metres · model revision '+model.revision+'. Schematic planning geometry only; verify dimensions and design.');return ok;}catch(e){set('engInputMessage','2D DXF export blocked: '+String(e.message||e));return false;}}
 function csvEscape(s){return '"'+String(s).replace(/"/g,'""')+'"';}
 function exportCsv(){const r=calculate();if(!r)return false;const rows=[['Item','Basis','Quantity','Unit','Classification'],...r.finishes.map(f=>[f.name,f.basis,FMT(f.qty,3),'m2','Non-structural preliminary allowance'])];const ok=download('terravex-non-structural-finish-allowance.csv','\ufeff'+rows.map(row=>row.map(csvEscape).join(',')).join('\r\n'),'text/csv;charset=utf-8');if(ok)set('engInputMessage','Preliminary non-structural finish allowance CSV exported.');return ok;}
 function exportJson(){const r=calculate();if(!r)return false;const report=reportData(r);const ok=download('terravex-engineering-complete-concept-report.json',JSON.stringify(report,null,2),'application/json');if(ok)set('engInputMessage','Complete concept scenario JSON exported.');return ok;}
 function exportHtml(){const r=calculate();if(!r)return false;const ok=download('terravex-engineering-design-safety-report.html',buildHtmlReport(r),'text/html;charset=utf-8');if(ok)set('engInputMessage','Full HTML engineering report downloaded. Open it in a browser and use Print / Save as PDF.');return ok;}
 function exportSvg(){const r=calculate();if(!r)return false;const ok=download('terravex-concept-site-plan-not-for-construction.svg',buildSvg(r),'image/svg+xml;charset=utf-8');if(ok)set('engInputMessage','2D conceptual plan SVG exported.');return ok;}
 async function useEarthViewCentre(){const mod=window.TERRAVEX_EARTH_COMMAND,C=mod?.getCesium?.(),v=mod?.getViewer?.();if(!C||!v){set('engInputMessage','Open Live 3D Earth, pan/zoom to the proposed project region, return here and press the site-context button again.');badge('engReportBadge','SITE CONTEXT NOT SET','warn');return false;}let cart=null;try{const w=v.canvas?.clientWidth||800,h=v.canvas?.clientHeight||600,pixel=new C.Cartesian2(w/2,h/2),hit=v.camera.pickEllipsoid(pixel,v.scene.globe.ellipsoid);if(hit)cart=C.Cartographic.fromCartesian(hit);else if(v.camera.positionCartographic)cart=v.camera.positionCartographic;}catch{}if(!cart)throw new Error('The centre of the Earth view could not be converted to geographic coordinates. Zoom closer to the land surface and retry.');const lat=C.Math.toDegrees(cart.latitude),lon=C.Math.toDegrees(cart.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw new Error('The selected Earth view centre did not produce valid geographic coordinates.');$('engLatitude').value=String(lat);$('engLongitude').value=String(lon);set('engSatelliteStatus','EARTH VIEW CENTRE SELECTED · '+lat.toFixed(5)+', '+lon.toFixed(5)+' · NOT A SURVEYED PARCEL');if(latest){latest.latitude=lat;latest.longitude=lon;renderReport(latest);}set('engInputMessage','The centre of the existing 3D Earth view is saved as a preliminary map reference. It is not a parcel boundary or survey point. Searching public Sentinel-2 scene metadata…');await loadSatelliteContext(lat,lon);return true;}
 async function loadSatelliteContext(lat,lon){const statusEl=$('engSatelliteStatus'),preview=$('engSatellitePreview');if(statusEl)statusEl.textContent='SEARCHING PUBLIC SENTINEL-2 SCENE CATALOGUE…';if(preview){preview.hidden=true;preview.replaceChildren();}const now=new Date(),start=new Date(now.getTime()-365*86400000),datePart=d=>d.toISOString().slice(0,10);const spanLat=.015,spanLon=.015/Math.max(.2,Math.cos(lat*Math.PI/180)),bbox=[lon-spanLon,lat-spanLat,lon+spanLon,lat+spanLat];const params=new URLSearchParams({collections:'sentinel-2-l2a',bbox:bbox.join(','),datetime:datePart(start)+'T00:00:00Z/'+datePart(now)+'T23:59:59Z',limit:'10',sortby:'-properties.datetime'});try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);let response;try{response=await fetch('https://earth-search.aws.element84.com/v1/search?'+params.toString(),{signal:controller.signal,cache:'no-store'});}finally{clearTimeout(timer);}if(!response.ok)throw new Error('STAC catalogue HTTP '+response.status);const data=await response.json(),items=Array.isArray(data.features)?data.features:[];items.sort((a,b)=>Date.parse(b.properties?.datetime||'')-Date.parse(a.properties?.datetime||''));const item=items[0]||null,assets=item?.assets||{},previewUrl=assets.thumbnail?.href||assets.rendered_preview?.href||assets.visual?.href||'';satelliteContext={status:items.length?'CATALOGUE RESULTS':'NO SCENES IN SEARCH WINDOW',summary:items.length?items.length+' Sentinel-2 L2A scene records in a '+(spanLat*2).toFixed(3)+'° query area; latest acquisition '+(item?.properties?.datetime||'timestamp not supplied')+'. Scene metadata is broad context, not parcel identification.':'The public catalogue returned no Sentinel-2 scenes for this query window; no scene or elevation has been inferred.',latitude:lat,longitude:lon,receivedAt:new Date().toISOString(),sceneCount:items.length,latestAcquisition:item?.properties?.datetime||null,cloudCover:item?.properties?.['eo:cloud_cover']??null,collection:'sentinel-2-l2a',previewUrl:previewUrl&&/^https:\/\//i.test(previewUrl)?previewUrl:null};if(statusEl)statusEl.textContent=satelliteContext.status+' · '+items.length+' SCENES · '+(satelliteContext.latestAcquisition||'NO ACQUISITION TIME');if(preview&&item){const title=document.createElement('b');title.textContent='Latest public scene: '+(item.id||'Sentinel-2 L2A');const meta=document.createElement('span');meta.textContent='Acquisition '+(satelliteContext.latestAcquisition||'not supplied')+' · cloud cover '+(satelliteContext.cloudCover===null?'not supplied':Number(satelliteContext.cloudCover).toFixed(1)+'%');preview.append(title,meta);if(satelliteContext.previewUrl){const img=document.createElement('img');img.src=satelliteContext.previewUrl;img.alt='Public Sentinel-2 catalogue preview; not a site survey';img.loading='lazy';img.referrerPolicy='no-referrer';preview.append(img);}preview.hidden=false;}if(latest)renderReport(latest);set('engInputMessage','Satellite metadata search completed. It does not define the legal parcel, plot dimensions, terrain levels, soil or foundation conditions. The auto-generated design assumptions remain clearly labelled.');return satelliteContext;}catch(e){satelliteContext={status:'CATALOGUE UNAVAILABLE',summary:'Public Sentinel-2 catalogue query failed ('+String(e.message||e)+'). No imagery, land cover or elevation result has been fabricated.',latitude:lat,longitude:lon,receivedAt:new Date().toISOString(),sceneCount:0,latestAcquisition:null,cloudCover:null,collection:'sentinel-2-l2a',previewUrl:null};if(statusEl)statusEl.textContent='SATELLITE CATALOGUE UNAVAILABLE · '+String(e.message||e);if(latest)renderReport(latest);set('engInputMessage','Satellite catalogue is unavailable. The conceptual layout can still be downloaded, but the report will identify site imagery as unavailable.');return satelliteContext;}}
 function clearEarthMassing(){const mod=window.TERRAVEX_EARTH_COMMAND,v=mod?.getViewer?.();if(v&&v.entities){for(const entity of earthEntities){try{v.entities.remove(entity)}catch{}}}earthEntities=[];const m=$('engInputMessage');if(m)m.textContent='Terravex concept geometry has been removed from the shared 3D Earth. The Earth imagery and all existing layers are unchanged.';}
 function plotMassingOnEarth(r,lat,lon){const mod=window.TERRAVEX_EARTH_COMMAND,C=mod?.getCesium?.(),v=mod?.getViewer?.();if(!C||!v||!v.entities)throw new Error('The existing Cesium 3D Earth viewer is not ready. Open Live 3D Earth once, then retry.');if(Math.max(r.a||0,r.b||0)>20000)throw new Error('The shared-globe parcel overlay is limited to local concept plots up to 20 km across; use a surveyed GIS polygon for regional projects.');clearEarthMassing();const cosLat=Math.max(.15,Math.cos(lat*Math.PI/180)),toGeo=pt=>[lon+(pt[0]/(111320*cosLat)),lat+(pt[1]/110540)];const unified=getUnifiedProjectModel(r);if(!unified.valid)throw new Error('Unified project geometry is invalid.');const plot=unified.geometry.siteBoundary.map(toGeo),foot=unified.geometry.buildingFootprint.map(toGeo);const closed=pts=>pts.concat([pts[0]]);const entityStyle=C.Color?.fromCssColorString?C.Color.fromCssColorString('#55d8f4'):C.Color.CYAN;if(r.plotGeometrySpecified!==false){const siteLine=closed(plot).flatMap(pt=>pt);const sitePositions=C.Cartesian3.fromDegreesArray(siteLine);const siteEntity=v.entities.add({name:'TERRAVEX concept parcel boundary (schematic)',polyline:{positions:sitePositions,width:2,material:entityStyle.withAlpha(.85),clampToGround:true}});earthEntities.push(siteEntity);}const footprintPositions=C.Cartesian3.fromDegreesArray(foot.flatMap(pt=>pt));const groundHeight=v.scene?.globe?.getHeight?.(C.Cartographic.fromDegrees(lon,lat))||0;const building=v.entities.add({name:r.plotGeometrySpecified===false?'TERRAVEX neutral concept proxy massing · no plot boundary':'TERRAVEX conceptual building massing — NOT FOR CONSTRUCTION',polygon:{hierarchy:footprintPositions,height:groundHeight,extrudedHeight:groundHeight+r.height,material:entityStyle.withAlpha(.28),outline:true,outlineColor:entityStyle.withAlpha(.95)}});earthEntities.push(building);if(r.floors<=100){for(let k=1;k<r.floors;k++){const z=groundHeight+k*r.floorHeight,level=closed(foot).map(pt=>C.Cartesian3.fromDegrees(pt[0],pt[1],z));const levelEntity=v.entities.add({name:'Concept floor level '+(k+1)+' (visual only)',polyline:{positions:level,width:1,material:entityStyle.withAlpha(.40)}});earthEntities.push(levelEntity);}}const siteDiagonal=Math.hypot(r.a||0,r.b||0);const cameraHeight=Math.min(100000,Math.max(1800,siteDiagonal*2.2+r.height*2.5));v.camera.flyTo({destination:C.Cartesian3.fromDegrees(lon,lat,cameraHeight),duration:1.6});v.scene?.requestRender?.();return earthEntities.length;}
 async function openSiteInEarth(){const r=calculate();if(!r)return;const lat=Number(input('engLatitude')),lon=Number(input('engLongitude'));if(input('engLatitude')===''||input('engLongitude')===''||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){const m=$('engInputMessage');if(m)m.textContent='Enter valid site latitude and longitude first. Coordinates must come from a survey or a user-authorized source; the app does not verify plot boundaries.';return;}document.querySelector('.nav button[data-page=\"earthcommand\"]')?.click();const m=$('engInputMessage');if(m)m.textContent='Opening the shared 3D Earth and preparing the conceptual building overlay…';for(let attempt=0;attempt<32;attempt++){const mod=window.TERRAVEX_EARTH_COMMAND,C=mod?.getCesium?.(),v=mod?.getViewer?.();if(C&&v&&v.entities){try{const n=plotMassingOnEarth(r,lat,lon);if(m)m.textContent='Concept massing plotted on the existing Cesium 3D Earth ('+n+' visual entities). Plot geometry is schematic and coordinates are user-supplied; it is not a surveyed or structural design.';return;}catch(e){if(m)m.textContent=e.message;return;}}await new Promise(resolve=>setTimeout(resolve,250));}if(m)m.textContent='The shared 3D Earth did not become ready. Check the Cesium script/network status, open Live 3D Earth once, then retry.';}

 function enter(){const wasEntered=entered;entered=true;updateShapeInputs();window.TERRAVEX_LIVE_3D_MONITOR?.resume?.();if(!latest)calculate();if(enterRepaintRaf)cancelAnimationFrame(enterRepaintRaf);enterRepaintRaf=requestAnimationFrame(()=>{enterRepaintRaf=0;if(!entered)return;if(!wasEntered&&latest){drawFloorPlan(latest);renderReport(latest);}window.TERRAVEX_LIVE_3D_MONITOR?.requestResize?.();});}
 function leave(){entered=false;window.TERRAVEX_LIVE_3D_MONITOR?.pause?.();if(raf){cancelAnimationFrame(raf);raf=0;}stopCatalogThreeAutoRotate();}
 function queueCalculation(){if(calcTimer)clearTimeout(calcTimer);set('engLiveState','CALCULATING FROM INPUTS');badge('engFeasibilityBadge','UPDATING SCENARIO','sim');calcTimer=setTimeout(()=>{calcTimer=0;calculate()},180);}
 function updateLayoutDescription(){const host=$('engLayoutDescription');if(!host)return;const requested=input('engLayoutStyle')||'auto',use=input('engUse')||'residential',effective=resolveLayoutStyle(requested,use),meta=LAYOUT_STYLE_META[effective]||LAYOUT_STYLE_META['central-core'];host.textContent=(requested==='auto'?'AUTO SELECTED · ':'SELECTED · ')+meta.label+'. '+meta.description+' Schematic zones only; room fit, egress, structure and MEP are not calculated.';}
 function init(){if(!$('page-engineering'))return;updateLayoutDescription();['engFloors','engUse','engGeometry','engLayoutStyle'].forEach(id=>$(id)?.addEventListener('input',()=>{updateLayoutDescription();queueCalculation();}));['engUse','engGeometry','engLayoutStyle'].forEach(id=>$(id)?.addEventListener('change',()=>{updateLayoutDescription();updateShapeInputs();queueCalculation();}));$('tvxManualDimensionsEnabled')?.addEventListener('change',()=>{try{applyAutoAssumptions();queueCalculation();}catch(e){set('engInputMessage',String(e.message||e));}});['tvxManualDimA','tvxManualDimB','tvxManualFloorHeight','tvxManualCoverage'].forEach(id=>{const el=$(id);el?.addEventListener('input',queueCalculation);el?.addEventListener('change',()=>{if($('tvxManualDimensionsEnabled')?.checked){try{applyAutoAssumptions();}catch(e){set('engInputMessage',String(e.message||e));}}queueCalculation();});});$('engUseEarthContext')?.addEventListener('click',()=>useEarthViewCentre().catch(e=>set('engSatelliteStatus','SITE CONTEXT FAILED · '+String(e.message||e))));$('engRenderMode')?.addEventListener('change',()=>{const runtime=window.TERRAVEX_LIVE_3D_MONITOR;if(runtime)runtime.setMode(input('engRenderMode')||'glass');else if(latest)drawMassing(latest);});$('engAutoRotate')?.addEventListener('change',()=>{const runtime=window.TERRAVEX_LIVE_3D_MONITOR;if(runtime)runtime.setAutoRotate(!!$('engAutoRotate').checked);else if(latest)drawMassing(latest,!!$('engAutoRotate').checked);});$('engViewReset')?.addEventListener('click',()=>{angle=0;const runtime=window.TERRAVEX_LIVE_3D_MONITOR;if(runtime)runtime.reset();else if(latest)drawMassing(latest);});$('engCalculate')?.addEventListener('click',calculate);$('engGeometry')?.addEventListener('change',updateShapeInputs);$('engRunScenario')?.addEventListener('click',calculate);$('engReset')?.addEventListener('click',()=>{if($('tvxManualDimensionsEnabled'))$('tvxManualDimensionsEnabled').checked=false;if($('engFloors'))$('engFloors').value='8';if($('engUse'))$('engUse').value='residential';if($('engGeometry'))$('engGeometry').value='rectangle';if($('engLayoutStyle'))$('engLayoutStyle').value='auto';updateLayoutDescription();updateShapeInputs();if($('engLatitude'))$('engLatitude').value='';if($('engLongitude'))$('engLongitude').value='';satelliteContext=null;const preview=$('engSatellitePreview');if(preview){preview.replaceChildren();preview.hidden=true;}set('engSatelliteStatus','SITE NOT SELECTED · GENERIC LAND ASSUMPTIONS ONLY');calculate()});$('engExportPlanDxf')?.addEventListener('click',exportPlanDxf);$('engQuickExportPlanDxf')?.addEventListener('click',exportPlanDxf);$('engExportDxf')?.addEventListener('click',exportDxf);$('engQuickExportDxf')?.addEventListener('click',exportDxf);$('engExportCsv')?.addEventListener('click',exportCsv);$('engQuickExportCsv')?.addEventListener('click',exportCsv);$('engExportJson')?.addEventListener('click',exportJson);$('engQuickExportJson')?.addEventListener('click',exportJson);$('engExportReport')?.addEventListener('click',exportHtml);$('engQuickExportHtml')?.addEventListener('click',exportHtml);$('engQuickExportSvg')?.addEventListener('click',exportSvg);$('engOpenEarth')?.addEventListener('click',openSiteInEarth);$('engClearEarth')?.addEventListener('click',clearEarthMassing);$('engGenerateReport')?.addEventListener('click',()=>{$('engReportMonitor')?.scrollIntoView({behavior:'smooth',block:'start'});if(latest)renderReport(latest);});calculate();}
 function exportCatalogPlanDXF(){const r=calculate();if(!r)return false;const payload=buildPlanDxf(r);if(!validateDxfPayload(payload,'2d')){set('engInputMessage','2D DXF export blocked: unified plan payload did not pass DXF preflight.');return false;}return download('terravex-'+(activeCatalogDesign()?.id||'base')+'-applied-building-plan-R12-not-for-construction.dxf',payload,'application/dxf');}
 function exportCatalogMassingDXF(){const r=calculate();if(!r)return false;const payload=buildDxf(r);if(!validateDxfPayload(payload,'3d')){set('engInputMessage','3D DXF export blocked: unified massing payload did not pass DXF preflight.');return false;}return download('terravex-'+(activeCatalogDesign()?.id||'base')+'-applied-building-3d-massing-R12-not-for-construction.dxf',payload,'application/dxf');}
 window.TERRAVEX_ENGINEERING_STUDIO={enter,leave,calculate,calculateScenario,buildDxf,buildPlanDxf,buildSvg,buildHtmlReport,reportData,safetyReview,designProgram,makeAutoAssumptions,getPlanLayout,getUnifiedProjectModel,getUnifiedModelStatus,getUnifiedOutputConsistencyAudit,getFloorPlanArrangementSummary:floorPlanArrangementSummary,getCatalogMeasurementSchedule:catalogMeasurementSchedule,getCatalogDimensionSummary:dimensionSummarySvg,drawFloorPlan,drawMassing,exportCatalogPlanDXF,exportCatalogMassingDXF,plotMassingOnEarth,clearEarthMassing,useEarthViewCentre,setSiteAssessmentContext:(report)=>{satelliteContext=Object.assign({},satelliteContext||{},{siteAssessment:report||null,siteAssessmentStatus:report?.status||'CLEARED'});if(latest)renderReport(latest);return satelliteContext;},clearSiteAssessmentContext:()=>{if(satelliteContext){const next={...satelliteContext};delete next.siteAssessment;delete next.siteAssessmentStatus;satelliteContext=Object.keys(next).length?next:null;}if(latest)renderReport(latest);return satelliteContext;},getLatest:()=>latest,getSatelliteContext:()=>satelliteContext,getLive3DStatus:()=>window.TERRAVEX_LIVE_3D_MONITOR?.getStatus?.()||{version:'v146-safe-inset-footprint',loaded:false}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();


/* TERRAVEX v55 · Project type + storey background analysis.
 * Additive UI inside the existing 3D Engineering panel only.
 * This is a typology screening profile, not a site investigation, code check,
 * structural solver, fire strategy, BIM model or construction approval.
 */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(v,d=1)=>Number.isFinite(Number(v))?Number(v).toLocaleString(undefined,{maximumFractionDigits:d}):'—';
 const PROFILES={"residential":{"title":"Residential building","context":"Housing project focused on safe and comfortable dwelling, privacy, daylight, ventilation, domestic services and reliable vertical circulation.","planning":["Separate public arrival, resident access, private dwelling areas, shared amenity, waste/service and maintenance routes.","Coordinate unit mix, room daylight, cross-ventilation opportunities, acoustic privacy, balconies and accessible circulation.","Reserve a continuous stair/lift/service-core zone and align wet areas and risers vertically where feasible.","Test parking, drop-off, refuse collection, fire-appliance access and usable open space against the surveyed site and local controls."],"structure":["Compare a regular gravity and lateral-load path with the proposed core, grids, openings and façade offsets; avoid unreviewed transfer conditions.","Check floor loads for residential occupancy, partitions, water tanks, plant, balconies and any parking podium using the adopted code basis.","Assess wind/seismic response, drift, torsion, diaphragm action, foundation settlement and robustness through a qualified structural design."],"services":["Estimate domestic water demand and storage/pumping zones from occupancy and authority supply data; do not infer pressure from storey count alone.","Plan soil/waste/rainwater drainage, ventilation, electrical distribution, emergency power, telecoms, lifts and refuse handling.","Separate and maintain accessible meter, pump, electrical, fire-service and service-riser rooms."],"site":["Obtain a cadastral/topographic survey for boundary, levels, setbacks, easements, road access and adjacent-building constraints.","Investigate soil profile, groundwater, settlement potential, drainage, flood exposure and seismic site class using site-specific evidence.","Assess orientation, shading, privacy, noise, dust, prevailing wind, sun exposure and usable outdoor space."],"life":["Develop an occupancy-based fire strategy with protected escape routes, travel-distance checks, compartmentation, alarms, suppression and fire-service access.","Confirm accessible routes, stairs, lift provision, refuge/evacuation provisions and emergency lighting under the locally adopted requirements.","Verify that residential security, doors and access controls do not obstruct emergency egress."],"risks":["Podium/parking or irregular setbacks can create transfer and torsional demands that are not represented by the massing model.","Domestic water, drainage and lift demand may change materially with occupancy and vertical extent.","Noise, privacy, daylight, overheating and flood resilience need site-specific assessment."],"evidence":["Occupancy and dwelling schedule, unit mix, parking and amenity brief.","Surveyed site boundary, levels, access, setbacks and utility records.","Geotechnical investigation and groundwater/flood information.","Adopted planning, fire, accessibility, wind and seismic design basis."],"storey_focus":"Check dwelling repetition, service-riser continuity, water-pressure zoning, lift strategy and vertical fire/egress arrangements against the actual occupancy and adopted rules."},"duplex":{"title":"Duplex residential typology","context":"Two-level dwelling arrangement with internal vertical connection. The concept must distinguish the dwelling's internal stair/void from the building's required common escape and service circulation.","planning":["Map the lower and upper dwelling functions, internal stair, double-height spaces, private zones, balconies and service rooms.","Coordinate internal stair geometry, headroom, landings, guards, accessibility strategy and the effect of stair openings on usable floor area.","Keep wet rooms and service risers coordinated between levels where practicable; record any intentional offsets.","Where the selector is used for more than two storeys, clarify whether duplex units repeat vertically and document the dwelling stacking."],"structure":["Check stair and void openings, edge beams, local diaphragm continuity and load transfer around double-height spaces.","Review discontinuities, transfer members, cantilevers, balcony loads and any non-aligned walls/columns with a structural engineer.","Do not treat the internal dwelling stair as a structural system or as proof of compliant building egress."],"services":["Coordinate two-level domestic plumbing, drainage venting, electrical/data routes, smoke detection, HVAC/ventilation and acoustic separation.","Confirm water pressure, hot-water distribution and maintenance access for vertically separated rooms.","Consider separate metering or service isolation where required by the ownership/tenancy arrangement."],"site":["Verify site access, parking/drop-off, privacy between neighbouring units, daylight, drainage and flood exposure.","Obtain survey and geotechnical data before selecting foundation type or assuming a level platform."],"life":["Check escape provisions independently for each level and the whole building; do not assume one internal stair is an acceptable sole escape route.","Review protection to stair/void interfaces, smoke spread, fire detection, accessible entry and any required external/common stairs."],"risks":["Double-height voids and stair openings reduce diaphragm area and may affect structural force paths.","Repeated duplex modules above the minimum two levels need an explicit unit-stacking and ownership/egress strategy.","Stair comfort, accessibility, smoke movement and inter-floor acoustics need coordinated review."],"evidence":["Two-level room/occupancy schedule and stair/void dimensions.","Structural framing concept around openings and any transfer conditions.","Fire/egress strategy for the dwelling and host building.","Survey, geotechnical report and local planning/accessibility requirements."],"storey_focus":"The duplex minimum is two storeys in this selector. For a taller host building, identify whether duplexes repeat, how common circulation works and how each dwelling connects to independent building escape routes."},"triplex":{"title":"Triplex residential typology","context":"Three-level dwelling arrangement requiring a coordinated internal vertical route, floor openings, service continuity and a separate whole-building life-safety strategy.","planning":["Allocate the three dwelling levels (for example, public/living, private/sleeping and flexible/roof-level functions) only after the brief is confirmed.","Coordinate a continuous internal stair, landings, headroom, voids, guards and accessible alternatives where required.","Keep kitchens, bathrooms, laundry and plant aligned where possible to reduce plumbing offsets and maintenance complexity.","Define the relationship between each triplex unit, shared corridors, lifts and common areas if units are stacked in a taller building."],"structure":["Assess stair/void openings across multiple levels, diaphragm continuity, transfer demands and alignment of vertical load-bearing elements.","Check cumulative gravity, wind and seismic actions for the host building; the triplex archetype itself is not a frame analysis.","Review roof/terrace, cantilever and double-height features for local structural and waterproofing design."],"services":["Coordinate multi-level water pressure, drainage stacks, venting, electrical/data distribution, HVAC zoning and fire services.","Plan maintainable access to roof-level equipment, tanks, terraces and concealed service routes.","Review acoustic and fire separation between levels and between adjacent dwelling units."],"site":["Verify survey levels, flood levels, ground access, daylight, privacy, boundary offsets and neighbouring context.","Obtain borehole/laboratory evidence and assess foundation settlement and groundwater before foundation decisions."],"life":["Check means of escape and travel distances for all three internal levels and the host building under the adopted fire strategy.","Assess smoke spread through interconnected voids, stair protection, detection, compartmentation and accessible evacuation arrangements."],"risks":["Three connected levels can create long internal escape paths and smoke paths if voids are not carefully designed.","Service offsets, stacked wet rooms and stair openings can complicate structure and construction.","Triplex units above three storeys need a documented repeated-unit and common-circulation arrangement."],"evidence":["Three-level room schedule, section drawings and stair/void geometry.","Structural concept showing vertical alignment and diaphragm openings.","Fire and evacuation strategy covering dwelling and whole-building routes.","Survey, geotechnical information, utilities and local authority controls."],"storey_focus":"The triplex minimum is three storeys in this selector. When the overall project exceeds three storeys, clearly distinguish the three-level dwelling module from total building height and common escape arrangements."},"commercial":{"title":"Commercial / office building","context":"Flexible workplace and public-facing building requiring adaptable floor plates, occupant circulation, robust ICT, indoor environmental quality and maintainable building services.","planning":["Separate reception/public zones, work areas, meeting rooms, amenities, back-of-house, loading and service access.","Assess occupant density, workstation flexibility, collaboration rooms, accessible circulation and after-hours zoning.","Coordinate core position, floor-plate depth, daylight penetration, escape stairs and future tenant subdivision.","Reserve space for electrical/ICT rooms, risers, HVAC plant, refuse and facilities-management operations."],"structure":["Set floor loading criteria from actual office use, storage, meeting/assembly spaces, plant and any archive/server areas.","Review column grid, long-span flexibility, vibration/deflection, façade support and lateral stability.","Check future fit-out loads and penetrations so tenant changes do not undermine structural/fire systems."],"services":["Plan zoned HVAC, outdoor-air provision, controls, lighting, emergency power, lifts, ICT/data rooms and resilient connectivity.","Assess electrical demand, cooling loads and heat rejection for server/IT spaces using an equipment schedule.","Coordinate separate metering, maintainable plant access and after-hours energy control."],"site":["Study pedestrian/transit access, vehicle drop-off, deliveries, parking, loading, stormwater and emergency vehicle access.","Check solar glare, surrounding shading, wind at entrances, noise, air quality, flood and geotechnical constraints."],"life":["Determine the occupant load by actual use and prepare a fire/egress strategy for open work floors, meeting rooms and public areas.","Coordinate protected stairs, compartmentation, alarm/suppression, smoke control where required, emergency lighting and fire-service access."],"risks":["Tenant fit-out changes can alter occupancy, partitions, fire compartmentation and service loads.","High ICT/cooling demand and poor plant redundancy can create operational downtime.","Large open plates can produce long travel distances or deep-plan daylight/ventilation problems."],"evidence":["Tenant/occupancy brief, peak population and fit-out criteria.","Equipment and ICT schedule, utility capacity letters and energy-use baseline.","Fire strategy, accessibility requirements and adopted design code.","Survey, traffic/access, flood, geotechnical and local planning evidence."],"storey_focus":"As storeys increase, assess lift capacity and zoning, water-pressure zones, vertical service distribution, wind/seismic drift, smoke/fire strategy and floor-by-floor tenant separation."},"multinational":{"title":"Multinational corporate campus (civilian)","context":"Civilian multi-building office/campus concept combining workplaces, collaboration, visitor/public areas, shared amenities and campus-wide utilities. It is not a defence or operational-security layout.","planning":["Define the campus program by building, phase, occupancy, shared amenity, visitor arrival, staff movement, service yards and public interface.","Prepare a campus-wide land-use and circulation framework before fixing individual footprints.","Coordinate pedestrian routes, accessible links, emergency access, deliveries, parking and inter-building connections.","Provide phased expansion zones and identify which facilities/services are shared versus building-specific."],"structure":["Design and review each building's load path and lateral system independently; campus-level massing is not a structural model.","Assess movement joints, differential settlement and movement between linked buildings where applicable.","Check foundations, plant platforms, roof spans and façade interfaces using actual equipment and site data."],"services":["Plan campus electrical capacity, backup strategy, water storage/distribution, wastewater, stormwater, ICT/data backbone and central plant.","Map critical and non-critical loads, redundancy objectives, metering boundaries and service isolation.","Coordinate inter-building ducts/pipes/cable routes and maintain access for repair without disrupting occupied areas."],"site":["Obtain a full topographic/cadastral survey and map drainage paths, flood levels, utility corridors, easements and phasing constraints.","Assess traffic impacts, public transport, landscape/shade, heat island, ecology, noise and emergency vehicle access.","Use environmental and geotechnical investigations at building-specific footprints; regional datasets are not a substitute."],"life":["Prepare both campus-wide emergency access/assembly planning and building-by-building fire/egress strategies.","Verify occupant movement between buildings, accessible routes, fire-service access and separation distances using local requirements."],"risks":["Phased development can create temporary access, drainage, fire-route and utility-capacity conflicts.","Central plant or shared utilities can become single points of failure without a documented resilience strategy.","Connecting buildings can complicate movement joints, fire separation and evacuation."],"evidence":["Campus master brief, land ownership/boundary survey, phase plan and occupancy schedule.","Traffic/access study, drainage/flood study and utility capacity statements.","Building-specific geotechnical reports and structural design bases.","Campus emergency plan plus each building's adopted fire/accessibility requirements."],"storey_focus":"Increasing height in one or more campus buildings changes lift, fire, water, structural and construction logistics independently. Do not apply one building's storey assumptions to the entire campus."},"education":{"title":"Education building","context":"Learning environment for students, staff and visitors. The design must coordinate teaching spaces, safe crowd movement, acoustics, daylight, sanitation, accessibility and any specialist rooms.","planning":["Separate teaching/classroom, laboratory/workshop, administration, library, assembly, food, sanitation and outdoor learning/play functions.","Plan age-appropriate supervision, accessible circulation, clear wayfinding, waiting/drop-off and safe arrival/departure.","Coordinate classroom orientation, daylight/glare control, acoustic separation and flexible learning spaces.","Identify specialist room requirements (science, art, IT, workshop) before sizing ventilation, power and drainage."],"structure":["Set occupancy and floor loads by actual classroom, library shelving, assembly, laboratory and workshop use.","Assess vibration/deflection for teaching spaces, long-span halls, rooftop equipment and potential future fit-out.","Review stair and corridor crowd loads, robust guardrails and a clear structural load path."],"services":["Provide ventilation, thermal comfort, lighting, data/Wi-Fi, power, water, sanitation, drainage and safe laboratory utilities where applicable.","Plan maintenance access, water hygiene, emergency power needs and isolation for specialist teaching equipment.","Coordinate acoustic performance and fresh-air requirements with room occupancy and operating schedules."],"site":["Study school-bus/drop-off, pedestrian crossings, cycle/parking, emergency access and separation from traffic hazards.","Check outdoor shade, play areas, flood/drainage, noise, air quality, solar orientation and safe boundary interfaces.","Investigate local geology, groundwater and foundation conditions using site-specific testing."],"life":["Develop an occupancy-based fire/evacuation plan including assembly areas, accessible evacuation and safe release of children/students.","Review crowd flow at stairs, corridors, assembly spaces, gates and transitions between indoor/outdoor areas.","Confirm laboratory/workshop risk controls, alarms, emergency showers or special provisions only where the actual program requires them."],"risks":["Peak arrival/dismissal traffic and crowd surges may govern site circulation more than average daily occupancy.","Poor classroom acoustics, glare, overheating or ventilation can reduce learning quality.","Laboratories/workshops need program-specific services and safety review; the base type does not define them."],"evidence":["Student/staff numbers, age groups, timetable and room schedule.","Specialist lab/workshop equipment and utility schedule.","Traffic/drop-off and pedestrian safety study, accessibility and fire strategy.","Survey, geotechnical, drainage/flood and local education/planning requirements."],"storey_focus":"For taller education buildings, investigate safe student movement, lift/accessibility provision, crowd-flow at stairs, evacuation strategy, service distribution and operational supervision on every level."},"healthcare":{"title":"Healthcare building","context":"Healthcare facility concept requiring patient-centred circulation, clinical adjacencies, clean/dirty separation, reliable critical services and specialist infection-control and life-safety design.","planning":["Map patient, staff, visitor, clean supply, dirty utility, waste, specimen and emergency routes before arranging departments.","Separate waiting/public, consultation, treatment, diagnostics, inpatient, staff, support and restricted clinical areas as required by the actual care model.","Plan stretcher routes, patient transfer, accessible toilets, clinical observation, privacy and future equipment replacement routes.","Do not infer department sizes or clinical workflows from the generic healthcare type; obtain a room data sheet and clinical brief."],"structure":["Confirm loads for imaging equipment, medical plant, roof equipment, storage, clinical partitions and vibration-sensitive rooms.","Check equipment base/floor vibration, shielding coordination where applicable, openings, transfer loads and vertical service routes.","Structural design must account for any required operational continuity and specialist equipment constraints."],"services":["Develop clinical-grade ventilation and pressure relationships, filtration, temperature/humidity control and infection-control review.","Coordinate medical gases, vacuum, nurse call, clinical power, emergency/UPS, generator, IT, water hygiene and wastewater with qualified specialists.","Provide service redundancy and isolation for critical clinical functions; define critical loads with the operator."],"site":["Check ambulance access, drop-off, patient transport, service/delivery routes, helipad only if independently justified and approved.","Investigate flood resilience, drainage, water supply reliability, power continuity, soil/settlement and local hazard exposure.","Assess surrounding pollution/noise and maintainable expansion routes."],"life":["Prepare an operator- and authority-reviewed fire strategy including progressive horizontal evacuation where applicable, compartmentation and protected movement routes.","Review smoke control, fire alarm, suppression, emergency power, evacuation lifts/refuge arrangements and patient dependency.","Clinical evacuation and infection control require specialist healthcare design; the concept output is not a healthcare compliance check."],"risks":["Patient dependency and critical-care functions can make evacuation, backup power and service continuity highly consequential.","Imaging equipment, medical gases, pressure-controlled rooms and infection-control zoning require specialist design inputs.","Poor clean/dirty circulation or unplanned service penetrations can undermine infection control and fire compartmentation."],"evidence":["Approved clinical brief, patient/staff projections and room data sheets.","Medical-equipment schedule, shielding/medical-gas/ICT requirements and critical-load schedule.","Healthcare fire strategy, infection-control plan and authority/operator requirements.","Survey, geotechnical, flood, utility capacity and resilience reports."],"storey_focus":"As healthcare height increases, examine stretcher-capable lift capacity and redundancy, patient transfer/evacuation strategy, medical-service risers, water/fire pressure zoning and continuity of critical clinical functions."},"civic":{"title":"Civic / community building","context":"Public-facing community facility that may combine assembly, local administration, social services, learning and shared amenities; peak event occupancy can govern the layout.","planning":["Separate public service counters, assembly/community halls, offices, support rooms, public toilets, storage and loading.","Define event occupancy, simultaneous-use scenarios, waiting areas, queue management and after-hours access.","Provide inclusive wayfinding, accessible toilets, quiet rooms and a clear interface with outdoor public space.","Coordinate acoustic separation between halls, offices and adjoining residential or sensitive uses."],"structure":["Set floor loading for assembly spaces, movable seating, stages, archives, roof spans and suspended equipment.","Assess long-span hall deflection/vibration, crowd loading, roof wind uplift and lateral stability.","Keep large public openings and assembly layouts coordinated with the structural grid and egress routes."],"services":["Plan flexible HVAC/ventilation for variable occupancy, event lighting, public-address, ICT, power and accessible sanitation.","Provide maintainable plant access, emergency lighting, water supply and drainage sized to actual peak usage.","Consider acoustic treatment and energy controls for halls with intermittent use."],"site":["Assess public transport, pedestrian access, accessible drop-off, traffic/parking, emergency approach and outdoor gathering space.","Investigate noise, flood, heat/shade, drainage, soil and neighbouring land-use sensitivity."],"life":["Determine maximum assembly occupancy and size escape routes, exits and assembly management under the adopted fire strategy.","Review event crowd flows, accessible evacuation, emergency communications, fire-service access and temporary event layouts."],"risks":["Event occupancy peaks may exceed normal day-to-day use and change egress demand.","Flexible room use can invalidate a fixed occupancy or fire strategy unless change control is maintained.","Poor acoustic separation or public/service circulation overlap can disrupt operations."],"evidence":["Community brief, maximum event/assembly occupancy and simultaneous-use schedule.","Stage/AV/lighting/equipment schedule and acoustic criteria.","Fire/egress, accessibility, traffic and local authority review.","Survey, geotechnical, drainage/flood and utility capacity records."],"storey_focus":"For multi-storey public buildings, analyse event crowd distribution, vertical evacuation, lift/accessibility needs, wayfinding and the separation of simultaneous events across floors."},"hotel":{"title":"Hotel / hospitality building","context":"Guest accommodation and hospitality facility requiring repeatable room modules, guest comfort, back-of-house operations, housekeeping logistics and a coordinated fire strategy.","planning":["Separate guest arrival/reception, guestroom floors, food and beverage, meeting/assembly, amenities, housekeeping, laundry, waste and deliveries.","Coordinate room module, corridor, lift lobby, housekeeping store, linen/waste routes and guest/staff circulation.","Plan acoustic privacy, daylight, thermal comfort, accessible guestrooms and service access.","Define mixed uses (restaurant, ballroom, spa, retail) because their occupancy and service needs differ from guestrooms."],"structure":["Set loads for guestrooms, public assembly/ballroom, kitchens, plant, water storage and roof amenities by actual use.","Assess repetitive framing, corridor spans, bathroom/service penetrations, vibration and façade support.","Review podium/transfer conditions where public functions, parking or plant occur below guestrooms."],"services":["Plan domestic hot water, water pressure zones, drainage, ventilation, guestroom controls, kitchen exhaust, laundry power and ICT.","Coordinate lifts, housekeeping/service lifts, refuse, linen routes and maintenance access.","Assess backup power and continuity for life-safety, key guest services and essential plant."],"site":["Study arrival/drop-off, coach/service vehicle access, loading, traffic, landscape, views, noise, flood exposure and drainage.","Check local tourism/land-use approvals, utility capacity and site geotechnical conditions."],"life":["Prepare a guest-oriented fire/egress strategy accounting for sleeping occupants, unfamiliar wayfinding, public functions and kitchen risks.","Coordinate compartmentation, alarm/notification, suppression, smoke control, protected stairs and accessible evacuation with the authority."],"risks":["Sleeping occupancy and unfamiliar guests increase the importance of clear alarm, wayfinding and evacuation arrangements.","Kitchen, laundry, plant and event spaces introduce different fire, ventilation and servicing demands.","Room-module repetition can be disrupted by plant/transfer floors or mixed-use podium arrangements."],"evidence":["Room mix, bed count, guest/staff peak occupancy and operating model.","Food-service, laundry, event, kitchen and plant equipment schedules.","Fire strategy for sleeping and assembly occupancies; accessibility requirements.","Survey, traffic/loading, geotechnical, flood and utility capacity information."],"storey_focus":"Increasing hotel height affects guest/service lift strategy, housekeeping operations, domestic hot-water and fire-water pressure zones, guest evacuation, smoke control and vertical plant distribution."},"mixeduse":{"title":"Mixed-use building","context":"Multiple occupancies combined in one development. The project must make each use, its circulation, service demand, ownership/management and fire separation explicit.","planning":["Create a use-by-floor and use-by-zone schedule (e.g. retail, office, residential, hotel or amenity) before fixing the massing.","Separate public, resident, visitor, delivery, refuse and back-of-house routes wherever operationally necessary.","Coordinate podium/tower interfaces, loading, parking, shared amenities, service access and independent operating hours.","Document ownership, metering and management boundaries for shared cores and plant."],"structure":["Review transfer structures where grid, column or wall positions change between podium and upper uses.","Set load criteria separately for residential, retail, office, assembly, parking and plant zones.","Analyse lateral stability, torsion, drift, movement joints and robustness for the full building configuration."],"services":["Provide use-specific HVAC zoning, metering, electrical loads, water, drainage, refuse, ICT and plant access.","Separate or zone fire services, smoke control, ventilation and emergency power according to the coordinated fire strategy.","Check noise/vibration from retail, plant, parking and public areas affecting residential/hotel uses."],"site":["Study peak pedestrian/vehicle/loading flows, parking, service yards, public realm, drainage, flood and surrounding access.","Verify planning controls and utility capacities for the combined occupancy rather than one dominant use."],"life":["Obtain a coordinated fire strategy for all uses, podiums, basements, shared cores, transfer floors and separated escape routes.","Check occupant loads and evacuation assumptions for each occupancy and simultaneous-use scenario.","Confirm fire-service access, compartmentation and smoke-control interfaces with the authority."],"risks":["Transfer levels, shared cores and mixed occupancies can create complex load-path and evacuation interfaces.","Conflicting operating hours, noise, odour, deliveries and security/management boundaries can undermine building operation.","Applying a single occupancy or service assumption to all floors is not valid."],"evidence":["Use-by-floor schedule, occupancy profile and operating-hour matrix.","Structural grid/transfer concept and coordinated architectural sections.","Integrated fire strategy and authority approvals for every use.","Separate utility demand schedules, metering strategy, survey and geotechnical reports."],"storey_focus":"As height grows, mixed-use transfer floors, occupancy-specific egress, independent lift/service zones, water/fire pressure zones and service separation become increasingly important."},"ecofriendly":{"title":"Eco-friendly sustainable building","context":"Sustainable building archetype prioritising climate-responsive design, reduced operational demand, resource efficiency, healthy indoor conditions and evidence-based lifecycle performance.","planning":["Use orientation, massing, external shading, daylight and glare control before adding mechanical systems.","Assess natural-ventilation potential only where outdoor air quality, humidity, noise, security and climate make it viable.","Reserve roof/façade zones for maintainable solar systems, rainwater capture, green infrastructure and plant without assuming their yield.","Plan adaptable spaces, repair access, waste sorting and lifecycle replacement routes."],"structure":["Account for green roofs, water storage, PV arrays, shading devices, façade maintenance systems and additional dead/live loads.","Check wind uplift, drainage/ponding, attachment detailing, corrosion and maintenance access for roof/façade systems.","Assess embodied-carbon options only with verified quantities, environmental product data and a defined lifecycle boundary."],"services":["Develop a measured energy model for HVAC, lighting, plug loads, hot water and any on-site generation/storage.","Plan rainwater/greywater systems with treatment, separate plumbing, overflow, backflow prevention and maintenance controls where allowed.","Commission controls, sub-metering, indoor air quality and renewable systems; distinguish modeled from metered performance."],"site":["Study sun path, shade, wind, rainfall, flood/drainage, heat-island effects, vegetation, ecology and water availability.","Verify site soil and groundwater before green roofs, infiltration systems, trees or rainwater soakaways are specified.","Assess construction impacts, material sourcing and end-of-life/reuse pathways."],"life":["Ensure sustainability measures do not obstruct smoke ventilation, access, fire-service routes, escape paths or fire separation.","Review PV isolation, battery/fire separation, roof access, green-roof fire breaks and maintenance safety with qualified specialists."],"risks":["Passive ventilation and water reuse can fail if humidity, air quality, treatment, maintenance and user operation are not modelled.","Green roofs, tanks and PV add structural, waterproofing, drainage and wind-uplift demands.","Carbon or energy savings must be calculated from explicit baselines and verified system data, not assumed from the label."],"evidence":["Climate/weather file, energy baseline, occupancy and operating schedules.","Material quantities and verified environmental product/lifecycle data.","PV/thermal system design, water balance, drainage and maintenance plan.","Structural review of added loads and fire/electrical approval for energy-storage systems."],"storey_focus":"For taller sustainable buildings, test façade access and shading, wind-driven ventilation, vertical transport energy, water-pressure zoning, roof area per occupant and the maintainability of PV/green systems."},"civilprotection":{"title":"Civil protection & emergency logistics campus","context":"Civilian public-emergency campus for coordination, community shelter, first aid/clinic support, training and relief logistics. It excludes military-base, weapons, force-protection and combat-operational design.","planning":["Separate public coordination, training, shelter, first-aid, relief storage, loading, staff support and community welfare functions.","Define normal-operation and emergency-operation occupancy, duration, privacy, accessibility and service priorities.","Plan clear public arrival, ambulance/service access, relief vehicle circulation, pedestrian routes and safe assembly areas.","Provide storage, sorting, staging and distribution zones based on a verified relief-supply and operational schedule."],"structure":["Check occupancy and imposed loads for shelter halls, storage racks, relief goods, training spaces, roof plant and water storage.","Review robustness, wind/seismic resistance, flood exposure, foundations and maintainability for the defined hazard profile.","Identify spaces expected to remain usable after an event; resilience performance needs explicit criteria and design verification."],"services":["Define essential and non-essential loads, backup power, water storage/treatment, sanitation, communications and charging.","Plan emergency lighting, accessible toilets/showers, ventilation, wastewater, medical/first-aid support and equipment charging.","Document fuel/battery storage hazards and safe separation with qualified fire/electrical review."],"site":["Study flood depth/velocity, drainage, access routes, landslide/erosion where relevant, wind exposure and nearby hazard sources.","Verify that relief vehicle access, turning, staging and accessible pedestrian routes remain feasible during design-basis events.","Obtain local hazard, utility, soil and groundwater data; generic satellite context is not a resilience certification."],"life":["Develop an emergency occupancy and evacuation/shelter-in-place strategy with the competent civil authority.","Check fire compartments, alarm, suppression, emergency exits, accessible evacuation, crowd management and ambulance access.","Do not assume a shelter is safe for every hazard without hazard-specific shelter design and professional review."],"risks":["Ordinary building layouts may not remain functional during flood, cyclone, earthquake or prolonged utility outage.","Storage, battery/fuel, medical support and crowd occupancy can introduce distinct fire and operational risks.","Emergency capacity claims require a defined scenario, resource inventory, operating plan and verified utility autonomy."],"evidence":["Competent-authority brief, hazard scenarios, occupancy and shelter-duration requirements.","Relief inventory, storage/rack loads, logistics flow and vehicle schedule.","Resilience criteria, flood/geotechnical reports and utility continuity plan.","Fire, accessibility, public-health and emergency-operations approvals."],"storey_focus":"For multi-storey emergency facilities, assess accessible vertical movement, dependent-occupant evacuation, emergency power/water zoning, lift availability, refuge strategy and whether designated shelter functions are actually appropriate for the hazard."},"industrial":{"title":"Non-hazardous industrial building","context":"General non-hazardous production, workshop, storage or logistics building. Actual processes and equipment govern floor loads, clearances, ventilation, fire risk and utilities.","planning":["Map receiving, storage, production/workshop, dispatch, staff welfare, administration, maintenance and waste routes.","Define equipment footprints, lifting/handling routes, clear heights, loading docks, turning radii and future replacement access.","Separate pedestrian paths from material-handling and vehicle routes; provide safe maintenance clearances.","Confirm that the selected category is genuinely non-hazardous; special processes require a different professional assessment."],"structure":["Obtain vendor equipment loads, dynamic forces, anchorage, vibration and floor-flatness requirements before setting slab or foundation criteria.","Check rack/storage loads, forklifts, loading bays, roof-mounted plant, cranes/monorails if any and long-span roof actions.","Assess floor settlement, differential movement, fatigue/vibration where equipment demands it and the full lateral load path."],"services":["Design ventilation, dust/heat extraction, compressed air, electrical capacity, process water, drainage and lighting from the actual equipment schedule.","Coordinate fire detection/suppression, emergency isolation, backup systems and maintenance access based on process and stored materials.","Separate welfare/office services from production loads and provide isolation/lockout interfaces."],"site":["Study truck access, turning/queuing, loading, yards, stormwater, noise, dust, air emissions and neighbouring land-use effects.","Investigate soil bearing, settlement, groundwater and flood risk, especially beneath heavy equipment and storage areas.","Verify utility capacity, easements, environmental permits and safe pedestrian access."],"life":["Classify actual process and stored materials before selecting fire compartments, detection, suppression and hazardous-area measures.","Plan machine guarding, emergency stops, pedestrian/vehicle segregation, accessible escape and emergency response routes.","Do not treat the word 'non-hazardous' as a verified hazard classification; obtain process safety and fire review."],"risks":["Equipment loads and dynamic/vibration demands are not represented by a generic building floor plate.","Storage density, high-rack arrangements, combustible materials, dust or heat can change the fire/process risk classification.","Heavy vehicle movements and floor settlement may govern pavement/slab and foundation design."],"evidence":["Process flow, equipment vendor data, weights, operating speeds and foundation/anchorage requirements.","Storage inventory, rack layout, vehicle/forklift schedule and loading-dock requirements.","Fire/process risk review, environmental approvals and utility capacity.","Survey, geotechnical report, groundwater/flood and traffic/logistics study."],"storey_focus":"For multi-storey industrial use, verify that each floor is compatible with equipment mass, vibration, lifting/handling routes, fire separation and evacuation. Do not reuse a ground-floor slab assumption for elevated production or storage floors."}};
 const BANDS=[{"key":"low","min":1,"max":5,"label":"1–5 storeys · low-rise screening band","note":"Prioritise site fit, ground/foundation evidence, direct access, stair and accessible circulation, roof exposure and clear egress. Lift requirements and fire access must still be checked against the adopted local rules; they are not inferred from this band."},{"key":"mid","min":6,"max":15,"label":"6–15 storeys · mid-rise screening band","note":"Add explicit vertical-circulation and lift-capacity studies, domestic/fire-water pressure zoning, riser continuity, wind/seismic drift assessment, fire-service access and floor-by-floor evacuation review."},{"key":"high","min":16,"max":30,"label":"16–30 storeys · high-rise screening band","note":"Require a coordinated lateral-system and dynamic-response design basis, drift/comfort checks, foundation/settlement analysis, lift zoning/capacity, smoke/fire strategy and staged construction/logistics planning."},{"key":"veryhigh","min":31,"max":60,"label":"31–60 storeys · very-tall screening band","note":"Plan specialist wind engineering, structural dynamics, core/lateral-system coordination, movement/settlement effects, vertical transport zoning, fire/evacuation strategy, water/pump zones and construction-method review."},{"key":"special","min":61,"max":100,"label":"61–100 storeys · specialist-height screening band","note":"This is a specialist-height project. Obtain project-specific wind and dynamic studies (including wind-tunnel testing where required), advanced structural/geotechnical review, fire and evacuation engineering, lift/transport simulation and independent multi-discipline peer review."}];
 const COMMON_EVIDENCE=[
  'Signed cadastral/topographic survey: boundary, levels, coordinates, access, easements and neighbouring constraints.',
  'Site-specific geotechnical investigation: boreholes/CPT or SPT as appropriate, laboratory results, groundwater and interpreted design parameters.',
  'Hazard and environmental basis: adopted wind/seismic parameters, flood/drainage, climate, noise and any site-specific hazard study.',
  'Applicable authority basis: current adopted building/planning/fire/accessibility requirements, land use, setbacks, FAR, coverage and height limits.',
  'Utility and operations evidence: confirmed water, sewer, electricity, telecoms, access, occupancy, equipment and maintenance requirements.'
 ];
 function bandFor(floors){return BANDS.find(b=>floors>=b.min&&floors<=b.max)||null;}
 function list(items){return '<ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';}
 function section(title,items,tag='SCREENING ITEMS'){
  return '<section class="eng-bg-section"><div class="eng-bg-section-head"><h4>'+esc(title)+'</h4><span>'+esc(tag)+'</span></div>'+list(items)+'</section>';
 }
 function renderBlocked(host,message){
  host.innerHTML='<div class="eng-bg-heading"><div><span class="eng-bg-eyebrow">PROJECT BACKGROUND ANALYSIS</span><h3>Analysis is currently blocked</h3><p>'+esc(message)+'</p></div><span class="eng-bg-status blocked">INPUT / ENGINE BLOCKED</span></div><div class="eng-bg-blocker">No missing value has been guessed. Correct the project type/storey input or restore the existing engineering engine; the existing calculation remains authoritative.</div>';
 }
 function render(){
  const host=$('engProjectBackgroundAnalysis');if(!host)return;
  const floorsRaw=$('engFloors')?.value??'';
  const use=$('engUse')?.value||'residential';
  const geometry=$('engGeometry')?.value||'rectangle';
  const floors=Number(floorsRaw);
  const p=PROFILES[use];
  if(!p){renderBlocked(host,'The selected typology is not in the existing 13-type project selector. No fallback type has been substituted.');return;}
  if(floorsRaw===''||!Number.isInteger(floors)||floors<1||floors>100){renderBlocked(host,'Enter a whole-number storey count from 1 to 100.');return;}
  if((use==='duplex'&&floors<2)||(use==='triplex'&&floors<3)){renderBlocked(host,p.title+' requires at least '+(use==='duplex'?2:3)+' storeys in the existing selector.');return;}
  const api=window.TERRAVEX_ENGINEERING_STUDIO;
  if(!api||typeof api.makeAutoAssumptions!=='function'){renderBlocked(host,'The existing TERRAVEX_ENGINEERING_STUDIO API is not available. No independent replacement calculation has been attempted.');return;}
  let a;
  try{a=api.makeAutoAssumptions(floors,use,geometry);}catch(e){renderBlocked(host,String(e?.message||e));return;}
  const band=bandFor(floors);
  if(!band){renderBlocked(host,'No storey screening band is defined for this input.');return;}
  const latest=typeof api.getLatest==='function'?api.getLatest():null;
  const latestMatches=Boolean(latest&&Number(latest.floors)===floors&&latest.buildingUse===use);
  const h=floors*Number(a.floorHeight);
  const specific=[p.storey_focus,band.note];
  const stats=[
   ['PROJECT TYPE',p.title,'Selected from the existing project-type selector'],
   ['STOREYS',String(floors),'User-entered input'],
   ['STOREY SCREENING BAND',band.label,'Internal planning band only · not a legal height classification'],
   ['CONCEPT HEIGHT',fmt(h,2)+' m','Storeys × typology floor-to-floor assumption'],
   ['TYPICAL FLOOR PLATE',fmt(a.floorPlate,1)+' m²','Existing typology heuristic · not surveyed'],
   ['AUTO SITE AREA',fmt(a.plotArea,1)+' m²','Derived from floor plate and assumed coverage']
  ];
  const meta='<div class="eng-bg-meta">'+stats.map(s=>'<div><small>'+esc(s[0])+'</small><b>'+esc(s[1])+'</b><span>'+esc(s[2])+'</span></div>').join('')+'</div>';
  const status=latestMatches?'BASE CONCEPT CALCULATED · SCREENING ONLY':'BACKGROUND PROFILE ACTIVE · BASE CALCULATION PENDING';
  const scope='<div class="eng-bg-scope"><b>ANALYSIS BASIS</b><span>'+esc(p.context)+'</span><p>Typology guidance is generated from the selected project type and storey count. The plot/floor-plate/height values above come from the existing Terravex typology heuristic. They are assumptions, not measurements, verified code limits or structural results.</p><div class="eng-bg-status-row"><span>13 / 13 EXISTING TYPES COVERED</span><span>NO SITE INVESTIGATION IMPORTED</span><span>NO STRUCTURAL SOLVER RUN</span></div></div>';
  const specialRisks=p.risks.concat(specific);
  const evidence=p.evidence.concat(COMMON_EVIDENCE);
  const boundaries=[
   'Soil profile, allowable bearing pressure, settlement, liquefaction, groundwater and pile capacity: REQUIRES_EXTERNAL_DATA.',
   'Structural members, reinforcement, wind/seismic response, drift, diaphragm, connections and foundations: REQUIRES_PROFESSIONAL_REVIEW.',
   'Fire engineering, accessibility, occupancy classification and local code compliance: REQUIRES_PROFESSIONAL_REVIEW.',
   'Detailed MEP sizing, energy performance, cost/market rates, construction BOQ and permit drawings: NOT CALCULATED by this background profile.'
  ];
  host.innerHTML='<div class="eng-bg-heading"><div><span class="eng-bg-eyebrow">PROJECT BACKGROUND ANALYSIS / DYNAMIC TYPOLOGY SCREEN</span><h3>'+esc(p.title)+' · '+floors+' storeys</h3><p>Profile changes with the existing PROJECT TYPE & STOREY INPUT controls.</p></div><span class="eng-bg-status">'+esc(status)+'</span></div>'+
   meta+scope+
   '<div class="eng-bg-grid">'+
    section('01 · Functional planning & adjacency',p.planning)+
    section('02 · Structural system & storey implications',p.structure,'NO MEMBER DESIGN')+
    section('03 · Building services & utilities',p.services)+
    section('04 · Site, soil & environment',p.site,'SITE EVIDENCE REQUIRED')+
    section('05 · Fire, access & life safety',p.life,'PROFESSIONAL REVIEW')+
    section('06 · Typology-specific risk register',specialRisks,'ISSUES TO RESOLVE')+
   '</div>'+
   '<div class="eng-bg-band"><div><small>STOREY-DEPENDENT BACKGROUND</small><h4>'+esc(band.label)+'</h4></div><p>'+esc(band.note)+'</p></div>'+
   '<div class="eng-bg-evidence">'+section('07 · Minimum evidence package before design development',evidence,'NOT SUPPLIED / NOT VERIFIED')+'</div>'+
   '<div class="eng-bg-boundaries"><b>EXACT STATUS & ACCEPTANCE BOUNDARY</b>'+list(boundaries)+'<small>Background profile status: IMPLEMENTED AS TYPOLOGY SCREENING ONLY. It is not a verified structural, geotechnical, fire, code, BIM or construction design.</small></div>';
 }
 let timer=0;
 function queue(){if(timer)clearTimeout(timer);timer=setTimeout(()=>{timer=0;render();},260);}
 function init(){
  if(!$('page-engineering')||!$('engProjectBackgroundAnalysis'))return;
  ['engFloors','engUse','engGeometry','engLayoutStyle'].forEach(id=>{
   const e=$(id);if(e){e.addEventListener('input',queue);e.addEventListener('change',queue);}
  });
  ['engRunScenario','engCalculate','engReset'].forEach(id=>$(id)?.addEventListener('click',()=>setTimeout(render,280)));
  render();
 }
 window.TERRAVEX_PROJECT_BACKGROUND_ANALYSIS={
  release:'v55',
  coverage:Object.keys(PROFILES),
  render,
  getProfile:key=>PROFILES[key]||null,
  getStoreyBand:bandFor
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* TERRAVEX v56 · Global Engineering Knowledge Library (additive, existing Engineering Studio only).
 * Metadata-first reference registry. No copyrighted textbook or standards content is copied or ingested.
 * Offline search is keyword/metadata based; semantic embeddings and remote full-text retrieval are not connected.
 */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const STORE_KEY='terravex.engineering.knowledge.v1';
 const DISCIPLINES=[
  ['civil-structural','Civil & Structural Engineering'],['architecture-building','Architectural & Building Engineering'],['mechanical-automotive','Mechanical & Automotive Engineering'],['electrical-electronic','Electrical & Electronic Engineering'],['computer-software-ai','Computer, Software & AI Engineering'],['chemical-process','Chemical & Process Engineering'],['aerospace-aeronautical','Aerospace & Aeronautical Engineering'],['marine-naval','Marine & Naval Engineering'],['industrial-manufacturing','Industrial & Manufacturing Engineering'],['materials-metallurgical','Materials & Metallurgical Engineering'],['environmental-water','Environmental & Water Engineering'],['geotechnical-geological','Geotechnical & Geological Engineering'],['mining-petroleum','Mining & Petroleum Engineering'],['energy-nuclear','Energy & Nuclear Engineering'],['biomedical','Biomedical Engineering'],['agricultural','Agricultural Engineering'],['transportation-infrastructure','Transportation & Infrastructure Engineering'],['robotics-mechatronics','Robotics, Mechatronics & Automation'],['math-physics','Mathematics, Physics & Applied Engineering Sciences']
 ];
 const D=Object.fromEntries(DISCIPLINES);
 const SOURCES=[
  {id:'openstax-up1',type:'textbook',title:'University Physics Volume 1',authors:'William Moebs; Samuel J. Ling; Jeff Sanny',publisher:'OpenStax / Rice University',edition:'Volume 1; no edition label stated on source page',year:'2016-09-19',url:'https://openstax.org/books/university-physics-volume-1/pages/preface',license:'CC BY-NC-SA 4.0; prior written permission is required before LLM / generative-AI ingestion',access:'Free web/PDF access; title-specific terms apply',disciplines:['math-physics','mechanical-automotive','civil-structural','electrical-electronic','robotics-mechatronics','aerospace-aeronautical'],tags:['mechanics','dynamics','energy','waves','oscillations','physics','electromagnetism'],summary:'Calculus-based university physics reference. Metadata and the source link only; no textbook text, figures or problem sets are imported.',verification:'VERIFIED_METADATA_ONLY',rights:'DO_NOT_INGEST_TO_AI_WITHOUT_PRIOR_WRITTEN_PERMISSION',chapters:[],lastVerified:'2026-11-27'},
  {id:'openstax-up2',type:'textbook',title:'University Physics Volume 2',authors:'Samuel J. Ling; William Moebs; Jeff Sanny',publisher:'OpenStax / Rice University',edition:'Volume 2; no edition label stated on source page',year:'2016-10-06',url:'https://openstax.org/books/university-physics-volume-2/pages/preface',license:'CC BY-NC-SA 4.0; prior written permission is required before LLM / generative-AI ingestion',access:'Free web/PDF access; title-specific terms apply',disciplines:['math-physics','electrical-electronic','mechanical-automotive','energy-nuclear','chemical-process'],tags:['thermodynamics','electricity','magnetism','circuits','heat','physics'],summary:'Calculus-based treatment including thermodynamics, electricity and magnetism. Metadata link only; no source text imported.',verification:'VERIFIED_METADATA_ONLY',rights:'DO_NOT_INGEST_TO_AI_WITHOUT_PRIOR_WRITTEN_PERMISSION',chapters:[],lastVerified:'2026-11-27'},
  {id:'openstax-calculus1',type:'textbook',title:'Calculus Volume 1',authors:'Gilbert Strang; Edwin “Jed” Herman',publisher:'OpenStax / Rice University',edition:'Volume 1; no edition label stated on source page',year:'2016-03-30',url:'https://openstax.org/books/calculus-volume-1/pages/preface',license:'CC BY-NC-SA 4.0; prior written permission is required before LLM / generative-AI ingestion',access:'Free web/PDF access; title-specific terms apply',disciplines:['math-physics','civil-structural','mechanical-automotive','electrical-electronic','chemical-process','aerospace-aeronautical','robotics-mechatronics'],tags:['calculus','derivatives','integration','differential equations','mathematics','numerical methods'],summary:'Calculus fundamentals. Only verified table-of-contents labels are indexed below; no textbook prose is extracted.',verification:'VERIFIED_METADATA_AND_TOC',rights:'DO_NOT_INGEST_TO_AI_WITHOUT_PRIOR_WRITTEN_PERMISSION',chapters:['Functions and Graphs','Limits','Derivatives','Applications of Derivatives','Integration','Applications of Integration'],lastVerified:'2026-11-27'},
  {id:'openstax-chem2e',type:'textbook',title:'Chemistry 2e',authors:'Paul Flowers; Klaus Theopold; Richard Langley; William R. Robinson',publisher:'OpenStax / Rice University',edition:'Second edition (2e)',year:'2019-02-14',url:'https://openstax.org/books/chemistry-2e/pages/preface',license:'CC BY-NC-SA 4.0; prior written permission is required before LLM / generative-AI ingestion',access:'Free web/PDF access; title-specific terms apply',disciplines:['chemical-process','materials-metallurgical','environmental-water','biomedical','energy-nuclear','agricultural'],tags:['chemistry','chemical reactions','materials','thermochemistry','electrochemistry'],summary:'General chemistry foundations relevant to process, materials, environmental and biomedical engineering. Metadata only.',verification:'VERIFIED_METADATA_ONLY',rights:'DO_NOT_INGEST_TO_AI_WITHOUT_PRIOR_WRITTEN_PERMISSION',chapters:[],lastVerified:'2026-11-27'},
  {id:'mit-ocw',type:'course-collection',title:'MIT OpenCourseWare — Engineering & Science course materials',authors:'Course instructors vary by subject and offering',publisher:'Massachusetts Institute of Technology',edition:'Per-course syllabus, notes, assignments and publication revision',year:'Continuously updated collection; check individual course',url:'https://ocw.mit.edu/',license:'CC BY-NC-SA 4.0 is the stated OCW reuse licence; third-party course-pack/readings and excluded items are not covered',access:'Free course-material browsing; not university credit',disciplines:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','computer-software-ai','chemical-process','aerospace-aeronautical','industrial-manufacturing','materials-metallurgical','math-physics','robotics-mechatronics'],tags:['university curricula','lecture notes','assignments','mechanics','materials','systems','engineering design'],summary:'Course-level curriculum and teaching-material index. Reuse must follow MIT attribution, non-commercial and share-alike terms plus each item’s exclusions.',verification:'VERIFIED_COLLECTION_TERMS',rights:'PER_COURSE_AND_ITEM_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'open-textbook-library',type:'book-collection',title:'Open Textbook Library',authors:'Authors vary by book',publisher:'University of Minnesota / Open Education Network',edition:'Per-title edition and revision',year:'Collection; check each book record',url:'https://open.umn.edu/opentextbooks/books',license:'Per-title open licence; collection accepts CC and GNU licences other than CC NoDerivatives; verify each title',access:'Open full-book downloads when available',disciplines:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','computer-software-ai','chemical-process','industrial-manufacturing','materials-metallurgical','environmental-water','math-physics'],tags:['open textbooks','engineering education','chapter indexing','OER'],summary:'Discovery catalogue rather than a single textbook. Record each selected title, named author, edition, year and licence separately before reuse.',verification:'VERIFIED_COLLECTION_CRITERIA',rights:'PER_TITLE_LICENCE_REQUIRED',chapters:[],lastVerified:'2026-11-27'},
  {id:'engineering-libretexts',type:'book-collection',title:'Engineering LibreTexts',authors:'Chapter and book authors vary',publisher:'LibreTexts',edition:'Per-page / per-book revision',year:'Continuously updated; check page history',url:'https://eng.libretexts.org/',license:'Per-page licence and third-party content vary; inspect the individual page licence and attribution before reuse',access:'Open web reading for many pages',disciplines:['civil-structural','mechanical-automotive','electrical-electronic','chemical-process','materials-metallurgical','environmental-water','geotechnical-geological','industrial-manufacturing','math-physics'],tags:['engineering textbooks','mechanics','materials','transport','fluids','thermodynamics','process engineering'],summary:'Chapter-level discovery source. No blanket licence is assumed; keep each page’s authorship and rights record.',verification:'VERIFIED_PORTAL_ONLY',rights:'PER_PAGE_LICENCE_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'nasa-ntrs',type:'research-repository',title:'NASA Technical Reports Server (NTRS)',authors:'NASA and funded research authors; record-specific',publisher:'National Aeronautics and Space Administration',edition:'Report / paper / dataset record version',year:'Continuously updated repository',url:'https://ntrs.nasa.gov/',license:'Publicly available subset plus registered records; item-level copyright and reuse terms must be checked',access:'Public metadata and many full-text records',disciplines:['aerospace-aeronautical','mechanical-automotive','materials-metallurgical','computer-software-ai','robotics-mechatronics','energy-nuclear','math-physics'],tags:['aerodynamics','flight','propulsion','structures','materials','space systems','research data'],summary:'NASA-funded or NASA-created technical literature, reports, papers, images and technical media. Repository presence is not a blanket reuse licence.',verification:'VERIFIED_REPOSITORY_SCOPE',rights:'ITEM_LEVEL_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'nist-publications',type:'technical-publication-index',title:'NIST Publications',authors:'NIST authors and co-authors; record-specific',publisher:'National Institute of Standards and Technology',edition:'Publication series / individual paper edition',year:'Continuously updated index',url:'https://www.nist.gov/publications',license:'Public access policy applies; some records link to publisher-controlled/paywalled works; inspect item rights',access:'Metadata; accessible manuscripts where available',disciplines:['materials-metallurgical','architecture-building','civil-structural','electrical-electronic','computer-software-ai','industrial-manufacturing','chemical-process','biomedical','math-physics'],tags:['measurement','materials','metrology','building science','cybersecurity','manufacturing','standards research'],summary:'Authoritative NIST publication index; not every linked publication is open full text.',verification:'VERIFIED_REPOSITORY_SCOPE',rights:'ITEM_LEVEL_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'usace-engineer-manuals',type:'engineering-manual-collection',title:'USACE Engineer Manuals and official publications',authors:'U.S. Army Corps of Engineers; manual authoring offices vary',publisher:'Headquarters, U.S. Army Corps of Engineers',edition:'Use current listed publication number, issue date and latest review',year:'Continuously maintained official repository',url:'https://www.publications.usace.army.mil/USACE-Publications/Engineer-Manuals/',license:'Publicly accessible official government documents; confirm document-specific notice and third-party content before redistribution',access:'Official PDF repository',disciplines:['civil-structural','geotechnical-geological','environmental-water','materials-metallurgical','industrial-manufacturing','transportation-infrastructure','chemical-process'],tags:['geotechnical investigations','foundations','water systems','coastal engineering','construction quality','structural monitoring'],summary:'Official Engineer Manual index. Individual manual dates and revisions matter; older manuals must not be assumed current.',verification:'VERIFIED_OFFICIAL_REPOSITORY',rights:'DOCUMENT_REVISION_AND_RIGHTS_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'usace-hec',type:'technical-manual-collection',title:'USACE Hydrologic Engineering Center publications',authors:'Hydrologic Engineering Center authors; record-specific',publisher:'U.S. Army Corps of Engineers — Hydrologic Engineering Center',edition:'Per-manual / software version',year:'Continuously maintained catalogue',url:'https://www.hec.usace.army.mil/publications/hec.aspx',license:'Downloadable official technical publications; verify item-specific notices and software version/licence',access:'Public documents and software documentation',disciplines:['environmental-water','civil-structural','transportation-infrastructure','geotechnical-geological','agricultural'],tags:['hydrology','hydraulics','flood modelling','reservoirs','water resources','HEC-RAS','HEC-HMS'],summary:'Hydrologic engineering software documentation, procedures, reports and training publications; model inputs and boundary conditions still require local validation.',verification:'VERIFIED_OFFICIAL_REPOSITORY',rights:'ITEM_AND_SOFTWARE_VERSION_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'fhwa-hydraulics',type:'technical-manual-and-software',title:'FHWA Hydraulic Engineering publications and software',authors:'Federal Highway Administration and named technical authors',publisher:'U.S. Department of Transportation — FHWA',edition:'Per-publication / software release',year:'Per record',url:'https://www.fhwa.dot.gov/engineering/hydraulics/software.cfm',license:'FHWA software at this index is stated as public domain; third-party software and linked documents may have separate terms',access:'Public downloads; external tool terms may differ',disciplines:['civil-structural','transportation-infrastructure','environmental-water','geotechnical-geological'],tags:['bridge hydraulics','culverts','drainage','scour','river engineering','highways'],summary:'FHWA identifies software responsibility and independent cross-check obligations. Tool output is not proof of correct application.',verification:'VERIFIED_OFFICIAL_SCOPE',rights:'FHWA_SOFTWARE_PUBLIC_DOMAIN_THIRD_PARTY_EXCEPTIONS',chapters:[],lastVerified:'2026-11-27'},
  {id:'usgs-pubs',type:'research-repository',title:'USGS Publications Warehouse',authors:'U.S. Geological Survey authors and co-authors; record-specific',publisher:'U.S. Geological Survey',edition:'Report series / journal / book chapter version',year:'More than a century of indexed publications',url:'https://pubs.usgs.gov/',license:'USGS-authored publications are generally provided free; third-party publications in the catalogue may require subscription or purchase',access:'Public authoritative catalogue; full text varies',disciplines:['geotechnical-geological','environmental-water','mining-petroleum','energy-nuclear','civil-structural','agricultural'],tags:['geology','hydrogeology','earth science','minerals','water resources','natural hazards'],summary:'Authoritative index for USGS peer-reviewed scientific publications. Not every cited third-party item has free full text.',verification:'VERIFIED_REPOSITORY_SCOPE',rights:'USGS_VS_THIRD_PARTY_ITEM_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'doe-osti',type:'research-repository',title:'DOE Office of Scientific and Technical Information (OSTI.GOV)',authors:'DOE-funded researchers and organisations; record-specific',publisher:'U.S. Department of Energy — Office of Scientific and Technical Information',edition:'Report / paper / dataset / software version',year:'75+ years of indexed R&D; continuously updated',url:'https://www.osti.gov/',license:'Public discovery and public-access records; article, dataset and software rights remain item-specific',access:'Public metadata and many open research outputs',disciplines:['energy-nuclear','materials-metallurgical','chemical-process','electrical-electronic','mechanical-automotive','computer-software-ai','environmental-water','industrial-manufacturing','math-physics'],tags:['energy','nuclear','materials','battery','renewables','computational science','process systems'],summary:'DOE research repository for reports, papers, datasets, software, patents and theses. Use record-level rights and version details.',verification:'VERIFIED_REPOSITORY_SCOPE',rights:'ITEM_LEVEL_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'nrel-pubs',type:'research-repository',title:'National Renewable Energy Laboratory Publications',authors:'NREL researchers and collaborators; record-specific',publisher:'National Renewable Energy Laboratory',edition:'Technical report / paper revision',year:'Continuously updated; recent publications indexed',url:'https://nrel.sitefinity.cloud/research/publications',license:'Full text when available; individual publisher and report rights must be checked',access:'Citations and full text where available',disciplines:['energy-nuclear','electrical-electronic','mechanical-automotive','materials-metallurgical','environmental-water','computer-software-ai','industrial-manufacturing','agricultural'],tags:['solar','wind','storage','grid','energy systems','manufacturing','geothermal','hydrogen'],summary:'Research publications covering renewable energy, grid integration, storage and related technologies.',verification:'VERIFIED_REPOSITORY_SCOPE',rights:'ITEM_LEVEL_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'iaea-standards',type:'safety-standard-collection',title:'IAEA Safety Standards and Nuclear Security Series',authors:'International Atomic Energy Agency; technical committees and named contributors',publisher:'International Atomic Energy Agency',edition:'Use publication number, revision and current collection entry',year:'Continuously updated collection',url:'https://nucleus-apps.iaea.org/nss-oui/collections/PublishedCollections',license:'Public PDF/e-version access for the cited collection; reproduction and item rights must be checked',access:'Online e-versions and PDF access',disciplines:['energy-nuclear','chemical-process','materials-metallurgical','environmental-water','civil-structural','computer-software-ai'],tags:['nuclear safety','radiation protection','safety case','materials','risk analysis'],summary:'Safety fundamentals, requirements and guides. They are not substitutes for national nuclear regulator requirements or facility-specific licensing.',verification:'VERIFIED_COLLECTION_ACCESS',rights:'PUBLIC_ACCESS_REUSE_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'imo-publications',type:'licensed-standard-and-manual-collection',title:'IMO Publications and ePublications',authors:'International Maritime Organization; committee and expert contributors',publisher:'International Maritime Organization',edition:'Current publication list gives title-specific edition and year',year:'Continuously updated; item edition required',url:'https://www.imo.org/en/publications/pages/home.aspx',license:'IMO sales publications are copyrighted; purchase or written permission is required for reuse/reproduction',access:'Official catalogue; digital purchase/subscription',disciplines:['marine-naval','transportation-infrastructure','environmental-water','mechanical-automotive','electrical-electronic','chemical-process'],tags:['ship design','maritime safety','MARPOL','navigation','machinery','marine pollution'],summary:'Official international maritime publication catalogue. Current edition must be checked before relying on a code or convention.',verification:'VERIFIED_COPYRIGHT_POLICY_AND_CATALOGUE',rights:'REQUIRES_LICENSE',chapters:[],lastVerified:'2026-11-27'},
  {id:'faa-guidance',type:'technical-guidance-collection',title:'FAA Advisory Circulars, Orders and technical guidance',authors:'Federal Aviation Administration; issuing office per document',publisher:'U.S. Federal Aviation Administration',edition:'Current advisory circular / order revision',year:'Per document; current index maintained',url:'https://www.faa.gov/guidance',license:'Government guidance access; check the exact document for reproduction rights and legal status',access:'Current searchable guidance index',disciplines:['aerospace-aeronautical','transportation-infrastructure','mechanical-automotive','electrical-electronic','computer-software-ai'],tags:['aircraft','airworthiness','airport design','avionics','flight safety'],summary:'FAA guidance page states Advisory Circulars are generally non-regulatory unless incorporated by reference; do not label guidance as law.',verification:'VERIFIED_OFFICIAL_GUIDANCE_SCOPE',rights:'DOCUMENT_STATUS_AND_RIGHTS_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'fda-medical-guidance',type:'regulatory-guidance-collection',title:'FDA Medical Device Guidance Documents',authors:'U.S. Food and Drug Administration; issuing centre per document',publisher:'U.S. Food and Drug Administration',edition:'Current guidance revision; check document history',year:'Continuously updated index',url:'https://www.fda.gov/medical-devices/device-advice-comprehensive-regulatory-assistance/guidance-documents-medical-devices-and-radiation-emitting-products',license:'Public guidance access; item-level rights apply. Guidance describes FDA policy/interpretation and is not itself binding law',access:'Public searchable index',disciplines:['biomedical','computer-software-ai','electrical-electronic','materials-metallurgical','industrial-manufacturing'],tags:['medical devices','device software','verification','validation','risk management','biocompatibility'],summary:'Use alongside binding statutes, regulations, recognized consensus standards and jurisdiction-specific regulatory advice.',verification:'VERIFIED_OFFICIAL_GUIDANCE_SCOPE',rights:'DOCUMENT_STATUS_AND_RIGHTS_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'fao-irrigation',type:'technical-publication-collection',title:'FAO Irrigation and Agricultural Water Management publications',authors:'Food and Agriculture Organization authors and contributors; record-specific',publisher:'Food and Agriculture Organization of the United Nations',edition:'Per-publication edition / year',year:'Collection; individual records show issue year',url:'https://www.fao.org/land-water/water/agricultural-water-management/irrigation/en',license:'FAO publication terms vary by item; inspect the exact publication rights and required attribution',access:'Publication pages and selected free reports',disciplines:['agricultural','environmental-water','civil-structural','energy-nuclear','industrial-manufacturing'],tags:['irrigation','water productivity','agricultural pumps','solar irrigation','soil-water'],summary:'Agricultural water use, irrigation systems and water-productivity literature. Site data and local agronomic practices remain necessary.',verification:'VERIFIED_COLLECTION_SCOPE',rights:'PER_ITEM_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'niosh-mining',type:'research-repository',title:'NIOSH Mining Program research and publications',authors:'NIOSH Mining Program authors; report-specific',publisher:'U.S. Centers for Disease Control and Prevention — NIOSH',edition:'Publication number / report revision',year:'Continuously updated research catalogue',url:'https://www.cdc.gov/niosh/mining/about/',license:'Public research pages and reports; verify publication-level rights and third-party figures',access:'Public research and report pages',disciplines:['mining-petroleum','geotechnical-geological','mechanical-automotive','electrical-electronic','computer-software-ai','industrial-manufacturing','materials-metallurgical'],tags:['mine safety','ground stress','dust','ventilation','mine machinery','occupational health'],summary:'Mining safety and health research, including geotechnical stress and equipment-related topics. Not a mine design code.',verification:'VERIFIED_RESEARCH_PROGRAM_SCOPE',rights:'ITEM_LEVEL_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'bn-bnc-2020',type:'building-code',title:'Bangladesh National Building Code 2020 (BNBC 2020)',authors:'Government of Bangladesh; technical authorship as stated in the official publication',publisher:'Ministry of Housing and Public Works / Government of Bangladesh',edition:'2020 Gazette edition; check amendments and authority notices',year:'2020',url:'https://www.dpp.gov.bd/bgpress/index.php/document/get_extraordinary/39201',license:'Official gazette/publication access; app does not assume unrestricted reproduction rights; verify official terms and amendments',access:'Official Gazette link; HBRI resource also referenced in app',disciplines:['civil-structural','architecture-building','geotechnical-geological','transportation-infrastructure','electrical-electronic','environmental-water'],tags:['building code','Bangladesh','structural design basis','fire','planning','loads'],summary:'Bangladesh jurisdiction reference. A code edition must be checked against amendments, local authority requirements and project applicability before design use.',verification:'VERIFIED_EXISTING_APP_REFERENCE_LINK',rights:'OFFICIAL_TEXT_REUSE_AND_CURRENTNESS_CHECK',chapters:[],lastVerified:'2026-11-27'},
  {id:'astm-standards',type:'licensed-standards-catalogue',title:'ASTM International Standards and Technical Publications',authors:'Committee authors vary by standard',publisher:'ASTM International',edition:'Standard designation and current revision required',year:'Per standard',url:'https://www.astm.org/',license:'Copyrighted standards, test methods, journals, books and manuals; permissions/licences required for reproduction',access:'Catalogue; purchase/subscription and permissions',disciplines:['materials-metallurgical','civil-structural','mechanical-automotive','chemical-process','industrial-manufacturing','biomedical'],tags:['material testing','concrete','steel','polymers','corrosion','quality control'],summary:'Standards catalogue and source-of-truth for the exact purchased standard. Do not store or reproduce standard clauses without permission.',verification:'VERIFIED_COPYRIGHT_POLICY',rights:'REQUIRES_LICENSE',chapters:[],lastVerified:'2026-11-27'},
  {id:'asme-codes',type:'licensed-code-catalogue',title:'ASME Codes, Standards and technical publications',authors:'ASME committees; named contributors per document',publisher:'The American Society of Mechanical Engineers',edition:'Code / standard edition, addenda and errata required',year:'Per code edition',url:'https://www.asme.org/codes-standards/publications-information',license:'Copyrighted standards and publications; purchase and reproduction permission terms apply',access:'Official catalogue; licensed/purchased access',disciplines:['mechanical-automotive','chemical-process','energy-nuclear','materials-metallurgical','industrial-manufacturing','marine-naval'],tags:['pressure vessels','piping','boilers','mechanical design','manufacturing','nuclear components'],summary:'Use exact current code edition, addenda and interpretations; do not infer a design rule from a catalogue record.',verification:'VERIFIED_COPYRIGHT_AND_CATALOGUE',rights:'REQUIRES_LICENSE',chapters:[],lastVerified:'2026-11-27'},
  {id:'ieee-standards',type:'licensed-standards-catalogue',title:'IEEE Standards Association',authors:'IEEE standards working groups; committee authorship varies',publisher:'IEEE Standards Association',edition:'Standard designation, amendment and year required',year:'Per standard',url:'https://standards.ieee.org/access-standards/',license:'IEEE owns copyright; selected GET/Reading Room items may be read under specific terms; redistribution requires permission',access:'Purchase, subscription and selected free reading pathways',disciplines:['electrical-electronic','computer-software-ai','robotics-mechatronics','biomedical','industrial-manufacturing','transportation-infrastructure'],tags:['electrical systems','communications','cybersecurity','robotics','medical device communication','AI'],summary:'Standards discovery and access options. Free-to-read availability does not imply free redistribution or bulk ingestion.',verification:'VERIFIED_ACCESS_AND_COPYRIGHT_SCOPE',rights:'ITEM_LEVEL_ACCESS_AND_REUSE_REVIEW',chapters:[],lastVerified:'2026-11-27'},
  {id:'iso-standards',type:'licensed-standards-catalogue',title:'ISO Standards and Online Browsing Platform',authors:'ISO technical committees; authoring groups vary',publisher:'International Organization for Standardization',edition:'Exact ISO designation and current edition required',year:'Per standard',url:'https://www.iso.org/standards.html',license:'ISO standards are copyrighted; the Online Browsing Platform provides limited previews; purchased files carry copyright terms',access:'Catalogue and limited preview; purchase for full text',disciplines:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','computer-software-ai','chemical-process','industrial-manufacturing','materials-metallurgical','environmental-water','biomedical','transportation-infrastructure'],tags:['quality management','environment','safety','materials','manufacturing','information security'],summary:'International standard catalogue. National adoption, local law and contract applicability must be checked separately.',verification:'VERIFIED_COPYRIGHT_AND_ACCESS_SCOPE',rights:'REQUIRES_LICENSE',chapters:[],lastVerified:'2026-11-27'},
  {id:'asce-standards',type:'licensed-standards-catalogue',title:'ASCE Standards and technical publications',authors:'ASCE standards committees; authorship per document',publisher:'American Society of Civil Engineers',edition:'Exact designation, edition, supplements and errata required',year:'Per publication',url:'https://www.asce.org/publications-and-news/asce-standards',license:'Copyrighted standards and publications; licensed access/reproduction rules apply',access:'Catalogue and purchased/subscription access',disciplines:['civil-structural','geotechnical-geological','environmental-water','transportation-infrastructure','architecture-building'],tags:['structural loads','civil infrastructure','geotechnical','water resources','resilience'],summary:'Professional civil engineering standards catalogue. No code coefficients or clauses are copied into this app.',verification:'VERIFIED_CATALOGUE_LINK',rights:'REQUIRES_LICENSE',chapters:[],lastVerified:'2026-11-27'},
  {id:'epa-research',type:'research-and-guidance-collection',title:'U.S. EPA research and technical resources',authors:'U.S. Environmental Protection Agency; programme and report authors vary',publisher:'U.S. Environmental Protection Agency',edition:'Individual report or guidance revision',year:'Per record',url:'https://www.epa.gov/research',license:'Public agency material with item-specific rights and third-party content exceptions',access:'Public resource index and linked reports',disciplines:['environmental-water','chemical-process','civil-structural','agricultural','biomedical','materials-metallurgical'],tags:['water quality','wastewater','air pollution','environmental risk','contaminants','process safety'],summary:'Environmental research and guidance index. Regulatory requirements and local permits must be checked separately.',verification:'VERIFIED_OFFICIAL_PORTAL',rights:'ITEM_LEVEL_RIGHTS_REVIEW',chapters:[],lastVerified:'2026-11-27'}
 ];
 const FORMULAS=[
  {id:'newton2',title:'Newton’s second law',expression:'ΣF = m a',discipline:'mechanical-automotive',units:'ΣF: N · m: kg · a: m/s²',assumptions:'Use a consistent inertial reference frame; mass is constant for this form.',limits:'A vector equation. Distributed, rotational, relativistic and variable-mass systems need the appropriate extended formulation.',tags:['dynamics','force','mechanical','motion','structural'],sources:['openstax-up1','mit-ocw']},
  {id:'kinetic',title:'Translational kinetic energy',expression:'Eₖ = ½ m v²',discipline:'math-physics',units:'E: J · m: kg · v: m/s',assumptions:'Classical translational speed; v must be in m/s.',limits:'Not a recoverable electrical-energy prediction; conversion, braking, tyre/road and mechanical losses are separate.',tags:['energy','kinetic','vehicle','rail','mechanical','transport'],sources:['openstax-up1']},
  {id:'stress',title:'Average axial normal stress',expression:'σ = F / A',discipline:'civil-structural',units:'σ: Pa · F: N · A: m²',assumptions:'Centric axial force and a stated effective section area; average stress over the section.',limits:'Does not resolve local stress concentrations, bending, shear, buckling, stability or design resistance.',tags:['stress','materials','structural','mechanical','solid mechanics'],sources:['engineering-libretexts','mit-ocw']},
  {id:'strain',title:'Engineering normal strain',expression:'ε = ΔL / L₀',discipline:'materials-metallurgical',units:'Dimensionless; ΔL and L₀ in the same length unit',assumptions:'Reference length is defined and deformation measurement is consistent.',limits:'Engineering strain is not logarithmic strain; local strain gradients require a field/continuum description.',tags:['strain','deformation','materials','structural','mechanical'],sources:['engineering-libretexts','mit-ocw']},
  {id:'hooke',title:'Uniaxial linear-elastic Hooke relation',expression:'σ = E ε',discipline:'materials-metallurgical',units:'σ: Pa · E: Pa · ε: dimensionless',assumptions:'Small-strain, one-dimensional linear-elastic response with constant E over the range considered.',limits:'Not applicable after yielding or where creep, plasticity, anisotropy, damage or temperature dependence controls.',tags:['elasticity','materials','structural','mechanical'],sources:['engineering-libretexts','nist-publications']},
  {id:'effective-stress',title:'Terzaghi effective-stress relation (saturated soil)',expression:'σ′ = σ − u',discipline:'geotechnical-geological',units:'σ′, σ, u: Pa or kPa, all on the same basis',assumptions:'Saturated soil continuum using the conventional compressive-positive sign convention and consistent total/pore pressure definition.',limits:'Unsaturated soils, suction, anisotropy, transient seepage and complex stress states require extended constitutive/hydraulic treatment.',tags:['soil','effective stress','pore pressure','geotechnical','foundation'],sources:['usace-engineer-manuals','usgs-pubs']},
  {id:'hydrostatic',title:'Hydrostatic pressure difference',expression:'Δp = ρ g h',discipline:'environmental-water',units:'Δp: Pa · ρ: kg/m³ · g: m/s² · h: m',assumptions:'Fluid at rest with constant density over the vertical depth; gauge pressure difference.',limits:'Do not mix gauge and absolute pressure. Acceleration fields, variable density and dynamic pressure require other models.',tags:['hydrostatic','water','pressure','hydraulic','civil'],sources:['openstax-up1','usace-hec']},
  {id:'continuity',title:'Volumetric flow continuity (mean velocity)',expression:'Q = A v̄',discipline:'environmental-water',units:'Q: m³/s · A: m² · v̄: m/s',assumptions:'v̄ is the cross-section mean normal velocity.',limits:'For compressible flow use mass continuity; unsteady or spatially varying flow requires the differential/conservation form.',tags:['flow','hydraulics','water','pipe','river','environment'],sources:['usace-hec','fhwa-hydraulics']},
  {id:'bernoulli',title:'Bernoulli equation along a streamline',expression:'p/(ρg) + z + v²/(2g) = constant',discipline:'environmental-water',units:'Each term: m of fluid head',assumptions:'Steady, incompressible, inviscid flow along a streamline with no shaft work or dissipative head loss between the compared points.',limits:'For real pumps, turbines and losses use an extended energy equation with explicit head additions/removals and loss terms.',tags:['bernoulli','fluid mechanics','hydraulics','energy','water'],sources:['openstax-up1','usace-hec']},
  {id:'darcy',title:'Darcy–Weisbach full-pipe friction head loss',expression:'h_f = f_D (L/D) (v² / 2g)',discipline:'environmental-water',units:'h_f, L, D: m · v: m/s · f_D: Darcy friction factor',assumptions:'Steady, full-pipe flow using the Darcy friction-factor convention and representative mean velocity.',limits:'Do not substitute a Fanning factor without conversion (f_D = 4 f_F for the same convention). Minor losses are separate.',tags:['pipe','friction','head loss','hydraulics','water'],sources:['usace-hec','fhwa-hydraulics']},
  {id:'reynolds',title:'Reynolds number',expression:'Re = ρ v D / μ',discipline:'mechanical-automotive',units:'Dimensionless · ρ: kg/m³ · v: m/s · D: m · μ: Pa·s',assumptions:'Newtonian fluid with stated characteristic length and dynamic viscosity.',limits:'Transition thresholds depend on geometry, roughness, disturbances and flow configuration; Re alone does not fully specify a flow.',tags:['fluid mechanics','reynolds','turbulence','pipe','aerodynamics'],sources:['openstax-up1','usace-hec']},
  {id:'electrical-power',title:'Electric power (DC / instantaneous form)',expression:'P = V I',discipline:'electrical-electronic',units:'P: W · V: V · I: A',assumptions:'DC operating point or instantaneous voltage/current product.',limits:'For sinusoidal AC real power needs RMS values and power factor: P = V_rms I_rms PF (single phase); polyphase systems differ.',tags:['electricity','power','circuits','energy','electronics'],sources:['openstax-up2','mit-ocw']},
  {id:'capacitor-energy',title:'Ideal capacitor stored energy',expression:'E_C = ½ C V²',discipline:'electrical-electronic',units:'E: J · C: F · V: V',assumptions:'Ideal capacitor at terminal voltage V.',limits:'Actual usable energy depends on voltage window, ESR, leakage, converter efficiency, protection and discharge constraints.',tags:['capacitor','storage','electrical','energy','electronics'],sources:['openstax-up2','mit-ocw']},
  {id:'sensible-heat',title:'Sensible heat, constant specific heat approximation',expression:'Q = m c_p ΔT',discipline:'chemical-process',units:'Q: J · m: kg · cₚ: J/(kg·K) · ΔT: K',assumptions:'No phase change and cₚ treated as constant over the temperature interval.',limits:'Use temperature-dependent heat capacity and latent heat for wider ranges or phase change; system boundary and losses matter.',tags:['heat','thermodynamics','chemical','energy','materials'],sources:['openstax-chem2e','openstax-up2']},
  {id:'ideal-gas',title:'Ideal-gas equation of state',expression:'p V = n R T',discipline:'chemical-process',units:'p: Pa · V: m³ · n: mol · R: J/(mol·K) · T: K',assumptions:'Gas approximated as ideal in thermodynamic equilibrium; absolute pressure and temperature.',limits:'Real-gas deviations at high pressure/low temperature require an appropriate equation of state.',tags:['gas','thermodynamics','process','chemical'],sources:['openstax-chem2e','openstax-up2']},
  {id:'hydraulic-power',title:'Hydraulic power transferred to a fluid',expression:'P_h = ρ g Q H',discipline:'energy-nuclear',units:'P: W · ρ: kg/m³ · Q: m³/s · H: m',assumptions:'Steady mean flow, net head H and fluid density ρ are defined consistently.',limits:'This is fluid power, not electrical input or grid output. Add pump/turbine/generator/converter efficiencies and losses separately.',tags:['hydropower','pump','turbine','water','energy'],sources:['usace-hec','doe-osti']},
  {id:'solar-power',title:'First-order PV DC power estimate',expression:'P_DC ≈ G A η_module',discipline:'energy-nuclear',units:'P: W · G: W/m² · A: m² · η: fraction',assumptions:'Irradiance incident on module plane and module conversion efficiency for a first-order instantaneous estimate.',limits:'Not annual energy yield; temperature, spectrum, incidence angle, shading, mismatch, soiling, degradation, wiring, inverter and availability matter.',tags:['solar','photovoltaic','energy','electrical','renewable'],sources:['nrel-pubs','doe-osti']},
  {id:'beam-bending',title:'Elastic beam flexure stress (Euler–Bernoulli form)',expression:'σ_x = M y / I',discipline:'civil-structural',units:'σ: Pa · M: N·m · y: m · I: m⁴',assumptions:'Linear-elastic homogeneous prismatic beam, small deflection, plane sections remain plane, and a defined bending axis.',limits:'Not a beam capacity check; shear, lateral torsional buckling, local buckling, plasticity, cracking, reinforcement, connections and code factors are excluded.',tags:['beam','bending','stress','structural','mechanical'],sources:['engineering-libretexts','mit-ocw','asce-standards']},
  {id:'euler-buckling',title:'Ideal Euler elastic buckling load',expression:'P_cr = π² E I / (K L)²',discipline:'civil-structural',units:'P: N · E: Pa · I: m⁴ · K: dimensionless · L: m',assumptions:'Ideal slender prismatic column, elastic material, axial concentric compression and idealised end restraint represented by K.',limits:'Not design resistance. Initial crookedness, residual stress, inelastic buckling, local/torsional modes, restraint flexibility and code provisions are excluded.',tags:['column','buckling','stability','structural','mechanical'],sources:['engineering-libretexts','mit-ocw','asce-standards']}
 ];
 const USE_TAGS={
  residential:['civil','structural','building','architecture','geotechnical','fire','water','energy','materials','physics'],duplex:['civil','structural','building','architecture','geotechnical','fire','materials'],triplex:['civil','structural','building','architecture','geotechnical','fire','materials'],commercial:['civil','structural','building','architecture','electrical','mechanical','computer','fire','energy'],multinational:['civil','structural','building','architecture','electrical','computer','mechanical','industrial','energy'],education:['civil','structural','building','architecture','fire','electrical','computer','environmental'],healthcare:['civil','structural','building','architecture','biomedical','electrical','mechanical','fire','environmental'],civic:['civil','structural','building','architecture','transportation','environmental','fire'],hotel:['civil','structural','building','architecture','mechanical','electrical','fire','water'],mixeduse:['civil','structural','building','architecture','mechanical','electrical','fire','transportation'],ecofriendly:['civil','structural','building','architecture','environmental','water','agricultural','energy','materials'],civilprotection:['civil','structural','building','architecture','transportation','environmental','water','fire','energy'],industrial:['industrial','manufacturing','mechanical','electrical','materials','chemical','fire','geotechnical','environmental']
 };
 const TESTS=[
  ['newton2','ΣF = ma',()=>1200*2,2400,'N'],
  ['kinetic','Eₖ at 1000 kg and 20 km/h',()=>0.5*1000*(20/3.6)**2,15432.0987654321,'J'],
  ['stress','σ = 100 kN / 0.01 m²',()=>100000/0.01,10000000,'Pa'],
  ['strain','ε = 1 mm / 2 m',()=>0.001/2,0.0005,'1'],
  ['hooke','σ = 200 GPa × 500 µε',()=>200e9*500e-6,100e6,'Pa'],
  ['effective-stress','σ′ = 300 kPa − 80 kPa',()=>300000-80000,220000,'Pa'],
  ['hydrostatic','Δp = 1000 × 9.80665 × 5',()=>1000*9.80665*5,49033.25,'Pa'],
  ['continuity','Q = 0.25 m² × 2 m/s',()=>0.25*2,0.5,'m³/s'],
  ['darcy','h_f = 0.02 × (20/0.1) × (2²/(2g))',()=>0.02*(20/0.1)*(2**2/(2*9.80665)),0.8157729703823426,'m'],
  ['reynolds','Re = 1000 × 1 × 0.05 / 0.001',()=>1000*1*0.05/0.001,50000,'1'],
  ['electrical-power','P = 12 V × 2 A',()=>12*2,24,'W'],
  ['capacitor-energy','E = ½ × 0.01 F × 24²',()=>0.5*0.01*24**2,2.88,'J'],
  ['sensible-heat','Q = 1 × 4180 × 10',()=>1*4180*10,41800,'J'],
  ['hydraulic-power','P_h = 1000 × 9.80665 × 1 × 5',()=>1000*9.80665*1*5,49033.25,'W'],
  ['solar-power','P_DC = 1000 × 10 × 0.20',()=>1000*10*0.2,2000,'W'],
  ['beam-bending','σ = 10 kN·m × 0.1 m / 0.0002 m⁴',()=>10000*0.1/0.0002,5000000,'Pa'],
  ['euler-buckling','Pcr = π² × 200 GPa × 8e-6 m⁴ / (1 × 3 m)²',()=>Math.PI**2*200e9*8e-6/(1*3)**2,1754596.3379714412,'N'],
  ['ideal-gas','p = nRT/V; 1 mol, 300 K, 0.024943387854459 m³',()=>1*8.314462618*300/0.024943387854459,100000,'Pa']
 ];
 const CONFLICTS=[
  {title:'Darcy vs Fanning friction-factor convention',detail:'The Darcy–Weisbach expression in this library expects Darcy friction factor f_D. For the same convention, f_D = 4 f_F. A Fanning factor must not be inserted directly into the Darcy form.',status:'METHOD_CONFLICT_GUARD'},
  {title:'Gauge vs absolute pressure',detail:'Hydrostatic Δp = ρgh is a pressure difference. Absolute pressure and gauge pressure are not interchangeable: p_abs = p_gauge + local atmospheric pressure.',status:'BASIS_CONFLICT_GUARD'},
  {title:'PV power vs annual energy yield',detail:'P_DC ≈ G A η_module is an instantaneous first-order DC power estimate, not kWh/day or annual yield. Integrate time-varying irradiance and account for temperature, shading, system losses and availability.',status:'BOUNDARY_CONFLICT_GUARD'},
  {title:'Textbook theory vs code design resistance',detail:'A mechanics equation does not provide code factors, load combinations, resistance factors, detailing rules or approval. Never combine different code editions or jurisdictions silently.',status:'JURISDICTION_CONFLICT_GUARD'},
  {title:'Total stress vs effective stress',detail:'σ′ = σ − u is based on a defined soil stress and pore-pressure convention. Do not mix total stress, effective stress, pore pressure or sign conventions from different geotechnical methods.',status:'SOIL_BASIS_CONFLICT_GUARD'}
 ];
 const PANEL_MAP=[
  {id:'page-engineering',label:'Engineering & Architecture Feasibility Studio',state:'VERIFIED_WITHIN_SCOPE'},
  {id:'engProjectBackgroundAnalysis',label:'Project Type & Storey Background Analysis',state:'VERIFIED_WITHIN_SCOPE'},
  {id:'tvxEngDepth',label:'Integrated Civil Engineering Analysis & Quantity System (existing panel container)',state:'VERIFIED_WITHIN_SCOPE'},
  {id:'tvxMansionStudio',label:'Universal Building & Mansion Design Coordination Studio (existing container)',state:'VERIFIED_WITHIN_SCOPE'},
  {id:'tvxDesignSelectionMonitor',label:'Unified Design Command & Visual Monitor (existing selector/monitor)',state:'VERIFIED_WITHIN_SCOPE'},
  {id:'tvxMansionFrameRun',label:'2D Structural Frame Analysis control',state:'VERIFIED_WITHIN_SCOPE'}
 ];
 const NEO_FEATURE_MAP=[
  {id:'06',name:'Engineering Knowledge Base',status:'PARTIALLY_IMPLEMENTED',scope:'Embedded metadata search and project-context retrieval; full-text and semantic search are not connected.'},
  {id:'07',name:'Engineering Theory Library',status:'PARTIALLY_IMPLEMENTED',scope:'19 formula/concept records; textbook derivations, worked problems and full chapter content are not imported.'},
  {id:'08',name:'Source Provenance Registry',status:'IMPLEMENTED_NOT_FULLY_TESTED',scope:'28 built-in source metadata records plus local user add/import/export, URL deduplication, rights and edition metadata.'},
  {id:'09',name:'Formula Verification Matrix',status:'IMPLEMENTED_NOT_FULLY_TESTED',scope:'Units, assumptions, limitations and 18 arithmetic regression tests; one formula has no test case and no professional validation.'},
  {id:'16–27',name:'Codes, Materials and Formula Data',status:'PARTIALLY_IMPLEMENTED',scope:'Code and standards discovery links are indexed; licensed clauses and verified grade-specific material / soil parameter data are absent.'},
  {id:'24',name:'Formula and Equation Library',status:'IMPLEMENTED_NOT_FULLY_TESTED',scope:'19 traceable formula records; exact chapter/section cross-citations and independent equation review remain pending.'},
  {id:'25',name:'Engineering Reference and Benchmark Sources',status:'IMPLEMENTED_AND_TESTED',scope:'28 source-level metadata links indexed; benchmark datasets and independent experimental comparisons are not loaded.'},
  {id:'74',name:'Engineering Knowledge Graph',status:'PARTIALLY_IMPLEMENTED',scope:'Six curated tag/discipline cross-reference clusters; no semantic graph database or inferred relation engine.'}
 ];
 const NEO_UNAVAILABLE=NEO_FEATURE_MAP.map(x=>x.id+' '+x.name);
 function readCustom(){try{const v=JSON.parse(localStorage.getItem(STORE_KEY)||'{}');return Array.isArray(v.records)?v.records.filter(x=>x&&typeof x==='object'):[]}catch(_){return[]}}
 function saveCustom(list){try{localStorage.setItem(STORE_KEY,JSON.stringify({schemaVersion:1,updatedAt:new Date().toISOString(),records:list}));return true}catch(_){return false}}
 function allSources(){return SOURCES.concat(readCustom())}
 function tokens(q){return String(q||'').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s'-]/gu,' ').split(/\s+/).filter(x=>x.length>1)}
 function sourceText(s){return [s.title,s.authors,s.publisher,s.edition,s.year,s.license,s.summary,(s.tags||[]).join(' '),(s.disciplines||[]).map(k=>D[k]||k).join(' '),(s.chapters||[]).join(' ')].join(' ').toLowerCase()}
  function scoreText(text,query){const ts=tokens(query);if(!ts.length)return 0;let score=0;const t=text.toLowerCase();const q=String(query).toLowerCase().trim();if(t.includes(q))score+=5;for(const w of ts)if(t.includes(w))score+=2;return score}
 function relevanceTags(use,floors){const tags=[...(USE_TAGS[use]||['civil','structural','math','physics'])];if(floors>=16)tags.push('wind','dynamic','fire','geotechnical','stability','transport');return tags}
 const USE_DISCIPLINES={residential:['civil-structural','architecture-building','geotechnical-geological','environmental-water','electrical-electronic','mechanical-automotive'],duplex:['civil-structural','architecture-building','geotechnical-geological','environmental-water'],triplex:['civil-structural','architecture-building','geotechnical-geological','environmental-water'],commercial:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','computer-software-ai','industrial-manufacturing','energy-nuclear'],multinational:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','computer-software-ai','industrial-manufacturing','energy-nuclear'],education:['civil-structural','architecture-building','electrical-electronic','computer-software-ai','environmental-water'],healthcare:['civil-structural','architecture-building','biomedical','electrical-electronic','mechanical-automotive','environmental-water'],civic:['civil-structural','architecture-building','transportation-infrastructure','environmental-water','geotechnical-geological'],hotel:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','environmental-water','transportation-infrastructure'],mixeduse:['civil-structural','architecture-building','mechanical-automotive','electrical-electronic','environmental-water','transportation-infrastructure'],ecofriendly:['civil-structural','architecture-building','environmental-water','agricultural','energy-nuclear','materials-metallurgical'],civilprotection:['civil-structural','architecture-building','transportation-infrastructure','environmental-water','geotechnical-geological','energy-nuclear'],industrial:['industrial-manufacturing','mechanical-automotive','electrical-electronic','materials-metallurgical','chemical-process','geotechnical-geological','environmental-water']};
 function autoScore(tags,desired,disciplines=[],desiredDisciplines=[]){let s=0;const joined=(tags||[]).join(' ').toLowerCase();desired.forEach(t=>{if(joined.includes(t))s+=1});(disciplines||[]).forEach(d=>{if((desiredDisciplines||[]).includes(d))s+=3});return s}
 function sourceAuthority(s){
  const text=((s.type||'')+' '+(s.publisher||'')+' '+(s.title||'')).toLowerCase();
  // User-entered records must never inherit authority merely from a publisher string.
  if(/user-reference/.test(String(s.type||'')))return {tier:'USER_SUPPLIED_METADATA',score:.12};
  if(/government|regulator|official standard|building code|national institute of standards|department of|bureau of standards/.test(text))return {tier:'OFFICIAL_OR_REGULATORY_METADATA',score:1.0};
  if(/university|institute of technology|nasa|nist|national laboratory|professional society/.test(text))return {tier:'INSTITUTIONAL_OR_RESEARCH_METADATA',score:.78};
  if(/peer.review|journal|research paper|research repository/.test(text))return {tier:'RESEARCH_METADATA',score:.68};
  if(/textbook|book|publisher/.test(text))return {tier:'TEXTBOOK_OR_PUBLISHER_METADATA',score:.56};
  return {tier:'COLLECTION_OR_UNCLASSIFIED_METADATA',score:.35};
 }
 function sourceVerification(s){
  const v=String(s.verification||'').toUpperCase();
  if(/VERIFIED_CONTENT|VERIFIED_TECHNICAL/.test(v))return {status:'CONTENT_VERIFICATION_CLAIM_REQUIRES_EVIDENCE',score:.20};
  if(/VERIFIED_METADATA|VERIFIED_REPOSITORY|VERIFIED_COLLECTION|VERIFIED_PORTAL|VERIFIED_TOC/.test(v))return {status:'METADATA_ONLY_NOT_CONTENT_VERIFIED',score:.35};
  return {status:'UNVERIFIED_SOURCE_METADATA',score:.05};
 }
 function rankForProject(project={}){
  const use=String(project.use||'residential'),floors=Number(project.floors)||1,jurisdiction=String(project.jurisdiction||'').toUpperCase(),wanted=relevanceTags(use,floors),dd=USE_DISCIPLINES[use]||USE_DISCIPLINES.residential;
  const query=String(project.query||'').trim();
  const sources=allSources().map(s=>{
   const rel=autoScore(s.tags||[],wanted,s.disciplines||[],dd)+(query?scoreText(sourceText(s),query):0);
   const authority=sourceAuthority(s),verification=sourceVerification(s),sj=String(s.jurisdiction||s.country||'').toUpperCase();
   const jurisdictionStatus=!jurisdiction?'PROJECT_JURISDICTION_NOT_SUPPLIED':!sj?'SOURCE_JURISDICTION_UNKNOWN':sj===jurisdiction?'JURISDICTION_METADATA_MATCH':'JURISDICTION_METADATA_MISMATCH';
   const y=String(s.year||'').match(/(?:19|20)\d{2}/),year=y?Number(y[0]):null;
   const dateStatus=year?(year>new Date().getFullYear()?'FUTURE_OR_INVALID_DATE':'PUBLICATION_YEAR_RECORDED'):'EDITION_DATE_NOT_MACHINE_READABLE';
   const rights=String(s.rights||s.license||'').toUpperCase().replace(/[^A-Z0-9]+/g,'_');
   const textIngestionAllowed=/(?:^|_)INGEST_ALLOWED(?:_|$)|(?:^|_)PUBLIC_DOMAIN(?:_|$)|(?:^|_)CC_BY_4_0(?:_|$)/.test(rights)&&!/DO_NOT_INGEST|PRIOR_WRITTEN_PERMISSION|RIGHTS_REVIEW|USER_MUST_VERIFY|CC_BY_NC/.test(rights);
   const jurisdictionScore=jurisdictionStatus==='JURISDICTION_METADATA_MATCH'?1:jurisdictionStatus==='JURISDICTION_METADATA_MISMATCH'?0:.15;
   const dateScore=year&&year<=new Date().getFullYear()?Math.max(0,1-(new Date().getFullYear()-year)/80):0;
   const relevanceScore=Math.min(1,rel/20);
   const score=100*(.50*relevanceScore+.20*authority.score+.15*verification.score+.10*jurisdictionScore+.05*dateScore);
   const reasons=[];
   if(rel>0)reasons.push('topic / discipline relevance');
   reasons.push(authority.tier,verification.status,jurisdictionStatus,dateStatus);
   if(!textIngestionAllowed)reasons.push('metadata link only; text ingestion not cleared');
   return {id:s.id,title:s.title,authors:s.authors||'',publisher:s.publisher||'',edition:s.edition||'',year:s.year||'',url:s.url||'',license:s.license||'',verification:s.verification||'UNVERIFIED',rights:s.rights||'NOT_STATED',disciplines:s.disciplines||[],tags:s.tags||[],relevanceRaw:rel,score:Number(score.toFixed(2)),authorityTier:authority.tier,contentVerification:verification.status,jurisdictionStatus,dateStatus,rightsStatus:textIngestionAllowed?'ITEM_RIGHTS_ALLOWLIST_MATCH':'RIGHTS_NOT_CLEARED_FOR_TEXT_INGESTION',reasons,productionEligible:false,decision:'BACKGROUND_REFERENCE_ONLY'};
  }).filter(x=>x.relevanceRaw>0).sort((a,b)=>b.score-a.score||b.relevanceRaw-a.relevanceRaw).slice(0,10);
  const formulas=FORMULAS.map(f=>{
   const rel=autoScore(f.tags||[],wanted,[f.discipline],dd)+(query?scoreText([f.title,f.expression,f.units,f.assumptions,f.limits,(f.tags||[]).join(' ')].join(' '),query):0);
   return {...f,relevanceRaw:rel,score:Number(Math.min(100,rel*5).toFixed(2)),implementationStatus:'IMPLEMENTED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW',productionEligible:false,decision:'CANDIDATE_REFERENCE_ONLY',sourceEvidence:(f.sources||[]).map(id=>{const ss=allSources().find(x=>x.id===id);return ss?{id:ss.id,title:ss.title,verification:ss.verification||'UNVERIFIED'}:{id,title:'SOURCE RECORD NOT FOUND',verification:'UNVERIFIED'}})};
  }).filter(x=>x.relevanceRaw>0).sort((a,b)=>b.score-a.score).slice(0,8);
  return {project:{use,floors,jurisdiction:jurisdiction||'NOT_SUPPLIED',codeProfile:String(project.codeProfile||'NOT_SUPPLIED'),selectedPreset:String(project.preset||'NOT_SUPPLIED')},rankingMethod:'Transparent metadata ranking: relevance 50%, source-type/publisher class 20%, metadata verification 15%, explicit jurisdiction metadata 10%, recorded year recency 5%. These weights are screening heuristics, not validated engineering authority scores.',sources,formulas,conflictGuards:CONFLICTS.map(c=>({...c,decision:'REVIEW_GUARD_ONLY_NOT_AUTOMATICALLY_RESOLVED'})),safetyGate:{productionEligible:false,status:'BLOCKED_FROM_SAFETY_CRITICAL_USE',reason:'No retrieved record in this metadata-first library is independently content-verified, jurisdiction-matched, code-adopted and professionally approved as a production design basis.'},scope:'Read-only source/formula discovery. No formula is injected into any deterministic design or structural calculation.'};
 }
 function runSelfTests(){const out=TESTS.map(t=>{let actual=null,error=null;try{actual=t[2]()}catch(e){error=String(e)}const diff=Number.isFinite(actual)?Math.abs(actual-t[3]):Infinity;const passed=!error&&Number.isFinite(actual)&&diff<=Math.max(1e-9,Math.abs(t[3])*1e-9);return{id:t[0],test:t[1],actual,expected:t[3],unit:t[4],passed,error}});return{total:out.length,passed:out.filter(x=>x.passed).length,failed:out.filter(x=>!x.passed).length,items:out,scope:'Arithmetic regression checks only; not independent engineering validation, code compliance or solver certification.'}}
 function renderShell(){const opts=DISCIPLINES.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');return '<section class="eng-kb-panel" id="engKnowledgeLibraryRoot" aria-label="Global engineering knowledge library">'+
  '<div class="eng-kb-head"><div><span class="eng-bg-eyebrow">NEO-ENGINE KNOWLEDGE SERVICES / EMBEDDED LIBRARY</span><h3>Global Multidisciplinary Engineering Knowledge Library</h3><p>Source-attributed reference discovery, formula screening, discipline mapping and version-aware local additions. This is an embedded extension of the existing Engineering Studio, not a new design panel.</p></div><div class="eng-kb-badges"><span>METADATA-FIRST</span><span>NO COPYRIGHTED TEXT INGESTED</span></div></div>'+
  '<div class="eng-kb-metrics" id="engKbMetrics"></div>'+
  '<div class="eng-kb-searchbar"><label class="eng-kb-search"><span>Search sources, chapters, formulas and concepts</span><input id="engKbSearch" type="search" placeholder="e.g. soil effective stress, beam bending, PV yield, thermodynamics" autocomplete="off"></label><label><span>Discipline</span><select id="engKbDiscipline"><option value="all">All disciplines</option>'+opts+'</select></label><button class="btn small-button" id="engKbReset" type="button">Reset search</button></div>'+
  '<div class="eng-kb-auto" id="engKbAuto"></div><div class="eng-kb-results" id="engKbResults"></div>'+
  '<div class="eng-kb-two-col"><section class="eng-kb-subpanel"><div class="eng-kb-section-title"><h4>Global discipline coverage</h4><span>METADATA COUNTS</span></div><div id="engKbDisciplineCoverage"></div></section><section class="eng-kb-subpanel"><div class="eng-kb-section-title"><h4>Cross-discipline concept links</h4><span>TAG / DISCIPLINE GRAPH</span></div><div id="engKbGraph"></div><small>Links are curated metadata relationships, not semantic inference or a validated engineering knowledge graph.</small></section></div>'+
  '<div class="eng-kb-material-status"><div class="eng-kb-section-title"><h4>Codes, materials and soil evidence status</h4><span>NO UNVERIFIED PROPERTY VALUES</span></div><div id="engKbMaterialsStatus"></div></div>'+
  '<div class="eng-kb-conflicts"><div class="eng-kb-section-title"><h4>Cross-source method and assumption conflict guards</h4><span>DO NOT SILENTLY MERGE METHODS</span></div><div id="engKbConflicts"></div></div>'+
  '<div class="eng-kb-integration"><div class="eng-kb-section-title"><h4>Existing-panel integration map</h4><span>EXACT SOURCE AUDIT</span></div><div id="engKbPanelMap"></div><div class="eng-kb-section-title"><h4>Neo-Engine 99 requested feature mapping</h4><span>FEATURE STATUS / NOT PANEL ALIASES</span></div><div id="engKbFeatureMap"></div><div class="eng-kb-missing"><b>Standalone Neo-Engine module IDs are absent from the supplied archive</b><p>'+NEO_UNAVAILABLE.map(esc).join(' · ')+'</p><small>The feature-level services shown above are embedded in the existing Engineering Studio sub-panel. Separate panel aliases, extra navigation nodes or replacement panels have not been created.</small></div></div>'+
  '<details class="eng-kb-add"><summary>Add or import a source record (metadata only)</summary><p class="eng-kb-rights-note">Add only material you are authorised to catalogue. Adding a link does not grant reuse rights, verify the source, or authorise text extraction. New entries are saved only in this browser until exported.</p>'+
  '<form id="engKbAddForm"><div class="eng-kb-formgrid">'+
  '<label>Title<input name="title" required maxlength="180"></label><label>Author(s) / institution<input name="authors" required maxlength="180"></label><label>Publisher / organisation<input name="publisher" required maxlength="140"></label><label>Edition / version<input name="edition" maxlength="100" placeholder="Edition, issue or release"></label><label>Year / date<input name="year" maxlength="40" placeholder="YYYY or YYYY-MM-DD"></label><label>Licence / rights<input name="license" required maxlength="180" placeholder="e.g. CC BY 4.0 / licensed / item-specific"></label><label>Source URL<input name="url" type="url" required maxlength="500" placeholder="https://..."></label><label>Discipline<select name="discipline" required>'+opts+'</select></label><label class="span2">Topics / tags (comma-separated)<input name="tags" maxlength="300" placeholder="structures, concrete, loads"></label><label class="span2">Chapter index (semicolon-separated, verified labels only)<textarea name="chapters" rows="2" maxlength="1000"></textarea></label><label class="span2">Notes / scope / limitations<textarea name="summary" rows="2" maxlength="800"></textarea></label></div><div class="eng-kb-formactions"><button class="btn primary" type="submit">Add unverified metadata record</button><button class="btn" type="button" id="engKbExport">Export source registry JSON</button><label class="btn eng-kb-import">Import registry JSON<input id="engKbImport" type="file" accept="application/json,.json"></label><span id="engKbAddStatus" role="status">New records are marked USER_ENTERED_UNVERIFIED.</span></div></form></details>'+
  '<div class="eng-kb-footer"><b>LIBRARY SCOPE & LIMITATIONS</b><p>Current release provides an offline keyword/metadata index and local source registry. Semantic embeddings, automated full-text extraction, DOI/Crossref synchronisation, live external search, licensed-standard ingestion and independent expert review are not connected. Search results are not code approval. Source metadata and chapter labels must be rechecked against the publisher/issuing authority. No book text, figures, tables, standards clauses or worked examples have been copied into this release.</p><span id="engKbValidationStatus">Formula test status pending.</span></div></section>'}
 function sourceCard(s){const typ=s.type==='textbook'||s.type==='book-collection'?'TEXT / BOOK':s.type.includes('standard')||s.type.includes('code')?'STANDARD / CODE':s.type.includes('manual')?'MANUAL':'RESEARCH / COLLECTION';const chapters=(s.chapters||[]).length?'<details class="eng-kb-chapters"><summary>Verified chapter index · '+s.chapters.length+'</summary><ol>'+s.chapters.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ol></details>':'<small class="eng-kb-chapters-note">Chapter index: not imported / not yet verified</small>';return '<article class="eng-kb-card"><div class="eng-kb-cardtop"><span class="eng-kb-kind">'+esc(typ)+'</span><span class="eng-kb-status">'+esc(s.verification||'USER_ENTERED_UNVERIFIED')+'</span></div><h5>'+esc(s.title)+'</h5><p class="eng-kb-authors">'+esc(s.authors||'Author metadata not supplied')+'</p><div class="eng-kb-meta"><span><b>Publisher</b>'+esc(s.publisher||'Not supplied')+'</span><span><b>Edition / year</b>'+esc((s.edition||'Edition not stated')+' · '+(s.year||'Year not supplied'))+'</span><span class="span2"><b>Licence / access</b>'+esc(s.license||'Rights unknown')+'</span></div><p>'+esc(s.summary||'No scope note supplied.')+'</p><div class="eng-kb-tags">'+(s.disciplines||[]).map(k=>'<span>'+esc(D[k]||k)+'</span>').join('')+'</div>'+chapters+'<div class="eng-kb-cardfoot"><a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">Open issuing source ↗</a><small>Metadata checked: '+esc(s.lastVerified||'not independently checked')+'</small></div></article>'}
 function formulaCard(f,qa){const test=qa.items.find(x=>x.id===f.id);const src=(f.sources||[]).map(id=>SOURCES.find(s=>s.id===id)).filter(Boolean);return '<article class="eng-kb-formula"><div class="eng-kb-cardtop"><span class="eng-kb-kind">'+esc(D[f.discipline]||f.discipline)+'</span><span class="eng-kb-status '+(test?.passed?'pass':'warn')+'">'+(test?.passed?'ARITHMETIC TEST PASS':'NOT TESTED')+'</span></div><h5>'+esc(f.title)+'</h5><div class="eng-kb-equation">'+esc(f.expression)+'</div><p><b>Units:</b> '+esc(f.units)+'</p><p><b>Assumptions:</b> '+esc(f.assumptions)+'</p><p><b>Limitations:</b> '+esc(f.limits)+'</p><div class="eng-kb-citations"><b>Topic source links (exact page/section equation verification pending):</b> '+src.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+'</a>').join(' · ')+'</div><small>Implementation status: IMPLEMENTED_NOT_FULLY_TESTED · '+esc(test?('Regression result '+test.actual+' '+test.unit):'No numerical test case')+'</small></article>'}
 function renderResults(root,use,floors,query,discipline){const q=String(query||'').trim(),chosen=discipline||'all',wanted=relevanceTags(use,floors),desiredDisciplines=USE_DISCIPLINES[use]||USE_DISCIPLINES.residential,sources=allSources();let src=sources.filter(s=>chosen==='all'||(s.disciplines||[]).includes(chosen)).map(s=>({s,score:(q?scoreText(sourceText(s),q):autoScore(s.tags||[],wanted,s.disciplines||[],desiredDisciplines))})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(a.s.title).localeCompare(String(b.s.title))).slice(0,8);let formulas=FORMULAS.filter(f=>chosen==='all'||f.discipline===chosen).map(f=>({f,score:(q?scoreText([f.title,f.expression,f.units,f.assumptions,f.limits,f.tags.join(' '),D[f.discipline]].join(' '),q):autoScore(f.tags,wanted,[f.discipline],desiredDisciplines))})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6);const qa=runSelfTests();const summary=q?('Search query “'+q+'” · '+src.length+' sources · '+formulas.length+' formula/concept records matched.'):(src.length+' references and '+formulas.length+' formula/concept records automatically matched to '+(D[chosen]||'the selected '+(use||'project')+' typology')+' and '+floors+' storeys.');$('engKbAuto').innerHTML='<div><b>AUTOMATIC PANEL CONTEXT RETRIEVAL</b><p>'+esc(summary)+'</p><small>Ranking uses local tags and metadata only. It is not an AI semantic/vector search.</small></div><span>'+esc((wanted||[]).slice(0,6).join(' · ').toUpperCase())+'</span>';
  $('engKbResults').innerHTML='<div class="eng-kb-section-title"><h4>Source Provenance Registry · '+src.length+' records</h4><span>LINK / RIGHTS / EDITION TRACE</span></div><div class="eng-kb-record-grid">'+(src.length?src.map(x=>sourceCard(x.s)).join(''):'<div class="eng-kb-empty">No source metadata matched. Clear the query or widen the discipline filter.</div>')+'</div><div class="eng-kb-section-title"><h4>Formula & Equation Verification Matrix · '+formulas.length+' results / '+FORMULAS.length+' indexed</h4><span>SI UNITS / ASSUMPTIONS / LIMITS</span></div><div class="eng-kb-record-grid">'+(formulas.length?formulas.map(x=>formulaCard(x.f,qa)).join(''):'<div class="eng-kb-empty">No formula record matched this query.</div>')+'</div>';
  $('engKbMetrics').innerHTML='<div><b>'+sources.length+'</b><span>source metadata records</span></div><div><b>'+DISCIPLINES.length+'</b><span>discipline categories</span></div><div><b>'+FORMULAS.length+'</b><span>formula index records</span></div><div><b>'+qa.passed+'/'+qa.total+'</b><span>formula arithmetic regression tests</span></div>';
  $('engKbDisciplineCoverage').innerHTML='<div class="eng-kb-discipline-grid">'+DISCIPLINES.map(([id,label])=>{const n=sources.filter(s=>(s.disciplines||[]).includes(id)).length;return '<span><b>'+esc(label)+'</b><i>'+n+' linked references</i></span>'}).join('')+'</div>';
  const clusters=[['Structural mechanics',['stress','strain','elasticity','structural','beam','buckling'],['stress','strain','hooke','beam-bending','euler-buckling']],['Soil, geology & foundations',['soil','geotechnical','groundwater','mining','stress'],['effective-stress']],['Hydraulics & water systems',['hydraulic','water','flow','fluid','reynolds'],['hydrostatic','continuity','bernoulli','darcy','reynolds','hydraulic-power']],['Electrical, energy & solar',['electrical','energy','power','solar','circuit'],['electrical-power','capacitor-energy','solar-power']],['Thermal, chemistry & process',['chemistry','chemical','thermodynamics','heat','process'],['sensible-heat','ideal-gas']],['Dynamics & transport',['dynamics','mechanics','transport','vehicle','aerospace','motion'],['newton2','kinetic']]];
  $('engKbGraph').innerHTML=clusters.map(c=>{const fs=FORMULAS.filter(f=>c[2].includes(f.id));const ss=sources.filter(s=>c[1].some(t=>sourceText(s).includes(t))).slice(0,5);return '<article class="eng-kb-graph-card"><b>'+esc(c[0])+'</b><p>'+esc(fs.map(f=>f.title).join(' · ')||'No formula record indexed')+'</p><small>'+esc(ss.map(s=>s.title).join(' · ')||'No linked source metadata')+'</small></article>'}).join('');
  $('engKbMaterialsStatus').innerHTML='<div class="eng-kb-material-grid"><span><b>Material property database</b><em>NOT_IMPLEMENTED</em><small>No verified grade-specific strengths, stress-strain curves, durability or characteristic values are supplied.</small></span><span><b>Soil parameter database</b><em>REQUIRES_EXTERNAL_DATA</em><small>Requires a site-specific geotechnical report, interpreted borehole/CPT/SPT data, groundwater and laboratory results.</small></span><span><b>Licensed code clauses</b><em>REQUIRES_LICENSE</em><small>Catalogue records only; no copyrighted standard text or design tables have been imported.</small></span><span><b>Independent engineering validation</b><em>REQUIRES_PROFESSIONAL_REVIEW</em><small>Textbook links and arithmetic checks do not constitute code compliance or professional certification.</small></span></div>';
  $('engKbConflicts').innerHTML=CONFLICTS.map(c=>'<div class="eng-kb-conflict"><b>'+esc(c.title)+'</b><span>'+esc(c.detail)+'</span><small>'+esc(c.status)+'</small></div>').join('');
  $('engKbPanelMap').innerHTML=PANEL_MAP.map(p=>'<div class="eng-kb-maprow"><span>'+esc(p.label)+'</span><b>'+esc(p.id)+'</b><em class="pass">'+esc(p.state)+'</em></div>').join('');
  $('engKbFeatureMap').innerHTML=NEO_FEATURE_MAP.map(p=>'<div class="eng-kb-feature-row"><div><b>'+esc(p.id)+' · '+esc(p.name)+'</b><small>'+esc(p.scope)+'</small></div><em>'+esc(p.status)+'</em></div>').join('');
  $('engKbValidationStatus').textContent='Formula arithmetic self-tests: '+qa.passed+'/'+qa.total+' passed, '+qa.failed+' failed. '+qa.scope;
 }
 function bindRoot(root,use,floors){if(root.dataset.kbBound==='1')return;root.dataset.kbBound='1';root.addEventListener('input',e=>{if(e.target?.id==='engKbSearch')renderResults(root,use,floors,e.target.value,$('engKbDiscipline')?.value||'all')});root.addEventListener('change',e=>{if(e.target?.id==='engKbDiscipline')renderResults(root,use,floors,$('engKbSearch')?.value||'',e.target.value)});root.addEventListener('click',e=>{if(e.target?.id==='engKbReset'){if($('engKbSearch'))$('engKbSearch').value='';if($('engKbDiscipline'))$('engKbDiscipline').value='all';renderResults(root,use,floors,'','all')}if(e.target?.id==='engKbExport'){const payload={schemaVersion:1,exportedAt:new Date().toISOString(),builtInSourceIds:SOURCES.map(s=>s.id),customRecords:readCustom(),formulaIndex:FORMULAS.map(f=>({id:f.id,title:f.title,expression:f.expression,discipline:f.discipline,units:f.units,assumptions:f.assumptions,limitations:f.limits,sources:f.sources})),disclaimer:'Metadata export only; no copyrighted text, standards clauses, illustrations or worked examples.'};downloadKb('terravex-engineering-knowledge-registry-v1.json',JSON.stringify(payload,null,2),'application/json')}});
  root.addEventListener('submit',e=>{if(e.target?.id!=='engKbAddForm')return;e.preventDefault();const fd=new FormData(e.target),val=k=>String(fd.get(k)||'').trim(),url=val('url');let parsed;try{parsed=new URL(url)}catch(_){kbStatus('Enter a valid HTTP(S) source URL.','warn');return}if(!/^https?:$/.test(parsed.protocol)){kbStatus('Only HTTP(S) URLs are accepted; no file or script URLs.','warn');return}const records=readCustom(),title=val('title'),authors=val('authors');if(records.length>=500){kbStatus('Local source registry limit reached (500 custom records). Export existing records before adding more.','warn');return}const norm=u=>{try{const x=new URL(u);x.hash='';x.search='';return x.toString().replace(/\/$/,'').toLowerCase()}catch(_){return String(u).toLowerCase()}};if(allSources().some(s=>norm(s.url)===norm(url))){kbStatus('Duplicate URL already exists. No record was overwritten.','warn');return}const near=allSources().filter(s=>String(s.title||'').toLowerCase()===title.toLowerCase()&&String(s.authors||'').toLowerCase()!==authors.toLowerCase());const id='user-'+Date.now().toString(36);const record={id,type:'user-reference',title,authors,publisher:val('publisher'),edition:val('edition'),year:val('year'),url:parsed.toString(),license:val('license'),access:'User-entered metadata; source not fetched or verified',disciplines:[val('discipline')],tags:val('tags').split(',').map(x=>x.trim()).filter(Boolean),chapters:val('chapters').split(';').map(x=>x.trim()).filter(Boolean),summary:val('summary'),verification:'USER_ENTERED_UNVERIFIED',rights:'USER_MUST_VERIFY_RIGHTS',version:1,history:[{event:'CREATED',at:new Date().toISOString()}],lastVerified:'NOT VERIFIED'};records.push(record);if(!saveCustom(records)){kbStatus('Browser storage unavailable or full. Export not saved; no server copy exists.','warn');return}e.target.reset();kbStatus(near.length?'Saved. Potential different-edition/author conflict detected; compare records manually.':'Saved in this browser as USER_ENTERED_UNVERIFIED.','good');renderResults(root,use,floors,$('engKbSearch')?.value||'',$('engKbDiscipline')?.value||'all')});
  root.addEventListener('change',e=>{if(e.target?.id!=='engKbImport')return;const file=e.target.files?.[0];if(!file)return;if(file.size>2*1024*1024){kbStatus('Import limited to 2 MB.','warn');e.target.value='';return}const reader=new FileReader();reader.onload=()=>{try{const obj=JSON.parse(String(reader.result||''));const incoming=Array.isArray(obj)?obj:obj.customRecords;if(!Array.isArray(incoming))throw new Error('Expected an array or customRecords array');if(incoming.length>1000)throw new Error('Import is limited to 1,000 candidate records');const current=readCustom(),normal=u=>{try{const x=new URL(u);x.hash='';x.search='';return x.toString().replace(/\/$/,'').toLowerCase()}catch(_){return''}},trim=(v,n)=>String(v??'').slice(0,n).trim(),allowedDisciplines=new Set(DISCIPLINES.map(x=>x[0]));let added=0,duplicates=0,invalid=0;for(const s of incoming){if(!s||typeof s.title!=='string'||typeof s.authors!=='string'||typeof s.url!=='string'||typeof s.license!=='string'||!s.title.trim()||!s.authors.trim()||!/^https?:$/.test((()=>{try{return new URL(s.url).protocol}catch(_){return''}})())){invalid++;continue}if(current.length>=500){invalid++;continue}if(allSources().some(x=>normal(x.url)===normal(s.url))||current.some(x=>normal(x.url)===normal(s.url))){duplicates++;continue}const url=new URL(s.url),disc=(Array.isArray(s.disciplines)?s.disciplines:[]).find(x=>allowedDisciplines.has(x));current.push({id:'import-'+Date.now().toString(36)+'-'+added,type:'user-reference',title:trim(s.title,180),authors:trim(s.authors,180),publisher:trim(s.publisher,140),edition:trim(s.edition,100),year:trim(s.year,40),url:url.toString(),license:trim(s.license,180),access:'Imported user metadata; source not fetched or verified',disciplines:disc?[disc]:[],tags:(Array.isArray(s.tags)?s.tags:[]).slice(0,30).map(x=>trim(x,60)).filter(Boolean),chapters:(Array.isArray(s.chapters)?s.chapters:[]).slice(0,40).map(x=>trim(x,100)).filter(Boolean),summary:trim(s.summary,800),verification:'USER_IMPORTED_UNVERIFIED',rights:'USER_MUST_VERIFY_RIGHTS',version:1,history:[{event:'IMPORTED',at:new Date().toISOString()}],lastVerified:'NOT VERIFIED'});added++}if(!saveCustom(current))throw new Error('Browser storage unavailable');kbStatus('Import completed: '+added+' added, '+duplicates+' duplicates skipped, '+invalid+' invalid/limit records skipped. Imported records remain unverified.','good');renderResults(root,use,floors,$('engKbSearch')?.value||'',$('engKbDiscipline')?.value||'all')}catch(err){kbStatus('Import blocked: '+String(err.message||err),'warn')}e.target.value=''};reader.readAsText(file)})
 }
 function kbStatus(message,kind){const el=$('engKbAddStatus');if(el){el.textContent=message;el.className=kind||''}}
 function downloadKb(name,data,mime){try{const blob=new Blob([data],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200)}catch(e){kbStatus('Export failed: '+String(e.message||e),'warn')}}
 function mount(){const host=$('engProjectBackgroundAnalysis');if(!host||$('engKnowledgeLibraryRoot'))return;host.insertAdjacentHTML('beforeend',renderShell());const root=$('engKnowledgeLibraryRoot');const use=$('engUse')?.value||'residential',floors=Number($('engFloors')?.value||1);bindRoot(root,use,floors);renderResults(root,use,floors,'','all')}
 function init(){const host=$('engProjectBackgroundAnalysis');if(!host)return;const obs=new MutationObserver(()=>{if(!$('engKnowledgeLibraryRoot'))mount()});obs.observe(host,{childList:true});mount();['engFloors','engUse','engGeometry','engLayoutStyle'].forEach(id=>$(id)?.addEventListener('change',()=>setTimeout(()=>{if(!$('engKnowledgeLibraryRoot'))mount();else renderResults($('engKnowledgeLibraryRoot'),$('engUse')?.value||'residential',Number($('engFloors')?.value||1),$('engKbSearch')?.value||'',$('engKbDiscipline')?.value||'all')},360)))}
 function recommend(use='residential',floors=1){const wanted=relevanceTags(use,Number(floors)||1),dd=USE_DISCIPLINES[use]||USE_DISCIPLINES.residential;return{sources:allSources().map(s=>({id:s.id,title:s.title,score:autoScore(s.tags||[],wanted,s.disciplines||[],dd)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,8),formulas:FORMULAS.map(f=>({id:f.id,title:f.title,score:autoScore(f.tags,wanted,[f.discipline],dd)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6),mode:'TAG_AND_DISCIPLINE_METADATA_ONLY'}}
 const api={release:'v63',schemaVersion:2,statusVocabulary:{implementation:['NOT_IMPLEMENTED','PARTIALLY_IMPLEMENTED','IMPLEMENTED','DEPRECATED','INCOMPATIBLE','BLOCKED'],verification:['UNVERIFIED','PRELIMINARY','PARTIALLY_VERIFIED','VERIFIED_WITHIN_DEFINED_SCOPE','FAILED_VALIDATION','REQUIRES_EXTERNAL_DATA','REQUIRES_LICENSE'],approval:['NOT_REVIEWED','PENDING_PROFESSIONAL_REVIEW','APPROVED_BY_AUTHORIZED_REVIEWER','REJECTED','RELEASE_BLOCKED']},rankForProject,disciplines:DISCIPLINES.map(([id,label])=>({id,label})),sources:SOURCES,formulas:FORMULAS,conflictGuards:CONFLICTS,runSelfTests,recommend,search:(q,discipline='all')=>{const words=tokens(q);return {sources:allSources().filter(s=>(discipline==='all'||(s.disciplines||[]).includes(discipline))&&scoreText(sourceText(s),q)>0).map(s=>s.id),formulas:FORMULAS.filter(f=>(discipline==='all'||f.discipline===discipline)&&scoreText([f.title,f.expression,f.units,f.assumptions,f.limits,f.tags.join(' '),D[f.discipline]].join(' '),q)>0).map(f=>f.id),mode:'KEYWORD_METADATA_ONLY'}},panelMap:PANEL_MAP,neoFeatureMap:NEO_FEATURE_MAP,unavailableNeoEngineIds:NEO_UNAVAILABLE};
 window.TERRAVEX_ENGINEERING_KNOWLEDGE=api;
 if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()}
})();

/* TERRAVEX v58 · Internal background intelligence + design registry adapter.
 * Runs inside existing Engineering Studio / Mansion Design panel containers.
 * It does not alter deterministic calculations, create panels or certify designs.
 */
(()=>{'use strict';
 const $=id=>typeof document!=='undefined'?document.getElementById(id):null;
 const IMPLEMENTATION=['NOT_IMPLEMENTED','PARTIALLY_IMPLEMENTED','IMPLEMENTED','DEPRECATED','INCOMPATIBLE','BLOCKED'];
 const VERIFICATION=['UNVERIFIED','PRELIMINARY','PARTIALLY_VERIFIED','VERIFIED_WITHIN_DEFINED_SCOPE','FAILED_VALIDATION','REQUIRES_EXTERNAL_DATA','REQUIRES_LICENSE'];
 const APPROVAL=['NOT_REVIEWED','PENDING_PROFESSIONAL_REVIEW','APPROVED_BY_AUTHORIZED_REVIEWER','REJECTED','RELEASE_BLOCKED'];
 const JOB_STORE='terravex.background-orchestrator.v1';
 const CATALOG_SCOPE_NOTE='combined_building_design_catalog.pdf inspected: 225 catalogue entries extracted with source pages. The 3D model and CAD overlays are conceptual; independent engineering calculations and approvals are not implied.';
 const CATEGORY_BY_ID={modern_mansion:'Modern / urban',penthouse:'Modern / urban',urban_apartment:'Modern / urban',classic_estate:'Classical / traditional',courtyard_house:'Classical / traditional',duplex_villa:'Flexible / multi-level',japanese_flexible:'Flexible / multi-level',tropical_villa:'Climate-responsive',biophilic_home:'Climate-responsive',resort_residence:'Climate-responsive'};
 let jobs=[],latest=null,lastFingerprint='',timer=null,sequence=0;
 const safe=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const val=id=>{const e=$(id);return e?(e.type==='checkbox'?String(e.checked):String(e.value??'')):''};
 function fingerprint(o){const s=JSON.stringify(o);let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16).padStart(8,'0')}
 function readPanelInputs(){
  const out={};
  try{
   const nodes=Array.from(document.querySelectorAll('#page-engineering input[id], #page-engineering select[id], #page-engineering textarea[id], #tvxMansionStudio input[id], #tvxMansionStudio select[id], #tvxMansionStudio textarea[id]'));
   nodes.sort((a,b)=>String(a.id).localeCompare(String(b.id))).forEach(el=>{
    if(!el.id||/^engKb|^tvxDesignRegistry/.test(el.id))return;
    out[el.id]=el.type==='checkbox'?!!el.checked:String(el.value??'');
   });
  }catch(_){/* Snapshot remains available with the core fields if DOM enumeration is unavailable. */}
  return out;
 }
 function isTrackedInput(el){
  if(!el||!el.id||!['INPUT','SELECT','TEXTAREA'].includes(String(el.tagName||'').toUpperCase()))return false;
  if(/^engKb|^tvxDesignRegistry/.test(el.id))return false;
  return !!el.closest?.('#page-engineering, #tvxMansionStudio');
 }
 function projectSnapshot(){
  const studio=window.TERRAVEX_MANSION_STUDIO||{},selection=studio.getSelection?.()||{},inputRegister=studio.getInputRegister?.()||{},latestProject=studio.getLatest?.()||{};
  const p={use:val('engUse')||latestProject.buildingUse||'residential',floors:Number(val('engFloors')||latestProject.levels||1),geometry:val('engGeometry'),layout:val('engLayoutStyle'),preset:val('tvxDesignPreset')||selection.presetId||'modern_mansion',analysisMode:val('tvxAnalysisMode')||'deep',jurisdiction:val('tvxMansionJurisdiction'),codeProfile:val('tvxMansionCodeProfile'),codeEdition:val('tvxMansionCodeEdition'),buildingUse:val('tvxMansionBuildingUse'),mansionLevels:Number(val('tvxMansionLevels')||0),shape:val('tvxMansionShape'),facade:val('tvxMansionFacadeStyle'),stair:val('tvxMansionStairType'),lift:val('tvxMansionLiftType'),configurationFingerprint:selection.configurationFingerprint||null,inputFingerprint:inputRegister.fingerprint||null,engineeringAndDesignInputs:readPanelInputs()};
  p.fingerprint=fingerprint(p);return p;
 }
 function getMapping(p){
  const kb=window.TERRAVEX_ENGINEERING_KNOWLEDGE||{},mansion=window.TERRAVEX_MANSION_STUDIO||{},preset=(mansion.designPresets||{})[p.preset];
  const entries=[
   {panelId:'page-engineering',name:'Engineering & Architecture Feasibility Studio',engine:'TERRAVEX_ENGINEERING_STUDIO',supported:!!window.TERRAVEX_ENGINEERING_STUDIO,inputs:['engFloors','engUse','engGeometry','engLayoutStyle'],concepts:['building typology','site envelope','massing','space programme'],methods:['calculate','makeAutoAssumptions'],outputs:['concept model','2D / 3D concept visual','HTML / DXF / JSON outputs'],implementationStatus:window.TERRAVEX_ENGINEERING_STUDIO?'IMPLEMENTED':'BLOCKED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW'},
   {panelId:'engProjectBackgroundAnalysis',name:'Project Type & Storey Background Analysis',engine:'TERRAVEX_PROJECT_BACKGROUND_ANALYSIS + TERRAVEX_ENGINEERING_KNOWLEDGE',supported:!!kb,inputs:['engUse','engFloors','engGeometry'],concepts:['typology screening','background references','formula metadata'],methods:['rankForProject','recommend','search'],outputs:['read-only references','source provenance','screening status'],implementationStatus:kb?'IMPLEMENTED':'BLOCKED',verificationStatus:'PRELIMINARY',approvalStatus:'NOT_REVIEWED'},
   {panelId:'tvxEngDepth',name:'Integrated Civil Engineering Analysis & Quantity System',engine:'TERRAVEX_CIVIL_ENGINEERING',supported:!!window.TERRAVEX_CIVIL_ENGINEERING,inputs:['tvxLoadFloors','tvxLoadArea','tvxDeadLoad','tvxLiveLoad','tvxGridX','tvxGridY','tvxFoundationType','tvxQa','tvxPileCapacity'],concepts:['preliminary gravity-load screening','representative frame analysis','foundation input checks','concrete / reinforcement / masonry quantities'],methods:['analyze','calculate','runSiteIntelligence','buildSheetDxf','reportObject'],outputs:['existing load / quantity monitor','A3 R12 DXF summary','HTML / JSON / CSV reports'],implementationStatus:window.TERRAVEX_CIVIL_ENGINEERING?'IMPLEMENTED':'BLOCKED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW'},
   {panelId:'tvxMansionStudio',name:'Universal Building & Mansion Design Coordination Studio',engine:'TERRAVEX_MANSION_STUDIO',supported:!!mansion.runDesignPipeline,inputs:['tvxDesignPreset','tvxMansionLevels','tvxMansionShape','tvxMansionBuildingUse','code / stair / lift / facade inputs'],concepts:['selected design family','floor programme','vertical circulation','roof / facade','representative 2D frame','foundation / BBS screens'],methods:['applyDesignPreset','runDesignPipeline','getReport','exportDXF'],outputs:['existing visual monitor','schematic plans/elevations','JSON / CSV / HTML / DXF review outputs'],implementationStatus:mansion.runDesignPipeline?'IMPLEMENTED':'BLOCKED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW',selectedPreset:p.preset,selectedPresetAvailable:!!preset}
  ];
  return entries;
 }
 function classify(p){
  const useMap={'residential':'architecture-building','duplex':'architecture-building','triplex':'architecture-building','commercial':'architecture-building','multinational':'architecture-building','education':'architecture-building','healthcare':'architecture-building','civic':'civil-structural','hotel':'architecture-building','mixeduse':'architecture-building','ecofriendly':'environmental-water','civilprotection':'civil-structural','industrial':'industrial-manufacturing'};
  const supportedDisciplines=['civil-structural','architecture-building'];
  return {problemType:p.use,storeyBand:p.floors<=5?'LOW_RISE':p.floors<=15?'MID_RISE':p.floors<=30?'HIGH_RISE':p.floors<=60?'VERY_TALL':'SPECIALIST_HEIGHT',primaryDiscipline:useMap[p.use]||'civil-structural',supportedExecutionDisciplines:supportedDisciplines,supportedPanelIds:['page-engineering','tvxEngDepth','tvxMansionStudio'],otherLibraryDisciplines:'KNOWLEDGE_ONLY / UNSUPPORTED_FOR_EXECUTION unless a real existing panel mapping is present'};
 }
 function conflictGate(p,retrieval){
  const mismatch=(retrieval?.sources||[]).filter(s=>s.jurisdictionStatus==='JURISDICTION_METADATA_MISMATCH');
  const unknown=(retrieval?.sources||[]).filter(s=>s.jurisdictionStatus==='SOURCE_JURISDICTION_UNKNOWN').length;
  const hasCode=!!(p.codeProfile&&p.codeProfile!=='CUSTOM'&&p.jurisdiction);
  return {status:mismatch.length?'CONFLICT_UNRESOLVED':!hasCode?'REQUIRES_EXTERNAL_DATA':'PRELIMINARY_NOT_CODE_VALIDATED',mismatchedSourceIds:mismatch.map(x=>x.id),sourceJurisdictionUnknownCount:unknown,selectedJurisdiction:p.jurisdiction||'NOT_SUPPLIED',selectedCodeProfile:p.codeProfile||'NOT_SUPPLIED',note:'No automatic code interpretation or formula conflict resolution is performed. Existing conflict guards remain review prompts; no formula is injected into a design calculation.',blocksBackgroundRecommendation:false,blocksSafetyCriticalKnowledgeUse:true};
 }
 function createJob(){
  const p=projectSnapshot();if(lastFingerprint===p.fingerprint&&latest)return latest;
  if(latest&&latest.fingerprint!==p.fingerprint){latest.jobStatus='STALE';latest.staleReason='One or more project / design / code inputs changed; downstream knowledge summary invalidated.'}
  const t0=performance.now(),id='TVX-BG-'+new Date().toISOString().replace(/[-:.TZ]/g,'').slice(0,14)+'-'+(++sequence),stages=[];
  const stage=(name,fn,dependsOn=[])=>{const start=performance.now();try{const result=fn();stages.push({name,dependsOn,status:'COMPLETED',durationMs:Number((performance.now()-start).toFixed(2))});return result}catch(e){stages.push({name,dependsOn,status:'FAILED',durationMs:Number((performance.now()-start).toFixed(2)),error:String(e.message||e)});throw e}};
  let job;
  try{
   const snapshot=stage('INPUT_SNAPSHOT',()=>p);
   const problem=stage('ENGINEERING_PROBLEM_CLASSIFICATION',()=>classify(snapshot),['INPUT_SNAPSHOT']);
   const mapping=stage('EXISTING_PANEL_CAPABILITY_MAPPING',()=>getMapping(snapshot),['INPUT_SNAPSHOT','ENGINEERING_PROBLEM_CLASSIFICATION']);
   const kb=window.TERRAVEX_ENGINEERING_KNOWLEDGE;
   const retrieval=stage('KNOWLEDGE_RETRIEVAL_AND_METADATA_RANKING',()=>kb?.rankForProject?kb.rankForProject(snapshot):{sources:[],formulas:[],safetyGate:{status:'BLOCKED',reason:'Knowledge ranking API unavailable'}},['ENGINEERING_PROBLEM_CLASSIFICATION']);
   const conflicts=stage('FORMULA_CODE_AND_SOURCE_CONFLICT_GATE',()=>conflictGate(snapshot,retrieval),['KNOWLEDGE_RETRIEVAL_AND_METADATA_RANKING']);
   const design=stage('EXISTING_DESIGN_GENERATOR_CAPABILITY_CHECK',()=>{const m=window.TERRAVEX_MANSION_STUDIO||{},preset=(m.designPresets||{})[snapshot.preset],available=!!preset&&typeof m.applyDesignPreset==='function'&&typeof m.runDesignPipeline==='function';return{selectedPreset:snapshot.preset,label:preset?.label||'Unknown preset',generatorAvailable:available,generator:'Existing applyDesignPreset + runDesignPipeline only',status:available?'EXISTING_PRESET_GENERATOR_AVAILABLE':'UNSUPPORTED_FOR_EXECUTION'};},['EXISTING_PANEL_CAPABILITY_MAPPING']);
   const duration=Number((performance.now()-t0).toFixed(2));
   job={schemaVersion:1,engineVersion:'v61',jobId:id,fingerprint:p.fingerprint,createdAt:new Date().toISOString(),jobStatus:'COMPLETED_READ_ONLY',stages,durationMs:duration,project:snapshot,classification:problem,panelMappings:mapping,retrieval,conflictGate:conflicts,designCapability:design,status:{implementationStatus:'PARTIALLY_IMPLEMENTED',verificationStatus:'PRELIMINARY',approvalStatus:'NOT_REVIEWED'},limits:['Browser-local synchronous metadata workflow only; no server/cloud queue or autonomous worker.','No external source fetch, semantic embedding, PDF parsing, formula execution or structural calculation is performed by this orchestrator.','Knowledge records are read-only recommendations and cannot alter deterministic engineering calculations.','Professional approval remains outside this software.']};
  }catch(e){job={jobId:id,fingerprint:p.fingerprint,createdAt:new Date().toISOString(),jobStatus:'FAILED',stages,error:String(e.message||e),status:{implementationStatus:'PARTIALLY_IMPLEMENTED',verificationStatus:'FAILED_VALIDATION',approvalStatus:'RELEASE_BLOCKED'}}}
  jobs.unshift(job);jobs=jobs.slice(0,30);latest=job;lastFingerprint=p.fingerprint;persist();renderStatus();return job;
 }
 function restoreStoredJobs(){
  try{
   const saved=JSON.parse(localStorage.getItem(JOB_STORE)||'null');
   if(!saved||saved.schemaVersion!==1||!Array.isArray(saved.jobs))return;
   jobs=saved.jobs.slice(0,20).filter(j=>j&&typeof j.jobId==='string'&&typeof j.fingerprint==='string'&&j.status&&typeof j.status==='object').map(j=>({schemaVersion:1,engineVersion:String(j.engineVersion||'unknown').slice(0,20),jobId:j.jobId.slice(0,100),fingerprint:j.fingerprint.slice(0,40),createdAt:String(j.createdAt||'').slice(0,40),jobStatus:String(j.jobStatus||'RESTORED_SUMMARY').slice(0,40),durationMs:Number.isFinite(Number(j.durationMs))?Number(j.durationMs):null,status:{implementationStatus:IMPLEMENTATION.includes(j.status.implementationStatus)?j.status.implementationStatus:'PARTIALLY_IMPLEMENTED',verificationStatus:VERIFICATION.includes(j.status.verificationStatus)?j.status.verificationStatus:'UNVERIFIED',approvalStatus:APPROVAL.includes(j.status.approvalStatus)?j.status.approvalStatus:'NOT_REVIEWED'},stages:Array.isArray(j.stageNames)?j.stageNames.slice(0,20).map(x=>({name:String(x?.name||'').slice(0,100),status:String(x?.status||'').slice(0,40),dependsOn:Array.isArray(x?.dependsOn)?x.dependsOn.slice(0,10).map(y=>String(y).slice(0,100)):[]})):[],restoredSummary:true}));
   sequence=jobs.length;
  }catch(_){jobs=[];sequence=0;}
 }
 function persist(){try{localStorage.setItem(JOB_STORE,JSON.stringify({schemaVersion:1,updatedAt:new Date().toISOString(),jobs:jobs.slice(0,20).map(j=>({engineVersion:j.engineVersion||'v61',jobId:j.jobId,fingerprint:j.fingerprint,createdAt:j.createdAt,jobStatus:j.jobStatus,durationMs:j.durationMs,status:j.status,stageNames:(j.stages||[]).map(s=>({name:s.name,status:s.status,dependsOn:s.dependsOn||[]}))}))}));}catch(_){/* Browser storage may be blocked/full; in-memory workflow remains available. */}}
 restoreStoredJobs();
 function renderStatus(){
  const host=$('tvxBackgroundOrchestrationStatus');if(!host||!latest)return;
  const p=latest.project||{},r=latest.retrieval||{},c=latest.conflictGate||{},d=latest.designCapability||{},s=latest.status||{};
  host.innerHTML='<div class="tvx-bg-orch-head"><b>NEO-ENGINE 99 BACKGROUND SERVICES · TERRAVEX EXISTING-PANEL ADAPTER</b><span>'+safe(latest.jobStatus)+'</span></div>'+
   '<div class="tvx-bg-orch-grid"><div><small>IMPLEMENTATION</small><b>'+safe(s.implementationStatus||'—')+'</b></div><div><small>VERIFICATION</small><b>'+safe(s.verificationStatus||'—')+'</b></div><div><small>APPROVAL</small><b>'+safe(s.approvalStatus||'—')+'</b></div><div><small>JOB / LATENCY</small><b>'+safe(latest.jobId)+' · '+safe(String(latest.durationMs??'—'))+' ms</b></div></div>'+
   '<p><b>Context:</b> '+safe(p.use||'—')+' · '+safe(String(p.floors||'—'))+' storeys · '+safe(p.preset||'—')+' · '+safe(p.jurisdiction||'jurisdiction not supplied')+' / '+safe(p.codeProfile||'code not selected')+'</p>'+
   '<p><b>Knowledge retrieval:</b> '+safe(String((r.sources||[]).length))+' ranked source metadata records · '+safe(String((r.formulas||[]).length))+' formula candidates · '+safe(r.rankingMethod||'ranking unavailable')+'</p>'+
   '<p><b>Design generator:</b> '+safe(d.status||'not assessed')+' · '+safe(d.label||'')+' · <b>Conflict gate:</b> '+safe(c.status||'not assessed')+'</p>'+
   '<p class="tvx-bg-orch-limit">Read-only recommendation workflow. It does not execute engineering formulas, overwrite panel calculations, certify code compliance or approve construction. Changed inputs mark the previous knowledge job STALE.</p>';
 }
 function registry(){const m=window.TERRAVEX_MANSION_STUDIO||{},presets=m.designPresets||{};return Object.entries(presets).map(([id,p])=>{const generatorAvailable=typeof m.applyDesignPreset==='function'&&typeof m.runDesignPipeline==='function';return {id,name:p.label||id,category:CATEGORY_BY_ID[id]||'Existing / unclassified',generatorKey:id,generatorAvailable,configuration:{shape:p.shape||null,room:p.room||null,facade:p.facade||null,stair:p.stair||null,window:p.window||null,roof:p.roof||null,glazing:p.glazing??null,shade:p.shade??null},provenance:'architecture-form-studio.js · existing DESIGN_PRESETS configuration',implementationStatus:generatorAvailable?'IMPLEMENTED':'BLOCKED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW'};});}
 function renderRegistry(){
  const host=$('tvxDesignRegistryResults');if(!host)return;
  const all=registry(),q=String(val('tvxDesignRegistrySearch')).toLowerCase().trim(),cat=val('tvxDesignRegistryCategory')||'all';
  const rows=all.filter(x=>(cat==='all'||x.category===cat)&&(!q||[x.id,x.name,x.category,Object.values(x.configuration).join(' ')].join(' ').toLowerCase().includes(q)));
  host.innerHTML=rows.length?'<div class="tvx-design-registry-grid">'+rows.map(x=>'<article class="tvx-design-registry-item"><div><b>'+safe(x.name)+'</b><small>'+safe(x.category)+' · '+safe(x.id)+'</small></div><p>Shape: '+safe(x.configuration.shape||'—')+' · Room: '+safe(x.configuration.room||'—')+' · Facade: '+safe(x.configuration.facade||'—')+'<br>Stair: '+safe(x.configuration.stair||'—')+' · Window: '+safe(x.configuration.window||'—')+' · Roof: '+safe(x.configuration.roof||'—')+'</p><button type="button" data-tvxd-select="'+safe(x.id)+'" '+(!x.generatorAvailable?'disabled':'')+'>Use existing generator</button><small>'+safe(x.implementationStatus)+' / '+safe(x.verificationStatus)+' / '+safe(x.approvalStatus)+'</small></article>').join('')+'</div>':'<p class="tvx-design-registry-empty">No existing source-defined preset matches this search.</p>';
  const count=$('tvxDesignRegistryCount');if(count)count.textContent=String(all.length)+' existing code-defined presets';
  const gate=$('tvxDesignCatalogSourceGate');if(gate)gate.innerHTML='<b>PDF DESIGN CATALOG STATUS: SOURCE INSPECTED · 225 RECORDS AVAILABLE</b><p>'+safe(CATALOG_SCOPE_NOTE)+'</p><p>The '+all.length+' existing Mansion Studio presets remain separately available as base generators. The PDF-derived catalog browser below holds the 225 additional selectable source entries.</p><div>Catalog registry: IMPLEMENTED · Concept preview: PRELIMINARY · Approval: PENDING PROFESSIONAL REVIEW</div>';
 }
 function exportRegistry(){const m=window.TERRAVEX_MANSION_STUDIO||{},data={schemaVersion:1,exportedAt:new Date().toISOString(),registrySource:'Existing project source only',entries:registry(),pdfCatalog:{source:'combined_building_design_catalog.pdf',recordCount:225,status:'SEE_TERRAVEX_DESIGN_CATALOG_V61'},warning:'This JSON export is limited to the ten original code-defined base presets. The separate PDF-derived catalog browser contains 225 source entries and exports selected design specifications independently.'};try{const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TERRAVEX-existing-base-design-presets-v61.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}catch(e){const host=$('tvxDesignCatalogSourceGate');if(host)host.textContent='Registry export failed: '+String(e.message||e)}}
 function schedule(){if(timer)clearTimeout(timer);if(latest){latest.jobStatus='STALE';renderStatus()}timer=setTimeout(()=>{timer=null;createJob()},180)}
 function init(){
  renderRegistry();createJob();
  $('tvxDesignRegistrySearch')?.addEventListener('input',renderRegistry);$('tvxDesignRegistryCategory')?.addEventListener('change',renderRegistry);
  $('tvxDesignRegistryResults')?.addEventListener('click',e=>{const b=e.target.closest('[data-tvxd-select]');if(!b)return;const id=b.dataset.tvxdSelect,select=$('tvxDesignPreset');if(!select||!Object.prototype.hasOwnProperty.call(window.TERRAVEX_MANSION_STUDIO?.designPresets||{},id))return;select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));schedule();});
  $('tvxDesignRegistryExport')?.addEventListener('click',exportRegistry);
  document.addEventListener('input',e=>{if(isTrackedInput(e.target))schedule()},true);document.addEventListener('change',e=>{if(isTrackedInput(e.target))schedule()},true);
  // The same existing design selector is the generator entry point; no new panel route is created.
  if(window.MutationObserver&&$('tvxDesignSelectionMonitor')){const mo=new MutationObserver(()=>{const h=$('tvxDesignSelectionMonitor');if(h&&!h.dataset.bgObs){h.dataset.bgObs='1';schedule()}});mo.observe($('tvxDesignSelectionMonitor'),{childList:true,subtree:true});}
 }
 const api={release:'v63',statusVocabulary:{implementation:IMPLEMENTATION,verification:VERIFICATION,approval:APPROVAL},getLatest:()=>latest,getJobs:()=>jobs.slice(),snapshot:projectSnapshot,run:createJob,schedule,registry,exportRegistry,refreshRegistry:renderRegistry,catalogStatus:{implementationStatus:'PARTIALLY_IMPLEMENTED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW',reason:CATALOG_SCOPE_NOTE},panelMap:['page-engineering','engProjectBackgroundAnalysis','tvxMansionStudio','tvxDesignSelectionMonitor','tvxEngDepth','tvxMansionFrameRun']};
 window.TERRAVEX_BACKGROUND_ORCHESTRATOR=api;
 if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()}
})();



/* TERRAVEX v58 — PDF-derived design catalog and concept-output generator.
 * Additive integration in the existing Mansion / Engineering Design Studio.
 * The PDF defines concepts, not pre-approved engineering designs. All visual
 * views below are schematic illustrations; no safety-critical solver is added.
 */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const SOURCE='combined_building_design_catalog.pdf';
 const RAW_CATALOG={
  "schemaVersion": 1,
  "title": "Combined Building Design Catalog",
  "pageCount": 9,
  "recordCount": 225,
  "source": "combined_building_design_catalog.pdf",
  "records": [
    {
      "id": "cat-building-previously-suggested-regular-names-skyframe-tower",
      "name": "SkyFrame Tower",
      "description": "",
      "group": "building",
      "category": "Previously suggested regular names",
      "pdfPage": 1,
      "sourceSection": "Previously suggested regular names",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-previously-suggested-regular-names-ecovista-residence",
      "name": "EcoVista Residence",
      "description": "",
      "group": "building",
      "category": "Previously suggested regular names",
      "pdfPage": 1,
      "sourceSection": "Previously suggested regular names",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-previously-suggested-regular-names-nova-heights",
      "name": "Nova Heights",
      "description": "",
      "group": "building",
      "category": "Previously suggested regular names",
      "pdfPage": 1,
      "sourceSection": "Previously suggested regular names",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-previously-suggested-regular-names-skyline-villa",
      "name": "Skyline Villa",
      "description": "",
      "group": "building",
      "category": "Previously suggested regular names",
      "pdfPage": 1,
      "sourceSection": "Previously suggested regular names",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-previously-suggested-regular-names-urban-horizon",
      "name": "Urban Horizon",
      "description": "",
      "group": "building",
      "category": "Previously suggested regular names",
      "pdfPage": 1,
      "sourceSection": "Previously suggested regular names",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-previously-suggested-regular-names-harmony-tower",
      "name": "Harmony Tower",
      "description": "",
      "group": "building",
      "category": "Previously suggested regular names",
      "pdfPage": 1,
      "sourceSection": "Previously suggested regular names",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-nexora-smart-tower",
      "name": "Nexora Smart Tower",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-greenpulse-net-zero-building",
      "name": "GreenPulse Net-Zero Building",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-aquashield-flood-resistant-tower",
      "name": "AquaShield Flood-Resistant Tower",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-moduflex-modular-residence",
      "name": "ModuFlex Modular Residence",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-seismoguard-earthquake-resistant-building",
      "name": "SeismoGuard Earthquake-Resistant Building",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-metrofusion-mixed-use-complex",
      "name": "MetroFusion Mixed-Use Complex",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-datavault-center",
      "name": "DataVault Center",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-agrosky-tower",
      "name": "AgroSky Tower",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-medicore-hospital",
      "name": "MediCore Hospital",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-edusphere-campus",
      "name": "EduSphere Campus",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-urbannest-housing",
      "name": "UrbanNest Housing",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-logimax-industrial-hub",
      "name": "LogiMax Industrial Hub",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-eldercare-residence",
      "name": "ElderCare Residence",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-terrapark-complex",
      "name": "TerraPark Complex",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-timbernova-tower",
      "name": "TimberNova Tower",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-advanced-building-and-facility-concepts-rebuild-adaptive-complex",
      "name": "ReBuild Adaptive Complex",
      "description": "",
      "group": "building",
      "category": "Advanced building and facility concepts",
      "pdfPage": 1,
      "sourceSection": "Advanced building and facility concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-aeromax-international-airport",
      "name": "AeroMax International Airport",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-megamall-commercial-complex",
      "name": "MegaMall Commercial Complex",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-pharmacore-industrial-facility",
      "name": "PharmaCore Industrial Facility",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-exposphere-convention-center",
      "name": "ExpoSphere Convention Center",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-coldchain-storage-complex",
      "name": "ColdChain Storage Complex",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-titansport-arena",
      "name": "TitanSport Arena",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-grandvista-hospitality-tower",
      "name": "GrandVista Hospitality Tower",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-e-motion-mobility-hub",
      "name": "E-Motion Mobility Hub",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-aquapure-treatment-complex",
      "name": "AquaPure Treatment Complex",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-building-large-scale-and-specialized-building-concepts-civicone-government-complex",
      "name": "CivicOne Government Complex",
      "description": "",
      "group": "building",
      "category": "Large-scale and specialized building concepts",
      "pdfPage": 1,
      "sourceSection": "Large-scale and specialized building concepts",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "building"
    },
    {
      "id": "cat-architecture-architectural-design-categories-building-front-elevation",
      "name": "Building Front Elevation",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-floor-plan",
      "name": "Floor Plan",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-exterior-wall-design",
      "name": "Exterior Wall Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-interior-wall-design",
      "name": "Interior Wall Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-door-design",
      "name": "Door Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-window-design",
      "name": "Window Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-balcony-design",
      "name": "Balcony Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-terrace-design",
      "name": "Terrace Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-ceiling-design",
      "name": "Ceiling Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-living-room-design",
      "name": "Living Room Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-bedroom-design",
      "name": "Bedroom Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-kitchen-design",
      "name": "Kitchen Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 1,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-bathroom-design",
      "name": "Bathroom Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-dining-room-design",
      "name": "Dining Room Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-office-room-design",
      "name": "Office Room Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-lighting-design",
      "name": "Lighting Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-swimming-pool-design",
      "name": "Swimming Pool Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-garden-landscape-design",
      "name": "Garden & Landscape Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-parking-area-design",
      "name": "Parking Area Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-boundary-wall-design",
      "name": "Boundary Wall Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-main-gate-design",
      "name": "Main Gate Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-driveway-design",
      "name": "Driveway Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-outdoor-lighting-design",
      "name": "Outdoor Lighting Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-smart-home-automation-design",
      "name": "Smart Home Automation Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-solar-panel-design",
      "name": "Solar Panel Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-rainwater-harvesting-design",
      "name": "Rainwater Harvesting Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-ventilation-design",
      "name": "Ventilation Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-hvac-design",
      "name": "HVAC Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-fire-safety-design",
      "name": "Fire Safety Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-cctv-security-design",
      "name": "CCTV & Security Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-elevator-design",
      "name": "Elevator Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-soundproofing-design",
      "name": "Soundproofing Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-architecture-architectural-design-categories-green-building-design",
      "name": "Green Building Design",
      "description": "",
      "group": "architecture",
      "category": "Architectural Design Categories",
      "pdfPage": 2,
      "sourceSection": "Architectural Design Categories",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "architectural-feature"
    },
    {
      "id": "cat-staircase-staircase-design-types-floating-staircase",
      "name": "Floating Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-cantilever-staircase",
      "name": "Cantilever Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-spiral-staircase",
      "name": "Spiral Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-helical-staircase",
      "name": "Helical Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-glass-staircase",
      "name": "Glass Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-u-shaped-staircase",
      "name": "U-Shaped Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-l-shaped-staircase",
      "name": "L-Shaped Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-straight-flight-staircase",
      "name": "Straight-Flight Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-double-helix-staircase",
      "name": "Double-Helix Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-scissor-staircase",
      "name": "Scissor Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-mono-stringer-staircase",
      "name": "Mono-Stringer Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-zigzag-staircase",
      "name": "Zigzag Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-curved-staircase",
      "name": "Curved Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-geometric-staircase",
      "name": "Geometric Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-open-riser-staircase",
      "name": "Open-Riser Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-winder-staircase",
      "name": "Winder Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-dog-legged-staircase",
      "name": "Dog-Legged Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-split-staircase",
      "name": "Split Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-suspended-staircase",
      "name": "Suspended Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-staircase-staircase-design-types-smart-modular-staircase",
      "name": "Smart Modular Staircase",
      "description": "",
      "group": "staircase",
      "category": "Staircase Design Types",
      "pdfPage": 2,
      "sourceSection": "Staircase Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "staircase"
    },
    {
      "id": "cat-window-window-design-types-panoramic-glass-window",
      "name": "Panoramic Glass Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-floor-to-ceiling-window",
      "name": "Floor-to-Ceiling Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-sliding-window",
      "name": "Sliding Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-casement-window",
      "name": "Casement Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-tilt-and-turn-window",
      "name": "Tilt-and-Turn Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-bay-window",
      "name": "Bay Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-bow-window",
      "name": "Bow Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-corner-glass-window",
      "name": "Corner Glass Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-frameless-glass-window",
      "name": "Frameless Glass Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-smart-electrochromic-window",
      "name": "Smart Electrochromic Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-skylight",
      "name": "Skylight",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-clerestory-window",
      "name": "Clerestory Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-louvered-window",
      "name": "Louvered Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-pivot-window",
      "name": "Pivot Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-folding-window",
      "name": "Folding Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-arched-window",
      "name": "Arched Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-circular-round-window",
      "name": "Circular/Round Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-double-glazed-window",
      "name": "Double-Glazed Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 2,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-acoustic-insulated-window",
      "name": "Acoustic-Insulated Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 3,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-window-window-design-types-solar-powered-smart-window",
      "name": "Solar-Powered Smart Window",
      "description": "",
      "group": "window",
      "category": "Window Design Types",
      "pdfPage": 3,
      "sourceSection": "Window Design Types",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_ONLY",
      "generatorFamily": "window"
    },
    {
      "id": "cat-future-structural-structural-ai-optimized-diagrid-structure",
      "name": "AI-Optimized Diagrid Structure",
      "description": "Diagrid frame optimized for material efficiency and lateral stability.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-exoskeleton-structural-system",
      "name": "Exoskeleton Structural System",
      "description": "External structural frame that reduces internal column demands.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-mega-frame-structural-system",
      "name": "Mega-Frame Structural System",
      "description": "Large transfer frames and mega-columns for tall or complex buildings.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-tube-in-tube-structural-system",
      "name": "Tube-in-Tube Structural System",
      "description": "Interacting perimeter and core tube systems for high-rise buildings.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-bundled-tube-structure",
      "name": "Bundled Tube Structure",
      "description": "Multiple interconnected structural tubes for tall towers.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-core-and-outrigger-system",
      "name": "Core-and-Outrigger System",
      "description": "Outriggers connect the core to perimeter columns to improve stiffness.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-hybrid-steelconcrete-structure",
      "name": "Hybrid Steel–Concrete Structure",
      "description": "Composite system combining steel and concrete components.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-modular-volumetric-structural-system",
      "name": "Modular Volumetric Structural System",
      "description": "Factory-made structural modules assembled on site.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-3d-printed-concrete-structural-system",
      "name": "3D-Printed Concrete Structural System",
      "description": "Digitally fabricated components requiring validated materials and methods.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-adaptive-kinetic-structural-system",
      "name": "Adaptive/Kinetic Structural System",
      "description": "Movable components responding to defined environmental conditions.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-deployable-lightweight-structure",
      "name": "Deployable Lightweight Structure",
      "description": "Transformable structures for temporary or flexible-use spaces.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-cable-net-and-tensile-structure",
      "name": "Cable-Net and Tensile Structure",
      "description": "Cable-supported systems for long-span roofs and canopies.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-grid-shell-structure",
      "name": "Grid-Shell Structure",
      "description": "Curved lattice shell for efficient long-span enclosure.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-mass-timber-hybrid-structure",
      "name": "Mass-Timber Hybrid Structure",
      "description": "Engineered timber combined with steel or concrete.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-structural-performance-based-seismic-structural-system",
      "name": "Performance-Based Seismic Structural System",
      "description": "Seismic design based on defined performance objectives and nonlinear assessment.",
      "group": "future-structural",
      "category": "Structural Design",
      "categoryId": "structural",
      "pdfPage": 4,
      "sourceSection": "Structural Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural"
    },
    {
      "id": "cat-future-structural-foundation-ai-assisted-raft-foundation",
      "name": "AI-Assisted Raft Foundation",
      "description": "Raft geometry and reinforcement optimized using verified soil and load data.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 4,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-piled-raft-foundation",
      "name": "Piled Raft Foundation",
      "description": "Combined raft and pile system for settlement and load control.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 4,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-micropile-foundation-system",
      "name": "Micropile Foundation System",
      "description": "Small-diameter piles for restricted-access or retrofit projects.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 4,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-energy-pile-foundation",
      "name": "Energy Pile Foundation",
      "description": "Foundation piles integrated with ground-source thermal exchange.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 4,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-barrette-foundation",
      "name": "Barrette Foundation",
      "description": "Deep foundation elements for high axial and lateral demands.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 4,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-suction-caisson-foundation",
      "name": "Suction Caisson Foundation",
      "description": "Caisson foundation for suitable offshore and marine ground conditions.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-large-diameter-drilled-shaft-foundation",
      "name": "Large-Diameter Drilled Shaft Foundation",
      "description": "Deep bored shafts for substantial structural loads.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-compensated-floating-foundation",
      "name": "Compensated Floating Foundation",
      "description": "Excavation and foundation system designed to manage net ground pressure.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-ground-improved-raft-foundation",
      "name": "Ground-Improved Raft Foundation",
      "description": "Raft supported by engineered ground improvement.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-hybrid-pilecaisson-foundation",
      "name": "Hybrid Pile–Caisson Foundation",
      "description": "Combined deep-foundation concept selected for site conditions.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-seismic-isolated-foundation-interface",
      "name": "Seismic-Isolated Foundation Interface",
      "description": "Foundation-level isolation concept requiring specialist seismic design.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-underpinning-and-retrofit-foundation",
      "name": "Underpinning and Retrofit Foundation",
      "description": "Staged foundation strengthening for existing structures.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-modular-precast-foundation-system",
      "name": "Modular Precast Foundation System",
      "description": "Factory-produced foundation units with engineered connections.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-offshore-suction-bucket-foundation",
      "name": "Offshore Suction-Bucket Foundation",
      "description": "Bucket foundation for suitable offshore structures and seabed conditions.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-foundation-smart-instrumented-foundation",
      "name": "Smart Instrumented Foundation",
      "description": "Foundation with settlement, tilt, strain or pore-pressure monitoring.",
      "group": "future-structural",
      "category": "Foundation Design",
      "categoryId": "foundation",
      "pdfPage": 5,
      "sourceSection": "Foundation Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "foundation"
    },
    {
      "id": "cat-future-structural-column-high-strength-concrete-mega-column",
      "name": "High-Strength Concrete Mega-Column",
      "description": "Large-capacity reinforced concrete column for major loads.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-concrete-filled-steel-tube-column",
      "name": "Concrete-Filled Steel Tube Column",
      "description": "Composite steel tube and concrete column.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-double-skin-composite-column",
      "name": "Double-Skin Composite Column",
      "description": "Inner and outer steel tubes with concrete infill.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-steelconcrete-encased-composite-column",
      "name": "Steel–Concrete Encased Composite Column",
      "description": "Steel section encased in reinforced concrete.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-optimized-tapered-column",
      "name": "Optimized Tapered Column",
      "description": "Variable cross-section matched to demand along its height.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-buckling-restrained-composite-column",
      "name": "Buckling-Restrained Composite Column",
      "description": "Column concept with enhanced cyclic and stability performance.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-seismic-ductile-column",
      "name": "Seismic-Ductile Column",
      "description": "Column detailed for ductile response under seismic actions.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-fiber-reinforced-concrete-column",
      "name": "Fiber-Reinforced Concrete Column",
      "description": "Column using qualified fiber-reinforced concrete properties.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-precast-segmental-column",
      "name": "Precast Segmental Column",
      "description": "Factory-made segments connected through engineered joints.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-hollow-core-structural-column",
      "name": "Hollow-Core Structural Column",
      "description": "Hollow section designed to meet strength and detailing requirements.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-branched-v-shaped-transfer-column",
      "name": "Branched/V-Shaped Transfer Column",
      "description": "Architectural branching column transferring loads to supports.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-mega-braced-perimeter-column",
      "name": "Mega-Braced Perimeter Column",
      "description": "Perimeter column integrated with a large bracing system.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-frp-confined-retrofit-column",
      "name": "FRP-Confined Retrofit Column",
      "description": "Existing column strengthened using fiber-reinforced polymer.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-smart-sensor-embedded-column",
      "name": "Smart Sensor-Embedded Column",
      "description": "Column with embedded sensing for strain or condition monitoring.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 5,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-column-topology-optimized-column",
      "name": "Topology-Optimized Column",
      "description": "Material layout optimized under loads and fabrication limits.",
      "group": "future-structural",
      "category": "Column Design",
      "categoryId": "column",
      "pdfPage": 6,
      "sourceSection": "Column Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "column"
    },
    {
      "id": "cat-future-structural-beam-post-tensioned-long-span-beam",
      "name": "Post-Tensioned Long-Span Beam",
      "description": "Prestressed beam for longer spans and controlled deflection.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-hybrid-steelconcrete-composite-beam",
      "name": "Hybrid Steel–Concrete Composite Beam",
      "description": "Composite beam with engineered shear connection.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-cellular-steel-beam",
      "name": "Cellular Steel Beam",
      "description": "Perforated web beam for service integration and efficient depth use.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-castellated-steel-beam",
      "name": "Castellated Steel Beam",
      "description": "Expanded-web beam designed for strength and stability.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-prestressed-precast-girder",
      "name": "Prestressed Precast Girder",
      "description": "Factory-produced prestressed girder for buildings or infrastructure.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-deep-transfer-beam",
      "name": "Deep Transfer Beam",
      "description": "High-capacity member supporting discontinuous vertical loads.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-vierendeel-truss-beam",
      "name": "Vierendeel Truss Beam",
      "description": "Rigid-jointed open-web beam for large architectural openings.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-curved-architectural-beam",
      "name": "Curved Architectural Beam",
      "description": "Curved beam designed for combined bending, torsion and stability.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-tapered-hybrid-beam",
      "name": "Tapered Hybrid Beam",
      "description": "Variable-depth beam optimized for changing force demands.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-fiber-reinforced-concrete-beam",
      "name": "Fiber-Reinforced Concrete Beam",
      "description": "Beam using qualified fiber-reinforced concrete properties.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-timberconcrete-composite-beam",
      "name": "Timber–Concrete Composite Beam",
      "description": "Composite floor beam combining timber and concrete.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-modular-bolted-steel-beam",
      "name": "Modular Bolted Steel Beam",
      "description": "Prefabricated beam with demountable engineered connections.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-seismic-link-beam",
      "name": "Seismic Link Beam",
      "description": "Ductile link element designed for energy dissipation.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-topology-optimized-beam",
      "name": "Topology-Optimized Beam",
      "description": "Computationally optimized geometry subject to fabrication limits.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-beam-smart-monitoring-beam",
      "name": "Smart Monitoring Beam",
      "description": "Beam with sensors for deflection, strain or vibration monitoring.",
      "group": "future-structural",
      "category": "Beam Design",
      "categoryId": "beam",
      "pdfPage": 6,
      "sourceSection": "Beam Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "beam"
    },
    {
      "id": "cat-future-structural-slab-post-tensioned-flat-slab",
      "name": "Post-Tensioned Flat Slab",
      "description": "Flat slab using post-tensioning to manage span and deflection.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-bubbledeck-voided-slab",
      "name": "BubbleDeck Voided Slab",
      "description": "Voided biaxial slab concept reducing self-weight.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-hollow-core-precast-slab",
      "name": "Hollow-Core Precast Slab",
      "description": "Precast slab with longitudinal voids.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-composite-metal-deck-slab",
      "name": "Composite Metal-Deck Slab",
      "description": "Concrete slab acting compositely with profiled steel decking.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-ribbed-waffle-slab",
      "name": "Ribbed/Waffle Slab",
      "description": "Two-way ribbed slab for efficient longer-span floors.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-long-span-flat-plate",
      "name": "Long-Span Flat Plate",
      "description": "Flat plate requiring careful punching and deflection checks.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-high-performance-thin-slab",
      "name": "High-Performance Thin Slab",
      "description": "Thin slab concept using verified materials and serviceability design.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 6,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-precast-modular-floor-slab",
      "name": "Precast Modular Floor Slab",
      "description": "Factory-made units with engineered joints and diaphragm connections.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-timberconcrete-composite-slab",
      "name": "Timber–Concrete Composite Slab",
      "description": "Hybrid floor combining timber panels and concrete topping.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-steelconcrete-cellular-floor-system",
      "name": "Steel–Concrete Cellular Floor System",
      "description": "Floor integrating cellular beams and composite slab.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-seismic-diaphragm-optimized-slab",
      "name": "Seismic Diaphragm-Optimized Slab",
      "description": "Slab designed for in-plane force transfer and collector actions.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-floating-transfer-slab",
      "name": "Floating/Transfer Slab",
      "description": "Transfer slab supporting offset columns or walls.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-radiant-thermal-integrated-slab",
      "name": "Radiant-Thermal Integrated Slab",
      "description": "Slab incorporating hydronic heating or cooling services.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-smart-sensor-embedded-slab",
      "name": "Smart Sensor-Embedded Slab",
      "description": "Slab with sensors for strain, vibration or temperature.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-slab-topology-optimized-ribbed-slab",
      "name": "Topology-Optimized Ribbed Slab",
      "description": "Optimized rib layout under strength, vibration and construction constraints.",
      "group": "future-structural",
      "category": "Slab Design",
      "categoryId": "slab",
      "pdfPage": 7,
      "sourceSection": "Slab Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "slab"
    },
    {
      "id": "cat-future-structural-roof-long-span-space-frame-roof",
      "name": "Long-Span Space Frame Roof",
      "description": "Three-dimensional triangulated roof structure.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-cable-supported-roof",
      "name": "Cable-Supported Roof",
      "description": "Roof carried by tension cables and engineered anchorages.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-retractable-kinetic-roof",
      "name": "Retractable Kinetic Roof",
      "description": "Mechanically movable roof with operational safety controls.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-deployable-scissor-link-roof",
      "name": "Deployable Scissor-Link Roof",
      "description": "Folding roof using articulated scissor mechanisms.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-grid-shell-roof",
      "name": "Grid-Shell Roof",
      "description": "Curved lattice roof for efficient enclosure of large spaces.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-etfe-cushion-roof",
      "name": "ETFE Cushion Roof",
      "description": "Lightweight pneumatic cushion envelope on an engineered frame.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-solar-integrated-structural-roof",
      "name": "Solar-Integrated Structural Roof",
      "description": "Roof coordinated with photovoltaic panels and maintenance loads.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-green-roof-structural-system",
      "name": "Green Roof Structural System",
      "description": "Roof designed for saturated soil, vegetation and drainage loads.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-timber-gridshell-roof",
      "name": "Timber Gridshell Roof",
      "description": "Curved engineered-timber lattice roof.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-hybrid-steeltimber-roof-truss",
      "name": "Hybrid Steel–Timber Roof Truss",
      "description": "Long-span hybrid truss combining steel and engineered timber.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-air-supported-roof",
      "name": "Air-Supported Roof",
      "description": "Membrane roof stabilized by controlled internal air pressure.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-folded-plate-roof",
      "name": "Folded-Plate Roof",
      "description": "Plate-based roof using folded geometry for stiffness.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-diagrid-dome-roof",
      "name": "Diagrid Dome Roof",
      "description": "Dome formed by an interconnected diagonal structural grid.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-modular-prefabricated-roof-system",
      "name": "Modular Prefabricated Roof System",
      "description": "Repeatable factory-made roof modules with engineered connections.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-roof-smart-climate-responsive-roof",
      "name": "Smart Climate-Responsive Roof",
      "description": "Roof with automated shading or ventilation and fail-safe controls.",
      "group": "future-structural",
      "category": "Roof Structure Design",
      "categoryId": "roof",
      "pdfPage": 7,
      "sourceSection": "Roof Structure Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "roof"
    },
    {
      "id": "cat-future-structural-structural-staircase-cantilever-floating-staircase",
      "name": "Cantilever Floating Staircase",
      "description": "Treads supported by a concealed engineered wall or spine.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-double-helix-staircase",
      "name": "Double-Helix Staircase",
      "description": "Two interwoven stair flights within a shared vertical space.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-parametric-curved-staircase",
      "name": "Parametric Curved Staircase",
      "description": "Digitally modeled curved stair with verified geometry and supports.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-folded-plate-steel-staircase",
      "name": "Folded-Plate Steel Staircase",
      "description": "Folded steel plate acting as the primary stair structure.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-glass-tread-structural-staircase",
      "name": "Glass-Tread Structural Staircase",
      "description": "Laminated structural glass treads with engineered support.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-cable-suspended-staircase",
      "name": "Cable-Suspended Staircase",
      "description": "Stair supported by tension elements and engineered anchorages.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-space-frame-staircase",
      "name": "Space-Frame Staircase",
      "description": "Three-dimensional triangulated stair support system.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-modular-precast-staircase",
      "name": "Modular Precast Staircase",
      "description": "Factory-produced stair flights and landings.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-robotic-fabricated-staircase",
      "name": "Robotic-Fabricated Staircase",
      "description": "Digitally fabricated components with verified joints and tolerances.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-adaptive-kinetic-staircase",
      "name": "Adaptive Kinetic Staircase",
      "description": "Movable stair concept for specialized spaces with safeguards.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-cantilevered-spiral-staircase",
      "name": "Cantilevered Spiral Staircase",
      "description": "Spiral stair with cantilevered treads and central support.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-exoskeleton-staircase",
      "name": "Exoskeleton Staircase",
      "description": "External visible frame supporting the stair flight.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-timbersteel-hybrid-staircase",
      "name": "Timber–Steel Hybrid Staircase",
      "description": "Hybrid stair with engineered timber treads and steel supports.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-seismic-isolated-stair-connection",
      "name": "Seismic-Isolated Stair Connection",
      "description": "Connection detailed to accommodate inter-storey movement.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-structural-staircase-parametric-egress-optimized-staircase",
      "name": "Parametric Egress-Optimized Staircase",
      "description": "Geometry coordinated with occupancy, accessibility and egress rules.",
      "group": "future-structural",
      "category": "Staircase Design",
      "categoryId": "structural-staircase",
      "pdfPage": 8,
      "sourceSection": "Staircase Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "structural-staircase"
    },
    {
      "id": "cat-future-structural-retaining-wall-mechanically-stabilized-earth-wall",
      "name": "Mechanically Stabilized Earth Wall",
      "description": "Reinforced soil wall using geosynthetic or metallic reinforcement.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-soil-nailed-retaining-wall",
      "name": "Soil-Nailed Retaining Wall",
      "description": "In-situ reinforced ground system for suitable excavation conditions.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-anchored-diaphragm-wall",
      "name": "Anchored Diaphragm Wall",
      "description": "Deep retaining wall supported by anchors or struts.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-secant-pile-retaining-wall",
      "name": "Secant Pile Retaining Wall",
      "description": "Overlapping bored-pile wall for excavation support.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-contiguous-pile-wall",
      "name": "Contiguous Pile Wall",
      "description": "Adjacent bored piles used as a retaining system where suitable.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-top-down-construction-retaining-wall",
      "name": "Top-Down Construction Retaining Wall",
      "description": "Retaining system coordinated with staged basement construction.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-geocell-reinforced-retaining-wall",
      "name": "Geocell-Reinforced Retaining Wall",
      "description": "Geocell-based reinforced soil retaining system.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-gabion-terraced-retaining-wall",
      "name": "Gabion Terraced Retaining Wall",
      "description": "Terraced gabion system for suitable sites and hydraulic conditions.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-precast-modular-retaining-wall",
      "name": "Precast Modular Retaining Wall",
      "description": "Factory-made retaining units with engineered connections.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 8,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-counterfort-retaining-wall",
      "name": "Counterfort Retaining Wall",
      "description": "Reinforced concrete wall with counterforts.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 9,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-buttressed-retaining-wall",
      "name": "Buttressed Retaining Wall",
      "description": "Wall supported by engineered buttresses.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 9,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-hybrid-pile-and-anchor-wall",
      "name": "Hybrid Pile-and-Anchor Wall",
      "description": "Combined pile wall and anchor support system.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 9,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-seismic-resistant-retaining-wall",
      "name": "Seismic-Resistant Retaining Wall",
      "description": "System assessed for seismic earth pressures and displacement.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 9,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-smart-instrumented-retaining-wall",
      "name": "Smart Instrumented Retaining Wall",
      "description": "Wall with inclinometers, strain or pore-pressure monitoring.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 9,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    },
    {
      "id": "cat-future-structural-retaining-wall-nature-integrated-reinforced-soil-wall",
      "name": "Nature-Integrated Reinforced Soil Wall",
      "description": "Reinforced soil system coordinated with vegetation and erosion control.",
      "group": "future-structural",
      "category": "Retaining Wall Design",
      "categoryId": "retaining-wall",
      "pdfPage": 9,
      "sourceSection": "Retaining Wall Design",
      "source": "combined_building_design_catalog.pdf",
      "sourceStatus": "SOURCE_EXTRACTED_NAME_AND_DESCRIPTION",
      "generatorFamily": "retaining-wall"
    }
  ]
};
 const PILE_CATALOG=window.TERRAVEX_PILE_FOUNDATION_CATALOG_V107||null;
 const PILE_RECORDS=PILE_CATALOG?.records||[];
 const CATALOG=[...RAW_CATALOG.records,...PILE_RECORDS].map((r,i)=>Object.freeze({...r,index:i+1}));
 const GROUP_LABEL={building:'Building concepts & project names',architecture:'Architectural design categories',staircase:'Staircase design types',window:'Window design types','future-structural':'Future-oriented structural concepts','pile-foundation':'Pile foundation design options'};
 const GROUP_COUNTS={building:32,architecture:33,staircase:20,window:20,'future-structural':120,'pile-foundation':PILE_RECORDS.length};
 const SUBGROUPS=['Structural Design','Foundation Design','Column Design','Beam Design','Slab Design','Roof Structure Design','Staircase Design','Retaining Wall Design'];
 const VIEW_DEFS=[['iso','SUPPLEMENTARY ISOMETRIC VIEW','Static isometric SVG reference; use the interactive WebGL model above for orbit / zoom'],['plan','PLAN / TOP VIEW','Schematic top projection; not a setting-out drawing'],['elevation','FRONT / SIDE ELEVATION','Schematic elevation; dimensions are not established'],['section','SECTION / DETAIL VIEW','Conceptual cutaway; connections require engineering design']];
 let selected=null,selectedViews=null,pageLimit=24,filtered=[],selectedRefreshTimer=null,lastSelectedInputFingerprint='',selectedViewCache=new Map();
 const compositionBasket=new Map();
 let generationInProgress=false;
 const slugKey=value=>String(value||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'uncategorized';
 function categorySlotKey(rec){const sub=rec.group==='architecture'?rec.name:(rec.categoryId||rec.category||rec.name);return String(rec.group||'other')+':'+slugKey(sub)}
 function basketSelection(){return [...compositionBasket.values()].sort((a,b)=>CATALOG.indexOf(a)-CATALOG.indexOf(b));}
 function compositionId(items){return 'composition-'+items.map(x=>x.id).sort().join('--')}
 function makeComposition(items){const list=items.slice();if(!list.length)return null;const fv=values(),categories=[...new Set(list.map(categorySlotKey))];const baseName=fv.buildingUse||'Building';const floorText=fv.storeys?`${fv.storeys}-Storey`:'';return {id:compositionId(list),name:`${baseName} ${floorText} · ${list.length} Applied Design Components`.replace(/\s+/g,' ').trim(),group:'composition',category:'Multi-category coordinated design composition',description:list.map(x=>x.name+(x.description?': '+x.description:'')).join(' | '),pdfPage:[...new Set(list.map(x=>x.pdfPage))],source:'COMBINED_PDF_CATALOG_AND_CURATED_PILE_LIBRARY',sourceSection:'Multi-category composition; each PDF-derived or curated pile option retains its own sourceStatus and sourceSection',components:list.map(x=>({...x})),componentCount:list.length,categoryCount:categories.length,selectedAt:new Date().toISOString(),appliedOn:{buildingUse:fv.buildingUse,storeys:Number(fv.storeys||0),plotGeometry:fv.geometry},compositionRules:{oneDesignPerCategory:true,componentIds:list.map(x=>x.id),slotKeys:categories}}}
 function section01ModelStatus(){
  const studio=window.TERRAVEX_ENGINEERING_STUDIO||{};
  let model=null;try{model=studio.getLatest?.()||null;}catch(_){}
  const get=id=>$(id)?.value??'';
  const floors=Number(get('engFloors'));
  const use=get('engUse')||'residential';
  const shape=get('engGeometry')||'rectangle';
  const layout=get('engLayoutStyle')||'auto';
  if(!model)return {ready:false,model:null,reason:'Section 01 has no valid calculation. Correct the project/storey/geometry input and calculate again.'};
  if(!Number.isInteger(floors)||floors<1||floors>100)return {ready:false,model,reason:'Storeys must be a whole number from 1 to 100.'};
  if(Number(model.floors)!==floors)return {ready:false,model,reason:'Storey input changed; waiting for Section 01 recalculation.'};
  if(String(model.buildingUse||'')!==String(use))return {ready:false,model,reason:'Building type changed; waiting for Section 01 recalculation.'};
  if(String(model.shape||'')!==String(shape))return {ready:false,model,reason:'Footprint geometry changed; waiting for Section 01 recalculation.'};
  if(String(model.layoutStyle||'auto')!==String(layout))return {ready:false,model,reason:'Floor-plan arrangement changed; waiting for Section 01 recalculation.'};
  if((model.plotGeometrySpecified!==false)!==(shape!=='none'))return {ready:false,model,reason:'Plot geometry selection and calculated model do not match.'};
  const manual=!!$('tvxManualDimensionsEnabled')?.checked&&shape!=='none';
  const modelManual=String(model.autoAssumptions?.source||'').startsWith('USER-ENTERED');
  if(manual!==modelManual)return {ready:false,model,reason:'Manual / automatic dimension mode changed; waiting for Section 01 recalculation.'};
  if(manual){
   const near=(a,b)=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<=Math.max(1e-7,Math.abs(Number(b))*1e-8);
   const dimA=Number(get('tvxManualDimA'));
   const floorHeight=Number(get('tvxManualFloorHeight'));
   const coverage=Number(get('tvxManualCoverage'));
   if(!near(model.dimA,dimA))return {ready:false,model,reason:'Manual dimension A changed; waiting for recalculation.'};
   const geometryApi=window.TERRAVEX_FOOTPRINT_GEOMETRY_V128||{};
   const extended=!!geometryApi.isExtended?.(shape);
   const side=!!geometryApi.isSideGeometry?.(shape);
   const needsDimB=shape==='rectangle'||(extended&&!side);
   if(needsDimB&&!near(model.dimB,Number(get('tvxManualDimB'))))return {ready:false,model,reason:'Manual dimension B changed; waiting for recalculation.'};
   if(!near(model.floorHeight,floorHeight))return {ready:false,model,reason:'Floor-to-floor height changed; waiting for recalculation.'};
   if(!near(model.coverage,coverage))return {ready:false,model,reason:'Site coverage changed; waiting for recalculation.'};
  }
  if(!Number.isFinite(Number(model.plotArea))||Number(model.plotArea)<=0||!Number.isFinite(Number(model.height))||Number(model.height)<=0||!Array.isArray(model.sitePoints)||model.sitePoints.length<3){
   return {ready:false,model,reason:'Section 01 returned incomplete geometry or non-finite model values; output generation is blocked.'};
  }
  return {ready:true,model,reason:'Section 01 inputs and the calculated model are synchronized.'};
 }
 function renderCompositionBasket(){
  const host=$('tvxPdfCompositionBasket'),state=$('tvxPdfCatalogSelectionState'),gen=$('tvxPdfCatalogGeneratePack');
  const items=basketSelection(),status=section01ModelStatus();
  if(host){host.innerHTML=items.length?`<div class="tvx-composition-basket-head"><b>${items.length} design component${items.length===1?'':'s'} selected · ${new Set(items.map(categorySlotKey)).size} categories</b><button type="button" data-tvxc-clear-composition>Clear all</button></div><div class="tvx-composition-chip-list">${items.map(x=>`<span class="tvx-composition-chip"><b>${esc(x.category||x.group)}</b>${esc(x.name)}<button type="button" data-tvxc-remove-slot="${esc(categorySlotKey(x))}" aria-label="Remove ${esc(x.name)}">×</button></span>`).join('')}</div><p>Choose one design from each category. Generate Output Pack validates the current Section 01 model before committing the selected components.</p>`:'<div class="tvx-composition-empty">No design components added yet. Add a staircase, door, window, façade, roof or structural system from their categories.</div>';host.dataset.selectionCount=String(items.length);}
  if(state){const prefix=items.length?`${items.length} category selections staged`:'No category selections yet';state.textContent=prefix+' · '+(status.ready?'SECTION 01 CURRENT':status.reason);state.dataset.section01Ready=status.ready?'true':'false';}
  if(gen){gen.disabled=!items.length||generationInProgress;gen.textContent=generationInProgress?'Validating / applying…':items.length?`Generate Output Pack · ${items.length} component${items.length===1?'':'s'}`:'Generate Output Pack';}
 }
 function publishCompositionPreview(staged,status,source){
  const preview=staged.length&&status.ready?makeComposition(staged):null;
  window.TERRAVEX_DESIGN_PREVIEW=preview;
  if(preview){window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:preview.id,name:preview.name,components:preview.components,group:'composition',category:preview.category,previewOnly:true,source:source||'01B_COMPOSITION_CHANGE'}}));}
  else if(staged.length){window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{previewPending:true,stagedCount:staged.length,source:source||'01B_COMPOSITION_CHANGE'}}));}
  else{window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{clearPreview:true,source:source||'01B_COMPOSITION_CHANGE'}}));}
  return preview;
 }
 function toggleCompositionItem(id){
  const rec=CATALOG.find(x=>x.id===id);if(!rec)return false;
  const key=categorySlotKey(rec),existing=compositionBasket.get(key);
  if(existing?.id===rec.id)compositionBasket.delete(key);else compositionBasket.set(key,rec);
  renderResults();renderCompositionBasket();
  const staged=basketSelection(),status=section01ModelStatus();
  // Every selector mutation uses the same preview publication path.
  const note=$('tvxPdfCatalogApplyNote');
  if(note)note.textContent=compositionBasket.size?`${compositionBasket.size} category selections staged · ${status.ready?'current model preview is shown':'preview is waiting for a valid current Section 01 calculation'}. Press Generate Output Pack to validate and commit the composition.`:'Composition preview cleared. The committed design remains active until cleared.';
  try{publishCompositionPreview(staged,status,'01B_CARD_SELECTION');}catch(e){if(note)note.textContent+=' Live preview update failed: '+String(e.message||e);}
  try{if(status.ready){const studio=window.TERRAVEX_ENGINEERING_STUDIO,latest=studio?.getLatest?.();if(latest)studio?.drawFloorPlan?.(latest);}}catch(_){}
  return true;
 }
 function clearComposition({restore=true}={}){compositionBasket.clear();selected=null;selectedViews=null;lastSelectedInputFingerprint='';window.TERRAVEX_DESIGN_PREVIEW=null;window.TERRAVEX_ACTIVE_CATALOG_DESIGN=null;window.TERRAVEX_ACTIVE_PILE_FOUNDATION_SELECTION=null;const out=$('tvxPdfCatalogOutputs');if(out){out.hidden=true;out.innerHTML='';}if(restore){try{window.TERRAVEX_ENGINEERING_STUDIO?.calculate?.()}catch(_){}}renderResults();renderCompositionBasket();updateOutputDock(null);window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{clearPreview:true,source:'01B_CLEAR_COMPOSITION'}}));}
 function groupName(g){return GROUP_LABEL[g]||g}
 function values(){const e=window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.()||null,active=window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null;return {storeys:$('engFloors')?.value||$('tvxMansionLevels')?.value||'',plotLength:e?.dimA??$('tvxMansionPlotL')?.value??'',plotWidth:e?.dimB??$('tvxMansionPlotW')?.value??'',floorHeight:e?.floorHeight??$('tvxMansionFloorHeight')?.value??'',buildingUse:$('engUse')?.value||$('tvxMansionBuildingUse')?.value||'',projectTitle:e?.projectTitle||$('engProjectTitle')?.value||'',geometry:$('engGeometry')?.value||e?.shape||'',layout:$('engLayoutStyle')?.value||'',projectAreaM2:e?.plotArea??null,footprintM2:e?.footprint??null,grossFloorAreaM2:e?.gfa??null,conceptHeightM:e?.height??null,far:e?.far??null,coveragePercent:e?.coverage??null,perimeterM:e?.perimeter??null,finishAllowances:e?.finishes||[],jurisdiction:$('tvxMansionJurisdiction')?.value||'',codeProfile:$('tvxMansionCodeProfile')?.value||'',existingPreset:$('tvxDesignPreset')?.value||'',stairType:$('tvxMansionStairType')?.value||'',windowType:$('tvxWindowType')?.value||'',facade:$('tvxFacadeStyle')?.value||'',selectedDesignId:active?.id||'',selectedDesignName:active?.name||'',selectedDesignGroup:active?.group||'',selectedDesignCategory:active?.category||''}}
 function has(v){return v!==''&&v!==null&&v!==undefined}
 function h(tag,attrs,children=''){return `<${tag}${Object.entries(attrs||{}).map(([k,v])=>` ${k}="${esc(v)}"`).join(' ')}>${children}</${tag}>`}
 function svgText(x,y,t,size=13,fill='#d8e9ef',weight=500){return `<text x="${x}" y="${y}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(t)}</text>`}
 function ln(x1,y1,x2,y2,color='#77cbd5',w=2,dash=''){return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" ${dash?`stroke-dasharray="${dash}"`:''}/>`}
 function rect(x,y,w,h,fill='none',stroke='#77cbd5',sw=2,rx=0){return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`}
 function poly(points,fill='none',stroke='#77cbd5',sw=2){return `<polygon points="${points.map(p=>p.join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`}
 function circ(cx,cy,r,fill='none',stroke='#77cbd5',sw=2){return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`}
 function path(d,stroke='#77cbd5',sw=2,fill='none',dash=''){return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${dash?`stroke-dasharray="${dash}"`:''}/>`}
 function svgShell(rec,view,body){const title=rec.name+' · '+view.toUpperCase();return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 520" role="img" aria-label="${esc(title)}"><rect width="720" height="520" fill="#061724"/><g opacity=".18" stroke="#31566b" stroke-width="1">${Array.from({length:13},(_,i)=>ln(30+i*55,55,30+i*55,385,'#31566b',1)).join('')}${Array.from({length:7},(_,i)=>ln(25,70+i*52,695,70+i*52,'#31566b',1)).join('')}</g>${svgText(28,30,rec.name,17,'#e5f3f7',700)}${svgText(28,50,view==='iso'?'ISOMETRIC VIEW · SECTION 01 GEOMETRY':view==='plan'?'TOP / PLAN · SECTION 01 GEOMETRY':view==='elevation'?'ORTHOGRAPHIC ELEVATION · SECTION 01':'SECTION VIEW · SECTION 01 GEOMETRY',9,'#80bdc9',700)}${body}${ln(26,394,694,394,'#31586b',1)}${svgText(28,414,'SCHEMATIC ONLY · SAME AUTHORITATIVE SECTION 01 GEOMETRY',9,'#e6bc84',700)}${window.TERRAVEX_ENGINEERING_STUDIO?.getCatalogDimensionSummary?.(rec)||'<text x="28" y="470" fill="#f0bd78" font-size="10">DIMENSION SCHEDULE UNAVAILABLE · CALCULATE SECTION 01</text>'}${svgText(690,414,rec.group==='pile-foundation'?'CURATED PILE OPTION':'MODEL VIEW',8,'#8aaab6',500)}</svg>`}
 function renderUnifiedBuildingView(rec,view){
  const studio=window.TERRAVEX_ENGINEERING_STUDIO,r=studio?.getLatest?.();if(!r)return null;const model=studio?.getUnifiedProjectModel?.(r);if(!model?.valid)return null;const L=model.layout,site=model.geometry.siteBoundary,foot=model.geometry.buildingFootprint,floors=model.project.storeys,height=model.project.totalHeightM,centerText=(x,y,t,size=9,fill='#a9c7d3',weight=600)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(t)}</text>`,all=site.concat(foot),mnx=Math.min(...all.map(p=>p[0])),mxx=Math.max(...all.map(p=>p[0])),mny=Math.min(...all.map(p=>p[1])),mxy=Math.max(...all.map(p=>p[1])),spanX=Math.max(1,mxx-mnx),spanY=Math.max(1,mxy-mny),name=esc(rec?.name||model.project.buildingUse||'Selected building concept');
  let body='';
  if(view==='plan'){
   const k=Math.min(510/spanX,260/spanY),ox=360-(mnx+mxx)*k/2,oy=342+(mny+mxy)*k/2,xy=p=>[ox+p[0]*k,oy-p[1]*k],pts=a=>a.map(p=>xy(p).map(v=>v.toFixed(2)).join(',')).join(' ');
   if(model.project.plotAreaM2!==null)body+=poly(site.map(xy),'rgba(0,0,0,0)','#d18b3e',2.2);
   body+=poly(foot.map(xy),'#173f57','#a1e4ec',3);
   const zoneFill=['#285e71','#406a5a','#655782','#766144'];(L.zones||[]).forEach((z,i)=>{body+=poly(z.points.map(xy),zoneFill[i%zoneFill.length],'#a4c6d0',1.2);const c=xy(z.centroid);body+=centerText(c[0],c[1],z.label,8,'#f2fbff',600);});
   (L.corridorPolygons||[]).forEach(z=>body+=poly(z.points.map(xy),'rgba(74,174,207,.14)','#4ba9c1',1,'5 3'));
   (L.voids||[]).concat(L.voidOpenings||[]).forEach(z=>body+=poly(z.points.map(xy),'#061724','#c3b1d9',1.5,'5 4'));
   (L.corePolygons||[]).forEach(z=>body+=poly(z.points.map(xy),'#66527c','#d7b9ef',1.5));
   body+=centerText(360,84,`${model.project.shape.toUpperCase()} · ${spanX.toFixed(2)} × ${spanY.toFixed(2)} m BOUNDING EXTENTS`,10,'#bcebf3',700)+centerText(360,366,`${model.project.storeys} STOREYS · FOOTPRINT ${model.project.footprintAreaM2===null?'PROXY':model.project.footprintAreaM2.toFixed(2)+' m²'} · ${model.sourceBasis}`,9,'#a9c7d3',600);
  }else if(view==='iso'){
   const raw=p=>[(p[0]-p[1]),(p[0]+p[1])*.50];const proj=(p,z)=>{const q=raw(p);return [q[0],q[1]-z];};
   const cloud=[];foot.forEach(p=>{cloud.push(proj(p,0),proj(p,height));});const minU=Math.min(...cloud.map(p=>p[0])),maxU=Math.max(...cloud.map(p=>p[0])),minV=Math.min(...cloud.map(p=>p[1])),maxV=Math.max(...cloud.map(p=>p[1])),k=Math.min(500/Math.max(1,maxU-minU),250/Math.max(1,maxV-minV)),ox=360-(minU+maxU)*k/2,oy=350-(minV+maxV)*k/2,xy=p=>{const q=proj([p[0],p[1]],p[2]);return [ox+q[0]*k,oy+q[1]*k];};
   const faces=foot.map((a,i)=>{const b=foot[(i+1)%foot.length],pts=[xy([a[0],a[1],0]),xy([b[0],b[1],0]),xy([b[0],b[1],height]),xy([a[0],a[1],height])],depth=(a[0]+a[1]+b[0]+b[1])/2;return {pts,depth,i};}).sort((a,b)=>a.depth-b.depth);
   faces.forEach((f,i)=>body+=poly(f.pts,i%2?'#15516b':'#1c6880','#86d6e3',1.1));
   const roof=foot.map(p=>xy([p[0],p[1],height]));body+=poly(roof,'#43899a','#b3f1f5',2.2);
   for(let lev=1;lev<floors;lev++){const z=lev*model.project.floorHeightM,ring=foot.map(p=>xy([p[0],p[1],z]));body+=poly(ring,'none','rgba(190,235,242,.52)',.8);}
   body+=centerText(360,80,`${floors} STOREYS · TOTAL HEIGHT ${height.toFixed(2)} m`,10,'#bcebf3',700)+centerText(360,366,`${model.project.shape.toUpperCase()} · SAME FOOTPRINT AS PLAN AND DXF`,9,'#a9c7d3',600);
  }else{
   const wide=470,high=250,scale=Math.min(wide/spanX,high/Math.max(1,height)),x0=360-spanX*scale/2,y0=350;
   body+=rect(x0,y0-height*scale,spanX*scale,height*scale,'#174c64','#a1e4ec',2,2);
   for(let f=1;f<floors;f++){const y=y0-f*model.project.floorHeightM*scale;body+=ln(x0,y,x0+spanX*scale,y,'#95d7e2',.8);}
   body+=ln(x0-20,y0,x0+spanX*scale+20,y0,'#d18b3e',1.5)+ln(x0+spanX*scale+10,y0-height*scale,x0+spanX*scale+10,y0,'#efc17e',1.4);
   body+=centerText(360,82,`${model.project.storeys} STOREYS · ${height.toFixed(2)} m TOTAL HEIGHT`,10,'#bcebf3',700)+centerText(360,366,`ELEVATION WIDTH = FOOTPRINT BOUNDING EXTENT ${spanX.toFixed(2)} m`,9,'#a9c7d3',600);
  }
  body+=centerText(360,382,`${name} · MODEL REVISION ${model.revision}`,7,'#8eafbd',500);
  return svgShell({name:rec?.name||name,group:rec?.group||'building',pdfPage:rec?.pdfPage},view,body);
 }
 function viewBuilding(rec,view){
  const unifiedView=renderUnifiedBuildingView(rec,view);if(unifiedView)return unifiedView;
  let b='';const ctx=values(),actualFloors=Math.max(1,Math.min(100,Math.round(Number(ctx.storeys||5)||5))),floorsShown=Math.max(2,Math.min(12,actualFloors)),n=String(rec.name||'').toLowerCase();
  const campus=/airport|mall|campus|complex|arena|convention|industrial|facility|treatment|government|mobility hub|logistics/.test(n);
  const villa=/villa|residence|house|mansion|estate|home|eldercare/.test(n);
  const green=/eco|green|agro|timber|biophilic|sustainable|terr(a|a)park/.test(n);
  const medical=/hospital|medicore|healthcare/.test(n);
  const tower=/tower|heights|skyframe|nova|corporate|datavault|hotel|high-rise/.test(n);
  const floorLabel=actualFloors+' STOREYS · '+(floorsShown<actualFloors?floorsShown+' LEVEL BANDS SHOWN FOR LEGIBILITY':'ALL LEVEL BANDS SHOWN');
  if(view==='iso'){
   if(campus){
    b+=poly([[120,235],[385,235],[470,190],[205,190]],'#315e72','#a5e3e9',2)+poly([[120,235],[385,235],[385,310],[120,310]],'#1e455a','#8bd1db',2)+poly([[385,235],[470,190],[470,265],[385,310]],'#133448','#7ec5d2',2);
    b+=poly([[300,145],[485,145],[550,112],[365,112]],'#477d8c','#b5e6ea',2)+poly([[300,145],[485,145],[485,190],[300,190]],'#2b5b70','#9edee5',2)+poly([[485,145],[550,112],[550,157],[485,190]],'#21465c','#85c9d5',2);
    b+=poly([[165,175],[260,175],[295,156],[200,156]],'#3c6b5a','#a4d6aa',2)+poly([[165,175],[260,175],[260,220],[165,220]],'#244b48','#8ec59f',2);
    b+=svgText(132,350,'MULTI-BLOCK / PODIUM CAMPUS CONCEPT · SITE ACCESS AND FIRE ROUTES REQUIRED',9,'#a8c8d2');
   }else{
    const w=villa?300:green?245:tower?210:245,h=villa?150:green?235:tower?260:215,x0=(720-w-100)/2,y0=125;
    const topX=x0+75,topY=y0-42;
    b+=poly([[x0,y0],[x0+w,y0],[x0+w+75,topY],[x0+75,topY]],'#244c60','#76d2df',2.5);
    b+=poly([[x0,y0],[x0+w,y0],[x0+w,y0+h],[x0,y0+h]],'#173b4e','#76d2df',2.5);
    b+=poly([[x0+w,y0],[x0+w+75,topY],[x0+w+75,topY+h],[x0+w,y0+h]],'#102e40','#76d2df',2.5);
    for(let i=1;i<floorsShown;i++){const y=y0+i*(h/floorsShown);b+=ln(x0,y,x0+w,y,'#4e8294',1.3)+ln(x0+w,y,x0+w+75,y-42,'#4e8294',1.3)}
    for(let i=0;i<floorsShown;i++)for(let j=0;j<(villa?3:4);j++){const x=x0+20+j*(w-55)/(villa?3:4),y=y0+8+i*(h/floorsShown);b+=rect(x,y,Math.max(18,(w-90)/5),Math.max(8,Math.min(19,h/floorsShown-4)),'#75bac9','#9ee6eb',1,2)}
    if(villa)b+=poly([[x0-8,y0],[x0+w/2,y0-58],[x0+w+8,y0]],'#6f7a69','#bed7ad',2);
    if(green){b+=rect(x0+14,y0-6,w*.38,9,'#527c58','#b2d59b',1,2)+rect(x0+w*.58,y0-6,w*.26,9,'#527c58','#b2d59b',1,2);b+=svgText(x0+4,y0+h+24,'GREEN ROOF / PV ZONES · PRODUCT AND LOAD DATA REQUIRED',9,'#b4d69f')}
    if(medical){b+=rect(x0+w*.38,y0+10,w*.26,Math.max(24,h*.23),'#b17c43','#e7c58f',1,3);b+=svgText(x0+w*.40,y0+35,'CORE',8,'#fff0ce',700)}
    if(tower)b+=svgText(x0+4,y0+h+24,'VERTICAL TOWER MASSING · WIND / SEISMIC / FIRE REVIEW REQUIRED',9,'#e8c38e');
    else if(villa)b+=svgText(x0+4,y0+h+24,'LOW-RISE RESIDENTIAL MASSING · ROOM SCHEDULE NOT IMPLIED',9,'#a8c8d2');
    else if(!green&&!medical)b+=svgText(x0+4,y0+h+24,'BUILDING ENVELOPE · MEMBER SIZES NOT DESIGNED',9,'#a8c8d2');
   }
   b+=svgText(28,380,floorLabel,10,'#a8c8d2',600);
  }else if(view==='plan'){
   if(campus){b+=rect(105,90,210,115,'#14384b','#8ed5de',2)+rect(360,90,245,115,'#14384b','#8ed5de',2)+rect(190,250,340,95,'#183f52','#9bdce4',2);b+=rect(330,215,65,40,'#244f60','#e0bd86',1.5);b+=svgText(120,155,'MAIN BLOCK',10)+svgText(380,155,medical?'CLINICAL / SERVICE WING':'SECONDARY BLOCK',10)+svgText(240,302,'PODIUM / SHARED FACILITY',10,'#e0bd86');}
   else{b+=rect(105,82,510,265,'#0b2434','#94d9e1',3);if(green){b+=rect(280,175,160,90,'#1a4b3e','#8ac79a',2)+svgText(300,223,'GREEN COURT',10,'#c2e5b4',700)}else if(villa){b+=rect(280,155,160,105,'#21475a','#b2e3e8',2)+svgText(300,213,'LIVING CORE',10)}else{b+=ln(360,82,360,347,'#78cbd6',2)+ln(105,215,615,215,'#78cbd6',2);b+=rect(285,226,68,105,'#21475a','#aadfe4',1.5)+rect(375,94,90,105,'#21475a','#aadfe4',1.5);b+=svgText(290,282,'CORE',9,'#e8c38e',700)}b+=svgText(120,370,medical?'HEALTHCARE ZONING · DEPARTMENT AND EGRESS SCHEDULE REQUIRED':green?'CLIMATE-RESPONSIVE ZONING · LANDSCAPE / SERVICE COORDINATION REQUIRED':'SCHEMATIC FLOOR PLATE · NO ROOM SIZES OR SETOUT IMPLIED',9,'#a8c8d2');}
  }else if(view==='elevation'){
   const y=78,h=285,w=campus?500:320,x=campus?110:200;b+=rect(x,y,w,h,'#122f40','#9edee5',2.5);for(let i=1;i<floorsShown;i++)b+=ln(x,y+i*h/floorsShown,x+w,y+i*h/floorsShown,'#70a9b8',1.6);for(let i=0;i<floorsShown;i++)for(let j=0;j<5;j++)b+=rect(x+18+j*(w-55)/5,y+7+i*h/floorsShown,Math.max(16,(w-110)/7),Math.max(7,Math.min(15,h/floorsShown-3)),'#4c8495','#9de1e5',1.1,2);if(villa)b+=path(`M${x-8} ${y+15} L${x+w/2} ${y-45} L${x+w+8} ${y+15}`,'#b5d2a1',3,'none');b+=ln(125,363,595,363,'#c6e3e8',2)+svgText(130,385,'FRONT FACADE · OPENING RHYTHM AND DIMENSIONS ARE CONCEPTUAL',9,'#a8c8d2');b+=svgText(28,410,floorLabel,9,'#e8c38e');
  }else{
   const x=160,y=76,w=400,h=280;b+=rect(x,y,w,h,'#102f40','#98dce3',2);for(let i=1;i<floorsShown;i++){let yy=y+i*h/floorsShown;b+=ln(x,yy,x+w,yy,'#83c3cd',2)}for(let xx of [205,330,455,530])b+=rect(xx,y,9,h,'#49758a','#a5dfe5',1);b+=rect(185,342,350,13,'#b17c43','#e1b77c',1);b+=svgText(170,385,'SECTION THROUGH FLOOR PLATES / CORE · REINFORCEMENT AND MEMBER SIZES NOT DESIGNED',8,'#e8c38e');b+=svgText(28,410,floorLabel,9,'#e8c38e');
  }
  return svgShell(rec,view,b);
 }
 function viewStair(rec,view){let b='',name=rec.name.toLowerCase(),spiral=/spiral|helix|helical|curved/.test(name),u=/u-shaped|dog-legged|scissor|split/.test(name),l=/l-shaped|winder/.test(name),n=10;
  if(view==='iso'){
   if(spiral){b+=rect(348,104,16,245,'#4b8798','#a9e6ea',1.5);for(let i=0;i<12;i++){let a=-Math.PI/2+i*.42,rx=100,ry=68,cx=355,cy=295-i*13,x=cx+Math.cos(a)*rx,y=cy+Math.sin(a)*ry;b+=poly([[x,y],[x+48,y-9],[cx+Math.cos(a+.24)*rx,cy+Math.sin(a+.24)*ry-8],[cx+Math.cos(a+.24)*rx+48,cy+Math.sin(a+.24)*ry-17]],'#286074','#8ed8e2',1.2)}b+=svgText(465,135,'CENTRAL SUPPORT',10,'#e5c18e')}
   else{for(let i=0;i<n;i++){let x=175+i*34,y=305-i*17;b+=poly([[x,y],[x+46,y-10],[x+58,y-2],[x+12,y+8]],'#2a6477','#9ce5ea',1.2)+poly([[x,y],[x+12,y+8],[x+12,y+20],[x,y+12]],'#194256','#6bb4c5',1)}b+=path('M168 300 L505 130','#e7bd83',3,'none','7 5');if(/cantilever|floating/.test(name))b+=ln(180,320,530,320,'#8fb6c2',2,'6 5');if(/cable|suspended/.test(name))b+=ln(210,110,210,285,'#d6b981',2)+ln(490,75,490,135,'#d6b981',2)}
   b+=svgText(180,365,'TREAD / SUPPORT FORM · CONNECTIONS ARE NOT SIZED',10,'#a8c8d2');
  }else if(view==='plan'){
   if(spiral){b+=circ(360,215,120,'none','#8ad8e0',3)+circ(360,215,88,'none','#598da2',2)+circ(360,215,25,'#274d60','#d8b77c',2);for(let i=0;i<12;i++){const a=i*Math.PI/6;b+=ln(360+25*Math.cos(a),215+25*Math.sin(a),360+120*Math.cos(a),215+120*Math.sin(a),'#74c4d0',1.2)}}else if(u){b+=rect(175,100,155,230,'none','#76cbd5',2)+rect(390,100,155,230,'none','#76cbd5',2);for(let i=0;i<8;i++){b+=ln(185+i*18,112,185+i*18,205,'#7dbfca',1)+ln(400+i*18,225,400+i*18,318,'#7dbfca',1)}b+=rect(330,185,60,60,'#21465a','#9ddfe5',1.5)}else if(l){b+=rect(180,110,165,100,'none','#7fd2dc',2)+rect(345,210,165,100,'none','#7fd2dc',2);for(let i=0;i<7;i++){b+=ln(190+i*21,115,190+i*21,205,'#7dbfca',1)+ln(350+i*21,215,350+i*21,305,'#7dbfca',1)}}else{b+=rect(190,130,340,170,'none','#7fd2dc',2);for(let i=1;i<10;i++)b+=ln(190+i*34,130,190+i*34,300,'#7dbfca',1)}
   b+=svgText(185,365,'PLAN OF FLIGHTS / LANDINGS · VERIFY EGRESS WIDTH AND CLEARANCES',10,'#e8c38e');
  }else if(view==='elevation'){
   let x=180,y=325;for(let i=0;i<10;i++){x+=30;y-=20;b+=ln(x-30,y,x,y,'#8cd6de',2)+ln(x,y,x,y+20,'#8cd6de',2)}b+=ln(170,330,500,110,'#e7bd83',3)+ln(170,345,520,345,'#90aeb9',2);b+=svgText(180,380,'RISE / GOING / HANDRAIL PROFILE · DIMENSIONS REQUIRED',10,'#a8c8d2');
  }else{
   b+=path('M170 325 L200 325 L200 305 L230 305 L230 285 L260 285 L260 265 L290 265 L290 245 L320 245 L320 225 L350 225 L350 205 L380 205 L380 185 L410 185 L410 165 L440 165 L440 145 L470 145 L470 125 L500 125','#89d4de',3);
   b+=path('M170 350 L205 350 L505 150','#e5bb80',3);for(let i=0;i<8;i++)b+=ln(210+i*30,305-i*20,210+i*30,350-i*20,'#6ea4b6',1);b+=svgText(170,385,'SUPPORT / ANCHORAGE / VIBRATION / FIRE EGRESS REVIEW REQUIRED',9,'#e8c38e');
  }return svgShell(rec,view,b);
 }
 function viewWindow(rec,view){let b='',n=rec.name.toLowerCase(),round=/round|circular/.test(n),arch=/arched/.test(n),bay=/bay|bow/.test(n),louver=/louver/.test(n),double=/double-glazed|acoustic/.test(n),skylight=/skylight|clerestory/.test(n),panels=/folding/.test(n)?4:/sliding/.test(n)?2:3;
  if(view==='iso'){
   b+=poly([[130,105],[475,105],[575,55],[230,55]],'#31596b','#79cbd5',2)+poly([[130,105],[475,105],[475,340],[130,340]],'#173c50','#79cbd5',2)+poly([[475,105],[575,55],[575,290],[475,340]],'#102b3c','#79cbd5',2);
   if(bay)b+=poly([[225,155],[385,155],[430,185],[430,275],[225,275]],'#2a6c80','#b2edf0',3);else if(round)b+=circ(310,220,72,'#2a6c80','#c4eef0',4);else if(arch)b+=path('M235 290 L235 200 Q310 105 385 200 L385 290 Z','#c4eef0',4,'#2a6c80');else b+=rect(230,145,160,145,'#2a6c80','#c4eef0',4,2);
   if(louver){for(let i=0;i<7;i++)b+=ln(240,160+i*18,380,150+i*18,'#d8bd88',3)}else if(!round&&!arch){for(let i=1;i<panels;i++)b+=ln(230+i*160/panels,145,230+i*160/panels,290,'#b6e6ec',2)}
   if(double)b+=svgText(430,320,'MULTI-PANE / CAVITY',9,'#e5c18e');b+=svgText(150,370,'WALL / FRAME / GLAZING ASSEMBLY · SPECIFICATION REQUIRED',9,'#a8c8d2');
  }else if(view==='plan'){
   b+=rect(105,185,510,55,'#385c6a','#91cbd3',2);b+=rect(265,165,190,95,'#19455b','#b5edf0',2);b+=ln(265,165,265,260,'#b5edf0',3);b+=ln(455,165,455,260,'#b5edf0',3);
   if(double){b+=ln(280,180,440,180,'#d1bb8d',2)+ln(280,245,440,245,'#d1bb8d',2)}b+=svgText(110,285,'WALL THICKNESS / FRAME REVEAL',10)+svgText(270,150,'GLAZING / SASH',10,'#e5c18e');
  }else if(view==='elevation'){
   if(round)b+=circ(360,220,105,'#22536a','#b4e8ec',5);else if(arch)b+=path('M230 330 L230 220 Q360 65 490 220 L490 330 Z','#b8edf0',4,'#22536a');else if(bay)b+=poly([[220,140],[420,140],[500,205],[500,330],[220,330]],'#22536a','#b8edf0',4);else b+=rect(220,130,280,205,'#22536a','#b8edf0',4);
   for(let i=1;i<panels;i++)b+=ln(220+i*280/panels,140,220+i*280/panels,325,'#9edce4',2);if(louver)for(let i=0;i<6;i++)b+=ln(230,165+i*24,490,165+i*24,'#d6bd8c',2);b+=svgText(220,370,'FRAME / SASH / GLASS DIVISION · SAFETY GLAZING AND WIND DESIGN NOT CHECKED',9,'#e8c38e');
  }else{
   b+=rect(110,150,500,130,'#284c5f','#89cbd4',2);b+=rect(250,110,220,210,'#193f53','#b4e8ec',3);b+=rect(278,125,7,180,'#d8b77f','#d8b77f',1);b+=rect(435,125,7,180,'#d8b77f','#d8b77f',1);b+=rect(302,135,44,160,'#4a8ca0','#b4e8ec',1);b+=rect(365,135,44,160,'#4a8ca0','#b4e8ec',1);b+=svgText(150,335,'WALL',10)+svgText(266,98,'FRAME / GASKET / GLAZING',10,'#e5c18e')+svgText(150,370,'THERMAL / ACOUSTIC / WATERPROOFING PERFORMANCE REQUIRES PRODUCT DATA',9,'#a8c8d2');
  }return svgShell(rec,view,b);
 }
 function viewStructural(rec,view){const fam=rec.generatorFamily;let b='',n=rec.name.toLowerCase();
  if(fam==='foundation'){
   if(view==='iso'){b+=poly([[150,250],[420,250],[535,190],[265,190]],'#477b8d','#9bdce3',2)+poly([[150,250],[420,250],[420,305],[150,305]],'#315c70','#9bdce3',2)+poly([[420,250],[535,190],[535,245],[420,305]],'#24475b','#9bdce3',2);for(let x=190;x<410;x+=55)b+=rect(x,302,18,95,'#315e72','#e0bd84',1.5);b+=svgText(175,375,'RAFT / PILE / CAISSON CONCEPT · SOIL PROFILE REQUIRED',9,'#e8c38e')}
   else if(view==='plan'){b+=rect(175,100,365,245,'#183d52','#8ed9e2',3);for(let x=220;x<=500;x+=70)for(let y=145;y<=305;y+=65)b+=circ(x,y,9,'#d7b980','#d7b980',1);b+=svgText(180,375,'FOUNDATION GRID / PILE POSITIONS ARE SYMBOLIC',10,'#e8c38e')}
   else if(view==='elevation'){b+=rect(160,180,400,70,'#376a7b','#a5e1e7',2);for(let x=205;x<530;x+=75)b+=rect(x,250,22,120,'#264e64','#8fd3df',2);b+=ln(130,370,590,370,'#d7b980',3);b+=svgText(160,155,'FOUNDATION BEARING / LOAD PATH',11)}
   else{b+=rect(120,110,480,255,'#5d4d39','#d3b282',1);for(let i=0;i<6;i++)b+=ln(120,145+i*34,600,145+i*34,'#9a805c',1,'5 4');b+=rect(170,235,390,46,'#376a7b','#9bdde4',2);for(let x=215;x<540;x+=70)b+=rect(x,281,16,90,'#2b556b','#e4c18b',1);b+=svgText(130,92,'STRATUM / GROUNDWATER / BEARING DATA NOT PROVIDED',10,'#e8c38e')}
  }else if(fam==='column'){
   if(view==='iso'){b+=poly([[270,120],[390,120],[435,96],[315,96]],'#73a7b6','#c0eaf0',2)+poly([[270,120],[390,120],[390,340],[270,340]],'#35677c','#a8e2e8',2)+poly([[390,120],[435,96],[435,316],[390,340]],'#244c61','#8acdd7',2);for(let i=1;i<7;i++)b+=ln(270,120+i*220/7,390,120+i*220/7,'#8fc7d1',1);b+=rect(245,340,170,25,'#b68c57','#e5c590',1);b+=svgText(460,180,'SECTION / COMPOSITE CORE',9,'#e8c38e')}
   else if(view==='plan'){b+=rect(260,120,190,190,'#36677a','#b5e6eb',2);b+=rect(282,142,146,146,'#173e52','#8fd4df',2);for(let x of [275,435])for(let y of [135,295])b+=circ(x,y,5,'#dfbd84','#dfbd84',1);b+=svgText(205,355,'COLUMN CROSS-SECTION / MATERIAL BUILD-UP',10)}
   else if(view==='elevation'){b+=rect(290,95,130,255,'#376b7c','#9ce0e7',2);for(let i=0;i<8;i++)b+=ln(290,115+i*30,420,115+i*30,'#77b7c5',1);b+=ln(250,350,460,350,'#e2bd86',3);b+=svgText(260,380,'AXIAL / FLEXURE / SLENDERNESS REVIEW REQUIRED',9,'#e8c38e')}
   else{b+=rect(270,100,170,280,'#315f72','#a4dfe7',2);for(let x of [290,420])b+=ln(x,105,x,375,'#e2bc84',3);for(let i=0;i<8;i++)b+=ln(276,115+i*35,434,115+i*35,'#77b9c9',1);b+=svgText(130,405,'REINFORCEMENT / COMPOSITE INTERFACE / CONFINEMENT DETAILS NOT DESIGNED',9,'#e8c38e')}
  }else if(fam==='beam'){
   if(view==='iso'){b+=poly([[125,185],[520,185],[595,150],[200,150]],'#6b9cad','#b5e9ee',2)+poly([[125,185],[520,185],[520,255],[125,255]],'#396b80','#a5e3e8',2)+poly([[520,185],[595,150],[595,220],[520,255]],'#285369','#85c9d5',2);for(let i=0;i<6;i++)b+=circ(210+i*55,218,14,'#071a27','#8fd2db',2);b+=svgText(145,300,'WEB / FLANGE / SHEAR CONNECTION CONCEPT',10,'#e8c38e')}
   else if(view==='plan'){b+=rect(125,175,470,65,'#315f72','#a4e2e9',2);for(let i=0;i<7;i++)b+=circ(175+i*60,207,10,'#071a27','#8dd1dd',2);b+=svgText(130,280,'BEAM PLAN / SERVICE OPENINGS — COORDINATION REQUIRED',10)}
   else if(view==='elevation'){b+=rect(140,185,440,80,'#386a7d','#a4e1e8',2);if(/vierendeel|truss|link|seismic/.test(n)){for(let i=0;i<6;i++)b+=ln(150+i*70,190,210+i*70,260,'#e3bd85',2)+ln(150+i*70,260,210+i*70,190,'#e3bd85',2)}else for(let i=0;i<8;i++)b+=circ(185+i*48,225,12,'#071a27','#8ed1dc',1.7);b+=svgText(140,300,'SPAN / SUPPORT / CAMBER / STABILITY NOT VERIFIED',10,'#e8c38e')}
   else{b+=rect(175,155,370,95,'#376b7d','#a2e0e7',2);b+=rect(335,115,50,175,'#b08751','#e2c18e',2);b+=svgText(185,330,'SHEAR / FLEXURE / TORSION / DEFLECTION / CONNECTION DETAIL',10,'#e8c38e')}
  }else if(fam==='slab'){
   if(view==='iso'){b+=poly([[135,205],[450,205],[575,145],[260,145]],'#477e90','#b1e8ed',2)+poly([[135,205],[450,205],[450,260],[135,260]],'#315d72','#93d6e1',2)+poly([[450,205],[575,145],[575,200],[450,260]],'#24495d','#84cbd8',2);for(let i=0;i<5;i++)b+=ln(180+i*55,198-i*10,180+i*55,254-i*10,'#e0bd86',2);b+=svgText(150,305,'VOID / RIB / DECK / POST-TENSIONING ZONE',10,'#e8c38e')}
   else if(view==='plan'){b+=rect(140,95,440,250,'#244e63','#9ee0e7',2);for(let x=170;x<570;x+=50)for(let y=125;y<330;y+=46){if(/bubbledeck|voided/.test(n))b+=circ(x,y,10,'#071a27','#e0bd86',1.3);else b+=rect(x-8,y-8,16,16,'#071a27','#78bdca',1)}b+=svgText(150,375,'PANEL / RIB / VOID LAYOUT — STRUCTURAL ANALYSIS REQUIRED',10)}
   else if(view==='elevation'){b+=rect(130,185,460,55,'#3a6b7b','#a6e3e9',2);for(let x=155;x<575;x+=28)b+=ln(x,240,x,285,'#e2bc84',2);b+=ln(130,285,590,285,'#9bd4df',2);b+=svgText(135,325,'SLAB THICKNESS / SUPPORT CONDITIONS NOT SET',10,'#e8c38e')}
   else{b+=rect(125,150,470,135,'#315f72','#9de0e7',2);for(let x=150;x<580;x+=55)b+=poly([[x,285],[x+22,285],[x+22,320],[x,320]],'#94724f','#d6b37e',1);b+=svgText(130,360,'PUNCHING / FLEXURE / SHEAR / VIBRATION / DIAPHRAGM CHECKS REQUIRED',9,'#e8c38e')}
  }else if(fam==='roof'){
   if(view==='iso'){b+=poly([[115,250],[355,105],[605,250],[355,320]],'#315e72','#a6e4e9',2);if(/space frame|grid-shell|diagrid|dome/.test(n)){for(let i=0;i<5;i++){b+=ln(145+i*48,235-i*23,355+i*36,300-i*14,'#d9bd87',1.5)+ln(355+i*36,300-i*14,565-i*48,235-i*23,'#87d0da',1.5)}}else{for(let i=0;i<8;i++)b+=ln(150+i*55,230-i*33,355,112,'#d9bd87',1.5);b+=ln(150,230,355,320,'#85cbd5',2)+ln(560,230,355,320,'#85cbd5',2)}b+=svgText(160,365,'ROOF LOAD PATH / WIND UPLIFT / DRAINAGE / MOVING SYSTEMS REVIEW',9,'#e8c38e')}
   else if(view==='plan'){b+=rect(120,100,480,240,'#142f40','#a0e0e7',2);for(let i=1;i<7;i++)b+=ln(120+i*480/7,100,120+i*480/7,340,'#77bfc9',1.4);for(let i=1;i<4;i++)b+=ln(120,100+i*240/4,600,100+i*240/4,'#77bfc9',1.4);b+=svgText(135,375,'ROOF GRID / MODULE LAYOUT · SUPPORT AND DRAINAGE TO BE DESIGNED',9,'#e8c38e')}
   else if(view==='elevation'){b+=path('M120 295 L360 105 L600 295','#9bdde5',4)+ln(120,295,600,295,'#9bdde5',3);for(let i=0;i<7;i++)b+=ln(150+i*35,270-i*27,360,105,'#d7b980',1.3);b+=svgText(135,335,'TRUSS / ARCH / MEMBRANE PROFILE · NOT A FABRICATION DRAWING',9,'#e8c38e')}
   else{b+=rect(140,155,440,150,'#284d60','#97d9e2',2);b+=poly([[140,155],[360,70],[580,155]],'#3f7485','#b1e5e9',2);b+=svgText(150,340,'ANCHORS / BRACING / MEMBRANE PRESSURE / THERMAL / FIRE DETAIL',9,'#e8c38e')}
  }else if(fam==='retaining-wall'){
   if(view==='iso'){b+=poly([[170,170],[470,170],[555,120],[255,120]],'#977c5b','#e0bf8b',2)+poly([[170,170],[470,170],[470,335],[170,335]],'#456d7d','#a1dce4',2)+poly([[470,170],[555,120],[555,285],[470,335]],'#2b4e60','#86c8d3',2);for(let i=0;i<5;i++)b+=ln(255+i*48,125,255+i*48,295,'#d8b47a',2);b+=svgText(180,370,'BACKFILL / REINFORCEMENT / DRAINAGE / WALL SYSTEM',9,'#e8c38e')}
   else if(view==='plan'){b+=rect(110,105,480,250,'#3e523f','#c0d2a2',1);b+=rect(300,105,60,250,'#3c6e80','#9cdfe6',2);for(let i=0;i<5;i++)b+=ln(300,125+i*45,220,125+i*45,'#ddba80',2);b+=svgText(120,385,'WALL ALIGNMENT / ANCHOR GRID / REINFORCED ZONE',10)}
   else if(view==='elevation'){b+=rect(280,110,100,240,'#3b6e80','#a5e0e7',2);for(let i=0;i<6;i++)b+=ln(280,125+i*40,380,125+i*40,'#80bac6',1.2);b+=ln(120,350,590,350,'#d6b781',3);b+=svgText(125,100,'RETAINING FACE / COPING / DRAINAGE',10)}
   else{b+=rect(130,110,245,260,'#977c58','#d9bc89',1);b+=rect(375,120,65,250,'#3f7183','#a2e1e7',2);b+=poly([[440,120],[585,65],[585,370],[440,370]],'#4c5a43','#c0d0a0',1);for(let i=0;i<4;i++)b+=ln(380,160+i*45,515,160+i*45,'#dfbb82',2);b+=svgText(130,405,'EARTH PRESSURE / WATER / SLIDING / OVERTURNING / GLOBAL STABILITY',9,'#e8c38e')}
  }else{
   // General structural frame / facade concept.
   if(view==='iso'){b+=poly([[160,125],[450,125],[545,75],[255,75]],'#315e72','#a5e3e9',2)+poly([[160,125],[450,125],[450,340],[160,340]],'#1e455a','#8bd1db',2)+poly([[450,125],[545,75],[545,290],[450,340]],'#133448','#7ec5d2',2);for(let i=1;i<6;i++)b+=ln(160,125+i*215/6,450,125+i*215/6,'#7cc6d1',1.4);for(let x of [160,255,350,450])b+=ln(x,125,x,340,'#c3e3e6',3);for(let i=0;i<5;i++)b+=ln(160+i*58,125+i*43,255+i*58,168+i*43,'#e3ba7e',2);b+=svgText(170,370,'PRIMARY FRAME / LATERAL SYSTEM / CONNECTIONS TO BE ENGINEERED',9,'#e8c38e')}
   else if(view==='plan'){b+=rect(135,100,450,260,'#16384b','#92d6e0',2);for(let x=180;x<565;x+=95)for(let y=145;y<335;y+=95)b+=rect(x-7,y-7,14,14,'#e1bd84','#e1bd84',1);for(let x=180;x<565;x+=95)b+=ln(x,100,x,360,'#6cb4c4',1,'5 5');for(let y=145;y<335;y+=95)b+=ln(135,y,585,y,'#6cb4c4',1,'5 5');b+=svgText(140,385,'GRID / CORE / SUPPORT POSITIONS ARE SYMBOLIC',10)}
   else if(view==='elevation'){b+=rect(160,95,400,270,'#163b50','#8fd7e0',2);for(let i=1;i<6;i++)b+=ln(160,95+i*45,560,95+i*45,'#75b7c5',1.4);for(let x of [160,260,360,460,560])b+=ln(x,95,x,365,'#9bdfe5',2.5);for(let i=0;i<5;i++)b+=ln(160+i*80,95+i*54,260+i*80,149+i*54,'#d8b983',2);b+=svgText(160,390,'FRAME / BRACING ELEVATION · NO MEMBER CAPACITY CHECK',9,'#e8c38e')}
   else{b+=rect(175,105,365,265,'#203f50','#91d8e2',2);for(let i=1;i<6;i++)b+=rect(175,105+i*43,365,7,'#9e815b','#d5b77e',1);for(let x of [205,350,500])b+=rect(x,105,9,265,'#47778a','#9ddde4',1);b+=svgText(180,405,'LOAD PATH / DRIFT / STABILITY / CONNECTIONS REQUIRE ANALYSIS',9,'#e8c38e')}
  }
  return svgShell(rec,view,b);
 }
 function viewFeature(rec,view){const n=rec.name.toLowerCase();if(/window/.test(n))return viewWindow(rec,view);if(/stair/.test(n))return viewStair(rec,view);if(/elevation|floor plan|building front/.test(n))return viewBuilding(rec,view);if(/wall/.test(n))return viewStructural({...rec,generatorFamily:'retaining-wall'},view);if(/roof|terrace|ceiling|solar panel/.test(n))return viewStructural({...rec,generatorFamily:'roof'},view);
  let b='';const site=/pool|garden|landscape|parking|driveway|gate|boundary/.test(n),room=/room|kitchen|bathroom|dining|office/.test(n);
  if(site){if(view==='iso'){b+=poly([[115,245],[420,245],[580,170],[275,170]],'#254b45','#91d8bd',2)+poly([[115,245],[420,245],[420,325],[115,325]],'#234a52','#8ed5ce',2)+poly([[420,245],[580,170],[580,250],[420,325]],'#193843','#78c2cf',2);b+=rect(220,205,105,55,'#1d6680','#8bdce7',2)+circ(445,230,30,'#315e47','#9cddb6',2);b+=svgText(135,365,'SITE / ACCESS / DRAINAGE / LANDSCAPE CONCEPT',10)}else if(view==='plan'){b+=rect(100,90,520,270,'#1e483e','#8bd4ab',2);b+=rect(140,120,160,75,'#1f6b88','#84dbe7',1.5);b+=rect(335,120,245,75,'#34586b','#abdde6',1.5);for(let i=0;i<5;i++)b+=circ(165+i*85,285,20,'#426a45','#aed29e',1.5);b+=svgText(130,390,'SITE ZONES / ACCESS ROUTES / LANDSCAPE SYMBOLS',10)}else{b+=rect(120,145,470,175,'#274c49','#91d5b2',2);b+=rect(180,175,130,100,'#1f6980','#8adce4',2);b+=rect(370,180,160,90,'#476448','#acd19e',2);b+=svgText(130,355,'SITE FEATURE / LEVELS / EDGE TREATMENT',10)}}
  else if(room){if(view==='iso'){b+=poly([[160,230],[430,230],[525,175],[255,175]],'#315d70','#a5e3e9',2)+poly([[160,230],[430,230],[430,340],[160,340]],'#1f4659','#96dbe4',2)+poly([[430,230],[525,175],[525,285],[430,340]],'#173649','#7fc8d5',2);b+=rect(220,255,70,40,'#926f4e','#e1bd88',1)+rect(320,260,65,35,'#487383','#a8e0e7',1);b+=svgText(170,370,'ROOM / FIXTURE LAYOUT CONCEPT',10)}else{b+=rect(145,100,430,250,'#112e40','#98d9e1',2);b+=ln(360,100,360,350,'#78c4d0',2)+ln(145,225,575,225,'#78c4d0',2);b+=rect(190,145,110,55,'#315d70','#aedfe6',1.5)+rect(400,255,120,55,'#315d70','#aedfe6',1.5);b+=svgText(160,380,'ROOM ZONING / FURNITURE SYMBOLS / CLEARANCE REVIEW',9,'#e8c38e')}}
  else{if(view==='iso'){b+=poly([[175,155],[430,155],[520,110],[265,110]],'#315a6b','#a4e2e8',2)+poly([[175,155],[430,155],[430,320],[175,320]],'#214659','#93d7e1',2)+poly([[430,155],[520,110],[520,275],[430,320]],'#173649','#75c3d1',2);for(let i=0;i<4;i++)b+=rect(205+i*48,190,24,45,'#4c7b89','#acdfe6',1);b+=svgText(185,355,'SYSTEM / COMPONENT MODULE · SERVICE ROUTES REQUIRE COORDINATION',9)}else if(view==='plan'){b+=rect(135,100,450,250,'#15384a','#8ed2dc',2);for(let i=0;i<5;i++)b+=circ(200+i*78,220,22,'#214b60','#e0bc82',1.5);b+=path('M160 315 L240 315 L240 135 L500 135','#e0bc82',3,'none','7 5');b+=svgText(145,380,'LAYOUT / DEVICE / SERVICE CONNECTION SCHEMATIC',10)}else{b+=rect(165,110,390,225,'#23495b','#90d5de',2);for(let i=0;i<4;i++)b+=rect(190+i*82,145,48,150,'#2f6277','#a1dfe6',1.5);b+=svgText(170,375,'INSTALLATION / ACCESS / MAINTENANCE CLEARANCE REQUIRED',9)}}
  if(view==='section'){b+=ln(125,375,600,375,'#dbb983',2);b+=svgText(130,360,'INTERFACES / SERVICE CLEARANCES / FIRE AND ACCESSIBILITY REVIEW',9,'#e8c38e')}
  return svgShell(rec,view,b);
 }
 function resolveFamily(rec){if(rec.group==='building')return'building';if(rec.group==='staircase')return'staircase';if(rec.group==='window')return'window';if(rec.group==='future-structural')return rec.generatorFamily;if(rec.group==='pile-foundation')return'pile-foundation';if(rec.group==='architecture')return'feature';return'feature'}
 function renderCompositionView(rec,view){const comps=rec.components||[],baseSvg=viewBuilding(rec,view),list=comps.slice(0,3).map(x=>x.name).join(' · '),extra=comps.length>3?' · +'+(comps.length-3)+' more':'';const note=`<text x="360" y="386" text-anchor="middle" fill="#8eafbd" font-size="7">COMPOSITION ${comps.length} COMPONENTS · ${esc(list+extra)}</text>`;return baseSvg.replace('</svg>',note+'</svg>');}
 function renderView(rec,view){if(rec?.components?.length)return renderCompositionView(rec,view);const fam=resolveFamily(rec);if(fam==='building')return viewBuilding(rec,view);if(fam==='staircase'||fam==='structural-staircase')return viewStair(rec,view);if(fam==='window')return viewWindow(rec,view);if(fam==='pile-foundation')return viewPileFoundation(rec,view);if(['structural','foundation','column','beam','slab','roof','retaining-wall'].includes(fam))return viewStructural(rec,view);return viewFeature(rec,view)}
 function inputsRequired(rec){if(rec?.components?.length){const all=rec.components.flatMap(c=>inputsRequired(c).map(x=>c.name+' — '+x));return [...new Set(all)];}const fam=resolveFamily(rec);const common=['Verified site / geometry survey and relevant boundary constraints','Project-specific dimensions, levels and tolerances','User-confirmed governing jurisdiction, code and edition','Material grades, product data and fabrication / installation constraints','Loads, exposure, occupancy and performance objectives'];const extra={building:['Architectural brief and space programme','Storey count, floor-to-floor heights and plot geometry','Geotechnical investigation and groundwater data','Fire strategy, accessibility, egress and MEP coordination'],staircase:['Total rise and floor-to-floor height','Clear stair width, riser, tread, landing and headroom','Occupancy / egress demand, handrail and guarding requirements','Support locations, material, connections and vibration criteria'],window:['Opening width / height / sill / head and wall build-up','Glazing make-up, safety classification and frame properties','Wind pressure, water penetration, air leakage and thermal/acoustic targets','Anchorage, flashing, drainage and maintenance access'],foundation:['Borehole / CPT / SPT logs, groundwater and laboratory soil data','Column/wall reactions, moments, lateral loads and uplift','Settlement criteria, liquefaction and global stability where relevant','Construction sequence, excavation support and adjacent assets'],'pile-foundation':['Borehole logs with layer boundaries, SPT/CPT data, lab strengths and design parameters','Seasonal groundwater, artesian pressure, aggressive soil / groundwater chemistry and liquefaction potential','Complete ULS/SLS reactions per support: axial compression, tension, Mx/My, shear, load combinations and reversals','Single-pile axial compression / tension / lateral resistance, group efficiency, downdrag and group / differential settlement','Pile installation method, rig envelope, headroom, adjacent asset limits, drivability / bore stability and spoil controls','Pile cap / raft interface, pile head fixity, reinforcement / strut-and-tie design, punching / one-way shear and detailing','Trial pile / static or dynamic load tests, integrity tests, installation records, acceptance criteria and as-built survey'],column:['Axial force, bending moments, shear and effective lengths','Section dimensions, steel/concrete grade and restraint','Fire rating, connection/joint details and seismic ductility demands'],beam:['Span, support condition, tributary loads and load combinations','Section/material properties, bracing and connection data','Deflection, vibration, fatigue and fire performance requirements'],slab:['Panel spans, support/grid, openings and load distribution','Concrete/steel/deck or void system product data','Punching shear, diaphragm, deflection, vibration and fire criteria'],roof:['Roof span, support geometry, wind uplift and maintenance actions','Drainage, ponding, rain/snow where applicable and thermal actions','Anchorage, bracing, moving mechanism and fail-safe requirements'], 'retaining-wall':['Retained height, backfill profile, surcharge and nearby structures','Soil strength, unit weight, groundwater, drainage and seismic parameters','Foundation embedment, global stability domain and construction stages'],structural:['Structural grid, height, spans and diaphragm/core arrangement','Dead/live/wind/seismic actions and governing load combinations','Material/connection properties, fire protection and erection sequence'],feature:['Element dimensions and interface conditions','Performance targets (fire, thermal, acoustic, lighting, airflow or access as applicable)','Equipment/product schedules and maintenance clearances']};return [...common,...(extra[fam]||extra.feature)]}
 function scheduleItems(rec){if(rec?.components?.length){return rec.components.flatMap(c=>scheduleItems(c).map(x=>({...x,item:c.name+' — '+x.item})));}const fam=resolveFamily(rec);const base={building:['Site preparation / setting-out','Substructure / foundations','Primary frame and lateral system','Floor / roof system','External envelope and openings','Stair / lift / vertical circulation','MEP / fire / life-safety systems','Finishes and external works'],staircase:['Flight / tread units','Landing and support spine/stringers','Balustrade / handrail / guarding','Connections, anchors and bearings','Fire / slip / edge protection'],window:['Frame and sub-frame','Glazing / infill panels','Sash, hinges, rollers or operators','Gaskets, sealants and flashings','Anchors, safety restraints and hardware'],foundation:['Raft / pile / caisson / shaft elements','Reinforcement / structural steel','Pile caps / ground beams / connection plates','Ground improvement / geosynthetics where applicable','Drainage / waterproofing / instrumentation'],'pile-foundation':['Selected pile system / material / installation method','Pile shafts / toes / sockets / helix plates as applicable','Pile cap / pile head connection / column starter interface','Temporary casing / drilling slurry / concrete or grout placement and spoil controls as applicable','Pile installation monitoring / trial and production load tests / integrity testing','As-built pile schedule / tolerances / cut-off levels / QA-QC records'],column:['Column section / shell / concrete infill','Longitudinal reinforcement or steel core','Transverse ties / stiffeners / confinement','Splices, base plates and connections','Fire / corrosion protection'],beam:['Beam section / web / flanges','Prestressing or reinforcement','Shear connectors / stiffeners / links','End connections / bearings / anchors','Fire / corrosion protection'],slab:['Slab plate / deck / precast units','Ribs / void formers / topping','Reinforcement or prestressing','Shear studs / diaphragm connectors','Edge / opening trims and fire protection'],roof:['Primary truss / space frame / shell','Purlins / secondary members / bracing','Roof skin / membrane / ETFE / panels','Anchors / joints / moving mechanisms','Drainage / PV / access / safety systems'],'retaining-wall':['Retaining wall stem / facing units','Base / footing / piles / anchors','Reinforcement / soil reinforcement','Drainage, filter and waterproofing','Coping, instrumentation and erosion control'],structural:['Columns / mega-frames / core / braces','Diagrid / outriggers / tube system members','Connections, gussets and splices','Diaphragm / collectors / foundations','Fire / corrosion protection and monitoring'],feature:['Primary component / assembly','Supporting frame / substrate','Fixings, sealants and interfaces','Services, controls and accessories','Access, fire and maintenance provisions']};return (base[fam]||base.feature).map((item,i)=>({item,quantity:'NOT CALCULATED',unit:'TBD',basis:'Requires project dimensions, material specifications and verified details',status:'REQUIRES_EXTERNAL_DATA'}))}
 function reviewChecks(rec){if(rec?.components?.length){return rec.components.flatMap(c=>reviewChecks(c).map(x=>c.name+' — '+x));}const fam=resolveFamily(rec);const checks={building:['Planning / FAR / setback and occupancy','Gravity + wind + seismic load path','Frame / diaphragm / torsion / drift / stability','Geotechnical bearing / settlement / liquefaction','Fire / egress / accessibility / lift / MEP'],staircase:['Egress capacity and travel distance','Riser / tread / landing / headroom / width','Support / anchorage / vibration / fatigue','Handrail / guarding / slip resistance / fire'],window:['Wind pressure / deflection / glass safety','Air / water penetration and drainage','Thermal / solar / acoustic performance','Frame anchors / edge distance / sealant durability'],foundation:['Bearing / uplift / sliding / lateral resistance','Total and differential settlement','Liquefaction / downdrag / groundwater','Global stability / construction sequence'],'pile-foundation':['Axial compression + tension/uplift + lateral resistance and combined Mx/My actions','Single-pile and pile-group settlement, differential settlement, creep / consolidation and downdrag','Group effects, load sharing, pile spacing, cap rigidity and pile head fixity assumptions','Liquefaction, lateral spreading, seismic kinematic demand and negative skin friction','Driven-pile drivability / driving stresses / set / refusal OR bored-pile stability / casing / slurry / tremie controls','Pile structural resistance, reinforcement / steel section, corrosion / durability and buckling','Pile-cap flexure, one-way shear, punching, strut-and-tie, anchorage and column-cap interface','Trial / production load tests, integrity tests, installation logs, tolerances and acceptance criteria'],column:['Axial-flexure interaction / shear','Slenderness / local buckling / second-order effects','Ductility / confinement / splices / base connection','Fire / corrosion / fatigue where relevant'],beam:['Bending / shear / torsion / interaction','Lateral-torsional / local buckling','Deflection / vibration / fatigue','Shear connection / support / anchorage'],slab:['Flexure / one-way shear / punching shear','Deflection / vibration / cracking','Diaphragm / collector / openings','Fire resistance / robustness / construction stages'],roof:['Wind uplift / load path / bracing','Ponding / drainage / rainwater / maintenance loads','Moving mechanisms / fail-safe / fatigue','Fire / access / fall protection / thermal effects'],'retaining-wall':['Active/passive earth pressure and surcharge','Sliding / overturning / bearing / settlement','Global slope stability and deep-seated failure','Groundwater / drainage / erosion / seismic loading'],structural:['Global stability / drift / P-Delta / torsion','Member buckling / connection hierarchy','Diaphragm / collector / foundation load path','Robustness / progressive collapse / fire / erection'],feature:['Dimensional coordination and interface tolerances','Code / accessibility / egress applicability','Performance verification with product/test evidence','Fire / environmental / maintenance review']};return checks[fam]||checks.feature}
 function modelContext(){const m=window.TERRAVEX_MANSION_STUDIO||{},e=window.TERRAVEX_ENGINEERING_STUDIO||{};let report=null,engineering=null,mansionModel=null;try{report=m.getReport?.()||null}catch(_){}try{engineering=e.getLatest?.()||null}catch(_){}try{mansionModel=m.getLatest?.()||null}catch(_){}const v=values();return {capturedAt:new Date().toISOString(),currentFormValues:v,selectedCatalogDesign:window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null,currentEngineeringModelAvailable:!!engineering,currentEngineeringModelSummary:engineering?{projectTitle:engineering.projectTitle,buildingUse:engineering.buildingUse,storeys:engineering.floors,geometry:engineering.shape,dimensionA:engineering.dimA,dimensionB:engineering.dimB,plotAreaM2:engineering.plotArea,footprintM2:engineering.footprint,grossFloorAreaM2:engineering.gfa,conceptHeightM:engineering.height,far:engineering.far,coveragePercent:engineering.coverage,perimeterM:engineering.perimeter,finishAllowances:engineering.finishes,calculatedAt:engineering.createdAt}:null,existingMansionModelAvailable:!!mansionModel,existingModelSummary:mansionModel?{storeys:mansionModel.levels,buildingHeightM:mansionModel.buildingHeight,dimensionLengthM:mansionModel.dimensionLength,dimensionWidthM:mansionModel.dimensionWidth,buildingUse:mansionModel.buildingUse,shape:mansionModel.shape}:null,existingModelFieldUseStatus:report?.fieldUseStatus||'NOT VERIFIED',existingMansionEngineeringReport:report,optionalSiteAssessment:window.TERRAVEX_SITE_ASSESSMENT?.getReportData?.()||e.getSatelliteContext?.()?.siteAssessment||null,note:'Section 01 inputs and the existing Engineering Studio calculation are shown as entered / calculated. Auto-assumed planning dimensions are not surveyed or approved inputs. Optional location-based site context is advisory only and does not silently modify design geometry or structural parameters.'}}
 function outputStatus(rec){const fam=resolveFamily(rec),components=rec?.components||[rec],pileSelection=PILE_CATALOG?.resolveSelection?.(components)||null,existingBuilding=!!window.TERRAVEX_MANSION_STUDIO?.runDesignPipeline&&fam==='building';return {implementationStatus:'PARTIALLY_IMPLEMENTED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW',compositionStatus:rec?.components?.length?'MULTI_CATEGORY_COMPONENTS_COMPOSED_ON_ONE_SECTION01_BASE':'SINGLE_CATALOG_COMPONENT',componentCount:components.length,componentIds:components.map(x=>x.id),pileFoundationSelection: pileSelection?.system?{system:pileSelection.system.name,loadTransfer:pileSelection.loadTransferName,arrangement:pileSelection.layoutName,drawingSupport:pileSelection.drawingSupport}:null,conceptRenderer:'THREE_JS_WEBGL_CONCEPT_MODEL_AND_APPLIED_DXF_AVAILABLE_WHEN_SHARED_LOADER_AND_WEBGL_READY',engineeringSolver:pileSelection?.system?'PRELIMINARY_AXIAL_PILE_COUNT_AND_CONCEPT_DXF_ONLY':'NOT_IMPLEMENTED_FOR_THIS_CATALOG_ENTRY',existingBuildingStudioIntegration:'SECTION01_CURRENT_PROJECT_MODEL_OVERLAY_AVAILABLE',constructionStatus:'NOT_FOR_CONSTRUCTION'}}
 function setCatalogInput(id,value){const el=$(id);if(!el)return false;const str=String(value);if(el.options&&el.options.length&&!Array.from(el.options).some(o=>String(o.value)===str))return false;el.value=str;try{el.dispatchEvent?.(new Event('change',{bubbles:true}))}catch(_){}return true}
 function mapCatalogBuildingUse(rec){const n=String(rec.name||'').toLowerCase(),c=String(rec.category||'').toLowerCase(),d=String(rec.description||'').toLowerCase(),t=n+' '+c+' '+d;if(/duplex/.test(t))return'duplex';if(/triplex/.test(t))return'triplex';if(/hospital|medical|healthcare|medicore|eldercare|clinic/.test(t))return'healthcare';if(/school|education|university|edusphere|training campus/.test(t))return'education';if(/hotel|hospitality|resort/.test(t))return'hotel';if(/mixed[ -]?use|metrofusion/.test(t))return'mixeduse';if(/corporate|multinational|office campus|datavault/.test(t))return'multinational';if(/emergency|civil protection|relief logistics|community shelter/.test(t))return'civilprotection';if(/government|civic|community centre|community complex/.test(t))return'civic';if(/pharma|factory|non.hazardous industrial|industrial hub|coldchain|logimax|industrial facility/.test(t))return'industrial';if(/airport|mall|commercial|expo|arena|mobility hub|convention center|business center/.test(t))return'commercial';if(/eco|green|agro|sustainable|terr(a|a)park|timber|rebuild adaptive/.test(t))return'ecofriendly';if(/villa|residence|housing|urban nest|skyline|residential/.test(t))return'residential';return'commercial'}
 function renderCard(rec){const description=rec.description?`<p>${esc(rec.description)}</p>`:'<p class="tvx-cat-no-desc">The supplied PDF lists this design name without a technical description.</p>';const active=compositionBasket.get(categorySlotKey(rec)),isSelected=active?.id===rec.id,label=isSelected?'Remove from composition':active?'Replace choice in this category':'Add to composition',sourceLabel=rec.group==='pile-foundation'?'CURATED ENGINEERING OPTION':`PDF p.${rec.pdfPage}`;return `<article class="tvx-cat-card ${isSelected?'tvx-cat-card-selected':''}" data-tvxc-family="${esc(rec.group)}"><div class="tvx-cat-card-head"><span>${esc(groupName(rec.group))}</span><small>${sourceLabel} · ${esc(rec.category)}</small></div><b>${esc(rec.name)}</b>${description}<div class="tvx-cat-slot-note">CATEGORY SLOT · ${esc(rec.category)}</div><button type="button" data-tvxc-add="${esc(rec.id)}" aria-pressed="${isSelected?'true':'false'}">${label}</button></article>`}
 function renderResults(){const host=$('tvxPdfCatalogResults');if(!host)return;const q=String($('tvxPdfCatalogSearch')?.value||'').trim().toLowerCase(),g=$('tvxPdfCatalogGroup')?.value||'all',c=$('tvxPdfCatalogCategory')?.value||'all';if(g==='pile-foundation'&&!PILE_CATALOG){host.innerHTML='<p class="tvx-cat-no-desc">Pile Foundation catalog module is not loaded. Refresh the app shell and confirm pile-foundation-catalog-v107.js exists in the repository root.</p>';const meta=$('tvxPdfCatalogMeta');if(meta)meta.textContent='PILE CATALOG MODULE NOT AVAILABLE · no false zero-result status is shown.';return;}filtered=CATALOG.filter(r=>(g==='all'||r.group===g)&&(c==='all'||r.category===c)&&(!q||[r.name,r.description,r.category,r.group,r.id].join(' ').toLowerCase().includes(q)));const shown=filtered.slice(0,pageLimit);host.innerHTML=shown.length?`<div class="tvx-cat-results-grid">${shown.map(renderCard).join('')}</div>`:'<p class="tvx-cat-no-desc">No catalogue entry matches this search.</p>';const meta=$('tvxPdfCatalogMeta');if(meta)meta.textContent=`Showing ${shown.length} of ${filtered.length} matching design options · ${RAW_CATALOG.records.length} PDF-derived + ${PILE_RECORDS.length} curated pile options · selected choices remain staged across category filters`;const more=$('tvxPdfCatalogMore');if(more){more.hidden=shown.length>=filtered.length;more.textContent=`Show next ${Math.min(24,filtered.length-shown.length)} designs (${filtered.length-shown.length} remaining)`}}
 function renderCategoryFilter(){const g=$('tvxPdfCatalogGroup')?.value||'all',el=$('tvxPdfCatalogCategory');if(!el)return;const opts=g==='future-structural'?SUBGROUPS:g==='all'?[]:CATALOG.filter(x=>x.group===g).map(x=>x.category).filter((v,i,a)=>a.indexOf(v)===i);el.innerHTML='<option value="all">All categories</option>'+opts.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');el.disabled=opts.length===0}
 function dockExistingEngineeringViews(){
  // v76: verify the static HTML mount and make the operation idempotent.
  const stage=$('engThreeModelStage'),visualCard=stage?.closest('.eng-visual-card');
  const plan=$('engPlanCanvas'),planCard=plan?.closest('.eng-plan-card');
  const rebarCard=$('tvxRebarMonitor');
  const originalColumn=rebarCard?.parentElement || visualCard?.parentElement || planCard?.parentElement;
  const slot=$('tvxDesignViewerDockSlot'),dock=$('tvxEngineeringLiveOutputCentre');
  const layout=$('tvxPdfDesignCatalog')?.querySelector('.tvx-pdf-cat-layout');
  const workflow=$('tvxEngineeringOutputWorkflowSlot');
  const generateRow=$('tvxPdfCatalogSelectionState')?.closest('.tvx-pdf-cat-generate-row');
  const basketPanel=$('tvxPdfCompositionBasket')?.closest('.tvx-composition-panel');
  const applyNote=$('tvxPdfCatalogApplyNote');
  if(slot && visualCard && planCard && dock && layout){
    slot.hidden=false;slot.removeAttribute('hidden');slot.removeAttribute('aria-hidden');
    slot.classList.add('tvx-side-preview-stack');
    if(visualCard.parentElement!==slot)slot.appendChild(visualCard);
    if(planCard.parentElement!==slot)slot.appendChild(planCard);
    slot.dataset.layout='v147-engineering-live-output-centre';layout.classList.add('tvx-v77-static-side');
    dock.classList.add('tvx-monitor-side-panel','tvx-dock-visible','tvx-live-output-centre-mounted');
    dock.dataset.previewReady='true';dock.dataset.mountSource='v147-same-node-live-output-centre';
    if(workflow){
      if(generateRow && generateRow.parentElement!==workflow)workflow.appendChild(generateRow);
      if(basketPanel && basketPanel.parentElement!==workflow)workflow.appendChild(basketPanel);
      if(applyNote && applyNote.parentElement!==workflow)workflow.appendChild(applyNote);
      workflow.dataset.workflowMounted=(!!generateRow && !!basketPanel && !!applyNote && generateRow.parentElement===workflow && basketPanel.parentElement===workflow && applyNote.parentElement===workflow)?'true':'partial';
    }
  }
  // Preserve 03C in its original Section 03 column.
  if(rebarCard && originalColumn && rebarCard.parentElement!==originalColumn)originalColumn.appendChild(rebarCard);
  const kpiSlot=$('tvxProjectKpiDockSlot');if(kpiSlot){kpiSlot.replaceChildren();kpiSlot.hidden=true;}
  const refreshPreview=()=>{try{const monitor=window.TERRAVEX_LIVE_3D_MONITOR;if(monitor){monitor.resume?.();monitor.requestResize?.();}else window.dispatchEvent(new Event('tvx:live3d-force-resize'));}catch(_){}};
  requestAnimationFrame(()=>requestAnimationFrame(refreshPreview));
  if(!document.documentElement.dataset.tvxSidePreviewNavBound){
    document.documentElement.dataset.tvxSidePreviewNavBound='1';
    document.addEventListener('click',e=>{const launch=e.target.closest('[data-page="engineering"],[data-goto="engineering"]');if(launch)requestAnimationFrame(()=>requestAnimationFrame(refreshPreview));});
  }
  return !!(slot && visualCard && planCard && dock && workflow && workflow.dataset.workflowMounted==='true' && visualCard.parentElement===slot && planCard.parentElement===slot);
 }
 function updateOutputDock(rec){
  const name=$('tvxDockSelectedDesign'),ctx=$('tvxDockProjectContext'),state=$('tvxPdfCatalogSelectionState'),gen=$('tvxPdfCatalogGeneratePack');
  const plan=$('tvxDockExportPlanDxf'),mass=$('tvxDockExportMassingDxf'),report=$('tvxDockExportFullReport');
  const fv=values(),has=!!rec,modelState=section01ModelStatus();
  const items=basketSelection(),appliedCount=rec?.components?.length||(rec?1:0);
  if(name)name.textContent=has?(rec.components?.length?`${rec.components.length} DESIGN COMPONENTS · ${rec.name}`:rec.name):'Awaiting composed design';
  if(ctx)ctx.textContent=has?`${fv.buildingUse||'Project type not supplied'} · ${fv.storeys||'—'} storeys · ${fv.geometry||'Geometry not supplied'}`:'Project / storeys not yet applied';
  if(state){state.textContent=has?`Applied composition: ${appliedCount} design components across ${rec.categoryCount||appliedCount} category slots · ${modelState.ready?'MODEL CURRENT':modelState.reason}`:`${items.length} category choices staged · generate to apply them together · ${modelState.ready?'MODEL CURRENT':modelState.reason}`;state.dataset.section01Ready=modelState.ready?'true':'false';}
  const dock=$('tvxEngineeringLiveOutputCentre');if(dock)dock.classList.toggle('tvx-dock-active',has);
  if(gen){gen.disabled=!items.length||generationInProgress;gen.textContent=generationInProgress?'Validating / applying…':items.length?`Generate Output Pack · ${items.length} category choices`:'Generate Output Pack';}
  [plan,mass,report].forEach(b=>{if(b)b.disabled=!has||!modelState.ready;});
 }
 function buildPackage02ReportRegister(){
  const studio=window.TERRAVEX_MANSION_STUDIO||{};let labels=[],statuses={};
  try{labels=studio.getPackage02ResultLabels?.()||[];}catch(_){}
  try{statuses=studio.getPackage02StatusRegistry?.()||{};}catch(_){}
  if(!labels.length)return '<section class="tvx-cat-report-register"><h5>PACKAGE 02 REPORT REGISTER</h5><p>Existing Package 02 result registry is unavailable in this session. No report status has been inferred.</p></section>';
  const rows=labels.map(x=>{const s=statuses[x.id]||{};return `<details class="tvx-cat-report-item" data-tvxc-report-id="${esc(x.id)}"><summary><b>${esc(x.label)}</b><span>${esc(s.implementation||'STATUS UNAVAILABLE')} · ${esc(s.verification||'UNVERIFIED')} · ${esc(s.approval||'NOT REVIEWED')}</span></summary><div class="tvx-cat-report-body"><p class="tvx-cat-report-placeholder">Expand to load the current result payload from the existing Package 02 calculation and report API.</p><div class="tvx-cat-report-payload"></div></div></details>`}).join('');
  return `<section class="tvx-cat-report-register"><h5>ALL AVAILABLE ENGINEERING REPORTS · 15 RESULT SECTIONS</h5><p>Each report loads its actual current source payload on expansion. Unimplemented solvers remain explicitly blocked; no placeholder FEM, stress, modal or code-compliance result is fabricated.</p><div class="tvx-cat-report-controls"><button type="button" data-tvxc-report-expand-all>Expand all reports</button><button type="button" data-tvxc-report-collapse-all>Collapse reports</button><button type="button" data-tvxc-report-refresh>Refresh report register</button></div><div class="tvx-cat-report-list">${rows}</div><details class="tvx-cat-report-item" data-tvxc-consolidated-report><summary><b>Consolidated Final Engineering Report · complete snapshot</b><span>Existing Package 02 report API</span></summary><div class="tvx-cat-report-body"><p class="tvx-cat-report-placeholder">Expand to load the latest consolidated report, warnings, missing information, result statuses and source report snapshots.</p><div class="tvx-cat-report-payload"></div></div></details></section>`;
 }
 function bindDockActions(){
  const setPersistentOutputStatus=(message,state='info')=>{const out=$('tvxPersistentOutputStatusV161');if(out){out.textContent=String(message||'');out.dataset.state=state;}const note=$('tvxPdfCatalogApplyNote');if(note)note.textContent=String(message||'');};
  const activeOutputDesign=()=>window.TERRAVEX_ACTIVE_CATALOG_DESIGN||window.TERRAVEX_DESIGN_CATALOG_V67?.getSelected?.()||null;
  const bind=(id,label,fn)=>{const el=$(id);if(el&&!el.dataset.tvxBound){el.dataset.tvxBound='1';el.addEventListener('click',()=>{const design=activeOutputDesign(),modelState=section01ModelStatus();if(!design){setPersistentOutputStatus('EXPORT BLOCKED · COMMIT A DESIGN IN THE DESIGN CATALOG FIRST','hold');return;}if(!modelState.ready){setPersistentOutputStatus('EXPORT BLOCKED · '+modelState.reason,'hold');return;}setPersistentOutputStatus(label+' · GENERATING FROM CURRENT SELECTED DESIGN / SECTION 01 MODEL…','pending');try{const result=fn(design,modelState.model);if(result===false)throw new Error($('engInputMessage')?.textContent||'The existing engineering exporter rejected the current model.');setPersistentOutputStatus(label+' · DOWNLOAD INITIATED · '+String(design.name||design.id)+' · '+new Date().toLocaleString(),'ready');}catch(e){setPersistentOutputStatus(label+' · EXPORT FAILED · '+String(e.message||e),'error');}});}};
  bind('tvxDockExportPlanDxf','2D DXF CAD',()=>window.TERRAVEX_ENGINEERING_STUDIO?.exportCatalogPlanDXF?.());
  bind('tvxDockExportMassingDxf','3D DXF CAD',()=>window.TERRAVEX_ENGINEERING_STUDIO?.exportCatalogMassingDXF?.());
  bind('tvxDockExportFullReport','COMPLETE ENGINEERING REPORT · HTML',()=>{try{return exportHtmlReport()===false?false:true;}catch(primaryError){const studio=window.TERRAVEX_ENGINEERING_STUDIO||{},model=studio.getLatest?.();const fallback=typeof studio.buildHtmlReport==='function'&&model?studio.buildHtmlReport(model):'';if(typeof fallback!=='string'||!/^\s*<!doctype html|^\s*<html/i.test(fallback)||fallback.length<200)throw primaryError;const design=activeOutputDesign()||{};const safeName=String(design.id||'selected-design').replace(/[^a-z0-9._-]+/gi,'-');return download('terravex-'+safeName+'-section01-engineering-report-fallback.html',fallback,'text/html;charset=utf-8');}});
  const gen=$('tvxPdfCatalogGeneratePack');if(gen&&!gen.dataset.tvxBound){gen.dataset.tvxBound='1';gen.addEventListener('click',()=>generateComposition({generatedFromDock:true}));}
  const dock=$('tvxEngineeringLiveOutputCentre'),expand=$('tvxDockExpand'),collapse=$('tvxDockCollapse');
  const setExpanded=(on)=>{const el=$('tvxEngineeringLiveOutputCentre'),b=$('tvxDockExpand'),mini=$('tvxDockCollapse');if(!el||!b)return;if(on){el.classList.remove('tvx-dock-collapsed');if(mini){mini.setAttribute('aria-expanded','true');mini.textContent='Minimise centre';}}el.classList.toggle('tvx-dock-expanded',!!on);el.setAttribute('aria-modal',on?'true':'false');b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'Restore centre':'Expand centre';if(on){if(el.dataset.tvxPriorBodyOverflow===undefined)el.dataset.tvxPriorBodyOverflow=document.body.style.overflow||'';document.body.style.overflow='hidden';}else if(el.dataset.tvxPriorBodyOverflow!==undefined){document.body.style.overflow=el.dataset.tvxPriorBodyOverflow;delete el.dataset.tvxPriorBodyOverflow;}};
  if(expand&&!expand.dataset.tvxBound){expand.dataset.tvxBound='1';expand.addEventListener('click',()=>setExpanded(!dock?.classList.contains('tvx-dock-expanded')));}
  if(collapse&&!collapse.dataset.tvxBound){collapse.dataset.tvxBound='1';collapse.addEventListener('click',()=>{const el=$('tvxEngineeringLiveOutputCentre');if(!el)return;if(el.classList.contains('tvx-dock-expanded'))setExpanded(false);const is=el.classList.toggle('tvx-dock-collapsed');collapse.setAttribute('aria-expanded',is?'false':'true');collapse.textContent=is?'Show centre':'Minimise centre';});}
  if(!document.documentElement.dataset.tvxDockEscapeBound){document.documentElement.dataset.tvxDockEscapeBound='1';document.addEventListener('keydown',e=>{if(e.key==='Escape'){const el=$('tvxEngineeringLiveOutputCentre');if(el?.classList.contains('tvx-dock-expanded'))setExpanded(false);}});}
 }
 function bindReportRegister(out){
  if(!out||out.dataset.tvxReportBound)return;out.dataset.tvxReportBound='1';
  out.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.open||d.dataset.tvxcLoaded==='1')return;const body=d.querySelector('.tvx-cat-report-payload');if(!body)return;body.innerHTML='<p class="tvx-cat-report-placeholder">Loading actual report data…</p>';
    try{let payload=null;if(d.dataset.tvxcConsolidatedReport!==undefined){const api=window.TERRAVEX_MANSION_STUDIO||{};payload=api.getPackage02Report?.()||null;if(!payload){try{api.runPackage02?.();payload=api.getPackage02Report?.()||null;}catch(_){} }if(!payload)payload={status:'NOT_AVAILABLE',note:'The existing Package 02 consolidated report API did not return a report for the current inputs. Run the existing analysis pipeline and retry.'};}
      else{const id=d.dataset.tvxcReportId;payload=window.TERRAVEX_MANSION_STUDIO?.getPackage02ResultPayload?.(id)||{status:'NOT_AVAILABLE',note:'The selected result payload is not exposed by the existing application API.'};}
      let text;try{text=JSON.stringify(payload,null,2);}catch(_){text=String(payload);}body.innerHTML=`<pre>${esc(text)}</pre>`;d.dataset.tvxcLoaded='1';
    }catch(err){body.innerHTML=`<p class="tvx-cat-report-error">Report load failed: ${esc(err.message||err)}</p>`;}
  },true);
  out.addEventListener('click',e=>{const expand=e.target.closest('[data-tvxc-report-expand-all]'),collapse=e.target.closest('[data-tvxc-report-collapse-all]'),refresh=e.target.closest('[data-tvxc-report-refresh]');if(expand){out.querySelectorAll('details[data-tvxc-report-id],details[data-tvxc-consolidated-report]').forEach(d=>d.open=true);}if(collapse){out.querySelectorAll('details[data-tvxc-report-id],details[data-tvxc-consolidated-report]').forEach(d=>d.open=false);}if(refresh){const old=out.querySelector('.tvx-cat-report-register');const temp=document.createElement('div');temp.innerHTML=buildPackage02ReportRegister();const next=temp.firstElementChild;if(old&&next){old.replaceWith(next);}}});
 }
 function getPileSelectionFor(components){
  const resolved=PILE_CATALOG?.resolveSelection?.(components)||null,active=window.TERRAVEX_ACTIVE_PILE_FOUNDATION_SELECTION||null;
  if(!resolved?.system)return null;
  const id=x=>x?.pileOptionId||null;
  const same=!!active?.system&&id(active.system)===id(resolved.system)&&id(active.loadTransfer)===id(resolved.loadTransfer)&&id(active.arrangement)===id(resolved.arrangement);
  return same?active:resolved;
 }
 function renderSelected(rec){
  selected=rec;const ctx=modelContext(),base=ctx.currentEngineeringModelSummary||null,status=outputStatus(rec),items=scheduleItems(rec),requirements=inputsRequired(rec),checks=reviewChecks(rec);
  const fvKey=ctx.currentFormValues||{},viewKey=JSON.stringify([rec.id,fvKey.buildingUse,fvKey.storeys,fvKey.geometry,fvKey.layout,fvKey.plotLength,fvKey.plotWidth,fvKey.floorHeight,fvKey.projectAreaM2,fvKey.footprintM2,fvKey.grossFloorAreaM2,fvKey.conceptHeightM,fvKey.far,fvKey.coveragePercent,fvKey.perimeterM]);let views=selectedViewCache.get(viewKey);if(!views){views=VIEW_DEFS.map(([id,title,desc])=>({id,title,desc,svg:renderView(rec,id)}));selectedViewCache.set(viewKey,views);if(selectedViewCache.size>48)selectedViewCache.delete(selectedViewCache.keys().next().value);}selectedViews=views;
  const out=$('tvxPdfCatalogOutputs');if(!out)return;const fv=ctx.currentFormValues||{},fmtValue=(v,u='')=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?'Not available':Number(v).toLocaleString(undefined,{maximumFractionDigits:2})+(u?' '+u:'');
  const compositionComponents=rec.components?.length?rec.components:[rec],pileSelection=getPileSelectionFor(compositionComponents),pileSystemSelected=!!pileSelection?.system,pileFoundationSnapshot=window.TERRAVEX_MANSION_STUDIO?.getFoundation?.()||null,compositionRows=compositionComponents.map((c,i)=>`<tr><td>${i+1}</td><td>${esc(c.category||c.group)}</td><td>${esc(c.name)}</td><td>${esc(c.description||'Name-only catalog entry')}</td><td>${c.group==='pile-foundation'?'Curated option':(c.pdfPage===null||c.pdfPage===undefined?'Not available':'PDF p.'+esc(c.pdfPage))}</td></tr>`).join('');const pilePackSummary=pileSystemSelected?`<section class="tvx-pile-pack-summary"><h5>AUTOMATIC PILE FOUNDATION · CATALOG SELECTION</h5><p><b>Construction system:</b> ${esc(pileSelection.system.name)}</p><p><b>Load-transfer behaviour:</b> ${esc(pileSelection.loadTransferName)}</p><p><b>Group arrangement:</b> ${esc(pileSelection.layoutName)}</p><p><b>Automatic foundation panel:</b> ${esc(pileFoundationSnapshot?.pileDrawing?.status||pileFoundationSnapshot?.status||'INPUT REQUIRED — open Automatic Engineering → Foundation Concept and enter verified project data')}</p><p>The selected pile system is passed to the existing Automatic Engineering pile drawing workflow. The system/layout choice does not calculate soil resistance or replace complete pile-group analysis.</p><button type="button" id="tvxPileFoundationOpen">Open / refresh Automatic Engineering pile foundation analysis</button><button type="button" id="tvxPileFoundationExport">Export full building + pile foundation DXF</button></section>`:'';const rows=[['Selected project type',fv.buildingUse||'Not supplied'],['Selected catalog design',rec.name],['Applied components',String(compositionComponents.length)],['Applied categories',String(new Set(compositionComponents.map(x=>categorySlotKey(x))).size)],['Design category',rec.category],['Storeys',fv.storeys||'Not supplied'],['Plot / geometry',fv.geometry||'Not supplied'],['Plot area',fmtValue(base?.plotAreaM2,'m²')],['Building footprint',fmtValue(base?.footprintM2,'m²')],['Gross floor area',fmtValue(base?.grossFloorAreaM2,'m²')],['Concept height',fmtValue(base?.conceptHeightM,'m')],['FAR scenario',fmtValue(base?.far)],['Coverage',fmtValue(base?.coveragePercent,'%')],['Perimeter',fmtValue(base?.perimeterM,'m')],['Engineering model status',base?'EXISTING SECTION 01 CALCULATION AVAILABLE':'CALCULATION NOT AVAILABLE']];
  const finishRows=(base?.finishAllowances||[]).map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.basis)}</td><td>${fmtValue(x.qty,'m²')}</td><td>PRELIMINARY NON-STRUCTURAL ALLOWANCE</td></tr>`).join('');
  const measurements=window.TERRAVEX_ENGINEERING_STUDIO?.getCatalogMeasurementSchedule?.(rec)||{available:false,projectRows:[],designRows:[],levels:[],sourceBasis:'Section 01 dimension service unavailable.'},measureTable=(list)=>list.map(x=>`<tr><td>${esc(x.item)}</td><td>${esc(x.value)}</td><td>${esc(x.unit||'')}</td><td>${esc(x.basis)}</td><td>${esc(x.status)}</td></tr>`).join(''),levelTable=measurements.levels.map(x=>`<tr><td>${esc(x.level)}</td><td>${fmtValue(x.elevationM,'m')}</td><td>${x.intervalM==='—'?'—':fmtValue(x.intervalM,'m')}</td></tr>`).join('');
  const reinforcementCAD=window.TERRAVEX_REINFORCEMENT_STUDIO?.getCadOutputsForDesign?.(rec)||null;const measurementHtml=measurements.available?`<section class="tvx-cat-measurement-register"><h5>DIMENSIONED DESIGN OUTPUT · PROJECT / APPLIED DESIGN SCHEDULE</h5><p class="tvx-cat-measurement-provenance"><b>${esc(measurements.sourceBasis)}</b><br>${esc(measurements.sourceDetail)} · Unit system: metres, square metres and counts.</p><h6>PROJECT / BUILDING DIMENSIONS</h6><div class="tvx-cat-table-wrap"><table><thead><tr><th>Measurement</th><th>Calculated value</th><th>Basis</th><th>Status</th></tr></thead><tbody>${measurements.projectRows.map(x=>`<tr><td>${esc(x.item)}</td><td>${esc(x.value)}</td><td>${esc(x.basis)}</td><td>${esc(x.status)}</td></tr>`).join('')}</tbody></table></div><h6>SELECTED DESIGN DIMENSIONS / QUANTITIES</h6><div class="tvx-cat-table-wrap"><table><thead><tr><th>Design measurement</th><th>Value</th><th>Unit</th><th>Generator basis</th><th>Status</th></tr></thead><tbody>${measureTable(measurements.designRows)}</tbody></table></div><details class="tvx-cat-level-register"><summary>STOREY / FLOOR ELEVATION SCHEDULE · ${measurements.levels.length-1} FLOORS</summary><div class="tvx-cat-table-wrap"><table><thead><tr><th>Level</th><th>Elevation from datum</th><th>Storey interval</th></tr></thead><tbody>${levelTable}</tbody></table></div></details><p class="tvx-cat-measurement-warning">MEASUREMENT BASIS: The arithmetic is exact for the current Section 01 geometry and generator parameters. AUTO-ASSUMED dimensions are not measured on site. USER-ENTERED dimensions are not independently surveyed. Design-family component dimensions are drawing-generator parameters, not certified structural member sizes, product specifications or construction tolerances.</p></section>`:`<section class="tvx-cat-measurement-register tvx-cat-measurement-error"><h5>DIMENSION SCHEDULE UNAVAILABLE</h5><p>Run a valid Section 01 calculation before generating the output pack. No dimensions are inferred from the catalogue title alone.</p></section>`;
  out.hidden=false;out.innerHTML=`<div class="tvx-cat-output-head"><div><small>SELECTED DESIGN CATALOG OUTPUT · EXISTING SECTION 01 PROJECT MODEL</small><h4>${esc(rec.name)}</h4><p>${esc(rec.description||'The source PDF provides a design name without an additional technical description.')}</p><div class="tvx-cat-status-row"><span>${esc(groupName(rec.group))}</span><span>${esc(rec.category)}</span><span>${rec.group==='pile-foundation'?'Source: curated engineering option':'Source: '+esc(SOURCE)+' · page '+esc(rec.pdfPage)}</span><span>${esc(String(fv.storeys||'—'))} storeys</span></div></div><button type="button" id="tvxPdfCatalogClear">Clear selected output</button></div>
  <div class="tvx-cat-output-warning"><b>CONCEPT / PRELIMINARY OUTPUT · NOT FOR CONSTRUCTION</b><span>The selected catalog design is applied as a visual layer over the current Section 01 base building. The interactive WebGL model and applied-design 2D/3D AutoCAD-compatible DXF exports are in the Engineering Live Output Centre beside the selector and in the existing Package 02 Main Monitor → Drawings result; the four SVG views below are supplementary references. These outputs are not FEM, a validated structural solver, BIM/IFC or construction approval.</span></div>
  <section class="tvx-cat-project-summary"><h5>SECTION 01 · PROJECT TYPE, STOREY INPUT AND CALCULATED OUTPUT DATA</h5><h5>APPLIED MULTI-CATEGORY DESIGN COMPOSITION · ${compositionComponents.length} COMPONENTS</h5><div class="tvx-cat-table-wrap"><table><thead><tr><th>#</th><th>Category</th><th>Selected design</th><th>Source description</th><th>Source</th></tr></thead><tbody>${compositionRows}</tbody></table></div><div class="tvx-cat-table-wrap"><table><thead><tr><th>Output / input</th><th>Current value</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x[0])}</td><td>${esc(String(x[1]))}</td></tr>`).join('')}</tbody></table></div><h5>AVAILABLE SECTION 01 ANALYSIS</h5><ul><li>Project typology and storey-dependent planning assumptions</li><li>Plot geometry, plot area, coverage, building footprint and gross floor area</li><li>Storey-based concept height, perimeter and FAR scenario</li><li>Existing non-structural finish surface allowances where calculated</li><li>Design-family visual overlay, interactive concept model and AutoCAD DXF linework</li></ul><h5>NOT CALCULATED BY THE CURRENT SOLVER</h5><ul><li>Full 3D FEM mesh, stress, strain, displacement, convergence or modal analysis</li><li>Verified wind/seismic member design, RCC/steel capacity, connections or reinforcement detailing</li><li>Site-specific soil bearing, settlement, pile capacity or code-clause compliance</li><li>Construction BOQ quantities, tender rates or verified project cost</li></ul><p class="tvx-cat-small">${base?'The area, height, FAR and finish values above are returned by the existing Terravex project-type calculation. Plot geometry and planning parameters use the selected typology’s automatic assumptions unless replaced by measured inputs.':'No valid Section 01 calculation is available yet. Correct the input error shown in Engineering Live Output Centre and calculate again.'} They are not a site survey, code approval or structural design.</p></section>
  ${measurementHtml}
  ${pilePackSummary}
  <div class="tvx-cat-view-grid">${views.map(v=>`<article class="tvx-cat-view-card"><div><b>${esc(v.title)}</b><small>${esc(v.desc)}</small></div><div class="tvx-cat-svg-wrap">${v.svg}</div></article>`).join('')}</div>
  ${buildPackage02ReportRegister()}
  <div class="tvx-cat-output-columns"><article><h5>PROJECT INPUT SNAPSHOT / MISSING INPUTS</h5><p class="tvx-cat-small">Current inputs: ${esc(fv.buildingUse||'building type not supplied')} · ${esc(String(fv.storeys||'storeys not supplied'))} storeys · ${esc(fv.geometry||'geometry not supplied')} · ${esc(fv.layout||'layout auto')}.</p><p class="tvx-cat-small">Jurisdiction: ${esc(fv.jurisdiction||'not supplied')} · Code profile: ${esc(fv.codeProfile||'not supplied')} · Existing family preset: ${esc(fv.existingPreset||'not selected')}.</p><h5>REQUIRED INPUTS BEFORE ENGINEERING DESIGN</h5><ul>${requirements.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></article>
  <article><h5>COMPONENT / BOQ DATA REGISTER · QUANTITIES PENDING</h5><div class="tvx-cat-table-wrap"><table><thead><tr><th>Item</th><th>Quantity</th><th>Unit</th><th>Status</th></tr></thead><tbody>${items.map(x=>`<tr><td>${esc(x.item)}</td><td>${esc(x.quantity)}</td><td>${esc(x.unit)}</td><td>${esc(x.status)}</td></tr>`).join('')}</tbody></table></div><p class="tvx-cat-small">Existing non-structural finish calculations (where available):</p><div class="tvx-cat-table-wrap"><table><thead><tr><th>Finish item</th><th>Basis</th><th>Quantity</th><th>Status</th></tr></thead><tbody>${finishRows||'<tr><td colspan="4">No current finish calculation is available.</td></tr>'}</tbody></table></div><p class="tvx-cat-small">Component take-off quantities and rates for the selected specialist design are not calculated without verified dimensions, material specifications and measurement rules.</p></article>
  <article><h5>DEVIL'S ADVOCATE REVIEW / SAFETY GATES</h5><ul>${checks.map(x=>`<li>${esc(x)} — <b>NOT RUN / INPUT REQUIRED</b></li>`).join('')}</ul><h5>IMPLEMENTATION / VERIFICATION / APPROVAL</h5><p class="tvx-cat-status-lines">${esc(status.implementationStatus)} · ${esc(status.verificationStatus)} · ${esc(status.approvalStatus)}<br>Concept renderer: ${esc(status.conceptRenderer)}<br>Dedicated engineering solver: ${esc(status.engineeringSolver)}<br>Existing panel integration: ${esc(status.existingBuildingStudioIntegration)}<br>Construction status: NOT FOR CONSTRUCTION</p></article></div>
  <div class="tvx-cat-export-actions"><button type="button" id="tvxPdfCatalogExportPlanDxf">Download applied AutoCAD 2D plan (DXF)</button><button type="button" id="tvxPdfCatalogExportMassingDxf">Download applied 3D massing + design (DXF)</button><button type="button" id="tvxPdfCatalogExportRebar2D" ${reinforcementCAD?.twoD?.content?'':'disabled'}>Download linked reinforcement 2D DXF (mm)</button><button type="button" id="tvxPdfCatalogExportRebar3D" ${reinforcementCAD?.threeD?.content?'':'disabled'}>Download linked reinforcement 3D DXF (mm)</button><button type="button" id="tvxPdfCatalogExportSvg">Download 4-view drawing sheet (SVG)</button><button type="button" id="tvxPdfCatalogExportHtml">Download full design / project report (HTML)</button><button type="button" id="tvxPdfCatalogExportJson">Download design + project data (JSON)</button><button type="button" id="tvxPdfCatalogExportCsv">Download component / BOQ register (CSV)</button></div><p class="tvx-cat-foot">Source: ${rec.group==='pile-foundation'?'curated pile foundation option':esc(SOURCE)+', page '+esc(rec.pdfPage)}. Original design name/category/description are preserved. The catalog's engineering note requires project geometry, loads, verified material data, geotechnical investigation where relevant, environmental conditions, governing code edition and qualified professional approval. No missing structural calculations or quantities are invented.</p>`;
  $('tvxPdfCatalogClear')?.addEventListener('click',()=>{if(selectedRefreshTimer)clearTimeout(selectedRefreshTimer);selectedRefreshTimer=null;clearComposition({restore:true});bindDockActions();const note=$('tvxPdfCatalogApplyNote');if(note)note.textContent='Composition cleared. The base Project Type / Storey model has been restored in the Engineering Live Output Centre.';});
  $('tvxPdfCatalogExportPlanDxf')?.addEventListener('click',()=>{const ok=window.TERRAVEX_ENGINEERING_STUDIO?.exportCatalogPlanDXF?.();if(!ok){const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='2D DXF export blocked: correct Section 01 inputs first.';}});$('tvxPdfCatalogExportMassingDxf')?.addEventListener('click',()=>{const ok=window.TERRAVEX_ENGINEERING_STUDIO?.exportCatalogMassingDXF?.();if(!ok){const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='3D DXF export blocked: correct Section 01 inputs first.';}});$('tvxPdfCatalogExportRebar2D')?.addEventListener('click',()=>{const cad=selectedPack().outputs.reinforcementCAD?.twoD;if(cad?.content)download(cad.fileName,cad.content,'application/dxf');else{const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='Linked reinforcement 2D DXF unavailable. Build a valid reinforcement detail and link it to this selected main design in 03C.';}});$('tvxPdfCatalogExportRebar3D')?.addEventListener('click',()=>{const cad=selectedPack().outputs.reinforcementCAD?.threeD;if(cad?.content)download(cad.fileName,cad.content,'application/dxf');else{const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='Linked reinforcement 3D DXF unavailable. Build a valid reinforcement detail and link it to this selected main design in 03C.';}});$('tvxPdfCatalogExportSvg')?.addEventListener('click',exportSvgSheet);$('tvxPdfCatalogExportHtml')?.addEventListener('click',exportHtmlReport);$('tvxPdfCatalogExportJson')?.addEventListener('click',exportJson);$('tvxPdfCatalogExportCsv')?.addEventListener('click',exportCsv);$('tvxPileFoundationOpen')?.addEventListener('click',()=>{const m=window.TERRAVEX_MANSION_STUDIO;if(!m?.applyPileCatalogSelection){const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='Automatic Engineering pile foundation bridge is unavailable. Refresh the app shell and try again.';return;}const result=m.applyPileCatalogSelection(pileSelection);const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent=result?.status||'Pile foundation panel refreshed. Review all input holds and warnings.';document.getElementById('tvxFoundationResults')?.scrollIntoView({behavior:'smooth',block:'center'});});$('tvxPileFoundationExport')?.addEventListener('click',()=>{const m=window.TERRAVEX_MANSION_STUDIO;if(!m?.runCommand){const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='Automatic Engineering DXF export is unavailable. Refresh the app shell and retry.';return;}m.runCommand('EXPORT DXF');const n=$('tvxPdfCatalogApplyNote');if(n)n.textContent='Full building + pile foundation DXF export requested. Check the Automatic Engineering export status; an INPUT HOLD sheet is produced when required design inputs are missing.';});bindReportRegister(out);updateOutputDock(rec);bindDockActions();
 }
 function applyToExistingStudio(rec){
  const eng=window.TERRAVEX_ENGINEERING_STUDIO||{},baseUse=$('engUse')?.value||'residential',floors=Number($('engFloors')?.value||1),geometry=$('engGeometry')?.value||'rectangle';
  const components=rec.components?.length?rec.components:[rec];let pileSelection=PILE_CATALOG?.resolveSelection?.(components)||null;
  const advisorContext=window.TERRAVEX_PILE_ADVISOR_CONTEXT||null;
  if(pileSelection?.system&&advisorContext?.systemId===pileSelection.system.pileOptionId){pileSelection={...pileSelection,screeningContext:{...advisorContext}};}else{window.TERRAVEX_PILE_ADVISOR_CONTEXT=null;}
  window.TERRAVEX_ACTIVE_PILE_FOUNDATION_SELECTION=pileSelection?.system?pileSelection:null;
  window.TERRAVEX_ACTIVE_CATALOG_DESIGN={...rec,components:Array.isArray(rec.components)?rec.components.map(x=>({...x})):undefined,selectedAt:new Date().toISOString(),appliedOn:{...(rec.appliedOn||{}),buildingUse:baseUse,storeys:floors,plotGeometry:geometry}};
  let note='Applied '+rec.name+' as a design layer over the current Section 01 base building. Project type ('+baseUse+'), storeys ('+floors+') and plot geometry ('+geometry+') are retained. The interactive 3D concept, 2D plan and selected-design DXF overlays are regenerated from these current inputs. Structural/FEM/code calculations not provided by the existing application remain unavailable and are not fabricated.';
  try{const r=eng.calculate?.();if(!r)note+=' Section 01 calculation is blocked by invalid project/storey inputs; correct the existing Section 01 input error.';}catch(e){note+=' Section 01 calculation blocked: '+String(e.message||e)}
  if(pileSelection?.system){try{const result=window.TERRAVEX_MANSION_STUDIO?.applyPileCatalogSelection?.(pileSelection);note+=' PILE CATALOG: '+pileSelection.system.name+' · '+pileSelection.loadTransferName+' · '+pileSelection.layoutName+'. '+(result?.status||'Foundation panel updated; confirm all required inputs and review the drawing status.');}catch(e){note+=' Pile selection stored, but the foundation panel update is pending: '+String(e.message||e);}}
  return note;
 }
 function renderCatalogResultsAndInfo(){const counts=Object.entries(GROUP_COUNTS).map(([g,n])=>`${groupName(g)}: ${n}`).join(' · ');const meta=$('tvxPdfCatalogIntro');if(meta)meta.textContent=`${RAW_CATALOG.records.length} PDF-derived entries + ${PILE_RECORDS.length} curated pile options · ${counts} · pile library is separate from source-PDF extraction`}
 function download(name,content,mime){const payload=String(content??'');if(!payload.trim())throw new Error('The generated output is empty; no download was started.');const blob=new Blob([payload],{type:mime});if(!blob.size)throw new Error('The generated output Blob is empty.');if(typeof URL==='undefined'||typeof URL.createObjectURL!=='function')throw new Error('This browser does not support Blob downloads. Use a current Chrome, Edge or Firefox browser.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=String(name||'terravex-output').replace(/[\\/:*?"<>|]+/g,'-');a.rel='noopener';a.style.display='none';document.body.appendChild(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}return true;}
 function selectedPack(){if(!selected)throw new Error('Add one or more category designs, then Generate Output Pack.');const modelStatus=section01ModelStatus();if(!modelStatus.ready)throw new Error('Output Pack export blocked: '+modelStatus.reason);const ctx=modelContext(),components=selected.components?.length?selected.components:[selected],views=selectedViews||VIEW_DEFS.map(([id,title,desc])=>({id,title,desc,svg:renderView(selected,id)})),measurementSchedule=window.TERRAVEX_ENGINEERING_STUDIO?.getCatalogMeasurementSchedule?.(selected)||{available:false,projectRows:[],designRows:[],levels:[],sourceBasis:'Section 01 dimension service unavailable.'};return {schemaVersion:'terravex-composed-design.v70',generatedAt:new Date().toISOString(),pileFoundationSiteIntelligence:window.TERRAVEX_PILE_SITE_INTELLIGENCE_V108?.getContext?.()||{enabled:false,note:'Pile site intelligence was not enabled for this output pack.'},geotechnicalIntelligence:window.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109?.getOutputPackSnapshot?.()||{status:'UNAVAILABLE',designSafetyStatus:'NOT_ASSESSED'},source:{file:SOURCE,pageCount:9,componentPages:[...new Set(components.map(x=>x.pdfPage))],sourceSections:[...new Set(components.map(x=>x.sourceSection||x.category))],extraction:'PDF-derived entries retain original names and page provenance; curated pile options are separately tagged and are not attributed to the PDF'},design:selected,components,composition:{componentCount:components.length,categoryCount:selected.categoryCount||components.length,oneSelectionPerCategory:true,slotKeys:components.map(categorySlotKey),coordinatedOverlays:true},projectContext:ctx,section01EngineeringCalculation:window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.()||null,unifiedEngineeringModelSnapshot:(()=>{const studio=window.TERRAVEX_ENGINEERING_STUDIO,m=studio?.getUnifiedProjectModel?.(studio?.getLatest?.(),selected);return m?.valid?{schemaVersion:m.schemaVersion,revision:m.revision,fingerprintAlgorithm:m.fingerprintAlgorithm,sourceBasis:m.sourceBasis,project:m.project,geometry:m.geometry,dimensions:m.dimensions,levels:m.levels,layout:m.layout,concept:m.concept,validation:m.validation,outputContract:m.outputContract}:m||null;})(),unifiedOutputConsistencyAudit:(()=>{const studio=window.TERRAVEX_ENGINEERING_STUDIO;return studio?.getUnifiedOutputConsistencyAudit?.(studio?.getLatest?.(),studio?.getUnifiedProjectModel?.(studio?.getLatest?.(),selected))||null;})(),existingMansionEngineeringReport:window.TERRAVEX_MANSION_STUDIO?.getReport?.()||null,pileFoundationSelection:getPileSelectionFor(components),pileFoundationAnalysis:window.TERRAVEX_MANSION_STUDIO?.getFoundation?.()||null,outputs:{measurementSchedule,reinforcementDetail:window.TERRAVEX_REINFORCEMENT_STUDIO?.getPackageForDesign?.(selected)||null,reinforcementCAD:window.TERRAVEX_REINFORCEMENT_STUDIO?.getCadOutputsForDesign?.(selected)||null,reinforcementLinkStatus:window.TERRAVEX_REINFORCEMENT_STUDIO?.status?.()||{detailAvailable:false},interactive3D:{engine:'Three.js via existing shared loader',viewer:'Section 01 existing 3D massing monitor',status:'CONCEPT_MODEL_NOT_FEM',appliedComponents:components.map(x=>({id:x.id,name:x.name,category:x.category,group:x.group})),sourceProjectType:ctx.currentFormValues?.buildingUse||null,sourceStoreys:ctx.currentFormValues?.storeys||null,geometryAudit:(()=>{const v=window.TERRAVEX_LIVE_3D_MONITOR?.getViewGeometry?.();if(!v)return {available:false,status:'LIVE 3D MODEL NOT READY WHEN OUTPUT PACK WAS GENERATED'};return {available:true,modelRevision:v.modelRevision||null,unifiedModelRevision:v.unifiedModelRevision||null,unifiedModelGeometryLink:v.unifiedModelGeometryLink||null,geometrySignature:v.geometrySignature||null,footprintGeometryValidation:v.footprintGeometryValidation||'NOT REPORTED',footprintShape:v.footprintShape||null,designGeometryAudit:v.designGeometryAudit||null,stairPlacement:v.stairPlacement||null,structuralGridStatus:v.structuralGridStatus||'NOT REPORTED',doorGeometryAudit:v.doorGeometryAudit||null,windowOpeningCount:Array.isArray(v.windowGeometrySchedule)?v.windowGeometrySchedule.length:0,windowGeometrySchedule:Array.isArray(v.windowGeometrySchedule)?v.windowGeometrySchedule.map(x=>({edgeIndex:x.edgeIndex,widthM:x.widthM,heightM:x.heightM,sillM:x.sillM,headM:x.headM,style:x.style})):[]};})()},autocad:{format:'ASCII DXF R12 / AC1009',units:'metres',dimensionAnnotations:'R12 LINE/TEXT geometry and elevation labels; not native editable DIMENSION entities',outputs:['coordinated applied 2D plan with all selected category components','coordinated 3D concept massing DXF with all compatible catalog overlays and level elevations'],status:'COMPOSITE_CONCEPT_DRAWING_NOT_CONSTRUCTION'},views:views.map(v=>({id:v.id,title:v.title,description:v.desc,type:'coordinated multi-category schematic SVG reference view',svg:v.svg,editable3DModel:false,constructionReady:false})),componentSchedule:scheduleItems(selected),requiredInputs:inputsRequired(selected),professionalReviewChecklist:reviewChecks(selected)},status:outputStatus(selected),limitations:['All selected catalog categories are composed on the current Section 01 base building. The output is a coordinated concept model, not a validated architectural/structural construction design.','The displayed arithmetic is exact only for the current Section 01 coordinate geometry and design-generator parameters. Auto-assumed dimensions are heuristics; user-entered dimensions have not been independently surveyed.','Component dimensions are concept-generator extents, not certified member sizes, reinforcement, glazing specifications, anchor capacities or tolerances.','The pile catalog stores selected system / load-transfer / layout options and passes them to the existing Automatic Engineering pile drawing workflow. It does not derive pile capacity from soil data, solve lateral/uplift/moment distribution, group settlement, pile-cap reinforcement or code compliance.','GNSS location, satellite imagery and regional earthquake event records are contextual evidence only; they do not determine pile number, pile length, allowable capacity or pile type. Field-instrument readings are observational and require a project-specific instrumentation plan, calibrated sensors, thresholds and engineer interpretation.','Component schedule quantities and market costs are not calculated without verified dimensions, specifications and rates.','Interactive Three.js model and AutoCAD-compatible R12 DXF concept overlays are supplied; they are not parametric BIM/IFC and do not contain validated structural members or FEM results.','If two selected category concepts occupy the same functional region, the model overlays both schematic systems; architect/engineer must resolve design coordination and clashes before professional design.']}}
 function exportSvgSheet(){const p=selectedPack(),views=selectedViews;const pieces=views.map((v,i)=>{const x=(i%2)*720,y=Math.floor(i/2)*520,inside=v.svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');return `<svg x="${x}" y="${y}" width="720" height="520" viewBox="0 0 720 520">${inside}</svg>`}).join('');const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1040" viewBox="0 0 1440 1040"><rect width="1440" height="1040" fill="#061724"/>${pieces}</svg>`;download(p.design.id+'-composed-4-view-concept-sheet.svg',svg,'image/svg+xml')}
 function exportJson(){const p=selectedPack();download(p.design.id+'-composed-design-specification.json',JSON.stringify(p,null,2),'application/json')}
 function exportCsv(){const p=selectedPack(),m=p.outputs.measurementSchedule,rows=[['Record type','Design ID','Design name','Source page','Item / measurement','Value / quantity','Unit','Basis','Status']];for(const c of p.components)rows.push(['COMPOSITION_COMPONENT',c.id,c.name,c.pdfPage??'',c.category,'SELECTED','',c.group==='pile-foundation'?'Curated engineering option':'PDF design category','APPLIED TO CURRENT SECTION 01 MODEL']);if(m?.available){for(const x of m.projectRows)rows.push(['PROJECT_DIMENSION',p.design.id,p.design.name,p.design.pdfPage,x.item,x.value,'',x.basis,x.status]);for(const x of m.designRows)rows.push(['APPLIED_DESIGN_DIMENSION',p.design.id,p.design.name,p.design.pdfPage,x.item,x.value,x.unit,x.basis,x.status]);for(const x of m.levels)rows.push(['STOREY_ELEVATION',p.design.id,p.design.name,p.design.pdfPage,x.level,x.elevationM,'m','Section 01 floor-to-floor × level index','CALCULATED FROM CURRENT MODEL']);}if(p.pileFoundationSelection?.system){rows.push(['PILE_FOUNDATION_SELECTION',p.pileFoundationSelection.system.id,p.pileFoundationSelection.system.name,'','Pile Construction System','SELECTED','','Curated engineering metadata','PRELIMINARY OPTION ONLY']);rows.push(['PILE_LOAD_TRANSFER',p.pileFoundationSelection.loadTransfer?.id||'',p.pileFoundationSelection.loadTransferName,'','Pile Load-Transfer Behaviour','SELECTED','','Curated engineering metadata','NOT A CAPACITY MODEL']);rows.push(['PILE_GROUP_LAYOUT',p.pileFoundationSelection.arrangement?.id||'',p.pileFoundationSelection.layoutName,'','Pile-Group Arrangement','SELECTED','','Curated engineering metadata','DRAWING SUPPORT MAY BE BLOCKED FOR SPECIALIST MODELS']);}for(const x of p.outputs.componentSchedule)rows.push(['PRELIMINARY_COMPONENT_REGISTER',p.design.id,p.design.name,p.design.pdfPage,x.item,x.quantity,x.unit,x.basis,x.status]);if(p.outputs.reinforcementDetail?.barBendingSchedule?.rows){for(const x of p.outputs.reinforcementDetail.barBendingSchedule.rows)rows.push(['REINFORCEMENT_BBS',p.design.id,p.design.name,p.design.pdfPage,p.outputs.reinforcementDetail.member.id+' · '+x.barMark,x.quantity,'bars',x.description+' · D'+x.diameterMm+' · cut '+(x.cutLengthMm??'not supplied')+' mm · mass '+(x.totalMassKg??'not calculated')+' kg',p.outputs.reinforcementDetail.structuralDesignStatus]);}const csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');download(p.design.id+'-composed-dimension-and-component-register.csv',csv,'text/csv;charset=utf-8')}
 function exportHtmlReport(){const p=selectedPack(),views=selectedViews,studio=window.TERRAVEX_MANSION_STUDIO||{};let consolidatedReport=studio.getPackage02Report?.()||null;if(!consolidatedReport){try{studio.runPackage02?.();consolidatedReport=studio.getPackage02Report?.()||null;}catch(e){consolidatedReport={status:'BLOCKED',reason:String(e.message||e),note:'The existing Package 02 runner could not generate a consolidated report from the current inputs.'};}}const labels=studio.getPackage02ResultLabels?.()||[],resultStatuses=studio.getPackage02StatusRegistry?.()||{},resultReports=labels.map(x=>({id:x.id,label:x.label,status:resultStatuses[x.id]||null,payload:studio.getPackage02ResultPayload?.(x.id)||null})),reinforcementSectionHtml=window.TERRAVEX_REINFORCEMENT_STUDIO?.buildMainDesignReportHtml?.(p.outputs.reinforcementDetail)||'',siteAssessmentSectionHtml=window.TERRAVEX_SITE_ASSESSMENT?.renderReportSection?.()||'',geotechnicalIntelligenceSectionHtml=window.TERRAVEX_GEOTECHNICAL_INTELLIGENCE_CORE_V109?.buildOutputPackSectionHtml?.(p.geotechnicalIntelligence)||'',componentScheduleSectionHtml=window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.renderReportSection?.()||'';const html=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.design.name)} · TERRAVEX Composed Design Report</title><style>body{font:14px Arial,sans-serif;margin:24px;color:#1a2b35}h1,h2,h3{color:#124a60} .warning{padding:12px;background:#fff2dc;border:1px solid #d5a65a;font-weight:bold}.views{display:grid;grid-template-columns:1fr 1fr;gap:10px}.views svg{width:100%;height:auto;background:#061724;border:1px solid #9ab2bb}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aebbc2;padding:6px;text-align:left;vertical-align:top}li{margin:5px 0}small{color:#5c737e}@media print{button{display:none}.views{break-inside:avoid}}</style></head><body><h1>${esc(p.design.name)}</h1><h2>Applied category composition</h2><table><tr><th>Category</th><th>Selected design</th><th>Description</th><th>Source / page</th></tr>${p.components.map(c=>`<tr><td>${esc(c.category||c.group)}</td><td>${esc(c.name)}</td><td>${esc(c.description||'Name-only source entry')}</td><td>${c.group==='pile-foundation'?'Curated engineering option':esc(c.pdfPage)}</td></tr>`).join('')}</table><div class="warning">CONCEPT OUTPUT ONLY · NOT FOR CONSTRUCTION · No structural solver, code approval or construction-ready CAD/BIM is generated by this catalog renderer.</div><p><b>Catalog:</b> ${esc(groupName(p.design.group))} · ${esc(p.design.category)} · ${p.design.group==='pile-foundation'?'Curated engineering option':esc(SOURCE)+' page '+esc(p.design.pdfPage)}</p><p>${esc(p.design.description||'No description was supplied for this entry in the source PDF.')}</p><h2>Concept visual outputs</h2><div class="views">${views.map(v=>`<section><h3>${esc(v.title)}</h3>${v.svg}</section>`).join('')}</div><h2>Live 3D geometry quality audit</h2><pre>${esc(JSON.stringify(p.outputs.interactive3D.geometryAudit||null,null,2))}</pre>${p.pileFoundationSelection?.system?`<h2>Automatic pile foundation selection</h2><p>System: ${esc(p.pileFoundationSelection.system?.name||'Not selected')}</p><p>Load transfer: ${esc(p.pileFoundationSelection.loadTransferName||'Not specified')}</p><p>Arrangement: ${esc(p.pileFoundationSelection.layoutName||'Default balanced grid')}</p><pre>${esc(JSON.stringify(p.pileFoundationAnalysis||null,null,2))}</pre><p>Preliminary selection / concept drawing only. Not a final foundation design.</p>`:''}${(()=>{const m=p.outputs.measurementSchedule;if(!m?.available)return '<h2>Dimension schedule</h2><p>NOT AVAILABLE — no valid Section 01 model was returned.</p>';const table=(rows,head)=>`<table><thead><tr>${head.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;return `<h2>Project / building dimension schedule</h2><p><b>${esc(m.sourceBasis)}</b> · ${esc(m.sourceDetail)}</p>${table(m.projectRows.map(x=>[x.item,x.value,x.basis,x.status]),['Measurement','Value','Calculation basis','Status'])}<h2>Selected design-specific dimension schedule</h2>${table(m.designRows.map(x=>[x.item,x.value,x.unit,x.basis,x.status]),['Design measurement','Value','Unit','Generator basis','Status'])}<h2>Storey / floor elevation schedule</h2>${table(m.levels.map(x=>[x.level,String(x.elevationM),x.intervalM==='—'?'—':String(x.intervalM)]),['Level','Elevation from datum (m)','Storey interval (m)'])}<p><b>Measurement qualification:</b> all values are derived from current Section 01 geometry or the design-family drawing generator. User-entered values require survey verification; auto-assumed values are heuristic. These are not professional survey, verified material specification, structural member sizing or construction tolerances.</p>`;})()}${reinforcementSectionHtml}${siteAssessmentSectionHtml}${geotechnicalIntelligenceSectionHtml}${componentScheduleSectionHtml}<h2>Project context</h2><pre>${esc(JSON.stringify(p.projectContext,null,2))}</pre><h2>Required inputs</h2><ul>${p.outputs.requiredInputs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h2>Preliminary component / BOQ register</h2><table><tr><th>Item</th><th>Quantity</th><th>Unit</th><th>Basis</th></tr>${p.outputs.componentSchedule.map(x=>`<tr><td>${esc(x.item)}</td><td>${esc(x.quantity)}</td><td>${esc(x.unit)}</td><td>${esc(x.basis)}</td></tr>`).join('')}</table><h2>Engineering review checklist</h2><ul>${p.outputs.professionalReviewChecklist.map(x=>`<li>${esc(x)} — NOT RUN / INPUT REQUIRED</li>`).join('')}</ul><h2>All Package 02 result reports (15 sections)</h2>${resultReports.map(x=>`<section><h3>${esc(x.label)}</h3><p>${esc(x.status?.implementation||'STATUS UNAVAILABLE')} · ${esc(x.status?.verification||'UNVERIFIED')} · ${esc(x.status?.approval||'NOT REVIEWED')}</p><pre>${esc(JSON.stringify(x.payload,null,2))}</pre></section>`).join('')}<h2>Consolidated Package 02 report snapshot</h2><pre>${esc(JSON.stringify(consolidatedReport,null,2))}</pre><h2>Pile Site Intelligence Context</h2><pre>${esc(JSON.stringify(p.pileFoundationSiteIntelligence||null,null,2))}</pre><h2>Existing Engineering Studio report</h2><pre>${esc(JSON.stringify(p.projectContext.existingMansionEngineeringReport||null,null,2))}</pre><h2>Status</h2><pre>${esc(JSON.stringify(p.status,null,2))}</pre><h2>Limitations</h2><ul>${p.limitations.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p><small>Generated ${esc(p.generatedAt)} · PDF-derived entries retain supplied source provenance. Curated pile foundation options are separately identified and are not represented as extracted from the PDF.</small></p></body></html>`;return download(p.design.id+'-composed-technical-concept-report.html',html,'text/html;charset=utf-8')}
 function refreshStagedPreviewForCurrentInputs(){
  const items=basketSelection();if(!items.length)return false;
  const preview=makeComposition(items);window.TERRAVEX_DESIGN_PREVIEW=preview;
  try{window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:preview.id,name:preview.name,components:preview.components,group:'composition',category:preview.category,previewOnly:true,refreshedFromSection01:true}}));}catch(_){}
  try{const model=window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.();if(model)window.TERRAVEX_ENGINEERING_STUDIO?.drawFloorPlan?.(model);}catch(_){}
  return true;
 }
 function refreshSelectedForCurrentInputs(){
  if(!selected)return false;
  const status=section01ModelStatus();if(!status.ready){updateOutputDock(selected);return false;}
  if(selected.components?.length){const previous=selected;selected=makeComposition(previous.components);window.TERRAVEX_ACTIVE_CATALOG_DESIGN={...selected,selectedAt:previous.selectedAt||selected.selectedAt,appliedOn:{...(selected.appliedOn||{})}};}
  const v=values(),fingerprint=JSON.stringify([selected.id,v.buildingUse,v.storeys,v.geometry,v.layout,v.plotLength,v.plotWidth,v.floorHeight,v.projectAreaM2,v.footprintM2,v.grossFloorAreaM2,v.conceptHeightM,v.far,v.coveragePercent,v.perimeterM]);
  if(fingerprint===lastSelectedInputFingerprint){updateOutputDock(selected);return true;}
  lastSelectedInputFingerprint=fingerprint;renderSelected(selected);
  try{let pack=null,outputPackError='';try{pack=selectedPack();}catch(packError){outputPackError=String(packError?.message||packError);}
   window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:selected.id,name:selected.name,components:selected.components||[selected],group:'composition',category:selected.category,selectedPack:pack,committed:true,outputPackError,refreshedFromSection01:true}}));
  }catch(error){const note=$('tvxPdfCatalogApplyNote');if(note)note.textContent='Selected design refresh blocked: '+String(error?.message||error);}
  updateOutputDock(selected);return true;
 }
 function scheduleSelectedRefresh(){
  if(!selected&&!compositionBasket.size)return;
  // Mark the 01B preview stale immediately; never imply it reflects changed Section 01 inputs.
  if(compositionBasket.size)window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{previewPending:true,stagedCount:compositionBasket.size}}));
  // Lock exports immediately while the Section 01 calculation is pending.
  renderCompositionBasket();updateOutputDock(selected);
  if(selectedRefreshTimer)clearTimeout(selectedRefreshTimer);
  selectedRefreshTimer=setTimeout(()=>{
   selectedRefreshTimer=null;
   requestAnimationFrame(()=>{
    const status=section01ModelStatus();
    if(status.ready){refreshSelectedForCurrentInputs();refreshStagedPreviewForCurrentInputs();}
    else if(compositionBasket.size)window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{previewPending:true,stagedCount:compositionBasket.size}}));
    renderCompositionBasket();updateOutputDock(selected);
   });
  },480);
 }
 function generateComposition(options={}){
  if(generationInProgress)return false;
  const items=basketSelection(),note=$('tvxPdfCatalogApplyNote');
  if(!items.length){if(note)note.textContent='Select one or more designs from their categories first, then generate the output pack.';return false;}
  generationInProgress=true;renderCompositionBasket();updateOutputDock(selected);
  const priorActive=window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null;
  const priorPile=window.TERRAVEX_ACTIVE_PILE_FOUNDATION_SELECTION||null;
  const priorAdvisor=window.TERRAVEX_PILE_ADVISOR_CONTEXT||null;
  const priorPreview=window.TERRAVEX_DESIGN_PREVIEW||null;
  const priorSelected=selected,priorViews=selectedViews,priorFingerprint=lastSelectedInputFingerprint;
  let success=false;
  try{
   // Cancel pending debounce and force one synchronous Section 01 calculation from the live form.
   if(selectedRefreshTimer){clearTimeout(selectedRefreshTimer);selectedRefreshTimer=null;}
   const currentModel=window.TERRAVEX_ENGINEERING_STUDIO?.calculate?.();
   if(!currentModel)throw new Error($('engInputMessage')?.textContent||'Section 01 calculation failed. Correct the project type, storey and geometry inputs.');
   const preflight=section01ModelStatus();
   if(!preflight.ready)throw new Error(preflight.reason);
   // Only after preflight may the composition read values() and capture project metadata.
   const composition=makeComposition(items);
   window.TERRAVEX_DESIGN_PREVIEW=null;
   const applyNote=applyToExistingStudio(composition);
   const postflight=section01ModelStatus();
   if(!postflight.ready)throw new Error('The composition was not committed because Section 01 did not pass its post-apply validation. '+postflight.reason);
   renderSelected(composition);
   lastSelectedInputFingerprint='';
   const v=values();lastSelectedInputFingerprint=JSON.stringify([composition.id,v.buildingUse,v.storeys,v.geometry,v.layout,v.plotLength,v.plotWidth,v.floorHeight,v.projectAreaM2,v.footprintM2,v.grossFloorAreaM2,v.conceptHeightM,v.far,v.coveragePercent,v.perimeterM]);
   updateOutputDock(composition);renderCompositionBasket();
   if(note)note.textContent=applyNote+' Output Pack successfully committed from the current Section 01 model: '+items.length+' selected components across '+composition.categoryCount+' categories.';
   try{let pack=null,outputPackError='';try{pack=selectedPack();}catch(packError){outputPackError=String(packError?.message||packError);}
    window.dispatchEvent(new CustomEvent('terravex:design-catalog-selected',{detail:{id:composition.id,name:composition.name,components:composition.components,group:'composition',category:composition.category,selectedPack:pack,committed:true,outputPackError,generatedFromDock:!!options.generatedFromDock}}));
    if(outputPackError&&note)note.textContent+=' The design commit is preserved; optional report snapshot assembly is pending: '+outputPackError;
   }catch(error){if(note)note.textContent+=' Monitor sync warning: '+String(error?.message||error);}
   bindDockActions();success=true;return true;
  }catch(error){
   // Roll back global selection state; never leave a partially committed output pack active.
   window.TERRAVEX_ACTIVE_CATALOG_DESIGN=priorActive;
   window.TERRAVEX_ACTIVE_PILE_FOUNDATION_SELECTION=priorPile;
   window.TERRAVEX_PILE_ADVISOR_CONTEXT=priorAdvisor;
   window.TERRAVEX_DESIGN_PREVIEW=priorPreview;
   selected=priorSelected;selectedViews=priorViews;lastSelectedInputFingerprint=priorFingerprint;
   try{window.TERRAVEX_ENGINEERING_STUDIO?.calculate?.();}catch(_){}
   if(selected){try{renderSelected(selected);}catch(_){updateOutputDock(selected);}}else updateOutputDock(null);
   if(note)note.textContent='OUTPUT PACK NOT COMMITTED: '+String(error?.message||error)+' Correct Section 01 inputs, wait for recalculation, and retry.';
   return false;
  }finally{
   // A short single-flight guard prevents accidental double-click / duplicate commits.
   setTimeout(()=>{generationInProgress=false;renderCompositionBasket();updateOutputDock(selected);},420);
  }
 }
 function selectDesign(id,options={}){if(!toggleCompositionItem(id))return false;return options.generate===false?true:generateComposition(options);}
 function runPileAdvisor(){
  const host=$('tvxPileAdvisorResults');if(!host||!PILE_CATALOG){if(host)host.textContent='Pile option library is not loaded. Refresh the app cache.';return;}
  const result=PILE_CATALOG.screenCandidates({soil:$('tvxPileAdvisorSoil')?.value||'unknown',groundwater:$('tvxPileAdvisorGroundwater')?.value||'unknown',vibration:$('tvxPileAdvisorVibration')?.value||'unknown',access:$('tvxPileAdvisorAccess')?.value||'unknown',loadCase:$('tvxPileAdvisorLoad')?.value||'compression'});
  const site=window.TERRAVEX_PILE_SITE_INTELLIGENCE_V108?.getContext?.()||null;
  const siteLines=site?.engineeringObservations||['Location / remote site intelligence is not enabled; shortlist uses the selected project assumptions only.'];
  const siteHtml=`<div class="tvx-pile-site-observations"><b>LOCATION / SEISMIC / FIELD OBSERVATION CONTEXT</b><ul>${siteLines.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><small>These observations add context and review flags only. They do not calculate pile number, length, capacity or seismic design actions.</small></div>`;
  if(!result.ready){host.innerHTML=siteHtml+`<div class="tvx-pile-advisor-note"><b>${esc(result.status)}</b><p>${esc(result.note||'Complete the required inputs.')}</p><ul>${(result.missing||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;return;}
  host.innerHTML=siteHtml+`<div class="tvx-pile-advisor-note"><b>${esc(result.status)}</b><p>${esc(result.note)}</p></div><div class="tvx-pile-candidate-list">${result.ranked.map((x,i)=>`<article class="tvx-pile-candidate"><div><b>${i+1}. ${esc(x.name)}</b><p>${esc(x.reasons.join(' '))}</p>${x.cautions.length?`<small>CAUTIONS · ${esc(x.cautions.join(' '))}</small>`:''}</div><div><span>Screen score ${x.score}</span><button type="button" data-tvxpile-add="${esc(x.id)}" data-load-case="${esc(result.inputs.loadCase)}">Add to design pack</button></div></article>`).join('')||'<p>No candidates ranked from these selected conditions. Seek geotechnical review.</p>'}</div>`;
 }
 function init(){if(!$('tvxPdfDesignCatalog'))return;window.addEventListener('terravex:reinforcement-package-updated',()=>{if(selected){try{renderSelected(selected);}catch(_){updateOutputDock(selected);}}});dockExistingEngineeringViews();bindDockActions();renderCategoryFilter();renderCatalogResultsAndInfo();renderResults();renderCompositionBasket();$('tvxPdfCatalogSearch')?.addEventListener('input',()=>{pageLimit=24;renderResults()});$('tvxPdfCatalogGroup')?.addEventListener('change',()=>{pageLimit=24;renderCategoryFilter();renderResults()});$('tvxPdfCatalogCategory')?.addEventListener('change',()=>{pageLimit=24;renderResults()});$('tvxPdfCatalogMore')?.addEventListener('click',()=>{pageLimit+=24;renderResults()});$('tvxPdfCatalogResults')?.addEventListener('click',e=>{const b=e.target.closest('[data-tvxc-add]');if(b){window.TERRAVEX_PILE_ADVISOR_CONTEXT=null;toggleCompositionItem(b.dataset.tvxcAdd)}});
  const advisorHost=$('tvxPileAdvisorResults');$('tvxPileAdvisorRun')?.addEventListener('click',runPileAdvisor);$('tvxPileAdvisorReset')?.addEventListener('click',()=>{['tvxPileAdvisorSoil','tvxPileAdvisorGroundwater','tvxPileAdvisorVibration','tvxPileAdvisorAccess','tvxPileAdvisorLoad'].forEach(id=>{const el=$(id);if(el)el.selectedIndex=0;});if(advisorHost)advisorHost.textContent='Screening reset. Select site conditions and run the preliminary shortlist.';});advisorHost?.addEventListener('click',e=>{const b=e.target.closest('[data-tvxpile-add]');if(b){const rec=PILE_CATALOG?.find?.(b.dataset.tvxpileAdd);if(rec){window.TERRAVEX_PILE_ADVISOR_CONTEXT={systemId:rec.pileOptionId,loadCase:b.dataset.loadCase||'compression',source:'PRELIMINARY_SITE_SCREEN',selectedAt:new Date().toISOString()};const group=$('tvxPdfCatalogGroup');if(group)group.value='pile-foundation';renderCategoryFilter();pageLimit=50;renderResults();toggleCompositionItem(rec.id);$('tvxPdfCatalogResults')?.scrollIntoView({behavior:'smooth',block:'start'});}}});$('tvxPdfCompositionBasket')?.addEventListener('click',e=>{const rm=e.target.closest('[data-tvxc-remove-slot]');if(rm){compositionBasket.delete(rm.dataset.tvxcRemoveSlot);renderResults();renderCompositionBasket();const staged=basketSelection(),modelStatus=section01ModelStatus();try{publishCompositionPreview(staged,modelStatus,'01B_BASKET_CHIP_REMOVE');}catch(error){const note=$('tvxPdfCatalogApplyNote');if(note)note.textContent='Live preview update failed: '+String(error.message||error);}}if(e.target.closest('[data-tvxc-clear-composition]')){clearComposition({restore:true});}});$('tvxPdfCatalogClear')?.addEventListener('click',()=>{if(selectedRefreshTimer)clearTimeout(selectedRefreshTimer);selectedRefreshTimer=null;clearComposition({restore:true});bindDockActions();const note=$('tvxPdfCatalogApplyNote');if(note)note.textContent='Composition cleared. The base Section 01 building model is restored.';});['engFloors','engUse','engGeometry','engLayoutStyle','tvxManualDimensionsEnabled','tvxManualDimA','tvxManualDimB','tvxManualFloorHeight','tvxManualCoverage'].forEach(id=>{const el=$(id);el?.addEventListener('input',scheduleSelectedRefresh);el?.addEventListener('change',scheduleSelectedRefresh)});['engCalculate','engRunScenario','engReset'].forEach(id=>$(id)?.addEventListener('click',()=>scheduleSelectedRefresh()));const gate=$('tvxDesignCatalogSourceGate');if(gate)gate.innerHTML='<b>DESIGN CATALOG STATUS: 225 PDF-DERIVED RECORDS + '+PILE_RECORDS.length+' CURATED PILE OPTIONS</b><p>Choose one design from each category. For pile foundation, select one pile construction system, optionally one load-transfer behaviour, and one pile-group arrangement. These are independent choice slots and are combined only when Generate Output Pack is pressed.</p><div>Multi-category composition: IMPLEMENTED · Pile option screening: RULE-BASED PRELIMINARY ONLY · Pile plan / typical section: VALIDATED INPUT GATE · FEM / full code compliance / professional approval: NOT PROVIDED BY THIS CATALOG COMPOSER</div>';renderCatalogResultsAndInfo();}
 const api={release:'v142-unified-engineering-model-cad',source:SOURCE,records:CATALOG,counts:GROUP_COUNTS,find:id=>CATALOG.find(x=>x.id===id)||null,search:(q='',group='all',category='all')=>CATALOG.filter(r=>(group==='all'||r.group===group)&&(category==='all'||r.category===category)&&(!q||[r.name,r.description,r.category,r.group].join(' ').toLowerCase().includes(String(q).toLowerCase()))),select:selectDesign,addToComposition:toggleCompositionItem,generateComposition,clearComposition,getComposition:()=>basketSelection(),getSelected:()=>selected,getSection01Status:section01ModelStatus,refreshForCurrentInputs:scheduleSelectedRefresh,renderView,selectedPack,exportSvgSheet,exportHtmlReport,exportJson,exportCsv,status:{implementationStatus:'PARTIALLY_IMPLEMENTED',verificationStatus:'PRELIMINARY',approvalStatus:'PENDING_PROFESSIONAL_REVIEW'}};
 window.TERRAVEX_DESIGN_CATALOG_V58=api;window.TERRAVEX_DESIGN_CATALOG_V60=api;window.TERRAVEX_DESIGN_CATALOG_V61=api;window.TERRAVEX_DESIGN_CATALOG_V62=api;window.TERRAVEX_DESIGN_CATALOG_V63=api;window.TERRAVEX_DESIGN_CATALOG_V64=api;window.TERRAVEX_DESIGN_CATALOG_V65=api;window.TERRAVEX_DESIGN_CATALOG_V66=api;window.TERRAVEX_DESIGN_CATALOG_V67=api;
 const old=window.TERRAVEX_BACKGROUND_ORCHESTRATOR;if(old)old.catalogStatus=api.status;
 if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()}
})();

