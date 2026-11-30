/* TERRAVEX APEX v79 — self-contained native WebGL building massing monitor.
 * No CDN, Three.js, remote import, or external renderer dependency.
 * Conceptual visualization only; this is not BIM, FEM, or a construction model.
 */
(function () {
  'use strict';
  if (window.TERRAVEX_LIVE_3D_MONITOR) return;

  var state = {
    stage: null, canvas: null, gl: null, ctx2d: null, program: null,
    meshBuffer: null, lineBuffer: null, meshCount: 0, lineCount: 0,
    model: null, mode: 'glass', autoRotate: true, running: false,
    inView: true, entered: false, raf: 0, resizeObserver: null,
    resizeHandler: null, visibilityHandler: null, intersectionObserver: null,
    yaw: -0.78, pitch: 0.62, zoom: 1, drag: null, lastFrame: 0,
    width: 0, height: 0, engine: 'uninitialised', error: ''
  };

  function el(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function finite(v, fallback) { v = Number(v); return Number.isFinite(v) ? v : fallback; }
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
    put('tvxLive3dModelName', rec && rec.name ? rec.name : 'SECTION 01 · BASE MASSING');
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
    var points = raw.map(function (p) { return [finite(p && p[0], NaN), finite(p && p[1], NaN)]; })
      .filter(function (p) { return Number.isFinite(p[0]) && Number.isFinite(p[1]); });
    if (points.length < 3) throw new Error('Section 01 geometry does not contain a valid site polygon.');
    var xs=points.map(function(p){return p[0];}), ys=points.map(function(p){return p[1];});
    var minX=Math.min.apply(null,xs), maxX=Math.max.apply(null,xs), minY=Math.min.apply(null,ys), maxY=Math.max.apply(null,ys);
    var cx=(minX+maxX)/2, cy=(minY+maxY)/2, sx=Math.max(maxX-minX, 1), sy=Math.max(maxY-minY, 1);
    var coverage=clamp(finite(r.coverage, 55), 1, 100), footprintScale=Math.sqrt(coverage/100);
    var plot=points.map(function(p){return [p[0]-cx,p[1]-cy];});
    var footprint=plot.map(function(p){return [p[0]*footprintScale,p[1]*footprintScale];});
    var h=Math.max(1, finite(r.height, finite(r.floors, 8)*finite(r.floorHeight, 3.3)));
    var floors=Math.max(1, Math.round(finite(r.floors, 8)));
    var floorH=h/floors;
    var signedArea=0;
    for(var i=0;i<footprint.length;i++){var a=footprint[i],b=footprint[(i+1)%footprint.length];signedArea+=a[0]*b[1]-b[0]*a[1];}
    var ccw=signedArea>=0;
    var mesh=[], lines=[];
    function tri(a,b,c,color) {
      [a,b,c].forEach(function(p){mesh.push(p[0],p[1],p[2],color[0],color[1],color[2],color[3]);});
    }
    function quad(a,b,c,d,color) { tri(a,b,c,color); tri(a,c,d,color); }
    function line(a,b,color) { [a,b].forEach(function(p){lines.push(p[0],p[1],p[2],color[0],color[1],color[2],color[3]);}); }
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
    function designKinds(design) {
      var entries=design&&Array.isArray(design.components)&&design.components.length?design.components:(design?[design]:[]),kinds=[];
      entries.forEach(function(item){
        var family=String(item.generatorFamily||'').toLowerCase(),group=String(item.group||'').toLowerCase();
        var name=String(item.name||'').toLowerCase(),category=String(item.category||'').toLowerCase(),token=group+' '+name+' '+category+' '+family,kind='';
        if(group==='future-structural'){
          if(family==='structural')kind='frame';
          else if(family==='structural-staircase')kind='stair-support';
          else if(['foundation','column','beam','slab','roof'].indexOf(family)>=0)kind=family;
          else if(family==='retaining-wall')kind='retaining';
        }
        if(!kind){
          if(group==='staircase'||/staircase|stairs/.test(token))kind='stair';
          else if(/foundation|pile|caisson|raft|underpinning/.test(token))kind='foundation';
          else if(/retaining wall|soil-nailed|gabion|mechanically stabilized earth|diaphragm wall|secant pile wall|contiguous pile wall/.test(token))kind='retaining';
          else if(/balcony/.test(token))kind='balcony';
          else if(/living room|bedroom|kitchen|bathroom|dining room|office room|interior wall|floor plan|ceiling/.test(token))kind='interior';
          else if(/door|main gate/.test(token))kind='door';
          else if(/pool|garden|landscape|parking|driveway|boundary wall/.test(token))kind='site';
          else if(/elevator|lift/.test(token))kind='core';
          else if(/hvac|ventilation|cctv|security|lighting|fire safety|soundproof|smart home|rainwater/.test(token))kind='systems';
          else if(/roof|canopy|dome|gridshell|terrace|solar panel/.test(token))kind='roof';
          else if(/diagrid|exoskeleton|mega.?frame|tube|outrigger|braced|tensile|cable|space.?frame|truss|grid.?shell/.test(token))kind='frame';
          else if(/column/.test(token))kind='column';
          else if(/beam|girder/.test(token))kind='beam';
          else if(/slab|floor system/.test(token))kind='slab';
          else if(group==='architecture')kind='facade';
          else if(group==='building')kind='building';
        }
        if(kind&&kind!=='building'&&kind!=='facade'&&kinds.indexOf(kind)<0)kinds.push(kind);
      });
      return kinds;
    }
    var clear=[0.17,0.72,0.86,0.16], plotLine=[0.18,0.73,0.85,0.52], grid=[0.16,0.43,0.56,0.19];
    // Ground plane and site boundary.
    for(var g=0;g<plot.length;g++) tri([0,0,-.08],[plot[g][0],plot[g][1],-.08],[plot[(g+1)%plot.length][0],plot[(g+1)%plot.length][1],-.08],clear);
    polyLine(plot,-.055,plotLine,true);
    var halfX=sx*.55, halfY=sy*.55, gridN=12;
    for(var gi=0;gi<=gridN;gi++){
      var gx=-halfX+2*halfX*gi/gridN, gy=-halfY+2*halfY*gi/gridN;
      line([gx,-halfY,-.10],[gx,halfY,-.10],grid);
      line([-halfX,gy,-.10],[halfX,gy,-.10],grid);
    }
    // Main architectural massing: perimeter faces and roof.
    var low=footprint.map(function(p){return [p[0],p[1],0];});
    var high=footprint.map(function(p){return [p[0],p[1],h];});
    var edgeInfo=[];
    for(var e=0;e<footprint.length;e++){
      var j=(e+1)%footprint.length, a=footprint[e], b=footprint[j];
      var faceColor=e%2?[0.12,0.42,0.58,0.88]:[0.10,0.54,0.68,0.90];
      quad(low[e],low[j],high[j],high[e],faceColor);
      // Distinct facade/window system along every perimeter face.
      var dx=b[0]-a[0], dy=b[1]-a[1], len=Math.sqrt(dx*dx+dy*dy)||1;
      var nx=(ccw?dy:-dy)/len, ny=(ccw?-dx:dx)/len;
      edgeInfo.push({a:a,b:b,dx:dx,dy:dy,len:len,nx:nx,ny:ny,angle:Math.atan2(dy,dx)});
      var panes=Math.max(1,Math.min(9,Math.floor(len/2.6)));
      var rows=Math.min(floors,36), rowStep=h/rows;
      for(var row=0;row<rows;row++){
        var z0=row*rowStep+rowStep*.20, z1=row*rowStep+rowStep*.79;
        for(var pane=0;pane<panes;pane++){
          var t0=(pane+.12)/panes, t1=(pane+.88)/panes;
          var p0=[a[0]+dx*t0+nx*.014,a[1]+dy*t0+ny*.014,z0];
          var p1=[a[0]+dx*t1+nx*.014,a[1]+dy*t1+ny*.014,z0];
          var p2=[p1[0],p1[1],z1], p3=[p0[0],p0[1],z1];
          quad(p0,p1,p2,p3,[0.30,0.87,0.96,0.70]);
        }
        var zBand=(row+1)*rowStep;
        line([a[0]+nx*.02,a[1]+ny*.02,zBand],[b[0]+nx*.02,b[1]+ny*.02,zBand],[0.52,0.88,0.94,0.52]);
      }
      // Structural corner and slender facade edge lines.
      line(low[e],high[e],[0.62,0.94,0.98,0.88]);
      line(high[e],high[j],[0.67,0.96,1.0,0.92]);
    }
    // Roof plane and perimeter trim.
    for(var q=1;q<high.length-1;q++) tri(high[0],high[q],high[q+1],[0.22,0.68,0.80,0.90]);
    polyLine(footprint,0,[0.53,0.91,0.96,0.75],true);
    // Corner datum ticks / vertical elevation reference.
    var ref=footprint[0];
    line([ref[0],ref[1],0],[ref[0],ref[1],h],[0.97,0.76,0.42,0.95]);
    line([ref[0]-.35,ref[1],h],[ref[0]+.35,ref[1],h],[0.97,0.76,0.42,0.95]);
    // Small entry podium.
    var bx=footprint.reduce(function(s,p){return s+p[0];},0)/footprint.length;
    var by=footprint.reduce(function(s,p){return s+p[1];},0)/footprint.length;
    var podium=Math.max(.7,Math.min(sx,sy)*.09), pz=Math.max(.35,Math.min(floorH*.45,1.8));
    quad([bx-podium,by-podium,0],[bx+podium,by-podium,0],[bx+podium,by-podium,pz],[bx-podium,by-podium,pz],[0.75,0.54,0.30,0.9]);

    // Add selected catalogue components as restrained schematic overlays while keeping
    // Section 01 as the governing live massing envelope.
    var kinds=designKinds(rec), edge=edgeInfo[0]||{a:footprint[0],b:footprint[1],dx:1,dy:0,len:1,nx:0,ny:1,angle:0};
    var edgeMidX=(edge.a[0]+edge.b[0])/2,edgeMidY=(edge.a[1]+edge.b[1])/2;
    var span=Math.max(Math.min(sx,sy),4),has=function(k){return kinds.indexOf(k)>=0;};
    if(has('foundation')){
      addBox(0,0,-.42,sx*footprintScale*.96,sy*footprintScale*.96,.42,[.49,.58,.66,.96]);
      for(var pi=-1;pi<=1;pi++)for(var pj=-1;pj<=1;pj++)addBox(pi*sx*.22,pj*sy*.22,-1.35,.34,.34,1.45,[.43,.55,.65,.95]);
    }
    if(['frame','column','beam','slab','structural'].some(has)){
      var gx=Math.max(2,Math.min(4,Math.ceil(sx/8))),gy=Math.max(2,Math.min(4,Math.ceil(sy/8)));
      for(var ix=1;ix<=gx;ix++)for(var iy=1;iy<=gy;iy++){
        var px=-sx*.42+sx*.84*ix/(gx+1),py=-sy*.42+sy*.84*iy/(gy+1);
        addBox(px,py,h/2,.22,.22,h,[.91,.58,.28,.96]);
      }
      if(has('beam')||has('frame')||has('structural'))for(var fl=1;fl<=floors;fl++){
        var zz=fl*floorH;
        for(var ed=0;ed<footprint.length;ed++){
          var ea=footprint[ed],eb=footprint[(ed+1)%footprint.length];
          line([ea[0],ea[1],zz],[eb[0],eb[1],zz],[.95,.67,.35,.9]);
        }
      }
    }
    if(has('stair')||has('stair-support')){
      var stairW=sx*.22,stairD=sy*.12,steps=Math.max(8,Math.min(16,floors*2));
      for(var st=0;st<steps;st++)addBox(-stairW*.42+stairW*(st+.5)/steps,-sy*.12,stairD*.5+st*floorH*.25,stairW/steps*.92,stairD,floorH*.045,[.94,.68,.35,.96]);
      if(has('stair-support')){line([-stairW*.5,-sy*.19,.1],[stairW*.5,-sy*.19,h*.72],[.96,.79,.52,.98]);line([-stairW*.5,-sy*.05,.1],[stairW*.5,-sy*.05,h*.72],[.96,.79,.52,.98]);}
    }
    if(has('roof')){
      addBox(0,0,h+.22,sx*footprintScale*1.02,sy*footprintScale*1.02,.20,[.18,.55,.68,.92]);
      for(var rx=-1;rx<=1;rx++)for(var ry=-1;ry<=1;ry++)addBox(rx*sx*.22,ry*sy*.22,h+.38,sx*.12,sy*.10,.09,[.79,.73,.52,.98]);
    }
    if(has('balcony')){
      for(var bf=1;bf<=floors;bf++)addOrientedBox(edgeMidX+edge.nx*span*.07,edgeMidY+edge.ny*span*.07,bf*floorH*.92,edge.len*.46,span*.12,.16,edge.angle,[.39,.67,.76,.96]);
    }
    if(has('door')){
      var doorZ=Math.min(floorH*.82,2.4),doorW=Math.min(edge.len*.18,2.2),doorX=edgeMidX+edge.nx*.025,doorY=edgeMidY+edge.ny*.025;
      line([doorX-doorW/2,doorY,0],[doorX-doorW/2,doorY,doorZ],[.98,.78,.46,1]);line([doorX+doorW/2,doorY,0],[doorX+doorW/2,doorY,doorZ],[.98,.78,.46,1]);line([doorX-doorW/2,doorY,doorZ],[doorX+doorW/2,doorY,doorZ],[.98,.78,.46,1]);
    }
    if(has('interior')){
      for(var inf=0;inf<floors;inf++){var iz=inf*floorH+.1;line([-sx*.22,-sy*.22,iz],[sx*.22,-sy*.22,iz],[.78,.85,.9,.88]);line([0,-sy*.22,iz],[0,sy*.22,iz],[.78,.85,.9,.88]);}
    }
    if(has('core'))addBox(0,0,h/2,sx*.18,sy*.18,h*.98,[.32,.48,.65,.92]);
    if(has('systems'))for(var hv=0;hv<3;hv++)addBox((hv-1)*sx*.15,0,h+.48,sx*.10,sy*.12,.78,[.76,.62,.39,.98]);
    if(has('site')){
      addBox(sx*.43,-sy*.32,.08,sx*.22,sy*.17,.12,[.18,.48,.61,.96]);
      for(var tr=0;tr<3;tr++)addBox(-sx*.44+tr*sx*.12,-sy*.43,.48,.34,.34,.84,[.23,.47,.37,.95]);
    }
    if(has('retaining')){
      var wallH=Math.min(h*.15,2.6);addOrientedBox(edgeMidX,edgeMidY,.16,edge.len,.42,wallH,edge.angle,[.57,.51,.43,.97]);
    }
    return {mesh:new Float32Array(mesh),lines:new Float32Array(lines),height:h,floors:floors,plot:plot,footprint:footprint,componentKinds:kinds,
      radius:Math.max(sx*.5,sy*.5,h*.52,5),target:[0,0,h*.43],floorHeight:floorH};
  }

  function compileShader(gl, type, source) {
    var sh=gl.createShader(type); gl.shaderSource(sh,source); gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){var msg=gl.getShaderInfoLog(sh)||'Shader compile failed';gl.deleteShader(sh);throw new Error(msg);}
    return sh;
  }
  function initGL(canvas) {
    var gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'}) ||
      canvas.getContext('experimental-webgl',{alpha:true,antialias:true,depth:true});
    if(!gl) throw new Error('This browser/device did not provide WebGL 1.');
    var vs=compileShader(gl,gl.VERTEX_SHADER,'attribute vec3 aPosition; attribute vec4 aColor; uniform mat4 uMvp; varying vec4 vColor; void main(){gl_Position=uMvp*vec4(aPosition,1.0);vColor=aColor;}');
    var fs=compileShader(gl,gl.FRAGMENT_SHADER,'precision mediump float; varying vec4 vColor; uniform float uOpacity; void main(){gl_FragColor=vec4(vColor.rgb,vColor.a*uOpacity);}');
    var program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'WebGL program link failed');
    gl.deleteShader(vs);gl.deleteShader(fs);
    state.gl=gl;state.program=program;
    state.meshBuffer=gl.createBuffer();state.lineBuffer=gl.createBuffer();
    state.locations={pos:gl.getAttribLocation(program,'aPosition'),color:gl.getAttribLocation(program,'aColor'),mvp:gl.getUniformLocation(program,'uMvp'),opacity:gl.getUniformLocation(program,'uOpacity')};
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);return gl;
  }
  function upload(gl,buffer,data) { gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW); }
  function bindBuffer(gl,buffer,loc){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(loc.color);gl.vertexAttribPointer(loc.color,4,gl.FLOAT,false,28,12);}
  function resize() {
    if(!state.canvas||!state.stage)return;
    var rect=state.stage.getBoundingClientRect(),w=Math.max(320,Math.round(rect.width||state.stage.clientWidth||440)),h=Math.max(250,Math.round(rect.height||state.stage.clientHeight||310));
    var dpr=Math.min(window.devicePixelRatio||1,1.6),pw=Math.round(w*dpr),ph=Math.round(h*dpr);
    if(state.canvas.width!==pw||state.canvas.height!==ph){state.canvas.width=pw;state.canvas.height=ph;}
    state.width=pw;state.height=ph;
    if(state.gl)state.gl.viewport(0,0,pw,ph);
    draw();
  }
  function cameraMatrix() {
    var m=state.model, radius=m?m.radius:20, target=m?m.target:[0,0,4];
    var distance=radius*3.35/state.zoom, cp=Math.cos(state.pitch), sp=Math.sin(state.pitch);
    var eye=[target[0]+distance*cp*Math.sin(state.yaw),target[1]+distance*cp*Math.cos(state.yaw),target[2]+distance*sp];
    var proj=perspective(42*Math.PI/180,Math.max(.6,state.width/Math.max(1,state.height)),.1,distance*12+radius*6);
    return multiply(proj,lookAt(eye,target,[0,0,1]));
  }
  function drawGL() {
    var gl=state.gl;if(!gl||!state.program||!state.model)return;
    gl.viewport(0,0,state.width,state.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(state.program);
    gl.uniformMatrix4fv(state.locations.mvp,false,cameraMatrix());
    if(state.mode!=='wire'&&state.model.meshCount){bindBuffer(gl,state.meshBuffer,state.locations);gl.uniform1f(state.locations.opacity,state.mode==='solid'?1:.88);gl.drawArrays(gl.TRIANGLES,0,state.model.meshCount);}
    bindBuffer(gl,state.lineBuffer,state.locations);gl.uniform1f(state.locations.opacity,1);gl.drawArrays(gl.LINES,0,state.model.lineCount);
  }

  function drawFallback() {
    var c=state.canvas,ctx=state.ctx2d,m=state.model;if(!c||!ctx||!m)return;
    var w=c.width,h=c.height,dpr=Math.min(window.devicePixelRatio||1,1.6);ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    var bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#061a2b');bg.addColorStop(.6,'#0b2a3e');bg.addColorStop(1,'#061321');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(89,183,210,.13)';ctx.lineWidth=Math.max(1,dpr);for(var gx=0;gx<w;gx+=48*dpr){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,h);ctx.stroke()}for(var gy=0;gy<h;gy+=42*dpr){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(w,gy);ctx.stroke()}
    var scale=Math.min(w*.32/Math.max(m.radius,1),h*.52/Math.max(m.radius+m.height*.45,1)),cx=w*.5,cy=h*.69,ca=Math.cos(state.yaw),sa=Math.sin(state.yaw),pitch=state.pitch;
    function project(p){var x=p[0]*ca-p[1]*sa,y=p[0]*sa+p[1]*ca;return [cx+x*scale,cy-y*scale*.48-p[2]*scale*(.55+pitch*.2)];}
    function path(poly,fill,stroke){ctx.beginPath();poly.forEach(function(p,i){var q=project(p);if(!i)ctx.moveTo(q[0],q[1]);else ctx.lineTo(q[0],q[1]);});ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2*dpr;ctx.stroke()}}
    path(m.plot.map(function(p){return [p[0],p[1],0];}),'rgba(39,129,157,.08)','rgba(94,211,231,.55)');
    var low=m.footprint.map(function(p){return [p[0],p[1],0]}),top=m.footprint.map(function(p){return [p[0],p[1],m.height]});
    for(var i=0;i<low.length;i++){var j=(i+1)%low.length;path([low[i],low[j],top[j],top[i]],i%2?'rgba(25,111,143,.72)':'rgba(34,152,176,.63)','rgba(130,227,240,.72)');}
    path(top,'rgba(83,205,222,.36)','#a8f3ff');
    ctx.strokeStyle='rgba(182,239,247,.55)';ctx.lineWidth=1*dpr;for(var f=1;f<m.floors;f++){var z=m.height*f/m.floors;for(var q=0;q<low.length;q++){var k=(q+1)%low.length;var a=project([low[q][0],low[q][1],z]),b=project([low[k][0],low[k][1],z]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}}
    ctx.fillStyle='#d8f8ff';ctx.font='700 '+(15*dpr)+'px system-ui';ctx.fillText(m.floors+' STOREY CONCEPT',18*dpr,28*dpr);ctx.fillStyle='#83b9ca';ctx.font='600 '+(10*dpr)+'px ui-monospace,monospace';ctx.fillText(m.height.toFixed(2)+' m · SECTION 01 MASSING',18*dpr,47*dpr);ctx.fillText('WEBGL UNAVAILABLE · 2.5D VISUAL FALLBACK',18*dpr,h-14*dpr);
  }
  function draw() { if(state.gl)drawGL();else drawFallback(); }
  function stopLoop(){if(state.raf){cancelAnimationFrame(state.raf);state.raf=0;}state.lastFrame=0;state.running=false;}
  function canAnimate(){return state.autoRotate&&state.entered&&state.inView&&!document.hidden&&!!state.model;}
  function startLoop(){if(state.running||!canAnimate())return;state.running=true;var frame=function(now){if(!canAnimate()){stopLoop();return;}if(!state.lastFrame||now-state.lastFrame>30){state.lastFrame=now;if(!state.drag)state.yaw+=.0016;draw();}state.raf=requestAnimationFrame(frame);};state.raf=requestAnimationFrame(frame);}
  function bindControls(canvas) {
    if(canvas.dataset.tvxV79Controls==='1')return;canvas.dataset.tvxV79Controls='1';canvas.tabIndex=0;
    canvas.addEventListener('pointerdown',function(e){state.drag={x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId)}catch(_){};});
    canvas.addEventListener('pointermove',function(e){if(!state.drag)return;var dx=e.clientX-state.drag.x,dy=e.clientY-state.drag.y;state.drag={x:e.clientX,y:e.clientY};state.yaw+=dx*.008;state.pitch=clamp(state.pitch+dy*.006,.18,1.32);draw();});
    ['pointerup','pointercancel','lostpointercapture'].forEach(function(name){canvas.addEventListener(name,function(){state.drag=null;});});
    canvas.addEventListener('wheel',function(e){e.preventDefault();state.zoom=clamp(state.zoom*(e.deltaY>0?.90:1.11),.42,3.2);draw();},{passive:false});
    canvas.addEventListener('dblclick',function(){reset();});
    canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();activateFallback('WebGL context was lost; switched to visual fallback.');});
  }
  function activateFallback(reason) {
    if(!state.canvas||!state.stage)return;
    var old=state.canvas, replacement=document.createElement('canvas');replacement.className='tvx-v79-live3d-canvas tvx-v79-live3d-fallback';replacement.setAttribute('aria-label','Live 2.5D conceptual building visual fallback');old.parentNode.replaceChild(replacement,old);state.canvas=replacement;state.gl=null;state.program=null;state.ctx2d=replacement.getContext('2d');state.engine='2.5d-fallback';
    bindControls(replacement);resize();status('LIVE 2.5D VISUAL FALLBACK · '+(reason||'WEBGL UNAVAILABLE'));drawFallback();
  }
  function ensureCanvas(stage) {
    if(state.stage!==stage){state.stage=stage;}
    if(state.canvas&&state.canvas.isConnected&&state.canvas.parentNode===stage)return;
    stage.replaceChildren();var canvas=document.createElement('canvas');canvas.className='tvx-v79-live3d-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive live 3D building massing model. Drag to orbit, use the wheel to zoom, double-click to reset.');stage.appendChild(canvas);state.canvas=canvas;
    try { initGL(canvas);state.engine='native-webgl';state.ctx2d=null; }
    catch(error){
      state.error=String(error&&error.message||error);
      // Use a fresh canvas for Canvas2D: browsers do not allow switching a canvas
      // from an acquired WebGL context to a 2D context.
      var fallback=document.createElement('canvas');fallback.className='tvx-v79-live3d-canvas tvx-v79-live3d-fallback';
      fallback.setAttribute('aria-label','Live 2.5D conceptual building visual fallback');
      stage.replaceChildren(fallback);state.canvas=fallback;state.gl=null;state.program=null;state.engine='2.5d-fallback';
      try{state.ctx2d=fallback.getContext('2d');}catch(_){state.ctx2d=null;}
      if(!state.ctx2d)throw error;
    }
    bindControls(state.canvas);
    if(!state.resizeObserver&&typeof ResizeObserver!=='undefined'){state.resizeObserver=new ResizeObserver(resize);state.resizeObserver.observe(stage);}
    if(!state.resizeHandler){state.resizeHandler=resize;window.addEventListener('resize',state.resizeHandler,{passive:true});}
    if(!state.visibilityHandler){state.visibilityHandler=function(){if(document.hidden)stopLoop();else startLoop();};document.addEventListener('visibilitychange',state.visibilityHandler);}
    if(!state.intersectionObserver&&typeof IntersectionObserver!=='undefined'){state.intersectionObserver=new IntersectionObserver(function(entries){var entry=entries[entries.length-1];state.inView=!!(entry&&entry.isIntersecting);if(state.inView)startLoop();else stopLoop();},{threshold:.01});state.intersectionObserver.observe(stage);}
    resize();
  }
  function buildBuffers() {
    if(!state.gl||!state.model)return;
    var gl=state.gl;upload(gl,state.meshBuffer,state.model.mesh);upload(gl,state.lineBuffer,state.model.lines);
    state.model.meshCount=state.model.mesh.length/7;state.model.lineCount=state.model.lines.length/7;
  }
  function render(result, rec) {
    if(!result)return false;
    var stage=el('engThreeModelStage');if(!stage)return false;
    stage.hidden=false;stage.removeAttribute('hidden');
    var oldCanvas=el('engMassCanvas');if(oldCanvas)oldCanvas.hidden=true;
    if(!state.canvas||!state.canvas.isConnected||state.canvas.parentNode!==stage)ensureCanvas(stage);
    state.model=makeGeometry(result,rec);buildBuffers();resize();hud(result,rec);
    stage.dataset.tvxRenderer=state.engine;
    status((state.engine==='native-webgl'?'LIVE 3D · NATIVE WEBGL':'LIVE 2.5D VISUAL FALLBACK')+' · '+state.model.floors+' STOREYS · '+state.model.height.toFixed(2)+' m · DRAG TO ORBIT');
    draw();startLoop();
    try{window.dispatchEvent(new CustomEvent('tvx:live3d-ready',{detail:{engine:state.engine,floors:state.model.floors,height:state.model.height}}));}catch(_){}
    return true;
  }
  function setMode(mode){state.mode=['glass','solid','wire'].indexOf(mode)>=0?mode:'glass';var n=el('tvxLive3dModeBadge');if(n)n.textContent=state.mode.toUpperCase()+' RENDER';draw();}
  function setAutoRotate(value){state.autoRotate=!!value;if(state.autoRotate)startLoop();else stopLoop();}
  function reset(){state.yaw=-.78;state.pitch=.62;state.zoom=1;draw();}
  function pause(){state.entered=false;stopLoop();}
  function resume(){state.entered=true;draw();startLoop();}
  function getStatus(){return {engine:state.engine,rendered:!!state.model,autoRotate:state.autoRotate,inView:state.inView,error:state.error,floors:state.model&&state.model.floors,height:state.model&&state.model.height,componentKinds:state.model&&state.model.componentKinds||[]};}

  window.TERRAVEX_LIVE_3D_MONITOR={render:render,reset:reset,setMode:setMode,setAutoRotate:setAutoRotate,pause:pause,resume:resume,getStatus:getStatus};
})();
