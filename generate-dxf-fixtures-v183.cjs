'use strict';
const fs=require('node:fs'),path=require('node:path');
const patch=process.argv[2],out=process.argv[3];
if(!patch||!out)throw new Error('Usage: node generate-dxf-fixtures-v183.cjs <PATCH_DIR> <OUTPUT_DIR>');
fs.mkdirSync(out,{recursive:true});
global.TERRAVEX_ENGINEERING_CAD_MASTER_V171=require(path.join(patch,'engineering-cad-master-engine-v171.js'));
const A=require(path.join(patch,'engineering-architectural-geometry-master-v172.js'));
const R=require(path.join(patch,'engineering-unified-design-development-v183.js'));
const canonical={valid:true,revision:'v183-qa-fixture-revision',schemaVersion:'QA',geometry:{unit:'m',buildingFootprint:[[0,0],[20,0],[20,15],[0,15]],siteBoundary:[[-2,-2],[22,-2],[22,17],[-2,17]]},project:{title:'TERRAVEX V183 QA FIXTURE',storeys:2,floorHeightM:3.2,totalHeightM:6.4},levels:[{elevationM:0},{elevationM:3.2}]};
const mansion={analysisFreshAgainstCurrentInputs:true,levels:[{floorName:'GROUND FLOOR',rooms:[{name:'Living',areaM2:22},{name:'Kitchen',areaM2:12},{name:'Bedroom',areaM2:16},{name:'Bath',areaM2:6}]},{floorName:'LEVEL 1',rooms:[{name:'Bedroom 1',areaM2:18},{name:'Bedroom 2',areaM2:16},{name:'Study',areaM2:10},{name:'Bath',areaM2:6}]}]};
const template=A.createTemplate(canonical,{mansionReport:mansion});
const generated=R.generateAutoLayout(canonical,template,{exteriorWallThicknessM:.2,interiorWallThicknessM:.12,wallHeightM:2.8,defaultAspectRatio:1.2});
A.importJSON(JSON.stringify(generated.input),canonical);
R.solve3dTruss(canonical,R.createTrussExample(canonical));
const groups=[['v172',A.buildArtifacts(canonical,{geometryInput:generated.input,mansionReport:mansion})],['v183',R.buildArtifacts(canonical,{geometryInput:generated.input})]];
let count=0;
for(const [label,result] of groups)for(const artifact of result.artifacts||[]){
  if(!/\.dxf$/i.test(artifact.name))continue;
  const name=label+'_'+artifact.name.replace(/\//g,'_');
  fs.writeFileSync(path.join(out,name),artifact.content,'utf8');count++;
}
if(count<10)throw new Error('Expected a meaningful DXF fixture set; got '+count);
console.log(`GENERATED_DXF_FIXTURES=${count} OUTPUT=${out}`);
