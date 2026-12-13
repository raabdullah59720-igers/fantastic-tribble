/* TERRAVEX v170.0.0 — Source-traceable Discipline Detail CAD Supplement.
 * Adds actual source-backed room-programme, façade openings, vertical-circulation,
 * representative frame, preliminary foundation and reinforcement schedules to the
 * existing Engineering Output ZIP. Unsupported disciplines are explicitly held.
 * No existing artifact is edited, removed or overwritten.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_ENGINEERING_DISCIPLINE_DETAILING_V170 = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';
  const VERSION = '170.0.0';
  const SHEET = { w: 420, h: 297 };
  const LAYERS = [
    ['0',7],['A-OUTLINE',7],['A-ROOM-ZONE',4],['A-OPENING',3],['A-LEVEL',8],['A-GRID',8],
    ['A-DIM',2],['A-ANNOTATION',7],['S-FRAME',1],['S-MEMBER',4],['S-ACTION',6],['S-REBAR',1],
    ['S-FOUNDATION',5],['M-HOLD',1],['P-HOLD',1],['E-HOLD',1],['F-HOLD',1],['TITLE',7],['HOLD',1]
  ];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ascii = v => String(v == null ? '' : v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[²³×–—]/g,c=>({'²':'2','³':'3','×':'x','–':'-','—':'-'}[c])).replace(/[^\x20-\x7E]/g,' ').replace(/[\r\n\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,145);
  const fmt = (v,d=2) => v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? 'N/A' : Number(v).toFixed(d);
  const finite = v => Number.isFinite(Number(v));
  const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g,'""') + '"';
  const csv = rows => '\ufeff' + rows.map(r=>r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const polyArea = p => { let a=0; for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1];} return Math.abs(a/2); };
  const validPoly = p => Array.isArray(p) && p.length>=3 && p.every(q=>Array.isArray(q)&&q.length>=2&&finite(q[0])&&finite(q[1]));
  const samePoly = (a,b,tol=1e-4) => Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((p,i)=>Math.hypot(Number(p[0])-Number(b[i][0]),Number(p[1])-Number(b[i][1]))<=tol);
  const cleanName = s => ascii(s).replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60) || 'UNNAMED';

  function header() {
    let s='0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n4\n9\n$MEASUREMENT\n70\n1\n9\n$INSBASE\n10\n0\n20\n0\n30\n0\n9\n$EXTMIN\n10\n0\n20\n0\n30\n0\n9\n$EXTMAX\n10\n420\n20\n297\n30\n0\n9\n$LUNITS\n70\n2\n9\n$LUPREC\n70\n2\n9\n$TEXTSTYLE\n7\nSTANDARD_TXT\n9\n$CLAYER\n8\n0\n0\nENDSEC\n';
    s+='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n'+LAYERS.length+'\n';
    for(const [name,color] of LAYERS)s+='0\nLAYER\n2\n'+name+'\n70\n0\n62\n'+color+'\n6\nCONTINUOUS\n';
    s+='0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD_TXT\n70\n0\n40\n0.0\n41\n1.0\n50\n0.0\n71\n0\n42\n2.5\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n';
    s+='0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nBLOCK\n8\n0\n2\n$Paper_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Paper_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n';
    return s;
  }
  function line(x1,y1,x2,y2,layer='A-OUTLINE') {
    if(![x1,y1,x2,y2].every(Number.isFinite)) throw new Error('Non-finite CAD coordinate rejected.');
    return `0\nLINE\n8\n${layer}\n10\n${x1.toFixed(4)}\n20\n${y1.toFixed(4)}\n30\n0\n11\n${x2.toFixed(4)}\n21\n${y2.toFixed(4)}\n31\n0\n`;
  }
  function text(x,y,h,value,layer='A-ANNOTATION') {
    if(![x,y,h].every(Number.isFinite)||h<=0) throw new Error('Invalid CAD text coordinates / height.');
    const v=ascii(value); if(!v)return '';
    return `0\nTEXT\n8\n${layer}\n7\nSTANDARD_TXT\n10\n${x.toFixed(4)}\n20\n${y.toFixed(4)}\n30\n0\n40\n${h.toFixed(3)}\n41\n0.9\n1\n${v}\n50\n0\n`;
  }
  function circle(x,y,r,layer='A-OUTLINE') {
    if(![x,y,r].every(Number.isFinite)||r<=0) throw new Error('Invalid CAD circle.');
    return `0\nCIRCLE\n8\n${layer}\n10\n${x.toFixed(4)}\n20\n${y.toFixed(4)}\n30\n0\n40\n${r.toFixed(4)}\n`;
  }
  function poly(points,layer='A-OUTLINE',closed=true) {
    if(!Array.isArray(points)||points.length<2||!points.every(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(finite))) throw new Error('Invalid CAD polyline.');
    let s=`0\nPOLYLINE\n8\n${layer}\n66\n1\n70\n${closed?1:0}\n10\n0\n20\n0\n30\n0\n`;
    points.forEach(p=>{s+=`0\nVERTEX\n8\n${layer}\n10\n${Number(p[0]).toFixed(4)}\n20\n${Number(p[1]).toFixed(4)}\n30\n0\n70\n0\n`;});
    return s+'0\nSEQEND\n8\n'+layer+'\n';
  }
  function rect(x,y,w,h,layer='A-OUTLINE') { return poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],layer,true); }
  function dimH(x1,x2,y,actualM,label='') { if(!(x2>x1))return ''; return line(x1,y,x2,y,'A-DIM')+line(x1,y-2,x1,y+2,'A-DIM')+line(x2,y-2,x2,y+2,'A-DIM')+text((x1+x2)/2-8,y+2.5,2,(label||fmt(actualM,3)+' m')+' / REF','A-DIM'); }
  function dimV(y1,y2,x,actualM,label='') { if(!(y2>y1))return ''; return line(x,y1,x,y2,'A-DIM')+line(x-2,y1,x+2,y1,'A-DIM')+line(x-2,y2,x+2,y2,'A-DIM')+text(x-15,(y1+y2)/2,1.8,(label||fmt(actualM,3)+' m')+' / REF','A-DIM'); }
  function sheetStart(project,no,title,scale,notes) {
    let s=header();
    s+=poly([[5,5],[415,5],[415,292],[5,292]],'TITLE',true);
    s+=line(5,43,415,43,'TITLE');
    s+=text(10,282,2.6,'TERRAVEX / ENGINEERING & ARCHITECTURE FEASIBILITY STUDIO v170','TITLE');
    s+=text(10,270,2.0,'PROJECT: '+project,'TITLE');
    s+=text(10,259,2.0,'DRAWING: '+no+' / '+title,'TITLE');
    s+=text(286,282,2.0,'MADE BY ABDULLAH AL RAFI','TITLE');
    s+=text(286,270,2.0,'REV v170.0.0','TITLE');
    s+=text(286,259,2.0,'SCALE: '+scale,'TITLE');
    s+=text(368,270,2.0,'UNITS: mm','TITLE');
    s+=text(368,259,2.0,'A3 / R12','TITLE');
    s+=text(10,31,1.8,'DESIGN DEVELOPMENT / SOURCE-DERIVED / NOT FOR CONSTRUCTION','HOLD');
    s+=text(10,22,1.55,notes||'Check the discipline coverage register and independent professional review.','HOLD');
    s+=text(10,12,1.35,'MODEL-SPACE A3 SHEET · GRAPHIC DIMENSIONS ARE LINE/TEXT, NOT ASSOCIATIVE DIMENSION ENTITIES','HOLD');
    return s;
  }
  function finish(s) {
    s+='0\nENDSEC\n0\nEOF\n';
    if(!s.startsWith('0\nSECTION\n2\nHEADER')||!s.endsWith('0\nEOF\n')||/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(s)||!s.includes('0\nSECTION\n2\nENTITIES')) throw new Error('DXF output integrity check failed.');
    return s;
  }
  function mapFit(points, box={x:20,y:60,w:245,h:180}) {
    const all=points.flat().filter(p=>Array.isArray(p)&&finite(p[0])&&finite(p[1]));
    if(!all.length) throw new Error('No finite geometry for fit-to-sheet.');
    const xs=all.map(p=>Number(p[0])),ys=all.map(p=>Number(p[1]));
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const dx=Math.max(1e-6,maxX-minX),dy=Math.max(1e-6,maxY-minY),k=Math.min(box.w/dx,box.h/dy);
    const w=dx*k,h=dy*k,ox=box.x+(box.w-w)/2,oy=box.y+(box.h-h)/2;
    return p=>[ox+(Number(p[0])-minX)*k,oy+(Number(p[1])-minY)*k];
  }
  function footprintMatch(unified,view) {
    const a=unified?.geometry?.buildingFootprint,b=view?.footprint;
    return validPoly(a)&&validPoly(b)&&samePoly(a,b)&&view?.unifiedModelRevision===unified.revision&&view?.unifiedModelValidation?.valid!==false;
  }
  function compareWindowSchedule(unified,view) {
    const foot=view?.footprint,observed=view?.windowGeometrySchedule;
    if(!validPoly(foot)||!Array.isArray(observed))return {ok:false,reason:'Live 3D facade opening schedule is unavailable.'};
    const floors=Number(view.floors),height=Number(view.totalHeightM),style=String(observed[0]?.style||view.windowType||'none');
    if(!Number.isInteger(floors)||floors<1||!finite(height)||height<=0||!finite(view.floorHeightM)||Number(view.floorHeightM)<=0)return {ok:false,reason:'Window family, levels, floor height or building height is not available.'};
    if(observed.length && style==='none')return {ok:false,reason:'Observed opening records do not identify their window family.'};
    const audit=view.doorGeometryAudit||{},doorApplied=String(audit.status||'').startsWith('APPLIED');
    const expected=[]; const rows=Math.min(floors,32),rowStep=height/rows;
    foot.forEach((a,e)=>{
      const b=foot[(e+1)%foot.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const panes=style==='panoramic'||style==='floor-to-ceiling'?1:Math.max(1,Math.min(7,Math.floor(len/3.1)));
      for(let row=0;row<rows;row++){
        if(style==='clerestory'&&row!==rows-1)continue;
        if(style==='skylight')continue;
        for(let pane=0;pane<panes;pane++){
          let t0=(pane+.10)/panes,t1=(pane+.90)/panes,z0=row*rowStep+rowStep*.18,z1=row*rowStep+rowStep*.82;
          if(doorApplied&&e===Number(audit.edgeIndex)&&row===0){const d0=.5-Number(audit.widthM)/(2*len),d1=.5+Number(audit.widthM)/(2*len);if(t0<d1-1e-8&&t1>d0+1e-8)continue;}
          if(style==='corner-glass'&&pane>0)continue;
          if(style==='clerestory'){z0=row*rowStep+rowStep*.70;z1=row*rowStep+rowStep*.94;}
          if(style==='floor-to-ceiling'){z0=row*rowStep+rowStep*.035;z1=row*rowStep+rowStep*.965;}
          if(style==='panoramic'){z0=row*rowStep+rowStep*.12;z1=row*rowStep+rowStep*.88;}
          expected.push({edgeIndex:e,t0,t1,z0,z1,widthM:(t1-t0)*len,heightM:z1-z0,sillM:z0,headM:z1,style});
        }
      }
    });
    if(expected.length!==observed.length)return {ok:false,reason:`Expected ${expected.length} facade openings from generator rules; monitor reports ${observed.length}.`};
    const fields=['widthM','heightM','sillM','headM'];
    for(let i=0;i<expected.length;i++){
      if(Number(expected[i].edgeIndex)!==Number(observed[i].edgeIndex)||String(expected[i].style)!==String(observed[i].style))return {ok:false,reason:'Facade opening identity / ordering mismatch at row '+i+'.'};
      for(const f of fields)if(!finite(observed[i][f])||Math.abs(Number(expected[i][f])-Number(observed[i][f]))>0.002)return {ok:false,reason:`Facade opening ${i} ${f} mismatches the Live 3D schedule.`};
    }
    if(doorApplied){
      if(!Number.isInteger(Number(audit.edgeIndex))||!finite(audit.widthM)||!finite(audit.heightM)||Number(audit.widthM)<=0||Number(audit.heightM)<=0||audit.overlappingGroundFloorWindowPanelsRemoved!==true)return {ok:false,reason:'Door geometry audit is internally incomplete or does not prove exclusive opening generation.'};
      let longest=0,longestLength=-1;
      foot.forEach((a,i)=>{const b=foot[(i+1)%foot.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len>longestLength){longestLength=len;longest=i;}});
      const expectedWidth=Math.min(1.15,Math.max(.70,longestLength*.16));
      const expectedHeight=Math.min(2.10,Math.max(.65,Number(view.floorHeightM)*.72),Math.max(0,Number(view.floorHeightM)-.12));
      if(Number(audit.edgeIndex)!==longest||Math.abs(Number(audit.widthM)-expectedWidth)>.002||Math.abs(Number(audit.heightM)-expectedHeight)>.002||!(longestLength>.05&&expectedWidth<longestLength*.92&&expectedHeight>.5))return {ok:false,reason:'Door geometry does not reconcile with the source facade generator rules.'};
    }
    return {ok:true,expected,style,door:audit};
  }
  function drawFloorSheet(project,unified,roomBundle,floor) {
    const foot=roomBundle.footprintPoints,prog=floor.program,cells=prog.cells||[],all=[foot,...cells.flatMap(c=>c.fragments||[])];
    const tr=mapFit(all),scale='FIT TO A3';let s=sheetStart(project,'A-102-F'+String(floor.index).padStart(2,'0'),`FLOOR ${floor.label} / ROOM PROGRAMME ZONES`,scale,'SCHEMATIC AREA-PROGRAMME PARTITIONS ONLY · NOT APPROVED WALL / DOOR / EGRESS SETOUT');
    s+=text(20,246,2,'LEVEL ROLE: '+floor.role+' · ELEVATION '+fmt(floor.index*roomBundle.floorHeightM,3)+' m RELATIVE TO LOCAL Z=0','A-ANNOTATION');
    s+=text(20,238,1.8,'PROGRAM STATUS: '+prog.status,'HOLD');
    s+=poly(foot.map(tr),'A-OUTLINE',true);
    for(const cell of cells){for(const frag of (cell.fragments||[]))if(validPoly(frag))s+=poly(frag.map(tr),'A-ROOM-ZONE',true);if(Array.isArray(cell.centroid)&&cell.centroid.every(finite)){const p=tr(cell.centroid);s+=text(p[0]+1,p[1]+1,1.4,ascii(cell.name).slice(0,23)+' '+fmt(cell.actualArea,1)+'m2','A-ANNOTATION');}}
    const part=prog.partitionSegments||[];for(const seg of part){if(Array.isArray(seg)&&seg.length===2&&seg.every(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(finite))){const a=tr(seg[0]),b=tr(seg[1]);s+=line(a[0],a[1],b[0],b[1],'A-ROOM-ZONE');}}
    const minX=Math.min(...foot.map(p=>p[0])),maxX=Math.max(...foot.map(p=>p[0])),minY=Math.min(...foot.map(p=>p[1])),maxY=Math.max(...foot.map(p=>p[1]));
    const p0=tr([minX,minY]),p1=tr([maxX,maxY]);
    s+=dimH(p0[0],p1[0],p0[1]-8,maxX-minX,'OVERALL X '+fmt(maxX-minX,3)+'m');
    s+=dimV(p0[1],p1[1],p0[0]-10,maxY-minY,'OVERALL Y '+fmt(maxY-minY,3)+'m');
    let y=226;s+=text(286,y,1.8,'ROOM PROGRAMME SCHEDULE','TITLE');y-=8;
    cells.slice(0,18).forEach((c,i)=>{s+=text(286,y,1.55,`${i+1}. ${ascii(c.name).slice(0,18)} ${fmt(c.actualArea,1)}m2`,'A-ANNOTATION');y-=7;});
    s+=text(286,95,1.5,'GROSS CLIPPED ZONE AREA: '+fmt(prog.grossArea,2)+' m2','A-ANNOTATION');
    s+=text(286,87,1.5,'AREA CLOSURE ERROR: '+fmt(prog.closureError,4)+' m2','A-ANNOTATION');
    s+=text(286,75,1.4,'TREEMAP CUTS ARE SCHEMATIC','HOLD');
    s+=text(286,68,1.4,'NO ACTUAL ROOM WALLS IMPLIED','HOLD');
    return finish(s);
  }
  function drawFacadeEdge(project,view,edgeIndex,windows,door) {
    const foot=view.footprint,a=foot[edgeIndex],b=foot[(edgeIndex+1)%foot.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),H=Number(view.totalHeightM),k=Math.min(210/len,170/H),ox=25,oy=55,w=len*k,h=H*k;
    let s=sheetStart(project,'A-302-E'+String(edgeIndex+1).padStart(2,'0'),`FACADE EDGE ${edgeIndex+1} / GENERATED OPENINGS`,'1:'+fmt(1000/k,0),'OPENING SCHEDULE RECONCILED TO LIVE 3D GEOMETRY SCHEDULE · CONCEPT OPENINGS ONLY');
    s+=rect(ox,oy,w,h,'A-OUTLINE');
    for(let f=0;f<=Number(view.floors);f++){const z=f*Number(view.floorHeightM);const yy=oy+z*k;s+=line(ox,yy,ox+w,yy,'A-LEVEL');s+=text(ox+w+3,yy-1,1.35,f===0?'G/EL0':'L'+String(f).padStart(2,'0')+' EL '+fmt(z,2),'A-LEVEL');}
    windows.forEach((o,i)=>{const x=ox+o.t0*w,x2=ox+o.t1*w,y=oy+o.z0*k,hh=(o.z1-o.z0)*k;s+=rect(x,y,x2-x,hh,'A-OPENING');if(hh>7&&x2-x>10)s+=text(x+1,y+hh/2,1.2,'W'+String(i+1).padStart(2,'0'),'A-ANNOTATION');});
    if(door&&String(door.status||'').startsWith('APPLIED')&&Number(door.edgeIndex)===edgeIndex){const t0=.5-Number(door.widthM)/(2*len),t1=.5+Number(door.widthM)/(2*len);s+=rect(ox+t0*w,oy, (t1-t0)*w,Number(door.heightM)*k,'A-OPENING');s+=text(ox+t0*w+1,oy+Number(door.heightM)*k/2,1.6,'D-ENTRY','A-ANNOTATION');}
    s+=dimH(ox,ox+w,oy-8,len,'EDGE LENGTH '+fmt(len,3)+'m');
    s+=text(25,239,1.8,'WINDOW TYPE: '+(windows[0]?.style||'NO WINDOW SCHEDULE'),'A-ANNOTATION');
    s+=text(25,231,1.6,'WINDOW COUNT ON EDGE: '+windows.length,'A-ANNOTATION');
    s+=text(25,223,1.45,'DOOR: '+(door&&String(door.status||'').startsWith('APPLIED')&&Number(door.edgeIndex)===edgeIndex?'GENERATED ENTRY APERTURE':'NO GENERATED DOOR ON THIS EDGE'),'A-ANNOTATION');
    s+=text(25,215,1.35,'Opening location is derived from the same facade generator parameters; verify against project-specific architectural approval.','HOLD');
    return finish(s);
  }
  function drawVertical(project,stair,lift,storeys,floorH) {
    let s=sheetStart(project,'A-501','STAIR / LIFT DIMENSIONAL STUDY','NTS / DIMENSIONS SHOWN','PRELIMINARY DIMENSIONAL STUDY · NOT CODE STAIR DESIGN OR LIFT VENDOR GENERAL ARRANGEMENT');
    s+=text(20,245,2,'STAIR TYPE: '+(stair?.type||'NOT RUN')+' · LIFT TYPE: '+(lift?.type||'NOT RUN'),'A-ANNOTATION');
    if(stair&&[stair.risers,stair.actualRiserMM,stair.treadMM,stair.clearWidthM,stair.planWidthM,stair.planLengthM].every(finite)&&stair.risers>0){
      const px=22,py=75,k=Math.min(130/Math.max(stair.planLengthM,stair.planWidthM),1.7),pw=stair.planWidthM*k,pl=stair.planLengthM*k;
      s+=text(px,225,1.9,'STAIR PLAN ENVELOPE / TYPE '+String(stair.type||'STAIR').toUpperCase(),'TITLE');s+=rect(px,py,pw,pl,'S-FRAME');
      if(stair.flights>1)s+=line(px+pw/2,py,px+pw/2,py+pl,'S-FRAME');
      s+=dimH(px,px+pw,py-7,stair.planWidthM,'PLAN WIDTH '+fmt(stair.planWidthM,3)+'m');
      s+=text(px,py+pl+4,1.5,`CLEAR WIDTH ${fmt(stair.clearWidthM,3)}m · ${stair.risers} RISERS · ${stair.flights} FLIGHTS`,'A-ANNOTATION');
      const sx=180,sy=75,step=3.2,vert=stair.actualRiserMM/1000*step/(stair.treadMM/1000),tread=stair.treadMM/1000*step/(stair.treadMM/1000);let x=sx,y=sy;
      const per=Math.min(Number(stair.treadsPerFlight)||0,48);for(let i=0;i<per;i++){s+=line(x,y,x+tread,y,'S-MEMBER');s+=line(x+tread,y,x+tread,y+vert,'S-MEMBER');x+=tread;y+=vert;}
      s+=text(sx,sy+60,1.6,'STAIR SECTION / ONE FLIGHT REPRESENTATION','TITLE');
      s+=text(sx,sy+49,1.4,`RISER ${fmt(stair.actualRiserMM,1)}mm · TREAD ${fmt(stair.treadMM,0)}mm`,'A-ANNOTATION');
      s+=text(sx,sy+40,1.35,`FLIGHT RUN ${fmt(stair.flightRunM,3)}m · LANDING ${fmt(stair.landingDepthM,3)}m`,'A-ANNOTATION');
      s+=text(sx,sy+31,1.3,'Stringer, slab opening, handrail, guard, fire enclosure and structural support not modelled.','HOLD');
    } else s+=text(22,190,2,'STAIR DETAIL HOLD · RUN CURRENT STAIR ANALYSIS AND ENTER DIMENSIONS','HOLD');
    if(lift&&Number(lift.count)>0&&[lift.shaftWidthM,lift.shaftDepthM,lift.carWidthM,lift.carDepthM].every(v=>finite(v)&&Number(v)>0)){
      const x=285,y=105,k=Math.min(90/lift.shaftWidthM,80/lift.shaftDepthM),sw=lift.shaftWidthM*k,sd=lift.shaftDepthM*k,cw=lift.carWidthM*k,cd=lift.carDepthM*k;
      s+=text(285,225,1.9,'LIFT PLAN / GROSS DIMENSION SCREEN','TITLE');s+=rect(x,y,sw,sd,'S-FRAME');s+=rect(x+(sw-cw)/2,y+(sd-cd)/2,cw,cd,'S-MEMBER');
      s+=text(x,y+sd+5,1.45,`SHAFT ${fmt(lift.shaftWidthM,2)}x${fmt(lift.shaftDepthM,2)}m`,'A-ANNOTATION');
      s+=text(x,y+sd+12,1.4,`CAR ${fmt(lift.carWidthM,2)}x${fmt(lift.carDepthM,2)}m`,'A-ANNOTATION');
      s+=text(x,y-9,1.3,'VENDOR GA / INSTALL CLEARANCE REQUIRED','HOLD');
      s+=text(285,82,1.4,`PIT ${fmt(lift.pitDepthM,2)}m · OVERHEAD ${fmt(lift.overheadM,2)}m · DOOR ${fmt(lift.doorWidthM,2)}m`,'A-ANNOTATION');
      s+=text(285,73,1.3,'Vendor support reactions and manufacturer GA must be independently confirmed.','HOLD');
    } else s+=text(285,190,1.8,'LIFT DETAIL HOLD · SHAFT/CAR INPUTS OR VENDOR GA INCOMPLETE','HOLD');
    return finish(s);
  }
  function drawFrame(project,frame) {
    const bays=Number(frame.bays),levels=Number(frame.storeys),span=Number(frame.spanM),h=Number(frame.storeyHeightM);
    if(!Number.isInteger(bays)||!Number.isInteger(levels)||bays<1||levels<1||!finite(span)||!finite(h)||span<=0||h<=0||!Array.isArray(frame.memberActions))throw new Error('Representative 2D frame report is incomplete.');
    const k=Math.min(210/(bays*span),170/(levels*h)),ox=25,oy=57;let s=sheetStart(project,'S-201','REPRESENTATIVE 2D FRAME ELEVATION','1:'+fmt(1000/k,0),'ONE REGULAR 2D FRAME LINE ONLY · FIRST-ORDER LINEAR ELASTIC · NOT A FULL 3D BUILDING ANALYSIS');
    for(let x=0;x<=bays;x++){const xx=ox+x*span*k;s+=line(xx,oy,xx,oy+levels*h*k,'S-FRAME');s+=text(xx-2,oy-7,1.5,'C'+(x+1),'A-ANNOTATION');}
    for(let y=0;y<=levels;y++){const yy=oy+y*h*k;s+=line(ox,yy,ox+bays*span*k,yy,'S-FRAME');s+=text(ox+bays*span*k+3,yy,1.4,'L'+y,'A-ANNOTATION');}
    for(let x=0;x<bays;x++)for(let y=1;y<=levels;y++)s+=text(ox+x*span*k+span*k/2-5,oy+y*h*k+2,1.3,'B-'+y+'-'+(x+1),'S-MEMBER');
    s+=dimH(ox,ox+bays*span*k,oy-15,bays*span,'TOTAL SPAN '+fmt(bays*span,2)+'m');
    let y=235;s+=text(280,y,1.7,'ANALYSIS SUMMARY','TITLE');y-=8;
    [['Members',frame.memberCount],['Max Ux (m)',fmt(frame.maxHorizontalDisplacementM,6)],['Max drift ratio',fmt(frame.maxInterstoreyDriftRatio,6)],['Free DOF residual',fmt(frame.maxFreeDOFResidual,6)],['Horizontal residual kN',fmt(frame.horizontalEquilibriumResidualKN,6)]].forEach(r=>{s+=text(280,y,1.4,r[0]+': '+r[1],'A-ANNOTATION');y-=7;});
    s+=text(280,181,1.5,'MEMBER ACTION DATA','TITLE');
    (frame.memberActions||[]).slice(0,20).forEach((m,i)=>{y-=7;s+=text(280,y,1.25,`${i+1} ${m.type} L=${fmt(m.lengthM,2)}m Mj=${fmt(m.momentEndKNM?.[1],2)}kNm`,'S-ACTION');});
    s+=text(280,75,1.3,'No diaphragm, torsion, P-Delta, modal, 3D or capacity design in this model.','HOLD');
    return finish(s);
  }
  function drawIsolatedFoundation(project,f) {
    const b=Number(f.preliminarySquareSizeM),t=Number(f.thicknessM),cw=Number(f.columnWidthM),cd=Number(f.columnDepthM);
    if(![b,t,cw,cd].every(v=>finite(v)&&v>0))throw new Error('Isolated footing screen has incomplete dimensions.');
    const k=Math.min(115/b,80/b),x=30,y=100,w=b*k,h=b*k,cover=Number(f.clearCoverMM),dia=Number(f.barDiameterMM),spacing=Number(f.barSpacingMM),count=Number(f.barsEachDirection);let s=sheetStart(project,'S-401','ISOLATED FOOTING / PRELIMINARY SCREEN DETAIL','FIT TO A3','PRELIMINARY BEARING / ECCENTRICITY SCREEN ONLY · REBAR SIZE/SPACING ARE USER-SELECTED INPUTS, NOT DESIGNED');
    s+=text(25,240,1.8,'PLAN / USER-ENTERED BAR GRID','TITLE');s+=rect(x,y,w,h,'S-FOUNDATION');s+=rect(x+(w-cw/b*w)/2,y+(h-cd/b*h)/2,cw/b*w,cd/b*h,'S-FRAME');
    if(Number.isInteger(count)&&count>0&&count<=80&&cover>0&&dia>0){for(let i=0;i<count;i++){const xx=x+(cover/1000/b*w)+(count===1?.5:i/(count-1))*(w-2*cover/1000/b*w);s+=line(xx,y+cover/1000/b*h,xx,y+h-cover/1000/b*h,'S-REBAR');const yy=y+(cover/1000/b*h)+(count===1?.5:i/(count-1))*(h-2*cover/1000/b*h);s+=line(x+cover/1000/b*w,yy,x+w-cover/1000/b*w,yy,'S-REBAR');}}
    s+=text(180,205,1.8,'FOUNDATION INPUT / SCREEN','TITLE');
    [['Plan size',fmt(b,3)+' x '+fmt(b,3)+' m'],['Thickness',fmt(t,3)+' m'],['Column',fmt(cw,3)+' x '+fmt(cd,3)+' m'],['q max / q allow',fmt(f.qMaxKPa,2)+' / '+fmt(f.allowableBearingKPa,2)+' kPa'],['q min',fmt(f.qMinKPa,2)+' kPa'],['Service load',fmt(f.serviceColumnLoadKN,2)+' kN'],['Bars each way',count],['Bar dia / spacing',`Ø${dia} @ ${fmt(spacing,0)} mm`],['Clear cover',fmt(cover,0)+' mm']].forEach((r,i)=>s+=text(180,190-i*8,1.5,r[0]+': '+r[1],'A-ANNOTATION'));
    s+=text(25,75,1.45,'NOT CHECKED: FLEXURE, ONE-WAY SHEAR, PUNCHING, DEVELOPMENT, SETTLEMENT, SLIDING, UPLIFT OR SOIL-STRUCTURE INTERACTION.','HOLD');
    s+=text(25,67,1.35,'This is a preliminary bearing/eccentricity drawing. It is not a footing reinforcement construction detail.','HOLD');
    return finish(s);
  }
  function drawPile(project,p) {
    if(!p?.ready||!Array.isArray(p.positions)||!p.positions.length)throw new Error('Pile drawing source not ready.');
    const capW=Number(p.capWidthM),capD=Number(p.capDepthM),d=Number(p.pileDiameterM);if(![capW,capD,d].every(v=>finite(v)&&v>0))throw new Error('Pile group drawing dimensions invalid.');
    const k=Math.min(120/capW,85/capD),x=25,y=105,w=capW*k,h=capD*k;let s=sheetStart(project,'S-402','AXIAL PILE GROUP / CONCEPT PLAN','FIT TO A3','PRELIMINARY AXIAL COMPRESSION ONLY · CAP REINFORCEMENT / LATERAL / UPLIFT / SETTLEMENT NOT DESIGNED');
    s+=rect(x,y,w,h,'S-FOUNDATION');
    for(const q of p.positions){const px=x+w/2+Number(q.xM)*k,py=y+h/2+Number(q.yM)*k;s+=circle(px,py,d*k/2,'S-FOUNDATION');s+=text(px+2,py+2,1.3,q.id,'A-ANNOTATION');}
    s+=text(180,210,1.8,'PILE GROUP SCREEN','TITLE');
    [['Count',p.pileCount],['Diameter',fmt(d,3)+' m'],['Length',fmt(p.pileLengthM,2)+' m'],['Spacing',fmt(p.pileSpacingM,2)+' m'],['Cap',fmt(capW,2)+' x '+fmt(capD,2)+' m'],['Axial load',fmt(p.serviceColumnLoadKN,2)+' kN'],['Utilization',fmt(p.utilization,3)],['Geotechnical ref',p.geotechnicalReference],['Structural ref',p.structuralReference]].forEach((r,i)=>s+=text(180,195-i*8,1.35,r[0]+': '+r[1],'A-ANNOTATION'));
    s+=text(25,75,1.4,'No pile cap flexure/shear/punching, group settlement, lateral load, uplift, downdrag or structural pile design.','HOLD');
    return finish(s);
  }
  function drawBbsSchedule(project,rows,totalMass) {
    let s=sheetStart(project,'S-501','ENGINEER-ENTERED REBAR TAKE-OFF / BBS SCHEDULE','NTS','QUANTITY TAKE-OFF ONLY · MEMBER CAPACITY AND CODE DETAILING ARE NOT VERIFIED BY THIS SHEET');
    s+=text(20,240,2,'BAR BENDING / CUT-LENGTH INPUT SCHEDULE','TITLE');
    const headers=['MARK','DESCRIPTION','QTY','DIA','CUT LENGTH','TOTAL LENGTH','MASS'];let xs=[20,55,155,180,220,290,355];
    headers.forEach((h,i)=>s+=text(xs[i],222,1.5,h,'TITLE'));
    rows.slice(0,19).forEach((r,i)=>{const y=210-i*8,vals=[r.mark,r.description,r.quantity,r.diameterMM,fmt(r.cutLengthM,3),fmt(r.totalLengthM,2),fmt(r.totalMassKG,2)];vals.forEach((v,j)=>s+=text(xs[j],y,1.35,String(v),'A-ANNOTATION'));});
    s+=text(20,70,1.7,'TOTAL THEORETICAL MASS: '+fmt(totalMass,2)+' kg','A-ANNOTATION');
    s+=text(20,60,1.35,'Confirm member identity, bend shapes, hooks, anchorage, lap, couplers, end-zone spacing, congestion and signed design.','HOLD');
    return finish(s);
  }
  function drawHold(project,no,title,discipline,requirements,footprint) {
    let s=sheetStart(project,no,title,'NOT APPLICABLE',discipline+' DETAIL ON HOLD · NO ROUTING / SIZING / EQUIPMENT GEOMETRY FABRICATED');
    if(validPoly(footprint)){const tr=mapFit([footprint],{x:20,y:70,w:175,h:145});s+=poly(footprint.map(tr),'A-OUTLINE',true);}
    s+=text(225,230,2.2,discipline+' / INPUT REQUIREMENTS','TITLE');
    requirements.forEach((r,i)=>s+=text(225,215-i*11,1.55,'- '+r,'HOLD'));
    s+=text(20,65,1.5,'STATUS: NOT VERIFIED / INPUT REQUIRED','HOLD');
    s+=text(20,56,1.3,'This is a coverage/hold drawing, not a design or a claim of code compliance.','HOLD');
    return finish(s);
  }
  function buildArtifacts(unified, context={}) {
    if(!unified||unified.valid!==true||!unified.geometry||!Array.isArray(unified.geometry.buildingFootprint)||!unified.project)throw new Error('A valid Section 01 canonical building model is required.');
    const project=ascii(unified.project.title||'TERRAVEX'),rev=String(unified.revision||'UNVERSIONED');
    const artifacts=[],gaps=[];
    const push=(name,content,type='text/plain;charset=utf-8',validation='SOURCE_DERIVED_REVIEW_ONLY',source='TERRAVEX v170 source-backed output')=>{
      if(typeof content!=='string'||!content.length)throw new Error('Empty artifact rejected: '+name);
      artifacts.push({name,content,type,validation,source});
    };
    const gap=(discipline,status,source,action)=>{gaps.push({discipline,status,source,action});};
    const report=context.mansionReport||null,reportFresh=report?.analysisFreshAgainstCurrentInputs===true&&report?.modelConsistency?.configurationMatches===true;
    const view=context.live3dView||null,viewFresh=!!view&&view.unifiedModelRevision===unified.revision&&view.unifiedModelValidation?.valid!==false&&footprintMatch(unified,view);
    const room=context.roomBundle||null,sectionModel=context.sectionModel||null;
    const roomFresh=!!room&&room.modelReference===sectionModel&&room.scheduleFresh===true&&Array.isArray(room.floors)&&room.floors.length===Number(unified.project.storeys)&&samePoly(room.footprintPoints,unified.geometry.buildingFootprint);
    const floorRows=[['Floor index','Label','Role','Elevation m','Room programme status','Zone count','Gross programme area m2','Area closure error m2']];
    if(roomFresh){
      for(const f of room.floors){const p=f.program||{};floorRows.push([f.index,f.label,f.role,fmt(f.index*room.floorHeightM,4),p.status||'UNKNOWN',(p.cells||[]).length,fmt(p.roomArea,3),fmt(p.closureError,5)]);
        if(p.ready===true&&Array.isArray(p.cells)&&p.cells.length){
          const name='01-ARCHITECTURE/A-102-F'+String(f.index).padStart(2,'0')+'-ROOM-PROGRAMME-ZONES-R12-MM.dxf';
          push(name,drawFloorSheet(project,unified,room,f),'application/dxf','AC1009_R12 · INSUNITS_MM · CURRENT_MODEL_IDENTITY · SCHEMATIC_AREA_PROGRAMME_NOT_WALL_SET_OUT','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getRoomGeometryBundle() · current Section 01 model');
        } else {
          gap(`Floor ${f.index} room zone drawing`,'HOLD · '+String(p.status||'PROGRAM NOT READY'),p.reason||'Room Geometry Bundle','Re-run current Mansion Studio floor programme and resolve holes / area closure / stale schedule.');
          push('01-ARCHITECTURE/A-102-F'+String(f.index).padStart(2,'0')+'-ROOM-PLAN-HOLD-R12-MM.dxf',drawHold(project,'A-102-F'+String(f.index).padStart(2,'0'),'FLOOR '+f.label+' ROOM PLAN HOLD','ARCHITECTURE',['Current room schedule for this floor','Approved room coordinates / wall centre-lines','Door / window / egress positions','Wall type, thickness and construction build-up'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
        }
      }
      push('02-SCHEDULES/FLOOR-ROOM-PROGRAMME-v170.csv',csv(floorRows),'text/csv;charset=utf-8','CURRENT_FLOOR_BUNDLE_IDENTITY · AREA_PROGRAMME_ONLY','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getRoomGeometryBundle()');
    } else {
      gap('Floor-specific room programme DXF','NOT GENERATED · FLOOR BUNDLE STALE / MISSING / FOOTPRINT MISMATCH','TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getRoomGeometryBundle()','Run Section 01 Calculate & Render and current Mansion Studio floor-programme analysis; do not substitute schematic guessed room positions.');
      push('01-ARCHITECTURE/A-102-FLOOR-ROOM-PLAN-HOLD-R12-MM.dxf',drawHold(project,'A-102','FLOOR ROOM PLAN HOLD','ARCHITECTURE',['Fresh Section 01 model and Mansion Studio room schedule','Approved room coordinates and room boundary geometry','Wall type / thickness / openings','Door swing, fire egress and accessibility review'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
    }

    const openingRows=[['Opening ID','Type','Facade edge index (0-based)','Width m','Height m','Sill z m','Head z m','Style','Geometry source']];
    const openingAudit=viewFresh?compareWindowSchedule(unified,view):{ok:false,reason:'Live 3D geometry revision / footprint / validation does not match current canonical model.'};
    if(openingAudit.ok){
      const foot=view.footprint;
      for(let e=0;e<foot.length;e++){
        const edgeWindows=openingAudit.expected.filter(x=>x.edgeIndex===e),a=foot[e],b=foot[(e+1)%foot.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        edgeWindows.forEach((o,i)=>openingRows.push([`W-E${String(e+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`,'WINDOW',e,fmt(o.widthM,4),fmt(o.heightM,4),fmt(o.sillM,4),fmt(o.headM,4),o.style,'Same generator rules + Live3D schedule reconciliation']));
        push(`01-ARCHITECTURE/A-302-E${String(e+1).padStart(2,'0')}-FACADE-OPENING-ELEVATION-R12-MM.dxf`,drawFacadeEdge(project,view,e,edgeWindows,openingAudit.door),'application/dxf','AC1009_R12 · INSUNITS_MM · OPENING_SCHEDULE_RECONCILED_TO_LIVE3D · CONCEPT_FACADE','TERRAVEX_LIVE_3D_MONITOR.getViewGeometry() + generator rule reconciliation');
      }
      const d=openingAudit.door;
      if(d&&String(d.status||'').startsWith('APPLIED'))openingRows.push([`D-E${String(Number(d.edgeIndex)+1).padStart(2,'0')}-01`,'DOOR',d.edgeIndex,fmt(d.widthM,4),fmt(d.heightM,4),fmt(0,4),fmt(d.heightM,4),'single-leaf','Live3D doorGeometryAudit; generator-centred placement']);
      push('02-SCHEDULES/FACADE-OPENING-SCHEDULE-v170.csv',csv(openingRows),'text/csv;charset=utf-8','LIVE3D_GEOMETRY_AND_OPENING_RULES_MATCHED','TERRAVEX_LIVE_3D_MONITOR.getViewGeometry()');
    } else {
      gap('Facade opening elevations / schedule','HOLD · '+openingAudit.reason,'Live 3D opening schedule, footprint and unified model revision','Recalculate Section 01 / Live 3D and confirm current geometry; openings will not be placed from generic window counts.');
      push('01-ARCHITECTURE/A-302-FACADE-OPENING-DETAIL-HOLD-R12-MM.dxf',drawHold(project,'A-302','FACADE / OPENING DETAIL HOLD','ARCHITECTURE',['Current Live 3D opening schedule with model revision match','Approved window / door type and frame schedule','Sill / lintel / head / jamb construction details','Glass, frame, anchors, flashing and weatherproofing specs'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
    }

    const vertical=report?.vertical||null;
    if(reportFresh&&vertical&&(vertical.stair||vertical.lift)){
      push('01-ARCHITECTURE/A-501-STAIR-LIFT-DIMENSIONAL-STUDY-R12-MM.dxf',drawVertical(project,vertical.stair,vertical.lift,Number(report.project?.levels||0),Number(report.project?.floorHeight||0)),'application/dxf','AC1009_R12 · INSUNITS_MM · CURRENT_MANSION_REPORT · DIMENSIONAL_STUDY_NOT_CODE_DETAIL','TERRAVEX_MANSION_STUDIO.getReport() · fresh vertical analysis');
      const rows=[['System','Parameter','Value','Unit','Status']];
      const st=vertical.stair||{};[['Risers',st.risers,'count'],['Actual riser',st.actualRiserMM,'mm'],['Tread',st.treadMM,'mm'],['Clear width',st.clearWidthM,'m'],['Plan width',st.planWidthM,'m'],['Plan length',st.planLengthM,'m'],['Headroom',st.headroomM,'m']].forEach(x=>rows.push(['STAIR',x[0],x[1]??'NOT AVAILABLE',x[2],st.comparisonStatus||'SCREEN ONLY']));
      const li=vertical.lift||{};[['Count',li.count,'count'],['Shaft width',li.shaftWidthM,'m'],['Shaft depth',li.shaftDepthM,'m'],['Car width',li.carWidthM,'m'],['Car depth',li.carDepthM,'m'],['Pit depth',li.pitDepthM,'m'],['Overhead',li.overheadM,'m'],['Vendor GA complete',li.vendorGAComplete,'boolean']].forEach(x=>rows.push(['LIFT',x[0],x[1]??'NOT AVAILABLE',x[2],li.vendorGAComplete?'REQUIRED INPUTS ENTERED · VENDOR GA STILL REQUIRED':'VENDOR GA INPUTS INCOMPLETE']));
      push('02-SCHEDULES/STAIR-LIFT-DIMENSION-SCHEDULE-v170.csv',csv(rows),'text/csv;charset=utf-8','CURRENT_MANSION_REPORT_FRESH · PRELIMINARY_SCREEN','TERRAVEX_MANSION_STUDIO.getReport().vertical');
    } else {
      gap('Stair / lift dimensional CAD','NOT GENERATED · ANALYSIS NOT FRESH OR NOT RUN','TERRAVEX_MANSION_STUDIO.getReport().vertical','Run current stair/lift dimensional analysis; vendor GA remains mandatory for lift installation detail.');
      push('01-ARCHITECTURE/A-501-STAIR-LIFT-DETAIL-HOLD-R12-MM.dxf',drawHold(project,'A-501','STAIR / LIFT DETAIL HOLD','ARCHITECTURE',['Current stair dimensional and egress screen','Approved stair placement / slab opening and enclosure','Handrail, guard, landing and headroom details','Lift vendor signed GA, pit / overhead, rails, buffers and support reactions'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
    }

    const frame=report?.representativeFrame||null;
    if(reportFresh&&frame&&String(frame.method||'').includes('2D Euler-Bernoulli')&&Array.isArray(frame.memberActions)&&frame.memberActions.length===Number(frame.memberCount)){
      push('03-STRUCTURAL/S-201-REPRESENTATIVE-2D-FRAME-ELEVATION-R12-MM.dxf',drawFrame(project,frame),'application/dxf','AC1009_R12 · INSUNITS_MM · FRESH_2D_FRAME_RESPONSE · NOT_FULL_3D_OR_MEMBER_CAPACITY_DESIGN','TERRAVEX_MANSION_STUDIO.getReport().representativeFrame');
      const rows=[['Member index','Type','Length m','Axial i kN','Axial j kN','Shear i kN','Shear j kN','Moment i kNm','Moment j kNm']];
      frame.memberActions.forEach((m,i)=>rows.push([i+1,m.type,fmt(m.lengthM,5),fmt(m.axialEndKN?.[0],4),fmt(m.axialEndKN?.[1],4),fmt(m.shearEndKN?.[0],4),fmt(m.shearEndKN?.[1],4),fmt(m.momentEndKNM?.[0],4),fmt(m.momentEndKNM?.[1],4)]));
      push('02-SCHEDULES/REPRESENTATIVE-FRAME-MEMBER-ACTIONS-v170.csv',csv(rows),'text/csv;charset=utf-8','CURRENT_MANSION_REPORT_FRESH · MEMBER_ACTION_ORDER_FROM_SOLVER','TERRAVEX_MANSION_STUDIO.solveFrame() · one 2D frame line');
      push('02-SCHEDULES/REPRESENTATIVE-FRAME-STOREY-DRIFT-v170.csv',csv([['Storey','Drift m','Drift ratio'],...(frame.floorDrifts||[]).map(x=>[x.floor,fmt(x.driftM,7),fmt(x.driftRatio,7)])]),'text/csv;charset=utf-8','CURRENT_MANSION_REPORT_FRESH · 2D_FRAME_ONLY','TERRAVEX_MANSION_STUDIO.solveFrame()');
    } else {
      gap('Representative structural frame CAD / action schedule','NOT GENERATED · FRESH 2D FRAME RESULT REQUIRED','TERRAVEX_MANSION_STUDIO.getReport().representativeFrame','Run a current supported representative 2D frame solve; this is not a full building FEM or code design.');
      push('03-STRUCTURAL/S-201-STRUCTURAL-FRAME-ANALYSIS-HOLD-R12-MM.dxf',drawHold(project,'S-201','STRUCTURAL FRAME ANALYSIS HOLD','STRUCTURAL',['Fresh supported representative frame analysis and load combinations','Complete 3D building FEM / diaphragm / torsion model','Member end forces, displacement and drift response','Code-based beam / column strength, stability and serviceability checks'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
    }

    const foundation=report?.foundation||null;
    if(reportFresh&&foundation?.ready&&foundation.type==='isolated'&&String(foundation.status||'').includes('PRELIMINARY BEARING')){
      push('03-STRUCTURAL/S-401-ISOLATED-FOOTING-PRELIMINARY-SCREEN-R12-MM.dxf',drawIsolatedFoundation(project,foundation),'application/dxf','AC1009_R12 · INSUNITS_MM · PRELIMINARY_BEARING_ECCENTRICITY_ONLY · USER_SELECTED_BAR_INPUT','TERRAVEX_MANSION_STUDIO.getReport().foundation');
    } else if(reportFresh&&foundation?.ready&&foundation.type==='piles'&&foundation.pileDrawing?.ready){
      push('03-STRUCTURAL/S-402-AXIAL-PILE-GROUP-CONCEPT-R12-MM.dxf',drawPile(project,foundation.pileDrawing),'application/dxf','AC1009_R12 · INSUNITS_MM · AXIAL_COMPRESSION_CONCEPT_ONLY · NOT_PILE_CAP_DESIGN','TERRAVEX_AUTO_PILE_FOUNDATION_V106.buildDrawingModel()');
    } else {
      gap('Foundation / pile detail DXF','HOLD · NO CURRENT DETAIL-ELIGIBLE FOUNDATION MODEL',foundation?.status||'TERRAVEX_MANSION_STUDIO.getReport().foundation','Provide current geotechnical inputs and verified load basis; pile drawing also requires signed geotechnical/structural references and a supported axial-only layout.');
      push('03-STRUCTURAL/S-401-FOUNDATION-DETAIL-HOLD-R12-MM.dxf',drawHold(project,'S-401','FOUNDATION DETAIL HOLD','GEOTECHNICAL / STRUCTURAL',['Verified borehole / SPT / CPT and groundwater data','Current column / wall support reactions and combinations','Bearing, settlement, sliding, uplift and stability checks','Footing / raft / combined / pile capacity and reinforcement design'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
    }

    const rebar=report?.rebarTakeoff||null;
    if(reportFresh&&rebar?.ready&&Array.isArray(rebar.rows)&&rebar.rows.length){
      push('03-STRUCTURAL/S-501-ENGINEER-ENTERED-REBAR-TAKEOFF-R12-MM.dxf',drawBbsSchedule(project,rebar.rows,rebar.totalMassKG),'application/dxf','AC1009_R12 · INSUNITS_MM · ENGINEER_ENTERED_TAKEOFF_ONLY · NOT_REINFORCEMENT_DESIGN','TERRAVEX_MANSION_STUDIO.getReport().rebarTakeoff');
      push('02-SCHEDULES/ENGINEER-ENTERED-REBAR-TAKEOFF-v170.csv',csv([['Mark','Description','Quantity','Diameter mm','Cut length m','Total length m','Unit mass kg/m','Total mass kg','Remarks'],...rebar.rows.map(r=>[r.mark,r.description,r.quantity,r.diameterMM,fmt(r.cutLengthM,4),fmt(r.totalLengthM,4),fmt(r.unitMassKGM,5),fmt(r.totalMassKG,4),r.remarks])]),'text/csv;charset=utf-8','CURRENT_MANSION_REPORT_FRESH · USER_ENTERED_BAR_TAKEOFF_ONLY','TERRAVEX_MANSION_STUDIO.getReport().rebarTakeoff');
    } else {
      gap('Reinforcement detail / BBS CAD','NOT GENERATED · CURRENT MEMBER BAR INPUT NOT READY','TERRAVEX_MANSION_STUDIO.getReport().rebarTakeoff','Enter member-specific bar geometry and run the reinforcement take-off. This is still not RCC capacity/code design; the linked member-specific detail engine remains separate.');
      push('03-STRUCTURAL/S-501-REINFORCEMENT-BBS-DETAIL-HOLD-R12-MM.dxf',drawHold(project,'S-501','REINFORCEMENT / BBS DETAIL HOLD','STRUCTURAL',['Member-by-member approved RCC design and bar marks','Bar diameter, quantity, cut length, bends and shape codes','Cover, development, anchorage, lap and confinement checks','Independent BNBC / ACI clause-specific reinforcement verification'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');
    }

    const roof=report?.roof||null;
    const roofRows=[['Parameter','Value','Unit','Source classification']];
    if(reportFresh&&roof){[['Roof area',roof.roofAreaM2,'m2'],['Occupied area',roof.occupiedAreaM2,'m2'],['Roof live load',roof.roofLiveLoadKNM2,'kN/m2'],['Distributed roof live load',roof.distributedRoofLiveKN,'kN'],['PV area',roof.pvAreaM2,'m2'],['PV support load',roof.pvSupportDeadLoadKN,'kN'],['Tank volume',roof.waterTankVolumeM3,'m3'],['Tank weight',roof.waterTankWeightKN,'kN'],['Tank footprint',roof.tankFootprintM2,'m2'],['Tank average pressure',roof.tankAverageBearingIntensityKNM2,'kN/m2'],['Green roof area',roof.greenRoofAreaM2,'m2'],['Peak runoff',roof.estimatedPeakRunoffLS,'L/s']].forEach(x=>roofRows.push([x[0],x[1]??'NOT CALCULATED',x[2],'MANSION STUDIO SCREEN · LOCATION NOT PROVIDED']));
      push('02-SCHEDULES/ROOF-SERVICE-LOAD-AND-AREA-SCHEDULE-v170.csv',csv(roofRows),'text/csv;charset=utf-8','CURRENT_ROOF_SCREEN_METRICS_ONLY · NO_LOCATION_PLAN');
    } else gap('Roof services detail plan','NOT GENERATED · ROOF SCREEN NOT RUN OR STALE','TERRAVEX_MANSION_STUDIO.getReport().roof','Run roof analysis and supply located PV/tank/green-roof polygons before a positional layout can be generated.');
    push('01-ARCHITECTURE/A-601-ROOF-SERVICE-COORDINATION-HOLD-R12-MM.dxf',drawHold(project,'A-601','ROOF SERVICE COORDINATION HOLD','ARCHITECTURE / SERVICES',['Located PV, tank, green-roof and equipment polygons','Roof framing and verified support load paths','Drainage falls, outlets, overflow and rainfall design basis','Access, guards, maintenance and fire-clearance requirements'],unified.geometry.buildingFootprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');

    const footprint=unified.geometry.buildingFootprint;
    const holdDiscs=[
      ['M-501','MECHANICAL / HVAC DETAIL HOLD','MECHANICAL',['Room-by-room conditioned zones / loads','Equipment schedule and manufacturer GA','Duct / pipe routes with elevations','Airflow, pressure-drop and equipment sizing','Fire/smoke interfaces and access clearances']],
      ['P-501','PLUMBING / DRAINAGE DETAIL HOLD','PLUMBING',['Fixture schedule / demand basis','Water supply and drainage network coordinates','Pipe diameter, material and design flow','Pump / tank / valve / cleanout schedules','Invert levels, slopes and discharge approvals']],
      ['E-501','ELECTRICAL / LIGHTING DETAIL HOLD','ELECTRICAL',['Electrical load schedule and demand factors','DB / SLD / circuit and protective-device data','Cable route, conductor, installation method','Voltage-drop / fault / earthing calculations','Lighting layout and photometric results']],
      ['F-501','FIRE PROTECTION / LIFE SAFETY DETAIL HOLD','FIRE / LIFE SAFETY',['Adopted fire code and approved occupancy','Hydraulic calculations and water supply','Sprinkler / hydrant / hose reel network geometry','Fire pump / alarm / detection equipment schedule','Egress, travel distance, exit width and smoke design']]
    ];
    for(const d of holdDiscs)push(`04-MEP-FIRE/${d[0]}-${cleanName(d[1])}-R12-MM.dxf`,drawHold(project,d[0],d[1],d[2],d[3],footprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET · NO_UNVERIFIED_ROUTING_OR_SIZING','No current discipline-specific verified solver/route geometry exposed by source APIs');
    const additionalHolds=[
      ['A-502','WALL / DOOR / WINDOW CONSTRUCTION DETAIL HOLD','ARCHITECTURE',['Approved wall build-up and thickness / material layers','Door / window frame, hardware, anchor and lintel details','Sill, jamb, head, flashing and water-stop details','Acoustic, thermal, fire-rating and weatherproofing specs']],
      ['S-502','SLAB / SHEAR WALL / MEMBER REBAR DETAIL HOLD','STRUCTURAL',['Complete 3D structural FEM and design force envelopes','Slab two-way action, punching shear and serviceability','Beam / column / shear-wall strength and ductile detailing','Approved bar placement, anchorage, lap and joint congestion']],
      ['B-501','NATIVE BIM / IFC COORDINATION HOLD','BIM / COORDINATION',['Semantic architectural / structural / MEP element model','Stable element IDs, levels, grids and property sets','IFC export, schema validation and round-trip test','Clash detection, issue ownership and closure evidence']],
      ['G-501','SURVEY / CRS / DATUM CONTROL HOLD','SURVEY',['Signed boundary survey and survey-control observations','CRS / datum / benchmark definitions and units','Coordinate closure, traverse and level adjustment evidence','Approved local project origin / grid transformation']],
      ['C-501','CONSTRUCTION ISSUE / APPROVAL HOLD','CONSTRUCTION ISSUE',['Responsible discipline engineer checks and signatures','Approved code edition, authority and project specifications','Independent design check and closed review comments','Authority / client issue status and revision control']]
    ];
    additionalHolds.forEach(d=>push(`05-ADDITIONAL-HOLDS/${d[0]}-${cleanName(d[1])}-R12-MM.dxf`,drawHold(project,d[0],d[1],d[2],d[3],footprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET','Missing authoritative source model / approval evidence'));
    if(foundation?.type==='raft'||foundation?.type==='combined')push('03-STRUCTURAL/S-403-RAFT-COMBINED-FOUNDATION-HOLD-R12-MM.dxf',drawHold(project,'S-403','RAFT / COMBINED FOUNDATION DETAIL HOLD','GEOTECHNICAL / STRUCTURAL',['Foundation placement coordinates and support reactions','Soil-structure interaction / bearing-pressure distribution','Flexure, one-way shear, punching and settlement checks','Reinforcement layout, anchorage and construction joints'],footprint),'application/dxf','AC1009_R12 · INSUNITS_MM · EXPLICIT_HOLD_SHEET');

    gap('Mechanical / HVAC routed design','NOT VERIFIED · HOLD SHEET INCLUDED','No verified HVAC loads, routes, sizing or equipment source model','Connect HVAC load and network solver, equipment GA and clash validation before generating routed CAD.');
    gap('Plumbing / drainage routed design','NOT VERIFIED · HOLD SHEET INCLUDED','No verified pipe network, flow sizing or invert coordinate model','Connect plumbing/hydraulic calculations, pipe network coordinates and invert levels.');
    gap('Electrical / lighting design','NOT VERIFIED · HOLD SHEET INCLUDED','No validated electrical load, cable, fault or photometric model','Connect electrical load, SLD, cable sizing, short-circuit, earthing and lighting engines.');
    gap('Fire protection / life-safety design','NOT VERIFIED · HOLD SHEET INCLUDED','No verified hydraulic network and adopted-code egress/compartment model','Connect fire hydraulics, sprinkler/hydrant geometry, alarm and egress verification.');
    gap('Native BIM / IFC model','NOT GENERATED · NO NATIVE BIM AUTHORING API','Current source exposes CAD/mesh and discipline reports, not a complete semantic IFC model','Implement/validate native semantic BIM export and round-trip acceptance before claiming IFC deliverable.');
    gap('Door/window hardware, wall assembly and construction sections','PARTIAL · OPENING APERTURES ONLY','Live3D opening schedule contains geometric width/height/sill/head; no wall assembly, frame, hardware, lintel or sill construction spec','Supply architect-approved wall build-up, frame types, anchorage and hardware details.');
    gap('Structural slab / shear wall / beam-column reinforcement drawings','NOT VERIFIED · HOLD / SOURCE LIMIT','Representative 2D frame and user-entered BBS do not provide full 3D member geometry/capacity','Connect complete 3D FEM and code-based member design, then map member-specific approved bar schedules.');
    gap('Real AutoCAD desktop / plotted sheet acceptance','NOT TESTED IN THIS ENVIRONMENT','R12 DXF parser and syntax checks only','Open each drawing in target AutoCAD/Autodesk desktop versions, inspect units, fonts, lineweights and plot preview.');

    const coverage=[['Discipline / deliverable','Status','Source / calculation basis','Required action'] ,...coverageRows(gaps)];
    push('05-REGISTERS/DISCIPLINE-DETAIL-COVERAGE-AND-HOLDS-v170.csv',csv(coverage),'text/csv;charset=utf-8','EXPLICIT_GENERATED_VS_HOLD_STATUS');
    push('05-REGISTERS/SOURCE-DETAIL-EVIDENCE-v170.json',JSON.stringify({schema:'terravex.engineering-discipline-detailing.v170',version:VERSION,generatedAt:new Date().toISOString(),canonicalRevision:rev,project,checks:{reportFresh,roomFresh,live3dViewFresh:viewFresh,facadeOpeningScheduleMatched:openingAudit.ok},sourceAvailability:{roomBundle:!!room,live3dView:!!view,mansionReport:!!report,reinforcementPackage:!!context.reinforcementPackage,reinforcementStatus:context.reinforcementStatus||null},artifacts:artifacts.map(a=>({path:a.name,type:a.type,validation:a.validation,source:a.source,bytes:new TextEncoder().encode(a.content).length})),gaps,notice:'Source-derived drawings reflect only supplied model geometry and saved analysis. Schematic/programme geometry is labelled. HOLD sheets are not design outputs. No construction approval or 90% accuracy claim is made.'},null,2)+'\n','application/json;charset=utf-8','CURRENT_MODEL_REVISION_AND_SOURCE_GATE_SNAPSHOT');
    push('README-DISCIPLINE-DETAILING-v170.html',makeReadme(project,rev,artifacts,gaps),'text/html;charset=utf-8','HTML_README_SCOPE_AND_HOLDS');
    push('05-REGISTERS/DRAWING-INDEX-v170.csv',csv([['Drawing No','Title','Path','Classification'],...artifacts.filter(a=>/\.dxf$/i.test(a.name)).map(a=>[a.name.split('/').pop().slice(0,12),a.name.split('/').pop().replace(/-R12-MM\.dxf$/i,''),a.name,a.validation])]),'text/csv;charset=utf-8','GENERATED_DRAWINGS_AND_HOLD_SHEETS_INDEX');
    const summary={version:VERSION,modelRevision:rev,artifactCount:artifacts.length,dxfCount:artifacts.filter(a=>/\.dxf$/i.test(a.name)).length,gapCount:gaps.length,checks:{reportFresh,roomFresh,live3dViewFresh:viewFresh,facadeOpeningScheduleMatched:openingAudit.ok},sourceBasis:'Section 01 canonical model + current Mansion Studio report + Floor Coordination room bundle + Live 3D opening schedule',classification:'SOURCE-DERIVED / CONCEPT / PRELIMINARY SCREEN / HOLD AS STATED',additiveOnly:true};
    return {version:VERSION,modelRevision:rev,artifacts,gaps,summary};
  }
  function coverageRows(gaps){return gaps.map(g=>[g.discipline,g.status,g.source,g.action]);}
  function makeReadme(project,rev,artifacts,gaps){
    const a=artifacts.filter(x=>/\.dxf$/i.test(x.name)).map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.validation)}</td></tr>`).join('');
    const g=gaps.map(x=>`<tr><td>${esc(x.discipline)}</td><td>${esc(x.status)}</td><td>${esc(x.action)}</td></tr>`).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX v170 discipline detail supplement</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1100px;margin:28px auto;padding:0 20px;color:#1a2e3b}table{width:100%;border-collapse:collapse}td,th{border:1px solid #cbd6dc;padding:7px;text-align:left}h1,h2{color:#14536a}.warning{background:#fff1d6;padding:12px;border-left:4px solid #bd812d}</style></head><body><h1>TERRAVEX / DISCIPLINE DETAIL CAD SUPPLEMENT v170</h1><p>Project: ${esc(project)} · Canonical revision: ${esc(rev)} · Author: MADE BY ABDULLAH AL RAFI</p><div class="warning"><b>Important:</b> This additive package supplements, and does not replace, existing v169, structural, field, BBS or BOQ outputs. Room zones remain schematic area-programme geometry. Stair/lift/foundation outputs are preliminary dimensional or screening drawings. MEP / electrical / plumbing / fire sheets are HOLD sheets only. This is not an approved-for-construction set.</div><h2>Generated DXF drawings</h2><table><tr><th>File</th><th>Validation / classification</th></tr>${a}</table><h2>Open items / gated deliverables</h2><table><tr><th>Discipline</th><th>Status</th><th>Required action</th></tr>${g}</table><h2>CAD limitations</h2><ul><li>Files are ASCII DXF R12 (AC1009) with INSUNITS millimetres.</li><li>A3 is a model-space sheet frame, not a preconfigured paper-space Layout.</li><li>Graphic dimensions are LINE/TEXT, not associative DIMENSION entities.</li><li>DXF parser/syntax verification does not prove AutoCAD desktop plotting or engineering correctness.</li><li>Current outputs preserve source limitations and do not infer missing wall/MEP/fire/structural construction data.</li><li>Qualified discipline professionals must verify and approve all project drawings before construction.</li></ul></body></html>`;
  }
  return {version:VERSION,buildArtifacts,compareWindowSchedule,drawFloorSheet,drawFacadeEdge,drawVertical,drawFrame,drawIsolatedFoundation,drawPile,drawBbsSchedule,drawHold};
});
