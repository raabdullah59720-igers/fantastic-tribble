/* TERRAVEX APEX v128 · Validated single-contour footprint geometry library.
 * Geometry only: no zoning, cadastral boundary, structural adequacy or code compliance is inferred.
 */
(function(root){
 'use strict';
 const TAU=Math.PI*2;
 const META=[
  ['rectangle','Rectangle','Basic',null,98,98],
  ['square','Square','Basic',null,99,99],
  ['circle','Circular','Basic',null,99,99],
  ['triangle','Triangular · regular','Basic',null,96,96],
  ['pentagon','Pentagonal · regular','Basic',null,95,95],
  ['octagon','Octagonal · regular','Basic',null,97,97],
  ['ellipse','Ellipse / oval','Curved',null,78,96],
  ['hexagon','Hexagon','Regular polygons',null,76,96],
  ['heptagon','Heptagon','Regular polygons',null,70,90],
  ['nonagon','Nonagon','Regular polygons',null,75,97],
  ['decagon','Decagon','Regular polygons',null,79,98],
  ['dodecagon','Dodecagon','Regular polygons',null,82,99],
  ['pentadecagon','15-sided polygon','Regular polygons',null,83,99],
  ['hexadecagon','16-sided polygon','Regular polygons',null,84,99],
  ['octadecagon','18-sided polygon','Regular polygons',null,85,99],
  ['icosagon','20-sided polygon','Regular polygons',null,86,99],
  ['24-gon','24-sided polygon','Regular polygons',null,87,99],
  ['30-gon','30-sided polygon','Regular polygons',null,88,99],
  ['trapezoid','Trapezoid','Quadrilateral',null,84,84],
  ['parallelogram','Parallelogram','Quadrilateral',null,80,88],
  ['rhombus','Rhombus / diamond','Quadrilateral',null,77,92],
  ['kite','Kite','Quadrilateral',null,74,82],
  ['semicircle','Semicircle / semi-ellipse','Curved',null,70,95],
  ['quarter-circle','Quarter-circle / quarter-ellipse','Curved',null,68,86],
  ['d-shape','D-shaped','Curved',null,79,91],
  ['capsule','Capsule / stadium','Curved',null,80,91],
  ['rounded-rectangle','Rounded rectangle','Curved',null,88,90],
  ['chamfered-rectangle','Chamfered rectangle','Quadrilateral',null,90,90],
  ['sector-120','Sector / fan','Curved',null,65,84],
  ['l-shape','L-shaped','Architectural','x',72,76],
  ['t-shape','T-shaped','Architectural','x',69,79],
  ['u-shape','U-shaped','Architectural','x',65,83],
  ['h-shape','H-shaped','Architectural','x',62,86],
  ['c-shape','C-shaped','Architectural','y',61,81],
  ['e-shape','E-shaped','Architectural','y',58,80],
  ['f-shape','F-shaped','Architectural','y',60,78],
  ['i-shape','I-shaped','Architectural','y',64,84],
  ['cross-shape','Cross / plus-shaped','Architectural','x',63,86],
  ['stepped-rectangle','Stepped rectangle','Architectural','x',72,82],
  ['offset-l','Offset L / corner wing','Architectural','x',68,78],
  ['double-wing','Double-wing / H-wing','Architectural','x',64,86],
  ['arrowhead','Arrowhead / directional','Architectural','x',62,75]
 ];
 function normalize(points){
  if(!Array.isArray(points)||points.length<3)throw new Error('Footprint polygon must contain at least three vertices.');
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  points.forEach(p=>{if(!Array.isArray(p)||p.length<2||!Number.isFinite(+p[0])||!Number.isFinite(+p[1]))throw new Error('Footprint polygon has an invalid coordinate.');minX=Math.min(minX,+p[0]);maxX=Math.max(maxX,+p[0]);minY=Math.min(minY,+p[1]);maxY=Math.max(maxY,+p[1]);});
  const w=maxX-minX,h=maxY-minY;if(w<=1e-9||h<=1e-9)throw new Error('Footprint polygon has zero width or height.');
  let out=points.map(p=>[(+p[0]-minX)/w,(+p[1]-minY)/h]);
  // Remove consecutive duplicate vertices and a repeated closing point.
  out=out.filter((p,i)=>i===0||Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1])>1e-9);
  if(out.length>3&&Math.hypot(out[0][0]-out[out.length-1][0],out[0][1]-out[out.length-1][1])<1e-9)out.pop();
  if(signedArea(out)<0)out.reverse();
  return out;
 }
 function signedArea(points){let a=0;for(let i=0;i<points.length;i++){const p=points[i],q=points[(i+1)%points.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;}
 function polygonArea(points){return Math.abs(signedArea(points));}
 function perimeter(points){let p=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];p+=Math.hypot(b[0]-a[0],b[1]-a[1]);}return p;}
 function regular(n,rotation=-Math.PI/2){const raw=Array.from({length:n},(_,i)=>{const a=rotation+TAU*i/n;return [.5+.5*Math.cos(a),.5+.5*Math.sin(a)];}),xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),cx=(minX+maxX)/2,cy=(minY+maxY)/2,span=Math.max(maxX-minX,maxY-minY);return raw.map(p=>[.5+(p[0]-cx)/span,.5+(p[1]-cy)/span]);}
 function arcPoints(cx,cy,rx,ry,start,end,count=24){return Array.from({length:count+1},(_,i)=>{const t=start+(end-start)*i/count;return[cx+rx*Math.cos(t),cy+ry*Math.sin(t)];});}
 function roundedRect(){const pts=[],r=.16,corners=[[1-.16,.16,-Math.PI/2,0],[1-r,1-r,0,Math.PI/2],[r,1-r,Math.PI/2,Math.PI],[r,r,Math.PI,Math.PI*1.5]];corners.forEach(([cx,cy,a,b])=>{for(let i=0;i<=8;i++){const t=a+(b-a)*i/8;pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);}});return normalize(pts);}
 const CUSTOM={
  trapezoid:[[0,0],[1,0],[.82,1],[.18,1]],
  parallelogram:[[.22,0],[1,0],[.78,1],[0,1]],
  rhombus:[[.5,0],[1,.5],[.5,1],[0,.5]],
  kite:[[.5,0],[.88,.42],[.5,1],[.12,.42]],
  'chamfered-rectangle':[[.16,0],[.84,0],[1,.16],[1,.84],[.84,1],[.16,1],[0,.84],[0,.16]],
  'l-shape':[[0,0],[1,0],[1,.34],[.38,.34],[.38,1],[0,1]],
  't-shape':[[0,0],[1,0],[1,.32],[.66,.32],[.66,1],[.34,1],[.34,.32],[0,.32]],
  'u-shape':[[0,0],[1,0],[1,1],[.72,1],[.72,.32],[.28,.32],[.28,1],[0,1]],
  'h-shape':[[0,0],[.32,0],[.32,.34],[.68,.34],[.68,0],[1,0],[1,1],[.68,1],[.68,.66],[.32,.66],[.32,1],[0,1]],
  'c-shape':[[0,0],[1,0],[1,.28],[.30,.28],[.30,.72],[1,.72],[1,1],[0,1]],
  'e-shape':[[0,0],[1,0],[1,.22],[.34,.22],[.34,.42],[.82,.42],[.82,.58],[.34,.58],[.34,.78],[1,.78],[1,1],[0,1]],
  'f-shape':[[0,0],[.34,0],[.34,.40],[1,.40],[1,.56],[.34,.56],[.34,.70],[.78,.70],[.78,.86],[.34,.86],[.34,1],[0,1]],
  'i-shape':[[0,0],[1,0],[1,.18],[.62,.18],[.62,.82],[1,.82],[1,1],[0,1],[0,.82],[.38,.82],[.38,.18],[0,.18]],
  'cross-shape':[[.36,0],[.64,0],[.64,.36],[1,.36],[1,.64],[.64,.64],[.64,1],[.36,1],[.36,.64],[0,.64],[0,.36],[.36,.36]],
  'stepped-rectangle':[[0,0],[1,0],[1,.25],[.78,.25],[.78,.50],[.56,.50],[.56,.75],[.34,.75],[.34,1],[0,1]],
  'offset-l':[[0,0],[.38,0],[.38,.62],[1,.62],[1,1],[0,1]],
  'double-wing':[[0,0],[.30,0],[.30,.36],[.70,.36],[.70,0],[1,0],[1,1],[.70,1],[.70,.64],[.30,.64],[.30,1],[0,1]],
  arrowhead:[[0,.20],[.65,.20],[.65,0],[1,.50],[.65,1],[.65,.80],[0,.80]]
 };
 function build(shape){
  if(shape==='rectangle'||shape==='square')return [[0,0],[1,0],[1,1],[0,1]];
  if(shape==='circle')return normalize(Array.from({length:96},(_,i)=>[.5+.5*Math.cos(TAU*i/96),.5+.5*Math.sin(TAU*i/96)]));
  if(shape==='triangle')return regular(3,-Math.PI/2);
  if(shape==='pentagon')return regular(5,-Math.PI/2);
  if(shape==='octagon')return regular(8,-Math.PI/8);
  if(shape==='ellipse')return normalize(Array.from({length:96},(_,i)=>[.5+.5*Math.cos(TAU*i/96),.5+.5*Math.sin(TAU*i/96)]));
  const sides={hexagon:6,heptagon:7,nonagon:9,decagon:10,dodecagon:12,pentadecagon:15,hexadecagon:16,octadecagon:18,icosagon:20,'24-gon':24,'30-gon':30};
  if(sides[shape])return regular(sides[shape],shape==='hexagon'||shape==='decagon'||shape==='dodecagon'||shape==='hexadecagon'||shape==='octadecagon'||shape==='icosagon'||shape==='24-gon'||shape==='30-gon'?Math.PI/sides[shape]:-Math.PI/2);
  if(shape==='semicircle'){const pts=[[0,0],[1,0],...arcPoints(.5,0,.5,.5,0,Math.PI,48).slice(1,-1)];return normalize(pts);}
  if(shape==='quarter-circle'){const pts=[[0,0],...arcPoints(0,0,1,1,0,Math.PI/2,40).slice(1)];return normalize(pts);}
  if(shape==='d-shape'){return normalize([[0,0],[0,1],...arcPoints(0,.5,.5,.5,Math.PI/2,-Math.PI/2,48).slice(1)]);}
  if(shape==='capsule'){
   const pts=[];pts.push([.25,0],[.75,0]);for(let i=0;i<=24;i++){const a=-Math.PI/2+Math.PI*i/24;pts.push([.75+.25*Math.cos(a),.5+.5*Math.sin(a)]);}pts.push([.25,1]);for(let i=0;i<=24;i++){const a=Math.PI/2+Math.PI*i/24;pts.push([.25+.25*Math.cos(a),.5+.5*Math.sin(a)]);}return normalize(pts);
  }
  if(shape==='rounded-rectangle')return roundedRect();
  if(shape==='sector-120'){const pts=[[.5,.5],...arcPoints(.5,.5,.5,.5,-Math.PI/3,Math.PI/3,40)];return normalize(pts);}
  if(CUSTOM[shape])return normalize(CUSTOM[shape]);
  throw new Error('Unsupported footprint geometry: '+shape);
 }
 const CACHE=new Map();
 function getUnitPoints(shape){if(!CACHE.has(shape))CACHE.set(shape,build(shape));return CACHE.get(shape).map(p=>[p[0],p[1]]);}
 const CATALOG=META.map(([id,label,group,safeAxis,simplicity,symmetry])=>({id,label,group,safeAxis,simplicity,symmetry}));
 const EXTENDED_IDS=CATALOG.map(x=>x.id);
 const SIDE_IDS=new Set(['square','triangle','pentagon','octagon','hexagon','heptagon','nonagon','decagon','dodecagon','pentadecagon','hexadecagon','octadecagon','icosagon','24-gon','30-gon']);
 function isExtended(shape){return CACHE.has(shape)||EXTENDED_IDS.includes(shape);}
 function isSideGeometry(shape){return SIDE_IDS.has(shape);}
 function areaFactor(shape){return polygonArea(getUnitPoints(shape));}
 function geometryFromSide(shape,side){const pts=getUnitPoints(shape),factor=polygonArea(pts);if(!SIDE_IDS.has(shape))throw new Error('A regular-polygon side length is not defined for this footprint.');if(!(Number.isFinite(side)&&side>0))throw new Error('Enter a positive regular-polygon side length.');const baseSide=Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]),scale=side/baseSide,scaled=pts.map(p=>[(p[0]-.5)*scale,(p[1]-.5)*scale]),xs=scaled.map(p=>p[0]),ys=scaled.map(p=>p[1]);return {points:scaled,area:factor*scale*scale,perimeter:perimeter(pts)*scale,spanX:Math.max(...xs)-Math.min(...xs),spanY:Math.max(...ys)-Math.min(...ys),areaFactor:factor,sideLength:side,dimensionMode:'side'};}
 function geometry(shape,area,aspect=1.3){const pts=getUnitPoints(shape),factor=polygonArea(pts);if(!(Number.isFinite(area)&&area>0&&factor>0))throw new Error('A positive area and supported footprint shape are required.');if(shape==='circle'){const scale=Math.sqrt(area/factor),scaled=pts.map(p=>[(p[0]-.5)*scale,(p[1]-.5)*scale]),xs=scaled.map(p=>p[0]),ys=scaled.map(p=>p[1]);return {points:scaled,area,perimeter:perimeter(scaled),spanX:Math.max(...xs)-Math.min(...xs),spanY:Math.max(...ys)-Math.min(...ys),areaFactor:factor,diameter:scale,dimensionMode:'diameter'};}if(SIDE_IDS.has(shape)){const baseSide=Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]),scale=Math.sqrt(area/factor),sideLength=baseSide*scale,scaled=pts.map(p=>[(p[0]-.5)*scale,(p[1]-.5)*scale]),xs=scaled.map(p=>p[0]),ys=scaled.map(p=>p[1]);return {points:scaled,area,perimeter:perimeter(pts)*scale,spanX:Math.max(...xs)-Math.min(...xs),spanY:Math.max(...ys)-Math.min(...ys),areaFactor:factor,sideLength,dimensionMode:'side'};}const ar=Math.max(.25,Math.min(4,Number(aspect)||1.3)),width=Math.sqrt(area*ar/factor),height=area/(factor*width),scaled=pts.map(p=>[(p[0]-.5)*width,(p[1]-.5)*height]);return {points:scaled,area,perimeter:perimeter(scaled),spanX:width,spanY:height,areaFactor:factor,dimensionMode:'extents'};}
 function validate(shape){const p=getUnitPoints(shape);if(p.length<3||p.length>128)throw new Error('Footprint vertex count is outside the supported range.');const area=polygonArea(p),per=perimeter(p),xs=p.map(x=>x[0]),ys=p.map(x=>x[1]),bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];if(!(area>1e-5&&area<=1+1e-9&&per>0&&Number.isFinite(per)))throw new Error('Footprint geometry has invalid area or perimeter.');return {id:shape,vertices:p.length,areaFactor:area,unitPerimeter:per,bounds,safeAxis:CATALOG.find(x=>x.id===shape)?.safeAxis||null,dimensionMode:shape==='circle'?'diameter':SIDE_IDS.has(shape)?'side':'extents'};}
 const api={version:'v128.0.2+v140-shape-constraints',catalog:CATALOG,ids:EXTENDED_IDS,isExtended,isSideGeometry,getUnitPoints,areaFactor,geometry,geometryFromSide,validate,polygonArea,perimeter};
 root.TERRAVEX_FOOTPRINT_GEOMETRY_V128=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
