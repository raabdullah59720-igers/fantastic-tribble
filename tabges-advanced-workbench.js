/* TABGES v106 AI Design Bridge / Advanced CAD / Prompt / Drawing Review Workbench.
 * Additive module. No third-party code, API keys, or destructive legacy edits.
 * DXF output is ASCII DXF (R12-compatible entities); it is not native DWG or ACIS solids.
 */
(function (root) {
  'use strict';
  const VERSION = '106.0.0';
  const PROJECT_KEY = 'terravex:tabges:project:v1';
  const ENDPOINT_KEY = 'terravex:tabges:secure-ai-endpoint:v1';
  const ACCESS_KEY = 'terravex:tabges:ai-access-token:v1';
  const MAX_FILE_BYTES = 12 * 1024 * 1024;
  const TYPES = ['residential','commercial','office','hotel','healthcare','education','industrial','mixed'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function byId(id) { return document.getElementById(id); }
  function safeProject() { try { const p=JSON.parse(localStorage.getItem(PROJECT_KEY)||'null'); return p && p.schemaVersion===1 ? p : null; } catch (_) { return null; } }
  function num(v, fallback=0) { const n=Number(v); return Number.isFinite(n)?n:fallback; }
  function ascii(s) { return String(s||'').normalize('NFKD').replace(/[^\x20-\x7E]/g,' ').replace(/[<>\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,180); }
  function dxfPair(code,value) { return String(code)+'\n'+String(value)+'\n'; }
  function dxfLine(x1,y1,z1,x2,y2,z2,layer) { return dxfPair(0,'LINE')+dxfPair(8,layer)+dxfPair(10,x1)+dxfPair(20,y1)+dxfPair(30,z1)+dxfPair(11,x2)+dxfPair(21,y2)+dxfPair(31,z2); }
  function dxfText(x,y,z,height,text,layer='A-ANNO') { return dxfPair(0,'TEXT')+dxfPair(8,layer)+dxfPair(10,x)+dxfPair(20,y)+dxfPair(30,z)+dxfPair(40,height)+dxfPair(1,ascii(text)); }
  function dxfFace(a,b,c,d,layer) { let out=dxfPair(0,'3DFACE')+dxfPair(8,layer); [a,b,c,d||c].forEach((p,i)=>{out+=dxfPair(10+i,p[0])+dxfPair(20+i,p[1])+dxfPair(30+i,p[2]);}); return out; }
  function dxfDocument(entities, layerNames, units=4) {
    const colors=[7,4,3,2,6,1,5,30,140,8,150,32];
    let tables=dxfPair(0,'SECTION')+dxfPair(2,'TABLES')+dxfPair(0,'TABLE')+dxfPair(2,'LAYER')+dxfPair(70,layerNames.length);
    layerNames.forEach((name,i)=>{tables+=dxfPair(0,'LAYER')+dxfPair(2,name)+dxfPair(70,0)+dxfPair(62,colors[i%colors.length])+dxfPair(6,'CONTINUOUS');});
    tables+=dxfPair(0,'ENDTAB')+dxfPair(0,'ENDSEC');
    const header=dxfPair(0,'SECTION')+dxfPair(2,'HEADER')+dxfPair(9,'$ACADVER')+dxfPair(1,'AC1009')+dxfPair(9,'$LUNITS')+dxfPair(70,2)+dxfPair(9,'$LUPREC')+dxfPair(70,3)+dxfPair(0,'ENDSEC');
    return header+tables+dxfPair(0,'SECTION')+dxfPair(2,'ENTITIES')+entities+dxfPair(0,'ENDSEC')+dxfPair(0,'EOF');
  }
  function getDims(project) {
    const w=project && project.footprint ? num(project.footprint.widthM,20)*1000 : 20000;
    const d=project && project.footprint ? num(project.footprint.depthM,15)*1000 : 15000;
    return {w:Math.max(3000,Math.min(500000,w)),d:Math.max(3000,Math.min(500000,d)),assumed:!project?.footprint};
  }
  function planEntities(project, floor) {
    const {w,d}=getDims(project); let e='';
    const L='A-WALL', S='A-SPACE', C='A-CORE', D='A-DIMS', A='A-ANNO';
    const line=(x1,y1,x2,y2,layer=L)=>{e+=dxfLine(x1,y1,0,x2,y2,0,layer);};
    line(0,0,w,0);line(w,0,w,d);line(w,d,0,d);line(0,d,0,0);
    const coreW=Math.min(w*.2,4200),coreD=Math.min(d*.2,4200),cx=w/2,cy=d/2;
    line(cx-coreW/2,cy-coreD/2,cx+coreW/2,cy-coreD/2,C);line(cx+coreW/2,cy-coreD/2,cx+coreW/2,cy+coreD/2,C);line(cx+coreW/2,cy+coreD/2,cx-coreW/2,cy+coreD/2,C);line(cx-coreW/2,cy+coreD/2,cx-coreW/2,cy-coreD/2,C);
    e+=dxfText(cx-coreW*.32,cy,0,220,'LIFT / STAIR CORE',C);
    const units=Math.max(0,Math.min(200,num(floor.unitsPerFloor)));
    if(units){const cols=Math.min(4,Math.max(1,Math.ceil(Math.sqrt(Math.min(units,16))))),rows=Math.ceil(Math.min(units,16)/cols),cw=w/cols,ch=d/rows;
      for(let r=1;r<rows;r++)line(0,r*ch,w,r*ch,S);for(let c=1;c<cols;c++)line(c*cw,0,c*cw,d,S);
      for(let i=0;i<Math.min(units,16);i++){const x=(i%cols)*cw+250,y=d-(Math.floor(i/cols)+1)*ch+300;e+=dxfText(x,y,0,180,`UNIT ${i+1} · ${floor.bedroomsPerUnit||0} BED / ${floor.bathroomsPerUnit||0} BATH`,S);}
      if(units>16)e+=dxfText(250,350,0,180,`PLUS ${units-16} UNITS NOT SPATIALLY DRAWN`,A);
    }
    const spaces=(floor.spaces||[]).slice(0,30);let sy=d+600;
    spaces.forEach(sp=>{e+=dxfText(0,sy,0,180,`${sp.count||1} X ${sp.label||sp.type}${sp.perUnit?' / UNIT':''}`,S);sy+=260;});
    if(floor.parking)e+=dxfText(300,d-500,0,220,'PARKING ZONE',S);
    if(floor.lobby)e+=dxfText(300,d-850,0,220,'LOBBY / RECEPTION',S);
    if(floor.entrance)e+=dxfText(w/2-700,-650,0,220,'MAIN ENTRANCE (INDICATIVE)',A);
    // Overall dimensions, in millimetres. These annotate entered/assumed footprint only.
    line(0,-1100,w,-1100,D);line(0,-1250,0,-950,D);line(w,-1250,w,-950,D);e+=dxfText(w/2-500,-950,0,220,`WIDTH ${Math.round(w)} mm`,D);
    line(w+1100,0,w+1100,d,D);line(w+950,0,w+1250,0,D);line(w+950,d,w+1250,d,D);e+=dxfText(w+1300,d/2,0,220,`DEPTH ${Math.round(d)} mm`,D);
    e+=dxfText(0,d+1400,0,280,'TABGES CONCEPT DRAWING - VERIFY DIMENSIONS / NOT FOR CONSTRUCTION',A);
    e+=dxfText(0,d+950,0,220,`${ascii(floor.label)} | PROJECT STOREYS ${project.storeys} | UNITS/FLOOR ${units}`,A);
    if(!project.footprint)e+=dxfText(0,d+650,0,180,'PLACEHOLDER EXTENTS 20m x 15m - USER FOOTPRINT NOT PROVIDED',A);
    return e;
  }
  function makePlanDxf(project, level) {
    const floor=(project.floors||[])[Math.max(0,Math.min((project.storeys||1)-1,(level||1)-1))]||{label:'Floor 1',spaces:[]};
    return dxfDocument(planEntities(project,floor),['0','A-WALL','A-SPACE','A-CORE','A-DIMS','A-ANNO']);
  }
  function sectionSvg(project, selected, axis='A-A') {
    const n=Math.max(1,Math.min(100,num(project.storeys,1))), fh=num(project.floorToFloorM,3.3), dims=getDims(project), w=axis==='B-B'?dims.d:dims.w, d=axis==='B-B'?dims.w:dims.d, assumed=dims.assumed;
    const width=680,height=500,left=150,right=500,top=38,bottom=440,buildingH=bottom-top,step=buildingH/n,coreL=300,coreR=355;
    let lines='';
    for(let i=0;i<=n;i++){const y=bottom-i*step;lines+=`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="sec-slab"/><text x="${left-12}" y="${y+3}" text-anchor="end" class="sec-small">${i===0?'G':i}</text>`;}
    const selY=bottom-(Math.max(1,Math.min(n,selected))*step);
    const columns=[left+20,right-20];let col='';columns.forEach(x=>{col+=`<rect x="${x-5}" y="${top}" width="10" height="${buildingH}" class="sec-column"/>`;});
    let stair='';const stairY=bottom-n*step;
    for(let f=0;f<n;f++){const y=bottom-(f+.5)*step;stair+=`<path d="M${coreL+4} ${y+step*.28} h${(coreR-coreL-8)/2} v-${step*.25} h${(coreR-coreL-8)/2} v-${step*.25}" class="sec-stair"/>`;}
    const scale=`1 floor ≈ ${fh.toFixed(2)} m`;const title=`SECTION ${axis} · ${n} STOREYS · ${scale}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Schematic building section"><style>svg{background:#07111d}.sec-outline{fill:#102d43;stroke:#8bd8f5;stroke-width:2}.sec-slab{stroke:#d3e9f5;stroke-width:1.5}.sec-column{fill:#58c6ef;opacity:.8}.sec-core{fill:#123d55;stroke:#50c6ef;stroke-width:2}.sec-stair{fill:none;stroke:#ffc86d;stroke-width:1.2}.sec-small{font:10px Arial;fill:#9db7ca}.sec-title{font:bold 13px Arial;fill:#e7f3fb}.sec-label{font:bold 10px Arial;fill:#bce8fa}.sec-highlight{stroke:#ffc86d;stroke-width:3;stroke-dasharray:6 4}.sec-ground{stroke:#91a6b7;stroke-width:3}</style><text x="22" y="22" class="sec-title">${esc(title)}</text><rect x="${left}" y="${top}" width="${right-left}" height="${buildingH}" class="sec-outline"/>${lines}${col}<rect x="${coreL}" y="${top}" width="${coreR-coreL}" height="${buildingH}" class="sec-core"/><text x="${(coreL+coreR)/2}" y="${top+20}" text-anchor="middle" class="sec-label">CORE</text>${stair}<line x1="${left-25}" y1="${selY}" x2="${right+25}" y2="${selY}" class="sec-highlight"/><text x="${right+32}" y="${selY+4}" class="sec-label">SELECTED F${selected}</text><line x1="${left-45}" y1="${bottom}" x2="${right+45}" y2="${bottom}" class="sec-ground"/><text x="22" y="470" class="sec-small">Indicative footprint: ${Math.round(w)} × ${Math.round(d)} mm ${assumed?'(placeholder dimensions)':'(entered dimensions)'}</text><text x="22" y="486" class="sec-small">Schematic section only · stairs/core shown conceptually · not a dimensioned structural section.</text></svg>`;
  }
  function sectionEntities(project, selected, axis='A-A') {
    const n=Math.max(1,Math.min(100,num(project.storeys,1))),fh=num(project.floorToFloorM,3.3),dims=getDims(project),w=axis==='B-B'?dims.d:dims.w;let e='';const W=w,Z=n*fh*1000,coreW=Math.min(w*.2,4200),cx=w/2;
    const l=(x1,z1,x2,z2,layer='A-SECTION')=>{e+=dxfLine(x1,0,z1,x2,0,z2,layer);};
    l(0,0,W,0);l(0,Z,W,Z);l(0,0,0,Z);l(W,0,W,Z);
    for(let i=0;i<=n;i++){const z=i*fh*1000;l(0,z,W,z,'A-SLAB');e+=dxfText(W+500,z,0,180,`LEVEL ${i}`, 'A-ANNO');}
    l(cx-coreW/2,0,cx-coreW/2,Z,'S-CORE');l(cx+coreW/2,0,cx+coreW/2,Z,'S-CORE');
    const colW=Math.max(250,Math.min(500,w*.025));[w*.08,w*.92].forEach(x=>{l(x-colW/2,0,x-colW/2,Z,'S-COLUMN');l(x+colW/2,0,x+colW/2,Z,'S-COLUMN');});
    const z=(Math.max(1,Math.min(n,selected))-.5)*fh*1000;l(-800,z,W+800,z,'A-HIGHLIGHT');
    e+=dxfText(0,Z+1000,0,280,`SECTION ${axis} | ${n} STOREYS | ${fh} m FLOOR-TO-FLOOR`,'A-ANNO');
    e+=dxfText(0,Z+650,0,180,'SCHEMATIC CORE / COLUMN / SLAB INDICATION ONLY - NOT FOR CONSTRUCTION','A-ANNO');
    return e;
  }
  function makeSectionDxf(project, selected, axis='A-A') { return dxfDocument(sectionEntities(project,selected,axis),['0','A-SECTION','A-SLAB','S-CORE','S-COLUMN','A-HIGHLIGHT','A-ANNO']); }
  function boxFaces(x0,y0,z0,x1,y1,z1,layer) {
    const p=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
    return [[p[0],p[1],p[2],p[3]],[p[4],p[7],p[6],p[5]],[p[0],p[4],p[5],p[1]],[p[1],p[5],p[6],p[2]],[p[2],p[6],p[7],p[3]],[p[3],p[7],p[4],p[0]]].map(q=>dxfFace(q[0],q[1],q[2],q[3],layer)).join('');
  }
  function make3dDxf(project) {
    const n=Math.max(1,Math.min(100,num(project.storeys,1))),fh=num(project.floorToFloorM,3.3)*1000,{w,d}=getDims(project);let e='';
    // Exterior envelope is exported as 3DFACE surfaces; these are not native ACIS solids.
    e+=dxfFace([0,0,0],[w,0,0],[w,0,n*fh],[0,0,n*fh],'A-ENVELOPE');
    e+=dxfFace([w,0,0],[w,d,0],[w,d,n*fh],[w,0,n*fh],'A-ENVELOPE');
    e+=dxfFace([w,d,0],[0,d,0],[0,d,n*fh],[w,d,n*fh],'A-ENVELOPE');
    e+=dxfFace([0,d,0],[0,0,0],[0,0,n*fh],[0,d,n*fh],'A-ENVELOPE');
    e+=dxfFace([0,n*fh,0],[w,n*fh,0],[w,n*fh,d],[0,n*fh,d],'A-ROOF');
    const slabT=Math.max(120,Math.min(250,fh*.06));
    for(let i=0;i<=n;i++){const y=i*fh;e+=dxfFace([0,y,0],[w,y,0],[w,y,d],[0,y,d],'S-SLAB');}
    const cw=Math.min(w*.2,4200),cd=Math.min(d*.2,4200);e+=boxFaces((w-cw)/2,0,(d-cd)/2,(w+cw)/2,n*fh,(d+cd)/2,'S-CORE');
    const c=Math.max(250,Math.min(500,Math.min(w,d)*.025));[[c,c],[w-c,c],[c,d-c],[w-c,d-c]].forEach(([x,z],i)=>{e+=boxFaces(x-c/2,0,z-c/2,x+c/2,n*fh,z+c/2,'S-COLUMN');});
    e+=dxfText(0,-1200,0,300,`TABGES 3D CONCEPT SURFACE MODEL | ${n} STOREYS | UNITS MM`,'A-ANNO');
    e+=dxfText(0,-1700,0,180,'3DFACE MESH / CONCEPT ONLY / NOT A STRUCTURAL OR CONSTRUCTION MODEL','A-ANNO');
    return dxfDocument(e,['0','A-ENVELOPE','A-ROOF','S-SLAB','S-CORE','S-COLUMN','A-ANNO']);
  }
  function makeWireframeDxf(project) {
    const n=Math.max(1,Math.min(100,num(project.storeys,1))),fh=num(project.floorToFloorM,3.3)*1000,{w,d}=getDims(project);let e='';
    const l=(a,b,c,x,y,z,layer='S-FRAME')=>{e+=dxfLine(a,b,c,x,y,z,layer);};
    const xs=[0,w*.25,w*.5,w*.75,w],zs=[0,d*.25,d*.5,d*.75,d];
    for(const x of xs)for(const z of zs)l(x,0,z,x,n*fh,z);
    for(let i=0;i<=n;i++){const y=i*fh;for(const x of xs)l(x,y,0,x,y,d,'A-GRID');for(const z of zs)l(0,y,z,w,y,z,'A-GRID');}
    const cw=Math.min(w*.2,4200),cd=Math.min(d*.2,4200);[w/2-cw/2,w/2+cw/2].forEach(x=>[d/2-cd/2,d/2+cd/2].forEach(z=>l(x,0,z,x,n*fh,z,'S-CORE')));
    e+=dxfText(0,-1200,0,300,`TABGES 3D WIREFRAME | ${n} STOREYS | UNITS MM`,'A-ANNO');
    e+=dxfText(0,-1700,0,180,'INDICATIVE GRID / CORE ONLY / NOT STRUCTURAL MEMBER DESIGN','A-ANNO');
    return dxfDocument(e,['0','S-FRAME','A-GRID','S-CORE','A-ANNO']);
  }
  function parseDxf(text) {
    const lines=String(text).replace(/\r/g,'').split('\n');const entities=[];let cur=null;const layers=new Set();
    for(let i=0;i+1<lines.length;i+=2){const code=lines[i].trim(),value=lines[i+1];if(code==='0'){if(cur)entities.push(cur);cur={type:value.trim().toUpperCase(),pairs:[]};}else if(cur){cur.pairs.push([code,value]);}}
    if(cur)entities.push(cur);
    const counts={},coords=[],layerCounts={},names=[];let dims=0,texts=0;
    entities.forEach(ent=>{counts[ent.type]=(counts[ent.type]||0)+1;const get=c=>ent.pairs.filter(p=>p[0]===String(c)).map(p=>p[1]);const layer=get(8)[0]||'0';layers.add(layer);layerCounts[layer]=(layerCounts[layer]||0)+1;if(['TEXT','MTEXT','ATTRIB','ATTDEF'].includes(ent.type)){texts++;names.push(get(1).join(' '));}if(ent.type==='DIMENSION')dims++;ent.pairs.forEach(([c,v])=>{if(['10','11','12','13','14','15','16','17','18','20','21','22','23','30','31','32','33'].includes(c)&&Number.isFinite(Number(v)))coords.push(Number(v));});});
    const numeric=coords.filter(Number.isFinite);const ext=numeric.reduce((a,v)=>({min:Math.min(a.min,v),max:Math.max(a.max,v)}),{min:Infinity,max:-Infinity});return {format:'DXF',entities:entities.length,counts,layers:[...layers],layerCounts,dimensions:dims,textCount:texts,textSamples:names.slice(0,40),extentsSample:numeric.length?ext:null};
  }
  function parseObj(text) {let v=0,f=0,vt=0,vn=0,g=0,o=0,mtl=0;const xs=[],ys=[],zs=[];String(text).split(/\r?\n/).forEach(line=>{const a=line.trim().split(/\s+/);if(a[0]==='v'&&a.length>=4){v++;xs.push(+a[1]);ys.push(+a[2]);zs.push(+a[3]);}else if(a[0]==='f')f++;else if(a[0]==='vt')vt++;else if(a[0]==='vn')vn++;else if(a[0]==='g')g++;else if(a[0]==='o')o++;else if(a[0]==='mtllib')mtl++;});return {format:'OBJ',vertices:v,faces:f,textureCoordinates:vt,normals:vn,groups:g,objects:o,materialLibraries:mtl,bounds:v?{x:[Math.min(...xs),Math.max(...xs)],y:[Math.min(...ys),Math.max(...ys)],z:[Math.min(...zs),Math.max(...zs)]}:null};}
  function parseIfc(text) {const types=['IfcProject','IfcSite','IfcBuilding','IfcBuildingStorey','IfcSpace','IfcWall','IfcWallStandardCase','IfcDoor','IfcWindow','IfcSlab','IfcBeam','IfcColumn','IfcFooting','IfcStair','IfcStairFlight','IfcRamp','IfcRoof','IfcCovering','IfcDistributionElement','IfcFlowSegment','IfcDuctSegment','IfcPipeSegment','IfcCableSegment','IfcFireSuppressionTerminal','IfcSanitaryTerminal'];const counts={};types.forEach(t=>{const m=String(text).match(new RegExp('\\b'+t+'\\s*\\(','gi'));if(m&&m.length)counts[t]=m.length;});return {format:'IFC STEP',counts,totalRecognized:Object.values(counts).reduce((a,b)=>a+b,0)};}
  function parseSvg(text) {const s=String(text);const tags=['rect','line','polyline','polygon','path','circle','ellipse','text','g'];const counts={};tags.forEach(t=>{const m=s.match(new RegExp('<'+t+'\\b','gi'));if(m&&m.length)counts[t]=m.length;});return {format:'SVG',counts,viewBox:(/viewBox=["']([^"']+)/i.exec(s)||[])[1]||null,width:(/width=["']([^"']+)/i.exec(s)||[])[1]||null,height:(/height=["']([^"']+)/i.exec(s)||[])[1]||null};}
  function parseJson(text) {const o=JSON.parse(text);if(o&&o.schemaVersion===1&&Array.isArray(o.floors))return {format:'TABGES PROJECT JSON',storeys:o.storeys,floors:o.floors.length,buildingType:o.buildingType,projectName:o.name};return {format:'JSON',topLevelKeys:Object.keys(o||{}).slice(0,60)};}
  function analyzeFile(file,text) {
    const ext=(file.name.split('.').pop()||'').toLowerCase();let data={format:ext.toUpperCase(),parsed:false};
    if(ext==='dxf'){if(!/^\s*0\s*\nSECTION/i.test(text))throw new Error('This does not look like an ASCII DXF file. Binary DXF / DWG cannot be parsed locally.');data=parseDxf(text);data.parsed=true;}
    else if(ext==='obj'){data=parseObj(text);data.parsed=true;}
    else if(ext==='ifc'){data=parseIfc(text);data.parsed=true;}
    else if(ext==='svg'){data=parseSvg(text);data.parsed=true;}
    else if(ext==='mtl'){const mats=(String(text).match(/^newmtl\s+/gm)||[]).length;data={format:'MTL MATERIAL LIBRARY',materials:mats,parsed:true,notice:'Material definitions only; this file does not contain building geometry.'};}
    else if(ext==='json'){data=parseJson(text);data.parsed=true;}
    else if(ext==='dwg')data={format:'DWG',parsed:false,notice:'DWG is a proprietary binary format and is not parsed by this local lightweight reader. Export to DXF from AutoCAD/Autodesk or use the configured secure AI/CAD backend.'};
    else if(ext==='rvt'||ext==='rfa')data={format:'AUTODESK REVIT',parsed:false,notice:'Revit project/family files are not parsed locally. Export IFC or connect a trusted backend that can inspect the native Revit file.'};
    else if(ext==='pdf')data={format:'PDF',parsed:false,notice:'PDF pages are not geometrically extracted in local mode. Use a PDF-to-DXF/IFC workflow or a configured document-vision backend.'};
    else if(['png','jpg','jpeg','webp'].includes(ext))data={format:'IMAGE',parsed:false,notice:'Image pixels are not OCR/CAD-vectorized in local mode. Use a configured vision endpoint with explicit consent or provide a vector CAD file.'};
    else throw new Error('Unsupported local review format. Use ASCII DXF, IFC STEP, OBJ, SVG or TABGES JSON.');
    const checks=[];const has=(re)=>re.test(JSON.stringify(data).toLowerCase());
    const add=(label,ok,detail)=>checks.push({label,status:ok?'EVIDENCE FOUND':'NOT EVIDENT',detail});
    if(data.format==='DXF'){
      const c=data.counts||{},lay=(data.layers||[]).join(' ').toLowerCase(),txt=(data.textSamples||[]).join(' ').toLowerCase();
      add('2D geometry',!!(c.LINE||c.LWPOLYLINE||c.POLYLINE||c.ARC||c.CIRCLE),'Detected CAD entities: '+Object.entries(c).map(([k,v])=>k+' '+v).join(', '));
      add('Dimension annotations',data.dimensions>0||/dim|dimension/.test(lay+' '+txt),`${data.dimensions||0} DIMENSION entities; text/layer naming is only supporting evidence.`);
      add('Section drawing evidence',/section|sect|a-a|b-b/.test(lay+' '+txt), 'No section evidence found by entity/layer/text-name scan is not proof that no section exists elsewhere.');
      add('Elevation drawing evidence',/elev|front|rear|side/.test(lay+' '+txt),'Searches layer names and text labels for elevation/front/rear/side terms.');
      add('Door/window evidence',/door|window|d-\d|w-\d/.test(lay+' '+txt)||!!c.INSERT,'Block inserts or names may indicate openings; symbol meaning requires human review.');
      add('Structural evidence',/struct|column|beam|slab|footing|found/.test(lay+' '+txt),'Layer and text labels only; no structural adequacy analysis is performed.');
      add('MEP evidence',/mep|plumb|drain|elect|hvac|duct|pipe/.test(lay+' '+txt),'Layer and text labels only; routes are not validated.');
    } else if(data.format==='IFC STEP'){
      const c=data.counts||{};add('Building storeys',!!c.IfcBuildingStorey,`${c.IfcBuildingStorey||0} IfcBuildingStorey entities`);add('Spaces',!!c.IfcSpace,`${c.IfcSpace||0} IfcSpace entities`);add('Doors and windows',!!(c.IfcDoor||c.IfcWindow),`${c.IfcDoor||0} doors, ${c.IfcWindow||0} windows`);add('Structural components',!!(c.IfcBeam||c.IfcColumn||c.IfcSlab||c.IfcWall),`Walls ${c.IfcWall||c.IfcWallStandardCase||0}, slabs ${c.IfcSlab||0}, beams ${c.IfcBeam||0}, columns ${c.IfcColumn||0}`);add('MEP components',!!(c.IfcPipeSegment||c.IfcDuctSegment||c.IfcCableSegment),`Pipe ${c.IfcPipeSegment||0}, duct ${c.IfcDuctSegment||0}, cable ${c.IfcCableSegment||0}`);add('Stairs / roof / foundation',!!(c.IfcStair||c.IfcRoof||c.IfcFooting),`Stairs ${c.IfcStair||0}, roofs ${c.IfcRoof||0}, footings ${c.IfcFooting||0}`);
    } else if(data.format==='OBJ'){
      add('3D mesh geometry',data.vertices>0&&data.faces>0,`${data.vertices} vertices and ${data.faces} faces`);add('Object/group semantics',data.objects>0||data.groups>0,`${data.objects} objects, ${data.groups} groups`);add('Material library',data.materialLibraries>0,`${data.materialLibraries} mtllib references`);add('Architectural element semantics',false,'OBJ mesh alone does not reliably identify doors, windows, structural members or room function.');
    } else if(data.format==='SVG'){
      const c=data.counts||{};add('Vector geometry',Object.values(c).some(Boolean),JSON.stringify(c));add('Dimension annotations',!!c.text,'Text elements may be labels rather than true dimensions.');add('Section / elevation labels',/section|elevation|front|side/i.test(text),'Scans visible text only.');
    } else if(data.format==='TABGES PROJECT JSON'){
      add('Floor schedule',data.floors>0,`${data.floors} floor records`);add('Building type',!!data.buildingType,String(data.buildingType||'Not specified'));add('Project geometry',!!data.storeys,`${data.storeys||0} storeys; dimensions require separate verification.`);
    } else add('Local geometry extraction',false,data.notice||'Not parsed locally.');
    const missing=checks.filter(x=>x.status!=='EVIDENCE FOUND');
    return {file:{name:file.name,type:file.type||'unknown',size:file.size},data,checks,missing,reviewNote:'This is a file-content evidence scan, not a complete design audit. “Not evident” means the parser did not detect the item in this file; it does not prove that the item is absent from the full project. No code compliance, geometry validity, structural safety or construction readiness is certified.'};
  }
  function download(name,content,mime) {const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  function renderReview(review,question) {
    const host=byId('tabgesAdvReview');if(!host)return;
    const rows=review.checks.map(c=>`<div class="tba-review-row"><b>${esc(c.status)}</b><span><strong>${esc(c.label)}</strong><small>${esc(c.detail)}</small></span></div>`).join('');
    const counts=review.data.counts?Object.entries(review.data.counts).map(([k,v])=>`${k}: ${v}`).join(' · '):'';
    host.innerHTML=`<div class="tba-review-summary"><strong>${esc(review.file.name)}</strong><span>${(review.file.size/1024).toFixed(1)} KB · ${esc(review.data.format)}</span></div><div class="tba-review-grid">${rows}</div>${counts?`<p class="tba-muted">Entity summary: ${esc(counts)}</p>`:''}<p class="tba-review-warning">${esc(review.reviewNote)}</p>${question?`<div class="tba-answer"><b>Question:</b> ${esc(question)}<br><b>Local finding:</b> ${esc(review.missing.length?`I found ${review.missing.length} review items without clear evidence in this file: `+review.missing.map(x=>x.label).join(', ')+'.':'The scanned checklist items have evidence in this file, but this does not establish completeness or compliance.')}</div>`:''}`;
  }
  function addUI() {
    const page=byId('page-tabges');if(!page||byId('tabgesAdvancedWorkbench'))return;
    const card=document.createElement('section');card.id='tabgesAdvancedWorkbench';card.className='tba-workbench tb-card';
    card.innerHTML=`<div class="tba-head"><div><div class="tb-eyebrow">TABGES / ADVANCED DESIGN WORKFLOW / v${VERSION}</div><h3>ADVANCED PROMPT · CAD REVIEW · CROSS-SECTION · AUTODESK DXF</h3><p>Structured AI prompt adapter, drawing upload review, wireframe monitor and CAD-oriented 2D/3D exports.</p></div><span class="tb-engine-status">ADDITIVE WORKBENCH</span></div>
      <div class="tba-grid"><div class="tba-panel"><h4>01 / AI BUILDING DESIGN ORCHESTRATOR</h4><p>Use natural-language design instructions with persistent project context. AI interprets the brief; TABGES validates the structured patch and generates the schematic 2D/3D model. The provider API key stays on your server, never in this browser.</p><label>Secure AI endpoint URL<input id="tabgesAiEndpoint" type="url" placeholder="https://your-backend-domain.example/api/tabges"></label><label>Backend access token (not your provider API key)<input id="tabgesAiAccessToken" type="password" autocomplete="off" spellcheck="false" placeholder="Paste the shared TABGES service token"></label><div class="tba-actions"><button class="btn" id="tabgesSaveEndpoint" type="button">SAVE ENDPOINT + ACCESS</button><button class="btn" id="tabgesClearEndpoint" type="button">CLEAR</button><button class="btn" id="tabgesTestEndpoint" type="button">TEST AI CONNECTION</button><span id="tabgesEndpointStatus" class="tba-status">LOCAL INTERPRETER</span></div><label>Design instruction<textarea id="tabgesAiPrompt" rows="4" placeholder="Example: Design a 12-storey residential building. Keep a central lift/stair core, use 4 apartments per typical floor, plan a lobby and parking at ground level, and list missing site data before applying uncertain decisions."></textarea></label><div class="tba-actions"><button class="btn primary" id="tabgesRunPrompt" type="button">RUN AI DESIGN PROMPT</button><label class="tba-check"><input id="tabgesUseRemote" type="checkbox"> Use configured AI backend</label></div><div id="tabgesPromptResult" class="tba-result" role="status">Local interpreter is available. Connect and test the separate AI backend to enable broader multilingual design-intent interpretation.</div><details><summary>Backend, data flow and engineering boundaries</summary><p>POST JSON to <code>/api/tabges</code>. The bundled Node service uses the OpenAI Responses API, requests structured JSON, validates allow-listed fields and returns <code>{reply, clarificationRequired, questions, confidence, projectPatch, engineeringNotes}</code>. The browser then calls the existing TABGES runtime; the deterministic renderer makes the 2D/3D concept outputs.</p><p>GitHub Pages cannot run the Node backend. Deploy <code>tabges-ai-backend</code> separately, set the provider key as a server secret, restrict allowed frontend origins, and enter the backend URL plus service access token here. The service token is not a provider API key. Confidence is not a structural safety rating.</p></details></div>
      <div class="tba-panel"><h4>02 / UPLOAD DESIGN & GAP REVIEW</h4><p>Upload ASCII DXF, IFC STEP, OBJ, SVG or TABGES JSON for local inspection and optional text-based AI review. DWG, PDF, images and native Revit files are not parsed by this bridge; only local scan metadata is available.</p><label class="tba-file">Choose design file<input id="tabgesDesignFile" type="file" accept=".dxf,.dwg,.ifc,.obj,.mtl,.svg,.json,.pdf,.png,.jpg,.jpeg,.webp,.rvt,.rfa"></label><label>What should I check?<input id="tabgesReviewQuestion" type="text" placeholder="What is missing from this drawing? Check sections, dimensions and stair details."></label><label class="tba-check"><input id="tabgesShareFile" type="checkbox"> I consent to send the uploaded file to my configured endpoint for remote analysis</label><div class="tba-actions"><button class="btn primary" id="tabgesAnalyzeFile" type="button">ANALYZE UPLOADED DESIGN</button><button class="btn" id="tabgesDownloadReview" type="button" disabled>DOWNLOAD REVIEW REPORT</button></div><div id="tabgesAdvReview" class="tba-review" aria-live="polite">No design file analyzed yet.</div></div></div>
      <div class="tba-panel tba-drawing-panel"><h4>03 / BUILDING MONITOR MODES & SECTION CUT</h4><div class="tba-actions"><label class="tba-check"><input id="tabgesWireframeToggle" type="checkbox"> WIREFRAME MODE</label><label>Section level<select id="tabgesSectionLevel"><option value="1">Ground Floor</option></select></label><label>Section direction<select id="tabgesSectionAxis"><option value="A-A">A–A</option><option value="B-B">B–B</option></select></label><button class="btn" id="tabgesRefreshSection" type="button">UPDATE SECTION</button></div><div id="tabgesSectionView" class="tba-section-view">Create a building project to view a schematic section.</div><div class="tba-actions"><button class="btn" id="tabgesExportPlanDxf" type="button">↓ 2D PLAN DXF</button><button class="btn" id="tabgesExportSectionDxf" type="button">↓ 2D SECTION DXF</button><button class="btn primary" id="tabgesExport3dDxf" type="button">↓ 3D MODEL DXF</button><button class="btn" id="tabgesExportWireDxf" type="button">↓ 3D WIREFRAME DXF</button></div><p class="tba-muted">DXF files are ASCII Autodesk DXF interchange drawings. The 3D surface export uses 3DFACE entities, not native DWG/ACIS solids. Open in AutoCAD or compatible Autodesk CAD software, inspect units and run AUDIT before further use.</p></div>`;
    const main=page.querySelector('.tb-main-grid');if(main)main.insertAdjacentElement('afterend',card);else page.append(card);
    const endpoint=localStorage.getItem(ENDPOINT_KEY)||'';byId('tabgesAiEndpoint').value=endpoint;byId('tabgesAiAccessToken').value=localStorage.getItem(ACCESS_KEY)||'';byId('tabgesEndpointStatus').textContent=endpoint?'ENDPOINT SAVED':'LOCAL INTERPRETER';
    const project=safeProject();syncSectionLevels(project);drawSection(project);
    byId('tabgesWireframeToggle').addEventListener('change',e=>{const rt=root.TERRAVEX_TABGES_RUNTIME;if(rt&&rt.setWireframe)rt.setWireframe(e.target.checked);});
    byId('tabgesSaveEndpoint').addEventListener('click',()=>{const value=byId('tabgesAiEndpoint').value.trim();if(!validEndpoint(value)){byId('tabgesEndpointStatus').textContent='INVALID URL · HTTPS REQUIRED';return;}localStorage.setItem(ENDPOINT_KEY,value);localStorage.setItem(ACCESS_KEY,byId('tabgesAiAccessToken').value.trim());byId('tabgesEndpointStatus').textContent='ENDPOINT + ACCESS SAVED';});
    byId('tabgesClearEndpoint').addEventListener('click',()=>{localStorage.removeItem(ENDPOINT_KEY);localStorage.removeItem(ACCESS_KEY);byId('tabgesAiEndpoint').value='';byId('tabgesAiAccessToken').value='';byId('tabgesEndpointStatus').textContent='LOCAL INTERPRETER';});
    byId('tabgesTestEndpoint').addEventListener('click',testEndpoint);
    byId('tabgesRunPrompt').addEventListener('click',runPrompt);
    byId('tabgesAnalyzeFile').addEventListener('click',analyzeUpload);
    byId('tabgesDownloadReview').addEventListener('click',()=>{if(lastReview)download('TABGES-Uploaded-Design-Review.html',reviewHtml(lastReview,byId('tabgesReviewQuestion').value),'text/html;charset=utf-8');});
    byId('tabgesRefreshSection').addEventListener('click',()=>drawSection(safeProject()));
    byId('tabgesExportPlanDxf').addEventListener('click',()=>{const p=safeProject();if(!p)return notify('Create a building first.');download(`TABGES-Floor-${currentLevel()}-2D-PLAN-AUTOCAD.dxf`,makePlanDxf(p,currentLevel()),'application/dxf');});
    byId('tabgesExportSectionDxf').addEventListener('click',()=>{const p=safeProject();if(!p)return notify('Create a building first.');download(`TABGES-SECTION-${byId('tabgesSectionAxis').value}.dxf`,makeSectionDxf(p,currentLevel(),byId('tabgesSectionAxis').value),'application/dxf');});
    byId('tabgesExport3dDxf').addEventListener('click',()=>{const p=safeProject();if(!p)return notify('Create a building first.');download('TABGES-3D-BUILDING-SURFACE-MODEL-AUTOCAD.dxf',make3dDxf(p),'application/dxf');});
    byId('tabgesExportWireDxf').addEventListener('click',()=>{const p=safeProject();if(!p)return notify('Create a building first.');download('TABGES-3D-BUILDING-WIREFRAME-AUTOCAD.dxf',makeWireframeDxf(p),'application/dxf');});
    byId('tabgesSectionLevel').addEventListener('change',()=>drawSection(safeProject()));
    byId('tabgesSectionAxis').addEventListener('change',()=>drawSection(safeProject()));
    byId('tabgesFloorSelect')?.addEventListener('change',()=>{syncSectionLevels(safeProject());drawSection(safeProject());});
    const originalRefresh=root.TERRAVEX_TABGES_RUNTIME&&root.TERRAVEX_TABGES_RUNTIME.refresh;
    const watch=()=>{const p=safeProject();syncSectionLevels(p);drawSection(p);};
    const observer=new MutationObserver(()=>{if(byId('tabgesSchedule'))watch();});const schedule=byId('tabgesSchedule');if(schedule)observer.observe(schedule,{childList:true,subtree:true});
  }
  function validEndpoint(url){try{const u=new URL(url);return u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname));}catch(_){return false;}}
  function notify(message){const host=byId('tabgesPromptResult');if(host)host.textContent=message;}
  function accessHeaders(){const token=(byId('tabgesAiAccessToken')?.value||localStorage.getItem(ACCESS_KEY)||'').trim();return token?{'X-TABGES-ACCESS':token}:{};}
  function requestSignal(timeoutMs=80000){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);return {signal:controller.signal,clear:()=>clearTimeout(timer)};}
  function endpointHealthUrl(endpoint){const u=new URL(endpoint);u.pathname='/health';u.search='';u.hash='';return u.toString();}
  async function testEndpoint(){const endpoint=byId('tabgesAiEndpoint').value.trim();if(!validEndpoint(endpoint)){notify('Enter a valid HTTPS AI backend URL first.');return;}const timer=requestSignal(12000);notify('Checking the AI backend health endpoint…');try{const res=await fetch(endpointHealthUrl(endpoint),{method:'GET',headers:accessHeaders(),credentials:'omit',cache:'no-store',signal:timer.signal});const data=await res.json().catch(()=>({}));if(!res.ok||!data.ok)throw new Error(data.error||`HTTP ${res.status}`);byId('tabgesEndpointStatus').textContent=data.providerConfigured?'AI BACKEND ONLINE':'BACKEND ONLINE · PROVIDER KEY MISSING';notify(`TABGES AI backend online · v${data.version||'unknown'} · model ${data.model||'not reported'} · access control ${data.accessControlEnabled?'enabled':'not enabled'}.`);}catch(err){byId('tabgesEndpointStatus').textContent='CONNECTION FAILED';notify(`AI backend connection test failed: ${err.name==='AbortError'?'timeout':err.message}. Check server deployment, HTTPS, CORS, origin allow-list and access token.`);}finally{timer.clear();}}
  function currentLevel(){return Math.max(1,Number(byId('tabgesSectionLevel')?.value||byId('tabgesFloorSelect')?.value||1));}
  function syncSectionLevels(project){const sel=byId('tabgesSectionLevel');if(!sel)return;const n=Math.max(1,Math.min(100,Number(project?.storeys||1)));const old=Number(sel.value||1);sel.innerHTML='';for(let i=1;i<=n;i++){const o=document.createElement('option');o.value=String(i);o.textContent=i===1?'Ground Floor':`Floor ${i}`;sel.append(o);}sel.value=String(Math.min(n,old));}
  function drawSection(project){const host=byId('tabgesSectionView');if(!host)return;if(!project){host.textContent='Create a building project to view a schematic section.';return;}host.innerHTML=sectionSvg(project,currentLevel(),byId('tabgesSectionAxis')?.value||'A-A');}
  function reportProjectOriginalText(text){try{const p=JSON.parse(localStorage.getItem(PROJECT_KEY)||'null');if(!p)return;const i=p.messages?.map(m=>m.role).lastIndexOf('user');if(i>=0)p.messages[i].text=text;localStorage.setItem(PROJECT_KEY,JSON.stringify(p));root.TERRAVEX_TABGES_RUNTIME?.refresh?.();}catch(_){}}
  async function runPrompt(){
    const input=byId('tabgesAiPrompt'),prompt=input.value.trim();if(!prompt)return notify('Write a building design instruction first.');
    const useRemote=byId('tabgesUseRemote').checked,endpoint=byId('tabgesAiEndpoint').value.trim(),rt=root.TERRAVEX_TABGES_RUNTIME;
    if(!rt)return notify('TABGES runtime is not available. Refresh the app.');
    if(useRemote&&!validEndpoint(endpoint)){notify('Enter a valid HTTPS AI backend URL and save it first. No project changes were applied.');return;}
    if(useRemote){
      const timer=requestSignal(80000);byId('tabgesRunPrompt').disabled=true;byId('tabgesRunPrompt').textContent='AI DESIGN RUNNING…';notify('AI is interpreting the full instruction and current project context. No model change is applied until the patch passes validation.');
      try{
        const project=rt.getProject();
        const payload={protocol:'TABGES-PROMPT-ENGINE/1.0',task:'interpret_building_design_instruction',instruction:prompt,project,conversation:(project?.messages||[]).slice(-30),responseSchema:{reply:'string',clarificationRequired:'boolean',questions:'string[]',confidence:'number 0..1',projectPatch:'allow-listed object or null',engineeringNotes:'string[]',assumptions:'string[]'}};
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json',...accessHeaders()},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:timer.signal});
        const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||`Endpoint HTTP ${response.status}`);
        const result=data.result||data;
        const notes=[...(result.engineeringNotes||[]),...(result.assumptions||[]).map(x=>'Assumption: '+x)];
        if(result.clarificationRequired){notify((result.reply||'More information is required.')+'\n'+(result.questions||[]).join('\n')+(notes.length?'\n\nDesign notes:\n'+notes.join('\n'):'')+'\n\nNo project changes were applied.');return;}
        if(result.projectPatch){const applied=rt.applyProjectPatch(result.projectPatch,prompt,result.reply||'AI-assisted project update applied.');if(!applied.ok){notify('No changes applied: '+applied.reason);return;}notify(`${result.reply||'Design patch applied.'}${notes.length?'\n\nEngineering notes:\n'+notes.join('\n'):''}\n\nInterpretation confidence: ${Math.round(Math.max(0,Math.min(1,num(result.confidence,.5)))*100)}% — not engineering verification.`);input.value='';syncSectionLevels(rt.getProject());drawSection(rt.getProject());return;}
        notify((result.reply||'The AI endpoint returned no project update.')+(notes.length?'\n\nEngineering notes:\n'+notes.join('\n'):'')+'\nNo project changes were applied.');
      }catch(err){notify(`Remote AI request failed: ${err.name==='AbortError'?'request timed out':err.message}\nNo project changes were applied. The local interpreter remains available.`);}
      finally{timer.clear();byId('tabgesRunPrompt').disabled=false;byId('tabgesRunPrompt').textContent='RUN AI DESIGN PROMPT';}
      return;
    }
    rt.processMessage(prompt);const p=rt.getProject();const last=p?.messages?.[p.messages.length-1];const changed=last&&last.role==='assistant'&&!/could not safely|no model changes|not recognized|no project changes/i.test(last.text);notify(changed?'Local interpreter processed this request. This mode is bounded and does not provide unrestricted language understanding.':'Local interpreter could not safely map this prompt. No design changes were applied. Connect and test the secure AI backend for broader language understanding.');input.value='';syncSectionLevels(rt.getProject());drawSection(rt.getProject());
  }
  let lastReview=null;
  async function analyzeUpload(){
    const file=byId('tabgesDesignFile').files?.[0];
    if(!file)return notify('Choose a design file first.');
    lastReview=null;byId('tabgesDownloadReview').disabled=true;
    if(file.size>MAX_FILE_BYTES){renderReview({file:{name:file.name,size:file.size},data:{format:'SIZE LIMIT'},checks:[{label:'File size',status:'BLOCKED',detail:'Maximum local review file size is 12 MB.'}],missing:[],reviewNote:'File was not parsed.'},'');return;}
    const question=byId('tabgesReviewQuestion').value.trim();
    const ext=file.name.split('.').pop().toLowerCase();
    try{
      const text=['dxf','ifc','obj','mtl','svg','json'].includes(ext)?await file.text():'';
      lastReview=analyzeFile(file,text);renderReview(lastReview,question);byId('tabgesDownloadReview').disabled=false;
    }catch(err){
      renderReview({file:{name:file.name,size:file.size},data:{format:ext.toUpperCase()},checks:[{label:'Parser',status:'ERROR',detail:err.message}],missing:[],reviewNote:'No valid local review was produced.'},question);return;
    }
    const endpoint=byId('tabgesAiEndpoint').value.trim();
    if(byId('tabgesShareFile').checked&&validEndpoint(endpoint)){
      if(!confirm('Send this uploaded file to the configured endpoint? The file contents may contain private project information. Continue only if you trust the endpoint.'))return;
      try{
        const sendText=['dxf','ifc','obj','mtl','svg','json'].includes(ext);let b64='';
        if(sendText){const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));b64=btoa(binary);}
        const timer=requestSignal(80000);let res;
        try{res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json',...accessHeaders()},credentials:'omit',cache:'no-store',signal:timer.signal,body:JSON.stringify({protocol:'TABGES-DRAWING-REVIEW/1.0',task:'review_uploaded_building_design',instruction:question||'Review this building design and identify evidence gaps; do not certify it.',project:safeProject(),localScan:lastReview,file:{name:file.name,mimeType:file.type,size:file.size,base64:b64}})});}finally{timer.clear();}
        if(!res.ok){const failure=await res.json().catch(()=>({}));throw new Error(failure.error||`Endpoint HTTP ${res.status}`);}
        const remote=await res.json();const r=remote.result||remote;const host=byId('tabgesAdvReview');
        host.insertAdjacentHTML('beforeend',`<div class="tba-answer"><b>Remote AI review:</b><br>${esc(r.reply||r.summary||'No narrative returned.')} ${(r.findings||[]).map(x=>`<p>• ${esc(x)}</p>`).join('')}</div>`);
      }catch(err){byId('tabgesAdvReview').insertAdjacentHTML('beforeend',`<p class="tba-review-warning">Remote review failed: ${esc(err.message)}. Your local scan remains available.</p>`);}
    }
  }
  function reviewHtml(review,question){return `<!doctype html><html><head><meta charset="utf-8"><title>TABGES CAD Review</title><style>body{font:14px/1.55 Arial,sans-serif;max-width:1000px;margin:30px auto;padding:0 20px;color:#182b3a}h1{color:#164c6d}.row{border-bottom:1px solid #ccd7df;padding:10px 0}.warn{color:#946100}.muted{color:#5b6b78}@media print{button{display:none}}</style></head><body><button onclick="print()">Print / Save as PDF</button><h1>TABGES Uploaded Design Review</h1><p>${esc(review.file.name)} · ${esc(review.data.format)} · ${(review.file.size/1024).toFixed(1)} KB</p><h2>Review question</h2><p>${esc(question||'General completeness evidence scan')}</p><h2>Detected metadata</h2><pre>${esc(JSON.stringify(review.data,null,2))}</pre><h2>Checklist</h2>${review.checks.map(c=>`<div class="row"><b>${esc(c.status)} — ${esc(c.label)}</b><p>${esc(c.detail)}</p></div>`).join('')}<p class="warn">${esc(review.reviewNote)}</p><p class="muted">Not a professional design certification or code compliance report.</p></body></html>`;}
  const api={version:VERSION,parseDxf,analyzeFile,makePlanDxf,makeSectionDxf,make3dDxf,makeWireframeDxf,sectionSvg};
  root.TERRAVEX_TABGES_ADVANCED=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
  function init(){try{if(root.document)addUI();}catch(e){if(root.console&&root.console.error)root.console.error('TABGES advanced workbench failed to initialize',e);}}
  if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init();}
})(typeof window!=='undefined'?window:globalThis);
