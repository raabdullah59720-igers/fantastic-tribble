const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path'); const rootDir=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(rootDir,'engineering-output-command-center-v143.js'),'utf8');
const doc={readyState:'complete',getElementById(){return null;},addEventListener(){}};
const win={document:doc,addEventListener(){},setTimeout,clearTimeout};
const context={window:win,document:doc,console,Date,Promise,Set,Map,Array,Math,Number,String,JSON,Object,RegExp,Error,TextEncoder,performance:{now:()=>0},Blob,Uint8Array};
vm.runInNewContext(source,context,{filename:'engineering-output-command-center-v143.js'});
const api=win.TERRAVEX_ENGINEERING_OUTPUT_V149;assert(api,'output API initializes');
function dxf(kind,min=0,max=10){
 const header='0\nSECTION\n2\nHEADER\n9\n$EXTMIN\n10\n'+min+'\n20\n'+min+'\n30\n0\n9\n$EXTMAX\n10\n'+max+'\n20\n'+max+'\n30\n5\n0\nENDSEC\n';
 const tables='0\nSECTION\n2\nTABLES\n0\nENDSEC\n';
 const ent=kind==='plan'?'0\nLINE\n8\nPLAN\n10\n0\n20\n0\n30\n0\n11\n10\n21\n0\n31\n0\n':'0\n3DFACE\n8\nMASS\n10\n0\n20\n0\n30\n0\n11\n10\n21\n0\n31\n0\n12\n10\n22\n10\n32\n0\n13\n0\n23\n10\n33\n0\n';
 return header+tables+'0\nSECTION\n2\nENTITIES\n'+ent+'0\nENDSEC\n0\nEOF\n';
}
const summary=['PROJECT / USE: Office Tower','PLOT: 52 x 29 m | 3 floors | floor height 3.2 m','SURVEY: 1 survey evidence record(s)','INPUT TRACE: 14/14 captured'];
const built=api.buildMasterCadDxf(dxf('plan'),dxf('mass'), 'TVX-v149-test',summary);
assert(built.content.includes('TVX_FIELD_INPUT_SUMMARY'),'field summary layer exists');
assert(built.content.includes('PROJECT / USE: Office Tower'),'project field visible in master CAD');
assert.equal(built.stats.fieldSummaryRows,summary.length);
assert(built.content.includes('0\n3DFACE\n'));
assert(built.content.endsWith('0\nEOF\n'));
assert(!/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(built.content));
console.log(JSON.stringify({ok:true,version:api.version,fieldSummaryRows:built.stats.fieldSummaryRows,threeDFaces:built.stats.threeDFaces,planEntities:built.stats.planEntities,layers:built.stats.layers,bytes:built.stats.bytes,fieldSummaryLayer:built.content.includes('TVX_FIELD_INPUT_SUMMARY')},null,2));
