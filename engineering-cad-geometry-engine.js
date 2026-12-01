/* TERRAVEX v89 — Advanced CAD Geometry Engine.
 * Local-first vector editing over supported source-derived paths.
 * This is a 2D drafting/geometry editor with XYZ-preserving export; it is not a DWG/BIM/FEM solver.
 */
(function(root,factory){
  const core=factory();
  if(typeof module==='object'&&module.exports) module.exports=core;
  if(root) root.TERRAVEX_CAD_GEOMETRY_ENGINE=core;
  if(root&&root.document) core.mount(root);
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(){
  'use strict';
  const EPS=1e-9,MAX_PATHS=50000,MAX_POINTS=500000,MAX_HISTORY=40;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const clone=v=>JSON.parse(JSON.stringify(v));
  const finite=(v,label)=>{const n=Number(v);if(!Number.isFinite(n))throw new Error(`Invalid non-finite ${label}.`);return n;};
  const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]||0)-(b[2]||0));
  const dist2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const isClosed=pts=>pts.length>2&&dist3(pts[0],pts[pts.length-1])<=EPS;
  const signedArea=pts=>{let s=0;for(let i=1;i<pts.length;i++)s+=pts[i-1][0]*pts[i][1]-pts[i][0]*pts[i-1][1];return s/2;};
  const niceStep=raw=>{if(!Number.isFinite(raw)||raw<=0)return 1;const p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p;};
  function normalize(doc){
    if(!doc||typeof doc!=='object'||!Array.isArray(doc.paths))throw new Error('No editable CAD geometry is available. Select a parsed supported ASCII DXF source.');
    if(doc.paths.length>MAX_PATHS)throw new Error(`Geometry exceeds ${MAX_PATHS.toLocaleString()} paths; simplify the source before editing.`);
    let pointCount=0;
    const paths=doc.paths.map((p,i)=>{
      if(!p||!Array.isArray(p.points))throw new Error(`Path ${i+1} has no point array.`);
      pointCount+=p.points.length;if(pointCount>MAX_POINTS)throw new Error(`Geometry exceeds ${MAX_POINTS.toLocaleString()} vertices; simplify the source before editing.`);
      const points=p.points.map((q,j)=>{
        if(!Array.isArray(q)||q.length<2)throw new Error(`Path ${i+1}, vertex ${j+1} is malformed.`);
        return [finite(q[0],`X coordinate at path ${i+1}`),finite(q[1],`Y coordinate at path ${i+1}`),q.length>2?finite(q[2],`Z coordinate at path ${i+1}`):0];
      });
      return {id:String(p.id||`cad-source-${i+1}`),type:String(p.type||'LWPOLYLINE'),layer:String(p.layer||'0').replace(/[\u0000-\u001f<>/\\":;?*|,=]/g,'_').slice(0,128)||'0',visible:p.visible!==false,points};
    });
    const bounds=computeBounds(paths);
    const layerCount=new Set(paths.map(p=>p.layer)).size;
    return {...doc,paths,bounds,pathCount:paths.length,entityCount:Number.isFinite(doc.entityCount)?doc.entityCount:paths.length,layerCount,hasZ:Math.abs(bounds.max[2]-bounds.min[2])>1e-7,vertexCount:pointCount};
  }
  function computeBounds(paths){
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let count=0;
    for(const p of paths||[])for(const q of p.points||[]){for(let k=0;k<3;k++){const v=Number(q[k]??0);if(Number.isFinite(v)){if(v<min[k])min[k]=v;if(v>max[k])max[k]=v;}}count++;}
    if(!count)return {min:[0,0,0],max:[0,0,0],span:[0,0,0]};
    return {min,max,span:max.map((v,i)=>v-min[i])};
  }
  function metrics(path){
    const pts=path?.points||[];let length=0,planLength=0,zero=0,duplicates=0;
    for(let i=1;i<pts.length;i++){const d=dist3(pts[i-1],pts[i]);length+=d;planLength+=dist2(pts[i-1],pts[i]);if(d<=EPS)zero++;}
    for(let i=1;i<pts.length;i++)if(dist3(pts[i-1],pts[i])<=EPS)duplicates++;
    const closed=isClosed(pts);let minZ=Infinity,maxZ=-Infinity;for(const q of pts){const z=q[2]||0;minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}const planar=!pts.length||maxZ-minZ<=1e-7;
    const area=closed&&planar?Math.abs(signedArea(pts)):null;
    return {vertexCount:pts.length,length,planLength,closed,planar,area,zeroLengthSegments:zero,duplicateConsecutiveVertices:duplicates};
  }
  function orientation(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
  function properCross(a,b,c,d){const e=1e-10,o1=orientation(a,b,c),o2=orientation(a,b,d),o3=orientation(c,d,a),o4=orientation(c,d,b);return Math.abs(o1)>e&&Math.abs(o2)>e&&Math.abs(o3)>e&&Math.abs(o4)>e&&(o1>0)!==(o2>0)&&(o3>0)!==(o4>0);}
  function audit(input){
    const doc=normalize(input),layers=new Map();let totalLength=0,totalPlanArea=0,closed=0,open=0,zeroSegments=0,duplicateVertices=0,degenerateClosed=0;
    let segmentCount=0,sampledSegments=0,comparisons=0,selfCrossings=0,limitReached=false;
    const samples=[];
    for(const p of doc.paths){
      const m=metrics(p),row=layers.get(p.layer)||{layer:p.layer,paths:0,vertices:0,length:0,closed:0,open:0,planArea:0};
      row.paths++;row.vertices+=m.vertexCount;row.length+=m.length;row.closed+=m.closed?1:0;row.open+=m.closed?0:1;if(m.area!==null)row.planArea+=m.area;
      layers.set(p.layer,row);totalLength+=m.length;if(m.closed)closed++;else open++;zeroSegments+=m.zeroLengthSegments;duplicateVertices+=m.duplicateConsecutiveVertices;if(m.closed&&m.planar){totalPlanArea+=m.area||0;if((m.area||0)<=EPS)degenerateClosed++;}
      const pts=p.points||[],segN=Math.max(0,pts.length-1);segmentCount+=segN;
      if(!limitReached&&sampledSegments+segN<=1800){
        sampledSegments+=segN;
        outer: for(let i=0;i<segN;i++){
          if(dist2(pts[i],pts[i+1])<=EPS)continue;
          for(let j=i+2;j<segN;j++){
            if(i===0&&j===segN-1&&isClosed(pts))continue;
            if(++comparisons>180000){limitReached=true;break outer;}
            if(properCross(pts[i],pts[i+1],pts[j],pts[j+1])){selfCrossings++;if(samples.length<12)samples.push({pathId:p.id,layer:p.layer,segmentA:i+1,segmentB:j+1});}
          }
        }
      }else limitReached=true;
    }
    return {pathCount:doc.paths.length,vertexCount:doc.vertexCount||doc.paths.reduce((n,p)=>n+p.points.length,0),layerCount:doc.layerCount,closedPaths:closed,openPaths:open,totalLength,totalPlanArea,zeroLengthSegments:zeroSegments,duplicateConsecutiveVertices:duplicateVertices,degenerateClosedPaths:degenerateClosed,segmentCount,sampledSegments,selfCrossings,selfCrossingSamples:samples,comparisonCount:comparisons,analysisLimited:limitReached,units:doc.units||'Unspecified',bounds:doc.bounds,layers:[...layers.values()].sort((a,b)=>b.length-a.length),limitations:['Self-crossing check is a bounded 2D XY proper-intersection screen within each path; it does not detect every touch/overlap or inter-path clash.','Plan area is calculated only for explicitly closed paths whose Z coordinates are planar within tolerance.','Lengths and areas remain in the drawing source units; no unit conversion or material quantity inference is applied.']};
  }
  function num(n){if(!Number.isFinite(n))throw new Error('Cannot export a non-finite coordinate.');return String(Number(n.toPrecision(13)));}
  function code(lines,c,v){lines.push(String(c),String(v));}
  function serializeDXF(input){
    const doc=normalize(input),layers=[...new Set(['0',...doc.paths.map(p=>p.layer||'0')])],u=Number.isFinite(doc.insUnits)?doc.insUnits:0;
    let handle=0x100;const nextHandle=()=>{const h=handle.toString(16).toUpperCase();handle++;return h;};
    const tables=[];code(tables,0,'SECTION');code(tables,2,'TABLES');code(tables,0,'TABLE');code(tables,2,'LAYER');code(tables,5,nextHandle());code(tables,100,'AcDbSymbolTable');code(tables,70,layers.length);
    for(const layer of layers){code(tables,0,'LAYER');code(tables,5,nextHandle());code(tables,100,'AcDbSymbolTableRecord');code(tables,100,'AcDbLayerTableRecord');code(tables,2,layer);code(tables,70,0);code(tables,62,7);code(tables,6,'CONTINUOUS');}
    code(tables,0,'ENDTAB');code(tables,0,'ENDSEC');
    const entities=[];code(entities,0,'SECTION');code(entities,2,'ENTITIES');let exported=0,skipped=0;
    for(const p of doc.paths){if(p.visible===false){skipped++;continue;}const pts=p.points||[];if(!pts.length){skipped++;continue;}const closed=isClosed(pts),clean=closed?pts.slice(0,-1):pts;
      if(pts.length===1){code(entities,0,'POINT');code(entities,5,nextHandle());code(entities,100,'AcDbEntity');code(entities,8,p.layer||'0');code(entities,100,'AcDbPoint');code(entities,10,num(pts[0][0]));code(entities,20,num(pts[0][1]));code(entities,30,num(pts[0][2]||0));exported++;continue;}
      const z0=clean[0][2]||0,planar=clean.every(q=>Math.abs((q[2]||0)-z0)<=1e-8);
      if(planar){code(entities,0,'LWPOLYLINE');code(entities,5,nextHandle());code(entities,100,'AcDbEntity');code(entities,8,p.layer||'0');code(entities,100,'AcDbPolyline');code(entities,90,clean.length);code(entities,70,closed?1:0);code(entities,38,num(z0));for(const q of clean){code(entities,10,num(q[0]));code(entities,20,num(q[1]));}}
      else{code(entities,0,'POLYLINE');code(entities,5,nextHandle());code(entities,100,'AcDbEntity');code(entities,8,p.layer||'0');code(entities,100,'AcDb3dPolyline');code(entities,66,1);code(entities,70,8|(closed?1:0));code(entities,10,0);code(entities,20,0);code(entities,30,0);for(const q of clean){code(entities,0,'VERTEX');code(entities,5,nextHandle());code(entities,100,'AcDbEntity');code(entities,8,p.layer||'0');code(entities,100,'AcDbVertex');code(entities,100,'AcDb3dPolylineVertex');code(entities,10,num(q[0]));code(entities,20,num(q[1]));code(entities,30,num(q[2]||0));code(entities,70,32);}code(entities,0,'SEQEND');code(entities,5,nextHandle());code(entities,8,p.layer||'0');}
      exported++;
    }
    code(entities,0,'ENDSEC');code(entities,0,'EOF');
    const header=[];code(header,0,'SECTION');code(header,2,'HEADER');code(header,9,'$ACADVER');code(header,1,'AC1015');code(header,9,'$INSUNITS');code(header,70,u);code(header,9,'$HANDSEED');code(header,5,handle.toString(16).toUpperCase());code(header,0,'ENDSEC');
    return {text:[...header,...tables,...entities].join('\r\n')+'\r\n',exported,skipped,curvePolicy:'Imported circles/arcs/bulged polylines are tessellated into straight polyline segments by the current source parser; exact analytic curve parameters are not reconstructed.'};
  }
  function cloneDocument(doc){return clone(normalize(doc));}
  function nearestVertex(doc,x,y,tolerance){let best=null;for(const p of doc.paths){if(p.visible===false)continue;for(let i=0;i<p.points.length;i++){const q=p.points[i],d=Math.hypot(q[0]-x,q[1]-y);if(d<=tolerance&&(!best||d<best.distance))best={pathId:p.id,index:i,point:q.slice(),distance:d,layer:p.layer};}}return best;}
  function mount(root){
    if(!root||!root.document)return;
    const doc=root.document,$=id=>doc.getElementById(id),api=()=>root.TERRAVEX_AEC_WORKBENCH||null;
    const canvas=$('tvxAew2dCanvas'),page=$('page-aecworkbench');if(!canvas||!page||canvas.dataset.cadV89==='1')return;
    const state={mounted:true,model:null,sourceId:'',tool:'select',selectedId:'',activeLayer:'0',grid:true,snap:true,view:{scale:1,cx:0,cy:0,panX:0,panY:0},viewReady:false,drag:null,space:false,pendingPoints:[],measureStart:null,vertexStart:null,undo:[],redo:[],sequence:1,lastAudit:null,renderQueued:false,planeZ:0};
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const text=(id,v)=>{const e=$(id);if(e)e.textContent=String(v??'');};
    const html=(id,v)=>{const e=$(id);if(e)e.innerHTML=v;};
    const snapshot=()=>{const a=api();return a?.getGeometryDocument?.()||null;};
    const active=()=>page.classList.contains('active');
    const source=()=>api()?.getSelectedSource?.()||null;
    function setStatus(msg,kind=''){const e=$('tvxCadStatus');if(e){e.textContent=msg;e.className='tvx-cad-status'+(kind?' '+kind:'');}}
    function updateControls(){doc.querySelectorAll('[data-cad-tool]').forEach(b=>b.classList.toggle('active',b.dataset.cadTool===state.tool));const u=$('tvxCadUndo'),r=$('tvxCadRedo'),d=$('tvxCadDelete');if(u)u.disabled=!state.undo.length;if(r)r.disabled=!state.redo.length;if(d)d.disabled=!state.selectedId;}
    function readSource(force=false){const s=source(),id=s?.id||'';if(!force&&id===state.sourceId&&state.model)return;state.sourceId=id;state.model=snapshot();state.planeZ=state.model?.bounds?.min?.[2]??0;if($('tvxCadPlaneZ'))$('tvxCadPlaneZ').value=String(state.planeZ);state.selectedId='';state.pendingPoints=[];state.measureStart=null;state.vertexStart=null;state.undo=[];state.redo=[];state.viewReady=false;state.lastAudit=null;if(state.model){try{state.model=normalize(state.model);fit();setStatus('SOURCE GEOMETRY LOADED · EDITS ARE SESSION-LOCAL','good');}catch(e){state.model=null;setStatus(e.message,'bad');}}else{state.model=null;setStatus('SELECT A PARSED ASCII DXF SOURCE','warn');}renderAll();}
    function applyModel(model,reason='CAD EDIT'){
      const a=api();if(!a?.setGeometryDocument)throw new Error('Shared CAD geometry model API is unavailable. Refresh the app and check that v89 files were installed together.');
      state.model=normalize(model);state.model=normalize(a.setGeometryDocument(state.model)||state.model);state.lastAudit=null;renderAll();setStatus(`${reason} · ${state.model.pathCount} PATHS · 2D/3D MODEL SYNCHRONIZED`,'good');
    }
    function commit(next,reason){if(!state.model)throw new Error('Load a parsed CAD drawing first.');state.undo.push(cloneDocument(state.model));if(state.undo.length>MAX_HISTORY)state.undo.shift();state.redo=[];applyModel(next,reason);updateControls();}
    function boundsOf(){return state.model?.bounds||{min:[0,0,0],max:[0,0,0],span:[0,0,0]};}
    function canvasSize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2),w=Math.max(320,r.width),h=Math.max(220,r.height);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,w,h,dpr};}
    function fit(){if(!state.model)return;const {w,h}=canvasSize(),b=boundsOf(),dx=Math.max(b.span[0],1e-6),dy=Math.max(b.span[1],1e-6);state.view.cx=(b.min[0]+b.max[0])/2;state.view.cy=(b.min[1]+b.max[1])/2;state.view.scale=Math.min((w-70)/dx,(h-70)/dy);if(!Number.isFinite(state.view.scale)||state.view.scale<=0)state.view.scale=1;state.view.panX=0;state.view.panY=0;state.viewReady=true;render();}
    function toScreen(p,w,h){return [w/2+(p[0]-state.view.cx)*state.view.scale+state.view.panX,h/2-(p[1]-state.view.cy)*state.view.scale+state.view.panY];}
    function toWorld(x,y,w,h){return [state.view.cx+(x-w/2-state.view.panX)/state.view.scale,state.view.cy-(y-h/2-state.view.panY)/state.view.scale,state.planeZ];}
    function gridStep(){return niceStep(64/Math.max(state.view.scale,1e-12));}
    function snapPoint(q){if(!state.snap||!state.model)return [q[0],q[1],state.planeZ];const near=nearestVertex(state.model,q[0],q[1],10/state.view.scale);if(near)return [near.point[0],near.point[1],state.planeZ];if(!state.grid)return [q[0],q[1],state.planeZ];const step=gridStep();return [Math.round(q[0]/step)*step,Math.round(q[1]/step)*step,state.planeZ];}
    function color(layer){let h=0;for(const c of String(layer||'0'))h=(h*31+c.charCodeAt(0))%360;return `hsl(${h} 60% 68%)`;}
    function drawGrid(ctx,w,h){ctx.fillStyle='#061321';ctx.fillRect(0,0,w,h);if(!state.grid)return;const step=gridStep(),left=toWorld(0,0,w,h)[0],right=toWorld(w,0,w,h)[0],top=toWorld(0,0,w,h)[1],bottom=toWorld(0,h,w,h)[1];let x0=Math.floor(left/step)*step,y0=Math.floor(bottom/step)*step;ctx.lineWidth=1;ctx.strokeStyle='rgba(107,150,177,.10)';ctx.beginPath();let n=0;for(let x=x0;x<=right&&n<150;x+=step,n++){const sx=toScreen([x,0],w,h)[0];ctx.moveTo(sx,0);ctx.lineTo(sx,h);}n=0;for(let y=y0;y<=top&&n<150;y+=step,n++){const sy=toScreen([0,y],w,h)[1];ctx.moveTo(0,sy);ctx.lineTo(w,sy);}ctx.stroke();const o=toScreen([0,0],w,h);ctx.strokeStyle='rgba(200,130,104,.55)';ctx.beginPath();ctx.moveTo(o[0],0);ctx.lineTo(o[0],h);ctx.stroke();ctx.strokeStyle='rgba(103,189,139,.55)';ctx.beginPath();ctx.moveTo(0,o[1]);ctx.lineTo(w,o[1]);ctx.stroke();}
    function render(){if(!state.mounted||!active())return;const {ctx,w,h}=canvasSize();drawGrid(ctx,w,h);const d=state.model;if(!d){text('tvxAew2dMeta','No editable CAD geometry loaded');text('tvxAew2dFoot','Upload a supported ASCII DXF source to start editing.');return;}let drawn=0;for(const p of d.paths){if(p.visible===false||!p.points?.length)continue;ctx.beginPath();p.points.forEach((q,i)=>{const s=toScreen(q,w,h);if(i===0)ctx.moveTo(s[0],s[1]);else ctx.lineTo(s[0],s[1]);});ctx.strokeStyle=p.id===state.selectedId?'#ffc66d':color(p.layer);ctx.lineWidth=p.id===state.selectedId?2.5:1.25;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();if(p.points.length===1){const s=toScreen(p.points[0],w,h);ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(s[0],s[1],3,0,Math.PI*2);ctx.fill();}drawn++;}
      const selected=d.paths.find(p=>p.id===state.selectedId);if(selected){ctx.fillStyle='#fff0bf';selected.points.forEach((q,i)=>{const s=toScreen(q,w,h);ctx.beginPath();ctx.arc(s[0],s[1],2.7,0,Math.PI*2);ctx.fill();});}
      if(state.pendingPoints.length){ctx.strokeStyle='#76d9c0';ctx.setLineDash([5,4]);ctx.beginPath();state.pendingPoints.forEach((q,i)=>{const s=toScreen(q,w,h);i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]);});ctx.stroke();ctx.setLineDash([]);}
      if(state.drag?.previewWorld){const q=state.drag.previewWorld,s=toScreen(state.drag.startWorld,w,h),e=toScreen(q,w,h);ctx.strokeStyle='#76d9c0';ctx.lineWidth=1.6;ctx.setLineDash([5,4]);ctx.beginPath();if(state.tool==='circle'){const r=dist2(state.drag.startWorld,q)*state.view.scale;ctx.arc(s[0],s[1],r,0,Math.PI*2);}else{ctx.moveTo(s[0],s[1]);ctx.lineTo(e[0],e[1]);}ctx.stroke();ctx.setLineDash([]);}
      ctx.fillStyle='#b5cbd9';ctx.font='10px ui-monospace,monospace';ctx.fillText(`${d.name||source()?.name||'SOURCE CAD'} · ${d.units||'UNSPECIFIED UNITS'} · EDITABLE GEOMETRY`,10,15);text('tvxAew2dMeta',`${drawn} visible paths · ${d.vertexCount} vertices · ${d.units||'Unspecified units'}`);text('tvxAew2dFoot',`Bounds X ${d.bounds.min[0].toFixed(3)}…${d.bounds.max[0].toFixed(3)} · Y ${d.bounds.min[1].toFixed(3)}…${d.bounds.max[1].toFixed(3)} · Z ${d.bounds.min[2].toFixed(3)}…${d.bounds.max[2].toFixed(3)}. Changes remain in this browser session until exported.`);updateControls();}
    function renderLayers(){if(!state.model){html('tvxCadLayers','<div class="tvx-cad-empty">No layers loaded.</div>');return;}const names=[...new Set(state.model.paths.map(p=>p.layer||'0'))].sort((a,b)=>a.localeCompare(b));if(!state.activeLayer)state.activeLayer=names[0]||'0';html('tvxCadLayers',names.map(name=>{const visible=state.model.paths.filter(p=>p.layer===name).every(p=>p.visible!==false);const count=state.model.paths.filter(p=>p.layer===name).length;return `<label class="tvx-cad-layer"><input type="checkbox" data-cad-layer="${esc(name)}" ${visible?'checked':''}><i style="--layer-col:${color(name)}"></i><span>${esc(name)}</span><small>${count}</small></label>`;}).join(''));
      const count=$('tvxCadLayerCount');if(count)count.textContent=`${names.length} LAYERS`;const sel=$('tvxCadActiveLayer');if(sel){const opts=names.slice();if(state.activeLayer&&!opts.includes(state.activeLayer))opts.push(state.activeLayer);sel.innerHTML=opts.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')+'<option value="__new__">＋ New layer…</option>';sel.value=state.activeLayer||names[0]||'0';}}
    function renderInspector(){const p=state.model?.paths.find(x=>x.id===state.selectedId);if(!p){html('tvxCadInspector','<div class="tvx-cad-empty">Select a path in the drawing to inspect its geometry.</div>');text('tvxCadSelection','NO SELECTION');return;}const m=metrics(p),pts=p.points.slice(0,8);text('tvxCadSelection',`${p.type} · ${p.id}`);html('tvxCadInspector',`<div class="tvx-cad-ins-row"><span>Layer</span><b>${esc(p.layer)}</b></div><div class="tvx-cad-ins-row"><span>Vertices</span><b>${m.vertexCount}</b></div><div class="tvx-cad-ins-row"><span>Length</span><b>${m.length.toFixed(4)} ${esc(state.model.units||'units')}</b></div><div class="tvx-cad-ins-row"><span>Closed</span><b>${m.closed?'YES':'NO'}</b></div><div class="tvx-cad-ins-row"><span>Plan area</span><b>${m.area===null?'N/A (open/non-planar)':m.area.toFixed(4)+' '+esc(state.model.units||'units')+'²'}</b></div><label class="tvx-cad-rename">Rename layer<input id="tvxCadRenameLayer" value="${esc(p.layer)}" maxlength="128"></label><button class="btn" id="tvxCadApplyLayer" type="button">APPLY TO THIS LAYER</button><div class="tvx-cad-vertex-list"><b>Vertex sample (first 8)</b>${pts.map((q,i)=>`<div>${i+1}. X ${q[0].toFixed(3)} · Y ${q[1].toFixed(3)} · Z ${(q[2]||0).toFixed(3)}</div>`).join('')}</div>`);$('tvxCadApplyLayer')?.addEventListener('click',()=>{const rawName=$('tvxCadRenameLayer')?.value.trim();if(!rawName) return setStatus('LAYER NAME CANNOT BE EMPTY','warn');const name=rawName.replace(/[\u0000-\u001f<>/\\":;?*|,=]/g,'_').slice(0,128)||'0';const next=cloneDocument(state.model);next.paths.forEach(x=>{if(x.layer===p.layer)x.layer=name;});state.activeLayer=name;commit(next,'LAYER RENAMED');});}
    function renderAudit(){if(!state.model){html('tvxCadAudit','<div class="tvx-cad-empty">Geometry audit awaits a parsed drawing.</div>');return;}const a=audit(state.model);state.lastAudit=a;html('tvxCadAudit',`<div class="tvx-cad-audit-grid"><div><b>${a.pathCount}</b><small>PATHS</small></div><div><b>${a.vertexCount}</b><small>VERTICES</small></div><div><b>${a.closedPaths}</b><small>CLOSED</small></div><div><b>${a.openPaths}</b><small>OPEN</small></div></div><div class="tvx-cad-ins-row"><span>Total path length</span><b>${a.totalLength.toFixed(4)} ${esc(a.units)}</b></div><div class="tvx-cad-ins-row"><span>Plan area (closed planar)</span><b>${a.totalPlanArea.toFixed(4)} ${esc(a.units)}²</b></div><div class="tvx-cad-ins-row"><span>Zero-length segments</span><b>${a.zeroLengthSegments}</b></div><div class="tvx-cad-ins-row"><span>Duplicate consecutive vertices</span><b>${a.duplicateConsecutiveVertices}</b></div><div class="tvx-cad-ins-row"><span>Degenerate closed paths</span><b>${a.degenerateClosedPaths}</b></div><div class="tvx-cad-ins-row"><span>Self-crossing candidates</span><b>${a.selfCrossings}${a.analysisLimited?' · LIMIT REACHED':''}</b></div><div class="tvx-cad-note">${a.analysisLimited?'Analysis reached the configured complexity cap.':'Bounded topology checks completed.'} Self-crossing results are XY geometry warnings, not confirmed design defects.</div><table class="tvx-aew-table"><thead><tr><th>Layer</th><th>Paths</th><th>Length</th><th>Closed area</th></tr></thead><tbody>${a.layers.slice(0,20).map(x=>`<tr><td>${esc(x.layer)}</td><td>${x.paths}</td><td>${x.length.toFixed(3)}</td><td>${x.planArea.toFixed(3)}</td></tr>`).join('')}</tbody></table>`);}
    function renderAll(){render();renderLayers();renderInspector();if(state.model)renderAudit();else html('tvxCadAudit','<div class="tvx-cad-empty">Geometry audit awaits a parsed drawing.</div>');updateControls();}
    function screenPoint(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
    function nearestPath(x,y){if(!state.model)return null;const {w,h}=canvasSize();let best=null;for(const p of state.model.paths){if(p.visible===false)continue;for(let i=1;i<p.points.length;i++){const a=toScreen(p.points[i-1],w,h),b=toScreen(p.points[i],w,h),dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?clamp(((x-a[0])*dx+(y-a[1])*dy)/den,0,1):0,px=a[0]+t*dx,py=a[1]+t*dy,d=Math.hypot(x-px,y-py);if(d<=9&&(!best||d<best.distance))best={pathId:p.id,distance:d};}}return best;}
    function finishPolyline(){if(state.pendingPoints.length<2){state.pendingPoints=[];render();return;}const next=cloneDocument(state.model);const p={id:`cad-user-${state.sequence++}`,type:'LWPOLYLINE',layer:state.activeLayer,visible:true,points:state.pendingPoints.map(q=>q.slice())};next.paths.push(p);state.pendingPoints=[];commit(next,'POLYLINE CREATED');state.selectedId=p.id;renderAll();}
    function createShape(tool,a,b){const next=cloneDocument(state.model);let points=[];if(tool==='line')points=[a,b];else if(tool==='rectangle'){points=[[a[0],a[1],a[2]||0],[b[0],a[1],a[2]||0],[b[0],b[1],b[2]||0],[a[0],b[1],a[2]||0],[a[0],a[1],a[2]||0]];}else if(tool==='circle'){const r=dist2(a,b);if(r<=EPS)throw new Error('Circle radius must be greater than zero.');for(let i=0;i<=64;i++){const t=2*Math.PI*i/64;points.push([a[0]+Math.cos(t)*r,a[1]+Math.sin(t)*r,a[2]||0]);}}if(!points.length||points.some(q=>!q.every(Number.isFinite)))throw new Error('Invalid geometry could not be created.');const p={id:`cad-user-${state.sequence++}`,type:tool==='line'?'LINE':'LWPOLYLINE',layer:state.activeLayer,visible:true,points};next.paths.push(p);commit(next,`${tool.toUpperCase()} CREATED`);state.selectedId=p.id;renderAll();}
    function moveVertex(pick,target){const next=cloneDocument(state.model),p=next.paths.find(x=>x.id===pick.pathId);if(!p)return;const q=p.points[pick.index],old=q.slice();q[0]=target[0];q[1]=target[1];/* 2D vertex edits preserve each source vertex's original Z elevation. */if(p.points.length>2&&isClosed(p.points)){if(pick.index===0)p.points[p.points.length-1]=q.slice();else if(pick.index===p.points.length-1)p.points[0]=q.slice();}commit(next,'VERTEX MODIFIED');state.selectedId=p.id;renderAll();}
    function handleClick(world,screen){const q=state.snap?snapPoint(world):world;
      if(state.tool==='select'){const hit=nearestPath(screen[0],screen[1]);state.selectedId=hit?.pathId||'';renderInspector();render();return;}
      if(state.tool==='measure'){if(!state.measureStart){state.measureStart=q;setStatus('MEASURE START SET · SELECT END POINT','');}else{const dx=q[0]-state.measureStart[0],dy=q[1]-state.measureStart[1],len=Math.hypot(dx,dy);setStatus(`DISTANCE ${len.toFixed(4)} ${state.model?.units||'DRAWING UNITS'} · ΔX ${dx.toFixed(4)} · ΔY ${dy.toFixed(4)}`,'good');state.measureStart=null;}return;}
      if(state.tool==='vertex'){if(!state.vertexStart){let best=null;for(const p of state.model.paths){if(p.visible===false)continue;p.points.forEach((pt,i)=>{const s=toScreen(pt,canvasSize().w,canvasSize().h),d=Math.hypot(s[0]-screen[0],s[1]-screen[1]);if(d<9&&(!best||d<best.distance))best={pathId:p.id,index:i,distance:d};});}if(best){state.vertexStart=best;state.selectedId=best.pathId;setStatus(`VERTEX ${best.index+1} SELECTED · CLICK NEW LOCATION`,'');renderAll();}else setStatus('NO VERTEX WITHIN PICK TOLERANCE','warn');}else{moveVertex(state.vertexStart,q);state.vertexStart=null;}return;}
      if(state.tool==='polyline'){state.pendingPoints.push(q);render();setStatus(`${state.pendingPoints.length} POLYLINE VERTEX(ES) · DOUBLE-CLICK OR PRESS ENTER TO FINISH`,'');return;}
    }
    canvas.addEventListener('pointerdown',e=>{if(!active()||!state.model)return;if(e.button===1||state.space){state.drag={pan:true,last:screenPoint(e)};canvas.setPointerCapture?.(e.pointerId);e.preventDefault();return;}if(e.button!==0)return;const screen=screenPoint(e),world=toWorld(screen[0],screen[1],canvasSize().w,canvasSize().h);if(['line','rectangle','circle'].includes(state.tool)){state.drag={draw:true,startWorld:state.snap?snapPoint(world):world,previewWorld:world};canvas.setPointerCapture?.(e.pointerId);render();return;}if(state.tool==='polyline'){if(e.detail>1){finishPolyline();return;}handleClick(world,screen);return;}handleClick(world,screen);});
    canvas.addEventListener('pointermove',e=>{if(!active())return;const s=screenPoint(e),w=canvasSize(),p=toWorld(s[0],s[1],w.w,w.h);text('tvxCadCoordinates',`X ${p[0].toFixed(3)} · Y ${p[1].toFixed(3)} · Z ${state.planeZ.toFixed(3)}`);if(state.drag?.pan){const now=s,prev=state.drag.last;state.view.panX+=now[0]-prev[0];state.view.panY+=now[1]-prev[1];state.drag.last=now;render();return;}if(state.drag?.draw){state.drag.previewWorld=state.snap?snapPoint(p):p;render();}});
    canvas.addEventListener('pointerup',e=>{if(!state.drag)return;const d=state.drag;state.drag=null;if(d.pan)return;if(d.draw){const s=screenPoint(e),w=canvasSize(),p=toWorld(s[0],s[1],w.w,w.h),q=state.snap?snapPoint(p):p;try{createShape(state.tool,d.startWorld,q);}catch(err){setStatus(err.message,'bad');}return;}render();});
    canvas.addEventListener('pointercancel',()=>{state.drag=null;render();});
    canvas.addEventListener('dblclick',e=>{if(state.tool==='polyline'){e.preventDefault();finishPolyline();}});
    canvas.addEventListener('wheel',e=>{if(!active()||!state.model)return;e.preventDefault();const s=screenPoint(e),w=canvasSize(),before=toWorld(s[0],s[1],w.w,w.h),factor=Math.exp(-e.deltaY*.001);state.view.scale=clamp(state.view.scale*factor,1e-8,1e10);const after=toWorld(s[0],s[1],w.w,w.h);state.view.panX+=(after[0]-before[0])*state.view.scale;state.view.panY-=(after[1]-before[1])*state.view.scale;render();},{passive:false});
    $('tvxCadPlaneZ')?.addEventListener('change',e=>{const v=Number(e.target.value);if(Number.isFinite(v)){state.planeZ=v;setStatus(`WORKING XY PLANE · Z ${v}`,'good');}else{e.target.value=String(state.planeZ);setStatus('INVALID WORKING PLANE ELEVATION','warn');}});
    $('tvxCadToolbar')?.addEventListener('click',e=>{const b=e.target.closest('[data-cad-tool]');if(!b)return;state.tool=b.dataset.cadTool;state.pendingPoints=[];state.measureStart=null;state.vertexStart=null;updateControls();setStatus(`TOOL: ${state.tool.toUpperCase()}`,'');render();});
    $('tvxCadFit')?.addEventListener('click',fit);$('tvxCadGrid')?.addEventListener('click',()=>{state.grid=!state.grid;$('tvxCadGrid').classList.toggle('active',state.grid);$('tvxCadGrid').setAttribute?.('aria-pressed',String(state.grid));render();});$('tvxCadSnap')?.addEventListener('click',()=>{state.snap=!state.snap;$('tvxCadSnap').classList.toggle('active',state.snap);$('tvxCadSnap').setAttribute?.('aria-pressed',String(state.snap));setStatus(`SNAP ${state.snap?'ON':'OFF'}`);});$('tvxCadFinishPolyline')?.addEventListener('click',finishPolyline);
    $('tvxCadUndo')?.addEventListener('click',()=>{if(!state.undo.length)return;state.redo.push(cloneDocument(state.model));const previous=state.undo.pop();state.model=normalize(api()?.setGeometryDocument?.(previous)||previous);state.lastAudit=null;renderAll();setStatus('UNDO · MODEL SYNCHRONIZED','good');});
    $('tvxCadRedo')?.addEventListener('click',()=>{if(!state.redo.length)return;state.undo.push(cloneDocument(state.model));const next=state.redo.pop();state.model=normalize(api()?.setGeometryDocument?.(next)||next);state.lastAudit=null;renderAll();setStatus('REDO · MODEL SYNCHRONIZED','good');});
    $('tvxCadDelete')?.addEventListener('click',()=>{if(!state.selectedId||!state.model)return;const next=cloneDocument(state.model);next.paths=next.paths.filter(p=>p.id!==state.selectedId);state.selectedId='';commit(next,'SELECTED PATH DELETED');});
    $('tvxCadActiveLayer')?.addEventListener('change',e=>{if(e.target.value==='__new__'){const rawName=root.prompt?.('New CAD layer name','NEW_LAYER')?.trim();if(rawName){const name=rawName.replace(/[\u0000-\u001f<>/\\":;?*|,=]/g,'_').slice(0,128)||'0';state.activeLayer=name;renderLayers();setStatus(`LAYER ${state.activeLayer} READY · IT WILL BE ADDED WHEN YOU DRAW AN ENTITY`,'good');}else renderLayers();}else state.activeLayer=e.target.value;});
    $('tvxCadLayers')?.addEventListener('change',e=>{const box=e.target.closest('[data-cad-layer]');if(!box||!state.model)return;const name=box.dataset.cadLayer,next=cloneDocument(state.model);next.paths.forEach(p=>{if(p.layer===name)p.visible=box.checked;});commit(next,`LAYER ${name} ${box.checked?'SHOWN':'HIDDEN'}`);});
    $('tvxCadAuditRun')?.addEventListener('click',renderAudit);
    $('tvxCadExportDxf')?.addEventListener('click',()=>{try{if(!state.model)throw new Error('Load a parsed CAD geometry source first.');const out=serializeDXF(state.model),blob=new Blob([out.text],{type:'application/dxf;charset=utf-8'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='TERRAVEX-CAD-EDITED-GEOMETRY.dxf';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);setStatus(`DXF EXPORTED · ${out.exported} ENTITIES · ${out.skipped} HIDDEN/EMPTY PATHS SKIPPED`,'good');}catch(e){setStatus(e.message,'bad');}});
    doc.addEventListener('keydown',e=>{if(!active())return;const tag=e.target?.tagName?.toLowerCase();if(['input','textarea','select'].includes(tag))return;if(e.code==='Space'){state.space=true;e.preventDefault();}if(e.key==='Enter'&&state.tool==='polyline'){finishPolyline();}if(e.key==='Escape'){state.pendingPoints=[];state.drag=null;state.measureStart=null;state.vertexStart=null;setStatus('CURRENT COMMAND CANCELLED');render();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$('tvxCadUndo')?.click();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();$('tvxCadRedo')?.click();}});
    doc.addEventListener('keyup',e=>{if(e.code==='Space')state.space=false;});
    $('tvxCadLayers')?.addEventListener('click',e=>{const b=e.target.closest('[data-cad-layer]');if(b)state.activeLayer=b.dataset.cadLayer;});
    root.addEventListener('tvx:engineering-workspace-updated',()=>{readSource(true);});
    root.addEventListener('tvx:aew-workbench-rendered',()=>{if(!state.model){readSource();return;}renderAll();});
    root.addEventListener('resize',()=>{if(active())render();});
    function enter(){readSource();if(state.model)fit();renderAll();}
    function getSessionSnapshot(){return {version:'89.0.0',sourceId:state.sourceId,edited:state.undo.length>0||state.redo.length>0,tool:state.tool,selectedId:state.selectedId,geometryAudit:state.model?audit(state.model):null,exportFormats:['DXF (polyline approximation)','SVG via existing workbench','OBJ wireframe via existing workbench']};}
    $('tvxCadResetSource')?.addEventListener('click',()=>{try{const original=api()?.resetGeometryDocument?.();if(original){state.model=normalize(original);state.undo=[];state.redo=[];state.selectedId='';state.viewReady=false;fit();renderAll();setStatus('SOURCE GEOMETRY RESTORED · CAD SESSION EDITS DISCARDED','warn');}}catch(e){setStatus(e.message,'bad');}});
    canvas.dataset.cadV89='1';
    root.TERRAVEX_CAD_GEOMETRY_ENGINE=Object.assign(root.TERRAVEX_CAD_GEOMETRY_ENGINE,{version:'89.0.0',enter,getSessionSnapshot,getGeometryDocument:()=>state.model?cloneDocument(state.model):null,runAudit:()=>state.model?audit(state.model):null});
    if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',enter,{once:true});else enter();
  }
  return {version:'89.0.0',normalize,computeBounds,metrics,audit,serializeDXF,cloneDocument,nearestVertex,mount};
});
