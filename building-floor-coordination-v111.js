/* TERRAVEX Main Building Floor Model & Autodesk Export v111
 * Additive layer over v110. Does not replace any existing calculator/renderer.
 * Uses Section 01 footprint + current Mansion Studio per-floor area programme.
 * Room cells are area-proportioned coordination zones, NOT approved wall coordinates.
 */
(function () {
  'use strict';
  const RELEASE = 'v111.4.0-engineering-cad-v140';
  const $ = (id) => document.getElementById(id);
  const finite = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, finite(v, min)));
  const fmt = (v, n = 3) => Number(finite(v)).toFixed(n);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeFile = (s) => String(s || 'building').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'building';
  const api = window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V110;
  const engine = window.TERRAVEX_ENGINEERING_STUDIO;
  if (!api || !engine) { console.warn('TERRAVEX v111 waiting: v110 or Section 01 engine unavailable.'); return; }
  const legacy = {
    buildDxf: engine.buildDxf,
    buildPlanDxf: engine.buildPlanDxf,
    exportCatalogMassingDXF: engine.exportCatalogMassingDXF,
    exportCatalogPlanDXF: engine.exportCatalogPlanDXF
  };
  let observer = null, uiBound = false, lastAudit = null;

  function area(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(a) / 2;
  }
  function signedArea(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a / 2;
  }
  function centroid(poly) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], c = p[0] * q[1] - q[0] * p[1];
      a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c;
    }
    if (Math.abs(a) < 1e-10) return [poly.reduce((s,p)=>s+p[0],0)/poly.length, poly.reduce((s,p)=>s+p[1],0)/poly.length];
    return [cx / (3 * a), cy / (3 * a)];
  }
  function cross(a,b,c) { return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); }
  function pointInTriangle(p,a,b,c) {
    const e=1e-9, x=cross(a,b,p), y=cross(b,c,p), z=cross(c,a,p);
    return x>=-e && y>=-e && z>=-e;
  }
  function triangulate(poly) {
    if (!Array.isArray(poly) || poly.length < 3) return [];
    let pts = poly.map(p => [finite(p[0]), finite(p[1])]);
    // Remove consecutive duplicates and collinear vertices before ear clipping.
    pts = pts.filter((p,i)=>i===0||Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])>1e-8);
    if (pts.length > 2 && Math.hypot(pts[0][0]-pts[pts.length-1][0],pts[0][1]-pts[pts.length-1][1])<1e-8) pts.pop();
    let changed = true;
    while (changed && pts.length > 3) {
      changed = false;
      for (let i=0;i<pts.length;i++) {
        const a=pts[(i+pts.length-1)%pts.length], b=pts[i], c=pts[(i+1)%pts.length];
        if (Math.abs(cross(a,b,c))<1e-9) { pts.splice(i,1); changed=true; break; }
      }
    }
    if (pts.length < 3) return [];
    const idx=pts.map((_,i)=>i); if (signedArea(pts)<0) idx.reverse();
    const out=[]; let guard=0, maxGuard=pts.length*pts.length*2;
    while (idx.length>3 && guard++<maxGuard) {
      let cut=false;
      for (let j=0;j<idx.length;j++) {
        const ia=idx[(j+idx.length-1)%idx.length], ib=idx[j], ic=idx[(j+1)%idx.length];
        const a=pts[ia], b=pts[ib], c=pts[ic];
        if (cross(a,b,c)<=1e-9) continue;
        let contains=false;
        for (const k of idx) { if (k!==ia&&k!==ib&&k!==ic&&pointInTriangle(pts[k],a,b,c)) { contains=true; break; } }
        if (contains) continue;
        out.push([a,b,c]); idx.splice(j,1); cut=true; break;
      }
      if (!cut) return [];
    }
    if (idx.length===3) out.push(idx.map(i=>pts[i]));
    const triArea=out.reduce((s,t)=>s+area(t),0), baseArea=area(pts);
    if (Math.abs(triArea-baseArea)>Math.max(1e-5,baseArea*1e-6)) return [];
    return out;
  }
  function clipX(poly, value, greater) {
    if (!poly.length) return [];
    const out=[], inside=p=>greater?p[0]>=value-1e-9:p[0]<=value+1e-9;
    for (let i=0;i<poly.length;i++) {
      const a=poly[i], b=poly[(i+1)%poly.length], ia=inside(a), ib=inside(b);
      if (ia && ib) out.push(b);
      else if (ia && !ib || !ia && ib) {
        const den=b[0]-a[0], t=Math.abs(den)<1e-12?0:(value-a[0])/den;
        const hit=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        out.push(hit); if (!ia && ib) out.push(b);
      }
    }
    const clean=[];
    for (const p of out) if (!clean.length || Math.hypot(p[0]-clean[clean.length-1][0],p[1]-clean[clean.length-1][1])>1e-8) clean.push(p);
    if (clean.length>2 && Math.hypot(clean[0][0]-clean[clean.length-1][0],clean[0][1]-clean[clean.length-1][1])<1e-8) clean.pop();
    return clean.length>=3?clean:[];
  }
  function clipY(poly, value, greater) {
    if (!poly.length) return [];
    const out=[], inside=p=>greater?p[1]>=value-1e-9:p[1]<=value+1e-9;
    for (let i=0;i<poly.length;i++) {
      const a=poly[i], b=poly[(i+1)%poly.length], ia=inside(a), ib=inside(b);
      if (ia && ib) out.push(b);
      else if (ia && !ib || !ia && ib) {
        const den=b[1]-a[1], t=Math.abs(den)<1e-12?0:(value-a[1])/den;
        out.push([a[0]+(b[0]-a[0])*t,value]); if (!ia && ib) out.push(b);
      }
    }
    const clean=[]; for (const q of out) if(!clean.length||Math.hypot(q[0]-clean.at(-1)[0],q[1]-clean.at(-1)[1])>1e-8)clean.push(q);
    if(clean.length>2&&Math.hypot(clean[0][0]-clean.at(-1)[0],clean[0][1]-clean.at(-1)[1])<1e-8)clean.pop();
    return clean.length>=3?clean:[];
  }
  function fragmentsInBand(tris, x0, x1) {
    const out=[];
    for (const t of tris) { let p=clipX(t,x0,true); p=clipX(p,x1,false); if (p.length>=3 && area(p)>1e-9) out.push(p); }
    return out;
  }
  function fragmentsInRect(tris, bounds) {
    const out=[];
    for (const tri of tris) {
      let p=clipX(tri,bounds.x0,true); p=clipX(p,bounds.x1,false);
      p=clipY(p,bounds.y0,true); p=clipY(p,bounds.y1,false);
      if(p.length>=3&&area(p)>1e-9)out.push(p);
    }
    return out;
  }
  function areaInRect(tris,bounds){return fragmentsInRect(tris,bounds).reduce((sum,p)=>sum+area(p),0);}
  function boundedSplitSegments(poly,split){
    const raw=clipLineSegments(poly,split.axis,split.value),lo=split.minOther,hi=split.maxOther,out=[];
    for(const seg of raw){const a=seg[0],b=seg[1],axis=split.axis===0?1:0,aa=a[axis],bb=b[axis],mn=Math.max(Math.min(aa,bb),lo),mx=Math.min(Math.max(aa,bb),hi);if(mx-mn<1e-6)continue;
      const pt=v=>split.axis===0?[split.value,v]:[v,split.value];out.push([pt(mn),pt(mx)]);
    }
    return out;
  }
  function aggregateCentroid(polys) {
    let a=0,x=0,y=0;
    for (const p of polys) { const ar=area(p), c=centroid(p); a+=ar; x+=ar*c[0]; y+=ar*c[1]; }
    return a>0?[x/a,y/a]:[0,0];
  }
  function clipLineSegments(poly, axis, value) {
    const other=axis===0?1:0, hits=[], eps=1e-8;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],av=a[axis],bv=b[axis];
      if(Math.abs(av-value)<=eps)hits.push(a[other]);
      if((av<value&&bv>value)||(bv<value&&av>value)){const t=(value-av)/(bv-av);hits.push(a[other]+(b[other]-a[other])*t);}
    }
    hits.sort((a,b)=>a-b); const uniq=[]; hits.forEach(v=>{if(!uniq.length||Math.abs(v-uniq[uniq.length-1])>1e-6)uniq.push(v);});
    const seg=[]; for(let i=0;i+1<uniq.length;i+=2){if(uniq[i+1]-uniq[i]>1e-5)seg.push(axis===0?[[value,uniq[i]],[value,uniq[i+1]]]:[[uniq[i],value],[uniq[i+1],value]]);}
    return seg;
  }
  function freshFloorSchedule(model) {
    let report=null; try { report=window.TERRAVEX_MANSION_STUDIO?.getReport?.()||null; } catch (_) {}
    const levels=report?.levels;
    const fresh=report?.analysisFreshAgainstCurrentInputs===true && Number(report?.project?.levels)===Number(model?.floors) && Array.isArray(levels) && levels.length===Number(model?.floors);
    return {report,levels:fresh?levels:[],fresh,reason:fresh?'CURRENT_MANSION_STUDIO_FLOOR_PROGRAM':'MISSING_OR_STALE_FLOOR_PROGRAM'};
  }
  function getSnapshot() {
    const model=engine.getLatest?.();
    if(!model) throw new Error('Calculate the Section 01 building design before exporting.');
    const layout=engine.getPlanLayout?.(model);
    if(!layout?.footprintPoints||layout.footprintPoints.length<3) throw new Error('The active Section 01 footprint is unavailable.');
    const schedule=freshFloorSchedule(model), count=Math.max(1,Math.min(60,Math.round(finite(model.floors,1))));
    const floorHeight=Math.max(.1,finite(model.floorHeight,0));
    if(!floorHeight) throw new Error('A positive floor-to-floor height is required for multi-level 3D export.');
    const base=api.snapshot?.()||{};
    const floors=Array.from({length:count},(_,i)=>{
      const source=schedule.levels[i]||null;
      return {index:i,label:String(source?.floorName||(i===0?'Ground floor':'Level '+i)).toUpperCase(),role:String(source?.role||'NOT ENTERED'),roomModel:String(source?.roomModelLabel||source?.roomModel||'NOT AVAILABLE'),rooms:Array.isArray(source?.rooms)?source.rooms.map(x=>({name:String(x.name||'ROOM'),areaM2:finite(x.areaM2,0),ratio:finite(x.ratio,0)})).filter(x=>x.areaM2>0):[],grossAreaM2:finite(source?.grossAreaM2,0),usableAreaM2:finite(source?.usableAreaM2,0),elevationM:i*floorHeight,scheduleAvailable:!!source};
    });
    const grid=api.buildGrid(layout,Math.round(clamp($('tvxFCGridX')?.value||4,2,12)),Math.round(clamp($('tvxFCGridY')?.value||4,2,12)));
    const xVals=layout.footprintPoints.map(p=>p[0]), yVals=layout.footprintPoints.map(p=>p[1]);
    const holes=[...(layout.voids||[]),...(layout.voidOpenings||[])];
    return {model,layout,grid,floors,floorHeight,roofElevation:count*floorHeight,holes,scheduleFresh:schedule.fresh,scheduleReason:schedule.reason,report:schedule.report,selectedFloor:Math.round(clamp($('tvxFCFloor')?.value||0,0,count-1)),explodeGap:clamp($('tvxFCExplodeGap')?.value||1.5,0,10),includeFacade:!!$('tvxFCIncludeFacade')?.checked,geometrySource:String(model.autoAssumptions?.source||'SECTION 01 INPUTS'),plotGeometrySpecified:model.plotGeometrySpecified!==false,extents:{minX:Math.min(...xVals),maxX:Math.max(...xVals),minY:Math.min(...yVals),maxY:Math.max(...yVals)}};
  }
  function makeFloorProgram(s,floor) {
    const poly=s.layout.footprintPoints, gross=area(poly), holesArea=s.holes.reduce((n,h)=>n+area(h.points||[]),0);
    if(s.holes.length) return {ready:false,status:'HOLD · COURT / ATRIUM OPENINGS REQUIRE HOLE-AWARE ROOM PARTITIONING',cells:[],splits:[],grossArea:gross,netArea:gross-holesArea,roomArea:0,reason:'A hole-aware region partition is required before assigning floor rooms around internal voids.'};
    if(!s.scheduleFresh||!floor.rooms.length) return {ready:false,status:'FLOOR PROGRAM NOT CURRENT / NOT AVAILABLE',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:0,reason:'Run the current Mansion Studio floor-programme calculation; no room position is inferred from a stale schedule.'};
    const tris=triangulate(poly);
    if(!tris.length) return {ready:false,status:'HOLD · FOOTPRINT TRIANGULATION FAILED',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:0,reason:'The footprint is not a supported simple polygon for reliable area partitioning.'};
    const roomRows=floor.rooms.filter(x=>x.areaM2>0),sum=roomRows.reduce((n,x)=>n+x.areaM2,0);
    if(!sum) return {ready:false,status:'HOLD · NO POSITIVE ROOM AREAS',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:0,reason:'No positive floor room programme areas were supplied.'};
    if(sum>gross+Math.max(.05,gross*.005)) return {ready:false,status:'HOLD · ROOM PROGRAM EXCEEDS FLOOR PLATE',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:sum,reason:'Room programme area exceeds the available floor plate area.'};
    const residual=Math.max(0,gross-sum), rows=roomRows.map(x=>({name:x.name,targetArea:x.areaM2,kind:'ROOM PROGRAMME'}));
    if(residual>Math.max(.01,gross*.001)) rows.push({name:'UNALLOCATED GROSS-TO-PROGRAMME BALANCE',targetArea:residual,kind:'UNALLOCATED GROSS AREA'});
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),root={x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
    const cells=[],splits=[]; let splitFailure=null;
    function splitRows(items,bounds,depth=0){
      if(splitFailure)return;
      if(items.length===1){const fragments=fragmentsInRect(tris,bounds),actualArea=fragments.reduce((n,p)=>n+area(p),0);if(actualArea>1e-7)cells.push({...items[0],bounds:{...bounds},fragments,actualArea,centroid:aggregateCentroid(fragments)});return;}
      if(depth>20){splitFailure='Treemap partition recursion exceeded safe depth.';return;}
      const total=items.reduce((n,x)=>n+x.targetArea,0);let cutIndex=1,acc=0,best=Infinity;
      for(let i=1;i<items.length;i++){acc+=items[i-1].targetArea;const d=Math.abs(total/2-acc);if(d<best){best=d;cutIndex=i;}}
      const first=items.slice(0,cutIndex),second=items.slice(cutIndex),target=first.reduce((n,x)=>n+x.targetArea,0);
      const axis=(bounds.x1-bounds.x0)>=(bounds.y1-bounds.y0)?0:1,lo=axis===0?bounds.x0:bounds.y0,hi=axis===0?bounds.x1:bounds.y1;
      if(hi-lo<1e-6){splitFailure='Insufficient geometric span for room programme partition.';return;}
      let a=lo,b=hi,cut=(lo+hi)/2;
      for(let k=0;k<56;k++){
        cut=(a+b)/2;const left=axis===0?{...bounds,x1:cut}:{...bounds,y1:cut};
        if(areaInRect(tris,left)<target)a=cut;else b=cut;
      }
      cut=(a+b)/2;
      const parentOther0=axis===0?bounds.y0:bounds.x0,parentOther1=axis===0?bounds.y1:bounds.x1;
      splits.push({axis,value:cut,minOther:parentOther0,maxOther:parentOther1,depth});
      if(axis===0){splitRows(first,{...bounds,x1:cut},depth+1);splitRows(second,{...bounds,x0:cut},depth+1);}
      else {splitRows(first,{...bounds,y1:cut},depth+1);splitRows(second,{...bounds,y0:cut},depth+1);}
    }
    splitRows(rows,root);
    if(splitFailure)return {ready:false,status:'HOLD · TREEMAP PARTITION FAILED',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:sum,reason:splitFailure};
    const actualTotal=cells.reduce((n,x)=>n+x.actualArea,0),closureError=Math.abs(actualTotal-gross),tol=Math.max(.05,gross*.002);
    if(closureError>tol||cells.length!==rows.length) return {ready:false,status:'HOLD · PARTITION AREA CLOSURE FAILED',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:sum,closureError,reason:`Partition closure error ${fmt(closureError,4)} m2 exceeds tolerance or one or more room zones collapsed.`};
    const areaMismatches=cells.map(c=>({name:c.name,targetArea:c.targetArea,actualArea:c.actualArea,errorM2:c.actualArea-c.targetArea}));
    if(areaMismatches.some(x=>Math.abs(x.errorM2)>Math.max(.05,gross*.002)))return {ready:false,status:'HOLD · INDIVIDUAL ZONE AREA MISMATCH',cells:[],splits:[],grossArea:gross,netArea:gross,roomArea:sum,closureError,reason:'One or more clipped room-zone areas deviate from their target by more than 0.2% of the floor plate.'};
    const partitionSegments=splits.flatMap(split=>boundedSplitSegments(poly,split));
    return {ready:true,status:'TREEMAP AREA-BALANCED FLOOR PROGRAMME · SCHEMATIC',cells,splits,partitionSegments,grossArea:gross,netArea:gross,roomArea:sum,unallocatedArea:residual,closureError,areaMismatches,triangulatedTriangles:tris.length,reason:'Room zones are generated with area-balanced recursive treemap cuts, clipped to the Section 01 footprint. The source contains room names and areas, not approved room coordinates; partitions remain schematic.'};
  }
  function floorAudit(s) {
    const levels=s.floors.map(f=>{const p=makeFloorProgram(s,f);return {floor:f.label,index:f.index,role:f.role,roomModel:f.roomModel,elevationM:f.elevationM,roomCount:f.rooms.length,programmeAreasM2:f.rooms.reduce((n,x)=>n+x.areaM2,0),grossFootprintM2:area(s.layout.footprintPoints),programmeGeometry:p.status,areaClosureErrorM2:p.closureError??null,zoneCount:p.cells?.length||0,zoneAreaMismatches:p.areaMismatches||[]};});
    const layoutSource=layoutCollections(s.layout);
    const audit={release:RELEASE,project:s.model.projectTitle||'TERRAVEX',generatedAt:new Date().toISOString(),storeys:s.floors.length,floorHeightM:s.floorHeight,totalHeightM:s.floors.length*s.floorHeight,geometrySource:s.geometrySource,plotGeometrySpecified:s.plotGeometrySpecified,floorScheduleFresh:s.scheduleFresh,gridSource:'Equal-spacing reference grid derived from footprint extents; not approved structural column coordinates.',floorScheduleSource:s.scheduleReason,sourceLayoutGeometry:{functionalZones:layoutSource.zones.length,serviceCores:layoutSource.cores.length,corridorPolygons:layoutSource.corridors.length,voids:layoutSource.voids.length,openings:layoutSource.openings.length,greenSpines:layoutSource.greens.length,pavilions:layoutSource.pavilions.length},floorGeometryBasis:'The current Section 01 footprint and functional layout polygons are repeated at each declared storey elevation. Floor labels and room schedules can differ by level; this source model has no separately authored wall/door/window coordinates for each floor.',levels,overallStatus:levels.every(x=>x.programmeGeometry.startsWith('TREEMAP AREA-BALANCED'))?'PROGRAMME AREA VALIDATION PASSED':'PARTIAL · ONE OR MORE FLOOR PROGRAMMES HELD',limitations:['Room names and areas are current Mansion Studio schedule data. They are exported as a side schedule and are not assigned invented spatial positions.','Section 01 functional zones, cores, corridors, voids and green/pavilion outlines are generated concept layout polygons; they are not approved room-by-room architecture or measured net usable areas.','The same Section 01 plan geometry is repeated at each storey because no unique basement/podium/tower/mezzanine/roof plan coordinates are present in the current model.','Grid axes are equal-spacing reference axes and are not structural column / beam centre-lines.','Perimeter segment dimensions are exact only for the current generated footprint coordinates; no survey control has been independently verified.','The model contains no validated structural beam, column, slab thickness, reinforcement, MEP or FEM design.']};
    lastAudit=audit; return audit;
  }
  function dxfSafe(s){return String(s??'').replace(/[\r\n]+/g,' ').replace(/[μ×–—·°]/g,' ').replace(/[^\x20-\x7E]/g,'?').slice(0,240);}
  function dxfPair(c,v){return `${c}\n${v}\n`;}
  function dxfHeader(ext,view={}){
    const pts=ext.length?ext:[[0,0,0],[1,1,1]],xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),zs=pts.map(p=>p[2]||0);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
    const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),Math.max(...zs)-Math.min(...zs),1),height=finite(view.height,span*1.45),dir=view.direction||[1,-1,1.15];
    return '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n6\n9\n$MEASUREMENT\n70\n1\n9\n$INSBASE\n10\n0\n20\n0\n30\n0\n9\n$EXTMIN\n10\n'+fmt(Math.min(...xs))+'\n20\n'+fmt(Math.min(...ys))+'\n30\n'+fmt(Math.min(...zs))+'\n9\n$EXTMAX\n10\n'+fmt(Math.max(...xs))+'\n20\n'+fmt(Math.max(...ys))+'\n30\n'+fmt(Math.max(...zs))+'\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n3\n9\n$GRIDMODE\n70\n0\n9\n$SNAPMODE\n70\n0\n9\n$VIEWCTR\n10\n'+fmt(cx)+'\n20\n'+fmt(cy)+'\n9\n$VIEWDIR\n10\n'+fmt(dir[0])+'\n20\n'+fmt(dir[1])+'\n30\n'+fmt(dir[2])+'\n9\n$VIEWSIZE\n40\n'+fmt(height)+'\n0\nENDSEC\n';
  }
  function dxfTables(layers,view={}){
    const unique=[...new Map(layers.map(x=>[x.name,x])).values()],pts=view.extents||[[0,0,0],[1,1,1]],xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),zs=pts.map(p=>p[2]||0),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
    const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),Math.max(...zs)-Math.min(...zs),1),dir=view.direction||[1,-1,1.15],height=finite(view.height,span*1.45);
    let out='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n'+unique.length+'\n';
    unique.forEach(l=>{out+='0\nLAYER\n2\n'+l.name+'\n70\n'+(l.flags||0)+'\n62\n'+(l.color||7)+'\n6\nCONTINUOUS\n';});
    out+='0\nENDTAB\n0\nTABLE\n2\nVPORT\n70\n1\n0\nVPORT\n2\n*ACTIVE\n70\n0\n10\n0.0\n20\n0.0\n11\n1.0\n21\n1.0\n12\n'+fmt(cx)+'\n22\n'+fmt(cy)+'\n13\n0.0\n23\n0.0\n14\n1.0\n24\n1.0\n15\n10.0\n25\n10.0\n16\n'+fmt(dir[0])+'\n26\n'+fmt(dir[1])+'\n36\n'+fmt(dir[2])+'\n17\n'+fmt(cx)+'\n27\n'+fmt(cy)+'\n37\n'+fmt(cz)+'\n40\n'+fmt(height)+'\n41\n1.6\n42\n50.0\n43\n0.0\n44\n0.0\n50\n0.0\n51\n0.0\n68\n0\n69\n1\n71\n0\n72\n100\n73\n1\n74\n1\n75\n0\n76\n0\n77\n0\n0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';return out;
  }
  function line3(a,b,layer){return `0\nLINE\n8\n${layer}\n10\n${fmt(a[0])}\n20\n${fmt(a[1])}\n30\n${fmt(a[2]||0)}\n11\n${fmt(b[0])}\n21\n${fmt(b[1])}\n31\n${fmt(b[2]||0)}\n`;}
  function text3(t,p,h,layer,rot=0){return `0\nTEXT\n8\n${layer}\n10\n${fmt(p[0])}\n20\n${fmt(p[1])}\n30\n${fmt(p[2]||0)}\n40\n${fmt(h)}\n1\n${dxfSafe(t)}\n50\n${fmt(rot,2)}\n`;}
  function face(a,b,c,d,layer){return `0\n3DFACE\n8\n${layer}\n10\n${fmt(a[0])}\n20\n${fmt(a[1])}\n30\n${fmt(a[2])}\n11\n${fmt(b[0])}\n21\n${fmt(b[1])}\n31\n${fmt(b[2])}\n12\n${fmt(c[0])}\n22\n${fmt(c[1])}\n32\n${fmt(c[2])}\n13\n${fmt(d[0])}\n23\n${fmt(d[1])}\n33\n${fmt(d[2])}\n`;}
  function poly3(points,layer,closed=true){let out=`0\nPOLYLINE\n8\n${layer}\n66\n1\n70\n${8+(closed?1:0)}\n10\n0\n20\n0\n30\n0\n`;points.forEach(p=>{out+=`0\nVERTEX\n8\n${layer}\n10\n${fmt(p[0])}\n20\n${fmt(p[1])}\n30\n${fmt(p[2]||0)}\n70\n32\n`;});return out+`0\nSEQEND\n8\n${layer}\n`;}
  function poly2(points,layer,closed=true,z=0){return poly3(points.map(p=>[p[0],p[1],z]),layer,closed);}
  function validPolygons(items){return (Array.isArray(items)?items:[]).filter(x=>Array.isArray(x?.points)&&x.points.length>=3);}
  function layoutCollections(L){return {
    zones:validPolygons(L.zones), cores:validPolygons(L.corePolygons), corridors:validPolygons(L.corridorPolygons),
    voids:validPolygons(L.voids), openings:validPolygons(L.voidOpenings), greens:validPolygons(L.greenPolygons), pavilions:validPolygons(L.pavilions),
    centerlines:Array.isArray(L.corridors)?L.corridors.filter(x=>Array.isArray(x)&&x.length===2&&x.every(p=>Array.isArray(p)&&p.length>=2)):[]
  };}
  function addFootprintDimensions(poly,z,layer,entities,ext,offset){
    if(!Array.isArray(poly)||poly.length<3)return;
    const orient=signedArea(poly)>=0?1:-1, xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),1);
    const off=offset??Math.max(.55,Math.min(1.5,span*.035)), th=Math.max(.13,Math.min(.22,span*.008));
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<1e-5)continue;
      // For a simple polygon, the signed ring orientation defines its outward edge normal.
      const nx=orient>0?dy/len:-dy/len,ny=orient>0?-dx/len:dx/len;
      const aa=[a[0]+nx*off,a[1]+ny*off,z+.07],bb=[b[0]+nx*off,b[1]+ny*off,z+.07];
      const ae=[a[0]+nx*.12,a[1]+ny*.12,z+.07],be=[b[0]+nx*.12,b[1]+ny*.12,z+.07];
      entities.push(line3(ae,aa,layer),line3(be,bb,layer),line3(aa,bb,layer));
      const tx=(aa[0]+bb[0])/2+nx*.12,ty=(aa[1]+bb[1])/2+ny*.12;let angle=Math.atan2(dy,dx)*180/Math.PI;if(angle>90)angle-=180;if(angle<-90)angle+=180;
      entities.push(text3(`P${String(i+1).padStart(2,'0')}-P${String((i+1)%poly.length+1).padStart(2,'0')} ${fmt(len,3)}m`,[tx,ty,z+.075],th,layer,angle));
      ext.push(aa,bb);
    }
  }
  function addSourceLayoutGeometry(L,floorIndex,z,entities,ext){
    const c=layoutCollections(L),pre='F'+String(floorIndex).padStart(2,'0')+'_';
    const draw=(items,layer)=>items.forEach((item,i)=>{
      const pts=item.points.map(q=>[finite(q[0]),finite(q[1]),z+.035]);
      entities.push(poly3(pts,pre+layer,true));
      const center=Array.isArray(item.centroid)?item.centroid:centroid(item.points);
      const label=String(item.label||(`${layer} ${i+1}`)).slice(0,70);
      entities.push(text3(label,[center[0],center[1],z+.055],.16,pre+layer+'_TXT'));
      item.points.forEach(q=>ext.push([q[0],q[1],z+.035]));
    });
    draw(c.zones,'PLAN_ZONE');draw(c.cores,'CORE_ZONE');draw(c.corridors,'CORRIDOR_ZONE');draw(c.voids,'VOID_ZONE');draw(c.openings,'OPENING_ZONE');draw(c.greens,'GREEN_ZONE');draw(c.pavilions,'PAVILION_ZONE');
    c.centerlines.forEach((seg,i)=>entities.push(line3([seg[0][0],seg[0][1],z+.045],[seg[1][0],seg[1][1],z+.045],pre+'CIRCULATION_CL')));
    return c;
  }
  function addRoomSchedule(s,f,z,entities,ext,offsetX){
    const x=offsetX??(s.layout.fMaxX+Math.max(8,(s.layout.fMaxX-s.layout.fMinX)*.45));
    const y=s.layout.fMaxY,pre='F'+String(f.index).padStart(2,'0')+'_SCHEDULE',rows=f.rooms||[];
    entities.push(text3(`${f.label} ROOM PROGRAMME · SCHEMATIC AREA-BASED ZONES`,[x,y,z+.08],.2,pre));
    rows.slice(0,18).forEach((r,i)=>entities.push(text3(`${i+1}. ${String(r.name).slice(0,34)} · ${fmt(r.areaM2,2)}m2`,[x,y-(i+1)*.38,z+.08],.15,pre)));
    if(!rows.length)entities.push(text3('ROOM SCHEDULE NOT AVAILABLE · LEVEL PLATE ONLY',[x,y-.4,z+.08],.15,pre));
    ext.push([x+Math.max(4,(s.layout.fMaxX-s.layout.fMinX)*.3),y- Math.max(1,rows.length*.38),z]);
  }
  function validateDxfContent(content,kind){const t=String(content||'');if(t.length<120||!/^0\s*\nSECTION\s*\n2\s*\nHEADER/m.test(t)||!/^9\s*\n\$ACADVER\s*\n1\s*\nAC1009/m.test(t)||!/^9\s*\n\$INSUNITS\s*\n70\s*\n6/m.test(t)||!/^0\s*\nSECTION\s*\n2\s*\nENTITIES/m.test(t)||!/^0\s*\nEOF\s*$/m.test(t)||/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(t))return false;return kind==='3d'?(t.match(/^0\n3DFACE\n/gm)||[]).length>0:/^0\n(?:LINE|POLYLINE|LWPOLYLINE|TEXT|MTEXT)\n/m.test(t);}
  function download(name,content){try{if(!validateDxfContent(content,name.toLowerCase().includes('2d')||name.toLowerCase().includes('plan')?'2d':'3d'))throw new Error('DXF payload failed R12 / metric / geometry validation.');const blob=new Blob([content],{type:'application/dxf;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);return true;}catch(e){status('DXF DOWNLOAD HELD · '+String(e.message||e),'error');return false;}}
  function catalogEntityRecords(s){
    if(typeof legacy.buildDxf!=='function')return {records:[],layers:[]};
    let source='';try{source=legacy.buildDxf(s.model)||'';}catch(_){return {records:[],layers:[]};}
    const lines=source.split(/\r?\n/),pairs=[];for(let i=0;i+1<lines.length;i+=2)pairs.push([lines[i].trim(),lines[i+1]]);
    let start=-1,end=-1;
    for(let i=0;i<pairs.length-1;i++){if(pairs[i][0]==='0'&&pairs[i][1]==='SECTION'&&pairs[i+1][0]==='2'&&pairs[i+1][1]==='ENTITIES'){start=i+2;break;}}
    if(start<0)return {records:[],layers:[]};
    for(let i=start;i<pairs.length;i++){if(pairs[i][0]==='0'&&pairs[i][1]==='ENDSEC'){end=i;break;}}
    if(end<0)return {records:[],layers:[]};
    const records=[],layers=new Set();
    for(let i=start;i<end;){let j=i+1;while(j<end&&pairs[j][0]!=='0')j++;const rec=pairs.slice(i,j);const layer=rec.find(p=>p[0]==='8')?.[1]||'';if(layer.startsWith('CATALOG_')){records.push(rec.map(p=>p.join('\n')).join('\n')+'\n');layers.add(layer);}i=j;}
    return {records,layers:[...layers].map(name=>({name,color:6}))};
  }
  function baseLayers(s, catalogLayers=[]) {
    const layers=[{name:'0',color:7},{name:'NOTES',color:1},{name:'LEVEL_DIMS',color:2},{name:'LEVEL_TAGS',color:2},{name:'FACADE_SHELL',color:8,flags:0},{name:'ROOF_SHELL',color:7,flags:0},{name:'CATALOG_BASE',color:6},...catalogLayers];
    s.floors.forEach(f=>{const n='F'+String(f.index).padStart(2,'0')+'_';layers.push(
      {name:n+'SLAB',color:4},{name:n+'PERIM',color:4},{name:n+'PLAN_ZONE',color:3},{name:n+'PLAN_ZONE_TXT',color:3},
      {name:n+'CORE_ZONE',color:6},{name:n+'CORE_ZONE_TXT',color:6},{name:n+'CORRIDOR_ZONE',color:4},{name:n+'CORRIDOR_ZONE_TXT',color:4},
      {name:n+'VOID_ZONE',color:8},{name:n+'VOID_ZONE_TXT',color:8},{name:n+'OPENING_ZONE',color:8},{name:n+'OPENING_ZONE_TXT',color:8},
      {name:n+'GREEN_ZONE',color:3},{name:n+'GREEN_ZONE_TXT',color:3},{name:n+'PAVILION_ZONE',color:5},{name:n+'PAVILION_ZONE_TXT',color:5},
      {name:n+'CIRCULATION_CL',color:4},{name:n+'GRID',color:8},{name:n+'DIM',color:2},{name:n+'DATUM',color:2},{name:n+'SCHEDULE',color:7}
    );});
    return layers;
  }
  function roomLayerName(floorIndex,roomIndex){return 'F'+String(floorIndex).padStart(2,'0')+'_RM'+String(roomIndex+1).padStart(2,'0');}
  function roomSplitSegments(poly,split){
    // The parent-cell split may begin/end inside the building footprint. Intersect the
    // full footprint line, then clip that segment to the split's parent-cell bounds.
    // This keeps recursive treemap partitions continuous in 2D and 3D exports.
    return boundedSplitSegments(poly,split);
  }
  function appendRoomProgramme2D(s,f,ox,entities,ext,pre){
    const p=makeFloorProgram(s,f);if(!p.ready)return {ready:false,rooms:0,walls:0,reason:p.reason};let roomCount=0,wallCount=0;
    for(const cell of p.cells){
      const fragments=Array.isArray(cell.fragments)?cell.fragments:[];if(!fragments.length)continue;roomCount++;
      fragments.forEach(poly=>{entities.push(poly2(poly.map(q=>[q[0]+ox,q[1]]),pre+'ROOM_ZONE',true));poly.forEach(q=>ext.push([q[0]+ox,q[1],0]));});
      const c=cell.centroid||fragments[0][0];entities.push(text3(`${String(cell.name||'ROOM').slice(0,30)} · ${fmt(cell.actualArea,2)}m2`,[c[0]+ox,c[1],0],.18,pre+'ROOM_LABEL'));
    }
    (p.splits||[]).forEach(split=>roomSplitSegments(s.layout.footprintPoints,split).forEach(seg=>{entities.push(line3([seg[0][0]+ox,seg[0][1],.02],[seg[1][0]+ox,seg[1][1],.02],pre+'ROOM_PARTITION'));wallCount++;}));
    return {ready:true,rooms:roomCount,walls:wallCount,areaClosureM2:p.closureError||0,status:p.status};
  }
  function appendRoomProgramme3D(s,f,z,entities,ext,pre){
    const p=makeFloorProgram(s,f);if(!p.ready)return {ready:false,rooms:0,walls:0,reason:p.reason};let roomCount=0,wallCount=0;
    for(const cell of p.cells){
      const fragments=Array.isArray(cell.fragments)?cell.fragments:[];if(!fragments.length)continue;roomCount++;
      fragments.forEach(poly=>{entities.push(poly3(poly.map(q=>[q[0],q[1],z+.035]),pre+'ROOM_ZONE',true));poly.forEach(q=>ext.push([q[0],q[1],z+.035]));});
      const c=cell.centroid||fragments[0][0];entities.push(text3(`${String(cell.name||'ROOM').slice(0,30)} · ${fmt(cell.actualArea,2)}m2`,[c[0],c[1],z+.055],.18,pre+'ROOM_LABEL'));ext.push([c[0],c[1],z+.055]);
    }
    const wallH=Math.max(.5,Math.min(2.7,s.floorHeight*.88)),thick=.10,z0=z+.06,z1=z0+wallH;
    (p.splits||[]).forEach(split=>roomSplitSegments(s.layout.footprintPoints,split).forEach(seg=>{
      const a=seg[0],b=seg[1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.05)return;
      const nx=-dy/len*thick/2,ny=dx/len*thick/2;
      const aL=[a[0]+nx,a[1]+ny,z0],bL=[b[0]+nx,b[1]+ny,z0],bT=[b[0]+nx,b[1]+ny,z1],aT=[a[0]+nx,a[1]+ny,z1];
      const aR=[a[0]-nx,a[1]-ny,z0],bR=[b[0]-nx,b[1]-ny,z0],bRT=[b[0]-nx,b[1]-ny,z1],aRT=[a[0]-nx,a[1]-ny,z1];
      entities.push(face(aL,bL,bT,aT,pre+'ROOM_WALL'),face(bR,aR,aRT,bRT,pre+'ROOM_WALL'),face(aT,bT,bRT,aRT,pre+'ROOM_WALL'),face(aL,aR,bR,bL,pre+'ROOM_WALL'));
      entities.push(line3(aL,aT,pre+'ROOM_PARTITION'),line3(bL,bT,pre+'ROOM_PARTITION'),line3(aR,aRT,pre+'ROOM_PARTITION'),line3(bR,bRT,pre+'ROOM_PARTITION'));
      [[aL,bL,bT,aT],[aR,bR,bRT,aRT]].forEach(facePts=>facePts.forEach(q=>ext.push(q)));wallCount++;
    }));
    return {ready:true,rooms:roomCount,walls:wallCount,areaClosureM2:p.closureError||0,status:p.status,wallHeightM:wallH,wallThicknessM:thick};
  }
  function build3D(s, options={}) {
    const explode=!!options.explode,gap=explode?s.explodeGap:0,includeFacade=options.includeFacade??true;
    const cat=catalogEntityRecords(s),layers=baseLayers(s,cat.layers),entities=[],ext=[],L=s.layout,poly=L.footprintPoints;
    s.floors.forEach(f=>{const pre='F'+String(f.index).padStart(2,'0')+'_';layers.push({name:pre+'ROOM_ZONE',color:4},{name:pre+'ROOM_LABEL',color:2},{name:pre+'ROOM_WALL',color:6},{name:pre+'ROOM_PARTITION',color:3});});
    const holes=s.holes,baseY=L.fMinY-Math.max(1,(L.fMaxY-L.fMinY)*.14),baseX=L.fMinX-Math.max(1,(L.fMaxX-L.fMinX)*.14);
    s.floors.forEach(f=>{
      const p=makeFloorProgram(s,f),i=f.index,pre='F'+String(i).padStart(2,'0')+'_',z=f.elevationM+(explode?i*gap:0),zTop=z+s.floorHeight;
      // The floor plate and all internal plan overlays come from the actual Section 01 layout polygons.
      // Room schedule areas generate explicitly schematic area-balanced partition geometry; approved wall coordinates are not inferred.
      const tris=triangulate(poly);
      if(tris.length)tris.forEach(t=>entities.push(face([t[0][0],t[0][1],z],[t[1][0],t[1][1],z],[t[2][0],t[2][1],z],[t[2][0],t[2][1],z],pre+'SLAB')));
      else entities.push(text3('SLAB SURFACE NOT GENERATED · FOOTPRINT TRIANGULATION FAILED',[L.fMinX,L.fMaxY+.35,z+.08],.18,pre+'DATUM'));
      if(holes.length)entities.push(text3('VOID / ATRIUM / COURT ARE OVERLAY BOUNDARIES ONLY · NOT BOOLEAN-CUT THROUGH THE CONCEPT SLAB',[L.fMinX,L.fMaxY+.08,z+.08],.14,pre+'DATUM'));
      entities.push(poly3(poly.map(q=>[q[0],q[1],z]),pre+'PERIM',true));
      addSourceLayoutGeometry(L,i,z,entities,ext);
      const roomGeom=appendRoomProgramme3D(s,f,z,entities,ext,pre);
      // Room partitions are deterministic area-balanced schematic geometry, not approved wall set-out.
      // Preserve grid for coordination, but identify it as equal-spacing reference geometry, not structural grid.
      s.grid.xAxes.forEach(a=>a.segments.forEach(seg=>entities.push(line3([seg[0][0],seg[0][1],z+.055],[seg[1][0],seg[1][1],z+.055],pre+'GRID'))));
      s.grid.yAxes.forEach(a=>a.segments.forEach(seg=>entities.push(line3([seg[0][0],seg[0][1],z+.055],[seg[1][0],seg[1][1],z+.055],pre+'GRID'))));
      s.grid.xAxes.forEach(a=>{const seg=a.segments[0];if(seg)entities.push(text3(a.id,[a.value,L.fMinY-.55,z+.06],.22,pre+'GRID'));});
      s.grid.yAxes.forEach(a=>{const seg=a.segments[0];if(seg)entities.push(text3(a.id,[L.fMinX-.7,a.value,z+.06],.22,pre+'GRID'));});
      s.grid.baysX.forEach((b,j)=>{const x1=s.grid.xAxes[j].value,x2=s.grid.xAxes[j+1].value,y=baseY;entities.push(line3([x1,y,z+.06],[x2,y,z+.06],pre+'DIM'),line3([x1,y-.14,z+.06],[x1,y+.14,z+.06],pre+'DIM'),line3([x2,y-.14,z+.06],[x2,y+.14,z+.06],pre+'DIM'),text3(`${b.from}-${b.to} ${fmt(b.value)}m REF`,[(x1+x2)/2-.35,y-.28,z+.06],.18,pre+'DIM'));});
      s.grid.baysY.forEach((b,j)=>{const y1=s.grid.yAxes[j].value,y2=s.grid.yAxes[j+1].value,x=baseX;entities.push(line3([x,y1,z+.06],[x,y2,z+.06],pre+'DIM'),line3([x-.14,y1,z+.06],[x+.14,y1,z+.06],pre+'DIM'),line3([x-.14,y2,z+.06],[x+.14,y2,z+.06],pre+'DIM'),text3(`${b.from}-${b.to} ${fmt(b.value)}m REF`,[x-1.35,(y1+y2)/2,z+.06],.18,pre+'DIM'));});
      addFootprintDimensions(poly,z,pre+'DIM',entities,ext);
      addRoomSchedule(s,f,z,entities,ext);
      const displayText=explode?`${f.label} · ACTUAL EL ${fmt(f.elevationM)}m · EXPLODED DISPLAY Z ${fmt(z)}m · ${f.role}`:`${f.label} · ACTUAL EL ${fmt(f.elevationM)}m · ${f.role}`;
      entities.push(text3(displayText,[L.fMinX,L.fMaxY+1.05,z+.08],.24,pre+'DATUM'));
      entities.push(text3(`FOOTPRINT BOUNDS ${fmt(L.fMaxX-L.fMinX,3)} × ${fmt(L.fMaxY-L.fMinY,3)}m · F2F ${fmt(s.floorHeight,3)}m`,[L.fMinX,L.fMaxY+.62,z+.08],.16,pre+'DATUM'));
      entities.push(text3(`ROOM PROGRAMME ${roomGeom.ready?'SCHEMATIC GEOMETRY INCLUDED':'HOLD'} · ${roomGeom.rooms} ZONES · ${roomGeom.walls} PARTITIONS`,[L.fMinX,L.fMaxY+.25,z+.08],.15,pre+'DATUM'));
      // Storey height is measured from this level datum to the next datum; explode offset is graphical only.
      const dx=L.fMaxX+Math.max(1.8,(L.fMaxX-L.fMinX)*.16),dy=L.fMinY;
      entities.push(line3([L.fMaxX,dy,z],[dx,dy,z],pre+'DIM'),line3([L.fMaxX,dy,zTop],[dx,dy,zTop],pre+'DIM'),line3([dx,dy,z],[dx,dy,zTop],pre+'DIM'),text3(`F2F ${fmt(s.floorHeight,3)}m`,[dx+.25,dy,(z+zTop)/2],.19,pre+'DIM'));
      ext.push(...poly.map(q=>[q[0],q[1],z]),[dx+3,dy,zTop]);
    });
    const totalActual=s.floors.length*s.floorHeight,viewZ=s.floors.length?s.floors[s.floors.length-1].elevationM+(explode?(s.floors.length-1)*gap:0)+s.floorHeight/2:0;
    entities.push(text3('TERRAVEX v140 · MAIN AUTODESK MODEL · 3D FACE SHELL + ROOF CAP · METRIC',[L.fMinX,L.fMaxY+3,viewZ],.34,'NOTES'));
    entities.push(text3(`FLOORS ${s.floors.length} · ACTUAL TOTAL HEIGHT ${fmt(totalActual,3)}m · ${explode?'EXPLODED DISPLAY FOR LEVEL INSPECTION':'ASSEMBLED AT TRUE Z LEVELS'}`,[L.fMinX,L.fMaxY+2.3,viewZ],.22,'NOTES'));
    entities.push(text3('INTERIOR ZONES / CORE / CORRIDOR / VOID OVERLAYS ARE FROM SECTION 01 CONCEPT LAYOUT POLYGONS',[L.fMinX,L.fMaxY+1.6,viewZ],.19,'NOTES'));
    entities.push(text3('INTERIOR ROOM ZONES / PARTITIONS ARE AREA-BALANCED SCHEMATIC SETOUT · VERIFY ARCHITECTURAL COORDINATES',[L.fMinX,L.fMaxY+.9,viewZ],.19,'NOTES'));
    entities.push(text3('NO DOOR / WINDOW OPENINGS ARE GENERATED WITHOUT EXPLICIT COORDINATE INPUTS',[L.fMinX,L.fMaxY+.3,viewZ],.17,'NOTES'));
    entities.push(text3('REFERENCE GRID = EQUAL-SPACING FROM FOOTPRINT EXTENTS · NOT VERIFIED COLUMN CENTRE-LINES',[L.fMinX,L.fMaxY+.2,viewZ],.19,'NOTES'));
    entities.push(text3('UNITS METRES · INPUT-DERIVED COORDINATES · NOT SURVEY CONTROL / NOT FOR CONSTRUCTION',[L.fMinX,L.fMaxY-.5,viewZ],.19,'NOTES'));
    if(includeFacade){
      for(let i=0;i<s.floors.length;i++){
        const z0=s.floors[i].elevationM+(explode?i*gap:0),z1=z0+s.floorHeight;
        for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length];entities.push(face([a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1],'FACADE_SHELL'));}
      }
    }
    if(includeFacade&&s.floors.length){
      const last=s.floors[s.floors.length-1],roofZ=last.elevationM+(explode?(last.index||0)*gap:0)+s.floorHeight;
      const roofTriangles=triangulate(poly);
      roofTriangles.forEach(t=>entities.push(face([t[0][0],t[0][1],roofZ],[t[1][0],t[1][1],roofZ],[t[2][0],t[2][1],roofZ],[t[2][0],t[2][1],roofZ],'ROOF_SHELL')));
      poly.forEach(q=>ext.push([q[0],q[1],roofZ]));
    }
    entities.push(...cat.records);
    const extTop=Math.max(...ext.map(p=>p[2]||0));ext.push([L.fMinX,L.fMaxY+4,extTop+1],[L.fMaxX+Math.max(8,(L.fMaxX-L.fMinX)*.55),L.fMinY-3,extTop+1]);
    const view={extents:ext,height:Math.max(L.fMaxX-L.fMinX,L.fMaxY-L.fMinY,extTop+2)*1.8,direction:[1,-1,1.1]};
    const content=dxfHeader(ext,view)+dxfTables(layers,view)+'0\nSECTION\n2\nENTITIES\n'+entities.join('')+'0\nENDSEC\n0\nEOF\n';
    return {content,floors:s.floors.length,roomProgramFresh:s.scheduleFresh,facadeIncluded:includeFacade,explode,roomGeometryType:'SCHEMATIC_AREA_BALANCED_ROOM_PARTITIONS',catalogEntities:cat.records.length,notes:['Main output contains every floor at actual level elevation plus a graphic explode offset; each level is individually layered.','Room zones and partition walls are generated from current per-floor room names and area schedules using deterministic area-balanced treemap cuts; identical clipped partition segments are shared by preview and both DXF exporters.','Room geometry is schematic area-based coordination geometry, not architect-approved room coordinates or construction wall set-out.','Door and window openings are not generated unless their explicit spatial coordinates are available.','Perimeter side lengths are computed from actual current footprint vertices; reference grid spacing remains explicitly marked REF.','An assembled alternative keeps storeys at their actual Z elevations.','Court / atrium / internal void outlines are overlays only and are NOT boolean-cut through the concept slab or shell.','3D slab, façade and roof faces are schematic massing surfaces; confirm openings and actual slab boundaries from approved architectural geometry.','No member sizes, reinforcement or structural FEM results are fabricated.']};
  }
  function build2DAll(s) {
    const L=s.layout,poly=L.footprintPoints,width=L.fMaxX-L.fMinX,height=L.fMaxY-L.fMinY,spacing=Math.max(12,width*.65),ext=[],entities=[],layers=[{name:'NOTES',color:1},{name:'SHEET_TITLE',color:2},{name:'ROOF_DATUM',color:8}];
    s.floors.forEach(f=>{const p='F'+String(f.index).padStart(2,'0')+'_';layers.push({name:p+'OUTLINE',color:4},{name:p+'PLAN_ZONE',color:3},{name:p+'PLAN_ZONE_TXT',color:3},{name:p+'CORE_ZONE',color:6},{name:p+'CORE_ZONE_TXT',color:6},{name:p+'CORRIDOR_ZONE',color:4},{name:p+'CORRIDOR_ZONE_TXT',color:4},{name:p+'VOID_ZONE',color:8},{name:p+'VOID_ZONE_TXT',color:8},{name:p+'OPENING_ZONE',color:8},{name:p+'OPENING_ZONE_TXT',color:8},{name:p+'GREEN_ZONE',color:3},{name:p+'GREEN_ZONE_TXT',color:3},{name:p+'PAVILION_ZONE',color:5},{name:p+'PAVILION_ZONE_TXT',color:5},{name:p+'CIRCULATION_CL',color:4},{name:p+'GRID',color:8},{name:p+'DIM',color:2},{name:p+'LEVEL',color:2},{name:p+'SCHEDULE',color:7},{name:p+'ROOM_ZONE',color:4},{name:p+'ROOM_LABEL',color:2},{name:p+'ROOM_PARTITION',color:3});});
    s.floors.forEach((f,idx)=>{
      const pre='F'+String(f.index).padStart(2,'0')+'_',ox=idx*(width+spacing),tr=q=>[q[0]+ox,q[1],0];
      entities.push(poly2(poly.map(tr),pre+'OUTLINE',true));
      const c=layoutCollections(L),draw=(items,layer)=>items.forEach((item,i)=>{const pts=item.points.map(tr);entities.push(poly2(pts,pre+layer,true));const center=Array.isArray(item.centroid)?item.centroid:[(Math.min(...item.points.map(q=>q[0]))+Math.max(...item.points.map(q=>q[0])))/2,(Math.min(...item.points.map(q=>q[1]))+Math.max(...item.points.map(q=>q[1])))/2];entities.push(text3(item.label||`${layer} ${i+1}`,[center[0]+ox,center[1],0],.18,pre+layer+'_TXT'));});
      draw(c.zones,'PLAN_ZONE');draw(c.cores,'CORE_ZONE');draw(c.corridors,'CORRIDOR_ZONE');draw(c.voids,'VOID_ZONE');draw(c.openings,'OPENING_ZONE');draw(c.greens,'GREEN_ZONE');draw(c.pavilions,'PAVILION_ZONE');
      c.centerlines.forEach(seg=>entities.push(line3(tr(seg[0]),tr(seg[1]),pre+'CIRCULATION_CL')));
      s.grid.xAxes.forEach(a=>a.segments.forEach(seg=>entities.push(line3(tr(seg[0]),tr(seg[1]),pre+'GRID'))));
      s.grid.yAxes.forEach(a=>a.segments.forEach(seg=>entities.push(line3(tr(seg[0]),tr(seg[1]),pre+'GRID'))));
      s.grid.xAxes.forEach(a=>{const seg=a.segments[0];if(seg)entities.push(text3(a.id,[a.value+ox,L.fMinY-.55,0],.22,pre+'GRID'));});
      s.grid.yAxes.forEach(a=>{const seg=a.segments[0];if(seg)entities.push(text3(a.id,[L.fMinX+ox-.7,a.value,0],.22,pre+'GRID'));});
      const dimY=L.fMinY-.95,dimX=L.fMinX+ox-1.05;
      s.grid.baysX.forEach((b,j)=>{const x1=s.grid.xAxes[j].value+ox,x2=s.grid.xAxes[j+1].value+ox;entities.push(line3([x1,dimY,0],[x2,dimY,0],pre+'DIM'),line3([x1,dimY-.12,0],[x1,dimY+.12,0],pre+'DIM'),line3([x2,dimY-.12,0],[x2,dimY+.12,0],pre+'DIM'),text3(`${b.from}-${b.to} ${fmt(b.value)}m REF`,[(x1+x2)/2-.35,dimY-.26,0],.18,pre+'DIM'));});
      s.grid.baysY.forEach((b,j)=>{const y1=s.grid.yAxes[j].value,y2=s.grid.yAxes[j+1].value;entities.push(line3([dimX,y1,0],[dimX,y2,0],pre+'DIM'),text3(`${b.from}-${b.to} ${fmt(b.value)}m REF`,[dimX-1.3,(y1+y2)/2,0],.18,pre+'DIM'));});
      // Exact edge lengths of the active Section 01 footprint, not inferred regular grid spacings.
      addFootprintDimensions(poly.map(tr),0,pre+'DIM',entities,ext,Math.max(.6,Math.min(1.4,Math.max(width,height)*.035)));
      const roomGeom=appendRoomProgramme2D(s,f,ox,entities,ext,pre);
      entities.push(text3(`${f.label} · ${f.role} · ELEVATION ${fmt(f.elevationM)}m · ${f.roomModel}`,[L.fMinX+ox,L.fMaxY+1.65,0],.32,pre+'LEVEL'));
      entities.push(text3(`FLOOR-TO-FLOOR ${fmt(s.floorHeight)}m · SECTION 01 LAYOUT GEOMETRY` ,[L.fMinX+ox,L.fMaxY+1.1,0],.2,pre+'LEVEL'));
      entities.push(text3(`ROOM GEOMETRY ${roomGeom.ready?'SCHEMATIC INCLUDED':'HOLD'} · ${roomGeom.rooms} ZONES · ${roomGeom.walls} PARTITIONS` ,[L.fMinX+ox,L.fMaxY+.62,0],.18,pre+'LEVEL'));
      (f.rooms||[]).slice(0,16).forEach((r,j)=>entities.push(text3(`${j+1}. ${String(r.name).slice(0,32)} · ${fmt(r.areaM2,2)}m2`,[L.fMaxX+ox+2,L.fMaxY-j*.38,0],.16,pre+'SCHEDULE')));
      if(!f.rooms.length)entities.push(text3('ROOM PROGRAM NOT AVAILABLE',[L.fMaxX+ox+2,L.fMaxY,0],.16,pre+'SCHEDULE'));
      entities.push(text3(`FOOTPRINT BOUNDS ${fmt(width,3)} × ${fmt(height,3)}m · REFERENCE GRID ONLY / NOT COLUMN SETOUT`,[L.fMinX+ox,L.fMinY-2.35,0],.18,pre+'LEVEL'));
      poly.forEach(q=>ext.push([q[0]+ox,q[1],0]));
    });
    const maxX=L.fMinX+(s.floors.length-1)*(width+spacing)+width;
    entities.push(text3('TERRAVEX v111.2 · ALL FLOOR PLANS · SECTION 01 LAYOUT GEOMETRY · UNITS METRES',[L.fMinX,L.fMaxY+4,0],.4,'NOTES'));
    entities.push(text3('ROOM ZONES / PARTITION LINES ARE AREA-BALANCED SCHEMATIC GEOMETRY · VERIFY ARCHITECTURAL SETOUT',[L.fMinX,L.fMaxY+3.2,0],.22,'NOTES'));
    entities.push(text3('NO DOOR / WINDOW OPENINGS ARE GENERATED WITHOUT EXPLICIT COORDINATE INPUTS',[L.fMinX,L.fMaxY+2.5,0],.20,'NOTES'));
    entities.push(text3('PERIMETER DIMENSIONS ARE COMPUTED FROM CURRENT FOOTPRINT VERTICES · REFERENCE GRID DIMENSIONS ARE MARKED REF',[L.fMinX,L.fMaxY+2.4,0],.22,'NOTES'));
    entities.push(text3('DESIGN DEVELOPMENT ONLY · NOT FOR CONSTRUCTION / SETOUT / PERMIT',[L.fMinX,L.fMaxY+1.6,0],.22,'NOTES'));
    ext.push([L.fMinX,L.fMaxY+5,0],[maxX,L.fMinY-3,0]);
    const view={extents:ext,height:Math.max(width,height)*1.3,direction:[0,0,1]};return {content:dxfHeader(ext,view)+dxfTables(layers,view)+'0\nSECTION\n2\nENTITIES\n'+entities.join('')+'0\nENDSEC\n0\nEOF\n',floors:s.floors.length,roomProgramFresh:s.scheduleFresh};
  }
  function export3D() {let s;try{s=getSnapshot();const out=build3D(s,{explode:true,includeFacade:true});if(!validateDxfContent(out.content,'3d'))throw new Error('Main 3D DXF did not contain a valid R12 header / metric units / 3DFACE shell.');if(!download('TERRAVEX-MAIN-AUTODESK-ALL-FLOORS-EXPLODED-v140-R12.dxf',out.content))return false;status(`MAIN AUTODESK MODEL EXPORTED · ${out.floors} floors · ${out.catalogEntities} catalogue entities · visible 3D faces + roof cap · voids are overlays only`,'ready');return true;}catch(e){try{s=s||getSnapshot();const fallback=legacy.buildDxf?.(s.model);if(validateDxfContent(fallback,'3d')&&download('TERRAVEX-LEGACY-3D-MASSING-FALLBACK-v140-R12.dxf',fallback)){status('ROOM-AWARE 3D EXPORT UNAVAILABLE · validated legacy 3D fallback downloaded · '+e.message,'warn');return true;}}catch(_){}status('MAIN 3D EXPORT BLOCKED · '+e.message,'error');return false;}}
  function exportAssembled3D() {let s;try{s=getSnapshot();const out=build3D(s,{explode:false,includeFacade:true});if(!validateDxfContent(out.content,'3d'))throw new Error('Assembled 3D DXF failed R12 / metric / 3DFACE validation.');if(!download('TERRAVEX-ASSEMBLED-BUILDING-TRUE-STOREY-ELEVATIONS-v140-R12.dxf',out.content))return false;status(`ASSEMBLED 3D DXF EXPORTED · ${out.floors} floors at actual Z elevations · visible 3D faces + roof cap`,'ready');return true;}catch(e){try{s=s||getSnapshot();const fallback=legacy.buildDxf?.(s.model);if(validateDxfContent(fallback,'3d')&&download('TERRAVEX-ASSEMBLED-LEGACY-3D-FALLBACK-v140-R12.dxf',fallback)){status('ASSEMBLED ROOM-AWARE EXPORT UNAVAILABLE · validated legacy 3D fallback downloaded · '+e.message,'warn');return true;}}catch(_){}status('ASSEMBLED 3D EXPORT BLOCKED · '+e.message,'error');return false;}}
  function exportExploded() { try {const s=getSnapshot(),out=build3D(s,{explode:true});if(!download(`TERRAVEX-EXPLODED-FLOOR-BY-FLOOR-COORDINATION-v111-2-R12.dxf`,out.content))return false;status(`EXPLODED 3D DXF EXPORTED · ${out.floors} floors · graphic Z offset ${fmt(s.explodeGap)}m`,'ready');return true;} catch(e){status('EXPLODED EXPORT BLOCKED · '+e.message,'error');return false;} }
  function export2D() {let s;try{s=getSnapshot();const out=build2DAll(s);if(!validateDxfContent(out.content,'2d'))throw new Error('2D floor-plan DXF failed R12 / metric / entity validation.');if(!download('TERRAVEX-ALL-FLOOR-PLANS-SECTION01-GEOMETRY-v140-R12.dxf',out.content))return false;status(`ALL FLOOR PLANS EXPORTED · ${out.floors} independent level plans · metric DXF validated`,'ready');return true;}catch(e){try{s=s||getSnapshot();const fallback=legacy.buildPlanDxf?.(s.model);if(validateDxfContent(fallback,'2d')&&download('TERRAVEX-LEGACY-2D-FLOOR-PLAN-FALLBACK-v140-R12.dxf',fallback)){status('ROOM-AWARE 2D EXPORT UNAVAILABLE · validated legacy 2D fallback downloaded · '+e.message,'warn');return true;}}catch(_){}status('FLOOR PLAN EXPORT BLOCKED · '+e.message,'error');return false;}}
  function status(message,state='info'){const el=$('tvxFCStatus');if(el){el.textContent=message;el.dataset.state=state;}}
  function previewSvg(s) {
    const L=s.layout,f=s.floors[s.selectedFloor],W=1100,H=700,pad=100,bw=L.fMaxX-L.fMinX,bh=L.fMaxY-L.fMinY,scale=Math.min((W-2*pad)/Math.max(.1,bw),(H-2*pad)/Math.max(.1,bh)),ox=pad+(W-2*pad-bw*scale)/2,oy=H-pad-(H-2*pad-bh*scale)/2,proj=q=>[ox+(q[0]-L.fMinX)*scale,oy-(q[1]-L.fMinY)*scale],path=pts=>pts.map((q,i)=>(i?'L':'M')+fmt(proj(q)[0],1)+','+fmt(proj(q)[1],1)).join(' ')+' Z',c=layoutCollections(L),parts=[];
    const polyShape=(items,stroke,fill,dash='')=>items.forEach(item=>{parts.push(`<path d="${path(item.points)}" fill="${fill}" fill-opacity=".12" stroke="${stroke}" stroke-width="2" ${dash?`stroke-dasharray="${dash}"`:''}/>`);const q=proj(item.centroid||centroid(item.points));parts.push(`<text x="${fmt(q[0],1)}" y="${fmt(q[1],1)}" text-anchor="middle" font-size="10" fill="#f1f8fa">${esc(item.label||'ZONE')}</text>`);});
    const footprint=`<path d="${path(L.footprintPoints)}" fill="#0f3444" stroke="#65d4e5" stroke-width="3"/>`;
    polyShape(c.zones,'#68cfe0','#3b9eb4');polyShape(c.cores,'#d4a7f2','#9d71be');polyShape(c.corridors,'#dfb36f','#c58b43');polyShape(c.voids,'#91a7bb','#516779','7 4');polyShape(c.openings,'#91a7bb','#516779','7 4');polyShape(c.greens,'#85d29c','#428c59');polyShape(c.pavilions,'#e5a66d','#b66d3b');
    const roomProgram=makeFloorProgram(s,f);if(roomProgram.ready)roomProgram.cells.forEach(cell=>{(cell.fragments||[]).forEach(fragment=>parts.push(`<path d="${path(fragment)}" fill="#4bb6c9" fill-opacity=".16" stroke="#8ae4ee" stroke-width="1.6"/>`));const q=proj(cell.centroid||[0,0]);parts.push(`<text x="${fmt(q[0],1)}" y="${fmt(q[1],1)}" text-anchor="middle" font-size="9" fill="#f9e5b8">${esc(cell.name)} · ${fmt(cell.actualArea,1)}m²</text>`);});
    const grids=[];s.grid.xAxes.forEach(a=>a.segments.forEach(seg=>grids.push(`<line x1="${proj(seg[0])[0]}" y1="${proj(seg[0])[1]}" x2="${proj(seg[1])[0]}" y2="${proj(seg[1])[1]}" stroke="#87a6b6" stroke-dasharray="6 5"/>`)));s.grid.yAxes.forEach(a=>a.segments.forEach(seg=>grids.push(`<line x1="${proj(seg[0])[0]}" y1="${proj(seg[0])[1]}" x2="${proj(seg[1])[0]}" y2="${proj(seg[1])[1]}" stroke="#87a6b6" stroke-dasharray="6 5"/>`)));
    const schedule=(f.rooms||[]).slice(0,12).map((r,i)=>`<text x="${W-230}" y="${120+i*24}" fill="#dcebf0" font-size="12">${i+1}. ${esc(r.name).slice(0,23)} · ${fmt(r.areaM2,1)}m²</text>`).join('');
    const edgeDims=L.footprintPoints.map((a,i)=>{const b=L.footprintPoints[(i+1)%L.footprintPoints.length],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],q=proj(m),len=Math.hypot(b[0]-a[0],b[1]-a[1]);return `<text x="${q[0]}" y="${q[1]-7}" fill="#f5d29d" font-size="10" text-anchor="middle">P${String(i+1).padStart(2,'0')}-${String((i+1)%L.footprintPoints.length+1).padStart(2,'0')} ${fmt(len,2)}m</text>`;}).join('');
    return `<svg class="tvx-fc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.label)} open floor plan using Section 01 source layout geometry"><rect width="100%" height="100%" fill="#071722"/><text x="28" y="34" fill="#e6f4f8" font-size="18" font-weight="700">${esc(f.label)} · ${esc(f.role)} · EL ${fmt(f.elevationM)}m</text><text x="28" y="55" fill="#91b8c6" font-size="11">SECTION 01 LAYOUT GEOMETRY · GLASS OFF · SOURCE-BASED PERIMETER DIMENSIONS</text>${grids.join('')}${footprint}${parts.join('')}${edgeDims}<text x="${W-230}" y="82" fill="#8fd4e1" font-size="12" font-weight="700">ROOM SCHEDULE · AREA ONLY</text>${schedule}<text x="28" y="670" fill="#e8bb7e" font-size="11">ROOM AREAS ARE NOT SPATIAL SETOUT · GRID AXES ARE REFERENCES · CHECK APPROVED ARCHITECTURAL / STRUCTURAL MODEL</text></svg>`;
  }
  function measurementHtml(s) {
    const audit=floorAudit(s),rows=audit.levels.map(x=>`<tr><td>${esc(x.floor)}</td><td>${esc(x.role)}</td><td>${x.elevationM.toFixed(3)} m</td><td>${x.roomCount}</td><td>${x.programmeAreasM2.toFixed(2)} m2</td><td>${esc(x.programmeGeometry)}</td></tr>`).join('');
    const grid=[...s.grid.baysX,...s.grid.baysY].map(x=>`<tr><td>${x.from}-${x.to}</td><td>${x.axis}</td><td>${fmt(x.value,3)} m</td><td>Equal-spaced footprint reference grid</td></tr>`).join('');
    return `<div class="tvx-fc-measure-wrap"><h4>FLOOR-BY-FLOOR PROGRAMME / LEVEL SCHEDULE</h4><table class="tvx-fc-table"><thead><tr><th>Floor</th><th>Role</th><th>Elevation</th><th>Rooms</th><th>Programme area</th><th>Geometry status</th></tr></thead><tbody>${rows}</tbody></table><h4>REFERENCE GRID / BAY DIMENSIONS</h4><table class="tvx-fc-table"><thead><tr><th>Axis / Bay</th><th>Direction</th><th>Spacing</th><th>Basis</th></tr></thead><tbody>${grid}</tbody></table><p class="tvx-fc-source">${esc(audit.overallStatus)} · ${s.scheduleFresh?'Current Mansion Studio room programme loaded.':'Floor-specific room programme is stale or unavailable; only level plates will be exported.'}</p></div>`;
  }
  function renderPanel() {
    const s=getSnapshot(),host=$('tvxFCPreview'),select=$('tvxFCFloor'); if(!host)return s;
    if(select&&select.options.length!==s.floors.length){const prev=s.selectedFloor;select.innerHTML=s.floors.map(f=>`<option value="${f.index}">${esc(f.label)} · EL ${fmt(f.elevationM)}m</option>`).join('');select.value=String(Math.min(prev,s.floors.length-1));s.selectedFloor=Number(select.value);}
    host.innerHTML=previewSvg(s);
    const measurements=$('tvxFCMeasurements');if(measurements)measurements.innerHTML=measurementHtml(s);
    const context=$('tvxFCFloorContext');if(context){const f=s.floors[s.selectedFloor];context.textContent=`${f.label} · ${f.role} · ${f.roomModel} · EL ${fmt(f.elevationM)}m`;}
    const note=$('tvxFCSourceBasis');if(note){const activeRoomProgram=makeFloorProgram(s,s.floors[s.selectedFloor]);note.textContent=`FLOOR PROGRAMME: ${s.scheduleFresh?'CURRENT MANSION STUDIO SCHEDULE':'NOT CURRENT / NOT AVAILABLE'} · ROOM ZONES: ${activeRoomProgram.ready?'AREA-BALANCED SCHEMATIC PARTITIONS':'HOLD / NOT GENERATED'} · DOOR/WINDOW SETOUT REQUIRES EXPLICIT COORDINATES · GRID IS REFERENCE ONLY.`;}
    status(`v111.2 READY · ${s.floors.length} individual floor levels · ${s.floors.filter(f=>f.rooms.length).length} floor programmes · glass shell OFF by default`,'ready');
    return s;
  }
  function injectPanelControls() {
    const panel=$('tvxBuildingFloorCoordinationV110');if(!panel)return;
    const old=panel.querySelector('.tvx-fc-actions');if(old){const rel=panel.querySelector('.tvx-fc-release');if(rel)rel.textContent=RELEASE;const head=panel.querySelector('.tvx-fc-head p');if(head)head.textContent='Each level is exported at its real Z elevation with current room zones, area-balanced schematic partition walls, functional zones, core, corridors and voids. Verify architect-approved coordinates before construction; glass/facade shell is omitted by default.';}
    let block=panel.querySelector('#tvxFCMainExportV111');if(!block){block=document.createElement('div');block.id='tvxFCMainExportV111';block.className='tvx-fc-v111-actions';block.innerHTML=`<div><b>MAIN AUTODESK MODEL · v111.2</b><span>Default export is an isometric exploded model so every floor can be inspected separately. An assembled alternative preserves actual storey Z elevations.</span></div><div class="tvx-fc-v111-buttons"><button type="button" class="btn primary" data-tvx-v111="main3d">Main Autodesk model · exploded all floors</button><button type="button" class="btn" data-tvx-v111="assembled">Assembled 3D · true storey Z</button><button type="button" class="btn" data-tvx-v111="all2d">All floor plans · 2D pack</button></div>`;old?.insertAdjacentElement('afterend',block);}
    const list=panel.querySelector('.tvx-fc-engineering-note ul');if(list&&!list.querySelector('[data-v111-note]')){const li=document.createElement('li');li.dataset.v111Note='1';li.textContent='v129 exports room zones, labels and area-balanced schematic partition walls derived from the current per-floor room schedule. These are coordination geometry, not approved architectural wall set-out; door/window openings require explicit coordinates. Reference axes are not structural column set-out.';list.appendChild(li);}
  }
  function injectOutputPack() {
    const out=$('tvxPdfCatalogOutputs');if(!out||out.hidden)return;
    const head=out.querySelector('.tvx-cat-output-head');if(!head)return;
    let box=out.querySelector('#tvxMainFloorAutodeskPackV111');if(box)return;
    box=document.createElement('section');box.id='tvxMainFloorAutodeskPackV111';box.className='tvx-fc-pack-actions';
    box.innerHTML=`<div><small>ADDED v111.2 · MAIN BUILDING AUTODESK PACKAGE</small><h5>ALL FLOORS · OPEN INTERIOR · TRUE STOREY ELEVATIONS</h5><p>Generate a master exploded 3D DXF with each floor on its own level layer, current per-floor room zones, schematic interior partition walls, room labels, functional zones/core/corridors/voids and exact footprint-edge dimensions, with no glass shell; also export the assembled true-Z model or all 2D floor plans.</p></div><div class="tvx-fc-v111-buttons"><button type="button" class="btn primary" data-tvx-v111="main3d">Main Autodesk model · exploded 3D</button><button type="button" class="btn" data-tvx-v111="assembled">Assembled 3D · true elevations</button><button type="button" class="btn" data-tvx-v111="all2d">All floor plans · 2D DXF pack</button><button type="button" class="btn" data-tvx-v111="audit">Floor geometry audit · JSON</button></div>`;
    const target=out.querySelector('.tvx-cat-output-warning')||head;target.insertAdjacentElement('afterend',box);
  }
  function bindUI() {
    if(uiBound)return;uiBound=true;
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-tvx-v111]');if(!b)return;
      const k=b.dataset.tvxV111; if(k==='main3d')export3D();else if(k==='assembled')exportAssembled3D();else if(k==='all2d')export2D();else if(k==='exploded')exportExploded();else if(k==='audit'){try{const a=floorAudit(getSnapshot());const blob=new Blob([JSON.stringify(a,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='TERRAVEX-FLOOR-GEOMETRY-AUDIT-v111-2.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(err){status('AUDIT EXPORT BLOCKED · '+err.message,'error');}}
    });
    // Redirect legacy v110 actions to the improved floor-aware builders.
    document.addEventListener('click',e=>{
      const b=e.target.closest('#tvxFCExportSelected,#tvxFCExportAll,#tvxFCExport3D');if(!b)return;
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
      if(b.id==='tvxFCExportSelected')exportSelected2D();else if(b.id==='tvxFCExportAll')export2D();else export3D();
    },true);
    ['tvxFCFloor','tvxFCGridX','tvxFCGridY','tvxFCExplodeGap','tvxFCIncludeFacade'].forEach(id=>$(id)?.addEventListener('change',()=>{try{renderPanel();}catch(e){status('PREVIEW BLOCKED · '+e.message,'warn');}}));
    window.addEventListener('terravex:design-catalog-selected',()=>setTimeout(()=>{try{renderPanel();}catch(_){}injectOutputPack();},180));
    window.addEventListener('resize',()=>{try{renderPanel();}catch(_){}});
    const out=$('tvxPdfCatalogOutputs');if(out&&typeof MutationObserver!=='undefined'){observer=new MutationObserver(()=>injectOutputPack());observer.observe(out,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});injectOutputPack();}
  }
  function exportSelected2D(){try{const s=getSnapshot(),one={...s,floors:[s.floors[s.selectedFloor]]};const out=build2DAll(one);if(!download(`TERRAVEX-${safeFile(s.model.projectTitle)}-${safeFile(s.floors[s.selectedFloor].label)}-FLOOR-PLAN-v111-2-R12.dxf`,out.content))return false;status('SELECTED FLOOR PLAN EXPORTED · CURRENT ROOM PROGRAMME / METRES','ready');return true;}catch(e){status('SELECTED FLOOR EXPORT BLOCKED · '+e.message,'error');return false;}}
  function onReady() {
    try {
      injectPanelControls();bindUI();
      const panel=$('tvxBuildingFloorCoordinationV110');if(panel){const old=panel.querySelector('.tvx-fc-status');if(old)old.dataset.release=RELEASE;}
      renderPanel();injectOutputPack();
    } catch(e) { console.warn('TERRAVEX v111 integration is waiting for the current building model:',e); }
  }
  function programmaticallyExport3D(){const s=getSnapshot();return build3D(s,{explode:true,includeFacade:true});}
  function programmaticallyExport2D(){const s=getSnapshot();return build2DAll(s);}
  // Existing main-design / dock exports now route to the floor-aware files.
  engine.exportCatalogMassingDXF = function(){return export3D();};
  engine.exportCatalogPlanDXF = function(){return export2D();};
  engine.buildMainBuildingAllFloorsDXF = programmaticallyExport3D;
  engine.buildAllFloorPlansDXF = programmaticallyExport2D;
  function getRoomGeometryBundle(){const s=getSnapshot();return {release:'v111-room-bundle-v129',modelReference:s.model,sourceCreatedAt:String(s.model?.createdAt||''),footprintPoints:s.layout.footprintPoints.map(p=>p.slice()),floorHeightM:s.floorHeight,scheduleFresh:s.scheduleFresh,floors:s.floors.map(f=>({index:f.index,label:f.label,role:f.role,rooms:f.rooms.map(r=>({...r})),program:makeFloorProgram(s,f)}))};}
  const publicApi={release:RELEASE,getSnapshot,floorAudit:()=>floorAudit(getSnapshot()),makeFloorProgram:(i)=>{const s=getSnapshot();return makeFloorProgram(s,s.floors[i]);},getRoomGeometryBundle,buildMainBuildingDXF:programmaticallyExport3D,buildAssembledBuildingDXF:()=>{const s=getSnapshot();return build3D(s,{explode:false,includeFacade:true});},buildAllFloorPlansDXF:programmaticallyExport2D,exportMainBuildingDXF:export3D,exportAssembledBuildingDXF:exportAssembled3D,exportAllFloorPlansDXF:export2D,exportExplodedFloorDXF:exportExploded,legacyExports:legacy,status:()=>({release:RELEASE,loaded:true,panelMounted:!!$('tvxBuildingFloorCoordinationV110'),outputPackMounted:!!$('tvxMainFloorAutodeskPackV111')})};
  window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111=publicApi;
  window.TERRAVEX_BUILDING_FLOOR_COORDINATION_V110_V111=publicApi;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',onReady,{once:true});else onReady();
})();
