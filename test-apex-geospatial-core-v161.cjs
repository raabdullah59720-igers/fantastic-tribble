const fs=require('fs'),vm=require('vm'),path=require('path');
const listeners={};
const document={readyState:'loading',addEventListener:(k,fn)=>{listeners[k]=fn;},getElementById:()=>null,querySelectorAll:()=>[]};
const window={addEventListener:()=>{},dispatchEvent:()=>{},devicePixelRatio:1,isSecureContext:true};
const context={window,document,console,TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,Map,Set,Math,Number,String,Date,Array,Object,JSON,Promise,URL,URLSearchParams,AbortController,fetch:async()=>{throw new Error('network disabled in unit test');},setTimeout,clearTimeout,crypto:require('crypto').webcrypto,CustomEvent:function(type,init){this.type=type;this.detail=init?.detail;}};
vm.createContext(context);
vm.runInContext(fs.readFileSync(process.argv[2],'utf8'),context,{filename:'terravex-apex-geospatial-v161.js'});
const api=window.TERRAVEX_APEX_GEOSPATIAL;
if(!api)throw new Error('API did not register');
const T=api.__test;
function assert(x,m){if(!x)throw new Error(m);}
const dxf=[
'0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','6','0','ENDSEC',
'0','SECTION','2','TABLES','0','TABLE','2','LAYER','70','2','0','LAYER','2','WALL / A','62','1','0','LAYER','2','SLAB','62','3','0','ENDTAB','0','ENDSEC',
'0','SECTION','2','ENTITIES',
'0','LINE','8','WALL / A','10','0','20','0','30','0','11','10','21','0','31','0',
'0','LWPOLYLINE','8','SLAB','70','1','10','0','20','0','42','1','10','10','20','0','42','0','10','10','20','10','42','0','10','0','20','10','42','0',
'0','3DFACE','8','SLAB','10','0','20','0','30','0','11','0','21','10','31','0','12','0','22','10','32','3','13','0','23','10','33','3',
'0','ENDSEC','0','EOF'
].join('\n')+'\n';
const model=T.parseDxf(dxf);
assert(model.insunits===6,'INSUNITS parsed');
assert(model.segments.length>=10,'line + tessellated bulge geometry parsed');
assert(model.faces.length===1,'3DFACE parsed');
assert(model.footprint && model.footprint.points.length>=4,'closed polyline footprint found');
assert(model.segments.some(s=>s.layer==='WALL / A'),'original layer name preserved in import');
const arc=T.tessellateBulgeSegment([0,0,0],[10,0,0],1);
assert(arc.length>10,'bulge arc tessellated');
assert(Math.abs(arc[arc.length-1][0]-10)<1e-8&&Math.abs(arc[arc.length-1][1])<1e-8,'bulge endpoint exact');
const u=T.latLonToUtm(23.685,90.3563),ll=T.utmToLatLon(u.easting,u.northing,u.zone,u.hemisphere);
assert(Math.abs(ll.lat-23.685)<1e-6&&Math.abs(ll.lon-90.3563)<1e-6,'WGS84/UTM round trip');
const eq=T.latLonToUtm(0,0),eqll=T.utmToLatLon(eq.easting,eq.northing,eq.zone,eq.hemisphere);
assert(Math.abs(eqll.lat)<1e-6&&Math.abs(eqll.lon)<1e-6,'equator/prime-meridian coordinate works');
const center=T.latLonToUtm(23.685,90.3563),ang=0.1,sc=1;
const source=[[0,0],[100,0],[0,100],[100,100]];
const cp=source.map(([x,y])=>{const e=center.easting+sc*(Math.cos(ang)*x-Math.sin(ang)*y),n=center.northing+sc*(Math.sin(ang)*x+Math.cos(ang)*y);const g=T.utmToLatLon(e,n,center.zone,center.hemisphere);return {sx:x,sy:y,lat:g.lat,lon:g.lon};});
const fit=T.solveSimilarity(cp,1);
assert(Math.abs(fit.scale-1)<1e-5,'similarity scale');
assert(Math.abs(fit.rotationRad-ang)<1e-5,'similarity rotation');
assert(fit.rmsResidualM<0.01,'similarity residual');
let rejected=false;try{T.solveSimilarity([{sx:0,sy:0,lat:23.6,lon:90.3},{sx:50,sy:0,lat:23.6,lon:90.31},{sx:100,sy:0,lat:23.6,lon:90.32}],1);}catch{rejected=true;}
assert(rejected,'collinear 3+ control points rejected');
const grid=T.buildTerrainRequestGrid(23.685,90.3563);
assert(grid.points.length===81&&grid.spacing===100,'terrain grid 81 samples');
const zip=T.zipStore([{name:'a.txt',data:'hello'},{name:'b/data.json',data:'{"ok":true}'}]);
fs.writeFileSync(process.argv[3]||path.join(__dirname,'test-core.zip'),Buffer.from(zip));
console.log(JSON.stringify({apiVersion:api.version,parsedEntities:model.entityCount,segments:model.segments.length,faces:model.faces.length,bulgeSamples:arc.length,utmRoundTrip:true,zeroCoordinateRoundTrip:true,similarityRmsM:fit.rmsResidualM,collinearRejected:rejected,terrainSamples:grid.points.length,zipBytes:zip.length},null,2));
