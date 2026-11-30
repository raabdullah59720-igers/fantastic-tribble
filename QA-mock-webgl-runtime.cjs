'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const file=process.argv[2]||path.join(__dirname,'..','REPLACE_IN_PROJECT_ROOT','advanced-workbench.js');
const source=fs.readFileSync(file,'utf8').split('/* TERRAVEX V83 Engineering / PWA integration follows. */')[0];
function runHarness(webglAvailable, label){
  let drawCalls=0,bufferUploads=0,attrib=0;
  const constants={VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,COMPILE_STATUS:35713,LINK_STATUS:35714,ARRAY_BUFFER:34962,STATIC_DRAW:35044,DEPTH_TEST:2929,LEQUAL:515,BLEND:3042,SRC_ALPHA:770,ONE_MINUS_SRC_ALPHA:771,COLOR_BUFFER_BIT:16384,DEPTH_BUFFER_BIT:256,FLOAT:5126,TRIANGLES:4,LINES:1};
  const gl=new Proxy({}, {get(t,k){if(k in constants)return constants[k];if(k==='getShaderParameter'||k==='getProgramParameter')return ()=>true;if(k==='getAttribLocation')return ()=>attrib++;if(k==='getUniformLocation')return (_,name)=>({name});if(k==='drawArrays')return ()=>drawCalls++;if(k==='bufferData')return ()=>bufferUploads++;if(k==='createShader'||k==='createProgram'||k==='createBuffer')return ()=>({});if(k==='getShaderInfoLog'||k==='getProgramInfoLog')return ()=>'';return ()=>{};}});
  const gradient={addColorStop(){}};
  const ctx2d=new Proxy({}, {get(t,k){if(k==='createLinearGradient')return ()=>gradient;return ()=>{};},set(t,k,v){t[k]=v;return true;}});
  class MockCanvas {constructor(){this.width=300;this.height=150;this.dataset={};this.style={};this.listeners={};this.parentNode=null;this.isConnected=false;this.className='';}getContext(type){if((type==='webgl'||type==='experimental-webgl')&&webglAvailable)return gl;if(type==='2d')return ctx2d;return null;}setAttribute(){}addEventListener(n,f){this.listeners[n]=f;}setPointerCapture(){}getBoundingClientRect(){return {width:700,height:400};}}
  class MockNode {constructor(){this.dataset={};this.style={};this.listeners={};this.hidden=false;this.isConnected=true;this.clientWidth=700;this.clientHeight=400;this.children=[];this.textContent='';}getBoundingClientRect(){return {width:700,height:400,top:0,left:0,right:700,bottom:400};}removeAttribute(){}setAttribute(){}addEventListener(n,f){this.listeners[n]=f;}replaceChildren(...nodes){this.children.forEach(n=>{n.parentNode=null;n.isConnected=false;});this.children=[];for(const n of nodes)this.appendChild(n);}appendChild(n){n.parentNode=this;n.isConnected=true;this.children.push(n);return n;} }
  const stage=new MockNode();
  const elements={engThreeModelStage:stage,engMassCanvas:{hidden:true},engThreeModelStatus:{textContent:''},tvxLive3dEngineBadge:{textContent:''},tvxLive3dModeBadge:{textContent:''},tvxLive3dFloors:{textContent:''},tvxLive3dHeight:{textContent:''},tvxLive3dGfa:{textContent:''},tvxLive3dModelName:{textContent:''}};
  const document={hidden:false,getElementById:id=>elements[id]||null,createElement:tag=>tag==='canvas'?new MockCanvas():new MockNode(),addEventListener(){}};
  const window={devicePixelRatio:1,addEventListener(){},dispatchEvent(){}};
  const context={window,document,console,Math,Date,Number,String,Array,Object,Float32Array,Set,Map,JSON,Error,TypeError,Promise,CustomEvent:function(name,opts){this.type=name;this.detail=opts?.detail;},Event:function(name){this.type=name;},ResizeObserver:undefined,IntersectionObserver:undefined,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},performance:{now:()=>1}};
  vm.runInNewContext(source,context,{timeout:5000});
  const runtime=window.TERRAVEX_LIVE_3D_MONITOR;
  assert.ok(runtime,'runtime API registered');
  const result={sitePoints:[[0,0],[42,0],[42,30],[0,30]],coverage:58,floors:8,height:26.4,floorHeight:3.3,gfa:5846,buildingUse:'residential',shape:'rectangle'};
  const design={id:'test-composition',name:'COMBINED DESIGN',components:[{group:'future-structural',generatorFamily:'structural',name:'Structural Frame'},{group:'future-structural',generatorFamily:'foundation',name:'Foundation System'},{group:'staircase',name:'Staircase'}]};
  assert.equal(runtime.render(result,design),true,'renderer accepts Section 01 geometry and selected design overlays');
  const s=runtime.getStatus();
  assert.equal(s.version,'v83-integrated');
  assert.equal(s.rendered,true);
  assert.equal(s.stageFound,true);
  assert.equal(s.stageConnected,true);
  assert.equal(s.stageVisible,true);
  assert.equal(s.canvasConnected,true);
  assert.ok(s.renderCount>=1);
  if(webglAvailable){
    assert.equal(s.engine,'native-webgl');
    assert.ok(drawCalls>=2,'WebGL issued triangle and line draw calls');
    assert.ok(bufferUploads>=2,'WebGL uploaded mesh and line buffers');
  }else{
    assert.equal(s.engine,'2.5d-fallback');
  }
  for(const expected of ['frame','foundation','stair']) assert.ok(s.componentKinds.includes(expected),'composed design overlay detected: '+expected);
  runtime.setMode('wire');runtime.reset();runtime.pause();runtime.resume();runtime.pause();
  console.log('PASS '+label+': '+JSON.stringify({engine:s.engine,rendered:s.rendered,stageVisible:s.stageVisible,canvasConnected:s.canvasConnected,drawCalls,bufferUploads,componentKinds:s.componentKinds}));
}
runHarness(true,'NATIVE WEBGL MOCK RENDER');
runHarness(false,'VISIBLE FALLBACK RENDER');
