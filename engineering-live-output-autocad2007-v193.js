/* TERRAVEX v193.0.0
 * Live Output Centre DXF compatibility repair for AutoCAD 2007 / Autodesk.
 * Additive: wraps only the existing selected-design 2D / 3D export commands.
 * Source builders remain authoritative; this module converts their explicit-unit
 * R12/R2000 entities into a normalised AC1015 / R2000 / millimetre DXF. Bulges and polyline widths are retained. Unsupported topology is held.
 */
(function (root) {
  'use strict';
  if (!root || !root.document) return;
  const VERSION = '193.0.0';
  const $ = (id) => root.document.getElementById(id);
  const PALETTE = { '0':'#d7e6ef', 'NOTES':'#e5c17e', 'FACADE_SHELL':'#7ab6c9', 'ROOF_SHELL':'#b5a4d8', 'DIM':'#9fb4c4' };
  const COLOR_BY_LAYER = (name) => PALETTE[name] || (/(FOUND|FOOT|PILE|SLAB)/i.test(name) ? '#d8ad75' : /(GRID|AXIS)/i.test(name) ? '#6f9eb1' : /(ROOM|ZONE|PARTITION)/i.test(name) ? '#74bdab' : /(FACADE|WALL|PERIM|OUTLINE)/i.test(name) ? '#8ac5d4' : '#c7d5df');
  const state = { ready:false, busy:false, last:null, originals:null, applied:false, observer:null, retry:null };
  const num = (v, d=0) => { const n=Number(v); return Number.isFinite(n) ? n : d; };
  const fmt = (v) => Number(v).toFixed(6).replace(/\.?(?:0+)$/,'');
  const pair = (c,v) => `${c}\r\n${v}\r\n`;
  const cleanText = (s) => String(s ?? '').replace(/[\r\n\x00-\x1f]/g,' ').replace(/[^\x20-\x7E]/g,'?').slice(0,240);
  function parsePairs(text) {
    const lines=String(text||'').replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n');
    while(lines.length && lines[lines.length-1].trim()==='') lines.pop();
    if(lines.length<4 || lines.length%2!==0) throw new Error('DXF source is incomplete: group-code/value pairs are not balanced.');
    const out=[];
    for(let i=0;i<lines.length;i+=2){
      const code=Number(lines[i].trim());
      if(!Number.isInteger(code)) throw new Error(`Invalid DXF group code at line ${i+1}.`);
      out.push({code,value:lines[i+1]});
    }
    return out;
  }
  function findHeaderValue(pairs, variable, valueCode) {
    const i=pairs.findIndex((p,j)=>p.code===9 && p.value.trim()===variable);
    if(i<0) return null;
    for(let j=i+1;j<Math.min(pairs.length,i+8);j++) if(pairs[j].code===valueCode) return pairs[j].value.trim();
    return null;
  }
  function unitFactor(unitCode) {
    const factors={1:25.4,2:304.8,3:1609344,4:1,5:10,6:1000,7:1000000,8:0.0000254,9:0.0254,10:914.4,11:1e-7,12:1e-6,13:0.001,14:100,15:10000,16:100000,17:1000000};
    return factors[Number(unitCode)] || null;
  }
  function getSections(pairs) {
    let header=null, entities=null, blocks=null, section=null;
    for(let i=0;i<pairs.length;i++){
      const p=pairs[i];
      if(p.code===0 && p.value.trim()==='SECTION' && pairs[i+1]?.code===2){ section=pairs[i+1].value.trim().toUpperCase(); if(section==='HEADER')header=[]; else if(section==='ENTITIES')entities=[]; else if(section==='BLOCKS')blocks=[]; i++; continue; }
      if(p.code===0 && p.value.trim()==='ENDSEC'){section=null;continue;}
      if(section==='HEADER')header.push(p);
      if(section==='ENTITIES')entities.push(p);
      if(section==='BLOCKS')blocks.push(p);
    }
    if(!header) throw new Error('DXF HEADER section is missing.');
    if(!entities) throw new Error('DXF ENTITIES section is missing.');
    return {header,entities,blocks:blocks||[]};
  }
  function group(record, code, fallback=null) { const p=record.find(x=>x.code===code); return p ? p.value.trim() : fallback; }
  function allGroups(record, code) { return record.filter(x=>x.code===code).map(x=>x.value.trim()); }
  function parseEntityRecords(flat, blockMap=null, nested=false) {
    const records=[];
    for(let i=0;i<flat.length;){
      if(flat[i].code!==0){i++;continue;}
      const start=i, type=flat[i].value.trim().toUpperCase(); i++;
      while(i<flat.length && flat[i].code!==0)i++;
      records.push({type,pairs:flat.slice(start,i)});
    }
    const out=[];
    for(let i=0;i<records.length;i++){
      const r=records[i];
      if(r.type==='POLYLINE'){
        const vertices=[]; let j=i+1; const flags=num(group(r.pairs,70,0));
        if(flags&16 || flags&64) throw new Error('POLYLINE mesh/polyface geometry is not supported by the Live Output converter; source is held to prevent topology loss.');
        const is3d=(flags&8)!==0, elevation=num(group(r.pairs,30,0));
        while(j<records.length && records[j].type==='VERTEX'){
          const vp=records[j].pairs, sw=num(group(vp,40,0)), ew=num(group(vp,41,0)), bulge=num(group(vp,42,0));
          if(is3d && (Math.abs(sw)>1e-9 || Math.abs(ew)>1e-9 || Math.abs(bulge)>1e-9)) throw new Error('A 3D POLYLINE contains unsupported vertex width/bulge data; source is held rather than flattened.');
          vertices.push(is3d?[num(group(vp,10)),num(group(vp,20)),num(group(vp,30))]:[num(group(vp,10)),num(group(vp,20)),num(group(vp,30),elevation),sw,ew,bulge]); j++;
        }
        if(j>=records.length || records[j].type!=='SEQEND') throw new Error('A POLYLINE is missing its VERTEX / SEQEND sequence.');
        out.push({type:is3d?'POLYLINE':'LWPOLYLINE',layer:group(r.pairs,8,'0'),closed:(flags&1)!==0,vertices,sourceFlags:flags});
        i=j; continue;
      }
      if(r.type==='VERTEX'||r.type==='SEQEND') continue;
      const p=r.pairs, layer=group(p,8,'0');
      if(r.type==='LINE') out.push({type:'LINE',layer,a:[num(group(p,10)),num(group(p,20)),num(group(p,30))],b:[num(group(p,11)),num(group(p,21)),num(group(p,31))]});
      else if(r.type==='TEXT'||r.type==='MTEXT') out.push({type:'TEXT',layer,p:[num(group(p,10)),num(group(p,20)),num(group(p,30))],height:num(group(p,40),180),text:group(p,1,''),rotation:num(group(p,50)),width:num(group(p,41),1)});
      else if(r.type==='3DFACE') out.push({type:'3DFACE',layer,points:[10,11,12,13].map(c=>[num(group(p,c)),num(group(p,c+10)),num(group(p,c+20))])});
      else if(r.type==='LWPOLYLINE') {
        const vertices=[]; let current=null; const elevation=num(group(p,38)), constantWidth=num(group(p,43,0));
        for(const g of p){
          if(g.code===10){ if(current)vertices.push(current); current=[num(g.value),0,elevation,constantWidth,constantWidth,0]; }
          else if(current && g.code===20)current[1]=num(g.value);
          else if(current && g.code===40)current[3]=num(g.value);
          else if(current && g.code===41)current[4]=num(g.value);
          else if(current && g.code===42)current[5]=num(g.value);
        }
        if(current)vertices.push(current);
        if(vertices.some(v=>Math.abs(v[5])>1e-9) && vertices.length<2) throw new Error('LWPOLYLINE bulge data is incomplete.');
        out.push({type:'LWPOLYLINE',layer,vertices,closed:(num(group(p,70,0))&1)!==0});
      }
      else if(r.type==='CIRCLE') out.push({type:'CIRCLE',layer,c:[num(group(p,10)),num(group(p,20)),num(group(p,30))],radius:num(group(p,40))});
      else if(r.type==='ARC') out.push({type:'ARC',layer,c:[num(group(p,10)),num(group(p,20)),num(group(p,30))],radius:num(group(p,40)),start:num(group(p,50)),end:num(group(p,51))});
      else if(r.type==='POINT') out.push({type:'POINT',layer,p:[num(group(p,10)),num(group(p,20)),num(group(p,30))]});
      else if(r.type==='SOLID'||r.type==='TRACE') out.push({type:'3DFACE',layer,points:[[10,20,30],[11,21,31],[13,23,33],[12,22,32]].map(c=>c.map(code=>num(group(p,code))))});
      else if(r.type==='DIMENSION') {
        if(nested) throw new Error('Nested DIMENSION inside an anonymous dimension block is not supported.');
        const blockName=group(p,2,''); const raw=blockMap?.get(blockName);
        if(!raw) throw new Error(`DIMENSION ${blockName||'(unnamed)'} has no display block. Export held rather than dropping dimension graphics.`);
        const exploded=parseEntityRecords(raw,blockMap,true);
        if(!exploded.length) throw new Error(`DIMENSION ${blockName} display block is empty.`);
        exploded.forEach(x=>{if(!x.layer||x.layer==='0')x.layer=layer;out.push(x);});
      }
      else throw new Error(`Unsupported source entity ${r.type}. Export is held to avoid silently losing CAD geometry.`);
    }
    if(!out.length) throw new Error('DXF contains no supported model-space entities.');
    return out;
  }
  function parseEntityRecordsBlockMap(flat) {
    const map=new Map(); let i=0;
    while(i<flat.length){
      if(flat[i].code!==0 || flat[i].value.trim().toUpperCase()!=='BLOCK'){i++;continue;}
      const headStart=i; i++; while(i<flat.length&&flat[i].code!==0)i++;
      const head=flat.slice(headStart,i), name=(head.find(p=>p.code===2)?.value||'').trim();
      const contentStart=i;
      while(i<flat.length && !(flat[i].code===0&&flat[i].value.trim().toUpperCase()==='ENDBLK'))i++;
      if(name)map.set(name,flat.slice(contentStart,i));
      if(i<flat.length)i++;
    }
    return map;
  }
  function scaleEntities(entities, factor) {
    return entities.map(e=>{
      const q={...e};
      if(e.a)q.a=e.a.map(v=>v*factor); if(e.b)q.b=e.b.map(v=>v*factor);
      if(e.p)q.p=e.p.map(v=>v*factor); if(e.c)q.c=e.c.map(v=>v*factor);
      if(e.vertices)q.vertices=e.vertices.map(p=>p.map((v,i)=>i===5?v:v*factor)); if(e.points)q.points=e.points.map(p=>p.map(v=>v*factor));
      if(Number.isFinite(e.height))q.height=e.height*factor; if(Number.isFinite(e.radius))q.radius=e.radius*factor;
      return q;
    });
  }
  function computeExtents(entities) {
    const pts=[];
    for(const e of entities){ if(e.a)pts.push(e.a); if(e.b)pts.push(e.b); if(e.p)pts.push(e.p); if(e.c)pts.push(e.c); if(e.vertices)pts.push(...e.vertices); if(e.points)pts.push(...e.points); if(e.radius>0&&e.c){pts.push([e.c[0]-e.radius,e.c[1]-e.radius,e.c[2]],[e.c[0]+e.radius,e.c[1]+e.radius,e.c[2]]);} }
    if(!pts.length) throw new Error('DXF extent calculation found no geometry.');
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),zs=pts.map(p=>p[2]||0);
    return {minX:Math.min(...xs),minY:Math.min(...ys),minZ:Math.min(...zs),maxX:Math.max(...xs),maxY:Math.max(...ys),maxZ:Math.max(...zs)};
  }
  function writeR2000(entities, meta={}) {
    let handle=0x20; const next=()=>((handle++).toString(16).toUpperCase());
    const layers=[...new Set(['0',...entities.map(e=>e.layer||'0')])].map(name=>name.slice(0,255));
    const colours=layers.map(name=>[name,(/HOLD|WARN|ERROR/i.test(name)?1:/(DIM|LEVEL|GRID)/i.test(name)?2:/(SLAB|FOOT|FOUND)/i.test(name)?4:/(FACADE|OUTLINE|PERIM|ROOF)/i.test(name)?8:7)]);
    const ext=computeExtents(entities), cx=(ext.minX+ext.maxX)/2, cy=(ext.minY+ext.maxY)/2, cz=(ext.minZ+ext.maxZ)/2;
    const span=Math.max(ext.maxX-ext.minX,ext.maxY-ext.minY,ext.maxZ-ext.minZ,1000), viewHeight=span*1.28;
    let header='0\nSECTION\n2\nHEADER\n'+pair(9,'$ACADVER')+pair(1,'AC1015')+pair(9,'$DWGCODEPAGE')+pair(3,'ANSI_1252')+pair(9,'$INSUNITS')+pair(70,4)+pair(9,'$MEASUREMENT')+pair(70,1)+pair(9,'$HANDSEED')+pair(5,'FFFFFF')+pair(9,'$LUNITS')+pair(70,2)+pair(9,'$LUPREC')+pair(70,0)+pair(9,'$EXTMIN')+pair(10,fmt(ext.minX))+pair(20,fmt(ext.minY))+pair(30,fmt(ext.minZ))+pair(9,'$EXTMAX')+pair(10,fmt(ext.maxX))+pair(20,fmt(ext.maxY))+pair(30,fmt(ext.maxZ))+pair(9,'$VIEWCTR')+pair(10,fmt(cx))+pair(20,fmt(cy))+pair(9,'$VIEWSIZE')+pair(40,fmt(viewHeight))+ '0\nENDSEC\n';
    const table=(name, owner, records)=>'0\nTABLE\n'+pair(2,name)+pair(5,owner)+pair(330,'0')+pair(100,'AcDbSymbolTable')+pair(70,records.length)+records.join('')+'0\nENDTAB\n';
    const ltOwner='2', layerOwner='3', styleOwner='4', dimOwner='5', blockOwner='6', vportOwner='7';
    const ltypeRec='0\nLTYPE\n'+pair(5,next())+pair(330,ltOwner)+pair(100,'AcDbSymbolTableRecord')+pair(100,'AcDbLinetypeTableRecord')+pair(2,'CONTINUOUS')+pair(70,0)+pair(3,'Solid line')+pair(72,65)+pair(73,0)+pair(40,0);
    const layerRecords=colours.map(([name,color])=>'0\nLAYER\n'+pair(5,next())+pair(330,layerOwner)+pair(100,'AcDbSymbolTableRecord')+pair(100,'AcDbLayerTableRecord')+pair(2,name)+pair(70,0)+pair(62,color)+pair(6,'CONTINUOUS'));
    const styleRec='0\nSTYLE\n'+pair(5,next())+pair(330,styleOwner)+pair(100,'AcDbSymbolTableRecord')+pair(100,'AcDbTextStyleTableRecord')+pair(2,'Standard')+pair(70,0)+pair(40,0)+pair(41,1)+pair(50,0)+pair(71,0)+pair(42,250)+pair(3,'txt.shx')+pair(4,'');
    const dimRec='0\nDIMSTYLE\n'+pair(105,next())+pair(330,dimOwner)+pair(100,'AcDbSymbolTableRecord')+pair(100,'AcDbDimStyleTableRecord')+pair(2,'Standard')+pair(70,0)+pair(3,' mm')+pair(40,1)+pair(41,180)+pair(42,100)+pair(140,250)+pair(141,250)+pair(144,0.001)+pair(145,0)+pair(146,1)+pair(147,0.625)+pair(71,0)+pair(72,0)+pair(73,0)+pair(74,0)+pair(75,0)+pair(76,0)+pair(77,1)+pair(78,8);
    const vport='0\nVPORT\n'+pair(5,next())+pair(330,vportOwner)+pair(100,'AcDbSymbolTableRecord')+pair(100,'AcDbViewportTableRecord')+pair(2,'*ACTIVE')+pair(70,0)+pair(10,0)+pair(20,0)+pair(11,1)+pair(21,1)+pair(12,fmt(cx))+pair(22,fmt(cy))+pair(13,0)+pair(23,0)+pair(14,10)+pair(24,10)+pair(15,10)+pair(25,10)+pair(16,0)+pair(26,0)+pair(36,1)+pair(17,fmt(cx))+pair(27,fmt(cy))+pair(37,fmt(cz))+pair(40,fmt(viewHeight))+pair(41,1.6)+pair(42,50)+pair(43,0)+pair(44,0)+pair(50,0)+pair(51,0)+pair(68,0)+pair(69,1)+pair(71,0)+pair(72,100)+pair(73,1)+pair(74,1)+pair(75,0)+pair(76,0)+pair(77,0)+pair(78,0);
    const modelRec='8', paperRec='9';
    const blockRecords=[['*Model_Space',modelRec],['*Paper_Space',paperRec]].map(([name,rec])=>'0\nBLOCK_RECORD\n'+pair(5,rec)+pair(330,blockOwner)+pair(100,'AcDbSymbolTableRecord')+pair(100,'AcDbBlockTableRecord')+pair(2,name)+pair(70,0));
    const tables='0\nSECTION\n2\nTABLES\n'+table('VPORT',vportOwner,[vport])+table('LTYPE',ltOwner,[ltypeRec])+table('LAYER',layerOwner,layerRecords)+table('STYLE',styleOwner,[styleRec])+table('DIMSTYLE',dimOwner,[dimRec])+table('BLOCK_RECORD',blockOwner,blockRecords)+'0\nENDSEC\n';
    const makeBlock=(name,record)=>'0\nBLOCK\n'+pair(5,next())+pair(330,record)+pair(100,'AcDbEntity')+pair(8,'0')+pair(100,'AcDbBlockBegin')+pair(2,name)+pair(70,0)+pair(10,0)+pair(20,0)+pair(30,0)+pair(3,name)+pair(1,'')+'0\nENDBLK\n'+pair(5,next())+pair(330,record)+pair(100,'AcDbEntity')+pair(8,'0')+pair(100,'AcDbBlockEnd');
    const blocks='0\nSECTION\n2\nBLOCKS\n'+makeBlock('*Model_Space',modelRec)+makeBlock('*Paper_Space',paperRec)+'0\nENDSEC\n';
    const entitiesText=[];
    const base=(type,layer,subclass)=>'0\n'+type+'\n'+pair(5,next())+pair(330,modelRec)+pair(100,'AcDbEntity')+pair(8,layer||'0')+pair(100,subclass);
    for(const e of entities){
      if(e.type==='LINE') entitiesText.push(base('LINE',e.layer,'AcDbLine')+pair(10,fmt(e.a[0]))+pair(20,fmt(e.a[1]))+pair(30,fmt(e.a[2]))+pair(11,fmt(e.b[0]))+pair(21,fmt(e.b[1]))+pair(31,fmt(e.b[2])));
      else if(e.type==='TEXT') entitiesText.push(base('TEXT',e.layer,'AcDbText')+pair(10,fmt(e.p[0]))+pair(20,fmt(e.p[1]))+pair(30,fmt(e.p[2]))+pair(40,fmt(Math.max(1,e.height)))+pair(1,cleanText(e.text))+pair(50,fmt(e.rotation||0))+pair(41,fmt(e.width||1))+pair(7,'Standard')+pair(72,0)+pair(73,0));
      else if(e.type==='3DFACE'){ let s=base('3DFACE',e.layer,'AcDbFace'); e.points.forEach((p,i)=>{s+=pair(10+i,fmt(p[0]))+pair(20+i,fmt(p[1]))+pair(30+i,fmt(p[2]));}); entitiesText.push(s); }
      else if(e.type==='CIRCLE') entitiesText.push(base('CIRCLE',e.layer,'AcDbCircle')+pair(10,fmt(e.c[0]))+pair(20,fmt(e.c[1]))+pair(30,fmt(e.c[2]))+pair(40,fmt(e.radius)));
      else if(e.type==='ARC') entitiesText.push(base('ARC',e.layer,'AcDbCircle')+pair(10,fmt(e.c[0]))+pair(20,fmt(e.c[1]))+pair(30,fmt(e.c[2]))+pair(40,fmt(e.radius))+pair(100,'AcDbArc')+pair(50,fmt(e.start))+pair(51,fmt(e.end)));
      else if(e.type==='POINT') entitiesText.push(base('POINT',e.layer,'AcDbPoint')+pair(10,fmt(e.p[0]))+pair(20,fmt(e.p[1]))+pair(30,fmt(e.p[2])));
      else if(e.type==='LWPOLYLINE'){
        const z=e.vertices[0]?.[2]||0; let s=base('LWPOLYLINE',e.layer,'AcDbPolyline')+pair(90,e.vertices.length)+pair(70,e.closed?1:0)+pair(38,fmt(z));
        e.vertices.forEach(p=>{s+=pair(10,fmt(p[0]))+pair(20,fmt(p[1])); if(Math.abs(p[3]||0)>1e-9)s+=pair(40,fmt(p[3])); if(Math.abs(p[4]||0)>1e-9)s+=pair(41,fmt(p[4])); if(Math.abs(p[5]||0)>1e-9)s+=pair(42,fmt(p[5]));}); entitiesText.push(s);
      }
      else if(e.type==='POLYLINE'){
        const parentHandle=next(), pbase='0\nPOLYLINE\n'+pair(5,parentHandle)+pair(330,modelRec)+pair(100,'AcDbEntity')+pair(8,e.layer||'0')+pair(100,'AcDb3dPolyline')+pair(66,1)+pair(10,0)+pair(20,0)+pair(30,0)+pair(70,8+(e.closed?1:0));
        let s=pbase;
        e.vertices.forEach(p=>{s+='0\nVERTEX\n'+pair(5,next())+pair(330,parentHandle)+pair(100,'AcDbEntity')+pair(8,e.layer||'0')+pair(100,'AcDbVertex')+pair(100,'AcDb3dPolylineVertex')+pair(10,fmt(p[0]))+pair(20,fmt(p[1]))+pair(30,fmt(p[2]))+pair(70,32);});
        s+='0\nSEQEND\n'+pair(5,next())+pair(330,parentHandle)+pair(100,'AcDbEntity')+pair(8,e.layer||'0'); entitiesText.push(s);
      }
    }
    if(!entitiesText.length) throw new Error('No DXF entities could be written.');
    return {content:header+tables+blocks+'0\nSECTION\n2\nENTITIES\n'+entitiesText.join('')+'0\nENDSEC\n0\nEOF\r\n',ext,entityCount:entities.length,layerCount:layers.length,units:'mm',acadver:'AC1015'};
  }
  function convert(source, expectedKind) {
    const pairs=parsePairs(source), {header,entities:flat,blocks:blockFlat}=getSections(pairs);
    const version=findHeaderValue(header,'$ACADVER',1), unitsRaw=findHeaderValue(header,'$INSUNITS',70), units=unitsRaw===null?null:Number(unitsRaw), factor=unitFactor(units);
    if(!['AC1009','AC1015'].includes(version)) throw new Error(`Unsupported DXF version ${version||'UNKNOWN'}. Supported sources: AC1009/R12 and AC1015/R2000.`);
    if(!factor) throw new Error('SOURCE UNIT HOLD: DXF has no supported explicit $INSUNITS value. Choose/repair source units before conversion; no scale will be guessed.');
    const blockMap=new Map();
    const br=parseEntityRecordsBlockMap(blockFlat);
    for(const [name,raw] of br) blockMap.set(name,raw);
    const entities=parseEntityRecords(flat,blockMap), scaled=scaleEntities(entities,factor);
    if(expectedKind==='2d' && !scaled.some(e=>['LINE','TEXT','LWPOLYLINE','POLYLINE','CIRCLE','ARC','POINT'].includes(e.type))) throw new Error('2D export has no plan geometry.');
    if(expectedKind==='3d' && !scaled.some(e=>e.type==='3DFACE'||e.type==='POLYLINE'||e.type==='LINE')) throw new Error('3D export has no supported spatial geometry.');
    if(scaled.length>300000) throw new Error('DXF exceeds safe entity limit (300,000).');
    const result=writeR2000(scaled,{sourceVersion:version,sourceUnits:units});
    return {...result,sourceVersion:version,sourceUnits:units,scaleFactor:factor,entities:scaled,kind:expectedKind||'drawing'};
  }
  function status(message,kind='info') {
    const p=$('tvxCadCompatibilityStatusV193');
    if(p){p.textContent=String(message);p.dataset.state=kind;}
    const old=$('tvxPersistentOutputStatusV161'); if(old){old.textContent=String(message);old.dataset.state=kind==='error'?'error':kind==='success'?'ready':kind;}
  }
  function safeFilename(name){return String(name).replace(/[^a-z0-9._-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,100)||'TERRAVEX-CAD-R2000-MM.dxf';}
  function download(name, content) {
    const blob=new Blob([content],{type:'application/dxf'}), url=root.URL.createObjectURL(blob), a=root.document.createElement('a');
    a.href=url; a.download=safeFilename(name.endsWith('.dxf')?name:name+'.dxf'); a.rel='noopener'; a.style.display='none';
    (root.document.body||root.document.documentElement).appendChild(a);
    try { a.click(); } finally { a.remove(); }
    // Hold object URL long enough for slower desktop download managers to resolve it.
    root.setTimeout(()=>{ try{root.URL.revokeObjectURL(url);}catch(_){} },60000);
    return true;
  }
  function ensureMonitor() {
    const dock=$('tvxEngineeringLiveOutputCentre'); if(!dock)return null;
    let host=$('tvxCadCompatibilityMonitorV193'); if(host)return host;
    host=root.document.createElement('section'); host.id='tvxCadCompatibilityMonitorV193'; host.className='tvx-cad-compat-monitor-v193'; host.setAttribute('aria-label','AutoCAD 2007 compatible DXF output monitor');
    host.innerHTML='<div class="tvx-cad-compat-head-v193"><div><small>DXF OUTPUT VALIDATION / LIVE PREVIEW</small><b>AUTODESK COMPATIBILITY MONITOR</b><span>AC1015 / R2000 · MILLIMETRES · ASCII DXF</span></div><span class="tvx-cad-compat-badge-v193">AUTOCAD 2007 READY FORMAT</span></div><div class="tvx-cad-compat-meta-v193"><span id="tvxCadCompatibilityStatusV193" role="status" aria-live="polite" data-state="idle">Waiting for 2D / 3D DXF generation…</span><span id="tvxCadCompatibilityMetaV193">No DXF generated in this session.</span></div><canvas id="tvxCadCompatibilityCanvasV193" width="1200" height="420" aria-label="Preview of the latest generated DXF drawing"></canvas><div class="tvx-cad-compat-actions-v193"><button type="button" id="tvxCadCompatibilityRedownloadV193" disabled>↓ Download last verified DXF</button><span>Geometry / extents / units are checked before download. Missing or unsupported source data is held, never silently dropped.</span></div>';
    const inv=$('tvxPersistentOutputInventoryV161');
    if(inv&&inv.parentNode) inv.parentNode.insertBefore(host,inv.nextSibling); else dock.appendChild(host);
    $('tvxCadCompatibilityRedownloadV193')?.addEventListener('click',()=>{if(state.last){download(state.last.fileName,state.last.content);status('DOWNLOAD REQUESTED · '+state.last.fileName,'success');}});
    return host;
  }
  function polylinePreviewPoints(vertices, closed) {
    if(!vertices || !vertices.length) return [];
    const result=[vertices[0].slice(0,3)];
    const segmentCount=vertices.length-1+(closed?1:0);
    for(let i=0;i<segmentCount;i++){
      const a=vertices[i], b=vertices[(i+1)%vertices.length], bulge=num(a[5],0);
      if(Math.abs(bulge)<1e-9){ result.push(b.slice(0,3)); continue; }
      const dx=b[0]-a[0], dy=b[1]-a[1], chord=Math.hypot(dx,dy);
      if(chord<1e-9){ result.push(b.slice(0,3)); continue; }
      const theta=4*Math.atan(bulge), offset=chord*(1-bulge*bulge)/(4*bulge), mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
      const cx=mx-(dy/chord)*offset, cy=my+(dx/chord)*offset, radius=chord*(1+bulge*bulge)/(4*Math.abs(bulge));
      const start=Math.atan2(a[1]-cy,a[0]-cx), steps=Math.max(2,Math.ceil(Math.abs(theta)/(Math.PI/18)));
      for(let k=1;k<=steps;k++){ const angle=start+theta*k/steps; result.push([cx+radius*Math.cos(angle),cy+radius*Math.sin(angle),a[2]||0]); }
    }
    return result;
  }
  function drawPreview(result, mode) {
    const canvas=$('tvxCadCompatibilityCanvasV193'); if(!canvas)return;
    const ctx=canvas.getContext('2d'); if(!ctx)return;
    const W=canvas.width,H=canvas.height; ctx.clearRect(0,0,W,H); ctx.fillStyle='#071724';ctx.fillRect(0,0,W,H);
    const e=result.entities, points=[];
    const project=p=>mode==='3d'?[p[0]+p[1]*.38,p[2]*1.05-p[1]*.25-p[0]*.12]:[p[0],p[1]];
    const add=p=>{if(p)points.push(project(p));};
    for(const x of e){if(x.a)add(x.a);if(x.b)add(x.b);if(x.p)add(x.p);if(x.vertices)x.vertices.forEach(add);if(x.points)x.points.forEach(add);}
    if(!points.length)return;
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),mnx=Math.min(...xs),mxx=Math.max(...xs),mny=Math.min(...ys),mxy=Math.max(...ys),sx=Math.max(1e-9,mxx-mnx),sy=Math.max(1e-9,mxy-mny),scale=Math.min((W-100)/sx,(H-100)/sy),ox=(W-sx*scale)/2-mnx*scale,oy=(H-sy*scale)/2+mxy*scale;
    const XY=p=>[ox+project(p)[0]*scale,oy-project(p)[1]*scale];
    ctx.strokeStyle='rgba(127,164,187,.16)';ctx.lineWidth=1;for(let x=35;x<W;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}for(let y=20;y<H;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    for(const x of e){ctx.strokeStyle=COLOR_BY_LAYER(x.layer);ctx.fillStyle=COLOR_BY_LAYER(x.layer);ctx.lineWidth=1.35;ctx.beginPath();
      if(x.type==='LINE'){const a=XY(x.a),b=XY(x.b);ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
      else if(x.type==='3DFACE'){const pts=x.points.map(XY);ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.globalAlpha=.22;ctx.fill();ctx.globalAlpha=1;ctx.stroke();}
      else if(x.type==='POLYLINE'||x.type==='LWPOLYLINE'){const pts=polylinePreviewPoints(x.vertices,x.closed).map(XY);if(pts.length){ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));if(x.closed)ctx.closePath();ctx.stroke();}}
      else if(x.type==='CIRCLE'||x.type==='ARC'){const c=XY(x.c),r=x.radius*scale;ctx.arc(c[0],c[1],Math.max(1,r),x.type==='ARC'?-x.end*Math.PI/180:0,x.type==='ARC'?-x.start*Math.PI/180:Math.PI*2);ctx.stroke();}
      else if(x.type==='TEXT'){const p=XY(x.p);ctx.font='11px Arial';ctx.fillText(String(x.text||'').slice(0,42),p[0],p[1]);}
      else if(x.type==='POINT'){const p=XY(x.p);ctx.fillRect(p[0]-2,p[1]-2,4,4);}
    }
    ctx.fillStyle='#a9c2d2';ctx.font='12px Arial';ctx.fillText((mode==='3d'?'3D ISOMETRIC PROJECTION':'2D PLAN VIEW')+' · '+e.length+' ENTITIES · '+result.layerCount+' LAYERS',18,H-16);
  }
  function generate(kind) {
    if(state.busy){status('EXPORT BUSY · Wait for the current DXF generation to finish.','warning');return false;}
    state.busy=true;
    try {
      const api=root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
      if(!api)throw new Error('The v111 floor-coordination DXF source builder is not loaded. Refresh after confirming its GitHub file is present.');
      const build=kind==='2d'?api.buildAllFloorPlansDXF:api.buildMainBuildingDXF;
      if(typeof build!=='function')throw new Error('The current '+kind.toUpperCase()+' CAD source builder is unavailable.');
      const source=build.call(api);
      if(!source||typeof source.content!=='string')throw new Error('The source CAD builder returned no DXF content.');
      const result=convert(source.content,kind);
      const fileName=kind==='2d'?'TERRAVEX-LIVE-OUTPUT-CENTRE-2D-FLOOR-PLANS-AUTOCAD2007-R2000-MM.dxf':'TERRAVEX-LIVE-OUTPUT-CENTRE-3D-BUILDING-MODEL-AUTOCAD2007-R2000-MM.dxf';
      const audit={acadver:result.acadver,units:result.units,entityCount:result.entityCount,layerCount:result.layerCount,sourceUnits:result.sourceUnits,scaleFactor:result.scaleFactor,extents:result.ext};
      state.last={fileName,content:result.content,audit,kind,entities:result.entities};
      drawPreview(result,kind);
      const meta=$('tvxCadCompatibilityMetaV193'); if(meta)meta.textContent=`${fileName} · ${(new Blob([result.content]).size/1024).toFixed(1)} KB · ${result.entityCount} entities · ${result.layerCount} layers · source unit ${result.sourceUnits} → mm`;
      const redl=$('tvxCadCompatibilityRedownloadV193'); if(redl)redl.disabled=false;
      ensureMonitor();
      download(fileName,result.content);
      status(`VERIFIED DXF DOWNLOAD INITIATED · ${result.acadver} / R2000 · mm · ${result.entityCount} entities · ${kind.toUpperCase()} preview updated`,'success');
      root.dispatchEvent(new CustomEvent('terravex:autocad2007-dxf-ready',{detail:{version:VERSION,...audit,fileName,kind}}));
      return true;
    } catch(err) {
      status('DXF EXPORT HELD · '+String(err?.message||err),'error');
      return false;
    } finally { state.busy=false; }
  }
  function apply() {
    const studio=root.TERRAVEX_ENGINEERING_STUDIO;
    const api=root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
    if(!studio||!api){state.ready=false;return false;}
    if(!state.originals)state.originals={plan:studio.exportCatalogPlanDXF,massing:studio.exportCatalogMassingDXF};
    studio.exportCatalogPlanDXF=function(){return generate('2d');};
    studio.exportCatalogMassingDXF=function(){return generate('3d');};
    state.ready=true;state.applied=true;
    ensureMonitor();
    return true;
  }
  function boot(){
    ensureMonitor();
    if(apply())return;
    let tries=0;state.retry=root.setInterval(()=>{tries++;ensureMonitor();if(apply()||tries>40){root.clearInterval(state.retry);state.retry=null;}},250);
  }
  const api={version:VERSION,convertDxf:convert,parsePairs,unitFactor,parseEntityRecordsBlockMap,generate,status,apply,getState:()=>({ready:state.ready,last:state.last?{fileName:state.last.fileName,audit:state.last.audit,kind:state.last.kind}:null})};
  root.TERRAVEX_LIVE_OUTPUT_AUTOCAD2007_V193=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(typeof window!=='undefined'?window:globalThis);
