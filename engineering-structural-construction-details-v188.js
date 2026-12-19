/* TERRAVEX v188.0.0 — Source-gated structural construction CAD details.
 * Additive output module. Requires the existing v171 AC1015 DXF writer.
 * It does not design members or invent reinforcement, piles, bolts, anchors or code checks.
 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.TERRAVEX_STRUCTURAL_CONSTRUCTION_DETAILS_V188=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(root){
  'use strict';
  const VERSION='188.0.0',FOLDER='16-STRUCTURAL-CONSTRUCTION-DETAILS-v188/';
  const finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const num=(v,d=0)=>finite(v)?Number(v):d;
  const arr=v=>Array.isArray(v)?v:[];
  const clean=v=>String(v??'').replace(/[\r\n\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,180);
  const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const csv=rows=>'\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
  const mm=v=>num(v)*1000;
  const point2=p=>Array.isArray(p)&&p.length>=2&&finite(p[0])&&finite(p[1]);
  const goodPoly=p=>Array.isArray(p)&&p.length>=3&&p.every(point2);
  const dist=(a,b)=>Math.hypot(num(b?.[0])-num(a?.[0]),num(b?.[1])-num(a?.[1]));
  const bounds=p=>({minX:Math.min(...p.map(q=>num(q[0]))),maxX:Math.max(...p.map(q=>num(q[0]))),minY:Math.min(...p.map(q=>num(q[1]))),maxY:Math.max(...p.map(q=>num(q[1])))});
  const csvArtifact=(name,rows,source,validation='SOURCE_DERIVED_REGISTER')=>({name,content:csv(rows),type:'text/csv;charset=utf-8',source,validation});
  const jsonArtifact=(name,obj,source,validation='SOURCE_PROVENANCE')=>({name,content:JSON.stringify(obj,null,2)+'\n',type:'application/json;charset=utf-8',source,validation});
  function writer(title,project,revision){
    const api=root?.TERRAVEX_ENGINEERING_CAD_MASTER_V171;
    if(!api?.Dxf2000)throw new Error('Existing v171 AC1015 DXF writer is not available.');
    return new api.Dxf2000(title,project,VERSION+' / MODEL '+revision);
  }
  function header(d,title,project,revision,status){
    const y=Math.max(11000,(Number.isFinite(d.ext.maxY)?d.ext.maxY:0)+2600);
    d.text(0,y,480,'TERRAVEX / '+title,'TITLE');
    d.text(0,y-650,250,'PROJECT: '+clean(project)+' | MODEL REV: '+clean(revision)+' | DETAIL ENGINE v188','TITLE');
    d.text(0,y-1120,210,'ISSUE STATUS: '+status,'HOLD');
    d.text(0,y-1510,170,'UNITS: MILLIMETRES | SOURCE COORDINATES: LOCAL PROJECT XY / Z','NOTE');
  }
  function holdNote(d,x,y,lines){
    d.text(x,y,230,'INPUT HOLD / NOT PROVIDED','HOLD');
    let yy=y-430;
    for(const line of lines||[]){d.text(x,yy,165,'- '+clean(line),'HOLD');yy-=340;}
  }
  function addRect(d,cx,cy,w,h,layer='S-FOUNDATION'){
    if(!(w>0&&h>0))return;
    d.poly([[cx-w/2,cy-h/2],[cx+w/2,cy-h/2],[cx+w/2,cy+h/2],[cx-w/2,cy+h/2]],layer,true);
  }
  function rotated(origin,p,deg){const a=num(deg)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [origin[0]+p[0]*c-p[1]*s,origin[1]+p[0]*s+p[1]*c];}
  function drawGrid(d,grid,extent){
    const b=extent;
    for(const a of arr(grid?.axesX)){if(!finite(a.coordinateM))continue;const x=mm(a.coordinateM);d.line(x,mm(b.minY)-900,x,mm(b.maxY)+900,'A-GRID');d.circle(x,mm(b.maxY)+1250,140,'S-NODE');d.text(x+180,mm(b.maxY)+1200,160,'GRID '+clean(a.id),'A-TEXT');}
    for(const a of arr(grid?.axesY)){if(!finite(a.coordinateM))continue;const y=mm(a.coordinateM);d.line(mm(b.minX)-900,y,mm(b.maxX)+900,y,'A-GRID');d.circle(mm(b.minX)-1300,y,140,'S-NODE');d.text(mm(b.minX)-1120,y+130,160,'GRID '+clean(a.id),'A-TEXT');}
  }
  function foundationRect(f){
    if(!point2(f?.center)||!Array.isArray(f?.dimensionsM)||f.dimensionsM.length<3||!f.dimensionsM.every(v=>finite(v)&&num(v)>0))return null;
    return {cx:mm(f.center[0]),cy:mm(f.center[1]),w:mm(f.dimensionsM[0]),l:mm(f.dimensionsM[1]),depth:mm(f.dimensionsM[2])};
  }
  function reinforcementFor(s,id){return arr(s?.reinforcement).filter(r=>String(r.memberId)===String(id));}
  function barGrid(d,cx,cy,w,l,r,layer='S-REBAR'){
    const spacing=num(r.spacingMm),cover=num(r.coverMm),dia=num(r.diameterMm);
    if(!(spacing>0&&cover>=0&&dia>0&&w>2*cover&&l>2*cover))return 0;
    const dir=String(r.direction||'').toUpperCase();let made=0;
    if(dir==='X'||dir==='BOTH'){
      const count=Math.floor((l-2*cover)/spacing)+1;
      if(count>0&&count<600){for(let i=0;i<count;i++){const y=cy-l/2+cover+i*spacing;d.line(cx-w/2+cover,y,cx+w/2-cover,y,layer);made++;}}
    }
    if(dir==='Y'||dir==='BOTH'){
      const count=Math.floor((w-2*cover)/spacing)+1;
      if(count>0&&count<600){for(let i=0;i<count;i++){const x=cx-w/2+cover+i*spacing;d.line(x,cy-l/2+cover,x,cy+l/2-cover,layer);made++;}}
    }
    return made;
  }
  function drawFoundationLayout(c,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-101 FOUNDATION LAYOUT',p,revision),found=arr(s.foundations),grid=s.grid||{};
    const ext=goodPoly(c.geometry?.buildingFootprint)?bounds(c.geometry.buildingFootprint):{minX:0,maxX:10,minY:0,maxY:10};
    let validCount=0;
    if(found.length){
      const rects=found.map(f=>({f,r:foundationRect(f)})).filter(x=>x.r);validCount=rects.length;
      for(const {f,r} of rects){addRect(d,r.cx,r.cy,r.w,r.l,'S-FOUNDATION');d.circle(r.cx,r.cy,100,'S-NODE');d.text(r.cx+180,r.cy+180,190,clean(f.id)+' / '+clean(f.type),'A-TEXT');d.dim([r.cx-r.w/2,r.cy-r.l/2],[r.cx+r.w/2,r.cy-r.l/2],-500);d.dim([r.cx-r.w/2,r.cy-r.l/2],[r.cx-r.w/2,r.cy+r.l/2],-500);d.text(r.cx-r.w/2,r.cy+r.l/2+260,145,'TOP EL. '+num(f.topElevationM).toFixed(3)+' m','A-TEXT');}
      drawGrid(d,grid,ext);
      if(rects.length!==found.length)holdNote(d,mm(ext.maxX)+1500,mm(ext.maxY),['One or more foundations have incomplete centre/dimension input and were omitted.']);
    }else{
      drawGrid(d,grid,ext);
      holdNote(d,0,0,['No explicit structural.foundations geometry found.','Import validated foundation centres, width/length/depth and top elevations.','Grid axes are context only and are not foundation set-out.']);
    }
    header(d,'FOUNDATION LAYOUT / S-101',p,revision,validCount===found.length&&validCount?'SOURCE GEOMETRY':(validCount?'PARTIAL / INPUT HOLD':'HOLD'));
    return {content:d.finish(),status:validCount===found.length&&validCount?'GENERATED':(validCount?'PARTIAL':'HOLD'),count:validCount};
  }
  function drawFootingPileDetails(c,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-201 FOOTING AND PILE DETAILS',p,revision),found=arr(s.foundations),rows=[['Foundation ID','Type','Centre X m','Centre Y m','Width mm','Length mm','Depth mm','Top EL m','Rebar marks','Pile count','Pile dia mm','Pile length m','Detail state']];
    let valid=0,barRows=[];
    for(const f of found){const r=foundationRect(f);if(!r)continue;valid++;
      const fx=r.cx,fy=r.cy;addRect(d,fx,fy,r.w,r.l,'S-FOUNDATION');d.text(fx,fy,170,clean(f.id)+' PLAN','A-TEXT');
      const rebar=reinforcementFor(s,f.id);let bars=0;for(const rb of rebar){bars+=barGrid(d,fx,fy,r.w,r.l,rb);barRows.push([f.id,rb.barMark,rb.diameterMm,rb.quantity,rb.barLengthM,rb.spacingMm||'',rb.direction||'',rb.sourceRef||'USER INPUT']);}
      d.dim([fx-r.w/2,fy-r.l/2],[fx+r.w/2,fy-r.l/2],-430);d.dim([fx-r.w/2,fy-r.l/2],[fx-r.w/2,fy+r.l/2],-430);
      const sx=mm(c.geometry?.buildingFootprint?bounds(c.geometry.buildingFootprint).maxX:10)+4500,sy=-valid*3500;
      d.text(sx,sy+1200,230,'SECTION '+clean(f.id),'TITLE');
      d.poly([[sx,sy],[sx+r.w,sy],[sx+r.w,sy-r.depth],[sx,sy-r.depth]],'S-FOUNDATION',true);
      d.dim([sx,sy-r.depth],[sx+r.w,sy-r.depth],-400);d.dim([sx,sy],[sx,sy-r.depth],-400);
      d.text(sx,sy- r.depth-420,150,'W '+r.w.toFixed(0)+' / L '+r.l.toFixed(0)+' / D '+r.depth.toFixed(0)+' mm','A-TEXT');
      let pile=f.pileLayout||null;
      if(!pile&&Array.isArray(f.pilePositionsM))pile={positionsLocalM:f.pilePositionsM,diameterM:f.pileDiameterM,lengthM:f.pileLengthM};
      let pileCount=0;
      if(pile&&Array.isArray(pile.positionsLocalM)&&pile.positionsLocalM.length&&finite(pile.diameterM)&&num(pile.diameterM)>0){
        const pd=mm(pile.diameterM);for(const q of pile.positionsLocalM){if(!point2(q))continue;const ox=mm(q[0]),oy=mm(q[1]);if(Math.abs(ox)+pd/2>r.w/2||Math.abs(oy)+pd/2>r.l/2)continue;const x=fx+ox,y=fy+oy;d.circle(x,y,pd/2,'S-FOUNDATION');d.circle(x,y,Math.max(40,pd*.08),'S-NODE');pileCount++;}
        if(pileCount&&finite(pile.lengthM)&&num(pile.lengthM)>0){const baseX=sx+r.w+1300;for(let i=0;i<pileCount;i++){const xx=baseX+i*pd*1.4;d.line(xx,sy-r.depth,xx,sy-r.depth-mm(pile.lengthM),'S-FOUNDATION');d.line(xx-pd/2,sy-r.depth,xx+pd/2,sy-r.depth,'S-FOUNDATION');}d.text(baseX,sy-r.depth-mm(pile.lengthM)-350,145,'PILE L = '+mm(pile.lengthM).toFixed(0)+' mm','A-TEXT');}
      }else if(/PILE/i.test(String(f.type||''))){holdNote(d,sx,sy- r.depth-1000,['Pile positions, diameter, cut-off and length not provided.','Pile count/capacity alone is not pile construction geometry.']);}
      if(!rebar.length)holdNote(d,fx+r.w/2+600,fy, ['No foundation reinforcement bars for '+clean(f.id)+'.','Provide bar mark, diameter, quantity, cut length and explicit barLayout to draw placement.']);
      rows.push([f.id,f.type||'',f.center[0],f.center[1],r.w.toFixed(0),r.l.toFixed(0),r.depth.toFixed(0),f.topElevationM,rebar.map(x=>x.barMark).join('; '),pileCount,pile?.diameterM?mm(pile.diameterM):'',pile?.lengthM||'',pileCount?'PILE GEOMETRY INPUT':'FOUNDATION GEOMETRY ONLY']);
    }
    if(!valid)holdNote(d,0,0,['No explicit footing or pile-cap geometry available.','Provide foundation centre, [width,length,depth], top elevation and type.','Pile detailing additionally requires explicit pile positions, diameter and length.']);
    header(d,'FOOTING / PILE DETAILS / S-201',p,revision,valid?'PARTIAL / SOURCE GEOMETRY':'HOLD');
    return {content:d.finish(),status:valid?'PARTIAL':'HOLD',count:valid,rows,barRows};
  }
  function drawColumnLayout(c,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-301 COLUMN LAYOUT AND SCHEDULE',p,revision),cols=arr(s.columns),rows=[['Column ID','X m','Y m','b mm','h mm','Base EL m','Top EL m','Height mm','Rebar marks','Tie spacing mm','Detail state']];
    const ext=goodPoly(c.geometry?.buildingFootprint)?bounds(c.geometry.buildingFootprint):{minX:0,maxX:10,minY:0,maxY:10};
    if(cols.length){for(const x of cols){if(!point2(x.center)||!(num(x.sizeXM)>0&&num(x.sizeYM)>0))continue;const cx=mm(x.center[0]),cy=mm(x.center[1]),w=mm(x.sizeXM),h=mm(x.sizeYM);addRect(d,cx,cy,w,h,'S-FRAME');d.text(cx+w/2+130,cy+h/2+130,160,clean(x.id),'A-TEXT');d.dim([cx-w/2,cy-h/2],[cx+w/2,cy-h/2],-350);d.dim([cx-w/2,cy-h/2],[cx-w/2,cy+h/2],-350);
      const rebar=reinforcementFor(s,x.id);for(const rb of rebar){const layout=rb.barLayout||{};const barDia=num(rb.diameterMm);for(const q of arr(layout.longitudinalBars)){if(!point2(q))continue;const lx=num(q[0]),ly=num(q[1]),rad=Math.max(35,barDia/2);if(Math.abs(lx)+rad<=w/2&&Math.abs(ly)+rad<=h/2)d.circle(cx+lx,cy+ly,rad,'S-REBAR');}if(finite(layout.tieSpacingMm)&&num(layout.tieSpacingMm)>0){d.text(cx+w/2+300,cy-h/2-330,130,'TIE @ '+num(layout.tieSpacingMm)+' mm','S-REBAR');const tieCover=num(layout.tieCoverMm||layout.coverMm),tieDia=num(layout.tieDiameterMm);if(tieCover>0&&tieDia>0&&2*tieCover<w&&2*tieCover<h)d.poly([[cx-w/2+tieCover,cy-h/2+tieCover],[cx+w/2-tieCover,cy-h/2+tieCover],[cx+w/2-tieCover,cy+h/2-tieCover],[cx-w/2+tieCover,cy+h/2-tieCover]],'S-REBAR',true);}}
      rows.push([x.id,x.center[0],x.center[1],w.toFixed(0),h.toFixed(0),x.baseElevationM,x.topElevationM,mm(num(x.topElevationM)-num(x.baseElevationM)).toFixed(0),rebar.map(q=>q.barMark).join('; '),rebar.map(q=>q.barLayout?.tieSpacingMm||'').filter(Boolean).join('; '),rebar.length?'USER-ENTERED REBAR INPUT':'SECTION GEOMETRY ONLY']);}}
    if(goodPoly(c.geometry?.buildingFootprint))drawGrid(d,s.grid,ext);
    let y=-mm(ext.maxY)-2200;const left=mm(ext.minX)-2500;d.text(left,y,190,'COLUMN SCHEDULE','TITLE');y-=420;for(const row of rows.slice(1)){d.text(left,y,130,row.slice(0,8).join(' | '),'A-TEXT');y-=270;}
    if(!cols.length)holdNote(d,0,0,['No structural.columns geometry is available.','Provide centre coordinates, section sizes and base/top elevations.','Longitudinal bar coordinates and tie spacing are separate explicit detailing inputs.']);
    header(d,'COLUMN LAYOUT / SCHEDULE / S-301',p,revision,cols.length?'SOURCE GEOMETRY':'HOLD');
    return {content:d.finish(),status:cols.length?'GENERATED':'HOLD',count:cols.length,rows};
  }
  function drawBeamLayout(c,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-401 BEAM LAYOUT AND DETAILS',p,revision),beams=arr(s.beams),rows=[['Beam ID','Start X m','Start Y m','End X m','End Y m','Width mm','Depth mm','Elevation m','Length mm','Rebar marks','Tie spacing mm','Detail state']];
    let count=0;
    for(const b of beams){if(!point2(b.start)||!point2(b.end)||dist(b.start,b.end)<=0||!(num(b.widthM)>0&&num(b.depthM)>0))continue;count++;
      const ax=mm(b.start[0]),ay=mm(b.start[1]),bx=mm(b.end[0]),by=mm(b.end[1]),L=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/L*mm(b.widthM)/2,ny=(bx-ax)/L*mm(b.widthM)/2;
      d.poly([[ax+nx,ay+ny],[bx+nx,by+ny],[bx-nx,by-ny],[ax-nx,ay-ny]],'S-FRAME',true);d.line(ax,ay,bx,by,'S-NODE');d.text((ax+bx)/2,(ay+by)/2+240,150,clean(b.id)+' / '+mm(b.widthM).toFixed(0)+'x'+mm(b.depthM).toFixed(0),'A-TEXT');d.dim([ax,ay],[bx,by],Math.max(350,mm(b.widthM)*.9));
      const sx=Math.max(ax,bx)+1800,sy=Math.max(ay,by)+900;d.text(sx,sy+450,185,'SECTION '+clean(b.id),'TITLE');addRect(d,sx+mm(b.widthM)/2,sy-mm(b.depthM)/2,mm(b.widthM),mm(b.depthM),'S-FRAME');d.dim([sx,sy-mm(b.depthM)],[sx+mm(b.widthM),sy-mm(b.depthM)],-320);d.dim([sx,sy],[sx,sy-mm(b.depthM)],-320);
      const rebar=reinforcementFor(s,b.id);for(const rb of rebar){const layout=rb.barLayout||{};const face=String(layout.face||'').toUpperCase();const countBars=Math.min(40,Math.max(0,Math.floor(num(layout.count))));const cover=num(layout.coverMm);if((face==='TOP'||face==='BOTTOM')&&countBars>0&&cover>=0&&cover*2<mm(b.widthM)&&cover*2<mm(b.depthM)&&num(rb.diameterMm)>0){const dia=num(rb.diameterMm),yy=face==='BOTTOM'?sy-mm(b.depthM)+cover+dia/2:sy-cover-dia/2;for(let i=0;i<countBars;i++){const xx=sx+cover+dia/2+(countBars===1?(mm(b.widthM)-2*cover-dia)/2:i*(mm(b.widthM)-2*cover-dia)/(countBars-1));d.circle(xx,yy,dia/2,'S-REBAR');}}
        if(finite(layout.stirrupSpacingMm)&&num(layout.stirrupSpacingMm)>0){const tieCover=num(layout.tieCoverMm||layout.coverMm),tieDia=num(layout.stirrupDiameterMm);d.text(sx,sy-mm(b.depthM)-350,130,'STIRRUP @ '+num(layout.stirrupSpacingMm)+' mm','S-REBAR');if(tieCover>0&&tieDia>0&&2*tieCover<mm(b.widthM)&&2*tieCover<mm(b.depthM))d.poly([[sx+tieCover,sy-mm(b.depthM)+tieCover],[sx+mm(b.widthM)-tieCover,sy-mm(b.depthM)+tieCover],[sx+mm(b.widthM)-tieCover,sy-tieCover],[sx+tieCover,sy-tieCover]],'S-REBAR',true);}}
      rows.push([b.id,b.start[0],b.start[1],b.end[0],b.end[1],mm(b.widthM).toFixed(0),mm(b.depthM).toFixed(0),b.elevationM,L.toFixed(0),rebar.map(x=>x.barMark).join('; '),rebar.map(x=>x.barLayout?.stirrupSpacingMm||'').filter(Boolean).join('; '),rebar.length?'USER-ENTERED REBAR INPUT':'SECTION GEOMETRY ONLY']);
    }
    if(!count)holdNote(d,0,0,['No explicit structural.beams geometry is available.','Provide start/end coordinates, width, depth and elevation.','Top/bottom bar count, cover and stirrup spacing require explicit reinforcement data.']);
    header(d,'BEAM LAYOUT / DETAILS / S-401',p,revision,count?'SOURCE GEOMETRY':'HOLD');
    return {content:d.finish(),status:count?'PARTIAL':'HOLD',count,rows};
  }
  function lineIntersections(poly,axis,value){
    const hits=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];const av=axis==='X'?num(a[1]):num(a[0]),bv=axis==='X'?num(b[1]):num(b[0]);if((av<=value&&bv>value)||(bv<=value&&av>value)){const t=(value-av)/(bv-av),v=axis==='X'?num(a[0])+t*(num(b[0])-num(a[0])):num(a[1])+t*(num(b[1])-num(a[1]));hits.push(v);}}
    hits.sort((a,b)=>a-b);const seg=[];for(let i=0;i+1<hits.length;i+=2)seg.push([hits[i],hits[i+1]]);return seg;
  }
  function drawSlabLayout(c,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-501 SLAB LAYOUT AND REINFORCEMENT',p,revision),slabs=arr(s.slabs),rows=[['Slab ID','Area m2','Thickness mm','Elevation m','Rebar marks','Directions','Spacing mm','Diameter mm','Detail state']];let count=0;
    for(const slab of slabs){if(!goodPoly(slab.polygon)||!(num(slab.thicknessM)>0))continue;count++;const poly=slab.polygon.map(q=>[mm(q[0]),mm(q[1])]);d.poly(poly,'A-SLAB',true);const b=bounds(poly),cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2;d.text(cx,cy,170,clean(slab.id)+' / t='+mm(slab.thicknessM).toFixed(0),'A-TEXT');d.dim([b.minX,b.minY],[b.maxX,b.minY],-400);d.dim([b.maxX,b.minY],[b.maxX,b.maxY],400);
      const rebar=reinforcementFor(s,slab.id);let drawn=0;for(const rb of rebar){const spacing=num(rb.spacingMm),cover=num(rb.coverMm),dia=num(rb.diameterMm),dir=String(rb.direction||'').toUpperCase();if(!(spacing>0&&cover>=0&&dia>0))continue;
        if(dir==='X'||dir==='BOTH'){for(let y=b.minY+cover;y<=b.maxY-cover&&drawn<1200;y+=spacing){for(const seg of lineIntersections(poly,'X',y)){const x1=seg[0]+cover,x2=seg[1]-cover;if(x2>x1){d.line(x1,y,x2,y,'S-REBAR');drawn++;}}}}
        if(dir==='Y'||dir==='BOTH'){for(let x=b.minX+cover;x<=b.maxX-cover&&drawn<2400;x+=spacing){for(const seg of lineIntersections(poly,'Y',x)){const y1=seg[0]+cover,y2=seg[1]-cover;if(y2>y1){d.line(x,y1,x,y2,'S-REBAR');drawn++;}}}}
      }
      rows.push([slab.id,(poly.length>=3?Math.abs(poly.reduce((a,q,i)=>a+q[0]*poly[(i+1)%poly.length][1]-poly[(i+1)%poly.length][0]*q[1],0)/2/1e6):0).toFixed(3),mm(slab.thicknessM).toFixed(0),slab.elevationM,rebar.map(x=>x.barMark).join('; '),rebar.map(x=>x.direction||'').filter(Boolean).join('; '),rebar.map(x=>x.spacingMm||'').filter(Boolean).join('; '),rebar.map(x=>x.diameterMm).filter(Boolean).join('; '),drawn?'EXPLICIT BAR GRID DRAWN':(rebar.length?'REBAR REGISTER ONLY':'SLAB GEOMETRY ONLY')]);
      if(!rebar.some(x=>x.spacingMm&&x.coverMm&&x.diameterMm&&x.direction))holdNote(d,b.maxX+600,b.maxY,['No explicit slab bar direction, spacing, cover and diameter combination.','Slab outline/thickness are drawn; reinforcement is not inferred.']);
    }
    if(!count)holdNote(d,0,0,['No explicit structural.slabs polygon and thickness found.','Provide a closed slab polygon, thickness and elevation.','Reinforcement needs explicit direction, bar size, spacing and cover.']);
    header(d,'SLAB LAYOUT / REINFORCEMENT / S-501',p,revision,count?'SOURCE GEOMETRY':'HOLD');
    return {content:d.finish(),status:count?'PARTIAL':'HOLD',count,rows};
  }
  function drawStaircase(c,g,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-601 STAIRCASE STRUCTURAL DETAILS',p,revision),stairs=arr(g?.floors).flatMap(f=>arr(f.stairs).map(st=>({...st,_floor:f}))),rows=[['Floor','Stair ID','Type','Width mm','Tread mm','Rise mm','Riser count','Landing mm','Direction deg','Waist mm','Main bar','Distribution bar','Detail state']];let count=0;
    for(const st of stairs){if(!point2(st.origin)||!(num(st.widthM)>0&&num(st.treadM)>0&&num(st.floorRiseM)>0&&num(st.landingM)>0))continue;count++;
      const risers=Number.isInteger(Number(st.riserCount))?Number(st.riserCount):Math.ceil(num(st.floorRiseM)/Math.max(.001,num(st.targetRiserM,.175))),treads=Math.max(1,risers-1),w=mm(st.widthM),t=mm(st.treadM),rise=mm(st.floorRiseM),landing=mm(st.landingM),run=treads*t,type=String(st.type||'STRAIGHT').toUpperCase(),origin=st.origin,deg=num(st.directionDeg,0);
      const flight1=Math.ceil(treads/2),flight2=Math.max(0,treads-flight1),run1=(type==='STRAIGHT'?treads:flight1)*t,run2=flight2*t,gap=200;
      const planW=type==='DOGLEG'?2*w+gap:(type==='L'?w+run2:w),planL=type==='STRAIGHT'?run+landing:(type==='DOGLEG'?Math.max(run1,run2)+landing:run1+w);
      const local=(x,y)=>{const q=rotated(origin,[x/1000,y/1000],deg);return [mm(q[0]),mm(q[1])];};
      let outline=[];
      if(type==='STRAIGHT'){
        outline=[[0,0],[w,0],[w,run+landing],[0,run+landing]];
        for(let i=1;i<treads;i++)d.line(...local(0,i*t),...local(w,i*t),'A-STAIR');
        d.line(...local(0,run),...local(w,run),'A-STAIR');
      }else if(type==='DOGLEG'){
        outline=[[0,0],[planW,0],[planW,planL],[0,planL]];
        for(let i=1;i<flight1;i++)d.line(...local(0,i*t),...local(w,i*t),'A-STAIR');
        for(let i=1;i<flight2;i++)d.line(...local(w+gap+ (i-1)*0,run1-i*t),...local(planW,run1-i*t),'A-STAIR');
        d.line(...local(0,run1),...local(planW,run1),'A-STAIR');
        d.line(...local(w+gap/2,0),...local(w+gap/2,planL),'A-STAIR');
      }else{
        outline=[[0,0],[w,0],[w,run1],[w+run2,run1],[w+run2,run1+w],[0,run1+w]];
        for(let i=1;i<flight1;i++)d.line(...local(0,i*t),...local(w,i*t),'A-STAIR');
        for(let i=1;i<flight2;i++)d.line(...local(w+i*t,run1),...local(w+i*t,run1+w),'A-STAIR');
        d.line(...local(0,run1),...local(w+run2,run1),'A-STAIR');
      }
      const globalOutline=outline.map(q=>local(q[0],q[1]));d.poly(globalOutline,'A-STAIR',true);
      const sx=mm(origin[0])+planW+2200,sy=mm(origin[1]);d.text(sx,sy+1200,210,'DEVELOPED STAIR SECTION / '+clean(st.id),'TITLE');const sectionRun=Math.max(t,run);let px=sx,py=sy;
      d.line(px,py,px+sectionRun,py+rise,'S-FRAME');
      for(let i=0;i<risers;i++){const x1=sx+i*(sectionRun/risers),x2=sx+(i+1)*(sectionRun/risers),z1=sy+i*(rise/risers),z2=sy+(i+1)*(rise/risers);d.line(x1,z1,x2,z1,'S-FRAME');d.line(x2,z1,x2,z2,'S-FRAME');}
      d.dim([sx,sy],[sx+sectionRun,sy],-420);d.dim([sx+sectionRun,sy],[sx+sectionRun,sy+rise],420);
      const sd=st.structuralDetail||st.structuralDetails||{};const waist=finite(sd.waistThicknessM)?mm(sd.waistThicknessM):null;
      if(waist>0){d.line(sx,sy-waist,sx+sectionRun,sy+rise-waist,'S-FOUNDATION');d.text(sx,sy-waist-300,140,'WAIST '+waist.toFixed(0)+' mm · USER INPUT','A-TEXT');}
      else holdNote(d,sx,sy-rise-900,['Waist / landing slab thickness not supplied.','Structural stair reinforcement, cover and anchorage are not inferred.']);
      const sr=reinforcementFor(s,st.id),main=sr.find(x=>/MAIN/i.test(String(x.role||x.barMark||''))),distBar=sr.find(x=>/DIST|DISTRIBUTION/i.test(String(x.role||x.barMark||'')));
      if(sd.mainBarDiameterMm||main?.diameterMm)d.text(sx,sy-rise-650,135,'MAIN BAR '+num(sd.mainBarDiameterMm||main?.diameterMm)+' mm · SOURCE INPUT','S-REBAR');
      if(sd.distributionBarDiameterMm||distBar?.diameterMm)d.text(sx,sy-rise-900,135,'DISTRIBUTION BAR '+num(sd.distributionBarDiameterMm||distBar?.diameterMm)+' mm · SOURCE INPUT','S-REBAR');
      rows.push([st._floor?.label||st._floor?.id||'',st.id,type,w.toFixed(0),t.toFixed(0),(rise/risers).toFixed(1),risers,landing.toFixed(0),deg,waist||'',sd.mainBarDiameterMm||main?.diameterMm||'',sd.distributionBarDiameterMm||distBar?.diameterMm||'',waist?'GEOMETRY + ENTERED WAIST':'GEOMETRY ONLY / STRUCTURAL HOLD']);
    }
    if(!count)holdNote(d,0,0,['No validated v172 stair geometry is present.','Provide stair type, origin, width, tread, floor rise, riser target/count, landing and direction.','Waist thickness, reinforcement, anchorage and structural checks require separate explicit inputs.']);
    header(d,'STAIRCASE STRUCTURAL DETAILS / S-601',p,revision,count?'PRELIMINARY GEOMETRY / INPUT GATED':'HOLD');
    return {content:d.finish(),status:count?'PARTIAL':'HOLD',count,rows};
  }
  function drawSectionsConnections(c,s,revision){
    const p=clean(c.project?.title||'TERRAVEX PROJECT'),d=writer('S-701 STRUCTURAL SECTIONS AND CONNECTIONS',p,revision),cols=arr(s.columns),beams=arr(s.beams),slabs=arr(s.slabs),found=arr(s.foundations),conns=arr(s.steelConnections),rows=[['Element ID','Element type','Section / connection','Dimensions / input','Source reference','Detail state']];let x=0,y=0,count=0;
    for(const b of beams){if(!(num(b.widthM)>0&&num(b.depthM)>0))continue;const w=mm(b.widthM),h=mm(b.depthM);d.text(x,y+550,180,'BEAM '+clean(b.id)+' CROSS SECTION','TITLE');addRect(d,x+w/2,y-h/2,w,h,'S-FRAME');d.dim([x,y-h],[x+w,y-h],-300);d.dim([x,y],[x,y-h],-300);rows.push([b.id,'BEAM',w.toFixed(0)+' x '+h.toFixed(0)+' mm','widthM/depthM from v185 input','','SECTION GEOMETRY ONLY']);x+=w+1800;count++;}
    x=0;y-=Math.max(4500,Math.max(...beams.map(b=>mm(b.depthM)||0),0)+1800);
    for(const col of cols){if(!(num(col.sizeXM)>0&&num(col.sizeYM)>0))continue;const w=mm(col.sizeXM),h=mm(col.sizeYM);d.text(x,y+550,180,'COLUMN '+clean(col.id)+' CROSS SECTION','TITLE');addRect(d,x+w/2,y-h/2,w,h,'S-FRAME');d.dim([x,y-h],[x+w,y-h],-300);d.dim([x,y],[x,y-h],-300);rows.push([col.id,'COLUMN',w.toFixed(0)+' x '+h.toFixed(0)+' mm','sizeXM/sizeYM from v185 input','','SECTION GEOMETRY ONLY']);x+=w+1800;count++;}
    x=0;y-=Math.max(4500,Math.max(...cols.map(q=>mm(q.sizeYM)||0),0)+1800);
    for(const slab of slabs){if(!(num(slab.thicknessM)>0))continue;const h=mm(slab.thicknessM);d.text(x,y+600,180,'SLAB '+clean(slab.id)+' SECTION','TITLE');d.poly([[x,y],[x+5000,y],[x+5000,y-h],[x,y-h]],'A-SLAB',true);d.dim([x,y-h],[x+5000,y-h],-300);d.dim([x,y],[x,y-h],-300);rows.push([slab.id,'SLAB','thickness '+h.toFixed(0)+' mm','thicknessM from v185 input','','SECTION GEOMETRY ONLY']);x+=6800;count++;}
    x=0;y-=3000;
    for(const f of found){const r=foundationRect(f);if(!r)continue;d.text(x,y+600,180,'FOUNDATION '+clean(f.id)+' SECTION','TITLE');d.poly([[x,y],[x+r.w,y],[x+r.w,y-r.depth],[x,y-r.depth]],'S-FOUNDATION',true);d.dim([x,y-r.depth],[x+r.w,y-r.depth],-300);rows.push([f.id,'FOUNDATION','depth '+r.depth.toFixed(0)+' mm','dimensionsM[2]','','SECTION GEOMETRY ONLY']);x+=r.w+1800;count++;}
    x=0;y-=Math.max(4500,Math.max(...found.map(f=>mm(f.dimensionsM?.[2])||0),0)+1800);
    let connValid=0;
    for(const c0 of conns){const plate=c0.plate||{};const pw=num(c0.plateWidthMm||plate.widthMm),pl=num(c0.plateLengthMm||plate.lengthMm),pt=num(c0.plateThicknessMm||plate.thicknessMm);const bolts=arr(c0.boltCoordinatesMm||plate.boltCoordinatesMm);
      d.text(x,y+650,190,'CONNECTION '+clean(c0.id)+' / '+clean(c0.connectionType),'TITLE');
      if(pw>0&&pl>0&&pt>0){addRect(d,x+pw/2,y-pl/2,pw,pl,'S-FRAME');d.dim([x,y-pl],[x+pw,y-pl],-280);const dia=num(c0.boltDiameterMm||plate.boltDiameterMm);let boltCount=0;for(const bolt of bolts){if(!point2(bolt)||!(dia>0))continue;if(Math.abs(num(bolt[0]))+dia/2<=pw/2&&Math.abs(num(bolt[1]))+dia/2<=pl/2){d.circle(x+num(bolt[0])+pw/2,y-num(bolt[1])-pl/2,dia/2,'S-NODE');boltCount++;}}d.text(x,y-pl-360,130,'PLATE t '+pt.toFixed(1)+' mm | '+boltCount+' VALID BOLT COORDINATES','A-TEXT');connValid++;rows.push([c0.id,'STEEL CONNECTION',clean(c0.connectionType),pw+' x '+pl+' x '+pt+' mm; bolts='+boltCount,c0.sourceRef||'','ENTERED GEOMETRY / CALCULATION REVIEW REQUIRED']);count++;}
      else{holdNote(d,x,y,['Plate width/length/thickness not supplied.','Bolt-hole coordinates and connection design reference required.']);rows.push([c0.id,'STEEL CONNECTION',clean(c0.connectionType),'Plate / bolt geometry missing',c0.sourceRef||'','HOLD']);}
      y-=Math.max(3000,pl+1600);
    }
    if(!count)holdNote(d,0,0,['No section geometry or explicit connection details available.','Add verified beam/column/slab/foundation dimensions and connection plate/bolt inputs.']);
    if(!conns.length)holdNote(d,0,y-200,['No explicit steel connection records were supplied.','RCC beam-column joint anchorage, confinement and development details remain HOLD.','Provide checked connection design, plate dimensions, bolt coordinates and sourceRef.']);
    else if(!connValid)holdNote(d,0,y-200,['Connection records exist but no complete plate geometry was supplied.','Bolt count alone does not define bolt-hole coordinates.']);
    header(d,'STRUCTURAL SECTIONS / CONNECTIONS / S-701',p,revision,count?'SOURCE SECTIONS + CONNECTION INPUT GATES':'HOLD');
    return {content:d.finish(),status:count?'PARTIAL':'HOLD',count,rows};
  }
  function buildArtifacts(c,{geometryInput=null,detailInput=null}={}){
    const project=clean(c?.project?.title||'TERRAVEX PROJECT'),revision=String(c?.revision||'UNBOUND'),artifacts=[],gaps=[];
    const push=(name,content,source,validation)=>artifacts.push({name,content,type:'application/dxf',source,validation});
    const geometryApi=root?.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172;
    const detailApi=root?.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185;
    let geometryOk=false,detailOk=false,geometryErrors=[],detailErrors=[];
    if(c?.valid===true&&c?.geometry?.unit==='m'&&geometryInput?.schema==='terravex.architectural-geometry-input.v172'&&geometryInput?.project?.modelRevision===c.revision){
      const v=geometryApi?.validate?.(c,geometryInput);geometryOk=v?.ok===true;geometryErrors=v?.errors||[];
    }
    if(geometryOk&&detailInput?.schema==='terravex.construction-detail-coordination.v185'&&detailInput?.units==='m'&&detailInput?.project?.modelRevision===c.revision&&detailInput?.geometryReference?.modelRevision===c.revision){
      const v=detailApi?.validate?.(c,geometryInput,detailInput);detailOk=v?.ok===true;detailErrors=v?.errors||[];
    }
    const source=detailOk?'REVISION-MATCHED v172 + v185 INPUT':'EXPLICIT SOURCE INPUT REQUIRED';
    const s=detailOk?(detailInput.structural||{}):{};
    const result={
      '01-FOUNDATION-LAYOUT-S-101-R2000-MM.dxf':drawFoundationLayout(c,s,revision),
      '02-FOOTING-PILE-DETAILS-S-201-R2000-MM.dxf':drawFootingPileDetails(c,s,revision),
      '03-COLUMN-LAYOUT-SCHEDULE-S-301-R2000-MM.dxf':drawColumnLayout(c,s,revision),
      '04-BEAM-LAYOUT-DETAILS-S-401-R2000-MM.dxf':drawBeamLayout(c,s,revision),
      '05-SLAB-LAYOUT-REINFORCEMENT-S-501-R2000-MM.dxf':drawSlabLayout(c,s,revision),
      '06-STAIRCASE-STRUCTURAL-DETAILS-S-601-R2000-MM.dxf':drawStaircase(c,geometryOk?geometryInput:null,s,revision),
      '07-STRUCTURAL-SECTIONS-CONNECTIONS-S-701-R2000-MM.dxf':drawSectionsConnections(c,s,revision)
    };
    for(const [name,r] of Object.entries(result))push(name,r.content,source,'AC1015_R2000 · INSUNITS_MM · NATIVE_DIMENSION_ENTITIES · SOURCE_GATED');
    const coverage=[['Drawing scope','Status','Source model count','Detail generated','Required additional input / limitation']];
    for(const [name,r] of Object.entries(result)){coverage.push([name,r.status,r.count,r.status==='GENERATED'?'YES':'PARTIAL / HOLD',r.status==='HOLD'?'Import revision-matched v172 geometry and v185 structural inputs.':'Only explicit geometry and user-entered detailing are shown; verify design calculations before issue.']);if(r.status!=='GENERATED')gaps.push({discipline:name,status:r.status,required:'Review the paired DXF HOLD notes; provide source geometry and discipline-checked detailing.'});}
    const reinforcementRows=[['Member ID','Bar mark','Diameter mm','Quantity','Bar length m','Spacing mm','Direction','Source reference']];
    if(detailOk)for(const r of arr(s.reinforcement))reinforcementRows.push([r.memberId,r.barMark,r.diameterMm,r.quantity,r.barLengthM,r.spacingMm||'',r.direction||'',r.sourceRef||'USER INPUT / NOT VERIFIED']);
    artifacts.push(csvArtifact('08-REGISTERS/STRUCTURAL-REINFORCEMENT-REGISTER-v188.csv',reinforcementRows,source,'USER_ENTERED_REBAR_REGISTER_NOT_DESIGN_APPROVAL'));
    const scheduleFiles=[
      ['08-REGISTERS/FOOTING-PILE-SCHEDULE-v188.csv',result['02-FOOTING-PILE-DETAILS-S-201-R2000-MM.dxf'].rows,'FOOTING_PILE_SOURCE_GEOMETRY_SCHEDULE'],
      ['08-REGISTERS/COLUMN-SCHEDULE-v188.csv',result['03-COLUMN-LAYOUT-SCHEDULE-S-301-R2000-MM.dxf'].rows,'COLUMN_SOURCE_GEOMETRY_AND_ENTERED_REBAR_SCHEDULE'],
      ['08-REGISTERS/BEAM-SCHEDULE-v188.csv',result['04-BEAM-LAYOUT-DETAILS-S-401-R2000-MM.dxf'].rows,'BEAM_SOURCE_GEOMETRY_AND_ENTERED_REBAR_SCHEDULE'],
      ['08-REGISTERS/SLAB-SCHEDULE-v188.csv',result['05-SLAB-LAYOUT-REINFORCEMENT-S-501-R2000-MM.dxf'].rows,'SLAB_SOURCE_GEOMETRY_AND_ENTERED_REBAR_SCHEDULE'],
      ['08-REGISTERS/STAIR-SCHEDULE-v188.csv',result['06-STAIRCASE-STRUCTURAL-DETAILS-S-601-R2000-MM.dxf'].rows,'STAIR_GEOMETRY_AND_ENTERED_STRUCTURAL_DATA_SCHEDULE'],
      ['08-REGISTERS/SECTIONS-CONNECTIONS-SCHEDULE-v188.csv',result['07-STRUCTURAL-SECTIONS-CONNECTIONS-S-701-R2000-MM.dxf'].rows,'MEMBER_SECTION_AND_EXPLICIT_CONNECTION_INPUT_SCHEDULE']
    ];
    for(const [name,rows,validation] of scheduleFiles)artifacts.push(csvArtifact(name,rows,source,validation));
    artifacts.push(csvArtifact('08-REGISTERS/STRUCTURAL-DETAIL-COVERAGE-v188.csv',coverage,'v188 drawing build result','GENERATED_VS_PARTIAL_VS_HOLD_REGISTER'));
    const report={schema:'terravex.structural-construction-details.v188',version:VERSION,project,modelRevision:revision,units:'AC1015 DXF / mm; source coordinates and dimensions in m converted ×1000',additiveOnly:true,sourceGates:{canonicalModel:c?.valid===true,geometryInput:geometryOk,detailInput:detailOk,geometryErrors,detailErrors},drawings:Object.entries(result).map(([file,r])=>({file,status:r.status,sourceCount:r.count,classification:'SOURCE-DERIVED GEOMETRY / USER INPUT ONLY · NOT FOR CONSTRUCTION'})),structuralInputCounts:{foundations:arr(s.foundations).length,columns:arr(s.columns).length,beams:arr(s.beams).length,slabs:arr(s.slabs).length,rebar:arr(s.reinforcement).length,steelConnections:arr(s.steelConnections).length,stairs:geometryOk?arr(geometryInput.floors).reduce((n,f)=>n+arr(f.stairs).length,0):0},limitations:['This module is a CAD detailing renderer, not a structural analysis or member-design solver.','No reinforcement quantity, bar arrangement, anchorage, development length, lap, hook, confinement or spacing is designed by the module.','Bars are drawn only when required user-supplied placement/direction/cover/spacing data are explicit.','Pile geometry is drawn only when explicit pile positions, diameter and length are present; pile capacity does not infer geometry.','Steel connection plates and bolts are drawn only when explicit plate geometry and bolt coordinates are supplied.','Stair waist/reinforcement and member connections remain HOLD without explicit source inputs.','No code compliance, construction approval, survey control, foundation geotechnical capacity or AutoCAD Desktop plotting is certified.','Dimensions are native model-space DIMENSION entities, not associative parametric dimensions.']};
    artifacts.push(jsonArtifact('08-REGISTERS/STRUCTURAL-DETAIL-SOURCE-REPORT-v188.json',report,'Current Section 01 revision + current v172/v185 source gates','SOURCE_PROVENANCE_NOT_ENGINEERING_CERTIFICATION'));
    artifacts.push({name:'00-START-HERE/STRUCTURAL-DETAIL-INPUT-GUIDE-v188.md',content:inputGuide(),type:'text/markdown;charset=utf-8',source:'v188 explicit detailing input contract',validation:'INPUT_GUIDE_NOT_DESIGN_RULES'});
    const summary={version:VERSION,modelRevision:revision,artifactCount:artifacts.length,dxfCount:7,geometryInput:geometryOk,detailInput:detailOk,generatedCount:Object.values(result).filter(x=>x.status==='GENERATED').length,partialCount:Object.values(result).filter(x=>x.status==='PARTIAL').length,holdCount:Object.values(result).filter(x=>x.status==='HOLD').length,gapCount:gaps.length,additiveOnly:true};
    return {version:VERSION,modelRevision:revision,folder:FOLDER,artifacts,gaps,summary,sourceGates:report.sourceGates};
  }
  function inputGuide(){return `# TERRAVEX v188 / Structural CAD detailing input guide\n\nAll structural coordinates and dimensions in the v185 JSON remain in metres unless a field name explicitly ends in **Mm**. Import and validate the v172 geometry and v185 detail JSON against the current Section 01 revision before generating the output package.\n\n## Existing required geometry\n\n- Foundations: \`structural.foundations[]\` with \`id\`, \`type\`, \`center:[x,y]\`, \`dimensionsM:[width,length,depth]\`, and \`topElevationM\`.\n- Columns: \`structural.columns[]\` with \`id\`, \`center\`, \`sizeXM\`, \`sizeYM\`, \`baseElevationM\`, \`topElevationM\`.\n- Beams: \`structural.beams[]\` with \`id\`, \`start\`, \`end\`, \`widthM\`, \`depthM\`, \`elevationM\`.\n- Slabs: \`structural.slabs[]\` with \`id\`, \`polygon\`, \`thicknessM\`, \`elevationM\`.\n- Stairs: v172 floor \`stairs[]\` geometry with type, origin, width, tread, floor rise, riser target/count, landing and direction.\n\n## Optional explicit detailing extensions\n\nEach \`structural.reinforcement[]\` row already requires \`memberId\`, \`barMark\`, \`diameterMm\`, \`quantity\`, and \`barLengthM\`. Optional \`spacingMm\`, \`direction\` (X/Y/BOTH), \`coverMm\`, and \`barLayout\` fields drive drawing placement only when present.\n\n- Footing/slab bar grid: \`direction\`, \`spacingMm\`, \`coverMm\`, \`diameterMm\`. Directions X/Y/BOTH produce plan bar lines clipped to the supplied slab polygon or footing envelope.\n- Column longitudinal bar points: \`barLayout.longitudinalBars:[[xMm,yMm],...]\`, measured from the column centre. Optional \`barLayout.tieSpacingMm\`.\n- Beam section bars: \`barLayout.face\` TOP or BOTTOM, \`barLayout.count\`, \`barLayout.coverMm\`; optional \`barLayout.stirrupSpacingMm\`. Only the explicit section placement is drawn.\n- Pile group: foundation \`pileLayout:{positionsLocalM:[[x,y],...],diameterM,lengthM}\`. Positions are local offsets from the foundation centre. A pile capacity or pile count without these coordinates does not create pile geometry.\n- Stair structural data: stair \`structuralDetail:{waistThicknessM,mainBarDiameterMm,distributionBarDiameterMm}\`. These values are shown as supplied, not designed.\n- Steel connection: \`steelConnections[]\` may include \`plateWidthMm\`, \`plateLengthMm\`, \`plateThicknessMm\`, \`boltDiameterMm\`, and \`boltCoordinatesMm:[[x,y],...]\` relative to plate centre. Bolt coordinates are never generated from a bolt count.\n\nThe optional fields are renderer inputs, not automatically certified structural design rules. Keep a calculation, source document or engineer-approved detail reference in \`sourceRef\` where applicable. Missing data stay HOLD.\n`}
  return {version:VERSION,FOLDER,buildArtifacts,_test:{foundationRect,barGrid,lineIntersections,finite}};
});
