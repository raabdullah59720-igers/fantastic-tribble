/* TERRAVEX v90 — Solid Modeling & Synchronized 2D/3D Monitors.
 * Browser-local prism modeling from explicitly closed, simple, planar CAD loops.
 * Does not infer thickness, create BIM solids from arbitrary drawings, or perform FEM.
 */
(function(root,factory){
  'use strict';
  const core=factory();
  if(typeof module==='object'&&module.exports)module.exports=core;
  if(root)root.TERRAVEX_SOLID_MODEL_ENGINE_V90=core;
  if(root&&root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>core.mount(root),{once:true});else core.mount(root);}
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(){
  'use strict';
  const EPS=1e-9;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const area2=pts=>{let a=0;for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;};
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]||0)-(b[2]||0))<=EPS;
  function properCross(a,b,c,d){const o1=cross(a,b,c),o2=cross(a,b,d),o3=cross(c,d,a),o4=cross(c,d,b);return Math.abs(o1)>EPS&&Math.abs(o2)>EPS&&Math.abs(o3)>EPS&&Math.abs(o4)>EPS&&(o1>0)!==(o2>0)&&(o3>0)!==(o4>0);}
  function pointInTriangle(p,a,b,c,sign){const e=1e-10;return cross(a,b,p)*sign>=-e&&cross(b,c,p)*sign>=-e&&cross(c,a,p)*sign>=-e;}
  function normalizeLoop(path){
    if(!path||!Array.isArray(path.points)||path.points.length<4)throw new Error('Select a closed polyline with at least three distinct vertices.');
    const points=path.points.map((p,i)=>{if(!Array.isArray(p)||p.length<2||!Number.isFinite(Number(p[0]))||!Number.isFinite(Number(p[1])))throw new Error(`Invalid source vertex ${i+1}.`);return [Number(p[0]),Number(p[1]),Number(p[2]||0)];});
    if(!same(points[0],points[points.length-1]))throw new Error('The selected polyline is not explicitly closed.');
    points.pop();
    if(points.length<3)throw new Error('At least three unique vertices are required.');
    let zmin=Infinity,zmax=-Infinity;for(const p of points){zmin=Math.min(zmin,p[2]);zmax=Math.max(zmax,p[2]);}
    if(zmax-zmin>1e-7)throw new Error('This extrusion tool accepts planar XY outlines only. The source loop has varying Z coordinates.');
    for(let i=0;i<points.length;i++)if(same(points[i],points[(i+1)%points.length]))throw new Error('The outline contains a zero-length edge or duplicate consecutive vertex. Clean the outline first.');
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
      if(j===i+1||(i===0&&j===points.length-1))continue;
      if(properCross(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))throw new Error('The outline self-intersects. Repair the 2D boundary before extrusion.');
    }
    const area=area2(points);if(Math.abs(area)<=EPS)throw new Error('The outline has zero or near-zero plan area.');
    return {points,area:Math.abs(area),z:points[0][2],orientation:Math.sign(area)};
  }
  function triangulatePolygon(points){
    if(!Array.isArray(points)||points.length<3)throw new Error('Polygon triangulation requires at least three vertices.');
    const sign=Math.sign(area2(points));if(!sign)throw new Error('Polygon area is zero.');
    const indices=points.map((_,i)=>i),triangles=[];let guard=0;
    while(indices.length>3&&guard++<points.length*points.length){let earFound=false;
      for(let k=0;k<indices.length;k++){
        const ia=indices[(k+indices.length-1)%indices.length],ib=indices[k],ic=indices[(k+1)%indices.length],a=points[ia],b=points[ib],c=points[ic];
        if(cross(a,b,c)*sign<=EPS)continue;
        let contains=false;for(const ip of indices){if(ip===ia||ip===ib||ip===ic)continue;if(pointInTriangle(points[ip],a,b,c,sign)){contains=true;break;}}
        if(contains)continue;
        triangles.push(sign>0?[ia,ib,ic]:[ic,ib,ia]);indices.splice(k,1);earFound=true;break;
      }
      if(!earFound)throw new Error('Could not triangulate this outline. It may contain collinear, touching, or self-intersecting edges. Simplify the boundary.');
    }
    if(indices.length===3)triangles.push(sign>0?indices.slice():indices.slice().reverse());
    return triangles;
  }
  function buildPrism(path,height,options={}){
    const h=Number(height);if(!Number.isFinite(h)||h<=EPS)throw new Error('Extrusion height must be a finite positive number in the drawing units.');
    const {points,area,z,orientation}=normalizeLoop(path),triangles=triangulatePolygon(points);
    const n=points.length,vertices=points.map(p=>p.slice()).concat(points.map(p=>[p[0],p[1],p[2]+h])),faces=[];
    // Bottom face normals point down; top faces point up.
    for(const tri of triangles)faces.push([tri[2],tri[1],tri[0]]);
    for(const tri of triangles)faces.push(tri.map(i=>i+n));
    for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n,i+n]);}
    const volume=area*h;
    return {id:options.id||`solid-v90-${Date.now().toString(36)}-${Math.floor(Math.random()*1e6).toString(36)}`,name:options.name||`${path.layer||'CAD'} · Extrusion`,sourcePathId:String(path.id||''),layer:String(path.layer||'0'),visible:path.visible!==false,status:'CURRENT',height:h,baseArea:area,volume,units:options.units||'Unspecified drawing units',baseZ:z,orientation,vertices,faces,faceCount:faces.length,vertexCount:vertices.length,modelType:'PRISM_FROM_CLOSED_PLANAR_POLYLINE',limitations:['Generated from one simple closed XY polyline with an explicitly supplied positive extrusion height.','Polygon holes, nested loops, arbitrary profile regions, non-planar boundaries and arbitrary UCS/OCS transforms are not supported.','This is a faceted prism mesh for visualization and mesh export, not a parametric B-rep or certified construction model.']};
  }
  function regenerateSolids(model){
    const paths=new Map((model.paths||[]).map(p=>[String(p.id),p]));
    return (model.solids||[]).map(s=>{const p=paths.get(String(s.sourcePathId));if(!p)return {...s,status:'SOURCE PATH MISSING',visible:false};try{return {...buildPrism(p,s.height,{id:s.id,name:s.name,units:s.units}),visible:p.visible!==false,layer:p.layer||s.layer,status:'CURRENT'};}catch(e){return {...s,visible:p.visible!==false,status:'STALE · '+e.message};}});
  }
  function clipPolygonZ(poly,z,mode='above'){
    const inside=p=>mode==='below'?p[2]<=z+EPS:p[2]>=z-EPS,out=[];
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=inside(a),ib=inside(b);
      if(ia&&ib)out.push(b.slice());else if(ia&&!ib){const t=(z-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z]);}else if(!ia&&ib){const t=(z-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z],b.slice());}}
    if(out.length>1&&same(out[0],out[out.length-1]))out.pop();return out;
  }
  function serializeOBJ(solids){let vertices=[],faces=[],offset=1;for(const s of solids||[]){if(!Array.isArray(s.vertices)||!Array.isArray(s.faces)||s.status!=='CURRENT')continue;vertices.push(`o ${String(s.name||s.id).replace(/[\r\n]/g,' ').replace(/\s+/g,'_')}`);for(const p of s.vertices)vertices.push(`v ${p.map(v=>Number(v).toPrecision(12)).join(' ')}`);for(const face of s.faces)faces.push(`g ${String(s.layer||'0').replace(/\s/g,'_')}\nf ${face.map(i=>i+offset).join(' ')}`);offset+=s.vertices.length;}
    return '# TERRAVEX v90 faceted prism mesh export\n# Coordinates are in the originating drawing units.\n# Mesh faces are not construction-certified.\n'+vertices.join('\n')+'\n'+faces.join('\n')+'\n';}
  function pointInTri2(p,a,b,c){const s1=(p[0]-b[0])*(a[1]-b[1])-(a[0]-b[0])*(p[1]-b[1]),s2=(p[0]-c[0])*(b[1]-c[1])-(b[0]-c[0])*(p[1]-c[1]),s3=(p[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(p[1]-a[1]);return !((s1<0||s2<0||s3<0)&&(s1>0||s2>0||s3>0));}
  function mount(root){
    if(!root||!root.document||root.__TERRAVEX_V90_MOUNTED__)return;
    const doc=root.document,$=id=>doc.getElementById(id),api=()=>root.TERRAVEX_AEC_WORKBENCH,cad=()=>root.TERRAVEX_CAD_GEOMETRY_ENGINE,canvas=$('tvxAew3dCanvas');
    if(!api()||!canvas)return;
    root.__TERRAVEX_V90_MOUNTED__=true;
    const state={model:api().getGeometryDocument?.()||null,selectedSolidId:'',selectedPathId:'',camera:{yaw:-.65,pitch:.55,zoom:1,projection:'perspective'},section:{enabled:false,z:0,mode:'above'},isolate:false,showWire:true,drag:null,lastTriangles:[],counter:1,wrapped:false};
    const status=(msg,kind='')=>{const e=$('tvxV90Status');if(e){e.textContent=msg;e.className='tvx-v90-status'+(kind?' '+kind:'');}};
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const current=()=>api()?.getGeometryDocument?.()||state.model;
    function installControls(){
      const meta=$('tvxAew3dMeta'),bar=meta?.closest('.tvx-aew-viewbar');if(!bar||$('tvxV90Controls'))return;
      bar.insertAdjacentHTML('afterend',`<div id="tvxV90Controls" class="tvx-v90-controls">
        <div class="tvx-v90-control-row"><label>Selected closed 2D profile<select id="tvxV90PathSelect"><option value="">Select a closed planar polyline</option></select></label><label>Extrusion height <span class="tvx-v90-units" id="tvxV90Units">drawing units</span><input id="tvxV90Height" type="number" min="0.000001" step="any" value="3"></label><button class="btn primary" id="tvxV90Extrude" type="button">CREATE 3D SOLID</button></div>
        <div class="tvx-v90-control-row tvx-v90-view-row"><label class="tvx-v90-check"><input id="tvxV90SectionOn" type="checkbox"> SECTION / CUTAWAY</label><label>Section Z <input id="tvxV90SectionZ" type="number" step="any" value="0"></label><select id="tvxV90SectionMode" aria-label="Section side"><option value="above">Show above plane</option><option value="below">Show below plane</option></select><label>Projection <select id="tvxV90Projection"><option value="perspective">Perspective</option><option value="orthographic">Orthographic</option></select></label><label class="tvx-v90-check"><input id="tvxV90Isolate" type="checkbox"> ISOLATE SELECTED</label><label class="tvx-v90-check"><input id="tvxV90Wire" type="checkbox" checked> WIREFRAME EDGES</label><button class="btn" id="tvxV90ResetCamera" type="button">RESET CAMERA</button></div>
        <div class="tvx-v90-object-row"><div><b>3D OBJECT TREE</b><span id="tvxV90ObjectStats">0 solids · no generated meshes</span></div><div id="tvxV90Objects" class="tvx-v90-objects"><span class="tvx-v90-empty">No 3D solids yet. Select a closed planar 2D polyline and specify extrusion height.</span></div></div>
        <div class="tvx-v90-foot"><span id="tvxV90Selection">No 3D object selected</span><span id="tvxV90Status" class="tvx-v90-status">V90 SOLID ENGINE READY</span></div>
        <div class="tvx-v90-actions"><button class="btn" id="tvxV90ExportOBJ" type="button">EXPORT SOLID OBJ</button><button class="btn" id="tvxV90ExportJSON" type="button">EXPORT 3D MODEL JSON</button><button class="btn" id="tvxV90Report" type="button">GENERATE 3D MODEL REPORT</button><button class="btn" id="tvxV90Delete" type="button">DELETE SELECTED SOLID</button></div>
      </div>`);
    }
    function pathMetrics(p){const pts=p.points||[];if(pts.length<4||!same(pts[0],pts[pts.length-1]))return null;try{return normalizeLoop(p);}catch{return null;}}
    function refreshPathOptions(){const model=current(),sel=$('tvxV90PathSelect');if(!sel||!model)return;const old=sel.value;const paths=model.paths.filter(p=>p.visible!==false&&pathMetrics(p));sel.innerHTML='<option value="">Select a closed planar polyline</option>'+paths.map(p=>`<option value="${esc(p.id)}">${esc(p.layer||'0')} · ${esc(p.id)} · ${pathMetrics(p).area.toFixed(3)} ${esc(model.units||'units')}²</option>`).join('');if(paths.some(p=>p.id===old))sel.value=old;else if(paths.some(p=>p.id===state.selectedPathId))sel.value=state.selectedPathId;}
    function unionBounds(model){const pts=[];for(const p of model?.paths||[])if(p.visible!==false)pts.push(...(p.points||[]));for(const s of model?.solids||[])if(s.visible!==false&&s.status==='CURRENT')pts.push(...(s.vertices||[]));const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of pts)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]||0);max[i]=Math.max(max[i],p[i]||0);}if(!pts.length)return {min:[0,0,0],max:[1,1,1],span:[1,1,1]};return {min,max,span:max.map((v,i)=>v-min[i])};}
    function syncSolids(model){const copy=clone(model);copy.solids=regenerateSolids(copy);return copy;}
    function setModel(model,reason='3D MODEL UPDATED'){
      const a=api(),c=cad();if(!a?.setGeometryDocument)throw new Error('v89 shared geometry API was not found. Install v89 before v90.');
      const next=syncSolids(model);let result;
      if(c?.replaceSessionModel)result=c.replaceSessionModel(next);else result=a.setGeometryDocument(next);
      state.model=a.getGeometryDocument?.()||result||next;refreshPathOptions();refreshObjects();render3D();status(reason+' · 2D/3D SHARED MODEL SYNCHRONIZED','good');return state.model;
    }
    function wrapApi(){const a=api();if(!a||state.wrapped)return;const baseSet=a.setGeometryDocument.bind(a),baseRender=a.render?.bind(a);a.setGeometryDocument=function(model){const next=syncSolids(model);const result=baseSet(next);state.model=a.getGeometryDocument?.()||result||next;refreshPathOptions();refreshObjects();render3D();return state.model;};if(baseRender)a.render=function(){const r=baseRender();render3D();return r;};const c=cad();if(c?.getSessionSnapshot){const baseSnap=c.getSessionSnapshot.bind(c);c.getSessionSnapshot=function(){const s=baseSnap(),m=current();return {...s,solidModel:{version:'90.0.0',solidCount:(m?.solids||[]).length,currentSolidCount:(m?.solids||[]).filter(x=>x.status==='CURRENT').length,totalPrismVolume:(m?.solids||[]).filter(x=>x.status==='CURRENT').reduce((n,x)=>n+x.volume,0),units:m?.units||'Unspecified drawing units',objects:(m?.solids||[]).map(x=>({id:x.id,name:x.name,sourcePathId:x.sourcePathId,layer:x.layer,height:x.height,baseArea:x.baseArea,volume:x.volume,status:x.status}))}};};}state.wrapped=true;}
    function createExtrusion(){const model=current();if(!model)throw new Error('Upload a parsed ASCII DXF first.');const pathId=$('tvxV90PathSelect')?.value||cad()?.getSessionSnapshot?.().selectedId||'';const path=model.paths.find(p=>String(p.id)===String(pathId));if(!path)throw new Error('Select a closed planar polyline in the 2D monitor or the profile list.');const h=Number($('tvxV90Height')?.value);const solid=buildPrism(path,h,{units:model.units||'Unspecified drawing units'});solid.id=`solid-v90-${Date.now().toString(36)}-${state.counter++}`;state.section.z=solid.baseZ+solid.height/2;if($('tvxV90SectionZ'))$('tvxV90SectionZ').value=String(state.section.z);const next=clone(model);next.solids=[...(next.solids||[]).filter(s=>s.sourcePathId!==path.id),solid];state.selectedPathId=path.id;state.selectedSolidId=solid.id;setModel(next,'3D SOLID CREATED');selectPath(path.id);}
    function selectPath(id){state.selectedPathId=String(id||'');const c=cad();if(c?.selectPathById&&state.selectedPathId)c.selectPathById(state.selectedPathId);refreshObjects();render3D();}
    function selectSolid(id){const model=current(),solid=model?.solids?.find(s=>s.id===id);state.selectedSolidId=solid?.id||'';state.selectedPathId=solid?.sourcePathId||'';if(state.selectedPathId)selectPath(state.selectedPathId);else{refreshObjects();render3D();}}
    function deleteSolid(){const model=current();if(!state.selectedSolidId||!model)return;const next=clone(model);next.solids=(next.solids||[]).filter(s=>s.id!==state.selectedSolidId);state.selectedSolidId='';setModel(next,'SELECTED 3D SOLID DELETED');}
    function refreshObjects(){const model=current(),solids=model?.solids||[],host=$('tvxV90Objects');if(!host)return;const good=solids.filter(s=>s.status==='CURRENT');const vol=good.reduce((n,s)=>n+s.volume,0);const units=model?.units||'Unspecified drawing units';const stat=$('tvxV90ObjectStats');if(stat)stat.textContent=`${solids.length} objects · ${good.length} current · total prism volume ${vol.toFixed(4)} ${units}³`;host.innerHTML=solids.length?solids.map(s=>`<button type="button" class="tvx-v90-object ${s.id===state.selectedSolidId?'active':''} ${s.status==='CURRENT'?'':'stale'}" data-v90-solid="${esc(s.id)}"><b>${esc(s.name||s.id)}</b><small>${esc(s.layer||'0')} · ${esc(s.status)} · H ${Number(s.height||0).toFixed(3)} · V ${Number(s.volume||0).toFixed(3)} ${esc(units)}³</small></button>`).join(''):'<span class="tvx-v90-empty">No 3D solids yet. Select a closed planar 2D polyline and specify extrusion height.</span>';const info=$('tvxV90Selection');const chosen=solids.find(s=>s.id===state.selectedSolidId);if(info)info.textContent=chosen?`3D SELECTED: ${chosen.id} · linked 2D path ${chosen.sourcePathId} · ${chosen.status}`:'No 3D object selected';}
    function projection(p,b,w,h){const cx=(b.min[0]+b.max[0])/2,cy=(b.min[1]+b.max[1])/2,cz=(b.min[2]+b.max[2])/2,span=Math.max(...b.span,1e-6),sc=Math.min(w,h)*.66/span*state.camera.zoom;let x=p[0]-cx,y=p[1]-cy,z=(p[2]||0)-cz;const cyaw=Math.cos(state.camera.yaw),syaw=Math.sin(state.camera.yaw),cp=Math.cos(state.camera.pitch),sp=Math.sin(state.camera.pitch),x1=x*cyaw-y*syaw,y1=x*syaw+y*cyaw,z1=z,y2=y1*cp-z1*sp,z2=y1*sp+z1*cp,depth=span*2.8-z2,fac=state.camera.projection==='orthographic'?1:(span*2.8)/Math.max(depth,span*.18);return [w/2+x1*sc*fac,h/2-y2*sc*fac,depth];}
    function clipPathSegment(a,b){if(!state.section.enabled)return [a,b];const z=state.section.z,inside=p=>state.section.mode==='below'?p[2]<=z+EPS:p[2]>=z-EPS,ia=inside(a),ib=inside(b);if(ia&&ib)return [a,b];if(!ia&&!ib)return null;const t=(z-a[2])/(b[2]-a[2]),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z];return ia?[a,p]:[p,b];}
    function hsl(layer,light){let v=0;for(const c of String(layer||'0'))v=(v*31+c.charCodeAt(0))%360;return `hsl(${v} 55% ${light}%)`;}
    function render3D(){const model=current();if(!canvas||!model)return;const rect=canvas.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2),w=Math.max(320,rect.width),h=Math.max(220,rect.height);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}const ctx=canvas.getContext('2d');if(!ctx)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#061321';ctx.fillRect(0,0,w,h);ctx.strokeStyle='rgba(107,150,177,.09)';ctx.lineWidth=1;for(let x=0;x<w;x+=34){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=0;y<h;y+=34){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      const b=unionBounds(model),solids=(model.solids||[]).filter(s=>s.visible!==false&&s.status==='CURRENT'&&(!state.isolate||s.id===state.selectedSolidId)),items=[];state.lastTriangles=[];
      for(const solid of solids){for(const face of solid.faces||[]){let poly=face.map(i=>solid.vertices[i]).filter(Boolean);if(poly.length<3)continue;if(state.section.enabled)poly=clipPolygonZ(poly,state.section.z,state.section.mode);if(poly.length<3)continue;const screen=poly.map(p=>projection(p,b,w,h));for(let i=1;i<screen.length-1;i++){const tri=[screen[0],screen[i],screen[i+1]],world=[poly[0],poly[i],poly[i+1]],depth=tri.reduce((n,p)=>n+p[2],0)/3;const a=world[0],c=world[1],d=world[2],u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],mag=Math.hypot(...normal)||1,light=Math.max(.12,Math.abs((normal[0]*.3+normal[1]*-.4+normal[2]*.86)/mag));items.push({tri,depth,solid,light});state.lastTriangles.push({tri,depth,solidId:solid.id});}}}
      items.sort((a,b)=>b.depth-a.depth);state.lastTriangles=items.map(item=>({tri:item.tri,depth:item.depth,solidId:item.solid.id}));for(const item of items){const selected=item.solid.id===state.selectedSolidId,pts=item.tri;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);ctx.lineTo(pts[1][0],pts[1][1]);ctx.lineTo(pts[2][0],pts[2][1]);ctx.closePath();ctx.fillStyle=hsl(item.solid.layer,Math.round(25+item.light*24));ctx.globalAlpha=.88;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=selected?'#ffe19b':'rgba(170,211,229,.42)';ctx.lineWidth=selected?1.6:.65;ctx.stroke();}
      // Source-coordinate paths remain visible above shaded meshes; this is the synchronized drawing reference.
      if(state.showWire){for(const path of model.paths||[]){if(path.visible===false)continue;if(state.isolate&&!solids.some(s=>s.sourcePathId===path.id))continue;for(let i=1;i<path.points.length;i++){const seg=clipPathSegment(path.points[i-1],path.points[i]);if(!seg)continue;const a=projection(seg[0],b,w,h),c=projection(seg[1],b,w,h);ctx.strokeStyle=path.id===state.selectedPathId?'#ffe2a2':hsl(path.layer,69);ctx.lineWidth=path.id===state.selectedPathId?2.4:1;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(c[0],c[1]);ctx.stroke();}}}
      const z=state.section.enabled?` · SECTION ${state.section.mode.toUpperCase()} Z=${state.section.z}`:'';ctx.fillStyle='#b5cbd9';ctx.font='10px ui-monospace,monospace';ctx.fillText(`TERRAVEX 3D SOLID VIEW · ${solids.length} SOLID(S) · ${state.camera.projection.toUpperCase()}${z}`,10,15);const empty=$('tvxAew3dEmpty');if(empty)empty.style.display='none';const meta=$('tvxAew3dMeta');if(meta)meta.textContent=`${solids.length} rendered solid meshes · ${model.paths?.length||0} source paths · ${model.units||'Unspecified units'}`;const foot=$('tvxAew3dFoot');if(foot)foot.textContent='Generated prism mesh surfaces are synchronized with linked 2D profile edits. Section clipping is an open cutaway (no cap surface). Drag to orbit; wheel to zoom.';
    }
    function pickSolid(x,y){for(let i=state.lastTriangles.length-1;i>=0;i--){const t=state.lastTriangles[i];if(pointInTri2([x,y],t.tri[0],t.tri[1],t.tri[2])){selectSolid(t.solidId);return true;}}return false;}
    function exportOBJ(){const model=current(),solids=(model?.solids||[]).filter(s=>s.status==='CURRENT'&&s.visible!==false);if(!solids.length)throw new Error('Create at least one current 3D solid before exporting OBJ.');const text=serializeOBJ(solids),blob=new Blob([text],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='TERRAVEX-V90-SOLID-MODEL.obj';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);status(`SOLID OBJ EXPORTED · ${solids.length} OBJECT(S)`,'good');}
    function exportJSON(){const model=current();if(!model?.solids?.length)throw new Error('No 3D solid objects exist yet.');const payload={schema:'TERRAVEX-V90-SOLID-MODEL-1.0',generatedAt:new Date().toISOString(),units:model.units||'Unspecified drawing units',sourceName:model.name||null,solids:model.solids.map(s=>({...s})),limitations:['Faceted prism meshes generated only from one simple closed planar profile and explicit extrusion height.','No holes, arbitrary B-rep, full BIM object semantics, structural analysis or construction verification.']};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='TERRAVEX-V90-SOLID-MODEL.json';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);status('3D MODEL JSON EXPORTED','good');}
    function report3D(){const model=current(),solids=model?.solids||[];if(!solids.length)throw new Error('Generate at least one solid before preparing the 3D model report.');const rows=solids.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.sourcePathId)}</td><td>${esc(s.layer)}</td><td>${Number(s.height).toFixed(4)}</td><td>${Number(s.baseArea).toFixed(4)}</td><td>${Number(s.volume).toFixed(4)}</td><td>${esc(s.status)}</td></tr>`).join('');const html=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TERRAVEX v90 3D Model Report</title><style>body{font:13px/1.55 Arial,sans-serif;max-width:1050px;margin:28px auto;padding:0 20px;color:#203244}h1,h2{color:#174761}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #cbd5df;padding:8px;text-align:left}th{background:#eaf0f5}.warn{padding:12px;background:#fff4df;border-left:4px solid #c28a38;margin:14px 0}@media print{body{margin:10mm;max-width:none}}</style></head><body><h1>TERRAVEX — 3D Solid Model Report</h1><p><b>Generated:</b> ${new Date().toISOString()}<br><b>Source:</b> ${esc(model.name||'Uploaded CAD geometry')}<br><b>Units:</b> ${esc(model.units||'Unspecified drawing units')}</p><div class="warn"><b>PRELIMINARY GEOMETRIC MODEL — NOT FOR CONSTRUCTION.</b> Volumes are mathematical volumes of generated prism meshes. No material, load, strength, code compliance, BIM coordination or construction approval is implied.</div><h2>Solid object register</h2><table><thead><tr><th>Object</th><th>2D source path</th><th>Layer</th><th>Height</th><th>Base area</th><th>Volume</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><h2>Modeling method</h2><p>Each mesh was generated by triangulating one explicitly closed, simple, planar XY profile and extruding it by a user-supplied positive height. Volume = profile plan area × extrusion height. Units are inherited from the drawing and may be unspecified.</p><h2>Limitations</h2><ul><li>Polygon holes, nested regions, non-planar loops and arbitrary UCS/OCS transforms are not supported by this tool.</li><li>Section clipping is an open cutaway; no section cap is generated.</li><li>Mesh output is faceted geometry, not a parametric B-rep, IFC model or structural analysis result.</li><li>Each solid remains linked to its source 2D path; if the outline becomes invalid, the solid is marked stale.</li></ul><button onclick="window.print()">Print / Save as PDF</button></body></html>`;const blob=new Blob([html],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='TERRAVEX-V90-3D-MODEL-REPORT.html';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);status('3D MODEL REPORT GENERATED','good');}
    function bindControls(){
      $('tvxV90Extrude')?.addEventListener('click',()=>{try{createExtrusion();}catch(e){status(e.message,'bad');}});
      $('tvxV90PathSelect')?.addEventListener('change',e=>{state.selectedPathId=e.target.value;selectPath(state.selectedPathId);});
      $('tvxV90SectionOn')?.addEventListener('change',e=>{state.section.enabled=e.target.checked;render3D();});
      $('tvxV90SectionZ')?.addEventListener('change',e=>{const v=Number(e.target.value);if(Number.isFinite(v)){state.section.z=v;render3D();}else status('Invalid section elevation','bad');});
      $('tvxV90SectionMode')?.addEventListener('change',e=>{state.section.mode=e.target.value==='below'?'below':'above';render3D();});
      $('tvxV90Projection')?.addEventListener('change',e=>{state.camera.projection=e.target.value==='orthographic'?'orthographic':'perspective';render3D();});
      $('tvxV90Isolate')?.addEventListener('change',e=>{state.isolate=e.target.checked;render3D();});
      $('tvxV90Wire')?.addEventListener('change',e=>{state.showWire=e.target.checked;render3D();});
      $('tvxV90ResetCamera')?.addEventListener('click',()=>{state.camera={yaw:-.65,pitch:.55,zoom:1,projection:state.camera.projection};render3D();});
      $('tvxV90ExportOBJ')?.addEventListener('click',()=>{try{exportOBJ();}catch(e){status(e.message,'bad');}});
      $('tvxV90ExportJSON')?.addEventListener('click',()=>{try{exportJSON();}catch(e){status(e.message,'bad');}});
      $('tvxV90Report')?.addEventListener('click',()=>{try{report3D();}catch(e){status(e.message,'bad');}});
      $('tvxV90Delete')?.addEventListener('click',()=>{try{if(!state.selectedSolidId)throw new Error('Select a 3D solid first.');if(!root.confirm('Delete the selected generated 3D solid? The source 2D profile will remain.'))return;const m=clone(current());m.solids=(m.solids||[]).filter(s=>s.id!==state.selectedSolidId);state.selectedSolidId='';setModel(m,'3D SOLID DELETED');}catch(e){status(e.message,'bad');}});
      $('tvxV90Objects')?.addEventListener('click',e=>{const b=e.target.closest('[data-v90-solid]');if(b)selectSolid(b.dataset.v90Solid);});
      let down=null;canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};});canvas.addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.lastX,dy=e.clientY-down.lastY;if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)down.moved=true;if(down.moved){state.camera.yaw+=dx*.008;state.camera.pitch=Math.max(-1.45,Math.min(1.45,state.camera.pitch+dy*.008));render3D();}down.lastX=e.clientX;down.lastY=e.clientY;});canvas.addEventListener('pointerup',e=>{if(!down)return;const moved=down.moved;down=null;if(moved)return;const r=canvas.getBoundingClientRect();pickSolid(e.clientX-r.left,e.clientY-r.top);});canvas.addEventListener('pointercancel',()=>{down=null;});canvas.addEventListener('wheel',e=>{state.camera.zoom=Math.max(.12,Math.min(8,state.camera.zoom*Math.exp(-e.deltaY*.001)));render3D();},{passive:true});
      root.addEventListener('tvx:aew-workbench-rendered',()=>{const m=current();if(m){state.model=m;refreshPathOptions();refreshObjects();render3D();}});
      root.addEventListener('tvx:engineering-workspace-updated',()=>{state.model=current();if(state.model){refreshPathOptions();refreshObjects();render3D();}});
      root.addEventListener('tvx:cad-path-selected',e=>{const id=e.detail?.pathId||'';state.selectedPathId=id;const s=(current()?.solids||[]).find(x=>x.sourcePathId===id);state.selectedSolidId=s?.id||'';refreshObjects();render3D();});
      root.addEventListener('tvx:v90-solid-selected',e=>{if(e.detail?.pathId)selectPath(e.detail.pathId);});
      root.addEventListener('resize',()=>render3D());
      if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>render3D());observer.observe(canvas);}
    }
    function start(){installControls();wrapApi();bindControls();state.model=current();if(state.model){refreshPathOptions();refreshObjects();render3D();const solidCount=state.model.solids?.length||0;status(`V90 READY · ${solidCount} EXISTING SOLID(S) · SELECT A CLOSED XY PROFILE`,'good');}else status('V90 READY · UPLOAD A PARSED ASCII DXF','warn');}
    start();
    const publicApi={version:'90.0.0',triangulatePolygon,buildPrism,clipPolygonZ,serializeOBJ,render:render3D,getSnapshot:()=>{const m=current();return {version:'90.0.0',solidCount:m?.solids?.length||0,currentSolids:(m?.solids||[]).filter(s=>s.status==='CURRENT').length,staleSolids:(m?.solids||[]).filter(s=>s.status!=='CURRENT').length,totalVolume:(m?.solids||[]).filter(s=>s.status==='CURRENT').reduce((n,s)=>n+s.volume,0),units:m?.units||'Unspecified drawing units',section:{...state.section},projection:state.camera.projection,solids:(m?.solids||[]).map(s=>({id:s.id,name:s.name,sourcePathId:s.sourcePathId,height:s.height,baseArea:s.baseArea,volume:s.volume,status:s.status}))};}};
    root.TERRAVEX_SOLID_MODEL_ENGINE_V90=Object.assign(root.TERRAVEX_SOLID_MODEL_ENGINE_V90||{},publicApi);
  }
  return {version:'90.0.0',normalizeLoop,triangulatePolygon,buildPrism,regenerateSolids,clipPolygonZ,serializeOBJ,mount};
});
