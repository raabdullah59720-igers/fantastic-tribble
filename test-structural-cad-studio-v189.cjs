'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const storage=new Map();
global.localStorage={getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const cad=require('./engineering-cad-master-engine-v171.js');
global.TERRAVEX_ENGINEERING_CAD_MASTER_V171=cad;
const dxfAudit=require('./engineering-dxf-detail-completeness-v186.js');
const revision='TEST-REV-189';
const row=(id,values)=>({id:'TEST-'+id,modelRevision:revision,addedAt:'2026-12-19T00:00:00.000Z',values});
const fixture={schema:'terravex.structural-cad-studio.v189',version:'189.0.0',active:'foundation-layout',includeInPackage:true,updatedAt:'2026-12-19T00:00:00.000Z',drafts:{},items:{
  'foundation-layout':[row('F1',{mark:'F1',type:'Isolated footing',x:0,y:0,width:1800,length:1800,depth:500,topEl:-1,orientation:0})],
  'footing-pile-details':[row('PF1',{mark:'PF1',type:'Pile cap',x:4,y:0,width:2400,length:2400,depth:800,topEl:-1,cover:75,barDia:16,barSpacing:150,barDirection:'BOTH',pileRows:2,pileCols:2,pileDia:450,pileLength:18,pileSpacingX:1200,pileSpacingY:1200})],
  'column-layout':[row('C1',{mark:'C1',x:0,y:4,sizeX:450,sizeY:600,baseEl:0,topEl:3.2,barsX:3,barsY:3,barDia:20,tieDia:10,tieSpacing:150,cover:40})],
  'beam-layout':[row('B1',{mark:'B1',x1:0,y1:0,x2:5,y2:0,width:300,depth:550,elevation:3.2,topBars:3,topDia:20,bottomBars:3,bottomDia:20,stirrupDia:10,stirrupSpacing:150,cover:40})],
  'slab-layout':[row('S1',{mark:'S1',x:0,y:0,width:5000,length:4000,thickness:150,elevation:3.2,direction:'BOTH',topDia:10,topSpacing:200,bottomDia:12,bottomSpacing:150,cover:25})],
  'staircase-details':[row('ST1',{mark:'ST1',type:'Straight',x:0,y:0,width:1200,tread:280,totalRise:3200,risers:18,landing:1200,waist:150,mainDia:16,mainSpacing:150,distDia:10,distSpacing:200})],
  'sections-connections':[row('SC1',{mark:'SC1',memberType:'Steel connection',width:300,depth:450,connectionType:'End plate',plateWidth:280,plateLength:450,plateThickness:16,boltDia:20,boltRows:4,boltCols:2,boltSpacingX:140,boltSpacingY:90,edgeDistance:45,sourceRef:'CALC-REF-01'})]
}};
storage.set('terravex.structuralCadStudio.v189',JSON.stringify(fixture));
const api=require('./engineering-structural-cad-studio-v189.js');
assert.equal(api.version,'189.0.0');
assert.equal(api.CATEGORIES.length,7);
const state=api.getCurrentState();
assert.equal(state.summary.total,7);
const result=api.buildArtifacts({revision,project:{title:'v189 Test Project'}});
assert.equal(result.artifacts.filter(x=>/\.dxf$/i.test(x.name)).length,7);
assert.equal(result.summary.savedInputCount,7);
for(const file of result.artifacts.filter(x=>/\.dxf$/i.test(x.name))){
  assert.match(file.content,/\$ACADVER\n1\nAC1015/);
  assert.match(file.content,/\$INSUNITS\n70\n4/);
  assert.match(file.content,/0\nEOF\s*$/);
  assert.match(file.content,/\$DIMPOST\n3\n mm/);
}
const dxfByName=new Map(result.artifacts.filter(x=>/\.dxf$/i.test(x.name)).map(x=>[x.name,x.content]));
assert.match(dxfByName.get('01-DRAWINGS/01-FOUNDATION-LAYOUT-S-101-R2000-MM.dxf'),/F1/);
assert.match(dxfByName.get('01-DRAWINGS/02-FOOTING-PILE-DETAILS-S-201-R2000-MM.dxf'),/PILE L/);
assert.match(dxfByName.get('01-DRAWINGS/03-COLUMN-LAYOUT-DETAILS-S-301-R2000-MM.dxf'),/ELEVATION/);
assert.match(dxfByName.get('01-DRAWINGS/04-BEAM-LAYOUT-DETAILS-S-401-R2000-MM.dxf'),/B1/);
assert.match(dxfByName.get('01-DRAWINGS/05-SLAB-LAYOUT-REINFORCEMENT-S-501-R2000-MM.dxf'),/TOP MAT/);
assert.match(dxfByName.get('01-DRAWINGS/06-STAIRCASE-STRUCTURAL-DETAILS-S-601-R2000-MM.dxf'),/RISERS/);
assert.match(dxfByName.get('01-DRAWINGS/07-STRUCTURAL-SECTIONS-CONNECTIONS-S-701-R2000-MM.dxf'),/END PLATE/i);
assert.ok(result.artifacts.some(x=>x.name.includes('INPUT-REGISTER.csv')));
assert.ok(result.artifacts.some(x=>x.name.includes('REPORT.json')));
const audit=dxfAudit.auditArtifacts(result.artifacts,{mode:'standard',projectTitle:'v189 Test Project',modelRevision:revision});
assert.equal(audit.hardFailures.length,0,'v186 DXF audit: '+JSON.stringify(audit.hardFailures));
assert.equal(audit.summary.dxfCount,7);
// Revision mismatch must exclude the old geometry from the current project drawing and mark HOLD.
const staleFixture=JSON.parse(JSON.stringify(fixture));
staleFixture.items['foundation-layout'][0].modelRevision='OLD-REVISION';
storage.set('terravex.structuralCadStudio.v189',JSON.stringify(staleFixture));
delete require.cache[require.resolve('./engineering-structural-cad-studio-v189.js')];
const staleApi=require('./engineering-structural-cad-studio-v189.js');
const stale=staleApi.buildArtifacts({revision,project:{title:'v189 Test Project'}});
const foundationDxf=stale.artifacts.find(x=>x.name.includes('FOUNDATION-LAYOUT'));
assert.match(foundationDxf.content,/STALE INPUTS EXCLUDED/);
// Exclusion toggle prevents structural studio artifacts from entering field delivery.
staleFixture.includeInPackage=false;
storage.set('terravex.structuralCadStudio.v189',JSON.stringify(staleFixture));
delete require.cache[require.resolve('./engineering-structural-cad-studio-v189.js')];
const excludedApi=require('./engineering-structural-cad-studio-v189.js');
const excluded=excludedApi.buildArtifacts({revision,project:{title:'v189 Test Project'}});
assert.equal(excluded.artifacts.length,0);
assert.equal(excluded.summary.status,'EXCLUDED_BY_USER');
console.log(JSON.stringify({status:'PASS',version:api.version,disciplineCount:api.CATEGORIES.length,dxfCount:7,artifactCount:result.artifacts.length,hardDxfFailures:audit.hardFailures.length,nativeDimensions:audit.summary.totalNativeDimensions,checks:['R2000/AC1015 headers','INSUNITS mm','EOF closure','project revision gating','seven drawing categories','input registers','source report','package inclusion toggle']},null,2));
