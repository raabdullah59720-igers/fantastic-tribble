'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.argv[2]||process.cwd(),file=path.join(root,'engineering-solid-model-engine-v90.js');
if(!fs.existsSync(file)){console.log('SKIP: pass the installed TerraVex repository root as the first argument.');process.exit(2);}
let source=fs.readFileSync(file,'utf8');
const renderNeedle="const foot=$('tvxAew3dFoot');if(foot)foot.textContent='Generated prism mesh surfaces are synchronized with linked 2D profile edits. Section clipping is an open cutaway (no cap surface). Drag to orbit; wheel to zoom.';";
const apiNeedle="const publicApi={version:'90.0.0',triangulatePolygon,buildPrism,clipPolygonZ,serializeOBJ,render:render3D,getSnapshot:()=>{";
assert.ok(source.includes(renderNeedle),'v90 renderer marker missing — verify exact v90 version');
assert.ok(source.includes(apiNeedle),'v90 API marker missing — verify exact v90 version');
source=source.replace(renderNeedle,renderNeedle+"root.dispatchEvent(new CustomEvent('tvx:v90-rendered'));");
source=source.replace(apiNeedle,"const publicApi={version:'90.0.0',triangulatePolygon,buildPrism,clipPolygonZ,serializeOBJ,render:render3D,getRenderState:()=>{const m=current(),r=canvas.getBoundingClientRect(),w=Math.max(320,r.width),h=Math.max(220,r.height),b=unionBounds(m);return {camera:{...state.camera},section:{...state.section},bounds:b,width:w,height:h};},projectPoint(point){const m=current(),r=canvas.getBoundingClientRect(),w=Math.max(320,r.width),h=Math.max(220,r.height),p=projection(point,unionBounds(m),w,h);return {x:p[0],y:p[1],depth:p[2]};},getSnapshot:()=>{");
assert.ok(source.includes('getRenderState:()=>'));assert.ok(source.includes('projectPoint(point)'));assert.ok(source.includes("tvx:v90-rendered"));
new vm.Script(source,{filename:'engineering-solid-model-engine-v90.js'});
console.log('TERRAVEX V91 V90 VIEWPORT-HOOK PATCH TEST: PASS');
