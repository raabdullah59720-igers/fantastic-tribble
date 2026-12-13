/* TERRAVEX v171.0.0 — Consolidated Engineering CAD Master Engine.
 * Adds source-gated R2000 DXF sheets and discipline registers to the existing output package.
 * Uses the current Section 01 canonical model and the existing v92/v97/v98/v99/v111/v113/v164/v170 providers.
 * It is an output/validation integration layer, NOT a new 3D FEM, full RCC/steel, geotechnical, MEP/fire or BIM solver.
 * All output paths are new and collision-safe. No existing artifact is replaced or deleted.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.TERRAVEX_ENGINEERING_CAD_MASTER_V171=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(){
  'use strict';
  const VERSION='171.0.0', FOLDER='11-CAD-MASTER-DETAILING-v171/';
  const LAYERS=[
    ['0',7],['A-SITE',8],['A-FOOTPRINT',4],['A-ROOM-ZONE',3],['A-ROOM',3],['A-WALL',7],['A-DOOR',2],['A-WINDOW',4],['A-STAIR',6],['A-LIFT',5],['A-ROOF',3],['A-SLAB',8],['A-OPENING',5],['A-LEVEL',8],['A-DIM',2],['A-TEXT',7],['A-GRID',8],
    ['S-FRAME',1],['S-NODE',3],['S-SUPPORT',6],['S-LOAD',1],['S-ACTION',4],['S-CHECK',1],['S-FOUNDATION',5],['S-REBAR',2],
    ['M-HOLD',1],['P-HOLD',1],['E-HOLD',1],['F-HOLD',1],['B-ISSUE',6],['TITLE',7],['NOTE',8],['HOLD',1]
  ];
  const finite=v=>typeof v==='number'?Number.isFinite(v):v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const n=v=>Number(v);
  const esc=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[²³×–—Ø°]/g,c=>({'²':'2','³':'3','×':'x','–':'-','—':'-','Ø':'D','°':' deg'}[c])).replace(/[^\x20-\x7E]/g,' ').replace(/[\r\n\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,220);
  const fmt=(v,d=3)=>finite(v)?Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'N/A';
  const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const toCsv=rows=>'\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
  const validPoly=p=>Array.isArray(p)&&p.length>=3&&p.every(q=>Array.isArray(q)&&q.length>=2&&finite(q[0])&&finite(q[1]));
  const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=n(q[0])*n(r[1])-n(r[0])*n(q[1]);}return Math.abs(a/2);};
  const perimeter=p=>p.reduce((s,q,i)=>s+Math.hypot(n(p[(i+1)%p.length][0])-n(q[0]),n(p[(i+1)%p.length][1])-n(q[1])),0);
  const bounds=p=>({minX:Math.min(...p.map(q=>n(q[0]))),maxX:Math.max(...p.map(q=>n(q[0]))),minY:Math.min(...p.map(q=>n(q[1]))),maxY:Math.max(...p.map(q=>n(q[1])))});
  function pointInPoly(pt,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];if(((n(a[1])>pt[1])!==(n(b[1])>pt[1]))&&(pt[0]<(n(b[0])-n(a[0]))*(pt[1]-n(a[1]))/((n(b[1])-n(a[1]))||1e-30)+n(a[0])))inside=!inside;}return inside;}
  function polyValidInFootprint(poly,foot){return validPoly(poly)&&area(poly)>1e-8&&area(poly)<=area(foot)*1.02&&poly.every(p=>pointInPoly([n(p[0]),n(p[1])],foot));}
  function csvArtifact(name,rows,source,validation='SOURCE_DERIVED_SCHEDULE'){return {name,content:toCsv(rows),type:'text/csv;charset=utf-8',source,validation};}
  function jsonArtifact(name,obj,source,validation='SOURCE_EVIDENCE_JSON'){return {name,content:JSON.stringify(obj,null,2)+'\n',type:'application/json;charset=utf-8',source,validation};}
  function flattenEvidence(value,prefix='',rows=[],depth=0,limit=1200){
    if(rows.length>=limit||depth>6)return rows;
    if(value===null||value===undefined||typeof value!=='object'){
      if(value!==undefined)rows.push([prefix||'value',typeof value==='number'&&!Number.isFinite(value)?'NON_FINITE':String(value)]);
      return rows;
    }
    if(Array.isArray(value)){
      rows.push([prefix+'[].count',String(value.length)]);
      value.slice(0,250).forEach((item,i)=>flattenEvidence(item,`${prefix}[${i}]`,rows,depth+1,limit));
      if(value.length>250)rows.push([prefix,'TRUNCATED_ARRAY_ITEMS '+(value.length-250)]);
      return rows;
    }
    for(const [key,item] of Object.entries(value)){
      if(rows.length>=limit)break;
      if(/^(mesh|vertices|faces|triangles|buffers|geometryBuffer|rawImage|imageData)$/i.test(key))continue;
      flattenEvidence(item,prefix?prefix+'.'+key:key,rows,depth+1,limit);
    }
    return rows;
  }
  function sourceStateArtifacts(push,code,state,source,canonicalRevision){
    if(!state||typeof state!=='object')return;
    const payload={version:state.version||null,canonicalRevision:canonicalRevision||null,sourceStateRelation:'SOURCE MODULE SNAPSHOT ONLY · NOT PROVEN TO MATCH THE CANONICAL BUILDING REVISION',result:state.result??null,report:state.report??null,tab:state.tab??null};
    const meaningful=payload.result!==null||payload.report!==null;
    if(!meaningful)return;
    const base=String(code).toUpperCase();
    push(`03-STRUCTURAL/${base}-SOURCE-RESULT-v171.json`,JSON.stringify(payload,null,2)+'\n','application/json;charset=utf-8',source,'SOURCE_MODULE_SNAPSHOT · MODEL_REVISION_NOT_RECONCILED · LIMITED_SCOPE_NOT_APPROVAL');
    const rows=[['Field','Value'],...flattenEvidence(payload,base,[],0,1200)];
    push(`03-STRUCTURAL/${base}-SOURCE-RESULT-REGISTER-v171.csv`,toCsv(rows),'text/csv;charset=utf-8',source,'FLATTENED_SOURCE_RESULT_REGISTER · LIMITED_SCOPE_NOT_APPROVAL');
  }

  // Minimal AC1015 writer with real table/record handles and native aligned DIMENSION entities.
  class Dxf2000 {
    constructor(title,project,revision='171.0.0'){
      this.title=esc(title);this.project=esc(project);this.revision=revision;this.entities=[];this.dimBlocks=[];this.ext={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
      this.H=0x20;this.modelRec='7';this.paperRec='8';this.layerHandles={};this.dimIndex=0;
    }
    h(){return (this.H++).toString(16).toUpperCase();}
    pair(c,v){return `${c}\n${v}\n`;}
    bump(x,y,z=0){if(![x,y,z].every(Number.isFinite))throw new Error('CAD coordinate contains non-finite value.');this.ext.minX=Math.min(this.ext.minX,x);this.ext.maxX=Math.max(this.ext.maxX,x);this.ext.minY=Math.min(this.ext.minY,y);this.ext.maxY=Math.max(this.ext.maxY,y);this.ext.minZ=Math.min(this.ext.minZ,z);this.ext.maxZ=Math.max(this.ext.maxZ,z);}
    ent(type,layer,body){const p=this.pair;let s=p(0,type)+p(5,this.h())+p(330,this.modelRec)+p(100,'AcDbEntity')+p(8,layer||'0')+body;this.entities.push(s);return s;}
    line(x1,y1,x2,y2,layer='A-TEXT',z1=0,z2=0){[x1,y1,x2,y2,z1,z2].forEach(Number);this.bump(x1,y1,z1);this.bump(x2,y2,z2);return this.ent('LINE',layer,this.pair(100,'AcDbLine')+this.pair(10,x1)+this.pair(20,y1)+this.pair(30,z1)+this.pair(11,x2)+this.pair(21,y2)+this.pair(31,z2));}
    text(x,y,height,value,layer='A-TEXT',z=0,rotation=0){if(![x,y,height,z,rotation].every(Number.isFinite)||height<=0)return;this.bump(x,y,z);return this.ent('TEXT',layer,this.pair(100,'AcDbText')+this.pair(10,x)+this.pair(20,y)+this.pair(30,z)+this.pair(40,height)+this.pair(1,esc(value))+this.pair(50,rotation)+this.pair(7,'Standard')+this.pair(72,0)+this.pair(73,0));}
    circle(x,y,r,layer='A-NODE',z=0){if(!(r>0))return;this.bump(x-r,y-r,z);this.bump(x+r,y+r,z);return this.ent('CIRCLE',layer,this.pair(100,'AcDbCircle')+this.pair(10,x)+this.pair(20,y)+this.pair(30,z)+this.pair(40,r));}
    poly(points,layer='A-FOOTPRINT',closed=true,z=0){if(!Array.isArray(points)||points.length<2||!points.every(p=>Array.isArray(p)&&p.length>=2&&finite(p[0])&&finite(p[1])))throw new Error('Invalid polyline source geometry.');points.forEach(p=>this.bump(n(p[0]),n(p[1]),z));let s=this.pair(100,'AcDbPolyline')+this.pair(90,points.length)+this.pair(70,closed?1:0)+this.pair(38,z);for(const p of points)s+=this.pair(10,n(p[0]))+this.pair(20,n(p[1]));return this.ent('LWPOLYLINE',layer,s);}
    face3d(a,b,c,d,layer='A-FOOTPRINT'){[a,b,c,d].forEach(p=>this.bump(p[0],p[1],p[2]));let s=this.pair(100,'AcDbFace');[[10,a],[11,b],[12,c],[13,d]].forEach(([code,p])=>{s+=this.pair(code,p[0])+this.pair(code+10,p[1])+this.pair(code+20,p[2]);});return this.ent('3DFACE',layer,s);}
    arrow(x1,y1,x2,y2,layer='S-LOAD'){this.line(x1,y1,x2,y2,layer);const a=Math.atan2(y2-y1,x2-x1),L=Math.max(180,Math.hypot(x2-x1,y2-y1)*.22);this.line(x2,y2,x2-L*Math.cos(a-.35),y2-L*Math.sin(a-.35),layer);this.line(x2,y2,x2-L*Math.cos(a+.35),y2-L*Math.sin(a+.35),layer);}
    dim(p1,p2,offset=800,layer='A-DIM'){
      const x1=n(p1[0]),y1=n(p1[1]),x2=n(p2[0]),y2=n(p2[1]),dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy);if(!(L>1e-6))return;
      const nx=-dy/L,ny=dx/L,d1=[x1+nx*offset,y1+ny*offset],d2=[x2+nx*offset,y2+ny*offset],mid=[(d1[0]+d2[0])/2,(d1[1]+d2[1])/2],angle=Math.atan2(dy,dx)*180/Math.PI;
      this.line(x1,y1,d1[0],d1[1],layer);this.line(x2,y2,d2[0],d2[1],layer);this.line(d1[0],d1[1],d2[0],d2[1],layer);
      const tick=180,ta=angle*Math.PI/180+Math.PI/4;[d1,d2].forEach(q=>this.line(q[0]-Math.cos(ta)*tick/2,q[1]-Math.sin(ta)*tick/2,q[0]+Math.cos(ta)*tick/2,q[1]+Math.sin(ta)*tick/2,layer));
      const blockName='*D'+(++this.dimIndex),blockRec=this.h(),dimHandle=this.h(),blockHandle=this.h(),endHandle=this.h(),p=this.pair;
      let ents='';
      const addBlockLine=(a,b)=>{ents+=p(0,'LINE')+p(5,this.h())+p(330,blockRec)+p(100,'AcDbEntity')+p(8,layer)+p(100,'AcDbLine')+p(10,a[0])+p(20,a[1])+p(30,0)+p(11,b[0])+p(21,b[1])+p(31,0);};
      addBlockLine([x1,y1],d1);addBlockLine([x2,y2],d2);addBlockLine(d1,d2);
      [d1,d2].forEach(q=>addBlockLine([q[0]-Math.cos(ta)*tick/2,q[1]-Math.sin(ta)*tick/2],[q[0]+Math.cos(ta)*tick/2,q[1]+Math.sin(ta)*tick/2]));
      ents+=p(0,'TEXT')+p(5,this.h())+p(330,blockRec)+p(100,'AcDbEntity')+p(8,layer)+p(100,'AcDbText')+p(10,mid[0])+p(20,mid[1]+240)+p(30,0)+p(40,220)+p(1,fmt(L,0)+' mm')+p(50,angle)+p(7,'Standard')+p(72,1)+p(11,mid[0])+p(21,mid[1]+240)+p(31,0)+p(100,'AcDbText');
      let de=p(0,'DIMENSION')+p(5,dimHandle)+p(330,this.modelRec)+p(100,'AcDbEntity')+p(8,layer)+p(100,'AcDbDimension')+p(2,blockName)+p(3,'Standard')+p(10,mid[0])+p(20,mid[1])+p(30,0)+p(11,mid[0])+p(21,mid[1]+240)+p(31,0)+p(70,33)+p(71,5)+p(1,fmt(L,0)+' mm')+p(42,L)+p(100,'AcDbAlignedDimension')+p(13,x1)+p(23,y1)+p(33,0)+p(14,x2)+p(24,y2)+p(34,0)+p(50,angle)+p(100,'AcDbRotatedDimension');
      this.entities.push(de);
      this.dimBlocks.push({name:blockName,record:blockRec,blockHandle,endHandle,entities:ents});
      this.bump(d1[0],d1[1]);this.bump(d2[0],d2[1]);
    }
    titleBlock(notes='MODEL DERIVED · REVIEW REQUIRED'){
      const bx=0,by=0,w=8200,h=2400;
      this.line(bx,by,bx+w,by,'TITLE');this.line(bx+w,by,bx+w,by+h,'TITLE');this.line(bx+w,by+h,bx,by+h,'TITLE');this.line(bx,by+h,bx,by,'TITLE');
      this.text(250,1900,420,'TERRAVEX / ENGINEERING & ARCHITECTURE FEASIBILITY STUDIO','TITLE');
      this.text(250,1350,300,'PROJECT: '+this.project,'TITLE');this.text(250,850,260,'DRAWING: '+this.title,'TITLE');
      this.text(250,380,220,'REV '+this.revision+' | UNITS: mm | AUTHOR: MADE BY ABDULLAH AL RAFI','TITLE');
      this.text(250,-380,190,notes,'HOLD');
    }
    finish(){
      const p=this.pair,h=this.h.bind(this),table=(name,owner,records,countCode=70)=>p(0,'TABLE')+p(2,name)+p(5,owner)+p(330,'0')+p(100,'AcDbSymbolTable')+p(countCode,records.length)+records.join('')+p(0,'ENDTAB');
      const handles={ltype:'2',layer:'3',style:'4',dimstyle:'5',block:'6'};
      let ltypeRec=p(0,'LTYPE')+p(5,h())+p(330,handles.ltype)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbLinetypeTableRecord')+p(2,'CONTINUOUS')+p(70,0)+p(3,'Solid line')+p(72,65)+p(73,0)+p(40,0);
      let layerRec='';for(const [name,color] of LAYERS){layerRec+=p(0,'LAYER')+p(5,h())+p(330,handles.layer)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbLayerTableRecord')+p(2,name)+p(70,0)+p(62,color)+p(6,'CONTINUOUS');}
      const styleRec=p(0,'STYLE')+p(5,h())+p(330,handles.style)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbTextStyleTableRecord')+p(2,'Standard')+p(70,0)+p(40,0)+p(41,1)+p(50,0)+p(71,0)+p(42,250)+p(3,'txt')+p(4,'');
      const dimStyleRec=p(0,'DIMSTYLE')+p(105,h())+p(330,handles.dimstyle)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbDimStyleTableRecord')+p(2,'Standard')+p(70,0)+p(3,' mm')+p(4,'')+p(40,1)+p(41,180)+p(42,100)+p(43,3.75)+p(44,100)+p(140,250)+p(141,250)+p(144,.001)+p(145,0)+p(146,1)+p(147,.625)+p(71,0)+p(72,0)+p(73,0)+p(74,0)+p(75,0)+p(76,0)+p(77,1)+p(78,8)+p(170,0)+p(171,0)+p(172,0)+p(173,0)+p(174,0)+p(175,0)+p(176,0)+p(177,0)+p(178,0);
      const allBlocks=[{name:'*Model_Space',record:this.modelRec,blockHandle:h(),endHandle:h(),entities:''},{name:'*Paper_Space',record:this.paperRec,blockHandle:h(),endHandle:h(),entities:''},...this.dimBlocks];
      const blockRecords=allBlocks.map(b=>p(0,'BLOCK_RECORD')+p(5,b.record)+p(330,handles.block)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbBlockTableRecord')+p(2,b.name)+p(70,0)).join('');
      let header=p(0,'SECTION')+p(2,'HEADER')+p(9,'$ACADVER')+p(1,'AC1015')+p(9,'$DWGCODEPAGE')+p(3,'ANSI_1252')+p(9,'$INSUNITS')+p(70,4)+p(9,'$MEASUREMENT')+p(70,1)+p(9,'$HANDSEED')+p(5,'FFFFFF')+p(9,'$LUNITS')+p(70,2)+p(9,'$LUPREC')+p(70,0)+p(9,'$DIMTXT')+p(40,250)+p(9,'$DIMASZ')+p(40,180)+p(9,'$DIMEXO')+p(40,100)+p(9,'$DIMEXE')+p(40,100)+p(9,'$DIMGAP')+p(40,80)+p(9,'$DIMDEC')+p(70,0)+p(9,'$DIMPOST')+p(3,' mm')+p(9,'$EXTMIN')+p(10,Number.isFinite(this.ext.minX)?this.ext.minX:0)+p(20,Number.isFinite(this.ext.minY)?this.ext.minY:0)+p(30,Number.isFinite(this.ext.minZ)?this.ext.minZ:0)+p(9,'$EXTMAX')+p(10,Number.isFinite(this.ext.maxX)?this.ext.maxX:1)+p(20,Number.isFinite(this.ext.maxY)?this.ext.maxY:1)+p(30,Number.isFinite(this.ext.maxZ)?this.ext.maxZ:0)+p(0,'ENDSEC');
      const tables=p(0,'SECTION')+p(2,'TABLES')+table('LTYPE',handles.ltype,[ltypeRec])+table('LAYER',handles.layer,[...LAYERS].map((_,i)=>layerRec.match(/0\nLAYER[\s\S]*?(?=0\nLAYER|$)/g)?.[i]||'').filter(Boolean))+table('STYLE',handles.style,[styleRec])+table('DIMSTYLE',handles.dimstyle,[dimStyleRec],70)+table('BLOCK_RECORD',handles.block,allBlocks.map(b=>blockRecords.match(/0\nBLOCK_RECORD[\s\S]*?(?=0\nBLOCK_RECORD|$)/g)?.[allBlocks.indexOf(b)]||'').filter(Boolean))+p(0,'ENDSEC');
      // Rebuild table strings directly to avoid regex splitting edge cases.
      const layerTable=table('LAYER',handles.layer,LAYERS.map(([name,color])=>p(0,'LAYER')+p(5,h())+p(330,handles.layer)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbLayerTableRecord')+p(2,name)+p(70,0)+p(62,color)+p(6,'CONTINUOUS')));
      const blockTable=table('BLOCK_RECORD',handles.block,allBlocks.map(b=>p(0,'BLOCK_RECORD')+p(5,b.record)+p(330,handles.block)+p(100,'AcDbSymbolTableRecord')+p(100,'AcDbBlockTableRecord')+p(2,b.name)+p(70,0)));
      const tableSection=p(0,'SECTION')+p(2,'TABLES')+table('LTYPE',handles.ltype,[ltypeRec])+layerTable+table('STYLE',handles.style,[styleRec])+table('DIMSTYLE',handles.dimstyle,[dimStyleRec],70)+blockTable+p(0,'ENDSEC');
      let blocks=p(0,'SECTION')+p(2,'BLOCKS');
      for(const b of allBlocks){blocks+=p(0,'BLOCK')+p(5,b.blockHandle)+p(330,b.record)+p(100,'AcDbEntity')+p(8,'0')+p(100,'AcDbBlockBegin')+p(2,b.name)+p(70,0)+p(10,0)+p(20,0)+p(30,0)+p(3,b.name)+p(1,'')+b.entities+p(0,'ENDBLK')+p(5,b.endHandle)+p(330,b.record)+p(100,'AcDbEntity')+p(8,'0')+p(100,'AcDbBlockEnd');}
      blocks+=p(0,'ENDSEC');
      const entitySection=p(0,'SECTION')+p(2,'ENTITIES')+this.entities.join('')+p(0,'ENDSEC');
      return header+tableSection+blocks+entitySection+p(0,'EOF');
    }
  }
  function newDxf(title,project,notes){const d=new Dxf2000(title,project);if(notes)d.text(0,-600,180,notes,'HOLD');return d;}
  function addHeader(d,title,project,classification){const y=Math.max(12000,(Number.isFinite(d.ext.maxY)?d.ext.maxY:0)+3000);d.text(0,y,520,'TERRAVEX / '+title,'TITLE');d.text(0,y-700,320,'PROJECT: '+project+' | REV v171.0.0 | MADE BY ABDULLAH AL RAFI','TITLE');d.text(0,y-1250,260,classification,'HOLD');}
  function addHoldDxf(project,sheet,title,discipline,required){const d=newDxf(title,project);d.rectDummy=null;d.text(0,0,500,'TERRAVEX / '+sheet+' / '+title,'TITLE');d.text(0,-800,300,'STATUS: NOT VERIFIED / INPUT REQUIRED','HOLD');d.text(0,-1350,220,'DISCIPLINE: '+discipline,'TITLE');let y=-2200;required.forEach((x,i)=>{d.text(0,y,190,(i+1)+'. '+x,'HOLD');y-=520;});d.text(0,y-300,180,'No construction geometry or design capacity is invented by this sheet.','HOLD');return d.finish();}
  function buildSite(unified,project){const g=unified.geometry,site=g.siteBoundary,foot=g.buildingFootprint;if(!validPoly(site)||!validPoly(foot))throw new Error('Current site / footprint geometry is invalid.');const d=newDxf('A-001 SITE + BUILDING FOOTPRINT SET-OUT',project);const mm=p=>[n(p[0])*1000,n(p[1])*1000];d.poly(site.map(mm),'A-SITE',true);d.poly(foot.map(mm),'A-FOOTPRINT',true);site.forEach((p,i)=>{const q=mm(p);d.circle(q[0],q[1],120,'A-SITE');d.text(q[0]+160,q[1]+160,180,'S'+(i+1),'A-TEXT');const r=mm(site[(i+1)%site.length]);d.dim(q,r,Math.max(700,perimeter(site)*1000*.012));});foot.forEach((p,i)=>{const q=mm(p);d.circle(q[0],q[1],100,'A-FOOTPRINT');d.text(q[0]+130,q[1]+100,170,'F'+(i+1),'A-TEXT');});const b=bounds(foot);d.dim([b.minX*1000,b.minY*1000],[b.maxX*1000,b.minY*1000],-900);d.dim([b.maxX*1000,b.minY*1000],[b.maxX*1000,b.maxY*1000],900);addHeader(d,'SITE / FOOTPRINT SET-OUT · LOCAL XY',project,'USER / TYPOLOGY SOURCE COORDINATES · NOT SURVEY CONTROL · NOT CRS DATUM');return d.finish();}
  function buildFloor(unified,roomBundle,floor,project){const foot=unified.geometry.buildingFootprint,program=floor.program||floor;const d=newDxf('A-101 FLOOR ZONING / '+(floor.label||('LEVEL '+floor.index)),project);d.poly(foot.map(p=>[n(p[0])*1000,n(p[1])*1000]),'A-FOOTPRINT',true);let rows=[];for(const [i,cell] of (program.cells||[]).entries()){let validCount=0;for(const frag of (cell.fragments||[])){if(!polyValidInFootprint(frag,foot))continue;const pts=frag.map(p=>[n(p[0])*1000,n(p[1])*1000]);d.poly(pts,'A-ROOM-ZONE',true);const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cy=pts.reduce((s,p)=>s+p[1],0)/pts.length;d.text(cx,cy,180,esc(cell.name||('ZONE '+(i+1))),'A-TEXT');validCount++;}rows.push([floor.index,floor.label||'',cell.name||'',cell.actualArea??'',cell.targetArea??'',validCount?'SCHEMATIC POLYGON DRAWN':'CENTROID / AREA ONLY']);if(!validCount&&Array.isArray(cell.centroid)&&cell.centroid.every(finite))d.circle(n(cell.centroid[0])*1000,n(cell.centroid[1])*1000,100,'A-ROOM-ZONE');}const b=bounds(foot);d.dim([b.minX*1000,b.minY*1000],[b.maxX*1000,b.minY*1000],-850);d.dim([b.maxX*1000,b.minY*1000],[b.maxX*1000,b.maxY*1000],850);addHeader(d,'FLOOR PROGRAMME / SCHEMATIC ZONES',project,'LEVEL '+floor.index+' · '+fmt(n(floor.index)*n(roomBundle.floorHeightM),3)+' m RELATIVE ELEVATION · NOT WALL/DOOR/EGRESS SET-OUT');return {dxf:d.finish(),rows};}
  function buildFacade(unified,view,expected,edgeIndex,project){const foot=unified.geometry.buildingFootprint,a=foot[edgeIndex],b=foot[(edgeIndex+1)%foot.length],len=Math.hypot(n(b[0])-n(a[0]),n(b[1])-n(a[1]));const d=newDxf('A-301 FACADE EDGE '+(edgeIndex+1),project),H=n(view.totalHeightM),floorH=n(view.floorHeightM),k=1000;d.line(0,0,len*k,0,'A-LEVEL');d.line(0,H*k,len*k,H*k,'A-LEVEL');d.line(0,0,0,H*k,'A-OUTLINE');d.line(len*k,0,len*k,H*k,'A-OUTLINE');for(let f=0;f<=Number(view.floors);f++){const z=f*floorH*k;d.line(0,z,len*k,z,'A-LEVEL');d.text(len*k+500,z,180,f===0?'GROUND':'LEVEL '+f,'A-TEXT');}const rows=expected.filter(x=>Number(x.edgeIndex)===edgeIndex);rows.forEach((o,i)=>{const x1=n(o.t0)*len*k,x2=n(o.t1)*len*k,z1=n(o.z0)*k,z2=n(o.z1)*k;d.poly([[x1,z1],[x2,z1],[x2,z2],[x1,z2]],'A-OPENING',true);d.text((x1+x2)/2,z1+Math.max(60,(z2-z1)/2),160,'W'+String(i+1).padStart(2,'0'),'A-TEXT');});d.dim([0,0],[len*k,0],-1000);d.dim([0,0],[0,H*k],-1000);addHeader(d,'FACADE / SOURCE-RECONCILED OPENINGS',project,'OPENINGS MATCH CURRENT LIVE 3D GENERATOR SCHEDULE · CONCEPT GEOMETRY ONLY');return {dxf:d.finish(),openingRows:rows};}
  function buildSection(unified,project){const foot=unified.geometry.buildingFootprint,b=bounds(foot),width=(b.maxX-b.minX)*1000,height=n(unified.project.totalHeightM)*1000,floors=n(unified.project.storeys),floorH=n(unified.project.floorHeightM)*1000,d=newDxf('A-401 BUILDING ENVELOPE SECTION',project);d.poly([[0,0],[width,0],[width,height],[0,height]],'A-FOOTPRINT',true);for(let i=0;i<=floors;i++){const z=i*floorH;d.line(0,z,width,z,'A-LEVEL');d.text(width+450,z,180,i===0?'GROUND / LOCAL Z0':'LEVEL '+i+' / '+fmt(i*floorH/1000,3)+' m','A-TEXT');}d.dim([0,0],[width,0],-900);d.dim([0,0],[0,height],-900);addHeader(d,'BUILDING ENVELOPE SECTION',project,'ENVELOPE / FLOOR DATUMS ONLY · NO SLAB DEPTH / BEAM / FOUNDATION DEPTH INFERRED');return d.finish();}
  function buildVertical(report,project){
    const d=newDxf('A-501 STAIR / LIFT DIMENSIONAL STUDY',project),st=report?.vertical?.stair,li=report?.vertical?.lift;
    let y=0;
    d.text(0,0,480,'VERTICAL CIRCULATION DIMENSIONAL STUDY','TITLE');
    y=-900;
    if(st&&[st.risers,st.actualRiserMM,st.treadMM,st.clearWidthM,st.planWidthM,st.planLengthM].every(finite)&&n(st.risers)>0){
      const w=n(st.planWidthM)*1000,l=n(st.planLengthM)*1000;
      d.text(0,y,300,'STAIR PLAN / '+esc(st.type)+' · '+st.risers+' RISERS','TITLE');y-=500;
      d.poly([[0,y-l],[w,y-l],[w,y],[0,y]],'A-OUTLINE',true);
      if(n(st.flights)>1)d.line(w/2,y-l,w/2,y,'S-FRAME');
      const tread=n(st.treadMM),count=Math.min(120,Math.floor(l/Math.max(1,tread)));
      for(let i=1;i<count;i++)d.line(0,y-l+i*tread,w,y-l+i*tread,'A-LEVEL');
      d.dim([0,y-l],[w,y-l],-650);d.dim([0,y-l],[0,y],-650);
      d.text(w+500,y-400,210,'CLEAR WIDTH '+fmt(n(st.clearWidthM)*1000,0)+' mm','A-TEXT');
      d.text(w+500,y-850,210,'RISERS '+st.risers+' · FLIGHTS '+(st.flights??'N/A'),'A-TEXT');
      d.text(w+500,y-1300,210,'RISER '+fmt(st.actualRiserMM,1)+' mm · TREAD '+fmt(st.treadMM,0)+' mm','A-TEXT');
      d.text(w+500,y-1750,180,'Tread lines are a dimensional study only; verify actual flight arrangement, landings, headroom and enclosure.','HOLD');
      y-=l+1800;
    }else{d.text(0,y,240,'STAIR DETAIL HOLD · CURRENT STAIR REPORT NOT READY','HOLD');y-=650;}
    if(li&&n(li.count)>0&&[li.shaftWidthM,li.shaftDepthM,li.carWidthM,li.carDepthM].every(v=>finite(v)&&n(v)>0)){
      const sw=n(li.shaftWidthM)*1000,sd=n(li.shaftDepthM)*1000,cw=n(li.carWidthM)*1000,cd=n(li.carDepthM)*1000,x=0;let top=y;
      d.text(x,top,300,'LIFT PLAN / '+esc(li.type)+' · COUNT '+li.count,'TITLE');top-=550;
      d.poly([[x,top-sd],[x+sw,top-sd],[x+sw,top],[x,top]],'S-FRAME',true);
      d.poly([[x+(sw-cw)/2,top-(sd+cd)/2],[x+(sw+cw)/2,top-(sd+cd)/2],[x+(sw+cw)/2,top-(sd-cd)/2],[x+(sw-cw)/2,top-(sd-cd)/2]],'A-OPENING',true);
      d.dim([x,top-sd],[x+sw,top-sd],-650);d.dim([x,top-sd],[x,top],-650);
      d.text(sw+500,top-350,210,'SHAFT '+fmt(sw,0)+' x '+fmt(sd,0)+' mm','A-TEXT');
      d.text(sw+500,top-800,210,'CAR '+fmt(cw,0)+' x '+fmt(cd,0)+' mm','A-TEXT');
      d.text(sw+500,top-1250,190,'PIT '+fmt(li.pitDepthM,3)+' m · OVERHEAD '+fmt(li.overheadM,3)+' m','A-TEXT');
      d.text(sw+500,top-1700,180,'VENDOR GA, door clearances, guide rails and support reactions required.','HOLD');
    }else{d.text(0,y,240,'LIFT DETAIL HOLD · VENDOR / DIMENSION INPUT INCOMPLETE','HOLD');}
    addHeader(d,'STAIR / LIFT DIMENSIONAL STUDY',project,'PRELIMINARY DIMENSIONS · NOT CODE APPROVAL OR VENDOR GENERAL ARRANGEMENT');return d.finish();
  }
  function buildFoundationPlan(f,project){
    const b=n(f.preliminarySquareSizeM??f.Bm),t=n(f.thicknessM??f.Tm),cw=n(f.columnWidthM??f.columnWidth??0),cd=n(f.columnDepthM??f.columnDepth??cw);
    if(![b,t,cw,cd].every(v=>Number.isFinite(v)&&v>0)||cw>b||cd>b)throw new Error('Footing screen lacks finite positive footing / column dimensions.');
    const d=newDxf('S-401 ISOLATED FOOTING PRELIMINARY PLAN / SECTION',project),B=b*1000,T=t*1000,CW=cw*1000,CD=cd*1000;
    d.text(0,0,420,'ISOLATED FOOTING · PRELIMINARY SCREEN ONLY','TITLE');
    d.text(0,-520,240,'PLAN · USER-SUPPLIED SIZE / BAR GRID','TITLE');
    d.poly([[0,-B],[B,-B],[B,0],[0,0]],'S-FOUNDATION',true);
    d.poly([[(B-CW)/2,-(B+CD)/2],[(B+CW)/2,-(B+CD)/2],[(B+CW)/2,-(B-CD)/2],[(B-CW)/2,-(B-CD)/2]],'S-FRAME',true);
    const cover=n(f.clearCoverMM),dia=n(f.barDiameterMM),spacing=n(f.barSpacingMM),count=n(f.barsEachDirection);
    if(Number.isInteger(count)&&count>0&&count<=80&&Number.isFinite(cover)&&cover>0&&cover*2<B&&Number.isFinite(dia)&&dia>0){for(let i=0;i<count;i++){const pos=cover+(count===1?0.5:i/(count-1))*(B-2*cover);d.line(pos,-cover,pos,-B+cover,'S-REBAR');const py=-cover-(count===1?0.5:i/(count-1))*(B-2*cover);d.line(cover,py,B-cover,py,'S-REBAR');}}
    d.dim([0,-B],[B,-B],-700);d.dim([0,-B],[0,0],-700);
    d.text(B+800,-800,220,'FOOTING '+fmt(B,0)+' x '+fmt(B,0)+' mm','A-TEXT');d.text(B+800,-1300,200,'THICKNESS '+fmt(T,0)+' mm','A-TEXT');d.text(B+800,-1800,200,'COLUMN '+fmt(CW,0)+' x '+fmt(CD,0)+' mm','A-TEXT');
    if(count>0&&dia>0&&spacing>0&&cover>0)d.text(B+800,-2300,200,`USER INPUT BARS: ${count} EACH WAY · D${fmt(dia,0)} @ ${fmt(spacing,0)} mm`,'S-REBAR');
    d.text(B+800,-2900,180,'BAR GRID IS USER-ENTERED; NO FLEXURE / SHEAR / PUNCHING BAR DESIGN IMPLIED.','HOLD');
    const sx=2*B+3500,sy=-500;d.text(sx,sy,260,'SECTION / SCREEN SUMMARY','TITLE');d.line(sx,sy-700,sx+B,sy-700,'S-FOUNDATION');d.line(sx,sy-700,sx,sy-700-T,'S-FOUNDATION');d.line(sx+B,sy-700,sx+B,sy-700-T,'S-FOUNDATION');d.line(sx,sy-700-T,sx+B,sy-700-T,'S-FOUNDATION');d.dim([sx,sy-700-T],[sx+B,sy-700-T],-650);d.dim([sx,sy-700],[sx,sy-700-T],-650);
    [['q max kPa',f.qMaxKPa??f.qMaxGrosskPa],['q min kPa',f.qMinKPa??f.qMinGrosskPa],['q allow kPa',f.allowableBearingKPa??f.qAllowKPa],['Service column load kN',f.serviceColumnLoadKN??f.netVerticalkN]].forEach((r,i)=>d.text(sx,sy-1900-i*450,190,r[0]+': '+fmt(r[1],2),'A-TEXT'));
    addHeader(d,'FOUNDATION PRELIMINARY PLAN / SECTION',project,'USER-PARAMETER SCREEN ONLY · NOT FULL GEOTECHNICAL / RCC FOUNDATION DESIGN');return d.finish();
  }
  function buildStructural(snapshot,core,project){const audit=core.auditModel(snapshot.model,snapshot);if(audit.status!=='SOURCE / RESPONSE CHECKS PASS')throw new Error('Structural CAD gated: '+audit.status);const m=snapshot.model,nodes=m.nodes,mem=m.members,nodeMap=new Map(nodes.map(x=>[String(x.id),x])),d=newDxf('S-201 PLANAR STRUCTURAL FRAME RESPONSE',project);mem.forEach(x=>{const a=nodeMap.get(String(x.ni)),b=nodeMap.get(String(x.nj));if(!a||!b)throw new Error('Member endpoint missing for '+x.id);d.line(n(a.x)*1000,n(a.y)*1000,n(b.x)*1000,n(b.y)*1000,'S-FRAME');const mx=(n(a.x)+n(b.x))*500,my=(n(a.y)+n(b.y))*500;d.text(mx,my,180,'MEM '+esc(x.id),'A-TEXT');});nodes.forEach(x=>{d.circle(n(x.x)*1000,n(x.y)*1000,140,'S-NODE');d.text(n(x.x)*1000+180,n(x.y)*1000+180,170,'NODE '+esc(x.id)+' / '+esc(x.support),'A-TEXT');(x.loads||[]).forEach(l=>{const fx=n(l.fx||0),fy=n(l.fy||0);if(fx||fy){const x1=n(x.x)*1000,y1=n(x.y)*1000,L=900;d.arrow(x1-fx*L/Math.max(1,Math.hypot(fx,fy)),y1-fy*L/Math.max(1,Math.hypot(fx,fy)),x1,y1,'S-LOAD');d.text(x1+200,y1+200,150,`${l.case} FX ${fmt(fx,2)} FY ${fmt(fy,2)} kN`,'S-LOAD');}});});const b=bounds(nodes.map(x=>[n(x.x),n(x.y)]));d.dim([b.minX*1000,b.minY*1000],[b.maxX*1000,b.minY*1000],-900);d.dim([b.minX*1000,b.minY*1000],[b.minX*1000,b.maxY*1000],-900);const combo=snapshot.report?.results||[];let y=Math.max(b.maxY*1000+3000,4000);d.text(0,y,260,'ANALYSIS STATUS: '+snapshot.status,'S-CHECK');y-=500;d.text(0,y,200,'NODES '+nodes.length+' | MEMBERS '+mem.length+' | COMBINATIONS '+combo.length+' | 2D PLANAR FIRST-ORDER','A-TEXT');y-=450;for(const check of audit.checks||[]){d.text(0,y,170,check.id+': '+check.status,'S-CHECK');y-=350;}addHeader(d,'PLANAR 2D FRAME / SOURCE-RESPONSE AUDITED',project,'2D LINEAR-ELASTIC FRAME ONLY · CENTERLINES NOT SECTION SOLIDS · NOT FULL BUILDING CAPACITY DESIGN');return {dxf:d.finish(),audit};}
  function buildStatusSheet(project,sheet,title,state,scope){const d=newDxf(title,project);d.text(0,0,450,title,'TITLE');const report=state?.report||state?.result||null;let y=-800;d.text(0,y,280,'SOURCE STATUS: '+(report?'SOURCE RESULT PRESENT':'NO CURRENT RESULT'),'A-TEXT');y-=650;d.text(0,y,220,'MODULE VERSION: '+(state?.version||'NOT AVAILABLE'),'A-TEXT');y-=520;if(report){const json=JSON.stringify(report);d.text(0,y,190,'RESULT SNAPSHOT AVAILABLE · see paired JSON/CSV schedule','A-TEXT');y-=450;d.text(0,y,180,'SUMMARY: '+esc(report.summary?.status||report.status||report.result?.status||'DETAIL REVIEW REQUIRED'),'A-TEXT');y-=500;}else{d.text(0,y,230,'STATUS: NOT VERIFIED / INPUT REQUIRED','HOLD');y-=600;}scope.forEach((line,i)=>{d.text(0,y,180,(i+1)+'. '+line,'HOLD');y-=420;});addHeader(d,title,project,(report?'EXISTING LIMITED MODULE RESULT · REVIEW SCOPE ONLY':'NO VERIFIED DETAIL PROVIDER · HOLD'));return {dxf:d.finish(),status:report?'SOURCE RESULT AVAILABLE · SCOPE LIMITED':'HOLD · INPUT REQUIRED',report};}
  function buildArtifacts(unified,context={}){
    if(!unified||unified.valid!==true||!unified.geometry||unified.geometry.unit!=='m')throw new Error('A valid canonical Section 01 model in metres is mandatory.');
    if(!validPoly(unified.geometry.siteBoundary)||!validPoly(unified.geometry.buildingFootprint))throw new Error('Canonical site and building footprint polygons are required.');
    const project=unified.project?.title||'TERRAVEX PROJECT',rev=unified.revision||'NO-REVISION',artifacts=[],gaps=[],statuses={},source=context.sourceFingerprint||null;
    const push=(name,content,type,src,validation)=>artifacts.push({name,content,type,source:src,validation});
    const gap=(discipline,status,required)=>gaps.push({discipline,status,required});
    // A / Site & footprint, using true local XY geometry in mm.
    push('01-ARCHITECTURE/A-001-SITE-FOOTPRINT-SET-OUT-R2000-MM.dxf',buildSite(unified,project),'application/dxf','Section 01 canonical siteBoundary + buildingFootprint (metres converted to millimetres)','AC1015_R2000 · INSUNITS_MM · NATIVE_DIMENSION_ENTITIES · LOCAL_XY_NOT_SURVEY_CONTROL');
    const rb=context.roomBundle,foot=unified.geometry.buildingFootprint;
    const roomFresh=!!(rb&&rb.scheduleFresh===true&&rb.modelReference===context.sectionModel&&validPoly(rb.footprintPoints)&&rb.footprintPoints.length===foot.length&&rb.footprintPoints.every((p,i)=>Math.hypot(n(p[0])-n(foot[i][0]),n(p[1])-n(foot[i][1]))<1e-4));
    const roomRows=[['Level index','Level','Zone','Actual area m2','Target area m2','Geometry status','Classification']];
    if(roomFresh){for(const floor of rb.floors||[]){const res=buildFloor(unified,rb,floor,project);push(`01-ARCHITECTURE/A-101-FLOOR-${String(floor.index).padStart(2,'0')}-SCHEMATIC-ZONES-R2000-MM.dxf`,res.dxf,'application/dxf','v111 Floor Coordination fresh bundle matched to Section 01 canonical footprint','AC1015_R2000 · NATIVE_DIMENSION_ENTITIES · SCHEMATIC_AREA_PROGRAMME_NOT_WALL_SET_OUT');res.rows.forEach(r=>roomRows.push([...r,'SCHEMATIC_ONLY']));}}
    else {push('01-ARCHITECTURE/A-101-FLOOR-PROGRAMME-HOLD-R2000-MM.dxf',addHoldDxf(project,'A-101','FLOOR PROGRAMME GEOMETRY HOLD','ARCHITECTURE',['Fresh Floor Coordination bundle with same canonical model reference','Validated room polygons / actual wall centre lines and thickness','Door/window openings, accessibility and egress routing']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD · NO_ROOM_GEOMETRY_INFERRED');gap('Architectural room/floor plan','HOLD · ROOM PROGRAMME NOT REVISION-MATCHED','Fresh v111 room bundle and dimensioned wall/door/egress model.');}
    push('02-SCHEDULES/ROOM-ZONE-PROGRAMME-v171.csv',toCsv(roomRows),'text/csv;charset=utf-8','v111 Floor Coordination source bundle','SCHEDULE_WITH_EXPLICIT_SCHEMATIC_CLASSIFICATION');
    // A / façade only when openings reconcile against current 03 Live 3D geometry.
    const facadeAudit=context.v170Api?.compareWindowSchedule?.(unified,context.live3dView)||{ok:false,reason:'v170 facade reconciliation API or Live 3D view unavailable.'};
    const facadeRows=[['Edge','Opening index','Width m','Height m','Sill m','Head m','Style','Status']];
    if(facadeAudit.ok){const edges=foot.map((a,i)=>({a,b:foot[(i+1)%foot.length]}));for(let i=0;i<edges.length;i++){const res=buildFacade(unified,context.live3dView,facadeAudit.expected,i,project);push(`01-ARCHITECTURE/A-301-FACADE-EDGE-${String(i+1).padStart(2,'0')}-R2000-MM.dxf`,res.dxf,'application/dxf','Live 3D monitor window schedule reconciled to exact canonical revision','AC1015_R2000 · NATIVE_DIMENSION_ENTITIES · WINDOW_SCHEDULE_MATCHED · CONCEPT_ONLY');res.openingRows.forEach((o,j)=>facadeRows.push([i+1,j+1,fmt(o.widthM,4),fmt(o.heightM,4),fmt(o.sillM,4),fmt(o.headM,4),o.style,'MATCHED_TO_03_LIVE_3D']));}}
    else {push('01-ARCHITECTURE/A-301-FACADE-OPENINGS-HOLD-R2000-MM.dxf',addHoldDxf(project,'A-301','FACADE OPENING DETAIL HOLD','ARCHITECTURE',[facadeAudit.reason,'Live 3D footprint and canonical revision match','Architect-approved wall/frame/lintel/sill/flashing build-up']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD · FACADE_GENERATOR_MISMATCH_OR_MISSING');gap('Facade/window openings','HOLD · LIVE 3D OPENING SCHEDULE NOT RECONCILED',facadeAudit.reason||'Live3D schedule required.');}
    push('02-SCHEDULES/FACADE-OPENINGS-v171.csv',toCsv(facadeRows),'text/csv;charset=utf-8','v170 compareWindowSchedule + current Live 3D view','OPENING_ROWS_ONLY_WHEN_GENERATOR_MATCHES');
    push('01-ARCHITECTURE/A-401-BUILDING-ENVELOPE-SECTION-R2000-MM.dxf',buildSection(unified,project),'application/dxf','Section 01 canonical footprint and vertical levels','AC1015_R2000 · NATIVE_DIMENSION_ENTITIES · ENVELOPE_DATUMS_ONLY');
    const mansion=context.mansionReport;const mansionFresh=!!(mansion?.analysisFreshAgainstCurrentInputs===true&&mansion?.modelConsistency?.configurationMatches!==false);
    if(mansionFresh){push('01-ARCHITECTURE/A-501-STAIR-LIFT-DIMENSIONAL-STUDY-R2000-MM.dxf',buildVertical(mansion,project),'application/dxf','Current Mansion Studio report','AC1015_R2000 · PRELIMINARY_DIMENSIONAL_STUDY · NOT_CODE_OR_VENDOR_APPROVAL');
      const st=mansion.vertical?.stair||{},li=mansion.vertical?.lift||{};push('02-SCHEDULES/STAIR-LIFT-SCHEDULE-v171.csv',toCsv([['Type','Parameter','Value','Unit','Status'],...['risers','actualRiserMM','treadMM','clearWidthM','planWidthM','planLengthM','flights','headroomM'].map(k=>['STAIR',k,st[k]??'NOT AVAILABLE',k.endsWith('MM')?'mm':k.endsWith('M')?'m':'count','PRELIMINARY']),...['count','shaftWidthM','shaftDepthM','carWidthM','carDepthM','pitDepthM','overheadM','doorWidthM'].map(k=>['LIFT',k,li[k]??'NOT AVAILABLE',k.endsWith('M')?'m':'count','PRELIMINARY'])]),'text/csv;charset=utf-8','Mansion Studio current report','PRELIMINARY_DIMENSIONAL_INPUTS');}
    else {push('01-ARCHITECTURE/A-501-STAIR-LIFT-HOLD-R2000-MM.dxf',addHoldDxf(project,'A-501','STAIR / LIFT DETAIL HOLD','ARCHITECTURE',['Fresh stair / lift analysis report','Code and egress checks','Vendor general arrangement, structural reactions and clearances']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');gap('Stair/lift detailed drawings','HOLD · Mansion report stale or missing','Current Mansion Studio analysis + code/vendor verification.');}
    // 3D envelope surface; intentionally open shell, not a solid BIM/model.
    const d3=new Dxf2000('A-701 OPEN 3D ENVELOPE SHELL',project),footMM=foot.map(p=>[n(p[0])*1000,n(p[1])*1000]),height=n(unified.project.totalHeightM)*1000,floors=n(unified.project.storeys),fh=n(unified.project.floorHeightM)*1000;
    for(let i=0;i<footMM.length;i++){const a=footMM[i],b=footMM[(i+1)%footMM.length];d3.face3d([a[0],a[1],0],[b[0],b[1],0],[b[0],b[1],height],[a[0],a[1],height]);for(let f=0;f<=floors;f++){const z=f*fh;d3.line(a[0],a[1],b[0],b[1],'A-LEVEL',z,z);}}
    addHeader(d3,'OPEN 3D BUILDING ENVELOPE',project,'OPEN SHELL / FLOOR DATUM WIRES ONLY · NOT CLOSED SOLID OR SEMANTIC BIM');push('03-3D/A-701-BUILDING-ENVELOPE-OPEN-SHELL-R2000-MM.dxf',d3.finish(),'application/dxf','Section 01 canonical footprint + storey stack','AC1015_R2000 · 3DFACE_OPEN_SHELL · NO_SLAB_WALL_OR_STRUCTURAL_SOLIDS');
    // Structural 2D analysis response: only current snapshot and full v113 audit pass.
    const core=context.core,ss=context.structuralSnapshot;
    if(ss&&core?.auditModel){try{const res=buildStructural(ss,core,project);push('03-STRUCTURAL/S-201-STRUCTURAL-FRAME-RESPONSE-R2000-MM.dxf',res.dxf,'application/dxf','v164 current snapshot + v113 full source/response audit','AC1015_R2000 · NATIVE_DIMENSION_ENTITIES · SOURCE_RESPONSE_AUDIT_PASS · PLANAR_2D_ONLY');
      const structuralEvidence={version:ss.version||'164.0.0',status:ss.status||'NOT_REPORTED',model:ss.model,report:ss.report,equilibrium:ss.equilibrium,memberEnvelopes:ss.memberEnvelopes,storeyDrift:ss.storeyDrift,finiteResponses:ss.finiteResponses,audit:res.audit,scope:'Existing first-order linear-elastic planar 2D frame solver only; not a full 3D building solver or code capacity design.'};
      push('03-STRUCTURAL/S-201-STRUCTURAL-SOURCE-RESPONSE-v171.json',JSON.stringify(structuralEvidence,null,2)+'\n','application/json;charset=utf-8','v164 current snapshot + v113 full source/response audit','SOURCE_RESPONSE_AUDIT_PASS · PLANAR_2D_ONLY');
      const responseRows=[['Record','Combination','ID','Node I','Node J','X m','Y m','Value 1','Value 2','Value 3','Unit / Notes']];
      (ss.report?.results||[]).forEach((combo,ci)=>{
        responseRows.push(['COMBINATION',combo.combo?.name||ci+1,'','','','','',combo.maxShearKN?.value??'',combo.maxMomentKNm?.value??'',combo.maxDeflectionM?.value??'','kN / kN-m / m']);
        (combo.nodeResults||[]).forEach(node=>responseRows.push(['NODE',combo.combo?.name||ci+1,node.id,'','',''+node.x,''+node.y,node.rx??'',node.ry??'',node.rm??'','reaction kN / kN-m; displacement in source record']));
        (combo.memberResults||[]).forEach(member=>responseRows.push(['MEMBER',combo.combo?.name||ci+1,member.id,member.ni,member.nj,'','',member.maxAbsShearKN??'',member.maxAbsMomentKNm??'',member.maxDeflectionM??'','kN / kN-m / m; planar response only']));
      });
      push('03-STRUCTURAL/S-201-STRUCTURAL-RESPONSE-REGISTER-v171.csv',toCsv(responseRows),'text/csv;charset=utf-8','v164 report results after v113 source/response reconciliation','COMBINATION_NODE_MEMBER_RESPONSE_REGISTER');
      statuses.structural={status:res.audit.status,checks:res.audit.checks};}
      catch(e){push('03-STRUCTURAL/S-201-STRUCTURAL-ANALYSIS-HOLD-R2000-MM.dxf',addHoldDxf(project,'S-201','STRUCTURAL ANALYSIS DETAIL HOLD','STRUCTURAL',[String(e.message||e),'Current v164 snapshot and all v113 source/response checks','Full 3D building FEM, diaphragm, torsion and capacity analysis']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');gap('Structural response drawing','HOLD · SOURCE/RESPONSE AUDIT FAILED',String(e.message||e));}}
    else {push('03-STRUCTURAL/S-201-STRUCTURAL-ANALYSIS-HOLD-R2000-MM.dxf',addHoldDxf(project,'S-201','STRUCTURAL ANALYSIS DETAIL HOLD','STRUCTURAL',['Current v164 analysis snapshot','Full source/response verification and solver results','3D FEM, diaphragm, torsion, P-Delta and code capacity checks']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');gap('Structural response drawing','HOLD · NO CURRENT V164 SNAPSHOT','Run the current structural analysis.');}
    // RCC and steel modules: report snapshots can be shown as status/evidence, but missing capability stays held.
    const rcc=context.rccState,steel=context.steelState;
    const rccScope=['Current v98 implementation is limited to selected ACI 318 beam / one-way slab strip / tied-column uniaxial checks.','No complete BNBC 2020 implementation, two-way slab, punching, full biaxial column, torsion, ductile detailing or comprehensive foundation design.'];
    const rccSheet=buildStatusSheet(project,'S-301','RCC LIMITED CHECK STATUS',rcc,rccScope);push('03-STRUCTURAL/S-301-RCC-LIMITED-CHECK-STATUS-R2000-MM.dxf',rccSheet.dxf,'application/dxf','TERRAVEX_RCC_DESIGN_VERIFICATION_V98.getState()','AC1015_R2000 · SOURCE_STATUS_ONLY · NOT_COMPLETE_RCC_DESIGN');statuses.rcc=rccSheet.status;
    const steelScope=['Current v97 implementation is limited to selected AISC 360-22 / EN 1993-1-1 member checks.','Connections, full seismic ductility, all instability/interaction branches and complete building steel design are not implied.'];
    const steelSheet=buildStatusSheet(project,'S-302','STEEL LIMITED CHECK STATUS',steel,steelScope);push('03-STRUCTURAL/S-302-STEEL-LIMITED-CHECK-STATUS-R2000-MM.dxf',steelSheet.dxf,'application/dxf','TERRAVEX_STEEL_DESIGN_VERIFICATION_V97.getState()','AC1015_R2000 · SOURCE_STATUS_ONLY · NOT_COMPLETE_STEEL_DESIGN');statuses.steel=steelSheet.status;
    // Foundation screen and user-entered rebar takeoff, as schedule-only evidence.
    const fr=mansion?.foundation,foundationState=context.foundationState;
    if(mansionFresh&&fr?.ready&&String(fr.type)==='isolated'){try{push('03-STRUCTURAL/S-401-FOUNDATION-SCREEN-R2000-MM.dxf',buildFoundationPlan(fr,project),'application/dxf','Mansion Studio current isolated footing screen + user-entered bar inputs','AC1015_R2000 · NATIVE_DIMENSION_ENTITIES · PRELIMINARY_SCREEN_ONLY');}catch(e){push('03-STRUCTURAL/S-401-FOUNDATION-HOLD-R2000-MM.dxf',addHoldDxf(project,'S-401','FOUNDATION DETAIL HOLD','GEOTECHNICAL / STRUCTURAL',[String(e.message||e),'Reviewed geotechnical report and current loads','Complete bearing/settlement/sliding/uplift/punching/flexure design']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');gap('Foundation CAD','HOLD · SCREEN DIMENSIONS INVALID',String(e.message||e));}}
    else if(mansionFresh&&fr?.ready&&['raft','combined'].includes(String(fr.type))){push('03-STRUCTURAL/S-401-FOUNDATION-SCREEN-HOLD-R2000-MM.dxf',addHoldDxf(project,'S-401','RAFT / COMBINED FOUNDATION DETAIL HOLD','GEOTECHNICAL / STRUCTURAL',['Actual foundation coordinates and support reactions','Soil-structure interaction and pressure distribution','Flexure, one-way shear, punching and settlement','Approved reinforcement design and construction joints']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');}
    else {push('03-STRUCTURAL/S-401-FOUNDATION-HOLD-R2000-MM.dxf',addHoldDxf(project,'S-401','FOUNDATION DETAIL HOLD','GEOTECHNICAL / STRUCTURAL',['Reviewed borehole / SPT / CPT and groundwater data','Current column / wall reactions and combinations','Bearing, settlement, sliding, uplift and stability checks','Footing / raft / pile capacity and reinforcement design']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');gap('Foundation detail','HOLD · NO FRESH FOUNDATION RESULT','Current foundation report and independently validated geotechnical parameters.');}
    const reb=mansion?.rebarTakeoff;
    if(mansionFresh&&reb?.ready&&Array.isArray(reb.rows)&&reb.rows.length){push('04-REINFORCEMENT/S-501-USER-ENTERED-BAR-TAKEOFF-R2000-MM.dxf',buildStatusSheet(project,'S-501','USER-ENTERED REBAR TAKEOFF', {version:'Mansion report',report:{summary:{status:'USER ENTERED TAKEOFF'},result:reb}},['Schedule reproduces supplied mark, quantity, diameter, cut length and mass.','This is not a member-specific reinforcement design or detailing check.']).dxf,'application/dxf','Mansion Studio rebarTakeoff current user-entered rows','AC1015_R2000 · USER_ENTERED_TAKEOFF_ONLY');push('02-SCHEDULES/REBAR-TAKEOFF-v171.csv',toCsv([['Mark','Description','Quantity','Diameter mm','Cut length m','Total length m','Mass kg','Remarks'],...reb.rows.map(x=>[x.mark,x.description,x.quantity,x.diameterMM,x.cutLengthM,x.totalLengthM,x.totalMassKG,x.remarks])]),'text/csv;charset=utf-8','Mansion Studio rebarTakeoff','USER_ENTERED_TAKEOFF_ONLY');}
    else {push('04-REINFORCEMENT/S-501-REINFORCEMENT-DETAIL-HOLD-R2000-MM.dxf',addHoldDxf(project,'S-501','REINFORCEMENT DETAIL HOLD','STRUCTURAL',['Approved member-by-member RCC design results','Bar positions, shape, bend, anchorage, lap and confinement','Cover, spacing, congestion and code checks','Independent designer approval']),'application/dxf','AC1015_R2000 · EXPLICIT_HOLD');gap('Reinforcement detailing','HOLD · USER-ENTERED BAR DATA NOT READY','Complete member design and approved reinforcement placement model.');}
    // Discipline-specific hold sheets make the incomplete outputs explicit in the DXF package.
    const holds=[
      ['M-501','MECHANICAL / HVAC','MECHANICAL',['Room-wise heating/cooling loads and outdoor conditions','Duct/pipe route coordinates, elevations and sizes','Airflow, pressure loss and equipment selection','Smoke/fire and access coordination']],
      ['P-501','PLUMBING / DRAINAGE','PLUMBING',['Fixture demand and water balance','Pipe route, flow, diameter, slope and invert levels','Pump/tank/valve schedules and equipment GA','Hydraulic calculation and discharge approval']],
      ['E-501','ELECTRICAL / LIGHTING','ELECTRICAL',['Load schedule and demand factors','SLD, DB, circuits, protective devices and cables','Voltage drop, short circuit, earthing and lighting calculations','Photometric results and route coordinates']],
      ['F-501','FIRE / LIFE SAFETY','FIRE',['Adopted code, occupancy and fire compartments','Hydraulic calculations and water supply','Sprinkler/hydrant/alarm network geometry','Egress, travel distance, exit width and smoke control']],
      ['B-501','BIM / IFC','BIM',['Semantic elements, stable IDs, property sets and levels','IFC export schema and round-trip validation','Discipline-aware hard/soft clash coordination','Issue ownership and closure records']],
      ['C-501','CONSTRUCTION ISSUE','CONSTRUCTION',['Approved construction details and specifications','Discipline engineer review/sign-off','Independent check and closed review comments','Authority/client issue status and revision control']]
    ];
    for(const h of holds){push(`05-HOLD-SHEETS/${h[0]}-${h[1].replace(/[^A-Za-z0-9]+/g,'-')}-HOLD-R2000-MM.dxf`,addHoldDxf(project,h[0],h[1]+' DETAIL HOLD',h[2],h[3]),'application/dxf','Missing verified discipline solver or approved geometry','AC1015_R2000 · EXPLICIT_HOLD · NO_INFERRED_ROUTING_OR_CAPACITY');gap(h[1],'HOLD · NO VERIFIED DETAIL PROVIDER',h[3].join('; '));}
    // discipline / solver state records
    const states=[['RCC',rcc],['STEEL',steel],['FOUNDATION',foundationState],['BIM_CLASH',context.clashSnapshot]];
    const stateRows=[['Engine','Version','State/result present','Status / scope']];states.forEach(([k,v])=>stateRows.push([k,v?.version||'NOT LOADED',!!(v?.report||v?.result||v),'LIMITED / SOURCE STATUS ONLY']));
    push('03-STRUCTURAL/ENGINE-STATUS-REGISTER-v171.csv',toCsv(stateRows),'text/csv;charset=utf-8','Existing source engine getState() APIs','MODULE_AVAILABILITY_NOT_APPROVAL');
    sourceStateArtifacts(push,'RCC',rcc,'TERRAVEX_RCC_DESIGN_VERIFICATION_V98.getState() · selected implemented checks only',rev);
    sourceStateArtifacts(push,'STEEL',steel,'TERRAVEX_STEEL_DESIGN_VERIFICATION_V97.getState() · selected implemented checks only',rev);
    sourceStateArtifacts(push,'FOUNDATION',foundationState,'TERRAVEX_FOUNDATION_GEOTECHNICAL_V99.getState() · user supplied geotechnical inputs / source result',rev);
    if(context.clashSnapshot){
      const clash=context.clashSnapshot;
      const clashSummary={version:clash.version||'91.0.0',generatedAt:clash.generatedAt||null,status:clash.status||clash.summary?.status||'SOURCE SNAPSHOT',summary:clash.summary||null,issueCount:Array.isArray(clash.issues)?clash.issues.length:null,issues:Array.isArray(clash.issues)?clash.issues.slice(0,500):null,limitations:'Existing BIM engine performs limited mesh/AABB screening; this snapshot is not a semantic IFC coordination model or complete clash approval.'};
      push('05-HOLD-SHEETS/BIM-CLASH-SOURCE-SNAPSHOT-v171.json',JSON.stringify(clashSummary,null,2)+'\n','application/json;charset=utf-8','TERRAVEX_BIM_CLASH_ENGINE_V91.getSnapshot()','LIMITED_MESH_AABB_CLASH_SNAPSHOT · NOT_SEMANTIC_IFC');
    }
    const coverageRows=[['Deliverable','Status','Source basis','Required next input / solver'],['Site/footprint CAD','GENERATED · LOCAL XY NOT SURVEYED','Section 01 canonical site/footprint','Survey CRS/datum and signed control points'],['Floor plans',''+(roomFresh?'SCHEMATIC PROGRAMME':'HOLD'),'v111 Floor Coordination','Actual wall/opening/egress model'],['Façade openings',facadeAudit.ok?'GENERATOR-MATCHED CONCEPT':'HOLD',facadeAudit.reason||'v170 opening schedule match','Approved wall/frame/lintel construction details'],['Building section','GENERATED · ENVELOPE DATUMS ONLY','Section 01 levels and height','Actual slab/beam/foundation levels'],['Stair/lift',mansionFresh?'PRELIMINARY':'HOLD','Mansion Studio report','Code, vendor and structural check'],['Structural frame',statuses.structural?.status||'HOLD','v164 + v113 audit','Full 3D FEM / code member design'],['RCC','LIMITED SOURCE STATE · MODEL REVISION NOT RECONCILED','RCC v98 selected checks only','Complete BNBC/ACI implementation, revision-linked model and missing checks'],['Steel','LIMITED SOURCE STATE · MODEL REVISION NOT RECONCILED','Steel v97 selected checks only','Complete limit-state, revision-linked model, connection and stability checks'],['Foundation',fr?.ready?'PRELIMINARY SCREEN':'HOLD','Mansion user-supplied inputs; v99 state exported separately without revision proof','Full geotechnical verification and design'],['Reinforcement',reb?.ready?'USER-ENTERED TAKEOFF':'HOLD','Mansion Studio rebarTakeoff','Design-derived member reinforcement'],['MEP/Fire/BIM','HOLD','No full discipline solver/semantic IFC source','Implement and validate discipline solvers / IFC']];
    push('06-REGISTERS/DELIVERABLE-COVERAGE-v171.csv',toCsv(coverageRows),'text/csv;charset=utf-8','v171 current model and source-provider availability','GENERATED_VS_HOLD_STATUS_REGISTER');
    push('06-REGISTERS/CAD-QA-GATE-REGISTER-v171.csv',toCsv([['Gate','Status','Evidence'],['Canonical model validity',unified.valid?'PASS':'BLOCKED',rev],['Site polygon',validPoly(unified.geometry.siteBoundary)?'PASS':'BLOCKED','Canonical geometry in metres'],['Footprint polygon',validPoly(foot)?'PASS':'BLOCKED','Canonical geometry in metres'],['Room bundle',roomFresh?'FRESH':'HOLD','Model-reference and footprint comparison'],['Facade opening schedule',facadeAudit.ok?'MATCHED':'HOLD',facadeAudit.reason||'Generator reconciliation'],['Structural source/response',statuses.structural?.status||'HOLD','v113 audit when snapshot exists'],['DXF format','AC1015 / R2000','Modern table/handle/DIMENSION entities'],['Units','INSUNITS=4','Geometry converted from metres to mm'],['AutoCAD desktop plot','NOT TESTED','External desktop acceptance required'],['Construction approval','NOT ISSUED','Qualified discipline review required']]),'text/csv;charset=utf-8','v171 release gate snapshot','QA_GATE_REGISTER');
    const provenance={schema:'terravex.cad-master-provenance.v171',version:VERSION,generatedAt:new Date().toISOString(),canonicalRevision:rev,canonicalSchema:unified.schemaVersion,unitSource:unified.geometry.unit,project:unified.project,sourceProviders:{roomBundle:roomFresh,live3dFacade:facadeAudit.ok,mansionReport:mansionFresh,structuralSnapshot:!!ss,rcc:!!rcc,steel:!!steel,foundation:!!foundationState,clash:!!context.clashSnapshot},structuralAudit:statuses.structural||null,sourceStateRelation:'RCC / Steel / Geotechnical module state snapshots are included as exposed by their source APIs; they are not proven to share the Section 01 canonical model revision unless the source module itself supplies an identity check.',scope:'R2000 DXF outputs are source derived. Native dimensions are model-space DIMENSION entities; they are not linked associatively to parametric source objects. MEP/Fire/BIM missing calculations remain HOLD.',artifacts:artifacts.map(a=>({path:a.name,type:a.type,validation:a.validation,source:a.source,bytes:typeof TextEncoder!=='undefined'?new TextEncoder().encode(a.content).length:a.content.length})),gaps};
    push('06-REGISTERS/SOURCE-PROVENANCE-v171.json',JSON.stringify(provenance,null,2)+'\n','application/json;charset=utf-8','Canonical model revision + source engine APIs','SOURCE_PROVENANCE_SNAPSHOT');
    const readme=`<!doctype html><html><head><meta charset="utf-8"><title>TerraVex CAD Master v171</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1050px;margin:28px auto;padding:0 20px;color:#1e2c38}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cbd5df;padding:7px;text-align:left}.warn{background:#fff3d8;border-left:4px solid #b88424;padding:12px}</style></head><body><h1>TERRAVEX / CONSOLIDATED ENGINEERING CAD MASTER v171</h1><p>Project: ${esc(project)} · Model revision: ${esc(rev)} · Author: MADE BY ABDULLAH AL RAFI</p><div class="warn"><b>Important:</b> This package issues only current source-backed or explicitly preliminary drawings. Missing discipline calculations produce HOLD sheets. It is not an approved-for-construction or professional design certification.</div><h2>Generated deliverables</h2><table><tr><th>Path</th><th>Classification</th></tr>${artifacts.filter(a=>/\.dxf$/i.test(a.name)).map(a=>`<tr><td>${esc(a.name)}</td><td>${esc(a.validation)}</td></tr>`).join('')}</table><h2>Coverage</h2><table>${coverageRows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</table><h2>CAD notes</h2><ul><li>DXF version AC1015 / R2000.</li><li>Model coordinates are millimetres (INSUNITS=4); source geometry in metres is multiplied by 1000.</li><li>Dimensions are native DIMENSION entities with definition points and dimension blocks; they are not associative to the upstream parametric model.</li><li>Drawing files are model-space drawings; paper-space layouts, plot styles and AutoCAD Desktop acceptance are not certified.</li><li>Site/local coordinates are not survey CRS or field set-out control.</li><li>Room zones are programme schematic only. Façade openings are emitted only after Live 3D generator schedule match.</li><li>Structural frame uses only the existing planar 2D solver scope. RCC/Steel/Geotechnical outputs remain limited to the source module checks.</li><li>MEP, Fire, full semantic BIM/IFC and complete construction details remain HOLD until a verified provider exists.</li></ul></body></html>`;
    push('00-START-HERE/README-CAD-MASTER-v171.html',readme,'text/html;charset=utf-8','v171 output generator','HTML_README');
    push('00-START-HERE/DRAWING-INDEX-v171.csv',toCsv([['Drawing path','Type','Validation'],...artifacts.map(a=>[a.name,a.type,a.validation])]),'text/csv;charset=utf-8','v171 artifact register','DRAWING_INDEX');
    const summary={version:VERSION,modelRevision:rev,artifactCount:artifacts.length,dxfCount:artifacts.filter(a=>a.type==='application/dxf').length,holdCount:artifacts.filter(a=>/HOLD/.test(a.validation||'')).length,gapCount:gaps.length,roomFresh,facadeScheduleMatched:facadeAudit.ok,structuralStatus:statuses.structural?.status||'HOLD',additiveOnly:true};
    return {version:VERSION,modelRevision:rev,folder:FOLDER,artifacts,gaps,statuses,summary,provenance};
  }
  return {version:VERSION,FOLDER,buildArtifacts,Dxf2000,validPoly,polyArea:area};
});
